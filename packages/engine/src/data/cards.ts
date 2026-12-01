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
  c('chance', 1, 'Có bồ mới, phải dẫn đi cà phê sang chảnh cho có mặt mũi. Tiến tới Đồng Khởi.', { k: 'moveTo', tile: 39 }),
  c('chance', 2, 'Sếp réo "lên công ty gấp, có biến". Về ô Bắt đầu, nhận 200.', { k: 'moveTo', tile: 0 }),
  c('chance', 3, 'Lỡ hẹn bia hơi với tụi bạn, không tới là bị chửi cả năm. Tiến tới Hàng Bài; qua Bắt đầu nhận 200.', { k: 'moveTo', tile: 24 }),
  c('chance', 4, 'Bị chủ trọ đuổi vì nợ tiền nhà hai tháng. Tiến tới Cầu Giấy tìm phòng mới; qua Bắt đầu nhận 200.', { k: 'moveTo', tile: 11 }),
  c('chance', 5, 'Tết rồi, về quê nghe họ hàng hỏi "bao giờ cưới". Ra bến xe gần nhất. Bến có chủ: trả gấp đôi tiền thuê. Chưa có chủ: được mua.', { k: 'nearest', kind: 'station' }),
  c('chance', 6, 'Bị người yêu đá, đi Đà Lạt "chữa lành". Ra bến xe gần nhất. Bến có chủ: trả gấp đôi tiền thuê. Chưa có chủ: được mua.', { k: 'nearest', kind: 'station' }),
  c('chance', 7, 'Hóa đơn tiền điện tháng 6 gấp ba, lên điện lực cãi tay đôi. Tới công ty gần nhất; có chủ: tung lại, trả 10 × tổng.', { k: 'nearest', kind: 'utility' }),
  c('chance', 8, 'Mã cổ phiếu "lùa gà" lần này lại lời. Nhận 50.', { k: 'gain', amount: 50 }),
  c('chance', 9, 'Có ông anh "làm to" bảo kê. Thẻ Ra tù miễn phí.', { k: 'jailFree' }),
  c('chance', 10, 'Đi nửa đường mới nhớ ra quên khóa xe. Lùi 3 ô.', { k: 'moveBy', steps: -3 }),
  c('chance', 11, 'Nhậu xong vẫn cố lái xe về, dính chốt nồng độ cồn. Vào tù.', { k: 'goToJail' }),
  c('chance', 12, 'Mưa một trận, nhà dột như cái rổ. Trả 25 mỗi nhà, 100 mỗi khách sạn.', { k: 'repairs', house: 25, hotel: 100 }),
  c('chance', 13, 'Đậu xe trên vỉa hè, bị phường cẩu. Nộp 15.', { k: 'pay', amount: 15 }),
  c('chance', 14, 'Rủ cả hội lên Sa Pa "săn mây", thật ra là đi nhậu. Tiến tới Bến xe Mỹ Đình; qua Bắt đầu nhận 200.', { k: 'moveTo', tile: 5 }),
  c('chance', 15, 'Lên chức trưởng phòng, bị cả bọn bắt khao. Trả mỗi người 50.', { k: 'payEach', amount: 50 }),
  c('chance', 16, 'Hụi cuối năm tới lượt hốt. Nhận 150.', { k: 'gain', amount: 150 }),
  // Khí vận
  c('chest', 1, 'Chốt được deal lớn, sếp gọi về nhận thưởng nóng. Về ô Bắt đầu, nhận 200.', { k: 'moveTo', tile: 0 }),
  c('chest', 2, 'Trúng vé số, đủ đãi cả xóm một chầu. Nhận 200.', { k: 'gain', amount: 200 }),
  c('chest', 3, 'Ăn ốc vỉa hè xong "xả lũ" cả đêm, đi khám. Trả 50.', { k: 'pay', amount: 50 }),
  c('chest', 4, 'Bán coin đúng đỉnh, lần đầu tiên trong đời. Nhận 50.', { k: 'gain', amount: 50 }),
  c('chest', 5, 'Ông chú bên ngoại làm công an phường. Thẻ Ra tù miễn phí.', { k: 'jailFree' }),
  c('chest', 6, 'Sát phạt bài bạc ngày Tết, bị hàng xóm báo công an. Vào tù.', { k: 'goToJail' }),
  c('chest', 7, 'Thưởng Tết tháng 13, năm nay công ty không xù. Nhận 100.', { k: 'gain', amount: 100 }),
  c('chest', 8, 'Quyết toán thuế được hoàn, đủ mua hai ly trà sữa. Nhận 20.', { k: 'gain', amount: 20 }),
  c('chest', 9, 'Cưới vợ! Cả đám bạn phải đi phong bì. Mỗi người đưa bạn 10.', { k: 'collectEach', amount: 10 }),
  c('chest', 10, 'Bảo hiểm nhân thọ đáo hạn, may mà chưa huỷ ngang. Nhận 100.', { k: 'gain', amount: 100 }),
  c('chest', 11, 'Nhậu quá đà, nhập viện truyền nước. Trả 100.', { k: 'pay', amount: 100 }),
  c('chest', 12, 'Con học dốt, phải đóng tiền học thêm. Trả 50.', { k: 'pay', amount: 50 }),
  c('chest', 13, 'Nhận job làm logo cho quán nhậu, bị trả giá bèo. Nhận 25.', { k: 'gain', amount: 25 }),
  c('chest', 14, 'Phường thu tiền nâng cấp hẻm, ai cũng phải đóng. Trả 40 mỗi nhà, 115 mỗi khách sạn.', { k: 'repairs', house: 40, hotel: 115 }),
  c('chest', 15, 'Ăn giải khuyến khích karaoke khu phố nhờ hát to nhất. Nhận 10.', { k: 'gain', amount: 10 }),
  c('chest', 16, 'Bán mảnh vườn ông bà để lại, lẹ tay hơn mấy ông chú. Nhận 100.', { k: 'gain', amount: 100 }),
  // Bộ mở rộng Việt Nam (vnExpansion)
  c('chance', 1, 'Kẹt xe ngã tư Hàng Xanh, chửi thề cả tiếng vẫn không nhúc nhích. Mất 1 lượt.', { k: 'skipTurn', turns: 1 }, true),
  c('chance', 2, 'Mưa chiều, đường ngập tới yên, xe chết máy. Lùi về bến xe gần nhất phía sau, có chủ thì trả thuê bình thường.', { k: 'nearestBack', kind: 'station' }, true),
  c('chance', 3, 'Sốt đất, cò kéo về rần rần! Chọn 1 ô của bạn: tiền thuê x2 tới lượt kế của bạn. Chưa có ô nào thì bỏ thẻ.', { k: 'landFever' }, true),
  c('chance', 4, 'Livestream "xả kho" cháy đơn. Nhận 100.', { k: 'gain', amount: 100 }, true),
  c('chance', 5, 'Xuống tiền mua đất dự án ma, cò ôm tiền chạy mất. Mất 100.', { k: 'pay', amount: 100 }, true),
  c('chance', 6, 'Bỏ việc đi phượt xuyên Việt. Tiến tới Ga Sài Gòn; qua Bắt đầu nhận 200.', { k: 'moveTo', tile: 25 }, true),
  c('chest', 1, 'Mùng 1 đi chúc Tết, thu lì xì như đúng rồi. Mỗi người lì xì bạn 20.', { k: 'collectEach', amount: 20 }, true),
  c('chest', 2, 'Rằm tháng Bảy, cúng cô hồn cho yên. Trả 30.', { k: 'pay', amount: 30 }, true),
  c('chest', 3, 'Họ hàng gọi đóng tiền xây nhà thờ họ, không đóng là bị nói cả năm. Trả 25.', { k: 'pay', amount: 25 }, true),
  c('chest', 4, 'Đêm qua nhậu say bí tỉ, sáng nay không dậy nổi. Mất 1 lượt.', { k: 'skipTurn', turns: 1 }, true),
  c('chest', 5, 'Trúng giải ba xổ số, không dám khoe vợ. Nhận 50.', { k: 'gain', amount: 50 }, true),
  c('chest', 6, 'Con đậu đại học, cả họ kéo tới mừng. Mỗi người mừng bạn 10.', { k: 'collectEach', amount: 10 }, true),
];

export const CARD_BY_ID: Readonly<Record<string, Card>> = Object.fromEntries(CARDS.map((x) => [x.id, x]));

export const deckCards = (deck: DeckId, vnExpansion: boolean): string[] =>
  CARDS.filter((x) => x.deck === deck && (vnExpansion || !x.expansion)).map((x) => x.id);
