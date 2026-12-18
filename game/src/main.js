// Aetherbound — Duel of the Shattered Crown.
// A complete original card battler: build a deck across four aether schools, outplay
// three wardens in turn-based duels, draft a reward card after each victory, and
// reclaim the crown. Pure DOM + inline SVG + WebAudio; no libraries, no network.
//
// How a duel works:
//   * Each hero starts with a deck, a hand, and Aether (mana) that grows by 1 each
//     turn up to 10. Spend Aether to play creatures onto your 4-slot board and to
//     cast spells. Creatures attack once per turn (Frenzy: twice; Rush: immediately).
//   * Guard creatures must be attacked first. Ward negates the first damage a
//     creature would take. Lifesteal heals your hero. Frozen creatures skip a turn.
//   * School advantage: Ember burns Thorn, Thorn drinks Tide, Tide douses Ember —
//     the advantaged creature deals +1 damage in combat. Void stands apart.
//   * Reduce the warden to 0 Health (Shield absorbs damage first) to win the shard.

import { BY_ID, CARDS, DRAFT_POOL, SCHOOLS, STARTER_DECK, WARDENS } from './cards.js';
import { cardArt, crownArt, portraitArt } from './art.js';
import { sfx, startMusic } from './audio.js';

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const BEATS = { ember: 'thorn', thorn: 'tide', tide: 'ember' };
const RARITY = { common: '#b8c0d8', rare: '#3cc8ff', epic: '#c07aff', legendary: '#ffb02e' };
const KEYWORDS = [
  ['rush', 'Rush'], ['guard', 'Guard'], ['ward', 'Ward'],
  ['lifesteal', 'Lifesteal'], ['frenzy', 'Frenzy'],
];

