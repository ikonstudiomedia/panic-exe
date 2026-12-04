// PANIC.EXE: a fictional, opt-in "AI hacking" party game for a whole room.
// Zero dependencies. Run: node --env-file-if-exists=.env server.js
// Everything is polling over plain HTTP, so it works through a Cloudflare quick tunnel and on flaky Wi-Fi.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { CHAR, LINES, MISSIONS, AFK, liveLine } = require('./lines');
const eleven = require('./eleven');

const PORT = Number(process.env.PORT) || 3131;
const DIR = __dirname, PUB = path.join(DIR, 'public'), AUDIO = path.join(DIR, 'audio'), LIVE = path.join(AUDIO, 'live');
const VOTE_MS = Number(process.env.VOTE_MS) || 12000;
const LIVE_WAIT = Number(process.env.LIVE_WAIT_MS) || 3500;
const MAX_PLAYERS = 400;
fs.mkdirSync(LIVE, { recursive: true });

// Host key: protects the control panel. Kept in .host_key so the host URL survives restarts.
const keyFile = path.join(DIR, '.host_key');
let HOST_KEY = process.env.HOST_KEY || '';
if (!HOST_KEY) { try { HOST_KEY = fs.readFileSync(keyFile, 'utf8').trim(); } catch (_) {} }
if (!HOST_KEY) { HOST_KEY = crypto.randomBytes(4).toString('hex'); fs.writeFileSync(keyFile, HOST_KEY); }

let VOICES = {};
try { VOICES = JSON.parse(fs.readFileSync(path.join(AUDIO, 'voices.json'), 'utf8')); } catch (_) {}

