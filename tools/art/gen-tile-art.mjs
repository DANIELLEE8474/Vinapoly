// Generates the flat travel-poster SVG art for the 36 board tiles (street-name set) and the 22
// landmark tiles (landmark-name set, D37/D38). Each picture is 400x300, named after its art key.
// Run: node tools/art/gen-tile-art.mjs   (outputs to packages/client/src/assets/{tiles,landmarks}/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outTiles = join(root, 'packages', 'client', 'src', 'assets', 'tiles');
const outLandmarks = join(root, 'packages', 'client', 'src', 'assets', 'landmarks');
mkdirSync(outTiles, { recursive: true });
mkdirSync(outLandmarks, { recursive: true });

const rnd = (key) => {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let s = h >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
};

const THEMES = {
  dawn: ['#ffe3bd', '#f7b47c', '#e0704a'],
  day: ['#d8eef7', '#a9d4e8', '#5b9fc4'],
  noon: ['#fdf1cf', '#f6d488', '#d99a3e'],
  dusk: ['#f7c7b0', '#d97e76', '#7a3f63'],
  sea: ['#cfeef2', '#7fc6d9', '#2e7f9e'],
  forest: ['#e4f0cf', '#a8cf8f', '#3f8455'],
  night: ['#2d3a5e', '#47577f', '#e8b84a'],
  jade: ['#d6efe2', '#8fcfb4', '#2f7f6b'],
  gold: ['#fbe9c2', '#f0c56b', '#b46a2a'],
  rose: ['#fbe0da', '#f0a89b', '#b4505a'],
};

function frame(theme, inner, opts = {}) {
  const [c1, c2, c3] = THEMES[theme] || THEMES.day;
  const sun = opts.sun === null ? '' : `<circle cx="${opts.sx ?? 318}" cy="${opts.sy ?? 62}" r="${opts.sr ?? 30}" fill="${opts.sun ?? '#fff3c4'}" opacity="0.9"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="0.62" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ee"/><stop offset="1" stop-color="#3f93ad"/></linearGradient>
<linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc9c"/><stop offset="1" stop-color="#d9a95c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7d87c"/><stop offset="1" stop-color="#c98f2b"/></linearGradient>
<linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0392b"/><stop offset="1" stop-color="#7c1a1a"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e1d0"/><stop offset="1" stop-color="#b3a78f"/></linearGradient>
</defs>
<rect width="400" height="300" fill="url(#sky)"/>
${sun}
${inner}
<rect width="400" height="300" fill="none" stroke="rgba(90,40,15,0.18)" stroke-width="6"/>
</svg>
`;
}

// ---------- small reusable scene parts
const ground = (y, color, d = '') => `<path d="M0 ${y} Q 100 ${y - 18 + d} 200 ${y - 4} T 400 ${y - 14} L400 300 L0 300 Z" fill="${color}"/>`;
const water = (y) => `<rect x="0" y="${y}" width="400" height="${300 - y}" fill="url(#water)"/>
<path d="M20 ${y + 16} q 18 -8 36 0 M120 ${y + 28} q 18 -8 36 0 M240 ${y + 14} q 18 -8 36 0 M310 ${y + 36} q 18 -8 36 0" stroke="#fff" stroke-width="3" fill="none" opacity="0.5" stroke-linecap="round"/>`;
const cloud = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="0.75"><ellipse cx="0" cy="0" rx="26" ry="11" fill="#fff"/><ellipse cx="-16" cy="3" rx="16" ry="8" fill="#fff"/><ellipse cx="18" cy="4" rx="14" ry="7" fill="#fff"/></g>`;
const birds = (x, y) => `<path d="M${x} ${y} q 6 -6 12 0 q 6 -6 12 0 M${x + 26} ${y + 14} q 5 -5 10 0 q 5 -5 10 0" stroke="#4a3a2a" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.65"/>`;
const trunk = (x, y, h = 70) => `<rect x="${x - 3}" y="${y - h}" width="6" height="${h}" rx="3" fill="#7a5230"/>`;
const palm = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q 10 -40 6 -78" stroke="#7a5230" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#2f8a55"><path d="M6 -78 Q -26 -92 -44 -70 Q -20 -76 6 -72Z"/><path d="M6 -78 Q 36 -96 54 -76 Q 28 -80 6 -72Z"/><path d="M6 -78 Q -8 -110 -34 -104 Q -8 -96 6 -76Z"/><path d="M6 -78 Q 24 -112 46 -102 Q 22 -94 6 -76Z"/><path d="M6 -78 Q 10 -108 12 -116 Q 2 -100 2 -78Z"/></g></g>`;
const tree = (x, y, r = 22, c = '#3f8455') => `${trunk(x, y, r * 1.4)}<circle cx="${x}" cy="${y - r * 1.9}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.6}" cy="${y - r * 1.4}" r="${r * 0.7}" fill="${c}" opacity="0.85"/>`;
const roofShape = (x, y, w, h, fill = 'url(#roof)') => `<path d="M${x - w / 2} ${y} Q ${x - w / 4} ${y - h * 0.35} ${x - w * 0.32} ${y - h} L ${x + w * 0.32} ${y - h} Q ${x + w / 4} ${y - h * 0.35} ${x + w / 2} ${y} Z" fill="${fill}"/>`;
const windowGrid = (x, y, cols, rows, w, h, gx, gy, color = '#ffe9a8') => {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) s += `<rect x="${x + c * (w + gx)}" y="${y + r * (h + gy)}" width="${w}" height="${h}" rx="1.5" fill="${color}" opacity="${0.55 + ((r + c) % 3) * 0.15}"/>`;
  return s;
};

