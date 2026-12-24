"use client";

import { useEffect } from "react";

const textField =
  'textarea, input:is(:not([type]), [type="text"], [type="email"], [type="number"], [type="search"], [type="tel"], [type="password"], [type="url"])';

// Keep the active control and its label in the part of the screen above the keyboard.
// The layout viewport can remain full size when the visual viewport shrinks or pans.
export function KeyboardViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let activePanel: HTMLElement | null = null;
    let frame = 0;
    let settle = 0;

    function clear() {
      if (activePanel) delete activePanel.dataset.keyboardPanel;
      activePanel = null;
      delete root.dataset.editing;
      root.style.removeProperty("--keyboard-space");
      root.style.removeProperty("--visible-top");
      root.style.removeProperty("--visible-height");
    }

    function sync() {
      const field = document.activeElement;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      const covered = window.innerHeight - height;
      if (
        !(field instanceof HTMLElement) ||
        !field.matches(textField) ||
        (viewport && Math.abs(viewport.scale - 1) > 0.05) ||
        (covered < 80 &&
          window.innerHeight > 550 &&
          !matchMedia("(pointer: coarse)").matches)
      ) {
        clear();
        return;
      }
      root.dataset.editing = height < 480 ? "compact" : "normal";
      root.style.setProperty("--visible-top", top + "px");
      root.style.setProperty("--visible-height", height + "px");

      const panel = field.closest<HTMLElement>(
        '[data-slot="dialog-content"], [data-slot="sheet-content"]',
      );
      if (activePanel !== panel) {
        if (activePanel) delete activePanel.dataset.keyboardPanel;
        activePanel = panel;
        if (panel) panel.dataset.keyboardPanel = "";
      }
      root.style.setProperty(
        "--keyboard-space",
        panel ? "0px" : Math.max(0, covered) + "px",
      );
      const scroller =
        panel && height < 480
          ? panel
          : field.closest<HTMLElement>(
              ".overflow-y-auto, .overflow-auto, [data-slot=dialog-content], [data-slot=sheet-content]",
            );
      const area = scroller?.getBoundingClientRect();
      const sticky =
        !panel && !field.closest("header")
          ? document.querySelector("header.sticky")
          : null;
      const start = Math.max(
        top,
        area?.top ?? top,
        sticky?.getBoundingClientRect().bottom ?? 0,
      );
      const end = Math.min(top + height, area?.bottom ?? Infinity);
      const rect = field.getBoundingClientRect();
      const padding = Math.min(
        34,
        Math.max(0, (end - start - rect.height) / 2),
      );
      if (rect.top < start + padding || rect.bottom > end - padding) {
        const delta = (rect.top + rect.bottom - start - end) / 2;
        if (scroller) scroller.scrollTop += delta;
        else if (!field.closest("header.sticky"))
          window.scrollBy({ top: delta, behavior: "instant" });
      }
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    }
    function focusChanged() {
      clearTimeout(settle);
      if (document.activeElement?.matches(textField)) schedule();
      // Let a tap on Save complete before restoring the panel's original size.
      settle = window.setTimeout(schedule, 280);
    }
    document.addEventListener("input", schedule);
    document.addEventListener("focusin", focusChanged);
    document.addEventListener("focusout", focusChanged);
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    schedule();
    return () => {
      clearTimeout(settle);
      cancelAnimationFrame(frame);
      document.removeEventListener("input", schedule);
      document.removeEventListener("focusin", focusChanged);
      document.removeEventListener("focusout", focusChanged);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      clear();
    };
  }, []);
  return null;
}
