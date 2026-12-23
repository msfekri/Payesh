import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as jalaali from 'jalaali-js';
import { safeAsyncStorage } from './lib/safeStorage';
import { getSupabase } from './lib/supabase';
import { enqueueFinanceOp, flushFinanceQueue, recordExpenseDeleted, getTombstones } from './lib/syncQueue';
import { useAuthStore } from './authStore';

export type PriorityGroup = 'essential' | 'normal' | 'extra';
export type CurrencyUnit = 'thousand_toman' | 'toman';

export interface WalletMember {
  walletId: string;
  userId: string;
  username: string;
  displayName: string;
  role: 'owner' | 'member';
}

export interface Wallet {
  id: string;
  name: string;
  isShared: boolean;
  currencyUnit: CurrencyUnit;
  createdBy: string;
  members: WalletMember[];
}

export interface ExpenseCategory {
  id: string;
  walletId: string;
  name: string;
  color: string;
  annualBudget: number;
  sortOrder: number;
}

export interface ExpenseItem {
  id: string;
  walletId: string;
  title: string;
  amount: number;
  priority: 1 | 2 | 3 | 4 | 5;
  priorityGroup: PriorityGroup;
  categoryId: string | null;
  categoryName: string;
  personUserId: string;
  personName: string;
  occurredAt: string; // ISO
  jalaliYear: number;
  jalaliMonth: number;
  jalaliDateStr: string; // e.g. 1404/09/07
  jalaliTimeStr: string; // e.g. 10:56:10
  note: string;
}

export interface BudgetSegment {
  id: string;
  walletId: string;
  name: string;
  segmentType: 'annual' | 'special';
  allocatedAmount: number;
  spentOverride?: number | null;
  categoryId?: string | null;
  notes: string;
  jalaliYear: number;
}

export const DEFAULT_EXPENSE_CATEGORIES: { name: string; color: string }[] = [
  { name: 'خوراک و خرید روزانه', color: '#22C55E' },
  { name: 'رستوران و کافه', color: '#F97316' },
  { name: 'حمل و نقل و بنزین', color: '#3B82F6' },
  { name: 'قبض و اینترنت', color: '#6366F1' },
  { name: 'سلامت و دارو', color: '#EF4444' },
  { name: 'خانه و کودک', color: '#A855F7' },
  { name: 'پوشاک و شخصی', color: '#EC4899' },
  { name: 'فرهنگ و تفریح', color: '#14B8A6' },
];

export const PRIORITY_GROUP_LABELS: Record<PriorityGroup, string> = {
  essential: 'بسیار ضروری‌ها',
  normal: 'نرمال‌ها',
  extra: 'اضافه‌ها',
};

export function inferPriorityGroup(priority: 1 | 2 | 3 | 4 | 5): PriorityGroup {
  if (priority <= 2) return 'essential';
  if (priority <= 3) return 'normal';
  return 'extra';
}

