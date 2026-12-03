// The 40-tile board, data-driven (docs/RULES.md "Bàn cờ 40 ô"). Rename tiles freely; do not change
// the numbers without a playtest. Every amount is a multiple of the 10K note and the economy is sized for a
// 380K start, one note of each value (data/money.ts, DECISIONS D28).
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
  land('Đê La Thành', 'brown', 20, [10, 20, 30, 40, 60, 90], 10),
  { kind: 'chest', name: 'Khí vận' },
  land('Kim Mã', 'brown', 20, [10, 20, 30, 60, 110, 150], 10),
  { kind: 'tax', name: 'Thuế thu nhập', amount: 50 },
  { kind: 'station', name: 'Bến xe Mỹ Đình', price: 50 },
  land('Giải Phóng', 'lightBlue', 30, [10, 20, 30, 90, 140, 190], 10),
  { kind: 'chance', name: 'Cơ hội' },
  land('Láng', 'lightBlue', 30, [10, 20, 30, 90, 140, 190], 10),
  land('Nguyễn Trãi', 'lightBlue', 40, [10, 20, 40, 100, 150, 200], 10),
  { kind: 'corner', name: 'Nhà tù / Thăm tù', corner: 'jail' },
  land('Cầu Giấy', 'pink', 40, [10, 20, 50, 150, 210, 250], 20),
  { kind: 'utility', name: 'Công ty Điện lực', price: 40 },
  land('Xuân Thủy', 'pink', 40, [10, 20, 50, 150, 210, 250], 20),
  land('Phạm Hùng', 'pink', 50, [10, 20, 60, 170, 240, 300], 20),
  { kind: 'station', name: 'Ga Hà Nội', price: 50 },
  land('Kim Liên', 'orange', 50, [20, 30, 70, 190, 250, 320], 20),
  { kind: 'chest', name: 'Khí vận' },
  land('Bà Triệu', 'orange', 50, [20, 30, 70, 190, 250, 320], 20),
  land('Hai Bà Trưng', 'orange', 60, [20, 30, 80, 200, 270, 340], 20),
  { kind: 'corner', name: 'Bãi đậu xe miễn phí', corner: 'freeParking' },
  land('Lý Thường Kiệt', 'red', 60, [20, 30, 90, 240, 300, 350], 30),
  { kind: 'chance', name: 'Cơ hội' },
  land('Tràng Tiền', 'red', 60, [20, 30, 90, 240, 300, 350], 30),
  land('Hàng Bài', 'red', 70, [20, 40, 100, 250, 310, 370], 30),
  { kind: 'station', name: 'Ga Sài Gòn', price: 50 },
  land('Nam Kỳ Khởi Nghĩa', 'yellow', 70, [20, 40, 110, 270, 330, 390], 30),
  land('Lê Lợi', 'yellow', 70, [20, 40, 110, 270, 330, 390], 30),
  { kind: 'utility', name: 'Công ty Cấp nước', price: 40 },
  land('Lê Duẩn', 'yellow', 80, [20, 40, 120, 290, 350, 400], 30),
  { kind: 'corner', name: 'Vào tù', corner: 'goToJail' },
  land('Hàm Nghi', 'green', 80, [20, 50, 130, 300, 370, 430], 40),
  land('Pasteur', 'green', 80, [20, 50, 130, 300, 370, 430], 40),
  { kind: 'chest', name: 'Khí vận' },
  land('Tôn Đức Thắng', 'green', 90, [30, 50, 150, 340, 400, 470], 40),
  { kind: 'station', name: 'Bến xe Miền Đông', price: 50 },
  { kind: 'chance', name: 'Cơ hội' },
  land('Nguyễn Huệ', 'darkBlue', 90, [30, 60, 170, 370, 440, 500], 40),
  { kind: 'tax', name: 'Thuế xa xỉ', amount: 20 },
  land('Đồng Khởi', 'darkBlue', 100, [40, 70, 200, 470, 570, 670], 40),
];

export const BOARD_SIZE = 40;
export const GO = 0;
export const JAIL = 10;
export const FREE_PARKING = 20;
export const GO_TO_JAIL = 30;

/** Rent for 1, 2, 3, 4 stations with the same owner. */
export const STATION_RENT = [0, 10, 20, 40, 70] as const;
/** Utility rent = multiplier × dice total; index = utilities owned. */
export const UTILITY_MULT = [0, 2, 4] as const;

export const ECONOMY = {
  salary: 50,
  jailFine: 10,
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

/** Half the printed price, rounded up to 10K (Kim Mã 20 -> 10, Phạm Hùng 50 -> 30). */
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
