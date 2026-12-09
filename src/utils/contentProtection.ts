/**
 * Client-side anti-copy, anti-inspect, and asset-drag deterrent for UtamaGo!.
 *
 * Blocks casual right-click context menus, DevTools / View Source / Save / Print
 * keyboard shortcuts, and bulk text copying/selection/dragging while preserving
 * normal typing inside `<input>`, `<textarea>`, and `[contenteditable]` fields
 * as well as normal button clicks (e.g., interactive Dokkai vocab lookup).
 */

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
}

export function installContentProtection(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  // Ownership notice if DevTools is opened manually from browser menu
  try {
    console.log(
      '%cUtamaGo! — Hak Cipta Dilindungi',
      'color:#b91c1c;font-size:18px;font-weight:800;',
    );
    console.log(
      '%cDilarang menyalin, mengkloning, atau mendistribusikan ulang kode, tampilan, dan aset UtamaGo! tanpa izin pemilik.',
      'color:#52525b;font-size:12px;',
    );
  } catch {
    // Ignore console restrictions
  }

  const handleContextMenu = (e: MouseEvent) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (typeof e.key !== 'string' || !e.key) return;
    const key = e.key.toUpperCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    const isInspectShortcut =
      key === 'F12' ||
      (ctrlOrMeta &&
        e.shiftKey &&
        (key === 'I' || key === 'J' || key === 'C' || key === 'K')) ||
      (ctrlOrMeta &&
        e.altKey &&
        (key === 'I' || key === 'J' || key === 'C' || key === 'U')) ||
      (ctrlOrMeta && (key === 'U' || key === 'S' || key === 'P'));

    if (isInspectShortcut) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block Ctrl/Cmd+C, Ctrl/Cmd+X, Ctrl/Cmd+A outside editable form inputs
    if (
      ctrlOrMeta &&
      (key === 'C' || key === 'X' || key === 'A') &&
      !isEditableTarget(e.target)
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleCopyOrCut = (e: ClipboardEvent) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
    try {
      e.clipboardData?.setData(
        'text/plain',
        'Konten UtamaGo! dilindungi — dilarang menyalin tanpa izin.',
      );
    } catch {
      // Ignore clipboard write errors
    }
  };

  const handleDragStart = (e: DragEvent) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  const handleSelectStart = (e: Event) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  document.addEventListener('contextmenu', handleContextMenu, { capture: true });
  document.addEventListener('keydown', handleKeyDown, { capture: true });
  document.addEventListener('copy', handleCopyOrCut, { capture: true });
  document.addEventListener('cut', handleCopyOrCut, { capture: true });
  document.addEventListener('dragstart', handleDragStart, { capture: true });
  document.addEventListener('selectstart', handleSelectStart, { capture: true });

  return () => {
    document.removeEventListener('contextmenu', handleContextMenu, {
      capture: true,
    });
    document.removeEventListener('keydown', handleKeyDown, { capture: true });
    document.removeEventListener('copy', handleCopyOrCut, { capture: true });
    document.removeEventListener('cut', handleCopyOrCut, { capture: true });
    document.removeEventListener('dragstart', handleDragStart, { capture: true });
    document.removeEventListener('selectstart', handleSelectStart, {
      capture: true,
    });
  };
}
