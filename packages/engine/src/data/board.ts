// The 40-tile board, data-driven (docs/RULES.md "Bàn cờ 40 ô"). Rename tiles freely; do not change
// the numbers without a playtest. Every amount is a multiple of the 10K note (data/money.ts, DECISIONS D28).
import { roundMoney } from './money';

export type ColorGroup =
  | 'brown'
  | 'lightBlue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkBlue';

export type CornerKind = 'go' | 'jail' | 'freeParking' | 'goToJail';

export type Tile =
  | { kind: 'land'; name: string; group: ColorGroup; price: number; rent: readonly number[]; houseCost: number }
  | { kind: 'station'; name: string; price: number }
  | { kind: 'utility'; name: string; price: number }
  | { kind: 'chance'; name: string }
  | { kind: 'chest'; name: string }
  | { kind: 'tax'; name: string; amount: number }
  | { kind: 'corner'; name: string; corner: CornerKind };

export type OwnableTile = Extract<Tile, { price: number }>;

const land = (name: string, group: ColorGroup, price: number, rent: number[], houseCost: number): Tile => ({
  kind: 'land',
  name,
  group,
  price,
  rent,
  houseCost,
});

export const BOARD: readonly Tile[] = [
  { kind: 'corner', name: 'Bắt đầu', corner: 'go' },
  land('Đê La Thành', 'brown', 60, [10, 20, 30, 90, 160, 250], 50),
  { kind: 'chest', name: 'Khí vận' },
  land('Kim Mã', 'brown', 60, [10, 20, 60, 180, 320, 450], 50),
  { kind: 'tax', name: 'Thuế thu nhập', amount: 200 },
  { kind: 'station', name: 'Bến xe Mỹ Đình', price: 200 },
  land('Giải Phóng', 'lightBlue', 100, [10, 30, 90, 270, 400, 550], 50),
  { kind: 'chance', name: 'Cơ hội' },
  land('Láng', 'lightBlue', 100, [10, 30, 90, 270, 400, 550], 50),
  land('Nguyễn Trãi', 'lightBlue', 120, [10, 40, 100, 300, 450, 600], 50),
  { kind: 'corner', name: 'Nhà tù / Thăm tù', corner: 'jail' },
  land('Cầu Giấy', 'pink', 140, [10, 50, 150, 450, 630, 750], 100),
  { kind: 'utility', name: 'Công ty Điện lực', price: 150 },
  land('Xuân Thủy', 'pink', 140, [10, 50, 150, 450, 630, 750], 100),
  land('Phạm Hùng', 'pink', 160, [20, 60, 180, 500, 700, 900], 100),
  { kind: 'station', name: 'Ga Hà Nội', price: 200 },
  land('Kim Liên', 'orange', 180, [20, 70, 200, 550, 750, 950], 100),
  { kind: 'chest', name: 'Khí vận' },
  land('Bà Triệu', 'orange', 180, [20, 70, 200, 550, 750, 950], 100),
  land('Hai Bà Trưng', 'orange', 200, [20, 80, 220, 600, 800, 1000], 100),
  { kind: 'corner', name: 'Bãi đậu xe miễn phí', corner: 'freeParking' },
  land('Lý Thường Kiệt', 'red', 220, [20, 90, 250, 700, 880, 1050], 150),
  { kind: 'chance', name: 'Cơ hội' },
  land('Tràng Tiền', 'red', 220, [20, 90, 250, 700, 880, 1050], 150),
  land('Hàng Bài', 'red', 240, [20, 100, 300, 750, 930, 1100], 150),
  { kind: 'station', name: 'Ga Sài Gòn', price: 200 },
  land('Nam Kỳ Khởi Nghĩa', 'yellow', 260, [30, 110, 330, 800, 980, 1150], 150),
  land('Lê Lợi', 'yellow', 260, [30, 110, 330, 800, 980, 1150], 150),
  { kind: 'utility', name: 'Công ty Cấp nước', price: 150 },
  land('Lê Duẩn', 'yellow', 280, [30, 120, 360, 850, 1030, 1200], 150),
  { kind: 'corner', name: 'Vào tù', corner: 'goToJail' },
  land('Hàm Nghi', 'green', 300, [30, 130, 390, 900, 1100, 1280], 200),
  land('Pasteur', 'green', 300, [30, 130, 390, 900, 1100, 1280], 200),
  { kind: 'chest', name: 'Khí vận' },
  land('Tôn Đức Thắng', 'green', 320, [30, 150, 450, 1000, 1200, 1400], 200),
  { kind: 'station', name: 'Bến xe Miền Đông', price: 200 },
  { kind: 'chance', name: 'Cơ hội' },
  land('Nguyễn Huệ', 'darkBlue', 350, [40, 180, 500, 1100, 1300, 1500], 200),
  { kind: 'tax', name: 'Thuế xa xỉ', amount: 100 },
  land('Đồng Khởi', 'darkBlue', 400, [50, 200, 600, 1400, 1700, 2000], 200),
];

