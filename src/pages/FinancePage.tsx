import React, { useMemo, useState } from 'react';
import {
  Wallet as WalletIcon,
  Plus,
  Trash2,
  Users,
  TrendingUp,
  Download,
  DollarSign,
  PieChart,
  SlidersHorizontal,
  UserPlus,
  Check,
  Tag,
  Layers,
  ChevronRight,
  ChevronLeft,
  Pencil,
  X,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import {
  useFinanceStore,
  PRIORITY_GROUP_LABELS,
  inferPriorityGroup,
  getTehranJalaliNow,
  PriorityGroup,
  ExpenseItem,
} from '../financeStore';
import { useAuthStore } from '../authStore';
import { cn, toPersianDigits } from '../lib/utils';
import { JALALI_MONTH_NAMES } from '../lib/annualWeeks';

type FinanceSubTab = 'list' | 'reports' | 'budgets' | 'wallets';

function formatMoney(amount: number, unit: 'thousand_toman' | 'toman'): string {
  const rounded = Math.round((Number(amount) || 0) * 100) / 100;
  const formatted = rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${toPersianDigits(formatted)} ${unit === 'thousand_toman' ? 'هزار ت' : 'تومان'}`;
}

export function FinancePage() {
  const {
    wallets,
    activeWalletId,
    categories,
    expenses,
    monthlyRates,
    budgetSegments,
    setActiveWalletId,
    createWallet,
    inviteMemberByUsername,
    addCategory,
    deleteCategory,
    addExpense,
    updateExpense,
    deleteExpense,
    setMonthlyDollarRate,
    addBudgetSegment,
    deleteBudgetSegment,
  } = useFinanceStore();

  const profile = useAuthStore((s) => s.profile);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  const nowJ = getTehranJalaliNow();
  const [subTab, setSubTab] = useState<FinanceSubTab>('list');
  const [selectedYear, setSelectedYear] = useState<number>(nowJ.jy);
  const [selectedMonth, setSelectedMonth] = useState<number>(nowJ.jm);

  // Quick Add Form state
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [priority, setPriority] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [priorityGroup, setPriorityGroup] = useState<PriorityGroup>('normal');
  const [categoryId, setCategoryId] = useState<string>('');
  const [note, setNote] = useState('');
  const [dateStr, setDateStr] = useState(nowJ.dateStr);

  // Edit expense modal
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);

  // Filters
  const [filterPerson, setFilterPerson] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Wallet & Invite forms
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletUnit, setNewWalletUnit] = useState<'thousand_toman' | 'toman'>('thousand_toman');
  const [inviteUsername, setInviteUsername] = useState('');
  const [walletMsg, setWalletMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Category & Budget forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#6366F1');
  const [newCatBudget, setNewCatBudget] = useState('');
  const [newSegName, setNewSegName] = useState('');
  const [newSegType, setNewSegType] = useState<'annual' | 'special'>('special');
  const [newSegAmount, setNewSegAmount] = useState('');
  const [newSegCatId, setNewSegCatId] = useState('');

  const activeWallet = wallets.find((w) => w.id === activeWalletId) || wallets[0];
  const walletCategories = useMemo(
    () => categories.filter((c) => c.walletId === activeWallet?.id),
    [categories, activeWallet]
  );

  const monthExpenses = useMemo(() => {
    return expenses.filter(
      (e) =>
        e.walletId === activeWallet?.id &&
        e.jalaliYear === selectedYear &&
        e.jalaliMonth === selectedMonth
    );
  }, [expenses, activeWallet, selectedYear, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthExpenses.filter((e) => {
      if (filterPerson && e.personName !== filterPerson) return false;
      if (filterCategory && e.categoryId !== filterCategory && e.categoryName !== filterCategory) return false;
      if (q && !e.title.toLowerCase().includes(q) && !e.note.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [monthExpenses, filterPerson, filterCategory, searchQuery]);

  const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
  const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const prevMonthTotal = useMemo(() => {
    return expenses
      .filter((e) => e.walletId === activeWallet?.id && e.jalaliYear === prevYear && e.jalaliMonth === prevMonth)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expenses, activeWallet, prevYear, prevMonth]);

  const totalMonth = useMemo(() => monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0), [monthExpenses]);
  const monthRateKey = `${activeWallet?.id}:${selectedYear}-${selectedMonth}`;
  const dollarRate = monthlyRates[monthRateKey] || 0;
  const totalUsd = dollarRate > 0 ? totalMonth / dollarRate : 0;
  const momChangePct = prevMonthTotal > 0 ? ((totalMonth - prevMonthTotal) / prevMonthTotal) * 100 : null;

  const byPerson = useMemo(() => {
    const map: Record<string, number> = {};
    monthExpenses.forEach((e) => {
      const k = e.personName || 'نامشخص';
      map[k] = (map[k] || 0) + Number(e.amount || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const byPriority = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    monthExpenses.forEach((e) => {
      counts[e.priority] = (counts[e.priority] || 0) + Number(e.amount || 0);
    });
    let cum = 0;
    return [1, 2, 3, 4, 5].map((p) => {
      const val = counts[p] || 0;
      cum += val;
      return {
        priority: p,
        amount: val,
        pct: totalMonth > 0 ? Math.round((val / totalMonth) * 100) : 0,
        cumPct: totalMonth > 0 ? Math.round((cum / totalMonth) * 100) : 0,
      };
    });
  }, [monthExpenses, totalMonth]);

  const byGroup = useMemo(() => {
    const map: Record<PriorityGroup, number> = { essential: 0, normal: 0, extra: 0 };
    monthExpenses.forEach((e) => {
      map[e.priorityGroup] = (map[e.priorityGroup] || 0) + Number(e.amount || 0);
    });
    return (['essential', 'normal', 'extra'] as PriorityGroup[]).map((g) => ({
      group: g,
      label: PRIORITY_GROUP_LABELS[g],
      amount: map[g],
      pct: totalMonth > 0 ? Math.round((map[g] / totalMonth) * 100) : 0,
    }));
  }, [monthExpenses, totalMonth]);

  const byCategory = useMemo(() => {
    const map: Record<string, { name: string; color: string; amount: number; annualBudget: number }> = {};
    walletCategories.forEach((c) => {
      map[c.id] = { name: c.name, color: c.color, amount: 0, annualBudget: c.annualBudget || 0 };
    });
    monthExpenses.forEach((e) => {
      const key = e.categoryId && map[e.categoryId] ? e.categoryId : `name:${e.categoryName || 'بدون دسته'}`;
      if (!map[key]) {
        map[key] = { name: e.categoryName || 'بدون دسته', color: '#94A3B8', amount: 0, annualBudget: 0 };
      }
      map[key].amount += Number(e.amount || 0);
    });
    return Object.entries(map)
      .filter(([, v]) => v.amount > 0 || v.annualBudget > 0)
      .sort((a, b) => b[1].amount - a[1].amount);
  }, [walletCategories, monthExpenses]);

  const yearlySpentByCat = useMemo(() => {
    const map: Record<string, number> = {};
    expenses
      .filter((e) => e.walletId === activeWallet?.id && e.jalaliYear === selectedYear)
      .forEach((e) => {
        if (e.categoryId) map[e.categoryId] = (map[e.categoryId] || 0) + Number(e.amount || 0);
      });
    return map;
  }, [expenses, activeWallet, selectedYear]);

  const monthlyComparisonData = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const sum = expenses
        .filter((e) => e.walletId === activeWallet?.id && e.jalaliYear === selectedYear && e.jalaliMonth === m)
        .reduce((acc, e) => acc + Number(e.amount || 0), 0);
      const rate = monthlyRates[`${activeWallet?.id}:${selectedYear}-${m}`] || 0;
      return {
        month: JALALI_MONTH_NAMES[idx],
        amount: Math.round(sum),
        usd: rate > 0 ? Math.round((sum / rate) * 10) / 10 : 0,
      };
    });
  }, [expenses, activeWallet, selectedYear, monthlyRates]);

  const handleStepMonth = (dir: -1 | 1) => {
    let m = selectedMonth + dir;
    let y = selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedYear(y);
    setSelectedMonth(m);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount.replace(/,/g, ''));
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0) return;

    const parts = dateStr.split('/').map(Number);
    const jy = parts[0] || selectedYear;
    const jm = parts[1] || selectedMonth;
    const now = getTehranJalaliNow();

    await addExpense({
      walletId: activeWallet.id,
      title: title.trim(),
      amount: numAmount,
      priority,
      priorityGroup,
      categoryId: categoryId || null,
      note: note.trim(),
      jalaliYear: jy,
      jalaliMonth: jm,
      jalaliDateStr: dateStr.trim() || now.dateStr,
      jalaliTimeStr: now.timeStr,
    });

    setTitle('');
    setAmount('');
    setNote('');
  };

  const handleExportCsv = () => {
    const unitLabel = activeWallet.currencyUnit === 'thousand_toman' ? 'هزار تومان' : 'تومان';
    const headers = ['عنوان خرج', `مبلغ (${unitLabel})`, 'اولویت', 'گروه اولویت', 'دسته بندی', 'فرد', 'زمان', 'توضیح'];
    const rows = monthExpenses.map((e) => [
      `"${e.title.replace(/"/g, '""')}"`,
      e.amount,
      e.priority,
      PRIORITY_GROUP_LABELS[e.priorityGroup],
      `"${(e.categoryName || '').replace(/"/g, '""')}"`,
      `"${(e.personName || '').replace(/"/g, '""')}"`,
      `"${e.jalaliDateStr} ${e.jalaliTimeStr}"`,
      `"${(e.note || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payesh_expenses_${selectedYear}_${String(selectedMonth).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const walletSegments = budgetSegments.filter((b) => b.walletId === activeWallet?.id);

  return (
    <div className="pb-24 min-h-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100" dir="rtl">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <WalletIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <select
                value={activeWallet?.id || ''}
                onChange={(e) => setActiveWalletId(e.target.value)}
                className="font-bold text-sm bg-transparent focus:outline-none cursor-pointer truncate max-w-[180px] text-slate-900 dark:text-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="text-slate-900">
                    {w.name} {w.isShared ? '(مشترک)' : ''}
                  </option>
                ))}
              </select>
              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                {activeWallet?.isShared && <Users className="w-3 h-3 text-emerald-600" />}
                <span>
                  {activeWallet?.members?.length
                    ? `${toPersianDigits(activeWallet.members.length)} عضو`
                    : 'محلی (بدون ورود)'}
                </span>
              </div>
            </div>
          </div>

          {/* Month Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-1 py-1">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-bold whitespace-nowrap">
              {JALALI_MONTH_NAMES[selectedMonth - 1]} {toPersianDigits(selectedYear)}
            </span>
            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
          {[
            { id: 'list' as const, label: 'ثبت و لیست', icon: Plus },
            { id: 'reports' as const, label: 'گزارش و نمودار', icon: PieChart },
            { id: 'budgets' as const, label: 'بودجه و دسته‌ها', icon: Layers },
            { id: 'wallets' as const, label: 'کیف پول مشترک', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0',
                  subTab === tab.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-3 sm:p-5 max-w-4xl mx-auto space-y-4">
        {/* Compact Monthly KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <span className="text-[10px] font-bold text-slate-400 block mb-1">جمع کل ماه</span>
            <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white font-mono">
              {formatMoney(totalMonth, activeWallet.currencyUnit)}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <span className="text-[10px] font-bold text-slate-400 block mb-1">معادل دلاری</span>
            <span className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-400 font-mono" dir="ltr">
              {dollarRate > 0 ? `$${totalUsd.toFixed(2)}` : 'نرخ ندارد'}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <span className="text-[10px] font-bold text-slate-400 block mb-1">تغییر نسبت به ماه قبل</span>
            <span
              className={cn(
                'text-sm sm:text-base font-black font-mono',
                momChangePct === null
                  ? 'text-slate-400'
                  : momChangePct > 0
                  ? 'text-rose-600'
                  : 'text-emerald-600'
              )}
              dir="ltr"
            >
              {momChangePct === null ? '-' : `${momChangePct > 0 ? '+' : ''}${Math.round(momChangePct)}%`}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <label className="text-[10px] font-bold text-slate-400 block mb-1">
              نرخ دلار اول ماه ({activeWallet.currencyUnit === 'thousand_toman' ? 'هزار ت' : 'تومان'})
            </label>
            <input
              type="number"
              step="0.01"
              value={dollarRate || ''}
              onChange={(e) => setMonthlyDollarRate(activeWallet.id, selectedYear, selectedMonth, Number(e.target.value) || 0)}
              placeholder="مثلاً 102.83"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* SUB-TAB: LIST & QUICK ADD */}
        {subTab === 'list' && (
          <div className="space-y-4">
            {/* Quick Add Form */}
            <form
              onSubmit={handleAddSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-emerald-600" />
                  ثبت سریع خرج روزانه
                </h3>
                <span className="text-[10px] text-slate-400">
                  فرد: <strong className="text-slate-700 dark:text-slate-200">{profile?.display_name || profile?.username || 'من'}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="عنوان خرج (مثلاً بنزین، نان، کافه...)"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  required
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`مبلغ (${activeWallet.currencyUnit === 'thousand_toman' ? 'هزار تومان' : 'تومان'})`}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="">بدون دسته‌بندی</option>
                  {walletCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={priority}
                  onChange={(e) => {
                    const p = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                    setPriority(p);
                    setPriorityGroup(inferPriorityGroup(p));
                  }}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value={1}>اولویت ۱ (حیاتی)</option>
                  <option value={2}>اولویت ۲ (خیلی مهم)</option>
                  <option value={3}>اولویت ۳ (نرمال)</option>
                  <option value={4}>اولویت ۴ (قابل تعویق)</option>
                  <option value={5}>اولویت ۵ (اضافه)</option>
                </select>

                <select
                  value={priorityGroup}
                  onChange={(e) => setPriorityGroup(e.target.value as PriorityGroup)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="essential">بسیار ضروری‌ها</option>
                  <option value="normal">نرمال‌ها</option>
                  <option value="extra">اضافه‌ها</option>
                </select>

                <input
                  type="text"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  placeholder="1404/09/07"
                  dir="ltr"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-mono text-center focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="توضیح کوتاه (اختیاری)"
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
                >
                  <Check className="w-4 h-4" />
                  <span>ثبت خرج</span>
                </button>
              </div>
            </form>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در عنوان یا توضیح..."
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pr-9 pl-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>
              {byPerson.length > 1 && (
                <select
                  value={filterPerson}
                  onChange={(e) => setFilterPerson(e.target.value)}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                >
                  <option value="">همه افراد</option>
                  {byPerson.map(([p]) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              )}
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs"
              >
                <option value="">همه دسته‌ها</option>
                {walletCategories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
                title="دانلود فایل CSV سازگار با گوگل شیت و اکسل"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>خروجی Excel</span>
              </button>
            </div>

            {/* Expenses List */}
            <div className="space-y-2">
              {filteredExpenses.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center text-xs text-slate-400">
                  در این ماه هنوز خرجی ثبت نشده است.
                </div>
              ) : (
                filteredExpenses.map((e) => {
                  const cat = walletCategories.find((c) => c.id === e.categoryId);
                  return (
                    <div
                      key={e.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: cat?.color || '#94A3B8' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                              {e.title}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {e.categoryName || cat?.name || 'بدون دسته'}
                            </span>
                            <span
                              className={cn(
                                'text-[10px] font-bold px-1.5 py-0.5 rounded-md',
                                e.priorityGroup === 'essential'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : e.priorityGroup === 'extra'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              )}
                            >
                              اول {toPersianDigits(e.priority)} · {PRIORITY_GROUP_LABELS[e.priorityGroup]}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 flex-wrap">
                            <span className="font-bold text-slate-600 dark:text-slate-300">{e.personName}</span>
                            <span>•</span>
                            <span className="font-mono" dir="ltr">{e.jalaliDateStr}</span>
                            {e.note && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[200px]">{e.note}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-left">
                          <div className="text-xs sm:text-sm font-black font-mono text-slate-900 dark:text-white">
                            {formatMoney(e.amount, activeWallet.currencyUnit)}
                          </div>
                          {dollarRate > 0 && (
                            <div className="text-[10px] font-mono text-emerald-600" dir="ltr">
                              ${(e.amount / dollarRate).toFixed(2)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingExpense(e)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                          title="ویرایش"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpense(e.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB: REPORTS & DASHBOARD */}
        {subTab === 'reports' && (
          <div className="space-y-4">
            {/* Per-person & Macro Group Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" />
                  سهم افراد در {JALALI_MONTH_NAMES[selectedMonth - 1]}
                </h3>
                {byPerson.length === 0 ? (
                  <p className="text-xs text-slate-400">داده‌ای برای نمایش وجود ندارد.</p>
                ) : (
                  byPerson.map(([name, sum]) => {
                    const pct = totalMonth > 0 ? Math.round((sum / totalMonth) * 100) : 0;
                    return (
                      <div key={name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold">{name}</span>
                          <span className="font-mono font-bold">
                            {formatMoney(sum, activeWallet.currencyUnit)} ({toPersianDigits(pct)}٪)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                  گروه‌های اولویت (ضروری / نرمال / اضافه)
                </h3>
                {byGroup.map((g) => (
                  <div key={g.group} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold">{g.label}</span>
                      <span className="font-mono font-bold">
                        {formatMoney(g.amount, activeWallet.currencyUnit)} ({toPersianDigits(g.pct)}٪)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          g.group === 'essential' ? 'bg-emerald-500' : g.group === 'extra' ? 'bg-rose-500' : 'bg-blue-500'
                        )}
                        style={{ width: `${g.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Priority 1-5 Cumulative Table (exact sheet mirror) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-3">
                جدول اولویت‌ها (۱ تا ۵) و درصد تجمیعی
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                      <th className="py-2 px-2">اولویت</th>
                      <th className="py-2 px-2">رقم</th>
                      <th className="py-2 px-2">سهم ماه</th>
                      <th className="py-2 px-2">تجمیعی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {byPriority.map((row) => (
                      <tr key={row.priority}>
                        <td className="py-2 px-2 font-bold">اولویت {toPersianDigits(row.priority)}</td>
                        <td className="py-2 px-2 font-mono">{formatMoney(row.amount, activeWallet.currencyUnit)}</td>
                        <td className="py-2 px-2 font-mono">{toPersianDigits(row.pct)}٪</td>
                        <td className="py-2 px-2 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {toPersianDigits(row.cumPct)}٪
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Category breakdown */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">جمع دسته‌بندی‌ها و مانده سالانه</h3>
              {byCategory.length === 0 ? (
                <p className="text-xs text-slate-400">هنوز خرجی دسته‌بندی نشده است.</p>
              ) : (
                byCategory.map(([key, item]) => {
                  const annualSpent = yearlySpentByCat[key] || 0;
                  const remaining = item.annualBudget > 0 ? item.annualBudget - annualSpent : null;
                  return (
                    <div key={key} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="font-bold truncate">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono">
                        <span className="font-bold">{formatMoney(item.amount, activeWallet.currencyUnit)}</span>
                        {remaining !== null && (
                          <span className={cn('text-[10px] px-2 py-0.5 rounded-lg font-bold', remaining >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>
                            مانده سال: {formatMoney(remaining, activeWallet.currencyUnit)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 12-month Comparison Chart */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                مقایسه ماه‌های سال {toPersianDigits(selectedYear)}
              </h3>
              <div className="w-full h-56" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyComparisonData}>
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="amount" name="جمع ماه" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB: BUDGETS & CATEGORIES */}
        {subTab === 'budgets' && (
          <div className="space-y-4">
            {/* Add Expense Category */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-emerald-600" />
                دسته‌بندی‌های خرج و بودجه سالانه
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px_56px_auto] gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="نام دسته جدید..."
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newCatBudget}
                  onChange={(e) => setNewCatBudget(e.target.value)}
                  placeholder="بودجه سالانه"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="h-9 w-full rounded-xl cursor-pointer border border-slate-200 dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCatName.trim()) return;
                    void addCategory(activeWallet.id, newCatName, newCatColor, Number(newCatBudget) || 0);
                    setNewCatName('');
                    setNewCatBudget('');
                  }}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700"
                >
                  افزودن
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {walletCategories.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{c.name}</div>
                        {c.annualBudget > 0 && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            بودجه سال: {formatMoney(c.annualBudget, activeWallet.currencyUnit)}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCategory(c.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Special Budget Segments (exact sheet section: تخصیص سگمنت خاص / مانده سالانه) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                تخصیص سگمنت خاص و بودجه سالانه
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newSegName}
                  onChange={(e) => setNewSegName(e.target.value)}
                  placeholder="نام سگمنت (مثلاً سفر / ماشین)"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={newSegType}
                  onChange={(e) => setNewSegType(e.target.value as 'annual' | 'special')}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="special">سگمنت خاص</option>
                  <option value="annual">سگمنت سالانه</option>
                </select>
                <input
                  type="number"
                  value={newSegAmount}
                  onChange={(e) => setNewSegAmount(e.target.value)}
                  placeholder="مبلغ تخصیص‌یافته"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                />
                <div className="flex gap-2">
                  <select
                    value={newSegCatId}
                    onChange={(e) => setNewSegCatId(e.target.value)}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2 text-xs"
                  >
                    <option value="">همه دسته‌ها</option>
                    {walletCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSegName.trim() || !Number(newSegAmount)) return;
                      void addBudgetSegment({
                        walletId: activeWallet.id,
                        name: newSegName.trim(),
                        segmentType: newSegType,
                        allocatedAmount: Number(newSegAmount),
                        categoryId: newSegCatId || null,
                        notes: '',
                        jalaliYear: selectedYear,
                      });
                      setNewSegName('');
                      setNewSegAmount('');
                    }}
                    className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-xs font-bold shrink-0"
                  >
                    ثبت
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {walletSegments.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">هنوز سگمنت بودجه‌ای تعریف نشده است.</p>
                ) : (
                  walletSegments.map((seg) => {
                    const spent = seg.spentOverride ?? (seg.categoryId ? yearlySpentByCat[seg.categoryId] || 0 : 0);
                    const rem = seg.allocatedAmount - spent;
                    return (
                      <div
                        key={seg.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <span>{seg.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                              {seg.segmentType === 'annual' ? 'سالانه' : 'خاص'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-1">
                            تخصیص: {formatMoney(seg.allocatedAmount, activeWallet.currencyUnit)} | مصرف: {formatMoney(spent, activeWallet.currencyUnit)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={cn('text-xs font-mono font-black', rem >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                            مانده: {formatMoney(rem, activeWallet.currencyUnit)}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteBudgetSegment(seg.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB: SHARED WALLETS & MEMBERS */}
        {subTab === 'wallets' && (
          <div className="space-y-4">
            {!profile && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                <p className="text-xs text-amber-900 dark:text-amber-200">
                  برای اشتراک‌گذاری کیف پول با یوزرنیم همسرتان و همگام‌سازی زنده، وارد حساب کاربری شوید.
                </p>
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="bg-amber-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold shrink-0"
                >
                  ورود / ثبت‌نام
                </button>
              </div>
            )}

            {/* Invite to Active Wallet */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-emerald-600" />
                اشتراک‌گذاری کیف پول فعال: {activeWallet?.name}
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(e.target.value)}
                  placeholder="یوزرنیم کاربر (مثلاً zeynab)"
                  dir="ltr"
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-right"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!inviteUsername.trim()) return;
                    const res = await inviteMemberByUsername(activeWallet.id, inviteUsername);
                    setWalletMsg({ ok: res.ok, text: res.message || res.error || '' });
                    if (res.ok) setInviteUsername('');
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shrink-0"
                >
                  افزودن عضو
                </button>
              </div>

              {walletMsg && (
                <div
                  className={cn(
                    'text-[11px] rounded-lg px-3 py-2 border',
                    walletMsg.ok
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  )}
                >
                  {walletMsg.text}
                </div>
              )}

              {activeWallet?.members && activeWallet.members.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400">اعضای این کیف پول:</span>
                  <div className="flex flex-wrap gap-2">
                    {activeWallet.members.map((m) => (
                      <div
                        key={m.userId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                      >
                        <span>{m.displayName}</span>
                        <span className="text-[10px] text-slate-400 font-mono" dir="ltr">@{m.username}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Create New Wallet */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold">ساخت کیف پول جدید</h3>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2">
                <input
                  type="text"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  placeholder="نام کیف پول (مثلاً خرج خانه یا شخصی)"
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={newWalletUnit}
                  onChange={(e) => setNewWalletUnit(e.target.value as 'thousand_toman' | 'toman')}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="thousand_toman">واحد: هزار تومان</option>
                  <option value="toman">واحد: تومان</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newWalletName.trim()) return;
                    const res = await createWallet(newWalletName, newWalletUnit);
                    if (res.ok) {
                      setNewWalletName('');
                      setWalletMsg({ ok: true, text: 'کیف پول جدید ساخته شد.' });
                    } else {
                      setWalletMsg({ ok: false, text: res.error || 'خطا' });
                    }
                  }}
                  className="bg-slate-900 dark:bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
                >
                  ساخت کیف پول
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Expense Modal */}
      {editingExpense && (
        <div
          className="fixed inset-0 z-[240] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingExpense(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-sm p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">ویرایش خرج</h3>
              <button type="button" onClick={() => setEditingExpense(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editingExpense.title}
              onChange={(e) => setEditingExpense({ ...editingExpense, title: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="number"
              step="any"
              value={editingExpense.amount}
              onChange={(e) => setEditingExpense({ ...editingExpense, amount: Number(e.target.value) || 0 })}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
            />
            <select
              value={editingExpense.priority}
              onChange={(e) => {
                const p = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                setEditingExpense({ ...editingExpense, priority: p, priorityGroup: inferPriorityGroup(p) });
              }}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
            >
              {[1, 2, 3, 4, 5].map((p) => (
                <option key={p} value={p}>اولویت {toPersianDigits(p)}</option>
              ))}
            </select>
            <input
              type="text"
              value={editingExpense.note}
              onChange={(e) => setEditingExpense({ ...editingExpense, note: e.target.value })}
              placeholder="توضیح"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateExpense(editingExpense.id, {
                    title: editingExpense.title,
                    amount: editingExpense.amount,
                    priority: editingExpense.priority,
                    priorityGroup: editingExpense.priorityGroup,
                    note: editingExpense.note,
                  });
                  setEditingExpense(null);
                }}
                className="px-4 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl"
              >
                ذخیره تغییرات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
