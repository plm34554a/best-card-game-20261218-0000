// Procedural card art for Aetherbound: every illustration is inline SVG drawn from
// layered gradients, silhouettes and school glyphs — no image files, fully offline.
// Each card names an "art" motif; motifs share a painterly backdrop tinted by school.

import { SCHOOLS } from './cards.js';

let uid = 0;

// Silhouette paths (viewBox 0 0 300 420) for each motif, drawn over the backdrop.
const MOTIFS = {
  imp: 'M150 300 q-58-6-66-74 q-4-40 26-58 l-14-44 40 30 q14-8 28 0 l40-30-14 44 q30 18 26 58 q-8 68-66 74z M118 208 q10-12 22 0 q-10 10-22 0z M162 208 q10-12 22 0 q-10 10-22 0z',
  rider: 'M70 320 q10-70 62-92 l14-58 26 34 q44-14 70 16 l26-8-12 30 q18 34-6 60 l18 44-30 8-24-40q-40 14-78 2l-20 42-30-6 16-46z M196 128 q26-30 58-26 l-8 30q-28 10-50-4z',
  golem: 'M92 330 l-14-120 34-58 38-16 38 16 34 58-14 120-40 22h-36z M118 196 h24 v14 h-24z M160 196 h24 v14 h-24z M104 96 l46-34 46 34-16 26h-60z',
  phoenix: 'M150 330 q-14-70 0-120 q14 50 0 120z M146 230 q-90-10-118-96 52 6 84 44-6-56 26-96 6 44 12 74 6-30 12-74 32 40 26 96 32-38 84-44-28 86-118 96z M138 150 q12-26 24 0 q-12 12-24 0z',
  titan: 'M76 350 l-8-150 44-70 38-18 38 18 44 70-8 150-52 18h-44z M112 200 h28 v16 h-28z M162 200 h28 v16 h-28z M96 118 l54-52 54 52-20 30h-68z M60 260 l-34 60 40 14 22-52z M240 260 l34 60-40 14-22-52z',
  bolt: 'M168 40 L84 236 h58 L116 386 L232 170 h-62z',
  wildfire: 'M60 360 q-30-90 30-150-6 44 22 66-4-80 44-136 2 52 30 84 16-40 52-62-8 48 16 84 34-22 44-60 30 66 2 124-14 44-70 58H116q-44-8-56-58z',
  surge: 'M70 350 q30-120 96-190-20 70 10 110 24-70 84-108-30 66-14 120 18-30 44-44-10 74-58 112H96z',
  sprite: 'M150 320 q-40-30-34-86 4-44 34-64 30 20 34 64 6 56-34 86z M116 210 q-66-44-104-30 22 52 84 62z M184 210 q66-44 104-30-22 52-84 62z M132 226 q8-10 16 0 q-8 8-16 0z M154 226 q8-10 16 0 q-8 8-16 0z',
  sentinel: 'M150 360 q-72-40-78-128-4-66 40-108 20 22 38 22t38-22q44 42 40 108-6 88-78 128z M116 214 h68 l-10 70h-48z M150 96 l14 34h-28z',
  drake: 'M96 340 q-8-84 34-130 l-8-70 40 40q50-24 92 8l34-16-16 40q16 46-16 78l14 58-34 6-20-48q-44 16-84 2l-14 44-30-4z M224 150 q30-24 56-18l-14 30q-24 4-42-12z',
  leviathan: 'M40 300 q60-90 140-96 70-4 104 44-40 10-58 34 44 6 62 30-70 52-150 40-64-8-98-52z M96 250 q10-12 22-2-8 12-22 2z M150 204 q-6-56 34-92 4 48-8 84z M196 222 q10-48 44-72 0 44-18 72z',
  frost: 'M150 60 v300 M80 110 l140 200 M220 110 L80 310 M150 60 l-34 40 M150 60 l34 40 M150 360 l-34-40 M150 360 l34-40 M80 110 l52 6 M220 110 l-52 6 M80 310 l52-6 M220 310 l-52-6',
  insight: 'M150 330 q-84-26-104-110 54-44 104-44t104 44q-20 84-104 110z M150 268 a52 52 0 1 0 0.01 0z M150 240 a24 24 0 1 0 0.01 0z',
  maelstrom: 'M150 360 q-110-14-128-104 60 30 108 6-64-16-82-78 54 44 110 30-40-44-26-96 36 52 92 54-24-40-6-84 30 56 82 70-38 30-30 82 40-18 74 6-40 34-36 84-44-26-88-8 34 34 26 74-34-28-78-16 20 30 8 62-20-26-56-26z',
  cub: 'M84 330 q-20-64 18-104l-10-40 38 24q20-8 40 0l38-24-10 40q38 40 18 104-34 24-66 24t-66-24z M116 258 q10-12 22 0-10 10-22 0z M164 258 q10-12 22 0-10 10-22 0z M140 292 q10-8 20 0-4 12-10 12t-10-12z',
  warden: 'M150 370 q-14-110-6-180l-64-60 26-22 52 44q-2-52 22-96 24 44 22 96l52-44 26 22-64 60q8 70-6 180z M128 236 h44 l-6 44h-32z',
  hydra: 'M70 360 q-6-90 34-140l-30-50 44-14 30 44q4-64 44-104l34 30-28 62q44-34 96-26l6 44-58 22q30 60 14 132z M96 196 q8-10 18-2-6 10-18 2z M196 122 q8-10 18-2-6 10-18 2z M282 172 q8-10 18-2-6 10-18 2z',
  ancient: 'M132 380 q-6-120 4-200-50-30-84-96l24-14q30 48 66 70-8-58 8-118 16 60 8 118 36-22 66-70l24 14q-34 66-84 96 10 80 4 200z M118 250 q14-12 28 0-12 12-28 0z M156 250 q14-12 28 0-12 12-28 0z',
  bloom: 'M150 370 q-4-80 0-150 M150 220 q-64 6-96-44 56-16 96 20-2-62 34-104 30 48 14 100 34-40 88-42-26 56-84 66 52 22 62 78-52 18-96-18 6 52-18 94z',
  lash: 'M60 380 q40-140 130-210 60-46 96-110l20 14q-30 76-96 128-76 60-104 178z M120 250 q-52-10-78-56 48-8 84 28z M196 168 q-14-52 16-92 30 40 12 92z',
  overgrowth: 'M40 380 q0-110 60-160-8 56 26 84-6-96 58-164 10 70 44 106 10-56 52-92 16 76-14 140 36-30 74-32-16 70-70 104z',
  stalker: 'M92 350 q-24-96 20-156l-16-56 44 32q14-6 28 0l44-32-16 56q44 60 20 156-30 18-62 18t-62-18z M118 232 q12-14 26-2-12 12-26 2z M158 232 q12-14 26-2-12 12-26 2z M128 286 l10 22 10-22 10 22 10-22 6 30h-52z',
  knight: 'M104 360 l-8-150 54-44 54 44-8 150z M96 210 l-40 90 34 12 24-72z M204 210 l40 90-34 12-24-72z M118 150 h64 l-8 60h-48z M150 66 l18 50h-36z M136 176 h28 v10h-28z',
  terror: 'M150 340 q-70-20-84-96-10-58 30-96l-24-52 52 28q12-6 26-6t26 6l52-28-24 52q40 38 30 96-14 76-84 96z M104 216 q14-16 30-2-14 14-30 2z M166 216 q14-16 30-2-14 14-30 2z M112 282 l12 30 12-30 12 30 12-30 12 30 12-30 6 44h-84z',
  crowneater: 'M60 360 q-16-110 40-176-20-44-6-96 34 34 56 40 20-12 40 0 22-6 56-40 14 52-6 96 56 66 40 176-46 26-90 26t-90-26z M104 240 q16-18 34-2-16 16-34 2z M164 240 q16-18 34-2-16 16-34 2z M96 312 l14 38 16-38 16 38 16-38 16 38 14-38 8 52H88z',
  siphon: 'M150 380 q-70-70-70-160 0-84 70-150 70 66 70 150 0 90-70 160z M150 300 q-34-34-34-80 0-42 34-74 34 32 34 74 0 46-34 80z',
  unmake: 'M70 90 l160 240 M230 90 L70 330 M150 60 l24 60-24 30-24-30z M150 360 l24-60-24-30-24 30z M60 210 h60 M180 210 h60',
  pact: 'M84 110 h132 v220 h-132z M84 110 q66 30 132 0 M110 170 h80 M110 210 h80 M110 250 h52 M196 300 a26 26 0 1 0 0.01 0z',
  shardgolem: 'M92 350 l-16-130 36-64 38-18 38 18 36 64-16 130-42 20h-32z M116 210 h26 v14h-26z M160 210 h26 v14h-26z M150 60 l22 54h-44z M64 250 l-36 64 42 12 20-56z M236 250 l36 64-42 12-20-56z',
  shield: 'M150 50 l104 36v110q0 110-104 170Q46 306 46 196V86z M150 96 l62 22v82q0 74-62 116-62-42-62-116v-82z',
  wind: 'M40 170 h150 a44 44 0 1 0-44-44 M60 250 h190 a44 44 0 1 1-44 44 M90 330 h110',
};

