export const HERO_STATES = {
  unknown: "Не вказано",
  missing: "Немає",
  owned: "Є",
  A1: "A1",
  A2: "A2",
  A3: "A3",
  A4: "A4",
  A5: "A5",
} as const;

export type HeroState = keyof typeof HERO_STATES;
export type HeroDraft = Record<string, HeroState>;
export type HeroFilter = "all" | "unknown" | "missing" | "owned";

export function heroGroup(state: HeroState): Exclude<HeroFilter, "all"> {
  return state === "missing" || state === "unknown" ? state : "owned";
}

export function heroCounts(ids: string[], states: HeroDraft) {
  const counts = { all: ids.length, unknown: 0, owned: 0, missing: 0 };
  for (const id of ids) counts[heroGroup(states[id] ?? "unknown")]++;
  return counts;
}

export function heroChanges(playerId: string, saved: HeroDraft, draft: HeroDraft) {
  return Object.entries(draft)
    .filter(([id, state]) => state !== (saved[id] ?? "unknown"))
    .map(([hero_id, state]) => ({ player_id: playerId, hero_id, state }));
}

export function fillUnknown(
  ids: string[],
  states: HeroDraft,
  value: "owned" | "missing",
): HeroDraft {
  const changes = ids.filter((id) => (states[id] ?? "unknown") === "unknown");
  return { ...states, ...Object.fromEntries(changes.map((id) => [id, value])) };
}
