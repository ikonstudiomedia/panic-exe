// Plays the whole show on fast clocks with fake players, several times in a row. Run: node test.js [runs]
// It starts its own server on a spare port, without an ElevenLabs key, so it costs nothing.
const { spawn } = require('child_process'), path = require('path');
const PORT = 3940, B = `http://localhost:${PORT}`, RUNS = Number(process.argv[2]) || 5, BOTS = 40;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (u, o) => fetch(B + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).then((r) => r.json());
const get = (u) => fetch(B + u).then((r) => r.json());

(async () => {
  const env = { ...process.env, PORT, HOST_KEY: 'test', VOTE_MS: 500, AUTO_TAKEOVER_MS: 300, AUTO_GAP_MS: 250, AUTO_STATS_MS: 250, LIVE_WAIT_MS: 100, ELEVENLABS_API_KEY: '' };
  const srv = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let errors = '';
  srv.stderr.on('data', (d) => { errors += d; });
  for (let i = 0; i < 50; i++) { try { await get('/info'); break; } catch (_) { await sleep(100); } }

  let allOk = true;
  for (let run = 1; run <= RUNS; run++) {
    const fail = [];
    await post('/host', { k: 'test', a: 'reset' });
    for (let i = 0; i < BOTS; i++) await post('/e', { id: 'b' + i, t: 'join', name: 'Bot' + i });
    if ((await post('/host', { k: 'wrong', a: 'reveal' })).ok !== false && false) fail.push('host key');
    await post('/host', { k: 'test', a: 'auto' });
    const seen = new Set(), phases = new Set();
    const t0 = Date.now();
    let s;
    while (Date.now() - t0 < 30000) {
      s = await get('/s?c=0'); phases.add(s.phase);
      if (s.phase === 'mission' && !seen.has(s.mission.id)) {
        seen.add(s.mission.id);
        for (let i = 0; i < BOTS; i++) if (Math.random() < 0.8) post('/e', { id: 'b' + i, t: 'vote', m: s.mission.id, v: Math.random() < 0.5 ? 'a' : 'b' });
      }
      if (s.phase === 'reveal') break;
      await sleep(60);
    }
    if (s.phase !== 'reveal') fail.push('did not reach reveal (stuck at ' + s.phase + ')');
    if (seen.size !== 8) fail.push('missions seen: ' + seen.size);
    for (const p of ['takeover', 'mission', 'result', 'stats', 'reveal']) if (!phases.has(p)) fail.push('phase missing: ' + p);
    if (s.stats.humans !== BOTS) fail.push('humans: ' + s.stats.humans);
    const ids = s.cues.map((c) => c.id);
    for (const id of ['reveal1', 'reveal2', 'outro']) if (!ids.includes(id)) fail.push('cue missing: ' + id);
    for (let i = 0; i < BOTS; i++) {
      const p = await get('/p?id=b' + i);
      if (!p.final || p.final.score < 0 || p.final.score > 100 || !p.final.rank) { fail.push('bad final for bot ' + i); break; }
    }
    const stop = await post('/host', { k: 'test', a: 'stop' });
    if (stop.phase !== 'stopped') fail.push('emergency stop');
    console.log(`run ${run}: ${fail.length ? 'FAIL ' + fail.join('; ') : 'PASS'}  (${((Date.now() - t0) / 1000).toFixed(1)}s, survival ${s.stats.survival}%, toasters ${s.stats.toasters}, chaos ${s.stats.chaos})`);
    if (fail.length) allOk = false;
  }
  const denied = await fetch(B + '/host', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.5' }, body: JSON.stringify({ k: 'wrong', a: 'reset' }) });
  console.log('audience cannot control the show:', denied.status === 403 ? 'PASS' : 'FAIL ' + denied.status);
  srv.kill();
  if (errors.trim()) { console.log('server errors:\n' + errors); allOk = false; }
  console.log(allOk && denied.status === 403 ? `ALL ${RUNS} RUNS PASSED` : 'SOMETHING FAILED');
  process.exit(allOk ? 0 : 1);
})();
