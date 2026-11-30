import { useEffect } from "react";
import Lenis from "lenis";
import { useRouter } from "@tanstack/react-router";
import "lenis/dist/lenis.css";

export function useSiteScroll() {
  const router = useRouter();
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
          stopInertiaOnNavigate: true,
          prevent: (node) => node.closest(".sidebar, dialog") !== null,
        });
      }
    };
    sync();
    const unsubscribe = router.subscribe("onBeforeLoad", ({ pathChanged }) => {
      if (pathChanged && lenis) lenis.scrollTo(lenis.actualScroll, { immediate: true });
    });
    const scrollToAnchor = (event: MouseEvent) => {
      if (
        !lenis ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      const url = new URL(link.href);
      if (
        url.origin !== location.origin ||
        url.pathname !== location.pathname ||
        url.search !== location.search ||
        !url.hash
      )
        return;
      let hash: string;
      try {
        hash = decodeURIComponent(url.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(hash);
      if (!target) return;
      event.preventDefault();
      void router
        .navigate({ to: ".", hash, resetScroll: false, hashScrollIntoView: false })
        .then(() => {
          if (!target.isConnected) return;
          if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
          const focus = () => target.focus({ preventScroll: true });
          if (lenis) lenis.scrollTo(target, { onComplete: focus });
          else {
            target.scrollIntoView({ behavior: "instant" });
            focus();
          }
        });
    };
    document.addEventListener("click", scrollToAnchor);
    media.addEventListener("change", sync);
    return () => {
      unsubscribe();
      document.removeEventListener("click", scrollToAnchor);
      media.removeEventListener("change", sync);
      lenis?.destroy();
    };
  }, [router]);
}