let seed = Number(params.get('seed') || (Date.now() % 2147483647));
function rand() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const wait = (ms) => new Promise((r) => setTimeout(r, SHOT ? 0 : ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

let uidCounter = 1;
const G = {
  screen: 'title',
  difficulty: 'normal',
  showHelp: false,
  wardenIndex: 0,
  deckIds: [...STARTER_DECK],
  score: 0,
  stats: { turns: 0, damage: 0, cardsPlayed: 0, kills: 0, duelsWon: 0 },
  duel: null,
  draftChoices: [],
  lastResult: null,
};

function newHero({ name, title, hp, school, portrait, deckIds }) {
  return {
    name, title, hp, maxHp: hp, shield: 0, school, portrait,
    mana: 0, maxMana: 0, fatigue: 0,
    deck: shuffle(deckIds), hand: [], board: [null, null, null, null],
  };
}

function log(html, cls = '') {
  if (!G.duel) return;
  G.duel.log.push({ html, cls });
  if (G.duel.log.length > 40) G.duel.log.shift();
}

function announce(text) { statusEl.textContent = text; }

// ---------------------------------------------------------------- duel setup
function startRun() {
  G.wardenIndex = 0;
  G.deckIds = [...STARTER_DECK];
  G.score = 0;
  G.stats = { turns: 0, damage: 0, cardsPlayed: 0, kills: 0, duelsWon: 0 };
  startDuel();
}

function startDuel() {
  const warden = WARDENS[G.wardenIndex];
  const hpAdjust = G.difficulty === 'story' ? -6 : G.difficulty === 'legend' ? 6 : 0;
  const player = newHero({
    name: 'You, the Shardbearer', title: 'Claimant of the Shattered Crown',
    hp: 30, school: 'ember', portrait: 'hero', deckIds: G.deckIds,
  });
  const enemy = newHero({
    name: warden.name, title: warden.title,
    hp: Math.max(12, warden.hp + hpAdjust), school: warden.school,
    portrait: warden.portrait, deckIds: warden.deck,
  });
  if (G.difficulty === 'legend') enemy.shield = 4;
  G.duel = {
    player, enemy, warden, turn: 'player', busy: false, over: false,
    selection: null, pending: null, log: [], turnCount: 0,
    summoning: new Set(), taunt: warden.taunt,
  };
  // Opening hands, with a gentle guarantee of early plays for the player.
  for (let i = 0; i < 4; i++) { drawCard(player, true); drawCard(enemy, true); }
  ensurePlayableOpening(player);
  G.screen = 'duel';
  log(`<b>${esc(warden.name)}</b> guards shard ${G.wardenIndex + 1} of 3.`);
  beginTurn('player', true);
  banner(`Shard ${G.wardenIndex + 1} — ${warden.name}`);
  announce(`Duel against ${warden.name}. Your turn.`);
}

function ensurePlayableOpening(hero) {
  const cheap = hero.hand.filter((id) => BY_ID[id].cost <= 3).length;
  if (cheap >= 2) return;
  const deckCheap = hero.deck.findIndex((id) => BY_ID[id].cost <= 2);
  const handExpensive = hero.hand.findIndex((id) => BY_ID[id].cost > 3);
  if (deckCheap >= 0 && handExpensive >= 0) {
    [hero.hand[handExpensive], hero.deck[deckCheap]] = [hero.deck[deckCheap], hero.hand[handExpensive]];
  }
}

function drawCard(hero, silent = false) {
  if (hero.deck.length === 0) {
    hero.fatigue += 1;
    damageHero(hero, hero.fatigue, 'fatigue');
    log(`<b>${esc(hero.name)}</b> is out of cards — fatigue for ${hero.fatigue}.`, 'hurt');
    return null;
  }
  const id = hero.deck.pop();
  if (hero.hand.length >= 8) {
    log(`<b>${esc(hero.name)}</b>'s hand is full — ${esc(BY_ID[id].name)} burns away.`, 'hurt');
    return null;
  }
  hero.hand.push(id);
  if (!silent && hero === G.duel.player) sfx.draw();
  return id;
}

function beginTurn(side, first = false) {
  const duel = G.duel;
  const hero = duel[side];
  duel.turn = side;
  duel.selection = null;
  duel.pending = null;
  hero.maxMana = Math.min(10, hero.maxMana + 1);
  hero.mana = hero.maxMana;
  for (const c of hero.board) {
    if (!c) continue;
    c.tempAtk = 0;
    if (c.frozen) {
      c.frozen = false;
      c.attacksLeft = 0;
      log(`<b>${esc(BY_ID[c.cardId].name)}</b> thaws out and cannot attack.`);
    } else {
      c.attacksLeft = BY_ID[c.cardId].frenzy ? 2 : 1;
    }
  }
  if (!first) drawCard(hero);
  if (side === 'player') {
    duel.turnCount += 1;
    G.stats.turns += 1;
    sfx.turn();
  }
  render();
  checkEnd();
}

// ------------------------------------------------------------------- damage
function damageHero(hero, amount, source = '') {
  if (amount <= 0 || G.duel?.over) return 0;
  const absorbed = Math.min(hero.shield, amount);
  hero.shield -= absorbed;
  const dealt = amount - absorbed;
  hero.hp -= dealt;
  if (hero === G.duel.enemy && source !== 'fatigue') {
    G.stats.damage += amount;
    G.score += amount * 10;
  }
  return dealt;
}

function damageCreature(creature, amount) {
  if (amount <= 0) return 0;
  if (creature.ward) {
    creature.ward = false;
    log(`<b>${esc(BY_ID[creature.cardId].name)}</b>'s Ward negates the damage.`, 'good');
    floater(creatureAnchor(creature), 'WARD', 'shield');
    return 0;
  }
  creature.hp -= amount;
  return amount;
}

function cleanupDeaths() {
  const duel = G.duel;
  for (const side of ['player', 'enemy']) {
    duel[side].board = duel[side].board.map((c) => {
      if (c && c.hp <= 0) {
        log(`<b>${esc(BY_ID[c.cardId].name)}</b> is destroyed.`, side === 'enemy' ? 'good' : 'hurt');
        if (side === 'enemy') { G.stats.kills += 1; G.score += 60; }
        sfx.death();
        return null;
      }
      return c;
    });
  }
}

function checkEnd() {
  const duel = G.duel;
  if (!duel || duel.over) return false;
  if (duel.enemy.hp <= 0) { endDuel(true); return true; }
  if (duel.player.hp <= 0) { endDuel(false); return true; }
  return false;
}

function endDuel(won) {
  const duel = G.duel;
  duel.over = true;
  duel.busy = false;
  if (won) {
    G.stats.duelsWon += 1;
    const bonus = 500 + duel.player.hp * 15 + Math.max(0, 14 - duel.turnCount) * 40;
    G.score += G.difficulty === 'legend' ? Math.round(bonus * 1.5) : bonus;
    sfx.victory();
    if (G.wardenIndex >= WARDENS.length - 1) {
      G.screen = 'victory';
      G.lastResult = { won: true, final: true };
    } else {
      G.draftChoices = shuffle(DRAFT_POOL).slice(0, 3);
      G.screen = 'draft';
      G.lastResult = { won: true, final: false };
    }
  } else {
    sfx.defeat();
    G.screen = 'defeat';
    G.lastResult = { won: false, final: false };
  }
  render();
}

// ------------------------------------------------------------------ effects
// Resolve a spell / battlecry effect. `target` is {side, creature?} or null.
function resolveEffect(effect, casterSide, target) {
  const duel = G.duel;
  const me = duel[casterSide];
  const foe = duel[casterSide === 'player' ? 'enemy' : 'player'];
  const foeSide = casterSide === 'player' ? 'enemy' : 'player';
  switch (effect.kind) {
    case 'damage': {
      if (target?.creature) {
        damageCreature(target.creature, effect.amount);
        floater(creatureAnchor(target.creature), `-${effect.amount}`);
      } else if (target) {
        damageHero(duel[target.side], effect.amount);
        floater(heroAnchor(target.side), `-${effect.amount}`, '', true);
      }
      sfx.hit();
      break;
    }
    case 'damageShield': {
      if (target?.creature) {
        damageCreature(target.creature, effect.amount);
        floater(creatureAnchor(target.creature), `-${effect.amount}`);
      }
      me.shield += effect.shield;
      floater(heroAnchor(casterSide), `+${effect.shield} Shield`, 'shield');
      sfx.shield();
      break;
    }
    case 'aoeEnemy':
      for (const c of foe.board) if (c) { damageCreature(c, effect.amount); floater(creatureAnchor(c), `-${effect.amount}`); }
      sfx.hit();
      break;
    case 'aoeAll':
      for (const hero of [me, foe]) for (const c of hero.board) if (c) damageCreature(c, effect.amount);
      sfx.hit();
      break;
    case 'face':
      damageHero(foe, effect.amount);
      floater(heroAnchor(foeSide), `-${effect.amount}`, '', true);
      sfx.hit();
      break;
    case 'drain': {
      damageHero(foe, effect.amount);
      me.hp = Math.min(me.maxHp, me.hp + effect.amount);
      floater(heroAnchor(foeSide), `-${effect.amount}`, '', true);
      floater(heroAnchor(casterSide), `+${effect.amount}`, 'heal');
      sfx.heal();
      break;
    }
    case 'heal':
      me.hp = Math.min(me.maxHp, me.hp + effect.amount);
      floater(heroAnchor(casterSide), `+${effect.amount}`, 'heal');
      sfx.heal();
      break;
    case 'healDraw':
      me.hp = Math.min(me.maxHp, me.hp + effect.heal);
      floater(heroAnchor(casterSide), `+${effect.heal}`, 'heal');
      for (let i = 0; i < effect.draw; i++) drawCard(me);
      sfx.heal();
      break;
    case 'draw':
      for (let i = 0; i < effect.amount; i++) drawCard(me);
      break;
    case 'drawShield':
      for (let i = 0; i < effect.draw; i++) drawCard(me);
      me.shield += effect.shield;
      floater(heroAnchor(casterSide), `+${effect.shield} Shield`, 'shield');
      sfx.shield();
      break;
    case 'drawHurt':
      for (let i = 0; i < effect.draw; i++) drawCard(me);
      damageHero(me, effect.hurt);
      floater(heroAnchor(casterSide), `-${effect.hurt}`);
      break;
    case 'drawMana':
      for (let i = 0; i < effect.draw; i++) drawCard(me);
      me.mana += effect.mana;
      floater(heroAnchor(casterSide), `+${effect.mana} Aether`, 'shield');
      break;
    case 'shield':
      me.shield += effect.amount;
      floater(heroAnchor(casterSide), `+${effect.amount} Shield`, 'shield');
      sfx.shield();
      break;
    case 'freeze':
      if (target?.creature) {
        target.creature.frozen = true;
        target.creature.attacksLeft = 0;
        log(`<b>${esc(BY_ID[target.creature.cardId].name)}</b> is frozen solid.`);
        floater(creatureAnchor(target.creature), 'FROZEN', 'shield');
      }
      if (effect.draw) drawCard(me);
      sfx.freeze();
      break;
    case 'destroy':
      if (target?.creature) {
        if (target.creature.ward) {
          target.creature.ward = false;
          log(`<b>${esc(BY_ID[target.creature.cardId].name)}</b>'s Ward negates Unmake.`, 'good');
        } else {
          target.creature.hp = -99;
          floater(creatureAnchor(target.creature), 'UNMADE', '', true);
        }
      }
      sfx.death();
      break;
    case 'buffAtk':
      if (target?.creature) {
        target.creature.tempAtk += effect.amount;
        target.creature.attacksLeft = Math.max(target.creature.attacksLeft, 1);
        floater(creatureAnchor(target.creature), `+${effect.amount} ATK`, 'heal');
      }
      sfx.spell();
      break;
    case 'buffAll':
      for (const c of me.board) if (c) { c.atk += effect.atk; c.hp += effect.hp; c.maxHp += effect.hp; }
      floater(heroAnchor(casterSide), 'OVERGROWTH', 'heal', true);
      sfx.heal();
      break;
    default:
      break;
  }
  cleanupDeaths();
}

function effectNeedsTarget(effect) {
  return Boolean(effect?.target);
}
function validTargets(effect, casterSide) {
  const duel = G.duel;
  const foeSide = casterSide === 'player' ? 'enemy' : 'player';
  const list = [];
  if (effect.target === 'any' || effect.target === 'enemyCreature') {
    for (const c of duel[foeSide].board) if (c) list.push({ side: foeSide, creature: c });
  }
  if (effect.target === 'any') list.push({ side: foeSide });
  if (effect.target === 'ally') {
    for (const c of duel[casterSide].board) if (c) list.push({ side: casterSide, creature: c });
  }
  return list;
}

// --------------------------------------------------------------- play cards
function summon(hero, card) {
  const slot = hero.board.findIndex((c) => c === null);
  if (slot < 0) return null;
  const creature = {
    uid: uidCounter++, cardId: card.id, atk: card.atk, hp: card.hp, maxHp: card.hp,
    tempAtk: 0, frozen: false, ward: Boolean(card.ward),
    attacksLeft: card.rush ? (card.frenzy ? 2 : 1) : 0,
  };
  hero.board[slot] = creature;
  G.duel.summoning.add(creature.uid);
  setTimeout(() => G.duel?.summoning.delete(creature.uid), 700);
  return creature;
}

function playCard(side, handIndex, chosenTarget = null) {
  const duel = G.duel;
  const hero = duel[side];
  const card = BY_ID[hero.hand[handIndex]];
  if (!card || card.cost > hero.mana) return false;
  if (card.kind === 'creature' && hero.board.every(Boolean)) return false;
  const effect = card.kind === 'spell' ? card.effect : card.onPlay;
  if (effect && effectNeedsTarget(effect) && validTargets(effect, side).length === 0 && card.kind === 'spell') {
    return false;
  }
  hero.hand.splice(handIndex, 1);
  hero.mana -= card.cost;
  if (side === 'player') { G.stats.cardsPlayed += 1; G.score += 15; }
  log(`<b>${esc(hero.name)}</b> plays <b>${esc(card.name)}</b>.`);
  if (card.kind === 'creature') {
    summon(hero, card);
    sfx.play();
    if (effect) {
      if (effectNeedsTarget(effect) && !chosenTarget && side === 'player' && validTargets(effect, side).length) {
        duel.pending = { effect, casterSide: side, cardName: card.name };
        render();
        return true;
      }
      resolveEffect(effect, side, chosenTarget || aiPickTarget(effect, side));
    }
  } else {
    sfx.spell();
    resolveEffect(effect, side, chosenTarget);
  }
  render();
  checkEnd();
  return true;
}

// ------------------------------------------------------------------- combat
function guardsOf(side) {
  return G.duel[side].board.filter((c) => c && BY_ID[c.cardId].guard);
}
function canAttackTarget(attackerSide, target) {
  const foeSide = attackerSide === 'player' ? 'enemy' : 'player';
  const guards = guardsOf(foeSide);
  if (guards.length === 0) return true;
  return Boolean(target.creature && guards.includes(target.creature));
}

async function attack(attackerSide, attacker, target) {
  const duel = G.duel;
  const foeSide = attackerSide === 'player' ? 'enemy' : 'player';
  if (attacker.attacksLeft <= 0 || attacker.frozen || duel.over) return;
  attacker.attacksLeft -= 1;
  const atkCard = BY_ID[attacker.cardId];
  let power = attacker.atk + attacker.tempAtk;
  let bonusNote = '';
  if (target.creature && BEATS[atkCard.school] === BY_ID[target.creature.cardId].school) {
    power += 1;
    bonusNote = ' (school advantage +1)';
  }
  sfx.attack();
  const el = document.querySelector(`[data-uid="${attacker.uid}"]`);
  if (el) {
    el.style.setProperty('--lunge-y', attackerSide === 'player' ? '-38px' : '38px');
    el.classList.add('lunging');
  }
  await wait(300);
  let dealt = 0;
  if (target.creature) {
    const defCard = BY_ID[target.creature.cardId];
    dealt = damageCreature(target.creature, power);
    floater(creatureAnchor(target.creature), `-${power}`);
    const back = target.creature.atk + target.creature.tempAtk +
      (BEATS[defCard.school] === atkCard.school ? 1 : 0);
    if (back > 0) {
      damageCreature(attacker, back);
      floater(creatureAnchor(attacker), `-${back}`);
    }
    log(`<b>${esc(atkCard.name)}</b> strikes <b>${esc(defCard.name)}</b> for ${power}${bonusNote}.`);
    shake(target.creature);
  } else {
    dealt = damageHero(duel[foeSide], power);
    floater(heroAnchor(foeSide), `-${power}`, '', true);
    log(`<b>${esc(atkCard.name)}</b> hits <b>${esc(duel[foeSide].name)}</b> for ${power}.`,
      attackerSide === 'player' ? 'good' : 'hurt');
    sfx.hit();
  }
  if (atkCard.lifesteal && dealt > 0) {
    const hero = duel[attackerSide];
    hero.hp = Math.min(hero.maxHp, hero.hp + dealt);
    floater(heroAnchor(attackerSide), `+${dealt}`, 'heal');
  }
  cleanupDeaths();
  render();
  checkEnd();
  await wait(240);
}

// ----------------------------------------------------------------------- AI
function aiPickTarget(effect, side) {
  const targets = validTargets(effect, side);
  if (!targets.length) return null;
  const creatures = targets.filter((t) => t.creature);
  if (effect.kind === 'damage' && creatures.length) {
    const killable = creatures.filter((t) => t.creature.hp <= effect.amount && !t.creature.ward);
    const pool = killable.length ? killable : creatures;
    return pool.sort((a, b) => (b.creature.atk - a.creature.atk))[0];
  }
  if (effect.kind === 'destroy' && creatures.length) {
    return creatures.sort((a, b) => (b.creature.atk + b.creature.hp) - (a.creature.atk + a.creature.hp))[0];
  }
  if (effect.kind === 'freeze' && creatures.length) {
    return creatures.sort((a, b) => b.creature.atk - a.creature.atk)[0];
  }
  if (effect.kind === 'buffAtk' && creatures.length) {
    return creatures.sort((a, b) => b.creature.hp - a.creature.hp)[0];
  }
  return targets[0];
}

function cardValue(card, side) {
  const duel = G.duel;
  const foe = duel[side === 'player' ? 'enemy' : 'player'];
  if (card.kind === 'creature') {
    let v = card.atk * 1.15 + card.hp + (card.rush ? 1.6 : 0) + (card.guard ? 1.4 : 0) +
      (card.ward ? 1.2 : 0) + (card.lifesteal ? 1.1 : 0) + (card.frenzy ? 1.8 : 0);
    if (card.onPlay) v += 2.2;
    return v - card.cost * 0.55;
  }
  const e = card.effect;
  switch (e.kind) {
    case 'damage': return foe.hp <= e.amount ? 99 : 4.4;
    case 'aoeEnemy': case 'aoeAll': return foe.board.filter(Boolean).length * 2.6;
    case 'destroy': return foe.board.some(Boolean) ? 7 : -9;
    case 'freeze': return foe.board.some(Boolean) ? 4.6 : -9;
    case 'drain': return foe.hp <= e.amount ? 99 : 5;
    case 'buffAll': return duel[side].board.filter(Boolean).length * 2.4;
    case 'buffAtk': return duel[side].board.some(Boolean) ? 3.6 : -9;
    default: return 3.4;
  }
}

async function aiTurn() {
  const duel = G.duel;
  duel.busy = true;
  render();
  await wait(650);
  // Play cards greedily by value while Aether lasts.
  let guard = 0;
  while (!duel.over && guard++ < 12) {
    const hero = duel.enemy;
    let best = -1;
    let bestValue = 0.4;
    hero.hand.forEach((id, i) => {
      const card = BY_ID[id];
      if (card.cost > hero.mana) return;
      if (card.kind === 'creature' && hero.board.every(Boolean)) return;
      let v = cardValue(card, 'enemy');
      if (G.difficulty === 'story') v += (rand() - 0.5) * 5;
      if (v > bestValue) { bestValue = v; best = i; }
    });
    if (best < 0) break;
    const card = BY_ID[hero.hand[best]];
    const effect = card.kind === 'spell' ? card.effect : card.onPlay;
    const target = effect && effectNeedsTarget(effect) ? aiPickTarget(effect, 'enemy') : null;
    if (card.kind === 'spell' && effectNeedsTarget(effect) && !target) break;
    playCard('enemy', best, target);
    await wait(620);
    if (checkEnd()) return;
  }
  // Attack with everything that can.
  for (const creature of [...duel.enemy.board]) {
    while (creature && creature.attacksLeft > 0 && !duel.over &&
           duel.enemy.board.includes(creature)) {
      const target = aiChooseAttack(creature);
      if (!target) break;
      await attack('enemy', creature, target);
      await wait(260);
    }
    if (duel.over) return;
  }
  duel.busy = false;
  if (!duel.over) {
    banner('Your Turn');
    beginTurn('player');
    announce('Your turn.');
  }
}

function aiChooseAttack(creature) {
  const duel = G.duel;
  const guards = guardsOf('player');
  const power = creature.atk + creature.tempAtk;
  if (power <= 0) return null;
  if (G.difficulty === 'story' && rand() < 0.35 && guards.length === 0) {
    const options = duel.player.board.filter(Boolean).map((c) => ({ side: 'player', creature: c }));
    options.push({ side: 'player' });
    return options[Math.floor(rand() * options.length)];
  }
  if (guards.length) {
    const killable = guards.filter((g) => g.hp <= power + (BEATS[BY_ID[creature.cardId].school] === BY_ID[g.cardId].school ? 1 : 0));
    const pick = (killable.length ? killable : guards).sort((a, b) => b.atk - a.atk)[0];
    return { side: 'player', creature: pick };
  }
  // Lethal, or a board that is already winning: go face.
  const totalPower = duel.enemy.board.reduce((sum, c) =>
    sum + (c && c.attacksLeft > 0 ? (c.atk + c.tempAtk) * c.attacksLeft : 0), 0);
  if (totalPower >= duel.player.hp + duel.player.shield) return { side: 'player' };
  // Otherwise take a favourable trade if one exists.
  const trades = duel.player.board.filter(Boolean).filter((c) => {
    const dealt = power + (BEATS[BY_ID[creature.cardId].school] === BY_ID[c.cardId].school ? 1 : 0);
    return c.hp <= dealt && c.atk < creature.hp && c.atk >= 3;
  });
  if (trades.length && G.difficulty !== 'story') {
    return { side: 'player', creature: trades.sort((a, b) => b.atk - a.atk)[0] };
  }
  if (duel.player.board.some(Boolean) && creature.hp <= 2 && rand() < 0.5) {
    const weakest = duel.player.board.filter(Boolean).sort((a, b) => a.hp - b.hp)[0];
    return { side: 'player', creature: weakest };
  }
  return { side: 'player' };
}

// ------------------------------------------------------------- player input
function onHandCard(index) {
  const duel = G.duel;
  if (!duel || duel.busy || duel.turn !== 'player' || duel.over || duel.pending) return;
  const hero = duel.player;
  const card = BY_ID[hero.hand[index]];
  if (!card) return;
  sfx.unlock(); startMusic();
  if (card.cost > hero.mana) {
    sfx.error();
    hint(`Not enough Aether — ${card.name} costs ${card.cost}, you have ${hero.mana}.`);
    return;
  }
  if (card.kind === 'creature') {
    if (hero.board.every(Boolean)) { sfx.error(); hint('Your board is full (4 creatures).'); return; }
    duel.selection = null;
    playCard('player', index);
    return;
  }
  const effect = card.effect;
  if (effectNeedsTarget(effect)) {
    if (validTargets(effect, 'player').length === 0) {
      sfx.error();
      hint(`${card.name} needs a target, and there is none.`);
      return;
    }
    duel.selection = duel.selection?.type === 'card' && duel.selection.index === index
      ? null : { type: 'card', index };
    render();
    return;
  }
  duel.selection = null;
  playCard('player', index);
}

function onCreatureClick(side, creature) {
  const duel = G.duel;
  if (!duel || duel.busy || duel.turn !== 'player' || duel.over) return;
  sfx.unlock(); startMusic();
  // Resolving a pending battlecry target.
  if (duel.pending) {
    const targets = validTargets(duel.pending.effect, 'player');
    const hit = targets.find((t) => t.creature === creature);
    if (hit) {
      const { effect } = duel.pending;
      duel.pending = null;
      resolveEffect(effect, 'player', hit);
      render();
      checkEnd();
    } else sfx.error();
    return;
  }
  // Resolving a targeted spell.
  if (duel.selection?.type === 'card') {
    const card = BY_ID[duel.player.hand[duel.selection.index]];
    const targets = validTargets(card.effect, 'player');
    const hit = targets.find((t) => t.creature === creature);
    if (hit) {
      const index = duel.selection.index;
      duel.selection = null;
      playCard('player', index, hit);
    } else {
      sfx.error();
      hint('That is not a valid target for this spell.');
    }
    return;
  }
  // Attacking with a selected creature.
  if (duel.selection?.type === 'attacker' && side === 'enemy') {
    const attacker = duel.player.board.find((c) => c && c.uid === duel.selection.uid);
    if (attacker && canAttackTarget('player', { side, creature })) {
      duel.selection = null;
      duel.busy = true;
      attack('player', attacker, { side, creature }).then(() => {
        duel.busy = false;
        render();
      });
    } else {
      sfx.error();
      hint('A Guard creature blocks the way — attack it first.');
    }
    return;
  }
  // Selecting one of your creatures to attack with.
  if (side === 'player') {
    if (creature.attacksLeft > 0 && !creature.frozen) {
      duel.selection = duel.selection?.uid === creature.uid ? null : { type: 'attacker', uid: creature.uid };
      render();
    } else {
      sfx.error();
      hint(creature.frozen ? 'That creature is frozen.' : 'That creature cannot attack yet (Rush creatures can).');
    }
  }
}

function onHeroClick(side) {
  const duel = G.duel;
  if (!duel || duel.busy || duel.turn !== 'player' || duel.over) return;
  sfx.unlock(); startMusic();
  if (duel.pending) {
    const targets = validTargets(duel.pending.effect, 'player');
    const hit = targets.find((t) => !t.creature && t.side === side);
    if (hit) {
      const { effect } = duel.pending;
      duel.pending = null;
      resolveEffect(effect, 'player', hit);
      render();
      checkEnd();
    } else sfx.error();
    return;
  }
  if (duel.selection?.type === 'card') {
    const card = BY_ID[duel.player.hand[duel.selection.index]];
    const targets = validTargets(card.effect, 'player');
    const hit = targets.find((t) => !t.creature && t.side === side);
    if (hit) {
      const index = duel.selection.index;
      duel.selection = null;
      playCard('player', index, hit);
    } else sfx.error();
    return;
  }
  if (duel.selection?.type === 'attacker' && side === 'enemy') {
    const attacker = duel.player.board.find((c) => c && c.uid === duel.selection.uid);
    if (attacker && canAttackTarget('player', { side })) {
      duel.selection = null;
      duel.busy = true;
      attack('player', attacker, { side }).then(() => {
        duel.busy = false;
        render();
      });
    } else {
      sfx.error();
      hint('A Guard creature blocks the way — attack it first.');
    }
  }
}

function endTurn() {
  const duel = G.duel;
  if (!duel || duel.busy || duel.turn !== 'player' || duel.over || duel.pending) return;
  duel.selection = null;
  banner(`${duel.warden.name}'s Turn`);
  beginTurn('enemy');
  if (!duel.over) aiTurn();
}

// -------------------------------------------------------------------- fx
function heroAnchor(side) { return `[data-hero="${side}"]`; }
function creatureAnchor(creature) { return `[data-uid="${creature.uid}"]`; }
function floater(selector, text, cls = '', big = false) {
  requestAnimationFrame(() => {
    const layer = document.querySelector('.floaters');
    const el = document.querySelector(selector);
    if (!layer || !el) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = `floater ${cls} ${big ? 'big' : ''}`;
    f.textContent = text;
    f.style.left = `${r.left + r.width / 2}px`;
    f.style.top = `${r.top + r.height / 2}px`;
    layer.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  });
}
function shake(creature) {
  requestAnimationFrame(() => {
    const el = document.querySelector(creatureAnchor(creature));
    if (el) el.classList.add('shaking');
  });
}
function banner(text) {
  if (SHOT) return;
  requestAnimationFrame(() => {
    const b = document.createElement('div');
    b.className = 'banner';
    b.textContent = text;
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1650);
  });
}
let hintTimer = null;
function hint(text) {
  document.querySelector('.hint-bar')?.remove();
  const h = document.createElement('div');
  h.className = 'hint-bar';
  h.textContent = text;
  document.body.appendChild(h);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.remove(), 2600);
  announce(text);
}

