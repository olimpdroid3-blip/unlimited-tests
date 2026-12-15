import { createFileRoute, Link } from "@tanstack/react-router";

import { AppHeader } from "@/components/AppHeader";
import { ResourceCardGrid } from "@/components/ResourceCardGrid";
import { PLAYER_PROGRESS_SECTIONS, RESOURCE_BACK_LINKS } from "@/lib/resource-navigation";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { title: "БС, моби та герої — NoNameClan" },
      {
        name: "description",
        content: "Бойова сила, рівні мобів і герої учасників NoNameClan.",
      },
    ],
  }),
  component: PlayerProgressPage,
});

function PlayerProgressPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <AppHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-10 pt-8 sm:pt-12">
        <Link
          to={RESOURCE_BACK_LINKS["/progress"].to}
          className="inline-flex rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-secondary-foreground transition hover:bg-accent"
        >
          ← {RESOURCE_BACK_LINKS["/progress"].label}
        </Link>
        <div className="mb-8 text-center sm:mb-12">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">БС, моби та герої</h1>
          <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
            Оберіть потрібний інструмент
          </p>
        </div>

        <ResourceCardGrid sections={PLAYER_PROGRESS_SECTIONS} />
      </main>
    </div>
  );
}