export function getTehranJalaliNow() {
  const tehranStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Tehran' });
  const d = new Date(tehranStr);
  const j = jalaali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const dateStr = `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
  const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  return {
    iso: new Date().toISOString(),
    jy: j.jy,
    jm: j.jm,
    jd: j.jd,
    dateStr,
    timeStr,
  };
}

const DEFAULT_LOCAL_WALLET_ID = 'local-default-wallet';

function makeLocalId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface FinanceState {
  wallets: Wallet[];
  activeWalletId: string;
  categories: ExpenseCategory[];
  expenses: ExpenseItem[];
  monthlyRates: Record<string, number>; // key: `${walletId}:${jy}-${jm}`
  budgetSegments: BudgetSegment[];
  isLoadingCloud: boolean;

  setActiveWalletId: (id: string) => void;
  loadFromCloud: () => Promise<void>;
  createWallet: (name: string, currencyUnit?: CurrencyUnit) => Promise<{ ok: boolean; error?: string; walletId?: string }>;
  inviteMemberByUsername: (walletId: string, username: string) => Promise<{ ok: boolean; error?: string; message?: string }>;

  addCategory: (walletId: string, name: string, color: string, annualBudget?: number) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Pick<ExpenseCategory, 'name' | 'color' | 'annualBudget'>>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  addExpense: (input: {
    walletId?: string;
    title: string;
    amount: number;
    priority: 1 | 2 | 3 | 4 | 5;
    priorityGroup?: PriorityGroup;
    categoryId?: string | null;
    categoryName?: string;
    note?: string;
    occurredAt?: string;
    jalaliYear?: number;
    jalaliMonth?: number;
    jalaliDateStr?: string;
    jalaliTimeStr?: string;
  }) => Promise<void>;
  updateExpense: (id: string, updates: Partial<ExpenseItem>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  setMonthlyDollarRate: (walletId: string, jy: number, jm: number, rate: number) => Promise<void>;

  addBudgetSegment: (seg: Omit<BudgetSegment, 'id'>) => Promise<void>;
  updateBudgetSegment: (id: string, updates: Partial<BudgetSegment>) => Promise<void>;
  deleteBudgetSegment: (id: string) => Promise<void>;
}

const nowJ = getTehranJalaliNow();

export const useFinanceStore = create<FinanceState>()(
  persist(
    (set, get) => ({
      wallets: [
        {
          id: DEFAULT_LOCAL_WALLET_ID,
          name: 'کیف پول شخصی (محلی)',
          isShared: false,
          currencyUnit: 'thousand_toman',
          createdBy: 'local',
          members: [],
        },
      ],
      activeWalletId: DEFAULT_LOCAL_WALLET_ID,
      categories: DEFAULT_EXPENSE_CATEGORIES.map((c, idx) => ({
        id: `local-ecat-${idx + 1}`,
        walletId: DEFAULT_LOCAL_WALLET_ID,
        name: c.name,
        color: c.color,
        annualBudget: 0,
        sortOrder: idx,
      })),
      expenses: [],
      monthlyRates: {
        [`${DEFAULT_LOCAL_WALLET_ID}:${nowJ.jy}-${nowJ.jm}`]: 0,
      },
      budgetSegments: [],
      isLoadingCloud: false,

      setActiveWalletId: (id) => set({ activeWalletId: id }),

      loadFromCloud: async () => {
        const sb = getSupabase();
        const profile = useAuthStore.getState().profile;
        if (!sb || !profile || !navigator.onLine) return;

        set({ isLoadingCloud: true });
        try {
          await flushFinanceQueue();
          let { data: walletsData, error: wErr } = await sb
            .from('wallets')
            .select('*')
            .order('created_at', { ascending: true });

          if (wErr) throw wErr;

          // First-time user: auto-create default household wallet & categories
          if (!walletsData || walletsData.length === 0) {
            const { data: newW, error: createErr } = await sb
              .from('wallets')
              .insert({
                name: 'کیف پول خانه (مشترک)',
                is_shared: false,
                currency_unit: 'thousand_toman',
                created_by: profile.id,
              })
              .select()
              .single();

            if (!createErr && newW) {
              await sb.from('wallet_members').insert({
                wallet_id: newW.id,
                user_id: profile.id,
                role: 'owner',
              });

              const catRows = DEFAULT_EXPENSE_CATEGORIES.map((c, idx) => ({
                wallet_id: newW.id,
                name: c.name,
                color: c.color,
                annual_budget: 0,
                sort_order: idx,
              }));
              await sb.from('expense_categories').insert(catRows);
              walletsData = [newW];
            }
          }

          if (!walletsData || walletsData.length === 0) return;

          const walletIds = walletsData.map((w: any) => w.id);

          const [membersRes, catsRes, expRes, ratesRes, segsRes] = await Promise.all([
            sb.from('wallet_members').select('wallet_id, user_id, role').in('wallet_id', walletIds),
            sb.from('expense_categories').select('*').in('wallet_id', walletIds).order('sort_order', { ascending: true }),
            sb.from('expenses').select('*').in('wallet_id', walletIds).order('occurred_at', { ascending: false }),
            sb.from('monthly_rates').select('*').in('wallet_id', walletIds),
            sb.from('budget_segments').select('*').in('wallet_id', walletIds).order('created_at', { ascending: true }),
          ]);

          const memberUserIds = Array.from(new Set((membersRes.data || []).map((m: any) => m.user_id)));
          let profilesMap: Record<string, { username: string; display_name: string }> = {};
          if (memberUserIds.length > 0) {
            const { data: profs } = await sb
              .from('profiles')
              .select('id, username, display_name')
              .in('id', memberUserIds);
            (profs || []).forEach((p: any) => {
              profilesMap[p.id] = { username: p.username, display_name: p.display_name || p.username };
            });
          }

          const wallets: Wallet[] = walletsData.map((w: any) => ({
            id: w.id,
            name: w.name,
            isShared: Boolean(w.is_shared),
            currencyUnit: w.currency_unit === 'toman' ? 'toman' : 'thousand_toman',
            createdBy: w.created_by,
            members: (membersRes.data || [])
              .filter((m: any) => m.wallet_id === w.id)
              .map((m: any) => ({
                walletId: m.wallet_id,
                userId: m.user_id,
                username: profilesMap[m.user_id]?.username || '',
                displayName: profilesMap[m.user_id]?.display_name || 'عضو',
                role: m.role === 'owner' ? 'owner' : 'member',
              })),
          }));

          const categories: ExpenseCategory[] = (catsRes.data || []).map((c: any) => ({
            id: c.id,
            walletId: c.wallet_id,
            name: c.name,
            color: c.color || '#6366F1',
            annualBudget: Number(c.annual_budget || 0),
            sortOrder: Number(c.sort_order || 0),
          }));

          const expenses: ExpenseItem[] = (expRes.data || []).map((e: any) => ({
            id: e.id,
            walletId: e.wallet_id,
            title: e.title,
            amount: Number(e.amount || 0),
            priority: (Math.min(5, Math.max(1, Number(e.priority || 3))) as 1 | 2 | 3 | 4 | 5),
            priorityGroup: (e.priority_group === 'essential' || e.priority_group === 'extra' ? e.priority_group : 'normal'),
            categoryId: e.category_id || null,
            categoryName: e.category_name || '',
            personUserId: e.person_user_id,
            personName: e.person_name || profilesMap[e.person_user_id]?.display_name || '',
            occurredAt: e.occurred_at,
            jalaliYear: Number(e.jalali_year),
            jalaliMonth: Number(e.jalali_month),
            jalaliDateStr: e.jalali_date_str,
            jalaliTimeStr: e.jalali_time_str || '',
            note: e.note || '',
          }));

          const monthlyRates: Record<string, number> = {};
          (ratesRes.data || []).forEach((r: any) => {
            monthlyRates[`${r.wallet_id}:${r.jalali_year}-${r.jalali_month}`] = Number(r.dollar_rate || 0);
          });

          const budgetSegments: BudgetSegment[] = (segsRes.data || []).map((s: any) => ({
            id: s.id,
            walletId: s.wallet_id,
            name: s.name,
            segmentType: s.segment_type === 'annual' ? 'annual' : 'special',
            allocatedAmount: Number(s.allocated_amount || 0),
            spentOverride: s.spent_override !== null && s.spent_override !== undefined ? Number(s.spent_override) : null,
            categoryId: s.category_id || null,
            notes: s.notes || '',
            jalaliYear: Number(s.jalali_year || nowJ.jy),
          }));

          const expTombstones = getTombstones().expenses || {};
          const cloudExpenses = expenses.filter((e) => !expTombstones[e.id]);
          const localUnsynced = get().expenses.filter(
            (e) => e.id.startsWith('exp-') && !expTombstones[e.id]
          );
          const mergedExpenses = [...localUnsynced, ...cloudExpenses];

          const currentActive = get().activeWalletId;
          const activeWalletId = wallets.some((w) => w.id === currentActive) ? currentActive : wallets[0].id;

          set({
            wallets,
            activeWalletId,
            categories,
            expenses: mergedExpenses,
            monthlyRates,
            budgetSegments,
          });
        } catch (err) {
          console.warn('loadFromCloud finance error:', err);
        } finally {
          set({ isLoadingCloud: false });
        }
      },

      createWallet: async (name, currencyUnit = 'thousand_toman') => {
        const cleanName = name.trim();
        if (!cleanName) return { ok: false, error: 'نام کیف پول نمی‌تواند خالی باشد.' };

        const sb = getSupabase();
        const profile = useAuthStore.getState().profile;

        if (sb && profile && navigator.onLine) {
          const { data: w, error } = await sb
            .from('wallets')
            .insert({
              name: cleanName,
              is_shared: false,
              currency_unit: currencyUnit,
              created_by: profile.id,
            })
            .select()
            .single();

          if (error || !w) return { ok: false, error: error?.message || 'خطا در ساخت کیف پول' };

          await sb.from('wallet_members').insert({
            wallet_id: w.id,
            user_id: profile.id,
            role: 'owner',
          });

          const catRows = DEFAULT_EXPENSE_CATEGORIES.map((c, idx) => ({
            wallet_id: w.id,
            name: c.name,
            color: c.color,
            annual_budget: 0,
            sort_order: idx,
          }));
          const { data: cats } = await sb.from('expense_categories').insert(catRows).select();

          const newWallet: Wallet = {
            id: w.id,
            name: w.name,
            isShared: false,
            currencyUnit,
            createdBy: profile.id,
            members: [
              {
                walletId: w.id,
                userId: profile.id,
                username: profile.username,
                displayName: profile.display_name,
                role: 'owner',
              },
            ],
          };

          const mappedCats: ExpenseCategory[] = (cats || []).map((c: any) => ({
            id: c.id,
            walletId: c.wallet_id,
            name: c.name,
            color: c.color,
            annualBudget: Number(c.annual_budget || 0),
            sortOrder: Number(c.sort_order || 0),
          }));

          set((state) => ({
            wallets: [...state.wallets, newWallet],
            categories: [...state.categories, ...mappedCats],
            activeWalletId: w.id,
          }));

          return { ok: true, walletId: w.id };
        }

        // Local fallback
        const id = makeLocalId('wallet');
        const newWallet: Wallet = {
          id,
          name: cleanName,
          isShared: false,
          currencyUnit,
          createdBy: profile?.id || 'local',
          members: [],
        };
        const newCats = DEFAULT_EXPENSE_CATEGORIES.map((c, idx) => ({
          id: makeLocalId('ecat'),
          walletId: id,
          name: c.name,
          color: c.color,
          annualBudget: 0,
          sortOrder: idx,
        }));
        set((state) => ({
          wallets: [...state.wallets, newWallet],
          categories: [...state.categories, ...newCats],
          activeWalletId: id,
        }));
        return { ok: true, walletId: id };
      },

      inviteMemberByUsername: async (walletId, username) => {
        const sb = getSupabase();
        const profile = useAuthStore.getState().profile;
        if (!sb || !profile) {
          return { ok: false, error: 'برای اشتراک‌گذاری کیف پول ابتدا وارد حساب Supabase شوید.' };
        }
        if (!navigator.onLine) {
          return { ok: false, error: 'برای افزودن عضو باید به اینترنت متصل باشید.' };
        }

        const { data, error } = await sb.rpc('add_wallet_member_by_username', {
          p_wallet_id: walletId,
          p_username: username.trim().toLowerCase(),
        });
        if (error) return { ok: false, error: error.message };
        if (!data?.ok) return { ok: false, error: data?.error || 'کاربر پیدا نشد.' };

        await get().loadFromCloud();
        return { ok: true, message: `${data.display_name || data.username} به کیف پول اضافه شد.` };
      },

      addCategory: async (walletId, name, color, annualBudget = 0) => {
        const sb = getSupabase();
        const profile = useAuthStore.getState().profile;
        const sortOrder = get().categories.filter((c) => c.walletId === walletId).length;

        if (sb && profile && navigator.onLine && !walletId.startsWith('local-')) {
          const { data } = await sb
            .from('expense_categories')
            .insert({ wallet_id: walletId, name: name.trim(), color, annual_budget: annualBudget, sort_order: sortOrder })
            .select()
            .single();
          if (data) {
            set((state) => ({
              categories: [
                ...state.categories,
                {
                  id: data.id,
                  walletId: data.wallet_id,
                  name: data.name,
                  color: data.color,
                  annualBudget: Number(data.annual_budget || 0),
                  sortOrder: Number(data.sort_order || 0),
                },
              ],
            }));
            return;
          }
        }

        set((state) => ({
          categories: [
            ...state.categories,
            { id: makeLocalId('ecat'), walletId, name: name.trim(), color, annualBudget, sortOrder },
          ],
        }));
      },

      updateCategory: async (id, updates) => {
        set((state) => ({
          categories: state.categories.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !id.startsWith('local-')) {
          const payload: Record<string, unknown> = {};
          if (updates.name !== undefined) payload.name = updates.name;
          if (updates.color !== undefined) payload.color = updates.color;
          if (updates.annualBudget !== undefined) payload.annual_budget = updates.annualBudget;
          await sb.from('expense_categories').update(payload).eq('id', id);
        }
      },

      deleteCategory: async (id) => {
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !id.startsWith('local-')) {
          await sb.from('expense_categories').delete().eq('id', id);
        }
      },

      addExpense: async (input) => {
        const state = get();
        const profile = useAuthStore.getState().profile;
        const walletId = input.walletId || state.activeWalletId;
        const now = getTehranJalaliNow();

        let targetIso = now.iso;
        let jy = input.jalaliYear || now.jy;
        let jm = input.jalaliMonth || now.jm;
        let jDateStr = input.jalaliDateStr || now.dateStr;
        let jTimeStr = input.jalaliTimeStr || now.timeStr;

        if (input.occurredAt) {
          const dObj = new Date(input.occurredAt.length === 10 ? `${input.occurredAt}T12:00:00+03:30` : input.occurredAt);
          if (!isNaN(dObj.getTime())) {
            targetIso = dObj.toISOString();
            const gParts = new Intl.DateTimeFormat('en-CA', {
              timeZone: 'Asia/Tehran',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
            }).formatToParts(dObj);
            const gy = Number(gParts.find((p) => p.type === 'year')?.value || dObj.getFullYear());
            const gm = Number(gParts.find((p) => p.type === 'month')?.value || dObj.getMonth() + 1);
            const gd = Number(gParts.find((p) => p.type === 'day')?.value || dObj.getDate());
            const j = jalaali.toJalaali(gy, gm, gd);
            jy = input.jalaliYear || j.jy;
            jm = input.jalaliMonth || j.jm;
            jDateStr = input.jalaliDateStr || `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
          }
        }

        const cat = input.categoryId ? state.categories.find((c) => c.id === input.categoryId) : null;
        const priorityGroup = input.priorityGroup || inferPriorityGroup(input.priority);

        const item: ExpenseItem = {
          id: makeLocalId('exp'),
          walletId,
          title: input.title.trim(),
          amount: Number(input.amount) || 0,
          priority: input.priority,
          priorityGroup,
          categoryId: input.categoryId || null,
          categoryName: input.categoryName || cat?.name || '',
          personUserId: profile?.id || 'local',
          personName: profile?.display_name || profile?.username || 'من',
          occurredAt: targetIso,
          jalaliYear: jy,
          jalaliMonth: jm,
          jalaliDateStr: jDateStr,
          jalaliTimeStr: jTimeStr,
          note: (input.note || '').trim(),
        };

        // Optimistic instant update on UI
        set((s) => ({ expenses: [item, ...s.expenses] }));

        const sb = getSupabase();
        if (profile && !walletId.startsWith('local-')) {
          const payload = {
            wallet_id: item.walletId,
            title: item.title,
            amount: item.amount,
            priority: item.priority,
            priority_group: item.priorityGroup,
            category_id: item.categoryId && !item.categoryId.startsWith('local-') ? item.categoryId : null,
            category_name: item.categoryName,
            person_user_id: profile.id,
            person_name: item.personName,
            occurred_at: item.occurredAt,
            jalali_year: item.jalaliYear,
            jalali_month: item.jalaliMonth,
            jalali_date_str: item.jalaliDateStr,
            jalali_time_str: item.jalaliTimeStr,
            note: item.note,
          };

          if (sb && navigator.onLine) {
            const { data, error } = await sb.from('expenses').insert(payload).select().single();
            if (!error && data) {
              set((s) => ({
                expenses: s.expenses.map((e) => (e.id === item.id ? { ...e, id: data.id } : e)),
              }));
            } else {
              enqueueFinanceOp({ op: 'expense_upsert', localId: item.id, payload, ts: Date.now() });
            }
          } else {
            enqueueFinanceOp({ op: 'expense_upsert', localId: item.id, payload, ts: Date.now() });
          }
        }
      },

      updateExpense: async (id, updates) => {
        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !id.startsWith('exp-')) {
          const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
          if (updates.title !== undefined) payload.title = updates.title;
          if (updates.amount !== undefined) payload.amount = updates.amount;
          if (updates.priority !== undefined) payload.priority = updates.priority;
          if (updates.priorityGroup !== undefined) payload.priority_group = updates.priorityGroup;
          if (updates.categoryId !== undefined) payload.category_id = updates.categoryId;
          if (updates.categoryName !== undefined) payload.category_name = updates.categoryName;
          if (updates.note !== undefined) payload.note = updates.note;
          if (updates.jalaliDateStr !== undefined) payload.jalali_date_str = updates.jalaliDateStr;
          if (updates.jalaliYear !== undefined) payload.jalali_year = updates.jalaliYear;
          if (updates.jalaliMonth !== undefined) payload.jalali_month = updates.jalaliMonth;
          await sb.from('expenses').update(payload).eq('id', id);
        }
      },

      deleteExpense: async (id) => {
        set((state) => ({
          expenses: state.expenses.filter((e) => e.id !== id),
        }));
        const sb = getSupabase();
        if (useAuthStore.getState().profile && !id.startsWith('exp-')) {
          recordExpenseDeleted(id);
          if (sb && navigator.onLine) {
            const { error } = await sb.from('expenses').delete().eq('id', id);
            if (error) enqueueFinanceOp({ op: 'expense_delete', id, ts: Date.now() });
          } else {
            enqueueFinanceOp({ op: 'expense_delete', id, ts: Date.now() });
          }
        }
      },

      setMonthlyDollarRate: async (walletId, jy, jm, rate) => {
        const key = `${walletId}:${jy}-${jm}`;
        set((state) => ({
          monthlyRates: { ...state.monthlyRates, [key]: rate },
        }));
        const sb = getSupabase();
        if (useAuthStore.getState().profile && !walletId.startsWith('local-')) {
          if (sb && navigator.onLine) {
            const { error } = await sb
              .from('monthly_rates')
              .upsert(
                { wallet_id: walletId, jalali_year: jy, jalali_month: jm, dollar_rate: rate, updated_at: new Date().toISOString() },
                { onConflict: 'wallet_id,jalali_year,jalali_month' }
              );
            if (error) enqueueFinanceOp({ op: 'rate_upsert', walletId, jy, jm, rate, ts: Date.now() });
          } else {
            enqueueFinanceOp({ op: 'rate_upsert', walletId, jy, jm, rate, ts: Date.now() });
          }
        }
      },

      addBudgetSegment: async (seg) => {
        const tempId = makeLocalId('bseg');
        set((state) => ({
          budgetSegments: [...state.budgetSegments, { ...seg, id: tempId }],
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !seg.walletId.startsWith('local-')) {
          const { data } = await sb
            .from('budget_segments')
            .insert({
              wallet_id: seg.walletId,
              name: seg.name,
              segment_type: seg.segmentType,
              allocated_amount: seg.allocatedAmount,
              spent_override: seg.spentOverride ?? null,
              category_id: seg.categoryId || null,
              notes: seg.notes || '',
              jalali_year: seg.jalaliYear,
            })
            .select()
            .single();
          if (data) {
            set((state) => ({
              budgetSegments: state.budgetSegments.map((b) => (b.id === tempId ? { ...b, id: data.id } : b)),
            }));
          }
        }
      },

      updateBudgetSegment: async (id, updates) => {
        set((state) => ({
          budgetSegments: state.budgetSegments.map((b) => (b.id === id ? { ...b, ...updates } : b)),
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !id.startsWith('bseg-')) {
          const payload: Record<string, unknown> = {};
          if (updates.name !== undefined) payload.name = updates.name;
          if (updates.allocatedAmount !== undefined) payload.allocated_amount = updates.allocatedAmount;
          if (updates.spentOverride !== undefined) payload.spent_override = updates.spentOverride;
          if (updates.categoryId !== undefined) payload.category_id = updates.categoryId;
          if (updates.notes !== undefined) payload.notes = updates.notes;
          await sb.from('budget_segments').update(payload).eq('id', id);
        }
      },

      deleteBudgetSegment: async (id) => {
        set((state) => ({
          budgetSegments: state.budgetSegments.filter((b) => b.id !== id),
        }));
        const sb = getSupabase();
        if (sb && useAuthStore.getState().profile && navigator.onLine && !id.startsWith('bseg-')) {
          await sb.from('budget_segments').delete().eq('id', id);
        }
      },
    }),
    {
      name: 'payesh-finance-storage-v1',
      storage: createJSONStorage(() => safeAsyncStorage),
      partialize: (state) => {
        const { isLoadingCloud, ...rest } = state;
        void isLoadingCloud;
        return rest as any;
      },
    }
  )
);
