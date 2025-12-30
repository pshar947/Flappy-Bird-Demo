/* ==========================================================
   Flappy Foundation (Canvas) - No external libs
   - Delta-time update + fixed timestep accumulator
   - Bird physics with flap impulse, gravity, terminal velocity
   - Pipe spawning, scoring once per pipe-pair passed
   - Difficulty ramp: speed increases, gap can shrink slightly
   - Parallax-ish background + moving ground stripes
   - Optional deterministic RNG via URL: ?seed=1234
   ========================================================== */

/* =========================
   CONFIG (Tuning knobs here)
   ========================= */
const CONFIG = {
  canvas: { w: 900, h: 540 },

  // World layout
  groundHeight: 92,
  safeTop: 48, // keeps pipe holes away from very top edge

  // Bird
  bird: {
    xRatio: 0.28,          // bird stays near left/middle (ratio of canvas width)
    radius: 18,
    gravity: 1550,         // px/s^2  (TUNING KNOB #1)
    flapImpulse: 520,      // px/s upward (TUNING KNOB #2)
    terminalVelDown: 900,  // px/s downward
    terminalVelUp: -650,   // px/s upward
    rotUp: -0.35,          // radians
    rotDown: 1.15,         // radians
    rotLerp: 10.0          // higher = snappier rotation
  },

  // Pipes
  pipes: {
    width: 78,
    capHeight: 18,
    spawnInterval: 1.35,    // seconds between spawns (TUNING KNOB #4)
    gapSize: 160,           // px (TUNING KNOB #3)
    gapMin: 118,            // lower bound if shrinking over time
    speedStart: 260,        // px/s base pipe speed
    speedRampPerSec: 7.0,   // adds px/s each second alive (TUNING KNOB #5)
    gapShrinkPerSec: 0.6,   // px per sec shrink, keep small and playable
    xSpawnPad: 40,          // spawn slightly off-screen
  },

  // Coins / bonus (nice-to-have)
  coins: {
    enabled: true,
    chancePerPipe: 0.55,    // probability each pipe pair has a coin
    radius: 10,
    value: 2,               // bonus points
  },

  // Rendering / background
  bg: {
    cloudLayers: [
      { speed: 18, y: 85,  size: 26, count: 7, alpha: 0.15 },
      { speed: 32, y: 140, size: 34, count: 6, alpha: 0.13 },
      { speed: 52, y: 205, size: 40, count: 5, alpha: 0.10 }
    ],
    stripesSpeed: 18
  },

  // Fixed timestep
  fixedDt: 1 / 120,    // 120 Hz simulation step
  maxFrameTime: 0.05,  // clamp big pauses (tab switching)
};

// Deterministic RNG seed support via URL query: ?seed=1234
const SEED = (() => {
  const params = new URLSearchParams(location.search);
  const raw = params.get("seed");
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? (n >>> 0) : null;
})();

/* ============
   Utilities
   ============ */
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

// Mulberry32 RNG (fast deterministic)
function mulberry32(seed) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ============
   Classes
   ============ */
