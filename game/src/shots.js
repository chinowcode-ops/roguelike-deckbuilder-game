// The screenshot scenes behind ?shot=battle|map|reward|boss. Each one stages
// a real game state — a fresh run played forward by an autopilot that reads
// intents and blocks before it attacks — so a frame is what a real game
// looks like and the same seed always gives the same frame.
import { cardNumbers } from './cards.js';

const MAX_ACTIONS = 600;

/** Incoming attack damage this enemy turn, after weak. */
function incomingDamage(state) {
  let total = 0;
  for (const enemy of state.battle.enemies) {
    if (!enemy.alive) continue;
    const it = enemy.intent;
    if (it.type === 'attack') {
      let dmg = it.dmg + enemy.str;
      if (enemy.weak > 0) dmg = Math.max(0, dmg - 3);
      total += dmg * (it.hits ?? 1);
    } else if (it.type === 'block' && it.dmg) {
      let dmg = it.dmg + enemy.str;
      if (enemy.weak > 0) dmg = Math.max(0, dmg - 3);
      total += dmg;
    }
  }
  return total;
}

/** One greedy-but-sensible turn: block the incoming hit, then attack. */
function autopilotTurn(world) {
  const s = world.state;
  for (let guard = 0; guard < 24; guard += 1) {
    if (s.screen !== 'battle') return;
    const run = s.run;
    const hand = run.hand;
    let pick = -1;
    // Heal when hurt.
    if (run.hp <= run.maxHp * 0.45) {
      pick = hand.findIndex((c) => cardNumbers(c).heal && run.energy >= cardNumbers(c).cost);
    }
    // Block the hit that is coming.
    if (pick < 0 && run.block < incomingDamage(s)) {
      pick = hand.findIndex((c) => cardNumbers(c).block && run.energy >= cardNumbers(c).cost);
    }
    // Then the hardest attack in hand.
    if (pick < 0) {
      let bestDmg = -1;
      hand.forEach((c, i) => {
        const n = cardNumbers(c);
        if (n.kind === 'attack' && run.energy >= n.cost && n.dmg > bestDmg) {
          bestDmg = n.dmg;
          pick = i;
        }
      });
    }
    // Then draw / energy cards.
    if (pick < 0) {
      pick = hand.findIndex((c) => (cardNumbers(c).draw || cardNumbers(c).energy) && run.energy >= cardNumbers(c).cost);
    }
    if (pick < 0) break;
    const card = hand[pick];
    const n = cardNumbers(card);
    const target = n.kind === 'attack' && !n.all
      ? s.battle.enemies.findIndex((e) => e.alive)
      : undefined;
    world.playCard(pick, target);
    if (s.screen !== 'battle') return;
  }
  if (s.screen === 'battle') world.endTurn();
}

/** Win the current battle, turn by turn, or give up after 40 turns. */
function winBattleAutopilot(world) {
  for (let turn = 0; turn < 40; turn += 1) {
    if (world.state.screen !== 'battle') return;
    autopilotTurn(world);
  }
}

/** Play up to `count` cards right now (attack first, then block). */
function playSomeCards(world, count) {
  const s = world.state;
  let played = 0;
  for (let guard = 0; guard < 12 && played < count; guard += 1) {
    if (s.screen !== 'battle') return played;
    const run = s.run;
    let pick = run.hand.findIndex((c) => cardNumbers(c).kind === 'attack' && run.energy >= cardNumbers(c).cost);
    if (pick < 0) pick = run.hand.findIndex((c) => cardNumbers(c).block && run.energy >= cardNumbers(c).cost);
    if (pick < 0) return played;
    const n = cardNumbers(run.hand[pick]);
    const target = n.kind === 'attack' && !n.all
      ? s.battle.enemies.findIndex((e) => e.alive)
      : undefined;
    world.playCard(pick, target);
    played += 1;
  }
  return played;
}

/**
 * Drive a fresh run forward until the named scene is staged, and return the
 * screen to draw. Unknown names stage the battle scene.
 */
export function stageShot(name, world) {
  world.reset();
  world.startRun();
  if (name === 'map') {
    return { screen: 'map' };
  }
  if (name === 'reward') {
    world.selectNode(0);
    winBattleAutopilot(world);
    return { screen: world.state.screen };
  }
  if (name === 'boss') {
    // Play the whole run; if the autopilot falls, jump straight to the boss
    // with a fresh run so the shot still shows the real boss duel.
    let actions = 0;
    while (actions < MAX_ACTIONS) {
      const s = world.state;
      if (s.screen === 'victory' || s.screen === 'defeat') break;
      if (s.screen === 'battle' && s.battle.node.type === 'boss') break;
      if (s.screen === 'map') world.selectNode(0);
      else if (s.screen === 'battle') winBattleAutopilot(world);
      else if (s.screen === 'reward') world.chooseReward(0);
      else if (s.screen === 'rest') world.chooseRest(0);
      else if (s.screen === 'treasure') world.chooseRelic(0);
      else break;
      actions += 1;
    }
    const s = world.state;
    if (!(s.screen === 'battle' && s.battle.node.type === 'boss')) {
      world.reset();
      world.startRun();
      world.state.run.floor = 5;
      world.selectNode(0);
    }
    playSomeCards(world, 1);
    return { screen: 'battle' };
  }
  // Default: the battle scene — first duel, two cards played, hand full.
  world.selectNode(0);
  playSomeCards(world, 2);
  return { screen: 'battle' };
}

/** Exposed for the headless simtest: one full run on autopilot. */
export function autopilotRun(world) {
  world.reset();
  world.startRun();
  let actions = 0;
  while (actions < MAX_ACTIONS) {
    const s = world.state;
    if (s.screen === 'victory' || s.screen === 'defeat') break;
    if (s.screen === 'map') world.selectNode(0);
    else if (s.screen === 'battle') winBattleAutopilot(world);
    else if (s.screen === 'reward') world.chooseReward(0);
    else if (s.screen === 'rest') world.chooseRest(0);
    else if (s.screen === 'treasure') world.chooseRelic(0);
    else break;
    actions += 1;
  }
  return world.state.screen;
}
