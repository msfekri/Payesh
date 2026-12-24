import React, { useState } from 'react';
import { X, Mail, Lock, User, LogIn, UserPlus, WifiOff, Cloud, LogOut, RefreshCw, CheckCircle2, Upload, Download } from 'lucide-react';
import { useAuthStore } from '../authStore';
import { useFinanceStore } from '../financeStore';
import { isSupabaseConfigured } from '../lib/config';
import { cn, toPersianDigits } from '../lib/utils';

export function AuthGateModal() {
  const {
    status,
    profile,
    isOnline,
    isSyncing,
    pendingSyncCount,
    realtimeStatus,
    authModalOpen,
    error,
    closeAuthModal,
    signIn,
    signUp,
    signOut,
    syncNow,
    forcePushLocalToCloud,
    forcePullCloudToLocal,
    updateDisplayName,
  } = useAuthStore();

  const loadFinance = useFinanceStore((s) => s.loadFromCloud);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmOverride, setConfirmOverride] = useState<'push' | 'pull' | null>(null);

  if (!authModalOpen) return null;

  const configured = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'login') {
        const res = await signIn(email, password);
        if (res.ok) {
          await loadFinance();
        }
      } else {
        const res = await signUp(email, password, username, displayName);
        if (res.ok) {
          await loadFinance();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    setFeedback(null);
    setConfirmOverride(null);
    const res = await syncNow();
    await loadFinance();
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleForcePush = async () => {
    setFeedback(null);
    setConfirmOverride(null);
    const res = await forcePushLocalToCloud();
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleForcePull = async () => {
    setFeedback(null);
    setConfirmOverride(null);
    const res = await forcePullCloudToLocal();
    await loadFinance();
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={closeAuthModal}
      dir="rtl"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {profile ? 'حساب کاربری و همگام‌سازی' : 'ورود به حساب ابری پایش'}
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

        <div className="p-5 space-y-4">
          {!configured ? (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
              <p className="font-bold">اتصال Supabase هنوز تنظیم نشده است.</p>
              <p>
                اپ الان به‌صورت کامل در حالت آفلاین روی همین دستگاه کار می‌کند. برای فعال‌سازی لاگین، همگام‌سازی بین دستگاه‌ها و کیف پول مشترک، فقط مقادیر <span className="font-mono font-bold">SUPABASE_URL</span> و <span className="font-mono font-bold">SUPABASE_ANON_KEY</span> را در فایل <span className="font-mono font-bold">public/config.js</span> قرار دهید.
              </p>
            </div>
          ) : profile ? (
            /* Logged-in profile card */
            <div className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-black flex items-center justify-center shrink-0">
                    {(profile.display_name || profile.username || 'پ').slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {profile.display_name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate" dir="ltr">
                      @{profile.username}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate" dir="ltr">
                      {profile.email}
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {status === 'offline_authenticated' || !isOnline ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold">
                      <WifiOff className="w-3 h-3" /> آفلاین
                    </span>
                  ) : realtimeStatus === 'connected' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> متصل (لحظه‌ای)
                    </span>
                  ) : realtimeStatus === 'connecting' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-100 text-blue-800 text-[10px] font-bold">
                      <RefreshCw className="w-3 h-3 animate-spin" /> در حال اتصال
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> متصل
                    </span>
                  )}
                </div>
              </div>

              {pendingSyncCount > 0 && (
                <div className="text-[11px] bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2">
                  {toPersianDigits(pendingSyncCount)} تغییر آفلاین در صف ارسال به سرور است.
                </div>
              )}

              {/* Display name update */}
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

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={isSyncing}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition-colors"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
                  <span>{isSyncing ? 'در حال همگام‌سازی...' : 'همگام‌سازی دوطرفه'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    closeAuthModal();
                  }}
                  className="flex items-center justify-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج</span>
                </button>
              </div>

              {/* Explicit conflict override controls */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                <div className="text-[10px] font-bold text-slate-500">حل دستی اختلاف بین دستگاه‌ها:</div>
                {confirmOverride ? (
                  <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-2.5 space-y-2 text-[11px]">
                    <p className="text-amber-900 dark:text-amber-200 leading-relaxed">
                      {confirmOverride === 'push'
                        ? 'مطمئنید؟ داده‌های فعلی همین دستگاه (همراه با حذف‌ها و برنامه اجرا) به‌عنوان آخرین نسخه روی سرور ثبت می‌شوند.'
                        : 'مطمئنید؟ تغییرات ارسال‌نشده این دستگاه پاک و آخرین نسخه سرور جایگزین می‌شود.'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={confirmOverride === 'push' ? handleForcePush : handleForcePull}
                        className={cn(
                          'flex-1 py-1.5 rounded-lg text-white font-bold',
                          confirmOverride === 'push' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-rose-600 hover:bg-rose-700'
                        )}
                      >
                        تایید و اجرا
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmOverride(null)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isSyncing || !isOnline}
                      onClick={() => setConfirmOverride('push')}
                      className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-[10px] font-bold hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Upload className="w-3 h-3 shrink-0" />
                      <span>این دستگاه = نسخه آخر</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSyncing || !isOnline}
                      onClick={() => setConfirmOverride('pull')}
                      className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-bold hover:bg-slate-100 disabled:opacity-50"
                    >
                      <Download className="w-3 h-3 shrink-0" />
                      <span>جایگزینی از ابر</span>
                    </button>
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
                    mode === 'login' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                  )}
                >
                  ورود
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={cn(
                    'py-1.5 text-xs font-bold rounded-lg transition-all',
                    mode === 'signup' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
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
                <span>{busy ? 'لطفاً صبر کنید...' : mode === 'login' ? 'ورود به حساب' : 'ساخت حساب کاربری'}</span>
              </button>

              <p className="text-[10px] text-slate-400 text-center leading-relaxed">
                پس از یک بار ورود، حتی در زمان قطع اینترنت تا ۷ روز مستقیم به صورت آفلاین وارد می‌شوید.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