// ---------- motifs
const MOTIF = {
  start() {
    return `${ground(236, '#c9a45c')}
      <path d="M0 236 Q200 210 400 236 L400 300 L0 300Z" fill="#bf8f4c"/>
      <path d="M110 236 L110 108 Q200 78 290 108 L290 236" fill="none" stroke="url(#roof)" stroke-width="16"/>
      <path d="M110 108 Q200 78 290 108" fill="none" stroke="url(#gold)" stroke-width="5"/>
      <rect x="130" y="150" width="140" height="78" rx="6" fill="#6d1212"/>
      <text x="200" y="203" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="42" fill="#f6e3b4">GO</text>
      <path d="M318 190 h44 m-14 -13 l14 13 l-14 13" stroke="#fff6da" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
  road() {
    return `${ground(212, '#8fbf6a')}
      <path d="M150 300 L185 196 L215 196 L262 300 Z" fill="#6b6360"/>
      <path d="M198 280 L200 262 M202 238 L203 220 M204 206 L204 200" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"/>
      <g fill="#8a5a3b"><rect x="78" y="168" width="56" height="52"/><rect x="130" y="148" width="42" height="72"/><rect x="236" y="156" width="52" height="64"/><rect x="284" y="176" width="46" height="44"/></g>
      ${roofShape(106, 168, 62, 18)}${roofShape(151, 148, 48, 18)}${roofShape(262, 156, 58, 18)}${roofShape(307, 176, 52, 16)}
      ${windowGrid(88, 180, 3, 2, 10, 12, 7, 8)}${windowGrid(240, 168, 3, 3, 10, 12, 7, 8)}
      ${tree(322, 210, 16)}`;
  },
  gate() {
    return `${ground(228, '#a8c98a')}
      <rect x="110" y="120" width="180" height="108" rx="4" fill="url(#stone)"/>
      <path d="M112 120 L142 84 L258 84 L288 120 Z" fill="url(#roof)"/>
      ${roofShape(200, 88, 190, 24)}
      <rect x="176" y="150" width="48" height="78" rx="24" fill="#5a2a1e"/>
      <rect x="128" y="140" width="26" height="34" rx="4" fill="#6d1212" opacity="0.75"/>
      <rect x="246" y="140" width="26" height="34" rx="4" fill="#6d1212" opacity="0.75"/>
      <path d="M90 132 h220" stroke="url(#gold)" stroke-width="6"/>
      ${tree(64, 232, 22)}${tree(342, 234, 24, '#4a8f5e')}`;
  },
  temple() {
    return `${ground(232, '#b7d18d')}
      <rect x="84" y="208" width="232" height="20" fill="#d9cdb4"/>
      <rect x="102" y="196" width="196" height="14" fill="#c7b79b"/>
      <rect x="120" y="140" width="160" height="58" fill="#f1e2c4"/>
      <rect x="132" y="146" width="14" height="52" fill="#8e1b1b"/><rect x="166" y="146" width="14" height="52" fill="#8e1b1b"/><rect x="220" y="146" width="14" height="52" fill="#8e1b1b"/><rect x="254" y="146" width="14" height="52" fill="#8e1b1b"/>
      ${roofShape(200, 140, 206, 30)}${roofShape(200, 112, 150, 24)}
      <circle cx="200" cy="98" r="8" fill="url(#gold)"/>
      <path d="M200 60 L200 90" stroke="url(#gold)" stroke-width="5"/>`;
  },
  pagoda() {
    return `${ground(238, '#9bc47c')}
      ${[0, 1, 2, 3].map((i) => {
        const w = 132 - i * 24;
        const y = 212 - i * 38;
        return `<rect x="${200 - w * 0.32}" y="${y - 24}" width="${w * 0.64}" height="28" fill="#f3e6cc"/>${roofShape(200, y + 2, w, 16)}${roofShape(200, y - 36, w * 0.86, 15)}`;
      }).join('')}
      <path d="M200 58 L200 34" stroke="url(#gold)" stroke-width="6"/><circle cx="200" cy="30" r="6" fill="url(#gold)"/>
      ${tree(58, 238, 24)}${tree(344, 238, 22, '#3f7a52')}`;
  },
  bridge() {
    return `${water(196)}
      <path d="M0 176 Q 200 196 400 176 L400 220 Q 200 236 0 220 Z" fill="#a88e6a"/>
      <path d="M20 214 Q 200 110 380 214" fill="none" stroke="#8e1b1b" stroke-width="16"/>
      <path d="M20 214 Q 200 110 380 214" fill="none" stroke="url(#gold)" stroke-width="4" stroke-dasharray="2 22"/>
      <rect x="0" y="206" width="58" height="14" fill="#b9a37e"/><rect x="342" y="206" width="58" height="14" fill="#b9a37e"/>
      ${[76, 128, 200, 272, 324].map((x) => `<rect x="${x - 3}" y="${232 - 38 * (1 - Math.abs(x - 200) / 190)}" width="6" height="${42}" fill="#7c1a1a" opacity="0.8"/>`).join('')}
      ${birds(58, 78)}`;
  },
  mountain() {
    return `${ground(236, '#7fa86b')}
      <path d="M-10 240 L110 96 L180 170 L246 84 L410 240 Z" fill="#5d7f7c"/>
      <path d="M110 96 L132 124 L118 132 L104 118 L92 128 Z" fill="#f7f3ea"/>
      <path d="M246 84 L272 116 L256 124 L246 110 L232 122 L222 110 Z" fill="#fffaf0"/>
      <path d="M-10 240 L74 160 L138 218 L182 180 L266 250 L410 240 Z" fill="#46685f" opacity="0.85"/>
      ${cloud(92, 70, 1.1)}${birds(260, 60)}`;
  },
  waterfall() {
    return `${ground(244, '#6f9a63')}
      <path d="M80 90 L320 82 L344 244 L56 244 Z" fill="#5d7f6c"/>
      <path d="M176 96 Q 190 130 172 170 Q 186 206 170 244 L 230 244 Q 214 206 228 170 Q 210 130 224 96 Z" fill="#dff4f7" opacity="0.95"/>
      <path d="M188 100 Q 200 150 186 240 M212 100 Q 202 150 216 240" stroke="#ffffff" stroke-width="6" fill="none" opacity="0.8"/>
      <ellipse cx="200" cy="246" rx="86" ry="16" fill="#bfe6ee" opacity="0.9"/>
      ${cloud(70, 74, 0.9)}${tree(48, 250, 22)}${tree(356, 252, 20, '#3f7a52')}`;
  },
  waterfallTall() {
    return `${ground(248, '#6f9a63')}
      <path d="M40 70 L180 60 L196 248 L24 248 Z" fill="#6d8a74"/><path d="M210 52 L372 64 L390 248 L204 248 Z" fill="#587463"/>
      <path d="M176 78 L232 78 Q 222 130 236 176 Q 220 212 234 248 L172 248 Q 190 212 174 176 Q 188 130 176 78 Z" fill="#e6f6f8"/>
      <path d="M192 86 Q 206 150 190 240 M214 88 Q 200 150 216 240" stroke="#fff" stroke-width="5" fill="none" opacity="0.85"/>
      ${tree(340, 246, 20)}${birds(300, 92)}`;
  },
  karst() {
    return `${water(190)}
      ${[[56, 190, 46, 84], [118, 192, 36, 62], [300, 192, 54, 92], [246, 194, 30, 52], [356, 194, 32, 56]].map(([x, y, r, h]) => `<path d="M${x - r} ${y} Q ${x - r * 0.8} ${y - h * 0.7} ${x - r * 0.25} ${y - h} Q ${x + r * 0.6} ${y - h * 0.72} ${x + r} ${y} Z" fill="#4f7f72"/><path d="M${x - r * 0.5} ${y} Q ${x - r * 0.3} ${y - h * 0.6} ${x} ${y - h * 0.72} Q ${x + r * 0.4} ${y - h * 0.5} ${x + r * 0.5} ${y} Z" fill="#3d6b60" opacity="0.7"/>`).join('')}
      <path d="M150 232 q 30 8 62 0 l -8 14 q -22 6 -46 0 Z" fill="#8e1b1b"/><rect x="176" y="214" width="4" height="22" fill="#5a3a22"/><path d="M180 216 L204 222 L180 228 Z" fill="#f6e3b4"/>
      ${birds(180, 70)}`;
  },
  beach() {
    return `${water(180)}
      <path d="M0 236 Q 140 206 260 232 T 400 222 L400 300 L0 300Z" fill="url(#sand)"/>
      ${palm(82, 238, 1.15)}
      <path d="M300 300 q 14 -60 30 -96" stroke="#e8d9c0" stroke-width="14" fill="none"/><path d="M318 186 l14 8 l-12 12 z" fill="#b93a2e"/>
      <rect x="294" y="216" width="30" height="10" transform="rotate(-12 309 221)" fill="#7c1a1a"/>
      <circle cx="330" cy="180" r="9" fill="#fff3c4"/>
      ${birds(250, 78)}`;
  },
  dunes() {
    return `${ground(210, '#e8c27a')}
      <path d="M0 220 Q 110 168 220 214 T 400 198 L400 300 L0 300Z" fill="#dba85a"/>
      <path d="M0 258 Q 140 222 270 258 T 400 246 L400 300 L0 300Z" fill="#c98f43"/>
      <path d="M52 246 Q 110 230 154 244" stroke="#f6dc9c" stroke-width="3" fill="none" opacity="0.8"/>
      ${cloud(108, 74, 0.9)}${birds(288, 88)}`;
  },
  lake() {
    return `${ground(170, '#8ab77a')}
      ${water(186)}
      <path d="M0 186 Q 100 160 200 182 T 400 174 L400 196 L0 196Z" fill="#3f8455"/>
      ${tree(70, 188, 26)}${tree(328, 188, 24, '#2f6d48')}
      <ellipse cx="206" cy="236" rx="34" ry="7" fill="#8e1b1b"/><rect x="202" y="214" width="4" height="22" fill="#4a2a18"/><path d="M206 214 L228 222 L206 230Z" fill="#fff3c4"/>
      ${[0, 1, 2].map((i) => `<path d="M160 ${266 + i * 10} q 20 -6 40 0 M232 ${262 + i * 10} q 20 -6 40 0" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.45"/>`).join('')}
      ${tree(112, 190, 16, '#4a8f5e')}`;
  },
  cave() {
    return `${ground(250, '#5a6e63')}
      <path d="M40 60 L360 54 L382 270 L18 270 Z" fill="#4f6a5e"/>
      <path d="M110 270 Q 112 140 200 122 Q 288 140 290 270 Z" fill="#1c3330"/>
      <path d="M120 270 Q 126 156 200 140 Q 274 156 280 270" fill="none" stroke="#8fb7a0" stroke-width="5" opacity="0.5"/>
      ${[[140, 118, 14], [172, 102, 18], [210, 96, 16], [246, 112, 14]].map(([x, y, r]) => `<path d="M${x - r} ${y} L${x} ${y + r * 1.7} L${x + r} ${y}Z" fill="#3f5a50"/>`).join('')}
      ${[[150, 270, 12], [248, 270, 14], [200, 270, 10]].map(([x, y, r]) => `<path d="M${x - r} ${y} L${x} ${y - r * 1.6} L${x + r} ${y}Z" fill="#3f5a50"/>`).join('')}
      <ellipse cx="200" cy="272" rx="40" ry="10" fill="#7fc6d9" opacity="0.6"/>`;
  },
  city() {
    return `${ground(252, '#7fa86b')}
      ${[[40, 150, 44, 110], [92, 108, 52, 152], [152, 132, 46, 128], [206, 76, 56, 184], [270, 120, 46, 140], [322, 96, 44, 164]].map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${['#8e5a4a', '#6d748f', '#a56a4f', '#4f6480', '#8a7768', '#5d6f8f'][i]}" rx="3"/>${windowGrid(x + 8, y + 12, Math.floor((w - 16) / 12), Math.floor((h - 20) / 16), 7, 9, 5, 7)}`).join('')}`;
  },
  highrise() {
    return `${ground(254, '#86ad74')}
      ${[[26, 176, 40, 86], [74, 120, 42, 142], [124, 62, 48, 200], [180, 102, 42, 160], [230, 42, 52, 220], [290, 130, 40, 132], [338, 96, 42, 166]].map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${['#3f6482', '#4d7596', '#2f4f6d', '#5a7d9c', '#264566', '#4a6c8f', '#3a5c7c'][i]}" rx="2"/><rect x="${x + w / 2 - 2}" y="${y - 14}" width="4" height="14" fill="#c9b38e"/>${windowGrid(x + 7, y + 10, Math.floor((w - 14) / 10), Math.floor((h - 14) / 14), 5, 7, 4, 6, '#ffe9a8')}`).join('')}`;
  },
  shophouses() {
    return `${ground(256, '#b7a37e')}
      ${[[24, 150, 70, 112, '#e8c56b'], [98, 132, 64, 130, '#e39a6b'], [166, 158, 72, 104, '#8fc3c9'], [242, 126, 66, 136, '#e8c56b'], [312, 148, 64, 114, '#d98a7a']].map(([x, y, w, h, c], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><path d="M${x} ${y + 26} L${x + w} ${y + 22} L${x + w} ${y + 40} L${x} ${y + 44}Z" fill="#8e1b1b"/><rect x="${x + 10}" y="${y + 56}" width="${w - 20}" height="26" fill="#5a3a22" opacity="0.75"/><circle cx="${x + w / 2}" cy="${y + 14}" r="5" fill="#ffd66b"/><rect x="${x + 8}" y="${y + 94}" width="${w - 16}" height="${h - 102}" fill="#6d4a30" opacity="0.55"/>`).join('')}`;
  },
  station() {
    return `${ground(252, '#b9a37e')}
      <rect x="86" y="128" width="228" height="108" rx="4" fill="#f1e2c4"/>
      <path d="M80 132 L200 94 L320 132 Z" fill="url(#roof)"/>
      ${roofShape(200, 104, 130, 24)}
      <circle cx="200" cy="128" r="20" fill="#fff8e6" stroke="#8e1b1b" stroke-width="4"/><path d="M200 128 L200 116 M200 128 L208 134" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/>
      <rect x="104" y="164" width="32" height="52" rx="16" fill="#28577a"/><rect x="264" y="164" width="32" height="52" rx="16" fill="#28577a"/>
      <rect x="150" y="162" width="100" height="74" fill="#6d4a30"/>
      <path d="M150 162 L200 196 L250 162" fill="none" stroke="#8e1b1b" stroke-width="5"/>
      <rect x="26" y="226" width="348" height="12" rx="4" fill="#8e1b1b"/><rect x="26" y="238" width="348" height="6" fill="#5a3a22"/>`;
  },
  bus() {
    return `${ground(238, '#8a8f8f')}
      <path d="M0 238 Q 200 224 400 238 L400 300 L0 300Z" fill="#6f7474"/>
      <rect x="74" y="128" width="252" height="92" rx="14" fill="#f0b13a"/>
      <rect x="74" y="158" width="252" height="20" fill="#8e1b1b"/>
      <rect x="94" y="140" width="44" height="30" rx="5" fill="#cfeef2"/><rect x="148" y="140" width="44" height="30" rx="5" fill="#cfeef2"/><rect x="202" y="140" width="44" height="30" rx="5" fill="#cfeef2"/><rect x="256" y="140" width="52" height="30" rx="5" fill="#cfeef2"/>
      <rect x="90" y="196" width="30" height="16" rx="4" fill="#fff3c4"/><rect x="280" y="196" width="30" height="16" rx="4" fill="#fff3c4"/>
      <circle cx="124" cy="222" r="22" fill="#2a2220"/><circle cx="124" cy="222" r="10" fill="#b9a37e"/><circle cx="278" cy="222" r="22" fill="#2a2220"/><circle cx="278" cy="222" r="10" fill="#b9a37e"/>
      <rect x="100" y="110" width="160" height="18" rx="6" fill="#8e1b1b"/>`;
  },
  market() {
    return `${ground(250, '#b7a37e')}
      ${[[30, 150, 100], [146, 138, 112], [266, 152, 104]].map(([x, y, w], i) => {
        const c = i % 2 ? '#8e1b1b' : '#2f7f6b';
        return `<rect x="${x}" y="${y}" width="${w}" height="96" fill="#e8d8b8"/><path d="M${x - 8} ${y} L${x + w + 8} ${y} L${x + w} ${y - 26} L${x} ${y - 26}Z" fill="${c}"/>${Array.from({ length: 5 }, (_, k) => `<path d="M${x + k * (w / 5)} ${y - 26} L${x + k * (w / 5) + w / 10} ${y - 26} L${x + k * (w / 5) + w / 10} ${y} L${x + k * (w / 5)} ${y}Z" fill="#f6e3b4" opacity="0.85"/>`).join('')}<rect x="${x + 10}" y="${y + 30}" width="${w - 20}" height="44" fill="#6d4a30" opacity="0.55"/>`;
      }).join('')}
      <circle cx="52" cy="128" r="9" fill="#ffd66b"/><circle cx="350" cy="128" r="9" fill="#ffd66b"/>`;
  },
  power() {
    return `${ground(244, '#7fa86b')}
      <path d="M186 66 L158 148 L190 148 L150 226" fill="none" stroke="url(#gold)" stroke-width="0" />
      <path d="M212 58 L168 158 L204 158 L170 236 L252 136 L212 136 L250 58 Z" fill="url(#gold)" stroke="#8e5a12" stroke-width="3" stroke-linejoin="round"/>
      <path d="M84 236 L100 126 L116 236 M100 126 L100 84 M84 150 L116 150 M90 132 L110 132" stroke="#5a4a3c" stroke-width="5" fill="none"/>
      <path d="M300 236 L312 150 L324 236 M312 150 L312 112 M302 168 L322 168" stroke="#5a4a3c" stroke-width="4" fill="none"/>
      ${cloud(70, 68, 0.9)}`;
  },
  water() {
    return `${water(206)}
      <path d="M200 54 Q 252 120 252 160 A 52 52 0 1 1 148 160 Q 148 120 200 54Z" fill="#5bb7d4"/>
      <path d="M176 160 Q 182 196 206 204" stroke="#dff4f7" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.8"/>
      <circle cx="186" cy="148" r="9" fill="#e6f6f8" opacity="0.85"/>
      <path d="M40 206 Q 150 180 260 206" stroke="#8e1b1b" stroke-width="8" fill="none"/>
      <path d="M200 300 q -16 -30 -40 -34 M200 300 q 10 -28 36 -32" stroke="#fff" stroke-width="4" fill="none" opacity="0.5" stroke-linecap="round"/>`;
  },
  cards() {
    return `${ground(240, '#3f6b8f')}
      <g transform="translate(200 168)"><rect x="-92" y="-70" width="86" height="122" rx="10" fill="#c4572b" transform="rotate(-16)"/><rect x="-46" y="-76" width="86" height="122" rx="10" fill="#2c6aa8"/><rect x="2" y="-70" width="86" height="122" rx="10" fill="#8e1b1b" transform="rotate(14)"/>
      <text x="0" y="-4" text-anchor="middle" font-family="Georgia,serif" font-size="52" font-weight="700" fill="#fff3d6" transform="rotate(14 40 0)">?</text><text x="-46" y="-4" text-anchor="middle" font-family="Georgia,serif" font-size="48" font-weight="700" fill="#fff3d6">♦</text></g>`;
  },
  chest() {
    return `${ground(242, '#c9a45c')}
      <rect x="110" y="142" width="180" height="52" rx="24" fill="#8a5a2b"/>
      <rect x="110" y="184" width="180" height="66" rx="8" fill="#a06a34"/>
      <rect x="110" y="178" width="180" height="12" fill="url(#gold)"/><rect x="188" y="166" width="24" height="36" rx="5" fill="url(#gold)"/>
      <rect x="128" y="142" width="14" height="108" fill="url(#gold)"/><rect x="258" y="142" width="14" height="108" fill="url(#gold)"/>
      <path d="M200 92 l12 22 l24 4 l-18 16 l5 24 l-23 -12 l-23 12 l5 -24 l-18 -16 l24 -4Z" fill="#fff3c4" stroke="#e0ae3e" stroke-width="3"/>`;
  },
  tax() {
    return `${ground(244, '#b7c7a0')}
      <circle cx="180" cy="160" r="76" fill="url(#gold)" stroke="#8e5a12" stroke-width="5"/>
      <circle cx="180" cy="160" r="62" fill="none" stroke="#fff3c4" stroke-width="3" opacity="0.6"/>
      <text x="180" y="184" text-anchor="middle" font-family="Georgia,serif" font-size="74" font-weight="700" fill="#6d3b12">%</text>
      <rect x="252" y="128" width="88" height="112" rx="6" fill="#fff8e6" stroke="#b3a78f" stroke-width="3" transform="rotate(8 296 184)"/>
      <path d="M272 160 h50 M272 180 h50 M272 200 h34" stroke="#8a7a66" stroke-width="5" stroke-linecap="round" transform="rotate(8 296 184)"/>`;
  },
  jail() {
    return `${ground(248, '#8a8578')}
      <rect x="70" y="70" width="260" height="178" rx="6" fill="#9b9280"/>
      <rect x="120" y="108" width="160" height="140" rx="8" fill="#3b3530"/>
      ${[136, 160, 184, 208, 232, 256].map((x) => `<rect x="${x}" y="108" width="9" height="140" fill="#c9bfa8"/>`).join('')}
      <rect x="118" y="176" width="164" height="10" fill="#c9bfa8"/>
      <path d="M70 96 h260" stroke="#6f6758" stroke-width="5" stroke-dasharray="14 10"/>`;
  },
  police() {
    return `${ground(246, '#8a8f8f')}
      <path d="M0 246 Q200 234 400 246 L400 300 L0 300Z" fill="#6f7474"/>
      <rect x="94" y="132" width="214" height="82" rx="14" fill="#f3efe4"/><rect x="94" y="158" width="214" height="20" fill="#2c6aa8"/>
      <path d="M94 140 h214 v14 h-214z" fill="#2c6aa8"/><rect x="114" y="144" width="42" height="30" rx="5" fill="#cfeef2"/><rect x="190" y="144" width="42" height="30" rx="5" fill="#cfeef2"/>
      <rect x="94" y="178" width="64" height="20" rx="5" fill="#2c6aa8"/>
      <rect x="156" y="112" width="54" height="14" rx="6" fill="#c0392b"/><rect x="164" y="116" width="14" height="7" fill="#5bb7d4"/><rect x="184" y="116" width="14" height="7" fill="#ffd66b"/>
      <circle cx="140" cy="218" r="20" fill="#2a2220"/><circle cx="140" cy="218" r="9" fill="#b9a37e"/><circle cx="264" cy="218" r="20" fill="#2a2220"/><circle cx="264" cy="218" r="9" fill="#b9a37e"/>
      <path d="M320 128 h40 M330 144 h40" stroke="#2c6aa8" stroke-width="6" stroke-linecap="round"/>`;
  },
  park() {
    return `${ground(200, '#8fc47a')}
      <path d="M172 300 Q 190 220 200 196 Q 210 220 232 300Z" fill="#e8d3a2"/>
      ${tree(70, 212, 34)}${tree(130, 196, 26, '#357a4d')}${tree(280, 206, 36, '#357a4d')}${tree(338, 218, 28)}
      ${birds(180, 72)}<ellipse cx="236" cy="236" rx="40" ry="9" fill="#b9a37e"/><rect x="232" y="216" width="8" height="22" fill="#6d4a30"/>`;
  },
  trees() {
    return `${ground(204, '#8fbf6a')}
      <path d="M0 224 Q 120 186 240 218 T 400 206 L400 300 L0 300Z" fill="#5f9c53"/>
      <path d="M0 248 Q 140 214 280 244 T 400 236 L400 300 L0 300Z" fill="#4a8447"/>
      ${[40, 86, 132, 178, 224, 270, 316, 360].map((x, i) => `<ellipse cx="${x}" cy="${226 + (i % 2) * 10 + Math.sin(x) * 6}" rx="16" ry="10" fill="#2f7345"/><ellipse cx="${x + 70}" cy="${246 + (i % 2) * 8}" rx="18" ry="10" fill="#3c8a52" opacity="${i % 2 ? 0.9 : 0}"/>`).filter((_, i) => i < 8).join('')}
      ${tree(318, 224, 26)}${cloud(94, 70, 0.9)}`;
  },
  pines() {
    return `${ground(220, '#a9c7a0')}
      ${[[60, 230, 54], [128, 236, 70], [332, 232, 66], [286, 236, 48]].map(([x, y, h]) => `<path d="M${x} ${y - h} L${x + h * 0.34} ${y - h * 0.42} L${x + h * 0.18} ${y - h * 0.42} L${x + h * 0.46} ${y} L${x - h * 0.46} ${y} L${x - h * 0.18} ${y - h * 0.42} L${x - h * 0.34} ${y - h * 0.42}Z" fill="#2f6d48"/>`).join('')}
      <path d="M0 244 Q 120 216 240 244 T 400 236 L400 300 L0 300Z" fill="#cfe3c9" opacity="0.8"/>`;
  },
  monument() {
    return `${ground(244, '#9bc47c')}
      <path d="M188 244 L196 110 L216 110 L224 244 Z" fill="url(#stone)"/>
      <path d="M206 110 L206 66" stroke="#8e1b1b" stroke-width="4"/><path d="M206 68 L248 80 L206 94Z" fill="#c0392b"/>
      <rect x="150" y="236" width="112" height="16" rx="4" fill="#b9a37e"/>
      <path d="M206 226 l10 14 h-20z" fill="url(#gold)"/>
      ${tree(86, 246, 24)}${tree(330, 248, 26, '#357a4d')}`;
  },
  lighthouse() {
    return `${water(206)}
      <path d="M60 300 L120 204 L240 210 L270 300Z" fill="#7a8a6a"/>
      <path d="M166 210 L180 96 L214 96 L228 210 Z" fill="#f3efe4"/>
      <path d="M171 164 L223 164 L226 140 L168 140 Z M174 122 L220 122 L217 108 L177 108 Z" fill="#c0392b"/>
      <rect x="176" y="76" width="42" height="22" rx="4" fill="#2f3a4a"/><rect x="182" y="80" width="30" height="14" fill="#ffe9a8"/>
      <path d="M176 76 L197 58 L218 76 Z" fill="#8e1b1b"/>
      <path d="M160 84 L48 54 M234 84 L348 54" stroke="#fff3c4" stroke-width="4" opacity="0.6" stroke-linecap="round"/>
      ${birds(284, 112)}`;
  },
  boats() {
    return `${water(188)}
      ${[[92, 232, '#8e1b1b'], [258, 238, '#2f7f6b'], [336, 218, '#b06a2e']].map(([x, y, c], i) => `<path d="M${x - 54} ${y} Q ${x} ${y + 26} ${x + 54} ${y} L ${x + 44} ${y + 22} Q ${x} ${y + 34} ${x - 44} ${y + 22}Z" fill="${c}"/>${i === 0 ? `<rect x="${x - 34}" y="${y - 22} " width="68" height="22" rx="6" fill="#f0c56b"/><circle cx="${x - 18}" cy="${y - 10}" r="8" fill="#c0392b"/><circle cx="${x + 4}" cy="${y - 10}" r="8" fill="#4a8f5e"/><circle cx="${x + 24}" cy="${y - 10}" r="8" fill="#e0ae3e"/>` : `<rect x="${x - 30}" y="${y - 16}" width="60" height="16" rx="5" fill="#e8d3a2"/><path d="M${x} ${y - 16} L${x} ${y - 66} L${x + 36} ${y - 28}Z" fill="#d9b06b"/>`}<path d="M${x - 40} ${y + 26} q 20 -8 40 0 q 20 8 40 0" stroke="#fff" stroke-width="3" fill="none" opacity="0.55"/>`).join('')}
      ${birds(160, 74)}`;
  },
  dragon() {
    return `${water(194)}
      <path d="M20 204 Q 96 140 180 194 T 380 194" fill="none" stroke="#e07a2a" stroke-width="22" stroke-linecap="round"/>
      <path d="M20 204 Q 96 140 180 194 T 380 194" fill="none" stroke="#f6c04a" stroke-width="7" stroke-dasharray="4 18" stroke-linecap="round"/>
      <circle cx="374" cy="190" r="20" fill="#e07a2a"/><circle cx="380" cy="184" r="5" fill="#fff3c4"/>
      <path d="M346 176 l12 -22 l8 20 M358 174 l18 -16 l2 20" fill="#f6c04a"/>
      <rect x="58" y="206" width="12" height="60" fill="#7c5a3a"/><rect x="170" y="204" width="12" height="62" fill="#7c5a3a"/><rect x="286" y="204" width="12" height="62" fill="#7c5a3a"/>
      ${birds(120, 80)}`;
  },
  flagtower() {
    return `${ground(244, '#9bc47c')}
      <path d="M150 246 L168 116 L232 116 L250 246 Z" fill="url(#stone)"/>
      ${[0, 1, 2].map((i) => `<rect x="${150 + i * 16}" y="${128 + i * 34}" width="${100 - i * 32}" height="6" fill="#a2947c"/>`).join('')}
      <rect x="160" y="96" width="80" height="24" rx="4" fill="#8a7a64"/>
      <rect x="196" y="44" width="5" height="54" fill="#5a4a3c"/>
      <path d="M201 46 L262 58 L201 78 Z" fill="#c0392b"/><circle cx="231" cy="60" r="6" fill="#ffd66b"/>
      ${tree(70, 248, 24)}${tree(332, 248, 22, '#357a4d')}`;
  },
  monumentHill() {
    return `${ground(238, '#a8b98a')}
      <path d="M60 250 Q 170 130 260 162 Q 336 188 352 250Z" fill="#7f9a6c"/>
      <path d="M170 196 L184 112 L208 112 L222 196Z" fill="#8d8676"/><circle cx="196" cy="100" r="16" fill="#8d8676"/>
      <path d="M150 250 L246 250 L238 230 L158 230Z" fill="#b9a37e"/>
      <path d="M118 124 L132 84 L146 124 M112 104 L152 104" stroke="#6d5a44" stroke-width="5" fill="none"/>
      ${cloud(70, 72, 0.9)}${birds(286, 90)}`;
  },
  teaHills() {
    return `${ground(196, '#7ab36b')}
      <path d="M0 214 Q 110 150 230 200 T 400 186 L400 300 L0 300Z" fill="#5a9a55"/>
      <path d="M0 244 Q 130 190 260 232 T 400 220 L400 300 L0 300Z" fill="#4a8447"/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M0 ${222 + i * 12} Q 130 ${168 + i * 12} 260 ${210 + i * 12} T 400 ${198 + i * 12}" stroke="#7fbf6b" stroke-width="4" fill="none" opacity="0.55"/>`).join('')}
      <path d="M196 178 c -18 -12 -22 -30 -2 -34 c 20 4 16 22 -2 34Z" fill="#c0392b" opacity="0.85"/>
      ${cloud(92, 70, 0.9)}`;
  },
  pinePeak() {
    return `${ground(246, '#9bb79a')}
      <path d="M10 250 L150 76 L232 172 L286 110 L400 250Z" fill="#5d7f7c"/>
      <path d="M150 76 L178 112 L164 122 L150 108 L136 120 L124 108Z" fill="#fffaf0"/>
      <rect x="144" y="70" width="12" height="12" fill="#c0392b"/><path d="M150 70 L150 54" stroke="#5a4a3c" stroke-width="3"/>
      <path d="M30 250 L110 172 L162 250Z" fill="#46685f" opacity="0.85"/>
      ${cloud(80, 190, 1.2)}${cloud(260, 150, 1)}${cloud(170, 230, 1.4)}`;
    },
  teaMoc() {
    return `${ground(206, '#8fbf6a')}
      ${[0, 1, 2, 3].map((i) => `<path d="M0 ${214 + i * 22} Q 120 ${176 + i * 22} 250 ${214 + i * 22} T 400 ${202 + i * 22}" stroke="#3f8455" stroke-width="8" fill="none" opacity="${0.85 - i * 0.12}"/>`).join('')}
      ${[54, 118, 300, 356].map((x) => `<ellipse cx="${x}" cy="${196}" rx="24" ry="14" fill="#2f7345"/><ellipse cx="${x + 10}" cy="${188}" rx="16" ry="10" fill="#3f8f55"/>`).join('')}
      <circle cx="300" cy="64" r="34" fill="#ffe9a8" opacity="0.85"/>`;
  },
  bay() {
    return `${water(184)}
      ${[[70, 184, 42, 96, '#4f7f72'], [128, 186, 30, 64, '#427268'], [300, 184, 50, 104, '#4f7f72'], [236, 188, 26, 56, '#427268'], [358, 186, 34, 70, '#4f7f72']].map(([x, y, r, h, c]) => `<path d="M${x - r} ${y} Q ${x - r * 0.82} ${y - h * 0.7} ${x - r * 0.22} ${y - h} Q ${x + r * 0.62} ${y - h * 0.74} ${x + r} ${y} Z" fill="${c}"/>`).join('')}
      <path d="M168 228 q 26 8 58 0 l -8 14 q -20 6 -42 0Z" fill="#f3efe4"/><path d="M196 214 l 26 16 l -26 6Z" fill="#f6c04a"/>
      ${birds(162, 66)}`;
  },
  desert() {
    return `${ground(204, '#e0b46a')}
      <path d="M0 216 Q 120 160 230 206 T 400 190 L400 300 L0 300Z" fill="#d39e4f"/>
      <path d="M0 252 Q 140 210 280 250 T 400 238 L400 300 L0 300Z" fill="#bd833c"/>
      <path d="M0 282 Q 160 252 320 282 T 400 276 L400 300 L0 300Z" fill="#a86f2e"/>
      <circle cx="312" cy="78" r="40" fill="#fff3c4" opacity="0.9"/>`;
  },
  chamTower() {
    return `${ground(244, '#b7a37e')}
      <path d="M148 246 L164 136 L184 106 L204 136 L220 246 Z" fill="#b65a3c"/>
      <path d="M184 106 L184 78 L196 82 L196 104Z" fill="#b65a3c"/>
      <rect x="180" y="168" width="24" height="44" rx="12" fill="#4a2218"/>
      <path d="M156 176 h8 M220 176 h8 M162 208 h6 M218 208 h6" stroke="#f6c04a" stroke-width="5" stroke-linecap="round"/>
      ${tree(72, 246, 24)}${tree(330, 248, 22, '#357a4d')}
      <path d="M0 262 Q 130 244 260 262 T 400 256" stroke="#e0ae3e" stroke-width="5" fill="none" opacity="0.5"/>`;
  },
  bridgeCovered() {
    return `${water(196)}
      <path d="M54 206 L84 150 L316 150 L346 206 Z" fill="#a06a34"/>
      <path d="M76 150 L116 112 L284 112 L324 150Z" fill="url(#roof)"/>
      <rect x="108" y="164" width="184" height="42" fill="#7c1a1a" opacity="0.7"/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${122 + i * 28}" y="170" width="16" height="30" rx="8" fill="#f6c04a" opacity="0.9"/>`).join('')}
      <rect x="76" y="206" width="16" height="70" fill="#6d4a30"/><rect x="308" y="206" width="16" height="70" fill="#6d4a30"/>
      ${[0, 1, 2].map((i) => `<circle cx="${126 + i * 62}" cy="${96 - (i % 2) * 8}" r="11" fill="#e0523a"/><rect x="${124 + i * 62}" y="${100 - (i % 2) * 8}" width="4" height="8" fill="#f6c04a"/>`).join('')}`;
  },
  coast() {
    return `${water(196)}
      <path d="M0 300 L0 188 Q 80 132 168 188 Q 110 220 84 300Z" fill="#7f9a6c"/>
      <path d="M0 188 Q 84 128 168 188" fill="none" stroke="#a8b98a" stroke-width="10"/>
      <path d="M280 222 q 20 6 44 0 l -6 12 q -16 4 -32 0Z" fill="#f3efe4"/><path d="M302 210 l 18 12 l -18 4z" fill="#c0392b"/>
      ${birds(240, 86)}${cloud(70, 74, 0.9)}`;
  },
  pagodaMountain() {
    return `${ground(250, '#7fa86b')}
      <path d="M20 260 L160 110 L230 190 L286 134 L400 260Z" fill="#557a6d"/>
      <path d="M160 110 L188 152 L176 160 L160 148 L144 158 L134 148Z" fill="#d9e6d5"/>
      <rect x="206" y="168" width="44" height="26" fill="#f3e6cc"/>${roofShape(228, 170, 60, 16)}<rect x="218" y="150" width="20" height="14" fill="#f3e6cc"/>${roofShape(228, 152, 34, 12)}
      ${tree(70, 252, 22)}${cloud(96, 76, 0.9)}`;
  },
  fountain() {
    return `${ground(206, '#e8d8b8')}
      <rect x="0" y="206" width="400" height="94" fill="#d9c7a2"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M${30 + i * 92} 206 L${54 + i * 92} 206 L${44 + i * 92} 240 L${40 + i * 92} 240Z" fill="#9bc47c"/><circle cx="${42 + i * 92}" cy="196" r="16" fill="url(#gold)"/>`).join('')}
      <ellipse cx="200" cy="236" rx="86" ry="28" fill="#bfe6ee" stroke="#e9e1d0" stroke-width="8"/>
      <path d="M200 236 Q 180 190 200 168 Q 220 190 200 236Z" fill="#7fc6d9" opacity="0.85"/>
      <path d="M200 170 Q 178 196 156 200 M200 170 Q 222 196 244 200" stroke="#dff4f7" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="200" cy="162" r="8" fill="url(#gold)"/>`;
  },
  harbor() {
    return `${water(200)}
      <path d="M0 300 L0 232 L400 232 L400 300Z" fill="#8a8578"/>
      <rect x="86" y="140" width="16" height="92" fill="#c0392b"/><rect x="240" y="128" width="16" height="104" fill="#c0392b"/>
      <path d="M94 140 L214 128 M94 156 L150 150 M248 128 L156 118" stroke="#e0ae3e" stroke-width="8" stroke-linecap="round"/>
      <rect x="150" y="164" width="72" height="34" rx="4" fill="#2f7f6b"/><rect x="160" y="172" width="16" height="14" fill="#f6e3b4"/><rect x="184" y="172" width="16" height="14" fill="#f6e3b4"/>
      <path d="M120 238 Q 200 214 290 238 L 276 262 Q 200 248 134 262Z" fill="#8e1b1b"/><rect x="192" y="200" width="18" height="30" fill="#f3efe4"/>
      ${birds(300, 92)}`;
  },
  shopping() {
    return `${ground(250, '#f0e2c8')}
      ${[[130, 150, 64, '#8e1b1b'], [206, 172, 56, '#2f7f6b']].map(([x, y, w, c]) => `<path d="M${x} ${y} h${w} l8 88 h-${w + 16}Z" fill="${c}"/><path d="M${x + 14} ${y} q ${w / 2 - 14} -44 ${w - 28} 0" fill="none" stroke="${c}" stroke-width="7"/>`).join('')}
      <rect x="176" y="190" width="44" height="48" rx="6" fill="#f6c04a"/>
      <path d="M196 96 l8 18 l20 3 l-15 14 l4 20 l-17 -10 l-17 10 l4 -20 l-15 -14 l20 -3Z" fill="#fff3c4" stroke="#e0ae3e" stroke-width="4"/>
      <circle cx="92" cy="124" r="8" fill="#e0ae3e"/><circle cx="316" cy="112" r="6" fill="#e0ae3e"/>`;
  },
  tunnel() {
    return `${ground(248, '#7f9a6c')}
      <path d="M40 260 Q 50 90 200 84 Q 350 90 360 260Z" fill="#5d7a66"/>
      <path d="M110 260 Q 118 150 200 142 Q 282 150 290 260Z" fill="#2f4a40"/>
      <path d="M118 260 Q 130 168 200 156 Q 270 168 282 260" fill="none" stroke="#c9bfa8" stroke-width="8" stroke-dasharray="3 10" opacity="0.6"/>
      <path d="M96 260 L190 260 L184 240 L104 240Z" fill="#8e1b1b"/><circle cx="122" cy="258" r="10" fill="#2a2220"/><circle cx="168" cy="258" r="10" fill="#2a2220"/>
      <path d="M196 250 h38 m-10 -8 l10 8 l-10 8" stroke="#fff3c4" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
};

// key -> [motif, theme, opts]
const TILES = {
  'bat-dau': ['start', 'gold'],
  'de-la-thanh': ['gate', 'dawn'],
  'khi-van': ['chest', 'dusk'],
  'kim-ma': ['shophouses', 'noon'],
  'thue-thu-nhap': ['tax', 'day'],
  'ben-xe-my-dinh': ['bus', 'day'],
  'giai-phong': ['bridge', 'dawn'],
  'co-hoi': ['cards', 'sea'],
  'lang': ['pagoda', 'forest'],
  'nguyen-trai': ['city', 'dusk'],
  'nha-tu-tham-tu': ['jail', 'day'],
  'cau-giay': ['bridge', 'sea'],
  'cong-ty-dien-luc': ['power', 'noon'],
  'xuan-thuy': ['lake', 'jade'],
  'pham-hung': ['highrise', 'dusk'],
  'ga-ha-noi': ['station', 'noon'],
  'kim-lien': ['city', 'day'],
  'ba-trieu': ['market', 'dawn'],
  'hai-ba-trung': ['temple', 'rose'],
  'bai-dau-xe-mien-phi': ['park', 'forest'],
  'ly-thuong-kiet': ['park', 'forest'],
  'trang-tien': ['shophouses', 'rose'],
  'hang-bai': ['shophouses', 'dusk'],
  'ga-sai-gon': ['station', 'day'],
  'nam-ky-khoi-nghia': ['highrise', 'day'],
  'le-loi': ['city', 'noon'],
  'cong-ty-cap-nuoc': ['water', 'sea'],
  'le-duan': ['highrise', 'noon'],
  'vao-tu': ['police', 'day'],
  'ham-nghi': ['city', 'sea'],
  'pasteur': ['gate', 'jade'],
  'ton-duc-thang': ['harbor', 'sea'],
  'ben-xe-mien-dong': ['bus', 'dawn'],
  'nguyen-hue': ['fountain', 'noon'],
  'thue-xa-xi': ['shopping', 'rose'],
  'dong-khoi': ['shopping', 'gold'],
};

const LANDMARKS = {
  'ha-giang': ['flagtower', 'dawn'],
  'cao-bang': ['waterfall', 'jade'],
  'dien-bien': ['monumentHill', 'gold'],
  'moc-chau': ['teaHills', 'forest'],
  'sa-pa': ['pinePeak', 'jade'],
  'ninh-binh': ['karst', 'sea'],
  'phong-nha': ['cave', 'jade'],
  'hue': ['temple', 'rose'],
  'mui-ne': ['dunes', 'gold'],
  'nha-trang': ['chamTower', 'sea'],
  'da-lat': ['lake', 'forest'],
  'quy-nhon': ['coast', 'sea'],
  'hoi-an': ['bridgeCovered', 'dusk'],
  'da-nang': ['dragon', 'dawn'],
  'can-tho': ['boats', 'noon'],
  'vung-tau': ['lighthouse', 'sea'],
  'phu-quoc': ['beach', 'noon'],
  'cat-ba': ['bay', 'jade'],
  'yen-tu': ['pagodaMountain', 'forest'],
  'ha-long': ['bay', 'sea'],
  'sai-gon': ['station', 'dusk'],
  'ha-noi': ['lake', 'noon'],
};

let count = 0;
for (const [dir, table] of [
  [outTiles, TILES],
  [outLandmarks, LANDMARKS],
]) {
  for (const [key, [motif, theme]] of Object.entries(table)) {
    const fn = MOTIF[motif];
    if (!fn) throw new Error(`missing motif ${motif} for ${key}`);
    const svg = frame(theme, fn(key), { sx: 310 + Math.round(rnd(key)() * 30), sy: 56 + Math.round(rnd(key + 'y')() * 18) });
    writeFileSync(join(dir, `${key}.svg`), svg, 'utf8');
    count++;
  }
}
console.log(`wrote ${count} tile pictures`);
