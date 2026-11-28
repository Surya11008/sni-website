import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * useLongPressReorder — ZERO click interference reordering hook.
 *
 * HOW IT WORKS:
 *   - Container divs are NEVER draggable. They are only drop targets.
 *     This ensures <Link> clicks inside containers ALWAYS fire instantly.
 *
 *   - The GRIP HANDLE button (admin-only) is the ONLY draggable element.
 *     Drag events are attached exclusively to it.
 *
 * Result:
 *   - Non-admins: plain <Link> tabs, zero extra event listeners, 100% native click.
 *   - Admins: clicking the tab navigates instantly; dragging the ⠿ grip reorders.
 */
export function useLongPressReorder({
  items = [],
  onReorder,
  enabled = true,
}) {
  const [list, setList] = useState(items);
  const [draggingIdx, setDraggingIdx] = useState(null);
  const containerRef = useRef(null);
  const dragFromIdxRef = useRef(null);

  // Keep list in sync with incoming items
  useEffect(() => {
    setList(items);
  }, [items]);

  // ─── Helper: find element list under containerRef ───────────────────────────
  const getItemElements = useCallback(() => {
    if (!containerRef.current) return [];
    return Array.from(containerRef.current.querySelectorAll('[data-drag-item]'));
  }, []);

  const findIndexUnderX = useCallback(
    (clientX) => {
      const els = getItemElements();
      for (let i = 0; i < els.length; i++) {
        const rect = els[i].getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) return i;
      }
      return els.length - 1;
    },
    [getItemElements]
  );

  // ─── DESKTOP: Drag events on the GRIP HANDLE only ───────────────────────────
  const onHandleDragStart = useCallback(
    (e, index) => {
      if (!enabled) return;
      dragFromIdxRef.current = index;
      setDraggingIdx(index);
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
      } catch (_) {}
    },
    [enabled]
  );

  const onHandleDragEnd = useCallback(() => {
    dragFromIdxRef.current = null;
    setDraggingIdx(null);
  }, []);

  // ─── DESKTOP: Drop events on the CONTAINER div (not draggable) ──────────────
  const onContainerDragOver = useCallback((e) => {
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'move'; } catch (_) {}
  }, []);

  const onContainerDrop = useCallback(
    (e, targetIdx) => {
      e.preventDefault();
      const fromIdx = dragFromIdxRef.current;
      if (fromIdx !== null && fromIdx !== targetIdx) {
        setList((prev) => {
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(targetIdx, 0, moved);
          if (onReorder) onReorder(next);
          return next;
        });
      }
      dragFromIdxRef.current = null;
      setDraggingIdx(null);
    },
    [onReorder]
  );

  // ─── TOUCH: Long-press on GRIP HANDLE only → reorder ────────────────────────
  const touchTimerRef = useRef(null);
  const touchDraggingRef = useRef(false);
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);

  const onHandleTouchStart = useCallback(
    (e, index) => {
      if (!enabled) return;
      const t = e.touches[0];
      touchStartXRef.current = t.clientX;
      touchStartYRef.current = t.clientY;
      dragFromIdxRef.current = index;
      touchDraggingRef.current = false;

      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
      touchTimerRef.current = setTimeout(() => {
        touchDraggingRef.current = true;
        setDraggingIdx(index);
        try { navigator.vibrate && navigator.vibrate(40); } catch (_) {}
      }, 300);
    },
    [enabled]
  );

  const onHandleTouchMove = useCallback(
    (e) => {
      const t = e.touches[0];
      if (!touchDraggingRef.current) {
        const dx = Math.abs(t.clientX - touchStartXRef.current);
        const dy = Math.abs(t.clientY - touchStartYRef.current);
        if (dx > 8 || dy > 8) {
          if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
        }
        return;
      }
      if (e.cancelable) e.preventDefault();
      const newIdx = findIndexUnderX(t.clientX);
      if (newIdx !== -1 && newIdx !== dragFromIdxRef.current) {
        setList((prev) => {
          const next = [...prev];
          const [moved] = next.splice(dragFromIdxRef.current, 1);
          next.splice(newIdx, 0, moved);
          return next;
        });
        dragFromIdxRef.current = newIdx;
        setDraggingIdx(newIdx);
      }
    },
    [findIndexUnderX]
  );

  const onHandleTouchEnd = useCallback(() => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    if (touchDraggingRef.current && onReorder) {
      setList((currentList) => { onReorder(currentList); return currentList; });
    }
    touchDraggingRef.current = false;
    setDraggingIdx(null);
  }, [onReorder]);

  // ─── EXPORTED PROP GETTERS ───────────────────────────────────────────────────

  /**
   * Apply to the CONTAINER div wrapping each item.
   * NOT draggable — only acts as a drop target.
   * Adding data-drag-item so position lookup works.
   */
  const getItemProps = useCallback(
    (index) => ({
      'data-drag-item': true,
      // Container is a drop target only — never draggable
      onDragOver: onContainerDragOver,
      onDrop: (e) => onContainerDrop(e, index),
    }),
    [onContainerDragOver, onContainerDrop]
  );

  /**
   * Apply to the GRIP HANDLE <button> (admin-only, rendered beside the Link).
   * This is the ONLY draggable element. Touch & mouse drag events live here.
   */
  const getHandleProps = useCallback(
    (index) => ({
      'data-drag-handle': true,
      draggable: true,                               // ← only the handle is draggable
      onDragStart: (e) => onHandleDragStart(e, index),
      onDragEnd: onHandleDragEnd,
      onTouchStart: (e) => onHandleTouchStart(e, index),
      onTouchMove: onHandleTouchMove,
      onTouchEnd: onHandleTouchEnd,
      onTouchCancel: onHandleTouchEnd,
    }),
    [onHandleDragStart, onHandleDragEnd, onHandleTouchStart, onHandleTouchMove, onHandleTouchEnd]
  );

  return {
    containerRef,
    list,
    draggingIdx,
    isDragging: draggingIdx !== null,
    getItemProps,
    getHandleProps,
  };
}
