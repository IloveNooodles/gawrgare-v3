import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export function useExperienceScroll() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | undefined;
    const sync = () => {
      lenis?.destroy();
      lenis = undefined;
      if (!media.matches) {
        lenis = new Lenis({
          autoRaf: true,
          lerp: 0.14,
          syncTouch: false,
          anchors: true,
          prevent: (node) => node.closest(".sidebar, dialog") !== null,
        });
      }
    };
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      lenis?.destroy();
    };
  }, []);
}
