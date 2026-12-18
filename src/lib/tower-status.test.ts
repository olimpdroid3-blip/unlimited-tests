import assert from "node:assert/strict";
import test from "node:test";
import { getTowerGroup } from "./tower-participants.ts";
import {
  getTowerStatusFlags,
  getTowerStatuses,
  getTowerStatusUpdate,
  getTowerSaveUpdate,
  getTowerCardStatusFlags,
} from "./tower-status.ts";

test("shows breached, testing and removed at the same time", () => {
  assert.deepEqual(getTowerStatuses({ breached: true, testing: true, removed: true }), [
    "breached",
    "testing",
    "removed",
  ]);
});

test("toggling testing preserves breached, removed and previous owner", () => {
  const next = getTowerStatusUpdate(
    { breached: true, removed: true, previous_nickname: "Owner" },
    "testing",
    true,
    "Viewer",
  );
  assert.equal(next.breached, true);
  assert.equal(next.removed, true);
  assert.equal(next.testing, true);
  assert.equal(next.nickname, null);
  assert.equal(next.previous_nickname, "Owner");
});

test("removing a defense keeps its saved owner and other statuses", () => {
  const next = getTowerStatusUpdate(
    { nickname: "Owner", testing: true, breached: true },
    "removed",
    true,
    "Viewer",
  );
  assert.equal(next.previous_nickname, "Owner");
  assert.equal(next.nickname, null);
  assert.equal(next.testing, true);
  assert.equal(next.breached, true);
  assert.equal(next.removed, true);
});

test("unchecking removed preserves history without marking the defense as placed", () => {
  const next = getTowerStatusUpdate(
    { removed: true, breached: true, testing: true, previous_nickname: "Owner" },
    "removed",
    false,
    " New player ",
  );
  assert.equal(next.nickname, null);
  assert.equal(next.placed, false);
  assert.equal(next.previous_nickname, "Owner");
  assert.equal(next.removed, false);
  assert.equal(next.testing, true);
  assert.equal(next.breached, true);
});

test("destroyed replaces breached without clearing testing or removed", () => {
  const next = getTowerStatusUpdate(
    { breached: true, testing: true, removed: true },
    "destroyed",
    true,
    "",
  );
  assert.equal(next.breached, false);
  assert.deepEqual(getTowerStatuses(next), ["testing", "destroyed", "removed"]);
});

test("selecting breached clears destroyed", () => {
  const next = getTowerStatusUpdate({ destroyed: true }, "breached", true, "");
  assert.equal(next.destroyed, false);
  assert.deepEqual(getTowerStatuses(next), ["breached"]);
});

test("legacy records with both flags show only destroyed and normalize on save", () => {
  const legacy = { breached: true, destroyed: true };
  assert.deepEqual(getTowerStatuses(legacy), ["destroyed"]);
  assert.equal(getTowerSaveUpdate(legacy, "Owner").breached, false);
});

test("unchecking destroyed does not restore breached", () => {
  const next = getTowerStatusUpdate({ destroyed: true, breached: true }, "destroyed", false, "");
  assert.deepEqual(getTowerStatuses(next), []);
});

test("unchecking breached preserves destroyed", () => {
  const next = getTowerStatusUpdate({ destroyed: true }, "breached", false, "");
  assert.deepEqual(getTowerStatuses(next), ["destroyed"]);
});

test("legacy and empty records retain their existing meaning", () => {
  assert.deepEqual(getTowerStatuses(undefined), []);
  assert.deepEqual(getTowerStatuses({ breached: true }), ["breached"]);
  assert.deepEqual(getTowerStatuses({ breached: false }), []);
});

test("saving a removed defense keeps it removed and preserves its previous owner", () => {
  const removed = getTowerStatusUpdate(
    { placed: true, nickname: "Owner", breached: true, testing: true },
    "removed",
    true,
    "Viewer",
  );
  const next = getTowerSaveUpdate(removed, "Viewer");
  assert.deepEqual(getTowerStatuses(next), ["breached", "testing", "removed"]);
  assert.equal(next.placed, false);
  assert.equal(next.nickname, null);
  assert.equal(next.previous_nickname, "Owner");
});

test("explicit placement restores a removed defense without resetting other flags", () => {
  const next = getTowerSaveUpdate(
    { removed: true, breached: true, testing: true, previous_nickname: "Owner" },
    "New owner",
    { placeAgain: true },
  );
  assert.deepEqual(getTowerStatuses(next), ["placed", "breached", "testing"]);
  assert.equal(next.removed, false);
  assert.equal(next.nickname, "New owner");
  assert.equal(next.previous_nickname, "Owner");
});

