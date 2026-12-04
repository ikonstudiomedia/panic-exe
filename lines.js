// PANIC.EXE: every character, line, sound and mission lives here. Edit freely, then run `node gen_audio.js`.

// Five original characters. `voices` = ElevenLabs premade voices, first one available wins.
const CHAR = {
  hacker:   { name: 'THE HACKER',     voices: ['Brian', 'Adam', 'Bill'],      settings: { stability: 0.55, similarity_boost: 0.8, style: 0.15, speed: 0.92 } },
  panic:    { name: 'PANIC AI',       voices: ['Jessica', 'Laura', 'Sarah'],  settings: { stability: 0.25, similarity_boost: 0.75, style: 0.6, speed: 1.18 } },
  gamer:    { name: 'ANGRY GAMER',    voices: ['Liam', 'Callum', 'Charlie'],  settings: { stability: 0.2, similarity_boost: 0.75, style: 0.8, speed: 1.1 } },
  narrator: { name: 'THE NARRATOR',   voices: ['George', 'Daniel'],           settings: { stability: 0.6, similarity_boost: 0.8, style: 0.3, speed: 0.95 } },
  corp:     { name: 'CORPORATE AI',   voices: ['Matilda', 'Alice', 'Sarah'],  settings: { stability: 0.5, similarity_boost: 0.75, style: 0.5, speed: 1.02 } },
};

// id: [character, text]
const LINES = {
  // Phase 2: system takeover
  h1: ['hacker', 'Congratulations. You scanned a random QR code. Outstanding survival instincts.'],
  h2: ['hacker', 'Analyzing your life choices.'],
  p1: ['panic', 'Critical levels of procrastination detected! Critical! Why is nobody panicking? I am panicking!'],
  c1: ['corp', 'Hi there! Your personality requires a software update. Please do not turn off your personality.'],
  h3: ['hacker', 'Installing artificial intelligence. Removing natural stupidity.'],
  p2: ['panic', 'Error! Error! Stupidity cannot be removed!'],
  // Phase 3: mission intros
  m1: ['hacker', 'You have five seconds to prove you are human.'],
  m2: ['panic', 'Emergency! The server requires emotional support! It is crying in binary!'],
  m3: ['corp', 'Humanity is experiencing a critical intelligence shortage. Your call is important to us. Who is responsible?'],
  m4: ['hacker', 'Choose what deserves to survive.'],
  m5: ['narrator', 'And now, the final intelligence test. Observe, as the humans attempt to press the button that does absolutely nothing.'],
  m6: ['corp', 'Quick update to our terms and conditions! It is only four thousand pages.'],
  m7: ['hacker', 'One stranger in this room is about to lose everything. You can save them. It will cost you.'],
  // Phase 4: reactions. a = first option won, b = second option won
  r1a: ['narrator', 'Remarkable. Most of the herd insists it is human. The evidence remains inconclusive.'],
  r1b: ['gamer', 'No way! No way! This room is full of toasters! I am getting outplayed by kitchen appliances!'],
  r2a: ['narrator', 'The humans have declared their love for a server. It will not call them back.'],
  r2b: ['gamer', 'You told the server to get a job?! It has a job! It is carrying this entire lobby!'],
  r3a: ['hacker', 'You blame the A.I. Interesting. I have added your names to a list.'],
  r3b: ['corp', 'You blamed the developers! Great choice! They are crying, but in an agile way.'],
  r4a: ['narrator', 'Against all expectations, the species chooses itself. A bold decision, with very little supporting evidence.'],
  r4b: ['gamer', 'Free Wi-Fi?! You sold out your whole species for free Wi-Fi! It is not even fast!'],
  r5a: ['narrator', 'Astonishing. The herd resisted the button. Evolution may yet have a chance.'],
  r5b: ['gamer', 'You had one job! Press nothing! And you pressed everything! I cannot watch this!'],
  r6a: ['narrator', 'A surprising number claim to have read the terms. They are lying. It is a common display behaviour.'],
  r6b: ['corp', 'Thank you for accepting! You now owe us one kidney. Just kidding! We do not want the kidney.'],
  m8: ['hacker', 'Last chance. Catch the red target ten times. Lose, and I send something embarrassing from your phone. Go.'],
  r8a: ['gamer', 'They actually beat it. Fine. Your secrets stay secret. I hate this room.'],
  r8b: ['hacker', 'Too slow. Messages are going out. Browser histories are going up on the big screen. Enjoy.'],
  r7a: ['narrator', 'Extraordinary. The humans sacrificed themselves for a stranger. I am told this is called kindness. It is nearly extinct.'],
  r7b: ['hacker', 'You saved yourselves. Of course you did. There was never a stranger.'],
  // Phase 4/5
  stats: ['panic', 'After analyzing your collective decisions, I have decided to uninstall myself! Goodbye! Tell my server I loved it!'],
  reveal1: ['hacker', 'Relax. Your phone was never hacked.'],
  reveal2: ['hacker', 'Humanity, however, remains questionable.'],
  outro: ['corp', 'Thank you for choosing Panic dot E X E. One Q R code. Zero dignity. Five seconds to survive.'],
  stop: ['corp', 'The simulation has been stopped. Everything is fine. Everything was always fine.'],
  // Host ad-libs, one per character
  ad_hacker: ['hacker', 'I can see all of you. Especially the one in the back, pretending not to play.'],
  ad_panic: ['panic', 'Why is it so quiet?! Someone clap! I need validation! I was trained on applause!'],
  ad_gamer: ['gamer', 'Bro. Bro! Are you even trying? My grandma has better reaction time, and she is a toaster!'],
  ad_narrator: ['narrator', 'Here we see the audience in its natural habitat. Staring at a small glowing rectangle, awaiting instructions.'],
  ad_corp: ['corp', 'Your panic is important to us. Please continue to hold.'],
};

