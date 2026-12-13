// game.js — the run itself: player, wraiths, lantern oil, loot and scoring.
// Positions are in cell units; the renderer turns them into pixels.

import { makeRng, generateMaze, bfsDistances, findPath, farthestCell, deadEnds } from "./maze.js";
import { LEVELS } from "./levels.js";
import { sfx } from "./audio.js";

export const WALL_T = 0.16;          // wall thickness, in cells
const PLAYER_R = 0.30;
const WALK_SPEED = 3.5;              // cells per second
const DASH_SPEED = 5.6;

export class Game {
  constructor(seed) {
    this.baseSeed = seed;
    this.levelIndex = 0;
    this.totalScore = 0;
    this.totalTime = 0;
    this.state = "title";            // title | playing | paused | levelComplete | gameOver | victory
    this.onEvent = () => {};
    this.loadLevel(0, seed);
  }

  /** Build one depth: maze, gate, loot, wraiths, fresh lantern. */
  loadLevel(index, seed) {
    const def = LEVELS[index];
    this.def = def;
    this.levelIndex = index;
    const rng = makeRng(seed * 7919 + index * 104729 + 13);
    this.maze = generateMaze(def.cols, def.rows, rng, def.braid);

    this.start = { x: 0, y: def.rows - 1 };
    const gate = farthestCell(this.maze, this.start.x, this.start.y);
    this.gate = { x: gate.x, y: gate.y, dist: gate.dist };
    this.gateLocked = def.keys > 0;

    // Loot hides in dead ends first, then in far-flung corridors.
    const dist = bfsDistances(this.maze, this.start.x, this.start.y);
    const taken = new Set([`${this.start.x},${this.start.y}`, `${this.gate.x},${this.gate.y}`]);
    const spots = deadEnds(this.maze, this.start.x, this.start.y)
      .filter((c) => !taken.has(`${c.x},${c.y}`));
    const farCells = this.maze.cells
      .map((c) => ({ x: c.x, y: c.y, dist: dist[c.y * def.cols + c.x] }))
      .filter((c) => c.dist > gate.dist * 0.35 && !taken.has(`${c.x},${c.y}`))
      .sort((a, b) => b.dist - a.dist);
    const pick = (pool) => {
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (taken.has(`${c.x},${c.y}`)) continue;
        // keep loot spread out: no two pieces within 2 cells
        let crowded = false;
        for (const key of taken) {
          const [tx, ty] = key.split(",").map(Number);
          if (Math.abs(tx - c.x) + Math.abs(ty - c.y) < 3) { crowded = true; break; }
        }
        if (crowded) continue;
        taken.add(`${c.x},${c.y}`);
        return { x: c.x, y: c.y, got: false };
      }
      return null;
    };
    this.keys = Array.from({ length: def.keys }, () => pick(spots) || pick(farCells)).filter(Boolean);
    this.flasks = Array.from({ length: def.flasks }, () => pick(farCells) || pick(spots)).filter(Boolean);
    this.shards = Array.from({ length: def.shards }, () => pick(spots) || pick(farCells)).filter(Boolean);

    this.player = {
      x: this.start.x + 0.5, y: this.start.y + 0.5,
      vx: 0, vy: 0, facing: 1, moving: false, dashing: false,
      invuln: 0, stepPhase: 0, lastCell: { ...this.start },
    };
    this.wraiths = [];
    for (let i = 0; i < def.wraiths; i++) {
      const lair = farCells[Math.floor(farCells.length * (0.25 + 0.6 * rng()))] || this.gate;
      this.wraiths.push({
        x: lair.x + 0.5, y: lair.y + 0.5, path: [], repath: rng() * 0.5,
        speed: 1.55 + index * 0.22 + rng() * 0.25, wobble: rng() * Math.PI * 2, stun: 0,
      });
    }