test("status toggles alone do not mark an empty tower as placed", () => {
  assert.equal(getTowerStatusUpdate(undefined, "testing", true, "Viewer").placed, false);
  assert.equal(getTowerSaveUpdate(undefined, "Viewer").placed, true);
  assert.equal(getTowerStatusUpdate({ placed: true }, "removed", true, "Viewer").placed, false);
});

test("do not attack can be enabled and removed independently", () => {
  const next = getTowerStatusUpdate({ testing: true }, "do_not_attack", true, "");
  assert.deepEqual(getTowerStatuses(next), ["testing", "do_not_attack"]);
  assert.equal(next.placed, false);
  const cleared = getTowerStatusUpdate(next, "do_not_attack", false, "");
  assert.deepEqual(getTowerStatuses(cleared), ["testing"]);
});

test("saving and changing other statuses preserves do not attack", () => {
  const existing = { do_not_attack: true, breached: true };
  assert.equal(getTowerSaveUpdate(existing, "Owner").do_not_attack, true);
  const next = getTowerStatusUpdate(existing, "destroyed", true, "Owner");
  assert.deepEqual(getTowerStatuses(next), ["destroyed", "do_not_attack"]);
});

test("an inactive copy keeps its local damage and removal when another copy is active", () => {
  const flags = getTowerCardStatusFlags(
    { removed: true, destroyed: true, do_not_attack: true },
    true,
  );
  assert.deepEqual(getTowerStatuses(flags), ["destroyed", "removed", "do_not_attack"]);
  assert.equal(flags.placed, false);
});

test("without active copies the card keeps local damage but has no placed tag", () => {
  const flags = getTowerCardStatusFlags({ placed: true, destroyed: true }, false);
  assert.deepEqual(getTowerStatuses(flags), ["destroyed"]);
});

test("an active copy retains its own testing and breached markers", () => {
  const flags = getTowerCardStatusFlags({ placed: true, breached: true, testing: true }, true);
  assert.deepEqual(getTowerStatuses(flags), ["placed", "breached", "testing"]);
});

for (const damage of ["breached", "destroyed"] as const) {
  test(`an unplaced copy keeps ${damage} after a status toggle and board refetch`, () => {
    const towerIds = ["1.6.1", "2.6.1", "3.6.1", "4.6.1"];
    const variants = towerIds.map((tower_id) => ({ tower_id, variant: 1 }));
    const towers = [
      { tower_id: "1.6.1", placed: true, nickname: "Owner", notes: "Shared strategy" },
      { tower_id: "2.6.1", ...getTowerStatusUpdate(undefined, damage, true, "Owner") },
    ];
    const copy = towers[1];
    assert.equal(copy.placed, false);
    assert.equal(copy.nickname, null);
    const group = getTowerGroup("2.6.1", towers, variants);
    assert.deepEqual(group.placedTowerIds, ["1.6.1"]);
    assert.deepEqual(group.activeParticipants, [{ nickname: "Owner", comment: "Shared strategy" }]);

    const statuses = towerIds.map((id) => {
      const local = towers.find((tower) => tower.tower_id === id);
      const card = getTowerCardStatusFlags(local, group.placedTowerIds.length > 0);
      assert.equal(card[damage], Boolean(getTowerStatusFlags(local)[damage]), id);
      return getTowerStatuses(card);
    });
    assert.deepEqual(statuses, [["placed"], ["placed", damage], ["placed"], ["placed"]]);
    assert.deepEqual(getTowerStatuses(copy), [damage]);
  });
}

test("card projection preserves every local marker combination with and without active copies", () => {
  for (const breached of [false, true]) {
    for (const destroyed of [false, true]) {
      for (const testing of [false, true]) {
        for (const removed of [false, true]) {
          for (const do_not_attack of [false, true]) {
            const tower = { placed: false, breached, destroyed, testing, removed, do_not_attack };
            const local = getTowerStatusFlags(tower);
            for (const hasActiveCopy of [false, true]) {
              assert.deepEqual(getTowerCardStatusFlags(tower, hasActiveCopy), {
                ...local,
                placed: hasActiveCopy && !removed,
              });
            }
          }
        }
      }
    }
  }
});

test("an empty copy only inherits placement, not another copy's damage or testing", () => {
  assert.deepEqual(getTowerStatuses(getTowerCardStatusFlags(undefined, true)), ["placed"]);
  assert.deepEqual(getTowerStatuses(getTowerCardStatusFlags(undefined, false)), []);
  assert.deepEqual(
    getTowerStatuses(
      getTowerCardStatusFlags({ placed: null, breached: null, testing: null }, true),
    ),
    ["placed"],
  );
});
