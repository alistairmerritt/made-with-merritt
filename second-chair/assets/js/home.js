(function () {
'use strict';
if (!window.SecondChair) return;
const { RECORDS, Session, Surface, runClock, paintStage, artURL, fmt, reducedMotion } = window.SecondChair;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('#stage');
const announce = $('#announce');
const say = (text) => { announce.textContent = ''; requestAnimationFrame(() => { announce.textContent = text; }); };

// The first record has 10 seconds left, so the visitor sees the Mac move on by itself and the iPhone follow.
// With reduced motion, nothing plays until asked. (index.html's static times show the same moment: 3:57, −0:10.)
const FIRST_SONG_LEFT = 10;
const session = new Session({ index: 0, position: RECORDS[0].duration - FIRST_SONG_LEFT, playing: !reducedMotion.matches });

// The page wears the colour of whatever the iPhone in the hero is showing.
paintStage(stage, RECORDS[0]);

// Second Chair's own screens show two things the system players don't: Up Next (the Mac's next song) and
// Add to Library (+, then a checkmark). Songs added with + here are remembered for the visit, as the app's checkmark is.
const inLibrary = new Set();
function showAppExtras(root, index) {
  const r = RECORDS[index], next = RECORDS[(index + 1) % RECORDS.length];
  for (const el of root.querySelectorAll('[data-bind="next-title"]')) el.textContent = next.title;
  for (const el of root.querySelectorAll('[data-bind="next-artist"]')) el.textContent = next.artist;
  // The iPhone's own song, paused, in the row under Continue Listening: always another song than the Mac's.
  const phone = RECORDS.find((x) => x.id === (r.id === 'tidewater' ? 'allotment' : 'tidewater'));
  if (phone) {
    for (const el of root.querySelectorAll('[data-phone="title"]')) el.textContent = phone.title;
    for (const el of root.querySelectorAll('[data-phone="artist"]')) el.textContent = phone.artist;
    for (const img of root.querySelectorAll('[data-phone="art"]')) { const src = artURL(phone, true); if (img.getAttribute('src') !== src) img.src = src; }
  }
  for (const b of root.querySelectorAll('[data-lib]')) {
    const added = inLibrary.has(r.id);
    b.toggleAttribute('data-added', added);
    b.setAttribute('aria-label', added ? `${r.title} is in your library` : `Add ${r.title} to your library`);
    b.setAttribute('aria-disabled', String(added));
  }
}

const surfaces = [];
for (const el of $$('[data-surface="mac"]')) surfaces.push(new Surface(el, session, { role: 'mac' }));
for (const el of $$('[data-surface="iphone"]')) {
  const inHero = !!el.closest('.hero');
  surfaces.push(new Surface(el, session, {
    role: 'iphone',
    onShow: (r, { trackChanged, snap }) => {
      if (!trackChanged) return;
      showAppExtras(el, snap.index);
      paintStage(el, r);                                  // the screen's own wallpaper
      if (inHero && el.offsetParent !== null) {           // the visible hero phone sets the room
        paintStage(stage, r);
        document.querySelector('meta[name="theme-color"]').content = r.stage;
      }
    },
  }));
}

// Let a visitor's own presses be heard; the automatic song change is announced once, gently.
session.addEventListener('change', ({ detail: { kind, origin } }) => {
  const r = session.record;
  if (origin === 'auto') return;                      // songs ending by themselves aren't announced
  if (kind === 'track') say(`Now playing ${r.title} by ${r.artist}, on the Mac and the iPhone.`);
  else if (kind === 'play') say(session.playing ? 'Playing on the Mac.' : 'Paused on the Mac.');
});

// A command from the iPhone lands on the Mac: light the menu briefly.
session.addEventListener('change', ({ detail: { origin } }) => {
  if (origin !== 'iphone' || reducedMotion.matches) return;
  setTimeout(() => {
    for (const m of $$('.mac-menu')) { m.classList.add('is-hit'); setTimeout(() => m.classList.remove('is-hit'), 420); }
  }, 130);
});

// ---------- Scrub and volume, from the Lock Screen in section 2 ----------
for (const input of $$('.scrub-input')) {
  input.addEventListener('input', () => {
    const r = session.record;
    const bar = input.parentElement.querySelector('[data-bind="progress"]');
    bar.style.setProperty('--p', (input.value / r.duration).toFixed(4));
  });
  input.addEventListener('change', () => session.seek(Number(input.value), 'iphone'));
}
for (const input of $$('.vol-input')) {
  input.addEventListener('input', () => session.setVolume(Number(input.value) / 100, 'iphone'));
}

// What the iPhone shows. Now Playing or Live Activity: the Lock Screen's player, laid out as either (the app's Player
// Display); the Watch moves with the player so the two stay level. Second Chair: the app itself, open, on the same song;
// opening it brings Now Playing back, so the Watch shows Now Playing. Only what's on the screen changes, never the song.
(() => {
  const seg = $('.np-mode .seg'), np = $('.ctl-lock .np'), scene = $('.controls-scene');
  const phone = $('.ctl-lock'), app = $('.ctl-lock .sc-app'), lock = $('.ctl-lock .lock-ui');
  if (!seg || !np) return;
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    const wasApp = phone.classList.contains('is-app');
    for (const x of $$('button', seg)) x.setAttribute('aria-pressed', String(x === b));
    const live = b.dataset.mode === 'live', inApp = b.dataset.mode === 'app';
    const swap = () => {
      np.classList.toggle('is-live', live); scene.classList.toggle('is-live', live);
      phone.classList.toggle('is-app', inApp);
      if (app) app.inert = !inApp;
      if (lock) lock.inert = inApp;
    };
    if (reducedMotion.matches || inApp || wasApp) { swap(); return; }   // to or from the app, the screens cross-fade
    np.classList.add('is-swapping');                       // fade out, change layout, fade back in
    setTimeout(() => { swap(); np.classList.remove('is-swapping'); }, 160);
  });
})();