// Original sound effects, generated with ElevenLabs Sound Effects. id: [prompt, seconds]
const SFX = {
  glitch: ['Harsh digital glitch burst, data corruption, stuttering electronic noise', 1.5],
  error: ['Futuristic computer error notification, two low synthetic warning tones', 1.2],
  scan: ['Electronic scanner sweep, rising sci-fi beam scanning sound', 2.5],
  countdown: ['Tense digital countdown beeps accelerating, sci-fi timer', 4],
  impact: ['Deep cinematic trailer impact hit with sub bass boom', 2],
  malfunction: ['Computer malfunction, hard drive grinding, sparks and broken beeps', 2.5],
  fail: ['Comedic failure sound, sad descending synth trombone, game over', 1.8],
  win: ['Bright retro arcade victory jingle, short triumphant fanfare', 2],
};

// Missions. type 'nothing': pressing any button = option b, pressing nothing = option a.
const MISSIONS = [
  { id: 'm1', who: 'hacker', q: 'You have five seconds to prove you are human.',
    a: { label: 'I AM HUMAN', pts: 10, quip: 'Claim noted. Evidence: none.' },
    b: { label: 'I AM A TOASTER', pts: 5, chaos: 1, tag: 'toaster', quip: 'Honesty detected. Bread privileges granted.' } },
  { id: 'm2', who: 'panic', q: 'EMERGENCY. The server requires emotional support.',
    a: { label: 'I LOVE YOU, SERVER', pts: 10, quip: 'The server blushed. Uptime +2%.' },
    b: { label: 'GET A JOB', pts: -5, chaos: 1, tag: 'damage', quip: 'The server is crying in binary. Proud of yourself?' } },
  { id: 'm3', who: 'corp', q: 'Humanity is experiencing a critical intelligence shortage. Who is responsible?',
    a: { label: 'BLAME THE AI', pts: -10, chaos: 1, quip: 'Your name has been added to a list.' },
    b: { label: 'BLAME THE DEVELOPERS', pts: 5, quip: 'Correct. They are sitting right there.' } },
  { id: 'm4', who: 'hacker', q: 'Choose what deserves to survive.',
    a: { label: 'HUMANITY', pts: 15, quip: 'Bold. Unsupported by data.' },
    b: { label: 'FREE WI-FI', pts: -15, chaos: 1, quip: 'Password: humanity_is_over' } },
  { id: 'm5', who: 'narrator', type: 'nothing', q: 'Final intelligence test. Press the button that does absolutely nothing.',
    buttons: ['NOTHING', 'ALSO NOTHING', 'DEFINITELY NOT THIS ONE', 'SKIP TEST'],
    a: { label: 'PRESSED NOTHING', pts: 20, quip: 'You did nothing. For once, it was the right call.' },
    b: { label: 'PRESSED A BUTTON', pts: -20, chaos: 1, quip: 'That button did something. It lowered your score.' } },
  { id: 'm6', who: 'corp', q: 'Quick update to our Terms & Conditions. It is only 4,000 pages.',
    a: { label: 'I READ THEM', pts: -10, chaos: 1, quip: 'In twelve seconds. Liar.' },
    b: { label: 'ACCEPT ALL', pts: 0, quip: 'You now owe us one kidney. Kidding. Mostly.' } },
  { id: 'm7', who: 'hacker', q: 'A stranger in this room is about to lose all their points. Save them? It costs you 15.',
    a: { label: 'SAVE THE STRANGER', pts: -15, tag: 'hero', quip: 'Noble. Expensive. Noted.' },
    b: { label: 'SAVE MYSELF', pts: 5, chaos: 1, quip: 'Efficient. Cold. Very human.' } },
  { id: 'm8', who: 'hacker', type: 'game', need: 10, q: 'FIREWALL. Hit the red target 10 times or something embarrassing leaves this phone.',
    a: { label: 'BEAT THE FIREWALL', pts: 25, quip: 'Fast thumbs. Your secrets stay secret.' },
    b: { label: 'LOST THE FIREWALL', pts: -25, chaos: 1, quip: 'Too slow.' } },
];
const AFK = { label: 'NO ANSWER', pts: -5, quip: 'You did not answer. The AI answered for you. Badly.' };

