"""How fast the graphics card of this Mac really ran, and how hot it was, for a flight's line: it is slowed when the Mac is hot.

Reads macOS's own counters (IOReport, what powermetrics shows, but without root): one sample as it starts, one when its input
ends, then one line of JSON, {"mhz": ..., "most": ..., "share": ..., "heat": ...}: the card's mean clock while it worked between
the two, the highest it has, the share of the time it worked, and the system's thermal pressure (0 none, 1 fair, 2 heavy, 3 the
most). Between the samples it does nothing.
"""

import ctypes
import json
import re
import subprocess
import sys

UTF8 = 0x08000100
pointer = ctypes.c_void_p


def _function(library, name, result, *arguments):
    function = getattr(library, name)
    function.restype, function.argtypes = result, arguments
    return function


class Card:
    """The graphics card's time in each of its clock steps."""

    def __init__(self):
        frameworks = "/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation"
        base, report = ctypes.CDLL(frameworks), ctypes.CDLL("/usr/lib/libIOReport.dylib")
        number, wide = ctypes.c_int32, ctypes.c_uint64
        self._string = _function(base, "CFStringCreateWithCString", pointer, pointer, ctypes.c_char_p, ctypes.c_uint32)
        self._read = _function(base, "CFStringGetCString", ctypes.c_bool, pointer, pointer, ctypes.c_long, ctypes.c_uint32)
        self._value = _function(base, "CFDictionaryGetValue", pointer, pointer, pointer)
        self._count = _function(base, "CFArrayGetCount", ctypes.c_long, pointer)
        self._at = _function(base, "CFArrayGetValueAtIndex", pointer, pointer, ctypes.c_long)
        copy = _function(base, "CFDictionaryCreateMutableCopy", pointer, pointer, ctypes.c_long, pointer)
        channels = _function(report, "IOReportCopyChannelsInGroup", pointer, pointer, pointer, wide, wide, wide)
        subscribe = _function(report, "IOReportCreateSubscription", pointer, pointer, pointer, ctypes.POINTER(pointer), wide, pointer)
        self._sample = _function(report, "IOReportCreateSamples", pointer, pointer, pointer, pointer)
        self._delta = _function(report, "IOReportCreateSamplesDelta", pointer, pointer, pointer, pointer)
        self._name = _function(report, "IOReportChannelGetChannelName", pointer, pointer)
        self._states = _function(report, "IOReportStateGetCount", number, pointer)
        self._state = _function(report, "IOReportStateGetNameForIndex", pointer, pointer, number)
        self._time = _function(report, "IOReportStateGetResidency", ctypes.c_int64, pointer, number)
        self._chosen = pointer()
        group = channels(self._text("GPU Stats"), self._text("GPU Performance States"), 0, 0, 0)
        self._stream = subscribe(None, copy(None, 0, group), ctypes.byref(self._chosen), 0, None)
        self._first = self.sample()

    def _text(self, words):
        return self._string(None, words.encode(), UTF8)

    def _words(self, text):
        held = ctypes.create_string_buffer(256)
        return held.value.decode() if text and self._read(text, held, 256, UTF8) else ""

    def sample(self):
        return self._sample(self._stream, self._chosen, None)

    def steps(self):
        """The card's time in each clock step since the start, by the step's number; 0 is off."""
        rows = self._value(self._delta(self._first, self.sample(), None), self._text("IOReportChannels"))
        for row in (self._at(rows, index) for index in range(self._count(rows))):
            if self._words(self._name(row)) == "GPUPH":
                times = {self._words(self._state(row, k)): self._time(row, k) for k in range(self._states(row))}
                return {0 if name == "OFF" else int(name[1:]): time for name, time in times.items() if re.fullmatch(r"OFF|P\d+", name)}
        return {}


def clocks():
    """The card's clocks in MHz, slowest first; the first stands for off."""
    power = subprocess.run(["ioreg", "-r", "-n", "pmgr", "-w", "0"], capture_output=True, text=True, check=True).stdout
    table = bytes.fromhex(re.search(r'"voltage-states9" = <([0-9a-f]+)>', power).group(1))
    return [int.from_bytes(table[at : at + 4], "little") / 1e6 for at in range(0, len(table), 8)]


def mean_clock(steps, table):
    """The mean clock over the time the card worked, or None when it did not."""
    worked = {step: time for step, time in steps.items() if 0 < step < len(table) and time}
    return round(sum(table[step] * time for step, time in worked.items()) / sum(worked.values())) if worked else None


def main():
    card = Card()
    sys.stdin.read()
    table = clocks()
    level = subprocess.run(["notifyutil", "-g", "com.apple.system.thermalpressurelevel"], capture_output=True, text=True, check=True).stdout
    steps = card.steps()
    share = 1 - steps.get(0, 0) / max(1, sum(steps.values()))
    clock = {"mhz": mean_clock(steps, table), "most": round(table[-1]), "share": round(share, 3), "heat": int(level.split()[-1])}
    print(json.dumps(clock))


if __name__ == "__main__":
    main()
