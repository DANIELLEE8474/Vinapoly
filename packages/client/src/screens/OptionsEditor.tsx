import { DEFAULT_OPTIONS, DENOMINATIONS, RENT_MULTS, START_BUNDLES, START_CASH_OPTIONS, type GameOptions } from '@vinapoly/engine';

/**
 * Room options (DECISIONS D32): only the starting cash and the rent multiplier. Every other rule is fixed at its
 * default (DEFAULT_OPTIONS: build on visit, pay with notes, play until one player is left, ...).
 */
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
  const set = (k: keyof GameOptions, v: unknown) => onChange({ ...options, [k]: v });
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
        <span>Hệ số tiền thuê</span>
        <select disabled={disabled} value={options.rentMult ?? DEFAULT_OPTIONS.rentMult} onChange={(e) => set('rentMult', Number(e.target.value))}>
          {RENT_MULTS.map((m) => (
            <option key={m} value={m}>
              {m === 1 ? 'Theo bảng (x1)' : `x${String(m).replace('.', ',')}`}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
