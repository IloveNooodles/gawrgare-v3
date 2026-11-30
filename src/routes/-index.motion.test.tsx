// @vitest-environment happy-dom
import { act } from "react";
import type { Window } from "happy-dom";
declare const happyDOM: Window["happyDOM"];
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { RouterProvider } from "@tanstack/react-router";
import { loadRouter } from "../test/router";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let router: Awaited<ReturnType<typeof loadRouter>>;

beforeEach(async () => {
  // Happy DOM eagerly creates finished promises; WAAPI cancellation rejects them.
  const cancel: unknown = Reflect.get(Animation.prototype, "cancel");
  if (typeof cancel !== "function") throw new Error("Missing animation cancellation");
  vi.spyOn(Animation.prototype, "cancel").mockImplementation(function (this: Animation) {
    void this.finished.catch((error: unknown) => {
      if (!(error instanceof DOMException) || error.name !== "AbortError") throw error;
    });
    cancel.call(this);
  });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  router = await loadRouter();
  await act(async () => root.render(<RouterProvider router={router} />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  systemMotion("no-preference");
});

async function click(label: string) {
  await act(async () => button(label).click());
}

it("falls back to English for an unsupported language URL", async () => {
  await act(async () => {
    router.history.push("/?lang=invalid");
    await router.load();
  });
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe("Gare’s Personal Space");
  expect(container.querySelector(".hero-copy > .eyebrow")?.textContent).toContain(
    "Software engineer",
  );
});

function button(label: string) {
  const element = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label,
  );
  if (!element) throw new Error(`Missing button: ${label}`);
  return element;
}

it("starts the intro animation after mounting", async () => {
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
  const title = container.querySelector(".hero h1 > span");
  const frames = title
    ?.getAnimations()
    .flatMap((animation) =>
      animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [],
    );
  expect(JSON.stringify(frames)).toContain("translateX");
});

it("plays the hero again when returning home without replay controls", async () => {
  const firstHero = container.querySelector(".hero");
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(container.querySelector(".hero")).toBeNull();
  await act(async () => {
    await router.navigate({ to: "/" });
  });
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
  expect(container.querySelector(".hero")).not.toBe(firstHero);
  const frames = container
    .querySelector(".hero h1 > span")
    ?.getAnimations()
    .flatMap((animation) =>
      animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [],
    );
  expect(JSON.stringify(frames)).toContain("translateX");
  expect(
    Array.from(container.querySelectorAll("button")).some((element) =>
      /replay intro|pause motion|resume motion/i.test(element.textContent ?? ""),
    ),
  ).toBe(false);
});

function systemMotion(preference: "reduce" | "no-preference") {
  happyDOM.settings.device.prefersReducedMotion = preference;
  window.dispatchEvent(new Event("resize"));
}

it("stops the intro when system reduced motion is enabled", async () => {
  await act(async () => {
    systemMotion("reduce");
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  for (const selector of [".hero h1 > span", ".hero-art"]) {
    const style = container.querySelector(selector)?.getAttribute("style") ?? "";
    expect(style).not.toMatch(/translate|rotate|scale/);
    expect(style).not.toContain("opacity: 0;");
  }
});

it("shows three points for the main roles and one or two for earlier roles", async () => {
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  const roles = container.querySelectorAll("#experience article");
  expect(roles).toHaveLength(6);
  for (const role of roles) {
    const name = role.querySelector("h2")?.textContent;
    const points = role.querySelectorAll("ul > li");
    if (name === "Money Forward, Inc." || name === "MatchMade") {
      expect(points).toHaveLength(3);
    } else {
      expect(points.length).toBeGreaterThanOrEqual(1);
      expect(points.length).toBeLessThanOrEqual(2);
    }
  }
});

it("keeps the language while navigating between pages", async () => {
  await click("JA");
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(container.querySelector(".site-shell")?.getAttribute("lang")).toBe("ja");
  expect(container.querySelector('nav a[href^="/projects"]')?.getAttribute("aria-current")).toBe(
    "page",
  );
  expect(container.querySelector("h1")?.textContent).toBe("プロジェクト.");
  expect(document.activeElement?.id).toBe("main");
});

it("opens the mobile menu and closes it after following a page link", async () => {
  await click("Menu");
  expect(button("Close menu").getAttribute("aria-expanded")).toBe("true");
  const link = container.querySelector<HTMLAnchorElement>('nav a[href="/experience"]');
  if (!link) throw new Error("Missing experience navigation link");
  await act(async () => {
    link.click();
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(button("Menu").getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector("h1")?.textContent).toBe("Experience.");
});

it("shows featured projects by default and searches the full repository collection", async () => {
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(container.querySelectorAll(".project-row")).toHaveLength(3);
  const input = container.querySelector("input");
  if (!input) throw new Error("Missing project search");
  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (!valueDescriptor?.set) throw new Error("Missing native input value setter");
  await act(async () => {
    valueDescriptor.set?.call(input, "tcp-over-udp");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(container.querySelectorAll(".project-row")).toHaveLength(1);
  expect(container.querySelector(".project-row h2")?.textContent).toBe("tcp-over-udp");
  await act(async () => {
    valueDescriptor.set?.call(input, "no-such-project-12345");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(container.querySelector(".empty-state")?.textContent).toContain("No projects found");
});

it.each(["/experience", "/projects", "/blog", "/awards"] satisfies (
  | "/experience"
  | "/projects"
  | "/blog"
  | "/awards"
)[])("introduces %s without moving its reading content", async (to) => {
  await act(async () => {
    await router.navigate({ to });
  });
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
  const animations = container.querySelector(".section-heading")?.getAnimations() ?? [];
  const frames = animations.flatMap((animation) =>
    animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [],
  );
  expect(JSON.stringify(frames)).toMatch(/translateY/);
  for (const row of container.querySelectorAll(
    ".experience-row, .project-row, .blog-row, .award-row",
  )) {
    expect(row.getAnimations()).toHaveLength(0);
  }
});

it("disables page entrances under system reduced motion", async () => {
  await act(async () => {
    systemMotion("reduce");
    await router.navigate({ to: "/experience" });
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(container.querySelector(".experience-row")?.getAttribute("style") ?? "").not.toMatch(
    /translate|rotate|scale/,
  );
});

it("starts the career timeline with Now and follows with earlier roles", async () => {
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  const roles = Array.from(container.querySelectorAll("#experience article"));
  expect(roles.map((role) => role.querySelector("h2")?.textContent)).toEqual([
    "Money Forward, Inc.",
    "MatchMade",
    "Makmur",
    "Garena",
    "Sayurbox",
    "Internnet Indonesia",
  ]);
  expect(roles[0]?.querySelector("time")?.dateTime).toBe("2024-11");
  expect(roles.at(-1)?.querySelector("time")?.dateTime).toBe("2021-10");
  expect(roles[0]?.textContent).toContain("Now");
  expect(roles.slice(1).some((role) => role.textContent?.includes("Now"))).toBe(false);
});

it("draws one shared track through the stations and updates it after resizing", async () => {
  let width = 800;
  const resize = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
      }
      observe(target: Element) {
        if (target instanceof Element && target.classList.contains("experience-timeline")) {
          resize.mockImplementation(this.callback);
        }
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains("experience-timeline")) return new DOMRect(100, 200, width, 1800);
    const item = this.closest(".timeline-item");
    const index = Array.from(container.querySelectorAll(".timeline-item")).indexOf(item ?? this);
    if (this.classList.contains("timeline-item"))
      return new DOMRect(100, 200 + index * 300, width, 240);
    if (this.classList.contains("timeline-node")) {
      const x = [0.15, 0.75, 0.25, 0.8, 0.2, 0.7][index] * width;
      return new DOMRect(100 + x - 10, 200 + index * 300 + 22, 20, 20);
    }
    return new DOMRect();
  });
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  expect(container.querySelectorAll(".timeline-route")).toHaveLength(1);
  expect(container.querySelector(".timeline-route")?.getAttribute("viewBox")).toBe("0 0 800 1800");
  const points = container.querySelector(".timeline-track-edge")?.getAttribute("points");
  expect(points).toMatch(/^120,32 /);
  expect(points).toMatch(/560,1532$/);
  await act(async () => {
    width = 1000;
    resize();
  });
  expect(container.querySelector(".timeline-route")?.getAttribute("viewBox")).toBe("0 0 1000 1800");
  expect(container.querySelector(".timeline-track-edge")?.getAttribute("points")).toMatch(
    /^150,32 /,
  );
  await act(async () => {
    systemMotion("reduce");
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(
    Array.from(container.querySelectorAll(".timeline-item")).every(
      (item) => item.getAttribute("data-reached") === "true",
    ),
  ).toBe(true);
  expect(
    Number.parseFloat(container.querySelector("clipPath rect")?.getAttribute("height") ?? "0"),
  ).toBe(1800);
  expect(
    Array.from(container.querySelectorAll<HTMLElement>(".timeline-item")).every(
      (item) => item.style.getPropertyValue("--card-scale") === "1",
    ),
  ).toBe(true);
});

it("keeps Lenis across pages and responds to reduced motion while the site is open", async () => {
  expect(document.documentElement.classList.contains("lenis")).toBe(true);
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  expect(document.documentElement.classList.contains("lenis")).toBe(true);
  await act(async () => {
    systemMotion("reduce");
  });
  expect(document.documentElement.classList.contains("lenis")).toBe(false);
  await act(async () => {
    systemMotion("no-preference");
  });
  expect(document.documentElement.classList.contains("lenis")).toBe(true);
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(document.documentElement.classList.contains("lenis")).toBe(true);
});

it("connects each experience station to its job card", async () => {
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  const stations = Array.from(container.querySelectorAll<HTMLAnchorElement>("a.timeline-node"));
  expect(stations).toHaveLength(6);
  for (const station of stations) {
    const target = container.querySelector(station.hash);
    expect(target?.querySelector(".experience-row h2")?.textContent).toBeTruthy();
    expect(station.getAttribute("aria-label")).toContain(target?.querySelector("h2")?.textContent);
  }
  await act(async () => {
    stations[3].click();
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(router.state.location.hash).toBe("experience-2022-08");
  expect(container.querySelector(stations[3].hash)?.getAttribute("tabindex")).toBe("-1");
});

it("keeps Blog active while reading an individual post", async () => {
  await act(async () => {
    await router.navigate({
      to: "/blog/$slug",
      params: { slug: "optimize-docker-using-multistage-docker-build" },
    });
  });
  expect(
    container.querySelector('.persona-menu a[href="/blog"]')?.getAttribute("aria-current"),
  ).toBe("page");
  expect(container.querySelector('.persona-menu a[href="/"]')?.hasAttribute("aria-current")).toBe(
    false,
  );
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(
    container.querySelector('.persona-menu a[href="/blog"]')?.hasAttribute("aria-current"),
  ).toBe(false);
});

it("starts the hero text and artwork without an initial wait", async () => {
  await act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
  for (const selector of [".hero-copy > .eyebrow", ".hero-art"]) {
    const animations = container.querySelector(selector)?.getAnimations() ?? [];
    expect(animations.length).toBeGreaterThan(0);
    expect(animations.every((animation) => animation.effect?.getTiming().delay === 0)).toBe(true);
  }
});

it("lets the opening dagger consume the one transition for the visit", () => {
  expect(container.querySelector(".opening-dagger")).not.toBeNull();
  delete document.documentElement.dataset.daggerPlayed;
  const options = router.options.defaultViewTransition;
  if (!options || typeof options === "boolean") throw new Error("Missing view transition options");
  const types = options.types;
  if (typeof types !== "function") throw new Error("Missing view transition types");
  const at = (pathname: string) => ({
    ...router.state.location,
    pathname,
    href: pathname,
    publicHref: pathname,
  });
  const change = (from: string, to: string) =>
    types({
      fromLocation: at(from),
      toLocation: at(to),
      pathChanged: from !== to,
      hrefChanged: true,
      hashChanged: false,
    });
  expect(change("/blog", "/blog/a-post")).toBe(false);
  expect(change("/", "/projects")).toEqual(["page-navigation"]);
  expect(change("/projects", "/experience")).toBe(false);
});

it.each([
  {
    locale: "ID",
    lang: "id",
    headline: "Hai, saya",
    identity: "Software engineer · Tokyo",
    bio: "sudut pribadi saya",
    experience: "Pengalaman",
    saving: "Menghemat $1.591+ per bulan",
    project: "Arsip perjalanan CTF",
    placeholder: "infrastruktur",
    awards: "Prestasi",
    scope: "Internasional",
    source: "Lihat kode sumber",
    blogHeading: "Dalam tulisan ini",
  },
  {
    locale: "JA",
    lang: "ja",
    headline: "こんにちは、",
    identity: "ソフトウェアエンジニア · 東京",
    bio: "インターネット上の私の居場所",
    experience: "経験",
    saving: "月額1,591米ドル以上",
    project: "CTFへの挑戦の記録",
    placeholder: "インフラ",
    awards: "受賞歴",
    scope: "国際",
    source: "ソースコードを見る",
    blogHeading: "この記事の内容",
  },
])("localizes every page in $locale and updates the page metadata", async (copy) => {
  await click(copy.locale);
  expect(document.documentElement.lang).toBe(copy.lang);
  expect(document.title).toBe("Gare’s Personal Space");
  expect(container.querySelector("h1")?.textContent).toContain(copy.headline);
  expect(container.querySelector(".hero-copy > .eyebrow")?.textContent).toContain(copy.identity);
  expect(container.querySelector(".home-about")?.textContent).toContain(copy.bio);
  expect(container.querySelector("footer")?.textContent).toContain(copy.source);
  await act(async () => {
    await router.navigate({ to: "/experience" });
  });
  expect(document.title).toBe(`${copy.experience} — Gare’s Personal Space`);
  expect(container.querySelector(".experience-points")?.textContent).toContain(copy.saving);
  expect(container.querySelector(".experience-row h2")?.textContent).toBe("Money Forward, Inc.");
  await act(async () => {
    await router.navigate({ to: "/projects" });
  });
  expect(container.querySelector(".project-row p")?.textContent).toContain(copy.project);
  expect(container.querySelector("input")?.placeholder).toContain(copy.placeholder);
  await act(async () => {
    await router.navigate({ to: "/awards" });
  });
  expect(document.title).toBe(`${copy.awards} — Gare’s Personal Space`);
  expect(container.querySelector(".award-row p")?.textContent).toContain(copy.scope);
  await act(async () => {
    await router.navigate({ to: "/blog/$slug", params: { slug: "neovim-api-in-cursor" } });
  });
  expect(document.title).toBe("Utilizing Neovim API in Cursor — Gare’s Personal Space");
  expect(container.querySelector(".blog-article h2")?.textContent).toBe(copy.blogHeading);
  await click("EN");
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe("Utilizing Neovim API in Cursor — Gare’s Personal Space");
  expect(router.state.location.search.lang).toBeUndefined();
});
