// Chance ("Cơ hội") and Community chest ("Khí vận") cards (docs/RULES.md "Thẻ Cơ hội & Khí vận").
// Effects and amounts follow the classic decks; the text is our own.

export type DeckId = 'chance' | 'chest';

export type CardEffect =
  | { k: 'moveTo'; tile: number }
  /** Nearest station/utility ahead; owned: station rent ×2 / utility 10 × a fresh roll. Unowned: may buy. */
  | { k: 'nearest'; kind: 'station' | 'utility' }
  /** Nearest station behind (no salary); normal rent. */
  | { k: 'nearestBack'; kind: 'station' }
  | { k: 'moveBy'; steps: number }
  | { k: 'gain'; amount: number }
  | { k: 'pay'; amount: number }
  | { k: 'payEach'; amount: number }
  | { k: 'collectEach'; amount: number }
  | { k: 'repairs'; house: number; hotel: number }
  | { k: 'jailFree' }
  | { k: 'goToJail' }
  | { k: 'skipTurn'; turns: number }
  /** Pick one owned tile: its rent ×2 until the picker's next turn. */
  | { k: 'landFever' };

export interface Card {
  id: string;
  /** Switched off for now (PO, DECISIONS D11): never shuffled into a deck. */
  disabled?: true;
  deck: DeckId;
  text: string;
  effect: CardEffect;
  /** Part of the optional "Bộ mở rộng Việt Nam" (option vnExpansion). */
  expansion?: true;
}

const c = (deck: DeckId, n: number, text: string, effect: CardEffect, expansion = false): Card => ({
  id: `${deck}-${expansion ? 'vn' : ''}${n}`,
  deck,
  text,
  effect,
  ...(expansion ? { expansion: true as const } : {}),
});

