// Kartu Senja — all drawing: the dusk kampung, the map of rooms, the duel,
// the hand of cards, and every screen. One logical field (1280x720) scaled
// to the window; hit-testing lives here too, so input and drawing agree.
import { FIELD } from './config.js';
import { CARDS, cardNumbers, cardText } from './cards.js';
import { ENEMIES, intentLabel } from './enemies.js';
import { NODE_LABELS } from './map.js';
import { RELICS } from './relics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_BATTLE = 'battle';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_TREASURE = 'treasure';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

const W = FIELD.width;
const H = FIELD.height;

const CARD_W = 140;
const CARD_H = 200;
const HAND_Y = 496;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, startY + i * lineHeight));
  return lines.length;
}

/** Where a hand card sits: a centred row across the bottom of the field. */
export function cardRect(index, handSize) {
  const gap = 10;
  const total = handSize * CARD_W + (handSize - 1) * gap;
  const x = (W - total) / 2 + index * (CARD_W + gap);
  return { x, y: HAND_Y, w: CARD_W, h: CARD_H };
}

/** Where an enemy stands: centred in the upper middle of the field. */
export function enemyRect(index, count) {
  const spacing = 260;
  const total = count * spacing;
  const cx = W / 2 - total / 2 + spacing / 2 + index * spacing;
  return { x: cx - 90, y: 150, w: 180, h: 190, cx, cy: 245 };
}

export function endTurnRect() {
  return { x: W - 196, y: 596, w: 172, h: 56 };
}

export function mapNodeRect(node) {
  const floors = 6;
  const y = 610 - node.floor * 88;
  const cols = node.floor === 5 ? 1 : 2;
  const x = cols === 1 ? W / 2 : W / 2 - 130 + node.col * 260;
  return { x: x - 52, y: y - 34, w: 104, h: 68, cx: x, cy: y };
}

export function rewardCardRect(index) {
  const gap = 30;
  const total = 3 * CARD_W + 2 * gap;
  const x = (W - total) / 2 + index * (CARD_W + gap);
  return { x, y: 250, w: CARD_W, h: CARD_H };
}

export function restOptionRect(index) {
  const w = 340;
  const gap = 60;
  const total = 2 * w + gap;
  return { x: (W - total) / 2 + index * (w + gap), y: 280, w, h: 170 };
}

export function relicRect(index, count) {
  const w = 300;
  const gap = 60;
  const total = count * w + (count - 1) * gap;
  return { x: (W - total) / 2 + index * (w + gap), y: 290, w, h: 180 };
}

export function skipRect() {
  return { x: W / 2 - 90, y: 500, w: 180, h: 48 };
}

