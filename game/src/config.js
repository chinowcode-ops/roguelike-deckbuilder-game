// Kartu Senja — Duel Deckbuilder Kampung: every tuning number in one place.
// The field is the logical canvas size; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720 };

// Fixed-step loop, seconds per step.
export const STEP = 1 / 60;

// The player's run.
export const PLAYER_MAX_HP = 60;
export const ENERGY_PER_TURN = 3;
export const CARDS_PER_TURN = 5;

// The starting deck: 4 attacks, 3 blocks, 2 weak-appliers, 1 draw.
export const START_DECK = [
  'tebas', 'tebas', 'tebas', 'tebas',
  'bambu', 'bambu', 'bambu',
  'lemah', 'lemah',
  'napas',
];

// Map floors: each floor offers a row of nodes; the player picks one per floor.
export const FLOORS = [
  ['battle', 'battle'],
  ['battle', 'battle'],
  ['rest', 'treasure'],
  ['battle', 'elite'],
  ['elite', 'rest'],
  ['boss'],
];

// How many cards a battle reward offers, and how much the rest node heals.
export const REWARD_CHOICES = 3;
export const REST_HEAL = 12;

// Relic: heal after every battle won.
export const LENTERA_HEAL = 6;

// Best-run key for localStorage.
export const BEST_KEY = 'kartu-senja-best-score';