export const CARDS: readonly Card[] = [
  // Cơ hội
  c('chance', 1, 'Có bồ mới, đi cà phê sang chảnh. Tiến tới Đồng Khởi.', { k: 'moveTo', tile: 39 }),
  c('chance', 2, 'Sếp réo lên công ty gấp. Về ô Bắt đầu, nhận 50.', { k: 'moveTo', tile: 0 }),
  c('chance', 3, 'Có hẹn bia hơi với tụi bạn. Tiến tới Hàng Bài; qua Bắt đầu nhận 50.', { k: 'moveTo', tile: 24 }),
  c('chance', 4, 'Nợ tiền nhà, bị chủ trọ đuổi. Tiến tới Cầu Giấy; qua Bắt đầu nhận 50.', { k: 'moveTo', tile: 11 }),
  c('chance', 5, 'Tết về quê, bị hỏi "bao giờ cưới". Ra bến xe gần nhất.\nĐất có chủ: trả thuê x2.\nĐất trống: được mua.', { k: 'nearest', kind: 'station' }),
  c('chance', 6, 'Bị người yêu đá, đi Đà Lạt "chữa lành". Ra bến xe gần nhất.\nĐất có chủ: trả thuê x2.\nĐất trống: được mua.', { k: 'nearest', kind: 'station' }),
  c('chance', 7, 'Tiền điện tháng 6 gấp ba, đi cãi. Tới công ty gần nhất.\nĐất có chủ: tung lại xúc xắc, trả 4 × tổng.\nĐất trống: được mua.', { k: 'nearest', kind: 'utility' }),
  c('chance', 8, 'Cổ phiếu "lùa gà" lại lời. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chance', 9, 'Có anh "làm to" bảo kê. Thẻ Ra tù miễn phí.', { k: 'jailFree' }),
  c('chance', 10, 'Quên khóa xe. Lùi 3 ô.', { k: 'moveBy', steps: -3 }),
  c('chance', 11, 'Nhậu xong lái xe, dính nồng độ cồn. Vào tù.', { k: 'goToJail' }),
  c('chance', 12, 'Mưa to, nhà dột như rổ. Trả 10 mỗi nhà, 30 mỗi khách sạn.', { k: 'repairs', house: 10, hotel: 30 }),
  c('chance', 13, 'Đậu xe vỉa hè, bị cẩu. Nộp 10.', { k: 'pay', amount: 10 }),
  c('chance', 14, 'Cả hội lên Sa Pa "săn mây". Tiến tới Bến xe Mỹ Đình; qua Bắt đầu nhận 50.', { k: 'moveTo', tile: 5 }),
  c('chance', 15, 'Lên chức, bị bắt khao. Trả mỗi người 10.', { k: 'payEach', amount: 10 }),
  c('chance', 16, 'Tới lượt hốt hụi. Nhận 40.', { k: 'gain', amount: 40 }),
  // Khí vận
  c('chest', 1, 'Chốt được deal, sếp thưởng nóng. Về ô Bắt đầu, nhận 50.', { k: 'moveTo', tile: 0 }),
  c('chest', 2, 'Trúng vé số, đãi cả xóm. Nhận 50.', { k: 'gain', amount: 50 }),
  c('chest', 3, 'Ăn ốc vỉa hè, Tào Tháo dí! Ghé Bò sữa Long Thành trả nghiệp; qua Bắt đầu nhận 50.', { k: 'moveTo', tile: 20 }),
  c('chest', 4, 'Bán coin đúng đỉnh. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chest', 5, 'Có chú làm công an phường. Thẻ Ra tù miễn phí.', { k: 'jailFree' }),
  c('chest', 6, 'Đánh bài ngày Tết, bị báo công an. Vào tù.', { k: 'goToJail' }),
  c('chest', 7, 'Có thưởng tháng 13. Nhận 30.', { k: 'gain', amount: 30 }),
  c('chest', 8, 'Được hoàn thuế, đủ hai ly trà sữa. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chest', 9, 'Cưới vợ, bạn bè đi phong bì. Mỗi người đưa bạn 10.', { k: 'collectEach', amount: 10 }),
  c('chest', 10, 'Bảo hiểm đáo hạn. Nhận 30.', { k: 'gain', amount: 30 }),
  c('chest', 11, 'Nhậu quá đà, đi truyền nước. Trả 30.', { k: 'pay', amount: 30 }),
  c('chest', 12, 'Đóng tiền học thêm cho con. Trả 10.', { k: 'pay', amount: 10 }),
  c('chest', 13, 'Làm logo cho quán nhậu, giá bèo. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chest', 14, 'Phường thu tiền làm hẻm. Trả 10 mỗi nhà, 30 mỗi khách sạn.', { k: 'repairs', house: 10, hotel: 30 }),
  c('chest', 15, 'Giải khuyến khích karaoke khu phố. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chest', 16, 'Bán mảnh vườn ông bà để lại. Nhận 30.', { k: 'gain', amount: 30 }),
  // Bộ mở rộng Việt Nam (vnExpansion)
  c('chance', 1, 'Kẹt xe ngã tư Hàng Xanh. Mất 1 lượt.', { k: 'skipTurn', turns: 1 }, true),
  c('chance', 2, 'Đường ngập, xe chết máy. Lùi về bến xe gần nhất phía sau.\nĐất có chủ: trả thuê.\nĐất trống: được mua.', { k: 'nearestBack', kind: 'station' }, true),
  c('chance', 3, 'Sốt đất! Chọn 1 ô của bạn: thuê x2 tới lượt kế của bạn.', { k: 'landFever' }, true),
  c('chance', 4, 'Livestream xả kho cháy đơn. Nhận 30.', { k: 'gain', amount: 30 }, true),
  c('chance', 5, 'Mua đất dự án ma, cò ôm tiền chạy. Mất 30.', { k: 'pay', amount: 30 }, true),
  c('chance', 6, 'Bỏ việc đi phượt xuyên Việt. Tiến tới Ga Sài Gòn; qua Bắt đầu nhận 50.', { k: 'moveTo', tile: 25 }, true),
  c('chest', 1, 'Mùng 1 đi chúc Tết. Mỗi người lì xì bạn 10.', { k: 'collectEach', amount: 10 }, true),
  c('chest', 2, 'Rằm tháng Bảy cúng cô hồn. Trả 10.', { k: 'pay', amount: 10 }, true),
  c('chest', 3, 'Góp tiền xây nhà thờ họ. Trả 10.', { k: 'pay', amount: 10 }, true),
  c('chest', 4, 'Nhậu say, sáng không dậy nổi. Mất 1 lượt.', { k: 'skipTurn', turns: 1 }, true),
  c('chest', 5, 'Trúng số, giấu vợ. Nhận 10.', { k: 'gain', amount: 10 }, true),
  c('chest', 6, 'Con đậu đại học. Mỗi người mừng bạn 10.', { k: 'collectEach', amount: 10 }, true),
];

// D11: land fever is switched off for now. Delete this line to bring the card back.
for (const x of CARDS as Card[]) if (x.effect.k === 'landFever') x.disabled = true;

export const CARD_BY_ID: Readonly<Record<string, Card>> = Object.fromEntries(CARDS.map((x) => [x.id, x]));

export const deckCards = (deck: DeckId, vnExpansion: boolean): string[] =>
  CARDS.filter((x) => x.deck === deck && !x.disabled && (vnExpansion || !x.expansion)).map((x) => x.id);