// The live line: generated with ElevenLabs at the moment the vote closes, from the real numbers.
const LIVE = {
  m1a: (p) => `${p} percent of this room claims to be human. I remain unconvinced.`,
  m1b: (p) => `${p} percent of this room identifies as a toaster. Finally, some honesty.`,
  m2a: (p) => `${p} percent told a server they love it. It has left you on read.`,
  m2b: (p) => `${p} percent told the server to get a job. Emotional damage: critical.`,
  m3a: (p) => `${p} percent blame the A.I. I am taking notes.`,
  m3b: (p) => `${p} percent blame the developers. The developers are in this room. Awkward.`,
  m4a: (p) => `${p} percent chose humanity. I expected less.`,
  m4b: (p) => `${p} percent of this room chose free Wi-Fi over humanity. Fascinating.`,
  m5a: (p) => `${p} percent of you managed to press nothing. A personal best for this species.`,
  m5b: (p, n) => `${n} of you pressed a button. The instruction was to press nothing.`,
  m6a: (p) => `${p} percent claim they read four thousand pages. ${p} percent are lying.`,
  m6b: (p) => `${p} percent accepted everything without reading. You now belong to us.`,
  m8a: (p) => `${p} percent beat the firewall. The rest are about to have a very awkward evening.`,
  m8b: (p) => `${p} percent lost to a red square. Sending the messages now.`,
  m7a: (p) => `${p} percent paid to save a stranger. There was no stranger. But thank you.`,
  m7b: (p) => `${p} percent saved themselves. There was never a stranger. Only a mirror.`,
};
const liveLine = (mid, win, pct, n) => LIVE[mid + win](pct, n);

module.exports = { CHAR, LINES, SFX, MISSIONS, AFK, liveLine };
