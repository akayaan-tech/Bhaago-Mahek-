# MAHEK RUN 🏃‍♀️

A 3D-style endless runner game featuring **Mahek** — run, dodge funny obstacles,
jump, slide, collect coins and chase the high score!

## 🎮 How to Play

| Action | Touch | Keyboard |
|---|---|---|
| Move left / right lane | Swipe ◀ ▶ | ← → / A D |
| Jump | Swipe ▲ | ↑ / W / Space |
| Slide | Swipe ▼ | ↓ / S |
| Pause | ⏸ button | P / Esc |

## ✨ Features

- **Detailed 3D character** — Mahek with face, eyes, lashes, long hair, brown
  cable-knit crop sweater, grey baggy jeans & white sneakers (inspired by the
  reference avatar, not a copy of any proprietary design)
- **Procedural animations** — running, jumping, sliding, falling, blinking, idle
- **Sunset city environment** — buildings, street lamps, trees, clouds, sun,
  shadows, fog and a scrolling 3-lane road
- **Funny obstacles** — pecking pigeons, water puddles, cardboard boxes, road
  barriers, overhead barriers (slide under!), rolling beach balls
- **Dynamic Hindi voice commentary** — one consistent young Indian female voice
  (AI-generated MP3 clips) commenting every ~10 seconds, plus jump / near-miss /
  collision / high-score / game-over reactions
- **Synthesized SFX** — footsteps, jump, land, slide, coin, collision, near-miss,
  game over, button clicks
- **Procedural background music** — seamless Web Audio loop (kick, hats, clap,
  bass, melody)
- **Scoring** — distance + coins + near-miss bonus, best score saved in
  `localStorage`, increasing difficulty
- **Separate volume controls** for music, voice and effects

## 🚀 Run Locally

Just open `index.html` in a browser (or serve the folder):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

> A fully self-contained single-file build (`MAHEK-RUN.html`) is also provided —
> it needs no server at all, just open it in any browser.

## 🌐 Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. Repo **Settings → Pages → Source: Deploy from branch** (main / root).
3. Your game is live at `https://<username>.github.io/<repo>/`.

## 📁 Project Structure

```
MAHEK-RUN/
├── index.html
├── css/style.css
├── js/
│   ├── three.min.js   (Three.js r128, vendored for offline use)
│   ├── game.js        (scene, environment, game loop, state machine)
│   ├── player.js      (Mahek character + animations)
│   ├── obstacles.js   (obstacles, coins, spawn patterns, collision)
│   ├── controls.js    (swipe + keyboard input)
│   ├── audio.js       (music, SFX, voice commentary manager)
│   └── ui.js          (screens, HUD, settings)
└── assets/audio/      (Bhojpuri voice MP3 clips, one consistent voice)
```

## 🛠 Tech

HTML5 · CSS3 · JavaScript · Three.js · Web Audio API · localStorage