export function playerPos() {
  return { x: 170, y: 330 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();

  // ------------------------------------------------------------ backdrop

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#2b1a4d');
    sky.addColorStop(0.45, '#7a3b5e');
    sky.addColorStop(0.75, '#e08a4e');
    sky.addColorStop(1, '#f7c873');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // The low sun.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(1010, 150, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 138, 0.25)';
    ctx.beginPath();
    ctx.arc(1010, 150, 80, 0, Math.PI * 2);
    ctx.fill();
    // Rooftops along the bottom.
    ctx.fillStyle = '#241533';
    for (let i = 0; i < 9; i += 1) {
      const x = i * 150 - 20;
      ctx.beginPath();
      ctx.moveTo(x, 720);
      ctx.lineTo(x, 640);
      ctx.lineTo(x + 75, 600);
      ctx.lineTo(x + 150, 640);
      ctx.lineTo(x + 150, 720);
      ctx.closePath();
      ctx.fill();
    }
    // Bamboo stalks at the edges.
    ctx.strokeStyle = '#1d2b1a';
    ctx.lineWidth = 7;
    for (const bx of [36, 62, 1224, 1250]) {
      ctx.beginPath();
      ctx.moveTo(bx, 720);
      ctx.quadraticCurveTo(bx + (bx < 640 ? 26 : -26), 480, bx + (bx < 640 ? 44 : -44), 240);
      ctx.stroke();
    }
    // Ground.
    ctx.fillStyle = '#3a2a1e';
    ctx.fillRect(0, 660, W, 60);
  }

  function panel(x, y, w, h, fill = 'rgba(20, 12, 32, 0.82)') {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 200, 115, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function hpBar(x, y, w, h, hp, maxHp, block) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    const frac = Math.max(0, hp / maxHp);
    ctx.fillStyle = hp / maxHp > 0.35 ? '#5ec96b' : '#e05252';
    if (frac > 0) {
      roundRect(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, (h - 4) / 2);
      ctx.fill();
    }
    text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 1, 'bold 15px Georgia, serif', '#fff');
    if (block > 0) {
      ctx.fillStyle = '#7fb2e8';
      ctx.beginPath();
      ctx.arc(x + w + 18, y + h / 2, 15, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `🛡${block}`, x + w + 18, y + h / 2 + 1, 'bold 13px Georgia, serif', '#10233d');
    }
  }

  // ------------------------------------------------------------ HUD

  function drawTopBar(state) {
    const run = state.run;
    ctx.fillStyle = 'rgba(16, 8, 28, 0.85)';
    ctx.fillRect(0, 0, W, 58);
    ctx.fillStyle = '#f7c873';
    ctx.fillRect(0, 58, W, 2);
    text(ctx, 'KARTU SENJA', 18, 30, 'bold 22px Georgia, serif', '#f7c873', 'left');
    if (!run) return;
    text(ctx, `Lantai ${Math.min(run.floor + 1, 6)} / 6`, 210, 30, 'bold 16px Georgia, serif', '#ffe9b8', 'left');
    text(ctx, 'HP', 330, 30, 'bold 15px Georgia, serif', '#fff', 'left');
    hpBar(365, 18, 220, 22, run.hp, run.maxHp, run.block);
    if (run.weakTurns > 0) text(ctx, `Lemah ${run.weakTurns} giliran`, 640, 30, 'bold 14px Georgia, serif', '#ff9d9d', 'left');
    // Relics owned, right side.
    let rx = W - 30;
    for (let i = run.relics.length - 1; i >= 0; i -= 1) {
      const relic = RELICS[run.relics[i]];
      text(ctx, relic.icon, rx - 16, 30, '26px serif', '#fff', 'right');
      rx -= 44;
    }
    text(ctx, `Deck ${run.deck.length} kartu`, rx - 8, 30, 'bold 15px Georgia, serif', '#ffe9b8', 'right');
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const alpha = Math.min(1, (state.banner.life - state.banner.t) * 2);
    ctx.globalAlpha = alpha;
    panel(W / 2 - 260, 70, 520, 40, 'rgba(20, 12, 32, 0.9)');
    text(ctx, state.banner.text, W / 2, 91, 'bold 16px Georgia, serif', '#ffe9b8');
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      let x = 0;
      let y = 0;
      if (f.target === 'enemy' && state.battle) {
        const r = enemyRect(f.index, state.battle.enemies.length);
        x = r.cx;
        y = r.y - 30 - f.t * 46;
      } else {
        const p = playerPos();
        x = p.x;
        y = p.y - 90 - f.t * 46;
      }
      ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
      text(ctx, f.text, x, y, 'bold 26px Georgia, serif', f.color);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------ cards

  function drawCard(card, x, y, opts = {}) {
    const { raised = false, selected = false, dimmed = false, small = false } = opts;
    const w = CARD_W;
    const h = CARD_H;
    const yy = raised ? y - 26 : y;
    const def = CARDS[card.id];
    const n = cardNumbers(card);
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.45;
    ctx.fillStyle = def.kind === 'attack' ? '#5e2a22' : '#22395e';
    roundRect(ctx, x, yy, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : card.upgraded ? '#ffd166' : 'rgba(247, 200, 115, 0.7)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    // Cost orb.
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.arc(x + 22, yy + 22, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bcd6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, String(n.cost), x + 22, yy + 23, 'bold 17px Georgia, serif', '#fff');
    // Name.
    text(ctx, card.upgraded ? `${card.name}+` : card.name, x + w / 2, yy + 52, 'bold 14px Georgia, serif', '#ffe9b8');
    // Icon art.
    text(ctx, def.icon, x + w / 2, yy + 102, '44px serif', '#fff');
    // Rules text.
    wrapText(ctx, cardText(card), x + w / 2, yy + 158, w - 18, 15, '13px Georgia, serif', '#f2e8d5');
    ctx.restore();
  }

  function drawHand(state, ui) {
    const run = state.run;
    run.hand.forEach((card, i) => {
      const r = cardRect(i, run.hand.length);
      const n = cardNumbers(card);
      const playable = run.energy >= n.cost;
      drawCard(card, r.x, r.y, {
        raised: ui.hoverCard === i,
        selected: ui.selectedHand === i,
        dimmed: !playable,
      });
    });
  }

  // ------------------------------------------------------------ enemies

  function drawEnemy(state, enemy, index, ui) {
    const def = ENEMIES[enemy.id];
    const r = enemyRect(index, state.battle.enemies.length);
    // Intent bubble above the enemy — always readable before the hit.
    panel(r.cx - 92, r.y - 62, 184, 40, 'rgba(20, 12, 32, 0.9)');
    text(ctx, intentLabel(enemy), r.cx, r.y - 41, 'bold 15px Georgia, serif', '#ffe9b8');
    // Body.
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(r.cx, r.cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, def.icon, r.cx, r.cy + 2, '56px serif', '#fff');
    // Name + HP.
    text(ctx, enemy.name, r.cx, r.y + r.h - 42, 'bold 16px Georgia, serif', '#fff');
    hpBar(r.cx - 70, r.y + r.h - 26, 140, 18, enemy.hp, enemy.maxHp, enemy.block);
    // Statuses under the bar.
    const tags = [];
    if (enemy.str > 0) tags.push(`Kuat +${enemy.str}`);
    if (enemy.weak > 0) tags.push(`Lemah ${enemy.weak}`);
    if (enemy.vuln > 0) tags.push(`Rapuh ${enemy.vuln}`);
    if (enemy.burn > 0) tags.push(`Bakar ${enemy.burn}`);
    if (enemy.poison > 0) tags.push(`Racun ${enemy.poison}`);
    if (tags.length > 0) text(ctx, tags.join(' · '), r.cx, r.y + r.h + 4, 'bold 13px Georgia, serif', '#ffd9a0');
    // Target highlight when a card is waiting for a target.
    if (ui.targeting) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.cx, r.cy, 72, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPlayer(state) {
    const run = state.run;
    const p = playerPos();
    // A young pendekar: head, headband, body, keris at the hip.
    ctx.fillStyle = '#3f6fb5';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 46, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(p.x - 24, p.y - 62, 48, 9);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x + 44, p.y + 18);
    ctx.lineTo(p.x + 62, p.y - 8);
    ctx.lineTo(p.x + 52, p.y - 12);
    ctx.lineTo(p.x + 38, p.y + 8);
    ctx.closePath();
    ctx.fill();
    text(ctx, 'Pendekar Senja', p.x, p.y + 62, 'bold 15px Georgia, serif', '#fff');
    hpBar(p.x - 70, p.y + 76, 140, 18, run.hp, run.maxHp, run.block);
  }

  function drawBattleChrome(state, ui) {
    const run = state.run;
    const battle = state.battle;
    // Energy orb, bottom left.
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.arc(74, 640, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bcd6ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, `⚡${run.energy}`, 74, 641, 'bold 20px Georgia, serif', '#fff');
    text(ctx, 'Energi', 74, 688, 'bold 13px Georgia, serif', '#ffe9b8');
    // Draw pile and discard pile counts.
    text(ctx, `🂠 Deck ${run.drawPile.length}`, 170, 632, 'bold 15px Georgia, serif', '#ffe9b8', 'left');
    text(ctx, `Buang ${run.discardPile.length}`, 170, 656, 'bold 15px Georgia, serif', '#ffe9b8', 'left');
    // End turn button.
    const b = endTurnRect();
    ctx.fillStyle = ui.hoverEnd ? '#c98a2b' : '#8a5a17';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'Akhiri Giliran ⏎', b.x + b.w / 2, b.y + b.h / 2 + 1, 'bold 17px Georgia, serif', '#fff');
    text(ctx, `(E) — Giliran ${battle.turn}`, b.x + b.w / 2, b.y + b.h + 16, 'bold 13px Georgia, serif', '#ffe9b8');
    if (state.lastError) {
      text(ctx, state.lastError, W / 2, 470, 'bold 15px Georgia, serif', '#ff9d9d');
    }
  }

  // ------------------------------------------------------------ screens

  function drawTitle(state) {
    panel(W / 2 - 380, 130, 760, 330, 'rgba(20, 12, 32, 0.88)');
    text(ctx, '🌇 KARTU SENJA 🌇', W / 2, 180, 'bold 52px Georgia, serif', '#f7c873');
    text(ctx, 'Duel Deckbuilder Kampung', W / 2, 232, 'bold 26px Georgia, serif', '#ffe9b8');
    text(ctx, 'Susun deck-mu. Baca niat musuh. Kalahkan Siluman Senja.', W / 2, 272, '18px Georgia, serif', '#f2e8d5');
    text(ctx, 'Klik kartu untuk memainkannya · E akhiri giliran · R mulai lagi · P jeda · M suara', W / 2, 312, '15px Georgia, serif', '#cbb98f');
    text(ctx, '▶  Klik atau tekan Spasi untuk mulai  ◀', W / 2, 372, 'bold 20px Georgia, serif', '#ffd166');
    if (state.best > 0) text(ctx, `Skor terbaik: ${state.best}`, W / 2, 414, 'bold 16px Georgia, serif', '#7ddc7d');
    text(ctx, '12+ kartu · 5 musuh · peta 6 lantai · 2 relic · tanpa aset, tanpa jaringan', W / 2, 640, '15px Georgia, serif', '#ffe9b8');
  }

  function drawMap(state, ui) {
    const run = state.run;
    text(ctx, 'PETA KAMPUNG — pilih ruangan berikutnya', W / 2, 100, 'bold 28px Georgia, serif', '#ffe9b8');
    text(ctx, 'Jalan senja berakhir di BOS lantai 6. Menang duel = pilih 1 kartu baru.', W / 2, 132, '16px Georgia, serif', '#f2e8d5');
    // Connecting road lines between floors.
    const floors = run.map;
    ctx.strokeStyle = 'rgba(247, 200, 115, 0.5)';
    ctx.lineWidth = 3;
    for (let f = 0; f < floors.length - 1; f += 1) {
      for (const a of floors[f]) {
        for (const b of floors[f + 1]) {
          const ra = mapNodeRect(a);
          const rb = mapNodeRect(b);
          ctx.beginPath();
          ctx.moveTo(ra.cx, ra.cy - 34);
          ctx.lineTo(rb.cx, rb.cy + 34);
          ctx.stroke();
        }
      }
    }
    for (const floor of floors) {
      for (const node of floor) {
        const r = mapNodeRect(node);
        const isCurrent = node.floor === run.floor;
        const isPast = node.floor < run.floor;
        const isChosen = run.path.includes(node.id);
        ctx.fillStyle = isChosen ? '#2f7d3a' : isCurrent ? '#8a5a17' : 'rgba(20, 12, 32, 0.85)';
        roundRect(ctx, r.x, r.y, r.w, r.h, 12);
        ctx.fill();
        ctx.strokeStyle = isCurrent ? '#ffd166' : 'rgba(247, 200, 115, 0.55)';
        ctx.lineWidth = isCurrent ? 3 : 2;
        ctx.stroke();
        if (isPast && !isChosen) ctx.globalAlpha = 0.35;
        text(ctx, NODE_LABELS[node.type], r.cx, r.cy - 8, 'bold 15px Georgia, serif', '#fff');
        text(ctx, `Lantai ${node.floor + 1}`, r.cx, r.cy + 14, '13px Georgia, serif', '#ffe9b8');
        ctx.globalAlpha = 1;
        if (ui.hoverNode === node.id && isCurrent) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14);
          ctx.stroke();
        }
      }
    }
    text(ctx, `HP ${run.hp}/${run.maxHp} · Deck ${run.deck.length} kartu · Relic: ${run.relics.map((id) => RELICS[id].name).join(', ') || 'belum ada'}`, W / 2, 668, 'bold 16px Georgia, serif', '#ffe9b8');
  }

  function drawReward(state, ui) {
    const run = state.run;
    text(ctx, '🏆 DUEL MENANG!', W / 2, 110, 'bold 34px Georgia, serif', '#ffd166');
    text(ctx, 'Pilih 1 kartu untuk deck-mu — atau lewati.', W / 2, 152, '18px Georgia, serif', '#f2e8d5');
    state.reward.choices.forEach((card, i) => {
      const r = rewardCardRect(i);
      drawCard(card, r.x, r.y, { raised: ui.hoverReward === i });
    });
    const s = skipRect();
    ctx.fillStyle = '#5a4a6b';
    roundRect(ctx, s.x, s.y, s.w, s.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#b9a8d6';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'Lewati (Esc)', s.x + s.w / 2, s.y + s.h / 2 + 1, 'bold 16px Georgia, serif', '#fff');
    text(ctx, `Deck sekarang ${run.deck.length} kartu · HP ${run.hp}/${run.maxHp}`, W / 2, 580, 'bold 16px Georgia, serif', '#ffe9b8');
  }

  function drawRest(state, ui) {
    const run = state.run;
    text(ctx, '🔥 API UNGGUN — istirahat sejenak', W / 2, 120, 'bold 30px Georgia, serif', '#ffd166');
    text(ctx, 'Pilih satu:', W / 2, 158, '18px Georgia, serif', '#f2e8d5');
    const options = [
      { title: 'Tidur Nyenyak', desc: `Pulih ${12} HP sekarang.`, icon: '😴' },
      { title: 'Berlatih Jurus', desc: 'Tingkatkan 1 kartu acak di deck.', icon: '🥋' },
    ];
    options.forEach((opt, i) => {
      const r = restOptionRect(i);
      ctx.fillStyle = ui.hoverRest === i ? '#6b4a17' : 'rgba(20, 12, 32, 0.88)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, opt.icon, r.x + r.w / 2, r.y + 52, '44px serif', '#fff');
      text(ctx, opt.title, r.x + r.w / 2, r.y + 102, 'bold 20px Georgia, serif', '#ffe9b8');
      text(ctx, opt.desc, r.x + r.w / 2, r.y + 134, '15px Georgia, serif', '#f2e8d5');
    });
    text(ctx, `HP ${run.hp}/${run.maxHp}`, W / 2, 520, 'bold 16px Georgia, serif', '#ffe9b8');
  }

  function drawTreasure(state, ui) {
    const run = state.run;
    text(ctx, '🎁 HARTA KAMPUNG — pilih 1 relic', W / 2, 120, 'bold 30px Georgia, serif', '#ffd166');
    text(ctx, 'Relic menempel selamanya selama run ini.', W / 2, 158, '18px Georgia, serif', '#f2e8d5');
    state.treasure.choices.forEach((id, i) => {
      const relic = RELICS[id];
      const r = relicRect(i, state.treasure.choices.length);
      ctx.fillStyle = ui.hoverRelic === i ? '#6b4a17' : 'rgba(20, 12, 32, 0.88)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, relic.icon, r.x + r.w / 2, r.y + 52, '44px serif', '#fff');
      text(ctx, relic.name, r.x + r.w / 2, r.y + 102, 'bold 20px Georgia, serif', '#ffe9b8');
      wrapText(ctx, relic.text, r.x + r.w / 2, r.y + 140, r.w - 30, 16, '15px Georgia, serif', '#f2e8d5');
    });
    text(ctx, `Relic dimiliki: ${run.relics.map((id) => RELICS[id].name).join(', ') || 'belum ada'}`, W / 2, 520, 'bold 16px Georgia, serif', '#ffe9b8');
  }

  function drawEnd(state, won) {
    const run = state.run;
    panel(W / 2 - 360, 150, 720, 330, 'rgba(20, 12, 32, 0.92)');
    if (won) {
      text(ctx, '🌇 SILUMAN SENJA KALAH! 🌇', W / 2, 200, 'bold 36px Georgia, serif', '#ffd166');
      text(ctx, 'Kampung kembali tenang. Pendekar Senja menang!', W / 2, 248, '20px Georgia, serif', '#f2e8d5');
    } else {
      text(ctx, '💀 KAU TUMBANG…', W / 2, 200, 'bold 36px Georgia, serif', '#ff8a7a');
      text(ctx, 'Senja menelan kampung — tapi pendekar selalu bangkit lagi.', W / 2, 248, '20px Georgia, serif', '#f2e8d5');
    }
    text(ctx, `Skor: ${state.score}   ·   Duel menang: ${run.battlesWon}   ·   Kartu dimainkan: ${run.cardsPlayed}`, W / 2, 300, 'bold 19px Georgia, serif', '#ffe9b8');
    text(ctx, `Damage diberikan: ${run.damageDealt}   ·   Deck akhir: ${run.deck.length} kartu`, W / 2, 336, '17px Georgia, serif', '#f2e8d5');
    text(ctx, `Skor terbaik: ${state.best}`, W / 2, 372, 'bold 17px Georgia, serif', '#7ddc7d');
    text(ctx, '▶  Tekan R atau klik untuk main lagi  ◀', W / 2, 428, 'bold 19px Georgia, serif', '#ffd166');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 5, 20, 0.72)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ JEDA', W / 2, H / 2 - 20, 'bold 44px Georgia, serif', '#ffe9b8');
    text(ctx, 'P untuk lanjut · M suara · R mulai lagi', W / 2, H / 2 + 30, '18px Georgia, serif', '#f2e8d5');
  }

  // ------------------------------------------------------------ main draw

  function draw(state, ui) {
    ctx.clearRect(0, 0, W, H);
    drawSky();
    drawTopBar(state);
    const screen = state.screen;
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_MAP) drawMap(state, ui);
    else if (screen === SCREEN_BATTLE) {
      const battle = state.battle;
      battle.enemies.forEach((enemy, i) => {
        if (enemy.alive) drawEnemy(state, enemy, i, ui);
        else {
          const r = enemyRect(i, battle.enemies.length);
          ctx.globalAlpha = 0.3;
          text(ctx, '💀', r.cx, r.cy, '56px serif', '#fff');
          ctx.globalAlpha = 1;
          text(ctx, `${enemy.name} kalah`, r.cx, r.y + r.h - 42, 'bold 15px Georgia, serif', '#cbb98f');
        }
      });
      drawPlayer(state);
      drawHand(state, ui);
      drawBattleChrome(state, ui);
      if (ui.selectedHand >= 0) {
        text(ctx, 'Klik musuh untuk menyerang!', W / 2, 452, 'bold 17px Georgia, serif', '#ffd166');
      }
    } else if (screen === SCREEN_REWARD) drawReward(state, ui);
    else if (screen === SCREEN_REST) drawRest(state, ui);
    else if (screen === SCREEN_TREASURE) drawTreasure(state, ui);
    else if (screen === SCREEN_VICTORY) drawEnd(state, true);
    else if (screen === SCREEN_DEFEAT) drawEnd(state, false);
    drawFloaters(state);
    drawBanner(state);
    if (state.paused && screen !== SCREEN_TITLE) drawPaused();
  }

  return { draw, fit };
}
