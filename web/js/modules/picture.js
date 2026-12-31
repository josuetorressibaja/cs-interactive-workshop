// CS Interactive Workshop - Sorting a picture
// The picture view of "Algorithm vs. algorithm" (versus.js). The picture is cut into n pieces and
// each piece gets the number of the place where it belongs: 0 is the top left corner and n - 1 the
// bottom right one. Sorting the numbers puts the picture back together.
(function (root) {
  const SIZES = [64, 256, 1024];
  const RATIO = 9 / 16;
  const IMAGES = {
    starry: 'assets/pictures/starry-night.jpg',
    bit: 'assets/pictures/bit-workshop.svg',
    sunset: 'assets/pictures/sunset.jpg'
  };

  // Before the race: the picture, its numbers, the shuffle, and each number turning into its piece
  const PHASES = [
    { id: 'whole', ms: 1800, text: T('1 de 4 · Esta es la imagen que hay que armar.', '1 of 4 · This is the picture to put together.') },
    { id: 'number', ms: 2700, text: T('2 de 4 · Cada pieza recibe un número: su lugar.', '2 of 4 · Every piece gets a number: its place.') },
    { id: 'shuffle', ms: 3000, text: T('3 de 4 · Se revuelven, igual para los dos.', '3 of 4 · They are shuffled, the same for both.') },
    { id: 'flip', ms: 2500, text: T('4 de 4 · Cada número muestra su pedacito de imagen.', '4 of 4 · Every number shows its bit of the picture.') }
  ];
  const INTRO_MS = PHASES.reduce((s, p) => s + p.ms, 0);
  function phaseAt(ms) {
    let t = ms;
    for (const p of PHASES) { if (t < p.ms) return { id: p.id, text: p.text, p: t / p.ms }; t -= p.ms; }
    return null;
  }

  // The numbers 0..n-1, out of order
  function shuffled(dist, n, rnd = Math.random) {
    const a = Array.from({ length: n }, (_, i) => i);
    const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; };
    if (dist === 'reversed') return a.reverse();
    if (dist === 'nearly-sorted') { for (let k = 0; k < n / 10; k++) swap(Math.floor(rnd() * n), Math.floor(rnd() * n)); return a; }
    for (let i = n - 1; i > 0; i--) swap(i, Math.floor(rnd() * (i + 1)));
    return a;
  }

  // Operations per second. An n log n sort takes about the same time for any number of pieces:
  // from a minute at the slowest speed to three seconds at the fastest.
  const rate = (n, speed) => (2 * n * Math.log2(n)) / (60 * Math.pow(0.05, speed / 100));

  const images = {};
  // The picture as a canvas, ready to be cut (an SVG would be drawn again for every piece)
  function load(id, onReady) {
    if (images[id]) { if (images[id].canvas) onReady(); else images[id].waiting.push(onReady); return; }
    const entry = images[id] = { canvas: null, waiting: [onReady] };
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 960; c.height = 540;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      entry.canvas = c;
      entry.waiting.forEach((fn) => fn());
      entry.waiting = [];
    };
    // Without the picture the race still works with the numbers; the next visit tries again
    img.onerror = () => { delete images[id]; };
    img.src = IMAGES[id];
  }
  const get = (id) => (images[id] && images[id].canvas) || null;

  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => x * x * (3 - 2 * x);
  // Pieces turn one after another, from the top left corner to the bottom right one
  const wave = (p, k, n) => ease(clamp(p * 2.5 - (k / n) * 1.5));

  // One frame. o: { n, arr, img, numbers, hi, done, phase, lens, color }
  function draw(ctx, w, h, o) {
    const { n, arr, img } = o;
    const side = Math.sqrt(n), tw = w / side, th = h / side;
    const legible = th >= 11 && tw >= 17;
    const hue = (v) => `hsl(${Math.round(215 - (190 * v) / n)}, 78%, ${n > 256 ? 58 : 76}%)`;

    const number = (v, x, y, sx, tileW, tileH, text) => {
      ctx.fillStyle = hue(v);
      ctx.fillRect(x + (tileW * (1 - sx)) / 2, y, tileW * sx + 0.5, tileH + 0.5);
      if (!text || sx < 0.6) return;
      ctx.fillStyle = '#1b2027';
      ctx.font = `700 ${Math.min(tileH * 0.55, tileW * 0.36, 20)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(v + 1), x + tileW / 2, y + tileH / 2 + 0.5);
    };
    const piece = (v, x, y, sx, tileW, tileH) => {
      const sw = img.width / side, sh = img.height / side;
      ctx.drawImage(img, (v % side) * sw, Math.floor(v / side) * sh, sw, sh, x + (tileW * (1 - sx)) / 2, y, tileW * sx + 0.5, tileH + 0.5);
    };
    // turn: 0 shows the number, 1 shows the picture, and in between the piece is flipping
    const tile = (v, x, y, turn) => {
      const sx = Math.max(0.04, Math.abs(1 - 2 * turn));
      if (turn >= 0.5 && img) piece(v, x, y, sx, tw, th);
      else number(v, x, y, sx, tw, th, legible);
    };
    const X = (k) => (k % side) * tw, Y = (k) => Math.floor(k / side) * th;

    ctx.fillStyle = '#1b2027';
    ctx.fillRect(0, 0, w, h);
    const ph = o.phase;
    if ((ph && ph.id === 'whole') || (o.done && !o.numbers)) {
      if (img) ctx.drawImage(img, 0, 0, w, h);
      else for (let k = 0; k < n; k++) tile(k, X(k), Y(k), 0);
    } else if (ph && ph.id === 'number') {
      for (let k = 0; k < n; k++) tile(k, X(k), Y(k), 1 - wave(ph.p, k, n));
    } else if (ph && ph.id === 'shuffle') {
      const p = ease(clamp(ph.p * 1.25));
      for (let k = 0; k < n; k++) { const v = arr[k]; tile(v, X(v) + (X(k) - X(v)) * p, Y(v) + (Y(k) - Y(v)) * p, 0); }
    } else {
      const face = o.numbers ? 0 : 1;
      for (let k = 0; k < n; k++) tile(arr[k], X(k), Y(k), ph ? wave(ph.p, k, n) : face);
    }

    // What the algorithm is touching: tiny pieces get a mark big enough to see
    const mark = (list, colour) => list.forEach((k) => {
      const mw = Math.max(tw, 9), mh = Math.max(th, 9);
      ctx.strokeStyle = '#1b2027'; ctx.lineWidth = 5; ctx.strokeRect(X(k) + (tw - mw) / 2, Y(k) + (th - mh) / 2, mw, mh);
      ctx.strokeStyle = colour; ctx.lineWidth = 2.5; ctx.strokeRect(X(k) + (tw - mw) / 2, Y(k) + (th - mh) / 2, mw, mh);
    });
    if (o.hi && !o.done) { mark(o.hi.cmp || [], o.color('--sun-y', '#f5c518')); mark(o.hi.wr || [], o.color('--tomato', '#d8382e')); }

    if (o.lens && !ph) drawLens(ctx, w, h, o, side, tw, th, { number, piece });
  }

  // The magnifier: the pieces around the pointer, large, each with its number
  function drawLens(ctx, w, h, o, side, tw, th, paint) {
    const col = Math.min(side - 1, Math.floor(o.lens.x * side)), row = Math.min(side - 1, Math.floor(o.lens.y * side));
    const cw = 50, ch = 34, cols = 5, rows = 3, bw = cw * cols, bh = ch * rows;
    const px = (col + 0.5) * tw, py = (row + 0.5) * th;
    const x0 = Math.max(4, Math.min(w - bw - 4, px - bw / 2));
    const y0 = py > h / 2 ? Math.max(4, py - th / 2 - bh - 10) : Math.min(h - bh - 4, py + th / 2 + 10);
    ctx.fillStyle = '#1b2027';
    ctx.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = col + c - 2, l = row + r - 1;
      if (k < 0 || l < 0 || k >= side || l >= side) continue;
      const v = o.arr[l * side + k], x = x0 + c * cw, y = y0 + r * ch;
      if (o.img && !o.numbers) paint.piece(v, x, y, 1, cw, ch); else paint.number(v, x, y, 1, cw, ch, false);
      ctx.fillStyle = 'rgba(27, 32, 39, .82)'; ctx.fillRect(x + 6, y + ch / 2 - 8, cw - 12, 16);
      ctx.fillStyle = '#fff'; ctx.font = '700 11px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(v + 1), x + cw / 2, y + ch / 2 + 0.5);
    }
    ctx.strokeStyle = o.color('--sun-y', '#f5c518'); ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 2 * cw, y0 + ch, cw, ch);
    ctx.strokeRect(col * tw, row * th, tw, th);
  }

  root.Picture = { SIZES, RATIO, IMAGES, PHASES, INTRO_MS, phaseAt, shuffled, rate, load, get, draw };
})(typeof window !== 'undefined' ? window : globalThis);
