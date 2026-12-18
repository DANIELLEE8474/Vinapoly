// Line icons for the tiles, decks and HUD (D42), drawn for Vinapoly in a 24x24 box with currentColor, so
// they stay crisp at any zoom and take the colour of the text around them. They replace the emoji glyphs
// (🚌 ⚡ $ ♦ ➜ ▦ ◎ ⚑), which looked different on every phone and blurred on the board.
import type { ReactNode } from 'react';
import { BOARD } from '@vinapoly/engine';

function Svg({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </svg>
  );
}

/** Bến xe: a coach seen from the front. */
export const IconBus = () => (
  <Svg>
    <rect x="4.5" y="3" width="15" height="15" rx="3" />
    <path d="M4.5 11h15M8 3.5v7.5M16 3.5v7.5" />
    <circle cx="8" cy="14.5" r="1" fill="currentColor" />
    <circle cx="16" cy="14.5" r="1" fill="currentColor" />
    <path d="M7 18v2.5M17 18v2.5" />
  </Svg>
);

/** Ga: a locomotive on rails. */
export const IconTrain = () => (
  <Svg>
    <path d="M7 3h10a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z" />
    <path d="M5 10h14M12 3v7" />
    <circle cx="8.5" cy="13.5" r="1" fill="currentColor" />
    <circle cx="15.5" cy="13.5" r="1" fill="currentColor" />
    <path d="M8 17l-2.5 4M16 17l2.5 4M7 19.5h10" />
  </Svg>
);

/** Công ty Điện lực. */
export const IconBolt = () => (
  <Svg>
    <path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z" fill="currentColor" fillOpacity={0.18} />
  </Svg>
);

/** Công ty Cấp nước. */
export const IconDrop = () => (
  <Svg>
    <path d="M12 3c3.5 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.4 6-11z" fill="currentColor" fillOpacity={0.18} />
    <path d="M9 14.5a3 3 0 0 0 3 3" />
  </Svg>
);

/** Cơ hội: a question mark in a medallion. */
export const IconChance = () => (
  <Svg>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M9.3 9.4a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.9v.6" />
    <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
  </Svg>
);

/** Khí vận: a lucky red envelope (lì xì) with a gold seal. */
export const IconEnvelope = () => (
  <Svg>
    <rect x="5" y="2.5" width="14" height="19" rx="2" fill="currentColor" fillOpacity={0.16} />
    <path d="M5 7.5c2.2 2.2 4.4 3.3 7 3.3s4.8-1.1 7-3.3" />
    <circle cx="12" cy="12.5" r="2.2" />
    <path d="M9 17.5h6" />
  </Svg>
);

/** Thuế: a stack of coins. */
export const IconCoins = () => (
  <Svg>
    <ellipse cx="12" cy="6" rx="6.5" ry="2.5" />
    <path d="M5.5 6v4c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V6" />
    <path d="M5.5 10v4c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-4" />
    <path d="M5.5 14v4c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-4" />
  </Svg>
);

/** Bắt đầu: an arrow round the board. */
export const IconStart = () => (
  <Svg>
    <path d="M20 12a8 8 0 1 1-2.4-5.7" />
    <path d="M18 2.5v4.2h-4.2" />
    <path d="M9 12h6M12.5 9.5L15 12l-2.5 2.5" />
  </Svg>
);

/** Nhà tù: a barred window. */
export const IconJail = () => (
  <Svg>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M8.5 3v18M12 3v18M15.5 3v18M4 9h16" />
  </Svg>
);

/** Bò sữa Long Thành (the free-parking corner): a glass milk bottle with a cap. */
export const IconMilk = () => (
  <Svg>
    <path d="M9.5 2h5v2.5h-5z" />
    <path d="M9.5 4.5 8 8.5v11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-11l-1.5-4" />
    <path d="M8 12h8v7.5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" fill="currentColor" fillOpacity={0.18} />
    <path d="M10.5 15.5c.6-.6 1.4-.6 2 0s1.4.6 2 0" />
  </Svg>
);

