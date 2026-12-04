// Pre-generates every voice line and sound effect with ElevenLabs into ./audio, so the show has zero latency.
// Run: node --env-file=.env gen_audio.js        (skips files that already exist; --force regenerates)
const fs = require('fs'), path = require('path');
const { CHAR, LINES, SFX } = require('./lines');
const eleven = require('./eleven');

const OUT = path.join(__dirname, 'audio');
const FORCE = process.argv.includes('--force');

(async () => {
  if (!eleven.hasKey()) { console.error('ELEVENLABS_API_KEY is not set. The app still runs with browser voices.'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const voices = await eleven.resolveVoices(CHAR);
  fs.writeFileSync(path.join(OUT, 'voices.json'), JSON.stringify(voices, null, 2));
  console.log('Voices:', Object.entries(voices).map(([w, v]) => `${w}=${v.name}`).join(', '));

  const jobs = [];
  for (const [id, [who, text]] of Object.entries(LINES))
    jobs.push({ id, chars: text.length, run: () => eleven.tts(voices[who].id, text, CHAR[who].settings) });
  for (const [id, [prompt, sec]] of Object.entries(SFX))
    jobs.push({ id, chars: 0, run: () => eleven.sfx(prompt, sec) });

  let made = 0, skipped = 0, failed = 0, chars = 0;
  const queue = jobs.slice();
  const worker = async () => {
    for (let j; (j = queue.shift());) {
      const file = path.join(OUT, j.id + '.mp3');
      if (!FORCE && fs.existsSync(file)) { skipped++; continue; }
      try { fs.writeFileSync(file, await j.run()); made++; chars += j.chars; console.log('ok  ', j.id); }
      catch (e) { failed++; console.log('FAIL', j.id, e.message); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`Done: ${made} generated, ${skipped} already there, ${failed} failed, ${chars} characters of speech.`);
})();