// ---------------------------------------------------------------- rendering
function cardHTML(card, opts = {}) {
  const school = SCHOOLS[card.school];
  const atk = opts.atk ?? card.atk;
  const hp = opts.hp ?? card.hp;
  const kws = KEYWORDS.filter(([key]) => card[key])
    .map(([, label]) => `<span class="kw">${label}</span>`).join('');
  const stats = card.kind === 'creature' ? `
    <div class="stat atk ${opts.atkBuffed ? 'buffed' : ''}">${atk}</div>
    <div class="stat hp ${opts.hurt ? 'hurt' : ''} ${opts.hpBuffed ? 'buffed' : ''}">${hp}</div>` : '';
  return `
  <div class="card ${opts.cls || ''}" ${opts.attrs || ''}
       style="--school:${school.hue};--school-glow:${school.hue}66;--rarity:${RARITY[card.rarity]};${opts.style || ''}"
       title="${esc(card.name)} — ${esc(card.text)}">
    <div class="art">${cardArt(card)}</div>
    <div class="shade"></div>
    <div class="cost">${card.cost}</div>
    <div class="school-tag">${school.name}</div>
    ${kws ? `<div class="kw-row">${kws}</div>` : ''}
    ${opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : ''}
    <div class="cname">${esc(card.name)}</div>
    <div class="ctext">${esc(card.text)}</div>
    <div class="rarity-gem"></div>
    ${stats}
  </div>`;
}

