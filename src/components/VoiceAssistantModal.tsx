import React, { useRef, useState } from 'react';
import {
  X,
  Mic,
  Square,
  Sparkles,
  Check,
  CheckSquare,
  Calendar,
  Wallet,
  Loader2,
  AlertCircle,
  MessageSquareText,
} from 'lucide-react';
import { useAppStore, EffortType, Priority, TaskStatus } from '../store';
import { useFinanceStore, inferPriorityGroup, PriorityGroup } from '../financeStore';
import { useAuthStore } from '../authStore';
import { getSupabase } from '../lib/supabase';
import { getPublicConfig } from '../lib/config';
import { cn, formatJalaali, toPersianDigits } from '../lib/utils';

interface ProposedCreateTask {
  title: string;
  categoryId?: string | null;
  targetDate?: string | null;
  priority?: Priority;
  effortType?: EffortType;
  estimatedMinutes?: number;
  isRoutine?: boolean;
  isHardDeadline?: boolean;
  description?: string;
}

interface ProposedUpdateTask {
  id: string;
  title: string;
  updates: {
    status?: TaskStatus;
    targetDate?: string | null;
    priority?: Priority;
    estimatedMinutes?: number;
  };
}

interface ProposedPlanSlot {
  date: string;
  hour: number;
  taskId?: string | null;
  taskTitle: string;
  plannedMinutes?: number;
}

interface ProposedExpense {
  title: string;
  amount: number;
  priority?: 1 | 2 | 3 | 4 | 5;
  priorityGroup?: PriorityGroup;
  categoryId?: string | null;
  categoryName?: string;
  note?: string;
}

interface ParsedActions {
  summary: string;
  createTasks: ProposedCreateTask[];
  updateTasks: ProposedUpdateTask[];
  planSlots: ProposedPlanSlot[];
  createExpenses: ProposedExpense[];
}

