// The Big-O race: step counts, memory traces measured against real algorithms, and the station itself.
'use strict';

module.exports = (t, { createEnv, read, loadOrder }) => {
  const html = read('web/index.html');
  const css = read('web/css/styles.css');

  const boot = (lang) => {
    const env = createEnv();
    if (lang) { env.localStorage.setItem('csworkshop-lang', lang); env.window.location.reload = () => {}; env.load('js/i18n.js'); }
    env.load('js/modules/bigo.js');
    const recorded = [];
    env.window.account = { record: (st, item) => recorded.push(`${st}:${item}`) };
    const stn = env.window.bigoStation; stn.init();
    return { env, B: env.window.BigO, stn, recorded, text: (id) => env.document.getElementById(id).textContent };
  };
  const { B } = boot();
  const steps = (n) => B.TIME.map((c) => c.steps(n));
  const by = (id) => B.SPACE.find((s) => s.id === id);
  // Highest number of boxes held at once, and what is left at the end
  const measure = (trace) => { let live = 0, peak = 0, ops = 0; for (const d of trace) { live += d; peak = Math.max(peak, live); ops++; } return { live, peak, ops }; };

  t.suite('bigo · steps for each complexity', () => {
    t.test('n = 8', () => t.deepEq(steps(8), [1, 3, 8, 24, 64, 256]));
    t.test('n = 16', () => t.deepEq(steps(16), [1, 4, 16, 64, 256, 65536]));
    t.test('n = 32', () => t.deepEq(steps(32), [1, 5, 32, 160, 1024, 4294967296]));
    t.test('for every n of the slider the order never changes', () => {
      for (let n = B.MIN_N; n <= B.MAX_N.time; n++) steps(n).forEach((s, i, a) => t.ok(Number.isInteger(s) && (i === 0 || a[i - 1] <= s), `n=${n} #${i}`));
    });
    t.test('O(log n) is the number of halvings down to one element', () => {
      for (let n = B.MIN_N; n <= 32; n++) { let left = n, k = 0; while (left > 1) { left = Math.ceil(left / 2); k++; } t.eq(steps(n)[1], k, `n=${n}`); }
    });
    t.test('with n = 4, n² and 2ⁿ share fifth place; with n = 8 nobody ties', () => {
      t.deepEq(B.places(4), [1, 2, 3, 4, 5, 5]); t.deepEq(B.places(8), [1, 2, 3, 4, 5, 6]);
    });
    t.test('the table in Entiende has the same numbers', () => {
      const pane = html.slice(html.indexOf('id="tab-bigo"'), html.indexOf('MODULE: CONCURRENCY'));
      B.TIME.forEach((c) => {
        const cells = [8, 16, 32].map((n) => { const s = c.steps(n); return `<td>${s < 10000 ? s : String(s).replace(/\B(?=(\d{3})+$)/g, ' ')}</td>`; }).join('');
        t.includes(pane, `<tr><td>${c.name}</td>${cells}</tr>`);
      });
    });
  });

  t.suite('bigo · memory traces', () => {
    B.SPACE.forEach((s) => t.test(`${s.id}: the peak matches its formula and everything is given back`, () => {
      for (let n = B.MIN_N; n <= (s.id === 'exp' ? 12 : B.MAX_N.space); n++) {
        const m = measure(s.trace(n)); t.eq(m.peak, s.peak(n), `n=${n}`); t.eq(m.live, 0, `n=${n}`);
      }
    }));
    t.test('Fibonacci opens and closes one frame per real call, but never holds more than n', () => {
      let calls = 0; const fib = (n) => { calls++; return n < 2 ? n : fib(n - 1) + fib(n - 2); }; fib(16);
      const m = measure(by('fib').trace(16)); t.eq(m.ops, 2 * calls); t.eq(m.peak, 16); t.ok(calls > 3000 && calls < 65536);
    });
    t.test('binary search holds as many frames as a real worst case', () => {
      for (let n = 4; n <= 16; n++) {
        const deep = (size) => (size <= 1 ? 1 : 1 + deep(Math.floor(size / 2))); t.eq(by('log').peak(n), deep(n), `n=${n}`);
      }
    });
    t.test('Merge Sort asks for n log n boxes in total but its peak is n', () => {
      let asked = 0; for (const d of by('lin').trace(8)) if (d > 0) asked += d; t.eq(asked, 24); t.eq(by('lin').peak(8), 8);
    });
    t.test('a shelf stops at the RAM limit and keeps what it had', () => {
      const s = { trace: by('exp').trace(8), live: 0, peak: 0, state: 'run' };
      for (let i = 0; i < 100; i++) B.shelfStep(s, 64);
      t.eq(s.state, 'oom'); t.eq(s.live, 64); t.eq(s.peak, 64);
    });
  });

  t.suite('bigo · long numbers and waits', () => {
    t.test('big totals are written in words', () => { t.includes(B.fmtBig(4294967296), 'mil millones'); t.includes(B.fmtBig(1048576), 'millones'); t.eq(B.fmtBig(256), '256'); });
    t.test('waits pick a readable unit', () => {
      t.eq(B.fmtDuration(12), '12 s'); t.eq(B.fmtDuration(600), '10 min'); t.eq(B.fmtDuration(36000), '10 h');
      t.eq(B.fmtDuration(864000), '10 días'); t.ok(/^13[.,]6 años$/.test(B.fmtDuration(4294967296 / 10)), B.fmtDuration(429496729.6));
    });
  });

  t.suite('bigo · the station', () => {
    const run = (stn, env) => { stn.start(); let now = 0; for (let i = 0; i < 5000 && !stn.finished; i++) { now += 100; env.rafs[env.rafs.length - 1](now); } };
    t.test('with n = 8 everyone arrives and the race is recorded', () => {
      const { stn, env, recorded, text } = boot(); run(stn, env);
      t.ok(stn.finished); t.eq(stn.isRunning, false); t.eq(stn.racers.every((r) => r.done === r.total), true);
      t.eq(text('boResultTitle'), '¡Llegaron todos!'); t.deepEq(recorded, ['bigo:race']);
    });
    t.test('with n = 32 the race stops waiting for O(2ⁿ) once the rest is in', () => {
      const { stn, env, recorded, text } = boot(); stn.n = 32; stn.speed = 100; stn.reset(); run(stn, env);
      t.eq(stn.racers.filter((r) => r.done < r.total).map((r) => r.id).join(), 'exp');
      t.ok(stn.tick >= 1024); t.eq(text('boResultTitle'), 'O(2ⁿ) no llegó'); t.ok(/^1\D?024 \/ 4[.,]3 mil millones de pasos$/.test(stn.laneEls[5].count.textContent.replace(/^1\D?\d{3}/, '1024')), stn.laneEls[5].count.textContent); t.deepEq(recorded, ['bigo:race', 'bigo:forever']);
    });
    t.test('everybody makes the same number of steps per tick', () => {
      const { stn } = boot(); stn.advance(7); t.deepEq(stn.racers.map((r) => r.done), [1, 3, 7, 7, 7, 7]);
    });
    t.test('the warehouse with n = 8 and 64 boxes: the table fits, the subsets do not', () => {
      const { stn, env, recorded, text } = boot(); stn.setMode('space'); run(stn, env);
      const st = Object.fromEntries(stn.shelves.map((s) => [s.id, s.state]));
      t.deepEq(st, { const: 'done', log: 'done', lin: 'done', fib: 'run', quad: 'done', exp: 'oom' });
      t.eq(text('boResultTitle'), '¡Sin memoria!'); t.includes(text('boResultText'), 'Todos los subconjuntos'); t.includes(text('boResultText'), '8 cajas a la vez');
      t.deepEq(recorded, ['bigo:oom']);
    });
    t.test('n = 9 no longer fits the table in 64 boxes', () => {
      const { stn, env } = boot(); stn.setMode('space'); stn.n = 9; stn.reset(); run(stn, env);
      t.eq(stn.shelves.find((s) => s.id === 'quad').state, 'oom');
    });
    t.test('with n = 4 all six fit', () => {
      const { stn, env, recorded, text } = boot(); stn.setMode('space'); stn.n = 4; stn.ram = 32; stn.reset(); run(stn, env);
      t.eq(text('boResultTitle'), '¡Todos cupieron!'); t.deepEq(recorded, ['bigo:fits']);
    });
    t.test('the drawn boxes match the model at every tick', () => {
      const { stn } = boot(); stn.setMode('space');
      for (let k = 0; k < 60; k++) {
        stn.advance(1);
        stn.shelves.forEach((s, i) => {
          const c = stn.shelfEls[i].cells; t.eq(c.length, 64);
          t.eq(c.filter((x) => x.classList.contains('on')).length, s.live, `${s.id} tick ${k}`); t.eq(c.filter((x) => x.classList.contains('was')).length, s.peak, `${s.id} tick ${k}`);
        });
      }
    });
    t.test('switching to space lowers n to what the warehouse allows', () => {
      const { stn, env } = boot(); stn.n = 32; stn.reset(); stn.setMode('space'); t.eq(stn.n, 16); t.eq(env.document.getElementById('boN').max, 16);
      t.eq(env.document.getElementById('boTrack').hidden, true); t.eq(env.document.getElementById('boStore').hidden, false);
    });
    t.test('changing mode or n in the middle of a run goes back to the start', () => {
      const { stn } = boot(); stn.start(); stn.advance(5); stn.setMode('space'); t.eq(stn.isRunning, false); t.eq(stn.tick, 0);
    });
    t.test('pausing keeps the progress and leaving the station pauses', () => {
      const env = createEnv(); env.load('js/modules/bigo.js');
      const { App } = env.load('js/app.js', ['App']); const app = new App(); app.init();
      env.location.hash = '#/workshop/bigo/play'; app.handleRoute();
      const stn = env.window.bigoStation; stn.start(); stn.advance(4); t.eq(stn.isRunning, true);
      env.location.hash = '#/area/algorithms'; app.handleRoute();
      t.eq(stn.isRunning, false); t.eq(stn.tick, 4); t.eq(env.document.getElementById('boStatus').textContent, 'En pausa');
    });
    t.test('starting from below the track scrolls back up to it', () => {
      const { stn, env } = boot(); const stage = env.document.getElementById('boStage'); let calls = 0; stage.scrollIntoView = () => { calls++; };
      stn.start(); t.eq(calls, 0); stn.pause();
      stage.getBoundingClientRect = () => ({ top: -300 }); stn.start(); t.eq(calls, 1);
    });
    t.test('it speaks English', () => {
      const { stn, env, text } = boot('en'); stn.n = 32; stn.speed = 100; stn.reset(); run(stn, env);
      t.eq(text('boResultTitle'), 'O(2ⁿ) never made it'); t.includes(text('boResultText'), 'days at this speed');
      stn.setMode('space'); run(stn, env); t.eq(text('boResultTitle'), 'Out of memory!'); t.ok(!/[áéíóúñ¿¡]/.test(text('boResultText')));
    });
  });

  t.suite('bigo · page wiring', () => {
    t.test('it is a station of the algorithms bench, with its card, pane, steps and checklist', () => {
      const { MODULES, MODULE_ORDER, GUIDE_LINES, TOURS } = createEnv().load('js/app.js', ['MODULES', 'MODULE_ORDER', 'GUIDE_LINES', 'TOURS']);
      t.eq(MODULES.bigo.area, 'algorithms'); t.eq(MODULE_ORDER[2], 'bigo'); t.ok(loadOrder().includes('js/modules/bigo.js'));
      t.ok(GUIDE_LINES.bigo.play && GUIDE_LINES.bigo.learn && GUIDE_LINES.bigo.build);
      TOURS.bigo.forEach((s) => t.includes(html, `id="${s.sel.slice(1)}"`));
      t.includes(html, '<a href="#/workshop/bigo" class="station-card" data-tab="bigo"');
      ['play', 'learn', 'build'].forEach((s) => t.ok(new RegExp(`id="tab-bigo"[\\s\\S]*?data-step="${s}"[\\s\\S]*?MODULE: CONCURRENCY`).test(html), s));
      const env = createEnv(); env.load('js/progress.js');
      t.deepEq(env.window.Progress.CHECKLISTS.bigo.items.map((i) => i.id), ['race', 'forever', 'oom', 'fits']);
    });
    t.test('the slider limits match the model', () => t.includes(html, `id="boN" min="${B.MIN_N}" max="${B.MAX_N.time}" value="8"`));
    t.test('every robot is drawn and the wooden theme has its own colours', () => {
      const all = B.TIME.map((c) => B.robot(c.id)); t.eq(new Set(all).size, 6); all.forEach((s) => t.notIncludes(s, 'undefined'));
      t.includes(css, ':root[data-theme="madera"] .bo-track');
    });
  });
};
