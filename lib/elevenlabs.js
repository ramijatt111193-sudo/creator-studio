// ElevenLabs client. ElevenLabs offers NO embeddable email login for
// third-party tools — the supported path is the user's own API key, pasted
// once in Settings. The key is stored locally and never sent anywhere else.
const BASE = 'https://api.elevenlabs.io/v1';

async function call(apiKey, path, { method = 'GET', body = null, json = true } = {}) {
  if (!apiKey) throw new Error('Add your ElevenLabs API key in Settings first. (ElevenLabs has no email login inside this tool — the API key is how it connects.)');
  // Hard timeout: without one, an unreachable api.elevenlabs.io hangs the
  // request (and the UI) forever instead of failing with a clear error.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'xi-api-key': apiKey,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') throw new Error('ElevenLabs did not answer within 15s — check your connection and try again.');
    throw new Error('Could not reach ElevenLabs: ' + (e.message || e));
  }
  clearTimeout(timer);
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    if (res.status === 401) throw new Error('ElevenLabs rejected the key (401). Check the API key in Settings.');
    throw new Error(`ElevenLabs returned ${res.status}: ${txt.slice(0, 200)}`);
  }
  return json ? res.json() : res.arrayBuffer();
}

async function listVoices(apiKey) {
  const data = await call(apiKey, '/voices');
  return (data.voices || []).map(v => ({ id: v.voice_id, name: v.name, category: v.category || '', labels: v.labels || {} }));
}

async function getQuota(apiKey) {
  const data = await call(apiKey, '/user/subscription');
  return {
    characterCount: data.character_count ?? null,
    characterLimit: data.character_limit ?? null,
    remaining: (data.character_limit ?? 0) - (data.character_count ?? 0),
    tier: data.tier || null,
  };
}

async function textToSpeech(apiKey, voiceId, text) {
  const buf = await call(apiKey, `/text-to-speech/${voiceId}`, {
    method: 'POST',
    json: false,
    body: {
      text,
      model_id: 'eleven_multilingual_v2',
      output_format: 'mp3_44100_128',
      voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.0, use_speaker_boost: true },
    },
  });
  return Buffer.from(buf);
}

module.exports = { listVoices, getQuota, textToSpeech };
