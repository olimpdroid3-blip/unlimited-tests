import { supabase } from "@/lib/db";
import type { CollectionEntry } from "./scouting-players";

export async function loadGallery() {
  const { data, error } = await supabase
    .from("heroes")
    .select("id,name_en,name_ru,icon_url,gallery_name,gallery_order")
    .eq("in_gallery", true)
    .order("gallery_order")
    .order("name_ru");
  if (error) throw error;
  return data;
}

export async function loadHeroPlayers() {
  const { data, error } = await supabase
    .from("battle_power")
    .select("id,nickname")
    .order("nickname");
  if (error) throw error;
  return data;
}

export async function loadScoutingEntries(heroIds: string[]) {
  const rows: CollectionEntry[] = [];
  const pageSize = 500;
  while (heroIds.length) {
    const { data, error } = await supabase
      .from("player_heroes")
      .select("player_id,hero_id,state")
      .in("hero_id", heroIds)
      .order("hero_id")
      .order("player_id")
      .range(rows.length, rows.length + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}