function heroHTML(side) {
  const duel = G.duel;
  const hero = duel[side];
  const school = SCHOOLS[hero.school];
  const targetable = isHeroTargetable(side) ? 'targetable' : '';
  const crystals = Array.from({ length: hero.maxMana }, (_, i) =>
    `<span class="crystal ${i < hero.mana ? '' : 'spent'}"></span>`).join('');
  const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
  return `
    <div class="portrait ${targetable}" data-hero="${side}" style="--glow:${school.hue}55"
         ${targetable ? `data-action="hero" data-side="${side}" role="button" tabindex="0"` : ''}>
      ${portraitArt(hero.portrait, hero.school)}
    </div>
    <div class="hero-meta">
      <div class="hero-name">${esc(hero.name)}</div>
      <div class="hero-title">${esc(hero.title)}</div>
      <div class="hp-bar"><div class="hp-fill ${side === 'player' ? 'friendly' : ''}" style="width:${hpPct}%"></div>
        <div class="hp-text">${Math.max(0, hero.hp)} / ${hero.maxHp} Health</div></div>
      ${hero.shield > 0 ? `<span class="shield-badge">⛨ ${hero.shield} Shield</span>` : ''}
      <div class="mana">${crystals}<span class="mana-text">${hero.mana}/${hero.maxMana} Aether</span></div>
      <div class="deck-info">Deck ${hero.deck.length} · Hand ${hero.hand.length}</div>
    </div>`;
}

