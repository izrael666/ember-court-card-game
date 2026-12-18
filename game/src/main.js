// main.js — Ember Court game state, input and turn flow.
// Three lanes, five-card hands, sigils that rotate each round, a Keeper who answers.
// Screens: title, table, reward draft, win, loss, plus how-to and pause overlays.

import { CARDS, CARD_BY_ID, KEEPERS, DIFFICULTIES, SIGIL_NAMES, makeInstance,
         starterDeckIds, keeperDeckIds, rewardChoices } from "./card-catalog.js";
import { planKeeperTurn, lanePower } from "./court-ai.js";
import { EmberAudio } from "./ember-audio.js";
import { VIEW, handCardRect, laneRect, END_TURN_RECT, drawTable, drawTitle,
         drawEnd, drawReward, drawOverlayPanel, drawButton, drawText } from "./table-painter.js";

const canvas = document.getElementById("court");
const ctx = canvas.getContext("2d");
const audio = new EmberAudio();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = Math.floor(VIEW.w * scale) + "px";
  canvas.style.height = Math.floor(VIEW.h * scale) + "px";
}
window.addEventListener("resize", fitCanvas); fitCanvas();

// Seeded RNG so ?seed= staged screenshots and replays are deterministic.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
let rng = mulberry32(Number(params.get("seed") || 7));
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const S = {
  screen: "title", overlay: null, difficulty: 0, difficultyName: DIFFICULTIES[0].name,
  keeper: KEEPERS[0], keeperIdx: 0, playerLife: 20, aiLife: 20, score: 0,
  best: Number(localStorage.getItem("ember-court-best") || 0),
  round: 1, ember: 3, maxEmber: 3, aiEmber: 3,
  hand: [], aiHand: [], deck: [], discard: [], aiDeck: [], aiDiscard: [],
  lanes: [], selected: null, hover: -1, hoverLane: -1, phase: "player",
  log: "Welcome to the Ember Court.", shake: 0, shakeCard: -1,
  stats: { damage: 0, played: 0, biggest: 0 },
  floaters: [], particles: [], keeperQueue: [], phaseTimer: 0, combatStep: 0,
  rewardChoices: [], campaignDone: false, bonusDeckIds: [], won: false,
  mouse: { x: -1, y: -1 }, fanCards: ["ash-phoenix", "comet-dancer", "elder-treant", "deep-warden", "nova-herald"]
    .map((id) => makeInstance(id)),
};

function freshLanes(round) {
  return [0, 1, 2].map((i) => ({
    sigil: SIGIL_NAMES[(round - 1 + i) % SIGIL_NAMES.length],
    player: [], ai: [], playerFrozen: false, aiFrozen: false, flash: 0,
  }));
}
function drawCards(side, n) {
  const deck = side === "player" ? S.deck : S.aiDeck;
  const discard = side === "player" ? S.discard : S.aiDiscard;
  const hand = side === "player" ? S.hand : S.aiHand;
  for (let i = 0; i < n && hand.length < 7; i++) {
    if (!deck.length && discard.length) { deck.push(...shuffle(discard.splice(0))); }
    if (!deck.length) break;
    hand.push(deck.pop());
    if (side === "player" && !SHOT) audio.drawCard();
  }
}

function startDuel(keeperIdx, keepScore) {
  const diff = DIFFICULTIES[S.difficulty];
  S.keeperIdx = keeperIdx; S.keeper = KEEPERS[keeperIdx];
  S.playerLife = 20; S.aiLife = S.keeper.life + diff.aiLifeBonus;
  if (!keepScore) { S.score = 0; S.bonusDeckIds = []; }
  S.round = 1; S.maxEmber = 3; S.ember = 3; S.aiEmber = 3 + diff.aiEmberBonus;
  S.deck = shuffle([...starterDeckIds(), ...S.bonusDeckIds].map(makeInstance));
  S.aiDeck = shuffle(keeperDeckIds(S.keeper.deckTier).map(makeInstance));
  S.hand = []; S.aiHand = []; S.discard = []; S.aiDiscard = [];
  S.lanes = freshLanes(1); S.selected = null; S.phase = "player";
  S.stats = { damage: 0, played: 0, biggest: 0 };
  S.floaters = []; S.particles = []; S.campaignDone = false;
  drawCards("player", 5); drawCards("ai", 5);
  S.screen = "table"; S.overlay = null;
  S.log = `${S.keeper.name}: “${S.keeper.taunt}”  Play a card, then end your turn.`;
  audio.ensure(); audio.startMusic();
}

