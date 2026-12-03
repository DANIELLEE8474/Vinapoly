// Bank notes (DECISIONS D31): note colours, and the dialog to pick notes for a payment.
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

function Bill({
  d,
  count,
  onClick,
  title,
  dim,
  badge,
}: {
  d: Denomination;
  count?: number;
  onClick?: () => void;
  title?: string;
  dim?: boolean;
  /** Always show the count (the pay dialog), not only above 1. */
  badge?: boolean;
}) {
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
      {count !== undefined && (badge || count > 1) && <span className={badge ? 'bill-badge' : 'bill-count'}>×{count}</span>}
    </button>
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
      ? { cls: '', text: 'Chọn tờ tiền trong ví để trả.' }
      : diff < 0
        ? { cls: 'warn', text: `✕ Còn thiếu ${money(-diff)}` }
        : diff === 0
          ? { cls: 'ok', text: '✓ Vừa đủ' }
          : { cls: 'over', text: `! Dư ${money(diff)}: bạn sẽ được thối lại ${money(diff)}` };
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal pay-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header className="pay-head">
          <h3>{title}</h3>
          <div className="pay-due">{money(amount)}</div>
        </header>
        <div className="pay-body">
          <section className="pay-box">
            <div className="pay-label">Ví của bạn · bấm tờ tiền để đưa ra</div>
            <div className="wallet pick">
              {DENOMINATIONS.map((d) => {
                const left = have[d] - sel[d];
                return have[d] > 0 ? (
                  <Bill key={d} d={d} count={left} badge dim={left === 0} onClick={left > 0 ? () => change(d, 1) : undefined} title={`Đưa 1 tờ ${d}K`} />
                ) : null;
              })}
            </div>
          </section>
          <section className="pay-box tray">
            <div className="pay-label">Tiền đưa ra · bấm lại để lấy về</div>
            <div className="wallet pick">
              {total === 0 && <span className="muted pay-empty">Chưa chọn tờ nào</span>}
              {DENOMINATIONS.filter((d) => sel[d] > 0).map((d) => (
                <Bill key={d} d={d} count={sel[d]} badge onClick={() => change(d, -1)} title={`Lấy lại 1 tờ ${d}K`} />
              ))}
            </div>
          </section>
          <div className="pay-sum">
            <div>
              <span>Cần trả</span>
              <b>{money(amount)}</b>
            </div>
            <div>
              <span>Đưa ra</span>
              <b>{money(total)}</b>
            </div>
            <div>
              <span>Thối lại</span>
              <b>{money(Math.max(0, diff))}</b>
            </div>
          </div>
          <p className={`pay-status ${status.cls}`}>{status.text}</p>
        </div>
        <footer className="pay-foot">
          {onAutoPay && (
            <button className="link-btn" onClick={onAutoPay}>
              Bật tự động chi tiền
            </button>
          )}
          <span className="pay-spacer" />
          {onCancel && (
            <button className="btn ghost" onClick={onCancel}>
              Huỷ
            </button>
          )}
          <button className="btn" onClick={() => setSel(autoNotes(have, amount) ?? emptyWallet())}>
            Chọn giúp
          </button>
          <button className="btn primary" disabled={diff < 0} onClick={() => onPay(sel)}>
            Trả {money(total)}
          </button>
        </footer>
      </div>
    </div>
  );
}