// ---------- state ----------
const players = new Map();
let S, timer = null, cueId = 0;
const cues = [];
const fresh = () => ({ phase: 'lobby', seq: (S ? S.seq : 0) + 1, mi: -1, ends: 0, result: null, closed: 0 });
S = fresh();
const cue = (c) => { cues.push({ n: ++cueId, ...c }); if (cues.length > 40) cues.shift(); };
const newPlayer = (name) => ({ name, score: 50, votes: {}, chaos: 0, decisions: 0, tags: [], last: null, final: null });
const cleanName = (x) => String(x || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
const clamp = (x) => Math.max(0, Math.min(100, Math.round(x)));

function stats() {
  const all = [...players.values()], n = all.length;
  const sum = (f) => all.reduce((t, p) => t + f(p), 0);
  const chaos = sum((p) => p.chaos), decisions = sum((p) => p.decisions);
  return {
    humans: n,
    toasters: all.filter((p) => p.tags.includes('toaster')).length,
    survival: n ? clamp(sum((p) => p.score) / n) : 50,
    stupidity: decisions ? clamp((100 * chaos) / decisions) : 0,
    damage: sum((p) => p.tags.filter((t) => t === 'damage').length) * 127 + chaos * 13,
    success: n && S.closed ? clamp((100 * decisions) / (n * S.closed)) : 0,
    chaos,
    top: all.slice().sort((a, b) => (b.final ? b.final.score : b.score) - (a.final ? a.final.score : a.score)).slice(0, 5)
      .map((p) => ({ name: p.name, score: p.final ? p.final.score : p.score })),
  };
}

function missionView(withCounts) {
  const m = MISSIONS[S.mi];
  if (!m || (S.phase !== 'mission' && S.phase !== 'result')) return null;
  const v = { i: S.mi, total: MISSIONS.length, id: m.id, who: m.who, q: m.q, type: m.type || 'ab', a: m.a.label, b: m.b.label, buttons: m.buttons, need: m.need, left: Math.max(0, S.ends - Date.now()) };
  if (withCounts) {
    v.ca = 0; v.cb = 0;
    for (const p of players.values()) { if (p.votes[m.id] === 'a') v.ca++; if (p.votes[m.id] === 'b') v.cb++; }
  }
  return v;
}
function phoneView(p) {
  const m = MISSIONS[S.mi];
  return {
    seq: S.seq, phase: S.phase, n: players.size, joined: !!p, mission: missionView(false),
    voted: p && m ? p.votes[m.id] || null : null,
    result: S.phase === 'result' ? S.result : null,
    last: p && S.phase === 'result' ? p.last : null,
    score: p ? p.score : 0,
    final: p && S.phase === 'reveal' ? p.final : null,
  };
}
const screenView = (since) => ({
  seq: S.seq, phase: S.phase, n: players.size, mission: missionView(true), result: S.result, stats: stats(),
  cueId, cues: cues.filter((c) => c.n > since),
});

// ---------- ElevenLabs, live ----------
async function live(text, who) {
  if (!eleven.hasKey() || !VOICES[who]) return null;
  const f = crypto.createHash('sha1').update(who + text).digest('hex').slice(0, 16) + '.mp3';
  const out = path.join(LIVE, f);
  if (!fs.existsSync(out)) fs.writeFileSync(out, await eleven.tts(VOICES[who].id, text, CHAR[who].settings, process.env.LIVE_MODEL || 'eleven_flash_v2_5', LIVE_WAIT + 5000));
  return '/audio/live/' + f;
}

// ---------- the show ----------
function takeover() {
  S.phase = 'takeover'; S.seq++;
  cue({ flush: true }); cue({ sfx: 'glitch' });
  for (const id of ['h1', 'h2', 'p1', 'c1', 'h3', 'p2']) cue({ id });
}
function openMission(i) {
  S.phase = 'mission'; S.mi = i; S.result = null; S.ends = Date.now() + VOTE_MS; S.seq++;
  cue({ flush: true }); cue({ sfx: 'error' }); cue({ id: MISSIONS[i].id });
  timer = setTimeout(closeMission, VOTE_MS);
}
async function closeMission() {
  clearTimeout(timer);
  if (S.phase !== 'mission') return;
  const m = MISSIONS[S.mi];
  let a = 0, b = 0;
  for (const p of players.values()) {
    let v = p.votes[m.id] || null;
    if (!v && m.type === 'nothing') v = p.votes[m.id] = 'a'; // doing nothing was the answer
    const o = v ? m[v] : m.type === 'game' ? m.b : AFK; // not playing the minigame counts as losing it
    if (v === 'a') a++;
    if (v === 'b') b++;
    if (v) p.decisions++;
    p.score += o.pts;
    if (o.chaos) p.chaos++;
    if (o.tag) p.tags.push(o.tag);
    p.last = { v, label: o.label, delta: o.pts, quip: o.quip };
  }
  const tot = a + b, win = b > a ? 'b' : 'a';
  const pct = tot ? Math.round((100 * (win === 'a' ? a : b)) / tot) : 0;
  S.closed++; S.phase = 'result'; S.seq++;
  S.result = { a, b, win, pct, la: m.a.label, lb: m.b.label };
  const mine = S.seq;
  cue({ sfx: 'impact' });
  if (tot) {
    // One line is written and voiced right now from the real numbers. If ElevenLabs is slow, the show goes on.
    const text = liveLine(m.id, win, pct, win === 'a' ? a : b);
    const url = await Promise.race([
      live(text, 'hacker').catch((e) => { console.log('live voice skipped:', e.message); return null; }),
      new Promise((r) => setTimeout(() => r(null), LIVE_WAIT)),
    ]);
    if (S.seq !== mine) return;
    cue({ url, who: 'hacker', text });
  }
  cue({ id: `r${S.mi + 1}${win}` });
  if (S.auto) autoT = setTimeout(autoNext, AUTO_GAP);
}

// Auto-run: one key press plays the whole show on a fixed clock (about 4 minutes).
const AUTO_TAKEOVER = Number(process.env.AUTO_TAKEOVER_MS) || 32000;
const AUTO_GAP = Number(process.env.AUTO_GAP_MS) || 11000;
const AUTO_STATS = Number(process.env.AUTO_STATS_MS) || 14000;
let autoT = null;
function autoNext() {
  if (!S.auto) return;
  if (S.mi + 1 < MISSIONS.length) return openMission(S.mi + 1);
  showStats();
  autoT = setTimeout(() => { if (S.auto) reveal(); }, AUTO_STATS);
}
function showStats() { S.phase = 'stats'; S.seq++; cue({ flush: true }); cue({ sfx: 'scan' }); cue({ id: 'stats' }); }
function reveal() {
  for (const p of players.values()) {
    const hero = p.tags.includes('hero'), toaster = p.tags.includes('toaster');
    const score = clamp(p.score + (hero ? 40 : 0)); // there was no stranger: kindness is refunded with interest
    const rank = score >= 85 ? 'SUSPICIOUSLY COMPETENT' : score >= 60 ? 'MOSTLY HUMAN' : score >= 35 ? 'STILL LOADING' : 'CERTIFIED TOASTER';
    p.final = { score, rank, hero, toaster };
  }
  S.phase = 'reveal'; S.seq++;
  cue({ flush: true }); cue({ sfx: 'impact' });
  for (const id of ['reveal1', 'reveal2', 'outro']) cue({ id });
  cue({ sfx: 'win' });
}
function act(a) {
  if (a.startsWith('line:') && LINES[a.slice(5)]) return cue({ id: a.slice(5) });
  if (a.startsWith('sfx:')) return cue({ sfx: a.slice(4).replace(/[^a-z]/g, '') });
  if (a === 'close') return closeMission();
  clearTimeout(timer); clearTimeout(autoT);
  S.auto = a === 'auto'; // any manual step takes the show back from the clock
  if (a === 'auto') { takeover(); autoT = setTimeout(() => { if (S.auto) openMission(0); }, AUTO_TAKEOVER); return; }
  if (a === 'reset') {
    for (const [id, p] of players) players.set(id, newPlayer(p.name));
    S = fresh(); cue({ flush: true, stop: true });
  } else if (a === 'stop') {
    S.phase = 'stopped'; S.seq++; cue({ flush: true, stop: true }); cue({ id: 'stop' });
  } else if (a === 'takeover') takeover();
  else if (a === 'stats') showStats();
  else if (a === 'reveal') reveal();
  else if (a === 'next') {
    if (S.phase === 'lobby') takeover();
    else if (S.phase === 'takeover') openMission(0);
    else if (S.phase === 'mission') closeMission();
    else if (S.phase === 'result') (S.mi + 1 < MISSIONS.length ? openMission(S.mi + 1) : showStats());
    else if (S.phase === 'stats') reveal();
  }
}

function onPhone(e) {
  const id = String(e.id || '').slice(0, 40);
  if (!id) return {};
  let p = players.get(id);
  if (e.t === 'join') {
    const name = cleanName(e.name) || 'HUMAN-' + String(players.size + 1).padStart(3, '0');
    if (p) p.name = name;
    else if (players.size < MAX_PLAYERS) players.set(id, newPlayer(name));
    return { ok: true, name };
  }
  if (e.t === 'exit') { players.delete(id); return { ok: true }; }
  if (e.t === 'vote' && p && S.phase === 'mission') {
    const m = MISSIONS[S.mi];
    if (e.m === m.id && (e.v === 'a' || e.v === 'b') && !p.votes[m.id] && !(m.type === 'nothing' && e.v === 'a')) p.votes[m.id] = e.v;
    return { ok: true };
  }
  return {};
}

// ---------- http ----------
const fwd = (req) => String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '');
const isLocal = (req) => !fwd(req) && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const lanIP = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) return a.address; return 'localhost'; };
const base = () => {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  try { const u = fs.readFileSync(path.join(DIR, '.public_url'), 'utf8').trim(); if (u) return u; } catch (_) {}
  return `http://${lanIP()}:${PORT}`;
};
const have = () => { try { return fs.readdirSync(AUDIO).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)); } catch (_) { return []; } };
const json = (res, o, code) => { res.writeHead(code || 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const file = (res, p, type, cache) => fs.readFile(p, (err, buf) => {
  if (err) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache || 'no-store' }); res.end(buf);
});
const body = (req, cb) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 2000) req.destroy(); }); req.on('end', () => { let o = {}; try { o = JSON.parse(b); } catch (_) {} cb(o || {}); }); };

