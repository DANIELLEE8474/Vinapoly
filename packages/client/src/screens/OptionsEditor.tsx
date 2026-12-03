import { DEFAULT_OPTIONS, DENOMINATIONS, ECONOMY, RENT_MULTS, START_BUNDLES, START_CASH_OPTIONS, type GameOptions } from '@vinapoly/engine';

const FLAGS: Array<[keyof GameOptions, string, string]> = [
  ['chooseNotes', 'Trả tiền bằng từng tờ', 'Mỗi lần chi tiêu, người chơi tự chọn tờ tiền trong ví (có thể bật tự động chi trong ván). Tắt = mọi khoản tự trả.'],
  ['buildOnVisit', 'Dừng ở đất mình thì xây', 'Mỗi lần dừng ở đất của mình được xây thêm 1 nhà (đủ 4 nhà thì lên khách sạn), không cần trọn nhóm màu. Tắt = luật cổ điển: trọn nhóm mới xây, xây đều.'],
  ['freeParkingPot', 'Hũ tiền Bãi đậu xe', 'Thuế/phạt dồn vào hũ, ai dừng ở Bãi đậu xe ăn hết'],
  ['doubleOnGo', `Dừng đúng Bắt đầu nhận ${2 * ECONOMY.salary}K`, `Thay vì ${ECONOMY.salary}K`],
  ['auction', 'Đấu giá', 'Ô bị từ chối mua được đem ra đấu giá cho mọi người'],
  ['noRentInJail', 'Ở tù không thu thuê', 'Chủ đất đang ở tù không thu tiền thuê'],
  ['vnExpansion', 'Bộ thẻ mở rộng Việt Nam', 'Thêm thẻ: mất lượt, lì xì, mừng đỗ đại học…'],
];

export function OptionsEditor({
  options,
  onChange,
  disabled,
}: {
  options: Partial<GameOptions>;
  onChange: (o: Partial<GameOptions>) => void;
  disabled?: boolean;
}) {
  const startCash = options.startCash ?? DEFAULT_OPTIONS.startCash;
  const set = (k: keyof GameOptions, v: unknown) => {
    const next = { ...options, [k]: v };
    onChange(next);
  };
  return (
    <div className="options">
      <label className="opt">
        <span>Tiền khởi đầu (mỗi người nhận một xấp tiền)</span>
        <select disabled={disabled} value={startCash} onChange={(e) => set('startCash', Number(e.target.value))}>
          {START_CASH_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n.toLocaleString('vi-VN')}K
            </option>
          ))}
        </select>
        <small>
          {DENOMINATIONS.filter((d) => START_BUNDLES[startCash]?.[d]).map((d) => `${START_BUNDLES[startCash][d]}×${d}K`).join(' + ')}
        </small>
      </label>
      <label className="opt">
        <span>Tiền thuê</span>
        <select disabled={disabled} value={options.rentMult ?? DEFAULT_OPTIONS.rentMult} onChange={(e) => set('rentMult', Number(e.target.value))}>
          {RENT_MULTS.map((m) => (
            <option key={m} value={m}>
              {m === 1 ? 'Theo bảng (x1)' : `x${String(m).replace('.', ',')}`}
            </option>
          ))}
        </select>
      </label>
      <label className="opt">
        <span>Kết thúc ván khi</span>
        <select disabled={disabled} value={options.endMode ?? 'lastStanding'} onChange={(e) => set('endMode', e.target.value)}>
          <option value="lastStanding">Chỉ còn 1 người</option>
          <option value="firstBankrupt">Có người phá sản đầu tiên (giàu nhất thắng)</option>
        </select>
      </label>
      <label className="opt">
        <span>Ván ngắn (số vòng, 0 = tắt)</span>
        <input
          type="number"
          min={0}
          max={200}
          disabled={disabled}
          value={options.maxRounds ?? 0}
          onChange={(e) => {
            const n = Math.max(0, Math.min(200, Math.floor(Number(e.target.value) || 0)));
            set('maxRounds', n === 0 ? null : n);
          }}
        />
      </label>
      {FLAGS.map(([k, label, hint]) => (
        <label key={k} className="opt check" title={hint}>
          <input type="checkbox" disabled={disabled} checked={!!(options[k] ?? DEFAULT_OPTIONS[k])} onChange={(e) => set(k, e.target.checked)} />
          <span>
            {label}
            <small>{hint}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
