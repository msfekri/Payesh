import React, { useEffect, useState } from 'react';
import { X, Share2, Users, Send, CheckCircle2, Trash2, Clock } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { useAuthStore } from '../authStore';
import { formatHoursMinutesPersian, toPersianDigits } from '../lib/utils';

export interface SharedWeeklySummary {
  totalExecutedMins: number;
  totalPlannedMins: number;
  realizationRate: number;
  activeTasksCount: number;
  wrappersBreakdown?: { name: string; color: string; mins: number }[];
}

interface SharedReportRow {
  id: string;
  owner_id: string;
  owner_username: string;
  owner_display_name: string;
  shared_with_user_id: string;
  shared_with_username: string;
  week_label: string;
  week_number: number;
  jalali_year: number;
  start_date: string;
  end_date: string;
  summary: SharedWeeklySummary;
  created_at: string;
}

interface ShareWeeklyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  weekLabel: string;
  weekNumber: number;
  jalaliYear: number;
  startDate: string;
  endDate: string;
  summary: SharedWeeklySummary;
}

export function ShareWeeklyReportModal({
  isOpen,
  onClose,
  weekLabel,
  weekNumber,
  jalaliYear,
  startDate,
  endDate,
  summary,
}: ShareWeeklyReportModalProps) {
  const profile = useAuthStore((s) => s.profile);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  const [tab, setTab] = useState<'send' | 'inbox'>('send');
  const [targetUsername, setTargetUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [reports, setReports] = useState<SharedReportRow[]>([]);

  const loadReports = async () => {
    const sb = getSupabase();
    if (!sb || !profile || !navigator.onLine) return;
    const { data } = await sb
      .from('shared_weekly_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    setReports((data as SharedReportRow[]) || []);
  };

  useEffect(() => {
    if (isOpen && profile) {
      void loadReports();
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleShare = async () => {
    const sb = getSupabase();
    if (!sb || !profile) {
      openAuthModal();
      return;
    }
    if (!targetUsername.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { data: target, error: findErr } = await sb.rpc('find_profile_by_username', {
        p_username: targetUsername.trim().toLowerCase(),
      });
      if (findErr || !target?.id) {
        setFeedback({ ok: false, text: 'کاربری با این یوزرنیم پیدا نشد.' });
        return;
      }

      const { error } = await sb.from('shared_weekly_reports').insert({
        owner_id: profile.id,
        owner_username: profile.username,
        owner_display_name: profile.display_name,
        shared_with_user_id: target.id,
        shared_with_username: target.username,
        week_label: weekLabel,
        week_number: weekNumber,
        jalali_year: jalaliYear,
        start_date: startDate,
        end_date: endDate,
        summary,
      });

      if (error) {
        setFeedback({ ok: false, text: error.message });
        return;
      }

      setFeedback({ ok: true, text: `گزارش هفته با @${target.username} به اشتراک گذاشته شد.` });
      setTargetUsername('');
      await loadReports();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    const sb = getSupabase();
    if (!sb) return;
    await sb.from('shared_weekly_reports').delete().eq('id', id);
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-[250] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <Share2 className="w-4 h-4 text-indigo-600" />
            <span>اشتراک‌گذاری گزارش هفتگی</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-2 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('send')}
            className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
              tab === 'send' ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs' : 'text-slate-500'
            }`}
          >
            ارسال این هفته
          </button>
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
              tab === 'inbox' ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-2xs' : 'text-slate-500'
            }`}
          >
            گزارش‌های مشترک ({toPersianDigits(reports.length)})
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {!profile ? (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-center space-y-2.5">
              <p className="text-xs text-amber-900 dark:text-amber-200">
                برای اشتراک‌گذاری گزارش هفتگی با یوزرنیم، ابتدا وارد حساب کاربری خود شوید.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openAuthModal();
                }}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
              >
                ورود به حساب
              </button>
            </div>
          ) : tab === 'send' ? (
            <>
              <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200">{weekLabel}</div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2">
                    <div className="text-[10px] text-slate-400">اجرا شده</div>
                    <div className="text-xs font-black font-mono">{formatHoursMinutesPersian(summary.totalExecutedMins)}</div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2">
                    <div className="text-[10px] text-slate-400">برنامه</div>
                    <div className="text-xs font-black font-mono">{formatHoursMinutesPersian(summary.totalPlannedMins)}</div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2">
                    <div className="text-[10px] text-slate-400">تحقق</div>
                    <div className="text-xs font-black font-mono text-emerald-600">{toPersianDigits(summary.realizationRate)}٪</div>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={targetUsername}
                  onChange={(e) => setTargetUsername(e.target.value)}
                  placeholder="یوزرنیم مقصد (مثلاً zeynab)"
                  dir="ltr"
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-right"
                />
                <button
                  type="button"
                  disabled={busy || !targetUsername.trim()}
                  onClick={handleShare}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ارسال</span>
                </button>
              </div>

              {feedback && (
                <div
                  className={`text-[11px] rounded-xl px-3 py-2 flex items-center gap-1.5 border ${
                    feedback.ok
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {feedback.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
              )}
            </>
          ) : reports.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 space-y-2">
              <Users className="w-7 h-7 mx-auto opacity-40" />
              <p>هنوز گزارش هفتگی به‌اشتراک‌گذاشته‌شده‌ای وجود ندارد.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {reports.map((r) => {
                const isOwner = r.owner_id === profile.id;
                return (
                  <div
                    key={r.id}
                    className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{r.week_label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {isOwner ? (
                            <span>ارسال شده برای @{r.shared_with_username}</span>
                          ) : (
                            <span>از طرف <strong>{r.owner_display_name}</strong> (@{r.owner_username})</span>
                          )}
                        </div>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="حذف اشتراک"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono">
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                        <Clock className="w-3 h-3" />
                        اجرا: {formatHoursMinutesPersian(r.summary?.totalExecutedMins || 0)}
                      </span>
                      <span className="text-slate-500">
                        برنامه: {formatHoursMinutesPersian(r.summary?.totalPlannedMins || 0)}
                      </span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                        {toPersianDigits(r.summary?.realizationRate || 0)}٪ تحقق
                      </span>
                    </div>
                    {r.summary?.wrappersBreakdown && r.summary.wrappersBreakdown.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                        {r.summary.wrappersBreakdown.map((w) => (
                          <span
                            key={w.name}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                          >
                            {w.name}: {formatHoursMinutesPersian(w.mins)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
