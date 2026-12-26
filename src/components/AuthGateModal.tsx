import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  WifiOff,
  Cloud,
  LogOut,
  RefreshCw,
  CheckCircle2,
  Upload,
  Download,
  Trash2,
  Clock,
  Smartphone,
  Archive,
  ShieldCheck,
  Bookmark,
} from 'lucide-react';
import { useAuthStore } from '../authStore';
import { useFinanceStore } from '../financeStore';
import { isSupabaseConfigured } from '../lib/config';
import {
  formatJalaliDateTime,
  formatBytesCompact,
  LEGACY_SNAPSHOT_ID,
  MAX_MANUAL_SNAPSHOTS,
  MAX_AUTO_SNAPSHOTS,
} from '../lib/snapshotSync';
import { cn, toPersianDigits } from '../lib/utils';

export function AuthGateModal() {
  const {
    status,
    profile,
    isOnline,
    isStoragePersistent,
    pendingSyncCount,
    authModalOpen,
    authModalTab,
    authModalQuickMode,
    error,
    snapshots,
    hasLegacySnapshot,
    isLoadingSnapshots,
    isSavingSnapshot,
    isRestoringSnapshot,
    lastSavedSnapshotAt,
    lastAutoSnapshotAt,
    lastRestoredSnapshotAt,
    closeAuthModal,
    setAuthModalTab,
    signIn,
    signUp,
    signOut,
    fetchSnapshots,
    saveSnapshotToCloud,
    restoreSnapshotFromCloud,
    downloadSnapshotJson,
    removeSnapshotFromCloud,
    updateDisplayName,
  } = useAuthStore();

  const loadFinance = useFinanceStore((s) => s.loadFromCloud);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [editName, setEditName] = useState('');
  const [backupName, setBackupName] = useState('');
  const [backupNote, setBackupNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authModalOpen && authModalQuickMode && profile) {
      const t = window.setTimeout(() => nameInputRef.current?.focus(), 80);
      return () => window.clearTimeout(t);
    }
  }, [authModalOpen, authModalQuickMode, profile]);

  if (!authModalOpen) return null;

  const configured = isSupabaseConfigured();
  const manualSnapshots = snapshots.filter((s) => s.kind === 'manual');
  const autoSnapshots = snapshots.filter((s) => s.kind === 'auto');
  const visibleSnapshots = authModalTab === 'auto' ? autoSnapshots : manualSnapshots;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (res.ok) await loadFinance();
      } else {
        const res = await signUp(email, password, username, displayName);
        if (res.ok) await loadFinance();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveManualBackup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFeedback(null);
    setConfirmRestoreId(null);
    setConfirmDeleteId(null);
    const res = await saveSnapshotToCloud(backupName, backupNote);
    if (res.ok) {
      setBackupName('');
      setBackupNote('');
      setAuthModalTab('manual');
    }
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    setFeedback(null);
    setConfirmRestoreId(null);
    const res = await restoreSnapshotFromCloud(snapshotId);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    setFeedback(null);
    setConfirmDeleteId(null);
    const res = await removeSnapshotFromCloud(snapshotId);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleDownloadSnapshot = async (snapshotId: string) => {
    setFeedback(null);
    const res = await downloadSnapshotJson(snapshotId);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleRefreshList = async () => {
    setFeedback(null);
    const res = await fetchSnapshots();
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'خطا در دریافت لیست نسخه‌ها.' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={closeAuthModal}
      dir="rtl"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {profile ? 'بک‌آپ‌های ابری و حساب کاربری' : 'ورود به حساب ابری پایش'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!configured ? (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
              <p className="font-bold">اتصال Supabase هنوز تنظیم نشده است.</p>
              <p>
                اپ الان به‌صورت کامل در حالت آفلاین روی همین دستگاه کار می‌کند. برای فعال‌سازی حساب ابری، مقادیر{' '}
                <span className="font-mono font-bold">SUPABASE_URL</span> و{' '}
                <span className="font-mono font-bold">SUPABASE_ANON_KEY</span> را در فایل{' '}
                <span className="font-mono font-bold">public/config.js</span> قرار دهید.
              </p>
            </div>
          ) : profile ? (
            <div className="space-y-3.5">
              {/* Compact Profile Header */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-black flex items-center justify-center shrink-0 text-sm">
                    {(profile.display_name || profile.username || 'پ').slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                      <span>{profile.display_name}</span>
                      <button
                        type="button"
                        onClick={() => setShowProfileEdit((v) => !v)}
                        className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        تغییر نام
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-500 font-mono" dir="ltr">
                        @{profile.username}
                      </span>
                      {isStoragePersistent && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="w-3 h-3" /> حافظه ماندگار
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {status === 'offline_authenticated' || !isOnline ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold">
                      <WifiOff className="w-3 h-3" /> آفلاین
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> متصل
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      closeAuthModal();
                    }}
                    className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors"
                    title="خروج از حساب"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {showProfileEdit && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={`نام نمایشی جدید (${profile.display_name})`}
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!editName.trim()) return;
                      const res = await updateDisplayName(editName);
                      if (res.ok) {
                        setEditName('');
                        setShowProfileEdit(false);
                        setFeedback({ ok: true, text: 'نام نمایشی ذخیره شد.' });
                      } else {
                        setFeedback({ ok: false, text: res.error || 'خطا در ذخیره' });
                      }
                    }}
                    className="px-3 py-2 bg-slate-900 dark:bg-indigo-600 text-white rounded-xl text-xs font-bold hover:opacity-90 shrink-0"
                  >
                    ذخیره
                  </button>
                </div>
              )}

              {/* Quick Manual Backup Creator */}
              <form
                onSubmit={handleSaveManualBackup}
                className={cn(
                  'border rounded-xl p-3 space-y-2',
                  authModalQuickMode
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800'
                    : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    ثبت بک‌آپ دستی جدید
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {toPersianDigits(manualSnapshots.length)} / {toPersianDigits(MAX_MANUAL_SNAPSHOTS)}
                  </span>
                </div>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={backupName}
                  onChange={(e) => setBackupName(e.target.value)}
                  placeholder="نام بک‌آپ (مثلاً: آخر شب جمعه، قبل از سفر)"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white"
                />
                <input
                  type="text"
                  value={backupNote}
                  onChange={(e) => setBackupNote(e.target.value)}
                  placeholder="یادداشت کوتاه اختیاری"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[11px] focus:outline-none focus:border-indigo-500 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={isSavingSnapshot || isRestoringSnapshot || !isOnline}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  {isSavingSnapshot ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>
                    {isSavingSnapshot
                      ? 'در حال ذخیره نسخه دستی...'
                      : 'ذخیره بک‌آپ دستی در ابر'}
                  </span>
                </button>
              </form>

              {pendingSyncCount > 0 && (
                <div className="text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
                  {toPersianDigits(pendingSyncCount)} عملیات کیف پول مشترک (خرج‌ها) در صف ارسال است.
                </div>
              )}

              {feedback && (
                <div
                  className={cn(
                    'text-[11px] border rounded-lg px-3 py-2 leading-relaxed',
                    feedback.ok
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                      : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                  )}
                >
                  {feedback.text}
                </div>
              )}

              {/* Two-Category Backup Tabs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalTab('manual');
                        setConfirmRestoreId(null);
                        setConfirmDeleteId(null);
                      }}
                      className={cn(
                        'py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all',
                        authModalTab === 'manual'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      )}
                    >
                      دستی ({toPersianDigits(manualSnapshots.length)}/{toPersianDigits(MAX_MANUAL_SNAPSHOTS)})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalTab('auto');
                        setConfirmRestoreId(null);
                        setConfirmDeleteId(null);
                      }}
                      className={cn(
                        'py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all',
                        authModalTab === 'auto'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      )}
                    >
                      خودکار ({toPersianDigits(autoSnapshots.length)}/{toPersianDigits(MAX_AUTO_SNAPSHOTS)})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefreshList}
                    disabled={isLoadingSnapshots || !isOnline}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50"
                    title="به‌روزرسانی لیست"
                  >
                    <RefreshCw className={cn('w-3.5 h-3.5', isLoadingSnapshots && 'animate-spin')} />
                  </button>
                </div>

                {/* Short category context */}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 flex-wrap">
                  {authModalTab === 'manual' ? (
                    <span>بک‌آپ‌های نام‌گذاری‌شده شما (بک‌آپ خودکار آن‌ها را پاک نمی‌کند).</span>
                  ) : (
                    <span>وقتی اپ را باز کنی و حداقل ۱ ساعت گذشته باشد، یک نسخه خودکار می‌گیرد (۵ نسخه آخر).</span>
                  )}
                  {authModalTab === 'auto' && lastAutoSnapshotAt && (
                    <span className="font-mono">
                      آخرین: {toPersianDigits(formatJalaliDateTime(lastAutoSnapshotAt).slice(5, 19))}
                    </span>
                  )}
                  {authModalTab === 'manual' && lastSavedSnapshotAt && (
                    <span className="font-mono">
                      آخرین: {toPersianDigits(formatJalaliDateTime(lastSavedSnapshotAt).slice(5, 19))}
                    </span>
                  )}
                </div>

                {lastRestoredSnapshotAt && (
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    آخرین نسخه بازیابی‌شده:{' '}
                    <span className="font-mono font-bold">
                      {toPersianDigits(formatJalaliDateTime(lastRestoredSnapshotAt))}
                    </span>
                  </div>
                )}

                {!isOnline ? (
                  <div className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-center">
                    برای دیدن یا بازیابی نسخه‌های ابری به اینترنت متصل شوید.
                  </div>
                ) : isLoadingSnapshots && snapshots.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>در حال دریافت لیست...</span>
                  </div>
                ) : visibleSnapshots.length === 0 && !(authModalTab === 'manual' && hasLegacySnapshot) ? (
                  <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-4 text-center">
                    {authModalTab === 'manual'
                      ? 'هنوز بک‌آپ دستی ذخیره نکرده‌اید. نام دلخواه بزنید و دکمه بالا را بزنید.'
                      : 'هنوز بک‌آپ خودکاری ثبت نشده است. با باز کردن اپ (بعد از گذشت ۱ ساعت) خودکار ثبت می‌شود.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pl-0.5">
                    {visibleSnapshots.map((snap, idx) => (
                      <div
                        key={snap.id}
                        className={cn(
                          'border rounded-xl p-3 space-y-2 transition-colors',
                          idx === 0
                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                        )}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {snap.name}
                            </span>
                            {idx === 0 && (
                              <span className="shrink-0 text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                                جدیدترین
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3" />
                              {toPersianDigits(formatJalaliDateTime(snap.createdAt))}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Smartphone className="w-3 h-3" />
                              {snap.device}
                            </span>
                            <span>·</span>
                            <span>
                              {toPersianDigits(snap.tasksCount)} تسک / {toPersianDigits(snap.daysCount)} روز
                            </span>
                            {snap.sizeBytes > 0 && (
                              <>
                                <span>·</span>
                                <span dir="ltr" className="font-mono">
                                  {formatBytesCompact(snap.sizeBytes)}
                                </span>
                              </>
                            )}
                          </div>
                          {snap.note && snap.note !== snap.name && (
                            <div className="text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800 rounded-md px-2 py-1">
                              {snap.note}
                            </div>
                          )}
                        </div>

                        {confirmRestoreId === snap.id ? (
                          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-2 space-y-2 text-[11px]">
                            <p className="text-amber-900 dark:text-amber-200">
                              کل داده‌های فعلی پایش روی این دستگاه با این نسخه جایگزین می‌شوند. تایید می‌کنید؟
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={isRestoringSnapshot}
                                onClick={() => handleRestoreSnapshot(snap.id)}
                                className="flex-1 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                              >
                                {isRestoringSnapshot ? 'در حال بازیابی...' : 'بله، بازیابی کن'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreId(null)}
                                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        ) : confirmDeleteId === snap.id ? (
                          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg p-2 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-rose-800 dark:text-rose-200 font-bold">
                              این نسخه از ابر حذف شود؟
                            </span>
                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDeleteSnapshot(snap.id)}
                                className="px-2.5 py-1 rounded bg-rose-600 text-white font-bold"
                              >
                                حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                              >
                                خیر
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              disabled={isRestoringSnapshot}
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setConfirmRestoreId(snap.id);
                              }}
                              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-[11px] font-bold transition-opacity"
                            >
                              <Download className="w-3 h-3" />
                              <span>بازیابی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSnapshot(snap.id)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="دانلود فایل JSON"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmRestoreId(null);
                                setConfirmDeleteId(snap.id);
                              }}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="حذف از ابر"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    {authModalTab === 'manual' && hasLegacySnapshot && (
                      <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 space-y-2 bg-slate-50/70 dark:bg-slate-800/30">
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          نسخه قدیمی ابری (قبل از سیستم جدید)
                        </div>
                        <p className="text-[10px] text-slate-500">
                          داده‌های قدیمی ذخیره شده روی سرور را می‌توانید از اینجا بازیابی یا دانلود کنید.
                        </p>
                        {confirmRestoreId === LEGACY_SNAPSHOT_ID ? (
                          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-2 space-y-2 text-[11px]">
                            <p className="text-amber-900 dark:text-amber-200">
                              داده‌های محلی فعلی با نسخه قدیمی ابری جایگزین شوند؟
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={isRestoringSnapshot}
                                onClick={() => handleRestoreSnapshot(LEGACY_SNAPSHOT_ID)}
                                className="flex-1 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                              >
                                تایید و بازیابی
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreId(null)}
                                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                              >
                                انصراف
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isRestoringSnapshot}
                              onClick={() => setConfirmRestoreId(LEGACY_SNAPSHOT_ID)}
                              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[11px] font-bold hover:bg-slate-100"
                            >
                              <Download className="w-3 h-3" />
                              <span>بازیابی نسخه قدیمی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSnapshot(LEGACY_SNAPSHOT_ID)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                              title="دانلود فایل JSON"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Login / Signup Form */
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={cn(
                    'py-1.5 text-xs font-bold rounded-lg transition-all',
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500'
                  )}
                >
                  ورود
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={cn(
                    'py-1.5 text-xs font-bold rounded-lg transition-all',
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500'
                  )}
                >
                  ثبت‌نام
                </button>
              </div>

              {mode === 'signup' && (
                <>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="یوزرنیم انگلیسی (مثلاً sadegh یا zeynab)"
                      dir="ltr"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-right focus:outline-none focus:border-indigo-500 dark:text-white"
                    />
                  </div>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="نام نمایشی (مثلاً صادق)"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs focus:outline-none focus:border-indigo-500 dark:text-white"
                    />
                  </div>
                </>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ایمیل"
                  dir="ltr"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-right focus:outline-none focus:border-indigo-500 dark:text-white"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                  dir="ltr"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-right focus:outline-none focus:border-indigo-500 dark:text-white"
                />
              </div>

              {error && (
                <div className="text-[11px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 dark:bg-indigo-600 hover:opacity-95 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition-all"
              >
                {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                <span>
                  {busy
                    ? 'لطفاً صبر کنید...'
                    : mode === 'login'
                    ? 'ورود به حساب'
                    : 'ساخت حساب کاربری'}
                </span>
              </button>

              <p className="text-[10px] text-slate-400 text-center leading-relaxed">
                پس از یک بار ورود، در حالت آفلاین هم مستقیم وارد می‌شوید.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
