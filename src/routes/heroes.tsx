import { memo, useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { toast } from "sonner";

import { AppHeader } from "@/components/AppHeader";
import { PlayerSelectField } from "@/components/PlayerSelectField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/lib/db";
import { findPlayerIdByNickname, getNickCookie, type NicknameOption } from "@/lib/nickname";
import {
  HERO_STATES,
  fillUnknown,
  heroChanges,
  heroCounts,
  heroGroup,
  type HeroDraft,
  type HeroFilter,
  type HeroState,
} from "@/lib/player-heroes";
import { RESOURCE_BACK_LINKS } from "@/lib/resource-navigation";

export const Route = createFileRoute("/heroes")({
  validateSearch: (search: Record<string, unknown>): { playerId?: string } => ({
    playerId: typeof search.playerId === "string" ? search.playerId : undefined,
  }),
  head: () => ({ meta: [{ title: "Мої герої — NoNameClan" }] }),
  component: HeroesPage,
});

async function loadGallery() {
  const { data, error } = await supabase
    .from("heroes")
    .select("id,name_en,name_ru,icon_url,gallery_name,gallery_order")
    .eq("in_gallery", true)
    .order("gallery_order")
    .order("name_ru");
  if (error) throw error;
  return data;
}

type Hero = Awaited<ReturnType<typeof loadGallery>>[number];

async function loadCollection(playerId: string): Promise<HeroDraft> {
  const { data, error } = await supabase
    .from("player_heroes")
    .select("hero_id,state")
    .eq("player_id", playerId);
  if (error) throw error;
  return Object.fromEntries(data.map(({ hero_id, state }) => [hero_id, state]));
}

function HeroesPage() {
  const { playerId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [nick, setNick] = useState<string>();
  useEffect(() => setNick(getNickCookie()), []);
  const players = useQuery({
    queryKey: ["nickname-options"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("battle_power")
        .select("id,nickname")
        .order("nickname");
      if (error) throw error;
      return data;
    },
  });
  const selectedId = playerId ?? findPlayerIdByNickname(players.data ?? [], nick ?? "");
  const selected = players.data?.find((player) => player.id === selectedId);
  const back = RESOURCE_BACK_LINKS["/heroes"];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <Toaster position="top-center" richColors />
      <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6">
        <Link to={back.to} className="rounded-lg border bg-secondary px-3 py-1.5 text-xs">
          ← {back.label}
        </Link>
        <div className="my-5 grid gap-4 sm:grid-cols-2 sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Мої герої</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Оберіть гравця, щоб переглянути або змінити його колекцію.
            </p>
          </div>
          {!!players.data?.length && (
            <PlayerSelectField
              id="hero-player"
              players={players.data}
              value={selected?.id}
              onValueChange={(nextId) => {
                if (nextId !== selected?.id) void navigate({ search: { playerId: nextId } });
              }}
            />
          )}
        </div>
        {players.isError ? (
          <button onClick={() => void players.refetch()}>
            Не вдалося завантажити гравців. Повторити
          </button>
        ) : players.isPending || nick === undefined ? (
          <p>Завантаження…</p>
        ) : selected ? (
          <Collection key={selected.id} player={selected} />
        ) : (
          <p>
            Немає потрібного ніку?{" "}
            <Link className="font-medium text-primary underline" to="/">
              Додайте його на головній сторінці
            </Link>
            .
          </p>
        )}
      </main>
    </div>
  );
}

function Collection({ player }: { player: NicknameOption }) {
  const playerId = player.id;
  const gallery = useQuery({ queryKey: ["heroes", "gallery"], queryFn: loadGallery });
  const collection = useQuery({
    queryKey: ["player-heroes", playerId],
    queryFn: () => loadCollection(playerId),
    refetchOnWindowFocus: false,
  });

  if (!gallery.data || !collection.data) {
    if (gallery.isError || collection.isError) {
      return (
        <Button
          variant="outline"
          onClick={() => {
            void gallery.refetch();
            void collection.refetch();
          }}
        >
          Помилка завантаження. Повторити
        </Button>
      );
    }
    return <p>Завантаження колекції…</p>;
  }
  if (!gallery.data.length) return <p>У базі поки немає героїв.</p>;
  return <Editor player={player} heroes={gallery.data} saved={collection.data} />;
}

const filters = { all: "Усі", owned: "Є", missing: "Немає", unknown: "Не вказано" };

function Editor({
  player,
  heroes,
  saved,
}: {
  player: NicknameOption;
  heroes: Hero[];
  saved: HeroDraft;
}) {
  const playerId = player.id;
  const client = useQueryClient();
  const [draft, setDraft] = useState<HeroDraft>({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<HeroFilter>("all");
  const [saving, setSaving] = useState(false);
  const changeHero = useCallback((id: string, state: HeroState) => {
    setDraft((current) => ({ ...current, [id]: state }));
  }, []);
  const states = { ...saved, ...draft };
  const changes = heroChanges(playerId, saved, draft);
  const dirty = changes.length > 0;
  useBlocker({
    shouldBlockFn: () =>
      saving ||
      (dirty && !window.confirm(`Відхилити незбережені зміни гравця ${player.nickname}?`)),
    enableBeforeUnload: dirty || saving,
  });

  const counts = heroCounts(
    heroes.map((h) => h.id),
    states,
  );
  const query = search.trim().toLowerCase();
  const visible = heroes.filter((hero) => {
    const matches = [hero.name_en, hero.name_ru, hero.gallery_name].some((name) =>
      name?.toLowerCase().includes(query),
    );
    return matches && (filter === "all" || heroGroup(states[hero.id] ?? "unknown") === filter);
  });
  const unknown = visible.filter((h) => (states[h.id] ?? "unknown") === "unknown").map((h) => h.id);

  function fill(value: "owned" | "missing") {
    if (
      window.confirm(
        `Позначити «${HERO_STATES[value]}» для непозначених героїв у вибірці (${unknown.length})?`,
      )
    ) {
      setDraft(fillUnknown(unknown, draft, value));
    }
  }

  async function save() {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("player_heroes")
        .upsert(changes, { onConflict: "player_id,hero_id" });
      if (error) throw error;
      client.setQueryData(["player-heroes", playerId], states);
      setDraft({});
      toast.success(`Колекцію гравця ${player.nickname} збережено`);
    } catch {
      toast.error("Не вдалося зберегти зміни. Спробуйте ще раз.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="sticky top-[89px] z-10 space-y-3 border-b bg-background py-3 sm:top-[113px]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-52 flex-1">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Пошук героя"
              className="h-10 pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ім’я героя · RU / EN"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(filters) as HeroFilter[]).map((key) => (
              <button
                key={key}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className="rounded-lg border px-2 py-2 text-xs font-medium hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:px-3"
              >
                {filters[key]} {counts[key]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>Оберіть «Є» або рівень пробудження. Усі пробуджені герої входять до «Є».</p>
        {unknown.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            Для непозначених ({unknown.length})
            <Button size="sm" variant="outline" disabled={saving} onClick={() => fill("owned")}>
              Є
            </Button>
            <Button size="sm" variant="outline" disabled={saving} onClick={() => fill("missing")}>
              Немає
            </Button>
          </div>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((hero) => (
          <HeroCard
            key={hero.id}
            hero={hero}
            state={states[hero.id] ?? "unknown"}
            disabled={saving}
            onChange={changeHero}
          />
        ))}
      </div>
      {!visible.length && (
        <p className="py-8 text-center text-muted-foreground">За цими фільтрами героїв немає.</p>
      )}
      {dirty && (
        <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background py-3">
          <span className="mr-auto max-w-full truncate text-sm" aria-live="polite">
            <strong>{player.nickname}</strong> · Змінено {changes.length}
          </span>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => {
              if (window.confirm("Скасувати всі незбережені зміни?")) setDraft({});
            }}
          >
            Скасувати
          </Button>
          <Button disabled={saving} onClick={save}>
            {saving ? "Збереження…" : "Зберегти"}
          </Button>
        </div>
      )}
    </>
  );
}

const HeroCard = memo(function HeroCard({
  hero,
  state,
  disabled,
  onChange,
}: {
  hero: Hero;
  state: HeroState;
  disabled: boolean;
  onChange: (id: string, state: HeroState) => void;
}) {
  const [broken, setBroken] = useState(false);
  const name = hero.gallery_name ?? hero.name_ru;
  const group = heroGroup(state);
  const selected =
    group === "owned"
      ? "bg-emerald-700 text-white border-emerald-700"
      : group === "missing"
        ? "bg-rose-700 text-white border-rose-700"
        : "bg-secondary text-foreground border-muted-foreground/50";
  return (
    <fieldset
      disabled={disabled}
      aria-label={name}
      className="min-w-0 rounded-2xl border bg-card p-3"
    >
      <div className="mb-3 flex items-center gap-3">
        {hero.icon_url && !broken ? (
          <img
            src={hero.icon_url}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
            className="size-14 rounded-lg object-cover object-top"
          />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-secondary font-bold">
            {name.slice(0, 2)}
          </span>
        )}
        <div>
          <h2 className="font-semibold">{name}</h2>
          <p className="text-sm text-muted-foreground">{hero.name_en}</p>
        </div>
      </div>
      <div className="grid grid-cols-15 gap-1">
        {(Object.keys(HERO_STATES) as HeroState[]).map((value) => (
          <button
            key={value}
            aria-pressed={state === value}
            onClick={() => onChange(hero.id, value)}
            className={`min-h-10 rounded-md border text-xs font-medium transition-colors ${value.startsWith("A") ? "col-span-3" : "col-span-5"} ${state === value ? selected : "hover:bg-accent"}`}
          >
            {HERO_STATES[value]}
          </button>
        ))}
      </div>
    </fieldset>
  );
});