export const BOARD_SIZE = 40;
export const GO = 0;
export const JAIL = 10;
export const FREE_PARKING = 20;
export const GO_TO_JAIL = 30;

/** Rent for 1, 2, 3, 4 stations with the same owner. */
export const STATION_RENT = [0, 30, 50, 100, 200] as const;
/** Utility rent = multiplier × dice total; index = utilities owned. */
export const UTILITY_MULT = [0, 4, 10] as const;

export const ECONOMY = {
  salary: 200,
  jailFine: 50,
  bankHouses: 32,
  bankHotels: 12,
  /** Interest added to the mortgage value when lifting a mortgage, and the fee paid by a new owner. */
  mortgageInterest: 0.1,
  /** Share of the printed price the bank offers for land nobody bought at a debtor's auction. */
  bankBuyRate: 0.5,
} as const;

export const isOwnable = (t: Tile): t is OwnableTile => t.kind === 'land' || t.kind === 'station' || t.kind === 'utility';

export const OWNABLE_TILES: readonly number[] = BOARD.map((t, i) => (isOwnable(t) ? i : -1)).filter((i) => i >= 0);

export const GROUP_TILES: Readonly<Record<ColorGroup, readonly number[]>> = (() => {
  const out = {} as Record<ColorGroup, number[]>;
  BOARD.forEach((t, i) => {
    if (t.kind === 'land') (out[t.group] ??= []).push(i);
  });
  return out;
})();

export const STATION_TILES = BOARD.map((t, i) => (t.kind === 'station' ? i : -1)).filter((i) => i >= 0);
export const UTILITY_TILES = BOARD.map((t, i) => (t.kind === 'utility' ? i : -1)).filter((i) => i >= 0);

/** Half the printed price, rounded up to 10K (utilities 150 -> 80, Nguyễn Huệ 350 -> 180). */
export const mortgageValue = (tile: number): number => {
  const t = BOARD[tile];
  if (!isOwnable(t)) throw new Error(`tile ${tile} is not ownable`);
  return roundMoney(t.price / 2);
};

/** What the bank pays back for one house: half its cost, rounded up to 10K. */
export const houseRefund = (houseCost: number): number => roundMoney(houseCost / 2);

/** Mortgage value + 10% interest. */
export const unmortgageCost = (tile: number): number => {
  const m = mortgageValue(tile);
  return m + interestOn(tile);
};

/** 10% of the mortgage value, rounded up to 10K: never less than one 10K note. */
export const interestOn = (tile: number): number => roundMoney(mortgageValue(tile) * ECONOMY.mortgageInterest);

/** What the bank offers for unmortgaged land a player in debt could not sell at auction. */
export const bankBuyPrice = (tile: number): number => {
  const t = BOARD[tile];
  if (!isOwnable(t)) throw new Error(`tile ${tile} is not ownable`);
  return roundMoney(t.price * ECONOMY.bankBuyRate);
};
