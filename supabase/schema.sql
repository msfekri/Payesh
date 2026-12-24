-- =============================================================================
-- Payesh (پایش) — Complete Supabase PostgreSQL Schema & Security Rules
-- Repeatable / idempotent SQL script. Run once in Supabase SQL Editor.
-- Includes explicit GRANTs required for newer Supabase projects (2026+)
-- and DROP POLICY IF EXISTS before every CREATE POLICY.
-- =============================================================================

-- Required extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES (username, display_name, last module, theme)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  username text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  last_module text NOT NULL DEFAULT 'payesh' CHECK (last_module IN ('payesh', 'finance')),
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Normalize usernames to lowercase ASCII on insert/update
CREATE OR REPLACE FUNCTION public.handle_profile_username()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.username := lower(trim(NEW.username));
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_username ON public.profiles;
CREATE TRIGGER trg_profiles_username
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_profile_username();

-- -----------------------------------------------------------------------------
-- 2. PAYESH CORE DATA (single-record syncable JSON snapshot per user
--    + granular day_plans & tasks for fast incremental updates)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payesh_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  categories jsonb NOT NULL DEFAULT '[]'::jsonb,
  work_domains jsonb NOT NULL DEFAULT '[]'::jsonb,
  domain_wrappers jsonb NOT NULL DEFAULT '[]'::jsonb,
  weekly_routines jsonb NOT NULL DEFAULT '[]'::jsonb,
  saved_filters jsonb NOT NULL DEFAULT '[]'::jsonb,
  annual_projects jsonb NOT NULL DEFAULT '[]'::jsonb,
  annual_start_date text,
  selected_year int NOT NULL DEFAULT 1405,
  is_effective_time_mode boolean NOT NULL DEFAULT false,
  planner_color_mode text NOT NULL DEFAULT 'category',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.day_plans (
  date text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS public.segments (
  id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

-- -----------------------------------------------------------------------------
-- 3. FINANCE MODULE & SHARED WALLETS (matches user's Google Sheet structure)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_shared boolean NOT NULL DEFAULT false,
  currency_unit text NOT NULL DEFAULT 'toman' CHECK (currency_unit IN ('toman', 'thousand_toman')),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_members (
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (wallet_id, user_id)
);

-- Security-definer helper to avoid RLS recursion on wallet_members
CREATE OR REPLACE FUNCTION public.is_wallet_member(p_wallet_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.wallet_members
    WHERE wallet_id = p_wallet_id AND user_id = auth.uid()
  );
$$;

-- Safe RPC to invite a member to a wallet by username (only owner/member can invite)
CREATE OR REPLACE FUNCTION public.add_wallet_member_by_username(p_wallet_id uuid, p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target_id uuid;
  v_display text;
  v_uname text;
BEGIN
  IF NOT public.is_wallet_member(p_wallet_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'شما عضو این کیف پول نیستید.');
  END IF;

  SELECT id, display_name, username
    INTO v_target_id, v_display, v_uname
  FROM public.profiles
  WHERE lower(username) = lower(trim(p_username))
  LIMIT 1;

  IF v_target_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'کاربری با این یوزرنیم پیدا نشد.');
  END IF;

  INSERT INTO public.wallet_members (wallet_id, user_id, role)
  VALUES (p_wallet_id, v_target_id, 'member')
  ON CONFLICT (wallet_id, user_id) DO NOTHING;

  UPDATE public.wallets SET is_shared = true WHERE id = p_wallet_id;

  RETURN jsonb_build_object('ok', true, 'user_id', v_target_id, 'username', v_uname, 'display_name', v_display);
END;
$$;

-- Lookup profile summary by username (used for sharing weekly reports)
CREATE OR REPLACE FUNCTION public.find_profile_by_username(p_username text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object('id', id, 'username', username, 'display_name', display_name)
  FROM public.profiles
  WHERE lower(username) = lower(trim(p_username))
  LIMIT 1;
$$;

CREATE TABLE IF NOT EXISTS public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#6366F1',
  annual_budget numeric(14, 2) NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount numeric(14, 2) NOT NULL DEFAULT 0,
  priority int NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  priority_group text NOT NULL DEFAULT 'normal' CHECK (priority_group IN ('essential', 'normal', 'extra')),
  category_id uuid REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  category_name text NOT NULL DEFAULT '',
  person_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_name text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  jalali_year int NOT NULL,
  jalali_month int NOT NULL,
  jalali_date_str text NOT NULL,
  jalali_time_str text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_wallet_month ON public.expenses(wallet_id, jalali_year, jalali_month);

CREATE TABLE IF NOT EXISTS public.monthly_rates (
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  jalali_year int NOT NULL,
  jalali_month int NOT NULL,
  dollar_rate numeric(14, 2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (wallet_id, jalali_year, jalali_month)
);

CREATE TABLE IF NOT EXISTS public.budget_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  name text NOT NULL,
  segment_type text NOT NULL DEFAULT 'special' CHECK (segment_type IN ('annual', 'special')),
  allocated_amount numeric(14, 2) NOT NULL DEFAULT 0,
  spent_override numeric(14, 2),
  category_id uuid REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  jalali_year int NOT NULL DEFAULT 1405,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 4. SHARED WEEKLY REPORTS (share Payesh weekly output by username)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shared_weekly_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_username text NOT NULL DEFAULT '',
  owner_display_name text NOT NULL DEFAULT '',
  shared_with_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_with_username text NOT NULL DEFAULT '',
  week_label text NOT NULL,
  week_number int NOT NULL DEFAULT 1,
  jalali_year int NOT NULL DEFAULT 1405,
  start_date text NOT NULL,
  end_date text NOT NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shared_reports_target ON public.shared_weekly_reports(shared_with_user_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. ENABLE RLS ON ALL PUBLIC TABLES (Never touch storage.objects!)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payesh_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.day_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_weekly_reports ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 6. POLICIES (Idempotent: DROP POLICY IF EXISTS before CREATE POLICY)
-- -----------------------------------------------------------------------------

-- profiles
DROP POLICY IF EXISTS "profiles_select_own_or_shared" ON public.profiles;
CREATE POLICY "profiles_select_own_or_shared" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.wallet_members wm1
      JOIN public.wallet_members wm2 ON wm1.wallet_id = wm2.wallet_id
      WHERE wm1.user_id = auth.uid() AND wm2.user_id = profiles.id
    )
    OR EXISTS (
      SELECT 1 FROM public.shared_weekly_reports sr
      WHERE (sr.owner_id = auth.uid() AND sr.shared_with_user_id = profiles.id)
         OR (sr.shared_with_user_id = auth.uid() AND sr.owner_id = profiles.id)
    )
  );

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- payesh_settings
DROP POLICY IF EXISTS "payesh_settings_all_own" ON public.payesh_settings;
CREATE POLICY "payesh_settings_all_own" ON public.payesh_settings
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- tasks
DROP POLICY IF EXISTS "tasks_all_own" ON public.tasks;
CREATE POLICY "tasks_all_own" ON public.tasks
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- day_plans
DROP POLICY IF EXISTS "day_plans_all_own" ON public.day_plans;
CREATE POLICY "day_plans_all_own" ON public.day_plans
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- segments
DROP POLICY IF EXISTS "segments_all_own" ON public.segments;
CREATE POLICY "segments_all_own" ON public.segments
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- wallets
DROP POLICY IF EXISTS "wallets_select_member" ON public.wallets;
CREATE POLICY "wallets_select_member" ON public.wallets
  FOR SELECT TO authenticated USING (created_by = auth.uid() OR public.is_wallet_member(id));

DROP POLICY IF EXISTS "wallets_insert_own" ON public.wallets;
CREATE POLICY "wallets_insert_own" ON public.wallets
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "wallets_update_member" ON public.wallets;
CREATE POLICY "wallets_update_member" ON public.wallets
  FOR UPDATE TO authenticated USING (public.is_wallet_member(id)) WITH CHECK (public.is_wallet_member(id));

DROP POLICY IF EXISTS "wallets_delete_owner" ON public.wallets;
CREATE POLICY "wallets_delete_owner" ON public.wallets
  FOR DELETE TO authenticated USING (created_by = auth.uid());

-- wallet_members
DROP POLICY IF EXISTS "wallet_members_select_member" ON public.wallet_members;
CREATE POLICY "wallet_members_select_member" ON public.wallet_members
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_wallet_member(wallet_id));

DROP POLICY IF EXISTS "wallet_members_insert_creator" ON public.wallet_members;
CREATE POLICY "wallet_members_insert_creator" ON public.wallet_members
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.wallets w WHERE w.id = wallet_id AND w.created_by = auth.uid())
  );

DROP POLICY IF EXISTS "wallet_members_delete_self_or_owner" ON public.wallet_members;
CREATE POLICY "wallet_members_delete_self_or_owner" ON public.wallet_members
  FOR DELETE TO authenticated USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.wallets w WHERE w.id = wallet_id AND w.created_by = auth.uid())
  );

