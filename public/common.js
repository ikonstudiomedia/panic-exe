// Shared by the phone, the main screen and the host panel.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const postJSON = (url, o) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).then((r) => r.json()).catch(() => ({}));

// Audio: ElevenLabs clips from /audio when they exist, otherwise a synth beep or the browser's own voice.
const PX = (() => {
  let ctx = null, muted = false, L = null;
  const bufs = {}, playing = new Set();
  const unlock = () => {
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (_) {}
  };
  const lines = () => L || (L = fetch('/lines.json').then((r) => r.json()).catch(() => { L = null; return { chars: {}, lines: {}, have: [] }; }));
  function buffer(url) {
    if (!bufs[url]) {
      bufs[url] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)));
      bufs[url].catch(() => { delete bufs[url]; });
    }
    return bufs[url];
  }
  async function playUrl(url, vol) {
    if (!ctx) throw new Error('audio locked');
    const b = await buffer(url);
    if (muted) return sleep(b.duration * 1000);
    return new Promise((done) => {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      g.gain.value = vol == null ? 1 : vol; s.buffer = b; s.connect(g).connect(ctx.destination);
      playing.add(s); s.onended = () => { playing.delete(s); done(); }; s.start();
    });
  }
  const SYN = {
    glitch: ['sawtooth', [90, 1400, 60, 900, 120], 0.06], error: ['square', [220, 165], 0.18],
    scan: ['sine', [400, 600, 800, 1000, 1200, 1400], 0.07], tick: ['square', [1000], 0.07],
    impact: ['sine', [70, 55, 40], 0.25], malfunction: ['square', [300, 90, 700, 120, 500, 60], 0.08],
    fail: ['sawtooth', [392, 330, 262, 196], 0.16], win: ['square', [523, 659, 784, 1047], 0.11],
  };
  function synth(id, vol) {
    if (!ctx || muted) return;
    const [type, fr, step] = SYN[id] || SYN.tick;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, len = fr.length * step;
    o.type = type; fr.forEach((f, i) => o.frequency.setValueAtTime(f, t + i * step));
    g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.05);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.06);
  }
  async function sfx(id, vol) {
    const l = await lines();
    if (l.have.includes(id)) { try { return await playUrl(`/audio/${id}.mp3`, vol == null ? 0.8 : vol); } catch (_) {} }
    synth(id);
  }
  const VOX = { hacker: [0.9, 0.4], panic: [1.35, 1.5], gamer: [1.2, 1.1], narrator: [0.95, 0.8], corp: [1.05, 1.3] };
  function speak(text, who) {
    return new Promise((done) => {
      if (muted || !window.speechSynthesis) return setTimeout(done, 400 + text.length * 45);
      const u = new SpeechSynthesisUtterance(text), v = VOX[who] || [1, 1];
      u.lang = 'en-GB'; u.rate = v[0]; u.pitch = v[1];
      const t = setTimeout(done, 1500 + text.length * 90);
      u.onend = u.onerror = () => { clearTimeout(t); done(); };
      speechSynthesis.speak(u);
    });
  }
  // c = { id } for a scripted line, or { url?, who, text } for a live one. Returns { who, name, text }.
  async function resolve(c) {
    const l = await lines();
    let who = c.who, text = c.text, url = c.url;
    if (c.id) { const d = l.lines[c.id]; if (!d) return null; who = d[0]; text = d[1]; if (l.have.includes(c.id)) url = `/audio/${c.id}.mp3`; }
    return { who, name: l.chars[who] || 'SYSTEM', text, url };
  }
  async function line(c) {
    if (c.url) { try { return await playUrl(c.url); } catch (_) {} }
    return speak(c.text, c.who);
  }
  const stop = () => { playing.forEach((s) => { try { s.stop(); } catch (_) {} }); playing.clear(); if (window.speechSynthesis) speechSynthesis.cancel(); };
  const preload = async (ids) => { const l = await lines(); if (ctx) ids.filter((i) => l.have.includes(i)).forEach((i) => buffer(`/audio/${i}.mp3`).catch(() => {})); };
  return { unlock, sfx, synth, line, resolve, stop, preload, lines, setMuted: (m) => { muted = m; if (m) stop(); }, isMuted: () => muted };
})();
