// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between eight screens:
// title, map, battle, reward, rest, treasure, victory and defeat.
//
// ?seed=N fixes the run. ?shot=battle|map|reward|boss (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_TURN, ACTION_MUTE, ACTION_PAUSE,
  ACTION_RESTART, ACTION_SKIP, createInput, hitRect,
} from './input.js';
import { createSound } from './audio.js';
import {
  cardRect, createRenderer, endTurnRect, enemyRect, mapNodeRect,
  relicRect, restOptionRect, rewardCardRect, skipRect,
} from './render.js';
import { cardNumbers } from './cards.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// UI-only state: which hand card is picked and waiting for a target, and
// what the pointer is hovering, so the renderer can raise the right card.
const ui = {
  selectedHand: -1,
  targeting: false,
  hoverCard: -1,
  hoverEnd: false,
  hoverNode: null,
  hoverReward: -1,
  hoverRest: -1,
  hoverRelic: -1,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Age the world past the opening banner (3 s) so it never covers the
  // enemy's intent bubble in the frame; floaters fade with it.
  for (let i = 0; i < 240; i += 1) world.step(STEP);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  world.state.best = best;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    world.startRun();
    ui.selectedHand = -1;
    ui.targeting = false;
    sound.unlock();
    announce('Peta kampung terbuka. Pilih ruangan pertama.');
  }

  function playEvents(events) {
    // Sound and announcements follow the world's event flags.
    if (events & 1) sound.card();
    if (events & 2) sound.hit();
    if (events & 4) sound.block();
    if (events & 8) sound.draw();
    if (events & 16) sound.win();
    if (events & 32) sound.lose();
    if (events & 128) sound.heal();
    if (events & 256) sound.turn();
    if (events & 1024) sound.relic();
  }

  function tryPlayCard(handIndex, enemyIndex) {
    const events = world.playCard(handIndex, enemyIndex);
    if (events !== 0) {
      playEvents(events);
      const s = world.state;
      if (s.screen === 'reward') announce('Duel menang! Pilih 1 kartu.');
      else if (s.screen === 'victory') {
        if (s.score > best) {
          best = s.score;
          saveBest(best);
        }
        announce(`Siluman Senja kalah! Skor ${s.score}.`);
      } else if (s.screen === 'defeat') {
        if (s.score > best) {
          best = s.score;
          saveBest(best);
        }
        announce(`Kau tumbang. Skor ${s.score}.`);
      }
    } else if (world.state.lastError) {
      announce(world.state.lastError);
    }
    return events;
  }

  function handleActions() {
    const actions = input.takeActions();
    const s = world.state;
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_PAUSE) {
      if (s.screen !== 'title') {
        s.paused = !s.paused;
        announce(s.paused ? 'Jeda.' : 'Lanjut.');
      }
    }
    if (s.paused) return;
    if (actions & ACTION_RESTART) {
      if (s.screen !== 'title') startRun();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (s.screen === 'title') startRun();
      else if (s.screen === 'victory' || s.screen === 'defeat') startRun();
      else if (s.screen === 'battle') endTurnNow();
    }
    if (actions & ACTION_END_TURN && s.screen === 'battle') endTurnNow();
    if (actions & ACTION_SKIP && s.screen === 'reward') {
      world.chooseReward(-1);
      announce('Lewati hadiah kartu.');
    }
  }

  function endTurnNow() {
    const events = world.endTurn();
    ui.selectedHand = -1;
    ui.targeting = false;
    playEvents(events);
    const s = world.state;
    if (s.screen === 'reward') announce('Duel menang! Pilih 1 kartu.');
    else if (s.screen === 'victory') {
      if (s.score > best) {
        best = s.score;
        saveBest(best);
      }
      announce(`Siluman Senja kalah! Skor ${s.score}.`);
    } else if (s.screen === 'defeat') {
      if (s.score > best) {
        best = s.score;
        saveBest(best);
      }
      announce(`Kau tumbang. Skor ${s.score}.`);
    }
  }

  function handleClick(point) {
    if (!point) return;
    const s = world.state;
    if (s.paused) return;
    if (s.screen === 'title' || s.screen === 'victory' || s.screen === 'defeat') {
      startRun();
      return;
    }
    if (s.screen === 'map') {
      for (const node of world.currentFloorNodes()) {
        if (hitRect(point, mapNodeRect(node))) {
          const events = world.selectNode(node.col);
          playEvents(events);
          announce(events ? 'Memasuki ruangan.' : 'Pilih ruangan di lantai ini.');
          return;
        }
      }
      return;
    }
    if (s.screen === 'battle') {
      // A selected card wants a target: clicking an enemy plays it there.
      if (ui.selectedHand >= 0) {
        const battle = s.battle;
        for (let i = 0; i < battle.enemies.length; i += 1) {
          const enemy = battle.enemies[i];
          if (!enemy.alive) continue;
          if (hitRect(point, enemyRect(i, battle.enemies.length))) {
            const n = cardNumbers(s.run.hand[ui.selectedHand]);
            if (n.kind === 'attack') {
              tryPlayCard(ui.selectedHand, i);
              ui.selectedHand = -1;
              ui.targeting = false;
              return;
            }
          }
        }
        // Clicking elsewhere cancels the selection.
        ui.selectedHand = -1;
        ui.targeting = false;
        return;
      }
      // End turn button.
      if (hitRect(point, endTurnRect())) {
        endTurnNow();
        return;
      }
      // A hand card: skill cards play at once; attack cards with more than
      // one living enemy wait for a target click.
      const run = s.run;
      for (let i = 0; i < run.hand.length; i += 1) {
        if (hitRect(point, cardRect(i, run.hand.length))) {
          const card = run.hand[i];
          const n = cardNumbers(card);
          const alive = s.battle.enemies.filter((e) => e.alive);
          if (n.kind === 'attack' && !n.all && alive.length > 1) {
            ui.selectedHand = i;
            ui.targeting = true;
            announce('Pilih musuh target.');
          } else {
            tryPlayCard(i, 0);
          }
          return;
        }
      }
      return;
    }
    if (s.screen === 'reward') {
      for (let i = 0; i < s.reward.choices.length; i += 1) {
        if (hitRect(point, rewardCardRect(i))) {
          world.chooseReward(i);
          announce('Kartu masuk deck.');
          return;
        }
      }
      if (hitRect(point, skipRect())) {
        world.chooseReward(-1);
        announce('Lewati hadiah kartu.');
      }
      return;
    }
    if (s.screen === 'rest') {
      for (let i = 0; i < 2; i += 1) {
        if (hitRect(point, restOptionRect(i))) {
          world.chooseRest(i);
          announce(i === 0 ? 'Kau tidur nyenyak. +12 HP.' : 'Jurusmu makin tajam.');
          return;
        }
      }
      return;
    }
    if (s.screen === 'treasure') {
      for (let i = 0; i < s.treasure.choices.length; i += 1) {
        if (hitRect(point, relicRect(i, s.treasure.choices.length))) {
          world.chooseRelic(i);
          playEvents(1024);
          announce('Relic didapat!');
          return;
        }
      }
    }
  }

  function handleHover(point) {
    const s = world.state;
    ui.hoverCard = -1;
    ui.hoverEnd = false;
    ui.hoverNode = null;
    ui.hoverReward = -1;
    ui.hoverRest = -1;
    ui.hoverRelic = -1;
    if (!point || s.paused) return;
    if (s.screen === 'battle' && s.run) {
      for (let i = 0; i < s.run.hand.length; i += 1) {
        if (hitRect(point, cardRect(i, s.run.hand.length))) ui.hoverCard = i;
      }
      ui.hoverEnd = hitRect(point, endTurnRect());
    } else if (s.screen === 'map') {
      for (const node of world.currentFloorNodes()) {
        if (node.floor === s.run.floor && hitRect(point, mapNodeRect(node))) ui.hoverNode = node.id;
      }
    } else if (s.screen === 'reward') {
      for (let i = 0; i < 3; i += 1) {
        if (hitRect(point, rewardCardRect(i))) ui.hoverReward = i;
      }
    } else if (s.screen === 'rest') {
      for (let i = 0; i < 2; i += 1) {
        if (hitRect(point, restOptionRect(i))) ui.hoverRest = i;
      }
    } else if (s.screen === 'treasure') {
      for (let i = 0; i < s.treasure.choices.length; i += 1) {
        if (hitRect(point, relicRect(i, s.treasure.choices.length))) ui.hoverRelic = i;
      }
    }
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.step(STEP);
      accumulator -= STEP;
    }
    handleActions();
    if (!world.state.paused) {
      handleClick(input.takeClick());
      handleHover(input.hoverPoint());
      // Number keys 1-7 play that hand card.
      const key = input.handKey();
      if (key >= 0 && world.state.screen === 'battle') {
        const run = world.state.run;
        if (key < run.hand.length) {
          const n = cardNumbers(run.hand[key]);
          const alive = world.state.battle.enemies.filter((e) => e.alive);
          if (n.kind === 'attack' && !n.all && alive.length > 1) {
            ui.selectedHand = key;
            ui.targeting = true;
          } else tryPlayCard(key, 0);
        }
      }
    } else {
      input.takeClick();
    }
    renderer.draw(world.state, ui);
    requestAnimationFrame(frame);
  }

  announce('Kartu Senja — Duel Deckbuilder Kampung. Klik atau tekan Spasi untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
