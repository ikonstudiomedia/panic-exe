# PANIC.EXE

**One QR code. Zero dignity. Five seconds to survive.**

A fictional "AI hacking" party game for a whole room. Everyone scans one QR code, the host presses one key, and every phone in the room is "taken over" at the same moment by five AI characters voiced with ElevenLabs. Then the room votes its way through seven ridiculous missions while the AI judges it out loud.

Built for the hackathon theme *"Build the most ridiculous thing."*

![PANIC.EXE main screen](screenshot.png)

## What happens

1. **Connection.** The main screen shows a QR code. Players open the page, read that it is fiction, and tap START (which also enables sound).
2. **System takeover.** The host presses SPACE. Every phone shows a fake terminal, loading bars, cascading pop-ups and a fake scan, while the AI characters speak on the room speakers.
3. **Interactive chaos.** Seven missions with a 12 second countdown: prove you are human or a toaster, give the server emotional support, choose between humanity and free Wi-Fi, press the button that does nothing.
4. **Collective judgement.** The main screen shows live (fictional) statistics. When a vote closes, the server writes one line from the real numbers and has ElevenLabs voice it on the spot: *"71 percent of this room chose free Wi-Fi over humanity. Fascinating."*
5. **Final reveal.** *"Relax. Your phone was never hacked. Humanity, however, remains questionable."* Each phone shows its fictional survival score.

## ElevenLabs

- **Five original characters** on ElevenLabs premade voices: The Hacker (Brian), Panic AI (Jessica), Angry Gamer (Liam), The Narrator (George), Corporate AI (Matilda). No cloned or celebrity voices.
- **37 scripted lines and 8 original sound effects** are generated once with `gen_audio.js` (Text to Speech and Sound Effects APIs) and cached in `audio/`, so the show has no latency.
- **Live lines** are generated when each vote closes (`eleven_flash_v2_5`). If ElevenLabs takes longer than 3.5 seconds, the show continues with the cached reaction.
- Without a key, everything still runs: the browser's own voice and synth beeps take over.

## Run it

Needs Node 20+ and nothing else.

```bash
cp .env.example .env        # add your ElevenLabs key
node --env-file=.env gen_audio.js   # once: voices and sound effects
node --env-file=.env server.js
```

The server prints three addresses: the main screen, the host panel and the audience page.

To let phones join from anywhere (venue Wi-Fi often blocks device-to-device traffic), open a public URL in a second terminal and reload the main screen:

```bash
./tunnel.sh
```

## Controls

Main screen (opened on the host's laptop): `SPACE` next, `S` results, `V` final reveal, `R` reset, `ESC` emergency stop, `1`-`5` character ad-libs, `F` fullscreen.

The same controls are on `/host?k=...` for a phone. Host actions need the key printed by the server; requests from the audience are rejected.

## What it does not do

- It is a web page. It cannot access, change or read anything on a phone, and it asks for no permissions.
- No accounts, no passwords, no personal data. A nickname is optional and lives in memory until the server stops.
- The device, screen size and time zone shown during the "takeover" are what every browser tells every page. They stay on the phone and are never sent to the server.
- Every screen carries a "fictional simulation" label, a MUTE button and an EXIT button. No strobe effects.

## Files

| File | What it is |
|---|---|
| `server.js` | Game state, voting, statistics, live ElevenLabs lines. No dependencies. |
| `lines.js` | Every character, line, sound prompt and mission. Edit here. |
| `gen_audio.js`, `eleven.js` | Pre-generation and the ElevenLabs client. |
| `public/phone.html` | Audience page. |
| `public/screen.html` | Main screen / AI control room. |
| `public/host.html` | Host panel. |

Fonts: Barlow Condensed and JetBrains Mono (SIL Open Font License).
