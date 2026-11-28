// Policy rules for Facebook / YouTube / TikTok. Rule-based scan first;
// Gemini adds a second opinion when a key is configured. Scores are honest:
// anything the tool cannot measure is listed under notMeasured, never faked.
const RULES = [
  { platform: 'facebook', area: 'Unoriginal & reused content', risk: 'High', severity: 'high',
    patterns: [/repost/i, /re-upload/i, /credit to (the )?owner/i, /not my video/i],
    fix: 'Use only content you filmed or substantially transformed with your own narration and edit.' },
  { platform: 'facebook', area: 'Engagement bait', risk: 'High', severity: 'high',
    patterns: [/comment (yes|YES|below)/i, /like and share/i, /tag (a )?friend/i, /follow for follow/i, /share (this )?to win/i],
    fix: 'Remove like/comment/share instructions. End with a genuine question instead.' },
  { platform: 'facebook', area: 'Financial claims', risk: 'High', severity: 'high',
    patterns: [/guaranteed (income|money|earnings|returns?)/i, /get rich quick/i, /make \$[\d,]+ (a )?(day|week|month)/i, /earn \$[\d,]+/i, /double your money/i],
    fix: 'Remove earnings promises and guaranteed-income claims. Tell stories, do not promise results.' },
  { platform: 'facebook', area: 'Medical & health claims', risk: 'High', severity: 'high',
    patterns: [/cure(s|d)? (cancer|diabetes|disease)/i, /miracle (remedy|cure|pill)/i, /lose \d+ (kg|lbs|pounds) in/i, /doctors (hate|don\'t want)/i],
    fix: 'Remove cure and miracle claims and specific weight-loss promises.' },
  { platform: 'facebook', area: 'Clickbait & sensational content', risk: 'Medium', severity: 'medium',
    patterns: [/you won'?t believe/i, /shocking( truth)?/i, /sell (his|her|their) soul/i, /what happens next will/i],
    fix: 'Remove sensational tropes and withheld-information teasing; state the fact plainly.' },
  { platform: 'youtube', area: 'Reused content (monetization)', risk: 'High', severity: 'high',
    patterns: [/repost/i, /re-upload/i, /not my video/i, /credit to (the )?owner/i],
    fix: 'Add significant original commentary or transformation — narration-led analysis, not a re-upload.' },
  { platform: 'youtube', area: 'Deceptive practices & scams', risk: 'High', severity: 'high',
    patterns: [/guaranteed (income|money|earnings)/i, /free money/i, /click (the )?link (to|and) (win|claim)/i],
    fix: 'Remove fake giveaways, guaranteed earnings and misleading titles.' },
  { platform: 'youtube', area: 'Misinformation', risk: 'High', severity: 'high',
    patterns: [/miracle cure/i, /cure(s|d)? cancer/i, /secret (investment|trick) (banks|they)/i],
    fix: 'Remove medical and financial misinformation.' },
  { platform: 'youtube', area: 'Advertiser-friendly guidelines', risk: 'Medium', severity: 'medium',
    patterns: [/\b(fuck|shit|bitch)\b/i, /graphic (violence|gore)/i],
    fix: 'Strong profanity, violence and sensational content can make a video ineligible for full ads.' },
  { platform: 'tiktok', area: 'Unoriginal & watermarked content', risk: 'High', severity: 'high',
    patterns: [/repost/i, /not my video/i],
    fix: 'Reposts and videos carrying another platform watermark are suppressed and can be removed.' },
  { platform: 'tiktok', area: 'Scams & financial claims', risk: 'High', severity: 'high',
    patterns: [/guaranteed (income|money|returns?)/i, /get rich quick/i, /crypto (will|going to) (moon|10x|100x)/i, /double your money/i],
    fix: 'Remove get-rich-quick, fake giveaways and guaranteed returns.' },
  { platform: 'tiktok', area: 'Medical misinformation', risk: 'High', severity: 'high',
    patterns: [/miracle cure/i, /cure(s|d)? cancer/i, /lose \d+ (kg|lbs) in (a )?(week|days)/i],
    fix: 'Remove unproven cures and rapid weight-loss claims.' },
  { platform: 'tiktok', area: 'Fake engagement', risk: 'Medium', severity: 'medium',
    patterns: [/comment (yes|below)/i, /follow (for|to) follow/i, /like and share/i],
    fix: 'Remove comment bait, follow trains and engagement pods.' },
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

function scoreFindings(findings) {
  let score = 100;
  for (const f of findings) {
    if (f.severity === 'high') score -= 12;
    else if (f.severity === 'medium') score -= 7;
    else score -= 4;
  }
  score = Math.max(0, score);
  const verdict = score >= 85 ? 'Looks safe to post'
    : score >= 60 ? 'Review the flags before posting'
    : `Don't post yet — fix these ${findings.length} issue${findings.length === 1 ? '' : 's'}`;
  return { score, verdict, findings, notMeasured: NOT_MEASURED_TEXT };
}

module.exports = { checkText, scoreFindings, NOT_MEASURED_TEXT };
