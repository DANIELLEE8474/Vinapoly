import { DEFAULT_OPTIONS, RENT_MULTS, type GameOptions } from '@vinapoly/engine';

const FLAGS: Array<[keyof GameOptions, string, string]> = [
  ['freeParkingPot', 'Hũ tiền Bãi đậu xe', 'Thuế/phạt dồn vào hũ, ai dừng ở Bãi đậu xe ăn hết'],
  ['doubleOnGo', 'Dừng đúng Bắt đầu nhận 400', 'Thay vì 200'],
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
  const set = (k: keyof GameOptions, v: unknown) => {
    const next = { ...options, [k]: v };
    onChange(next);
  };
  return (
    <div className="options">
      <label className="opt">
        <span>Tiền khởi đầu</span>
        <select disabled={disabled} value={options.startCash ?? 1500} onChange={(e) => set('startCash', Number(e.target.value))}>
          {[1500, 2000, 2500].map((n) => (
            <option key={n} value={n}>
              {n.toLocaleString('vi-VN')}K
            </option>
          ))}
        </select>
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
          <input type="checkbox" disabled={disabled} checked={!!options[k]} onChange={(e) => set(k, e.target.checked)} />
          <span>
            {label}
            <small>{hint}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
