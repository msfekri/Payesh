import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  RefreshCw,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Download,
  Mic,
} from 'lucide-react';
import { useAppStore } from '../store';
import { useFinanceStore } from '../financeStore';
import { useAuthStore } from '../authStore';
import { getSyncQueueStats } from '../lib/syncQueue';
import { isSlotEmpty } from '../lib/pruneUtils';
import {
  getTinyAsrCacheStats,
  downloadTinyAsrModels,
  clearTinyAsrCache,
  TinyAsrCacheStats,
} from '../lib/tinyAsrEngine';
import { toPersianDigits } from '../lib/utils';

function formatBytesPersian(bytes: number): string {
  if (!bytes || bytes <= 0) return '۰ بایت';
  if (bytes < 1024) return `${toPersianDigits(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${toPersianDigits((bytes / 1024).toFixed(1))} کیلوبایت`;
  return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(2))} مگابایت`;
}

export function OfflineStorageManager() {
  const tasksCount = useAppStore((s) => s.tasks.length);
  const segmentsCount = useAppStore((s) => (s.segments || []).length);
  const dayPlans = useAppStore((s) => s.dayPlans);
  const pruneEmptySlotsNow = useAppStore((s) => s.pruneEmptySlotsNow);
  const expensesCount = useFinanceStore((s) => s.expenses.length);
  const clearOfflineCacheAndRefetch = useAuthStore((s) => s.clearOfflineCacheAndRefetch);
  const profile = useAuthStore((s) => s.profile);

  const [payeshBytes, setPayeshBytes] = useState(0);
  const [financeBytes, setFinanceBytes] = useState(0);
  const [emptySlotsCount, setEmptySlotsCount] = useState(0);
  const [queueStats, setQueueStats] = useState({ payeshPending: 0, financePending: 0, tombstonesCount: 0, approxBytes: 0 });
  const [tinyStats, setTinyStats] = useState<TinyAsrCacheStats | null>(null);
  const [quotaInfo, setQuotaInfo] = useState<{ usage: number; quota: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dlProgress, setDlProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const refreshStats = async () => {
    const st = useAppStore.getState();
    const fst = useFinanceStore.getState();
    const pJson = JSON.stringify({
      tasks: st.tasks,
      dayPlans: st.dayPlans,
      segments: st.segments,
      weeklyRoutines: st.weeklyRoutines,
      categories: st.categories,
    });
    const fJson = JSON.stringify({
      wallets: fst.wallets,
      categories: fst.categories,
      expenses: fst.expenses,
      budgetSegments: fst.budgetSegments,
      monthlyRates: fst.monthlyRates,
    });
    setPayeshBytes(pJson.length);
    setFinanceBytes(fJson.length);

    let empty = 0;
    Object.values(st.dayPlans || {}).forEach((dp) => {
      (dp?.sections || []).forEach((sec) => {
        (sec?.slots || []).forEach((sl) => {
          if (isSlotEmpty(sl)) empty++;
        });
      });
    });
    setEmptySlotsCount(empty);
    setQueueStats(getSyncQueueStats());

    const ts = await getTinyAsrCacheStats();
    setTinyStats(ts);

    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        setQuotaInfo({ usage: est.usage || 0, quota: est.quota || 0 });
      } catch {
        setQuotaInfo(null);
      }
    }
  };

  useEffect(() => {
    void refreshStats();
  }, [tasksCount, segmentsCount, dayPlans, expensesCount]);

  const handlePruneEmpty = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = pruneEmptySlotsNow();
      setMessage({
        ok: true,
        text:
          res.removedSlots > 0 || res.removedDays > 0
            ? `${toPersianDigits(res.removedSlots)} اسلات خالی و ${toPersianDigits(res.removedDays)} روز بدون دیتا پاک‌سازی شد.`
            : 'هیچ اسلات خالی اضافی وجود نداشت.',
      });
      await refreshStats();
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadModel = async () => {
    setBusy(true);
    setMessage(null);
    setDlProgress('شروع دانلود مدل فارسی از مخزن رسمی...');
    try {
      const res = await downloadTinyAsrModels((info) => {
        setDlProgress(`${info.fileLabel}: ${toPersianDigits(info.percent)}٪`);
      });
      if (res.ok) {
        setMessage({
          ok: true,
          text: 'مدل Shenava-Rizeh-v1.6 و Silero VAD با موفقیت در حافظه آفلاین ذخیره شدند.',
        });
      } else {
        setMessage({ ok: false, text: res.error || 'خطا در دانلود مدل.' });
      }
      await refreshStats();
    } finally {
      setBusy(false);
      setDlProgress(null);
    }
  };

  const handleClearModel = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await clearTinyAsrCache();
      setMessage({ ok: true, text: 'کش مدل صوتی آفلاین پاک شد و فضا آزاد گردید.' });
      await refreshStats();
    } finally {
      setBusy(false);
    }
  };

  const handleClearOfflineAll = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await clearOfflineCacheAndRefetch();
      setMessage({ ok: res.ok, text: res.message });
      await refreshStats();
    } finally {
      setBusy(false);
    }
  };

  const totalPending = queueStats.payeshPending + queueStats.financePending;
  const totalBytes = payeshBytes + financeBytes + queueStats.approxBytes + (tinyStats?.totalBytes || 0);
  const isHeavy = payeshBytes > 2.5 * 1024 * 1024 || emptySlotsCount > 300;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-base text-[#1A1A1A] flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-indigo-600" />
            <span>مدیریت حافظه آفلاین دستگاه</span>
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            تمام داده‌های پایش، خرج‌ها و مدل صوتی بدون نیاز به اینترنت روی گوشی نگه داشته می‌شوند.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshStats()}
          className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-500"
          title="به‌روزرسانی آمار"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {isHeavy && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            حجم حافظه محلی کمی زیاد شده است ({toPersianDigits(emptySlotsCount)} اسلات خالی). با دکمه سبک‌سازی پایین، سرعت موبایل بهتر می‌شود.
          </div>
        </div>
      )}

      {message && (
        <div
          className={`rounded-xl p-3 text-xs font-bold flex items-center gap-2 border ${
            message.ok
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {message.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Breakdown Grid */}
      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-1">
          <div className="text-gray-500 font-medium">داده‌های پایش</div>
          <div className="font-mono font-black text-sm text-gray-900">{formatBytesPersian(payeshBytes)}</div>
          <div className="text-[10px] text-gray-400">
            {toPersianDigits(tasksCount)} تسک · {toPersianDigits(Object.keys(dayPlans || {}).length)} روز · {toPersianDigits(segmentsCount)} سگمنت
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-1">
          <div className="text-gray-500 font-medium">داده‌های خرج‌ها</div>
          <div className="font-mono font-black text-sm text-gray-900">{formatBytesPersian(financeBytes)}</div>
          <div className="text-[10px] text-gray-400">{toPersianDigits(expensesCount)} تراکنش ذخیره‌شده</div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-1">
          <div className="text-gray-500 font-medium">صف سینک در انتظار</div>
          <div className="font-mono font-black text-sm text-gray-900">
            {toPersianDigits(totalPending)} مورد
          </div>
          <div className="text-[10px] text-gray-400">
            {formatBytesPersian(queueStats.approxBytes)} · حذف‌شده‌ها: {toPersianDigits(queueStats.tombstonesCount)}
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-1">
          <div className="text-gray-500 font-medium">مدل صوتی آفلاین (TinyASR)</div>
          <div className="font-mono font-black text-sm text-gray-900">
            {formatBytesPersian(tinyStats?.totalBytes || 0)}
          </div>
          <div className="text-[10px] text-gray-400">
            {tinyStats?.hasModel && tinyStats?.hasVad ? 'دانلود شده روی دستگاه' : 'هنوز دانلود نشده'}
          </div>
        </div>
      </div>

      <div className="text-[11px] text-gray-500 flex items-center justify-between px-1">
        <span>مجموع مصرف فعلی این اپ: <strong className="font-mono">{formatBytesPersian(totalBytes)}</strong></span>
        {quotaInfo && quotaInfo.quota > 0 && (
          <span className="font-mono text-[10px] text-gray-400">
            سهمیه مرورگر: {formatBytesPersian(quotaInfo.quota)}
          </span>
        )}
      </div>

      {/* Action 1: Prune empty slots */}
      <button
        type="button"
        disabled={busy || emptySlotsCount === 0}
        onClick={() => void handlePruneEmpty()}
        className="w-full py-2.5 px-3 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
      >
        <Sparkles className="w-4 h-4" />
        <span>
          سبک‌سازی اسلات‌های خالی ({toPersianDigits(emptySlotsCount)} اسلات اضافی)
        </span>
      </button>

      {/* Action 2: TinyASR Offline Persian Model */}
      <div className="rounded-xl border border-gray-200 p-3.5 space-y-2.5 bg-white">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-purple-600 shrink-0" />
            <div>
              <div className="text-xs font-bold text-gray-900">موتور صوتی آفلاین فارسی (TinyASR + Shenava-Rizeh)</div>
              <div className="text-[10px] text-gray-500">
                منبع رسمی Hugging Face (~۳۶ مگابایت، یک‌باره دانلود می‌شود — صدا از گوشی خارج نمی‌شود).
              </div>
            </div>
          </div>
        </div>

        {dlProgress && (
          <div className="text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-2.5 py-1.5">
            {dlProgress}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {!(tinyStats?.hasModel && tinyStats?.hasVad) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDownloadModel()}
              className="flex-1 py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود مدل فارسی (~۳۶ MB)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleClearModel()}
              className="flex-1 py-2 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف مدل صوتی کش‌شده</span>
            </button>
          )}
        </div>
        {tinyStats?.hasModel && !tinyStats?.hasWasmRuntime && (
          <p className="text-[10px] text-amber-700 leading-relaxed">
            فایل‌های مدل دانلود شده‌اند. برای فعال شدن اجرای WASM داخل مرورگر، فایل‌های رسمی <code>tinyasr.js</code> و <code>tinyasr.wasm</code> باید در مسیر <code>public/tinyasr/</code> قرار گیرند.
          </p>
        )}
      </div>

      {/* Action 3: Clear offline cache & refetch */}
      <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-2">
        <div className="text-xs font-bold text-rose-900">پاک کردن حافظه آفلاین و بازآوری</div>
        <p className="text-[11px] text-rose-800/80 leading-relaxed">
          {profile
            ? totalPending > 0
              ? `توجه: ${toPersianDigits(totalPending)} تغییر سینک‌نشده در صف است! اگر ابتدا سینک نکنید ممکن است از دست بروند.`
              : 'حافظه محلی این دستگاه پاک شده و آخرین نسخه تمیز از Supabase دوباره دانلود می‌شود.'
            : 'برای بازآوری خودکار پس از پاک‌سازی، ابتدا وارد حساب کاربری شوید.'}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleClearOfflineAll()}
          className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{profile ? 'پاک‌سازی کش آفلاین و دانلود مجدد از ابر' : 'پاک‌سازی کش آفلاین دستگاه'}</span>
        </button>
      </div>
    </div>
  );
}
