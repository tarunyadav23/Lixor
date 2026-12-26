import { useEffect } from "react";

export function arrowStep(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return 0;
  if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=textbox]")) return 0;
  return event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
}

export default function useImageNavigation(ref, enabled, move) {
  useEffect(() => {
    if (!enabled) return;
    const handle = event => {
      const region = ref.current;
      if (!region || document.querySelector("dialog[open]")) return;
      if (!region.matches(":hover") && !region.contains(document.activeElement)) return;
      const step = arrowStep(event);
      if (!step) return;
      event.preventDefault();
      move(step);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [ref, enabled, move]);
}
