import { useEffect } from 'react';

const MODAL_LOCK_SELECTOR =
  '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"], [data-scroll-lock="true"]';

const SCROLL_LOCK_CLASS = 'utamago-modal-open';
const SCROLLBAR_COMP_VAR = '--utamago-scrollbar-comp';

const SCROLL_KEYS = new Set([
  ' ',
  'Spacebar',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'ArrowUp',
  'ArrowDown',
]);

const INTERACTIVE_KEY_SELECTOR =
  'button, a[href], [role="slider"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"]';

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected || el.hidden || el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

function getEffectiveZIndex(el: HTMLElement): number {
  let current: HTMLElement | null = el;
  let effectiveZ = 0;

  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    if (style.position !== 'static' && style.zIndex !== 'auto') {
      const parsed = Number.parseInt(style.zIndex, 10);
      if (!Number.isNaN(parsed)) {
        effectiveZ = parsed;
      }
    }
    current = current.parentElement;
  }

  return effectiveZ;
}

function getTopBlockingModal(): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(MODAL_LOCK_SELECTOR)).filter(
    isElementVisible,
  );
  if (candidates.length === 0) return null;

  let topModal = candidates[0];
  let topZ = getEffectiveZIndex(topModal);

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const z = getEffectiveZIndex(candidate);
    if (z >= topZ) {
      topModal = candidate;
      topZ = z;
    }
  }

  return topModal;
}

function resolveTargetElement(target: EventTarget | null): HTMLElement | null {
  if (target instanceof HTMLElement) return target;
  if (target instanceof Element) return target.parentElement;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function isScrollableOverflow(value: string): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay';
}

function canScrollVertical(el: HTMLElement, deltaY: number): boolean {
  const style = window.getComputedStyle(el);
  if (!isScrollableOverflow(style.overflowY)) return false;
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  if (deltaY < 0) return el.scrollTop > 0;
  if (deltaY > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  return false;
}

function canScrollHorizontal(el: HTMLElement, deltaX: number): boolean {
  const style = window.getComputedStyle(el);
  if (!isScrollableOverflow(style.overflowX)) return false;
  if (el.scrollWidth <= el.clientWidth + 1) return false;
  if (deltaX < 0) return el.scrollLeft > 0;
  if (deltaX > 0) return el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  return false;
}

function hasScrollableAncestorInDirection(
  startEl: HTMLElement,
  boundaryEl: HTMLElement,
  deltaX: number,
  deltaY: number,
): boolean {
  const checkHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
  let current: HTMLElement | null = startEl;

  while (current) {
    if (checkHorizontal) {
      if (canScrollHorizontal(current, deltaX)) return true;
    } else if (canScrollVertical(current, deltaY)) {
      return true;
    }

    if (current === boundaryEl) break;
    current = current.parentElement;
  }

  return false;
}

function hasAnyVerticalScrollableAncestor(startEl: HTMLElement, boundaryEl: HTMLElement): boolean {
  let current: HTMLElement | null = startEl;
  while (current) {
    const style = window.getComputedStyle(current);
    if (isScrollableOverflow(style.overflowY) && current.scrollHeight > current.clientHeight + 1) {
      return true;
    }
    if (current === boundaryEl) break;
    current = current.parentElement;
  }
  return false;
}

function isEditableElement(el: HTMLElement): boolean {
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest('[contenteditable="true"], [contenteditable=""]'));
}

/**
 * Globally prevents background page scrolling whenever any blocking modal,
 * dialog, alertdialog, or scroll-locked overlay is open, while preserving
 * smooth scrolling inside the topmost popup's own scrollable container.
 */
