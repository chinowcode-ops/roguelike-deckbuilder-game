// Kartu Senja — the rules. This file is pure logic: no canvas, no DOM, no
// sound, so the headless simtest can drive a whole run in Node. The screens
// are title → map → battle → reward/rest/treasure → map … → boss → victory
// (or defeat when the player's HP reaches 0).
import {
  CARDS_PER_TURN, ENERGY_PER_TURN, FLOORS, LENTERA_HEAL,
  PLAYER_MAX_HP, REST_HEAL, REWARD_CHOICES, START_DECK,
} from './config.js';
import { CARD_IDS, cardNumbers, makeCard } from './cards.js';
import { ENEMIES, intentLabel, makeEnemy } from './enemies.js';
import { buildMap, enemiesForNode } from './map.js';
import { RELIC_IDS, RELICS } from './relics.js';
import { shuffle } from './random.js';

// Event flags the main loop turns into sounds and announcements.
export const EVENT_CARD = 1;
export const EVENT_HIT = 2;
export const EVENT_BLOCK = 4;
export const EVENT_DRAW = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;
export const EVENT_REWARD = 64;
export const EVENT_HEAL = 128;
export const EVENT_TURN = 256;
export const EVENT_DEATH = 512;
export const EVENT_RELIC = 1024;
export const EVENT_DEBUFF = 2048;

