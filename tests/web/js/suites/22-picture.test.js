// The picture view of "Algorithm vs. algorithm": numbered pieces, the intro, packed operations and the station.
'use strict';
const fs = require('fs');
const path = require('path');

module.exports = (t, { createEnv, read, loadOrder, WEB }) => {
  const html = read('web/index.html');
  const ALGOS = ['quick', 'merge', 'heap', 'shell', 'insertion', 'selection', 'bubble', 'radix'];
  const inOrder = (a) => a.every((v, i) => v === i);

  const boot = (lang) => {
    const env = createEnv({ seed: 9 });
    if (lang) { env.localStorage.setItem('csworkshop-lang', lang); env.window.location.reload = () => {}; env.load('js/i18n.js'); }
    env.globals.Image = class {}; // the picture never arrives: the race has to work anyway
    env.load('js/modules/picture.js'); env.load('js/modules/versus.js');
    const recorded = []; env.window.account = { record: (st, item) => recorded.push(`${st}:${item}`) };
    const stn = env.window.versusStation; stn.init();
    return { env, stn, recorded, P: env.window.Picture, V: env.window.Versus, el: (id) => env.document.getElementById(id) };
  };
  const { P, V, env: env0 } = boot();
  const frames = (env, until, step = 100) => { let now = 0; for (let i = 0; i < 6000 && !until(); i++) { now += step; env.rafs[env.rafs.length - 1](now); } };

  t.suite('picture · numbered pieces', () => {
    P.SIZES.forEach((n) => ['random', 'nearly-sorted', 'reversed'].forEach((dist) => t.test(`${n} pieces, ${dist}: every number appears once and out of order`, () => {
      const a = P.shuffled(dist, n, env0.random); t.ok(!inOrder(a)); t.ok(inOrder(a.slice().sort((x, y) => x - y))); t.eq(a.length, n);
    })));
    t.test('every size is a square grid, so pieces keep the shape of the picture', () => P.SIZES.forEach((n) => t.ok(Number.isInteger(Math.sqrt(n)))));
    P.SIZES.forEach((n) => ALGOS.forEach((algo) => t.test(`${algo} puts ${n} pieces back in place, and its packed operations replay the same`, () => {
      const input = P.shuffled('random', n, env0.random), run = V.trace(algo, input, true), a = input.slice();
      t.ok(inOrder(run.sorted)); t.eq(run.ops.length, run.comparisons + run.writes);
      run.ops.forEach((code) => { const op = V.unpack(code); if (op.t === 'swap') [a[op.i], a[op.j]] = [a[op.j], a[op.i]]; else if (op.t === 'set') a[op.i] = op.v; });
      t.ok(inOrder(a));
    })));
    t.test('packing keeps the operations exactly', () => {
      const input = P.shuffled('random', 64, env0.random);
      ALGOS.forEach((algo) => t.deepEq(V.trace(algo, input, true).ops.map(V.unpack), V.trace(algo, input).ops, algo));
      t.deepEq(V.unpack(V.pack(2, 1023, 1023)), { t: 'set', i: 1023, v: 1023 });
    });
  });

  t.suite('picture · what the learn cards say is true', () => {
    // How many places at each end are already right after a fraction of the work
    const after = (algo, part) => {
      const a = P.shuffled('random', 256, env0.random), ops = V.trace(algo, a, true).ops;
      ops.slice(0, Math.floor(ops.length * part)).forEach((c) => { const op = V.unpack(c); if (op.t === 'swap') [a[op.i], a[op.j]] = [a[op.j], a[op.i]]; else if (op.t === 'set') a[op.i] = op.v; });
      let top = 0, bottom = 0; while (top < 256 && a[top] === top) top++; while (bottom < 256 && a[255 - bottom] === 255 - bottom) bottom++;
      return { top, bottom };
    };
    ['quick', 'selection'].forEach((algo) => t.test(`${algo} finishes from the top`, () => { const r = after(algo, 0.7); t.ok(r.top > 40 && r.top > r.bottom, JSON.stringify(r)); }));
    ['heap', 'bubble'].forEach((algo) => t.test(`${algo} finishes from the bottom`, () => { const r = after(algo, 0.7); t.ok(r.bottom > 40 && r.bottom > r.top, JSON.stringify(r)); }));
    ['merge', 'radix'].forEach((algo) => t.test(`${algo} has nothing in place until the last pass`, () => { const r = after(algo, 0.65); t.ok(r.top < 10 && r.bottom < 10, JSON.stringify(r)); }));
  });

  t.suite('picture · intro and speed', () => {
    t.test('the picture, its numbers, the shuffle and the flip come in that order', () => {
      const seen = []; for (let ms = 0; ms < P.INTRO_MS; ms += 50) { const f = P.phaseAt(ms); if (seen[seen.length - 1] !== f.id) seen.push(f.id); t.ok(f.p >= 0 && f.p < 1); }
      t.deepEq(seen, ['whole', 'number', 'shuffle', 'flip']); t.eq(P.phaseAt(P.INTRO_MS), null); t.eq(P.INTRO_MS, 10000);
    });
    t.test('the intro plays by itself and leaves the pieces ready', () => {
      const { stn, env } = boot(); stn.setView('picture'); t.eq(stn.intro.phase.id, 'whole');
      frames(env, () => !stn.intro); t.eq(stn.intro, null); t.eq(stn.isRunning, false);
    });
    t.test('pressing Go skips the intro', () => { const { stn } = boot(); stn.setView('picture'); stn.start(); t.eq(stn.intro, null); t.eq(stn.isRunning, true); });
    t.test('with reduced motion there is no intro', () => { const { stn, env } = boot(); env.window.matchMedia = () => ({ matches: true }); stn.setView('picture'); t.eq(stn.intro, null); });
    t.test('Quick Sort takes a similar time with any number of pieces', () => {
      const secs = P.SIZES.map((n) => V.trace('quick', P.shuffled('random', n, env0.random), true).ops.length / P.rate(n, 60)); secs.forEach((s) => t.ok(s > 4 && s < 16, secs.join()));
    });
  });

  t.suite('picture · the station', () => {
    t.test('both lanes start from the same shuffled pieces', () => { const { stn } = boot(); stn.setView('picture'); t.eq(stn.array.length, 256); t.deepEq(stn.lanes.left.arr, stn.lanes.right.arr); });
    t.test('a full race puts both pictures together and is recorded', () => {
      const { stn, env, recorded } = boot(); stn.algos = { left: 'quick', right: 'merge' }; stn.pieces = 64; stn.setView('picture'); stn.speed = 100; stn.start(); frames(env, () => stn.finished);
      t.ok(stn.finished); t.ok(inOrder(stn.lanes.left.arr) && inOrder(stn.lanes.right.arr)); t.deepEq(recorded, ['versus:race', 'versus:picture']);
    });
    t.test('once there is a winner the rest can be skipped', () => {
      const { stn, env, el } = boot(); stn.pieces = 1024; stn.setView('picture'); t.eq(el('btnVsSkip').hidden, true);
      stn.start(); frames(env, () => !el('btnVsSkip').hidden); t.eq(stn.finished, false); t.ok(inOrder(stn.lanes.left.arr));
      stn.skip(); t.ok(stn.finished); t.ok(inOrder(stn.lanes.right.arr)); t.eq(el('btnVsSkip').hidden, true); t.eq(el('vsStatus').textContent, 'Terminado');
    });
    t.test('"few unique" gives way to random, because every piece has its own place', () => { const { stn } = boot(); stn.dist = 'few-unique'; stn.setView('picture'); t.eq(stn.dist, 'random'); });
    t.test('going back to bars restores the bars and their size', () => { const { stn, el } = boot(); stn.setView('picture'); stn.setView('bars'); t.eq(stn.array.length, 40); t.eq(stn.intro, null); t.eq(el('vsPieces').hidden, true); t.eq(el('vsSizeCtl').hidden, false); });
    t.test('the magnifier opens on the piece under the pointer and a second tap closes it', () => {
      const { stn } = boot(); stn.setView('picture'); stn.intro = null; const c = stn.lanes.left.canvas;
      c.dispatch('pointermove', { pointerType: 'mouse', clientX: 400, clientY: 100 }); t.deepEq(stn.lanes.left.lens, { x: 0.5, y: 0.25 });
      c.dispatch('pointerleave', { pointerType: 'mouse' }); t.eq(stn.lanes.left.lens, null);
      c.dispatch('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 }); t.ok(stn.lanes.left.lens); c.dispatch('pointerleave', { pointerType: 'touch' }); t.ok(stn.lanes.left.lens);
      c.dispatch('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 }); t.eq(stn.lanes.left.lens, null);
    });
    t.test('leaving during the intro stops it', () => {
      const env = createEnv(); env.globals.Image = class {}; env.load('js/modules/picture.js'); env.load('js/modules/versus.js');
      const { App } = env.load('js/app.js', ['App']); const app = new App(); app.init(); env.location.hash = '#/workshop/versus/play'; app.handleRoute();
      env.window.versusStation.setView('picture'); t.ok(env.window.versusStation.intro); env.location.hash = '#/area/algorithms'; app.handleRoute(); t.eq(env.window.versusStation.intro, null);
    });
    t.test('it speaks English', () => { const { stn, el } = boot('en'); stn.setView('picture'); t.includes(el('vsPhase').textContent, 'This is the picture'); });
  });

  t.suite('picture · files and wiring', () => {
    t.test('every picture on the page exists and stays light', () => {
      const ids = [...html.matchAll(/data-image="(\w+)"/g)].map((m) => m[1]); t.deepEq(ids, Object.keys(P.IMAGES));
      ids.forEach((id) => { const f = path.join(WEB, 'public', P.IMAGES[id]); t.ok(fs.existsSync(f), f); t.ok(fs.statSync(f).size < 260000, id); });
    });
    t.test('the piece counts offered are the ones of the model', () => t.deepEq([...html.matchAll(/data-pieces="(\d+)"/g)].map((m) => +m[1]), P.SIZES));
    t.test('it loads before the station that uses it', () => { const o = loadOrder(); t.ok(o.indexOf('js/modules/picture.js') >= 0 && o.indexOf('js/modules/picture.js') < o.indexOf('js/modules/versus.js')); });
    t.test('the README credits the painting', () => t.includes(read('README.md'), 'Wikimedia Commons'));
  });
};