// ---- playing cards -------------------------------------------------------
function burnAmount(card) { return card.id === "starfall" ? 5 : 2; }
function healAmount(card) { return card.id === "rain-prayer" ? 4 : 3; }

function applyEffect(side, inst, laneIdx) {
  const card = inst.card, foe = side === "player" ? "ai" : "player";
  const lane = S.lanes[laneIdx];
  const who = side === "player" ? "You" : S.keeper.name.split(" ")[0];
  if (card.effect === "draw") { drawCards(side, 1); S.log = `${who} played ${card.name} and drew a card.`; }
  else if (card.effect === "burn") {
    const amt = burnAmount(card);
    if (foe === "ai") { S.aiLife -= amt; S.score += amt * 10; S.stats.damage += amt; }
    else S.playerLife -= amt;
    addFloater(foe === "ai" ? 392 : 93, foe === "ai" ? 34 : 238, `-${amt}`, "#ff8a5c", 34);
    S.log = `${card.name} burns ${foe === "ai" ? "the Keeper" : "you"} for ${amt}!`;
    audio.spell(); if (foe === "player") audio.hurt();
  } else if (card.effect === "heal") {
    const amt = healAmount(card);
    if (side === "player") S.playerLife = Math.min(30, S.playerLife + amt);
    else S.aiLife = Math.min(34, S.aiLife + amt);
    addFloater(side === "player" ? 93 : 392, side === "player" ? 238 : 34, `+${amt}`, "#8fe08a", 30);
    S.log = `${card.name} restores ${amt} life.`; audio.heal();
  } else if (card.effect === "freeze") {
    if (foe === "ai") lane.aiFrozen = true; else lane.playerFrozen = true;
    S.log = `${card.name} freezes the ${["Hearth", "Garden", "Spire"][laneIdx]} lane — power halved!`;
    audio.freeze();
  } else if (card.effect === "rally") {
    const targets = card.kind === "spell" ? [laneIdx - 1, laneIdx, laneIdx + 1] : [laneIdx - 1, laneIdx + 1];
    for (const j of targets) if (S.lanes[j]) for (const u of S.lanes[j][side]) u.bonus += 1;
    S.log = `${card.name} rallies the neighbouring lanes (+1 power).`;
    audio.spell();
  } else if (card.effect === "shield") S.log = `${card.name} stands guard — shield blocks 2 lane damage.`;
  else if (card.effect === "surge" && card.sigil === lane.sigil) S.log = `${card.name} surges on its ${card.sigil} lane (+2)!`;
  else S.log = `${who} played ${card.name} to the ${["Hearth", "Garden", "Spire"][laneIdx]}.`;
  burst(laneRect(laneIdx).x + 146, side === "player" ? 430 : 150, "#ffb27a", 14);
}

function tryPlayPlayer(handIdx, laneIdx) {
  if (S.phase !== "player" || S.screen !== "table") return false;
  const inst = S.hand[handIdx]; if (!inst) return false;
  const card = inst.card;
  const refuse = (why) => { S.log = why; S.shakeCard = handIdx; setTimeout(() => S.shakeCard = -1, 350); audio.illegal(); return false; };
  if (card.cost > S.ember) return refuse(`${card.name} costs ${card.cost} ember — you have ${S.ember}.`);
  if (card.kind === "creature" && S.lanes[laneIdx].player.length >= 2)
    return refuse(`The ${["Hearth", "Garden", "Spire"][laneIdx]} lane is full (2 creatures). Pick another lane.`);
  S.ember -= card.cost;
  S.hand.splice(handIdx, 1); S.selected = null; S.stats.played++; S.score += 2;
  if (card.kind === "creature") S.lanes[laneIdx].player.push(inst); else S.discard.push(inst);
  audio.playCard();
  applyEffect("player", inst, laneIdx);
  checkEnd();
  return true;
}

function playKeeperCard(uid, laneIdx) {
  const idx = S.aiHand.findIndex((i) => i.uid === uid);
  if (idx < 0) return;
  const inst = S.aiHand.splice(idx, 1)[0];
  S.aiEmber -= inst.card.cost;
  if (inst.card.kind === "creature") S.lanes[laneIdx].ai.push(inst); else S.aiDiscard.push(inst);
  audio.playCard();
  applyEffect("ai", inst, laneIdx);
}