const PLAYER_WEAK_CUT = 2;
const ENEMY_WEAK_CUT = 3;
const VULN_BONUS = 2;
const KERIS_BONUS = 2;

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      screen: 'title',
      paused: false,
      run: null,
      battle: null,
      reward: null,
      rest: null,
      treasure: null,
      floaters: [],
      banner: null,
      lastError: '',
      score: 0,
      best: 0,
    };
  }

  // ------------------------------------------------------------ run setup

  function newRun() {
    const deck = START_DECK.map((id) => makeCard(id));
    return {
      floor: 0,
      map: buildMap(random),
      path: [],
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      block: 0,
      weakTurns: 0,
      deck,
      drawPile: [],
      hand: [],
      discardPile: [],
      energy: ENERGY_PER_TURN,
      relics: [],
      battlesWon: 0,
      cardsPlayed: 0,
      damageDealt: 0,
      kills: 0,
    };
  }

  function startRun() {
    state.run = newRun();
    state.battle = null;
    state.reward = null;
    state.rest = null;
    state.treasure = null;
    state.floaters = [];
    state.screen = 'map';
    state.banner = { text: 'Pilih ruangan pertama — jalan senja menanti.', t: 0, life: 3 };
    return 0;
  }

  function reset() {
    const keep = state.best;
    Object.assign(state, freshState());
    state.best = keep;
  }

  // ------------------------------------------------------------ map

  /** The node the player is standing on, or null on the title screen. */
  function currentFloorNodes() {
    if (!state.run) return [];
    return state.run.map[state.run.floor] ?? [];
  }

  function advanceFloor() {
    state.run.floor += 1;
    if (state.run.floor >= FLOORS.length) {
      // Should not happen: the boss ends the run. Guard anyway.
      winRun();
      return;
    }
    state.screen = 'map';
  }

  function selectNode(col) {
    if (state.screen !== 'map' || !state.run) return 0;
    const nodes = currentFloorNodes();
    const node = nodes[col];
    if (!node || node.done) return 0;
    node.done = true;
    state.run.path.push(node.id);
    if (node.type === 'rest') {
      state.rest = { healed: false, upgraded: null };
      state.screen = 'rest';
      return EVENT_CARD;
    }
    if (node.type === 'treasure') {
      const owned = new Set(state.run.relics);
      const offered = RELIC_IDS.filter((id) => !owned.has(id));
      if (offered.length === 0) {
        state.run.hp = Math.min(state.run.maxHp, state.run.hp + 15);
        addFloater('player', -1, '+15 HP', '#7ddc7d');
        state.banner = { text: 'Harta sudah habis — kau pulih 15 HP.', t: 0, life: 2.5 };
        advanceFloor();
        return EVENT_HEAL;
      }
      state.treasure = { choices: shuffle([...offered], random).slice(0, 2) };
      state.screen = 'treasure';
      return EVENT_REWARD;
    }
    startBattle(node);
    return EVENT_CARD;
  }

  // ------------------------------------------------------------ battle

  function startBattle(node) {
    const run = state.run;
    const ids = enemiesForNode(node, run.floor, random);
    state.battle = {
      node,
      enemies: ids.map((id) => makeEnemy(id, random)),
      turn: 1,
    };
    run.drawPile = shuffle([...run.deck], random);
    run.discardPile = [];
    run.hand = [];
    run.block = 0;
    beginTurn();
    state.screen = 'battle';
  }

  function beginTurn() {
    const run = state.run;
    run.block = 0;
    run.energy = ENERGY_PER_TURN;
    drawCards(CARDS_PER_TURN);
  }

  function drawCards(n) {
    const run = state.run;
    let drawn = 0;
    for (let i = 0; i < n; i += 1) {
      if (run.drawPile.length === 0) {
        if (run.discardPile.length === 0) break;
        run.drawPile = shuffle(run.discardPile.splice(0), random);
      }
      run.hand.push(run.drawPile.pop());
      drawn += 1;
    }
    return drawn;
  }

  function addFloater(target, index, text, color) {
    state.floaters.push({ target, index, text, color, t: 0, life: 1.1 });
  }

  /** Damage one enemy with one hit, through its block; returns HP damage. */
  function hitEnemy(enemy, raw, isAttack) {
    let dmg = raw;
    if (isAttack && enemy.vuln > 0) dmg += VULN_BONUS;
    if (dmg < 0) dmg = 0;
    let absorbed = 0;
    if (enemy.block > 0) {
      absorbed = Math.min(enemy.block, dmg);
      enemy.block -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      enemy.hp -= dmg;
      state.run.damageDealt += dmg;
      if (enemy.hp <= 0) {
        enemy.hp = 0;
        enemy.alive = false;
        state.run.kills += 1;
      }
    }
    return dmg;
  }

  function damagePlayer(raw, hits) {
    const run = state.run;
    let total = 0;
    for (let h = 0; h < hits; h += 1) {
      let dmg = raw;
      if (dmg < 0) dmg = 0;
      const absorbed = Math.min(run.block, dmg);
      run.block -= absorbed;
      dmg -= absorbed;
      if (dmg > 0) {
        run.hp -= dmg;
        total += dmg;
      }
    }
    if (run.hp <= 0) {
      run.hp = 0;
      state.screen = 'defeat';
      state.score = computeScore(false);
      if (state.score > state.best) state.best = state.score;
    }
    return total;
  }

  function playCard(handIndex, enemyIndex) {
    if (state.screen !== 'battle' || !state.run || !state.battle) return 0;
    const run = state.run;
    const card = run.hand[handIndex];
    if (!card) {
      state.lastError = 'Tidak ada kartu di situ.';
      return 0;
    }
    const n = cardNumbers(card);
    if (run.energy < n.cost) {
      state.lastError = 'Energi tidak cukup.';
      return 0;
    }
    const targets = state.battle.enemies.filter((e) => e.alive);
    if (targets.length === 0) return 0;
    let target = null;
    if (n.kind === 'attack') {
      if (n.all) target = null;
      else {
        target = targets[enemyIndex ?? 0] ?? targets[0];
        if (enemyIndex !== undefined && enemyIndex !== null && !targets.includes(target)) {
          state.lastError = 'Musuh itu sudah kalah.';
          return 0;
        }
      }
    }
    run.energy -= n.cost;
    run.hand.splice(handIndex, 1);
    run.discardPile.push(card);
    run.cardsPlayed += 1;
    let events = EVENT_CARD;

    if (n.kind === 'attack') {
      const hitList = n.all ? targets : [target];
      for (const enemy of hitList) {
        let perHit = n.dmg;
        if (run.relics.includes('keris')) perHit += KERIS_BONUS;
        if (run.weakTurns > 0) perHit -= PLAYER_WEAK_CUT;
        if (perHit < 0) perHit = 0;
        if (n.bonusVsDebuff && (enemy.weak > 0 || enemy.vuln > 0 || enemy.burn > 0 || enemy.poison > 0)) {
          perHit += n.bonusVsDebuff;
        }
        const hits = n.hits ?? 1;
        let dealt = 0;
        for (let h = 0; h < hits; h += 1) dealt += hitEnemy(enemy, perHit, true);
        if (dealt > 0) {
          addFloater('enemy', state.battle.enemies.indexOf(enemy), `-${dealt}`, '#ffd166');
          events |= EVENT_HIT;
        } else {
          addFloater('enemy', state.battle.enemies.indexOf(enemy), 'Block!', '#bcd6ff');
          events |= EVENT_BLOCK;
        }
        if (n.weak) enemy.weak = Math.max(enemy.weak, n.weak);
        if (n.vuln) enemy.vuln = Math.max(enemy.vuln, n.vuln);
        if (n.burn) {
          enemy.burn = n.burn;
          enemy.burnTurns = n.burnTurns;
        }
        if (n.poison) {
          enemy.poison = n.poison;
          enemy.poisonTurns = n.poisonTurns;
        }
        if (!enemy.alive) {
          addFloater('enemy', state.battle.enemies.indexOf(enemy), 'KALAH!', '#ff8a7a');
          events |= EVENT_DEATH;
        }
      }
    } else {
      if (n.block) {
        run.block += n.block;
        addFloater('player', -1, `+${n.block} Block`, '#bcd6ff');
        events |= EVENT_BLOCK;
      }
      if (n.draw) {
        drawCards(n.draw);
        events |= EVENT_DRAW;
      }
      if (n.heal) {
        run.hp = Math.min(run.maxHp, run.hp + n.heal);
        addFloater('player', -1, `+${n.heal} HP`, '#7ddc7d');
        events |= EVENT_HEAL;
      }
      if (n.energy) run.energy += n.energy;
    }

    if (state.battle.enemies.every((e) => !e.alive)) {
      events |= winBattle();
    }
    return events;
  }

  function winBattle() {
    const run = state.run;
    const node = state.battle.node;
    run.battlesWon += 1;
    state.score = computeScore(false);
    if (run.relics.includes('lentera')) {
      run.hp = Math.min(run.maxHp, run.hp + LENTERA_HEAL);
      addFloater('player', -1, `+${LENTERA_HEAL} HP`, '#7ddc7d');
    }
    state.battle = null;
    if (node.type === 'boss') {
      winRun();
      return EVENT_WIN;
    }
    const pool = shuffle([...CARD_IDS], random);
    state.reward = { choices: pool.slice(0, REWARD_CHOICES).map((id) => makeCard(id)) };
    state.screen = 'reward';
    return EVENT_WIN | EVENT_REWARD;
  }

  function winRun() {
    state.screen = 'victory';
    state.score = computeScore(true);
    if (state.score > state.best) state.best = state.score;
  }

  function computeScore(won) {
    const run = state.run;
    if (!run) return 0;
    return run.battlesWon * 100 + run.floor * 50 + run.damageDealt
      + (won ? 500 + run.hp * 2 : 0);
  }

  function endTurn() {
    if (state.screen !== 'battle' || !state.run || !state.battle) return 0;
    const run = state.run;
    // Discard the hand, then let every living enemy act.
    run.discardPile.push(...run.hand.splice(0));
    if (run.weakTurns > 0) run.weakTurns -= 1;
    let events = EVENT_TURN;
    for (const enemy of state.battle.enemies) {
      if (!enemy.alive) continue;
      // Damage over time ticks first; it can finish the enemy off.
      if ((enemy.burn > 0 && enemy.burnTurns > 0) || (enemy.poison > 0 && enemy.poisonTurns > 0)) {
        let tick = 0;
        if (enemy.burnTurns > 0) {
          tick += enemy.burn;
          enemy.burnTurns -= 1;
          if (enemy.burnTurns === 0) enemy.burn = 0;
        }
        if (enemy.poisonTurns > 0) {
          tick += enemy.poison;
          enemy.poisonTurns -= 1;
          if (enemy.poisonTurns === 0) enemy.poison = 0;
        }
        if (tick > 0) {
          const dealt = hitEnemy(enemy, tick, false);
          if (dealt > 0) addFloater('enemy', state.battle.enemies.indexOf(enemy), `-${dealt}`, '#ff9d5c');
          if (!enemy.alive) {
            addFloater('enemy', state.battle.enemies.indexOf(enemy), 'KALAH!', '#ff8a7a');
            events |= EVENT_DEATH;
          }
        }
      }
      if (!enemy.alive) continue;
      if (state.screen === 'defeat') break;
      // Block only lasts until the enemy acts again.
      enemy.block = 0;
      const it = enemy.intent;
      if (it.type === 'attack') {
        let dmg = it.dmg + enemy.str;
        if (enemy.weak > 0) dmg = Math.max(0, dmg - ENEMY_WEAK_CUT);
        const dealt = damagePlayer(dmg, it.hits ?? 1);
        if (dealt > 0) {
          addFloater('player', -1, `-${dealt}`, '#ff8a7a');
          events |= EVENT_HIT;
        } else {
          addFloater('player', -1, 'Block!', '#bcd6ff');
          events |= EVENT_BLOCK;
        }
        if (it.weak) {
          run.weakTurns = Math.max(run.weakTurns, it.weak);
          events |= EVENT_DEBUFF;
        }
      } else if (it.type === 'block') {
        enemy.block += it.block;
        const dmg = it.dmg + enemy.str;
        const dealt = damagePlayer(Math.max(0, enemy.weak > 0 ? dmg - ENEMY_WEAK_CUT : dmg), 1);
        if (dealt > 0) addFloater('player', -1, `-${dealt}`, '#ff8a7a');
        events |= EVENT_BLOCK;
      } else if (it.type === 'buff') {
        enemy.str += it.str;
        addFloater('enemy', state.battle.enemies.indexOf(enemy), `+${it.str} Kuat`, '#e0aaff');
        events |= EVENT_DEBUFF;
      }
      if (enemy.weak > 0) enemy.weak -= 1;
      if (enemy.vuln > 0) enemy.vuln -= 1;
      // Next intent in the pattern, so the player can plan around it.
      const def = ENEMIES[enemy.id];
      enemy.intentIndex = (enemy.intentIndex + 1) % def.intents.length;
      enemy.intent = { ...def.intents[enemy.intentIndex] };
      if (state.screen === 'defeat') break;
    }
    if (state.screen === 'defeat') return events | EVENT_LOSE;
    if (state.battle.enemies.every((e) => !e.alive)) {
      return events | winBattle();
    }
    state.battle.turn += 1;
    beginTurn();
    return events;
  }

  // ------------------------------------------------------------ rewards

  function chooseReward(index) {
    if (state.screen !== 'reward' || !state.reward) return 0;
    if (index >= 0 && index < state.reward.choices.length) {
      state.run.deck.push(state.reward.choices[index]);
    }
    state.reward = null;
    advanceFloor();
    return EVENT_CARD;
  }

  function chooseRest(index) {
    if (state.screen !== 'rest' || !state.rest) return 0;
    const run = state.run;
    if (index === 0) {
      run.hp = Math.min(run.maxHp, run.hp + REST_HEAL);
      state.rest.healed = true;
      addFloater('player', -1, `+${REST_HEAL} HP`, '#7ddc7d');
      state.rest = null;
      advanceFloor();
      return EVENT_HEAL;
    }
    const upgradable = run.deck.filter((c) => !c.upgraded);
    if (upgradable.length > 0) {
      const card = upgradable[random.int(upgradable.length)];
      card.upgraded = true;
      state.rest.upgraded = card;
      addFloater('player', -1, 'Kartu ditingkatkan!', '#ffd166');
    }
    state.rest = null;
    advanceFloor();
    return EVENT_CARD;
  }

  function chooseRelic(index) {
    if (state.screen !== 'treasure' || !state.treasure) return 0;
    const id = state.treasure.choices[index];
    if (id) {
      state.run.relics.push(id);
      state.banner = { text: `Mendapat relic: ${RELICS[id].name}!`, t: 0, life: 3 };
    }
    state.treasure = null;
    advanceFloor();
    return EVENT_RELIC;
  }

  // ------------------------------------------------------------ clock

  function step(dt) {
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < f.life);
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t > state.banner.life) state.banner = null;
    }
  }

  return {
    state,
    reset,
    startRun,
    selectNode,
    playCard,
    endTurn,
    chooseReward,
    chooseRest,
    chooseRelic,
    step,
    currentFloorNodes,
    intentLabel,
  };
}
