// main.js — input, HUD, overlays and the frame loop that ties the game together.

import { Game } from "./game.js";
import { LEVELS } from "./levels.js";
import { drawBoard, drawMinimap, boardLayout, flashScreen } from "./render.js";
import { setSoundEnabled, soundEnabled } from "./audio.js";

const board = document.getElementById("board");
const bctx = board.getContext("2d");
const minimap = document.getElementById("minimap");
const mctx = minimap.getContext("2d");
const overlay = document.getElementById("overlay");
const toast = document.getElementById("toast");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
const shot = params.get("shot");

const game = new Game(seed);
const keysDown = new Set();
let toastTimer = 0;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

game.onEvent = (type, msg) => {
  if (type === "toast") showToast(msg);
  if (type === "flash") flashScreen();
  if (type === "levelComplete") showResultCard();
  if (type === "gameOver") showGameOverCard(msg);
};

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function refreshHud() {
  document.getElementById("depth-name").textContent = game.def.name;
  document.getElementById("stat-time").textContent = fmtTime(game.time);
  document.getElementById("stat-steps").textContent = String(game.steps);
  document.getElementById("stat-shards").textContent = `${game.shardsGot} / ${game.shards.length}`;
  document.getElementById("stat-keys").textContent =
    game.keys.length === 0 ? "—" : `${"🗝".repeat(game.keysHeld)}${"·".repeat(game.keys.length - game.keysHeld)} ${game.keysHeld}/${game.keys.length}`;
  const banked = game.state === "levelComplete" || game.state === "victory";
  document.getElementById("stat-score").textContent = String(banked ? game.totalScore : game.totalScore + game.score);
  document.getElementById("stat-explored").textContent = `${Math.round(game.exploredFraction() * 100)}%`;
  const fill = document.getElementById("oil-fill");
  const frac = Math.max(0, game.oil / game.oilMax);
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle("low", frac < 0.22);
}

// ---------- overlay cards ----------
function showCard(html) {
  overlay.innerHTML = `<div class="card">${html}</div>`;
  overlay.classList.add("show");
}
function hideCard() { overlay.classList.remove("show"); overlay.innerHTML = ""; }

function showTitleCard() {
  showCard(`
    <h2>🏮 Labyrinth Lantern</h2>
    <p class="big">Five depths of procedurally-carved stone, one lantern,
    and a green gate somewhere in the dark.</p>
    <p>${game.def.intro}</p>
    <p>Your map fills in as you walk. Ember shards are worth the detour;
    oil flasks keep the flame alive; wraiths drink your light.
    From Depth II, find the brass key before the gate will open.</p>
    <button id="card-btn">Light the lantern →</button>
    <div class="keys">WASD / arrows walk · Shift dash · click a corridor to path-walk · Space chalk · P pause</div>`);
  document.getElementById("card-btn").onclick = () => { hideCard(); game.startRun(); };
}

function showResultCard() {
  const r = game.lastResult;
  if (game.state === "victory") {
    showCard(`
      <h2>☀️ Daylight!</h2>
      <div class="stars">${"★".repeat(r.stars)}${"☆".repeat(3 - r.stars)}</div>
      <p class="big">You crossed all five depths and came out the other side.</p>
      <table>
        <tr><td>Final depth time</td><td>${fmtTime(r.time)}</td></tr>
        <tr><td>Total time</td><td>${fmtTime(game.totalTime)}</td></tr>
        <tr><td>Ember shards</td><td>${r.shards} / ${r.shardTotal}</td></tr>
        <tr><td>Map explored</td><td>${Math.round(r.explored * 100)}%</td></tr>
        <tr><td><b>Total score</b></td><td><b>${game.totalScore}</b></td></tr>
      </table>
      <button id="card-btn">New labyrinth ↻</button>`);
    document.getElementById("card-btn").onclick = () => { hideCard(); game.baseSeed = Math.floor(Math.random() * 1e9); game.startRun(); };
    return;
  }
  const next = LEVELS[game.levelIndex + 1];
  showCard(`
    <h2>✦ Gate reached!</h2>
    <div class="stars">${"★".repeat(r.stars)}${"☆".repeat(3 - r.stars)}</div>
    <table>
      <tr><td>Time (par ${fmtTime(game.def.parSeconds)})</td><td>${fmtTime(r.time)}</td></tr>
      <tr><td>Steps taken</td><td>${r.steps}</td></tr>
      <tr><td>Ember shards</td><td>${r.shards} / ${r.shardTotal}</td></tr>
      <tr><td>Map explored</td><td>${Math.round(r.explored * 100)}%</td></tr>
      <tr><td>Speed bonus</td><td>+${r.timeBonus}</td></tr>
      <tr><td>Oil remaining bonus</td><td>+${r.oilBonus}</td></tr>
      <tr><td>Exploration bonus</td><td>+${r.exploreBonus}</td></tr>
      <tr><td><b>Depth score</b></td><td><b>${r.levelScore}</b></td></tr>
      <tr><td>Total score</td><td>${game.totalScore}</td></tr>
    </table>
    <p><b>${next.name}</b><br>${next.intro}</p>
    <button id="card-btn">Descend →</button>`);
  document.getElementById("card-btn").onclick = () => { hideCard(); game.nextLevel(); };
}

