import assert from "node:assert/strict";
import test from "node:test";
import {
  matchScoutingPlayers,
  resolveScoutingHeroes,
  type CollectionEntry,
} from "./scouting-players.ts";

const names = ["Gul'Drak", "Count Dracula", "Ghan", "Silas", "Volka"];
const catalog = names.map((name_en, i) => ({
  id: String(i),
  name_en,
  name_ru: ["Гул'драк", "Граф Дракула", "Ган", "Сайлас", "Волка"][i],
  gallery_name: i === 3 ? "Сайлас из галереи" : null,
}));
const report = [" ГУЛ’ДРАК ", "Count   Dracula", "Ган", "сайлас из галереи", "VOLKA"].map(
  (name, i) => ({ name, awakening: i, bp: null }),
);
const slots = resolveScoutingHeroes(report, catalog);
const players = ["same", "higher", "lower", "partial", "unknown", "missing"].map((id) => ({
  id,
  nickname: id,
}));
const roster: CollectionEntry[] = players.flatMap(({ id }) =>
  (["owned", "A1", "A2", "A3", "A4"] as const).map((state, i) => ({
    player_id: id,
    hero_id: String(i),
    state,
  })),
);

test("full team needs five heroes belonging to one player, exact levels include owned as A0", () => {
  const entries = roster
    .filter((row) => !(row.player_id === "partial" && row.hero_id === "2"))
    .reverse();
  for (const row of entries) {
    if (row.hero_id !== "3") continue;
    if (row.player_id === "higher") row.state = "A5";
    if (row.player_id === "lower") row.state = "A1";
    if (row.player_id === "unknown") row.state = "unknown";
    if (row.player_id === "missing") row.state = "missing";
  }
  const result = matchScoutingPlayers(slots, entries, players);
  assert.deepEqual(
    result.matches.map((p) => p.id),
    ["same", "higher", "lower"],
  );
  assert.deepEqual(
    result.exact.map((p) => p.id),
    ["same"],
  );
  assert.deepEqual(result.exact[0].levels, [0, 1, 2, 3, 4]);
  assert.equal(matchScoutingPlayers([slots[0]], entries, players).exact.length, 6);
});

test("unknown or invalid scouting levels allow ownership lookup but never an exact match", () => {
  for (const awakening of [null, -1, 6, 1.5]) {
    const result = matchScoutingPlayers([{ ...slots[0], awakening }], roster, players);
    assert.equal(result.knownLevels, false);
    assert.equal(result.matches.length, players.length);
    assert.equal(result.exact.length, 0);
  }
});

test("missing, ambiguous and repeated slots never silently shrink a lineup", () => {
  const ambiguous = resolveScoutingHeroes(report, [...catalog, { ...catalog[1], id: "extra" }]);
  assert.equal(ambiguous[1].id, null);
  for (const team of [
    ambiguous,
    resolveScoutingHeroes(report.slice(1), catalog),
    resolveScoutingHeroes([{ ...report[0], name: "???" }, ...report.slice(1)], catalog),
    [slots[1], ...slots.slice(1)],
    [],
  ]) {
    const result = matchScoutingPlayers(team, roster, players);
    assert.equal(result.complete, false);
    assert.equal(result.matches.length, 0);
  }
});
