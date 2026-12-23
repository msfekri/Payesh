// Supabase Edge Function: voice-assistant
// Uses Google AI Studio GEMINI_API_KEY stored ONLY in Supabase Secrets.
// Handles:
//  1) Persian audio transcription (base64 audio -> Persian text)
//  2) Structured Payesh & Finance action extraction with automatic retry on 500/503
//
// Deploy instructions:
//   supabase secrets set GEMINI_API_KEY=your_google_ai_studio_key
//   supabase functions deploy voice-assistant

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PARSE_MODEL = 'gemini-3.5-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

async function fetchWithRetry(url: string, init: RequestInit, maxRetries = 3): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok || (res.status !== 500 && res.status !== 503 && res.status !== 429)) {
        return res;
      }
      lastErr = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    const waitMs = 600 * Math.pow(2, attempt);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  throw lastErr || new Error('Gemini API request failed after retries');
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

  try {
    // Verify authenticated Supabase user
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') || '';
    if (!authHeader || !supabaseUrl || !supabaseAnon) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sb = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await sb.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'احراز هویت ناموفق بود.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'کلید GEMINI_API_KEY در Secrets سوپابیس تنظیم نشده است.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    let transcript: string = typeof body.text === 'string' ? body.text.trim() : '';
    const audioBase64: string | undefined = body.audioBase64;
    const audioMimeType: string = body.audioMimeType || 'audio/webm';
    const context = body.context || {};

    // Step 1: If audio provided, transcribe Persian speech first
    if (audioBase64 && audioBase64.length > 20) {
      const transcribeUrl = `https://generativelanguage.googleapis.com/v1beta/models/${TRANSCRIBE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const tRes = await fetchWithRetry(transcribeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'این صوت فارسی را دقیق و بدون توضیح اضافه به متن فارسی تبدیل کن. اگر عدد یا مبلغی گفته شد دقیق بنویس.',
                },
                {
                  inline_data: {
                    mime_type: audioMimeType,
                    data: audioBase64,
                  },
                },
              ],
            },
          ],
        }),
      });

      if (!tRes.ok) {
        // Fallback to Flash-Lite multimodal if transcribe endpoint is unavailable on key
        const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${PARSE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const fbRes = await fetchWithRetry(fallbackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: 'این صوت فارسی را دقیق به متن فارسی تبدیل کن. فقط خود متن را برگردان.' },
                  { inline_data: { mime_type: audioMimeType, data: audioBase64 } },
                ],
              },
            ],
          }),
        });
        if (!fbRes.ok) {
          const errTxt = await fbRes.text();
          return new Response(JSON.stringify({ error: `خطا در تبدیل صوت به متن: ${errTxt}` }), {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const fbJson = await fbRes.json();
        transcript = fbJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || transcript;
      } else {
        const tJson = await tRes.json();
        transcript = tJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || transcript;
      }
    }

    if (body.mode === 'transcribe_only') {
      return new Response(JSON.stringify({ transcript }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!transcript) {
      return new Response(JSON.stringify({ error: 'متنی برای تحلیل وجود ندارد.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Step 2: Parse Persian text into structured Payesh + Finance actions
    const systemPrompt = `تو دستیار هوشمند فارسی اپلیکیشن «پایش» (برنامه‌ریزی روزانه، تسک‌ها و خرج‌های روزانه) هستی.
متن کاربر را با توجه به وضعیت فعلی او تحلیل کن و فقط یک شیء JSON معتبر برگردان (هیچ متن اضافه‌ای بیرون JSON ننویس).

تاریخ میلادی امروز کاربر: ${context.todayStr || ''}
تاریخ شمسی امروز: ${context.todayJalali || ''}
واحد پولی کیف پول فعال: ${context.currencyUnit === 'toman' ? 'تومان' : 'هزار تومان'}

لیست دسته‌بندی تسک‌ها:
${JSON.stringify(context.taskCategories || [])}

لیست تسک‌های فعال فعلی (id, title, status, targetDate, estimatedMinutes):
${JSON.stringify(context.activeTasks || [])}

لیست دسته‌بندی‌های خرج (کیف پول فعال):
${JSON.stringify(context.expenseCategories || [])}

ساختار JSON خروجی باید دقیقاً این کلیدها را داشته باشد:
{
  "summary": "خلاصه یک‌جمله‌ای فارسی از اقداماتی که فهمیدی",
  "createTasks": [
    {
      "title": "عنوان کوتاه و واضح تسک",
      "categoryId": "آیدی دسته از لیست یا null",
      "targetDate": "YYYY-MM-DD یا null (مثلاً برای امروز/فردا دقیق محاسبه کن)",
      "priority": "high | medium | low | none",
      "effortType": "focused | light | short | none",
      "estimatedMinutes": 30,
      "isRoutine": false,
      "isHardDeadline": false,
      "description": ""
    }
  ],
  "updateTasks": [
    {
      "id": "آیدی دقیق تسک از لیست فعال",
      "title": "عنوان فعلی برای نمایش",
      "updates": {
        "status": "completed | todo | expired (فقط اگر درخواست شد)",
        "targetDate": "YYYY-MM-DD یا null",
        "priority": "high | medium | low | none",
        "estimatedMinutes": 30
      }
    }
  ],
  "planSlots": [
    {
      "date": "YYYY-MM-DD",
      "hour": 10,
      "taskId": "آیدی تسک موجود یا null",
      "taskTitle": "عنوان تسک (اگر جدید است هم‌نام با createTasks باشد)",
      "plannedMinutes": 60
    }
  ],
  "createExpenses": [
    {
      "title": "عنوان خرج",
      "amount": 150,
      "priority": 3,
      "priorityGroup": "essential | normal | extra",
      "categoryId": "آیدی دسته خرج یا null",
      "categoryName": "نام دسته",
      "note": ""
    }
  ]
}
قوانین مهم:
- اگر کاربر درباره خرج یا خرید گفت، حتماً آن را در createExpenses بگذار و مبلغ را بر اساس واحد کیف پول فعال (${context.currencyUnit === 'toman' ? 'تومان' : 'هزار تومان'}) تبدیل کن. مثلاً اگر واحد هزار تومان است و گفت «۱۵۰ هزار تومن» یا «۱۵۰ تومن»، amount را 150 بگذار.
- اگر کاربر خواست تسکی را ببندد/تمام کند یا جابه‌جا کند، حتماً از آیدی دقیق لیست تسک‌های فعال استفاده کن.
- هیچ کلید خالی یا نامرتبطی نگذار؛ آرایه‌های بدون مورد را [] برگردان.`;

    const parseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${PARSE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const pRes = await fetchWithRetry(parseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: `${systemPrompt}\n\nمتن کاربر:\n"""${transcript}"""` }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.15,
        },
      }),
    });

    if (!pRes.ok) {
      const errTxt = await pRes.text();
      return new Response(JSON.stringify({ error: `خطا در تحلیل هوش مصنوعی: ${errTxt}` }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const pJson = await pRes.json();
    const rawOut = pJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = extractJsonObject(rawOut);

    return new Response(
      JSON.stringify({
        transcript,
        actions: {
          summary: parsed.summary || '',
          createTasks: Array.isArray(parsed.createTasks) ? parsed.createTasks : [],
          updateTasks: Array.isArray(parsed.updateTasks) ? parsed.updateTasks : [],
          planSlots: Array.isArray(parsed.planSlots) ? parsed.planSlots : [],
          createExpenses: Array.isArray(parsed.createExpenses) ? parsed.createExpenses : [],
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String((err as Error)?.message || 'خطای غیرمنتظره سرور') }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