/** Lễ hội (switched off, D11): a festival lantern (đèn lồng). */
export const IconLantern = () => (
  <Svg>
    <path d="M12 1.5v2.5M9 4h6" />
    <path d="M12 4.5c4.4 0 6.5 3 6.5 6.5s-2.1 6.5-6.5 6.5S5.5 14.5 5.5 11 7.6 4.5 12 4.5z" fill="currentColor" fillOpacity={0.16} />
    <path d="M12 4.5c-2 1.6-2.8 4-2.8 6.5s.8 4.9 2.8 6.5M12 4.5c2 1.6 2.8 4 2.8 6.5s-.8 4.9-2.8 6.5" />
    <path d="M9.5 17.5h5M10.5 17.5l-.5 3M13.5 17.5l.5 3M12 17.5V22" />
  </Svg>
);

/** Vào tù: handcuffs. */
export const IconCuffs = () => (
  <Svg>
    <circle cx="7" cy="15" r="4.5" />
    <circle cx="17" cy="15" r="4.5" />
    <path d="M7 10.5V7.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" />
    <path d="M10 5.5h4" />
  </Svg>
);

/** Turn the 3D board a quarter. */
export const IconTurn = () => (
  <Svg>
    <path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9" />
    <path d="M19.5 4.5V9H15" />
    <path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15" />
    <path d="M4.5 19.5V15H9" />
  </Svg>
);

/** Winner. */
export const IconTrophy = () => (
  <Svg>
    <path d="M7 3.5h10v5a5 5 0 0 1-10 0z" fill="currentColor" fillOpacity={0.18} />
    <path d="M7 5.5H4v1.5a3 3 0 0 0 3 3M17 5.5h3v1.5a3 3 0 0 1-3 3M12 13.5v3.5M8.5 20.5h7M9.5 20.5l.5-3.5h4l.5 3.5" />
  </Svg>
);

/** The icon for a board tile that has no picture of its own (streets have none). */
export function tileIcon(tile: number): ReactNode {
  const t = BOARD[tile];
  switch (t.kind) {
    case 'station':
      return t.name.startsWith('Ga') ? <IconTrain /> : <IconBus />;
    case 'utility':
      return /nước/i.test(t.name) ? <IconDrop /> : <IconBolt />;
    case 'chance':
      return <IconChance />;
    case 'chest':
      return <IconEnvelope />;
    case 'tax':
      return <IconCoins />;
    case 'corner':
      return { go: <IconStart />, jail: <IconJail />, freeParking: <IconMilk />, goToJail: <IconCuffs /> }[t.corner];
    default:
      return null;
  }
}

/**
 * The Đông Sơn bronze drum face (mặt trống đồng): a sun star in the middle, rings of ticks and flying birds.
 * Drawn faintly behind the board centre, our own simplified version of the motif.
 */
export function DrumFace({ className }: { className?: string }) {
  const rays = 14;
  const star = Array.from({ length: rays }, (_, k) => {
    const a = (k / rays) * Math.PI * 2;
    const b = ((k + 0.5) / rays) * Math.PI * 2;
    return `${50 + 21 * Math.cos(a)},${50 + 21 * Math.sin(a)} ${50 + 7 * Math.cos(b)},${50 + 7 * Math.sin(b)}`;
  }).join(' ');
  const ticks = (r1: number, r2: number, n: number) =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      return <line key={k} x1={50 + r1 * Math.cos(a)} y1={50 + r1 * Math.sin(a)} x2={50 + r2 * Math.cos(a)} y2={50 + r2 * Math.sin(a)} />;
    });
  const birds = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * 360;
    return (
      <path
        key={k}
        transform={`rotate(${a} 50 50) translate(50 12.5)`}
        d="M-5 0.5c1.6-1.3 3.4-1.6 5-0.6 1.6-1 3.4-0.7 5 0.6M0 -0.1l1.8-1.6"
      />
    );
  });
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth={0.55} aria-hidden>
      <polygon points={star} fill="currentColor" fillOpacity={0.35} stroke="none" />
      <circle cx="50" cy="50" r="23.5" />
      <g>{ticks(24.5, 27, 48)}</g>
      <circle cx="50" cy="50" r="28" />
      <circle cx="50" cy="50" r="31" strokeDasharray="0.6 1.4" strokeWidth={1.2} />
      <circle cx="50" cy="50" r="34" />
      <g strokeWidth={0.7}>{birds}</g>
      <circle cx="50" cy="50" r="41" />
      <g>{ticks(41.5, 44, 72)}</g>
      <circle cx="50" cy="50" r="45" />
      <circle cx="50" cy="50" r="48" strokeDasharray="1.2 1.2" />
    </svg>
  );
}
