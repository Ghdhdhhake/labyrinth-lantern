// levels.js — the five depths: size, hazards, loot and palette for each.
// Every depth is bigger, darker and hungrier than the one above it.

export const LEVELS = [
  {
    name: "Depth I — The Mossy Threshold",
    cols: 15, rows: 13, braid: 0.35,
    oilSeconds: 105, wraiths: 0, shards: 6, flasks: 3, keys: 0,
    parSeconds: 75,
    theme: {
      floorA: "#2c3a34", floorB: "#26332d", wall: "#4d6b57", wallTop: "#7fae8c",
      wallEdge: "#1c2921", glow: "#ffb03a", accent: "#9fd8c9", fog: "4,10,8",
    },
    intro: "Moss, dripping stone, and a gate that glows green somewhere below. Learn the lantern's reach.",
  },
  {
    name: "Depth II — The Brass Vaults",
    cols: 19, rows: 15, braid: 0.3,
    oilSeconds: 120, wraiths: 1, shards: 8, flasks: 3, keys: 1,
    parSeconds: 105,
    theme: {
      floorA: "#38302a", floorB: "#2f2822", wall: "#6e5a3e", wallTop: "#b08d57",
      wallEdge: "#241b12", glow: "#ffb03a", accent: "#ffd98a", fog: "10,7,4",
    },
    intro: "The gate here is locked. A brass key sleeps in a dead end — and something pale drifts the vaults.",
  },
  {
    name: "Depth III — The Drowned Galleries",
    cols: 23, rows: 17, braid: 0.28,
    oilSeconds: 135, wraiths: 2, shards: 10, flasks: 4, keys: 1,
    parSeconds: 140,
    theme: {
      floorA: "#22303e", floorB: "#1b2834", wall: "#3d5a73", wallTop: "#6d97b5",
      wallEdge: "#101c26", glow: "#ffb03a", accent: "#8fd0ff", fog: "3,7,12",
    },
    intro: "Black water mirrors your flame. Two wraiths hunt by its light — break their line of sight.",
  },
  {
    name: "Depth IV — The Ember Warrens",
    cols: 27, rows: 19, braid: 0.25,
    oilSeconds: 150, wraiths: 3, shards: 12, flasks: 4, keys: 2,
    parSeconds: 180,
    theme: {
      floorA: "#3a2723", floorB: "#2f1f1c", wall: "#73423a", wallTop: "#b06a57",
      wallEdge: "#26120f", glow: "#ffcf5e", accent: "#ffab5e", fog: "12,5,4",
    },
    intro: "Warm walls, two locks, three hunters. Dash sparingly — sprinting drinks the oil.",
  },
  {
    name: "Depth V — The Heart of the Labyrinth",
    cols: 31, rows: 21, braid: 0.22,
    oilSeconds: 175, wraiths: 4, shards: 14, flasks: 5, keys: 2,
    parSeconds: 230,
    theme: {
      floorA: "#2c2740", floorB: "#241f36", wall: "#55497d", wallTop: "#8d7fc0",
      wallEdge: "#171329", glow: "#ffe08a", accent: "#c4a6ff", fog: "6,4,14",
    },
    intro: "The last gate opens on daylight. Everything you have learned, all at once, in the dark.",
  },
];