function isHeroTargetable(side) {
  const duel = G.duel;
  if (!duel || duel.turn !== 'player' || duel.busy || duel.over) return false;
  if (duel.pending) return validTargets(duel.pending.effect, 'player').some((t) => !t.creature && t.side === side);
  if (duel.selection?.type === 'card') {
    const card = BY_ID[duel.player.hand[duel.selection.index]];
    return validTargets(card.effect, 'player').some((t) => !t.creature && t.side === side);
  }
  if (duel.selection?.type === 'attacker' && side === 'enemy') {
    return canAttackTarget('player', { side });
  }
  return false;
}

function isCreatureTargetable(side, creature) {
  const duel = G.duel;
  if (!duel || duel.turn !== 'player' || duel.busy || duel.over) return false;
  if (duel.pending) return validTargets(duel.pending.effect, 'player').some((t) => t.creature === creature);
  if (duel.selection?.type === 'card') {
    const card = BY_ID[duel.player.hand[duel.selection.index]];
    return validTargets(card.effect, 'player').some((t) => t.creature === creature);
  }
  if (duel.selection?.type === 'attacker' && side === 'enemy') {
    return canAttackTarget('player', { side, creature });
  }
  return false;
}

function boardHTML(side) {
  const duel = G.duel;
  return duel[side].board.map((creature) => {
    if (!creature) return `<div class="slot">${side === 'player' ? 'Your board' : ''}</div>`;
    const card = BY_ID[creature.cardId];
    const classes = [];
    if (duel.summoning.has(creature.uid)) classes.push('summoning');
    if (creature.frozen) classes.push('frozen');
    if (creature.ward) classes.push('warded');
    if (isCreatureTargetable(side, creature)) classes.push('targetable');
    if (side === 'player' && duel.turn === 'player' && !duel.busy &&
        creature.attacksLeft > 0 && !creature.frozen) classes.push('can-attack');
    if (side === 'player' && (creature.attacksLeft <= 0 || creature.frozen) &&
        duel.turn === 'player') classes.push('exhausted');
    if (duel.selection?.type === 'attacker' && duel.selection.uid === creature.uid) classes.push('attacker');
    return cardHTML(card, {
      cls: classes.join(' '),
      attrs: `data-uid="${creature.uid}" data-action="creature" data-side="${side}" role="button" tabindex="0"`,
      atk: creature.atk + creature.tempAtk,
      hp: creature.hp,
      hurt: creature.hp < creature.maxHp,
      atkBuffed: creature.tempAtk > 0 || creature.atk > card.atk,
      hpBuffed: creature.maxHp > card.hp,
    });
  }).join('');
}