// ---- turn flow -----------------------------------------------------------
function endPlayerTurn() {
  if (S.phase !== "player" || S.screen !== "table") return;
  S.selected = null; S.phase = "keeper";
  S.keeperQueue = planKeeperTurn(S, rng, DIFFICULTIES[S.difficulty].aiSmart);
  S.phaseTimer = 0.55;
  S.log = S.keeperQueue.length ? `${S.keeper.name} answers…` : `${S.keeper.name} holds their cards.`;
}

function resolveCombatLane(i) {
  const lane = S.lanes[i]; lane.flash = 1;
  const ap = lanePower(lane.ai, lane.sigil, lane.aiFrozen);
  const pp = lanePower(lane.player, lane.sigil, lane.playerFrozen);
  S.stats.biggest = Math.max(S.stats.biggest, pp);
  const r = laneRect(i), cx = r.x + r.w / 2;
  audio.clash(Math.abs(pp - ap) >= 4);
  burst(cx, r.y + 211, pp >= ap ? "#ffd65c" : "#ff8a7a", 22);
  if (pp > ap) {
    let dmg = pp - ap;
    if (lane.ai.some((u) => u.card.effect === "shield")) dmg = Math.max(0, dmg - 2);
    S.aiLife -= dmg; S.score += 25 + dmg * 10; S.stats.damage += dmg;
    addFloater(cx, r.y + 170, dmg ? `-${dmg} Keeper` : "Blocked!", "#ffd65c", 30);
    S.log = `${["Hearth", "Garden", "Spire"][i]}: your ${pp} beats ${ap} — Keeper takes ${dmg}.`;
  } else if (ap > pp) {
    let dmg = ap - pp;
    if (lane.player.some((u) => u.card.effect === "shield")) dmg = Math.max(0, dmg - 2);
    S.playerLife -= dmg; S.shake = 1;
    addFloater(cx, r.y + 258, dmg ? `-${dmg} You` : "Blocked!", "#ff8a7a", 30);
    S.log = `${["Hearth", "Garden", "Spire"][i]}: Keeper's ${ap} beats your ${pp} — you take ${dmg}.`;
    if (dmg) audio.hurt();
  } else {
    S.score += 5;
    addFloater(cx, r.y + 211, "Held!", "#c9b8e8", 26);
    S.log = `${["Hearth", "Garden", "Spire"][i]} holds at ${pp} vs ${ap}.`;
  }
}

function nextRound() {
  if (checkEnd()) return;
  if (S.round >= 10) { finishByLife(); return; }
  S.round++;
  S.maxEmber = Math.min(8, S.maxEmber + 1);
  S.ember = S.maxEmber;
  S.aiEmber = S.maxEmber + DIFFICULTIES[S.difficulty].aiEmberBonus;
  // creatures stay, but sigils rotate and freezes thaw
  const sigils = freshLanes(S.round).map((l) => l.sigil);
  S.lanes.forEach((lane, i) => { lane.sigil = sigils[i]; lane.playerFrozen = false; lane.aiFrozen = false; });
  drawCards("player", Math.max(0, 5 - S.hand.length));
  drawCards("ai", Math.max(0, 5 - S.aiHand.length));
  S.phase = "player";
  S.log = `Round ${S.round}: sigils rotate — ${sigils.join(", ")}. Ember refilled to ${S.ember}.`;
}

function finishByLife() {
  if (S.playerLife !== S.aiLife) endDuel(S.playerLife > S.aiLife);
  else endDuel(S.score >= 150);
}
function checkEnd() {
  if (S.screen !== "table") return true;
  if (S.aiLife <= 0) { endDuel(true); return true; }
  if (S.playerLife <= 0) { endDuel(false); return true; }
  return false;
}
function endDuel(won) {
  S.won = won; S.phase = "over";
  if (won) S.score += 200 + Math.max(0, S.playerLife) * 20 + (10 - S.round) * 15;
  if (S.score > S.best) { S.best = S.score; localStorage.setItem("ember-court-best", String(S.best)); }
  S.screen = won ? "win" : "loss";
  if (won) { audio.win(); burst(640, 300, "#ffd65c", 70); } else audio.lose();
}

