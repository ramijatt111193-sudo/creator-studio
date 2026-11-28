// Niche & RPM Radar data. RPM figures are REPORTED estimates for Facebook
// Reels (Nov 2026 research); most creators earn $0.02–$0.20 per 1,000 views.
// Finance $2.50–$4.00 figures seen elsewhere are long-form video RPM, NOT Reels.
const NICHES = [
  { id: 'finance', name: 'Personal Finance & Money Mistakes', platforms: ['Facebook', 'YouTube', 'TikTok'], policyRisk: 'Medium', rpmLabel: '$0.30 – $2.00+', rpmMid: 1.15, trend: 'Rising',
    howTo: 'Make a 60–90 second countdown video: hook with the shocking money fact in the first 2 seconds (\'He earned $400 million — and lost every dollar\'), then count down 3–4 real, verifiable cases, one new image every 2 seconds, captions centred on screen. Never promise viewers earnings or give personal financial advice — tell stories, don\'t instruct. End with a genuine question, not engagement bait.',
    why: 'Advertisers pay the most for money content, and US viewers save and share money-mistake stories at high rates.',
    viral: { title: 'The $400 Million Countdown — Rich, Then Broke', hook: 'He earned $400 million… and lost every single dollar.', concept: 'A 60-second vertical countdown of real, widely reported money downfalls, counting down from No. 4 to the most shocking case at No. 1. Each case gets one dramatic scene; a new visual lands every 2 seconds and bold captions sit centred on screen.',
      scenes: [
        { label: 'Hook', camera: 'Slow push-in', visual: 'A stunned businessman in a dark office stares at a giant glowing counter reading $400,000,000 as it starts spinning down toward zero, papers flying off the desk.' },
        { label: 'No. 4', camera: 'Quick zoom-in', visual: 'A lottery winner\'s mansion at dusk with a FOR SALE sign being hammered into the lawn, luxury cars being loaded onto a tow truck.' },
        { label: 'No. 3', camera: 'Pan right', visual: 'A famous athlete\'s empty trophy room, shelves bare, one framed jersey left hanging crooked on the wall, dust in a shaft of light.' },
        { label: 'No. 2', camera: 'Dolly forward', visual: 'A celebrity shopping spree frozen mid-frame — designer bags and gold jewellery on a counter — as a bailiff\'s hand places a seizure notice on top.' },
        { label: 'No. 1', camera: 'Slow zoom-out', visual: 'The same businessman now sitting alone on the steps of a repossessed mansion at sunrise, one suitcase beside him, the counter behind him settling on $0.' },
      ] } },
  { id: 'health', name: 'Health & Weight Loss Stories', platforms: ['Facebook', 'YouTube', 'TikTok'], policyRisk: 'High', rpmLabel: '$0.20 – $1.00', rpmMid: 0.6, trend: 'Rising',
    howTo: 'Tell one person\'s real transformation story in 60–90 seconds: where they started, the turning point, what changed. Use only claims you can source, never promise cures or specific weight loss in a set time, and avoid before/after shock framing. Put a clear \'this is a story, not medical advice\' line in the caption.',
    why: 'Huge US demand and strong advertiser spend, but it is the most heavily moderated category on every platform.',
    viral: { title: 'The Day Everything Changed — One Real Transformation Story', hook: 'Her doctor gave her one year. She decided to fight.', concept: 'A 75-second vertical story of one real person\'s health turning point: the wake-up call, the first hard week, the small daily habits, and life today. Respectful, factual storytelling — no miracle claims, no shock before/after framing.',
      scenes: [
        { label: 'The wake-up call', camera: 'Static close-up', visual: 'A woman in her forties sits in a bright doctor\'s office, listening seriously, hands folded, a chart on the desk between them.' },
        { label: 'Day one', camera: 'Tracking shot', visual: 'Early morning: she ties her walking shoes on the front step, takes a breath, and walks down a quiet suburban street in golden light.' },
        { label: 'The routine', camera: 'Slow pan left', visual: 'A kitchen counter with colourful vegetables, a water bottle and a simple meal-prep box; her hand ticks a box on a wall calendar.' },
        { label: 'The setback', camera: 'Slow push-in', visual: 'Rain outside a window; she sits on the sofa looking at her walking shoes, then picks up a phone and calls a friend for support.' },
        { label: 'Today', camera: 'Wide crane up', visual: 'The same woman walking a hilltop trail at sunrise with that friend, both laughing, city spread out below in warm light.' },
      ] } },
  { id: 'tech', name: 'Tech & AI Tools', platforms: ['YouTube', 'TikTok', 'Facebook'], policyRisk: 'Low', rpmLabel: '$0.20 – $0.80', rpmMid: 0.5, trend: 'Rising',
    howTo: 'Show one tool doing one surprising job in under 90 seconds: open with the end result on screen, then the 3 steps to get it. Screen-record the real tool — never fake the output. Name the tool in the first line of the caption so search picks it up.',
    why: 'AI tools content is still growing fast in the US and carries very little policy risk when you demo real tools.',
    viral: { title: 'One Photo In — A Whole Video Out', hook: 'This AI turned ONE photo into a full video. Watch.', concept: 'A 45-second vertical demo: the finished AI video plays first (the result is the hook), then the screen recording rewinds to show the single photo, the one-line prompt, and the generate button — proof it was real, in three steps.',
      scenes: [
        { label: 'The result first', camera: 'Fast zoom-in', visual: 'A phone on a desk plays a cinematic video of a woman walking through a neon Tokyo street — the video fills the whole frame.' },
        { label: 'Rewind', camera: 'Quick pull-back', visual: 'The video rewinds in a blur back to a single still portrait photo on the phone screen, a finger taps the photo.' },
        { label: 'The prompt', camera: 'Over-the-shoulder', visual: 'Close-up of one line of text being typed under the photo on a clean app interface, cursor blinking at the end of the line.' },
        { label: 'Generate', camera: 'Push-in on screen', visual: 'A thumb taps a glowing Generate button; a progress ring sweeps and the still photo begins to move — hair stirring, lights flickering.' },
        { label: 'The reveal', camera: 'Slow zoom-out', visual: 'The finished video plays full-screen again, now matching the opening shot exactly, phone resting on the desk beside a coffee cup.' },
      ] } },
  { id: 'truecrime', name: 'True Crime & Dark Stories', platforms: ['Facebook', 'YouTube', 'TikTok'], policyRisk: 'Medium', rpmLabel: '$0.15 – $0.60', rpmMid: 0.38, trend: 'Hot',
    howTo: 'Pick one lesser-known case and tell it as a countdown to the reveal: hook with the mystery, add one new fact every 10–15 seconds, change the image each time. Keep it factual and respectful — no graphic detail, no glorifying the criminal, and stick to widely reported facts.',
    why: 'Story-driven crime content holds attention to the last second, which is exactly what the Reels algorithm rewards.',
    viral: { title: 'The Voicemail That Solved a 20-Year Case', hook: 'For 20 years, nobody knew. Then one voicemail changed everything.', concept: 'A 90-second vertical retelling of a lesser-known cold case built around one piece of evidence. One new fact every 15 seconds, each with its own moody visual, ending on the reveal that closed the case. Factual and respectful throughout.',
      scenes: [
        { label: 'The mystery', camera: 'Slow push-in', visual: 'A dusty evidence box on a metal shelf in a dark archive room, a single lamp swinging slightly, case number stencilled on the side.' },
        { label: 'That night', camera: 'Slow dolly forward', visual: 'A quiet small-town street in 2004, fog under orange streetlights, one house with a porch light still on.' },
        { label: 'The investigation', camera: 'Pan across', visual: 'A detective\'s corkboard — photographs, a map, red string connecting three points — in a dim office at night.' },
        { label: 'The dead end', camera: 'Static wide shot', visual: 'The same corkboard years later, faded and dusty, one photograph curled at the corner, office empty.' },
        { label: 'The voicemail', camera: 'Extreme close-up', visual: 'An old answering machine on a kitchen counter, its red light blinking in the dark; a hand reaches in and presses play.' },
      ] } },
  { id: 'celebrity', name: 'Celebrity Fortunes & Downfalls', platforms: ['Facebook', 'TikTok', 'YouTube'], policyRisk: 'Medium', rpmLabel: '$0.10 – $0.50', rpmMid: 0.3, trend: 'Hot',
    howTo: 'Use the countdown format: \'No. 3…\' down to the most shocking case at No. 1. Keep the hook as the biggest number (\'He blew $650 MILLION\'). One celebrity per number, 6–8 images per video, image change every 2 seconds, centred captions, fast-paced voice with no gaps. Only use widely reported figures, and write your own script — never repost another creator\'s video.',
    why: 'Famous names stop the scroll instantly in the US feed, and fortune-and-downfall stories combine fame with money — the two strongest hooks.',
    viral: { title: 'Celebrities Who Lost Everything — The Countdown', hook: 'He blew $650 MILLION. And he is not even number one.', concept: 'A 90-second vertical countdown, No. 4 down to No. 1, of celebrities who lost fortunes — the owner\'s signature format. Each number is one celebrity scene with a fortune counter crashing on screen, a new image every 2 seconds, centred captions and a fast, gapless narration pace.',
      scenes: [
        { label: 'Hook', camera: 'Fast push-in', visual: 'A glamorous film star waves on a red carpet in a shower of camera flashes as a huge on-screen fortune counter spins up to $650,000,000.' },
        { label: 'No. 4', camera: 'Pan left', visual: 'An auction room: a paddle rises as the star\'s mansion appears on the auction screen behind the auctioneer.' },
        { label: 'No. 3', camera: 'Dolly forward', visual: 'A row of luxury sports cars in a dark garage being tagged with lot numbers by men in suits, one cover pulled off a dusty car.' },
        { label: 'No. 2', camera: 'Slow zoom-in', visual: 'A glass case of gold watches and jewellery photographed for an auction catalogue, price tags face-down.' },
        { label: 'No. 1', camera: 'Slow zoom-out', visual: 'A vast bank vault door swings open on an empty vault — one shelf, one dusty chair — as the fortune counter crashes to zero.' },
      ] } },
  { id: 'motivation', name: 'Motivation & Mindset', platforms: ['Facebook', 'YouTube', 'TikTok'], policyRisk: 'Low', rpmLabel: '$0.10 – $0.45', rpmMid: 0.28, trend: 'Steady',
    howTo: 'Anchor every video to one real story — an athlete, founder or artist who failed publicly and came back. Hook with the failure, not the success. 60 seconds, one idea, strong final line viewers will want to save.',
    why: 'Evergreen demand and almost no policy risk; performs reliably when tied to a real person\'s story instead of generic quotes.',
    viral: { title: 'Rejected 30 Times — Then He Built an Empire', hook: 'Thirty publishers said no. He kept the rejection letters.', concept: 'A 60-second vertical comeback story anchored to one real person\'s public failure: the rejection wall, the lowest night, the decision to continue, and the result. One idea, one strong final line made to be saved and shared.',
      scenes: [
        { label: 'The failure', camera: 'Slow push-in', visual: 'A young writer at a small desk pins another rejection letter to a wall already covered with them, evening light through blinds.' },
        { label: 'The lowest night', camera: 'Static shot', visual: 'The same desk at 2 a.m., one lamp, cold coffee, the manuscript stacked beside a ringing-then-silent phone.' },
        { label: 'The decision', camera: 'Close-up', visual: 'His hand smooths the newest rejection letter and pins it in the centre of the wall like a trophy, then reaches for a pen.' },
        { label: 'The work', camera: 'Time-lapse feel', visual: 'Seasons pass outside the window as pages stack higher, the wall of letters now behind a growing pile of finished chapters.' },
        { label: 'The result', camera: 'Slow crane up', visual: 'A bookshop window at sunrise: his book stacked in a proud display, his reflection smiling in the glass.' },
      ] } },
  { id: 'luxury', name: 'Luxury & Rich Lifestyle', platforms: ['Facebook', 'TikTok', 'YouTube'], policyRisk: 'Low', rpmLabel: '$0.10 – $0.40', rpmMid: 0.25, trend: 'Steady',
    howTo: 'Count down the most extreme real purchases or homes of one famous person. Lead with the price in the hook, show a new image every 2 seconds, and keep every figure verifiable from public reporting.',
    why: 'Wealth visuals hold attention and attract brand-safe advertisers; pairs naturally with celebrity and finance angles.',
    viral: { title: 'Inside the $100 Million House Nobody Can Sell', hook: 'It costs $100 million — and nobody wants it.', concept: 'A 60-second vertical tour of one real mega-mansion that keeps failing to sell: the price reveal, the insane rooms, and the twist of why it sits empty. A new room every few seconds, price tags as centred captions.',
      scenes: [
        { label: 'The price', camera: 'Aerial drone approach', visual: 'A marble mega-mansion on a cliff above the ocean at golden hour, gates opening as the camera glides toward the front doors.' },
        { label: 'The pool', camera: 'Dolly forward', visual: 'An indoor pool hall with a waterfall wall, steam rising, gold mosaic tiles glittering under skylights.' },
        { label: 'The cinema', camera: 'Slow pan right', visual: 'A private cinema with twelve velvet seats, a star-field ceiling and a screen the size of a house wall.' },
        { label: 'The garage', camera: 'Tracking shot', visual: 'An underground garage with thirty polished sports cars in a perfect line under strip lights.' },
        { label: 'The twist', camera: 'Slow zoom-out', visual: 'A vast empty ballroom, one chandelier, dust in the light beams — no furniture, no people, silent and unsold.' },
      ] } },
  { id: 'history', name: 'History Facts & Forgotten Events', platforms: ['YouTube', 'Facebook', 'TikTok'], policyRisk: 'Low', rpmLabel: '$0.08 – $0.35', rpmMid: 0.22, trend: 'Steady',
    howTo: 'One event per video, told backwards from its strangest detail. Hook: \'The day X happened, nobody believed it.\' Use public-domain or Wikimedia images so there is zero copyright risk.',
    why: 'Curiosity content with very long shelf life — old videos keep getting pushed for months.',
    viral: { title: 'The Ship That Sank Twice', hook: 'This ship sank, was raised… and sank again with the same captain.', concept: 'A 75-second vertical history story told backwards from its strangest detail: one forgotten event, five scenes, each revealing an earlier piece of the puzzle until the opening scene makes sense.',
      scenes: [
        { label: 'The strange detail', camera: 'Slow push-in', visual: 'A barnacle-covered ship\'s bell on a museum stand, a plaque beneath it, a visitor\'s hand hovering over the engraving.' },
        { label: 'The first sinking', camera: 'Wide shot', visual: 'A 1912 harbour in grey rain: a steamship listing heavily at the dock as crowds watch from behind rope barriers.' },
        { label: 'The raising', camera: 'Crane up', visual: 'Massive harbour cranes and chains hauling the dripping hull out of black water, workers silhouetted against the sky.' },
        { label: 'The same captain', camera: 'Close-up', visual: 'An older captain in a heavy coat boards the repaired ship years later, gripping the rail, jaw set, gulls circling.' },
        { label: 'The bell', camera: 'Slow zoom-out', visual: 'Underwater light rays on the seabed where the bell rests in the sand — matching the museum shot that opened the video.' },
      ] } },
  { id: 'sports', name: 'Sports Stories & Comebacks', platforms: ['Facebook', 'YouTube', 'TikTok'], policyRisk: 'Medium', rpmLabel: '$0.05 – $0.25', rpmMid: 0.15, trend: 'Steady',
    howTo: 'Tell the comeback as a countdown of turning points. Use photos, never broadcast clips. Hook with the lowest moment (\'Released by three teams — then he won the title\').',
    why: 'Comeback stories are highly shareable in the US, but match footage is copyright-protected — stills and narration are the safe route.',
    viral: { title: 'Cut Three Times — Then He Won the Title', hook: 'Three teams cut him. Two years later, he lifted the trophy.', concept: 'A 60-second vertical comeback countdown told in stills-style scenes (no broadcast footage): the three rejections as turning points, the empty-gym training winter, and the title moment retold as a cinematic recreation.',
      scenes: [
        { label: 'The lowest moment', camera: 'Static close-up', visual: 'A young player alone in an empty locker room reads a release letter, his kit bag packed at his feet, one light flickering.' },
        { label: 'Cut again', camera: 'Slow dolly back', visual: 'He walks out of a stadium tunnel carrying his boots, gates closing behind him, evening crowd noise fading.' },
        { label: 'The winter', camera: 'Tracking shot', visual: 'Dawn in a dark empty gym: the same player running drills alone, breath visible, a single court light overhead.' },
        { label: 'The call', camera: 'Push-in', visual: 'His phone lights up on the gym bench mid-drill; he stares at the coach\'s name on the screen, disbelief on his face.' },
        { label: 'The title', camera: 'Crane up through confetti', visual: 'Under stadium lights he lifts a gleaming trophy as confetti falls, teammates swarming in, crowd a sea of lights.' },
      ] } },
  { id: 'movies', name: 'Movies & TV Explained', platforms: ['YouTube', 'TikTok', 'Facebook'], policyRisk: 'Medium', rpmLabel: '$0.05 – $0.20', rpmMid: 0.13, trend: 'Steady',
    howTo: 'Explain one hidden detail or ending in 90 seconds with mostly your own narration and stills. Your commentary must be the main content — that is what keeps it transformative instead of reused content.',
    why: 'Ending-explained and hidden-detail videos ride existing fandoms; keep clips minimal and transformative to stay safe.',
    viral: { title: 'The Background Detail That Explains the Whole Ending', hook: 'Pause at 41 minutes. The ending was spoiled in the background.', concept: 'A 90-second vertical explainer built around one hidden background detail: the detail circled first (the hook), then the three scenes it secretly connects, and the ending it predicted. Narration-led and transformative — original analysis, minimal stills.',
      scenes: [
        { label: 'The detail', camera: 'Digital zoom-in', visual: 'A moody detective-office scene freezes; a glowing circle highlights a small newspaper headline pinned on the wall in the background.' },
        { label: 'Connection one', camera: 'Pan left', visual: 'An earlier street scene at night: the same newspaper blows across the pavement at the hero\'s feet, unnoticed.' },
        { label: 'Connection two', camera: 'Push-in', visual: 'A café scene: the headline\'s photograph hangs framed behind two characters mid-conversation, out of focus.' },
        { label: 'Connection three', camera: 'Slow dolly forward', visual: 'The villain\'s study — the same framed photograph now in sharp focus on the desk as a hand sets down a glass beside it.' },
        { label: 'The ending', camera: 'Slow zoom-out', visual: 'The film\'s final confrontation recreated in silhouette against a huge window, the headline\'s meaning now obvious.' },
      ] } },
  { id: 'entertainment', name: 'General Entertainment', platforms: ['Facebook', 'TikTok', 'YouTube'], policyRisk: 'Medium', rpmLabel: '$0.02 – $0.10', rpmMid: 0.06, trend: 'Steady',
    howTo: 'If you post entertainment, win on volume and watch time: series format, part 1/part 2 hooks, and post daily at the same time so the algorithm learns your slot.',
    why: 'The biggest audience but the lowest advertiser rates — most creators earn $0.02–$0.20 per 1,000 views here.',
    viral: { title: 'Rating Strangers\' Hidden Talents — Part 1 Ends on a Cliffhanger', hook: 'Wait for the last one. Nobody expected THAT voice.', concept: 'A 45-second vertical series episode: three quick street-talent moments, each rated on screen, with the best one teased in the hook and paid off in the final seconds — engineered for part 2 comments and daily posting at the same slot.',
      scenes: [
        { label: 'The tease', camera: 'Quick zoom-in', visual: 'A shy young singer on a sunny street opens her mouth — the frame freezes a split second before the note, crowd mid-gasp.' },
        { label: 'Talent one', camera: 'Handheld follow', visual: 'A street juggler fumbles five clubs, catches them all at the last second; three gold rating stars pop onto the screen.' },
        { label: 'Talent two', camera: 'Orbit shot', visual: 'A dancer spins on a cardboard mat as a small crowd claps in rhythm, four stars pop in with a ding.' },
        { label: 'The build-up', camera: 'Slow push-in', visual: 'Back to the shy singer: the crowd leans in, the host lowers the microphone, total silence for one beat.' },
        { label: 'The payoff', camera: 'Pull-back wide', visual: 'She belts a huge note; hats fly, the crowd erupts, five stars explode on screen — freeze-frame on the shock for part 2.' },
      ] } },
  { id: 'comedy', name: 'Comedy & Memes', platforms: ['TikTok', 'Facebook', 'YouTube'], policyRisk: 'High', rpmLabel: '$0.02 – $0.08', rpmMid: 0.05, trend: 'Steady',
    howTo: 'Only post comedy you filmed or substantially remixed yourself — your own voice-over, your own edit, your own punchline. Never repost another page\'s meme video with a new caption.',
    why: 'Fast growth but the lowest RPM, and reposted memes are the classic unoriginal-content trap that suspends pages.',
    viral: { title: 'POV: The Group Chat Plans a Trip (Original Skit)', hook: 'POV: the group chat tries to plan ONE trip.', concept: 'A 40-second vertical original skit: one actor plays all four friends in a group-chat trip plan that collapses in stages — the budget friend, the ghost, the one who invites extra people. Self-filmed and original, which is exactly what keeps comedy monetizable.',
      scenes: [
        { label: 'The setup', camera: 'Static tripod shot', visual: 'A phone on a table lights up with a group-chat message: \'TRIP THIS SUMMER?\' — four typing bubbles appear at once.' },
        { label: 'The budget friend', camera: 'Jump cut close-up', visual: 'The actor in a hoodie with a calculator and a spreadsheet shakes his head at a flight price, horrified.' },
        { label: 'The ghost', camera: 'Jump cut', visual: 'The same actor in pyjamas reads the messages, types \'haha nice\', and puts the phone face-down — seen-but-no-reply bubble on screen.' },
        { label: 'The chaos friend', camera: 'Jump cut wide', visual: 'The actor in sunglasses announces he invited six extra people; chat bubbles explode across the frame.' },
        { label: 'The punchline', camera: 'Slow zoom-in', visual: 'The phone screen: the group name has been changed to \'Trip 2027 (maybe)\'. The actor sighs straight into the camera.' },
      ] } },
];