const GLYPHS = {
  flame: 'M0-16 Q12-2 8 8 Q4 18-4 16 Q-16 12-12-2 Q-9-12 0-16z',
  wave: 'M-18 6 Q-9-8 0 6 Q9 20 18 6 L18 16 Q9 4 0 16 Q-9 28-18 16z',
  leaf: 'M0-18 Q18-6 12 12 Q2 20-10 12 Q-18-4 0-18z M0-14 Q-2 4-8 14',
  moon: 'M10-16 A18 18 0 1 0 10 16 A14 14 0 1 1 10-16z',
};

// Deterministic pseudo-random from a seed string, for star/ember specks.
function rng(seedText) {
  let h = 2166136261;
  for (const ch of seedText) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h ^= h >>> 13;
    return ((h >>> 0) % 10000) / 10000;
  };
}

export function cardArt(card) {
  const school = SCHOOLS[card.school];
  const id = `a${uid++}`;
  const rand = rng(card.id);
  let specks = '';
  for (let i = 0; i < 42; i++) {
    const x = (rand() * 300).toFixed(1);
    const y = (rand() * 420).toFixed(1);
    const r = (0.8 + rand() * 2.4).toFixed(1);
    const o = (0.25 + rand() * 0.75).toFixed(2);
    specks += `<circle cx="${x}" cy="${y}" r="${r}" fill="${school.hue}" opacity="${o}"/>`;
  }
  const motif = MOTIFS[card.art] || MOTIFS.shardgolem;
  return `<svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="${id}bg" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0" stop-color="${school.deep}"/>
        <stop offset="0.55" stop-color="#12142f"/>
        <stop offset="1" stop-color="#070918"/>
      </linearGradient>
      <radialGradient id="${id}glow" cx="0.5" cy="0.42" r="0.62">
        <stop offset="0" stop-color="${school.hue}" stop-opacity="0.75"/>
        <stop offset="0.55" stop-color="${school.hue}" stop-opacity="0.22"/>
        <stop offset="1" stop-color="${school.hue}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.92"/>
        <stop offset="0.35" stop-color="${school.hue}"/>
        <stop offset="1" stop-color="${school.deep}"/>
      </linearGradient>
    </defs>
    <rect width="300" height="420" fill="url(#${id}bg)"/>
    <circle cx="150" cy="176" r="118" fill="url(#${id}glow)"/>
    <circle cx="150" cy="176" r="104" fill="none" stroke="${school.hue}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="3 7"/>
    <circle cx="150" cy="176" r="86" fill="none" stroke="${school.hue}" stroke-opacity="0.22" stroke-width="1"/>
    ${specks}
    <path d="${motif}" fill="url(#${id}body)" fill-rule="evenodd" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linejoin="round"/>
    <g transform="translate(258 372) scale(1.15)"><path d="${GLYPHS[school.glyph]}" fill="${school.hue}" opacity="0.9"/></g>
    <path d="M0 420 L0 372 Q75 344 150 368 Q225 392 300 364 L300 420z" fill="rgba(4,5,16,0.55)"/>
  </svg>`;
}