function handHTML() {
  const duel = G.duel;
  const hero = duel.player;
  const n = hero.hand.length;
  return hero.hand.map((id, i) => {
    const card = BY_ID[id];
    const tilt = (i - (n - 1) / 2) * 3.2;
    const lift = Math.abs(i - (n - 1) / 2) * 7;
    const playable = card.cost <= hero.mana && duel.turn === 'player' && !duel.busy &&
      (card.kind !== 'creature' || hero.board.some((c) => c === null));
    const selected = duel.selection?.type === 'card' && duel.selection.index === i;
    return cardHTML(card, {
      cls: `${playable ? 'playable' : 'unplayable'} ${selected ? 'selected' : ''}`,
      attrs: `data-action="hand" data-index="${i}" role="button" tabindex="0" aria-label="Play ${esc(card.name)}, cost ${card.cost}"`,
      style: `--tilt:${tilt}deg;--lift:${lift}px;z-index:${selected ? 31 : i + 1}`,
      keyHint: i + 1,
    });
  }).join('');
}

function duelHTML() {
  const duel = G.duel;
  const enemyBacks = duel.enemy.hand.map((_, i) =>
    `<div class="card-back" style="--tilt:${(i - (duel.enemy.hand.length - 1) / 2) * 4}deg"></div>`).join('');
  const logEntries = duel.log.slice(-9).map((e) => `<div class="entry ${e.cls}">${e.html}</div>`).join('');
  const hintText = duel.pending
    ? `${duel.pending.cardName}: choose a target.`
    : duel.selection?.type === 'card'
      ? 'Choose a glowing target (Esc to cancel).'
      : duel.selection?.type === 'attacker'
        ? 'Choose what to attack — a creature or the warden.'
        : '';
  return `
  <div class="table">
    <div class="hero-row enemy">
      ${heroHTML('enemy')}
      <div class="enemy-hand" aria-label="Opponent hand: ${duel.enemy.hand.length} cards">${enemyBacks}</div>
      <div class="spacer"></div>
      <div class="taunt">“${esc(duel.taunt)}”</div>
      <div class="score-chip"><div class="big">${G.score.toLocaleString()}</div><div class="small">Score · Shard ${G.wardenIndex + 1}/3</div></div>
      <div class="top-controls">
        <button class="icon-btn" data-action="help" title="How to play (H)">?</button>
        <button class="icon-btn" data-action="mute" title="Sound on/off (M)">${sfx.muted ? '✕' : '♪'}</button>
      </div>
    </div>
    <div class="board">${boardHTML('enemy')}</div>
    <div class="midline">
      <div class="turn-banner">${duel.over ? 'Duel over' : duel.turn === 'player' ? `Your turn · Round ${duel.turnCount}` : `${esc(duel.warden.name)}'s turn`}</div>
      <button class="btn primary end-turn" data-action="end-turn"
        ${duel.turn !== 'player' || duel.busy || duel.over || duel.pending ? 'disabled' : ''}>
        End Turn ⏎</button>
    </div>
    <div class="board">${boardHTML('player')}</div>
    <div class="hand-row">
      ${heroHTML('player')}
      <div class="hand">${handHTML()}</div>
    </div>
  </div>
  <aside class="log"><h3>Duel Chronicle</h3>${logEntries}</aside>
  ${hintText ? `<div class="hint-bar">${esc(hintText)}</div>` : ''}
  <div class="floaters"></div>`;
}

function titleHTML() {
  const showcase = ['pyre-phoenix', 'abyss-leviathan', 'worldroot', 'crown-eater']
    .map((id, i) => cardHTML(BY_ID[id], {
      style: `--tilt:${(i - 1.5) * 5}deg;--lift:${Math.abs(i - 1.5) * 12}px;--d:${i * 0.45}s`,
    })).join('');
  const diffs = [['story', 'Story'], ['normal', 'Normal'], ['legend', 'Legend']]
    .map(([key, label]) =>
      `<button class="diff-btn ${G.difficulty === key ? 'on' : ''}" data-action="difficulty" data-diff="${key}">${label}</button>`)
    .join('');
  return `
  <div class="title-screen">
    ${crownArt()}
    <div class="game-title">AETHERBOUND</div>
    <div class="game-subtitle">Duel of the Shattered Crown</div>
    <p class="title-lore">The crown broke into three shards, and three wardens claimed them.
      Build a deck from four schools of aether — Ember, Tide, Thorn and Void — outplay
      each warden in a card duel, draft their strongest cards into your deck, and take
      the throne back.</p>
    <div class="title-cards">${showcase}</div>
    <div class="title-actions">
      <button class="btn primary" data-action="start" style="font-size:21px;padding:14px 42px">Begin the Duel</button>
      <div class="diff-row">${diffs}</div>
      <button class="btn" data-action="help">How to Play</button>
    </div>
    <div class="title-foot">Mouse + keyboard · 1–8 play a card · Space ends turn · H help · M sound · plays fully offline</div>
  </div>`;
}

function statsHTML() {
  const s = G.stats;
  const boxes = [
    [G.score.toLocaleString(), 'Final Score'],
    [`${s.duelsWon} / 3`, 'Wardens Beaten'],
    [s.damage, 'Damage Dealt'],
    [s.kills, 'Creatures Slain'],
    [s.cardsPlayed, 'Cards Played'],
    [s.turns, 'Turns Taken'],
  ];
  return `<div class="end-stats">${boxes.map(([v, k]) =>
    `<div class="stat-box"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('')}</div>`;
}

function draftHTML() {
  const warden = WARDENS[G.wardenIndex];
  const next = WARDENS[G.wardenIndex + 1];
  const choices = G.draftChoices.map((id) => cardHTML(BY_ID[id], {
    attrs: `data-action="draft" data-id="${id}" role="button" tabindex="0" aria-label="Draft ${esc(BY_ID[id].name)}"`,
  })).join('');
  return `
  <div class="overlay">
    <h1>VICTORY</h1>
    <p class="sub">${esc(warden.name)} yields shard ${G.wardenIndex + 1} of the crown.
      Claim one of their cards for your deck, then face <b>${esc(next.name)}</b>,
      ${esc(next.title)}.</p>
    <div class="draft-row">${choices}</div>
    ${statsHTML()}
    <div class="title-foot">Your deck now holds ${G.deckIds.length} cards · Score ${G.score.toLocaleString()}</div>
  </div>`;
}

function endHTML(won) {
  if (won) {
    return `
    <div class="overlay">
      ${crownArt()}
      <h1>THE CROWN IS WHOLE</h1>
      <p class="sub">The Crown-Eater falls, and the three shards sing as one again.
        You are Aetherbound no longer — you are the sovereign of the shattered throne,
        reforged. The wardens bow; the schools of aether kneel.</p>
      ${statsHTML()}
      <div class="title-actions">
        <button class="btn primary" data-action="start" style="font-size:19px;padding:13px 38px">Play Again</button>
        <button class="btn" data-action="title">Title Screen</button>
      </div>
    </div>`;
  }
  const warden = WARDENS[G.wardenIndex];
  return `
  <div class="overlay">
    <h1 class="defeat">DEFEAT</h1>
    <p class="sub">${esc(warden.name)} still holds shard ${G.wardenIndex + 1}.
      “${esc(warden.taunt)}” Shuffle your deck, shardbearer — the crown remembers
      those who return.</p>
    ${statsHTML()}
    <div class="title-actions">
      <button class="btn primary" data-action="retry" style="font-size:19px;padding:13px 38px">Retry This Duel</button>
      <button class="btn" data-action="start">New Run</button>
      <button class="btn" data-action="title">Title Screen</button>
    </div>
  </div>`;
}

function helpHTML() {
  return `
  <div class="overlay">
    <div class="help-box">
      <h2>The Goal</h2>
      <p>Defeat three wardens in card duels to reclaim the shattered crown. After each
      victory you <b>draft</b> one of the warden's cards into your deck. Reduce a
      warden's Health to 0 to win; if yours reaches 0, the run ends.</p>
      <h2>Your Turn</h2>
      <p>You gain <b>Aether</b> each turn (1, then 2, up to 10) and draw a card. Click a
      glowing card in your hand to play it: creatures take a slot on your 4-wide board,
      spells resolve at once or ask you to click a glowing target. Then click one of
      your ready creatures (green glow) and click what it should attack — an enemy
      creature or the warden. Press <b>End Turn</b> when done.</p>
      <h2>Keywords</h2>
      <p><b>Rush</b> attacks the turn it is played. <b>Guard</b> must be attacked before
      anything else. <b>Ward</b> negates the first damage. <b>Lifesteal</b> heals your
      hero for the damage dealt. <b>Frenzy</b> attacks twice. <b>Frozen</b> creatures
      skip their next attack. <b>Shield</b> absorbs damage before Health.</p>
      <h2>School Advantage</h2>
      <p>Ember burns Thorn, Thorn drinks Tide, Tide douses Ember: the advantaged
      creature deals <b>+1 damage</b> in combat. Void stands apart from the cycle.</p>
      <h2>Reading a Card</h2>
      <p>Blue orb: Aether cost. Orange orb: Attack. Red orb: Health. The gem shows
      rarity — grey common, blue rare, purple epic, gold legendary.</p>
      <p class="keys">Keys: <kbd>1</kbd>–<kbd>8</kbd> play a card · <kbd>Space</kbd> end
      turn · <kbd>Esc</kbd> cancel · <kbd>H</kbd> help · <kbd>M</kbd> sound.</p>
    </div>
    <button class="btn primary" data-action="close-help">Back to the Duel</button>
  </div>`;
}

function render() {
  let html = '';
  if (G.screen === 'title') html = titleHTML();
  else if (G.screen === 'duel') html = duelHTML();
  else if (G.screen === 'draft') html = draftHTML();
  else if (G.screen === 'victory') html = endHTML(true);
  else if (G.screen === 'defeat') html = endHTML(false);
  if (G.showHelp) html += helpHTML();
  app.innerHTML = html;
}

// ------------------------------------------------------------------- events
app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  sfx.unlock();
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'start') { startMusic(); startRun(); }
  else if (action === 'retry') { startMusic(); startDuel(); }
  else if (action === 'title') { G.screen = 'title'; G.duel = null; render(); }
  else if (action === 'difficulty') { G.difficulty = el.dataset.diff; render(); }
  else if (action === 'help') { G.showHelp = true; render(); }
  else if (action === 'close-help') { G.showHelp = false; render(); }
  else if (action === 'mute') { sfx.toggleMute(); render(); }
  else if (action === 'end-turn') endTurn();
  else if (action === 'hand') onHandCard(Number(el.dataset.index));
  else if (action === 'draft') {
    G.deckIds.push(el.dataset.id);
    G.wardenIndex += 1;
    sfx.play();
    startDuel();
  } else if (action === 'creature') {
    const side = el.dataset.side;
    const creature = G.duel[side].board.find((c) => c && c.uid === Number(el.dataset.uid));
    if (creature) onCreatureClick(side, creature);
  } else if (action === 'hero') {
    onHeroClick(el.dataset.side);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'h' || event.key === 'H') { G.showHelp = !G.showHelp; render(); return; }
  if (event.key === 'm' || event.key === 'M') { sfx.toggleMute(); render(); return; }
  if (event.key === 'Escape') {
    if (G.showHelp) G.showHelp = false;
    else if (G.duel) { G.duel.selection = null; }
    render();
    return;
  }
  if (G.showHelp) return;
  if (G.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault(); sfx.unlock(); startMusic(); startRun(); return;
  }
  if (G.screen !== 'duel') return;
  if (event.key >= '1' && event.key <= '8') onHandCard(Number(event.key) - 1);
  else if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); endTurn(); }
});

