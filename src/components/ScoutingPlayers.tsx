import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Users } from "lucide-react";
import { awakeningLabel, type ScoutingHero } from "@/lib/awakening";
import { loadGallery, loadHeroPlayers, loadScoutingEntries } from "@/lib/player-heroes-ui";
import { matchScoutingPlayers, resolveScoutingHeroes } from "@/lib/scouting-players";

type Props = { heroes: ScoutingHero[] };

export function ScoutingPlayers({ heroes }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3 border-t pt-2 text-xs">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-10 w-full items-center gap-2 rounded-lg bg-secondary px-3 font-medium text-secondary-foreground hover:bg-accent"
      >
        <Users aria-hidden className="size-4" />
        {open ? "Сховати підбір" : "Підібрати"}
        <ChevronDown aria-hidden className={`ml-auto size-4 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <PlayerMatches heroes={heroes} />}
    </div>
  );
}

function PlayerMatches({ heroes }: Props) {
  const [choice, setChoice] = useState("team");
  const [exactOnly, setExactOnly] = useState(false);
  const gallery = useQuery({
    queryKey: ["heroes", "gallery"],
    queryFn: loadGallery,
    staleTime: 60_000,
  });
  const players = useQuery({
    queryKey: ["nickname-options"],
    queryFn: loadHeroPlayers,
    staleTime: 60_000,
  });
  const slots = resolveScoutingHeroes(heroes, gallery.data ?? []);
  const ids = [...new Set(slots.flatMap((slot) => (slot.id ? [slot.id] : [])))].sort();
  const entries = useQuery({
    queryKey: ["scouting-players", ids],
    queryFn: () => loadScoutingEntries(ids),
    enabled: ids.length > 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  if (gallery.isError || players.isError || entries.isError) {
    return (
      <p className="pt-3 text-destructive" role="alert">
        Не вдалося завантажити колекції.{" "}
        <button
          type="button"
          className="underline"
          onClick={() => {
            if (gallery.isError) void gallery.refetch();
            if (players.isError) void players.refetch();
            if (entries.isError) void entries.refetch();
          }}
        >
          Повторити
        </button>
      </p>
    );
  }
  if (!gallery.data || !players.data || (ids.length > 0 && (!entries.data || entries.isFetching))) {
    return (
      <p role="status" className="pt-3 text-muted-foreground">
        Звіряємо колекції…
      </p>
    );
  }

  const team = choice === "team";
  const selected = team ? slots : [slots[Number(choice)]];
  const { complete, unresolved, knownLevels, matches, exact } = matchScoutingPlayers(
    selected,
    entries.data ?? [],
    players.data,
  );
  const showExact = exactOnly && knownLevels;
  const visible = showExact ? exact : matches;

  return (
    <div className="mt-3 space-y-2">
      <select
        className="min-h-10 w-full rounded-lg border bg-background px-2 text-sm"
        aria-label="Склад або герой для порівняння"
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
      >
        <option value="team">Весь склад · 5 героїв</option>
        {slots.map((slot, i) => (
          <option value={i} key={i}>
            {i + 1}. {slot.name || "Невідомий герой"} · {awakeningLabel(slot.awakening)}
          </option>
        ))}
      </select>
      {!complete ? (
        <p className="text-muted-foreground" role="status">
          {unresolved.length
            ? `Не вдалося визначити: ${unresolved.map((slot) => slot.name || "невідомий герой").join(", ")}.`
            : "У складі повторюється герой."}
          {team && " Виберіть окремого героя для порівняння."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1">
            <button
              type="button"
              aria-pressed={!showExact}
              onClick={() => setExactOnly(false)}
              className="min-h-9 rounded-md px-1 font-medium aria-pressed:bg-background aria-pressed:shadow-sm"
            >
              {team ? "Усі герої" : "Є герой"} · {matches.length}
            </button>
            <button
              type="button"
              disabled={!knownLevels}
              aria-pressed={showExact}
              onClick={() => setExactOnly(true)}
              className="min-h-9 rounded-md px-1 font-medium aria-pressed:bg-background aria-pressed:shadow-sm disabled:opacity-50"
            >
              Точні пробуди {knownLevels && `· ${exact.length}`}
            </button>
          </div>
          <p className="text-muted-foreground">
            {!knownLevels
              ? "У розвідці невідомий рівень пробудження. Показано всіх, хто має потрібних героїв."
              : showExact
                ? "Збігаються всі вибрані рівні пробудження."
                : "Будь-який рівень пробудження. «Є» рахується як A0."}
          </p>
          {!visible.length ? (
            <p role="status">У заповнених колекціях збігів немає.</p>
          ) : (
            <ul className="max-h-56 divide-y overflow-y-auto">
              {visible.map((player) => (
                <li key={player.id}>
                  <Link
                    to="/heroes"
                    search={{ playerId: player.id }}
                    className="flex min-h-10 flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2 hover:text-primary"
                  >
                    <span className="font-medium underline underline-offset-2 [overflow-wrap:anywhere]">
                      {player.nickname}
                    </span>
                    <span className="flex gap-1 font-mono">
                      {player.levels.map((level, i) => (
                        <span
                          key={i}
                          title={selected[i].name}
                          aria-label={`${selected[i].name} A${level}`}
                          className={`rounded px-1 py-0.5 ${selected[i].awakening === level ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : "bg-secondary"}`}
                        >
                          A{level}
                        </span>
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
