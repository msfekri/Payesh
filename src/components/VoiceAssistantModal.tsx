import React, { useEffect, useRef, useState } from 'react';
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
  Trash2,
  Clock4,
  RefreshCw,
  Download,
  ShieldCheck,
  Edit3,
  RotateCcw,
} from 'lucide-react';
import { useAppStore, EffortType, Priority, Quality, TaskStatus } from '../store';
import { useFinanceStore, inferPriorityGroup, PriorityGroup } from '../financeStore';
import { useAuthStore } from '../authStore';
import { getSupabase } from '../lib/supabase';
import { getPublicConfig } from '../lib/config';
import { persianSimilarity } from '../lib/pruneUtils';
import {
  getTinyAsrCacheStats,
  downloadTinyAsrModels,
  startLiveTinyAsrSession,
  LiveTinyAsrController,
  TinyAsrCacheStats,
} from '../lib/tinyAsrEngine';
import { cn, formatJalaali, toPersianDigits } from '../lib/utils';

interface ProposedCreateTask {
  title: string;
  categoryId?: string | null;
  categoryName?: string;
  targetDate?: string | null;
  priority?: Priority;
  effortType?: EffortType;
  estimatedMinutes?: number;
  status?: TaskStatus;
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

interface ProposedDeleteTask {
  id: string;
  title: string;
  reason?: string;
}

interface ProposedPlanSlot {
  date: string;
  hour: number;
  taskId?: string | null;
  taskTitle: string;
  plannedMinutes?: number;
}

interface ProposedExecutedSlot {
  date: string;
  hour: number;
  taskId?: string | null;
  taskTitle: string;
  timeSpentMinutes?: number;
  quality?: Quality;
}

interface ProposedExpense {
  title: string;
  amount: number;
  date?: string; // YYYY-MM-DD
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
  deleteTasks: ProposedDeleteTask[];
  planSlots: ProposedPlanSlot[];
  executedSlots: ProposedExecutedSlot[];
  createExpenses: ProposedExpense[];
}

interface DetailedError {
  stage: 'transcription' | 'network' | 'auth' | 'ai_parse' | 'json_parse' | 'apply';
  errorType: string;
  message: string;
  detail?: string;
  retries: number;
}

interface VoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STAGE_LABELS: Record<DetailedError['stage'], string> = {
  transcription: 'تبدیل صوت به متن (آفلاین)',
  network: 'ارتباط شبکه با سرور',
  auth: 'احراز هویت حساب کاربری',
  ai_parse: 'تحلیل هوشمند در سرور AI',
  json_parse: 'تجزیه و اعتبارسنجی خروجی JSON',
  apply: 'اعمال روی برنامه',
};

function getTehranTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildCalendarReference(todayStr: string) {
  const [y, m, d] = todayStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const out: { gregorian: string; jalali: string; weekday: string; relative: string }[] = [];
  const relativeMap: Record<number, string> = {
    [-3]: 'سه روز پیش',
    [-2]: 'پریروز',
    [-1]: 'دیروز',
    [0]: 'امروز',
    [1]: 'فردا',
    [2]: 'پس‌فردا',
  };
  for (let offset = -14; offset <= 14; offset++) {
    const dt = new Date(base.getTime() + offset * 86400000);
    const greg = dt.toISOString().slice(0, 10);
    const weekday = new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      weekday: 'long',
    }).format(dt);
    out.push({
      gregorian: greg,
      jalali: formatJalaali(greg),
      weekday,
      relative: relativeMap[offset] || (offset < 0 ? `${Math.abs(offset)} روز پیش` : `${offset} روز بعد`),
    });
  }
  return out;
}

