// Bank notes (DECISIONS D31): the notes in a player's wallet, and the dialog to pick notes for a payment.
import { useState, type CSSProperties } from 'react';
import { DENOMINATIONS, autoNotes, emptyWallet, toWallet, walletTotal, type Denomination, type Wallet } from '@vinapoly/engine';
import { money } from './format';

/** One colour per note value (our own palette, not copied from real notes). */
export const NOTE_COLORS: Record<Denomination, string> = {
  200: '#b4583f',
  100: '#4f8a3c',
  50: '#a8457f',
  20: '#2f6fa8',
  10: '#9a7a2c',
};

function Bill({ d, count, onClick, title, dim }: { d: Denomination; count?: number; onClick?: () => void; title?: string; dim?: boolean }) {
  return (
    <button
      type="button"
      className={`bill${onClick ? ' clickable' : ''}${dim ? ' dim' : ''}`}
      style={{ '--bill': NOTE_COLORS[d] } as CSSProperties}
      onClick={onClick}
      disabled={!onClick}
      title={title}
    >
      <span className="bill-value">{d}K</span>
      {count !== undefined && count > 1 && <span className="bill-count">×{count}</span>}
    </button>
  );
}

/** The notes a player holds, largest first; nothing for an empty wallet. */
export function WalletView({ notes }: { notes: Partial<Wallet> | undefined }) {
  const w = toWallet(notes ?? {});
  const held = DENOMINATIONS.filter((d) => w[d] > 0);
  if (!held.length) return null;
  return (
    <div className="wallet" aria-label="Tiền trong ví">
      {held.map((d) => (
        <Bill key={d} d={d} count={w[d]} title={`${w[d]} tờ ${d}K`} />
      ))}
    </div>
  );
}

/**
 * Pick notes to pay `amount`: tap a note in the wallet to hand it over, tap it again below to take it back.
 * Short: cannot pay. Over: allowed, with a warning about the change coming back (D31).
 */
export function PayDialog({
  title,
  amount,
  wallet,
  onPay,
  onCancel,
  onAutoPay,
}: {
  title: string;
  amount: number;
  wallet: Partial<Wallet>;
  onPay: (notes: Wallet) => void;
  onCancel?: () => void;
  onAutoPay?: () => void;
}) {
  const have = toWallet(wallet);
  const [sel, setSel] = useState<Wallet>(emptyWallet);
  const total = walletTotal(sel);
  const diff = total - amount;
  const change = (d: Denomination, by: number) => setSel((s) => ({ ...s, [d]: Math.max(0, Math.min(have[d], s[d] + by)) }));
  const status =
    total === 0
      ? { cls: '', text: 'Bấm vào tờ tiền trong ví để đưa ra.' }
      : diff < 0
        ? { cls: 'warn', text: `Còn thiếu ${money(-diff)}.` }
        : diff === 0
          ? { cls: 'ok', text: 'Vừa đủ.' }
          : { cls: 'over', text: `Dư ${money(diff)}: bạn sẽ được thối lại ${money(diff)}.` };
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal pay-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p className="pay-amount">
          Cần trả <b>{money(amount)}</b>
        </p>
        <div className="pay-label">Ví của bạn</div>
        <div className="wallet pick">
          {DENOMINATIONS.map((d) => {
            const left = have[d] - sel[d];
            return have[d] > 0 ? (
              <Bill key={d} d={d} count={left} dim={left === 0} onClick={left > 0 ? () => change(d, 1) : undefined} title={`Đưa 1 tờ ${d}K`} />
            ) : null;
          })}
        </div>
        <div className="pay-label">Tiền đưa ra: {money(total)}</div>
        <div className="wallet pick given">
          {total === 0 && <span className="muted">(chưa chọn tờ nào)</span>}
          {DENOMINATIONS.filter((d) => sel[d] > 0).map((d) => (
            <Bill key={d} d={d} count={sel[d]} onClick={() => change(d, -1)} title={`Lấy lại 1 tờ ${d}K`} />
          ))}
        </div>
        <p className={`pay-status ${status.cls}`}>{status.text}</p>
        <div className="btn-row">
          <button className="btn primary" disabled={diff < 0} onClick={() => onPay(sel)}>
            Trả {money(total)}
          </button>
          <button className="btn" onClick={() => setSel(autoNotes(have, amount) ?? emptyWallet())}>
            Chọn giúp
          </button>
          {onCancel && (
            <button className="btn ghost" onClick={onCancel}>
              Huỷ
            </button>
          )}
        </div>
        {onAutoPay && (
          <button className="link-btn" onClick={onAutoPay}>
            Bật tự động chi tiền (không hỏi nữa)
          </button>
        )}
      </div>
    </div>
  );
}