function showGameOverCard(msg) {
  showCard(`
    <h2>🕯 The dark wins</h2>
    <p class="big">${msg}</p>
    <table>
      <tr><td>Depth reached</td><td>${game.levelIndex + 1} / ${LEVELS.length}</td></tr>
      <tr><td>Time survived</td><td>${fmtTime(game.time)}</td></tr>
      <tr><td>Steps taken</td><td>${game.steps}</td></tr>
      <tr><td>Map explored</td><td>${Math.round(game.exploredFraction() * 100)}%</td></tr>
      <tr><td>Score</td><td>${game.totalScore + game.score}</td></tr>
    </table>
    <p>Tip: oil flasks glow amber in dead ends, and dashing burns oil twice as fast.</p>
    <button id="card-btn">Relight &amp; retry depth ↻</button>`);
  document.getElementById("card-btn").onclick = () => { hideCard(); game.restartLevel(); };
}

function showPauseCard() {
  showCard(`
    <h2>⏸ Paused</h2>
    <p>${game.def.name} — ${fmtTime(game.time)} elapsed, ${game.steps} steps,
    ${Math.round(game.exploredFraction() * 100)}% of the map inked in.</p>
    <button id="card-btn">Keep walking →</button>
    <div class="keys">P or Esc to resume · R restart depth</div>`);
  document.getElementById("card-btn").onclick = () => { hideCard(); game.state = "playing"; };
}

// ---------- input ----------
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
window.addEventListener("keydown", (e) => {
  if (KEY_DIRS[e.code] || e.code === "Space") e.preventDefault();
  keysDown.add(e.code);
  if (e.repeat) return;
  if (e.code === "Space" && game.state === "playing") game.dropChalk();
  if ((e.code === "KeyP" || e.code === "Escape")) {
    if (game.state === "playing") { game.state = "paused"; showPauseCard(); }
    else if (game.state === "paused") { hideCard(); game.state = "playing"; }
  }
  if (e.code === "KeyR" && (game.state === "playing" || game.state === "paused")) { hideCard(); game.restartLevel(); }
  if (e.code === "Enter" && game.state === "title") { hideCard(); game.startRun(); }
});
window.addEventListener("keyup", (e) => keysDown.delete(e.code));

function readInput() {
  let x = 0, y = 0;
  for (const code of keysDown) {
    const d = KEY_DIRS[code];
    if (d) { x += d[0]; y += d[1]; }
  }
  const touch = document.querySelector("#touchpad button:active");
  if (touch) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[touch.dataset.dir];
    x += d[0]; y += d[1];
  }
  return { x, y, dash: keysDown.has("ShiftLeft") || keysDown.has("ShiftRight") };
}

board.addEventListener("pointerdown", (e) => {
  if (game.state !== "playing") return;
  const rect = board.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (board.width / rect.width);
  const py = (e.clientY - rect.top) * (board.height / rect.height);
  const { cell, ox, oy } = boardLayout(game, board);
  const cx = Math.floor((px - ox) / cell), cy = Math.floor((py - oy) / cell);
  if (cx >= 0 && cy >= 0 && cx < game.def.cols && cy < game.def.rows) game.walkTo(cx, cy);
});

document.getElementById("btn-restart").onclick = () => { hideCard(); game.restartLevel(); };
document.getElementById("btn-new").onclick = () => {
  hideCard();
  game.baseSeed = Math.floor(Math.random() * 1e9);
  game.startRun();
  showToast("✦ A fresh labyrinth is carved…");
};
const soundBtn = document.getElementById("btn-sound");
soundBtn.onclick = () => {
  setSoundEnabled(!soundEnabled());
  soundBtn.textContent = soundEnabled() ? "🔊 Sound on" : "🔇 Sound off";
};

// ---------- screenshot staging (?shot=…) ----------
// Deterministically play part of a run so screenshots show a real mid-game:
// explored map, collected shards, HUD numbers that came from actual play.
function simulateWalk(target, maxSeconds) {
  game.walkTo(target.x, target.y);
  const dt = 1 / 30;
  for (let t = 0; t < maxSeconds && game.state === "playing"; t += dt) {
    game.update(dt, { x: 0, y: 0, dash: false });
    if (game.pathQueue.length === 0) break;
  }
}
function stageShot() {
  if (shot === "title") { showTitleCard(); return; }
  if (shot === "play") {
    game.loadLevel(1, seed); game.state = "playing";
    for (const s of game.shards.slice(0, 2)) simulateWalk(s, 60); // grab two shards
    if (game.keys[0]) simulateWalk(game.keys[0], 60);       // fetch the brass key
    simulateWalk(game.gate, 6);                             // then head for the gate
    game.state = "playing";
    showToast("🗝 Brass key found — the gate is open. Follow the green glow!");
    return;
  }
  if (shot === "deep") {
    game.loadLevel(3, seed); game.state = "playing";
    for (const s of game.shards.slice(0, 2)) simulateWalk(s, 80);
    if (game.keys[0]) simulateWalk(game.keys[0], 80);
    simulateWalk(game.gate, 8);
    game.state = "playing";
    return;
  }
  if (shot === "win") {
    game.loadLevel(0, seed); game.state = "playing";
    for (const s of game.shards.slice(0, 3)) simulateWalk(s, 60);
    simulateWalk(game.gate, 90);                            // walks in -> levelComplete card
    if (game.state === "playing") { game.state = "levelComplete"; showResultCard(); }
    return;
  }
  showTitleCard();
}
if (shot) stageShot(); else showTitleCard();

// ---------- frame loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.update(dt, readInput());
  drawBoard(bctx, board, game, now);
  drawMinimap(mctx, minimap, game, now);
  refreshHud();
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