// Ambient starfield / ember motes behind the table.
(function starfield() {
  const canvas = document.getElementById('stars');
  const ctx = canvas.getContext('2d');
  let motes = [];
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    motes = Array.from({ length: 130 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.6 + Math.random() * 1.9,
      speed: 0.08 + Math.random() * 0.35,
      drift: (Math.random() - 0.5) * 0.22,
      hue: ['#e8c268', '#3cc8ff', '#c07aff', '#ffffff'][Math.floor(Math.random() * 4)],
      phase: Math.random() * Math.PI * 2,
    }));
  }
  resize();
  addEventListener('resize', resize);
  let t = 0;
  (function frame() {
    t += 0.016;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const m of motes) {
      m.y -= m.speed;
      m.x += m.drift + Math.sin(t + m.phase) * 0.12;
      if (m.y < -4) { m.y = canvas.height + 4; m.x = Math.random() * canvas.width; }
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 1.4 + m.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = m.hue;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!SHOT) requestAnimationFrame(frame);
  })();
})();

// ------------------------------------------------- deterministic screenshot states
function setupShot() {
  if (SHOT === 'battle' || SHOT === 'victory' || SHOT === 'defeat') {
    G.wardenIndex = SHOT === 'battle' ? 1 : 2;
    G.score = SHOT === 'battle' ? 2840 : 9120;
    G.stats = { turns: 17, damage: 64, cardsPlayed: 21, kills: 11, duelsWon: SHOT === 'battle' ? 1 : 3 };
    startDuel();
    const duel = G.duel;
    // A rich mid-duel tableau: both boards populated, hands full, shields up.
    const place = (side, ids) => ids.forEach((id) => {
      const card = BY_ID[id];
      const creature = summon(duel[side], card);
      if (creature) creature.attacksLeft = side === 'player' ? 1 : 0;
      return creature;
    });
    place('enemy', ['reef-sentinel', 'storm-drake', 'hex-knight']);
    place('player', ['grove-warden', 'pyre-phoenix', 'gloom-stalker']);
    duel.enemy.board[1].hp = 3;
    duel.player.board[0].hp = 4;
    duel.player.hand = ['kindle-bolt', 'thorn-hydra', 'tidal-insight', 'ash-rider', 'soul-siphon'];
    duel.enemy.hand = ['maelstrom', 'unmake', 'night-terror', 'frost-shackle'];
    duel.player.hp = 22; duel.player.shield = 4;
    duel.player.maxMana = 7; duel.player.mana = 5;
    duel.enemy.hp = 18; duel.enemy.shield = 3;
    duel.enemy.maxMana = 7; duel.enemy.mana = 2;
    duel.turnCount = 7;
    duel.taunt = duel.warden.taunt;
    duel.log = [
      { html: '<b>Lord Marrowtide</b> plays <b>Storm Drake</b>.', cls: '' },
      { html: '<b>Pyre Phoenix</b> strikes <b>Storm Drake</b> for 6 (school advantage +1).', cls: 'good' },
      { html: '<b>Gloom Stalker</b> hits <b>Lord Marrowtide</b> for 3.', cls: 'good' },
      { html: '<b>Hexbound Knight</b> hits <b>You, the Shardbearer</b> for 4.', cls: 'hurt' },
      { html: '<b>You, the Shardbearer</b> plays <b>Grove Warden</b>.', cls: '' },
    ];
    if (SHOT === 'victory') { G.screen = 'victory'; }
    if (SHOT === 'defeat') { G.stats.duelsWon = 2; G.screen = 'defeat'; }
    render();
    return;
  }
  render();
}

setupShot();
