import assert from "node:assert/strict";
import test from "node:test";

import {
  isPlacedTowerVisibleInList,
  renderTowerLine,
  renderTowerListText,
  type TowerOrigin,
} from "./tower-origin.ts";

const telegramOrigin: TowerOrigin = {
  tower_id: "3.6.1",
  source: "telegram",
  telegram_message_id: 42,
  telegram_message_link: "https://t.me/c/3978316922/8/42",
  site_url: null,
  created_at: "2026-09-11T00:00:00.000Z",
};

test("the whole Telegram tower row is linked without an extra icon", () => {
  assert.equal(
    renderTowerLine("3.6.1", "DrDOOM", [telegramOrigin]),
    '<a href="https://t.me/c/3978316922/8/42">🏰 Вежа 3.6.1 — DrDOOM</a>',
  );
});

test("web-created tower remains plain and has no Telegram icon", () => {
  const webOrigin: TowerOrigin = {
    ...telegramOrigin,
    source: "web",
    telegram_message_id: null,
    telegram_message_link: null,
    site_url: "https://unlimited-tests.lovable.app/towers?tower=3.6.1",
  };

  assert.equal(renderTowerLine("3.6.1", "DrDOOM", [webOrigin]), "🏰 Вежа 3.6.1 — DrDOOM");
});

test("tower list leaves one blank line between entries", () => {
  assert.equal(
    renderTowerListText(["first tower", "second tower"]),
    "🏰 <b>Вежі</b>\n\nfirst tower\n\nsecond tower",
  );
});

test("active tower is visible in the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: false,
      destroyed: false,
      nickname: "Zakhard",
    }),
    true,
  );
});

test("destroyed tower is excluded from the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: false,
      destroyed: true,
      nickname: "Zakhard",
    }),
    false,
  );
});

test("removed tower is excluded from the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: true,
      destroyed: false,
      nickname: "Zakhard",
    }),
    false,
  );
});

test("breached tower remains visible in the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: false,
      destroyed: false,
      breached: true,
      nickname: "Zakhard",
    }),
    true,
  );
});

test("tower with only screenshot is visible in the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: false,
      destroyed: false,
      screenshot_url: "https://example.com/shot.jpg",
    }),
    true,
  );
});

test("tower without nickname and screenshot is excluded from the telegram list", () => {
  assert.equal(
    isPlacedTowerVisibleInList({
      placed: true,
      removed: false,
      destroyed: false,
      nickname: "   ",
    }),
    false,
  );
});
