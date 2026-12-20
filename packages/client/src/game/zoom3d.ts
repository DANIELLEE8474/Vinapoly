// Zoom and pan of the 3D board (D55, after the Katan table, PO 2026-12-20: "vẫn còn nhỏ"): the wheel (or the +/-
// buttons) zooms, dragging the board moves it (any mouse button or a finger; a drag never becomes a tile click), the
// reset button brings it back. Applied as `--zoom` / `--pan-x` / `--pan-y` on the stage, read by `.is3d .board`'s
// transform, so tiles stay real buttons and the WebGL layer follows (it walks the CSS transforms).
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 2.6;
/** A press that moves farther than this (px) is a drag, not a click. */
const DRAG_PX = 6;

export interface BoardZoom {
  zoom: number;
  pan: [number, number];
  /** True while the board is being dragged (no transition then). */
  dragging: boolean;
  zoomBy: (f: number) => void;
  reset: () => void;
  handlers: {
    onPointerDown: (e: RPointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: RPointerEvent<HTMLDivElement>) => void;
    onPointerUp: (e: RPointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (e: RPointerEvent<HTMLDivElement>) => void;
    onClickCapture: (e: React.MouseEvent) => void;
    onContextMenu: (e: React.MouseEvent) => void;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function useBoardZoom(stage: RefObject<HTMLDivElement>, on: boolean): BoardZoom {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const [dragging, setDragging] = useState(false);
  const press = useRef<{ id: number; x: number; y: number; pan: [number, number]; moved: boolean } | null>(null);
  const swallowClick = useRef(false);

  // Pan stays within reach of the board: the further in, the further it may move.
  const limit = useCallback(
    (p: [number, number], z: number): [number, number] => {
      const el = stage.current;
      const w = el?.clientWidth ?? 1000;
      const h = el?.clientHeight ?? 800;
      const k = Math.max(0, z - 1) * 0.5 + 0.15;
      return [clamp(p[0], -w * k, w * k), clamp(p[1], -h * k, h * k)];
    },
    [stage],
  );

  const zoomBy = useCallback(
    (f: number) =>
      setZoom((z) => {
        const n = clamp(+(z * f).toFixed(3), ZOOM_MIN, ZOOM_MAX);
        setPan((p) => (n === ZOOM_MIN ? [0, 0] : limit(p, n)));
        return n;
      }),
    [limit],
  );
  const reset = useCallback(() => {
    setZoom(1);
    setPan([0, 0]);
  }, []);

  // The wheel needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const el = stage.current;
    if (!on || !el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [on, stage, zoomBy]);
  useEffect(() => {
    if (!on) reset();
  }, [on, reset]);

  const end = (e: RPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    if (p.moved) {
      swallowClick.current = true;
      setTimeout(() => (swallowClick.current = false), 0);
    }
    setDragging(false);
  };

  return {
    zoom,
    pan,
    dragging,
    zoomBy,
    reset,
    handlers: {
      onPointerDown: (e) => {
        if (!on || (e.target as HTMLElement).closest('.board-float, .zoom-ctl')) return;
        press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pan, moved: false };
      },
      onPointerMove: (e) => {
        const p = press.current;
        if (!p || p.id !== e.pointerId) return;
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        if (!p.moved && Math.hypot(dx, dy) < DRAG_PX) return;
        if (!p.moved) {
          p.moved = true;
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        setPan(limit([p.pan[0] + dx, p.pan[1] + dy], zoom));
      },
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture: (e) => {
        if (swallowClick.current) {
          e.preventDefault();
          e.stopPropagation();
          swallowClick.current = false;
        }
      },
      onContextMenu: (e) => {
        if (on) e.preventDefault();
      },
    },
  };
}
