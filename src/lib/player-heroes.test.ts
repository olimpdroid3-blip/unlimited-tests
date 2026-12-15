import assert from "node:assert/strict";
import test from "node:test";
import { HERO_STATES, fillUnknown, heroChanges, heroCounts, heroGroup } from "./player-heroes.ts";

test("all five awakening levels are individual owned states", () => {
  assert.deepEqual(Object.keys(HERO_STATES), [
    "unknown",
    "missing",
    "owned",
    "A1",
    "A2",
    "A3",
    "A4",
    "A5",
  ]);
  for (const level of ["A1", "A2", "A3", "A4", "A5"] as const) {
    assert.equal(heroGroup(level), "owned");
    assert.deepEqual(heroChanges("one", { a: "owned" }, { a: level }), [
      { player_id: "one", hero_id: "a", state: level },
    ]);
  }
});

test("counts include new heroes as unknown and ignore removed heroes", () => {
  assert.deepEqual(
    heroCounts(["a", "b", "c", "d", "e"], {
      a: "A5",
      b: "missing",
      c: "owned",
      d: "unknown",
      old: "owned",
    }),
    { all: 5, owned: 2, missing: 1, unknown: 2 },
  );
});

test("saving only sends changes for the selected player, including explicit resets", () => {
  const saved = { a: "A5", b: "A2", c: "owned" } as const;
  assert.deepEqual(
    heroChanges("two", saved, { a: "unknown", b: "missing", c: "owned", d: "unknown" }),
    [
      { player_id: "two", hero_id: "a", state: "unknown" },
      { player_id: "two", hero_id: "b", state: "missing" },
    ],
  );
  assert.deepEqual(heroChanges("one", saved, saved), []);
});

test("bulk changes only affect visible unknown heroes and preserve awakening", () => {
  const saved = { a: "A3", b: "unknown", c: "missing", d: "unknown" } as const;
  assert.deepEqual(fillUnknown(["a", "b", "c", "e"], saved, "owned"), {
    a: "A3",
    b: "owned",
    c: "missing",
    d: "unknown",
    e: "owned",
  });
  assert.equal(saved.b, "unknown");
});
