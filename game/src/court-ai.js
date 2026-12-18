// court-ai.js — the Keeper's brain: readable, counterable lane decisions.
// The Keeper values winning lanes it is close in, matching sigils, and not overcommitting.

import { SIGILS } from "./card-catalog.js";

export function lanePower(units, laneSigil, frozen) {
  let total = 0;
  for (const u of units) {
    let p = u.card.power + (u.bonus || 0);
    if (u.card.effect === "surge" && u.card.sigil === laneSigil) p += 2;
    if (u.card.sigil === laneSigil) p += 1; // sigil-match bonus, shown on the table
    total += p;
  }
  if (frozen) total = Math.floor(total / 2);
  return total;
}

function scorePlay(state, card, laneIdx) {
  const lane = state.lanes[laneIdx];
  const mine = lanePower(lane.ai, lane.sigil, lane.aiFrozen);
  const theirs = lanePower(lane.player, lane.sigil, lane.playerFrozen);
  let gain = card.power + (card.sigil === lane.sigil ? 1 : 0);
  if (card.effect === "surge" && card.sigil === lane.sigil) gain += 2;
  if (card.effect === "rally") gain += 1.5;
  if (card.effect === "shield") gain += 1;
  let score = gain * 2 - card.cost * 0.7;
  if (mine <= theirs && mine + gain > theirs) score += 6;          // flip a lane
  if (mine > theirs + 4) score -= 5;                               // already crushing it
  if (theirs - mine > 7) score -= 3;                               // hopeless lane
  if (card.kind === "spell") {
    if (card.effect === "burn") score = card.id === "starfall" ? 7 : 3.5;
    if (card.effect === "heal") score = state.aiLife <= 9 ? 6 : 1;
    if (card.effect === "freeze") score = theirs >= 5 ? 6.5 : 1.5;
    if (card.effect === "rally") score = 4;
  }
  return score;
}

// Returns the Keeper's whole turn as an ordered list of {handIndex, lane} plays,
// simulated on a light copy so main.js can animate them one by one for real.
export function planKeeperTurn(state, rng, smartness) {
  const sim = {
    aiLife: state.aiLife,
    lanes: state.lanes.map((l) => ({
      sigil: l.sigil, playerFrozen: l.playerFrozen, aiFrozen: l.aiFrozen,
      player: [...l.player], ai: [...l.ai],
    })),
  };
  let ember = state.aiEmber;
  const hand = [...state.aiHand];
  const plays = [];
  for (let guard = 0; guard < 8; guard++) {
    let best = null;
    hand.forEach((inst, hi) => {
      const card = inst.card;
      if (card.cost > ember) return;
      for (let lane = 0; lane < 3; lane++) {
        if (card.kind === "creature" && sim.lanes[lane].ai.length >= 2) continue;
        const s = scorePlay(sim, card, lane) + (rng() - 0.5) * (1 - smartness) * 9;
        if (!best || s > best.score) best = { hi, lane, score: s, inst };
      }
    });
    if (!best || best.score < 0.4) break;
    const card = best.inst.card;
    ember -= card.cost;
    hand.splice(best.hi, 1);
    if (card.kind === "creature") sim.lanes[best.lane].ai.push(best.inst);
    if (card.effect === "rally") {
      for (const j of [best.lane - 1, best.lane + 1]) {
        if (sim.lanes[j]) for (const u of sim.lanes[j].ai) u.bonus = (u.bonus || 0) + 1;
      }
    }
    plays.push({ uid: best.inst.uid, lane: best.lane });
  }
  return plays;
}

export function sigilColor(name) { return SIGILS[name].color; }
