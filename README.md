# Zombie Assault — Modern Phaser Prototype

This repository contains a modernized Phaser 3 prototype: a responsive, touch-friendly top-down zombie shooter with generated placeholder art, particles, HUD, waves, and localStorage high-score.

Features
- Responsive canvas (scales to viewport)
- Desktop controls: WASD / arrow keys and click to shoot
- Mobile: virtual joystick for movement + tap to shoot
- Placeholder graphics generated at runtime (easy to replace with sprites)
- Particles, waves, enemy variety, HUD, and high-score saved to localStorage

How to run
1. Simple static server (recommended):
   - Python 3: `python -m http.server 8000`
   - Open `http://localhost:8000`
2. Or use any static file server (http-server, serve, etc.)

Notes for customization
- Replace generated textures by adding image files to `assets/` and loading them in `PreloadScene`.
- Add audio files in `assets/audio/` and load/play them in scenes.
- Tweak gameplay constants in `src/main.js` (fire rate, spawn rate, HP, etc.).

Branch: `feature/zombie-game-prototype`

Commit: feat: modern Phaser zombie game prototype (responsive, touch, HUD, highscore)