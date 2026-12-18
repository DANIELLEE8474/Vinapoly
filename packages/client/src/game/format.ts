import { DEFAULT_OPTIONS, cardText as cardTextIn, tileLabel, type ColorGroup, type GameEvent, type PlayerId } from '@vinapoly/engine';

/** Game money shown as thousands of đồng: 1500 -> "1.500K". */
export const money = (n: number): string => `${n.toLocaleString('vi-VN')}K`;

export const PLAYER_COLORS = ['#e0453a', '#2f7de1', '#2aa36b', '#e9a822', '#9b59d0', '#e46bb0'];

export const playerColor = (id: PlayerId): string => PLAYER_COLORS[(Number(id.slice(1)) - 1) % PLAYER_COLORS.length];

export const GROUP_COLORS: Record<ColorGroup, string> = {
  brown: '#8a5a3b',
  lightBlue: '#7cc6e8',
  pink: '#d9559b',
  orange: '#ee8a2d',
  red: '#d8342c',
  yellow: '#efc934',
  green: '#2f9a58',
  darkBlue: '#24478f',
};

export const GROUP_NAMES: Record<ColorGroup, string> = {
  brown: 'Nâu',
  lightBlue: 'Xanh nhạt',
  pink: 'Hồng',
  orange: 'Cam',
  red: 'Đỏ',
  yellow: 'Vàng',
  green: 'Xanh lá',
  darkBlue: 'Xanh đậm',
};

// D37: which set of street names the game on screen uses. GameView sets it from the game's options on every render.
let landmarkNames: boolean = DEFAULT_OPTIONS.landmarkNames ?? false;
export const setLandmarkNames = (on: boolean): void => {
  landmarkNames = on;
};
export const landmarksOn = (): boolean => landmarkNames;

export const tileName = (t: number): string => tileLabel(t, landmarkNames);
export const cardText = (id: string): string => cardTextIn(id, landmarkNames);

const REASONS: Record<string, string> = {
  rent: 'tiền thuê',
  tax: 'thuế',
  card: 'thẻ',
  repairs: 'sửa nhà',
  jailFine: 'phạt ra tù',
  interest: 'lãi 10% đất thế chấp',
  auction: 'đấu giá',
};

