// Lanternfall Post — card, enemy and relic definitions.
// Every name, creature and effect here was invented for this game: a night courier
// carries the last letters of dawn across a valley that does not want them delivered.

export const CARDS = {
strike: { name: "Postmark Strike", cost: 1, type: "Attack", rarity: "starter", target: "enemy", glyph: "✉", hue: 18,
fx: { dmg: 6 }, up: { dmg: 9 }, flavor: "Stamped, sealed, delivered." },
defend: { name: "Wax Seal", cost: 1, type: "Skill", rarity: "starter", target: "self", glyph: "⬢", hue: 38,
fx: { block: 5 }, up: { block: 8 }, flavor: "Nothing gets through unopened." },
lanternSwing: { name: "Lantern Swing", cost: 1, type: "Attack", rarity: "starter", target: "enemy", glyph: "✦", hue: 45,
fx: { dmg: 7, draw: 1 }, up: { dmg: 10, draw: 1 }, flavor: "Light first. Questions later." },
doublePostmark: { name: "Double Postmark", cost: 1, type: "Attack", rarity: "common", target: "enemy", glyph: "✉✉", hue: 18,
fx: { dmg: 4, hits: 2 }, up: { dmg: 6, hits: 2 }, flavor: "Once for the sender. Once for you." },
emberStamp: { name: "Ember Stamp", cost: 1, type: "Attack", rarity: "common", target: "enemy", glyph: "♨", hue: 8,
fx: { ember: 4 }, up: { ember: 6 }, flavor: "It keeps burning after you leave." },
courierRush: { name: "Courier's Rush", cost: 0, type: "Attack", rarity: "common", target: "enemy", glyph: "➤", hue: 160,
fx: { dmg: 3, draw: 1 }, up: { dmg: 5, draw: 1 }, flavor: "The route will not wait." },
paperstorm: { name: "Paperstorm", cost: 1, type: "Attack", rarity: "common", target: "all", glyph: "❋", hue: 200,
fx: { dmg: 4 }, up: { dmg: 6 }, flavor: "A hundred letters, none of them kind." },
sealedOrders: { name: "Sealed Orders", cost: 1, type: "Skill", rarity: "common", target: "self", glyph: "✎", hue: 220,
fx: { draw: 2 }, up: { draw: 3 }, flavor: "Open only in an emergency." },
waxwing: { name: "Waxwing Guard", cost: 1, type: "Skill", rarity: "common", target: "self", glyph: "🕊", hue: 90,
fx: { block: 5, draw: 1 }, up: { block: 8, draw: 1 }, flavor: "Small wings, steady heart." },
fragileInk: { name: "Fragile Ink", cost: 1, type: "Skill", rarity: "common", target: "enemy", glyph: "◍", hue: 275,
fx: { vuln: 2, weak: 1 }, up: { vuln: 3, weak: 2 }, flavor: "Handle with care. It will not." },
kindling: { name: "Kindling", cost: 0, type: "Skill", rarity: "common", target: "self", glyph: "♧", hue: 30,
fx: { energy: 1, exhaust: true }, up: { energy: 2, exhaust: true }, flavor: "One bright minute, well spent." },
heavyParcel: { name: "Heavy Parcel", cost: 2, type: "Attack", rarity: "uncommon", target: "enemy", glyph: "▣", hue: 24,
fx: { dmg: 14 }, up: { dmg: 19 }, flavor: "Fragile. Contents: regret." },
ironPostbox: { name: "Iron Postbox", cost: 2, type: "Skill", rarity: "uncommon", target: "self", glyph: "▤", hue: 210,
fx: { block: 14 }, up: { block: 19 }, flavor: "Rain, teeth and time bounce off." },
returnSender: { name: "Return to Sender", cost: 1, type: "Skill", rarity: "uncommon", target: "self", glyph: "↩", hue: 190,
fx: { block: 6, thorns: 4 }, up: { block: 9, thorns: 6 }, flavor: "Address unknown. Attitude known." },
steadyHand: { name: "Steady Hand", cost: 1, type: "Power", rarity: "uncommon", target: "self", glyph: "✋", hue: 130,
fx: { might: 2, exhaust: true }, up: { might: 3, exhaust: true }, flavor: "Every letter lands where it should." },
moonlitRoute: { name: "Moonlit Route", cost: 2, type: "Power", rarity: "rare", target: "self", glyph: "☾", hue: 250,
fx: { energyEachTurn: 1, exhaust: true }, up: { cost: 1, energyEachTurn: 1, exhaust: true }, flavor: "The road lights itself for you." },
bellToll: { name: "Bell Toll", cost: 2, type: "Attack", rarity: "uncommon", target: "all", glyph: "♩", hue: 45,
fx: { dmg: 9, weakAll: 1 }, up: { dmg: 12, weakAll: 2 }, flavor: "The valley hears it. The valley flinches." },
ashenEnvelope: { name: "Ashen Envelope", cost: 1, type: "Attack", rarity: "uncommon", target: "enemy", glyph: "✉", hue: 0,
fx: { ember: 7, selfDmg: 2, exhaust: true }, up: { ember: 10, selfDmg: 2, exhaust: true }, flavor: "Some news burns the messenger." },
glassStamp: { name: "Glass Stamp", cost: 1, type: "Attack", rarity: "uncommon", target: "enemy", glyph: "◆", hue: 175,
fx: { dmg: 11, selfDmg: 2 }, up: { dmg: 15, selfDmg: 2 }, flavor: "Beautiful, sharp, one use only." },
fortifiedSatchel: { name: "Fortified Satchel", cost: 1, type: "Skill", rarity: "uncommon", target: "self", glyph: "▦", hue: 100,
fx: { block: 8, retain: true }, up: { block: 12, retain: true }, flavor: "Your guard stays packed and ready." },
firstLight: { name: "First Light", cost: 2, type: "Skill", rarity: "rare", target: "self", glyph: "☀", hue: 50,
fx: { heal: 7, draw: 1, exhaust: true }, up: { heal: 11, draw: 1, exhaust: true }, flavor: "Dawn, delivered early." },
secondDawn: { name: "Second Dawn", cost: 3, type: "Attack", rarity: "rare", target: "enemy", glyph: "☀", hue: 35,
fx: { dmg: 19, heal: 4 }, up: { dmg: 25, heal: 6 }, flavor: "If the first dawn fails, send another." },
constellation: { name: "Constellation Post", cost: 2, type: "Attack", rarity: "rare", target: "all", glyph: "✧", hue: 265,
fx: { dmg: 7, emberAll: 3 }, up: { dmg: 9, emberAll: 4 }, flavor: "Every star is a sorting office." },
};

