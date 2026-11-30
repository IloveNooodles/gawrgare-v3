import { expect, it } from "vite-plus/test";
import {
  buildStopStyles,
  buildTrack,
  buildTrackView,
  pointOnTrack,
  cardScale,
} from "./use-timeline-track";

it("holds a card at full size through its reading zone and eases it back on either side", () => {
  const card = { top: 200, bottom: 600, viewportHeight: 800 };
  expect(cardScale({ ...card, readingY: 300 })).toBe(1);
  expect(cardScale({ ...card, readingY: 500 })).toBe(1);
  expect(cardScale({ ...card, readingY: 100 })).toBeLessThan(1);
  expect(cardScale({ ...card, readingY: 700 })).toBe(cardScale({ ...card, readingY: 100 }));
  expect(cardScale({ ...card, readingY: -1000 })).toBeCloseTo(0.965);
  expect(Number.isFinite(cardScale({ top: 0, bottom: 0, readingY: 0, viewportHeight: 0 }))).toBe(
    true,
  );
});

it("keeps the traveller on the route at the reading position, including when scrolling back", () => {
  const legs = [
    [
      { x: 10, y: 20 },
      { x: 10, y: 100 },
      { x: 90, y: 180 },
    ],
  ];
  expect(pointOnTrack(legs, 140)).toEqual({ x: 50, y: 140 });
  expect(pointOnTrack(legs, 60)).toEqual({ x: 10, y: 60 });
  expect(pointOnTrack(legs, -100)).toEqual({ x: 10, y: 20 });
  expect(pointOnTrack(legs, 500)).toEqual({ x: 90, y: 180 });
  expect(pointOnTrack([], 100)).toEqual({ x: 0, y: 0 });
});

it("follows the route across joined legs and a narrow layout", () => {
  const legs = buildTrack([
    { x: 16, y: 32, bottom: 330 },
    { x: 16, y: 395, bottom: 700 },
    { x: 16, y: 760, bottom: 1000 },
  ]);
  expect(pointOnTrack(legs, 395)).toEqual({ x: 16, y: 395 });
  const point = pointOnTrack(legs, 500);
  expect(point.y).toBe(500);
  expect(Number.isFinite(point.x)).toBe(true);
});

it("joins every route segment at the next station", () => {
  const stations = [
    { x: 90, y: 32, bottom: 280 },
    { x: 620, y: 410, bottom: 690 },
    { x: 160, y: 835, bottom: 1100 },
  ];
  const legs = buildTrack(stations);
  expect(legs).toHaveLength(2);
  expect(legs[0][0]).toEqual({ x: 90, y: 32 });
  expect(legs[0].at(-1)).toEqual(legs[1][0]);
  expect(legs[1].at(-1)).toEqual({ x: 160, y: 835 });
  expect(legs[0][2].y).toBeGreaterThan(stations[0].bottom);
  expect(legs[1][2].y).toBeGreaterThan(stations[1].bottom);
});

it("connects a narrow layout without dividing by horizontal distance", () => {
  const legs = buildTrack([
    { x: 16, y: 32, bottom: 330 },
    { x: 16, y: 395, bottom: 700 },
  ]);
  expect(legs[0][0]).toEqual({ x: 16, y: 32 });
  expect(legs[0].at(-1)).toEqual({ x: 16, y: 395 });
  expect(legs.flat().every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))).toBe(
    true,
  );
  expect(buildTrack([])).toEqual([]);
  expect(buildTrack([{ x: 16, y: 32, bottom: 330 }])).toEqual([]);
});

it("derives renderable SVG data from measured legs", () => {
  const legs = buildTrack([
    { x: 90, y: 32, bottom: 280 },
    { x: 620, y: 410, bottom: 690 },
  ]);
  const view = buildTrackView(legs);
  expect(view.legs).toHaveLength(1);
  expect(view.legs[0]?.points).toBe(view.edge);
  expect(view.edge).toMatch(/^90,32 /);
  expect(view.edge).toMatch(/620,410$/);
  expect(view.legs[0]?.color).toMatch(/^#[0-9a-f]{6}$/);
  expect(buildTrackView([])).toEqual({ edge: "", legs: [] });
});

it("derives the stop CSS custom properties", () => {
  const [style] = buildStopStyles([
    { station: 12, left: 20, width: 74, angle: -2.4, gap: 4, color: "#f4bc35" },
  ]);
  expect(style).toMatchObject({
    "--track-color": "#f4bc35",
    "--station": "12%",
    "--card-left": "20%",
    "--card-width": "74%",
    "--card-angle": "-2.4deg",
    "--stop-gap": "4rem",
    "--connector-left": "12%",
    "--connector-width": "8%",
  });
});