/** One Vietnamese log line per event; `name` maps seat ids to display names. */
export function describe(e: GameEvent, name: (id: PlayerId | null) => string): string | null {
  switch (e.e) {
    case 'turn':
      return `— Lượt ${e.n} (vòng ${e.round}): ${name(e.player)} —`;
    case 'skipped':
      return `${name(e.player)} mất lượt.`;
    case 'rolled':
      return `${name(e.player)} tung ${e.dice[0]} + ${e.dice[1]} = ${e.dice[0] + e.dice[1]}${e.doubles && e.purpose !== 'utility' ? ' (đôi!)' : ''}${e.purpose === 'utility' ? ' để tính tiền công ty' : ''}.`;
    case 'moved':
      return `${name(e.player)} tới ${tileName(e.to)}.`;
    case 'salary':
      return `${name(e.player)} qua Bắt đầu, nhận ${money(e.amount)}.`;
    case 'bought':
      return `${name(e.player)} mua ${tileName(e.tile)} giá ${money(e.price)}.`;
    case 'declined':
      return `${name(e.player)} không mua ${tileName(e.tile)}.`;
    case 'auctionStart':
      return e.seller ? `${name(e.seller)} đem ${tileName(e.tile)} ra đấu giá để trả nợ!` : `Đấu giá ${tileName(e.tile)}!`;
    case 'bid':
      return `${name(e.player)} trả ${money(e.amount)}.`;
    case 'passed':
      return `${name(e.player)} bỏ đấu giá.`;
    case 'auctionWon':
      return e.seller
        ? `${name(e.player)} mua ${tileName(e.tile)} của ${name(e.seller)} với ${money(e.amount)}.`
        : `${name(e.player)} thắng đấu giá ${tileName(e.tile)} với ${money(e.amount)}.`;
    case 'bankOffer':
      return `Không ai mua. Ngân hàng chào mua ${tileName(e.tile)} giá ${money(e.amount)}.`;
    case 'soldToBank':
      return `${name(e.player)} bán ${tileName(e.tile)} cho ngân hàng, nhận ${money(e.amount)}.`;
    case 'keptLand':
      return `${name(e.player)} giữ lại ${tileName(e.tile)}.`;
    case 'auctionNoSale':
      return `Không ai trả giá ${tileName(e.tile)}.`;
    case 'paid':
      if (e.from === 'bank') return `${name(e.to)} nhận ${money(e.amount)} (${REASONS[e.reason] ?? e.reason}).`;
      return `${name(e.from)} trả ${money(e.amount)} cho ${e.to ? name(e.to) : 'ngân hàng'} (${REASONS[e.reason] ?? e.reason}).`;
    case 'change':
      return `${name(e.from)} đưa ${money(e.given)}, ${e.to ? name(e.to) : 'ngân hàng'} thối lại ${money(e.change)}.`;
    case 'exchanged':
      return `Ngân hàng đổi tiền lẻ cho ${name(e.player)} để thối tiền.`;
    case 'autoPay':
      return `${name(e.player)} ${e.on ? 'bật' : 'tắt'} tự động chi tiền.`;
    case 'potTaken':
      return `${name(e.player)} ăn hũ ở Bò sữa Long Thành: ${money(e.amount)}!`;
    case 'card':
      return null; // shown as a card popup + its own line in the log component
    case 'jailed':
      return `${name(e.player)} vào tù${e.reason === 'doubles' ? ' (3 lần đôi liên tiếp)' : ''}.`;
    case 'leftJail':
      return `${name(e.player)} ra tù${{ fine: ' (nộp phạt)', card: ' (dùng thẻ)', doubles: ' (tung được đôi)', forcedFine: ' (trượt lần 3, bắt buộc nộp phạt)' }[e.how]}.`;
    case 'stayedInJail':
      return `${name(e.player)} không ra đôi, ở lại trong tù.`;
    case 'built':
      return `${name(e.player)} xây ${e.houses === 5 ? 'khách sạn' : `nhà thứ ${e.houses}`} ở ${tileName(e.tile)}.`;
    case 'sold':
      return `${name(e.player)} bán công trình ở ${tileName(e.tile)}, nhận ${money(e.refund)}.`;
    case 'mortgaged':
      return `${name(e.player)} thế chấp ${tileName(e.tile)}, nhận ${money(e.amount)}.`;
    case 'unmortgaged':
      return `${name(e.player)} chuộc ${tileName(e.tile)}, trả ${money(e.amount)}.`;
    case 'tradeOffered':
      return `${name(e.offer.from)} đề nghị giao dịch với ${name(e.offer.to)}.`;
    case 'tradeAccepted':
      return 'Giao dịch đã chốt.';
    case 'tradeRejected':
      return 'Giao dịch bị từ chối.';
    case 'tradeCancelled':
      return e.why === 'stale'
        ? 'Giao dịch bị huỷ (không còn hợp lệ).'
        : e.why === 'turnEnded'
          ? 'Hết lượt, lời đề nghị giao dịch bị huỷ.'
          : 'Giao dịch đã được rút lại.';
    case 'debt':
      return `${name(e.debtor)} nợ ${money(e.amount)} mà không đủ tiền mặt: phải bán nhà, thế chấp hoặc phá sản.`;
    case 'bankrupt':
      return `${name(e.player)} PHÁ SẢN${e.creditor ? `, toàn bộ tài sản về ${name(e.creditor)}` : ', tài sản về ngân hàng'}.`;
    case 'picked':
      return e.reason === 'festival'
        ? `${name(e.player)} mở Lễ hội ở ${tileName(e.tile)}: tiền thuê x2!`
        : `Sốt đất ở ${tileName(e.tile)}: tiền thuê x2 tới lượt kế của ${name(e.player)}!`;
    case 'skipTurns':
      return `${name(e.player)} sẽ mất ${e.turns} lượt.`;
    case 'won':
      return `🏆 ${name(e.player)} THẮNG${
        e.reason === 'maxRounds' ? ' (giàu nhất khi hết số vòng)' : e.reason === 'firstBankrupt' ? ' (giàu nhất khi có người phá sản)' : ''
      }!`;
  }
}
