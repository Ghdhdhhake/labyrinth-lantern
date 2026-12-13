// maze.js — seeded randomness, procedural maze generation and pathfinding.
// A maze is a grid of cells; each cell knows which of its four walls stand.

/** Deterministic PRNG (mulberry32) so a seed always builds the same labyrinth. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { name: "up", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "right", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "down", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "left", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

/**
 * Generate a maze with the recursive-backtracker algorithm, then braid it:
 * knock down a share of dead-end walls so loops give the player real route
 * choices (and wraiths a way around). `braid` is 0..1.
 */
export function generateMaze(cols, rows, rng, braid) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (options.length === 0) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }

  // Braiding: open extra walls at dead ends to create loops.
  for (const cell of cells) {
    const open = DIRS.filter((d) => !cell.walls[d.wall]);
    if (open.length !== 1 || rng() > braid) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  return { cols, rows, cells, at };
}

/** Breadth-first distances from (sx, sy); -1 where unreachable. */
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const cell = maze.at(x, y);
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest cell path from start to goal (inclusive), or null. */
export function findPath(maze, sx, sy, gx, gy) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[sx, sy]];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    const cell = maze.at(x, y);
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = y * maze.cols + x;
      queue.push([nx, ny]);
    }
  }
  if (prev[gy * maze.cols + gx] === -2) return null;
  const path = [];
  let cur = gy * maze.cols + gx;
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path.reverse();
}

/** The cell farthest (by corridor distance) from the start — where the gate goes. */
export function farthestCell(maze, sx, sy) {
  const dist = bfsDistances(maze, sx, sy);
  let best = { x: sx, y: sy, dist: 0 };
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[y * maze.cols + x];
      if (d > best.dist) best = { x, y, dist: d };
    }
  }
  return best;
}

/** Dead-end cells (one opening), farthest first — good hiding spots for loot. */
export function deadEnds(maze, sx, sy) {
  const dist = bfsDistances(maze, sx, sy);
  return maze.cells
    .filter((c) => DIRS.filter((d) => !c.walls[d.wall]).length === 1)
    .map((c) => ({ x: c.x, y: c.y, dist: dist[c.y * maze.cols + c.x] }))
    .sort((a, b) => b.dist - a.dist);
}
