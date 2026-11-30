import { useRef } from "react";
import { animate, useScopeMotion } from "motion/react";

export function pageEntranceDelay() {
  return typeof document.startViewTransition === "function" &&
    CSS.supports("selector(:active-view-transition)") &&
    document.documentElement.matches(":active-view-transition")
    ? 0.4
    : 0;
}

export function usePageEntrance(page: "experience" | "projects" | "blog" | "awards") {
  const root = useRef<HTMLElement>(null);
  useScopeMotion(
    root,
    () => {
      animate(
        ".section-heading",
        {
          transform: ["translateY(12px)", "translateY(0px)"],
          opacity: [0, 1],
        },
        { duration: 0.35, delay: pageEntranceDelay() },
      );
    },
    {
      deps: [page],
      matchMedia: "(prefers-reduced-motion: no-preference)",
      transition: { ease: [0.16, 1, 0.3, 1] },
    },
  );
  return root;
}
