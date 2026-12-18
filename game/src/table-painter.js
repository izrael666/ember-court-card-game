// table-painter.js — every pixel of the Ember Court, drawn in code on one canvas.
// Cards, lane sigils, Keeper portraits, title / table / win / loss screens, particles.

import { SIGILS, LANES, RARITIES } from "./card-catalog.js";
import { lanePower } from "./court-ai.js";

export const VIEW = { w: 1280, h: 720 };
export const HAND_Y = 502, HAND_W = 148, HAND_H = 204;
export function handCardRect(i, n, lift = 0) {
  const gap = 10, total = n * HAND_W + (n - 1) * gap;
  return { x: (VIEW.w - total) / 2 + i * (HAND_W + gap), y: HAND_Y - lift, w: HAND_W, h: HAND_H };
}
export function laneRect(i) { return { x: 188 + i * 310, y: 70, w: 292, h: 398 }; }
export const END_TURN_RECT = { x: 1112, y: 300, w: 152, h: 62 };

const FONT = "'Trebuchet MS','Segoe UI',Verdana,sans-serif";
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = "center", weight = "bold") {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = null) {
  ctx.font = `${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const words = s.split(" "); const lines = []; let line = "";
  for (const wd of words) { const t = line ? line + " " + wd : wd; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t; }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * (lh || size + 4)));
  return lines.length;
}

export function drawSigil(ctx, name, x, y, r) {
  const s = SIGILS[name];
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = s.dark; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = s.color; ctx.stroke();
  ctx.fillStyle = s.color; ctx.strokeStyle = s.color;
  if (s.glyph === "flame") {
    ctx.beginPath(); ctx.moveTo(0, -r * 0.72);
    ctx.bezierCurveTo(r * 0.55, -r * 0.1, r * 0.5, r * 0.45, 0, r * 0.66);
    ctx.bezierCurveTo(-r * 0.5, r * 0.45, -r * 0.55, -r * 0.1, 0, -r * 0.72); ctx.fill();
    ctx.fillStyle = "#ffe3b3"; ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (s.glyph === "wave") {
    ctx.lineWidth = r * 0.22; ctx.lineCap = "round";
    for (const dy of [-0.32, 0.05, 0.42]) {
      ctx.beginPath(); ctx.moveTo(-r * 0.62, r * dy);
      ctx.quadraticCurveTo(-r * 0.2, r * (dy - 0.34), r * 0.18, r * dy);
      ctx.quadraticCurveTo(r * 0.42, r * (dy + 0.2), r * 0.62, r * dy); ctx.stroke();
    }
  } else if (s.glyph === "thorn") {
    ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(r * 0.34, r * 0.3); ctx.lineTo(r * 0.08, r * 0.3);
    ctx.lineTo(r * 0.08, r * 0.72); ctx.lineTo(-r * 0.08, r * 0.72); ctx.lineTo(-r * 0.08, r * 0.3);
    ctx.lineTo(-r * 0.34, r * 0.3); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.34 : r * 0.74;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Small vector portrait per card motif: silhouette shapes over a sigil-glow backdrop.
export function drawPortrait(ctx, motif, sigil, x, y, w, h) {
  const s = SIGILS[sigil];
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, s.dark); g.addColorStop(1, "#14101e");
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
  const cx = x + w / 2, cy = y + h * 0.58, u = Math.min(w, h) / 100;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.62);
  glow.addColorStop(0, s.color + "aa"); glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow; ctx.fillRect(x, y, w, h);
  // pale moon behind the figure, tinted by sigil
  ctx.beginPath(); ctx.arc(cx, cy - 14 * u, 30 * u, 0, Math.PI * 2);
  ctx.fillStyle = s.color + "33"; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = s.color + "77"; ctx.stroke();
  const bodyTint = { Flame: "#40200f", Tide: "#123544", Thorn: "#1e3d22", Star: "#3d3410" }[sigil];
  ctx.fillStyle = bodyTint; ctx.strokeStyle = bodyTint;
  const winged = ["moth", "phoenix", "herald", "dancer", "sprite", "heron"].includes(motif);
  const horned = ["imp", "brute", "leviathan", "warden", "guard", "knight"].includes(motif);
  const leafy = ["sprout", "oak", "treant", "matriarch", "fox", "overgrow"].includes(motif);
  if (winged) for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx, cy - 6 * u);
    ctx.quadraticCurveTo(cx + d * 46 * u, cy - 42 * u, cx + d * 40 * u, cy + 8 * u);
    ctx.quadraticCurveTo(cx + d * 20 * u, cy + 2 * u, cx, cy + 14 * u); ctx.fill();
  }
  if (leafy) for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(cx + i * 15 * u, cy - 34 * u + Math.abs(i) * 5 * u, 11 * u, 20 * u, i * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  // body + head
  ctx.beginPath(); ctx.ellipse(cx, cy + 26 * u, 20 * u, 26 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy - 12 * u, 15 * u, 0, Math.PI * 2); ctx.fill();
  if (horned) for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + d * 10 * u, cy - 22 * u);
    ctx.quadraticCurveTo(cx + d * 30 * u, cy - 44 * u, cx + d * 24 * u, cy - 12 * u);
    ctx.quadraticCurveTo(cx + d * 16 * u, cy - 18 * u, cx + d * 8 * u, cy - 14 * u); ctx.fill();
  }
  if (motif === "fox" || motif === "imp") for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + d * 12 * u, cy - 20 * u); ctx.lineTo(cx + d * 20 * u, cy - 42 * u); ctx.lineTo(cx + d * 2 * u, cy - 26 * u); ctx.fill();
  }
  if (["archer", "oracle", "herald", "kindle", "starfall", "frost", "rain"].includes(motif)) {
    ctx.strokeStyle = s.color; ctx.lineWidth = 3 * u; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx + 24 * u, cy + 34 * u); ctx.lineTo(cx + 34 * u, cy - 34 * u); ctx.stroke();
    drawSigil(ctx, sigil, cx + 35 * u, cy - 40 * u, 11 * u);
  }
  // eyes and a glowing chest emblem in the card's sigil
  ctx.fillStyle = s.color;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + d * 5.5 * u, cy - 13 * u, 2.1 * u, 0, Math.PI * 2); ctx.fill(); }
  drawSigil(ctx, sigil, cx, cy + 24 * u, 8 * u);
  ctx.restore();
}

export function drawCard(ctx, inst, x, y, w, h, opts = {}) {
  const c = inst.card, rar = RARITIES[c.rarity], sig = SIGILS[c.sigil];
  ctx.save();
  if (opts.shake) x += opts.shake;
  ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = opts.lift ? 22 : 10; ctx.shadowOffsetY = opts.lift ? 12 : 5;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "#2c2140"); g.addColorStop(1, "#1a1428");
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? "#ffe28a" : rar.frame; rr(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = sig.color + "88"; rr(ctx, x + 5, y + 5, w - 10, h - 10, 9); ctx.stroke();
  // name, shrunk to fit between the cost and power badges
  let nameSize = w > 130 ? 16 : 13.5;
  ctx.font = `bold ${nameSize}px ${FONT}`;
  const nameRoom = c.kind === "spell" ? w - 96 : w - 68;
  while (ctx.measureText(c.name).width > nameRoom && nameSize > 9) {
    nameSize -= 0.5; ctx.font = `bold ${nameSize}px ${FONT}`;
  }
  text(ctx, c.name, x + w / 2, y + 17, nameSize, "#fff3d6");
  // portrait
  const pw = w - 20, ph = h * 0.42;
  drawPortrait(ctx, c.motif, c.sigil, x + 10, y + 28, pw, ph);
  // cost gem (top-left) + power badge (top-right)
  ctx.beginPath(); ctx.arc(x + 17, y + 17, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#ff7a3c"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#ffd9a8"; ctx.stroke();
  text(ctx, String(c.cost), x + 17, y + 18, 17, "#fff");
  if (c.kind === "creature") {
    const shown = c.power + (inst.bonus || 0);
    ctx.beginPath(); ctx.arc(x + w - 17, y + 17, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#3b2d5e"; ctx.fill(); ctx.strokeStyle = "#cdb8ff"; ctx.stroke();
    text(ctx, String(shown), x + w - 17, y + 18, 17, "#ffe28a");
  } else text(ctx, "SPELL", x + w - 26, y + 17, 10, "#ffd65c");
  // sigil + rarity line
  drawSigil(ctx, c.sigil, x + 20, y + 40 + ph, 10);
  text(ctx, `${c.sigil} · ${rar.label}`, x + 36, y + 40 + ph, 12.5, sig.color, "left");
  if (c.kind === "creature" && w > 130) drawSigil(ctx, c.sigil, x + w - 20, y + 40 + ph, 9);
  // effect text
  wrap(ctx, c.text, x + w / 2, y + 56 + ph, w - 16, w > 130 ? 13 : 11, "#e8ddc8");
  if (opts.dim) { ctx.fillStyle = "rgba(10,8,20,.55)"; rr(ctx, x, y, w, h, 12); ctx.fill(); }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "#4a2438"); g.addColorStop(1, "#241430");
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2.5; ctx.strokeStyle = "#c9a35c"; rr(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = "#c9a35c66"; rr(ctx, x + 6, y + 6, w - 12, h - 12, 7); ctx.stroke();
  drawSigil(ctx, "Flame", x + w / 2, y + h / 2, Math.min(w, h) * 0.3);
  ctx.restore();
}

export function drawButton(ctx, b, hover) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (b.disabled) { g.addColorStop(0, "#3a3548"); g.addColorStop(1, "#2a2638"); }
  else if (hover) { g.addColorStop(0, "#ff9a55"); g.addColorStop(1, "#e05a28"); }
  else { g.addColorStop(0, "#d96a33"); g.addColorStop(1, "#a63f1a"); }
  ctx.fillStyle = g; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = b.disabled ? "#55506a" : "#ffd9a8"; rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 20, b.disabled ? "#8b86a0" : "#fff7e8");
  ctx.restore();
}

export function drawBackdrop(ctx, t, warm = 1) {
  const g = ctx.createRadialGradient(640, 300, 80, 640, 380, 820);
  g.addColorStop(0, warm ? "#3d2340" : "#232040"); g.addColorStop(0.55, "#211631"); g.addColorStop(1, "#100b1c");
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // court arches
  ctx.strokeStyle = "rgba(255,190,120,.10)"; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const x = 90 + i * 275;
    ctx.beginPath(); ctx.moveTo(x, 720); ctx.lineTo(x, 190);
    ctx.quadraticCurveTo(x + 105, 40, x + 210, 190); ctx.lineTo(x + 210, 720); ctx.stroke();
  }
  // rising embers (deterministic from t)
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const px = (seed * 7.3) % 1280 + Math.sin(t * 0.7 + seed) * 16;
    const py = 720 - ((seed * 3.1 + t * (26 + (i % 5) * 9)) % 760);
    const r = 1.4 + (i % 3);
    ctx.fillStyle = `rgba(255,${150 + (i % 4) * 22},70,${0.25 + 0.3 * Math.abs(Math.sin(t + seed))})`;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
}

function lifeBadge(ctx, x, y, life, label, color) {
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2);
  ctx.fillStyle = "#1d1530"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  text(ctx, String(life), x, y - 3, 26, "#fff3d6");
  text(ctx, label, x, y + 16, 9, color);
}

export function drawTable(ctx, s, t) {
  drawBackdrop(ctx, t);
  const shakeX = s.shake > 0 ? Math.sin(t * 90) * 5 * s.shake : 0;
  ctx.save(); ctx.translate(shakeX, 0);
  // header: keeper + opponent hand backs + round/score
  const k = s.keeper;
  drawPortrait(ctx, k.motif, "Flame", 16, 8, 54, 54);
  text(ctx, k.name, 80, 24, 19, "#ffe9c4", "left");
  text(ctx, k.title, 80, 46, 12.5, "#c9b8e8", "left", "normal");
  lifeBadge(ctx, 392, 34, s.aiLife, "KEEPER", "#ff8a5c");
  for (let i = 0; i < Math.min(s.aiHand.length, 7); i++)
    drawCardBack(ctx, 452 + i * 52, 6, 44, 58);
  text(ctx, `Keeper hand ×${s.aiHand.length}`, 772, 34, 14, "#c9b8e8", "center", "normal");
  rr(ctx, 872, 8, 392, 52, 12); ctx.fillStyle = "rgba(20,14,36,.82)"; ctx.fill();
  ctx.strokeStyle = "#6a548f"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `ROUND ${s.round} / 10`, 962, 34, 19, "#ffe28a");
  text(ctx, `SCORE ${s.score}`, 1112, 34, 19, "#8fe08a");
  text(ctx, `Best ${s.best}`, 1218, 34, 13, "#c9b8e8");

  // lanes
  s.lanes.forEach((lane, i) => {
    const r = laneRect(i), meta = LANES[i], sig = SIGILS[lane.sigil];
    const targeted = s.selected !== null && s.phase === "player";
    rr(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.fillStyle = meta.tint + "e6"; ctx.fill();
    ctx.lineWidth = targeted && s.hoverLane === i ? 4 : 2;
    ctx.strokeStyle = targeted ? (s.hoverLane === i ? "#ffe28a" : sig.color) : meta.accent + "77"; ctx.stroke();
    if (lane.flash > 0) { ctx.fillStyle = `rgba(255,220,140,${lane.flash * 0.35})`; rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill(); }
    drawSigil(ctx, lane.sigil, r.x + 34, r.y + 28, 19);
    text(ctx, `${meta.name} · ${lane.sigil}`, r.x + 62, r.y + 28, 19, "#fff3d6", "left");
    text(ctx, ["Q", "W", "E"][i], r.x + r.w - 22, r.y + 28, 13, "#9d8fc0");
    // unit slots: keeper row, clash line, player row
    const slot = (side, idx) => ({ x: r.x + 18 + idx * 140, y: side === "ai" ? r.y + 54 : r.y + 222, w: 128, h: 150 });
    for (const side of ["ai", "player"]) {
      for (let idx = 0; idx < 2; idx++) {
        const u = lane[side][idx], b = slot(side, idx);
        if (u) drawCard(ctx, u, b.x, b.y, b.w, b.h, {});
        else {
          ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(230,215,255,.28)";
          rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke(); ctx.setLineDash([]);
          text(ctx, side === "ai" ? "Keeper slot" : "Your slot", b.x + b.w / 2, b.y + b.h / 2, 12, "rgba(230,215,255,.4)", "center", "normal");
        }
      }
    }
    const ap = lanePower(lane.ai, lane.sigil, lane.aiFrozen);
    const pp = lanePower(lane.player, lane.sigil, lane.playerFrozen);
    const cy = r.y + 211;
    ctx.beginPath(); ctx.moveTo(r.x + 14, cy); ctx.lineTo(r.x + r.w - 14, cy);
    ctx.strokeStyle = "rgba(255,220,160,.35)"; ctx.lineWidth = 2; ctx.stroke();
    const badge = (x, v, win, frozen) => {
      ctx.beginPath(); ctx.arc(x, cy, 21, 0, Math.PI * 2);
      ctx.fillStyle = win ? "#7a4a12" : "#241a3d"; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = frozen ? "#9fe8ff" : win ? "#ffd65c" : "#6a548f"; ctx.stroke();
      text(ctx, String(v), x, cy + 1, 20, win ? "#ffe28a" : "#d8cdf2");
      if (frozen) text(ctx, "FROZEN", x, cy - 32, 10, "#9fe8ff");
    };
    badge(r.x + 62, ap, ap > pp, lane.aiFrozen);
    text(ctx, "VS", r.x + r.w / 2, cy, 14, "#c9b8e8");
    badge(r.x + r.w - 62, pp, pp > ap, lane.playerFrozen);
  });

  // left rail: player status
  rr(ctx, 14, 84, 158, 384, 16); ctx.fillStyle = "rgba(20,14,36,.85)"; ctx.fill();
  ctx.strokeStyle = "#6a548f"; ctx.lineWidth = 1.5; ctx.stroke();
  drawPortrait(ctx, "herald", "Star", 52, 98, 82, 82);
  text(ctx, "YOU", 93, 196, 15, "#ffe9c4");
  lifeBadge(ctx, 93, 238, s.playerLife, "LIFE", "#8fe08a");
  text(ctx, "EMBER", 93, 284, 12, "#ffb27a");
  for (let i = 0; i < s.maxEmber; i++) {
    const x = 93 + (i - (s.maxEmber - 1) / 2) * 19;
    ctx.beginPath(); ctx.arc(x, 306, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = i < s.ember ? "#ff8a3c" : "#3a2c50"; ctx.fill();
    ctx.strokeStyle = i < s.ember ? "#ffd9a8" : "#554a75"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  text(ctx, `${s.ember} / ${s.maxEmber}`, 93, 328, 14, "#ffd9a8");
  text(ctx, `Deck ${s.deck.length} · Discard ${s.discard.length}`, 93, 362, 12.5, "#c9b8e8", "center", "normal");
  text(ctx, `Keeper deck ${s.aiDeck.length}`, 93, 384, 12.5, "#c9b8e8", "center", "normal");
  text(ctx, s.difficultyName, 93, 416, 13, "#ff9a55");
  text(ctx, `Duel ${s.keeperIdx + 1} of 5`, 93, 440, 12.5, "#c9b8e8", "center", "normal");

  // right rail: guidance + end turn (button drawn by main via drawButton)
  rr(ctx, 1104, 84, 168, 384, 16); ctx.fillStyle = "rgba(20,14,36,.85)"; ctx.fill();
  ctx.strokeStyle = "#6a548f"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "HOW A LANE", 1188, 112, 13, "#ffe28a");
  text(ctx, "IS WON", 1188, 130, 13, "#ffe28a");
  wrap(ctx, "Higher lane power deals the difference to the loser's life.", 1188, 162, 142, 12.5, "#e8ddc8", 17);
  wrap(ctx, "Matching a lane sigil: +1 power. Surge cards gain +2 more.", 1188, 228, 142, 12.5, "#c9b8e8", 17);
  if (s.phase === "keeper") text(ctx, "Keeper plays…", 1188, 282, 14, "#ff9a55");
  else if (s.phase === "combat") text(ctx, "Lanes clash!", 1188, 282, 15, "#ffd65c");
  else text(ctx, s.selected !== null ? "Pick a lane" : "Pick a card", 1188, 282, 14, "#8fe08a");

  // log line
  rr(ctx, 188, 474, 904, 24, 8); ctx.fillStyle = "rgba(14,10,28,.88)"; ctx.fill();
  text(ctx, s.log, 640, 486, 14.5, "#ffe9c4", "center", "normal");

  // player hand
  s.hand.forEach((inst, i) => {
    const lift = (s.hover === i ? 26 : 0) + (s.selected === i ? 34 : 0);
    const r = handCardRect(i, s.hand.length, lift);
    const afford = inst.card.cost <= s.ember && s.phase === "player";
    drawCard(ctx, inst, r.x, r.y, r.w, r.h, {
      selected: s.selected === i, lift: lift > 0, dim: !afford,
      shake: s.shakeCard === i ? Math.sin(t * 70) * 5 : 0,
    });
    text(ctx, String(i + 1), r.x + r.w / 2, r.y + r.h - 11, 11, "#9d8fc0");
  });
  if (s.hand.length === 0) text(ctx, "Hand empty — end your turn.", 640, 600, 18, "#c9b8e8");

  // floating damage / heal numbers
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    text(ctx, f.text, f.x, f.y - f.age * 46, f.size || 30, f.color);
    ctx.globalAlpha = 1;
  }
  // particles
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawTitle(ctx, s, t) {
  drawBackdrop(ctx, t);
  // fanned sample cards behind the title
  const fan = s.fanCards || [];
  fan.forEach((inst, i) => {
    ctx.save(); ctx.translate(640 + (i - 2) * 168, 528); ctx.rotate((i - 2) * 0.09);
    drawCard(ctx, inst, -74, -102, 148, 204, {}); ctx.restore();
  });
  text(ctx, "EMBER COURT", 640, 128, 92, "#ffe9c4");
  ctx.strokeStyle = "#ff8a3c"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(340, 182); ctx.lineTo(940, 182); ctx.stroke();
  drawSigil(ctx, "Flame", 640, 182, 20);
  text(ctx, "A three-lane sigil card duel against the Keepers of the Court", 640, 222, 21, "#e8ddc8", "center", "normal");
  text(ctx, `Best score ${s.best}   ·   Difficulty: ${s.difficultyName}   ·   M mute`, 640, 256, 15, "#c9b8e8", "center", "normal");
}

export function drawEnd(ctx, s, t, won) {
  drawBackdrop(ctx, t, won ? 1 : 0);
  const k = s.keeper;
  drawPortrait(ctx, k.motif, won ? "Star" : "Flame", 565, 66, 150, 150);
  text(ctx, won ? "VICTORY" : "DEFEAT", 640, 268, 76, won ? "#ffe28a" : "#ff8a7a");
  text(ctx, won ? `${k.name} bows to you. The Court warms.` : `${k.name} keeps the Court. The embers dim… for now.`,
    640, 322, 20, "#e8ddc8", "center", "normal");
  rr(ctx, 440, 352, 400, 128, 16); ctx.fillStyle = "rgba(20,14,36,.88)"; ctx.fill();
  ctx.strokeStyle = "#c9a35c"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `FINAL SCORE  ${s.score}`, 640, 384, 26, "#8fe08a");
  text(ctx, `Life ${s.playerLife} vs ${s.aiLife} · Rounds ${s.round}`, 640, 418, 16, "#e8ddc8", "center", "normal");
  text(ctx, `Damage dealt ${s.stats.damage} · Cards played ${s.stats.played} · Biggest lane ${s.stats.biggest}`,
    640, 446, 15, "#c9b8e8", "center", "normal");
  if (won && s.campaignDone) text(ctx, "You hold the Ember Court. Champion!", 640, 512, 20, "#ffd65c");
}

export function drawReward(ctx, s, t) {
  drawBackdrop(ctx, t);
  text(ctx, "CHOOSE A REWARD CARD", 640, 96, 44, "#ffe28a");
  text(ctx, "It joins your deck for the next Keeper.", 640, 138, 18, "#e8ddc8", "center", "normal");
  (s.rewardChoices || []).forEach((card, i) => {
    const x = 640 + (i - 1) * 250 - 90;
    drawCard(ctx, { card, bonus: 0 }, x, 190, 180, 248, { selected: s.hover === i, lift: s.hover === i });
    text(ctx, `Press ${i + 1}`, x + 90, 466, 14, "#c9b8e8");
  });
}

export function drawOverlayPanel(ctx, title, lines) {
  ctx.fillStyle = "rgba(8,6,18,.78)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, 290, 96, 700, 528, 20); ctx.fillStyle = "#201736"; ctx.fill();
  ctx.strokeStyle = "#c9a35c"; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, title, 640, 146, 38, "#ffe28a");
  lines.forEach((l, i) => text(ctx, l, 640, 202 + i * 34, 17, "#e8ddc8", "center", "normal"));
}
export { text as drawText, rr as roundRect };
