import React, { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR = 'a, button, [role="button"], [role="tab"], [role="option"], summary, label';
const INPUT_SELECTOR = 'input, textarea, select, [contenteditable="true"], [data-cursor-hide="true"]';

/**
 * Single site-wide GPU-composited custom cursor (desktop fine pointer only).
 * Automatically hides on touch devices, respects prefers-reduced-motion,
 * shrinks unobtrusively over form fields, and displays contextual labels
 * declared via `data-cursor="VIEW" | "EXPLORE" | "READ" | "DRAG" | ...`.
 */
export const CustomCursor: React.FC = () => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    const outer = outerRef.current;
    const dot = dotRef.current;
    const labelEl = labelRef.current;
    if (!outer || !dot || !labelEl) return;

    let targetX = -120;
    let targetY = -120;
    let curX = -120;
    let curY = -120;
    let visible = false;
    let rafId = 0;

    const setCursorState = (state: string, text = '') => {
      if (outer.dataset.state !== state) {
        outer.dataset.state = state;
      }
      if (labelEl.textContent !== text) {
        labelEl.textContent = text;
      }
      dot.dataset.state = state;
    };

    const inspectTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        setCursorState('default', '');
        return;
      }

      if (target.closest(INPUT_SELECTOR)) {
        setCursorState('hidden', '');
        return;
      }

      const custom = target.closest<HTMLElement>('[data-cursor]');
      if (custom) {
        const text = custom.dataset.cursor || '';
        if (text === 'HIDE') {
          setCursorState('hidden', '');
        } else if (text === 'DOT') {
          setCursorState('interactive', '');
        } else {
          setCursorState('label', text);
        }
        return;
      }

      if (target.closest(INTERACTIVE_SELECTOR)) {
        setCursorState('interactive', '');
        return;
      }

      setCursorState('default', '');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        outer.style.opacity = '1';
        dot.style.opacity = '1';
      }
      inspectTarget(e.target);
    };

    const onPointerDown = () => {
      outer.dataset.pressed = 'true';
    };

    const onPointerUp = () => {
      outer.dataset.pressed = 'false';
    };

    const onMouseLeaveWindow = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        visible = false;
        outer.style.opacity = '0';
        dot.style.opacity = '0';
      }
    };

    const tick = () => {
      const dx = targetX - curX;
      const dy = targetY - curY;
      curX += dx * 0.16;
      curY += dy * 0.16;

      outer.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
      dot.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseout', onMouseLeaveWindow);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseout', onMouseLeaveWindow);
    };
  }, []);

  return (
    <>
      <div
        ref={outerRef}
        aria-hidden="true"
        data-state="default"
        data-pressed="false"
        className="ev-global-cursor"
        style={{ opacity: 0 }}
      >
        <div className="ev-global-cursor-ring">
          <span
            ref={labelRef}
            className="font-mono text-[9px] font-medium tracking-[0.16em] uppercase text-[#FBF9F5] whitespace-nowrap"
          />
        </div>
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        data-state="default"
        className="ev-global-cursor-dot"
        style={{ opacity: 0 }}
      />
    </>
  );
};