// ---- buttons -------------------------------------------------------------
function buttons() {
  if (S.overlay === "how") return [{ id: "close", label: "Back", x: 540, y: 628, w: 200, h: 52 }];
  if (S.overlay === "pause") return [
    { id: "resume", label: "Resume", x: 520, y: 330, w: 240, h: 56 },
    { id: "how", label: "How to Play", x: 520, y: 402, w: 240, h: 56 },
    { id: "title", label: "Quit to Title", x: 520, y: 474, w: 240, h: 56 }];
  if (S.screen === "title") return [
    { id: "start", label: "Start Duel", x: 500, y: 288, w: 280, h: 60, size: 24 },
    { id: "how", label: "How to Play", x: 500, y: 362, w: 280, h: 52 },
    { id: "diff", label: `Difficulty: ${S.difficultyName}`, x: 500, y: 652, w: 280, h: 46, size: 17 }];
  if (S.screen === "table") return [{ id: "end", label: "End Turn ⏎", ...END_TURN_RECT,
    disabled: S.phase !== "player", size: 19 }];
  if (S.screen === "win") return winButtons();
  if (S.screen === "loss") return [
    { id: "retry", label: "Retry Duel", x: 430, y: 540, w: 200, h: 58 },
    { id: "title", label: "Title", x: 650, y: 540, w: 200, h: 58 }];
  return [];
}
function winButtons() {
  if (S.keeperIdx < KEEPERS.length - 1 && !S.campaignDone) return [
    { id: "reward", label: "Claim Reward Card", x: 390, y: 540, w: 260, h: 58, size: 19 },
    { id: "title", label: "Title", x: 670, y: 540, w: 180, h: 58 }];
  return [
    { id: "again", label: "Play Again", x: 430, y: 540, w: 200, h: 58 },
    { id: "title", label: "Title", x: 650, y: 540, w: 200, h: 58 }];
}
function pressButton(id) {
  audio.ensure(); audio.select();
  if (id === "start") startDuel(0, false);
  else if (id === "how") S.overlay = "how";
  else if (id === "close") S.overlay = null;
  else if (id === "resume") S.overlay = null;
  else if (id === "diff") {
    S.difficulty = (S.difficulty + 1) % DIFFICULTIES.length;
    S.difficultyName = DIFFICULTIES[S.difficulty].name;
  } else if (id === "end") endPlayerTurn();
  else if (id === "reward") openRewardDraft();
  else if (id === "retry") startDuel(S.keeperIdx, true);
  else if (id === "again") startDuel(0, false);
  else if (id === "title") { S.screen = "title"; S.overlay = null; }
}

// ---- input ---------------------------------------------------------------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * VIEW.w / r.width, y: (e.clientY - r.top) * VIEW.h / r.height };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
canvas.addEventListener("mousemove", (e) => {
  S.mouse = toGame(e);
  S.hover = -1; S.hoverLane = -1;
  if (S.screen === "table" && !S.overlay) {
    S.hand.forEach((_, i) => { if (inRect(S.mouse, handCardRect(i, S.hand.length, 0))) S.hover = i; });
    for (let i = 0; i < 3; i++) if (inRect(S.mouse, laneRect(i))) S.hoverLane = i;
  }
  if (S.screen === "reward") S.rewardChoices.forEach((_, i) => {
    if (inRect(S.mouse, { x: 640 + (i - 1) * 250 - 90, y: 190, w: 180, h: 248 })) S.hover = i;
  });
});
canvas.addEventListener("click", (e) => {
  audio.ensure();
  const p = toGame(e);
  for (const b of buttons()) if (!b.disabled && inRect(p, b)) { pressButton(b.id); return; }
  if (S.overlay) return;
  if (S.screen === "reward") { pickReward(S.hover); return; }
  if (S.screen !== "table" || S.phase !== "player") return;
  for (let i = 0; i < S.hand.length; i++)
    if (inRect(p, handCardRect(i, S.hand.length, 0))) {
      S.selected = S.selected === i ? null : i; audio.select();
      if (S.selected !== null) S.log = `${S.hand[i].card.name} selected — click a lane (Q/W/E). Cost ${S.hand[i].card.cost} ember.`;
      return;
    }
  for (let i = 0; i < 3; i++)
    if (inRect(p, laneRect(i)) && S.selected !== null) { tryPlayPlayer(S.selected, i); return; }
});
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "m") { audio.ensure(); S.log = audio.toggleMute() ? "Sound muted (M)." : "Sound on (M)."; return; }
  if (key === "escape" || key === "p") {
    if (S.screen === "table") S.overlay = S.overlay === "pause" ? null : "pause";
    else if (S.overlay) S.overlay = null;
    return;
  }
  if (S.overlay) { if (key === "enter") S.overlay = null; return; }
  if (S.screen === "title" && key === "enter") { startDuel(0, false); return; }
  if (S.screen === "reward" && ["1", "2", "3"].includes(key)) { pickReward(Number(key) - 1); return; }
  if ((S.screen === "win" || S.screen === "loss") && key === "enter") {
    pressButton(S.screen === "win" ? "again" : "retry"); return;
  }
  if (S.screen !== "table" || S.phase !== "player") return;
  if (key >= "1" && key <= "7") {
    const i = Number(key) - 1;
    if (S.hand[i]) { S.selected = i; audio.select(); S.log = `${S.hand[i].card.name} selected — press Q, W or E for a lane.`; }
  }
  const laneKeys = { q: 0, w: 1, e: 2 };
  if (key in laneKeys && S.selected !== null) tryPlayPlayer(S.selected, laneKeys[key]);
  if (key === "enter") endPlayerTurn();
});

