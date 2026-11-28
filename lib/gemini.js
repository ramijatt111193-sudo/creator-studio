// Google AI Studio (Gemini) client. Free key, no paid account needed.
// Model walk: tries current models in order (gemini-2.0-flash was discontinued
// 2026-06-01, so it is NOT in the list). 25s hard timeout per call.
const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'];
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
let workingModel = null;

function timeout(ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  return { signal: c.signal, clear: () => clearTimeout(t) };
}

async function generateText(apiKey, prompt, { json = false, maxTokens = 8192 } = {}) {
  if (!apiKey) throw new Error('Add your free Gemini API key in Settings (Google AI Studio).');
  const models = workingModel ? [workingModel, ...MODELS.filter(m => m !== workingModel)] : MODELS;
  let lastErr = null;
  for (const model of models) {
    const to = timeout(25000);
    try {
      const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: maxTokens,
          temperature: 0.7,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      };
      const res = await fetch(`${BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: to.signal,
      });
      to.clear();
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        lastErr = new Error(`Gemini ${model} returned ${res.status}: ${txt.slice(0, 200)}`);
        if (res.status === 400 || res.status === 404) continue; // try next model
        throw lastErr;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      if (!text) { lastErr = new Error(`Gemini ${model} returned an empty response.`); continue; }
      workingModel = model;
      return text;
    } catch (e) {
      to.clear();
      lastErr = e;
      if (e.name === 'AbortError') lastErr = new Error(`Gemini ${model} timed out after 25s.`);
    }
  }
  throw lastErr || new Error('Gemini did not answer.');
}

async function generateJson(apiKey, prompt) {
  const raw = await generateText(apiKey, prompt + '\n\nReply with valid JSON only. No markdown fences, no explanations.', { json: true });
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

async function transcribeAudio(apiKey, audioBuffer, mimeType = 'audio/mp3') {
  if (!apiKey) throw new Error('Add your free Gemini API key in Settings (Google AI Studio).');
  const b64 = audioBuffer.toString('base64');
  const models = workingModel ? [workingModel, ...MODELS.filter(m => m !== workingModel)] : MODELS;
  let lastErr = null;
  for (const model of models) {
    const to = timeout(60000);
    try {
      const body = {
        contents: [{ parts: [
          { text: 'Transcribe this audio exactly, word for word, in the language spoken. Do not summarise, do not add anything, do not remove anything. Return only the transcript as plain text.' },
          { inlineData: { mimeType, data: b64 } },
        ] }],
        generationConfig: { maxOutputTokens: 8192, temperature: 0.1 },
      };
      const res = await fetch(`${BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: to.signal,
      });
      to.clear();
      if (!res.ok) { const t = await res.text().catch(() => ''); lastErr = new Error(`Gemini ${model} ${res.status}: ${t.slice(0, 200)}`); if (res.status === 400 || res.status === 404) continue; throw lastErr; }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim() || '';
      if (!text) { lastErr = new Error(`Gemini ${model} returned an empty transcript.`); continue; }
      workingModel = model;
      return text;
    } catch (e) {
      to.clear();
      lastErr = e.name === 'AbortError' ? new Error(`Gemini ${model} timed out transcribing audio.`) : e;
    }
  }
  throw lastErr || new Error('Gemini did not transcribe the audio.');
}

// Describe frames (base64 JPEGs) for the policy check of a finished video.
async function describeFrames(apiKey, frameBuffers) {
  const parts = [{ text: 'These are frames from a short video, in order. Describe: (1) the on-screen text visible in each frame, (2) any watermark or logo from another platform (e.g. TikTok), (3) any violent, sexual, graphic or shocking imagery. Be factual and brief. Return JSON: {"onScreenText": "...", "watermarks": "...", "sensitiveVisuals": "...", "scenes": "..."}' }];
  for (const b of frameBuffers.slice(0, 6)) parts.push({ inlineData: { mimeType: 'image/jpeg', data: b.toString('base64') } });
  return describeFramesReal(apiKey, parts);
}
async function describeFramesReal(apiKey, parts) {
  const models = workingModel ? [workingModel, ...MODELS.filter(m => m !== workingModel)] : MODELS;
  let lastErr = null;
  for (const model of models) {
    const to = timeout(60000);
    try {
      const res = await fetch(`${BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { maxOutputTokens: 2048, temperature: 0.2, responseMimeType: 'application/json' } }),
        signal: to.signal,
      });
      to.clear();
      if (!res.ok) { const t = await res.text().catch(() => ''); lastErr = new Error(`Gemini ${model} ${res.status}: ${t.slice(0, 200)}`); if (res.status === 400 || res.status === 404) continue; throw lastErr; }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
      workingModel = model;
      return JSON.parse(text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim());
    } catch (e) { to.clear(); lastErr = e.name === 'AbortError' ? new Error(`Gemini ${model} timed out describing frames.`) : e; }
  }
  throw lastErr || new Error('Gemini did not describe the frames.');
}

module.exports = { generateText, generateJson, transcribeAudio, describeFrames, MODELS };
