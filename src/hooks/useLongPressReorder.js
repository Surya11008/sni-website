import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * useLongPressReorder
 *
 * Professional reordering hook supporting:
 * 1. Native HTML5 Drag and Drop for desktop (draggable={enabled})
 * 2. Dedicated Touch Drag Handle for mobile/touch screens
 * 3. ABSOLUTELY ZERO INTERFERENCE with standard <Link> or <button> clicks.
 *    Normal clicks navigate with 0ms delay.
 */
export function useLongPressReorder({
  items = [],
  onReorder,
  enabled = true,
}) {
  const [list, setList] = useState(items);
  const [draggingIdx, setDraggingIdx] = useState(null);
  const containerRef = useRef(null);

  const dragStartIdxRef = useRef(null);
  const dragOverIdxRef = useRef(null);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const isTouchDraggingRef = useRef(false);
  const touchTimerRef = useRef(null);

  // Keep in sync with incoming items
  useEffect(() => {
    setList(items);
  }, [items]);

  const getItemElements = useCallback(() => {
    if (!containerRef.current) return [];
    return Array.from(containerRef.current.querySelectorAll('[data-drag-item]'));
  }, []);

  const findIndexUnderCoord = useCallback(
    (clientX) => {
      const els = getItemElements();
      for (let i = 0; i < els.length; i++) {
        const rect = els[i].getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) {
          return i;
        }
      }
      return els.length - 1;
    },
    [getItemElements]
  );

  // ─── Desktop HTML5 Drag & Drop (Native, Zero Click Blocking) ──────────────
  const handleDragStart = useCallback(
    (e, index) => {
      if (!enabled) return;
      dragStartIdxRef.current = index;
      setDraggingIdx(index);
      try {
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(index));
        }
      } catch (_) {}
    },
    [enabled]
  );

  const handleDragOver = useCallback((e, index) => {
    e.preventDefault();
    try {
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    } catch (_) {}
    dragOverIdxRef.current = index;
  }, []);

  const handleDrop = useCallback(
    (e, targetIdx) => {
      e.preventDefault();
      const fromIdx = dragStartIdxRef.current;
      if (fromIdx !== null && fromIdx !== undefined && fromIdx !== targetIdx) {
        setList((prev) => {
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(targetIdx, 0, moved);
          if (onReorder) onReorder(next);
          return next;
        });
      }
      dragStartIdxRef.current = null;
      dragOverIdxRef.current = null;
      setDraggingIdx(null);
    },
    [onReorder]
  );

  const handleDragEnd = useCallback(() => {
    dragStartIdxRef.current = null;
    dragOverIdxRef.current = null;
    setDraggingIdx(null);
  }, []);

  // ─── Touch Handle Dragging (Specifically on Drag Handle Button Only) ───────
  const handleTouchStart = useCallback(
    (e, index) => {
      if (!enabled) return;
      const touch = e.touches[0];
      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
      dragStartIdxRef.current = index;
      isTouchDraggingRef.current = false;

      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
      touchTimerRef.current = setTimeout(() => {
        isTouchDraggingRef.current = true;
        setDraggingIdx(index);
        try {
          if (navigator.vibrate) navigator.vibrate(40);
        } catch (_) {}
      }, 200);
    },
    [enabled]
  );

  const handleTouchMove = useCallback(
    (e) => {
      if (!isTouchDraggingRef.current) {
        const touch = e.touches[0];
        const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
        const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
        if (dx > 10 || dy > 10) {
          if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
        }
        return;
      }

      if (e.cancelable) e.preventDefault();
      const touch = e.touches[0];
      const newIdx = findIndexUnderCoord(touch.clientX);
      if (newIdx !== -1 && newIdx !== dragStartIdxRef.current) {
        setList((prev) => {
          const next = [...prev];
          const [moved] = next.splice(dragStartIdxRef.current, 1);
          next.splice(newIdx, 0, moved);
          return next;
        });
        dragStartIdxRef.current = newIdx;
        setDraggingIdx(newIdx);
      }
    },
    [findIndexUnderCoord]
  );

  const handleTouchEnd = useCallback(() => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    if (isTouchDraggingRef.current) {
      isTouchDraggingRef.current = false;
      setDraggingIdx(null);
      if (onReorder) {
        setList((currentList) => {
          onReorder(currentList);
          return currentList;
        });
      }
    }
  }, [onReorder]);

  // Props for the container element wrapping each item
  const getItemProps = useCallback(
    (index) => ({
      'data-drag-item': true,
      draggable: enabled,
      onDragStart: (e) => handleDragStart(e, index),
      onDragOver: (e) => handleDragOver(e, index),
      onDrop: (e) => handleDrop(e, index),
      onDragEnd: handleDragEnd,
    }),
    [enabled, handleDragStart, handleDragOver, handleDrop, handleDragEnd]
  );

  // Props strictly for the drag handle button (for touch drag)
  const getHandleProps = useCallback(
    (index) => ({
      'data-drag-handle': true,
      onTouchStart: (e) => handleTouchStart(e, index),
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchEnd,
    }),
    [handleTouchStart, handleTouchMove, handleTouchEnd]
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
