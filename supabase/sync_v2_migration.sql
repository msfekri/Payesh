-- =============================================================================
-- Payesh (پایش) — Sync v2: Monotonic Server Revision Log + Supabase Realtime
-- Idempotent migration script. Safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- 1. Append-only server revision log (replaces unreliable client clocks)
CREATE TABLE IF NOT EXISTS public.sync_events (
  rev bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text NOT NULL DEFAULT '',
  entity_type text NOT NULL CHECK (entity_type IN ('task', 'slot', 'day', 'segment', 'settings')),
  entity_id text NOT NULL,
  op text NOT NULL CHECK (op IN ('upsert', 'delete')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fast incremental cursor index: "give me everything after rev X for this user"
CREATE INDEX IF NOT EXISTS idx_sync_events_user_rev
  ON public.sync_events (user_id, rev);

-- 2. Row-Level Security (strictly isolated per user)
ALTER TABLE public.sync_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sync_events_select_own" ON public.sync_events;
CREATE POLICY "sync_events_select_own" ON public.sync_events
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "sync_events_insert_own" ON public.sync_events;
CREATE POLICY "sync_events_insert_own" ON public.sync_events
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "sync_events_delete_own" ON public.sync_events;
CREATE POLICY "sync_events_delete_own" ON public.sync_events
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Explicit grants for newer Supabase projects (2026+)
GRANT SELECT, INSERT, DELETE ON TABLE public.sync_events TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 3. Enable Supabase Realtime replication safely (idempotent)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['sync_events', 'tasks', 'day_plans', 'segments', 'payesh_settings', 'expenses']
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tbl
    ) AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- 4. Optional helper to prune very old events while keeping recent history (call manually if needed)
CREATE OR REPLACE FUNCTION public.prune_old_sync_events(p_keep_days int DEFAULT 90)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted int;
BEGIN
  DELETE FROM public.sync_events
  WHERE user_id = auth.uid()
    AND created_at < now() - make_interval(days => GREATEST(7, p_keep_days));
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.prune_old_sync_events(int) TO authenticated;
