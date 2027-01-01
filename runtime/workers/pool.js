/**
 * Schedule jobs across workers, prepare per-worker data and release idle workers.
 *
 * ```js
 * const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
 * // const { positions } = await pool.run('hill', { seed: 7 });
 * ```
 *
 * @level world
 * @need work done on other threads, so that the picture never waits
 * @module
 */
import { coresToUse } from '../device/device.js';
import { isWork, overFrames } from '../frames/in-steps.js';

/**
 * The `wornMs` for a phone. A fresh worker starts in under a tenth of a second on a Mac, but then fetches the scripts of its jobs again:
 * with a limit of 700 a city stood a fifth later.
 */
export const PHONE_WORN_MS = 2000;

// After how many milliseconds a worker that never came up is started again, at its first try, its second and so on, before its script is taken for broken: many
// workers that all fetch the modules of a large script at once can have more to ask for than the browser takes, and one of them goes without.
const STARTS_AGAIN = [150, 500, 1500];

const ORDINARY = 200, // milliseconds a job of cost 1 is taken to last until one has been done
  LONG = 120, // from how many on a job is not to hold the last worker once somebody moves about
  STEP = 15; // and until a job done in steps has made way for one in a hurry

/**
 * The pool can use every logical processor the browser exposes beyond its main thread.
 *
 * @param {number} [cores] Logical processors; as many as `coresToUse` (runtime/device/device.js) says when left out.
 * @returns {number} One fewer than that, and at least 1.
 */
export function workerCapacity(cores = coresToUse()) {
  return Number.isFinite(cores) ? Math.max(1, Math.floor(cores) - 1) : 1;
}

/**
 * How many workers a page keeps once a visitor moves about in it: the frame, the sound, the graphics card's own process and the system
 * keep a core each, and what still comes of the world comes a little at a time.
 *
 * @param {number} [cores] Logical processors; as many as `coresToUse` (runtime/device/device.js) says when left out.
 * @returns {number} From 1 to 6.
 */
export function workersWhileMoving(cores = coresToUse()) {
  return Number.isFinite(cores) ? Math.min(6, Math.max(1, Math.floor(cores) - 4)) : 1;
}

/**
 * Route weighted jobs to FIFO workers. Each worker receives { job, input } and
 * replies with { result } or { error }, in order but for what is asked for in a `hurry`: that goes before all that waits, to the worker that will be free for it
 * first, and once there are to be fewer workers (`keepFewer`) one of them is kept free of long jobs that nobody is in a hurry for. How long a job lasts it learns by its name, the first of a worker, which may have much to read, apart from those after it; and
 * each answer tells the `number` of its request. Supply prestarted workers to
 * adopt them immediately. Supply startWorkers for a fixed pool, or createWorker
 * for a pool that grows with concurrent work up to maxWorkers. A broadcast
 * initializes every worker, so later jobs see the state it set.
 * Jobs given to doOnPage are done on the page where no worker can do them: written as generators (runtime/frames/in-steps.js),
 * a few milliseconds of a frame at a time, so that no page freezes for want of workers.
 * @param {object} [options] - Worker factories and scheduling settings.
 * @param {() => Worker} [options.createWorker] - Synchronously create one worker when demand grows.
 * @param {() => Worker[]} [options.startWorkers] - Start the fixed pool on first use.
 * @param {Worker[]} [options.initialWorkers] - Adopt already running workers.
 * @param {number} [options.maxWorkers] - Upper bound for an elastic pool.
 * @param {number} [options.idleMs] - Milliseconds before idle workers terminate.
 * @param {number} [options.wornMs] - Milliseconds of work after which a worker is let go as soon as it has nothing left to do, and
 *   the next job starts a fresh one. What finished jobs leave in a worker (what they built from, tables, a land's grids) is only
 *   collected when the browser gets to it, and on a phone three workers so filled weigh more than the page. For a pool that grows
 *   (`createWorker`); never, unless given. `setWornMs` changes it, `renew` lets all go so at once.
 * @param {(message: string) => void} [options.warn] - Receive worker startup and job failure messages.
 */
