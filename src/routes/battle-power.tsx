import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { Calculator, Crown, ListFilter } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import {
  calculateAwakenedBattlePower,
  calculateAverageBattlePower,
  filterBattlePowerRows,
  findBattlePowerRowByNickname,
  getBattlePowerFormPresentation,
  getBattlePowerValueTone,
  sortBattlePowerRows,
  type BattlePowerFilters,
  type BattlePowerRow,
  type BattlePowerSortDirection,
  type BattlePowerSortKey,
  type BattlePowerSquad,
  type AwakeningLevel,
} from "@/lib/battle-power";
import { battlePowerRepository } from "@/lib/battle-power-ui";
import { getNickCookie } from "@/lib/nickname";
import { RESOURCE_BACK_LINKS } from "@/lib/resource-navigation";

export const Route = createFileRoute("/battle-power")({
  head: () => ({
    meta: [
      { title: "Бойова Сила — NoNameClan" },
      {
        name: "description",
        content: "Збереження бойової сили учасників гільдії NoNameClan.",
      },
      { property: "og:title", content: "Бойова Сила — NoNameClan" },
      {
        property: "og:description",
        content: "Збереження бойової сили учасників гільдії.",
      },
    ],
  }),
  component: BattlePowerPage,
});

const fmt = (v: number | null) => {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return Number(n.toFixed(1)).toString();
};

function powerColor(v: number | null): string | undefined {
  if (v === null || v === undefined || Number.isNaN(v)) return undefined;
  if (getBattlePowerValueTone(v) === "high") return "var(--battle-power-high)";
  if (v >= 145) return "#ED4848"; // червоний
  if (v >= 140) return "#F15D4D"; // світло-червоний
  if (v >= 135) return "#F5891E"; // тьмяно-жовтий
  if (v >= 130) return "#F9D017"; // жовтий
  return "#34A835"; // зелений (<130)
}

const legendItems: { color: string; label: string }[] = [
  { color: "var(--battle-power-high)", label: "≥150" },
  { color: "#ED4848", label: "145–149.9" },
  { color: "#F15D4D", label: "140–144.9" },
  { color: "#F5891E", label: "135–139.9" },
  { color: "#F9D017", label: "130–134.9" },
  { color: "#34A835", label: "<130" },
];

const sortOptions: { value: BattlePowerSortKey; label: string }[] = [
  { value: "nickname", label: "Ім’я" },
  { value: "power1", label: "БС #1" },
  { value: "power2", label: "БС #2" },
  { value: "power3", label: "БС #3" },
  { value: "power4", label: "БС #4" },
  { value: "power5", label: "БС #5" },
  { value: "average", label: "Середній БС" },
  { value: "squad", label: "Склад" },
];

const squadOptions = [
  { value: 1, label: "1-й склад" },
  { value: 2, label: "2-й склад" },
] as const;

const emptyFilters: BattlePowerFilters = {
  squad: "all",
  power1Min: "",
  power1Max: "",
  averageMin: "",
  averageMax: "",
};

const thresholdFields: { key: Exclude<keyof BattlePowerFilters, "squad">; label: string }[] = [
  { key: "power1Min", label: "Мін. БС #1" },
  { key: "power1Max", label: "Макс. БС #1" },
  { key: "averageMin", label: "Мін. середній БС" },
  { key: "averageMax", label: "Макс. середній БС" },
];

const fieldClass =
  "w-full min-w-0 rounded-lg border border-border bg-input px-3 py-2.5 text-sm outline-none focus:border-primary";

function parseSquad(value: string): BattlePowerSquad | null {
  return squadOptions.find((option) => String(option.value) === value)?.value ?? null;
}

const awakeningLevels: AwakeningLevel[] = ["A0", "A1", "A2", "A3", "A4", "A5"];
const emptyCrowns = () => [false, false, false, false, false];

function BattlePowerPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [nick, setNick] = useState("");
  const [savedNickname, setSavedNickname] = useState("");
  const [squad, setSquad] = useState<BattlePowerSquad | null>(null);
  const [powers, setPowers] = useState<string[]>(["", "", "", "", ""]);
  const [crowns, setCrowns] = useState<boolean[]>(emptyCrowns);
  const [calculatorIndex, setCalculatorIndex] = useState<number | null>(null);
  const [calculatorBase, setCalculatorBase] = useState("");
  const [awakeningLevel, setAwakeningLevel] = useState<AwakeningLevel>("A0");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<BattlePowerSortKey>("power1");
  const [sortDirection, setSortDirection] = useState<BattlePowerSortDirection>("desc");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);

  useEffect(() => {
    const cookieNickname = getNickCookie();
    setNick(cookieNickname);
    setSavedNickname(cookieNickname);
  }, []);

  const { data = [], isLoading } = useQuery({
    queryKey: ["battle_power"],
    queryFn: () => battlePowerRepository.getAll(),
  });
  const formPresentation = getBattlePowerFormPresentation(open, editingId);
  const savedBattlePowerRow = findBattlePowerRowByNickname(data, savedNickname);
  const visibleRows = useMemo(
    () => sortBattlePowerRows(filterBattlePowerRows(data, filters), sortKey, sortDirection),
    [data, filters, sortDirection, sortKey],
  );
  const hiddenCount = data.length - visibleRows.length;
  const splitIndex = Math.ceil(visibleRows.length / 2);
  const emptyMessage = data.length ? "За цими фільтрами гравців не знайдено" : "Записів поки немає";
  const calculatorResult = calculateAwakenedBattlePower(
    calculatorBase.trim() === "" ? null : Number(calculatorBase),
    awakeningLevel,
  );

  const openEdit = (r: BattlePowerRow) => {
    setNick(r.nickname);
    setSquad(r.squad);
    setPowers([
      r.power1?.toString() ?? "",
      r.power2?.toString() ?? "",
      r.power3?.toString() ?? "",
      r.power4?.toString() ?? "",
      r.power5?.toString() ?? "",
    ]);
    setCrowns([
      r.power1_crowned,
      r.power2_crowned,
      r.power3_crowned,
      r.power4_crowned,
      r.power5_crowned,
    ]);
    setEditingId(r.id);
    setOpen(true);
  };

  const openOwnForm = () => {
    const cookieNickname = getNickCookie();
    const existingRow = findBattlePowerRowByNickname(data, cookieNickname);
    setSavedNickname(cookieNickname);

    if (existingRow) {
      openEdit(existingRow);
      return;
    }

    setNick(cookieNickname);
    setSquad(null);
    setPowers(["", "", "", "", ""]);
    setCrowns(emptyCrowns());
    setEditingId(null);
    setOpen(true);
  };

  const setPower = (i: number, raw: string) => {
    const v = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
    setPowers((p) => p.map((x, idx) => (idx === i ? v : x)));
  };

  const toggleCrown = (index: number) => {
    setCrowns((current) =>
      current.map((isCrowned, crownIndex) => (crownIndex === index ? !isCrowned : isCrowned)),
    );
  };

  const openCalculator = (index: number) => {
    setCalculatorIndex(index);
    setCalculatorBase(powers[index]);
    setAwakeningLevel("A0");
  };

  const setCalculatorBaseValue = (raw: string) => {
    setCalculatorBase(raw.replace(/,/g, ".").replace(/[^0-9.]/g, ""));
  };

  const insertCalculatorResult = () => {
    if (calculatorIndex === null || calculatorResult === null) return;
    setPower(calculatorIndex, calculatorResult.toString());
    setCrowns((current) =>
      current.map((isCrowned, index) => (index === calculatorIndex ? true : isCrowned)),
    );
    setCalculatorIndex(null);
  };

  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  const closeForm = () => {
    setOpen(false);
    setEditingId(null);
    setCalculatorIndex(null);
  };

  const handleSave = async () => {
    const n = nick.trim();
    if (!n) {
      toast.error("Вкажіть нік");
      return;
    }
    setSaving(true);
    const payload = {
      nickname: n,
      squad,
      power1: num(powers[0]),
      power2: num(powers[1]),
      power3: num(powers[2]),
      power4: num(powers[3]),
      power5: num(powers[4]),
      power1_crowned: crowns[0],
      power2_crowned: crowns[1],
      power3_crowned: crowns[2],
      power4_crowned: crowns[3],
      power5_crowned: crowns[4],
    };
    if (editingId) {
      try {
        await battlePowerRepository.update(editingId, payload);
      } catch {
        setSaving(false);
        toast.error("Не вдалося оновити");
        return;
      }
      setSaving(false);
      toast.success("Оновлено");
    } else {
      try {
        await battlePowerRepository.create(payload);
      } catch {
        setSaving(false);
        toast.error("Не вдалося зберегти");
        return;
      }
      setSaving(false);
      toast.success("Збережено");
    }
    setOpen(false);
    setPowers(["", "", "", "", ""]);
    setCrowns(emptyCrowns());
    setEditingId(null);
    qc.invalidateQueries({ queryKey: ["battle_power"] });
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await battlePowerRepository.remove(deleteId);
    } catch {
      setDeleteId(null);
      toast.error("Не вдалося видалити");
      return;
    }
    setDeleteId(null);
    toast.success("Видалено");
    qc.invalidateQueries({ queryKey: ["battle_power"] });
  };

  const nicknameInput = (
    <input
      value={nick}
      onChange={(e) => setNick(e.target.value)}
      placeholder="Нік"
      aria-label="Нік"
      className={fieldClass}
    />
  );
  const powerInputs = powers.map((power, index) => (
    <div key={index} className="relative min-w-0">
      <input
        value={power}
        inputMode="decimal"
        onChange={(e) => setPower(index, e.target.value)}
        placeholder={`БС ${index + 1}`}
        aria-label={`БС ${index + 1}`}
        className="w-full min-w-0 rounded-lg border border-border bg-input py-2.5 pl-3 pr-14 text-sm outline-none focus:border-primary"
      />
      <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => openCalculator(index)}
          aria-label={`Відкрити калькулятор для БС ${index + 1}`}
          title="Калькулятор"
          className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Calculator className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => toggleCrown(index)}
          aria-label={`${crowns[index] ? "Зняти" : "Додати"} корону для БС ${index + 1}`}
          aria-pressed={crowns[index]}
          title={crowns[index] ? "Зняти корону" : "Додати корону"}
          className={`flex size-6 cursor-pointer items-center justify-center rounded transition hover:bg-accent ${
            crowns[index] ? "text-amber-500" : "text-muted-foreground"
          }`}
        >
          <Crown
            className="size-3.5"
            fill={crowns[index] ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  ));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />
      <Toaster position="top-center" />

      <main className="mx-auto w-full max-w-3xl min-[1920px]:max-w-7xl flex-1 px-3 pb-10 pt-6">
        <Link
          to={RESOURCE_BACK_LINKS["/battle-power"].to}
          className="inline-flex rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-secondary-foreground transition hover:bg-accent"
        >
          ← {RESOURCE_BACK_LINKS["/battle-power"].label}
        </Link>
        <h1 className="text-center text-xl font-bold tracking-tight sm:text-2xl">💪 Бойова Сила</h1>
        <p className="mt-1 text-center text-xs text-muted-foreground">
          Збереження бойової сили учасників
        </p>

        {!open && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              onClick={openOwnForm}
              disabled={isLoading}
              className="col-span-2 w-full cursor-pointer rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60 sm:col-span-1"
            >
              {isLoading
                ? "Завантаження…"
                : savedBattlePowerRow
                  ? "✏️ Редагувати свій БС"
                  : "➕ Додати свій БС"}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full cursor-pointer rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground transition hover:bg-accent active:scale-[0.99]">
                  ⇅ Сортування
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Сортувати за</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={sortKey}
                  onValueChange={(value) => setSortKey(value as BattlePowerSortKey)}
                >
                  {sortOptions.map((option) => (
                    <DropdownMenuRadioItem key={option.value} value={option.value}>
                      {option.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Напрямок</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={sortDirection}
                  onValueChange={(value) => setSortDirection(value as BattlePowerSortDirection)}
                >
                  <DropdownMenuRadioItem value="asc">За зростанням</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="desc">За спаданням</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="battle-power-filters"
              onClick={() => setFiltersOpen(!filtersOpen)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground transition hover:bg-accent active:scale-[0.99]"
            >
              <ListFilter className="size-4" aria-hidden="true" />
              Фільтри{hiddenCount > 0 && ` · ${visibleRows.length}/${data.length}`}
            </button>
          </div>
        )}

        {!open && filtersOpen && (
          <section
            id="battle-power-filters"
            aria-label="Фільтри гравців"
            className="mt-2 rounded-xl border border-border bg-card/60 p-3"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <label className="col-span-2 grid gap-1 text-xs font-medium sm:col-span-1">
                Склад
                <select
                  value={filters.squad ?? "unassigned"}
                  onChange={({ target: { value } }) =>
                    setFilters((current) => ({
                      ...current,
                      squad: value === "all" ? "all" : parseSquad(value),
                    }))
                  }
                  className={fieldClass}
                >
                  <option value="all">Усі гравці</option>
                  {squadOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                  <option value="unassigned">Без складу</option>
                </select>
              </label>
              {thresholdFields.map(({ key, label }) => (
                <label key={key} className="grid gap-1 text-xs font-medium">
                  {label}
                  <input
                    value={filters[key]}
                    inputMode="decimal"
                    onChange={({ target: { value } }) => {
                      if (/^\d*(?:[.,]\d*)?$/.test(value)) {
                        setFilters((current) => ({ ...current, [key]: value }));
                      }
                    }}
                    className={fieldClass}
                  />
                </label>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Показано {visibleRows.length} з {data.length}
              </span>
              <button
                type="button"
                onClick={() => setFilters(emptyFilters)}
                className="cursor-pointer rounded-lg border border-border bg-secondary px-3 py-1.5 transition hover:bg-accent"
              >
                Скинути фільтри
              </button>
            </div>
          </section>
        )}

        {formPresentation === "inline" && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card/60 p-2">
            <div className="flex min-w-max items-center gap-1.5">
              <div className="w-28">{nicknameInput}</div>
              {powerInputs.map((input, index) => (
                <div key={index} className="w-28">
                  {input}
                </div>
              ))}
              <button
                onClick={handleSave}
                disabled={saving}
                className="cursor-pointer rounded-lg bg-primary px-3 py-2.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                ✅ OK
              </button>
              <button
                onClick={closeForm}
                className="cursor-pointer rounded-lg border border-border bg-secondary px-3 py-2.5 text-xs text-secondary-foreground transition hover:bg-accent"
              >
                ❌
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-4 min-[1920px]:grid-cols-2">
          <BattlePowerTable
            rows={visibleRows}
            isLoading={isLoading}
            emptyMessage={emptyMessage}
            onEdit={openEdit}
            onDelete={setDeleteId}
            className={visibleRows.length > 1 ? "min-[1920px]:hidden" : "min-[1920px]:col-span-2"}
          />
          {visibleRows.length > 1 &&
            [visibleRows.slice(0, splitIndex), visibleRows.slice(splitIndex)].map((rows, index) => (
              <BattlePowerTable
                key={index}
                rows={rows}
                isLoading={false}
                onEdit={openEdit}
                onDelete={setDeleteId}
                className="hidden min-[1920px]:block"
              />
            ))}
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1.5 rounded-xl border border-border bg-card/60 px-3 py-3 text-[10px] sm:text-[11px]">
          {legendItems.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block size-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-muted-foreground">{item.label}</span>
            </span>
          ))}
        </div>
      </main>

      <Dialog.Root
        open={formPresentation === "dialog"}
        onOpenChange={(isOpen) => !isOpen && closeForm()}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-5 shadow-2xl data-[state=open]:animate-in data-[state=open]:zoom-in-95">
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Закрити"
                className="absolute right-3 top-3 flex size-8 cursor-pointer items-center justify-center rounded-full text-xl leading-none text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                ×
              </button>
            </Dialog.Close>
            <Dialog.Title className="text-base font-semibold">✏️ Редагування запису</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Оновіть нік, бойову силу або склад.
            </Dialog.Description>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="col-span-2 sm:col-span-3">{nicknameInput}</div>
              {powerInputs}
              <label className="grid text-xs font-medium">
                <span className="sr-only">Склад</span>
                <select
                  value={squad ?? "unassigned"}
                  onChange={(event) => setSquad(parseSquad(event.target.value))}
                  className={fieldClass}
                >
                  <option value="unassigned">Без складу</option>
                  {squadOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="cursor-pointer rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                ✅ OK
              </button>
              <button
                onClick={closeForm}
                className="cursor-pointer rounded-lg border border-border bg-secondary px-3 py-2.5 text-sm text-secondary-foreground transition hover:bg-accent"
              >
                Скасувати
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={calculatorIndex !== null}
        onOpenChange={(isOpen) => !isOpen && setCalculatorIndex(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-5 shadow-2xl data-[state=open]:animate-in data-[state=open]:zoom-in-95">
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Закрити калькулятор"
                className="absolute right-3 top-3 flex size-8 cursor-pointer items-center justify-center rounded-full text-xl leading-none text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                ×
              </button>
            </Dialog.Close>
            <Dialog.Title className="flex items-center gap-2 text-base font-semibold">
              <Calculator className="size-5" aria-hidden="true" />
              Калькулятор БС #{calculatorIndex === null ? "" : calculatorIndex + 1}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              Введіть базову БС та виберіть рівень пробуди.
            </Dialog.Description>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-sm font-medium">
                Базова БС
                <input
                  value={calculatorBase}
                  inputMode="decimal"
                  onChange={(event) => setCalculatorBaseValue(event.target.value)}
                  placeholder="Наприклад, 139.1"
                  aria-label="Базова БС"
                  className="w-full min-w-0 rounded-lg border border-border bg-input px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              </label>
              <div className="grid gap-1.5 text-sm font-medium">
                <span>Пробуда</span>
                <Select
                  value={awakeningLevel}
                  onValueChange={(value) => setAwakeningLevel(value as AwakeningLevel)}
                >
                  <SelectTrigger
                    aria-label="Рівень пробуди"
                    className="h-[42px] rounded-lg border-border bg-input px-3 py-2.5 text-sm shadow-none focus:ring-primary data-[state=open]:border-primary"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    side="bottom"
                    align="start"
                    sideOffset={6}
                    className="z-[80] rounded-xl border-border p-1 shadow-xl"
                  >
                    {awakeningLevels.map((level, index) => (
                      <SelectItem
                        key={level}
                        value={level}
                        className="cursor-pointer rounded-lg py-2.5 pl-3 pr-9 data-[state=checked]:bg-primary/10 data-[state=checked]:font-semibold data-[state=checked]:text-primary"
                      >
                        {level} — {(1.1 + index * 0.01).toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-secondary/60 px-4 py-3 text-center">
              <div className="text-xs text-muted-foreground">Результат</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {calculatorResult === null ? "—" : fmt(calculatorResult)}
              </div>
            </div>

            <button
              type="button"
              onClick={insertCalculatorResult}
              disabled={calculatorResult === null}
              className="mt-4 w-full cursor-pointer rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Підставити
            </button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-5 shadow-2xl data-[state=open]:animate-in data-[state=open]:zoom-in-95">
            <Dialog.Title className="text-base font-semibold">Видалити запис?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted-foreground">
              Запис буде видалено.
            </Dialog.Description>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                onClick={handleDelete}
                className="cursor-pointer rounded-lg bg-destructive px-3 py-2.5 text-sm font-semibold text-destructive-foreground transition hover:opacity-90"
              >
                🗑 Видалити
              </button>
              <button
                onClick={() => setDeleteId(null)}
                className="cursor-pointer rounded-lg border border-border bg-secondary px-3 py-2.5 text-sm text-secondary-foreground transition hover:bg-accent"
              >
                Скасувати
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function BattlePowerTable({
  rows,
  isLoading,
  emptyMessage,
  onEdit,
  onDelete,
  className,
}: {
  rows: BattlePowerRow[];
  isLoading: boolean;
  emptyMessage?: string;
  onEdit: (r: BattlePowerRow) => void;
  onDelete: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-card/60 ${className ?? ""}`}
    >
      <table className="w-full table-fixed border-collapse text-[10px] min-[360px]:text-[11px] sm:text-base">
        <colgroup>
          <col className="w-[30%]" />
          <col span={5} />
          <col className="w-[11.6667%] sm:w-24" />
        </colgroup>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="px-1 py-2 text-left font-semibold sm:px-2">Гравець</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">БС #1</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">БС #2</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">БС #3</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">БС #4</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">БС #5</th>
            <th className="px-0.5 py-2 text-center font-semibold sm:px-1">
              <span className="sm:hidden">Сер.</span>
              <span className="hidden sm:inline">Середній БС</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={7} className="p-4 text-center text-xs text-muted-foreground">
                Завантаження…
              </td>
            </tr>
          )}
          {!isLoading && rows.length === 0 && emptyMessage && (
            <tr>
              <td colSpan={7} className="p-4 text-center text-xs text-muted-foreground">
                {emptyMessage}
              </td>
            </tr>
          )}
          {rows.map((r) => {
            const averagePower = calculateAverageBattlePower(r);
            const displayedPowers = [
              r.power1,
              r.power2,
              r.power3,
              r.power4,
              r.power5,
              averagePower,
            ];
            const displayedCrowns = [
              r.power1_crowned,
              r.power2_crowned,
              r.power3_crowned,
              r.power4_crowned,
              r.power5_crowned,
              false,
            ];

            return (
              <tr key={r.id} className="border-b border-border/50 last:border-0">
                <td className="px-1 py-2 sm:px-2">
                  <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
                    <span className="min-w-0 flex-1 truncate font-bold" title={r.nickname}>
                      {r.nickname}
                    </span>
                    <button
                      onClick={() => onEdit(r)}
                      aria-label={`Редагувати ${r.nickname}`}
                      className="shrink-0 cursor-pointer rounded-md px-0.5 py-1 text-[10px] font-medium text-muted-foreground transition hover:bg-primary/10 hover:text-primary sm:px-1 sm:text-[11px]"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => onDelete(r.id)}
                      aria-label={`Видалити ${r.nickname}`}
                      className="shrink-0 cursor-pointer rounded-md px-0.5 py-1 text-[10px] font-medium text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive sm:px-1 sm:text-[11px]"
                    >
                      🗑️
                    </button>
                  </div>
                </td>
                {displayedPowers.map((power, index) => (
                  <td key={index} className="px-0.5 py-2 text-center sm:px-1">
                    <div className="flex flex-col items-center justify-end leading-none">
                      <span className="flex h-3 items-center sm:h-3.5">
                        {displayedCrowns[index] && (
                          <Crown
                            className="size-3 text-amber-500 sm:size-3.5"
                            fill="currentColor"
                            aria-label="Значення з пробудою"
                          />
                        )}
                      </span>
                      <span
                        className="mt-0.5 font-mono font-semibold tabular-nums"
                        style={power == null ? undefined : { color: powerColor(power) }}
                      >
                        {fmt(power)}
                      </span>
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
