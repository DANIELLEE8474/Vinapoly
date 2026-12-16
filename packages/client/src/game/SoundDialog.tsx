// Sound settings dialog: on/off switch, volume slider and a "try it" cue.
import { useEffect } from 'react';
import { playCue } from '../audio/player';
import { setSoundSettings, useSoundSettings } from '../audio/settings';

function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
}

export function SoundDialog({ onClose }: { onClose: () => void }) {
  useEscape(onClose);
  const s = useSoundSettings();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal sound-modal" role="dialog" aria-modal="true" aria-labelledby="sound-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" aria-label="Đóng cài đặt âm thanh" onClick={onClose}>
          ×
        </button>
        <h2 id="sound-title">Âm thanh</h2>
        <label className="sound-row">
          <input
            type="checkbox"
            checked={s.enabled}
            onChange={(e) => {
              setSoundSettings({ enabled: e.target.checked });
              if (e.target.checked) playCue('coin');
            }}
          />
          <span>Bật hiệu ứng âm thanh</span>
        </label>
        <label className="sound-row sound-volume">
          <span>Âm lượng</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(s.volume * 100)}
            disabled={!s.enabled}
            onChange={(e) => setSoundSettings({ volume: Number(e.target.value) / 100 })}
            onPointerUp={() => playCue('coin')}
            onKeyUp={() => playCue('coin')}
            aria-label="Âm lượng"
          />
          <span className="sound-pct">{Math.round(s.volume * 100)}%</span>
        </label>
        <p className="muted small">Tiếng động được tạo ngay trên trình duyệt (không cần tải tệp âm thanh). Cài đặt lưu trên máy này.</p>
        <div className="btn-row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              playCue('dice');
              window.setTimeout(() => playCue('buy'), 550);
            }}
          >
            Nghe thử
          </button>
          <button type="button" className="btn primary" onClick={onClose}>
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
