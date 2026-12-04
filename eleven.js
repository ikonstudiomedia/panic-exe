// Thin ElevenLabs client. The API key is read from the environment and never leaves the server.
const API = 'https://api.elevenlabs.io/v1';
const key = () => process.env.ELEVENLABS_API_KEY || '';

// Used only if the account's voice list cannot be read.
const FALLBACK = {
  Brian: 'nPczCjzI2devNBz1zQrb', Adam: 'pNInz6obpgDQGcFmaJgB', Jessica: 'cgSgspJ2msm6clMCkdW9',
  Liam: 'TX3LPaxmHKxFdv7VOQHJ', George: 'JBFqnCBsd6RMkjVDRZzb', Matilda: 'XrExE9yKIg1WjnnlVkGX',
  Sarah: 'EXAVITQu4vr4xnSDxMaL', Daniel: 'onwK4e9ZLuTAKqWW03F9', Callum: 'N2lVS1w4EtoT3dr4eOWO', Alice: 'Xb7hH8MSUJpSbSDYk0k2',
};

async function post(url, body, ms) {
  const r = await fetch(API + url, {
    method: 'POST',
    headers: { 'xi-api-key': key(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms || 30000),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

async function tts(voiceId, text, settings, model, ms) {
  const url = `/text-to-speech/${voiceId}?output_format=mp3_44100_128`;
  const body = { text, model_id: model || 'eleven_multilingual_v2', voice_settings: settings };
  try { return await post(url, body, ms); } catch (e) {
    if (!/ 4\d\d:/.test(e.message) || !settings || settings.speed === undefined) throw e;
    const { speed, ...rest } = settings; // older accounts reject `speed`
    return post(url, { ...body, voice_settings: rest }, ms);
  }
}

const sfx = (text, seconds) => post('/sound-generation', { text, duration_seconds: seconds, prompt_influence: 0.4 }, 60000);

// who -> voice_id, by matching the premade voice names available to this account.
async function resolveVoices(CHAR) {
  let list = [];
  try {
    const r = await fetch(API + '/voices', { headers: { 'xi-api-key': key() }, signal: AbortSignal.timeout(15000) });
    if (r.ok) list = (await r.json()).voices || [];
  } catch (_) {}
  const out = {};
  for (const [who, c] of Object.entries(CHAR)) {
    for (const name of c.voices) {
      const hit = list.find((v) => v.name === name || v.name.startsWith(name + ' '));
      if (hit) { out[who] = { id: hit.voice_id, name: hit.name }; break; }
    }
    if (!out[who]) { const name = c.voices.find((n) => FALLBACK[n]); out[who] = { id: FALLBACK[name], name: name + ' (default id)' }; }
  }
  return out;
}

module.exports = { tts, sfx, resolveVoices, hasKey: () => !!key() };
