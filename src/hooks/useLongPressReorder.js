import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Hook for long-press horizontal reordering (touch & mouse).
 *
 * @param {Array} items - The current list of items to display.
 * @param {Function} onReorder - Callback called with reordered items when drag finishes.
 * @param {Boolean} enabled - Whether reordering is enabled (e.g. isAdmin).
 * @param {Number} longPressDelay - Milliseconds to trigger drag (default: 400).
 */
export function useLongPressReorder({
  items = [],
  onReorder,
  enabled = true,
  longPressDelay = 400,
}) {
  const [list, setList] = useState(items);
  const [draggingIdx, setDraggingIdx] = useState(null);
  const containerRef = useRef(null);

  const longPressTimer = useRef(null);
  const isDraggingRef = useRef(false);
  const dragIdxRef = useRef(null);
  const justDraggedRef = useRef(false);
  const startPosRef = useRef({ x: 0, y: 0 });

  // Keep in sync with incoming items
  useEffect(() => {
    setList(items);
  }, [items]);

  const cancelLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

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

  const handlePointerDown = useCallback(
    (e, index) => {
      if (!enabled) return;
      // Only primary mouse button (0) or touch
      if (e.button !== undefined && e.button !== 0) return;

      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      startPosRef.current = { x: clientX, y: clientY };
      dragIdxRef.current = index;

      cancelLongPress();
      longPressTimer.current = setTimeout(() => {
        isDraggingRef.current = true;
        setDraggingIdx(index);
        justDraggedRef.current = true;
        try {
          if (navigator.vibrate) navigator.vibrate(50);
        } catch (_) {}
      }, longPressDelay);
    },
    [enabled, cancelLongPress, longPressDelay]
  );

  const handlePointerMove = useCallback(
    (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      // If user moved significantly before long-press delay, cancel it (they are scrolling)
      if (!isDraggingRef.current) {
        const dx = Math.abs(clientX - startPosRef.current.x);
        const dy = Math.abs(clientY - startPosRef.current.y);
        if (dx > 8 || dy > 8) {
          cancelLongPress();
        }
        return;
      }

      // Dragging is active
      if (e.cancelable) {
        e.preventDefault();
      }

      const newIdx = findIndexUnderCoord(clientX);
      if (newIdx !== -1 && newIdx !== dragIdxRef.current) {
        setList((prev) => {
          const next = [...prev];
          const [moved] = next.splice(dragIdxRef.current, 1);
          next.splice(newIdx, 0, moved);
          return next;
        });
        dragIdxRef.current = newIdx;
        setDraggingIdx(newIdx);
      }
    },
    [cancelLongPress, findIndexUnderCoord]
  );

  const handlePointerUp = useCallback(() => {
    cancelLongPress();
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setDraggingIdx(null);
      if (onReorder && dragIdxRef.current !== null) {
        setList((currentList) => {
          onReorder(currentList);
          return currentList;
        });
      }
      setTimeout(() => {
        justDraggedRef.current = false;
      }, 200);
    }
  }, [cancelLongPress, onReorder]);

  const getItemProps = useCallback(
    (index) => ({
      'data-drag-item': true,
      onMouseDown: (e) => handlePointerDown(e, index),
      onTouchStart: (e) => handlePointerDown(e, index),
      onMouseMove: handlePointerMove,
      onTouchMove: handlePointerMove,
      onMouseUp: handlePointerUp,
      onTouchEnd: handlePointerUp,
      onClickCapture: (e) => {
        // Suppress click immediately after finishing a drag
        if (justDraggedRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
    [handlePointerDown, handlePointerMove, handlePointerUp]
  );

  return {
    containerRef,
    list,
    draggingIdx,
    isDragging: draggingIdx !== null,
    getItemProps,
  };
}