// ---- staged screenshots ----------------------------------------------------
function stageShot(kind) {
  rng = mulberry32(Number(params.get("seed") || 7));
  startDuel(1, false);
  S.best = Math.max(S.best, 640);
  if (kind === "title") { S.screen = "title"; return; }
  // a rich mid-game table: round 4, creatures both sides, full hand
  S.round = 4; S.maxEmber = 6; S.ember = 5; S.aiEmber = 6;
  S.playerLife = 14; S.aiLife = 11; S.score = 385;
  S.lanes = freshLanes(4); // Garden=Star? sigils rotate: Thorn, Star, Flame
  const put = (lane, side, id, bonus = 0) => { const u = makeInstance(id); u.bonus = bonus; S.lanes[lane][side].push(u); };
  put(0, "player", "comet-dancer"); put(0, "player", "hearth-guard");
  put(0, "ai", "ember-archer");
  put(1, "player", "briar-fox"); put(1, "ai", "mist-heron"); put(1, "ai", "brook-knight");
  put(2, "player", "forge-brute", 1); put(2, "ai", "oak-sentinel");
  S.hand = ["ash-phoenix", "tide-sprite", "frost-seal", "star-oracle", "kindle"].map(makeInstance);
  S.aiHand = ["cinder-imp", "kindle", "brook-knight", "rain-prayer"].map(makeInstance);
  S.discard = S.deck.splice(0, 6); S.deck = S.deck.slice(0, 17);
  S.aiDiscard = S.aiDeck.splice(0, 5); S.aiDeck = S.aiDeck.slice(0, 19);
  S.selected = 3; S.hover = 3; S.hoverLane = 1;
  S.log = "Star Oracle selected — click a lane (Q/W/E). Sigil match: +1 power.";
  S.stats = { damage: 9, played: 7, biggest: 8 };
  if (kind === "win" || kind === "loss") {
    S.playerLife = kind === "win" ? 14 : 0; S.aiLife = kind === "win" ? 0 : 9;
    S.score = kind === "win" ? 865 : 340; S.round = 6; S.won = kind === "win";
    S.screen = kind; S.phase = "over";
  }
}
// ---- campaign: five Keepers, a reward draft after each victory -------------
// Winning opens a draft of three rare-or-better cards; the chosen card joins
// your deck (bonusDeckIds) and the next Keeper steps up with more life and a
// stronger deck. Beating the Mother of Embers ends the campaign as champion.
function openRewardDraft() {
  S.rewardChoices = rewardChoices(rng);
  S.hover = -1;
  S.screen = "reward";
  audio.spell();
}
function pickReward(i) {
  if (S.screen !== "reward" || !S.rewardChoices[i]) return;
  const card = S.rewardChoices[i];
  S.bonusDeckIds.push(card.id);
  S.score += 50;
  const next = S.keeperIdx + 1;
  audio.heal();
  startDuel(next, true);
  S.log = `${card.name} joins your deck. ${S.keeper.name} awaits: “${S.keeper.taunt}”`;
}
// Champion flag is set when the final Keeper falls, so the win screen and its
// buttons switch from "Claim Reward" to the champion wording.
const baseEndDuel = endDuel;
endDuel = function (won) {
  baseEndDuel(won);
  if (won && S.keeperIdx === KEEPERS.length - 1) S.campaignDone = true;
};

