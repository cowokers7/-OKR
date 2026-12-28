import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const changeReasonSchema = {
  type: "OBJECT",
  properties: {
    period: { type: "STRING" }, factor: { type: "STRING" }, reason: { type: "STRING" }, evidence: { type: "STRING" }
  },
  required: ["period", "factor", "reason", "evidence"]
};
const growthSchema = {
  type: "OBJECT",
  properties: {
    daily: { type: "OBJECT", properties: { summary: { type: "STRING" }, growth_elements: { type: "ARRAY", items: { type: "STRING" } }, positive_signals: { type: "ARRAY", items: { type: "STRING" } }, next_focus: { type: "STRING" } }, required: ["summary","growth_elements","positive_signals","next_focus"] },
    weekly: { type: "OBJECT", properties: { summary: { type: "STRING" }, growth_elements: { type: "ARRAY", items: { type: "STRING" } }, positive_signals: { type: "ARRAY", items: { type: "STRING" } }, next_focus: { type: "STRING" } }, required: ["summary","growth_elements","positive_signals","next_focus"] },
    monthly: { type: "OBJECT", properties: { summary: { type: "STRING" }, growth_elements: { type: "ARRAY", items: { type: "STRING" } }, positive_signals: { type: "ARRAY", items: { type: "STRING" } }, next_focus: { type: "STRING" } }, required: ["summary","growth_elements","positive_signals","next_focus"] },
    change_analysis: { type: "OBJECT", properties: { summary: { type: "STRING" }, positive_reasons: { type: "ARRAY", items: changeReasonSchema }, negative_reasons: { type: "ARRAY", items: changeReasonSchema } }, required: ["summary","positive_reasons","negative_reasons"] }
  },
  required: ["daily","weekly","monthly","change_analysis"]
};
const schema = {
  type: "OBJECT",
  properties: {
    report_date: { type: "STRING", description: "보고일 YYYY-MM-DD" },
    member_name: { type: "STRING", nullable: true },
    location: { type: "STRING", nullable: true },
    campaign: { type: "STRING", nullable: true },
    monthly_actual: { type: "NUMBER", nullable: true },
    monthly_target: { type: "NUMBER", nullable: true },
    weekly_actual: { type: "NUMBER", nullable: true },
    weekly_target: { type: "NUMBER", nullable: true },
    sales: { type: "INTEGER", nullable: true },
    field_hours: { type: "NUMBER", nullable: true },
    development_amount: { type: "NUMBER", nullable: true },
    contacts: { type: "INTEGER", nullable: true },
    closes: { type: "INTEGER", nullable: true },
    good_point: { type: "STRING", nullable: true },
    improvement_point: { type: "STRING", nullable: true },
    next_action: { type: "STRING", nullable: true },
    history_uploaded: { type: "BOOLEAN", nullable: true },
    agreement_uploaded: { type: "BOOLEAN", nullable: true },
    last_codes: { type: "ARRAY", items: { type: "OBJECT", properties: {
      organization: { type: "STRING" }, code: { type: "STRING" }
    }, required: ["organization", "code"] } }
  },
  required: ["report_date","member_name","location","campaign","monthly_actual","monthly_target","weekly_actual","weekly_target","sales","field_hours","development_amount","contacts","closes","good_point","improvement_point","next_action","history_uploaded","agreement_uploaded","last_codes"]
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
async function fetchGeminiWithRetry(url: string, init: RequestInit, model: string): Promise<Response> {
  const retryableStatuses = new Set([429, 500, 502, 503, 504]);
  let lastNetworkError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, init);
      if (!retryableStatuses.has(response.status) || attempt === 3) return response;
      console.warn("Gemini transient response; retrying", { attempt, status: response.status, model });
      const retryAfterSeconds = Number(response.headers.get("retry-after") || 0);
      await response.body?.cancel().catch(() => {});
      const delayMs = retryAfterSeconds > 0
        ? Math.min(retryAfterSeconds * 1000, 2000)
        : 450 * attempt;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      lastNetworkError = error;
      if (attempt === 3) throw error;
      console.warn("Gemini network request failed; retrying", {
        attempt,
        model,
        message: error instanceof Error ? error.message : String(error),
      });
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastNetworkError instanceof Error ? lastNetworkError : new Error("Gemini request failed after retries.");
}
Deno.serve(async (req) => {
  try {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "AUTH_REQUIRED", message: "로그인이 필요합니다." }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const keyMapRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}";
  let publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  try { const keyMap = JSON.parse(keyMapRaw); publishableKey = publishableKey || keyMap.default || Object.values(keyMap)[0]; } catch { /* legacy environment */ }
  if (!supabaseUrl || !publishableKey) return json({ error: "SUPABASE_CONFIG_MISSING" }, 500);
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "INVALID_SESSION", message: "로그인 세션을 확인해 주세요." }, 401);
  const { data: profile, error: profileError } = await supabase.from("profiles").select("status").eq("id", authData.user.id).maybeSingle();
  if (profileError || profile?.status !== "approved") return json({ error: "NOT_APPROVED", message: "승인된 팀원만 AI 분석을 사용할 수 있습니다." }, 403);
  let body: { report?: unknown; mode?: unknown; scope?: unknown; reports?: unknown };
  try { body = await req.json(); } catch { return json({ error: "INVALID_JSON" }, 400); }
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "AI_NOT_CONFIGURED", message: "AI API 키가 아직 설정되지 않았습니다." }, 503);
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
  if (body.mode === "team_growth") {
    const reports = body.reports && typeof body.reports === "object" ? body.reports : null;
    if (!reports) return json({ error: "REPORTS_REQUIRED", message: "성장 분석 데이터가 없습니다." }, 400);
    const serialized = JSON.stringify(reports);
    if (serialized.length > 30000) return json({ error: "REPORTS_TOO_LONG", message: "분석 데이터가 너무 많습니다." }, 413);
    const isIndividualGrowth = body.scope === "individual";
    const growthPrompt = [
      isIndividualGrowth
        ? "당신은 한국어 펀드레이징 캠페이너를 코칭하는 개인 성장 코치입니다."
        : "당신은 한국어 펀드레이징 팀의 성장 코치입니다.",
      "입력된 업무일지 데이터만 근거로 일간·주간·월간 성장 리포트를 작성하세요.",
      "development_amount_manwon의 단위는 반드시 만원입니다. 숫자 20은 20만원이며 20억이 아닙니다. 숫자를 억원이나 원으로 임의 환산하지 마세요.",
      "개발액을 문장에 쓸 때는 입력된 수치를 그대로 만원 단위로 표현하세요. 예: 합계 20이면 20만원, 20.5이면 20만 5천원입니다.",
      "개발액 합계나 실적 수치를 언급할 때는 제공된 데이터로 직접 확인되는 값만 사용하고, 계산이 불확실하면 금액을 언급하지 마세요.",
      "summary는 핵심 흐름을 1~2문장으로 요약하세요.",
      "growth_elements에는 실제 기록에서 확인되는 행동 개선, 시도, 실행력, 대화 역량 등 성장 요소를 작성하세요.",
      "positive_signals에는 잘된 점과 실적 데이터에서 확인되는 긍정 신호를 작성하세요. 금액 단위는 반드시 원문 데이터의 만원 단위를 유지하세요.",
      "next_focus에는 비난 없이 다음 기간에 발전시킬 행동 한 가지를 구체적으로 제안하세요.",
      "데이터가 부족한 기간은 부족하다고 명시하고 성장이나 성과를 만들어내지 마세요.",
      isIndividualGrowth
        ? "한 명의 캠페이너에 대한 분석입니다. 팀이나 다른 구성원과 비교하지 말고 해당 인원의 실행 습관, 성장 흐름, 개선점에 초점을 맞추세요."
        : "개인별 순위보다 팀의 행동 패턴과 성장에 집중하세요.",
      "배열은 근거가 있을 때 최대 4개, 없으면 빈 배열입니다.",
      "change_comparison에는 실제 업무일지로 집계한 현재 기간과 직전 동일 기간의 일별 실적 합계 및 잘된 점·개선점 기록이 포함되어 있습니다.",
      "change_analysis에는 긍정적 변화의 이유와 부정적 변화의 이유를 구분하여 작성하세요. 각 이유는 period(주간 또는 월간), factor(핵심 변화 요인), reason(변화가 나타난 이유), evidence(업무일지 날짜·수치·기록에서 확인되는 근거)를 반드시 포함해야 합니다.",
      "sales, contacts, closes, field_hours, development_amount_manwon의 기간 합계를 비교하고, 누적 실적인 weekly_actual·monthly_actual은 각 기간 마지막 기록의 값끼리 비교하세요. 누적 실적을 합산하지 마세요.",
      "잘된 점과 개선점은 변화 원인을 설명하는 근거로 활용하세요. 업무일지 문장을 그대로 반복하지 말고 실제 지표 변화와 연결되는 경우에만 원인으로 설명하세요.",
      "기록 건수만으로 실적이 개선되거나 악화되었다고 판단하지 말고, 업무일지가 없는 날을 0실적으로 간주하지 마세요.",
      "비교 기간에 기록이 없거나 변화가 확인되지 않으면 해당 이유 배열은 빈 배열로 두고 summary에 비교 한계를 밝혀 주세요. 원인이나 성과를 추측하지 마세요.",
      "분석 데이터:", serialized
    ].join("\n");
    let growthResponse: Response;
    try {
      growthResponse = await fetchGeminiWithRetry(
        "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: "Return only schema-conforming JSON. Ground every statement in supplied work logs. development_amount_manwon is a number expressed in units of 10,000 KRW (만원); never reinterpret it as 억원." }] },
            contents: [{ role: "user", parts: [{ text: growthPrompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 2200, responseMimeType: "application/json", responseJsonSchema: growthSchema }
          })
        },
        model
      );
    } catch (error) {
      console.error("Gemini growth network error after retries", error instanceof Error ? error.message : String(error));
      return json({ error: "AI_NETWORK_ERROR", message: "AI 서비스 연결이 일시적으로 불안정합니다. 다시 시도해 주세요.", retryable: true }, 503);
    }
    if (!growthResponse.ok) {
      const providerError = await growthResponse.text().catch(() => "");
      console.error("Gemini growth provider error", { status: growthResponse.status, body: providerError.slice(0, 1200), model });
      if (growthResponse.status === 429) return json({ error: "AI_QUOTA_EXCEEDED", message: "AI 사용 한도에 도달했습니다. 잠시 후 다시 시도해 주세요." }, 429);
      if (growthResponse.status === 400) return json({ error: "AI_REQUEST_INVALID", message: "성장 분석 요청 형식이 AI 서비스에서 거부되었습니다." }, 502);
      if (growthResponse.status === 403) return json({ error: "AI_ACCESS_UNAVAILABLE", message: "AI API 접근 권한 또는 결제 설정을 확인해 주세요." }, 503);
      if (growthResponse.status === 404) return json({ error: "AI_MODEL_NOT_FOUND", message: "설정된 AI 모델을 찾을 수 없습니다." }, 503);
      if ([500, 502, 503, 504].includes(growthResponse.status)) return json({ error: "AI_TEMPORARILY_UNAVAILABLE", message: "AI 성장 분석 서비스가 일시적으로 혼잡합니다. 잠시 후 다시 시도해 주세요.", retryable: true }, 503);
      return json({ error: "AI_PROVIDER_ERROR", message: "AI 성장 분석 서비스에서 응답 오류가 발생했습니다." }, 503);
    }
    let growthProviderData: any;
    try { growthProviderData = await growthResponse.json(); } catch { return json({ error: "AI_INVALID_RESPONSE" }, 502); }
    const growthOutput = growthProviderData?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
    try {
      const parsed = JSON.parse(growthOutput || "");
      if (!parsed || !parsed.daily || !parsed.weekly || !parsed.monthly) throw new Error("Invalid growth report");
      if (!parsed.change_analysis) parsed.change_analysis = { summary: "업무일지 비교 결과를 확인할 수 없습니다.", positive_reasons: [], negative_reasons: [] };
      return json({ reports: { ...parsed, change_comparison: reports.change_comparison || null }, model, usage: growthProviderData.usageMetadata || null });
    } catch { return json({ error: "AI_INVALID_JSON", message: "AI가 올바른 성장 리포트 형식을 반환하지 않았습니다." }, 502); }
  }
  const report = typeof body.report === "string" ? body.report.trim() : "";
  if (!report) return json({ error: "REPORT_REQUIRED", message: "보고서 원문을 입력해 주세요." }, 400);
  if (report.length > 18000) return json({ error: "REPORT_TOO_LONG", message: "보고서 원문은 18,000자 이하로 입력해 주세요." }, 413);
  const prompt = [
    "당신은 한국어 펀드레이징 팀의 일일 실적 보고서 구조화 도우미입니다.",
    "원문에 명시된 정보만 추출하고 추측하거나 계산해 채우지 마세요.",
    "값을 찾지 못하면 문자열/숫자/불리언 필드는 null로 반환하세요. report_date만 날짜를 찾지 못하면 빈 문자열로 반환하세요.",
    "날짜는 YYYY-MM-DD, 숫자는 숫자형으로 반환하세요. 1.5 같은 소수는 그대로 유지하세요.",
    "월간목표와 주간목표의 a/b는 각각 actual/target으로 나누세요.",
    "이름과 지역이 서로 다른 줄에 있어도 연결하세요. 대괄호 안 B_ 또는 기타 접두어 뒤가 지역입니다.",
    "컨택/클로즈는 각각 정수로 추출하세요. 마지막코드 아래 기관별 코드는 last_codes 배열에 기관명과 코드로 넣으세요.",
    "잘된 점, 개선점, 다음 행동은 원문을 최대한 보존하세요. 다음 행동이 명시되지 않으면 null입니다.",
    "업로드 완료 표기는 Y/완료/업로드 등 명확한 긍정 표현만 true, N/미완료는 false, 미기재는 null입니다.",
    "campaign은 보고서에 별도 캠페인이 명시된 경우만 추출하고 없으면 null입니다.",
    "보고서 원문:", report
  ].join("\n");
  let response: Response;
  try {
    response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Return only schema-conforming JSON. Never invent missing facts." }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 1600, responseMimeType: "application/json", responseJsonSchema: schema }
      })
    });
  } catch { return json({ error: "AI_NETWORK_ERROR", message: "AI 서비스에 연결하지 못했습니다." }, 503); }
  if (!response.ok) {
    const providerError = await response.text().catch(() => "");
    console.error("Gemini report provider error", { status: response.status, body: providerError.slice(0, 1200), model });
    if (response.status === 429) return json({ error: "AI_QUOTA_EXCEEDED", message: "AI 사용 한도에 도달했습니다. 잠시 후 다시 시도해 주세요." }, 429);
    if (response.status === 403) return json({ error: "AI_ACCESS_UNAVAILABLE", message: "AI API 접근 권한 또는 결제 설정을 확인해 주세요." }, 503);
    if (response.status === 404) return json({ error: "AI_MODEL_NOT_FOUND", message: "설정된 AI 모델을 찾을 수 없습니다." }, 503);
    if (response.status === 400) return json({ error: "AI_REQUEST_INVALID", message: "AI 분석 요청 형식이 서비스에서 거부되었습니다." }, 502);
    return json({ error: "AI_PROVIDER_ERROR", message: "AI 분석 서비스에서 응답 오류가 발생했습니다. 기존 자동 인식을 사용할 수 있습니다." }, 503);
  }
  let providerData: any;
  try { providerData = await response.json(); } catch { return json({ error: "AI_INVALID_RESPONSE" }, 502); }
  const output = providerData?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
  if (!output) return json({ error: "AI_EMPTY_RESPONSE", message: "AI 분석 결과가 비어 있습니다." }, 502);
  try {
    const parsed = JSON.parse(output);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid object");
    return json({ report: parsed, model, usage: providerData.usageMetadata || null });
  } catch { return json({ error: "AI_INVALID_JSON", message: "AI가 올바른 보고서 형식을 반환하지 않았습니다." }, 502); }
  } catch (error) {
    console.error("analyze-daily-report unhandled error", error instanceof Error ? error.stack || error.message : String(error));
    return json({ error: "INTERNAL_ANALYSIS_ERROR", message: "성장 분석 처리 중 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." }, 500);
  }
});