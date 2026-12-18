// card-catalog.js — every card, sigil, lane and Keeper of the Ember Court.
// Original names and numbers: 24 distinct cards, 5 Keepers, 4 sigils, 3 lanes.

export const SIGILS = {
  Flame: { color: "#ff7a3c", dark: "#8a2f10", glyph: "flame" },
  Tide:  { color: "#39b7d6", dark: "#14586e", glyph: "wave" },
  Thorn: { color: "#6fc96a", dark: "#2c5c28", glyph: "thorn" },
  Star:  { color: "#ffd65c", dark: "#8a6a14", glyph: "star" },
};
export const SIGIL_NAMES = Object.keys(SIGILS);

export const LANES = [
  { name: "Hearth", tint: "#3a1d16", accent: "#ff9a55" },
  { name: "Garden", tint: "#17301d", accent: "#8fe08a" },
  { name: "Spire",  tint: "#1d2440", accent: "#9db4ff" },
];

export const RARITIES = {
  common: { frame: "#c9b896", gem: "#a8a29a", label: "Common" },
  rare:   { frame: "#5cc8e6", gem: "#39b7d6", label: "Rare" },
  epic:   { frame: "#c77dff", gem: "#b15cff", label: "Epic" },
};

// effect kinds: shield, draw, burn, heal, surge, rally, freeze, none
// kind: "creature" occupies a lane slot; "spell" resolves at once (still aimed at a lane).
export const CARDS = [
  { id:"cinder-imp",     name:"Cinder Imp",     cost:1, power:2, sigil:"Flame", rarity:"common", kind:"creature", effect:"none",   motif:"imp",    text:"A spark with opinions." },
  { id:"tide-sprite",    name:"Tide Sprite",    cost:1, power:1, sigil:"Tide",  rarity:"common", kind:"creature", effect:"draw",   motif:"sprite", text:"On play: draw 1 card." },
  { id:"thorn-sprout",   name:"Thorn Sprout",   cost:1, power:2, sigil:"Thorn", rarity:"common", kind:"creature", effect:"shield", motif:"sprout", text:"Shield: blocks 2 damage." },
  { id:"lantern-moth",   name:"Lantern Moth",   cost:2, power:2, sigil:"Star",  rarity:"common", kind:"creature", effect:"surge",  motif:"moth",   text:"Surge: +2 power on a Star lane." },
  { id:"hearth-guard",   name:"Hearth Guard",   cost:2, power:3, sigil:"Flame", rarity:"common", kind:"creature", effect:"shield", motif:"guard",  text:"Shield: blocks 2 damage." },
  { id:"brook-knight",   name:"Brook Knight",   cost:2, power:3, sigil:"Tide",  rarity:"common", kind:"creature", effect:"none",   motif:"knight", text:"Sworn to the shallow end." },
  { id:"briar-fox",      name:"Briar Fox",      cost:2, power:2, sigil:"Thorn", rarity:"common", kind:"creature", effect:"rally",  motif:"fox",    text:"Rally: neighbours +1 power." },
  { id:"ember-archer",   name:"Ember Archer",   cost:3, power:4, sigil:"Flame", rarity:"common", kind:"creature", effect:"none",   motif:"archer", text:"Every arrow arrives lit." },
  { id:"mist-heron",     name:"Mist Heron",     cost:3, power:3, sigil:"Tide",  rarity:"common", kind:"creature", effect:"freeze", motif:"heron",  text:"Freeze: rival lane halved." },
  { id:"oak-sentinel",   name:"Oak Sentinel",   cost:3, power:4, sigil:"Thorn", rarity:"common", kind:"creature", effect:"shield", motif:"oak",    text:"Shield: blocks 2 damage." },
  { id:"comet-dancer",   name:"Comet Dancer",   cost:3, power:3, sigil:"Star",  rarity:"rare",   kind:"creature", effect:"surge",  motif:"dancer", text:"Surge: +2 power on a Star lane." },
  { id:"forge-brute",    name:"Forge Brute",    cost:4, power:6, sigil:"Flame", rarity:"rare",   kind:"creature", effect:"none",   motif:"brute",  text:"Hammers first, asks later." },
  { id:"deep-warden",    name:"Deep Warden",    cost:4, power:5, sigil:"Tide",  rarity:"rare",   kind:"creature", effect:"freeze", motif:"warden", text:"Freeze: rival lane halved." },
  { id:"thorn-matriarch",name:"Thorn Matriarch",cost:4, power:4, sigil:"Thorn", rarity:"rare",   kind:"creature", effect:"rally",  motif:"matriarch", text:"Rally: neighbours +1 power." },
  { id:"star-oracle",    name:"Star Oracle",    cost:4, power:4, sigil:"Star",  rarity:"rare",   kind:"creature", effect:"draw",   motif:"oracle", text:"On play: draw 1 card." },
  { id:"ash-phoenix",    name:"Ash Phoenix",    cost:6, power:9, sigil:"Flame", rarity:"epic",   kind:"creature", effect:"burn",   motif:"phoenix",text:"On play: burn rival for 2." },
  { id:"tide-leviathan", name:"Tide Leviathan", cost:6, power:8, sigil:"Tide",  rarity:"epic",   kind:"creature", effect:"shield", motif:"leviathan", text:"Shield: blocks 2 damage." },
  { id:"elder-treant",   name:"Elder Treant",   cost:5, power:7, sigil:"Thorn", rarity:"epic",   kind:"creature", effect:"heal",   motif:"treant", text:"On play: heal 3 life." },
  { id:"nova-herald",    name:"Nova Herald",    cost:5, power:6, sigil:"Star",  rarity:"epic",   kind:"creature", effect:"surge",  motif:"herald", text:"Surge: +2 power on a Star lane." },
  { id:"kindle",         name:"Kindle",         cost:1, power:0, sigil:"Flame", rarity:"common", kind:"spell", effect:"burn",   motif:"kindle", text:"Spell: burn rival for 2." },
  { id:"rain-prayer",    name:"Rain Prayer",    cost:2, power:0, sigil:"Tide",  rarity:"common", kind:"spell", effect:"heal",   motif:"rain",   text:"Spell: heal 4 life." },
  { id:"overgrow",       name:"Overgrow",       cost:2, power:0, sigil:"Thorn", rarity:"rare",   kind:"spell", effect:"rally",  motif:"overgrow", text:"Spell: lane + neighbours +1." },
  { id:"frost-seal",     name:"Frost Seal",     cost:2, power:0, sigil:"Tide",  rarity:"rare",   kind:"spell", effect:"freeze", motif:"frost",  text:"Spell: freeze rival lane." },
  { id:"starfall",       name:"Starfall",       cost:4, power:0, sigil:"Star",  rarity:"epic",   kind:"spell", effect:"burn",   motif:"starfall", text:"Spell: burn rival for 5." },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const KEEPERS = [
  { name: "Pell the Lamplighter", title: "Keeper of the First Hearth", life: 18, color: "#ff9a55", motif: "moth",      deckTier: 0, taunt: "Mind the sparks, guest." },
  { name: "Sister Bramble",       title: "Keeper of the Garden Gate",  life: 20, color: "#8fe08a", motif: "matriarch", deckTier: 1, taunt: "The hedge decides who passes." },
  { name: "Captain Undertow",     title: "Keeper of the Flooded Stair",life: 22, color: "#5cc8e6", motif: "warden",    deckTier: 1, taunt: "Every tide collects a debt." },
  { name: "The Gilded Astrologer",title: "Keeper of the Spire",        life: 24, color: "#ffd65c", motif: "oracle",    deckTier: 2, taunt: "I read your hand in the stars." },
  { name: "Mother of Embers",     title: "First Keeper of the Court",  life: 28, color: "#ff6b4a", motif: "phoenix",   deckTier: 3, taunt: "Come warm your hands. Briefly." },
];

export const DIFFICULTIES = [
  { name: "Ember",   aiLifeBonus: 0, aiEmberBonus: 0, aiSmart: 0.55 },
  { name: "Blaze",   aiLifeBonus: 3, aiEmberBonus: 0, aiSmart: 0.8 },
  { name: "Inferno", aiLifeBonus: 6, aiEmberBonus: 1, aiSmart: 1.0 },
];

let uid = 1;
export function makeInstance(cardId) {
  return { uid: uid++, card: CARD_BY_ID[cardId], bonus: 0 };
}

export function starterDeckIds() {
  return [
    "cinder-imp","cinder-imp","tide-sprite","thorn-sprout","lantern-moth",
    "hearth-guard","brook-knight","briar-fox","ember-archer","mist-heron",
    "oak-sentinel","comet-dancer","kindle","rain-prayer","forge-brute",
    "deep-warden","thorn-matriarch","star-oracle","overgrow","frost-seal",
    "elder-treant","nova-herald","cinder-imp","brook-knight","ember-archer",
    "mist-heron","hearth-guard","briar-fox","kindle","comet-dancer",
  ];
}

export function keeperDeckIds(tier) {
  const base = [
    "cinder-imp","tide-sprite","thorn-sprout","lantern-moth","hearth-guard",
    "brook-knight","briar-fox","ember-archer","mist-heron","oak-sentinel",
    "kindle","rain-prayer","cinder-imp","brook-knight","hearth-guard",
    "ember-archer","mist-heron","briar-fox","kindle","oak-sentinel",
    "lantern-moth","thorn-sprout","tide-sprite","kindle",
  ];
  if (tier >= 1) base.push("comet-dancer","forge-brute","deep-warden","overgrow","frost-seal","thorn-matriarch");
  if (tier >= 2) base.push("star-oracle","nova-herald","elder-treant","starfall","forge-brute");
  if (tier >= 3) base.push("ash-phoenix","tide-leviathan","starfall","nova-herald","elder-treant");
  return base;
}

export function rewardChoices(rng) {
  const pool = CARDS.filter((c) => c.rarity !== "common");
  const picks = [];
  while (picks.length < 3) {
    const c = pool[Math.floor(rng() * pool.length)];
    if (!picks.includes(c)) picks.push(c);
  }
  return picks;
}
