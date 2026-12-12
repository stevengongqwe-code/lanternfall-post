// Lanternfall Post — a complete roguelike deckbuilder in plain browser JavaScript.
// You are the last night courier. Cross nine stops of a haunted valley, build your
// deck from the letters you earn, and deliver dawn to The Undelivered at the end.
import { CARDS, ENEMIES, NODE_TYPES, RELICS, REWARD_POOL } from "./data.js";

const screenEl = document.getElementById("screen");
const overlayEl = document.getElementById("overlay");
const toastEl = document.getElementById("toast");
const params = new URLSearchParams(location.search);

// ---------- seeded randomness (same seed, same valley) ----------
function mulberry32(seed) {
let a = seed >>> 0;
return function next() {
a |= 0; a = (a + 0x6d2b79f5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
let rng = mulberry32(1);
const rand = (n) => Math.floor(rng() * n);
const pick = (arr) => arr[rand(arr.length)];
function shuffle(arr) {
for (let i = arr.length - 1; i > 0; i--) {
const j = rand(i + 1);
[arr[i], arr[j]] = [arr[j], arr[i]];
}
return arr;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- tiny synth: paper, wax and bells, no audio files ----------
let soundOn = true;
let audioCtx = null;
function tone(freq, dur = 0.12, type = "sine", gain = 0.05) {
if (!soundOn) return;
try {
audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
const osc = audioCtx.createOscillator();
const amp = audioCtx.createGain();
osc.type = type; osc.frequency.value = freq;
amp.gain.setValueAtTime(gain, audioCtx.currentTime);
amp.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
osc.connect(amp).connect(audioCtx.destination);
osc.start(); osc.stop(audioCtx.currentTime + dur);
} catch { /* sound is decoration; silence is fine */ }
}
const sfx = {
card: () => tone(620, 0.08, "triangle"),
hit: () => tone(150, 0.16, "sawtooth", 0.06),
block: () => tone(320, 0.12, "square", 0.035),
coin: () => { tone(950, 0.09, "sine"); setTimeout(() => tone(1420, 0.13, "sine"), 70); },
bell: () => tone(523, 0.5, "sine", 0.07),
win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.06), i * 130)),
};

// ---------- run state ----------
let uid = 1;
const makeCard = (id, upgraded = false) => ({ uid: uid++, id, upgraded });
let S = null;

function newRun(seed) {
rng = mulberry32(seed);
uid = 1;
S = {
seed, screen: "map", hp: 72, maxHp: 72, gold: 55,
deck: [...Array(5)].map(() => makeCard("strike"))
.concat([...Array(4)].map(() => makeCard("defend")), [makeCard("lanternSwing")]),
relics: [], map: buildMap(), currentNode: null, visited: new Set(),
combat: null, reward: null, shop: null, log: "", stats: { battles: 0, cardsPlayed: 0, goldEarned: 0 },
startedAt: Date.now(),
};
return S;
}

function buildMap() {
const floors = 9;
const nodes = [];
const byFloor = [];
for (let floor = 0; floor < floors; floor++) {
const count = floor === floors - 1 ? 1 : floor === 0 ? 3 : 2 + rand(2);
const row = [];
for (let i = 0; i < count; i++) {
let type = "battle";
if (floor === floors - 1) type = "boss";
else if (floor > 0) {
const roll = rng();
type = roll < 0.42 ? "battle" : roll < 0.56 ? "elite" : roll < 0.7 ? "event" : roll < 0.85 ? "rest" : "shop";
}
const node = { id: `f${floor}n${i}`, floor, index: i, type, next: [],
x: 6 + (floor / (floors - 1)) * 88,
y: count === 1 ? 50 : 16 + (i / (count - 1)) * 68 };
row.push(node); nodes.push(node);
}
byFloor.push(row);
}
for (let floor = 0; floor < floors - 1; floor++) {
for (const node of byFloor[floor]) {
const targets = byFloor[floor + 1]
.map((t) => ({ t, d: Math.abs(t.y - node.y) }))
.sort((a, b) => a.d - b.d);
node.next = targets.slice(0, byFloor[floor + 1].length > 1 && rng() < 0.65 ? 2 : 1).map((x) => x.t.id);
}
for (const target of byFloor[floor + 1]) {
if (!byFloor[floor].some((n) => n.next.includes(target.id))) {
const nearest = byFloor[floor].slice().sort((a, b) => Math.abs(a.y - target.y) - Math.abs(b.y - target.y))[0];
nearest.next.push(target.id);
}
}
}
return { nodes, byFloor, floors };
}
const nodeById = (id) => S.map.nodes.find((n) => n.id === id);
function availableNodes() {
if (!S.currentNode) return S.map.byFloor[0].map((n) => n.id);
return nodeById(S.currentNode).next;
}

// ---------- card helpers ----------
function cardDef(card) { return CARDS[card.id]; }
function cardFx(card) {
const def = cardDef(card);
return card.upgraded ? { ...def.fx, ...(def.up || {}) } : { ...def.fx };
}
function cardCost(card) {
const fx = cardFx(card);
return fx.cost !== undefined ? fx.cost : cardDef(card).cost;
}
function cardText(card) {
const fx = cardFx(card);
const parts = [];
if (fx.dmg) parts.push(`Deal <b>${fx.dmg}</b> damage${fx.hits ? ` <b>${fx.hits}</b> times` : ""}${cardDef(card).target === "all" ? " to ALL enemies" : ""}.`);
if (fx.block) parts.push(`Gain <b>${fx.block}</b> Block.`);
if (fx.ember) parts.push(`Apply <b>${fx.ember}</b> Ember.`);
if (fx.emberAll) parts.push(`Apply <b>${fx.emberAll}</b> Ember to ALL enemies.`);
if (fx.vuln) parts.push(`Apply <b>${fx.vuln}</b> Vulnerable.`);
if (fx.weak) parts.push(`Apply <b>${fx.weak}</b> Weak.`);
if (fx.weakAll) parts.push(`Apply <b>${fx.weakAll}</b> Weak to ALL enemies.`);
if (fx.draw) parts.push(`Draw <b>${fx.draw}</b> card${fx.draw > 1 ? "s" : ""}.`);
if (fx.energy) parts.push(`Gain <b>${fx.energy}</b> Energy.`);
if (fx.energyEachTurn) parts.push(`Gain <b>${fx.energyEachTurn}</b> Energy each turn.`);
if (fx.might) parts.push(`Gain <b>${fx.might}</b> Might.`);
if (fx.thorns) parts.push(`Attackers take <b>${fx.thorns}</b> damage this turn.`);
if (fx.retain) parts.push(`Your Block is kept next turn.`);
if (fx.heal) parts.push(`Heal <b>${fx.heal}</b> HP.`);
if (fx.selfDmg) parts.push(`Lose <b>${fx.selfDmg}</b> HP.`);
if (fx.exhaust) parts.push(`<i>Exhaust.</i>`);
return parts.join(" ");
}
function cardHTML(card, cls = "", extra = "") {
const def = cardDef(card);
const hue = def.hue;
return `<div class="card rarity-${def.rarity} ${card.upgraded ? "upgraded" : ""} ${cls}" ${extra}>
<div class="cost">${cardCost(card)}</div>
<div class="card-name">${esc(def.name)}${card.upgraded ? " +" : ""}</div>
<div class="card-art" style="background:linear-gradient(150deg,hsl(${hue} 62% 42%),hsl(${(hue + 45) % 360} 70% 24%))">${def.glyph}</div>
<div class="card-type">${def.type} · ${def.rarity}</div>
<div class="card-text">${cardText(card)}</div>
<div class="card-flavor">${esc(def.flavor)}</div>
</div>`;
}

// ---------- figures: hand-drawn inline SVG creatures ----------
function playerFigure() {
return `<svg class="figure" width="190" height="235" viewBox="0 0 190 235">
<ellipse cx="95" cy="222" rx="58" ry="10" fill="rgba(0,0,0,0.45)"></ellipse>
<path d="M60 220 L72 118 Q95 102 118 118 L132 220 Q95 208 60 220Z" fill="#2e4a7a"></path>
<path d="M72 118 Q95 102 118 118 L124 168 Q95 156 66 168Z" fill="#3d639e"></path>
<rect x="52" y="128" width="42" height="52" rx="8" fill="#8a5a2b"></rect>
<rect x="52" y="128" width="42" height="16" rx="8" fill="#a9713a"></rect>
<rect x="66" y="106" width="30" height="24" rx="3" fill="#fdf6df" transform="rotate(-8 81 118)"></rect>
<circle cx="95" cy="82" r="27" fill="#f0c8a0"></circle>
<path d="M62 78 Q95 38 128 78 L138 84 Q95 66 52 84Z" fill="#1d2c52"></path>
<rect x="78" y="44" width="34" height="30" rx="6" fill="#263c6e"></rect>
<circle cx="86" cy="84" r="3" fill="#33261a"></circle><circle cx="104" cy="84" r="3" fill="#33261a"></circle>
<path d="M86 97 Q95 103 104 97" stroke="#a9713a" stroke-width="3" fill="none" stroke-linecap="round"></path>
<path d="M118 128 Q146 140 150 166" stroke="#f0c8a0" stroke-width="13" fill="none" stroke-linecap="round"></path>
<circle cx="152" cy="182" r="30" fill="#ffca6a" opacity="0.3"></circle>
<rect x="138" y="164" width="28" height="38" rx="7" fill="#2b2140" stroke="#ffca6a" stroke-width="3.5"></rect>
<circle cx="152" cy="183" r="9" fill="#ffd97a"></circle>
<path d="M84 150 L110 150 L106 178 L88 178Z" fill="#ffca6a"></path>
</svg>`;
}
function enemyFigure(kind, hue) {
const body = `hsl(${hue} 48% 34%)`;
const dark = `hsl(${hue} 55% 20%)`;
const glow = `hsl(${hue} 90% 72%)`;
const shadow = `<ellipse cx="95" cy="205" rx="56" ry="10" fill="rgba(0,0,0,0.45)"></ellipse>`;
if (kind === "moth") return `<svg class="figure" width="185" height="220" viewBox="0 0 190 220">${shadow}
<path d="M92 92 Q20 30 14 96 Q44 132 90 122Z" fill="${body}" opacity="0.9"></path>
<path d="M98 92 Q170 30 176 96 Q146 132 100 122Z" fill="${body}" opacity="0.9"></path>
<circle cx="52" cy="86" r="13" fill="${glow}" opacity="0.75"></circle>
<circle cx="138" cy="86" r="13" fill="${glow}" opacity="0.75"></circle>
<ellipse cx="95" cy="128" rx="27" ry="52" fill="${dark}"></ellipse>
<circle cx="95" cy="70" r="24" fill="${body}"></circle>
<circle cx="86" cy="68" r="5" fill="#ffe9b0"></circle><circle cx="104" cy="68" r="5" fill="#ffe9b0"></circle>
<path d="M84 50 Q66 22 50 26 M106 50 Q124 22 140 26" stroke="${glow}" stroke-width="4" fill="none" stroke-linecap="round"></path>
</svg>`;
if (kind === "bell") return `<svg class="figure" width="175" height="220" viewBox="0 0 190 220">${shadow}
<path d="M95 34 Q140 60 138 128 L152 168 L38 168 L52 128 Q50 60 95 34Z" fill="${body}"></path>
<path d="M52 128 Q95 112 138 128 L146 152 Q95 136 44 152Z" fill="${glow}" opacity="0.55"></path>
<circle cx="95" cy="30" r="13" fill="${dark}"></circle>
<circle cx="80" cy="104" r="6" fill="#ffe9b0"></circle><circle cx="110" cy="104" r="6" fill="#ffe9b0"></circle>
<path d="M78 128 Q95 118 112 128" stroke="#ffe9b0" stroke-width="4" fill="none" stroke-linecap="round"></path>
<circle cx="95" cy="184" r="15" fill="${dark}"></circle>
<path d="M60 168 Q44 196 30 200 M130 168 Q146 196 160 200" stroke="${body}" stroke-width="11" fill="none" stroke-linecap="round"></path>
</svg>`;
if (kind === "hound") return `<svg class="figure" width="195" height="205" viewBox="0 0 190 220">${shadow}
<ellipse cx="98" cy="132" rx="58" ry="38" fill="${body}"></ellipse>
<circle cx="46" cy="104" r="29" fill="${body}"></circle>
<path d="M30 84 L18 46 L52 70Z" fill="${dark}"></path>
<path d="M58 80 L66 42 L82 72Z" fill="${dark}"></path>
<ellipse cx="24" cy="116" rx="17" ry="12" fill="${dark}"></ellipse>
<circle cx="42" cy="100" r="5" fill="#ffe9b0"></circle>
<path d="M14 124 L22 136 L30 124 L38 136 L44 124" stroke="#fff" stroke-width="4" fill="none"></path>
<rect x="70" y="96" width="52" height="34" rx="4" fill="#fdf6df" transform="rotate(6 96 113)"></rect>
<circle cx="112" cy="106" r="10" fill="none" stroke="#c0392b" stroke-width="3"></circle>
<path d="M64 166 L60 202 M132 166 L138 202" stroke="${dark}" stroke-width="13" stroke-linecap="round"></path>
<path d="M152 116 Q182 96 176 66" stroke="${body}" stroke-width="11" fill="none" stroke-linecap="round"></path>
</svg>`;
if (kind === "golem") return `<svg class="figure" width="180" height="225" viewBox="0 0 190 220">${shadow}
<rect x="48" y="58" width="94" height="122" rx="20" fill="${body}"></rect>
<path d="M48 78 Q95 44 142 78 L142 96 Q95 68 48 96Z" fill="${dark}"></path>
<rect x="66" y="106" width="58" height="11" rx="5" fill="#0e142c"></rect>
<circle cx="78" cy="90" r="5" fill="#ffe9b0"></circle><circle cx="112" cy="90" r="5" fill="#ffe9b0"></circle>
<circle cx="95" cy="146" r="17" fill="${glow}" opacity="0.8"></circle>
<path d="M48 92 Q16 118 22 162 M142 92 Q174 118 168 162" stroke="${body}" stroke-width="19" fill="none" stroke-linecap="round"></path>
<rect x="58" y="180" width="26" height="28" rx="6" fill="${dark}"></rect>
<rect x="106" y="180" width="26" height="28" rx="6" fill="${dark}"></rect>
</svg>`;
if (kind === "widow") return `<svg class="figure" width="175" height="225" viewBox="0 0 190 220">${shadow}
<path d="M95 52 Q140 92 132 210 L58 210 Q50 92 95 52Z" fill="${dark}"></path>
<path d="M95 52 Q126 84 122 150 Q95 132 68 150 Q64 84 95 52Z" fill="${body}" opacity="0.85"></path>
<circle cx="95" cy="66" r="23" fill="#e8d8c8"></circle>
<path d="M70 62 Q95 30 120 62 L126 96 Q95 74 64 96Z" fill="${dark}" opacity="0.92"></path>
<circle cx="87" cy="68" r="3.5" fill="#33261a"></circle><circle cx="103" cy="68" r="3.5" fill="#33261a"></circle>
<path d="M87 82 Q95 78 103 82" stroke="#8a2b3a" stroke-width="3" fill="none" stroke-linecap="round"></path>
<circle cx="95" cy="116" r="12" fill="#c0392b"></circle>
<path d="M64 120 Q34 146 30 182 M126 120 Q156 146 160 182" stroke="${dark}" stroke-width="12" fill="none" stroke-linecap="round"></path>
</svg>`;
return `<svg class="figure" width="230" height="240" viewBox="0 0 190 220">${shadow}
<rect x="18" y="52" width="154" height="118" rx="12" fill="#e9dcc0"></rect>
<path d="M18 64 L95 128 L172 64 L172 52 L18 52Z" fill="${dark}"></path>
<path d="M18 170 L76 108 M172 170 L114 108" stroke="#c9b48a" stroke-width="5"></path>
<circle cx="95" cy="122" r="27" fill="#8a1f2d"></circle>
<circle cx="95" cy="122" r="19" fill="none" stroke="#ffca6a" stroke-width="3"></circle>
<circle cx="86" cy="118" r="4" fill="#ffe9b0"></circle><circle cx="104" cy="118" r="4" fill="#ffe9b0"></circle>
<path d="M82 134 Q95 128 108 134" stroke="#ffe9b0" stroke-width="3.5" fill="none" stroke-linecap="round"></path>
<path d="M30 52 Q8 18 34 8 M160 52 Q182 18 156 8" stroke="${glow}" stroke-width="6" fill="none" stroke-linecap="round"></path>
<rect x="128" y="66" width="34" height="26" rx="3" fill="none" stroke="#8a1f2d" stroke-width="3" transform="rotate(9 145 79)"></rect>
</svg>`;
}

// ---------- combat ----------
function encounterFor(node) {
const floor = node.floor;
if (node.type === "boss") return ["undelivered"];
if (node.type === "elite") return floor >= 5 ? ["postboxGolem", "inkMoth"] : ["postboxGolem"];
const table = [
["inkMoth"], ["stampHound"], ["inkMoth", "inkMoth"], ["bellWraith"],
["stampHound", "inkMoth"], ["waxWidow"], ["bellWraith", "inkMoth"],
["waxWidow", "stampHound"], ["postboxGolem"],
];
return table[Math.min(table.length - 1, floor + rand(3))];
}
function startCombat(node) {
const scale = node.type === "boss" ? 1 : 1 + node.floor * 0.045;
const enemies = encounterFor(node).map((id) => {
const def = ENEMIES[id];
const hp = Math.round(def.hp * scale * (0.92 + rng() * 0.16));
return { id, def, name: def.name, hp, maxHp: hp, block: 0, ember: 0, vuln: 0, weak: 0, might: 0, intent: null, moveIndex: rand(def.moves.length) };
});
S.combat = {
node, enemies, turn: 0, energy: 3, block: S.relics.includes("paperCrown") ? 8 : 0,
might: 0, weak: 0, vuln: 0, thorns: 0, retain: false, bonusEnergy: 0,
drawPile: shuffle(S.deck.slice()), hand: [], discard: [], exhaust: [],
selected: null, firstAttackUsed: false, over: false,
};
S.screen = "combat";
S.log = node.type === "boss" ? "The Undelivered blocks the dawn. Deliver it." : `${enemies.map((e) => e.name).join(" and ")} ${enemies.length > 1 ? "guard" : "guards"} the road.`;
startTurn(true);
}
function drawCards(n) {
const c = S.combat;
for (let i = 0; i < n; i++) {
if (!c.drawPile.length) {
if (!c.discard.length) return;
c.drawPile = shuffle(c.discard); c.discard = [];
}
if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
}
}
function rollIntents() {
for (const e of S.combat.enemies) {
if (e.hp <= 0) continue;
e.intent = e.def.moves[e.moveIndex % e.def.moves.length];
e.moveIndex += 1 + (rng() < 0.3 ? 1 : 0);
}
}
function startTurn(first = false) {
const c = S.combat;
c.turn += 1;
if (!first && !c.retain) c.block = 0;
c.retain = false; c.thorns = 0;
c.energy = 3 + c.bonusEnergy + (first && S.relics.includes("dawnCompass") ? 1 : 0);
drawCards(5 + (first && S.relics.includes("brassKey") ? 2 : 0));
rollIntents();
render();
}
function intentHTML(e) {
const m = e.intent;
if (!m) return "";
let icon = "⚔", text = "", cls = "";
if (m.kind === "attack") {
let dmg = m.dmg + e.might;
if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
text = `${dmg}${m.hits ? ` × ${m.hits}` : ""}`;
} else if (m.kind === "defend") { icon = "🛡"; text = `+${m.block} Block${m.might ? `, +${m.might} Might` : ""}`; cls = "defend"; }
else if (m.kind === "buff") { icon = "↑"; text = `+${m.might} Might`; cls = "buff"; }
else { icon = "✧"; text = [m.weak ? "Weak" : "", m.vuln ? "Vulnerable" : ""].filter(Boolean).join(" + "); cls = "debuff"; }
return `<div class="intent ${cls}"><span>${icon} ${text}</span><small>${esc(m.label)}</small></div>`;
}
function statusChips(unit, isPlayer = false) {
const chips = [];
if (unit.block > 0) chips.push(`<span class="status-chip block">🛡 ${unit.block} Block</span>`);
if (unit.ember > 0) chips.push(`<span class="status-chip ember">♨ ${unit.ember} Ember</span>`);
if (unit.might > 0) chips.push(`<span class="status-chip good">↑ ${unit.might} Might</span>`);
if (unit.vuln > 0) chips.push(`<span class="status-chip bad">◍ ${unit.vuln} Vulnerable</span>`);
if (unit.weak > 0) chips.push(`<span class="status-chip bad">↓ ${unit.weak} Weak</span>`);
if (isPlayer && S.combat.thorns > 0) chips.push(`<span class="status-chip good">↩ ${S.combat.thorns} Return</span>`);
return chips.join("");
}
function damageEnemy(e, raw) {
let dmg = raw;
if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
const blocked = Math.min(e.block, dmg);
e.block -= blocked;
e.hp -= dmg - blocked;
return dmg - blocked;
}
function damagePlayer(raw) {
const c = S.combat;
let dmg = raw;
if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
const blocked = Math.min(c.block, dmg);
c.block -= blocked;
S.hp -= dmg - blocked;
return dmg - blocked;
}
function playCard(card, target) {
const c = S.combat;
const def = cardDef(card);
const fx = cardFx(card);
const cost = cardCost(card);
if (c.energy < cost || c.over) { toast("Not enough Energy."); return; }
c.energy -= cost;
c.hand = c.hand.filter((x) => x.uid !== card.uid);
c.selected = null;
S.stats.cardsPlayed += 1;
sfx.card();
const targets = def.target === "all" ? c.enemies.filter((e) => e.hp > 0) : target ? [target] : [];
if (fx.dmg) {
let base = fx.dmg + c.might;
if (c.weak > 0) base = Math.floor(base * 0.75);
if (def.type === "Attack" && !c.firstAttackUsed && S.relics.includes("ironStamp")) base += 5;
if (def.type === "Attack") c.firstAttackUsed = true;
for (const e of targets) {
let total = 0;
for (let h = 0; h < (fx.hits || 1); h++) total += damageEnemy(e, base);
floatNum(e, `-${total}`);
}
sfx.hit();
}
const emberBonus = S.relics.includes("mothLantern") ? 1 : 0;
if (fx.ember) for (const e of targets) e.ember += fx.ember + emberBonus;
if (fx.emberAll) for (const e of targets) e.ember += fx.emberAll + emberBonus;
if (fx.vuln) for (const e of targets) e.vuln += fx.vuln;
if (fx.weak) for (const e of targets) e.weak += fx.weak;
if (fx.weakAll) for (const e of targets) e.weak += fx.weakAll;
if (fx.block) { c.block += fx.block; sfx.block(); }
if (fx.might) c.might += fx.might;
if (fx.thorns) c.thorns += fx.thorns;
if (fx.retain) c.retain = true;
if (fx.energy) c.energy += fx.energy;
if (fx.energyEachTurn) c.bonusEnergy += fx.energyEachTurn;
if (fx.heal) S.hp = Math.min(S.maxHp, S.hp + fx.heal);
if (fx.selfDmg) S.hp -= fx.selfDmg;
if (fx.draw) drawCards(fx.draw);
(fx.exhaust ? c.exhaust : c.discard).push(card);
S.log = `You play ${def.name}${card.upgraded ? " +" : ""}.`;
afterAction();
}
function afterAction() {
const c = S.combat;
if (S.hp <= 0) { S.hp = 0; c.over = true; S.screen = "defeat"; render(); return; }
if (c.enemies.every((e) => e.hp <= 0)) { winCombat(); return; }
render();
}
function winCombat() {
const c = S.combat;
c.over = true;
S.stats.battles += 1;
sfx.win();
if (c.node.type === "boss") { S.screen = "victory"; render(); return; }
const gold = c.node.type === "elite" ? 42 + rand(20) : 16 + rand(14) + c.node.floor * 2;
S.gold += gold; S.stats.goldEarned += gold;
let relic = null;
if (c.node.type === "elite") {
const unowned = Object.keys(RELICS).filter((r) => !S.relics.includes(r));
if (unowned.length) { relic = pick(unowned); gainRelic(relic); }
}
S.reward = { gold, relic, choices: shuffle(REWARD_POOL.slice()).slice(0, 3).map((id) => makeCard(id)) };
S.screen = "reward";
render();
}
function gainRelic(id) {
S.relics.push(id);
if (id === "waxHeart") { S.maxHp += 12; S.hp = Math.min(S.maxHp, S.hp + 12); }
}
function endTurn() {
const c = S.combat;
if (!c || c.over) return;
c.discard.push(...c.hand); c.hand = []; c.selected = null;
const notes = [];
const preWeak = c.weak, preVuln = c.vuln;
for (const e of c.enemies) {
if (e.hp <= 0) continue;
if (e.ember > 0) {
const dealt = damageEnemy(e, e.ember);
notes.push(`${e.name} burns for ${dealt}`);
e.ember = Math.max(0, e.ember - 1);
if (e.hp <= 0) { notes.push(`${e.name} is delivered`); continue; }
}
const m = e.intent;
e.block = 0;
if (!m) continue;
if (m.kind === "attack") {
let dmg = m.dmg + e.might;
if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
let total = 0;
for (let h = 0; h < (m.hits || 1); h++) {
total += damagePlayer(dmg);
if (c.thorns > 0) damageEnemy(e, c.thorns);
}
notes.push(`${e.name}: ${m.label} (${total} through)`);
} else if (m.kind === "defend") {
e.block += m.block; if (m.might) e.might += m.might;
notes.push(`${e.name}: ${m.label}`);
} else if (m.kind === "buff") {
e.might += m.might; notes.push(`${e.name}: ${m.label}`);
} else {
if (m.weak) c.weak += m.weak;
if (m.vuln) c.vuln += m.vuln;
notes.push(`${e.name}: ${m.label}`);
}
if (e.vuln > 0) e.vuln -= 1;
if (e.weak > 0) e.weak -= 1;
}
if (preVuln > 0) c.vuln = Math.max(0, c.vuln - 1);
if (preWeak > 0) c.weak = Math.max(0, c.weak - 1);
S.log = notes.join(" · ") || "The valley holds its breath.";
sfx.bell();
if (S.hp <= 0) { S.hp = 0; c.over = true; S.screen = "defeat"; render(); return; }
if (c.enemies.every((e) => e.hp <= 0)) { winCombat(); return; }
startTurn();
}
function floatNum(enemy, text) {
requestAnimationFrame(() => {
const el = document.querySelector(`[data-enemy="${enemy.name}"]`);
if (!el) return;
el.classList.add("shaking");
const num = document.createElement("div");
num.className = "float-num"; num.textContent = text;
const rect = el.getBoundingClientRect();
const stage = document.getElementById("stage").getBoundingClientRect();
num.style.left = `${rect.left - stage.left + rect.width / 2 - 18}px`;
num.style.top = `${rect.top - stage.top + 30}px`;
document.getElementById("stage").appendChild(num);
setTimeout(() => num.remove(), 1050);
});
}

// ---------- non-combat stops ----------
function enterNode(node) {
S.currentNode = node.id;
S.visited.add(node.id);
if (node.type === "battle" || node.type === "elite" || node.type === "boss") startCombat(node);
else if (node.type === "rest") { S.screen = "rest"; render(); }
else if (node.type === "shop") {
S.shop = { cards: shuffle(REWARD_POOL.slice()).slice(0, 3).map((id) => ({ card: makeCard(id), price: 42 + rand(34) })), healed: false };
S.screen = "shop"; render();
} else { S.screen = "event"; S.eventDone = null; render(); }
}
function backToMap(message) {
S.screen = "map"; S.combat = null; S.reward = null;
if (message) toast(message);
render();
}

// ---------- rendering ----------
function renderTop() {
const stats = document.getElementById("run-stats");
document.getElementById("deck-count").textContent = S ? S.deck.length : 10;
if (!S) { stats.innerHTML = ""; return; }
const floor = S.currentNode ? nodeById(S.currentNode).floor + 1 : 0;
stats.innerHTML = `
<span class="stat-hp">♥ <b>${S.hp}/${S.maxHp}</b> HP</span>
<span class="stat-gold">⬤ <b>${S.gold}</b> gold</span>
<span>Stop <b>${floor}/9</b></span>
<span>Seed <b>${S.seed}</b></span>
<span class="relic-row">${S.relics.map((r) => `<span class="relic-badge" title="${esc(RELICS[r].name)} — ${esc(RELICS[r].text)}">${RELICS[r].glyph}</span>`).join("")}</span>`;
}
function render() {
renderTop();
if (!S) return renderTitle();
({ map: renderMap, combat: renderCombat, reward: renderReward, rest: renderRest,
shop: renderShop, event: renderEvent, victory: renderEnd, defeat: renderEnd }[S.screen] || renderMap)();
}
function renderTitle() {
const preview = [makeCard("lanternSwing"), makeCard("emberStamp"), makeCard("secondDawn")];
screenEl.innerHTML = `<div class="title-wrap">
<div class="turn-banner">A roguelike deckbuilder · one valley · nine stops</div>
<h1 class="game-title">LANTERNFALL<br>POST</h1>
<p class="game-sub">You are the last night courier. Build your deck letter by letter,
read every enemy's intent, and deliver dawn past <b>The Undelivered</b>.</p>
<div class="title-cards">${preview.map((c) => cardHTML(c)).join("")}</div>
<button class="big-btn" id="btn-start" type="button">Begin the route</button>
<button class="ghost-btn" id="btn-how" type="button">How to play</button>
</div>`;
document.getElementById("btn-start").onclick = () => { newRun(params.get("seed") ? Number(params.get("seed")) : Math.floor(Math.random() * 900000) + 1000); sfx.bell(); render(); };
document.getElementById("btn-how").onclick = showHelp;
}
function renderMap() {
const available = new Set(availableNodes());
let edges = "";
for (const node of S.map.nodes) {
for (const nextId of node.next) {
const t = nodeById(nextId);
const walked = S.visited.has(node.id) && S.visited.has(t.id);
edges += `<line x1="${node.x}%" y1="${node.y}%" x2="${t.x}%" y2="${t.y}%" stroke="${walked ? "#ffca6a" : "rgba(220,228,255,0.4)"}" stroke-width="${walked ? 4 : 2.5}" stroke-dasharray="${walked ? "0" : "7 7"}"></line>`;
}
}
const nodes = S.map.nodes.map((node) => {
const info = NODE_TYPES[node.type];
const cls = ["map-node", node.type === "boss" ? "boss-node" : "",
available.has(node.id) ? "available" : "", S.visited.has(node.id) ? "visited" : "",
S.currentNode === node.id ? "current" : ""].join(" ");
return `<button type="button" class="${cls}" style="left:${node.x}%;top:${node.y}%"
data-node="${node.id}" title="${info.label} — ${info.blurb}" ${available.has(node.id) ? "" : "disabled"}>
<span>${S.visited.has(node.id) && S.currentNode !== node.id ? "✓" : info.glyph}</span>
<span class="node-label">${info.label}</span></button>`;
}).join("");
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel">
<h2>The valley route</h2>
<p class="panel-sub">Nine stops between you and dawn. Gold-lit stops are reachable now —
choose your next delivery. Elites guard relics; rests mend or upgrade; the sealed
envelope at the far right ends the run, one way or the other.</p>
<div class="map-board"><svg>${edges}</svg>${nodes}</div>
<div class="map-legend">${Object.values(NODE_TYPES).map((t) => `<span>${t.glyph} ${t.label}</span>`).join("")}</div>
</div></div>`;
screenEl.querySelectorAll("[data-node]").forEach((el) => {
el.onclick = () => enterNode(nodeById(el.dataset.node));
});
}
function renderCombat() {
const c = S.combat;
const selectedCard = c.hand.find((x) => x.uid === c.selected);
const targeting = selectedCard && cardDef(selectedCard).target === "enemy";
const enemies = c.enemies.map((e, i) => `
<div class="fighter enemy ${e.hp <= 0 ? "dead" : ""} ${targeting && e.hp > 0 ? "targetable" : ""}"
data-enemy="${esc(e.name)}" data-enemy-index="${i}">
${e.hp > 0 ? intentHTML(e) : `<div class="intent defend">Delivered</div>`}
${enemyFigure(e.def.kind, e.def.hue)}
<div class="nameplate">${esc(e.name)}</div>
<div class="hpbar"><div class="fill" style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></div>
<div class="hptext">${Math.max(0, e.hp)} / ${e.maxHp} HP</div></div>
<div class="status-row">${statusChips(e)}</div>
</div>`).join("");
const hand = c.hand.map((card, i) => cardHTML(card,
`hand-card ${c.selected === card.uid ? "selected" : ""} ${cardCost(card) > c.energy ? "unplayable" : ""}`,
`data-card="${card.uid}" role="button" tabindex="0"`).slice(0, -6) + `<span class="key-hint">${i + 1}</span></div>`).join("");
screenEl.innerHTML = `<div class="combat-wrap">
<div class="arena">
<div class="fighter player-side">
<div class="turn-banner">Turn ${c.turn} · Stop ${c.node.floor + 1} of 9</div>
${playerFigure()}
<div class="nameplate">The Night Courier</div>
<div class="hpbar"><div class="fill" style="width:${(S.hp / S.maxHp) * 100}%"></div>
<div class="hptext">${S.hp} / ${S.maxHp} HP</div></div>
<div class="status-row">${statusChips(c, true)}</div>
</div>
<div class="enemy-side">${enemies}</div>
</div>
<div class="combat-log">${esc(S.log)}${targeting ? " — now click an enemy." : ""}</div>
<div class="hand-zone">
<div class="energy-orb"><span class="energy-num">${c.energy}</span><span class="energy-label">Energy</span></div>
<div class="pile"><div class="pile-stack">✉</div>Draw pile<br><b>${c.drawPile.length}</b></div>
<div class="hand">${hand || `<p style="color:var(--ink-dim);align-self:center">No cards in hand — end the turn.</p>`}</div>
<div class="pile"><div class="pile-stack">↩</div>Discard<br><b>${c.discard.length}</b>${c.exhaust.length ? `<br>Exhausted <b>${c.exhaust.length}</b>` : ""}</div>
<button class="end-turn" id="btn-end" type="button">End turn ➤</button>
</div></div>`;
screenEl.querySelectorAll("[data-card]").forEach((el) => {
el.onclick = () => clickCard(Number(el.dataset.card));
});
screenEl.querySelectorAll("[data-enemy-index]").forEach((el) => {
el.onclick = () => {
const card = c.hand.find((x) => x.uid === c.selected);
const enemy = c.enemies[Number(el.dataset.enemyIndex)];
if (card && enemy.hp > 0) playCard(card, enemy);
};
});
document.getElementById("btn-end").onclick = endTurn;
}
function clickCard(cardUid) {
const c = S.combat;
const card = c.hand.find((x) => x.uid === cardUid);
if (!card) return;
if (cardCost(card) > c.energy) { toast("Not enough Energy for that card."); return; }
if (cardDef(card).target === "enemy") {
const alive = c.enemies.filter((e) => e.hp > 0);
if (alive.length === 1) playCard(card, alive[0]);
else { c.selected = c.selected === cardUid ? null : cardUid; sfx.card(); render(); }
} else playCard(card, null);
}
function renderReward() {
const r = S.reward;
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel" style="text-align:center">
<h2>Delivered! <span style="color:var(--gold)">+${r.gold} gold</span></h2>
<p class="panel-sub">${r.relic ? `Relic claimed: <b style="color:var(--gold)">${RELICS[r.relic].glyph} ${RELICS[r.relic].name}</b> — ${RELICS[r.relic].text}<br>` : ""}
Choose one letter to add to your deck (${S.deck.length} cards), or travel light.</p>
<div class="choice-row">${r.choices.map((card) => cardHTML(card, "choice-card", `data-reward="${card.uid}" role="button" tabindex="0"`)).join("")}</div>
<div class="panel-actions"><button class="ghost-btn" id="btn-skip" type="button">Skip — keep the deck lean</button></div>
</div></div>`;
screenEl.querySelectorAll("[data-reward]").forEach((el) => {
el.onclick = () => {
const card = r.choices.find((x) => x.uid === Number(el.dataset.reward));
S.deck.push(card); sfx.coin();
backToMap(`${cardDef(card).name} added to your deck.`);
};
});
document.getElementById("btn-skip").onclick = () => backToMap("You travel light.");
}
function renderRest() {
const heal = Math.round(S.maxHp * 0.3);
const upgradable = S.deck.filter((c) => !c.upgraded);
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel">
<h2>☾ Lantern Rest</h2>
<p class="panel-sub">A sheltered hollow, a kettle, and ten quiet minutes. HP ${S.hp}/${S.maxHp}.</p>
<button class="option-btn" id="rest-heal" type="button"><b>Sleep by the lantern</b> — heal ${heal} HP.</button>
<button class="option-btn" id="rest-upgrade" type="button" ${upgradable.length ? "" : "disabled"}><b>Work by lamplight</b> — upgrade a card in your deck.</button>
<div id="rest-cards"></div>
</div></div>`;
document.getElementById("rest-heal").onclick = () => {
S.hp = Math.min(S.maxHp, S.hp + heal); sfx.bell();
backToMap(`You wake steadier. HP ${S.hp}/${S.maxHp}.`);
};
const upBtn = document.getElementById("rest-upgrade");
if (upBtn) upBtn.onclick = () => {
document.getElementById("rest-cards").innerHTML =
`<p class="panel-sub" style="margin-top:14px">Choose a card to upgrade:</p>
<div class="deck-grid">${upgradable.map((card) => cardHTML(card, "choice-card", `data-upgrade="${card.uid}" role="button" tabindex="0"`)).join("")}</div>`;
document.querySelectorAll("[data-upgrade]").forEach((el) => {
el.onclick = () => {
const card = S.deck.find((x) => x.uid === Number(el.dataset.upgrade));
card.upgraded = true; sfx.coin();
backToMap(`${cardDef(card).name} upgraded.`);
};
});
};
}
function renderShop() {
const shop = S.shop;
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel" style="text-align:center">
<h2>⚖ The Night Market</h2>
<p class="panel-sub">Moths trade in lamplight and small change. You carry <b style="color:var(--gold)">${S.gold} gold</b>.</p>
<div class="shop-grid">${shop.cards.map((item, i) => `<div class="shop-item">
${item.sold ? `<div class="card" style="display:grid;place-items:center;color:#8a6f45">SOLD</div>` : cardHTML(item.card, "choice-card", `data-shop="${i}" role="button" tabindex="0"`)}
<div class="price-tag">${item.sold ? "—" : `⬤ ${item.price} gold`}</div></div>`).join("")}</div>
<div class="panel-actions">
<button class="ghost-btn" id="shop-heal" type="button" ${shop.healed || S.gold < 40 ? "disabled" : ""}>Hot soup — heal 18 HP (40 gold)</button>
<button class="big-btn" id="shop-leave" type="button" style="font-size:17px;padding:11px 32px">Back to the route</button>
</div></div></div>`;
screenEl.querySelectorAll("[data-shop]").forEach((el) => {
el.onclick = () => {
const item = shop.cards[Number(el.dataset.shop)];
if (S.gold < item.price) { toast("Not enough gold."); return; }
S.gold -= item.price; item.sold = true; S.deck.push(item.card); sfx.coin(); render();
};
});
const healBtn = document.getElementById("shop-heal");
if (healBtn) healBtn.onclick = () => {
S.gold -= 40; shop.healed = true; S.hp = Math.min(S.maxHp, S.hp + 18); render();
};
document.getElementById("shop-leave").onclick = () => backToMap();
}
function renderEvent() {
if (S.eventDone) {
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel" style="text-align:center">
<h2>? Strange Post</h2><p class="panel-sub" style="font-size:17px">${esc(S.eventDone)}</p>
<div class="panel-actions"><button class="big-btn" id="event-leave" type="button" style="font-size:17px;padding:11px 32px">Back to the route</button></div>
</div></div>`;
document.getElementById("event-leave").onclick = () => backToMap();
return;
}
screenEl.innerHTML = `<div class="panel-wrap"><div class="panel">
<h2>? Strange Post</h2>
<p class="panel-sub">A letter with no sender, warm as fresh bread, addressed to you in your own handwriting.</p>
<button class="option-btn" id="event-open" type="button"><b>Open it</b> — gain a random rare card, but the valley notices (lose 6 HP).</button>
<button class="option-btn" id="event-sell" type="button"><b>Sell it unopened</b> — a moth collector pays 65 gold, no questions.</button>
<button class="option-btn" id="event-burn" type="button"><b>Burn it for warmth</b> — heal 12 HP and upgrade a random card.</button>
</div></div>`;
document.getElementById("event-open").onclick = () => {
const rares = REWARD_POOL.filter((id) => CARDS[id].rarity === "rare");
const card = makeCard(pick(rares));
S.deck.push(card); S.hp = Math.max(1, S.hp - 6);
S.eventDone = `Inside: tomorrow's route, and ${cardDef(card).name} folded into the margin. It joins your deck. The valley takes 6 HP for the peek.`;
render();
};
document.getElementById("event-sell").onclick = () => {
S.gold += 65; S.stats.goldEarned += 65; sfx.coin();
S.eventDone = "The collector weighs it, smiles with too many teeth, and pays 65 gold.";
render();
};
document.getElementById("event-burn").onclick = () => {
S.hp = Math.min(S.maxHp, S.hp + 12);
const candidates = S.deck.filter((c) => !c.upgraded);
let note = "";
if (candidates.length) { const card = pick(candidates); card.upgraded = true; note = ` By its light you improve ${cardDef(card).name}.`; }
S.eventDone = `It burns blue and kind. You heal 12 HP.${note}`;
render();
};
}
function renderEnd() {
const won = S.screen === "victory";
const minutes = Math.max(1, Math.round((Date.now() - S.startedAt) / 60000));
screenEl.innerHTML = `<div class="end-wrap">
<div class="turn-banner">${won ? "Dawn delivered" : "The route ends here"}</div>
<h2 class="end-title">${won ? "☀ FIRST LIGHT" : "✉ UNDELIVERED"}</h2>
<p class="game-sub">${won
? "The Undelivered opens at last — and inside is only morning. The valley wakes, every letter home."
: "Your lantern gutters out on the valley road. Somewhere, a letter waits for the next courier."}</p>
<div class="end-stats">
<span><b>${S.stats.battles}</b>battles won</span>
<span><b>${S.deck.length}</b>cards in deck</span>
<span><b>${S.relics.length}</b>relics</span>
<span><b>${S.stats.cardsPlayed}</b>cards played</span>
<span><b>${minutes} min</b>on the route</span>
</div>
<button class="big-btn" id="btn-again" type="button">Run the route again</button>
</div>`;
document.getElementById("btn-again").onclick = () => {
newRun(Math.floor(Math.random() * 900000) + 1000); render();
};
if (won) sfx.win();
}

// ---------- overlays ----------
function toast(message) {
toastEl.textContent = message;
toastEl.classList.remove("hidden");
clearTimeout(toastEl._timer);
toastEl._timer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
}
function closeOverlay() { overlayEl.classList.add("hidden"); overlayEl.innerHTML = ""; }
function showDeck() {
if (!S) { toast("Start a run first — your deck is waiting."); return; }
const sorted = S.deck.slice().sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name));
overlayEl.innerHTML = `<div class="panel" style="max-width:1120px">
<h2>Your deck — ${S.deck.length} cards</h2>
<p class="panel-sub">Every letter you have earned on this route. Click anywhere to close.</p>
<div class="deck-grid">${sorted.map((card) => cardHTML(card)).join("")}</div></div>`;
overlayEl.classList.remove("hidden");
overlayEl.onclick = closeOverlay;
}
function showMapOverlay() {
if (!S) { toast("Start a run first."); return; }
if (S.screen === "map") return;
const keep = S.screen;
overlayEl.innerHTML = `<div class="panel" style="max-width:1120px"><h2>The valley route</h2>
<p class="panel-sub">Stop ${S.currentNode ? nodeById(S.currentNode).floor + 1 : 0} of 9. Click anywhere to return.</p>
<div class="map-board" id="overlay-map"></div></div>`;
overlayEl.classList.remove("hidden");
const board = document.getElementById("overlay-map");
let edges = "";
for (const node of S.map.nodes) for (const nextId of node.next) {
const t = nodeById(nextId);
edges += `<line x1="${node.x}%" y1="${node.y}%" x2="${t.x}%" y2="${t.y}%" stroke="rgba(220,228,255,0.4)" stroke-width="2.5" stroke-dasharray="7 7"></line>`;
}
board.innerHTML = `<svg>${edges}</svg>` + S.map.nodes.map((node) => {
const info = NODE_TYPES[node.type];
return `<div class="map-node ${node.type === "boss" ? "boss-node" : ""} ${S.visited.has(node.id) ? "visited" : ""} ${S.currentNode === node.id ? "current" : ""}"
style="left:${node.x}%;top:${node.y}%"><span>${info.glyph}</span><span class="node-label">${info.label}</span></div>`;
}).join("");
overlayEl.onclick = () => { closeOverlay(); S.screen = keep; };
}
function showHelp() {
overlayEl.innerHTML = `<div class="panel" style="max-width:720px">
<h2>How to play</h2>
<ul class="help-list">
<li><b>Goal:</b> cross 9 stops on the route map and defeat The Undelivered.</li>
<li><b>Combat:</b> you have 3 Energy each turn. Click a card to play it; attack cards then ask you to click an enemy (with one enemy, they fire at once).</li>
<li><b>Intents:</b> the pill above each enemy is exactly what it will do next — plan your Block around it.</li>
<li><b>Ember</b> burns enemies at the start of their turn. <b>Vulnerable</b> takes +50% damage. <b>Weak</b> deals −25%. <b>Might</b> adds damage to every hit.</li>
<li><b>Deckbuilding:</b> after each battle, draft 1 of 3 cards or skip. Elites grant relics, rests heal or upgrade, markets sell cards.</li>
<li><b>Keys:</b> 1–9 play cards, E ends the turn, D views your deck, M views the route, Esc closes panels.</li>
</ul>
<div class="panel-actions"><button class="big-btn" id="help-close" type="button" style="font-size:16px;padding:10px 30px">Got it</button></div>
</div>`;
overlayEl.classList.remove("hidden");
document.getElementById("help-close").onclick = closeOverlay;
overlayEl.onclick = (e) => { if (e.target === overlayEl) closeOverlay(); };
}
document.getElementById("btn-deck").onclick = showDeck;
document.getElementById("btn-map").onclick = showMapOverlay;
document.getElementById("btn-help").onclick = showHelp;
document.getElementById("btn-sound").onclick = (e) => {
soundOn = !soundOn;
e.target.textContent = soundOn ? "Sound on" : "Sound off";
};
document.addEventListener("keydown", (e) => {
if (e.key === "Escape") { closeOverlay(); if (S && S.combat) { S.combat.selected = null; render(); } return; }
if (!overlayEl.classList.contains("hidden")) return;
if (!S) { if (e.key === "Enter") document.getElementById("btn-start")?.click(); return; }
const key = e.key.toLowerCase();
if (key === "d") showDeck();
else if (key === "m") showMapOverlay();
else if (S.screen === "combat" && (key === "e" || key === "Enter")) endTurn();
else if (S.screen === "combat" && /^[1-9]$/.test(key)) {
const card = S.combat.hand[Number(key) - 1];
if (card) clickCard(card.uid);
}
});