-- expense_categories
DROP POLICY IF EXISTS "expense_categories_member" ON public.expense_categories;
CREATE POLICY "expense_categories_member" ON public.expense_categories
  FOR ALL TO authenticated
  USING (public.is_wallet_member(wallet_id))
  WITH CHECK (public.is_wallet_member(wallet_id));

-- expenses
DROP POLICY IF EXISTS "expenses_member" ON public.expenses;
CREATE POLICY "expenses_member" ON public.expenses
  FOR ALL TO authenticated
  USING (public.is_wallet_member(wallet_id))
  WITH CHECK (public.is_wallet_member(wallet_id));

-- monthly_rates
DROP POLICY IF EXISTS "monthly_rates_member" ON public.monthly_rates;
CREATE POLICY "monthly_rates_member" ON public.monthly_rates
  FOR ALL TO authenticated
  USING (public.is_wallet_member(wallet_id))
  WITH CHECK (public.is_wallet_member(wallet_id));

-- budget_segments
DROP POLICY IF EXISTS "budget_segments_member" ON public.budget_segments;
CREATE POLICY "budget_segments_member" ON public.budget_segments
  FOR ALL TO authenticated
  USING (public.is_wallet_member(wallet_id))
  WITH CHECK (public.is_wallet_member(wallet_id));

