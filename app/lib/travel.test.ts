import { expect, test } from "bun:test";

import { finnWaits, LOADING_AFTER_MS, LOADING_MIN_MS, travel } from "./travel";

const TABS = ["/", "/explore", "/trivia", "/passport", "/friends"];

test("a change of screen is opening, changing tab, going back or nothing", () => {
  expect(travel([], "/", TABS)).toEqual({ trail: ["/"], move: "none" });
  expect(travel(["/"], "/", TABS).move).toBe("none");
  expect(travel(["/"], "/passport", TABS)).toEqual({ trail: ["/passport"], move: "tab" });
  expect(travel(["/passport"], "/stamp/Dublin", TABS)).toEqual({ trail: ["/passport", "/stamp/Dublin"], move: "open" });
  expect(travel(["/passport", "/stamp/Dublin"], "/passport", TABS)).toEqual({ trail: ["/passport"], move: "back" });
  expect(travel(["/", "/friend/a", "/badge/x"], "/", TABS)).toEqual({ trail: ["/"], move: "back" });
});

test("Bua stands by only for a screen that is opening or a tab change, and only until it has arrived", () => {
  expect(finnWaits("open", "/passport", "/stamp/Dublin")).toBe(true);
  expect(finnWaits("tab", null, "/passport")).toBe(true);
  expect(finnWaits("open", "/stamp/Dublin", "/stamp/Dublin")).toBe(false);
  expect(finnWaits("tab", "/passport", "/passport")).toBe(false);
  expect(finnWaits("back", "/stamp/Dublin", "/passport")).toBe(false);
  expect(finnWaits("none", null, "/")).toBe(false);
  expect(LOADING_AFTER_MS).toBeGreaterThanOrEqual(200);
  expect(LOADING_MIN_MS).toBeGreaterThan(LOADING_AFTER_MS);
});
