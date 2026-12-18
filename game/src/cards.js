// Aetherbound card pool. Every card is original: four aether schools (Ember, Tide, Thorn, Void),
// creatures that hold the board, and spells that bend a duel. Keywords:
//   rush   — may attack the turn it is played
//   guard  — enemies must attack this creature before others or the hero
//   lifesteal — damage it deals also heals its hero
//   ward   — the first spell or damage instance against it is negated
//   frenzy — attacks twice each turn
//   onPlay — a small battlecry resolved when the card enters play

export const SCHOOLS = {
  ember: { name: 'Ember', hue: '#ff7a3c', deep: '#7a2408', glyph: 'flame' },
  tide: { name: 'Tide', hue: '#3cc8ff', deep: '#0a3d66', glyph: 'wave' },
  thorn: { name: 'Thorn', hue: '#7fe07a', deep: '#1d4d1a', glyph: 'leaf' },
  void: { name: 'Void', hue: '#c07aff', deep: '#3a1466', glyph: 'moon' },
};

const c = (id, name, school, cost, atk, hp, rarity, text, art, extra = {}) =>
  ({ id, name, school, cost, atk, hp, rarity, text, art, kind: 'creature', ...extra });
const s = (id, name, school, cost, rarity, text, art, effect, extra = {}) =>
  ({ id, name, school, cost, rarity, text, art, kind: 'spell', effect, ...extra });