// ---- effects: ember bursts and floating numbers ----------------------------
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = 40 + rng() * 190;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      r: 1.6 + rng() * 3.2, color, age: 0, life: 0.55 + rng() * 0.75 });
  }
  if (S.particles.length > 420) S.particles.splice(0, S.particles.length - 420);
}
function addFloater(x, y, text, color, size) {
  S.floaters.push({ x, y, text, color, size, age: 0 });
}
function updateFx(dt) {
  for (const p of S.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt; p.vx *= (1 - dt * 1.6); // embers drift up, then settle
  }
  S.particles = S.particles.filter((p) => p.age < p.life);
  for (const f of S.floaters) f.age += dt;
  S.floaters = S.floaters.filter((f) => f.age < 1.45);
}

// ---- main loop -------------------------------------------------------------
let last = performance.now(), clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) { clock += dt; update(dt); }
  render(SHOT ? 2.6 : clock);
  requestAnimationFrame(frame);
}
function update(dt) {
  if (S.overlay) return;
  S.shake = Math.max(0, S.shake - dt * 2.2);
  for (const lane of S.lanes) lane.flash = Math.max(0, lane.flash - dt * 1.6);
  updateFx(dt);
  if (S.screen !== "table") return;
  if (S.phase === "keeper") {
    S.phaseTimer -= dt;
    if (S.phaseTimer <= 0) {
      const next = S.keeperQueue.shift();
      if (next) { playKeeperCard(next.uid, next.lane); S.phaseTimer = 0.7; if (checkEnd()) return; }
      else { S.phase = "combat"; S.combatStep = 0; S.phaseTimer = 0.45; S.log = "Lanes clash!"; }
    }
  } else if (S.phase === "combat") {
    S.phaseTimer -= dt;
    if (S.phaseTimer <= 0) {
      if (S.combatStep < 3) { resolveCombatLane(S.combatStep++); S.phaseTimer = 0.85; if (checkEnd()) return; }
      else nextRound();
    }
  }
}
function render(t) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (S.screen === "title") drawTitle(ctx, S, t);
  else if (S.screen === "table") drawTable(ctx, S, t);
  else if (S.screen === "reward") drawReward(ctx, S, t);
  else drawEnd(ctx, S, t, S.screen === "win");
  for (const b of buttons()) drawButton(ctx, b, inRect(S.mouse, b));
  if (S.overlay === "how") drawOverlayPanel(ctx, "How to Play", [
    "You duel a Keeper across three lanes: Hearth, Garden, Spire.",
    "Each lane bears a sigil — Flame, Tide, Thorn or Star — rotating every round.",
    "Click a card (or keys 1–5), then click a lane (or Q / W / E) to play it.",
    "Cards cost ember. Ember refills and grows each round, up to 8.",
    "Creatures stay in their lane (max 2 per side). Spells resolve at once.",
    "End your turn (Enter): the Keeper plays, then every lane clashes.",
    "Higher lane power deals the difference to the loser's life total.",
    "Matching a lane's sigil adds +1 power; Surge cards gain +2 more.",
    "Shield blocks 2 damage. Freeze halves a lane. Rally buffs neighbours.",
    "Reduce the Keeper to 0 life — or lead after 10 rounds — to win.",
    "Beat all five Keepers, drafting a reward card after each victory.",
    "Esc / P pauses · M mutes · Best score is kept on this device.",
  ]);
  if (S.overlay === "pause") {
    drawOverlayPanel(ctx, "Paused", ["The embers wait for you.", `Round ${S.round} · Life ${S.playerLife} vs ${S.aiLife} · Score ${S.score}`]);
    for (const b of buttons()) drawButton(ctx, b, inRect(S.mouse, b));
  }
  if (audio.muted) drawText(ctx, "MUTED (M)", 1228, 700, 12, "#9d8fc0", "right");
}
if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
