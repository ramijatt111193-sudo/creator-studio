// Recreation prompts for the 10 AI video tools. Every prompt is built ONLY
// from the analyzed video's own breakdown — same scenes, same order, same
// people. If the video could not be downloaded, the caller adds the honest
// limit note: "exact same-to-same match cannot be guaranteed".
const TOOLS = [
  { id: 'flow', name: 'Google Flow', blurb: 'Scene-by-scene cinematic descriptions for Google\'s Flow editor.' },
  { id: 'veo3', name: 'Veo 3', blurb: 'Full Veo 3 prompt with dialogue, sound and camera in one block.' },
  { id: 'runway', name: 'Runway Gen-4', blurb: 'Camera-directive style prompt for Runway.' },
  { id: 'kling', name: 'Kling 2', blurb: 'Detailed subject + motion prompt, with a negative prompt.' },
  { id: 'luma', name: 'Luma Dream Machine', blurb: 'Natural-language prompt with Luma camera keywords.' },
  { id: 'pika', name: 'Pika 2', blurb: 'Short, punchy prompt in Pika\'s style.' },
  { id: 'hailuo', name: 'Hailuo (MiniMax)', blurb: 'Prompt with bracketed camera moves like [Push in].' },
  { id: 'sora', name: 'Sora 2', blurb: 'Rich descriptive prose prompt with a shot-by-shot storyboard for OpenAI Sora.' },
  { id: 'seedance', name: 'Seedance 1.0', blurb: 'Multi-shot prompt with timed shots and explicit cuts for ByteDance Seedance.' },
  { id: 'wan', name: 'Wan 2.2', blurb: 'Detailed cinematic paragraph plus a negative prompt for Alibaba Wan.' },
];

const NEGATIVE = 'warped or extra fingers, distorted face, flickering, morphing features, readable gibberish text, watermark, logo, low quality, blurry';

function peopleLine(b) {
  return `The people in this video, exactly as analyzed (no one else appears): ${b.characters.join('; ')}.`;
}
function footer(b) {
  return `Vertical 9:16. Bold captions centred on screen, showing each scene's narration line as it is spoken. Recreate THESE scenes in THIS order — do not add, remove, merge or reorder scenes, people or lines, and do not substitute different people.`;
}
function sceneText(s, i) {
  return `${s.label}: ${s.description}${s.narration ? ` Spoken line: "${s.narration}"` : ''}`;
}