interface VoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function getTehranTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function VoiceAssistantModal({ isOpen, onClose }: VoiceAssistantModalProps) {
  const { tasks, categories, addTask, updateTask, getOrCreateDayPlan, updateSlot, addSlot } = useAppStore();
  const { wallets, activeWalletId, categories: expenseCats, addExpense } = useFinanceStore();
  const profile = useAuthStore((s) => s.profile);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLiveSpeech, setIsLiveSpeech] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const [actions, setActions] = useState<ParsedActions | null>(null);
  const [checkedCreate, setCheckedCreate] = useState<Set<number>>(new Set());
  const [checkedUpdate, setCheckedUpdate] = useState<Set<number>>(new Set());
  const [checkedSlots, setCheckedSlots] = useState<Set<number>>(new Set());
  const [checkedExp, setCheckedExp] = useState<Set<number>>(new Set());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<any>(null);

  if (!isOpen) return null;

  const activeWallet = wallets.find((w) => w.id === activeWalletId) || wallets[0];

  const invokeAssistant = async (payload: { text?: string; audioBase64?: string; audioMimeType?: string }) => {
    const sb = getSupabase();
    if (!sb || !profile) {
      setError('برای پردازش هوشمند صوت و متن با Google AI Studio ابتدا وارد حساب کاربری Supabase شوید.');
      return;
    }
    if (!navigator.onLine) {
      setError('برای تحلیل هوشمند به اینترنت نیاز است. می‌توانید از میکروفون زنده مرورگر استفاده کنید یا بعداً ارسال کنید.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setAppliedMsg(null);
    try {
      const todayStr = getTehranTodayStr();
      const context = {
        todayStr,
        todayJalali: formatJalaali(todayStr),
        currencyUnit: activeWallet?.currencyUnit || 'thousand_toman',
        taskCategories: categories.map((c) => ({ id: c.id, name: c.name })),
        activeTasks: tasks
          .filter((t) => !t.isArchived && t.status !== 'expired')
          .slice(0, 60)
          .map((t) => ({
            id: t.id,
            title: t.title,
            status: t.status,
            targetDate: t.targetDate,
            estimatedMinutes: t.estimatedMinutes,
          })),
        expenseCategories: expenseCats
          .filter((c) => c.walletId === activeWallet?.id)
          .map((c) => ({ id: c.id, name: c.name })),
      };

      const fnName = getPublicConfig().AI_FUNCTION_NAME || 'voice-assistant';
      const { data, error: fnErr } = await sb.functions.invoke(fnName, {
        body: {
          ...payload,
          context,
        },
      });

      if (fnErr) {
        throw new Error(fnErr.message || 'خطا در فراخوانی Edge Function');
      }
      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.transcript) {
        setText(data.transcript);
      }

      const parsed: ParsedActions = data?.actions || {
        summary: '',
        createTasks: [],
        updateTasks: [],
        planSlots: [],
        createExpenses: [],
      };
      setActions(parsed);
      setCheckedCreate(new Set(parsed.createTasks.map((_, i) => i)));
      setCheckedUpdate(new Set(parsed.updateTasks.map((_, i) => i)));
      setCheckedSlots(new Set(parsed.planSlots.map((_, i) => i)));
      setCheckedExp(new Set(parsed.createExpenses.map((_, i) => i)));
    } catch (err) {
      setError(String((err as Error)?.message || 'خطا در پردازش درخواست.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleRecordAudio = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          void invokeAssistant({
            audioBase64: base64,
            audioMimeType: blob.type || 'audio/webm',
            text: text.trim() || undefined,
          });
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError('دسترسی به میکروفون داده نشد یا مرورگر از ضبط صدا پشتیبانی نمی‌کند.');
    }
  };

  const handleToggleLiveSpeech = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('میکروفون زنده در این مرورگر پشتیبانی نمی‌شود. از دکمه «ضبط صوت» استفاده کنید.');
      return;
    }

    if (isLiveSpeech) {
      speechRecRef.current?.stop();
      setIsLiveSpeech(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'fa-IR';
    rec.interimResults = false;
    rec.continuous = true;
    rec.onresult = (event: any) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          chunk += event.results[i][0].transcript + ' ';
        }
      }
      if (chunk.trim()) {
        setText((prev) => (prev ? `${prev} ${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => setIsLiveSpeech(false);
    rec.onend = () => setIsLiveSpeech(false);
    speechRecRef.current = rec;
    rec.start();
    setIsLiveSpeech(true);
  };

  const handleApplySelected = async () => {
    if (!actions) return;
    const titleToNewTaskId = new Map<string, string>();
    let count = 0;

    // 1. Create tasks
    const beforeIds = new Set(useAppStore.getState().tasks.map((t) => t.id));
    actions.createTasks.forEach((ct, idx) => {
      if (!checkedCreate.has(idx)) return;
      addTask({
        title: ct.title,
        categoryId: ct.categoryId || null,
        parentId: null,
        isRoutine: Boolean(ct.isRoutine),
        isDetailed: false,
        effortType: ct.effortType || 'none',
        status: 'todo',
        priority: ct.priority || 'none',
        description: ct.description || '',
        targetDate: ct.targetDate || null,
        isHardDeadline: Boolean(ct.isHardDeadline),
        estimatedMinutes: Number(ct.estimatedMinutes || 0),
      });
      count++;
      const latest = useAppStore.getState().tasks.find((t) => !beforeIds.has(t.id) && t.title === ct.title);
      if (latest) {
        beforeIds.add(latest.id);
        titleToNewTaskId.set(ct.title.trim(), latest.id);
      }
    });

    // 2. Update / close existing tasks
    actions.updateTasks.forEach((ut, idx) => {
      if (!checkedUpdate.has(idx)) return;
      if (ut.id && ut.updates) {
        updateTask(ut.id, ut.updates);
        count++;
      }
    });

    // 3. Plan slots
    actions.planSlots.forEach((ps, idx) => {
      if (!checkedSlots.has(idx)) return;
      const targetTaskId =
        ps.taskId ||
        titleToNewTaskId.get((ps.taskTitle || '').trim()) ||
        useAppStore.getState().tasks.find((t) => t.title.trim() === (ps.taskTitle || '').trim())?.id;
      if (!ps.date || ps.hour === undefined || !targetTaskId) return;

      const plan = getOrCreateDayPlan(ps.date);
      const secIdx = Math.floor(ps.hour / 6);
      const secId = `sec-${secIdx}`;
      const sec = plan.sections.find((s) => s.id === secId);
      if (!sec) return;
      const emptySlot = sec.slots.find((sl) => sl.hour === ps.hour && !sl.plannedTaskId);
      if (emptySlot) {
        updateSlot(ps.date, secId, emptySlot.id, {
          plannedTaskId: targetTaskId,
          plannedMinutes: ps.plannedMinutes || 60,
        });
      } else {
        addSlot(ps.date, secId, ps.hour);
        const updatedSec = useAppStore.getState().dayPlans[ps.date]?.sections.find((s) => s.id === secId);
        const created = updatedSec?.slots.filter((sl) => sl.hour === ps.hour).slice(-1)[0];
        if (created) {
          updateSlot(ps.date, secId, created.id, {
            plannedTaskId: targetTaskId,
            plannedMinutes: ps.plannedMinutes || 30,
          });
        }
      }
      count++;
    });

    // 4. Create expenses
    for (let i = 0; i < actions.createExpenses.length; i++) {
      if (!checkedExp.has(i)) continue;
      const ex = actions.createExpenses[i];
      const p = (Math.min(5, Math.max(1, Number(ex.priority || 3))) as 1 | 2 | 3 | 4 | 5);
      await addExpense({
        walletId: activeWallet?.id,
        title: ex.title,
        amount: Number(ex.amount || 0),
        priority: p,
        priorityGroup: ex.priorityGroup || inferPriorityGroup(p),
        categoryId: ex.categoryId || null,
        categoryName: ex.categoryName || '',
        note: ex.note || '',
      });
      count++;
    }

    setAppliedMsg(`${toPersianDigits(count)} اقدام با موفقیت اعمال شد (تغییرات پایش با آندو قابل بازگردانی است).`);
    setActions(null);
    setText('');
  };

  const toggleInSet = (setter: React.Dispatch<React.SetStateAction<Set<number>>>, idx: number) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-indigo-50/70 to-white dark:from-indigo-950/30 dark:to-slate-900">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">دستیار صوتی و متنی پایش</h2>
              <p className="text-[10px] text-slate-500">ضبط ویس یا پیست متن ← ساخت/بستن تسک، برنامه‌ریزی و ثبت خرج</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5">
          {!profile && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span>برای تحلیل هوشمند با کلید Google AI Studio داخل سرور، وارد حساب شوید.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openAuthModal();
                }}
                className="bg-amber-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0"
              >
                ورود
              </button>
            </div>
          )}

          {/* Voice Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleToggleRecordAudio}
              className={cn(
                'flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all',
                isRecording
                  ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
              )}
            >
              {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isRecording ? 'توقف و ارسال صوت' : 'ضبط ویس (دقیق)'}</span>
            </button>

            <button
              type="button"
              disabled={isProcessing || isRecording}
              onClick={handleToggleLiveSpeech}
              className={cn(
                'flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition-all',
                isLiveSpeech
                  ? 'bg-emerald-600 text-white border-emerald-600 animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              )}
            >
              <MessageSquareText className="w-4 h-4" />
              <span>{isLiveSpeech ? 'در حال شنیدن...' : 'میکروفون زنده'}</span>
            </button>
          </div>

          {/* Textarea */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="متن خود را اینجا پیست کنید یا بگویید... مثلاً: «فردا صبح ساعت ۹ یک ساعت جلسه تیمی بذار، تسک گزارش هفتگی رو ببند و ۱۵۰ تومن نان و میوه خریدم ثبت کن.»"
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs leading-relaxed focus:outline-none focus:border-indigo-500 dark:text-white resize-none"
          />

          <button
            type="button"
            disabled={isProcessing || !text.trim()}
            onClick={() => invokeAssistant({ text: text.trim() })}
            className="w-full flex items-center justify-center gap-2 bg-slate-900 dark:bg-indigo-600 hover:opacity-95 disabled:opacity-40 text-white py-2.5 rounded-xl text-xs font-bold transition-all"
          >
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isProcessing ? 'در حال تحلیل هوشمند...' : 'تحلیل متن و نمایش پیش‌نمایش تغییرات'}</span>
          </button>

          {error && (
            <div className="text-xs bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {appliedMsg && (
            <div className="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 flex items-center gap-2 font-bold">
              <Check className="w-4 h-4 shrink-0" />
              <span>{appliedMsg}</span>
            </div>
          )}

          {/* Unified Preview Screen */}
          {actions && (
            <div className="border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-2xl p-3.5 space-y-3">
              {actions.summary && (
                <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">{actions.summary}</p>
              )}

              {actions.createTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    <span>تسک‌های جدید ({toPersianDigits(actions.createTasks.length)})</span>
                  </div>
                  {actions.createTasks.map((ct, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedCreate.has(idx)}
                        onChange={() => toggleInSet(setCheckedCreate, idx)}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <div className="min-w-0">
                        <div className="font-bold">{ct.title}</div>
                        <div className="text-[10px] text-slate-400">
                          {ct.targetDate ? `موعد: ${formatJalaali(ct.targetDate)} · ` : ''}
                          {ct.estimatedMinutes ? `${toPersianDigits(ct.estimatedMinutes)} دقیقه` : ''}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {actions.updateTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    به‌روزرسانی / بستن تسک‌های قبلی ({toPersianDigits(actions.updateTasks.length)})
                  </div>
                  {actions.updateTasks.map((ut, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedUpdate.has(idx)}
                        onChange={() => toggleInSet(setCheckedUpdate, idx)}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <div>
                        <div className="font-bold">{ut.title}</div>
                        <div className="text-[10px] text-slate-400">
                          {ut.updates.status === 'completed' ? 'تکمیل / بستن تسک' : ''}
                          {ut.updates.targetDate ? ` · تاریخ جدید: ${formatJalaali(ut.updates.targetDate)}` : ''}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {actions.planSlots.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    <span>برنامه‌ریزی ساعت‌ها ({toPersianDigits(actions.planSlots.length)})</span>
                  </div>
                  {actions.planSlots.map((ps, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedSlots.has(idx)}
                        onChange={() => toggleInSet(setCheckedSlots, idx)}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <div className="font-bold">
                        {ps.taskTitle} — <span className="font-mono text-blue-600">{formatJalaali(ps.date)} ساعت {toPersianDigits(ps.hour)}:۰۰</span>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {actions.createExpenses.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>ثبت خرج در «{activeWallet?.name}» ({toPersianDigits(actions.createExpenses.length)})</span>
                  </div>
                  {actions.createExpenses.map((ex, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedExp.has(idx)}
                        onChange={() => toggleInSet(setCheckedExp, idx)}
                        className="mt-0.5 accent-emerald-600"
                      />
                      <div className="flex-1 flex justify-between gap-2">
                        <span className="font-bold">{ex.title}</span>
                        <span className="font-mono text-emerald-700 font-black">
                          {toPersianDigits(ex.amount)} {activeWallet?.currencyUnit === 'toman' ? 'تومان' : 'هزار ت'}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleApplySelected}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>اعمال موارد انتخاب‌شده</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