// Hero portraits: hooded warden silhouettes with school auras.
export function portraitArt(kind, schoolKey) {
  const school = SCHOOLS[schoolKey] || SCHOOLS.void;
  const id = `p${uid++}`;
  const crowns = {
    pyra: '<path d="M60 52 L74 22 L92 46 L104 16 L116 46 L134 22 L142 52z" fill="#e8c268"/>',
    marrow: '<path d="M58 56 Q80 26 104 40 Q128 26 146 56 Q122 44 102 54 Q80 44 58 56z" fill="#9fe8ff"/>',
    eater: '<path d="M54 58 L66 18 L88 44 L102 10 L116 44 L138 18 L150 58 L128 48 L102 58 L76 48z" fill="#c07aff"/>',
    hero: '<path d="M62 54 L78 26 L94 48 L104 22 L114 48 L130 26 L142 54z" fill="#e8c268" opacity="0.92"/>',
  };
  const eyes = kind === 'eater'
    ? '<circle cx="86" cy="104" r="5" fill="#ff5468"/><circle cx="118" cy="104" r="5" fill="#ff5468"/>'
    : `<circle cx="87" cy="104" r="4.5" fill="${school.hue}"/><circle cx="117" cy="104" r="4.5" fill="${school.hue}"/>`;
  return `<svg viewBox="0 0 204 204" aria-hidden="true">
    <defs>
      <radialGradient id="${id}bg" cx="0.5" cy="0.38" r="0.85">
        <stop offset="0" stop-color="${school.deep}"/>
        <stop offset="0.6" stop-color="#141736"/>
        <stop offset="1" stop-color="#070918"/>
      </radialGradient>
      <linearGradient id="${id}cloak" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${school.hue}"/>
        <stop offset="1" stop-color="#0b0e24"/>
      </linearGradient>
    </defs>
    <rect width="204" height="204" fill="url(#${id}bg)"/>
    <circle cx="102" cy="96" r="72" fill="none" stroke="${school.hue}" stroke-opacity="0.4" stroke-dasharray="3 6"/>
    <path d="M102 34 Q152 52 156 112 Q158 160 176 204 L28 204 Q46 160 48 112 Q52 52 102 34z" fill="url(#${id}cloak)" opacity="0.9"/>
    <ellipse cx="102" cy="104" rx="34" ry="42" fill="#0a0c20"/>
    ${crowns[kind] || crowns.hero}
    ${eyes}
    <path d="M88 134 Q102 142 116 134" stroke="${school.hue}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>
    <g transform="translate(102 178) scale(0.9)"><path d="${GLYPHS[school.glyph]}" fill="${school.hue}"/></g>
  </svg>`;
}

export function crownArt() {
  return `<svg class="crown" viewBox="0 0 300 192" aria-hidden="true">
    <defs>
      <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff3cf"/><stop offset="0.5" stop-color="#e8c268"/>
        <stop offset="1" stop-color="#8a6420"/>
      </linearGradient>
    </defs>
    <path d="M28 150 L44 52 L96 104 L126 30 L146 92 L168 44 L196 108 L240 48 L258 150z" fill="url(#crownGold)" stroke="#5c430f" stroke-width="3" stroke-linejoin="round"/>
    <path d="M150 92 L166 128 L150 164 L134 128z" fill="#0b0e1d" opacity="0.88"/>
    <rect x="24" y="146" width="240" height="26" rx="8" fill="url(#crownGold)" stroke="#5c430f" stroke-width="3"/>
    <circle cx="74" cy="159" r="8" fill="#ff5468"/><circle cx="144" cy="159" r="9" fill="#3cc8ff"/>
    <circle cx="214" cy="159" r="8" fill="#7fe07a"/>
    <path d="M126 30 l10 44 M240 48 l-16 52" stroke="#0b0e1d" stroke-width="4" opacity="0.55"/>
  </svg>`;
}
