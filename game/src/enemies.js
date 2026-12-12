// The enemies of the kampung at dusk. Each one carries a small intent
// pattern it cycles through, so the player can always read what comes
// next: attack (a number, sometimes repeated), block, buff (strength), or
// debuff (weak on the player). `icon` is drawn on canvas; `color` tints it.
export const ENEMIES = {
  tikus: {
    id: 'tikus', name: 'Tikus Got', hp: 16, color: '#8a7f8d', icon: '🐀',
    intents: [
      { type: 'attack', dmg: 5 },
      { type: 'attack', dmg: 7 },
      { type: 'block', block: 5, dmg: 3 },
    ],
  },
  begundal: {
    id: 'begundal', name: 'Begundal Pasar', hp: 28, color: '#b3543f', icon: '😠',
    intents: [
      { type: 'attack', dmg: 7 },
      { type: 'attack', dmg: 9 },
      { type: 'block', block: 6, dmg: 5 },
    ],
  },
  siluman: {
    id: 'siluman', name: 'Siluman Bambu', hp: 24, color: '#5f8f5a', icon: '👹',
    intents: [
      { type: 'attack', dmg: 5, weak: 2 },
      { type: 'attack', dmg: 6 },
      { type: 'buff', str: 3 },
    ],
  },
  jagoan: {
    id: 'jagoan', name: 'Jagoan Kampung', hp: 48, color: '#c98a2b', icon: '💪',
    elite: true,
    intents: [
      { type: 'attack', dmg: 10 },
      { type: 'attack', dmg: 6, hits: 2 },
      { type: 'block', block: 8, dmg: 6 },
    ],
  },
  senja: {
    id: 'senja', name: 'Siluman Senja', hp: 78, color: '#7a3fa0', icon: '🌇',
    boss: true,
    intents: [
      { type: 'attack', dmg: 12 },
      { type: 'attack', dmg: 8, weak: 2 },
      { type: 'attack', dmg: 6, hits: 2 },
      { type: 'buff', str: 4 },
    ],
  },
};

/** A live enemy in a battle: hit points, block, statuses and its next intent. */
export function makeEnemy(id, random) {
  const def = ENEMIES[id];
  const intentIndex = random.int(def.intents.length);
  return {
    id,
    name: def.name,
    maxHp: def.hp,
    hp: def.hp,
    block: 0,
    str: 0,
    weak: 0,
    vuln: 0,
    burn: 0,
    burnTurns: 0,
    poison: 0,
    poisonTurns: 0,
    intentIndex,
    intent: { ...def.intents[intentIndex] },
    alive: true,
  };
}

/** The intent line the renderer shows above an enemy ("Serang 7", "Block 5 + Serang 3"). */
export function intentLabel(enemy) {
  const it = enemy.intent;
  if (it.type === 'attack') {
    const dmg = it.dmg + enemy.str;
    return `⚔ Serang ${it.hits ? `${dmg}x${it.hits}` : dmg}${it.weak ? ' + Lemah' : ''}`;
  }
  if (it.type === 'block') return `🛡 Block ${it.block} + Serang ${it.dmg + enemy.str}`;
  if (it.type === 'buff') return `▲ Kuat +${it.str}`;
  return '❓ ???';
}
