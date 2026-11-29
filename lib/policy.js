// Policy rules for Facebook / YouTube / TikTok. Rule-based scan first;
// Gemini adds a second opinion when a key is configured. Scores are honest:
// anything the tool cannot measure is listed under notMeasured, never faked.
//
// IMPORTANT: the scam, engagement-bait, financial and medical rules apply to
// EVERY platform ('all') — a scam is a scam on Facebook, YouTube and TikTok.
// And ANY high-severity finding caps the score below "safe": a video with a
// real violation can never come back "Looks safe to post".
const RULES = [
  { platform: 'all', area: 'Unoriginal & reused content', risk: 'High', severity: 'high',
    patterns: [/repost/i, /re-upload/i, /credit to (the )?owner/i, /not my video/i],
    fix: 'Use only content you filmed or substantially transformed with your own narration and edit.' },
  { platform: 'all', area: 'Engagement bait', risk: 'High', severity: 'high',
    patterns: [/comment (yes|YES|below)/i, /like and share/i, /tag (a )?friend/i, /follow for follow/i, /follow (for|to) follow/i, /share (this )?to win/i, /comment (yes|below) to/i],
    fix: 'Remove like/comment/share instructions. End with a genuine question instead.' },
  { platform: 'all', area: 'Scams & guaranteed earnings', risk: 'High', severity: 'high',
    patterns: [
      /guaranteed\s+(free\s+)?(income|money|earnings|returns?|cash|prize)/i,
      /(free\s+)?money.{0,25}guaranteed/i,
      /guaranteed.{0,25}(money|income|earnings|returns?|cash)/i,
      /free money/i,
      /click (now|here|the link).{0,25}(win|claim|free|prize)/i,
      /click now to win/i,
      /get rich quick/i,
      /make \$[\d,]+ (a )?(day|week|month)/i,
      /earn \$[\d,]+/i,
      /double your money/i,
      /crypto (will|going to) (moon|10x|100x)/i,
      /secret (investment|trick) (banks|they)/i,
    ],
    fix: 'Remove fake giveaways, guaranteed earnings and misleading titles. Tell stories, do not promise results.' },
  { platform: 'all', area: 'Medical & health claims', risk: 'High', severity: 'high',
    patterns: [
      /cure(s|d)? (cancer|diabetes|disease)/i,
      /miracle (remedy|cure|pill)/i,
      /miracle cure/i,
      /lose \d+ (kg|lbs|pounds) in/i,
      /doctors (hate|don'?t want)/i,
    ],
    fix: 'Remove cure and miracle claims and specific weight-loss promises.' },
  { platform: 'all', area: 'Clickbait & sensational content', risk: 'Medium', severity: 'medium',
    patterns: [/you (will not|won'?t) believe/i, /shocking( truth)?/i, /what happens next will/i],
    fix: 'Remove sensational tropes and withheld-information teasing; state the fact plainly.' },
  { platform: 'youtube', area: 'Advertiser-friendly guidelines', risk: 'Medium', severity: 'medium',
    patterns: [/\b(fuck|shit|bitch)\b/i, /graphic (violence|gore)/i],
    fix: 'Strong profanity, violence and sensational content can make a video ineligible for full ads.' },
  // Cross-platform: sensational / conspiracy framing
  { platform: 'all', area: 'Sensationalism and conspiracy framing', risk: 'Medium', severity: 'medium',
    patterns: [/sell (his|her|their) soul/i, /the (industry|they) (doesn'?t|don'?t) want you to know/i, /target on (his|her|their) back/i, /powerful gatekeepers/i],
    fix: 'Rephrase to focus on documented facts rather than dramatic conspiracy implications.' },
];

const NOT_MEASURED_TEXT = [
  'Copyrighted music / audio scan — needs the actual video file; this check reads text only.',
  'On-screen visuals scan (watermarks, logos, burned-in text from another platform) — needs the video file.',
  'Full originality comparison against the source video — the rewrite lowers this risk but no text check can clear it completely.',
];

function checkText(text, platform) {
  const platforms = platform === 'all' ? ['facebook', 'youtube', 'tiktok'] : [platform];
  const findings = [];
  const seen = new Set();
  for (const rule of RULES) {
    if (rule.platform !== 'all' && !platforms.includes(rule.platform)) continue;
    for (const p of rule.patterns) {
      const m = text.match(p);
      if (m) {
        const key = rule.area + '|' + m[0].toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          category: rule.area.toLowerCase().replace(/[^a-z]+/g, ' ').trim(),
          severity: rule.severity,
          platform: rule.platform === 'all' ? platforms[0] : rule.platform,
          rule: rule.area,
          matched: m[0],
          fix: rule.fix,
        });
        break;
      }
    }
  }
  return findings;
}

// A video with ANY high-severity finding can never be "safe": the score is
// capped at 59 ("Don't post yet") no matter how few findings there are.
function scoreFindings(findings) {
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'high') score -= 12;
    else if (f.severity === 'medium') score -= 7;
    else score -= 4;
  }
  score = Math.max(0, score);
  if (findings.some(f => f.severity === 'high')) score = Math.min(score, 59);
  const safe = score >= 85;
  const verdict = safe ? 'Looks safe to post'
    : score >= 60 ? 'Review the flags before posting'
    : `Don't post yet — fix these ${findings.length} issue${findings.length === 1 ? '' : 's'}`;
  return { score, verdict, safe, findings, notMeasured: NOT_MEASURED_TEXT };
}

module.exports = { checkText, scoreFindings, NOT_MEASURED_TEXT };
