// Quick rules dialog: the numbers come from the engine (ECONOMY, options of this game), so the help
// never drifts from the rules being played.
import { useEffect } from 'react';
import {
  ECONOMY,
  STATION_RENT,
  UTILITY_MULT,
  type GameOptions,
} from '@vinapoly/engine';
import { money } from './format';

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
}

/** House rules switched on for this game, in player-facing words. */
function activeRules(o: Partial<GameOptions> & { rentMult?: number }): string[] {
  const out: string[] = [];
  if (o.startCash) out.push(`Tiền khởi đầu ${money(o.startCash)}`);
  if (o.rentMult !== undefined && o.rentMult !== 1) out.push(`Tiền thuê ×${o.rentMult}`);
  out.push(o.buildOnVisit === false ? 'Xây nhà kiểu cổ điển (đủ nhóm màu)' : 'Dừng ở đất mình thì xây thêm 1 cấp');
  if (o.chooseNotes !== false) out.push('Tự chọn tờ tiền khi chi');
  if (o.auction) out.push('Đất bỏ trống đem đấu giá');
  if (o.freeParkingPot) out.push('Bãi đậu xe có hũ tiền');
  if (o.doubleOnGo) out.push('Dừng đúng Bắt đầu nhận gấp đôi');
  if (o.noRentInJail) out.push('Ở tù không thu được tiền thuê');
  if (o.vnExpansion) out.push('Bộ thẻ mở rộng Việt Nam');
  if (o.landmarkNames) out.push('Tên đất theo danh lam thắng cảnh');
  if (o.maxRounds) out.push(`Kết thúc sau ${o.maxRounds} vòng (giàu nhất thắng)`);
  if (o.endMode === 'firstBankrupt') out.push('Có người phá sản là tính người giàu nhất');
  return out;
}

export function HelpDialog({ options, onClose }: { options: Partial<GameOptions>; onClose: () => void }) {
  useEscape(onClose);
  const buildOnVisit = options.buildOnVisit !== false;
  const mult = options.rentMult ?? 1;
  const utility = `Công ty Điện lực / Cấp nước: thuê = ${UTILITY_MULT[1] * mult}× tổng xúc xắc nếu có 1 công ty, ${UTILITY_MULT[2] * mult}× nếu có cả 2 (làm tròn lên 10K).`;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" aria-label="Đóng hướng dẫn" onClick={onClose}>
          ×
        </button>
        <h2 id="help-title">Cách chơi</h2>
        <div className="help-grid">
          <section>
            <h3>Mục tiêu</h3>
            <p>
              Cờ Tỷ Phú bản Việt: 2–6 người lần lượt tung xúc xắc, mua đất, xây nhà, thu tiền thuê để giàu nhất bàn. Tiền tính
              theo nghìn đồng (K). Tiền mặt và đất đều công khai.
            </p>
          </section>
          <section>
            <h3>Một lượt chơi</h3>
            <ol>
              <li>Tung 2 xúc xắc rồi đi đúng số ô theo chiều kim đồng hồ.</li>
              <li>
                Qua hoặc dừng ở <b>Bắt đầu</b>: nhận {money(ECONOMY.salary)}
                {options.doubleOnGo ? ' (dừng đúng ô được gấp đôi)' : ''}.
              </li>
              <li>Xử lý ô vừa dừng: mua đất, trả thuê, rút thẻ, nộp thuế, vào tù…</li>
              <li>Quản lý tài sản (xây, bán, thế chấp, giao dịch), rồi bấm Kết thúc lượt.</li>
            </ol>
            <p>Tung đôi thì được tung thêm; tung đôi 3 lần liên tiếp thì vào tù ngay.</p>
          </section>
          <section>
            <h3>Mua đất &amp; tiền thuê</h3>
            <p>
              Dừng ở đất chưa có chủ: mua theo giá in hoặc bỏ qua
              {options.auction ? ' (bỏ qua thì đất được đem đấu giá)' : ''}. Đất của người khác: trả tiền thuê theo bảng trên thẻ ô.
              Đủ trọn nhóm màu, đất trống thuê gấp đôi.
            </p>
            <p>
              Bến xe (thuê theo số bến: {STATION_RENT.slice(1).map((n) => money(n * mult)).join(' · ')}). {utility}
            </p>
          </section>
          <section>
            <h3>Xây nhà &amp; khách sạn</h3>
            {buildOnVisit ? (
              <p>
                Mỗi lần dừng ở ô đất của mình, bạn được xây thêm 1 cấp ở đúng ô đó (trả giá nhà, tối đa 4 nhà rồi 1 khách sạn) cho
                tới khi kết thúc lượt. Ô đang thế chấp thì không xây được.
              </p>
            ) : (
              <p>
                Cần đủ trọn nhóm màu và xây đều giữa các ô (lệch tối đa 1 nhà) mới được xây tối đa 4 nhà rồi 1 khách sạn. Bán nhà
                nhận lại nửa giá. Cả bàn chỉ có {ECONOMY.bankHouses} nhà và {ECONOMY.bankHotels} khách sạn.
              </p>
            )}
          </section>
          <section>
            <h3>Tù &amp; thế chấp</h3>
            <p>
              Vào tù: trả phạt {money(ECONOMY.jailFine)} rồi đi bình thường, dùng thẻ Ra tù miễn phí, hoặc thử tung đôi (tối đa 3
              lượt). Thế chấp đất nhận nửa giá, chuộc lại trả thêm 10% lãi; đất đang thế chấp không thu tiền thuê.
            </p>
            <p>Thiếu tiền trả nợ: bán nhà, thế chấp, đem đất ra đấu giá hoặc tuyên bố phá sản.</p>
          </section>
          <section>
            <h3>Giao dịch</h3>
            <p>
              Trong lượt của mình (sau khi tung xúc xắc) hoặc khi đang mắc nợ, bạn có thể đề nghị người khác đổi đất, thẻ và tiền
              mặt. Người nhận có thể đồng ý hoặc từ chối.
            </p>
          </section>
        </div>
        <h3>Luật nhà đang bật</h3>
        <ul className="rule-chips">
          {activeRules(options).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <div className="btn-row">
          <button type="button" className="btn ghost" onClick={onClose}>
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
