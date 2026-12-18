import { useEffect, useState } from 'react';
import { DEFAULT_OPTIONS, DENOMINATIONS, RENT_MULTS, START_BUNDLES, START_CASH_OPTIONS, type GameOptions } from '@vinapoly/engine';

/**
 * Room options (DECISIONS D32, D33): the starting cash, the rent multiplier and how the game ends. Every other rule is fixed at its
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
  const end: EndChoice = options.maxRounds ? 'rounds' : options.endMode === 'firstBankrupt' ? 'firstBankrupt' : 'lastStanding';
  // The rounds box is typed freely and clamped when it loses focus.
  const [roundsText, setRoundsText] = useState(String(options.maxRounds ?? MIN_ROUNDS));
  useEffect(() => {
    if (options.maxRounds) setRoundsText(String(options.maxRounds));
  }, [options.maxRounds]);
  const chooseEnd = (c: EndChoice) =>
    onChange({
      ...options,
      endMode: c === 'firstBankrupt' ? 'firstBankrupt' : 'lastStanding',
      maxRounds: c === 'rounds' ? clampRounds(Number(roundsText)) : null,
    });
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
      <label className="opt">
        <span>Kết thúc ván khi</span>
        <select disabled={disabled} value={end} onChange={(e) => chooseEnd(e.target.value as EndChoice)}>
          <option value="rounds">Hết số vòng (giàu nhất thắng)</option>
          <option value="firstBankrupt">Có 1 người phá sản (giàu nhất thắng)</option>
          <option value="lastStanding">Chỉ còn 1 người</option>
        </select>
      </label>
      <label className="opt check">
        <input type="checkbox" disabled={disabled} checked={options.landmarkNames ?? DEFAULT_OPTIONS.landmarkNames} onChange={(e) => set('landmarkNames', e.target.checked)} />
        <span>
          Tên đất theo danh lam thắng cảnh
          <small>Hà Giang, Sa Pa, Hạ Long, Hội An… (mặc định). Bỏ tick để dùng tên đường. Giá và nhóm màu giữ nguyên.</small>
        </span>
      </label>
      {end === 'rounds' && (
        <label className="opt">
          <span>Số vòng (ít nhất {MIN_ROUNDS})</span>
          <input
            type="number"
            min={MIN_ROUNDS}
            max={MAX_ROUNDS}
            disabled={disabled}
            value={roundsText}
            onChange={(e) => setRoundsText(e.target.value)}
            onBlur={() => {
              const n = clampRounds(Number(roundsText));
              setRoundsText(String(n));
              if (n !== options.maxRounds) set('maxRounds', n);
            }}
          />
        </label>
      )}
    </div>
  );
}

type EndChoice = 'rounds' | 'firstBankrupt' | 'lastStanding';
const MIN_ROUNDS = 30;
const MAX_ROUNDS = 200;
const clampRounds = (n: number) => Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, Math.floor(n) || MIN_ROUNDS));