function buildPrompts(b) {
  const scenes = b.scenes.map((s, i) => sceneText(s, i));
  const joined = scenes.join('\n');
  const numbered = b.scenes.map((s, i) => `Scene ${i + 1} (${s.label}): ${s.description}${s.narration ? ` Spoken line: "${s.narration}"` : ''}`).join('\n');
  const shots = b.scenes.map((s, i) => `Shot ${i + 1} (${s.label}): ${s.description}`).join('\n');
  const clips = b.scenes.map((s, i) => `Clip ${i + 1} — ${s.label}: ${s.description}`).join('\n');
  const short = b.scenes.map(s => `${s.label} — ${s.description}`).join(' · ');
  const common = `${peopleLine(b)}\nSetting: ${b.setting} Camera: ${b.cameraStyle} Mood: ${b.mood} Pacing: ${b.pacing}`;
  const out = {};
  out.flow = {
    toolId: 'flow', toolName: 'Google Flow',
    prompt: `Recreate this exact video, scene by scene. ${b.summary}\n\n${common}\n\n${joined}\n\n${footer(b)}`,
  };
  out.veo3 = {
    toolId: 'veo3', toolName: 'Veo 3',
    prompt: `Create a vertical 9:16 video recreating this exact video. ${b.summary}\n\n${common}\n\n${numbered}\n\nAudio: one consistent narrator voice across all scenes, fast pace with no gaps, music low underneath.\n\n${footer(b)}`,
  };
  out.runway = {
    toolId: 'runway', toolName: 'Runway Gen-4', negativePrompt: NEGATIVE,
    prompt: `${b.cameraStyle}, vertical 9:16 — ${joined}\n\n${common}\n\n${footer(b)}`,
  };
  out.kling = {
    toolId: 'kling', toolName: 'Kling 2', negativePrompt: NEGATIVE,
    prompt: `Vertical 9:16, photorealistic, cinematic lighting. Recreate this exact video: ${b.summary}\n\n${common}\n\n${clips}\n\n${footer(b)}`,
  };
  out.luma = {
    toolId: 'luma', toolName: 'Luma Dream Machine',
    prompt: `A photorealistic vertical 9:16 recreation of this exact video: ${b.summary} ${common} ${joined} ${footer(b)}`,
  };
  out.pika = {
    toolId: 'pika', toolName: 'Pika 2', negativePrompt: NEGATIVE,
    prompt: `Vertical 9:16 recreation: ${b.summary} Scenes in order: ${short}. Mood: ${b.mood}. Bold centred captions with each scene's spoken line. Same scenes, same people, same order — nothing added.`,
  };
  out.hailuo = {
    toolId: 'hailuo', toolName: 'Hailuo (MiniMax)',
    prompt: b.scenes.map(s => `[${b.cameraStyle}] ${s.label}: ${s.description}`).join(' ') + ` Vertical 9:16. ${common} ${footer(b)}`,
  };
  out.sora = {
    toolId: 'sora', toolName: 'Sora 2',
    prompt: `Recreate this exact video. ${b.summary}\n\n${common}\n\nStoryboard, in the video's own order:\n${shots}\n\nVertical 9:16, photorealistic detail and natural physics throughout. ${footer(b)}`,
  };
  out.seedance = {
    toolId: 'seedance', toolName: 'Seedance 1.0',
    prompt: b.scenes.map((s, i) => `Shot ${i + 1} (${s.label}): ${s.description}. Cut.`).join('\n') + `\n\nVertical 9:16 multi-shot recreation of this exact video. ${common} ${footer(b)}`,
  };
  out.wan = {
    toolId: 'wan', toolName: 'Wan 2.2', negativePrompt: NEGATIVE,
    prompt: `Cinematic, photorealistic, vertical 9:16. Recreate this exact video: ${b.summary} ${common} ${joined} Rich detail, dramatic natural lighting, smooth physically-accurate motion. ${footer(b)}`,
  };
  return TOOLS.map(t => ({ ...out[t.id], negativePrompt: out[t.id].negativePrompt || null }));
}

// Split a transcript into numbered countdown scenes (No. 4 → No. 1, or
// "One," "Two," ...). Falls back to a single hook scene.
function splitScenes(script) {
  const text = (script || '').trim();
  if (!text) return [];
  const parts = text.split(/(?=(?:No\.\s*\d+|Number\s*\d+|#\s*\d+))/i).map(s => s.trim()).filter(Boolean);
  const numbered = parts.filter(p => /^(No\.|Number|#)\s*\d+/i.test(p));
  const pool = numbered.length >= 2 ? numbered : [text];
  const scenes = pool.map((p) => {
    const m = p.match(/^(No\.\s*\d+|Number\s*\d+|#\s*\d+)\s*[,:\-–]?\s*/i);
    const label = m ? m[1].replace(/\s+/g, ' ').trim() : 'Hook';
    let body = p.replace(/^(No\.\s*\d+|Number\s*\d+|#\s*\d+)\s*[,:\-–]?\s*/i, '').trim();
    // First sentence often names the celebrity: "Name, ..." or "Name did ..."
    const nameMatch = body.match(/^([A-Z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]+){0,2})[,:\s]/);
    const labelWithName = nameMatch ? `${label} — ${nameMatch[1]}` : label;
    return { label: labelWithName, description: body, narration: body };
  });
  return scenes;
}

module.exports = { TOOLS, buildPrompts, splitScenes, NEGATIVE };
