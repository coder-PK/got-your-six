import { prefersReducedMotion } from "./celebrate.js";
import { el } from "./dom.js";

/** Everything that acts like a button, including the call links and playbook headers. */
const PRESSABLE = "button, summary, a.callnow, a.big-call, a.link-btn, .ladder a";

/**
 * A soft ripple that spreads from where a button was pressed, so every tap
 * visibly lands. One listener on the page covers buttons drawn later too.
 */
export function initPressFeedback(): void {
  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || prefersReducedMotion()) return;
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>(PRESSABLE);
    if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;

    if (getComputedStyle(target).position === "static") target.style.position = "relative";
    target.classList.add("ripple-host");
    const rect = target.getBoundingClientRect();
    const diameter = Math.max(rect.width, rect.height) * 2;
    const ripple = el("span", "ripple");
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.width = ripple.style.height = `${diameter}px`;
    ripple.style.left = `${event.clientX - rect.left - diameter / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - diameter / 2}px`;
    target.appendChild(ripple);
    // Timed to the 0.55 s ripple animation; a timer still fires if the animation is paused.
    setTimeout(() => ripple.remove(), 600);
  });
}
