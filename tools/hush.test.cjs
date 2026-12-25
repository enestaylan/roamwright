'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { heldApart, hush, othersWork } = require('./hush.cjs');

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const state = pid => spawnSync('ps', ['-o', 'state=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim()[0];
const until = async (holds, what) => {
  for (let i = 0; i < 200; i++, await wait(50)) if (holds()) return;
  assert.fail(what);
};

test('a hush holds every other run of the runners, whole, and nothing else', () => {
  const run = 'zsh -c cd ~/rw-work/94 && node look.cjs';
  const all = [
    [1, 0, '/sbin/launchd'],
    [10, 1, 'sshd-session: me@notty'],
    [11, 10, run], // a run ssh started
    [12, 11, 'node look.cjs'],
    [13, 12, 'chrome --type=gpu-process'],
    [20, 1, 'sh -c d=$PWD; cd "$HOME/rw-work"; keep the run'], // one whose keeper outlives its link
    [21, 20, 'make build'],
    [22, 21, 'node --test'],
    [30, 1, 'python3 serve.py 8794'], // a slot's server
    [40, 10, 'zsh -c vm_stat'],
    [50, 1, '/Applications/Mail.app/Mail'],
    [60, 10, `${run} the flight`],
    [61, 60, 'node flight.cjs'],
    [62, 61, 'chrome'],
    [70, 10, 'zsh -c hold ~/rw-work/turn-gate/lane'],
    [71, 70, 'sleep 5'],
    [80, 1, 'sh -c n=0; let go hush-keeper /there/rw-work/hush 61'],
    [81, 80, 'sleep 0.5'],
  ].map(([pid, parent, args]) => ({ pid, parent, args }));
  assert.deepEqual(othersWork(all, '/there/rw-work', [61, 70]), [11, 12, 13, 20, 21, 22]);
});

test("a gate's hold and its timed runs are held apart, its other runs are not", t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-apart-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  assert.deepEqual(heldApart(work), []);
  fs.mkdirSync(path.join(work, 'turn-gate'));
  const names = { 'lane-7': '70 box', 'run-61': '61 box', 'run-62': '62 box timed', 'run-63': '' };
  for (const [name, says] of Object.entries(names)) fs.writeFileSync(path.join(work, 'turn-gate', name), `${says}\n`);
  assert.deepEqual(heldApart(work), [70, 62]);
  assert.deepEqual(heldApart(work, true), [70, 61, 62], 'when only the lanes’ runs are held');
});

// a run of three processes whose shell stands at the top of its own tree, as it does on the second Mac
function rig(t) {
  const work = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rw-hush-')), 'rw-work');
  fs.mkdirSync(work);
  const run = spawn('sh', ['-c', `sh -c 'sleep 60; :' & sleep 60; : ${work}/`], { detached: true, stdio: 'ignore' });
  t.after(() => {
    try {
      process.kill(-run.pid, 'SIGKILL');
    } catch {}
    fs.rmSync(path.dirname(work), { recursive: true, force: true });
  });
  const tree = `const { processes } = require(${JSON.stringify(path.join(__dirname, 'hush.cjs'))});
    const list = () => processes().map(each => (each.pid === ${run.pid} ? { ...each, parent: 1 } : each));`;
  const below = () =>
    spawnSync('pgrep', ['-g', String(run.pid)], { encoding: 'utf8' })
      .stdout.split('\n')
      .filter(Boolean);
  return { work, below, list: new Function('require', `${tree} return list;`)(require), tree };
}

test('what a hush holds goes on when it ends, and one hush waits for another', async t => {
  const { work, below, list } = rig(t);
  await until(() => below().length === 4, 'the run did not start');
  const begun = [];
  const seen = () => list().map(each => (begun.includes(each.pid) ? { ...each, parent: 1 } : each));
  const letGo = await hush(work, { list: seen });
  const later = spawn('sh', ['-c', `sleep 60; : ${work}/`], { stdio: 'ignore' }); // begun while the flight measures
  t.after(() => later.kill('SIGKILL'));
  begun.push(later.pid);
  await until(() => state(later.pid) === 'T', 'a run that begins in a hush is held too');
  assert.deepEqual(below().map(state), ['T', 'T', 'T', 'T']);
  let second;
  const next = hush(work, { list }).then(go => (second = go));
  await wait(400);
  assert.equal(second, undefined);
  assert.equal(letGo().processes, 6);
  assert.notEqual(state(later.pid), 'T');
  await next;
  assert.deepEqual(below().map(state), ['T', 'T', 'T', 'T']);
  second();
  assert.ok(!below().map(state).includes('T'));
  assert.ok(!fs.existsSync(path.join(work, 'hush')));
});

test('a hush that its keeper ends while the processes are read holds nothing', async t => {
  const { work, below, list } = rig(t);
  await until(() => below().length === 4, 'the run did not start');
  const slow = () => {
    const all = list();
    fs.rmSync(path.join(work, 'hush'), { recursive: true, force: true });
    return all;
  };
  (await hush(work, { list: slow }))();
  assert.ok(!below().map(state).includes('T'));
});

test('what a hush holds goes on when the flight is killed, and after its longest time', async t => {
  const { work, below, list, tree } = rig(t);
  await until(() => below().length === 4, 'the run did not start');
  const flight = mostS => {
    const script = `${tree} require(${JSON.stringify(path.join(__dirname, 'hush.cjs'))}).hush(${JSON.stringify(work)}, { list, mostS: ${mostS} });
      setTimeout(() => {}, 60000);`;
    const child = spawn(process.execPath, ['-e', script], { stdio: 'ignore' });
    t.after(() => child.kill('SIGKILL'));
    return child;
  };
  const held = () => below().map(state).join('') === 'TTTT';
  const free = () => !below().map(state).includes('T') && !fs.existsSync(path.join(work, 'hush'));
  const killed = flight(30);
  await until(held, 'nothing was held');
  killed.kill('SIGKILL');
  await until(free, 'a killed flight left the run held');
  flight(1);
  await until(held, 'nothing was held');
  await until(free, 'the run was held past the longest time');
  // a hush whose keeper was ended with it, from long ago
  fs.mkdirSync(path.join(work, 'hush'));
  fs.writeFileSync(path.join(work, 'hush', 'pids'), below().join('\n'));
  for (const pid of below()) process.kill(Number(pid), 'SIGSTOP');
  fs.utimesSync(path.join(work, 'hush'), 1, 1);
  (await hush(work, { list }))();
  assert.ok(free());
});