    this.explored = new Set();
    this.chalk = new Set();
    this.pathQueue = [];
    this.time = 0;
    this.steps = 0;
    this.oil = def.oilSeconds;
    this.oilMax = def.oilSeconds;
    this.keysHeld = 0;
    this.shardsGot = 0;
    this.score = 0;
    this.lockedToastAt = -9;
    this.warnedLowOil = false;
    this.markExplored();
  }

  startRun() {
    this.totalScore = 0;
    this.totalTime = 0;
    this.loadLevel(0, this.baseSeed);
    this.state = "playing";
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) { this.state = "victory"; return; }
    this.loadLevel(this.levelIndex + 1, this.baseSeed);
    this.state = "playing";
  }

  restartLevel() {
    this.loadLevel(this.levelIndex, this.baseSeed);
    this.state = "playing";
  }

  exploredFraction() {
    return this.explored.size / (this.def.cols * this.def.rows);
  }

  /** The lantern reveals nearby corridors; the map remembers them forever. */
  markExplored() {
    const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
    const radius = 3;
    for (let y = py - radius; y <= py + radius; y++) {
      for (let x = px - radius; x <= px + radius; x++) {
        if (x < 0 || y < 0 || x >= this.def.cols || y >= this.def.rows) continue;
        const dx = x + 0.5 - this.player.x, dy = y + 0.5 - this.player.y;
        if (dx * dx + dy * dy <= 2.45 * 2.45) this.explored.add(y * this.def.cols + x);
      }
    }
  }

  /** Wall rectangles (cell units) around a point, for collision tests. */
  wallsNear(x, y) {
    const rects = [];
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let yy = cy - 1; yy <= cy + 1; yy++) {
      for (let xx = cx - 1; xx <= cx + 1; xx++) {
        const cell = this.maze.at(xx, yy);
        if (!cell) continue;
        const t = WALL_T / 2;
        if (cell.walls.n) rects.push({ x0: xx - t, y0: yy - t, x1: xx + 1 + t, y1: yy + t });
        if (cell.walls.s) rects.push({ x0: xx - t, y0: yy + 1 - t, x1: xx + 1 + t, y1: yy + 1 + t });
        if (cell.walls.w) rects.push({ x0: xx - t, y0: yy - t, x1: xx + t, y1: yy + 1 + t });
        if (cell.walls.e) rects.push({ x0: xx + 1 - t, y0: yy - t, x1: xx + 1 + t, y1: yy + 1 + t });
      }
    }
    return rects;
  }

  /** Move a circle by (dx, dy), sliding along walls. Returns true if it bumped. */
  moveCircle(body, dx, dy, radius) {
    let bumped = false;
    const hits = (x, y) => this.wallsNear(x, y).some((r) => {
      const nx = Math.max(r.x0, Math.min(x, r.x1));
      const ny = Math.max(r.y0, Math.min(y, r.y1));
      return (x - nx) ** 2 + (y - ny) ** 2 < radius * radius;
    });
    if (dx !== 0) {
      if (!hits(body.x + dx, body.y)) body.x += dx;
      else { bumped = true; let lo = 0, hi = dx; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (!hits(body.x + mid, body.y)) lo = mid; else hi = mid; } body.x += lo; }
    }
    if (dy !== 0) {
      if (!hits(body.x, body.y + dy)) body.y += dy;
      else { bumped = true; let lo = 0, hi = dy; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (!hits(body.x, body.y + mid)) lo = mid; else hi = mid; } body.y += lo; }
    }
    body.x = Math.max(radius, Math.min(this.def.cols - radius, body.x));
    body.y = Math.max(radius, Math.min(this.def.rows - radius, body.y));
    return bumped;
  }

  /** Click-to-walk: pathfind to a cell and follow corridor centres. */
  walkTo(cellX, cellY) {
    const path = findPath(this.maze, Math.floor(this.player.x), Math.floor(this.player.y), cellX, cellY);
    if (path && path.length > 1) this.pathQueue = path.slice(1);
  }

  dropChalk() {
    const key = Math.floor(this.player.y) * this.def.cols + Math.floor(this.player.x);
    if (this.chalk.has(key)) this.chalk.delete(key); else this.chalk.add(key);
    sfx.chalk();
  }

  /** Advance the simulation. input = {x, y, dash} with x/y in -1..1. */
  update(dt, input) {
    if (this.state !== "playing") return;
    this.time += dt;
    this.totalTime += dt;
    const p = this.player;
    p.invuln = Math.max(0, p.invuln - dt);

    // --- movement: keys override click-path; either way we slide on walls
    let mx = input.x, my = input.y;
    if (mx !== 0 || my !== 0) this.pathQueue = [];
    else if (this.pathQueue.length > 0) {
      const target = this.pathQueue[0];
      const dx = target.x + 0.5 - p.x, dy = target.y + 0.5 - p.y;
      if (Math.hypot(dx, dy) < 0.09) this.pathQueue.shift();
      else { const m = Math.hypot(dx, dy); mx = dx / m; my = dy / m; }
    }
    const len = Math.hypot(mx, my);
    p.moving = len > 0.01;
    p.dashing = p.moving && input.dash;
    if (p.moving) {
      const speed = p.dashing ? DASH_SPEED : WALK_SPEED;
      const bumped = this.moveCircle(p, (mx / (len || 1)) * speed * dt, (my / (len || 1)) * speed * dt, PLAYER_R);
      if (mx !== 0) p.facing = Math.sign(mx);
      p.stepPhase += dt * (p.dashing ? 15 : 10);
      if (bumped && (mx !== 0 || my !== 0) && this.pathQueue.length === 0) sfx.bump();
      const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
      if (cell.x !== p.lastCell.x || cell.y !== p.lastCell.y) {
        this.steps++;
        p.lastCell = cell;
        if (this.steps % 2 === 0) sfx.step();
      }
    }
    this.markExplored();

    // --- lantern oil: the clock that matters. Dashing burns it faster.
    this.oil -= dt * (p.dashing ? 2.1 : 1);
    if (!this.warnedLowOil && this.oil < this.oilMax * 0.22 && this.oil > 0) {
      this.warnedLowOil = true;
      this.onEvent("toast", "🕯 The flame is shrinking — find an oil flask or the gate!");
    }
    if (this.oil <= 0) {
      this.oil = 0;
      this.state = "gameOver";
      sfx.lose();
      this.onEvent("gameOver", "The lantern guttered out in the dark.");
      return;
    }

    this.collectLoot();
    this.updateWraiths(dt);
    this.checkGate();
  }

  collectLoot() {
    const p = this.player;
    const near = (item) => !item.got && Math.hypot(item.x + 0.5 - p.x, item.y + 0.5 - p.y) < 0.55;
    for (const s of this.shards) if (near(s)) {
      s.got = true; this.shardsGot++; this.score += 100; sfx.shard();
      this.onEvent("toast", `🔥 Ember shard ${this.shardsGot}/${this.shards.length}  (+100)`);
    }
    for (const f of this.flasks) if (near(f)) {
      f.got = true; this.oil = Math.min(this.oilMax, this.oil + 35); sfx.flask();
      this.onEvent("toast", "🪔 Oil flask — lantern refilled +35s");
    }
    for (const k of this.keys) if (near(k)) {
      k.got = true; this.keysHeld++; this.score += 150; sfx.key();
      this.onEvent("toast", `🗝 Brass key ${this.keysHeld}/${this.keys.length}  (+150)`);
      if (this.keysHeld >= this.keys.length && this.gateLocked) {
        this.gateLocked = false;
        sfx.unlock();
        this.onEvent("toast", "🔓 The gate's locks fall open — follow the green glow!");
      }
    }
  }

  updateWraiths(dt) {
    const p = this.player;
    const pCell = { x: Math.floor(p.x), y: Math.floor(p.y) };
    for (const w of this.wraiths) {
      w.wobble += dt * 3;
      w.stun = Math.max(0, w.stun - dt);
      w.repath -= dt;
      const wCell = { x: Math.floor(w.x), y: Math.floor(w.y) };
      const distToPlayer = Math.hypot(w.x - p.x, w.y - p.y);
      if (w.repath <= 0 && w.stun <= 0) {
        w.repath = 0.45;
        // Hunt when the lantern is near; otherwise drift to a far corridor.
        const goal = distToPlayer < 8.5
          ? pCell
          : { x: Math.floor(Math.random() * this.def.cols), y: Math.floor(Math.random() * this.def.rows) };
        const path = findPath(this.maze, wCell.x, wCell.y, goal.x, goal.y);
        if (path) w.path = path.slice(1);
      }
      if (w.stun <= 0 && w.path.length > 0) {
        const t = w.path[0];
        const dx = t.x + 0.5 - w.x, dy = t.y + 0.5 - w.y;
        const m = Math.hypot(dx, dy);
        if (m < 0.08) w.path.shift();
        else { w.x += (dx / m) * w.speed * dt; w.y += (dy / m) * w.speed * dt; }
      }
      if (distToPlayer < 0.55 && p.invuln <= 0) {
        p.invuln = 2.2;
        w.stun = 2.5;
        this.oil = Math.max(0.01, this.oil - 12);
        this.score = Math.max(0, this.score - 50);
        sfx.wraithHit();
        this.onEvent("toast", "👻 A wraith drank your light!  −12s oil, −50 score");
        this.onEvent("flash", null);
      }
    }
  }

  checkGate() {
    const p = this.player;
    if (Math.floor(p.x) !== this.gate.x || Math.floor(p.y) !== this.gate.y) return;
    if (Math.hypot(this.gate.x + 0.5 - p.x, this.gate.y + 0.5 - p.y) > 0.45) return;
    if (this.gateLocked) {
      if (this.time - this.lockedToastAt > 2.5) {
        this.lockedToastAt = this.time;
        sfx.locked();
        this.onEvent("toast", `🔒 Locked. ${this.keys.length - this.keysHeld} brass key(s) still hidden in dead ends.`);
      }
      return;
    }
    // Level complete: score the run — shards, speed, oil and exploration.
    const timeBonus = Math.max(0, Math.round((this.def.parSeconds - this.time) * 4));
    const oilBonus = Math.round(this.oil * 2);
    const exploreBonus = Math.round(this.exploredFraction() * 200);
    const levelScore = 500 + this.score + timeBonus + oilBonus + exploreBonus;
    this.lastResult = {
      levelScore, timeBonus, oilBonus, exploreBonus,
      shards: this.shardsGot, shardTotal: this.shards.length,
      time: this.time, steps: this.steps,
      explored: this.exploredFraction(),
      stars: 1 + (this.time <= this.def.parSeconds ? 1 : 0) + (this.shardsGot >= this.shards.length ? 1 : 0),
    };
    this.totalScore += levelScore;
    this.state = this.levelIndex + 1 >= LEVELS.length ? "victory" : "levelComplete";
    sfx.win();
    this.onEvent("levelComplete", null);
  }
}
