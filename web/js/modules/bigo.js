// CS Interactive Workshop - Big-O race
// Two views of the same idea, how cost grows with n:
//   time   six robots walk one step per tick; each one needs as many steps as its complexity says
//   space  six shelves hold the memory of a real algorithm, one box per cell, under a RAM limit.
//          Boxes are also given back, so the peak (what space complexity measures) stays marked.
// The model at the top is pure; BigOStation below only draws it.
(function (root) {
  // Rounds of halving n until one element is left
  const log2 = (n) => Math.ceil(Math.log2(n));

  const TIME = [
    { id: 'const', name: 'O(1)',       steps: () => 1 },
    { id: 'log',   name: 'O(log n)',   steps: (n) => log2(n) },
    { id: 'lin',   name: 'O(n)',       steps: (n) => n },
    { id: 'nlogn', name: 'O(n log n)', steps: (n) => n * log2(n) },
    { id: 'quad',  name: 'O(n²)',      steps: (n) => n * n },
    { id: 'exp',   name: 'O(2ⁿ)',      steps: (n) => Math.pow(2, n) }
  ];

  // Memory traces: each yields +1 (take a box) or -k (give k back), one operation per tick.
  // Generators, because the recursive ones are far too long to store for a large n.
  function* swapTwo() { yield 1; yield -1; }
  function* binarySearch(n) {
    // One stack frame per call; every call keeps half of the range
    yield 1;
    if (n > 1) yield* binarySearch(Math.floor(n / 2));
    yield -1;
  }
  function* mergeSort(n) {
    // Only the auxiliary array of each merge (the call stack adds a smaller O(log n))
    if (n < 2) return;
    const half = Math.floor(n / 2);
    yield* mergeSort(half);
    yield* mergeSort(n - half);
    for (let i = 0; i < n; i++) yield 1;
    yield -n;
  }
  function* fibonacci(n) {
    // One stack frame per call: 2ⁿ calls at most, but never more than n of them open at once
    yield 1;
    if (n > 1) { yield* fibonacci(n - 1); yield* fibonacci(n - 2); }
    yield -1;
  }
  function* keepAll(boxes) { for (let i = 0; i < boxes; i++) yield 1; yield -boxes; }

  const SPACE = [
    { id: 'const', name: 'O(1)',     what: T('Intercambiar dos variables', 'Swap two variables'),        peak: () => 1,                              trace: () => swapTwo() },
    { id: 'log',   name: 'O(log n)', what: T('Búsqueda binaria recursiva', 'Recursive binary search'),   peak: (n) => Math.floor(Math.log2(n)) + 1,  trace: binarySearch },
    { id: 'lin',   name: 'O(n)',     what: 'Merge Sort',                                                 peak: (n) => n,                             trace: mergeSort },
    { id: 'fib',   name: 'O(n)',     what: T('Fibonacci recursivo', 'Recursive Fibonacci'),              peak: (n) => n,                             trace: fibonacci },
    { id: 'quad',  name: 'O(n²)',    what: T('Tabla de n × n', 'An n × n table'),                        peak: (n) => n * n,                         trace: (n) => keepAll(n * n) },
    { id: 'exp',   name: 'O(2ⁿ)',    what: T('Todos los subconjuntos', 'Every subset'),                  peak: (n) => Math.pow(2, n),                trace: (n) => keepAll(Math.pow(2, n)) }
  ];

  const MIN_N = 4;
  const MAX_N = { time: 32, space: 16 };
  // Once only O(2ⁿ) is left and it needs longer than this, the race stops waiting for it
  const PATIENCE = 20;

  // Places like in a real race: same number of steps, same place
  function places(n) {
    const steps = TIME.map((c) => c.steps(n));
    return steps.map((s) => 1 + steps.filter((o) => o < s).length);
  }

  // One shelf doing one memory operation. States: run -> done | oom
  function shelfStep(shelf, ram) {
    if (shelf.state !== 'run') return;
    const op = shelf.trace.next();
    if (op.done) { shelf.state = 'done'; return; }
    if (shelf.live + op.value > ram) { shelf.state = 'oom'; return; }
    shelf.live += op.value;
    shelf.peak = Math.max(shelf.peak, shelf.live);
  }

  const locale = () => T('es-CR', 'en-US');
  const fmt = (n, digits = 0) => n.toLocaleString(locale(), { maximumFractionDigits: digits });
  // Large totals in words, so they fit next to a lane
  function fmtBig(n) {
    if (n >= 1e9) return T(`${fmt(n / 1e9, 1)} mil millones`, `${fmt(n / 1e9, 1)} billion`);
    if (n >= 1e6) return T(`${fmt(n / 1e6, 1)} millones`, `${fmt(n / 1e6, 1)} million`);
    return fmt(n);
  }
  // Each unit starts at two of it, so no text ever needs a singular
  function fmtDuration(s) {
    if (s < 120) return `${fmt(Math.ceil(s))} s`;
    if (s < 7200) return `${fmt(s / 60)} min`;
    if (s < 172800) return `${fmt(s / 3600)} h`;
    const days = s / 86400;
    if (days < 730) return T(`${fmt(days)} días`, `${fmt(days)} days`);
    return T(`${fmt(days / 365.25, 1)} años`, `${fmt(days / 365.25, 1)} years`);
  }

  // ── The robots: Bit's relatives, one vehicle per complexity, facing the finish line ──
  const wheel = (cx, cy, r) => `<g class="bo-wheel"><circle cx="${cx}" cy="${cy}" r="${r}" style="fill:var(--bo-tire)"/><path d="M${cx - r + 3} ${cy}h${2 * r - 6}M${cx} ${cy - r + 3}v${2 * r - 6}" style="stroke:var(--bo-plate)" stroke-width="2"/></g>`;
  const head = (tired) => `
    <path d="${tired ? 'M52 12q0-6 7-7' : 'M52 12V6'}" fill="none"/><circle cx="${tired ? 61 : 52}" cy="5" r="3.5" style="fill:var(--bo-bulb)"/>
    <rect x="28" y="22" width="6" height="10" rx="2" style="fill:var(--sun-y)"/><rect x="70" y="22" width="6" height="10" rx="2" style="fill:var(--sun-y)"/>
    <rect x="33" y="12" width="38" height="30" rx="7" style="fill:var(${tired ? '--bo-rust' : '--bo-plate'})"/>
    <rect x="39" y="18" width="27" height="17" rx="5" style="fill:var(--bo-screen)"/>
    <g stroke="none" style="fill:var(--bo-led)">${tired
      ? '<rect x="46" y="26" width="6" height="2.5" rx="1"/><rect x="56" y="26" width="6" height="2.5" rx="1"/>'
      : '<rect x="47" y="22" width="4.5" height="8" rx="2.2"/><rect x="57" y="22" width="4.5" height="8" rx="2.2"/>'}</g>`;
  const RIDES = {
    const: `<path class="bo-flame" d="M16 47 2 53l14 6z" style="fill:var(--sun-y)"/><path d="M20 44 10 38v10zM20 61 10 66V56z" style="fill:var(--tomato)"/><path d="M16 44h52q17 1 25 9-8 8-25 9H16z" style="fill:var(--bo-c)"/><path d="M76 46q6 7 0 14" fill="none"/>`,
    log: `<path d="M20 53 32 43h34l12 10z" style="fill:var(--bo-c)"/><path d="M72 45l8-7h5" fill="none"/>${wheel(20, 55, 8)}${wheel(78, 55, 8)}`,
    lin: `<path d="M10 57V48q0-5 5-5h62q12 1 13 8v6z" style="fill:var(--bo-c)"/><circle cx="85" cy="50" r="2.5" style="fill:var(--sun-y)"/>${wheel(27, 57, 7)}${wheel(72, 57, 7)}`,
    nlogn: `<rect x="18" y="41" width="60" height="9" rx="3" style="fill:var(--bo-c)"/><rect x="10" y="48" width="76" height="17" rx="8.5" style="fill:var(--bo-tire)"/>${[21, 39, 57, 75].map((x) => `<circle cx="${x}" cy="56.5" r="4.5" style="fill:var(--bo-plate)"/>`).join('')}`,
    quad: `<path d="M22 44h54q10 0 10 8v5H22z" style="fill:var(--bo-c)"/><path d="M81 45V32" stroke-width="4"/>${wheel(22, 51, 14)}${wheel(78, 57, 8)}`,
    exp: `<path d="M26 43h52l-6 9H32z" style="fill:var(--bo-c)"/><path d="M36 46l8 4M60 45l6 4" stroke-width="2"/>${wheel(52, 56, 8.5)}<g class="bo-smoke" stroke-width="2" style="fill:var(--bo-plate)"><circle cx="17" cy="41" r="5"/><circle cx="9" cy="31" r="3.5"/></g>`
  };
  const robot = (id) => `<svg viewBox="0 0 96 68" aria-hidden="true"><g stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${RIDES[id]}${head(id === 'exp')}</g></svg>`;

  class BigOStation {
    constructor() {
      this.mode = 'time';
      this.n = 8;
      this.speed = 10;
      this.ram = 64;
      this.isRunning = false;
      this.finished = false;
      this.raf = null;
      this.acc = 0;
      this.tick = 0;
      this.racers = [];
      this.shelves = [];
    }

    $(id) { return document.getElementById(id); }

    init() {
      if (!this.$('boStage')) return;
      const track = this.$('boTrack');
      track.innerHTML = TIME.map((c) => `
        <div class="bo-lane" data-id="${c.id}">
          <div class="bo-label"><b>${c.name}</b><span class="bo-count"></span></div>
          <div class="bo-road"><span class="bo-tag"></span><span class="bo-bot">${robot(c.id)}</span></div>
        </div>`).join('');
      this.laneEls = TIME.map((c) => {
        const el = track.querySelector(`[data-id="${c.id}"]`);
        return { el, count: el.querySelector('.bo-count'), tag: el.querySelector('.bo-tag'), bot: el.querySelector('.bo-bot') };
      });
      const store = this.$('boStore');
      store.innerHTML = SPACE.map((c) => `
        <div class="bo-shelf" data-id="${c.id}">
          <div class="bo-label"><b>${c.name}</b><span class="bo-what">${c.what}</span></div>
          <div class="bo-rack"><div class="bo-boxes"></div><div class="bo-info"><span class="bo-count"></span><span class="bo-state"></span></div></div>
        </div>`).join('');
      this.shelfEls = SPACE.map((c) => {
        const el = store.querySelector(`[data-id="${c.id}"]`);
        return { el, boxes: el.querySelector('.bo-boxes'), count: el.querySelector('.bo-count'), state: el.querySelector('.bo-state'), cells: [], live: 0, peak: 0 };
      });
      this.bind();
      this.setMode('time');
    }

    bind() {
      document.querySelectorAll('#boModes .subtab').forEach((btn) => btn.addEventListener('click', () => this.setMode(btn.dataset.mode)));
      document.querySelectorAll('#boRam .chip').forEach((btn) => btn.addEventListener('click', () => {
        document.querySelectorAll('#boRam .chip').forEach((b) => b.classList.toggle('active', b === btn));
        this.ram = parseInt(btn.dataset.ram, 10);
        this.reset();
      }));
      this.$('boN').addEventListener('input', (e) => { this.n = parseInt(e.target.value, 10); this.reset(); });
      // The speed can change in the middle of a run
      this.$('boSpeed').addEventListener('input', (e) => { this.speed = parseInt(e.target.value, 10); this.render(); });
      this.$('btnBoRun').addEventListener('click', () => (this.isRunning ? this.pause() : this.start()));
      this.$('btnBoReset').addEventListener('click', () => this.reset());
    }

    setMode(mode) {
      this.mode = mode === 'space' ? 'space' : 'time';
      const space = this.mode === 'space';
      document.querySelectorAll('#boModes .subtab').forEach((b) => b.classList.toggle('active', b.dataset.mode === this.mode));
      this.$('boTrack').hidden = space;
      this.$('boStore').hidden = !space;
      this.$('boRam').hidden = !space;
      this.$('boLegend').hidden = !space;
      this.n = Math.min(this.n, MAX_N[this.mode]);
      this.$('boN').max = MAX_N[this.mode];
      this.$('boN').value = this.n;
      this.reset();
    }

    // Back to the start with the current n (and RAM)
    reset() {
      this.halt();
      this.finished = false;
      this.acc = 0;
      this.tick = 0;
      const rank = places(this.n);
      this.racers = TIME.map((c, i) => ({ id: c.id, name: c.name, total: c.steps(this.n), done: 0, place: rank[i] }));
      this.shelves = SPACE.map((c) => ({ id: c.id, what: c.what, need: c.peak(this.n), trace: c.trace(this.n), live: 0, peak: 0, state: 'run' }));
      if (this.mode === 'space') this.buildBoxes();
      this.$('boResult').hidden = true;
      this.setStatus(T('Listo', 'Ready'));
      this.render();
    }

    buildBoxes() {
      this.shelfEls.forEach((s) => {
        s.boxes.innerHTML = '';
        s.cells = Array.from({ length: this.ram }, () => { const i = document.createElement('i'); s.boxes.appendChild(i); return i; });
        s.live = 0; s.peak = 0;
      });
    }

    start() {
      if (this.finished) this.reset();
      // On a phone the button is below the track: go back up so the run is not missed
      const stage = this.$('boStage');
      if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start' });
      this.isRunning = true;
      this.setButton();
      this.setStatus(T('¡Corriendo!', 'Running!'));
      let last = null;
      const frame = (now) => {
        if (!this.isRunning) return;
        if (last === null) last = now;
        this.acc += (this.speed * Math.min(100, now - last)) / 1000;
        last = now;
        const k = Math.floor(this.acc);
        this.acc -= k;
        if (k > 0) this.advance(k);
        if (this.isRunning) this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    }

    // k ticks: everybody makes the same number of steps (or memory operations)
    advance(k) {
      if (this.finished) return;
      if (this.mode === 'time') this.advanceRace(k);
      else this.advanceStore(k);
      this.render();
    }

    advanceRace(k) {
      const before = this.racers.filter((r) => r.done >= r.total).length;
      this.tick += k;
      this.racers.forEach((r) => { r.done = Math.min(r.total, this.tick); });
      const left = this.racers.filter((r) => r.done < r.total);
      if (left.length && this.racers.length - left.length > before && root.soundController) root.soundController.playTone(700, 'sine', 0.05, 0.4);
      const hopeless = left.length === 1 && left[0].id === 'exp' && (left[0].total - left[0].done) / this.speed > PATIENCE;
      if (!left.length || hopeless) this.finish(hopeless);
    }

    advanceStore(k) {
      for (let i = 0; i < k; i++) {
        this.tick++;
        this.shelves.forEach((s) => {
          const was = s.state;
          shelfStep(s, this.ram);
          if (was === 'run' && s.state === 'oom' && root.soundController) root.soundController.playTone(160, 'square', 0.18, 0.4);
        });
        // Fibonacci keeps calling itself long after the rest: its peak is already known
        if (!this.shelves.some((s) => s.state === 'run' && s.id !== 'fib')) { this.finish(false); return; }
      }
    }

    finish(hopeless) {
      this.finished = true;
      this.isRunning = false;
      this.raf = null;
      this.setButton();
      this.setStatus(T('Terminado', 'Finished'));
      const r = this.mode === 'time' ? this.raceResult(hopeless) : this.storeResult();
      this.$('boResult').hidden = false;
      this.$('boResultTitle').textContent = r.title;
      this.$('boResultText').textContent = r.text;
      const acc = root.account;
      if (acc) r.items.forEach((item) => acc.record('bigo', item));
      if (root.soundController) root.soundController.playSuccess();
    }

    raceResult(hopeless) {
      const quad = this.racers[4], exp = this.racers[5];
      if (hopeless) {
        const missing = exp.total - exp.done, eta = fmtDuration(missing / this.speed);
        return {
          title: T('O(2ⁿ) no llegó', 'O(2ⁿ) never made it'),
          text: T(
            `Con n = ${this.n}, O(n²) terminó en ${fmt(quad.total)} pasos. A O(2ⁿ) todavía le faltan ${fmt(missing)}: ${eta} a esta velocidad. Mejor no lo esperamos.`,
            `With n = ${this.n}, O(n²) finished in ${fmt(quad.total)} steps. O(2ⁿ) still has ${fmt(missing)} to go: ${eta} at this speed. Let's not wait for it.`
          ),
          items: ['race', 'forever']
        };
      }
      return {
        title: T('¡Llegaron todos!', 'Everyone made it!'),
        text: T(
          `Con n = ${this.n}, O(1) dio 1 paso y O(2ⁿ) dio ${fmt(exp.total)}. Sube n y mira a quién le afecta más.`,
          `With n = ${this.n}, O(1) took 1 step and O(2ⁿ) took ${fmt(exp.total)}. Raise n and see who suffers most.`
        ),
        items: ['race']
      };
    }

    storeResult() {
      const out = this.shelves.filter((s) => s.state === 'oom');
      const fib = this.shelves.find((s) => s.id === 'fib');
      const list = out.map((s) => T(`«${s.what}» pide ${fmt(s.need)} cajas`, `"${s.what}" needs ${fmt(s.need)} boxes`)).join(T(' y ', ' and '));
      const about = T(
        `Fibonacci recursivo tarda O(2ⁿ), pero nunca ocupó más de ${fib.peak} cajas a la vez.`,
        `Recursive Fibonacci takes O(2ⁿ) time, but it never held more than ${fib.peak} boxes at once.`
      );
      return out.length
        ? { title: T('¡Sin memoria!', 'Out of memory!'), text: T(`Hay ${this.ram} cajas de RAM: ${list}. ${about}`, `There are ${this.ram} boxes of RAM: ${list}. ${about}`), items: ['oom'] }
        : { title: T('¡Todos cupieron!', 'Everyone fit!'), text: T(`Con n = ${this.n}, a todos les alcanzan ${this.ram} cajas de RAM. ${about}`, `With n = ${this.n}, ${this.ram} boxes of RAM are enough for everyone. ${about}`), items: ['fits'] };
    }

    halt() {
      this.isRunning = false;
      if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
      this.raf = null;
      this.setButton();
    }

    pause() {
      this.halt();
      this.setStatus(T('En pausa', 'Paused'));
    }

    setStatus(text) { this.$('boStatus').textContent = text; }

    setButton() {
      const btn = this.$('btnBoRun');
      if (!btn) return;
      btn.innerHTML = this.isRunning
        ? `<svg class="ic"><use href="#i-pause"/></svg>${T('Pausar', 'Pause')}`
        : `<svg class="ic"><use href="#i-play"/></svg>${T('¡Arranquen!', 'Go!')}`;
      btn.classList.toggle('btn-danger', this.isRunning);
      btn.classList.toggle('btn-primary', !this.isRunning);
      this.$('boStage').classList.toggle('running', this.isRunning);
    }

    render() {
      this.$('boNVal').textContent = `n = ${this.n}`;
      this.$('boSpeedVal').textContent = T(`${this.speed} por segundo`, `${this.speed} per second`);
      if (this.mode === 'time') this.renderRace();
      else this.renderStore();
    }

    renderRace() {
      this.racers.forEach((r, i) => {
        const { el, count, tag, bot } = this.laneEls[i];
        const p = r.done / r.total, arrived = p >= 1;
        const asleep = this.finished && !arrived;
        count.textContent = T(`${fmt(r.done)} / ${fmtBig(r.total)} ${r.total === 1 ? 'paso' : r.total >= 1e6 ? 'de pasos' : 'pasos'}`, `${fmt(r.done)} / ${fmtBig(r.total)} ${r.total === 1 ? 'step' : 'steps'}`);
        bot.style.left = `calc((100% - var(--bo-bot-w)) * ${p.toFixed(4)})`;
        tag.textContent = arrived ? T(`${r.place}.º lugar`, `#${r.place}`)
          : this.tick || r.total / this.speed >= 120 ? T(`Faltan ${fmtDuration((r.total - r.done) / this.speed)}`, `${fmtDuration((r.total - r.done) / this.speed)} left`) : '';
        // The label sits on the side of the road the robot is not using
        tag.classList.toggle('at-start', p > 0.45);
        el.classList.toggle('arrived', arrived);
        el.classList.toggle('first', arrived && r.place === 1);
        el.classList.toggle('asleep', asleep);
      });
    }

    renderStore() {
      this.shelves.forEach((s, i) => {
        const d = this.shelfEls[i];
        const from = Math.min(d.live, s.live), to = Math.max(d.live, s.live);
        for (let c = from; c < to; c++) d.cells[c].classList.toggle('on', c < s.live);
        for (let c = d.peak; c < s.peak; c++) d.cells[c].classList.add('was');
        d.live = s.live; d.peak = s.peak;
        d.count.textContent = T(`${s.live} en uso · pico ${s.peak}`, `${s.live} in use · peak ${s.peak}`);
        d.state.textContent = s.state === 'oom' ? T('¡Sin memoria!', 'Out of memory!')
          : s.state === 'done' ? T('Terminó', 'Done')
            : this.finished ? T('Sigue llamándose', 'Still calling itself') : '';
        d.el.classList.toggle('oom', s.state === 'oom');
        d.el.classList.toggle('done', s.state === 'done');
      });
    }
  }

  root.BigO = { TIME, SPACE, MIN_N, MAX_N, PATIENCE, places, shelfStep, fmtBig, fmtDuration, robot, BigOStation };
  root.bigoStation = new BigOStation();
})(typeof window !== 'undefined' ? window : globalThis);