-- shared_weekly_reports
DROP POLICY IF EXISTS "shared_reports_select_parties" ON public.shared_weekly_reports;
CREATE POLICY "shared_reports_select_parties" ON public.shared_weekly_reports
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR shared_with_user_id = auth.uid());

DROP POLICY IF EXISTS "shared_reports_insert_owner" ON public.shared_weekly_reports;
CREATE POLICY "shared_reports_insert_owner" ON public.shared_weekly_reports
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "shared_reports_delete_owner" ON public.shared_weekly_reports;
CREATE POLICY "shared_reports_delete_owner" ON public.shared_weekly_reports
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 7. EXPLICIT GRANTS FOR NEW SUPABASE PROJECTS (Prevents 403 errors)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payesh_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.day_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.segments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wallets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wallet_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.expense_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.monthly_rates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.budget_segments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.shared_weekly_reports TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_wallet_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_wallet_member_by_username(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_profile_by_username(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 8. SYNC v2: MONOTONIC SERVER REVISION LOG + SUPABASE REALTIME
-- -----------------------------------------------------------------------------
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

CREATE INDEX IF NOT EXISTS idx_sync_events_user_rev
  ON public.sync_events (user_id, rev);

ALTER TABLE public.sync_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sync_events_select_own" ON public.sync_events;
CREATE POLICY "sync_events_select_own" ON public.sync_events
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "sync_events_insert_own" ON public.sync_events;
CREATE POLICY "sync_events_insert_own" ON public.sync_events
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "sync_events_delete_own" ON public.sync_events;
CREATE POLICY "sync_events_delete_own" ON public.sync_events
  FOR DELETE TO authenticated USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON TABLE public.sync_events TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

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