export function useGlobalModalScrollLock(): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    let isLocked = false;
    let savedScrollX = 0;
    let savedScrollY = 0;
    let lastTouchX = 0;
    let lastTouchY = 0;

    const onWheel = (event: WheelEvent) => {
      // Allow browser pinch-to-zoom gestures
      if (event.ctrlKey) return;

      const topModal = getTopBlockingModal();
      if (!topModal) return;

      const targetEl = resolveTargetElement(event.target);
      if (!targetEl || !topModal.contains(targetEl)) {
        event.preventDefault();
        return;
      }

      if (event.deltaX === 0 && event.deltaY === 0) return;

      const canScroll = hasScrollableAncestorInDirection(
        targetEl,
        topModal,
        event.deltaX,
        event.deltaY,
      );
      if (!canScroll) {
        event.preventDefault();
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;
    };

    const onTouchMove = (event: TouchEvent) => {
      // Allow pinch-zoom / multi-touch
      if (event.touches.length !== 1) return;

      const topModal = getTopBlockingModal();
      if (!topModal) return;

      const targetEl = resolveTargetElement(event.target);
      if (!targetEl || !topModal.contains(targetEl)) {
        event.preventDefault();
        return;
      }

      // Allow native dragging on sliders and drawing canvases inside popups
      if (targetEl.closest('input[type="range"], canvas')) {
        return;
      }

      const touch = event.touches[0];
      const dx = touch.clientX - lastTouchX;
      const dy = touch.clientY - lastTouchY;
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;

      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      // Touch drag moves opposite to wheel scroll direction:
      // dragging finger UP (dy < 0) scrolls content DOWN (positive scroll delta).
      const scrollDeltaX = -dx;
      const scrollDeltaY = -dy;

      const canScroll = hasScrollableAncestorInDirection(
        targetEl,
        topModal,
        scrollDeltaX,
        scrollDeltaY,
      );
      if (!canScroll) {
        event.preventDefault();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(event.key)) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const topModal = getTopBlockingModal();
      if (!topModal) return;

      const targetEl = resolveTargetElement(event.target);
      if (targetEl) {
        if (isEditableElement(targetEl)) return;
        if (targetEl.closest(INTERACTIVE_KEY_SELECTOR)) return;
      }

      if (!targetEl || !topModal.contains(targetEl)) {
        event.preventDefault();
        return;
      }

      if (!hasAnyVerticalScrollableAncestor(targetEl, topModal)) {
        event.preventDefault();
      }
    };

    const onWindowScroll = () => {
      if (!isLocked) return;
      if (window.scrollY !== savedScrollY || window.scrollX !== savedScrollX) {
        window.scrollTo(savedScrollX, savedScrollY);
      }
    };

    const lockScroll = () => {
      if (isLocked) return;
      isLocked = true;

      savedScrollX = window.scrollX;
      savedScrollY = window.scrollY;

      const scrollbarWidth = Math.max(
        0,
        window.innerWidth - document.documentElement.clientWidth,
      );
      document.documentElement.style.setProperty(SCROLLBAR_COMP_VAR, `${scrollbarWidth}px`);
      document.documentElement.classList.add(SCROLL_LOCK_CLASS);
      document.body.classList.add(SCROLL_LOCK_CLASS);

      document.addEventListener('wheel', onWheel, { passive: false });
      document.addEventListener('touchstart', onTouchStart, { passive: true });
      document.addEventListener('touchmove', onTouchMove, { passive: false });
      document.addEventListener('keydown', onKeyDown);
      window.addEventListener('scroll', onWindowScroll, { passive: true });
    };

    const unlockScroll = () => {
      if (!isLocked) return;
      isLocked = false;

      document.removeEventListener('wheel', onWheel);
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onWindowScroll);

      document.documentElement.classList.remove(SCROLL_LOCK_CLASS);
      document.body.classList.remove(SCROLL_LOCK_CLASS);
      document.documentElement.style.removeProperty(SCROLLBAR_COMP_VAR);
    };

    const syncLockState = () => {
      if (getTopBlockingModal()) {
        lockScroll();
      } else {
        unlockScroll();
      }
    };

    const observer = new MutationObserver(syncLockState);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'aria-modal',
        'role',
        'hidden',
        'aria-hidden',
        'style',
        'class',
        'data-scroll-lock',
      ],
    });

    syncLockState();

    return () => {
      observer.disconnect();
      unlockScroll();
    };
  }, []);
}
