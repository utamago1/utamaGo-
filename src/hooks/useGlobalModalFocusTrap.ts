import { useEffect } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getActiveModals(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'),
  ).filter((el) => el.isConnected && el.offsetParent !== null);
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      el.isConnected &&
      el.offsetParent !== null &&
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true',
  );
}

/**
 * Traps keyboard Tab / Shift+Tab focus inside the topmost open ARIA modal dialog
 * and restores focus to the triggering element once all modals close.
 */
export function useGlobalModalFocusTrap(): void {
  useEffect(() => {
    let openerElement: HTMLElement | null = null;
    let lastTopModal: HTMLElement | null = null;

    const syncTopModal = () => {
      const modals = getActiveModals();
      const topModal = modals[modals.length - 1] ?? null;

      if (topModal && topModal !== lastTopModal) {
        if (!lastTopModal && document.activeElement instanceof HTMLElement) {
          openerElement = document.activeElement;
        }
        lastTopModal = topModal;

        if (!topModal.contains(document.activeElement)) {
          const focusables = getFocusableElements(topModal);
          const preferred =
            focusables.find((el) => el.hasAttribute('autofocus')) ??
            focusables[0];
          if (preferred) {
            preferred.focus({ preventScroll: true });
          } else {
            topModal.setAttribute('tabindex', '-1');
            topModal.focus({ preventScroll: true });
          }
        }
      } else if (!topModal && lastTopModal) {
        lastTopModal = null;
        if (openerElement && openerElement.isConnected) {
          openerElement.focus({ preventScroll: true });
        }
        openerElement = null;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const modals = getActiveModals();
      const topModal = modals[modals.length - 1];
      if (!topModal) return;

      const focusables = getFocusableElements(topModal);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !topModal.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (!active || active === last || !topModal.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const observer = new MutationObserver(() => {
      syncTopModal();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal', 'role', 'hidden', 'style', 'class'],
    });

    document.addEventListener('keydown', handleKeyDown);
    syncTopModal();

    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
