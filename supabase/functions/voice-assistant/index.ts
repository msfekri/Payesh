// Supabase Edge Function: voice-assistant (v2)
// Uses Google AI Studio GEMINI_API_KEY stored ONLY in Supabase Secrets.
// Features:
// - Structured stage/errorType/retries diagnostics on every error
// - 29-day past/future Jalali-Gregorian calendar reference (accurate "پریروز" / "پنج‌شنبه پیش")
// - Full Payesh & Finance schema: createTasks, updateTasks, deleteTasks, planSlots, executedSlots, createExpenses (with exact date!)
// - Optional audio fallback only if audioBase64 is explicitly passed; text-only mode is preferred

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PARSE_MODEL = 'gemini-3.5-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

function jsonError(
  status: number,
  stage: string,
  errorType: string,
  message: string,
  detail = '',
  retries = 0
) {
  return new Response(
    JSON.stringify({
      error: message,
      stage,
      errorType,
      retries,
      detail: detail.slice(0, 500),
    }),
    {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = 3
): Promise<{ res: Response; retries: number }> {
  let lastErr: unknown;
  let lastStatus = 0;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(url, init);
      lastStatus = res.status;
      if (res.ok || (res.status !== 500 && res.status !== 503 && res.status !== 429)) {
        return { res, retries: attempt };
      }
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < maxRetries - 1) {
      const waitMs = 600 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  const err = new Error(
    lastStatus
      ? `سرور مدل پس از ${maxRetries} تلاش با کد ${lastStatus} پاسخ نداد.`
      : `خطای شبکه در ارتباط با مدل پس از ${maxRetries} تلاش.`
  );
  (err as any).retries = maxRetries;
  (err as any).httpStatus = lastStatus;
  throw err || lastErr;
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('پاسخ هوش مصنوعی ساختار JSON معتبر نداشت.');
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let totalRetries = 0;

  try {
    // Stage: auth
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') || '';
    if (!authHeader || !supabaseUrl || !supabaseAnon) {
      return jsonError(401, 'auth', 'AUTH_MISSING', 'توکن احراز هویت ارسال نشده است. دوباره وارد حساب شوید.');
    }

    const sb = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) {
      return jsonError(401, 'auth', 'AUTH_INVALID', 'نشست کاربری معتبر نیست. لطفاً دوباره وارد حساب شوید.', userErr?.message || '');
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return jsonError(
        500,
        'config',
        'MISSING_API_KEY',
        'کلید GEMINI_API_KEY در بخش Secrets پنل Supabase تنظیم نشده است.'
      );
    }

    const body = await req.json();
    let transcript: string = typeof body.text === 'string' ? body.text.trim() : '';
    const audioBase64: string | undefined = body.audioBase64;
    const audioMimeType: string = body.audioMimeType || 'audio/webm';
    const context = body.context || {};

    // Stage 1 (optional fallback): Audio transcription only if audio explicitly provided
    if (audioBase64 && audioBase64.length > 20) {
      try {
        const transcribeUrl = `https://generativelanguage.googleapis.com/v1beta/models/${TRANSCRIBE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const { res: tRes, retries: tRetries } = await fetchWithRetry(transcribeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: 'این صوت فارسی را دقیق و بدون توضیح اضافه به متن فارسی تبدیل کن. اعداد و تاریخ‌ها را دقیق بنویس.' },
                  { inline_data: { mime_type: audioMimeType, data: audioBase64 } },
                ],
              },
            ],
          }),
        });
        totalRetries += tRetries;

        if (!tRes.ok) {
          const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${PARSE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const { res: fbRes, retries: fbRetries } = await fetchWithRetry(fallbackUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: 'این صوت فارسی را دقیق به متن فارسی تبدیل کن. فقط متن نهایی را برگردان.' },
                    { inline_data: { mime_type: audioMimeType, data: audioBase64 } },
                  ],
                },
              ],
            }),
          });
          totalRetries += fbRetries;
          if (!fbRes.ok) {
            const errTxt = await fbRes.text();
            return jsonError(502, 'transcription', `HTTP_${fbRes.status}`, 'تبدیل صوت به متن ناموفق بود.', errTxt, totalRetries);
          }
          const fbJson = await fbRes.json();
          transcript = fbJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || transcript;
        } else {
          const tJson = await tRes.json();
          transcript = tJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || transcript;
        }
      } catch (err) {
        return jsonError(
          502,
          'transcription',
          (err as any)?.httpStatus === 429 ? 'RATE_LIMIT' : 'UPSTREAM_ERROR',
          String((err as Error)?.message || 'خطا در تبدیل صوت به متن'),
          '',
          totalRetries + Number((err as any)?.retries || 0)
        );
      }
    }

    if (body.mode === 'transcribe_only') {
      return new Response(JSON.stringify({ transcript, retries: totalRetries }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!transcript) {
      return jsonError(400, 'input', 'EMPTY_TEXT', 'متنی برای تحلیل وجود ندارد.');
    }

    // Stage 2: Parse Persian text into precise Payesh + Finance structured actions
    const systemPrompt = `تو دستیار هوشمند فارسی اپلیکیشن «پایش» (برنامه‌ریزی روزانه، ثبت اجرای واقعی، مدیریت تسک‌ها و خرج‌های روزانه) هستی.
متن کاربر را با دقت تحلیل کن و فقط یک شیء JSON معتبر برگردان (هیچ متن اضافه‌ای بیرون JSON ننویس).

تاریخ میلادی امروز کاربر: ${context.todayStr || ''}
تاریخ شمسی امروز: ${context.todayJalali || ''}
واحد پولی کیف پول فعال: ${context.currencyUnit === 'toman' ? 'تومان' : 'هزار تومان'}

جدول مرجع تاریخ‌ها (۱۴ روز قبل تا ۱۴ روز بعد — برای تاریخ‌های نسبی مثل «پریروز»، «دیروز»، «سه‌شنبه پیش»، «پس‌فردا»، «جمعه» حتماً دقیق از همین جدول بردار):
${JSON.stringify(context.calendarRef || [])}

لیست دسته‌بندی تسک‌ها:
${JSON.stringify(context.taskCategories || [])}

لیست تسک‌های مرتبط و فعال فعلی (id, title, status, targetDate, estimatedMinutes, categoryId):
${JSON.stringify(context.activeTasks || [])}

لیست دسته‌بندی‌های خرج (کیف پول فعال):
${JSON.stringify(context.expenseCategories || [])}

ساختار JSON خروجی دقیقاً باید این کلیدها را داشته باشد:
{
  "summary": "خلاصه کوتاه و روشن فارسی از کارهایی که فهمیدی",
  "createTasks": [
    {
      "title": "عنوان دقیق تسک",
      "categoryId": "آیدی دسته از لیست یا null",
      "categoryName": "نام دسته",
      "targetDate": "YYYY-MM-DD یا null",
      "priority": "high | medium | low | none",
      "effortType": "focused | light | short | none",
      "estimatedMinutes": 30,
      "status": "todo | completed",
      "isRoutine": false,
      "isHardDeadline": false,
      "description": ""
    }
  ],
  "updateTasks": [
    {
      "id": "آیدی دقیق تسک از لیست فعال",
      "title": "عنوان تسک",
      "updates": {
        "status": "completed | todo | expired (فقط در صورت درخواست)",
        "targetDate": "YYYY-MM-DD یا null",
        "priority": "high | medium | low | none",
        "estimatedMinutes": 30
      }
    }
  ],
  "deleteTasks": [
    {
      "id": "آیدی دقیق تسک",
      "title": "عنوان تسک",
      "reason": "علت حذف"
    }
  ],
  "planSlots": [
    {
      "date": "YYYY-MM-DD (برای برنامه‌ریزی آینده/برنامه روز)",
      "hour": 10,
      "taskId": "آیدی تسک موجود یا null",
      "taskTitle": "عنوان تسک",
      "plannedMinutes": 60
    }
  ],
  "executedSlots": [
    {
      "date": "YYYY-MM-DD (برای کاری که قبلاً انجام شده / گزارش اجرا)",
      "hour": 9,
      "taskId": "آیدی تسک موجود یا null",
      "taskTitle": "عنوان تسک",
      "timeSpentMinutes": 60,
      "quality": "good | medium | bad"
    }
  ],
  "createExpenses": [
    {
      "title": "عنوان خرج",
      "amount": 150,
      "date": "YYYY-MM-DD (حتماً از جدول مرجع تاریخ‌ها بردار! اگر گفت پریروز تاریخ پریروز را بزن، نه امروز!)",
      "priority": 3,
      "priorityGroup": "essential | normal | extra",
      "categoryId": "آیدی دسته خرج یا null",
      "categoryName": "نام دسته خرج",
      "note": ""
    }
  ]
}

قوانین بسیار مهم:
1. فرق «برنامه‌ریزی» و «اجرا»:
   - اگر کاربر گفت «می‌خوام ساعت ۱۰ برم / برنامه‌ریزی کن برای فردا ساعت ۴» → فقط در planSlots بگذار.
   - اگر کاربر گفت «ساعت ۹ تا ۱۱ فلان کار رو انجام دادم / امروز ۲ ساعت کار کردم / دیروز عصر مطالعه کردم» → حتماً در executedSlots بگذار (نه planSlots!).
2. تاریخ خرج‌ها:
   - اگر کاربر به «دیروز»، «پریروز»، «سه روز پیش» یا روز هفته خاصی اشاره کرد، حتماً تاریخ دقیق YYYY-MM-DD همان روز را از جدول مرجع داخل فیلد "date" در createExpenses بگذار!
3. واحد مبلغ:
   - بر اساس واحد کیف پول (${context.currencyUnit === 'toman' ? 'تومان' : 'هزار تومان'}) تبدیل کن.
4. تطبیق تسک موجود:
   - اگر کاربری از تسکی نام برد که در لیست تسک‌های فعال هست، دقیقاً از id همان تسک استفاده کن و تسک تکراری نساز.
5. آرایه‌های بدون مورد را [] برگردان.`;

    const parseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${PARSE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let pRes: Response;
    try {
      const result = await fetchWithRetry(parseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { parts: [{ text: `${systemPrompt}\n\nمتن کاربر:\n"""${transcript}"""` }] },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      });
      pRes = result.res;
      totalRetries += result.retries;
    } catch (err) {
      return jsonError(
        502,
        'ai_parse',
        (err as any)?.httpStatus === 429 ? 'RATE_LIMIT' : 'UPSTREAM_ERROR',
        String((err as Error)?.message || 'خطا در اتصال به سرویس هوش مصنوعی'),
        '',
        totalRetries + Number((err as any)?.retries || 0)
      );
    }

    if (!pRes.ok) {
      const errTxt = await pRes.text();
      const errType = pRes.status === 429 ? 'RATE_LIMIT' : pRes.status === 400 ? 'BAD_REQUEST' : `HTTP_${pRes.status}`;
      return jsonError(
        502,
        'ai_parse',
        errType,
        pRes.status === 429
          ? 'محدودیت تعداد درخواست (Rate Limit) گوگل پر شده است. چند لحظه صبر کنید.'
          : `پاسخ ناموفق از سرور Gemini (کد ${pRes.status}).`,
        errTxt,
        totalRetries
      );
    }

    const pJson = await pRes.json();
    const rawOut = pJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

    let parsed: Record<string, unknown>;
    try {
      parsed = extractJsonObject(rawOut);
    } catch (err) {
      return jsonError(
        502,
        'json_parse',
        'INVALID_JSON',
        'خروجی هوش مصنوعی قابل تجزیه نبود (JSON نامعتبر). لطفاً دوباره تلاش کنید.',
        rawOut,
        totalRetries
      );
    }

    return new Response(
      JSON.stringify({
        transcript,
        retries: totalRetries,
        actions: {
          summary: parsed.summary || '',
          createTasks: Array.isArray(parsed.createTasks) ? parsed.createTasks : [],
          updateTasks: Array.isArray(parsed.updateTasks) ? parsed.updateTasks : [],
          deleteTasks: Array.isArray(parsed.deleteTasks) ? parsed.deleteTasks : [],
          planSlots: Array.isArray(parsed.planSlots) ? parsed.planSlots : [],
          executedSlots: Array.isArray(parsed.executedSlots) ? parsed.executedSlots : [],
          createExpenses: Array.isArray(parsed.createExpenses) ? parsed.createExpenses : [],
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return jsonError(
      500,
      'server',
      'UNEXPECTED_ERROR',
      'خطای غیرمنتظره در Edge Function رخ داد.',
      String((err as Error)?.message || err),
      totalRetries
    );
  }
});
