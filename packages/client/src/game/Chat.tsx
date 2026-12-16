// Room chat + quick emoji reactions: collapsible header with an unread badge, message list, emoji
// bar and input. Used in the lobby and in-game side panel (Online.tsx).
import { useEffect, useRef, useState } from 'react';
import { QUICK_REACTIONS } from './reactions';

export interface ChatMsg {
  from: string;
  text: string;
  at: number;
}

export function ChatPanel({
  messages,
  onSend,
  onReact,
}: {
  messages: ChatMsg[];
  onSend: (text: string) => void;
  onReact: (emoji: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const prevLen = useRef(messages.length);

  useEffect(() => {
    const added = Math.max(0, messages.length - prevLen.current);
    prevLen.current = messages.length;
    if (open) {
      setUnread(0);
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    } else if (added > 0) {
      setUnread((u) => u + added);
    }
  }, [messages.length, open]);

  return (
    <section className={`chat-panel${open ? '' : ' collapsed'}`} aria-label="Trò chuyện">
      <button type="button" className="chat-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="chat-title">Trò chuyện</span>
        {unread > 0 && (
          <span className="chat-unread" aria-label={`${unread} tin mới chưa đọc`}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
        <span className="chat-chev" aria-hidden>
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <div className="chat-lines" ref={listRef} role="log" aria-live="polite" aria-label="Tin nhắn trong phòng">
          {messages.length === 0 && <span className="muted small">Chưa có tin nhắn.</span>}
          {messages.map((c, i) => (
            <div key={i} className="chat-line">
              <b>{c.from}:</b> {c.text}
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="chat-emojis" role="group" aria-label="Gửi biểu cảm nhanh">
          {QUICK_REACTIONS.map((e) => (
            <button key={e} type="button" className="emoji-btn" aria-label={`Gửi ${e}`} title={`Gửi ${e}`} onClick={() => onReact(e)}>
              {e}
            </button>
          ))}
        </div>
      )}
      {open && (
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            if (text) onSend(text);
            setDraft('');
          }}
        >
          <input value={draft} maxLength={300} placeholder="Nhắn gì đó…" aria-label="Nội dung tin nhắn" onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" className="btn small" disabled={!draft.trim()}>
            Gửi
          </button>
        </form>
      )}
    </section>
  );
}