// The hero's iPhone: StandBy, or Second Chair on its side. The same phone, the same song, shown another way.
(() => {
  const seg = $('.hero-view'), phone = $('.hero-standby');
  if (!seg || !phone) return;
  const land = $('.sc-land', phone), standby = $('.standby-ui', phone);
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    for (const x of $$('button', seg)) x.setAttribute('aria-pressed', String(x === b));
    const inApp = b.dataset.view === 'app';
    phone.classList.remove('is-asleep');                   // a choice made during the opening ends it
    phone.classList.toggle('is-app', inApp);
    land.inert = !inApp; standby.inert = inApp;
    for (const t of $$('[data-for-view]', phone)) t.hidden = t.dataset.forView !== b.dataset.view;
  });
})();

// Add to Library, in either of the app's screens: the song shown goes in, and every screen showing it gets the
// checkmark. As in the app, a checkmark can't be tapped, so nothing is ever taken out.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lib]');
  if (!b) return;
  const s = surfaces.find((x) => x.root.contains(b));
  if (!s || !s.shown) return;
  const r = RECORDS[s.shown.index];
  if (inLibrary.has(r.id)) return;
  inLibrary.add(r.id);
  for (const x of surfaces) if (x.role === 'iphone' && x.shown) showAppExtras(x.root, x.shown.index);
  say(`Added ${r.title} to your library.`);
});
// StandBy's speaker mutes and unmutes: the volume is Music's on the Mac, shared by every device, so the sliders
// follow it to 0 and back. Muting isn't Sound off: the demo plays on, silently, as a muted Mac would.
let beforeMute = 0;
for (const btn of $$('.sb-mute')) {
  btn.addEventListener('click', () => {
    if (session.volume > 0) { beforeMute = session.volume; session.setVolume(0, 'iphone'); }
    else session.setVolume(beforeMute || 0.6, 'iphone');
  });
}
function showVolume() {
  const muted = session.volume === 0;
  for (const btn of $$('.sb-mute')) {
    btn.setAttribute('aria-pressed', String(muted));
    btn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
    btn.querySelector('use').setAttribute('href', muted ? '#i-sound-off' : '#i-vol-mid');
  }
  for (const input of $$('.vol-input')) {
    const v = String(Math.round(session.volume * 100));
    if (input.value !== v) input.value = v;
  }
}
session.addEventListener('change', (e) => { if (e.detail.kind === 'volume') showVolume(); });

runClock(session, surfaces);

// A preview playing on the page (see Try it with your own song) lends its real spectrum to the sound bars.
const live = { analyser: null, data: null, ctx: null, on: false };
// Where a picked song's sound is: on the Mac (the demo's session) or, after Continue on iPhone, the iPhone.
// The song search fills in sync(); Continue Listening fills in phone, and hands the sound across.
const sound = { phone: null, hold: 0, sync: () => {}, heard: () => null };

// ---------- The sound, in the room ----------
// While Music plays on the Mac, a quiet row of sound bars moves along the bottom of the stage, in time with
// the song (each record has a tempo): the low end pulses on the beat, the rest shimmers. Pause, and the bars
// settle to a flat line. With Reduce Motion, a still row while playing. One canvas, drawn only while on screen.
(function soundInTheRoom() {
  if (!stage) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'sound';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const still = reducedMotion.matches;
  let w = 0, h = 0, dpr = 1, n = 0, pitch = 8, barW = 3, maxH = 100;
  let level = new Float32Array(0);
  let running = false, onScreen = true, beatAt = 0, beatN = 0;

  function measure() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    pitch = w < 720 ? 6 : 8; barW = w < 720 ? 2.5 : 3;
    n = Math.ceil(w / pitch) + 1;
    const old = level; level = new Float32Array(n); level.set(old.subarray(0, n));
    maxH = h * (w < 720 ? 0.11 : 0.16);
    if (still) draw(performance.now());
  }

  // How loud each band is now: fuller in the low mids, a kick on the beat, slow swells, a quick shimmer up top.
  // A punchy record (hip hop) hits harder and shorter, with a snare in the middle on beats 2 and 4.
  function target(i, t, playing) {
    if (!playing) return 0;
    const x = i / n;
    if (session.record.feel === 'punchy') {
      const since = t - beatAt, onKick = beatN % 2 === 1;
      const kick = onKick ? Math.exp(-since / 95) : 0.15 * Math.exp(-since / 95);
      const snare = onKick ? 0 : Math.exp(-since / 120) * Math.exp(-(((x - 0.55) / 0.22) ** 2));
      const body = 0.25 + 0.75 * Math.exp(-(((x - 0.15) / 0.28) ** 2));
      const hat = 0.5 + 0.5 * Math.sin(t * 0.026 + i * 2.1);
      return Math.min(1, body * (0.12 + 0.75 * kick * (1 - x)) + 0.6 * snare + 0.12 * hat * x);
    }
    const kick = Math.exp(-(t - beatAt) / 170) * (beatN % 4 === 1 ? 1 : 0.7);
    const body = 0.3 + 0.7 * Math.exp(-(((x - 0.2) / 0.34) ** 2));
    const swell = 0.5 + 0.5 * Math.sin(t * 0.0019 + i * 0.31) * Math.sin(t * 0.0011 + i * 0.07 + 1.7);
    const shimmer = 0.5 + 0.5 * Math.sin(t * 0.012 + i * 2.39);
    return Math.min(1, body * (0.18 + 0.42 * swell + 0.38 * kick * (1 - x) + 0.14 * shimmer * x));
  }

  // The real thing: each bar listens to a band of the preview's spectrum, low on the left, high on the right.
  function heard(i) {
    const x = i / n, bins = live.data.length, lo = 2, hi = bins * 0.72;
    const v = live.data[Math.min(bins - 1, Math.floor(lo * Math.pow(hi / lo, x)))] / 255;
    return Math.min(1, Math.pow(v, 1.5) * (0.8 + 0.7 * x));
  }

  function draw(t) {
    const playing = session.playing;
    const beat = 60000 / session.record.bpm;
    if (playing && t - beatAt >= beat) { beatAt = t - ((t - beatAt) % beat || 0); beatN++; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const [cr, cg, cb] = (getComputedStyle(stage).color.match(/\d+/g) || [255, 255, 255]).map(Number);
    const a = stage.dataset.tone === 'light' ? 0.07 : 0.12;
    const grad = ctx.createLinearGradient(0, h * dpr, 0, (h - maxH) * dpr);
    grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${a})`);
    grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, ${a * 0.35})`);
    ctx.fillStyle = grad;
    let moving = false;
    const real = live.on && live.analyser;
    if (real) live.analyser.getByteFrequencyData(live.data);
    for (let i = 0; i < n; i++) {
      const goal = real ? heard(i) : still ? (playing ? target(i, 2600, true) : 0) : target(i, t, playing);
      if (still) level[i] = goal;
      else level[i] += (goal - level[i]) * (goal > level[i] ? 0.35 : 0.07);   // quick to rise, slow to fall
      if (level[i] > 0.004) moving = true;
      const bh = Math.max(2, level[i] * maxH);
      ctx.beginPath();
      ctx.roundRect((i * pitch) * dpr, (h - bh) * dpr, barW * dpr, bh * dpr, [barW * dpr / 2, barW * dpr / 2, 0, 0]);
      ctx.fill();
    }
    return moving;
  }

  function frame(t) {
    if (!onScreen || document.hidden) { running = false; return; }
    const moving = draw(t);
    if (session.playing || moving) requestAnimationFrame(frame);
    else running = false;
  }
  const start = () => {
    if (still) { draw(performance.now()); return; }
    if (!running && onScreen && !document.hidden) { running = true; requestAnimationFrame(frame); }
  };

  measure();
  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; start(); }).observe(stage);
  document.addEventListener('visibilitychange', start);
  session.addEventListener('change', () => setTimeout(start, 200));   // after the stage has taken the new song's colour
  start();
})();

