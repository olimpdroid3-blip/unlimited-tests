CREATE TABLE public.player_heroes (
  player_id uuid NOT NULL REFERENCES public.battle_power(id) ON DELETE CASCADE,
  hero_id uuid NOT NULL REFERENCES public.heroes(id) ON DELETE CASCADE,
  state text NOT NULL CHECK (state IN ('unknown', 'missing', 'owned', 'A1', 'A2', 'A3', 'A4', 'A5')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, hero_id)
);

CREATE TRIGGER player_heroes_touch_updated_at BEFORE UPDATE ON public.player_heroes
  FOR EACH ROW EXECUTE FUNCTION public.tower_touch_updated_at();

-- Same shared nickname model as player_mob_levels. A missing row means unknown.
ALTER TABLE public.player_heroes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_heroes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.player_heroes TO anon, authenticated;
GRANT ALL ON public.player_heroes TO service_role;

CREATE POLICY player_heroes_read ON public.player_heroes
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY player_heroes_insert ON public.player_heroes
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY player_heroes_update ON public.player_heroes
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