const BEST_TIMES = [
  { platform: 'Facebook', time: '6–9 pm US Eastern', days: 'Tuesday – Friday', note: 'Reels get their first push in the evening scroll, when US viewers are off work and on the couch.' },
  { platform: 'YouTube', time: '12–3 pm US Eastern', days: 'Thursday – Saturday', note: 'Posting a few hours before the evening peak lets the video gather watch time before prime time.' },
  { platform: 'TikTok', time: '7–10 pm US Eastern', days: 'Tuesday – Thursday', note: 'Weeknight evenings are TikTok\'s heaviest US usage window; weekends are hit-or-miss by niche.' },
  { platform: 'Instagram', time: '6–9 pm US Eastern', days: 'Monday – Thursday', note: 'Reels posted into the evening scroll ride the same after-work window as Facebook.' },
];

const WEEKLY_PLAN = [
  { dayOffset: 0, nicheId: 'finance', nicheName: 'Personal Finance & Money Mistakes', platform: 'Facebook', rpmLabel: '$0.30 – $2.00+', formatTitle: 'The $400 Million Countdown — Rich, Then Broke', hook: 'He earned $400 million… and lost every single dollar.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 1, nicheId: 'motivation', nicheName: 'Motivation & Mindset', platform: 'Facebook', rpmLabel: '$0.10 – $0.45', formatTitle: 'Rejected 30 Times — Then He Built an Empire', hook: 'Thirty publishers said no. He kept the rejection letters.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 2, nicheId: 'entertainment', nicheName: 'General Entertainment', platform: 'Facebook', rpmLabel: '$0.02 – $0.10', formatTitle: 'Rating Strangers\' Hidden Talents — Part 1 Ends on a Cliffhanger', hook: 'Wait for the last one. Nobody expected THAT voice.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 3, nicheId: 'truecrime', nicheName: 'True Crime & Dark Stories', platform: 'Facebook', rpmLabel: '$0.15 – $0.60', formatTitle: 'The Voicemail That Solved a 20-Year Case', hook: 'For 20 years, nobody knew. Then one voicemail changed everything.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 4, nicheId: 'sports', nicheName: 'Sports Stories & Comebacks', platform: 'Facebook', rpmLabel: '$0.05 – $0.25', formatTitle: 'Cut Three Times — Then He Won the Title', hook: 'Three teams cut him. Two years later, he lifted the trophy.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 5, nicheId: 'health', nicheName: 'Health & Weight Loss Stories', platform: 'Facebook', rpmLabel: '$0.20 – $1.00', formatTitle: 'The Day Everything Changed — One Real Transformation Story', hook: 'Her doctor gave her one year. She decided to fight.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
  { dayOffset: 6, nicheId: 'luxury', nicheName: 'Luxury & Rich Lifestyle', platform: 'Facebook', rpmLabel: '$0.10 – $0.40', formatTitle: 'Inside the $100 Million House Nobody Can Sell', hook: 'It costs $100 million — and nobody wants it.', bestTime: 'Tuesday – Friday · 6–9 pm US Eastern' },
];

function todayPick(localDate) {
  const d = localDate ? new Date(localDate + 'T12:00:00') : new Date();
  const day = d.getDay(); // 0 Sun
  const order = ['celebrity', 'finance', 'tech', 'truecrime', 'health', 'motivation', 'luxury'];
  return order[day % order.length];
}

module.exports = { NICHES, BEST_TIMES, WEEKLY_PLAN, todayPick };
