/*! Second Chair: the animated mark on the Made with Merritt project tile. Direction 2A.2, Momentum. No dependencies.
 *
 *  THE IDEA  Two objects taking turns to lead. The play sets off into the phone; the phone receives it and turns to face us,
 *  a phone with a play on its screen. Then the phone turns on and the play is let go; the phone passes edge-on through it,
 *  opens on its other side, and the play is last home. It is the logo again.
 *
 *  THE MECHANISM  The phone is one rigid thing. Its angle decides everything else about it: where it stands, how wide it
 *  looks, its slant, its corners, its light. Only the angle is animated, so its parts can't drift out of step.
 *
 *  HOW IT SITS  The tile's picture (a JPEG with the icon in the middle) is never touched. This draws a vector mark
 *  exactly over the one in the picture, on a small patch of the icon's own background. If this file doesn't load, the
 *  picture doesn't load, or the visitor prefers reduced motion, nothing is drawn and the picture is what they see.
 *
 *  USE  <div class="mwm-card-image" data-second-chair-mark="assets/second-chair-card-icon.jpg" ...>
 *  It mounts itself on every element with that attribute (its value is the picture to wait for).
 *  By hand: const mark = SecondChairMark.mount(element); ... mark.destroy();
 */
(function (root) {
  'use strict';

  /* ================================================ things to adjust ================================================ */
  const CONFIG = {
    speed: 1,          // 1.2 is a fifth faster. The rest is not affected
    hold: 5,           // seconds of stillness between movements
    firstHold: 1.5,    // seconds of stillness when the tile first comes into view, or comes back
    visible: 0.5,      // how much of the tile has to be on screen for it to move

    /* When. Each key is [seconds, value, speed at that moment]; in between, position, speed and acceleration are continuous. */
    length: 2.2,
    turn: [[.1, 0, 0], [.74, 23, 14], [1.08, 30, 48], [2.04, 180, 0]], // the phone's angle in degrees: 0 the logo, 26 faces us, 116 edge-on, 180 the logo
    go: [[.04, 0, 0], [.7, 1, 0], [1.14, 1, 0], [1.52, .42, -2.3], [2.12, 0, 0]], // the play's place: 0 in the logo, 1 on the phone's screen
    shrink: [[.1, 0, 0], [.76, 1, 0], [1.13, 1, 0], [1.52, .44, -2.3], [2.14, 0, 0]], // the play's size: 0 as in the logo, 1 as on the screen
    pull: 10,          // how far the play draws back before it sets off, in units of 1024. 14 is one pixel on the tile
    pullTime: .15,     // and how long it takes

    /* Where. Units are 1024ths of the icon. */
    small: .45,        // the play's size on the screen
    seat: -19,         // its middle, from the phone's middle: a little left, because a triangle's weight is at its base
    centre: 512,       // the phone's middle when it faces us
    lead: 0,           // how eagerly it moves to the middle of the icon as it turns to face us. 0: evenly. 8: early, which keeps the icon balanced
    hinge: 0,          // 1: from there on it turns on its near edge, like a door, so that edge is already in place when the phone opens. 0: it turns about its middle
    late: 0,           // degrees it turns past facing us before that edge starts to come in
    post: 500,         // only with hinge 0: its middle when it is edge-on
    tall: 345,         // half its height when it faces us
    wide: 168,         // half its width when it faces us
    corner: 64,        // its corner radius when it faces us
    thick: 29,         // half its thickness
    swell: 6,          // how much taller it gets as its near edge comes round
    stick: 0,          // 1: while it is on the screen, the play foreshortens with the phone. 0: it stays flat
    light: 0           // 1: the phone lightens as it faces us and darkens edge-on. 0: flat colour
  };
  /* Where the icon is in the picture (1200 x 900): in the middle, 20% bigger than in the first picture, which had the name beside it. */
  const PICTURE = { width: 1200, height: 900, x: 438.66, y: 288.66, size: 322.68 };

  /* =============================== the artwork: "Icons/Second Chair icon.svg", 1024 units =============================== */
  const PHONE_PATH = 'M526.69 154.02C513.09 157.02 501.92 163.37 492.08 173.70C484.55 181.65 479.46 190.93 476.32 202.23L474.71 208.17L474.71 815.86L476.32 821.79C479.73 834.21 485.74 844.33 494.67 852.84C503.25 861.00 512.67 866.38 523.76 869.38C528.09 870.56 531.16 870.91 539.95 870.91C551.67 870.98 555.92 870.21 564.99 866.44C570.44 864.21 752.05 760.19 762.16 753.56C778.63 742.67 791.96 725.09 798.44 705.76C803.75 690.00 803.33 705.69 803.33 512.01C803.33 348.26 803.26 338.29 802.07 332.01C800.54 323.91 796.91 312.89 793.63 306.40C787.07 293.28 774.93 279.12 763.91 271.59C756.51 266.49 570.51 159.81 565.41 157.72C557.25 154.30 551.95 153.26 542.04 152.98C534.64 152.77 531.36 152.98 526.69 154.02Z';
  const PLAY_PATH = 'M394.76 299.77C351.22 274.80 313.26 253.31 310.40 252.12C302.45 248.70 296.94 247.52 287.73 247.10C269.31 246.33 252.42 252.82 239.17 265.73C229.75 274.93 224.24 284.56 220.89 297.61L219.35 303.75L219.35 720.28L220.89 726.42C224.24 739.46 229.75 749.09 239.17 758.30C252.42 771.21 269.31 777.70 287.73 776.93C296.94 776.51 302.45 775.33 310.40 771.91C313.26 770.65 351.29 749.23 394.82 724.18L571.90 622.52C625.07 591.96 670.35 565.59 672.51 563.99C684.65 554.64 693.44 540.69 696.58 525.62C698.12 518.29 698.12 505.73 696.58 498.41C693.44 483.41 684.65 469.38 672.51 460.03C670.35 458.43 625.07 432.06 571.90 401.50Z';
  const PLAY = ['#832fe7', '#7627d6'], PHONE = ['#6b41ee', '#5e35d8'], PALE = '#cfe7fd', GROUND = ['#1e1c49', '#111029'];
  const LIT = '#8a5cff', DIM = '#100c38', WHITE = '#ffffff', GLINT = .2; // GLINT: how strong the light is at most

  /* The phone in the logo, as measured from the drawing: its middle, half its width, half its height, the slant of its top
     edge, and its left and right corners. */
  const LOGO = { middle: 638.625, half: 164.335, tall: 359.27, slant: .57634, left: 66, right: 91.38 };
  const AXIS_Y = 512, PLAY_CENTRE = 400.4, FACES = 26, RAD = Math.PI / 180;

  /* ===================================================== arithmetic ===================================================== */
  const clamp = v => Math.max(0, Math.min(1, v)), lerp = (a, b, u) => a + (b - a) * u;
  const smooth = v => { v = clamp(v); return v * v * v * (v * (6 * v - 15) + 10); };
  const level = v => v / Math.pow(1 + v * v * v * v, .25);           // follows v at first, then levels off at 1
  const mix = (a, b, u) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.substr(i, 2), 16), parseInt(b.substr(i, 2), 16), u)).toString(16).padStart(2, '0')).join('');
  const tone = (c, v, lit) => (v ? mix(c, v > 0 ? lit : DIM, Math.min(1, Math.abs(v))) : c);

  const track = keys => t => {
    const n = keys.length - 1;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n][0]) return keys[n][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u3 = u * u * u, u4 = u3 * u, u5 = u4 * u, s = 10 * u3 - 15 * u4 + 6 * u5;
    return a[1] * (1 - s) + b[1] * s + a[2] * h * (u - 6 * u3 + 8 * u4 - 3 * u5) + b[2] * h * (-4 * u3 + 7 * u4 - 3 * u5);
  };

  /* A path as a polygon. No side strays more than a tenth of a unit from the curve: a hundredth of a pixel at tile size. */
  function flatten(d) {
    const t = d.match(/[A-Z]|-?\d*\.?\d+/g), out = []; let i = 0, c, cmd; const p = () => [parseFloat(t[i++]), parseFloat(t[i++])];
    while (i < t.length) {
      if (/[A-Z]/.test(t[i])) cmd = t[i++];
      if (cmd === 'Z') break;
      if (cmd !== 'C') { out.push(c = p()); continue; }
      const a = c, b = p(), e = p(), f = p(), bend = Math.max(Math.hypot(a[0] - 2 * b[0] + e[0], a[1] - 2 * b[1] + e[1]), Math.hypot(b[0] - 2 * e[0] + f[0], b[1] - 2 * e[1] + f[1]));
      const n = Math.max(1, Math.ceil(Math.sqrt(7.5 * bend)));
      for (let j = 1; j <= n; j++) { const u = j / n, v = 1 - u, q = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; out.push([0, 1].map(k => q[0] * a[k] + q[1] * b[k] + q[2] * e[k] + q[3] * f[k])); }
      c = f;
    }
    const z = out[out.length - 1]; if (Math.hypot(z[0] - out[0][0], z[1] - out[0][1]) < 1e-6) out.pop();
    let area = 0; for (let k = 0, m = out.length - 1; k < out.length; m = k++) area += out[m][0] * out[k][1] - out[k][0] * out[m][1];
    return area < 0 ? out.reverse() : out;
  }

  /* The overlap of two convex shapes, exactly. Play and phone are both convex, so the pale shape is always the true
     intersection of what is on screen: no mask, no clip-path, no seam. */
  function overlap(shape, clip) {
    let out = shape;
    for (let i = 0; i < clip.length && out.length; i++) {
      const a = clip[i], b = clip[(i + 1) % clip.length], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey), next = []; if (len < 1e-9) continue;
      for (let j = 0, n = out.length; j < n; j++) {
        const p = out[j], q = out[(j + 1) % n], u = (ex * (p[1] - a[1]) - ey * (p[0] - a[0])) / len, v = (ex * (q[1] - a[1]) - ey * (q[0] - a[0])) / len;
        if (u >= -1e-7) next.push(p);
        if ((u > 1e-7 && v < -1e-7) || (u < -1e-7 && v > 1e-7)) { const k = u / (u - v); next.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
      }
      out = next;
    }
    return out;
  }

  /* ===================================================== the phone ===================================================== */
  /* A thin slab with rounded edges, seen from in front as it turns about an upright axis.
     No real camera gives the logo's phone: one close enough for its 30 degree slant would see it fill the icon edge-on. So the
     slant follows true perspective while the phone nearly faces us and levels off at the logo's own angle, and the
     width is that of a real slab at every angle: it narrows to its thickness, never to nothing, and never waits there. */
  function slab(C) {
    const first = Math.cos(FACES * RAD), lean = Math.tan(FACES * RAD), flat = C.wide - C.thick, near = (LOGO.half - C.thick) / (flat * first); // near: how much closer it stands in the logo than facing us
    const rise = LOGO.tall - C.tall;
    const middle = track([[0, LOGO.middle, -C.lead], [FACES, C.centre, 0], [FACES + 90, C.post, 0], [180, LOGO.middle, 0]]);
    const line = LOGO.middle - LOGO.half + C.thick, post = track([[FACES + C.late, C.centre + flat, 0], [FACES + 90, line, 0]]); // the near edge's own path: in to the line that divides the logo, and no further
    return angle => {
      const f = (FACES - angle) * RAD, s = Math.sin(f), c = Math.cos(f), open = Math.abs(c), u = Math.tan(f) / lean;
      const half = flat * open * (1 + (near - 1) * level(s * s / (1 - first * first)) / level(1));
      const slant = LOGO.slant * level(u) / level(1);
      const squeeze = 1 - Math.pow(1 - Math.min(1, open / first), 1.4);            // its corners foreshorten too
      const reach = LOGO.slant / level(1) * (LOGO.half - C.thick) * Math.abs(u);   // facing us, both upright edges change height smoothly
      const tall = C.tall + rise * Math.tanh(reach / rise) / Math.tanh(LOGO.slant / level(1) * (LOGO.half - C.thick) / rise) + C.swell * smooth((Math.abs(s) - .4384) / .5616);
      const a = smooth(1 - angle / FACES), b = smooth((angle - FACES - 90) / (90 - FACES)), mid = Math.max(0, 1 - a - b);
      const from = Math.max(0, Math.min(1, C.hinge)) * (angle > FACES ? 1 : 0), door = post(angle) + (angle > FACES + 90 ? half : -half);
      return { middle: lerp(middle(angle), door, from), half, slant, squeeze, tall, left: LOGO.left * (a + b) + C.corner * mid, right: LOGO.right * (a + b) + C.corner * mid, thick: C.thick, open, facing: c, own: smooth(1 - Math.min(angle, 180 - angle) / 21) };
    };
  }
  /* Its outline: a rounded four-sided plate, foreshortened, then grown by half its thickness all round. */
  const STEPS = 28;
  function outline(p) {
    const W = p.half / p.squeeze, k = p.slant * p.squeeze, L = p.left - p.thick, R = p.right - p.thick, n = Math.atan(p.slant), up = Math.sqrt(1 + k * k), rows = [];
    const nearLeft = p.slant >= 0, x0 = nearLeft ? L - W : W - R, h0 = p.tall - p.thick - (nearLeft ? L : R) + (nearLeft ? L : R) * up; // the near corner's top sets the height
    const edge = x => h0 - k * (x - x0), corner = (x, r, from, to) => { const h = edge(x) - r * up; for (let j = 0; j <= STEPS; j++) { const g = from + (to - from) * j / STEPS, e = Math.atan2(Math.sin(g), p.squeeze * Math.cos(g)); rows.push([p.middle + (x + r * Math.cos(e)) * p.squeeze + p.thick * Math.cos(g), h + r * Math.sin(e) + p.thick * Math.sin(g)]); } };
    corner(L - W, L, Math.PI, Math.PI / 2 - n); corner(W - R, R, Math.PI / 2 - n, 0);
    return rows.map(([x, h]) => [x, AXIS_Y - h]).concat(rows.reverse().map(([x, h]) => [x, AXIS_Y + h]));
  }

  let play0, phone0, tie; // made once, on first use
  function prepare() {
    if (play0) return;
    play0 = flatten(PLAY_PATH); phone0 = flatten(PHONE_PATH);
    // Tie each point of the drawn phone to its place on the slab, with the hair's breadth between them, so the turning
    // phone starts and ends as the drawing itself.
    const Q = outline({ middle: LOGO.middle, half: LOGO.half - 24, slant: LOGO.slant, squeeze: 1, tall: LOGO.tall, left: LOGO.left, right: LOGO.right, thick: 24 }), n = Q.length;
    tie = phone0.map(p => { let best, d = Infinity; for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], u = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1)), dx = p[0] - a[0] - ex * u, dy = p[1] - a[1] - ey * u, e = Math.hypot(dx, dy); if (e < d) { d = e; best = [i, u, dx, dy]; } } return best; });
  }
  const shape = p => { const Q = outline(p), n = Q.length; if (!p.own) return Q; // away from the logo it is the slab itself
    return tie.map(([i, u, dx, dy]) => { const a = Q[i], b = Q[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * u + dx * p.own, a[1] + (b[1] - a[1]) * u + dy * p.own]; }); };

  /* Everything on screen at `t` seconds into the movement. */
  function choreography(C) {
    prepare();
    const turn = track(C.turn), go = track(C.go), shrink = track(C.shrink), at = slab(C), pull = C.pull ? track([[0, 0, 0], [C.pullTime, -C.pull, 0], [C.pullTime * 2.6, 0, 0]]) : () => 0;
    const still = { play: play0, phone: phone0, pale: overlap(play0, phone0), light: 0, glow: 0 };
    const pose = t => { const angle = turn(t), p = at(angle), m = go(t), k = 1 + (C.small - 1) * shrink(t); return { angle, p, m, k, x: lerp(PLAY_CENTRE, p.middle + C.seat, m) + pull(t) }; };
    const frame = t => {
      if (t <= 0 || t >= C.length) return still;
      const { angle, p, m, k, x } = pose(t), on = C.stick * smooth((m - .55) / .45), f = lerp(1, Math.min(1, p.open), on), tilt = on * p.slant / p.tall;
      const play = x === PLAY_CENTRE && k === 1 ? play0 : play0.map(q => { const dx = (q[0] - PLAY_CENTRE) * k * f; return [x + dx, AXIS_Y + (q[1] - AXIS_Y) * k * (1 - tilt * dx)]; });
      const phone = angle === 0 || angle === 180 ? phone0 : shape(p), first = Math.cos(FACES * RAD), o = p.open - first;
      return { play, phone, pale: overlap(play, phone), light: (o > 0 ? o / (1 - first) : o / first * .4) * C.light, glow: smooth((m - .6) / .4) * C.light };
    };
    frame.pose = pose; return frame;
  }

  /* ===================================================== on the page ===================================================== */
  const NS = 'http://www.w3.org/2000/svg'; let serial = 0;
  const el = (name, at, parent) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
  const toPath = p => { let s = ''; for (let i = 0; i < p.length; i++) s += (i ? 'L' : 'M') + p[i][0].toFixed(2) + ' ' + p[i][1].toFixed(2); return p.length > 2 ? s + 'Z' : ''; };

  function draw(host) {
    const id = 'second-chair-mark-' + (++serial) + '-', svg = el('svg', { class: 'second-chair-mark', viewBox: `0 0 ${PICTURE.width} ${PICTURE.height}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' });
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    const defs = el('defs', {}, svg), g = el('g', { transform: `translate(${PICTURE.x} ${PICTURE.y}) scale(${PICTURE.size / 1024})` }, svg), stops = {};
    const fill = (name, c, y1, y2) => { const f = el('linearGradient', { id: id + name, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1, y2 }, defs); stops[name] = c.map((v, i) => el('stop', { offset: i, 'stop-color': v }, f)); return `url(#${id + name})`; };
    el('rect', { x: 150, y: 100, width: 710, height: 824, fill: fill('ground', GROUND, 0, 1024) }, g);
    const play = el('path', { fill: fill('play', PLAY, 153, 871) }, g), phone = el('path', { fill: fill('phone', PHONE, 153, 871) }, g), pale = el('path', { fill: PALE }, g);
    host.appendChild(svg); let lit = 0, glow = 0;
    return { svg, show(f) {
      play.setAttribute('d', toPath(f.play)); phone.setAttribute('d', toPath(f.phone)); pale.setAttribute('d', toPath(f.pale));
      if (f.light !== lit) { lit = f.light; stops.phone.forEach((s, i) => s.setAttribute('stop-color', tone(PHONE[i], lit * GLINT, LIT))); }
      if (f.glow !== glow) { glow = f.glow; pale.setAttribute('fill', tone(PALE, glow * GLINT, WHITE)); }
    } };
  }

  function mount(host, options) {
    const C = Object.assign({}, CONFIG, options), calm = root.matchMedia('(prefers-reduced-motion: reduce)');
    let mark = null, frames, observer, raf = 0, timer = 0, clock = 0, last = 0, seen = false, dead = false;

    const stop = () => { cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; };
    const rest = wait => { stop(); clock = 0; mark.show(frames(0)); if (running()) timer = setTimeout(move, wait * 1000); }; // no frames are drawn while it rests
    const move = () => { stop(); last = 0; raf = requestAnimationFrame(step); };
    const step = now => {
      if (last) clock += Math.min(.1, (now - last) / 1000) * C.speed; // real time, except that a long stall doesn't skip the movement
      last = now;
      if (clock >= C.length) return rest(C.hold);
      mark.show(frames(clock)); raf = requestAnimationFrame(step);
    };
    const running = () => seen && !document.hidden && !dead;

    /* Out of sight altogether, it goes back to the logo, so it is always the logo that comes back into view.
       Mostly out of sight, it finishes the movement it is in, rests as the logo, and doesn't start another. */
    const onSee = es => { const e = es[es.length - 1], was = seen; seen = e.isIntersecting && e.intersectionRatio >= C.visible - .01; if (!mark) return; if (!e.isIntersecting) rest(0); else if (raf) return; else if (seen && !was) rest(C.firstHold); else if (!seen) stop(); };
    const onHide = () => { if (mark) rest(C.firstHold); };
    const start = () => {
      if (dead || mark || calm.matches) return;
      frames = frames || choreography(C); mark = draw(host); mark.show(frames(0));
      observer = new IntersectionObserver(onSee, { threshold: [0, C.visible] }); observer.observe(host);
      document.addEventListener('visibilitychange', onHide);
    };
    const end = () => { stop(); if (observer) observer.disconnect(); document.removeEventListener('visibilitychange', onHide); if (mark) mark.svg.remove(); mark = observer = null; seen = false; clock = 0; };
    const onCalm = () => (calm.matches ? end() : start());

    if (!root.IntersectionObserver) return { destroy() {} };
    calm.addEventListener && calm.addEventListener('change', onCalm);
    const src = C.picture || host.getAttribute('data-second-chair-mark'); // draw over the picture only once it is there
    if (src) { const img = new Image(); img.onload = start; img.src = src; } else start();
    return { destroy() { dead = true; end(); calm.removeEventListener && calm.removeEventListener('change', onCalm); } };
  }

  const api = { mount, choreography, config: CONFIG, draw, glint: GLINT, faces: FACES };
  root.SecondChairMark = api;
  if (root.document) {
    const all = () => document.querySelectorAll('[data-second-chair-mark]').forEach(e => { if (!e.secondChairMark) e.secondChairMark = mount(e); });
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', all) : all();
  }
})(typeof window !== 'undefined' ? window : globalThis);