// ---------- Try it with your own song ----------
// Search Apple's public catalogue (no sign-in), pick a song, and every device on the page plays it: real
// artwork, title, artist and length, with the stage in the cover's colours. "Hear a preview" plays Apple's
// 30-second clip, and the sound bars follow the real audio. All on this page; nothing reaches anyone's devices.
(function tryYourOwnSong() {
  const dialog = $('#try-dialog'), opener = $('.try-open');
  if (!dialog || !opener) return;
  if (typeof dialog.showModal !== 'function') { $('.try').remove(); return; }
  const input = $('input', dialog), list = $('.try-results', dialog), status = $('.try-status', dialog);
  const now = $('.try-now'), apple = $('.try-apple'), label = $('.try-label');
  const region = (((navigator.languages && navigator.languages[0]) || navigator.language || 'en-US').split('-')[1] || 'us').slice(0, 2).toLowerCase();
  let timer = 0, pending = null;

  opener.addEventListener('click', () => { dialog.showModal(); input.select(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });    // a click outside the window
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 280); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); search(); }
    if (e.key === 'ArrowDown') { const first = $('button', list); if (first) { e.preventDefault(); first.focus(); } }
  });
  list.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = $$('button', list), i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) input.focus();
    else all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });

  async function search() {
    const term = input.value.trim();
    if (term.length < 2) { list.replaceChildren(); status.textContent = ''; return; }
    if (pending) pending.abort();
    pending = new AbortController();
    status.textContent = 'Searching…';
    try {
      const query = new URLSearchParams({ term, media: 'music', entity: 'song', limit: '8', country: region });
      const res = await fetch('https://itunes.apple.com/search?' + query, { signal: pending.signal });
      if (!res.ok) throw new Error(String(res.status));
      const { results = [] } = await res.json();
      const songs = results.filter((r) => r.kind === 'song' && r.trackName && r.artworkUrl100);
      list.replaceChildren(...songs.map(row));
      status.textContent = songs.length ? songs.length + (songs.length === 1 ? ' song' : ' songs') : 'No songs found. Try another spelling, or the artist’s name.';
    } catch (err) {
      if (err.name !== 'AbortError') status.textContent = 'Couldn’t reach Apple Music. Check your connection and try again.';
    }
  }

  // Remote text only ever goes in as text.
  function row(song) {
    const li = document.createElement('li'), b = document.createElement('button'), img = document.createElement('img');
    const words = document.createElement('div'), t = document.createElement('b'), a = document.createElement('span');
    b.type = 'button';
    img.src = song.artworkUrl100; img.alt = ''; img.width = 48; img.height = 48; img.loading = 'lazy';
    t.textContent = song.trackName;
    a.textContent = song.collectionName ? song.artistName + ' · ' + song.collectionName : song.artistName;
    words.append(t, a); b.append(img, words); li.append(b);
    b.addEventListener('click', () => choose(song));
    return li;
  }

  async function choose(song) {
    // The sound starts now, inside the click: some browsers (Safari) only allow it straight after one.
    const id = 'pick-' + song.trackId + '-' + RECORDS.length;
    if (song.previewUrl) { setSound(true); startPreview(song.previewUrl, id); } else audio.pause();
    status.textContent = 'Loading…';
    const art = song.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.');
    const colours = await coloursFrom(art).catch(() => ({ stage: '#2c2b30', ink: '#ffffff', glow: '#d4d2dc', wall: ['#121114', '#3b3a41'] }));
    RECORDS.push(Object.assign({
      id, title: song.trackName, artist: song.artistName, album: song.collectionName || '',
      duration: Math.max(30, Math.round((song.trackTimeMillis || 210000) / 1000)), bpm: 100,
      art, preview: song.previewUrl || '', link: song.trackViewUrl || 'https://music.apple.com/',
    }, colours));
    dialog.close();
    // The new song plays on the Mac; anything the iPhone had pauses there. Settle it all, then sound it.
    sound.hold++;
    try {
      if (sound.phone) sound.phone.release();
      session.goTo(RECORDS.length - 1, 0, 'mac');
      if (!session.playing) session.toggle('mac');
    } finally { sound.hold--; }
    sound.sync();
    label.textContent = 'Try another song';
    status.textContent = '';
  }

  // The cover's colours: a saturation-weighted average, set dark enough for white text (or, for a pale
  // cover, light enough for dark text), as the made-up records are.
  async function coloursFrom(url) {
    const img = new Image();
    img.crossOrigin = 'anonymous'; img.src = url;
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    let R = 0, G = 0, B = 0, W = 0, lum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      const w = 0.08 + Math.pow(mx ? (mx - mn) / mx : 0, 2) * (mx / 255);
      R += r * w; G += gg * w; B += b * w; W += w; lum += (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255;
    }
    const hsl = toHsl(R / W, G / W, B / W), h = hsl[0], s0 = hsl[1];
    const pale = lum / (d.length / 4) > 0.66 && s0 < 0.5;
    const s = Math.min(0.78, s0 * 1.08), ink = pale ? '#16120f' : '#ffffff';
    let l = pale ? 0.8 : 0.46;
    while (!pale && contrast(hex(h, s, l), '#ffffff') < 4.5 && l > 0.1) l -= 0.02;
    while (pale && contrast(hex(h, s, l), '#16120f') < 4.5 && l < 0.96) l += 0.02;
    return { stage: hex(h, s, l), ink, glow: hex(h, s * 0.8, Math.min(0.9, l + 0.35)), wall: [hex(h, s, Math.max(0.06, l * 0.4)), hex(h, s, pale ? l * 0.72 : Math.min(0.6, l * 1.05))] };
  }
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
    if (!dd) return [0, 0, l];
    const s = dd / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    return [(h * 60 + 360) % 360, s, l];
  }
  function hex(h, s, l) {
    const f = (n) => {
      const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
    };
    return '#' + f(0) + f(8) + f(4);
  }
  function contrast(a, b) {
    const L = (x) => {
      const v = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const x = Math.max(L(a), L(b)), y = Math.min(L(a), L(b));
    return (x + 0.05) / (y + 0.05);
  }

  // ---- Sound ----
  // One switch, the only control for whether anything is heard. Off on every visit; nothing sounds until it's touched.
  // What's heard is whatever the demo is showing, on the Mac:
  //   - a made-up record: its own track (assets/audio/<id>.mp3, original music made for this site: whole-bar loops
  //     of about 25-28 s), played as a decoded buffer so the loop has no gap, from the top whenever the record changes,
  //     crossfading over 1.5 s from the record before;
  //   - a song picked in Try it: Apple's 30-second preview, on an <audio> element, at the demo's point in the song.
  // The demo's Play and Pause, Next and Previous, and the volume drive it. Off, or with the tab hidden, the sound fades
  // out over 0.3 s and the demo carries on silently. Picking a song turns Sound on. Until the tracks exist the switch
  // stays hidden. Graph: sources -> analyser (the sound bars) -> fade -> volume -> speakers.
  const audio = new Audio();
  audio.crossOrigin = 'anonymous'; audio.preload = 'none';
  function listen() {
    if (live.ctx) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.8;
      const fade = ctx.createGain(), vol = ctx.createGain();
      fade.gain.value = 0; vol.gain.value = level();
      ctx.createMediaElementSource(audio).connect(an); an.connect(fade); fade.connect(vol); vol.connect(ctx.destination);
      Object.assign(live, { ctx, analyser: an, fade, vol, data: new Uint8Array(an.frequencyBinCount) });
    } catch (e) { /* no Web Audio: previews play on the element alone, and the records stay silent */ }
  }
  const level = () => Math.max(0, Math.min(1, session.volume));
  const soundSwitch = $('.sound-switch');
  const trackURL = (r) => `assets/audio/${r.id}.mp3`;
  let soundOn = false, haveTracks = false, fadeTimer = 0;
  function setSound(on) {
    soundOn = on;
    if (soundSwitch) soundSwitch.setAttribute('aria-checked', String(on));
  }

  // The records' tracks: fetched and decoded the first time each is needed, then kept.
  const buffers = new Map();
  function bufferFor(r) {
    if (!buffers.has(r.id)) {
      buffers.set(r.id, fetch(trackURL(r)).then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); })
        .then((data) => new Promise((ok, no) => live.ctx.decodeAudioData(data, ok, no)))
        .then((buf) => ({ buf, ...loopPoints(buf) }))
        .catch(() => null));
    }
    return buffers.get(r.id);
  }
  // MP3 pads the start and end with a little silence; loop between the first and last audible samples.
  function loopPoints(buf) {
    const d = buf.getChannelData(0), n = d.length, quiet = 1e-4, lim = Math.min(n, buf.sampleRate);
    let a = 0, b = n - 1;
    while (a < lim && Math.abs(d[a]) < quiet) a++;
    while (b > n - lim && Math.abs(d[b]) < quiet) b--;
    if (a >= lim) a = 0;
    if (b <= n - lim) b = n - 1;
    return { start: a / buf.sampleRate, end: (b + 1) / buf.sampleRate };
  }
  // The track playing now, if any: which record, its source node, and where in the loop it started.
  let track = null, trackPaused = null, trackWant = null;
  function trackOffset() {
    if (!track) return 0;
    const len = track.end - track.start;
    return ((live.ctx.currentTime - track.t0) % len + len) % len;
  }
  // Each track has its own level, so when the record changes the old one fades out as the new one fades in.
  const CROSSFADE = 1.5;   // seconds
  let leaving = [];        // tracks fading out under a crossfade
  function end(t) { try { t.node.stop(); } catch (e) {} t.node.disconnect(); t.level.disconnect(); }
  function stopTrack() {
    if (track) { end(track); track = null; }
    for (const t of leaving) end(t);
    leaving = [];
  }
  async function playTrack(r, from) {
    trackWant = r.id;
    const got = await bufferFor(r);
    if (!got || trackWant !== r.id || !wantTrack(r)) return;    // missing, or something else is wanted by now
    const ctx = live.ctx, now = ctx.currentTime;
    const node = ctx.createBufferSource(), level = ctx.createGain();
    node.buffer = got.buf; node.loop = true; node.loopStart = got.start; node.loopEnd = got.end;
    node.connect(level); level.connect(live.analyser);
    // Crossfade only from a track that's actually being heard; otherwise start cleanly.
    const from_ = track && track.id !== r.id && live.fade.gain.value > 0.5 ? track : null;
    if (from_) {
      level.gain.setValueAtTime(0, now); level.gain.linearRampToValueAtTime(1, now + CROSSFADE);
      const g = from_.level.gain;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + CROSSFADE);
      leaving.push(from_);
      setTimeout(() => { if (leaving.includes(from_)) { end(from_); leaving = leaving.filter((t) => t !== from_); } }, CROSSFADE * 1000 + 60);
    } else {
      stopTrack();
      level.gain.value = 1;
    }
    node.start(0, got.start + from);
    track = { id: r.id, node, level, start: got.start, end: got.end, t0: now - from };
    fadeTo(1);
  }
  const wantTrack = (r) => soundOn && !document.hidden && owner().playing && owner().record.id === r.id;

  // The fade: up quickly; down over 0.3 s, then whatever was sounding stops (the demo carries on without it).
  function fadeTo(v) {
    if (!live.fade) return;
    const g = live.fade.gain, t = live.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + (v ? 0.05 : 0.3));
  }
  function silence(keepTrackPlace) {
    clearTimeout(fadeTimer);
    const sounding = (track || !audio.paused);
    if (!sounding) return;
    fadeTo(0);
    const id = track && track.id, at = trackOffset();
    fadeTimer = setTimeout(() => {
      if (track && track.id === id) { trackPaused = keepTrackPlace ? { id, at } : null; stopTrack(); }
      else { for (const t of leaving) end(t); leaving = []; }
      if (!audio.paused) audio.pause();
    }, live.fade ? 300 : 0);
  }

  if (soundSwitch) {
    fetch(trackURL(RECORDS[0]), { method: 'HEAD' })
      .then((res) => { if (res.ok) { haveTracks = true; soundSwitch.hidden = false; } })
      .catch(() => {});
    soundSwitch.addEventListener('click', () => {
      setSound(!soundOn);
      if (soundOn) {
        listen();
        if (live.ctx && live.ctx.state === 'suspended') live.ctx.resume();
        trackPaused = null; started = null;        // on again: a record's track from the top
      }
      sound.sync();
    });
  }
  document.addEventListener('visibilitychange', () => sound.sync());

  function startPreview(url, id) {
    stopTrack();
    audio.src = url; audio.dataset.for = id;
    listen();
    if (live.ctx && live.ctx.state === 'suspended') live.ctx.resume();
    audio.play().then(() => fadeTo(1)).catch(() => {});
  }

  // The device that has the song: the iPhone after Continue on iPhone, otherwise the Mac.
  const onPhone = () => !!(sound.phone && sound.phone.where() === 'iphone' && sound.phone.index() != null);
  function owner() {
    if (onPhone()) {
      const ph = sound.phone;
      return { record: RECORDS[ph.index()], playing: ph.playing(), pos: ph.pos(), pause: ph.pause, toggle: ph.toggle, restart: ph.restart };
    }
    return {
      record: session.record, playing: session.playing, pos: session.position,
      pause: () => { if (session.playing) session.toggle('auto'); },
      toggle: () => session.toggle('mac'),
      restart: () => session.seek(0, 'mac'),
    };
  }

  // What should sound, from the switch, the tab and the demo. Mid-handover it carries on as it is.
  let started = null;   // the record whose track last started, so a pause and play continues rather than restarts
  sound.sync = function sync() {
    if (sound.hold || (sound.phone && sound.phone.busy())) return;
    const o = owner(), r = o.record, picked = r.id.startsWith('pick-');
    now.hidden = !picked;
    if (picked) {
      apple.href = r.link;
      apple.setAttribute('aria-label', 'Open ' + r.title + ' in Apple Music (new tab)');
    }
    if (live.vol) live.vol.gain.setTargetAtTime(level(), live.ctx.currentTime, 0.015);   // every device's volume is Music's on the Mac
    else audio.volume = level();
    const audible = soundOn && !document.hidden && o.playing;
    live.on = audible && !onPhone();               // the sound bars are the Mac's sound
    if (!picked) {
      if (!audio.paused) silence(false);
      if (!haveTracks || !audible || !live.ctx) { silence(true); return; }
      if (track && track.id === r.id) { fadeTo(1); return; }
      const resume = trackPaused && trackPaused.id === r.id && started === r.id ? trackPaused.at : 0;
      trackPaused = null; started = r.id;
      playTrack(r, resume);
      return;
    }
    if (track) silence(false);
    if (!r.preview || !audible) { silence(false); return; }
    if (audio.dataset.for !== r.id) { startPreview(r.preview, r.id); return; }      // back to an earlier pick
    const len = audio.duration;
    if (isFinite(len) && o.pos >= len - 0.25) {
      if (audio.ended) o.restart();          // played again after the clip ended: from the top
      else o.pause();                        // scrubbed past the clip: a preview is only 30 seconds
      return;
    }
    if (Math.abs(audio.currentTime - o.pos) > 1.2) audio.currentTime = o.pos;
    clearTimeout(fadeTimer);
    if (audio.paused) audio.play().then(() => fadeTo(1)).catch(() => {}); else fadeTo(1);
  };
  sound.heard = (id) => (!audio.paused && audio.dataset.for === id ? audio.currentTime : null);

  audio.addEventListener('ended', () => {
    const o = owner();
    if (o.playing && o.record.id === audio.dataset.for) o.pause();   // the music stopped: so does the device playing it
  });

  session.addEventListener('change', (e) => {
    if (e.detail && e.detail.kind === 'track') { trackPaused = null; started = null; }   // a new record: its track from the top
    sound.sync();
  });
})();