class Bird {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    const { w, h } = this.game;
    this.r = CONFIG.bird.radius;
    this.x = w * CONFIG.bird.xRatio;
    this.y = h * 0.44;
    this.vy = 0;
    this.rot = 0;
    this.alive = true;
  }

  flap() {
    if (!this.alive) return;
    this.vy = -CONFIG.bird.flapImpulse;
  }

  update(dt) {
    if (!this.alive) return;

    // Physics
    this.vy += CONFIG.bird.gravity * dt;
    this.vy = clamp(this.vy, CONFIG.bird.terminalVelUp, CONFIG.bird.terminalVelDown);
    this.y += this.vy * dt;

    // Ground collision
    const groundY = this.game.groundY;
    if (this.y + this.r >= groundY) {
      this.y = groundY - this.r;
      this.die();
    }

    // Ceiling clamp (doesn't kill; keeps it playable)
    this.y = Math.max(this.r + 2, this.y);

    // Rotation based on vertical velocity
    const t = clamp((this.vy + 260) / 1100, 0, 1); // map vy -> [0..1]
    const targetRot = lerp(CONFIG.bird.rotUp, CONFIG.bird.rotDown, t);
    const k = 1 - Math.exp(-CONFIG.bird.rotLerp * dt);
    this.rot = lerp(this.rot, targetRot, k);
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.game.onGameOver();
  }

  getAABB() {
    // Slightly smaller hitbox than drawn circle for fairness
    const pad = 2.5;
    const r = this.r - pad;
    return { x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 };
  }

  draw(ctx) {
    const r = this.r;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);

    // Body (rounded "capsule" / circle hybrid)
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd54a";
    ctx.fill();

    // Belly highlight
    ctx.beginPath();
    ctx.arc(-4, 5, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fill();

    // Eye
    ctx.beginPath();
    ctx.arc(6, -5, 5.6, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(7.5, -6.3, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = "#e7ebff";
    ctx.fill();

    // Beak
    ctx.beginPath();
    ctx.moveTo(r - 2, 1);
    ctx.lineTo(r + 10, 5);
    ctx.lineTo(r - 2, 10);
    ctx.closePath();
    ctx.fillStyle = "#ff8a3d";
    ctx.fill();

    ctx.restore();
  }
}

class PipePair {
  constructor(game, x, gapCenterY, gapSize, hasCoin) {
    this.game = game;
    this.x = x;
    this.w = CONFIG.pipes.width;
    this.gapCenterY = gapCenterY;
    this.gapSize = gapSize;
    this.passed = false;

    // Coin/bonus (optional)
    this.hasCoin = hasCoin;
    this.coinTaken = false;
    this.coinX = x + this.w * 0.55;
    this.coinY = gapCenterY + (game.rng() * 2 - 1) * Math.min(26, gapSize * 0.22);
  }

  update(dt, speed) {
    this.x -= speed * dt;

    if (this.hasCoin && !this.coinTaken) {
      this.coinX -= speed * dt;
    }
  }

  isOffscreen() {
    return this.x + this.w < -10;
  }

  getRects() {
    const topY = 0;
    const bottomY = this.game.groundY;

    const gapTop = this.gapCenterY - this.gapSize / 2;
    const gapBottom = this.gapCenterY + this.gapSize / 2;

    // Top pipe: from top to gapTop
    const topRect = { x: this.x, y: topY, w: this.w, h: Math.max(0, gapTop - topY) };

    // Bottom pipe: from gapBottom to ground
    const bottomRect = {
      x: this.x,
      y: gapBottom,
      w: this.w,
      h: Math.max(0, bottomY - gapBottom),
    };

    return { topRect, bottomRect, gapTop, gapBottom };
  }

  checkScore(birdX) {
    if (this.passed) return false;
    // Score when bird passes the pipe's right edge
    if (birdX > this.x + this.w) {
      this.passed = true;
      return true;
    }
    return false;
  }

  checkCoin(birdAABB) {
    if (!this.hasCoin || this.coinTaken) return false;

    const cr = CONFIG.coins.radius;
    const cx = this.coinX, cy = this.coinY;
    // Circle vs AABB (simple)
    const closestX = clamp(cx, birdAABB.x, birdAABB.x + birdAABB.w);
    const closestY = clamp(cy, birdAABB.y, birdAABB.y + birdAABB.h);
    const dx = cx - closestX, dy = cy - closestY;
    if (dx * dx + dy * dy <= cr * cr) {
      this.coinTaken = true;
      return true;
    }
    return false;
  }

  collides(birdAABB) {
    const { topRect, bottomRect } = this.getRects();
    return (
      rectsOverlap(birdAABB.x, birdAABB.y, birdAABB.w, birdAABB.h, topRect.x, topRect.y, topRect.w, topRect.h) ||
      rectsOverlap(birdAABB.x, birdAABB.y, birdAABB.w, birdAABB.h, bottomRect.x, bottomRect.y, bottomRect.w, bottomRect.h)
    );
  }

  draw(ctx) {
    const { topRect, bottomRect, gapTop, gapBottom } = this.getRects();
    const capH = CONFIG.pipes.capHeight;

    // Pipe gradient-ish (simple)
    const pipeFill = "#33d17a";
    const pipeShade = "rgba(0,0,0,0.18)";

    // --- Top pipe ---
    // Shaft
    ctx.fillStyle = pipeFill;
    ctx.fillRect(topRect.x, topRect.y, topRect.w, topRect.h);

    // Cap (near gap)
    const capY = gapTop - capH;
    if (capY >= 0) {
      ctx.fillRect(topRect.x - 6, capY, topRect.w + 12, capH);
      ctx.fillStyle = pipeShade;
      ctx.fillRect(topRect.x - 6, capY, topRect.w + 12, 4);
    }

    // Inner shading stripe
    ctx.fillStyle = pipeShade;
    ctx.fillRect(topRect.x + 10, topRect.y, 8, topRect.h);

    // --- Bottom pipe ---
    ctx.fillStyle = pipeFill;
    ctx.fillRect(bottomRect.x, bottomRect.y, bottomRect.w, bottomRect.h);

    // Cap (near gap)
    const capY2 = gapBottom;
    if (capY2 <= this.game.groundY - capH) {
      ctx.fillRect(bottomRect.x - 6, capY2, bottomRect.w + 12, capH);
      ctx.fillStyle = pipeShade;
      ctx.fillRect(bottomRect.x - 6, capY2, bottomRect.w + 12, 4);
    }

    // Inner shading stripe
    ctx.fillStyle = pipeShade;
    ctx.fillRect(bottomRect.x + 10, bottomRect.y, 8, bottomRect.h);

    // Coin (optional)
    if (this.hasCoin && !this.coinTaken) {
      const r = CONFIG.coins.radius;
      ctx.save();
      ctx.translate(this.coinX, this.coinY);

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd54a";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-2, -2, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fill();

      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }
}

class Spawner {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    if (this.t >= this.game.pipeInterval) {
      this.t -= this.game.pipeInterval;
      this.spawnPipe();
    }
  }

  spawnPipe() {
    const g = this.game;
    const pipeW = CONFIG.pipes.width;
    const spawnX = g.w + CONFIG.pipes.xSpawnPad;

    // Difficulty-adjusted gap
    const gapSize = g.currentGap;

    // Choose gap center within safe bounds
    const topBound = CONFIG.safeTop + gapSize * 0.5;
    const bottomBound = g.groundY - (gapSize * 0.5) - 24; // keep away from ground cap
    const gapCenter = lerp(topBound, bottomBound, g.rng());

    // Optional coin
    const hasCoin = CONFIG.coins.enabled && (g.rng() < CONFIG.coins.chancePerPipe);

    g.pipes.push(new PipePair(g, spawnX, gapCenter, gapSize, hasCoin));
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.w = canvas.width;
    this.h = canvas.height;
    this.groundY = this.h - CONFIG.groundHeight;

    // RNG
    this.rng = SEED === null ? Math.random : mulberry32(SEED);

    // Entities
    this.bird = new Bird(this);
    this.spawner = new Spawner(this);
    this.pipes = [];

    // Timing
    this.lastTs = 0;
    this.acc = 0;

    // State
    this.score = 0;
    this.best = Number(localStorage.getItem("flappy_best") || "0") || 0;
    this.aliveTime = 0;
    this.gameOver = false;

    // Background scrolling
    this.groundScroll = 0;
    this.cloudScroll = CONFIG.bg.cloudLayers.map(() => this.rng() * this.w);
    this.stripeScroll = 0;

    // Difficulty
    this.pipeSpeed = CONFIG.pipes.speedStart;
    this.currentGap = CONFIG.pipes.gapSize;
    this.pipeInterval = CONFIG.pipes.spawnInterval;

    // Input
    this.bindInputs();

    // Start with a couple pipes queued for early gameplay
    this.reset(true);
  }

  bindInputs() {
    // Keyboard
    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();

      if (key === " " || key === "w" || e.key === "ArrowUp") {
        e.preventDefault();
        this.tryFlap();
      }

      if (key === "r") {
        e.preventDefault();
        this.reset(false);
      }
    }, { passive: false });

    // Mouse / touch
    this.canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.tryFlap();
    }, { passive: false });
  }

  tryFlap() {
    if (this.gameOver) return; // flap disabled after game over
    this.bird.flap();
  }

  onGameOver() {
    this.gameOver = true;
    // Update best
    if (this.score > this.best) {
      this.best = this.score;
      localStorage.setItem("flappy_best", String(this.best));
    }
  }

  reset(warmStart) {
    this.score = 0;
    this.aliveTime = 0;
    this.gameOver = false;

    this.bird.reset();
    this.pipes.length = 0;
    this.spawner.reset();

    this.pipeSpeed = CONFIG.pipes.speedStart;
    this.currentGap = CONFIG.pipes.gapSize;
    this.pipeInterval = CONFIG.pipes.spawnInterval;

    this.groundScroll = 0;
    this.stripeScroll = 0;

    if (warmStart) {
      // Spawn a couple pipes ahead to avoid empty start
      for (let i = 0; i < 2; i++) {
        this.spawner.spawnPipe();
        this.pipes[this.pipes.length - 1].x += i * 260;
      }
    }
  }

  update(dt) {
    if (this.gameOver) {
      // Still animate background slightly for polish
      this.updateBackground(dt, 0.35);
      return;
    }

    this.aliveTime += dt;

    // Difficulty ramp
    this.pipeSpeed = CONFIG.pipes.speedStart + CONFIG.pipes.speedRampPerSec * this.aliveTime;

    const gap = CONFIG.pipes.gapSize - CONFIG.pipes.gapShrinkPerSec * this.aliveTime;
    this.currentGap = clamp(gap, CONFIG.pipes.gapMin, CONFIG.pipes.gapSize);

    // Update entities
    this.bird.update(dt);

    this.spawner.update(dt);

    for (const p of this.pipes) {
      p.update(dt, this.pipeSpeed);
    }

    // Remove offscreen pipes
    while (this.pipes.length && this.pipes[0].isOffscreen()) {
      this.pipes.shift();
    }

    // Collisions & scoring
    const birdAABB = this.bird.getAABB();

    for (const p of this.pipes) {
      if (p.collides(birdAABB)) {
        this.bird.die();
        break;
      }
      if (p.checkScore(this.bird.x)) {
        this.score += 1;
      }
      if (p.checkCoin(birdAABB)) {
        this.score += CONFIG.coins.value;
      }
    }

    // Background scroll based on pipe speed
    this.updateBackground(dt, 1.0);
  }

  updateBackground(dt, factor) {
    const speed = this.pipeSpeed * factor;

    this.groundScroll = (this.groundScroll + speed * dt) % 48;
    this.stripeScroll = (this.stripeScroll + CONFIG.bg.stripesSpeed * dt) % 200;

    // Parallax clouds
    CONFIG.bg.cloudLayers.forEach((layer, i) => {
      this.cloudScroll[i] = (this.cloudScroll[i] + layer.speed * dt * factor) % this.w;
    });
  }

  draw() {
    const ctx = this.ctx;

    // Clear
    ctx.clearRect(0, 0, this.w, this.h);

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, "#0f1b36");
    grad.addColorStop(1, "#0b0f1a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle vertical stripes (parallax-ish)
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = "#7aa2ff";
    const stripeW = 22;
    const offset = this.stripeScroll;
    for (let x = -200; x < this.w + 200; x += 200) {
      const sx = x - offset;
      ctx.fillRect(sx, 0, stripeW, this.groundY);
    }
    ctx.globalAlpha = 1;

    // Clouds
    this.drawClouds(ctx);

    // Pipes
    for (const p of this.pipes) p.draw(ctx);

    // Ground
    this.drawGround(ctx);

    // Bird
    this.bird.draw(ctx);

    // HUD
    this.drawHUD(ctx);
  }

  drawClouds(ctx) {
    for (let i = 0; i < CONFIG.bg.cloudLayers.length; i++) {
      const layer = CONFIG.bg.cloudLayers[i];
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = "#e7ebff";

      for (let c = 0; c < layer.count; c++) {
        const spacing = this.w / layer.count;
        const baseX = c * spacing - this.cloudScroll[i];
        const x = (baseX + this.w + 60) % (this.w + 120) - 60;
        const y = layer.y + Math.sin((c * 1.7) + (this.cloudScroll[i] / 160)) * 10;

        this.drawCloud(ctx, x, y, layer.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawCloud(ctx, x, y, s) {
    ctx.beginPath();
    ctx.arc(x, y, s * 0.65, 0, Math.PI * 2);
    ctx.arc(x + s * 0.7, y - s * 0.15, s * 0.55, 0, Math.PI * 2);
    ctx.arc(x + s * 1.25, y, s * 0.7, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx) {
    const y = this.groundY;
    ctx.fillStyle = "#0c1326";
    ctx.fillRect(0, y, this.w, this.h - y);

    // Top grass band
    ctx.fillStyle = "#203a2f";
    ctx.fillRect(0, y, this.w, 14);

    // Moving stripes/tiles
    const tileW = 48;
    const off = this.groundScroll;

    for (let x = -tileW; x < this.w + tileW; x += tileW) {
      const tx = x - off;
      ctx.fillStyle = (Math.floor((x / tileW)) % 2 === 0) ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.10)";
      ctx.fillRect(tx, y + 18, tileW, this.h - (y + 18));
    }
  }

  drawHUD(ctx) {
    // Shadow text style
    const drawText = (text, x, y, size = 20, align = "left") => {
      ctx.font = `800 ${size}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial`;
      ctx.textAlign = align;
      ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillText(text, x + 2, y + 2);
      ctx.fillStyle = "#e7ebff";
      ctx.fillText(text, x, y);
    };

    drawText(`Score: ${this.score}`, 18, 14, 22, "left");
    drawText(`Best: ${this.best}`, 18, 42, 18, "left");
    drawText(`Speed: ${Math.round(this.pipeSpeed)} px/s`, 18, 64, 14, "left");

    // Seed indicator (small)
    if (SEED !== null) {
      ctx.font = `700 12px ui-sans-serif, system-ui`;
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(231,235,255,0.6)";
      ctx.fillText(`seed=${SEED}`, 18, 86);
    }

    if (this.gameOver) {
      // Center overlay
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "rgba(8,12,24,0.75)";
      ctx.fillRect(this.w * 0.18, this.h * 0.22, this.w * 0.64, this.h * 0.34);

      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2;
      ctx.strokeRect(this.w * 0.18, this.h * 0.22, this.w * 0.64, this.h * 0.34);
      ctx.restore();

      const cx = this.w / 2;
      drawText("GAME OVER", cx, this.h * 0.255, 34, "center");
      drawText("Press R to Restart", cx, this.h * 0.335, 18, "center");
      drawText("Tip: Pass pipe pairs (+1). Coins give bonus.", cx, this.h * 0.39, 14, "center");
    }
  }

  // Main loop: fixed timestep accumulator
  frame(ts) {
    if (!this.lastTs) this.lastTs = ts;
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;

    dt = clamp(dt, 0, CONFIG.maxFrameTime);
    this.acc += dt;

    const fixed = CONFIG.fixedDt;
    while (this.acc >= fixed) {
      this.update(fixed);
      this.acc -= fixed;
    }

    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

/* ============
   Boot
   ============ */
(function boot() {
  const canvas = document.getElementById("game");
  canvas.width = CONFIG.canvas.w;
  canvas.height = CONFIG.canvas.h;

  const game = new Game(canvas);

  // Optional: start with a single "free" flap suggestion by letting user click/press
  // (Game is already running; bird falls immediately like classic flappy.)
  game.start();
})();
