import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

const sections = new Set(["/", "/experience", "/projects", "/blog", "/awards"]);

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    scrollRestorationBehavior: "instant",
    defaultViewTransition: {
      types: ({ fromLocation, toLocation, pathChanged }) => {
        const root = document.documentElement;
        if (
          root.dataset.daggerPlayed === "true" ||
          !fromLocation ||
          !pathChanged ||
          !sections.has(fromLocation.pathname) ||
          !sections.has(toLocation.pathname) ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return false;
        root.dataset.daggerPlayed = "true";
        return ["page-navigation"];
      },
    },
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
