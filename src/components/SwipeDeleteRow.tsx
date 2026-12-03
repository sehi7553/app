import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';

const DELETE_WIDTH = 76;

export function SwipeDeleteRow({
  open,
  onOpenChange,
  onDelete,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  children: (api: { moved: boolean; closeIfOpen: () => boolean }) => ReactNode;
}) {
  const startX = useRef(0);
  const startY = useRef(0);
  const base = useRef(0);
  const dragging = useRef(false);
  const moved = useRef(false);
  const axis = useRef<'x' | 'y' | null>(null);
  const [offset, setOffset] = useState(0);
  const [draggingUi, setDraggingUi] = useState(false);

  useEffect(() => {
    if (!dragging.current) setOffset(open ? -DELETE_WIDTH : 0);
  }, [open]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragging.current = true;
    moved.current = false;
    axis.current = null;
    startX.current = event.clientX;
    startY.current = event.clientY;
    base.current = open ? -DELETE_WIDTH : 0;
    setDraggingUi(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const dx = event.clientX - startX.current;
    const dy = event.clientY - startY.current;
    if (!axis.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      axis.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (axis.current !== 'x') return;
    moved.current = true;
    const next = Math.min(0, Math.max(-DELETE_WIDTH, base.current + dx));
    setOffset(next);
  };

  const finish = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    setDraggingUi(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    if (axis.current !== 'x') {
      setOffset(open ? -DELETE_WIDTH : 0);
      return;
    }
    const shouldOpen = offset <= -DELETE_WIDTH * 0.45;
    onOpenChange(shouldOpen);
    setOffset(shouldOpen ? -DELETE_WIDTH : 0);
  };

  const revealed = open || offset < -2 || draggingUi;

  return (
    <div className={`swipe-row${revealed ? ' is-open' : ''}`}>
      <div className="swipe-actions" aria-hidden={!revealed}>
        <button type="button" className="swipe-delete" tabIndex={revealed ? 0 : -1} onClick={onDelete}>
          삭제
        </button>
      </div>
      <div
        className={`swipe-front${draggingUi ? ' is-dragging' : ''}`}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {children({
          moved: moved.current,
          closeIfOpen: () => {
            if (moved.current || open) {
              if (open) onOpenChange(false);
              return true;
            }
            return false;
          },
        })}
      </div>
    </div>
  );
}