// ---------- The opening: the song is on the Mac; then it arrives on the iPhone ----------
// The opening waits a moment after landing, so the page is read before anything moves.
const OPENING_WAIT = 500;   // from the page loading to the artwork setting off (was 1.1 s)
function wake() {
  const phone = $$('.hero-phone').find((p) => p.offsetParent !== null);
  const from = $('.hero-menu .mm-art');
  if (!phone) return;
  const reveal = () => { phone.classList.remove('is-asleep'); stage.style.setProperty('--lit', '1'); };
  // Only when the hero is what's on screen: arriving mid-page (a link to #continue, a reload) just shows it.
  const heroInView = $('.hero').getBoundingClientRect().bottom > innerHeight * 0.6 && scrollY < innerHeight * 0.25;
  if (reducedMotion.matches || !from || from.offsetParent === null || !heroInView) { reveal(); return; }

  const to = phone.querySelector('.sb-art, .np-art');
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (b.width < a.width * 1.6) { setTimeout(reveal, 450); return; }   // nothing worth flying

  // A copy of the Mac's artwork travels down into StandBy and becomes its artwork.
  // It is aimed at StandBy's artwork as it is now, and re-aimed whenever that moves or changes size during the
  // flight: a new window can still be settling into its size (and the headline face arriving) when the page loads,
  // and the copy then landed short of StandBy's artwork and the artwork jumped to its full size.
  const ghost = document.createElement('div');
  ghost.className = 'hand-ghost';
  ghost.innerHTML = `<img src="${artURL(session.record)}" alt="">`;
  // The screen's glass sheen (.screen::after) lies over StandBy's artwork but not over the copy, so the copy takes
  // on the same sheen, lined up with the screen, and StandBy's own shadow as it lands. Then the swap is invisible.
  const screen = to.closest('.screen');
  const glass = document.createElement('i');
  Object.assign(glass.style, { position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0',
    backgroundImage: getComputedStyle(screen, '::after').backgroundImage, backgroundRepeat: 'no-repeat' });
  ghost.append(glass);
  const landShadow = getComputedStyle(to).boxShadow;
  const start = { left: a.left + scrollX, top: a.top + scrollY, width: a.width };   // where it sets off, on the page
  // The copy sits on StandBy's artwork (page coordinates); its keyframes carry it there from the Mac's.
  let aim = null;
  const aimAt = (r) => {
    aim = { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height };
    const sc = screen.getBoundingClientRect();
    Object.assign(ghost.style, { left: `${aim.left}px`, top: `${aim.top}px`, width: `${aim.width}px`, height: `${aim.height}px`, borderRadius: getComputedStyle(to).borderRadius, transformOrigin: '0 0' });
    Object.assign(glass.style, { backgroundSize: `${sc.width}px ${sc.height}px`, backgroundPosition: `${sc.left - r.left}px ${sc.top - r.top}px` });
    const s = start.width / aim.width, dx = start.left - aim.left, dy = start.top - aim.top;
    return [
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, borderRadius: `${6 / s}px`, offset: 0 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.62}px) scale(${s + (1 - s) * 0.55})`, offset: 0.55 },
      { transform: 'none', boxShadow: landShadow, offset: 1 },
    ];
  };
  const frames = aimAt(b);
  to.style.opacity = '0';
  document.body.append(ghost);
  const fly = ghost.animate(frames, { duration: 980, delay: OPENING_WAIT, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  glass.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 980, delay: OPENING_WAIT, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  // Each frame of the flight: if StandBy's artwork has moved or changed size, re-aim (the flight keeps its time).
  const moved = (r) => Math.abs(r.left + scrollX - aim.left) > .5 || Math.abs(r.top + scrollY - aim.top) > .5 || Math.abs(r.width - aim.width) > .5;
  let flying = true;
  const track = () => {
    if (!flying) return;
    const r = to.getBoundingClientRect();
    if (moved(r)) fly.effect.setKeyframes(aimAt(r));
    requestAnimationFrame(track);
  };
  requestAnimationFrame(track);
  setTimeout(() => { phone.classList.remove('is-asleep'); }, OPENING_WAIT + 500);
  setTimeout(() => stage.style.setProperty('--lit', '1'), OPENING_WAIT + 630);
  // A press during the wait means someone's already using it: skip the opening.
  const skip = () => { fly.cancel(); };
  session.addEventListener('change', skip, { once: true });
  // The landing: StandBy's own artwork appears at once, under the copy, before the copy goes. Left to its .5 s
  // fade-in, it was still see-through when the copy went, and the artwork blinked.
  const done = () => {
    flying = false;
    session.removeEventListener('change', skip);
    const r = to.getBoundingClientRect();
    if (moved(r)) aimAt(r);                     // one last check, so the copy sits exactly on it
    to.style.transition = 'none'; to.style.opacity = '';
    reveal(); void to.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      to.style.transition = '';
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
    }));
  };
  fly.finished.then(done, done);
}
if (document.readyState === 'complete') wake(); else addEventListener('load', wake, { once: true });

// ---------- The menu bar stays at the top, as on Pivot; Second Chair's menu folds into its ♪ ----------
// The Made with Merritt bar scrolls away and the menu bar takes its place at the top. Scrolling away from the
// first screen folds the menu into the ♪; the ♪ opens it again, and so does coming back to the top.
(function menuBar() {
  const root = document.documentElement, header = $('.site-header'), mac = $('.hero-mac'), btn = $('.status-item');
  const dark = $$('.handover');   // the night section; the other sections below the first screen are paper
  if (!header || !mac || !btn) return;
  const AWAY = 24;     // scrolled this far, the menu folds
  const DRIFT = 240;   // opened while away, it folds again after this much more scrolling
  const barH = () => $('.mwm-bar')?.offsetHeight || 0;
  let open = true, away = null, openedAt = null;
  const set = (o, instant) => {
    open = o;
    if (instant) { mac.classList.add('no-anim'); requestAnimationFrame(() => requestAnimationFrame(() => mac.classList.remove('no-anim'))); }
    mac.classList.toggle('is-folded', !o);
    btn.classList.toggle('is-open', o);
    btn.setAttribute('aria-expanded', String(o));
  };
  const onScroll = () => {
    const y = Math.max(0, scrollY);
    root.style.setProperty('--nav-top', `${Math.max(0, barH() - y)}px`);
    // Below the first screen the bar turns to glass, light or dark to match the section under it.
    const line = header.getBoundingClientRect().bottom;
    const under = stage.getBoundingClientRect().bottom > line ? 'stage'
      : dark.some((s) => { const r = s.getBoundingClientRect(); return r.top <= line && r.bottom > line; }) ? 'dark' : 'light';
    if (header.dataset.bar !== under) header.dataset.bar = under;
    const nowAway = y > AWAY;
    if (nowAway !== away) {
      const first = away === null;
      away = nowAway; openedAt = null;
      mac.classList.toggle('is-away', away);
      set(!away, first);
    } else if (away && open && openedAt !== null && Math.abs(y - openedAt) > DRIFT) {
      set(false); openedAt = null;
    }
  };
  btn.addEventListener('click', () => { set(!open); openedAt = open && away ? scrollY : null; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && away) { set(false); btn.focus(); } });
  addEventListener('pointerdown', (e) => { if (open && away && !mac.contains(e.target) && !btn.contains(e.target)) set(false); });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();

// ---------- 3. Continue Listening, both ways ----------
// Each device pulls the song to itself: Continue on iPhone in the iPhone app, Continue from iPhone in the
// Mac's menu. Only the destination's control shows, under its name.
const hand = $('.hand');
if (hand) {
  const macCard = $('[data-surface="hand-mac"]', hand);
  const phoneCard = $('[data-surface="hand-iphone"]', hand);
  const qMac = $('.queue-mac', hand), qPhone = $('.queue-iphone', hand);
  const toPhone = $('[data-hand="to-iphone"]', hand), toMac = $('[data-hand="to-mac"]', hand);
  const backToMac = $('[data-hand="back-to-mac"]', hand);          // Continue on Mac, in the iPhone app
  const pullPhone = $('[data-pull="iphone"]', hand), pullMac = $('[data-pull="mac"]', hand);
  const macStatus = $('.pull-status', hand);
  const rest = (ms) => new Promise((r) => setTimeout(r, reducedMotion.matches ? 0 : ms));
  // Apple Music on the iPhone: its own little player.
  const phone = { index: null, base: 0, t0: 0, playing: false };
  const phonePos = () => phone.index == null ? 0 : Math.min(RECORDS[phone.index].duration, phone.playing ? phone.base + (performance.now() - phone.t0) / 1000 : phone.base);

  const upNext = (i) => Array.from({ length: 5 }, (_, k) => (i + 1 + k) % RECORDS.length);
  // Each song in Up Next is a button: pressing it plays that song on that device, as in Music.
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fillQueue = (ol, i) => {
    ol.innerHTML = upNext(i).map((n) => {
      const r = RECORDS[n];
      return `<li><button type="button" class="queue-song" data-index="${n}" aria-label="Play ${esc(r.title)}, ${esc(r.artist)}"><img src="${artURL(r, true)}" alt="" width="40" height="40"></button></li>`;
    }).join('') + '<li class="more">and up to 20 more</li>';
  };

  const fill = (card, r) => {
    const img = $('[data-bind="art"]', card);
    const want = new URL(artURL(r), location.href).href;
    if (img.src !== want) img.src = want;
    $('[data-bind="title"]', card).textContent = r.title;
    $('[data-bind="artist"]', card).textContent = r.artist;
  };

  function render() {
    const macPlaying = session.playing, phonePlaying = phone.playing;
    fill(macCard, session.record);
    macCard.dataset.state = macPlaying ? 'playing' : 'paused';
    $('[data-bind="state"]', macCard).textContent = macPlaying ? 'Playing' : 'Paused';
    $('[data-bind="elapsed"]', macCard).textContent = fmt(session.position);
    if (phone.index == null) {
      phoneCard.dataset.state = 'empty';
    } else {
      fill(phoneCard, RECORDS[phone.index]);
      phoneCard.dataset.state = phonePlaying ? 'playing' : 'paused';
      $('[data-bind="state"]', phoneCard).textContent = phonePlaying ? 'Playing' : 'Paused';
      $('[data-bind="elapsed"]', phoneCard).textContent = fmt(phonePos());
    }
    // The pressed button stays, working, until the move lands; then the swap. The section never changes height.
    if (!hand.dataset.busy) {
      const onPhone = hand.dataset.where === 'iphone';
      pullPhone.hidden = false;
      toPhone.hidden = toPhone.disabled = onPhone;       // song on the Mac: the iPhone app can take it
      backToMac.hidden = backToMac.disabled = !onPhone;  // song on the iPhone: the iPhone app can send it back…
      pullMac.hidden = toMac.disabled = !onPhone;        // …or the Mac can ask for it
    }
    if (qMac.dataset.for !== String(session.index)) { fillQueue(qMac, session.index); qMac.dataset.for = String(session.index); }
  }

  // The copy lands on the destination, which is then shown as it will be (onLand), at once and under the copy;
  // only then does the copy fade off it. So the real artwork is already there and nothing blinks.
  function flyArt(fromEl, toEl, src, { delay = 0, duration = 900, lift = 60, onLand } = {}) {
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (reducedMotion.matches || !a.width || !b.width) { onLand?.(); return Promise.resolve(); }
    const landShadow = getComputedStyle(fromEl).boxShadow;   // the artwork's own shadow, so the copy lands wearing it
    const g = document.createElement('div');
    g.className = 'hand-ghost';
    Object.assign(g.style, { left: `${a.left + scrollX}px`, top: `${a.top + scrollY}px`, width: `${a.width}px`, height: `${a.height}px`, borderRadius: getComputedStyle(fromEl).borderRadius, transformOrigin: '0 0' });
    g.innerHTML = `<img src="${src}" alt="">`;
    document.body.append(g);
    const dx = b.left - a.left, dy = b.top - a.top, s = b.width / a.width;
    const anim = g.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(${(1 + s) / 2 * 1.04})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 1, boxShadow: landShadow },
    ], { duration, delay, easing: 'cubic-bezier(.55,0,.15,1)', fill: 'both' });
    return anim.finished.then(() => new Promise((done) => {
      toEl.classList.add('is-landing');                  // no transitions: the destination changes in one frame
      onLand?.();
      void toEl.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        toEl.classList.remove('is-landing');
        const out = () => { g.remove(); done(); };
        g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(out, out);
      }));
    }));
  }

  // Keyboard users land on the way back once the move is done.
  const begin = (btn) => {
    btn.dataset.hadFocus = document.activeElement === btn ? '1' : '';
    hand.dataset.busy = '1'; btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
  };
  const end = (btn, where, next) => {
    btn.removeAttribute('aria-busy'); delete hand.dataset.busy;
    hand.dataset.where = where;
    render();
    if (btn.dataset.hadFocus) next.focus();
  };

  // The iPhone's end of a picked song's sound (see the song search): its Apple Music plays, pauses and restarts it.
  const phoneNow = (playing) => {
    if (playing && !phone.playing) { phone.t0 = performance.now(); phone.playing = true; }
    else if (!playing && phone.playing) { phone.base = phonePos(); phone.playing = false; }
    render(); sound.sync();
  };
  sound.phone = {
    where: () => hand.dataset.where,
    busy: () => !!hand.dataset.busy,
    index: () => phone.index,
    playing: () => phone.playing,
    pos: () => phonePos(),
    pause: () => phoneNow(false),
    toggle: () => phoneNow(!phone.playing),
    restart: () => { phone.base = 0; phone.t0 = performance.now(); phone.playing = true; render(); sound.sync(); },
    // A new song chosen on the Mac: whatever the iPhone had pauses there, and the Mac has the sound.
    release: () => { if (hand.dataset.where === 'iphone') { phone.base = phonePos(); phone.playing = false; hand.dataset.where = 'mac'; render(); } },
  };

  // On the iPhone: Continue on iPhone. The song and its Up Next travel; the Mac pauses as it lets go, and
  // the iPhone carries on from the same point, so a playing song keeps sounding all the way across.
  async function continueOnIPhone() {
    begin(toPhone);
    await rest(380);
    const i = session.index, at = session.position, carried = session.playing;
    phone.index = i; phone.base = at; phone.t0 = performance.now(); phone.playing = carried;
    phoneCard.dataset.state = 'empty';
    fill(phoneCard, RECORDS[i]);
    if (session.playing) session.toggle('auto');
    fillQueue(qPhone, i); qPhone.classList.remove('is-here'); qMac.classList.add('is-left');
    const main = flyArt($('.hand-art', macCard), $('.hand-art', phoneCard), artURL(RECORDS[i]), { duration: 950, onLand: () => {
      if (!carried) { phone.t0 = performance.now(); phone.playing = true; }   // a paused Mac: the iPhone starts it now
      render();                                                               // the iPhone's card: the song, playing
    } });
    const trail = $$('li:not(.more) img', qMac).map((img, k) => {
      const to = $$('li:not(.more) img', qPhone)[k];
      return flyArt(img, to, img.src, { delay: 160 + k * 60, duration: 820, lift: 30,
        onLand: () => { Object.assign(to.closest('li').style, { transition: 'none', opacity: '1', transform: 'none' }); } });
    });
    await Promise.all([main, ...trail]);
    qPhone.classList.add('is-here'); qMac.classList.remove('is-left');
    for (const li of $$('li', qPhone)) li.removeAttribute('style');          // the class holds them now
    end(toPhone, 'iphone', backToMac);
    sound.sync();
    say(`Continued on the iPhone: ${RECORDS[i].title}, from ${fmt(at)}, with Up Next. The Mac is paused.`);
  }

  // Back to the Mac, either way. From the Mac it asks first (the menu's own status lines); from the
  // iPhone app it just goes.
  async function backHome(btn, asking) {
    begin(btn);
    if (btn === backToMac) toMac.disabled = true; else backToMac.disabled = true;
    if (asking) {
      macStatus.classList.add('is-waiting'); macStatus.textContent = 'Asking your iPhone…';
      await rest(900);
      macStatus.textContent = 'Your iPhone is handing over…';
      await rest(650);
    } else {
      await rest(380);
    }
    const i = phone.index, at = phonePos();
    phone.base = at; phone.playing = false;
    session.goTo(i, at, 'auto');
    macCard.dataset.state = 'paused';
    await flyArt($('.hand-art', phoneCard), $('.hand-art', macCard), artURL(RECORDS[i]), { duration: 900,
      onLand: () => { macCard.dataset.state = 'playing'; } });   // Music starts as it lands (just below)
    macStatus.classList.remove('is-waiting'); macStatus.textContent = '';
    hand.dataset.where = 'mac';                 // before Music starts, so the start isn't taken for a takeover
    const heard = sound.heard(RECORDS[i].id);   // the song kept sounding through the move: the Mac picks up where it is now
    if (heard != null) session.seek(heard, 'auto');
    if (!session.playing) session.toggle('auto');
    end(btn, 'mac', toPhone);
    sound.sync();
    say(`Continued on the Mac from ${fmt(at)}. The iPhone is paused.`);
  }

  // Up Next on the Mac: play that song on the Mac. If the iPhone has the music, Music starting on the Mac takes
  // it back, as in the app, and the iPhone pauses.
  qMac.addEventListener('click', (e) => {
    const b = e.target.closest('.queue-song');
    if (!b || hand.dataset.busy) return;
    const n = Number(b.dataset.index);
    if (hand.dataset.where === 'iphone') { phone.base = phonePos(); phone.playing = false; hand.dataset.where = 'mac'; }
    session.goTo(n, 0, 'mac');
    if (!session.playing) session.toggle('mac');
    render(); sound.sync();
    say(`Playing ${RECORDS[n].title} on the Mac.`);
  });
  // Up Next on the iPhone: play that song in Apple Music on the iPhone.
  qPhone.addEventListener('click', (e) => {
    const b = e.target.closest('.queue-song');
    if (!b || hand.dataset.busy || hand.dataset.where !== 'iphone') return;
    const n = Number(b.dataset.index);
    phone.index = n; phone.base = 0; phone.t0 = performance.now(); phone.playing = true;
    fillQueue(qPhone, n);
    render(); sound.sync();
    say(`Playing ${RECORDS[n].title} on the iPhone.`);
  });

  toPhone.addEventListener('click', continueOnIPhone);
  toMac.addEventListener('click', () => backHome(toMac, true));          // Continue from iPhone, on the Mac
  backToMac.addEventListener('click', () => backHome(backToMac, false)); // Continue on Mac, on the iPhone
  fillQueue(qMac, session.index); qMac.dataset.for = String(session.index);
  session.addEventListener('change', ({ detail: { kind } }) => {
    if (hand.dataset.busy) return;
    // As on the Mac: Music starting there by itself ends Continue from iPhone. Here the iPhone pauses
    // too, so the picture never shows both seats playing.
    if (kind === 'play' && session.playing && hand.dataset.where === 'iphone') {
      phone.base = phonePos(); phone.playing = false; hand.dataset.where = 'mac';
      render();
      sound.sync();                              // the sound goes back to the Mac with it
      return;
    }
    render();
  });
  render();
  // Keep the timecodes moving while the section is on screen.
  let handVisible = false;
  new IntersectionObserver(([e]) => {
    handVisible = e.isIntersecting;
    if (e.isIntersecting && !reducedMotion.matches) hand.classList.add('is-seen');
  }, { threshold: 0.35 }).observe(hand);
  setInterval(() => { if (handVisible && !hand.dataset.busy) render(); }, 500);
}
})();