const PAGES = { '/': 'screen.html', '/play': 'phone.html', '/host': 'host.html' };
const ASSETS = { '/common.js': 'text/javascript; charset=utf-8', '/style.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), url = u.pathname;
  if (req.method === 'GET') {
    if (PAGES[url]) return file(res, path.join(PUB, PAGES[url]), 'text/html; charset=utf-8');
    if (ASSETS[url]) return file(res, path.join(PUB, url), ASSETS[url]);
    if (url === '/p') {
      // The caller's own address, last part hidden, sent back only to that phone. Never stored or shown on the main screen.
      const ip = String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '').replace(/^::ffff:/, '').replace(/\.\d+$/, '.xxx').replace(/(:[0-9a-f]*){4}$/i, ':xxxx');
      return json(res, Object.assign({}, phoneView(players.get(u.searchParams.get('id') || '')), { ip }));
    }
    if (url === '/s') return json(res, screenView(Number(u.searchParams.get('c')) || 0));
    if (url === '/info') return json(res, { play: base() + '/play', local: isLocal(req), eleven: have().length > 0 });
    if (url === '/lines.json') return json(res, { chars: Object.fromEntries(Object.entries(CHAR).map(([k, c]) => [k, c.name])), lines: LINES, have: have() });
    let m = url.match(/^\/audio\/(live\/)?([a-z0-9_]+\.mp3)$/);
    if (m) return file(res, path.join(m[1] ? LIVE : AUDIO, m[2]), 'audio/mpeg', 'max-age=3600');
    m = url.match(/^\/img\/((?:cam[1-3]|creators)\.jpg)$/);
    if (m) return file(res, path.join(DIR, 'img', m[1]), 'image/jpeg', 'max-age=3600');
  }
  if (req.method === 'POST' && url === '/e') return body(req, (o) => json(res, onPhone(o)));
  if (req.method === 'POST' && url === '/host') return body(req, (o) => {
    if (o.k !== HOST_KEY && !isLocal(req)) return json(res, { ok: false }, 403);
    act(String(o.a || ''));
    json(res, { ok: true, phase: S.phase });
  });
  res.writeHead(404); res.end();
}).listen(PORT, '0.0.0.0', () => {
  console.log(`PANIC.EXE  voices: ${Object.keys(VOICES).length ? 'ElevenLabs (' + have().length + ' clips cached)' : 'browser fallback (run gen_audio.js)'}`);
  console.log(`Main screen: http://localhost:${PORT}/?k=${HOST_KEY}`);
  console.log(`Host panel:  ${base()}/host?k=${HOST_KEY}`);
  console.log(`Audience:    ${base()}/play`);
});
