// render.js — draws the labyrinth, the lantern light and the cartographer's map.
// Pure canvas 2D: stone walls with lit tops, a darkness layer the lantern
// pushes back, and a minimap that only shows corridors you have walked.

import { WALL_T } from "./game.js";

let flashUntil = 0;
export function flashScreen() { flashUntil = performance.now() + 260; }

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function boardLayout(game, canvas) {
  const cell = Math.min(canvas.width / game.def.cols, canvas.height / game.def.rows);
  return {
    cell,
    ox: (canvas.width - cell * game.def.cols) / 2,
    oy: (canvas.height - cell * game.def.rows) / 2,
  };
}

export function drawBoard(ctx, canvas, game, now) {
  const { def, maze } = game;
  const theme = def.theme;
  const { cell, ox, oy } = boardLayout(game, canvas);
  const X = (cx) => ox + cx * cell;
  const Y = (cy) => oy + cy * cell;
  const t = now / 1000;

  ctx.fillStyle = "#07090f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // --- floor: worn flagstones, two tones with deterministic speckle
  for (let y = 0; y < def.rows; y++) {
    for (let x = 0; x < def.cols; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(X(x), Y(y), cell + 1, cell + 1);
      const r = hash(x, y);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.beginPath();
      ctx.arc(X(x + 0.25 + r * 0.5), Y(y + 0.3 + hash(y, x) * 0.4), Math.max(1.2, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
      if (r > 0.82) { // a crack
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(X(x + 0.15), Y(y + 0.8));
        ctx.lineTo(X(x + 0.45), Y(y + 0.5));
        ctx.lineTo(X(x + 0.8), Y(y + 0.62));
        ctx.stroke();
      }
    }
  }

  // start rune
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(X(game.start.x + 0.5), Y(game.start.y + 0.5), cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  drawGate(ctx, game, X, Y, cell, t);
  for (const s of game.shards) if (!s.got) drawShard(ctx, X(s.x + 0.5), Y(s.y + 0.5), cell, t + s.x);
  for (const f of game.flasks) if (!f.got) drawFlask(ctx, X(f.x + 0.5), Y(f.y + 0.5), cell, t);
  for (const k of game.keys) if (!k.got) drawKey(ctx, X(k.x + 0.5), Y(k.y + 0.5), cell, t);

  // chalk marks
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.lineCap = "round";
  for (const key of game.chalk) {
    const cx = key % def.cols, cy = Math.floor(key / def.cols);
    ctx.beginPath();
    ctx.moveTo(X(cx + 0.32), Y(cy + 0.32)); ctx.lineTo(X(cx + 0.68), Y(cy + 0.68));
    ctx.moveTo(X(cx + 0.68), Y(cy + 0.32)); ctx.lineTo(X(cx + 0.32), Y(cy + 0.68));
    ctx.stroke();
  }

  // click-path breadcrumbs
  ctx.fillStyle = "rgba(255,224,138,0.75)";
  for (const step of game.pathQueue) {
    ctx.beginPath();
    ctx.arc(X(step.x + 0.5), Y(step.y + 0.5), Math.max(2, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  drawWalls(ctx, game, X, Y, cell);
  for (const w of game.wraiths) drawWraith(ctx, X(w.x), Y(w.y), cell, t, w);
  drawPlayer(ctx, game, X, Y, cell, t);
  drawDarkness(ctx, canvas, game, X, Y, cell, t);

  if (performance.now() < flashUntil) {
    ctx.fillStyle = "rgba(150,110,255,0.28)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawWalls(ctx, game, X, Y, cell) {
  const theme = game.def.theme;
  const w = Math.max(3, WALL_T * cell);
  ctx.lineCap = "round";
  const segments = [];
  for (const c of game.maze.cells) {
    if (c.walls.n) segments.push([c.x, c.y, c.x + 1, c.y]);
    if (c.walls.w) segments.push([c.x, c.y, c.x, c.y + 1]);
    if (c.y === game.def.rows - 1 && c.walls.s) segments.push([c.x, c.y + 1, c.x + 1, c.y + 1]);
    if (c.x === game.def.cols - 1 && c.walls.e) segments.push([c.x + 1, c.y, c.x + 1, c.y + 1]);
  }
  // shadow pass, body pass, lit-top pass: walls read as raised stone
  const passes = [
    { dy: w * 0.55, width: w * 1.25, color: "rgba(0,0,0,0.45)" },
    { dy: 0, width: w * 1.3, color: theme.wallEdge },
    { dy: -w * 0.16, width: w, color: theme.wall },
    { dy: -w * 0.42, width: w * 0.42, color: theme.wallTop },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segments) {
      ctx.moveTo(X(x0), Y(y0) + pass.dy);
      ctx.lineTo(X(x1), Y(y1) + pass.dy);
    }
    ctx.stroke();
  }
}

function drawGate(ctx, game, X, Y, cell, t) {
  const gx = X(game.gate.x + 0.5), gy = Y(game.gate.y + 0.5);
  const pulse = 0.75 + Math.sin(t * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, cell * 1.5);
  glow.addColorStop(0, `rgba(83,230,168,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(83,230,168,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(gx - cell * 1.5, gy - cell * 1.5, cell * 3, cell * 3);
  // stone arch
  ctx.fillStyle = "#20362c";
  ctx.strokeStyle = "#53e6a8";
  ctx.lineWidth = Math.max(2, cell * 0.07);
  const aw = cell * 0.34, ah = cell * 0.42;
  ctx.beginPath();
  ctx.moveTo(gx - aw, gy + ah);
  ctx.lineTo(gx - aw, gy - ah * 0.25);
  ctx.quadraticCurveTo(gx, gy - ah * 1.25, gx + aw, gy - ah * 0.25);
  ctx.lineTo(gx + aw, gy + ah);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // swirling doorway
  ctx.fillStyle = `rgba(140,255,205,${0.5 + pulse * 0.3})`;
  ctx.beginPath();
  ctx.ellipse(gx, gy + ah * 0.12, aw * 0.62, ah * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  // rising motes
  ctx.fillStyle = "rgba(180,255,220,0.9)";
  for (let i = 0; i < 5; i++) {
    const phase = (t * 0.35 + i / 5) % 1;
    ctx.beginPath();
    ctx.arc(gx + Math.sin(i * 7 + t * 2) * aw * 0.5, gy + ah - phase * ah * 1.9, Math.max(1.4, cell * 0.05 * (1 - phase)), 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.gateLocked) {
    // padlock + chains
    ctx.strokeStyle = "#c9a44a";
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.beginPath();
    ctx.moveTo(gx - aw, gy - ah * 0.1); ctx.lineTo(gx + aw, gy + ah * 0.55);
    ctx.moveTo(gx + aw, gy - ah * 0.1); ctx.lineTo(gx - aw, gy + ah * 0.55);
    ctx.stroke();
    ctx.fillStyle = "#e8c35e";
    const lw = cell * 0.3, lh = cell * 0.26;
    ctx.fillRect(gx - lw / 2, gy + ah * 0.05, lw, lh);
    ctx.strokeStyle = "#e8c35e";
    ctx.beginPath();
    ctx.arc(gx, gy + ah * 0.05, lw * 0.34, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#4a3608";
    ctx.beginPath();
    ctx.arc(gx, gy + ah * 0.05 + lh * 0.45, Math.max(2, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#b8ffd9";
  ctx.font = `bold ${Math.max(11, cell * 0.34)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(game.gateLocked ? "🔒 GATE" : "✦ GATE ✦", gx, gy - ah * 1.35);
}

function drawShard(ctx, x, y, cell, t) {
  const bob = Math.sin(t * 3.4) * cell * 0.05;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, cell * 0.62);
  glow.addColorStop(0, "rgba(255,150,60,0.65)");
  glow.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell * 0.62, y - cell * 0.62 + bob, cell * 1.24, cell * 1.24);
  ctx.fillStyle = "#ff8a3a";
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = 1.6;
  const s = cell * 0.2;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.5 + bob);
  ctx.lineTo(x + s * 0.75, y + bob);
  ctx.lineTo(x, y + s * 1.25 + bob);
  ctx.lineTo(x - s * 0.75, y + bob);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff3d6";
  ctx.beginPath();
  ctx.arc(x, y + bob, s * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlask(ctx, x, y, cell, t) {
  const bob = Math.sin(t * 2.6 + x) * cell * 0.04;
  ctx.fillStyle = "rgba(255,200,90,0.28)";
  ctx.beginPath();
  ctx.arc(x, y + bob, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d98a2e";
  ctx.strokeStyle = "#ffe08a";
  ctx.lineWidth = 1.6;
  const w = cell * 0.17, h = cell * 0.24;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.45, y - h + bob);
  ctx.lineTo(x + w * 0.45, y - h + bob);
  ctx.lineTo(x + w, y + h * 0.4 + bob);
  ctx.quadraticCurveTo(x + w, y + h, x, y + h + bob);
  ctx.quadraticCurveTo(x - w, y + h, x - w, y + h * 0.4 + bob);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffe9bb";
  ctx.fillRect(x - w * 0.5, y - h * 1.28 + bob, w, h * 0.34);
}

function drawKey(ctx, x, y, cell, t) {
  const bob = Math.sin(t * 3 + y) * cell * 0.05;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, cell * 0.66);
  glow.addColorStop(0, "rgba(255,224,138,0.6)");
  glow.addColorStop(1, "rgba(255,224,138,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell * 0.66, y - cell * 0.66 + bob, cell * 1.32, cell * 1.32);
  ctx.strokeStyle = "#ffe08a";
  ctx.lineWidth = Math.max(2.4, cell * 0.09);
  ctx.lineCap = "round";
  const r = cell * 0.16;
  ctx.beginPath();
  ctx.arc(x - r * 0.9, y + bob, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y + bob);
  ctx.lineTo(x + r * 1.9, y + bob);
  ctx.moveTo(x + r * 1.35, y + bob);
  ctx.lineTo(x + r * 1.35, y + r * 0.85 + bob);
  ctx.moveTo(x + r * 1.9, y + bob);
  ctx.lineTo(x + r * 1.9, y + r * 1.05 + bob);
  ctx.stroke();
}

function drawWraith(ctx, x, y, cell, t, w) {
  const bob = Math.sin(w.wobble) * cell * 0.07;
  const r = cell * 0.34;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, cell * 0.85);
  glow.addColorStop(0, "rgba(160,120,255,0.4)");
  glow.addColorStop(1, "rgba(160,120,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - cell * 0.85, y - cell * 0.85 + bob, cell * 1.7, cell * 1.7);
  ctx.fillStyle = w.stun > 0 ? "rgba(200,190,230,0.55)" : "rgba(225,218,255,0.92)";
  ctx.beginPath();
  ctx.arc(x, y - r * 0.25 + bob, r, Math.PI, 0);
  ctx.lineTo(x + r, y + r * 0.95 + bob);
  for (let i = 0; i < 4; i++) {
    const fx = x + r - (i + 0.5) * (r / 2);
    ctx.quadraticCurveTo(fx, y + r * (0.55 + 0.18 * Math.sin(t * 6 + i * 1.7)), x + r - (i + 1) * (r / 2), y + r * 0.95 + bob);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2a1a4d";
  const er = Math.max(1.8, cell * 0.055);
  ctx.beginPath();
  ctx.arc(x - r * 0.36, y - r * 0.3 + bob, er, 0, Math.PI * 2);
  ctx.arc(x + r * 0.36, y - r * 0.3 + bob, er, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.14 + bob, er * 0.8, er * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, game, X, Y, cell, t) {
  const p = game.player;
  const x = X(p.x), y = Y(p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase)) * cell * 0.06 : Math.sin(t * 2) * cell * 0.02;
  const blink = p.invuln > 0 && Math.floor(t * 10) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(x, y + cell * 0.3, cell * 0.26, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // cloak
  const r = cell * 0.3;
  ctx.fillStyle = "#31556e";
  ctx.strokeStyle = "#16283a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.35 - bob);
  ctx.quadraticCurveTo(x + r * 1.05, y - r * 0.5 - bob, x + r * 0.95, y + r * 1.05 - bob);
  ctx.quadraticCurveTo(x, y + r * 1.3 - bob, x - r * 0.95, y + r * 1.05 - bob);
  ctx.quadraticCurveTo(x - r * 1.05, y - r * 0.5 - bob, x, y - r * 1.35 - bob);
  ctx.fill(); ctx.stroke();
  // hood + face
  ctx.fillStyle = "#3f6d8c";
  ctx.beginPath();
  ctx.arc(x, y - r * 0.85 - bob, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(x + p.facing * r * 0.14, y - r * 0.8 - bob, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1c10";
  ctx.beginPath();
  ctx.arc(x + p.facing * r * 0.3, y - r * 0.85 - bob, Math.max(1.4, cell * 0.04), 0, Math.PI * 2);
  ctx.fill();
  // scarf
  ctx.strokeStyle = "#e8a13a";
  ctx.lineWidth = Math.max(2.4, cell * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - p.facing * r * 0.4, y - r * 0.35 - bob);
  ctx.quadraticCurveTo(x - p.facing * r * 1.25, y - r * 0.1 - bob + Math.sin(t * 5) * 2, x - p.facing * r * 1.5, y + r * 0.35 - bob);
  ctx.stroke();
  // lantern in hand
  const lx = x + p.facing * r * 1.25;
  const ly = y + r * 0.25 - bob + Math.sin(t * 4.2) * cell * 0.02;
  ctx.strokeStyle = "#8a6d2f";
  ctx.lineWidth = Math.max(1.8, cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(x + p.facing * r * 0.7, y - r * 0.1 - bob);
  ctx.lineTo(lx, ly - cell * 0.16);
  ctx.stroke();
  ctx.fillStyle = "#3a2c12";
  const lw = cell * 0.17, lh = cell * 0.22;
  ctx.fillRect(lx - lw / 2, ly - lh / 2, lw, lh);
  const flame = 0.8 + Math.sin(t * 11) * 0.2;
  ctx.fillStyle = `rgba(255,${190 + Math.floor(flame * 40)},90,1)`;
  ctx.beginPath();
  ctx.ellipse(lx, ly, lw * 0.3 * flame, lh * 0.34 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Darkness: unexplored corridors are barely silhouettes, explored ones stay
 * dimly remembered, and the lantern burns a bright hole around the player.
 * The gate's green glow always shows through — a goal worth walking toward.
 */
function drawDarkness(ctx, canvas, game, X, Y, cell, t) {
  const theme = game.def.theme;
  const dark = document.createElement("canvas");
  dark.width = canvas.width;
  dark.height = canvas.height;
  const d = dark.getContext("2d");
  const titleLit = game.state === "title";
  d.fillStyle = `rgba(${theme.fog},${titleLit ? 0.35 : 0.86})`;
  d.fillRect(0, 0, dark.width, dark.height);
  if (!titleLit) {
    d.globalCompositeOperation = "destination-out";
    for (const key of game.explored) {
      const cx = key % game.def.cols, cy = Math.floor(key / game.def.cols);
      d.fillStyle = "rgba(0,0,0,0.40)";
      d.fillRect(X(cx), Y(cy), cell + 1, cell + 1);
    }
    const px = X(game.player.x), py = Y(game.player.y);
    const oilFrac = game.oil / game.oilMax;
    const flicker = 1 + Math.sin(t * 9.3) * 0.02 + Math.sin(t * 23.7) * 0.015;
    const radius = cell * (2.1 + oilFrac * 1.9) * flicker;
    const hole = d.createRadialGradient(px, py, cell * 0.4, px, py, radius);
    hole.addColorStop(0, "rgba(0,0,0,1)");
    hole.addColorStop(0.55, "rgba(0,0,0,0.92)");
    hole.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = hole;
    d.beginPath();
    d.arc(px, py, radius, 0, Math.PI * 2);
    d.fill();
    // gate glow pierces the dark
    const gx = X(game.gate.x + 0.5), gy = Y(game.gate.y + 0.5);
    const gateHole = d.createRadialGradient(gx, gy, 2, gx, gy, cell * 1.15);
    gateHole.addColorStop(0, "rgba(0,0,0,0.85)");
    gateHole.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = gateHole;
    d.beginPath();
    d.arc(gx, gy, cell * 1.15, 0, Math.PI * 2);
    d.fill();
  }
  ctx.drawImage(dark, 0, 0);
  // warm lantern tint over the lit area
  const px = X(game.player.x), py = Y(game.player.y);
  const tint = ctx.createRadialGradient(px, py, 4, px, py, cell * 3.6);
  tint.addColorStop(0, "rgba(255,180,80,0.20)");
  tint.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = tint;
  ctx.fillRect(px - cell * 3.6, py - cell * 3.6, cell * 7.2, cell * 7.2);
}

/** The cartographer's map: only explored corridors, drawn as ink on parchment-dark. */
export function drawMinimap(ctx, canvas, game, now) {
  const { def } = game;
  const cell = Math.min(canvas.width / def.cols, canvas.height / def.rows);
  const ox = (canvas.width - cell * def.cols) / 2;
  const oy = (canvas.height - cell * def.rows) / 2;
  ctx.fillStyle = "#07090f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const key of game.explored) {
    const cx = key % def.cols, cy = Math.floor(key / def.cols);
    ctx.fillStyle = "#2c3352";
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
  }
  ctx.strokeStyle = "#8d97c4";
  ctx.lineWidth = Math.max(1, cell * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const key of game.explored) {
    const c = game.maze.cells[key];
    const x0 = ox + c.x * cell, y0 = oy + c.y * cell;
    if (c.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (c.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    if (c.walls.s) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    if (c.walls.e) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
  }
  ctx.stroke();
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + cx * cell, oy + cy * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of game.shards) if (!s.got && game.explored.has(s.y * def.cols + s.x)) dot(s.x + 0.5, s.y + 0.5, "#ff8a3a", Math.max(1.8, cell * 0.2));
  for (const k of game.keys) if (!k.got && game.explored.has(k.y * def.cols + k.x)) dot(k.x + 0.5, k.y + 0.5, "#ffe08a", Math.max(2, cell * 0.24));
  // gate: always charted, pulsing
  const pulse = 0.7 + Math.sin(now / 280) * 0.3;
  dot(game.gate.x + 0.5, game.gate.y + 0.5, `rgba(83,230,168,${pulse})`, Math.max(3, cell * 0.34));
  for (const w of game.wraiths) {
    if (game.explored.has(Math.floor(w.y) * def.cols + Math.floor(w.x))) dot(w.x, w.y, "#b48cff", Math.max(2.4, cell * 0.28));
  }
  dot(game.player.x, game.player.y, "#ffe08a", Math.max(3, cell * 0.34));
  ctx.strokeStyle = "#fff3d6";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + game.player.x * cell, oy + game.player.y * cell, Math.max(3, cell * 0.34), 0, Math.PI * 2);
  ctx.stroke();
}
