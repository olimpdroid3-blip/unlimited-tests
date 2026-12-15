import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HERO_STATES } from "./player-heroes.ts";

function migration(file: string) {
  return readFileSync(new URL(`../../supabase/migrations/${file}.sql`, import.meta.url), "utf8");
}

test("the December gallery has 301 ordered, bilingual cards with unique English keys", () => {
  const sql = migration("20261215090100_hero_gallery");
  const cards = [...sql.matchAll(/\((\d+), '((?:''|[^'])+)', '((?:''|[^'])+)'\)/g)];
  assert.equal(cards.length, 301);
  assert.equal(new Set(cards.map(([, , en]) => en.toLowerCase())).size, cards.length);
  cards.forEach(([, order, en, ru], index) => {
    assert.equal(Number(order), index + 1);
    assert.match(en, /[a-z]/i);
    assert.match(ru, /[а-яё]/i);
  });
  assert.deepEqual(
    cards.filter(([, , en]) => en.startsWith("Clavicus")).map(([, , , ru]) => ru),
    ["Клавикус 5★", "Клавикус 4★", "Клавикус 3★"],
  );
});

test("database allows the same eight choices as the editor for each player and hero", () => {
  const sql = migration("20261215090000_player_heroes");
  assert.match(sql, /PRIMARY KEY \(player_id, hero_id\)/);
  const choices = sql.match(/CHECK \(state IN \(([^)]+)\)/)?.[1];
  assert.deepEqual(choices?.replaceAll("'", "").split(", "), Object.keys(HERO_STATES));
});
