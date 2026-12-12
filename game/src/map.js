// The run's map: a branching road of rooms across the floors in config.js.
// Each floor offers its nodes; the player picks one, resolves it, and moves
// on. The last floor is always the boss, so every run ends the same way —
// in a duel with the Siluman Senja.
import { FLOORS } from './config.js';

// Indonesian labels for each node type, shown on the map.
export const NODE_LABELS = {
  battle: '⚔ Duel',
  elite: '💪 Jagoan',
  rest: '🔥 Istirahat',
  treasure: '🎁 Harta',
  boss: '🌇 BOS',
};

/** Build a fresh map: one node object per floor entry, with its own id. */
export function buildMap(random) {
  void random;
  return FLOORS.map((types, floor) =>
    types.map((type, col) => ({
      id: `f${floor}c${col}`,
      floor,
      col,
      type,
      done: false,
    })),
  );
}

/**
 * Which enemies a node throws at the player. Normal duels are one foe, or
 * a pair of rats on the deeper floors; elites bring the Jagoan with a rat
 * beside him; the boss stands alone.
 */
export function enemiesForNode(node, floor, random) {
  if (node.type === 'boss') return ['senja'];
  if (node.type === 'elite') return ['jagoan', 'tikus'];
  if (floor === 0) return [random.pick(['tikus', 'tikus', 'begundal'])];
  if (random.next() < 0.35) return ['tikus', 'tikus'];
  return [random.pick(['begundal', 'siluman', 'tikus'])];
}