export const CARDS = [
  // ---- Ember: speed and fire ----
  c('cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, 'common', 'Rush.', 'imp', { rush: true }),
  c('ash-rider', 'Ashen Rider', 'ember', 3, 4, 2, 'common', 'Rush.', 'rider', { rush: true }),
  c('forge-golem', 'Forgeheart Golem', 'ember', 5, 5, 6, 'rare', 'Guard.', 'golem', { guard: true }),
  c('pyre-phoenix', 'Pyre Phoenix', 'ember', 6, 6, 5, 'epic', 'Rush. On play: deal 2 damage to all enemy creatures.', 'phoenix',
    { rush: true, onPlay: { kind: 'aoeEnemy', amount: 2 } }),
  c('magma-titan', 'Magma Titan', 'ember', 8, 9, 9, 'legendary', 'Guard. On play: deal 3 damage to the enemy hero.', 'titan',
    { guard: true, onPlay: { kind: 'face', amount: 3 } }),
  s('kindle-bolt', 'Kindle Bolt', 'ember', 1, 'common', 'Deal 3 damage to any target.', 'bolt', { kind: 'damage', amount: 3, target: 'any' }),
  s('wildfire', 'Wildfire Waltz', 'ember', 4, 'rare', 'Deal 3 damage to all enemy creatures.', 'wildfire', { kind: 'aoeEnemy', amount: 3 }),
  s('ember-surge', 'Ember Surge', 'ember', 2, 'common', 'Give a friendly creature +3 Attack this turn.', 'surge', { kind: 'buffAtk', amount: 3, target: 'ally' }),

  // ---- Tide: control, shields and draw ----
  c('mist-sprite', 'Mist Sprite', 'tide', 1, 1, 2, 'common', 'On play: draw a card.', 'sprite', { onPlay: { kind: 'draw', amount: 1 } }),
  c('reef-sentinel', 'Reef Sentinel', 'tide', 3, 2, 5, 'common', 'Guard. Ward.', 'sentinel', { guard: true, ward: true }),
  c('storm-drake', 'Storm Drake', 'tide', 5, 5, 5, 'rare', 'On play: deal 2 damage to any target.', 'drake',
    { onPlay: { kind: 'damage', amount: 2, target: 'any' } }),
  c('abyss-leviathan', 'Abyss Leviathan', 'tide', 8, 8, 10, 'legendary', 'Guard. Ward.', 'leviathan', { guard: true, ward: true }),
  s('frost-shackle', 'Frost Shackle', 'tide', 2, 'common', 'Freeze an enemy creature: it skips its next attack. Draw a card.', 'frost',
    { kind: 'freeze', target: 'enemyCreature', draw: 1 }),
  s('tidal-insight', 'Tidal Insight', 'tide', 3, 'rare', 'Draw 2 cards. Gain 4 Shield.', 'insight', { kind: 'drawShield', draw: 2, shield: 4 }),
  s('maelstrom', 'Maelstrom', 'tide', 6, 'epic', 'Deal 4 damage to all creatures.', 'maelstrom', { kind: 'aoeAll', amount: 4 }),

  // ---- Thorn: growth and healing ----
  c('briar-cub', 'Briar Cub', 'thorn', 1, 1, 3, 'common', 'Guard.', 'cub', { guard: true }),
  c('grove-warden', 'Grove Warden', 'thorn', 4, 3, 6, 'rare', 'Guard. On play: heal your hero for 4.', 'warden',
    { guard: true, onPlay: { kind: 'heal', amount: 4 } }),
  c('thorn-hydra', 'Thorn Hydra', 'thorn', 6, 5, 8, 'epic', 'Frenzy: attacks twice each turn.', 'hydra', { frenzy: true }),
  c('worldroot', 'Worldroot Ancient', 'thorn', 9, 8, 12, 'legendary', 'Guard. Lifesteal.', 'ancient', { guard: true, lifesteal: true }),
  s('bloom', 'Sudden Bloom', 'thorn', 2, 'common', 'Heal your hero for 6. Draw a card.', 'bloom', { kind: 'healDraw', heal: 6, draw: 1 }),
  s('vine-lash', 'Vine Lash', 'thorn', 2, 'common', 'Deal 2 damage to an enemy creature and gain 2 Shield.', 'lash',
    { kind: 'damageShield', amount: 2, shield: 2, target: 'enemyCreature' }),
  s('overgrowth', 'Overgrowth', 'thorn', 4, 'rare', 'Give all friendly creatures +2/+2.', 'overgrowth', { kind: 'buffAll', atk: 2, hp: 2 }),

  // ---- Void: drain and dread ----
  c('gloom-stalker', 'Gloom Stalker', 'void', 2, 3, 2, 'common', 'Lifesteal.', 'stalker', { lifesteal: true }),
  c('hex-knight', 'Hexbound Knight', 'void', 4, 4, 4, 'rare', 'Ward. Lifesteal.', 'knight', { ward: true, lifesteal: true }),
  c('night-terror', 'Night Terror', 'void', 5, 6, 4, 'rare', 'Rush. Lifesteal.', 'terror', { rush: true, lifesteal: true }),
  c('crown-eater', 'The Crown-Eater', 'void', 9, 10, 10, 'legendary', 'On play: drain 4 Health from the enemy hero.', 'crowneater',
    { onPlay: { kind: 'drain', amount: 4 } }),
  s('soul-siphon', 'Soul Siphon', 'void', 3, 'common', 'Drain 3 Health from the enemy hero.', 'siphon', { kind: 'drain', amount: 3 }),
  s('unmake', 'Unmake', 'void', 5, 'epic', 'Destroy an enemy creature.', 'unmake', { kind: 'destroy', target: 'enemyCreature' }),
  s('dark-pact', 'Dark Pact', 'void', 2, 'rare', 'Draw 2 cards. Take 2 damage.', 'pact', { kind: 'drawHurt', draw: 2, hurt: 2 }),

  // ---- Neutral relics of the shattered crown ----
  c('shard-golem', 'Crownshard Golem', 'void', 4, 4, 5, 'rare', 'Guard.', 'shardgolem', { guard: true }),
  s('aether-shield', 'Aether Shield', 'tide', 1, 'common', 'Gain 5 Shield.', 'shield', { kind: 'shield', amount: 5 }),
  s('second-wind', 'Second Wind', 'thorn', 1, 'common', 'Draw a card. Gain 1 Aether this turn.', 'wind', { kind: 'drawMana', draw: 1, mana: 1 }),
];

export const BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// The player's starting deck: a balanced 30-card mix of all four schools.
export const STARTER_DECK = [
  'cinder-imp', 'cinder-imp', 'mist-sprite', 'mist-sprite', 'briar-cub', 'briar-cub',
  'kindle-bolt', 'kindle-bolt', 'aether-shield', 'bloom',
  'gloom-stalker', 'gloom-stalker', 'ash-rider', 'reef-sentinel', 'frost-shackle', 'vine-lash',
  'grove-warden', 'hex-knight', 'shard-golem', 'wildfire', 'tidal-insight', 'soul-siphon',
  'forge-golem', 'storm-drake', 'night-terror', 'overgrowth',
  'pyre-phoenix', 'thorn-hydra', 'maelstrom', 'magma-titan',
];

// Wardens guard the shards of the crown. Each is stronger, with its own deck flavour.
export const WARDENS = [
  {
    name: 'Sister Pyra', title: 'Warden of the First Ember', hp: 26, school: 'ember', portrait: 'pyra',
    taunt: 'The crown burned for a reason, little duelist.',
    deck: ['cinder-imp', 'cinder-imp', 'cinder-imp', 'ash-rider', 'ash-rider', 'kindle-bolt', 'kindle-bolt',
      'ember-surge', 'ember-surge', 'briar-cub', 'gloom-stalker', 'forge-golem', 'forge-golem', 'wildfire',
      'soul-siphon', 'shard-golem', 'pyre-phoenix', 'storm-drake', 'night-terror', 'magma-titan',
      'mist-sprite', 'frost-shackle', 'grove-warden', 'aether-shield', 'bloom', 'hex-knight'],
  },
  {
    name: 'Lord Marrowtide', title: 'Warden of the Drowned Deep', hp: 32, school: 'tide', portrait: 'marrow',
    taunt: 'Every tide returns what the crown has taken.',
    deck: ['mist-sprite', 'mist-sprite', 'reef-sentinel', 'reef-sentinel', 'frost-shackle', 'frost-shackle',
      'tidal-insight', 'tidal-insight', 'aether-shield', 'aether-shield', 'briar-cub', 'grove-warden',
      'storm-drake', 'storm-drake', 'shard-golem', 'hex-knight', 'maelstrom', 'abyss-leviathan',
      'gloom-stalker', 'soul-siphon', 'kindle-bolt', 'ash-rider', 'forge-golem', 'vine-lash', 'bloom', 'unmake'],
  },
  {
    name: 'The Crown-Eater', title: 'Usurper of the Shattered Throne', hp: 38, school: 'void', portrait: 'eater',
    taunt: 'I ate the crown. Come and be dessert.',
    deck: ['gloom-stalker', 'gloom-stalker', 'hex-knight', 'hex-knight', 'night-terror', 'night-terror',
      'soul-siphon', 'soul-siphon', 'dark-pact', 'unmake', 'unmake', 'shard-golem', 'shard-golem',
      'cinder-imp', 'ash-rider', 'kindle-bolt', 'wildfire', 'pyre-phoenix', 'thorn-hydra',
      'worldroot', 'crown-eater', 'magma-titan', 'maelstrom', 'tidal-insight', 'grove-warden', 'frost-shackle'],
  },
];

// Cards offered as draft rewards between wardens (rarer, splashier).
export const DRAFT_POOL = [
  'pyre-phoenix', 'thorn-hydra', 'abyss-leviathan', 'worldroot', 'crown-eater', 'magma-titan',
  'unmake', 'maelstrom', 'overgrowth', 'tidal-insight', 'night-terror', 'storm-drake',
  'forge-golem', 'hex-knight', 'wildfire', 'soul-siphon',
];
