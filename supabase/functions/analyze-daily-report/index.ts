import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const changeReasonSchema = {
  type: "OBJECT",
  properties: { period: { type: "STRING" }, factor: { type: "STRING" }, reason: { type: "STRING" }, evidence: { type: "STRING" } },
  required: ["period", "factor", "reason", "evidence"]
};
const dailyRiseEventSchema = {
  type: "OBJECT",
  properties: { previous_date: { type: "STRING" }, date: { type: "STRING" }, raised_metrics: { type: "ARRAY", items: { type: "STRING" } }, reason: { type: "STRING" }, evidence: { type: "STRING" }, next_action: { type: "STRING" } },
  required: ["previous_date", "date", "raised_metrics", "reason", "evidence", "next_action"]
};
const dailyDropEventSchema = {
  type: "OBJECT",
  properties: { previous_date: { type: "STRING" }, date: { type: "STRING" }, dropped_metrics: { type: "ARRAY", items: { type: "STRING" } }, reason: { type: "STRING" }, evidence: { type: "STRING" }, next_action: { type: "STRING" } },
  required: ["previous_date", "date", "dropped_metrics", "reason", "evidence", "next_action"]
};
const growthSchema = {
  type: "OBJECT",
  properties: {
    monthly: { type: "OBJECT", properties: { summary: { type: "STRING" }, growth_elements: { type: "ARRAY", items: { type: "STRING" } }, positive_signals: { type: "ARRAY", items: { type: "STRING" } }, next_focus: { type: "STRING" } }, required: ["summary","growth_elements","positive_signals","next_focus"] },
    change_analysis: { type: "OBJECT", properties: {
      summary: { type: "STRING" },
      positive_reasons: { type: "ARRAY", items: changeReasonSchema },
      negative_reasons: { type: "ARRAY", items: changeReasonSchema },
      daily_rise_analysis: { type: "OBJECT", properties: { detected: { type: "BOOLEAN" }, summary: { type: "STRING" }, rise_events: { type: "ARRAY", items: dailyRiseEventSchema } }, required: ["detected","summary","rise_events"] },
      daily_drop_analysis: { type: "OBJECT", properties: { detected: { type: "BOOLEAN" }, summary: { type: "STRING" }, drop_events: { type: "ARRAY", items: dailyDropEventSchema } }, required: ["detected","summary","drop_events"] }
    }, required: ["summary","positive_reasons","negative_reasons","daily_rise_analysis","daily_drop_analysis"] }
  },
  required: ["monthly","change_analysis"]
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
    const monthlyRows = Array.isArray((reports as any).monthly) ? (reports as any).monthly : [];
    const weekendRows = monthlyRows.filter((row: any) => {
      const date = String(row?.date || "");
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) return false;
      const day = new Date(date + "T00:00:00Z").getUTCDay();
      return day === 0 || day === 6;
    });
    const weekendWork = {
      workday_count: weekendRows.length,
      dates: weekendRows.map((row: any) => String(row.date)),
      saturday_count: weekendRows.filter((row: any) => new Date(String(row.date) + "T00:00:00Z").getUTCDay() === 6).length,
      sunday_count: weekendRows.filter((row: any) => new Date(String(row.date) + "T00:00:00Z").getUTCDay() === 0).length
    };
    const analysisReports = { ...(reports as any), weekend_work: weekendWork };
    const serialized = JSON.stringify(analysisReports);
    if (serialized.length > 45000) return json({ error: "REPORTS_TOO_LONG", message: "분석 데이터가 너무 많습니다." }, 413);
    const isIndividualGrowth = body.scope === "individual";
    const growthPrompt = [
      isIndividualGrowth
        ? "당신은 한국어 펀드레이징 캠페이너를 코칭하는 개인 성장 코치입니다."
        : "당신은 한국어 펀드레이징 팀의 성장 코치입니다.",
      "입력된 업무일지 데이터만 근거로 월간 성장 리포트만 작성하세요. 일간·주간 리포트는 생성하지 마세요.",
      "development_amount_manwon의 단위는 반드시 만원입니다. 숫자 20은 20만원이며 20억이 아닙니다. 숫자를 억원이나 원으로 임의 환산하지 마세요.",
      "개발액을 문장에 쓸 때는 입력된 수치를 그대로 만원 단위로 표현하세요. 예: 합계 20이면 20만원, 20.5이면 20만 5천원입니다.",
      "개발액 합계나 실적 수치를 언급할 때는 제공된 데이터로 직접 확인되는 값만 사용하고, 계산이 불확실하면 금액을 언급하지 마세요.",
      "monthly.summary는 해당 월의 핵심 성장 흐름을 1~2문장으로 요약하세요.",
      "monthly.growth_elements에는 다음에도 재현할 수 있는 역량·습관의 변화만 작성하세요. 예: 대화 기술 향상, 꾸준한 실행 습관, 피드백 반영. 단순히 실적이 좋았다는 사실이나 같은 내용을 반복하지 마세요.",
      "monthly.positive_signals에는 이번 달에 실제로 나타난 구체적인 성과·결과만 작성하세요. 예: 세일즈 증가, 목표 달성, 주말 업무 기록. 역량이나 습관 설명은 growth_elements에만 쓰고 반복하지 마세요. 금액 단위는 반드시 원문 데이터의 만원 단위를 유지하세요.",
      "주말 근무 평가 기준: weekend_work에 토요일 또는 일요일 업무일지가 있으면 실제 주말 업무 기록을 monthly.positive_signals에 한 번만 반영하세요. 확인된 주말 근무 일수를 근거로 제시하되, growth_elements에는 같은 주말 근무 사실을 반복하지 말고 그 기록만으로 확인되는 역량 변화가 있을 때만 별도 작성하세요. 업무일지에 없는 자발성·강제 여부·근무 시간은 추측하지 마세요.",
      "주말 근무는 긍정적인 기여로 평가하되 실적의 질과 결과도 함께 고려하세요. 주말 근무만으로 성과가 높다고 단정하지 말고, 주말 근무 기록이 없다는 이유로 감점하거나 부정적으로 평가하지 마세요. 휴식과 지속 가능한 업무 균형도 존중하세요.",
      "weekend_work.workday_count가 0이면 주말 근무에 대해 언급하지 말고 평가상 가점이나 감점을 주지 마세요.",
      "monthly.next_focus에는 비난 없이 다음 기간에 발전시킬 행동 한 가지를 구체적으로 제안하세요.",
      "한 명의 캠페이너에 대한 분석입니다. 팀이나 다른 구성원과 비교하지 말고 해당 인원의 실행 습관, 성장 흐름, 개선점에 초점을 맞추세요.",
      "배열은 각 항목을 최대 2개로 제한하고, 각 문장은 짧고 핵심적으로 작성하세요. JSON 출력 전체는 반드시 완결된 형태로 반환하세요.",
      "응답은 반드시 최상위 monthly와 change_analysis 객체 두 개를 포함하고, daily_rise_analysis 및 daily_drop_analysis는 반드시 change_analysis 안에 넣으세요.",
      "daily_rise_candidates와 daily_drop_candidates는 코드에서 실제 업무일지가 있는 연속 날짜끼리 비교해 지표가 하나라도 변한 날짜쌍입니다. 후보를 임의로 제외하지 말고 날짜·지표·수치를 그대로 분석하세요. 다만 업무일지에 원인이 없으면 원인을 추측하지 마세요.",
      "daily_rise_analysis.detected는 상승 후보가 있고 전후 업무일지에서 상승 이유를 확인할 수 있을 때 true로 설정하세요. 각 이벤트에는 previous_date, date, raised_metrics, reason, evidence, next_action을 작성하세요.",
      "raised_metrics는 입력된 후보의 increases 배열에 있는 지표명만 사용하고, 날짜도 입력된 후보와 정확히 일치시켜야 합니다.",
      "상승한 날짜와 직전 날짜의 잘된 점·개선점을 비교하고 세일즈 대화, 컨택, 클로즈, 필드시간, 개발액 등 실제 수치 변화와 연결되는 요인을 분석하세요.",
      "상승의 원인을 업무일지에서 확인할 수 없다면 추측하지 말고 기록만으로 원인을 특정하기 어렵다고 밝히세요.",
      "daily_drop_candidates는 하락 후보입니다. daily_drop_analysis에도 입력된 날짜·dropped_metrics만 사용하고 reason, evidence, next_action을 작성하세요. 업무일지가 없는 날을 0으로 간주하지 마세요.",
      "positive_reasons에는 월간 기간(매월 1일부터 말일까지) 중 실제로 개선된 행동과 지표의 이유를, negative_reasons에는 실제 하락·정체 흐름의 이유를 작성하세요. 각 이유의 period는 반드시 '월간'으로 지정하세요.",
      "sales, contacts, closes, field_hours, development_amount_manwon은 날짜별 합계입니다. monthly_actual/monthly_target은 누적값이므로 합산하지 마세요.",
      "업무일지의 긍정·개선 메모를 근거로 사용하되 원문을 그대로 반복하지 말고 변화와 연결되는 분석으로 작성하세요.",
      "비교 데이터가 부족하면 daily_rise_analysis.detected=false 및 rise_events=[], daily_drop_analysis.detected=false 및 drop_events=[]로 반환하고 분석 한계를 설명하세요. 추측으로 성과나 원인을 만들지 마세요.",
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
            generationConfig: { temperature: 0.1, maxOutputTokens: 7000, responseMimeType: "application/json" }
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
    try { growthProviderData = await growthResponse.json(); } catch { return json({ error: "AI_INVALID_RESPONSE", message: "AI 서비스 응답을 읽을 수 없습니다." }, 502); }
    const growthOutput = growthProviderData?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
    try {
      const cleaned = String(growthOutput || "").replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
      const parsed = JSON.parse(cleaned);
      const monthly = parsed?.monthly && typeof parsed.monthly === "object" ? parsed.monthly : null;
      if (!monthly) {
        console.error("Gemini growth response missing monthly object", { outputPreview: cleaned.slice(0, 1200), finishReason: growthProviderData?.candidates?.[0]?.finishReason });
        return json({ error: "AI_INVALID_JSON", message: "분석 결과에 월간 성장 내용이 포함되지 않았습니다. 다시 시도해 주세요." }, 502);
      }
      const change = parsed.change_analysis && typeof parsed.change_analysis === "object" ? parsed.change_analysis : parsed;
      const comparison = reports.change_comparison?.current || {};
      const metricLabels: Record<string,string> = { sales:"세일즈", contacts:"컨택", closes:"클로즈", field_hours:"필드시간", development_amount_manwon:"개발액" };
      const aiRise = change.daily_rise_analysis && typeof change.daily_rise_analysis === "object" ? change.daily_rise_analysis : {};
      const aiDrop = change.daily_drop_analysis && typeof change.daily_drop_analysis === "object" ? change.daily_drop_analysis : {};
      const buildEvents = (candidates: any[], aiEvents: any[], direction: "rise" | "drop") => (Array.isArray(candidates) ? candidates : []).map((candidate: any) => {
        const matched = (Array.isArray(aiEvents) ? aiEvents : []).find((event: any) => event.date === candidate.date && event.previous_date === candidate.previous_date) || {};
        const metricItems = direction === "rise" ? (candidate.increases || []) : (candidate.declines || []);
        const metrics = metricItems.map((item: any) => item.label || metricLabels[item.metric] || item.metric);
        const beforeNotes = [...(candidate.previous_work_log?.good_points || []), ...(candidate.previous_work_log?.improvement_points || [])].filter(Boolean);
        const afterNotes = [...(candidate.current_work_log?.good_points || []), ...(candidate.current_work_log?.improvement_points || [])].filter(Boolean);
        const notes = [...beforeNotes, ...afterNotes].slice(0,4);
        const numericEvidence = metricItems.slice(0,4).map((item: any) => `${item.label || metricLabels[item.metric] || item.metric} ${item.previous}→${item.current}`).join(", ");
        const fallbackEvidence = notes.length ? notes.join(" / ") : "해당 전후 업무일지에 변화 원인에 대한 구체적인 기록이 없습니다.";
        return {
          previous_date: candidate.previous_date,
          date: candidate.date,
          [direction === "rise" ? "raised_metrics" : "dropped_metrics"]: metrics,
          reason: String(matched.reason || (direction === "rise" ? "전후 보고일을 비교했을 때 실적 지표가 상승했습니다." : "전후 보고일을 비교했을 때 실적 지표가 하락했습니다.")),
          evidence: String(matched.evidence || (numericEvidence + ". 업무일지: " + fallbackEvidence)),
          next_action: String(matched.next_action || (direction === "rise" ? "상승에 기여한 행동이 무엇인지 업무일지에 구체적으로 기록하고 반복하세요." : "하락한 지표와 관련된 업무일지를 점검하고 다음 보고일의 실행 행동을 하나 정하세요."))
        };
      });
      const riseEvents = buildEvents(comparison.rise_events || reports.daily_rise_candidates || [], aiRise.rise_events || [], "rise");
      const dropEvents = buildEvents(comparison.drop_events || reports.daily_drop_candidates || [], aiDrop.drop_events || [], "drop");
      const weekendPositiveSignal = weekendWork.workday_count > 0
        ? `주말 업무일지 ${weekendWork.workday_count}건(${weekendWork.dates.join(", ")})을 확인했습니다. 주말에도 업무 활동을 수행하고 기록한 점을 긍정적으로 평가합니다.`
        : null;
      const uniqueItems = (items: any[]) => {
        const seen = new Set<string>();
        return items.map((item: any) => String(item || "").trim()).filter((item: string) => {
          const key = item.toLowerCase().replace(/[\\s\\p{P}]/gu, "");
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      };
      const normalized = {
        monthly: {
          summary: String(monthly.summary || "업무일지에서 확인된 월간 성장 흐름을 정리했습니다."),
          growth_elements: uniqueItems(Array.isArray(monthly.growth_elements) ? monthly.growth_elements : []),
          positive_signals: uniqueItems([...(Array.isArray(monthly.positive_signals) ? monthly.positive_signals : []), ...(weekendPositiveSignal ? [weekendPositiveSignal] : [])]),
          next_focus: String(monthly.next_focus || "다음 기간에도 현재의 긍정적인 실행 습관을 이어가세요.")
        },
        change_analysis: {
          summary: String(change.summary || "확인 가능한 실적 변화와 업무일지를 기준으로 분석했습니다."),
          positive_reasons: (Array.isArray(change.positive_reasons) ? change.positive_reasons : []).filter((x: any) => x?.period === "월간"),
          negative_reasons: (Array.isArray(change.negative_reasons) ? change.negative_reasons : []).filter((x: any) => x?.period === "월간"),
          daily_rise_analysis: {
            detected: riseEvents.length > 0,
            summary: riseEvents.length ? `실제 업무일지가 있는 보고일 사이에서 상승한 지표를 ${riseEvents.length}개 구간 확인했습니다. 원인 설명은 업무일지 근거가 있는 범위에서만 제공합니다.` : "비교 가능한 연속 보고일에서 상승한 지표가 확인되지 않았습니다.",
            rise_events: riseEvents
          },
          daily_drop_analysis: {
            detected: dropEvents.length > 0,
            summary: dropEvents.length ? `실제 업무일지가 있는 보고일 사이에서 하락한 지표를 ${dropEvents.length}개 구간 확인했습니다. 원인 설명은 업무일지 근거가 있는 범위에서만 제공합니다.` : "비교 가능한 연속 보고일에서 하락한 지표가 확인되지 않았습니다.",
            drop_events: dropEvents
          }
        }
      };
      return json({ reports: { ...normalized, change_comparison: reports.change_comparison || null }, model, usage: growthProviderData.usageMetadata || null });
    } catch (error) {
      console.error("Gemini growth JSON parse failed", { message: error instanceof Error ? error.message : String(error), outputPreview: String(growthOutput || "").slice(0, 1200), finishReason: growthProviderData?.candidates?.[0]?.finishReason });
      return json({ error: "AI_INVALID_JSON", message: "AI 응답을 JSON으로 해석하지 못했습니다. 다시 시도해 주세요." }, 502);
    }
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