// ---------- screenshot scenes: real states, staged through the real rules ----------
function stageShot(name) {
newRun(20261213);
if (name === "map") {
S.deck.push(makeCard("emberStamp"), makeCard("paperstorm", true), makeCard("waxwing"), makeCard("heavyParcel"));
S.relics.push("mothLantern", "ironStamp");
S.gold = 118; S.hp = 58;
const first = S.map.byFloor[0][1];
S.visited.add(first.id);
const second = nodeById(first.next[0]);
S.visited.add(second.id);
S.currentNode = second.id;
S.screen = "map";
} else if (name === "reward") {
S.deck.push(makeCard("emberStamp"), makeCard("waxwing"));
S.relics.push("ironStamp");
S.gold = 96; S.hp = 61;
S.visited.add(S.map.byFloor[0][1].id);
S.currentNode = S.map.byFloor[0][1].id;
S.reward = { gold: 27, relic: null, choices: [makeCard("bellToll"), makeCard("moonlitRoute"), makeCard("fortifiedSatchel")] };
S.screen = "reward";
} else if (name === "boss") {
S.deck.push(makeCard("secondDawn", true), makeCard("constellation"), makeCard("steadyHand"),
makeCard("ironPostbox", true), makeCard("emberStamp", true), makeCard("bellToll"));
S.relics.push("mothLantern", "dawnCompass", "paperCrown");
S.gold = 74; S.hp = 54; S.maxHp = 84;
for (let f = 0; f < 8; f++) S.visited.add(S.map.byFloor[f][0].id);
const boss = S.map.byFloor[8][0];
S.currentNode = boss.id; S.visited.add(boss.id);
startCombat(boss);
S.combat.enemies[0].hp = 96;
S.combat.enemies[0].ember = 6;
S.combat.enemies[0].vuln = 2;
S.combat.block = 11; S.combat.might = 2; S.combat.turn = 4;
S.combat.hand = [makeCard("secondDawn", true), makeCard("waxwing"), makeCard("emberStamp", true), makeCard("defend", true), makeCard("courierRush")];
S.combat.energy = 3;
S.log = "Turn 4 against The Undelivered — its seal is cracking.";
} else {
S.deck.push(makeCard("emberStamp"), makeCard("paperstorm"));
S.relics.push("mothLantern");
S.gold = 83;
const node = { id: "shot", floor: 3, index: 0, type: "battle", next: [], x: 40, y: 50 };
S.currentNode = S.map.byFloor[0][1].id;
S.visited.add(S.currentNode);
startCombat(node);
S.combat.enemies = [
{ id: "bellWraith", def: ENEMIES.bellWraith, name: "Bell Wraith", hp: 31, maxHp: 45, block: 0, ember: 4, vuln: 1, weak: 0, might: 0, intent: ENEMIES.bellWraith.moves[0], moveIndex: 1 },
{ id: "inkMoth", def: ENEMIES.inkMoth, name: "Ink Moth", hp: 22, maxHp: 32, block: 0, ember: 0, vuln: 0, weak: 1, might: 0, intent: ENEMIES.inkMoth.moves[1], moveIndex: 2 },
];
S.combat.hand = [makeCard("lanternSwing"), makeCard("defend"), makeCard("emberStamp"), makeCard("paperstorm"), makeCard("strike", true)];
S.combat.block = 5; S.combat.turn = 2; S.combat.energy = 3;
S.log = "Turn 2 — the Bell Wraith will toll for 10. Block, burn, or finish it?";
}
render();
}
const shot = params.get("shot");
if (shot) stageShot(shot);
else render();
