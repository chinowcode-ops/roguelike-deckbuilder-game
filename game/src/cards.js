// The card pool: every card is a plain descriptor the rules engine in
// world.js interprets. `kind` is attack or skill; `dmg`, `block`, `draw`,
// `heal` and `energy` are the base numbers, `hits` repeats the damage,
// `weak`/`vuln`/`burn`/`poison` apply those statuses for that many turns,
// `all` hits every enemy, and `bonusVsDebuff` adds damage when the target
// already carries a status. `up` is what an upgrade adds (damage or block).
export const CARDS = {
  tebas: {
    id: 'tebas', name: 'Tebasan Senja', cost: 1, kind: 'attack',
    dmg: 6, up: 3, icon: '⚔', text: 'Serang 6.',
  },
  gada: {
    id: 'gada', name: 'Pukulan Gada', cost: 2, kind: 'attack',
    dmg: 10, up: 4, icon: '🔨', text: 'Serang 10.',
  },
  ganda: {
    id: 'ganda', name: 'Serangan Ganda', cost: 1, kind: 'attack',
    dmg: 4, hits: 2, up: 2, icon: '⚔', text: 'Serang 4, dua kali.',
  },
  bambu: {
    id: 'bambu', name: 'Perisai Bambu', cost: 1, kind: 'skill',
    block: 6, up: 3, icon: '🛡', text: 'Block 6.',
  },
  tangkis: {
    id: 'tangkis', name: 'Tangkis Kilat', cost: 1, kind: 'skill',
    block: 9, up: 4, icon: '🛡', text: 'Block 9.',
  },
  napas: {
    id: 'napas', name: 'Fokus Napas', cost: 0, kind: 'skill',
    draw: 2, up: 1, icon: '🍃', text: 'Ambil 2 kartu.',
  },
  lemah: {
    id: 'lemah', name: 'Tusuk Lemah', cost: 1, kind: 'attack',
    dmg: 4, weak: 2, up: 3, icon: '🗡', text: 'Serang 4. Lemahkan musuh.',
  },
  jamu: {
    id: 'jamu', name: 'Jamu Pahit', cost: 1, kind: 'attack',
    dmg: 4, vuln: 2, up: 3, icon: '🧪', text: 'Serang 4. Musuh rapuh.',
  },
  api: {
    id: 'api', name: 'Pukulan Api', cost: 2, kind: 'attack',
    dmg: 8, burn: 3, burnTurns: 2, up: 3, icon: '🔥', text: 'Serang 8. Bakar 3.',
  },
  istirahat: {
    id: 'istirahat', name: 'Istirahat Sejenak', cost: 1, kind: 'skill',
    heal: 5, up: 3, icon: '♥', text: 'Pulih 5 HP.',
  },
  semangat: {
    id: 'semangat', name: 'Semangat Juang', cost: 0, kind: 'skill',
    draw: 1, energy: 1, up: 1, icon: '✦', text: 'Ambil 1 kartu. +1 energi.',
  },
  hentak: {
    id: 'hentak', name: 'Hentakan Tanah', cost: 2, kind: 'attack',
    dmg: 5, all: true, up: 3, icon: '⛰', text: 'Serang 5 ke SEMUA musuh.',
  },
  racun: {
    id: 'racun', name: 'Racun Ular', cost: 1, kind: 'attack',
    dmg: 3, poison: 4, poisonTurns: 3, up: 2, icon: '🐍', text: 'Serang 3. Racun 4.',
  },
  keris: {
    id: 'keris', name: 'Tebasan Keris', cost: 1, kind: 'attack',
    dmg: 5, bonusVsDebuff: 3, up: 3, icon: '🗡', text: 'Serang 5. +3 bila musuh kena status.',
  },
};

export const CARD_IDS = Object.keys(CARDS);

/** A fresh copy of a card as it sits in a deck (upgrades ride on the copy). */
export function makeCard(id) {
  const def = CARDS[id];
  return { id, upgraded: false, name: def.name };
}

/** The numbers a card actually plays with, after its upgrade. */
export function cardNumbers(card) {
  const def = CARDS[card.id];
  const n = { ...def };
  if (card.upgraded) {
    if (n.dmg !== undefined) n.dmg += def.up;
    if (n.block !== undefined) n.block += def.up;
    if (n.heal !== undefined) n.heal += def.up;
    if (n.draw !== undefined) n.draw += def.up;
  }
  return n;
}

/** The one-line rules text a card shows, after its upgrade. */
export function cardText(card) {
  const n = cardNumbers(card);
  const parts = [];
  if (n.dmg !== undefined) parts.push(`Serang ${n.dmg}${n.hits ? `, ${n.hits}x` : ''}${n.all ? ' ke SEMUA musuh' : ''}`);
  if (n.block !== undefined) parts.push(`Block ${n.block}`);
  if (n.draw !== undefined) parts.push(`Ambil ${n.draw} kartu`);
  if (n.heal !== undefined) parts.push(`Pulih ${n.heal} HP`);
  if (n.energy !== undefined) parts.push(`+${n.energy} energi`);
  if (n.weak !== undefined) parts.push('Lemahkan musuh');
  if (n.vuln !== undefined) parts.push('Musuh rapuh');
  if (n.burn !== undefined) parts.push(`Bakar ${n.burn}`);
  if (n.poison !== undefined) parts.push(`Racun ${n.poison}`);
  if (n.bonusVsDebuff !== undefined) parts.push(`+${n.bonusVsDebuff} bila musuh kena status`);
  return parts.join('. ') + '.';
}