export function createPool({
  startWorkers,
  createWorker,
  initialWorkers,
  maxWorkers = workerCapacity(),
  idleMs = 20000, // keep warm workers across short streaming lulls and flight turnarounds before releasing them
  wornMs = Infinity,
  warn = message => console.warn(message),
} = {}) {
  const slots = [];
  const pageLoaders = new Map();
  const preparations = new Map();
  const lasts = new Map(); // by a job's name: about how many milliseconds the `first` of a worker takes, and one `later`; whether it `makesWay`, being done in steps
  const warm = new Map(); // by preparation: how many of the workers that hold it stay when the pool rests
  const elastic = typeof createWorker === 'function';
  let capacity = Number.isFinite(maxWorkers) ? Math.max(1, Math.floor(maxWorkers)) : 1;
  let broken = !elastic && typeof startWorkers !== 'function',
    replyObservers = null,
    idleDelay = idleMs,
    wornAfter = wornMs,
    idle = 0,
    held = 0,
    asked = 0, // jobs so far
    isMovedIn = false, // whether somebody goes about in what was made
    isHurrying = false;

  const pooled = () => !broken;
  const poolSize = () => slots.length;
  /** How many workers there may be at once. */
  const mostWorkers = () => Math.max(capacity, slots.length);
  const onPage = job => pageLoaders.has(job);
  /** Whether `run` can have this job done, by a worker or a little a frame by the page. */
  const takes = job => pooled() || onPage(job);

  function end({ worker }) {
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
  }
  function rest() {
    slots.forEach(end);
    slots.length = 0;
  }
  const letPass = () => {
    for (const preparation of preparations.values()) if (preparation.passes) preparation.input = null;
  };
  // After a while without work: all go but those that are to stay warm.
  function goIdle() {
    letPass();
    const stay = new Set();
    for (const [name, count] of warm)
      slots
        .filter(slot => slot.holds.has(name) && !slot.worn)
        .slice(0, count)
        .forEach(slot => stay.add(slot));
    for (const slot of slots) if (!stay.has(slot)) end(slot);
    slots.splice(0, slots.length, ...stay);
  }
  /**
   * Keep some workers when the pool lets the others go for want of work: those that hold a preparation, so that a job which needs it and whose first run on
   * a worker costs far more than any later one is never the first.
   *
   * @param {string} name The preparation, as `run` takes it for its `needs`.
   * @param {number} count How many of them stay.
   */
  function keepWarm(name, count) {
    warm.set(name, count);
  }
  // Lets a worn worker go once it has nothing left to do. A fixed pool keeps its workers: nothing could start another.
  function endWorn(slot) {
    if (!slot.worn || slot.ahead || slot.tasks.length || !elastic || !slots.includes(slot)) return;
    slots.splice(slots.indexOf(slot), 1);
    end(slot);
  }
  /**
   * Let every worker go as soon as it has done the jobs it was given; jobs asked for from now on start fresh ones. For the end of a
   * stage whose tables and grids the next has no use for. Those that `successors` started stay, and take over.
   * Only where workers are let go for their wear (`wornMs`): elsewhere they are kept, warm, and it does nothing.
   *
   * @returns {boolean} Whether they go.
   */
  function renew() {
    if (!Number.isFinite(wornAfter)) return false;
    for (const slot of [...slots]) {
      if (slot.ahead) {
        slot.ahead = false;
        continue;
      }
      slot.worn = true;
      endWorn(slot);
    }
    return true;
  }
  /**
   * Start the workers that are to take over at the next `renew`, while the ones before them are still at their stage: a worker that is
   * started only when it is wanted, and then fetches the script of its job, keeps the page waiting. They come on top of `maxWorkers`
   * and are given nothing until then. As `renew`, only where workers are let go for their wear.
   *
   * @param {string[]} jobs The jobs whose scripts they fetch meanwhile.
   * @param {number} [count=2] How many, at most `maxWorkers`.
   */
  function successors(jobs, count = 2) {
    if (!Number.isFinite(wornAfter) || !elastic || broken || !slots.length) return;
    for (let left = Math.min(count, capacity) - slots.filter(slot => slot.ahead).length; left > 0; left--) {
      try {
        attach(createWorker());
      } catch {
        return; // then they are started when they are wanted
      }
      const slot = slots.at(-1);
      slot.ahead = true;
      for (const job of jobs) fetchFor(slot, job);
    }
  }
  // Whether there are more workers than there may be, and this one has nothing to do: each holds what it built from.
  const isSpare = slot => elastic && slots.length > capacity && !slot.tasks.length && !slot.ahead && !isWarm(slot);
  const isWarm = slot =>
    [...warm].some(([name, count]) => slot.holds.has(name) && slots.filter(({ holds }) => holds.has(name)).length <= count);
  function endSpare(slot) {
    if (!isSpare(slot)) return;
    slots.splice(slots.indexOf(slot), 1);
    end(slot);
  }
  /**
   * From now on have no more workers than this: for a world that stands and is walked in, after it was raised by as many as the device has. What they were
   * given is done; whoever then has nothing left to do goes, with all it held, but for those of `keepWarm`. For a pool that grows (`createWorker`).
   *
   * @param {number} [count] At least 1; as many as `workersWhileMoving` says unless given. It never becomes more than it was.
   */
  function keepFewer(count = workersWhileMoving()) {
    capacity = Math.min(capacity, Math.max(1, Math.floor(count)));
    isMovedIn = true;
    letPass();
    for (const slot of [...slots]) endSpare(slot);
  }
  /** Change after how many milliseconds of work a worker is let go at its next rest. */
  function setWornMs(ms) {
    if (ms > 0) wornAfter = ms;
  }
  function giveUp(reason) {
    if (broken) return;
    warn(`pool: ${reason}; the work is done on the page from now on`);
    broken = true;
    const waiting = slots.flatMap(slot => slot.tasks);
    clearTimeout(idle);
    rest();
    for (const task of waiting) task.refuse(new Error('pool: ' + reason));
  }
  // Another worker, a little later, for one whose script never came, with the jobs it was given; those whose input went over to it for good are lost.
  function startAgain(slot) {
    if (!elastic || slot.answered || slot.tries >= STARTS_AGAIN.length) return false;
    end(slot);
    slot.isDown = true;
    setTimeout(() => {
      if (broken || !slots.includes(slot)) return;
      try {
        hear(slot, createWorker());
      } catch (error) {
        giveUp(error.message);
        return;
      }
      slot.isDown = false;
      const waiting = slot.tasks;
      slot.tasks = waiting.filter(({ input }) => input);
      for (const { job, input, number, isUrgent } of slot.tasks)
        slot.worker.postMessage({ job, input: input.sent, number, isUrgent }, input.transfer);
      for (const task of waiting) if (!task.input) task.refuse(new Error('pool: a worker could not start'));
    }, STARTS_AGAIN[slot.tries++]);
    return true;
  }
  function hear(slot, worker) {
    slot.worker = worker;
    worker.onmessage = ({ data }) => (data?.isUp ? slot.comesUp() : finish(slot, data));
    worker.onerror = event => (!event.message && startAgain(slot)) || giveUp(event.message || 'a worker could not start');
    worker.onmessageerror = () => giveUp('an answer could not be read');
  }
  function attach(worker) {
    const slot = {
      worker,
      tasks: [],
      holds: new Set(),
      did: new Set(), // the names of the jobs it was given
      worked: 0,
      since: 0,
      answered: false,
      tries: 0,
      isDown: false,
      told: false,
      worn: false,
      ahead: false,
    };
    slot.up = new Promise(resolve => (slot.comesUp = resolve));
    hear(slot, worker);
    slots.push(slot);
  }
  function grow() {
    if (!elastic || broken || slots.length >= capacity) return;
    try {
      attach(createWorker());
    } catch (error) {
      if (!slots.length) giveUp(error.message);
      else capacity = slots.length; // A browser resource limit can be lower than its hardware count.
    }
  }
  function adopt(workers) {
    for (const worker of workers) attach(worker);
    if (!workers.length || workers.some(worker => worker.failed)) giveUp('the workers could not start');
    else restWhenIdle();
  }
  function restWhenIdle() {
    clearTimeout(idle);
    if (slots.length && !held && slots.every(slot => !slot.tasks.length)) idle = setTimeout(goIdle, idleDelay);
  }
  /** Change how long idle workers stay alive before terminating, rescheduling any active idle wait. */
  function setIdleMs(ms) {
    if (!Number.isFinite(ms) || ms < 0) return;
    idleDelay = ms;
    restWhenIdle();
  }
  function keepAwake(until) {
    held++;
    clearTimeout(idle);
    const release = () => {
      held--;
      restWhenIdle();
    };
    until.then(release, release);
  }
  function refusal(job, reason) {
    warn(`pool: ${job} refused (${reason}); worked out on the page instead`);
    return new Error(`pool: ${job}: ${reason}`);
  }
  // Jobs queued after a failed preparation must reject, up to the next attempt to prepare this worker.
  function spoil(slot, name) {
    for (const later of slot.tasks) {
      if (later.prepares === name) return;
      if (later.needs === name) later.spoiled = name;
    }
    slot.holds.delete(name);
  }
  function finish(slot, answer) {
    const at = slot.tasks.findIndex(({ number }) => number === answer.number),
      [task] = slot.tasks.splice(Math.max(0, at), 1), // (a worker that tells no number answers in order)
      now = performance.now(),
      told = answer.doneAt - performance.timeOrigin, // by the worker itself: a busy page hears of several jobs at once, and would take all but the first for done in no time
      ended = told >= slot.since && told < now ? told : now;
    slot.answered = true;
    slot.comesUp(); // (one that was started before this pool may have said so to nobody)
    learn(task, ended - slot.since, answer.yields);
    slot.worked += ended - slot.since;
    slot.since = ended;
    if (slot.worked >= wornAfter && !slot.told) slot.worn = true;
    if (answer.error && task.prepares) spoil(slot, task.prepares);
    if (answer.error) task.refuse(refusal(task.job, answer.error));
    else if (task.spoiled) task.refuse(refusal(task.job, `its preparation, ${task.spoiled}, failed`));
    else task.keep(answer.result);
    endWorn(slot);
    if (slots.includes(slot)) endSpare(slot);
    restWhenIdle();
    if (replyObservers) for (const observe of replyObservers) observe(answer);
  }
  const waitsForIts = (slot, needs) => slot.tasks.some(task => needs && task.prepares === needs && !task.isUrgent);
  function send(slot, job, input, transfer, cost = 1, needs = null, prepares = null) {
    // (what it needs must have come first: that is asked for in the same hurry, unless it waits there already)
    const isUrgent = isHurrying && !waitsForIts(slot, needs),
      number = ++asked;
    return new Promise((keep, refuse) => {
      try {
        if (!slot.isDown) slot.worker.postMessage({ job, input, number, isUrgent }, transfer);
      } catch (error) {
        if (prepares) slot.holds.delete(prepares);
        refuse(refusal(job, error.message));
        return;
      }
      if (!slot.tasks.length) slot.since = performance.now();
      slot.tasks.push({
        job,
        input: slot.answered || (transfer.length && !slot.isDown) ? null : { sent: input, transfer },
        keep,
        refuse,
        cost,
        needs,
        prepares,
        isFirst: !slot.did.has(job),
        spoiled: null,
        number,
        isUrgent,
      });
      slot.did.add(job);
      clearTimeout(idle);
    });
  }
  function awake() {
    if (!broken && !slots.length) {
      try {
        if (elastic) grow();
        else adopt(startWorkers());
      } catch (error) {
        giveUp(error.message);
      }
    }
    return slots;
  }
  const preparationOf = name => preparations.get(name) ?? { input: undefined, cost: 1, job: name };
  const noWorkers = () => Promise.reject(new Error('pool: no workers'));
  const unheard = () => {};
  function learn({ job, isFirst }, took, makesWay = false) {
    const known = lasts.get(job) ?? {},
      which = isFirst ? 'first' : 'later';
    lasts.set(job, { ...known, makesWay, [which]: (known[which] ?? took) * 0.7 + took * 0.3 });
  }
  function lastsFor({ job, cost }, isFirst) {
    const { first, later } = lasts.get(job) ?? {};
    return (isFirst ? (first ?? later) : (later ?? first)) ?? cost * ORDINARY;
  }
  const isLong = task => !task.isUrgent && !lasts.get(task.job)?.makesWay && lastsFor(task, false) > LONG;
  // How much lies before `next` if it is given to it now, by what the jobs cost; for one in a hurry the milliseconds until it is done, with what this worker must
  // first be given for it, or already waits to work through.
  function load(slot, next) {
    if (!isHurrying) return slot.tasks.reduce((sum, task) => sum + task.cost, 0);
    const [first, ...others] = slot.tasks,
      { needs } = next,
      toRead = !needs || slot.holds.has(needs) ? 0 : lastsFor(preparationOf(needs), true),
      own = toRead + lastsFor(next, !slot.did.has(next.job));
    if (!first) return own;
    const most = lasts.get(first.job)?.makesWay && !first.isUrgent ? STEP : lastsFor(first, first.isFirst),
      left = Math.max(most - (performance.now() - slot.since), most / 4, STEP); // (one that takes longer than usual may take longer still)
    // (where what it needs waits its turn, it waits with it, behind all that lies there)
    const upTo = waitsForIts(slot, needs) ? others.length : needs ? others.findLastIndex(({ prepares }) => prepares === needs) : -1;
    return others.reduce((sum, task, i) => (task.isUrgent || i <= upTo ? sum + lastsFor(task, task.isFirst) : sum), left + own);
  }
  // Long jobs leave one worker to whoever comes in a hurry.
  function sparing(taking, job, cost) {
    if (!isMovedIn || isHurrying || capacity < 3 || !isLong({ job, cost })) return taking;
    const held = taking.filter(slot => slot.tasks.some(isLong));
    return held.length >= capacity - 1 ? held : taking;
  }
  /**
   * What is asked for within this goes before all that waits: for what somebody waits for, as the place they are about to be set down in.
   * @template T
   * @param {() => T} ask Asks for jobs, at once.
   * @returns {T} What that gives.
   */
  function hurry(ask) {
    isHurrying = true;
    try {
      return ask();
    } finally {
      isHurrying = false;
    }
  }
  // Costs include both running and queued jobs. Dispatch immediately, even when the main thread is busy.
  // A worn worker is given nothing more while another can take it, so that it comes to its end; nor is one that is to take over later.
  const fresh = () => {
    const unworn = slots.filter(slot => !slot.worn && !slot.ahead);
    return unworn.length ? unworn : slots;
  };
  const leastBusy = (list, next) =>
    list.reduce((leastLoaded, candidate) => (load(candidate, next) < load(leastLoaded, next) ? candidate : leastLoaded));
  // Register the input to send once per worker before a job that names this preparation.
  // One that `passes` is let go of when the pool comes to rest, or is to have fewer workers: one that is started after that is sent none.
  function prepare(name, input, cost = 1, passes = false, job = name) {
    preparations.set(name, { input, cost, passes, job });
    for (const slot of slots) slot.holds.delete(name);
  }
  /**
   * Register a shared input on first demand. The factory runs once per pool and name,
   * only when workers are available. A later prepare() can replace the registered input.
   * @param {string} name - Preparation job needed by dependent jobs.
   * @param {Function} inputOf - Synchronous factory for the worker input.
   * @param {number} [cost] - Relative cost of installing it on one worker.
   * @param {string} [job] - The job that installs it, where many preparations share one: each house has its plan, and all are read alike.
   */
  function prepareOnce(name, inputOf, cost = 1, job = name) {
    if (pooled() && !preparations.has(name)) prepare(name, inputOf(), cost, false, job);
  }
  /**
   * Name the jobs the page does itself where no worker can.
   * @param {Record<string, () => Promise<{ jobs: object }>>} loaders - By a job's name, the module that does it, as attachWorker's loaders.
   */
  function doOnPage(loaders) {
    for (const [job, load] of Object.entries(loaders)) pageLoaders.set(job, load);
  }
  async function runOnPage(job, input) {
    const { jobs } = await pageLoaders.get(job)(),
      answer = await jobs[job](input);
    return isWork(answer) ? overFrames(answer) : answer;
  }
  function run(job, input, transfer = [], needs = null, cost = 1) {
    if (!onPage(job) || transfer.length) return runOnWorker(job, input, transfer, needs, cost);
    return broken ? runOnPage(job, input) : runOnWorker(job, input, transfer, needs, cost).catch(() => runOnPage(job, input));
  }
  function runOnWorker(job, input, transfer, needs, cost) {
    if (!awake().length) return noWorkers();
    if (elastic && slots.every(slot => slot.tasks.length || slot.worn || slot.ahead)) grow();
    const taking = sparing(fresh(), job, cost);
    const next = { job, cost, needs };
    let least = leastBusy(taking, next);
    if (needs && !least.holds.has(needs)) {
      const holding = taking.filter(slot => slot.holds.has(needs)),
        preparation = preparationOf(needs);
      if (holding.length && load(leastBusy(holding, next), next) <= load(least, next) + (isHurrying ? 0 : preparation.cost))
        least = leastBusy(holding, next);
      else {
        least.holds.add(needs);
        send(least, preparation.job, preparation.input, [], preparation.cost, null, needs).catch(unheard);
        if (!least.holds.has(needs)) return Promise.reject(new Error(`pool: ${job}: ${needs} could not be sent`));
      }
    }
    return send(least, job, input, transfer, cost, needs);
  }
  function runOrHere(job, inputOf, here, cost = 1, needs = null) {
    if (broken) return Promise.resolve().then(here);
    return run(job, inputOf(), [], needs, cost).catch(here);
  }
  function spread(name, count) {
    const preparation = preparations.get(name);
    if (!preparation) return;
    if (!awake().length) return;
    while (elastic && slots.length < Math.min(count, capacity)) grow();
    const others = slots.filter(slot => !slot.holds.has(name)),
      more = Math.min(count, slots.length) - (slots.length - others.length);
    for (const slot of others
      .sort((firstSlot, secondSlot) => load(firstSlot, preparation) - load(secondSlot, preparation))
      .slice(0, Math.max(0, more))) {
      slot.holds.add(name);
      send(slot, preparation.job, preparation.input, [], preparation.cost, null, name).catch(unheard);
    }
  }
  /**
   * To be waited for before the page goes at long work: a browser hands a worker its first jobs only once that worker is up and the page has a moment, so a page that is busy
   * just then holds up all of them.
   *
   * @param {number} [most=600] Milliseconds after which nobody waits any more, for a script that is long in coming.
   * @returns {Promise<void>} Kept when all workers there are have their jobs.
   */
  async function handedOver(most = 600) {
    let timer = 0;
    await Promise.race([Promise.all(slots.map(({ up }) => up)), new Promise(resolve => (timer = setTimeout(resolve, most)))]);
    clearTimeout(timer);
  }
  // The worker protocol reserves the load job for fetching a named job's implementation.
  function fetchFor(slot, job) {
    if (slot.holds.has(job)) return;
    send(slot, 'load', job, []).catch(unheard);
    slot.holds.add(job);
  }
  function ready(job) {
    for (const slot of awake()) fetchFor(slot, job);
  }
  /** Broadcast a job to every worker. Set `activeOnly` to reach existing workers without creating more. */
  function runOnEach(job, input, { activeOnly = false } = {}) {
    if (!activeOnly) {
      if (!awake().length) return noWorkers();
      while (elastic && slots.length < capacity) grow();
    }
    return Promise.all(
      slots.map(slot => {
        slot.told = true; // later jobs work from what it was told, so it is not let go for its wear, only by renew or idleness
        slot.worn = false;
        return send(slot, job, input, []);
      }),
    );
  }
  if (!broken && initialWorkers) adopt(initialWorkers);
  /** Observe each incoming reply, including replies from workers created after subscription. */
  function observeReplies(observe) {
    (replyObservers ??= new Set()).add(observe);
    return () => {
      replyObservers?.delete(observe);
      if (!replyObservers?.size) replyObservers = null;
    };
  }
  return {
    doOnPage,
    hurry,
    keepAwake,
    handedOver,
    keepFewer,
    keepWarm,
    mostWorkers,
    observeReplies,
    pooled,
    poolSize,
    prepare,
    prepareOnce,
    ready,
    renew,
    run,
    runOnEach,
    runOrHere,
    setIdleMs,
    setWornMs,
    spread,
    successors,
    takes,
  };
}