export function VoiceAssistantModal({ isOpen, onClose }: VoiceAssistantModalProps) {
  const tasks = useAppStore((s) => s.tasks);
  const categories = useAppStore((s) => s.categories);
  const dayPlans = useAppStore((s) => s.dayPlans);
  const addTask = useAppStore((s) => s.addTask);
  const updateTask = useAppStore((s) => s.updateTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const getOrCreateDayPlan = useAppStore((s) => s.getOrCreateDayPlan);
  const updateSlot = useAppStore((s) => s.updateSlot);
  const addSlot = useAppStore((s) => s.addSlot);
  const undo = useAppStore((s) => s.undo);

  const wallets = useFinanceStore((s) => s.wallets);
  const activeWalletId = useFinanceStore((s) => s.activeWalletId);
  const expenseCats = useFinanceStore((s) => s.categories);
  const addExpense = useFinanceStore((s) => s.addExpense);

  const profile = useAuthStore((s) => s.profile);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);

  const [text, setText] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [isLiveSpeech, setIsLiveSpeech] = useState(false);
  const [currentStageLabel, setCurrentStageLabel] = useState<string | null>(null);
  const [retryStatus, setRetryStatus] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [detailedError, setDetailedError] = useState<DetailedError | null>(null);
  const [applyReport, setApplyReport] = useState<{ applied: string[]; skipped: string[] } | null>(null);

  const [tinyStats, setTinyStats] = useState<TinyAsrCacheStats | null>(null);
  const [dlProgress, setDlProgress] = useState<string | null>(null);

  const [actions, setActions] = useState<ParsedActions | null>(null);
  const [expenseDateOverrides, setExpenseDateOverrides] = useState<Record<number, string>>({});
  const [checkedCreate, setCheckedCreate] = useState<Set<number>>(new Set());
  const [checkedUpdate, setCheckedUpdate] = useState<Set<number>>(new Set());
  const [checkedDelete, setCheckedDelete] = useState<Set<number>>(new Set());
  const [checkedPlanSlots, setCheckedPlanSlots] = useState<Set<number>>(new Set());
  const [checkedExecSlots, setCheckedExecSlots] = useState<Set<number>>(new Set());
  const [checkedExp, setCheckedExp] = useState<Set<number>>(new Set());

  const [liveCommitted, setLiveCommitted] = useState('');
  const [livePartial, setLivePartial] = useState('');
  const [tinyLoadingModel, setTinyLoadingModel] = useState(false);

  const liveTinyCtrlRef = useRef<LiveTinyAsrController | null>(null);
  const baseTextBeforeVoiceRef = useRef('');
  const speechRecRef = useRef<any>(null);
  const speechFinalRef = useRef('');
  const speechInterimRef = useRef('');

  useEffect(() => {
    if (isOpen) {
      void getTinyAsrCacheStats().then(setTinyStats);
    } else {
      liveTinyCtrlRef.current?.cancel();
      liveTinyCtrlRef.current = null;
      try {
        speechRecRef.current?.abort();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
      setIsRecordingLocal(false);
      setIsLiveSpeech(false);
      setLiveCommitted('');
      setLivePartial('');
      setTinyLoadingModel(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeWallet = wallets.find((w) => w.id === activeWalletId) || wallets[0];
  const todayStr = getTehranTodayStr();

  const findTaskFuzzy = (id?: string | null, title?: string) => {
    const all = useAppStore.getState().tasks;
    if (id) {
      const exact = all.find((t) => t.id === id);
      if (exact) return exact;
    }
    if (!title) return undefined;
    let best: { task: (typeof all)[0]; score: number } | null = null;
    for (const t of all) {
      const sc = persianSimilarity(t.title, title);
      if (sc >= 0.72 && (!best || sc > best.score)) {
        best = { task: t, score: sc };
      }
    }
    return best?.task;
  };

  const findCategoryFuzzy = (catId?: string | null, catName?: string, list: { id: string; name: string }[] = []) => {
    if (catId && list.some((c) => c.id === catId)) return list.find((c) => c.id === catId);
    if (!catName) return undefined;
    let best: { c: { id: string; name: string }; score: number } | null = null;
    for (const c of list) {
      const sc = persianSimilarity(c.name, catName);
      if (sc >= 0.65 && (!best || sc > best.score)) {
        best = { c, score: sc };
      }
    }
    return best?.c;
  };

  const isHourOccupied = (date: string, hour: number, type: 'planned' | 'executed'): boolean => {
    const dp = dayPlans[date];
    if (!dp) return false;
    const sec = dp.sections.find((s) => s.id === `sec-${Math.floor(hour / 6)}`);
    if (!sec) return false;
    return sec.slots.some(
      (sl) =>
        sl.hour === hour &&
        (type === 'planned' ? Boolean(sl.plannedTaskId) : Boolean(sl.executedTaskId || sl.isCompleted))
    );
  };

  const handleDownloadTinyModel = async () => {
    setIsProcessing(true);
    setDetailedError(null);
    setDlProgress('در حال دانلود مدل رسمی فارسی...');
    try {
      const res = await downloadTinyAsrModels((info) => {
        setDlProgress(`${info.fileLabel}: ${toPersianDigits(info.percent)}٪`);
      });
      if (!res.ok) {
        setDetailedError({
          stage: 'transcription',
          errorType: 'MODEL_DOWNLOAD_FAILED',
          message: res.error || 'دانلود مدل آفلاین ناموفق بود.',
          retries: 0,
        });
      }
      setTinyStats(await getTinyAsrCacheStats());
    } finally {
      setIsProcessing(false);
      setDlProgress(null);
    }
  };

  const mergeWithBase = (base: string, addition: string) => {
    const b = base.trim();
    const a = addition.trim();
    if (!b) return a;
    if (!a) return b;
    return `${b} ${a}`;
  };

  // Telegram-style LIVE offline streaming -> TinyASR WASM Session Worker -> TEXT ONLY
  const handleToggleOfflineTinyAsr = async () => {
    if (isRecordingLocal && liveTinyCtrlRef.current) {
      setIsProcessing(true);
      setCurrentStageLabel('تکمیل نهایی متن روی دستگاه (TinyASR)...');
      try {
        const ctrl = liveTinyCtrlRef.current;
        liveTinyCtrlRef.current = null;
        const finalSnap = await ctrl.stop();
        const combined = mergeWithBase(baseTextBeforeVoiceRef.current, finalSnap.fullText || finalSnap.committedText);
        if (combined) setText(combined);
      } finally {
        setIsRecordingLocal(false);
        setTinyLoadingModel(false);
        setLiveCommitted('');
        setLivePartial('');
        setIsProcessing(false);
        setCurrentStageLabel(null);
      }
      return;
    }

    // Stop live browser mic if running
    if (isLiveSpeech) {
      speechRecRef.current?.stop();
    }

    setDetailedError(null);
    setApplyReport(null);

    if (!tinyStats?.hasModel || !tinyStats?.hasVad) {
      setDetailedError({
        stage: 'transcription',
        errorType: 'MODEL_NOT_CACHED',
        message: 'مدل آفلاین فارسی (Shenava-Rizeh-v1.6) هنوز دانلود نشده است. ابتدا دکمه «دانلود» پایین را بزنید یا از میکروفون زنده مرورگر استفاده کنید.',
        retries: 0,
      });
      return;
    }

    if (!tinyStats?.hasWasmRuntime) {
      setDetailedError({
        stage: 'transcription',
        errorType: 'WASM_RUNTIME_MISSING',
        message: 'فایل‌های tinyasr.js و tinyasr.wasm در مسیر public/tinyasr/ بارگذاری نشده‌اند. صفحه را یک‌بار رفرش سخت (Ctrl+Shift+R) کنید یا از میکروفون زنده استفاده کنید.',
        retries: 0,
      });
      return;
    }

    baseTextBeforeVoiceRef.current = text;
    setLiveCommitted('');
    setLivePartial('');
    setTinyLoadingModel(true);
    setIsRecordingLocal(true);

    try {
      const ctrl = await startLiveTinyAsrSession({
        onReady: () => {
          setTinyLoadingModel(false);
        },
        onUpdate: (snap) => {
          setLiveCommitted(snap.committedText);
          setLivePartial([snap.openText, snap.tailText].filter(Boolean).join(' '));
          const combined = mergeWithBase(baseTextBeforeVoiceRef.current, snap.fullText);
          if (combined) setText(combined);
        },
        onError: (errMsg) => {
          setTinyLoadingModel(false);
          setIsRecordingLocal(false);
          liveTinyCtrlRef.current?.cancel();
          liveTinyCtrlRef.current = null;
          setDetailedError({
            stage: 'transcription',
            errorType: 'TINYASR_LIVE_ERROR',
            message: errMsg,
            retries: 0,
          });
        },
      });
      liveTinyCtrlRef.current = ctrl;
    } catch (err) {
      setTinyLoadingModel(false);
      setIsRecordingLocal(false);
      setDetailedError({
        stage: 'transcription',
        errorType: 'MIC_OR_WASM_INIT',
        message: 'راه‌اندازی ضبط زنده آفلاین (TinyASR) ناموفق بود.',
        detail: String((err as Error)?.message || err),
        retries: 0,
      });
    }
  };

  // Chrome Windows / Android live SpeechRecognition (fixes lost interim text on stop!)
  const handleToggleLiveSpeech = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setDetailedError({
        stage: 'transcription',
        errorType: 'UNSUPPORTED_BROWSER',
        message: 'میکروفون زنده در این مرورگر پشتیبانی نمی‌شود. می‌توانید از دکمه TinyASR یا تایپ متنی استفاده کنید.',
        retries: 0,
      });
      return;
    }

    if (isLiveSpeech) {
      const captured = mergeWithBase(speechFinalRef.current, speechInterimRef.current);
      if (captured) {
        setText(mergeWithBase(baseTextBeforeVoiceRef.current, captured));
      }
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      setIsLiveSpeech(false);
      setLiveCommitted('');
      setLivePartial('');
      return;
    }

    if (isRecordingLocal && liveTinyCtrlRef.current) {
      liveTinyCtrlRef.current.cancel();
      liveTinyCtrlRef.current = null;
      setIsRecordingLocal(false);
      setTinyLoadingModel(false);
    }

    setDetailedError(null);
    setApplyReport(null);
    baseTextBeforeVoiceRef.current = text;
    speechFinalRef.current = '';
    speechInterimRef.current = '';
    setLiveCommitted('');
    setLivePartial('');

    const rec = new SpeechRec();
    rec.lang = 'fa-IR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event: any) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = (res?.[0]?.transcript || '').trim();
        if (!transcript) continue;
        if (res.isFinal) {
          finals += transcript + ' ';
        } else {
          interims += transcript + ' ';
        }
      }
      speechFinalRef.current = finals.trim();
      speechInterimRef.current = interims.trim();
      setLiveCommitted(speechFinalRef.current);
      setLivePartial(speechInterimRef.current);
      const liveFull = mergeWithBase(speechFinalRef.current, speechInterimRef.current);
      setText(mergeWithBase(baseTextBeforeVoiceRef.current, liveFull));
    };

    rec.onerror = (ev: any) => {
      const errCode = String(ev?.error || '');
      if (errCode === 'no-speech' || errCode === 'aborted') return;
      const persianHints: Record<string, string> = {
        network: 'کروم برای تشخیص زنده به سرویس گوگل دسترسی نداشت (فیلترشکن یا اینترنت را بررسی کنید، یا از دکمه آفلاین TinyASR استفاده کنید).',
        'not-allowed': 'دسترسی به میکروفون در مرورگر مسدود شده است (آیکون قفل کنار آدرس سایت را بزنید).',
        'service-not-allowed': 'سرویس تشخیص گفتار مرورگر مجاز نیست؛ از دکمه آفلاین TinyASR استفاده کنید.',
        'audio-capture': 'هیچ میکروفونی روی دستگاه پیدا نشد یا در برنامه دیگری مشغول است.',
      };
      setIsLiveSpeech(false);
      setDetailedError({
        stage: 'transcription',
        errorType: errCode.toUpperCase() || 'SPEECH_ERROR',
        message: persianHints[errCode] || `خطا در میکروفون زنده مرورگر: ${errCode}`,
        retries: 0,
      });
    };

    rec.onend = () => {
      // Always flush any remaining interim words so nothing spoken is lost!
      const captured = mergeWithBase(speechFinalRef.current, speechInterimRef.current);
      if (captured) {
        setText(mergeWithBase(baseTextBeforeVoiceRef.current, captured));
      }
      setIsLiveSpeech(false);
      setLiveCommitted('');
      setLivePartial('');
    };

    speechRecRef.current = rec;
    try {
      rec.start();
      setIsLiveSpeech(true);
    } catch (err) {
      setIsLiveSpeech(false);
      setDetailedError({
        stage: 'transcription',
        errorType: 'SPEECH_START_FAILED',
        message: 'شروع میکروفون زنده ناموفق بود.',
        detail: String((err as Error)?.message || err),
        retries: 0,
      });
    }
  };

  // Text-only analysis with smart task matching, 29-day calendar, and transparent retry reporting
  const handleAnalyzeText = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const sb = getSupabase();
    if (!sb || !profile) {
      setDetailedError({
        stage: 'auth',
        errorType: 'NOT_LOGGED_IN',
        message: 'برای تحلیل هوشمند با سرور، ابتدا وارد حساب کاربری شوید.',
        retries: 0,
      });
      return;
    }
    if (!navigator.onLine) {
      setDetailedError({
        stage: 'network',
        errorType: 'OFFLINE',
        message: 'اینترنت قطع است. متن شما محفوظ است؛ به محض اتصال دوباره دکمه «تحلیل» را بزنید.',
        retries: 0,
      });
      return;
    }

    setIsProcessing(true);
    setDetailedError(null);
    setApplyReport(null);
    setRetryStatus(0);

    // Smart relevance ranking over ALL active tasks (fixes the old .slice(0, 60) blind spot!)
    const activePool = tasks.filter((t) => !t.isArchived && t.status !== 'expired');
    const scoredTasks = activePool
      .map((t) => {
        const sim = persianSimilarity(t.title, trimmed);
        const isToday = t.targetDate === todayStr ? 0.35 : 0;
        const isTodo = t.status === 'todo' ? 0.1 : 0;
        return { t, score: sim * 2 + isToday + isTodo };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 120)
      .map(({ t }) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        targetDate: t.targetDate,
        estimatedMinutes: t.estimatedMinutes,
        categoryId: t.categoryId,
      }));

    const walletExpCats = expenseCats
      .filter((c) => c.walletId === activeWallet?.id)
      .map((c) => ({ id: c.id, name: c.name }));

    const context = {
      todayStr,
      todayJalali: formatJalaali(todayStr),
      calendarRef: buildCalendarReference(todayStr),
      currencyUnit: activeWallet?.currencyUnit || 'thousand_toman',
      taskCategories: categories.map((c) => ({ id: c.id, name: c.name })),
      activeTasks: scoredTasks,
      expenseCategories: walletExpCats,
    };

    const fnName = getPublicConfig().AI_FUNCTION_NAME || 'voice-assistant';
    const maxClientRetries = 2;

    try {
      for (let attempt = 0; attempt <= maxClientRetries; attempt++) {
        setRetryStatus(attempt);
        setCurrentStageLabel(
          attempt === 0
            ? 'ارسال فقط متن به سرور هوش مصنوعی و تحلیل...'
            : `تلاش مجدد خودکار (${toPersianDigits(attempt)} از ${toPersianDigits(maxClientRetries)})...`
        );

        try {
          const { data, error: fnErr } = await sb.functions.invoke(fnName, {
            body: { text: trimmed, context },
          });

          if (fnErr) {
            let errBody: any = null;
            try {
              if ((fnErr as any).context?.json) {
                errBody = await (fnErr as any).context.json();
              }
            } catch {
              // ignore
            }
            const statusCode = (fnErr as any).context?.status || 0;
            const retryable = statusCode === 0 || statusCode === 429 || statusCode >= 500;
            if (retryable && attempt < maxClientRetries) {
              await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
              continue;
            }
            setDetailedError({
              stage: (errBody?.stage as DetailedError['stage']) || (statusCode === 401 ? 'auth' : 'ai_parse'),
              errorType: errBody?.errorType || (statusCode ? `HTTP_${statusCode}` : 'FUNCTION_INVOKE_ERROR'),
              message: errBody?.error || fnErr.message || 'خطا در فراخوانی سرویس هوشمند.',
              detail: errBody?.detail || '',
              retries: attempt + Number(errBody?.retries || 0),
            });
            return;
          }

          if (data?.error) {
            setDetailedError({
              stage: (data.stage as DetailedError['stage']) || 'ai_parse',
              errorType: data.errorType || 'AI_ERROR',
              message: data.error,
              detail: data.detail || '',
              retries: attempt + Number(data.retries || 0),
            });
            return;
          }

          const raw = data?.actions || {};
          const parsed: ParsedActions = {
            summary: raw.summary || '',
            createTasks: Array.isArray(raw.createTasks) ? raw.createTasks : [],
            updateTasks: Array.isArray(raw.updateTasks) ? raw.updateTasks : [],
            deleteTasks: Array.isArray(raw.deleteTasks) ? raw.deleteTasks : [],
            planSlots: Array.isArray(raw.planSlots) ? raw.planSlots : [],
            executedSlots: Array.isArray(raw.executedSlots) ? raw.executedSlots : [],
            createExpenses: Array.isArray(raw.createExpenses) ? raw.createExpenses : [],
          };

          const expDates: Record<number, string> = {};
          parsed.createExpenses.forEach((ex, idx) => {
            expDates[idx] = ex.date && /^\d{4}-\d{2}-\d{2}$/.test(ex.date) ? ex.date : todayStr;
          });

          setActions(parsed);
          setExpenseDateOverrides(expDates);
          setCheckedCreate(new Set(parsed.createTasks.map((_, i) => i)));
          setCheckedUpdate(new Set(parsed.updateTasks.map((_, i) => i)));
          setCheckedDelete(new Set()); // Delete unchecked by default for safety!
          setCheckedPlanSlots(new Set(parsed.planSlots.map((_, i) => i)));
          setCheckedExecSlots(new Set(parsed.executedSlots.map((_, i) => i)));
          setCheckedExp(new Set(parsed.createExpenses.map((_, i) => i)));
          return;
        } catch (err) {
          if (attempt < maxClientRetries) {
            await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
            continue;
          }
          setDetailedError({
            stage: 'network',
            errorType: 'NETWORK_EXCEPTION',
            message: 'ارتباط با سرور هوش مصنوعی برقرار نشد.',
            detail: String((err as Error)?.message || err),
            retries: attempt,
          });
          return;
        }
      }
    } finally {
      setIsProcessing(false);
      setCurrentStageLabel(null);
    }
  };

  const handleApplySelected = async () => {
    if (!actions) return;
    const applied: string[] = [];
    const skipped: string[] = [];
    const titleToNewTaskId = new Map<string, string>();

    try {
      // 1. Create tasks
      const beforeIds = new Set(useAppStore.getState().tasks.map((t) => t.id));
      actions.createTasks.forEach((ct, idx) => {
        if (!checkedCreate.has(idx)) return;
        const cat = findCategoryFuzzy(ct.categoryId, ct.categoryName, categories);
        addTask({
          title: ct.title,
          categoryId: cat?.id || null,
          parentId: null,
          isRoutine: Boolean(ct.isRoutine),
          isDetailed: false,
          effortType: ct.effortType || 'none',
          status: ct.status === 'completed' ? 'completed' : 'todo',
          priority: ct.priority || 'none',
          description: ct.description || '',
          targetDate: ct.targetDate || null,
          isHardDeadline: Boolean(ct.isHardDeadline),
          estimatedMinutes: Number(ct.estimatedMinutes || 0),
        });
        const latest = useAppStore.getState().tasks.find((t) => !beforeIds.has(t.id) && t.title === ct.title);
        if (latest) {
          beforeIds.add(latest.id);
          titleToNewTaskId.set(ct.title.trim(), latest.id);
        }
        applied.push(`ساخت تسک «${ct.title}»`);
      });

      // 2. Update tasks (with fuzzy fallback!)
      actions.updateTasks.forEach((ut, idx) => {
        if (!checkedUpdate.has(idx)) return;
        const match = findTaskFuzzy(ut.id, ut.title);
        if (!match) {
          skipped.push(`ویرایش «${ut.title}» (تسک متناظر پیدا نشد)`);
          return;
        }
        updateTask(match.id, ut.updates);
        applied.push(`ویرایش تسک «${match.title}»`);
      });

      // 3. Delete tasks (explicitly checked)
      actions.deleteTasks.forEach((dt, idx) => {
        if (!checkedDelete.has(idx)) return;
        const match = findTaskFuzzy(dt.id, dt.title);
        if (!match) {
          skipped.push(`حذف «${dt.title}» (تسک پیدا نشد)`);
          return;
        }
        deleteTask(match.id);
        applied.push(`حذف تسک «${match.title}»`);
      });

      // 4. Planned slots
      actions.planSlots.forEach((ps, idx) => {
        if (!checkedPlanSlots.has(idx)) return;
        const resolvedId =
          titleToNewTaskId.get((ps.taskTitle || '').trim()) ||
          findTaskFuzzy(ps.taskId, ps.taskTitle)?.id;
        if (!ps.date || ps.hour === undefined || !resolvedId) {
          skipped.push(`برنامه ساعت ${toPersianDigits(ps.hour)} «${ps.taskTitle}» (تسک متناظر پیدا نشد)`);
          return;
        }
        const plan = getOrCreateDayPlan(ps.date);
        const secId = `sec-${Math.floor(ps.hour / 6)}`;
        const sec = plan.sections.find((s) => s.id === secId);
        if (!sec) {
          skipped.push(`برنامه «${ps.taskTitle}» (بخش روز نامعتبر)`);
          return;
        }
        const emptySlot = sec.slots.find((sl) => sl.hour === ps.hour && !sl.plannedTaskId);
        if (emptySlot) {
          updateSlot(ps.date, secId, emptySlot.id, {
            plannedTaskId: resolvedId,
            plannedMinutes: ps.plannedMinutes || 60,
          });
        } else {
          addSlot(ps.date, secId, ps.hour);
          const updatedSec = useAppStore.getState().dayPlans[ps.date]?.sections.find((s) => s.id === secId);
          const created = updatedSec?.slots.filter((sl) => sl.hour === ps.hour).slice(-1)[0];
          if (created) {
            updateSlot(ps.date, secId, created.id, {
              plannedTaskId: resolvedId,
              plannedMinutes: ps.plannedMinutes || 30,
            });
          }
        }
        applied.push(`برنامه «${ps.taskTitle}» (${formatJalaali(ps.date)} ساعت ${toPersianDigits(ps.hour)}:۰۰)`);
      });

      // 5. Executed slots (NEW!)
      actions.executedSlots.forEach((es, idx) => {
        if (!checkedExecSlots.has(idx)) return;
        const resolvedId =
          titleToNewTaskId.get((es.taskTitle || '').trim()) ||
          findTaskFuzzy(es.taskId, es.taskTitle)?.id;
        if (!es.date || es.hour === undefined || !resolvedId) {
          skipped.push(`ثبت اجرای «${es.taskTitle}» (تسک متناظر پیدا نشد)`);
          return;
        }
        const plan = getOrCreateDayPlan(es.date);
        const secId = `sec-${Math.floor(es.hour / 6)}`;
        const sec = plan.sections.find((s) => s.id === secId);
        if (!sec) return;
        const emptySlot = sec.slots.find((sl) => sl.hour === es.hour && !sl.executedTaskId);
        if (emptySlot) {
          updateSlot(es.date, secId, emptySlot.id, {
            executedTaskId: resolvedId,
            timeSpentMinutes: es.timeSpentMinutes || 60,
            quality: es.quality || 'good',
            isCompleted: true,
          });
        } else {
          addSlot(es.date, secId, es.hour);
          const updatedSec = useAppStore.getState().dayPlans[es.date]?.sections.find((s) => s.id === secId);
          const created = updatedSec?.slots.filter((sl) => sl.hour === es.hour).slice(-1)[0];
          if (created) {
            updateSlot(es.date, secId, created.id, {
              executedTaskId: resolvedId,
              timeSpentMinutes: es.timeSpentMinutes || 60,
              quality: es.quality || 'good',
              isCompleted: true,
            });
          }
        }
        applied.push(`ثبت اجرا «${es.taskTitle}» (${formatJalaali(es.date)}، ${toPersianDigits(es.timeSpentMinutes || 60)} دقیقه)`);
      });

      // 6. Expenses (WITH EXACT DATE!)
      const walletExpCats = expenseCats.filter((c) => c.walletId === activeWallet?.id);
      for (let i = 0; i < actions.createExpenses.length; i++) {
        if (!checkedExp.has(i)) continue;
        const ex = actions.createExpenses[i];
        const cat = findCategoryFuzzy(ex.categoryId, ex.categoryName, walletExpCats);
        const chosenDate = expenseDateOverrides[i] || ex.date || todayStr;
        const p = Math.min(5, Math.max(1, Number(ex.priority || 3))) as 1 | 2 | 3 | 4 | 5;
        await addExpense({
          walletId: activeWallet?.id,
          title: ex.title,
          amount: Number(ex.amount || 0),
          priority: p,
          priorityGroup: ex.priorityGroup || inferPriorityGroup(p),
          categoryId: cat?.id || null,
          categoryName: cat?.name || ex.categoryName || '',
          note: ex.note || '',
          occurredAt: chosenDate,
        });
        applied.push(`ثبت خرج «${ex.title}» (${formatJalaali(chosenDate)})`);
      }

      setApplyReport({ applied, skipped });
      setActions(null);
      setText('');
    } catch (err) {
      setDetailedError({
        stage: 'apply',
        errorType: 'APPLY_EXCEPTION',
        message: 'هنگام اعمال تغییرات خطایی رخ داد.',
        detail: String((err as Error)?.message || err),
        retries: 0,
      });
    }
  };

  const toggleInSet = (setter: React.Dispatch<React.SetStateAction<Set<number>>>, idx: number) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const totalSelected =
    checkedCreate.size +
    checkedUpdate.size +
    checkedDelete.size +
    checkedPlanSlots.size +
    checkedExecSlots.size +
    checkedExp.size;

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-indigo-50/70 to-white dark:from-indigo-950/30 dark:to-slate-900">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">دستیار آفلاین‌محور پایش و خرج‌ها</h2>
              <p className="text-[10px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>فقط متن برای سرور AI ارسال می‌شود (صوت در دستگاه می‌ماند)</span>
              </p>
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
              <span>برای تحلیل متن با سرور AI وارد حساب کاربری شوید (تبدیل صوت به متن روی دستگاه همچنان کار می‌کند).</span>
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

          {/* Voice Input Buttons (Local TinyASR + Live Browser STT) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void handleToggleOfflineTinyAsr()}
              className={cn(
                'py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors',
                isRecordingLocal
                  ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                  : 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-200 dark:border-purple-800'
              )}
            >
              {isRecordingLocal ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isRecordingLocal ? 'پایان ضبط (TinyASR)' : 'ضبط آفلاین (TinyASR)'}</span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleToggleLiveSpeech}
              className={cn(
                'py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-colors',
                isLiveSpeech
                  ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
              )}
            >
              {isLiveSpeech ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isLiveSpeech ? 'توقف میکروفون زنده' : 'میکروفون زنده (fa-IR)'}</span>
            </button>
          </div>

          {/* One-time TinyASR download helper */}
          {tinyStats && !(tinyStats.hasModel && tinyStats.hasVad) && (
            <div className="rounded-xl bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200/80 dark:border-purple-900 p-2.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-purple-900 dark:text-purple-200">
                {dlProgress || 'مدل فارسی Shenava-Rizeh (~۳۶MB) یک‌بار برای همیشه دانلود می‌شود.'}
              </span>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void handleDownloadTinyModel()}
                className="shrink-0 bg-purple-600 hover:bg-purple-700 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>دانلود</span>
              </button>
            </div>
          )}

          {/* Telegram-style live streaming transcript ribbon */}
          {(isRecordingLocal || isLiveSpeech) && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span>
                  {tinyLoadingModel
                    ? 'در حال بارگذاری مدل آفلاین روی دستگاه (می‌توانید همین الان صحبت کنید)...'
                    : isRecordingLocal
                    ? 'پخش زنده آفلاین TinyASR — کلمات در حال اصلاح هم‌زمان:'
                    : 'پخش زنده میکروفون مرورگر (fa-IR):'}
                </span>
              </div>
              <div className="leading-relaxed min-h-[1.4rem]">
                {liveCommitted || livePartial ? (
                  <>
                    <span className="text-slate-900 dark:text-white font-medium">{liveCommitted}</span>
                    {livePartial && (
                      <span className="text-indigo-600/80 dark:text-indigo-300/80 italic">
                        {liveCommitted ? ' ' : ''}
                        {livePartial}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-slate-400 text-[11px]">در حال گوش دادن... صحبت کنید.</span>
                )}
              </div>
            </div>
          )}

          {/* Text Input Box */}
          <div className="space-y-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder="متن خود را بنویسید یا از تلگرام/میکروفون بیاورید... مثلاً: پریروز ۱۸۰ تومن خرج نان و لبنیات کردم، امروز صبح ۹ تا ۱۱ روی گزارش کار کردم، فردا ساعت ۴ جلسه بذار."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <button
              type="button"
              disabled={isProcessing || !text.trim()}
              onClick={() => void handleAnalyzeText()}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{currentStageLabel || 'تحلیل متن و نمایش پیش‌نمایش'}</span>
            </button>

            {isProcessing && retryStatus > 0 && (
              <div className="text-[10px] text-center text-indigo-600 font-bold">
                تعداد تلاش مجدد خودکار: {toPersianDigits(retryStatus)}
              </div>
            )}
          </div>

          {/* Structured Error Diagnostics Card */}
          {detailedError && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3.5 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>خطا در مرحله: {STAGE_LABELS[detailedError.stage]}</span>
                </div>
                <span className="text-[10px] font-mono bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200 px-1.5 py-0.5 rounded">
                  {detailedError.errorType}
                </span>
              </div>
              <p className="text-rose-900 dark:text-rose-100 leading-relaxed">{detailedError.message}</p>
              <div className="flex items-center justify-between text-[10px] text-rose-700 dark:text-rose-300">
                <span>تعداد تلاش‌ها: {toPersianDigits(detailedError.retries + 1)}</span>
                {text.trim() && detailedError.stage !== 'transcription' && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeText()}
                    className="flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg font-bold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>تلاش مجدد</span>
                  </button>
                )}
              </div>
              {detailedError.detail && (
                <pre className="text-[10px] bg-white/70 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-800 rounded-lg p-2 overflow-x-auto text-left dir-ltr font-mono">
                  {detailedError.detail}
                </pre>
              )}
            </div>
          )}

          {/* Detailed Apply Report */}
          {applyReport && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>{toPersianDigits(applyReport.applied.length)} اقدام با موفقیت اعمال شد</span>
                </div>
                <button
                  type="button"
                  onClick={undo}
                  className="text-[10px] font-bold flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 text-white hover:bg-amber-600"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>آندو</span>
                </button>
              </div>
              <ul className="space-y-0.5 text-[11px] text-emerald-800 dark:text-emerald-300 list-disc pr-4">
                {applyReport.applied.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
              {applyReport.skipped.length > 0 && (
                <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800 text-[11px] text-amber-800 dark:text-amber-300">
                  <div className="font-bold mb-1">موارد اعمال‌نشده ({toPersianDigits(applyReport.skipped.length)}):</div>
                  <ul className="list-disc pr-4 space-y-0.5">
                    {applyReport.skipped.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Rich Visual Preview Before Apply */}
          {actions && (
            <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-950/20 p-3.5 space-y-3">
              {actions.summary && (
                <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200 bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-800 rounded-xl p-2.5">
                  {actions.summary}
                </div>
              )}

              {/* Create Tasks */}
              {actions.createTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>ساخت تسک جدید ({toPersianDigits(actions.createTasks.length)})</span>
                  </div>
                  {actions.createTasks.map((ct, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800 rounded-xl p-2.5 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedCreate.has(idx)}
                        onChange={() => toggleInSet(setCheckedCreate, idx)}
                        className="mt-0.5 accent-violet-600"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-bold text-slate-900 dark:text-white">{ct.title}</div>
                        <div className="flex flex-wrap gap-1 text-[10px]">
                          {ct.categoryName && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                              دسته: {ct.categoryName}
                            </span>
                          )}
                          {ct.targetDate && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              موعد: {formatJalaali(ct.targetDate)}
                            </span>
                          )}
                          {ct.estimatedMinutes ? (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              تخمین: {toPersianDigits(ct.estimatedMinutes)} دقیقه
                            </span>
                          ) : null}
                          {ct.status === 'completed' && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">تکمیل‌شده</span>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Update Tasks */}
              {actions.updateTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>به‌روزرسانی / بستن تسک قبلی ({toPersianDigits(actions.updateTasks.length)})</span>
                  </div>
                  {actions.updateTasks.map((ut, idx) => {
                    const matched = findTaskFuzzy(ut.id, ut.title);
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl p-2.5 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checkedUpdate.has(idx)}
                          onChange={() => toggleInSet(setCheckedUpdate, idx)}
                          className="mt-0.5 accent-amber-600"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="font-bold">{matched ? matched.title : ut.title}</div>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {!matched && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">تسک متناظر یافت نشد!</span>
                            )}
                            {ut.updates.status === 'completed' && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">← تکمیل و بستن</span>
                            )}
                            {ut.updates.targetDate && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                ← تاریخ جدید: {formatJalaali(ut.updates.targetDate)}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Delete Tasks (Unchecked by default for safety) */}
              {actions.deleteTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف تسک (برای امنیت پیش‌فرض خاموش است)</span>
                  </div>
                  {actions.deleteTasks.map((dt, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-xl p-2.5 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checkedDelete.has(idx)}
                        onChange={() => toggleInSet(setCheckedDelete, idx)}
                        className="mt-0.5 accent-rose-600"
                      />
                      <div>
                        <div className="font-bold text-rose-900 dark:text-rose-200">{dt.title}</div>
                        {dt.reason && <div className="text-[10px] text-rose-600">{dt.reason}</div>}
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Planned Slots (Blue) */}
              {actions.planSlots.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>برنامه‌ریزی آینده — مقصد: ستون برنامه ({toPersianDigits(actions.planSlots.length)})</span>
                  </div>
                  {actions.planSlots.map((ps, idx) => {
                    const busy = isHourOccupied(ps.date, ps.hour, 'planned');
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-xl p-2.5 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checkedPlanSlots.has(idx)}
                          onChange={() => toggleInSet(setCheckedPlanSlots, idx)}
                          className="mt-0.5 accent-blue-600"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="font-bold">{ps.taskTitle}</div>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-mono">
                              {formatJalaali(ps.date)} · ساعت {toPersianDigits(ps.hour)}:۰۰
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {toPersianDigits(ps.plannedMinutes || 60)} دقیقه
                            </span>
                            {busy && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                این ساعت پر است (کنارش اضافه می‌شود)
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Executed Slots (Green) */}
              {actions.executedSlots.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1">
                    <Clock4 className="w-3.5 h-3.5" />
                    <span>ثبت کار انجام‌شده — مقصد: ستون اجرا ({toPersianDigits(actions.executedSlots.length)})</span>
                  </div>
                  {actions.executedSlots.map((es, idx) => {
                    const busy = isHourOccupied(es.date, es.hour, 'executed');
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2 bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded-xl p-2.5 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checkedExecSlots.has(idx)}
                          onChange={() => toggleInSet(setCheckedExecSlots, idx)}
                          className="mt-0.5 accent-teal-600"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="font-bold">{es.taskTitle}</div>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 font-mono">
                              {formatJalaali(es.date)} · ساعت {toPersianDigits(es.hour)}:۰۰
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                              مدت: {toPersianDigits(es.timeSpentMinutes || 60)} دقیقه
                            </span>
                            {busy && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                این ساعت ثبت قبلی دارد
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Expenses with editable exact date! */}
              {actions.createExpenses.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>ثبت خرج در کیف پول «{activeWallet?.name}» ({toPersianDigits(actions.createExpenses.length)})</span>
                  </div>
                  {actions.createExpenses.map((ex, idx) => {
                    const chosenDate = expenseDateOverrides[idx] || ex.date || todayStr;
                    return (
                      <div
                        key={idx}
                        className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl p-2.5 text-xs space-y-2"
                      >
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checkedExp.has(idx)}
                            onChange={() => toggleInSet(setCheckedExp, idx)}
                            className="mt-0.5 accent-emerald-600"
                          />
                          <div className="flex-1 flex justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold">{ex.title}</div>
                              <div className="text-[10px] text-slate-500">
                                {ex.categoryName ? `دسته: ${ex.categoryName} · ` : ''}اولویت {toPersianDigits(ex.priority || 3)}
                              </div>
                            </div>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300 font-black shrink-0">
                              {toPersianDigits(ex.amount)} {activeWallet?.currencyUnit === 'toman' ? 'تومان' : 'هزار ت'}
                            </span>
                          </div>
                        </label>
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-emerald-100 dark:border-slate-800 text-[10px]">
                          <span className="text-emerald-800 dark:text-emerald-300 font-bold">
                            تاریخ ثبت: {formatJalaali(chosenDate)}
                          </span>
                          <input
                            type="date"
                            value={chosenDate}
                            onChange={(e) =>
                              setExpenseDateOverrides((prev) => ({ ...prev, [idx]: e.target.value }))
                            }
                            className="border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 bg-slate-50 dark:bg-slate-800 font-mono text-[10px]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={totalSelected === 0}
                onClick={() => void handleApplySelected()}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>اعمال {toPersianDigits(totalSelected)} مورد انتخاب‌شده</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