export const REWARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== "starter");

export const ENEMIES = {
inkMoth: { name: "Ink Moth", hp: 30, kind: "moth", hue: 275,
moves: [ { kind: "attack", dmg: 7, label: "Wing buffet" }, { kind: "attack", dmg: 5, hits: 2, label: "Ink flurry" }, { kind: "debuff", weak: 1, label: "Blotting dust" } ] },
bellWraith: { name: "Bell Wraith", hp: 42, kind: "bell", hue: 45,
moves: [ { kind: "attack", dmg: 10, label: "Tolling strike" }, { kind: "defend", block: 9, label: "Bronze hush" }, { kind: "buff", might: 2, label: "Gathering chime" } ] },
stampHound: { name: "Stamp Hound", hp: 34, kind: "hound", hue: 18,
moves: [ { kind: "attack", dmg: 8, label: "Parcel bite" }, { kind: "attack", dmg: 4, hits: 3, label: "Triple franking" }, { kind: "debuff", vuln: 1, label: "Marked for delivery" } ] },
postboxGolem: { name: "Postbox Golem", hp: 58, kind: "golem", hue: 205,
moves: [ { kind: "attack", dmg: 12, label: "Iron lid slam" }, { kind: "defend", block: 12, label: "Locked tight" }, { kind: "attack", dmg: 7, hits: 2, label: "Sorting arms" } ] },
waxWidow: { name: "Wax Widow", hp: 46, kind: "widow", hue: 330,
moves: [ { kind: "attack", dmg: 9, label: "Sealing kiss" }, { kind: "debuff", weak: 1, vuln: 1, label: "Mourning wax" }, { kind: "buff", might: 2, label: "Grief hardens" } ] },
undelivered: { name: "The Undelivered", hp: 132, kind: "boss", hue: 0,
moves: [ { kind: "attack", dmg: 17, label: "Dead-letter crush" }, { kind: "attack", dmg: 6, hits: 3, label: "Return, return, return" }, { kind: "debuff", weak: 1, vuln: 1, label: "Address erased" }, { kind: "defend", block: 16, might: 2, label: "Sealed forever" } ] },
};

export const RELICS = {
brassKey: { name: "Brass Sorting Key", glyph: "⚷", text: "Draw 2 extra cards on the first turn of each battle." },
mothLantern: { name: "Moth Lantern", glyph: "✦", text: "Your Ember burns 1 hotter whenever you apply it." },
waxHeart: { name: "Wax Heart", glyph: "♥", text: "Gain 12 maximum HP and heal 12." },
ironStamp: { name: "Iron Stamp", glyph: "▣", text: "Your first Attack each battle deals 5 extra damage." },
dawnCompass: { name: "Dawn Compass", glyph: "✧", text: "Gain 1 extra Energy on the first turn of each battle." },
paperCrown: { name: "Paper Crown", glyph: "♛", text: "Start each battle with 8 Block." },
};

export const NODE_TYPES = {
battle: { label: "Battle", glyph: "⚔", blurb: "Something guards the road." },
elite: { label: "Elite", glyph: "♜", blurb: "A hard fight, a relic if you win." },
rest: { label: "Lantern Rest", glyph: "☾", blurb: "Heal, or upgrade a card by lamplight." },
shop: { label: "Night Market", glyph: "⚖", blurb: "Spend gold on cards and supplies." },
event: { label: "Strange Post", glyph: "?", blurb: "A letter with no sender. Open it?" },
boss: { label: "The Undelivered", glyph: "✉", blurb: "The last delivery. End the run." },
};
