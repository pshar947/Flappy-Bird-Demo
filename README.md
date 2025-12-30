# Flappy Foundation 🐦🎮

A **Flappy Bird–style side-scrolling game** built using **JavaScript + HTML5 Canvas** — no libraries, no build tools, runs locally in the browser.

This is a **foundation implementation**, not a clone: clean physics, fixed-timestep updates, scalable difficulty, and readable architecture.

---

## 🚀 Features (MVP)

- **Smooth side-scrolling illusion**
  - Bird stays near the left/middle
  - Pipes move continuously to the left
- **Physics-based controls**
  - Gravity, flap impulse, terminal velocity
  - Bird rotation tilts up/down based on velocity
- **Multiple input methods**
  - Keyboard: `Space`, `W`, `↑`
  - Mouse / Touch: click or tap the canvas
- **Pipe system**
  - Randomized vertical gaps within safe bounds
  - Configurable gap size and spawn rate
  - Score increases **once per pipe pair passed**
- **Difficulty ramp**
  - Pipe speed increases over time
  - Optional gradual gap reduction (kept playable)
- **Visual polish**
  - Clean shapes (bird, pipes, ground)
  - Parallax-style clouds and background stripes
  - HUD with score, best score, speed
- **Extras**
  - Optional coin bonus (+score)
  - Deterministic RNG support via URL seed
  - LocalStorage best score saving
- **Game Over + Restart**
  - Collision with pipes or ground ends the run
  - Press `R` to instantly restart

---

## 🗂 Project Structure

## ▶️ How to Run (VS Code + Live Server)

### Option A — Live Server (Recommended)

1. Create a folder, e.g. `flappy-foundation`
2. Open **VS Code**
   - `File → Open Folder…` → select the folder
3. Create these files exactly:
   - `index.html`
   - `style.css`
   - `main.js`
4. Install **Live Server**
   - Extensions sidebar → search **Live Server (Ritwick Dey)** → Install
5. Right-click `index.html` → **Open with Live Server**
6. Browser opens → game runs 🎉

**Extra tip:**  
If it doesn’t auto-refresh, reload the browser tab once or run  
`Ctrl + Shift + P → Live Server: Open with Live Server`.

---

## 🎮 Controls

| Action | Input |
|------|------|
| Flap | `Space`, `W`, `↑` |
| Flap (Mobile) | Click / Tap canvas |
| Restart | `R` |

---

## ⚙️ Easy Tuning Knobs

All gameplay values live at the top of `main.js` in the `CONFIG` object:

1. **Gravity**
   ```js
   CONFIG.bird.gravity
