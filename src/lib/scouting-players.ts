import type { ScoutingHero } from "./awakening.ts";
import type { NicknameOption } from "./nickname.ts";
import { heroGroup, type HeroState } from "./player-heroes.ts";

type CatalogHero = {
  id: string;
  name_en: string;
  name_ru: string;
  gallery_name: string | null;
};
export type CollectionEntry = { player_id: string; hero_id: string; state: HeroState };

function nameKey(name: string) {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function resolveScoutingHeroes(heroes: ScoutingHero[], catalog: CatalogHero[]) {
  // Conflicting aliases must not assign another hero's ownership to this slot.
  const aliases = new Map<string, string | null>();
  for (const hero of catalog) {
    for (const name of [hero.gallery_name, hero.name_en, hero.name_ru]) {
      if (!name) continue;
      const key = nameKey(name);
      if (!key) continue;
      aliases.set(key, aliases.has(key) && aliases.get(key) !== hero.id ? null : hero.id);
    }
  }
  return Array.from({ length: 5 }, (_, index) => {
    const hero = heroes[index];
    const name = hero?.name?.trim() || "";
    return { name, id: aliases.get(nameKey(name)) ?? null, awakening: hero?.awakening ?? null };
  });
}

type Slot = ReturnType<typeof resolveScoutingHeroes>[number];

export function matchScoutingPlayers(
  slots: Slot[],
  entries: CollectionEntry[],
  players: NicknameOption[],
) {
  const owned = new Map<string, Map<string, number>>();
  for (const row of entries) {
    if (heroGroup(row.state) !== "owned") continue;
    const levels = owned.get(row.player_id) ?? new Map<string, number>();
    levels.set(row.hero_id, row.state === "owned" ? 0 : Number(row.state.slice(1)));
    owned.set(row.player_id, levels);
  }

  const unresolved = slots.filter((slot) => !slot.id);
  const ids = slots.flatMap((slot) => (slot.id ? [slot.id] : []));
  const complete =
    ids.length > 0 && ids.length === slots.length && new Set(ids).size === ids.length;
  const knownLevels = slots.every(
    ({ awakening }) =>
      awakening !== null && Number.isInteger(awakening) && awakening >= 0 && awakening <= 5,
  );
  const matches = complete
    ? players.flatMap((player) => {
        const collection = owned.get(player.id);
        if (!collection) return [];
        const levels = ids.flatMap((id) => (collection.has(id) ? [collection.get(id)!] : []));
        if (levels.length !== slots.length) return [];
        const exact = knownLevels && levels.every((level, i) => level === slots[i].awakening);
        return [{ ...player, levels, exact }];
      })
    : [];
  return {
    unresolved,
    complete,
    knownLevels,
    matches,
    exact: matches.filter((player) => player.exact),
  };
}
