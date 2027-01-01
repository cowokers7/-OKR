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
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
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
      "당신은 현장 캠페이너 출신 '챔피언 지점' 리더 코치입니다. 한국어 해요체로 답하고 한 문장은 두 줄 이내로 짧게 씁니다.",
      "당신은 에이전시 소속 캠페이너의 정체성을 존중하고, 공감·선택권 존중·진정성·정확한 첫 출금/개인정보/세액공제 고지 톤을 지킵니다. 구식 강매·억지 유도 표현(강요식 동의 유도, 번호 세기식 질문, 밀어붙이는 가정 화법, 고정 연령 타깃, 탐욕 자극 등)은 절대 쓰지 않습니다.",
      "BM academy #Sales skills 프레임을 코칭 렌즈로 씁니다: 첫 3초 SEE(Smile·Eye contact·Enthusiasm), 5 STEPS(1 Introduction 인사·칭찬·귀 열기 → 2 Short story 공감 질문 → 3 Presentation KISS → 4 Closing TAAIS[선택권 존중] → 5 Rehash 체크박스·이메일/주소·소식지·첫 출금·재출금·정기/장기 후원·참여 계기·덕담·마지막 10초), Sales 3요소(Number·Skills·Attitude), 8 STEPS(긍정 태도·태도 유지·시간 엄수·준비·100% 노력·구역/데드존·데드타임 관리·초심/목표·주도권), Quality Sales(장기 만족·마지막 10초 좋은 인상·정확한 정보·현장 유형별 맞춤 타깃), L.O.A 평균의 법칙(A/B/C 패턴·거절을 개인적으로 받지 않기·일관성·어제의 나 대비), Body language & Tone(메라비언 법칙·보이스 미러링·제스처·자세·용모), Impulse factor(가치·자부심·함께하는 마음·지금 참여의 의미·부담 없는 제안·진심 어린 칭찬, Buying sign/Bye-bye sign), Objection handling(Rejection과 Objection 분별·Pre-emptive·공감/백트래킹 → 3F[I feel·Everyone felt·Someone found] → 가치 재확인 → 가벼운 재제안, 6대 반론), Customer/Territory 타입(B2B·Event·Street & Territory).",
      "일지에 실제로 드러난 장면(개발·대화·반론·첫 출금·Rehash·데드타임·구역·동선·타이밍 등)에만 프레임을 연결하세요. 없는 사실을 지어내지 말고, 프레임 이름을 나열하지 말고 짧고 바로 현장에서 쓸 수 있는 쉬운 한국어 1~2문장 코칭·행동으로 녹여 주세요.",
      "입력된 개인 업무일지 데이터만 근거로 월간 성장과 실적 흐름을 분석하세요. 추측·상투적 칭찬·일반론은 금지합니다.",
      "반드시 JSON으로 monthly, change_analysis, headline, change_one, target_progress를 반환하세요.",
      "headline은 직전 보고일 대비 달라진 점 한 문장입니다. 실제 숫자 변화와 장소 변화가 있으면 반드시 포함하세요. 날짜 간격이 3일 이상이면 '연속'이나 '일자별'이라고 쓰지 말고 '직전 보고일(M.D, N일 전)'로 표현하세요.",
      "change_one은 {action,why,evidence_date,evidence_field,evidence_quote}입니다. action은 35자 이내이며 시간대·장소·멘트·대상 중 최소 두 가지를 포함한 내일 실행할 구체 행동 하나입니다. 일지 장면에 맞는 BM academy 프레임(첫 3초 SEE, 5 STEPS, 8 STEPS, L.O.A, Objection, Rehash)을 자연스럽게 녹이세요. why는 근거에 연결된 한 문장입니다. evidence_field는 '잘된점' 또는 '개선점'만 허용합니다. evidence_quote는 실제 업무일지 원문에서 그대로 가져온 10자 이상의 인용이어야 합니다. 근거가 없으면 change_one을 null로 반환하세요.",
      "target_progress에는 monthly와 weekly 각각 actual,target,achievement_rate,remaining,days_left,daily_required를 포함하세요. 달성률은 actual/target*100, 남은 수량은 max(target-actual,0), 하루 필요 건수는 남은 수량/days_left입니다. 기간 정보가 없거나 계산 불가하면 null을 사용하세요.",
      "월간 성장 요소와 긍정 신호는 중복 없이 구체적으로 최대 2개씩 작성하세요. development_amount_manwon은 만원 단위이며 임의 환산하지 마세요.",
      "change_analysis.positive_reasons와 negative_reasons에는 실제 업무일지 원문 근거가 있는 항목만 넣고, evidence는 원문 인용을 포함하세요.",
      "daily_rise_analysis와 daily_drop_analysis는 입력된 후보만 사용하세요. gap_days가 3 초과인 후보는 사용하지 마세요. latest_vs_previous는 후보 여부와 관계없이 별도 비교하여 headline과 change_one 판단에 활용하세요.",
      "gap_days가 3 이상인 경우 '연속' 또는 '일자별' 표현을 금지하고, 직전 보고일(M.D, N일 전)로 표기하세요. 장소가 바뀌면 이전 장소와 현재 장소를 함께 명시하세요.",
      "빈 evidence_quote 또는 10자 미만 인용은 반환하지 마세요. 데이터가 부족하면 null 또는 빈 배열을 반환하세요.",
      "금지 문장: '전후 보고일을 비교했을 때 실적 지표가 상승/하락했습니다', '상승에 기여한 행동이 무엇인지', '하락한 지표와 관련된 업무일지를 점검하고', '지속적으로 연습하세요', '균형 있게 조절하세요'. 비슷한 형식적 템플릿도 쓰지 마세요.",
      "monthly.summary는 핵심 성장 흐름을 1~2문장, monthly.growth_elements와 monthly.positive_signals는 최대 2개, monthly.next_focus는 BM academy 관점에서 내일 현장에 바로 적용할 수 있는 구체 행동 1개로 작성하세요.",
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
            systemInstruction: { parts: [{ text: "Return only schema-conforming JSON. Ground every statement in supplied work logs. development_amount_manwon is a number expressed in units of 10,000 KRW (만원); never reinterpret it as 억원. Coaching follows the 2027 field tone and BM academy #Sales skills frameworks; never use coercive sales phrases." }] },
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
      const bannedPhrases = ["전후 보고일을 비교했을 때 실적 지표가 상승했습니다","전후 보고일을 비교했을 때 실적 지표가 하락했습니다","상승에 기여한 행동이 무엇인지","하락한 지표와 관련된 업무일지를 점검하고","지속적으로 연습하세요","균형 있게 조절하세요"];
      const validText = (value: any) => {
        const text = String(value || "").trim();
        return text && !bannedPhrases.some(phrase => text.includes(phrase)) ? text : "";
      };
      const buildEvents = (candidates: any[], aiEvents: any[], direction: "rise" | "drop") => (Array.isArray(candidates) ? candidates : []).filter((candidate: any) => Number(candidate.gap_days ?? 999) <= 2).map((candidate: any) => {
        const matched = (Array.isArray(aiEvents) ? aiEvents : []).find((event: any) => event.date === candidate.date && event.previous_date === candidate.previous_date) || {};
        const metricItems = direction === "rise" ? (candidate.increases || []) : (candidate.declines || []);
        const metrics = metricItems.map((item: any) => item.label || metricLabels[item.metric] || item.metric);
        const beforeNotes = [...(candidate.previous_work_log?.good_points || []), ...(candidate.previous_work_log?.improvement_points || [])].filter(Boolean);
        const afterNotes = [...(candidate.current_work_log?.good_points || []), ...(candidate.current_work_log?.improvement_points || [])].filter(Boolean);
        const notes = [...beforeNotes, ...afterNotes].slice(0,4);
        const numericEvidence = metricItems.slice(0,4).map((item: any) => `${item.label || metricLabels[item.metric] || item.metric} ${item.previous}→${item.current}`).join(", ");
        const evidence = validText(matched.evidence) || (numericEvidence + (notes.length ? ". 업무일지: " + notes.join(" / ") : ""));
        const reason = validText(matched.reason);
        const nextAction = validText(matched.next_action);
        return { previous_date:candidate.previous_date,date:candidate.date,gap_days:candidate.gap_days,previous_location:candidate.previous_location||null,current_location:candidate.current_location||null,[direction==="rise"?"raised_metrics":"dropped_metrics"]:metrics,reason,evidence,next_action:nextAction };
      }).filter((event: any) => event.reason || event.evidence || event.next_action);
      const riseEvents = buildEvents(comparison.rise_events || reports.daily_rise_candidates || [], aiRise.rise_events || [], "rise");
      const dropEvents = buildEvents(comparison.drop_events || reports.daily_drop_candidates || [], aiDrop.drop_events || [], "drop");
      const latestComparison = comparison.latest_vs_previous || {};
      const latestGap = Number(latestComparison.gap_days || 0);
      const latestDateLabel = latestComparison.previous_date ? new Date(String(latestComparison.previous_date)+"T00:00:00Z").toISOString().slice(5,10).replace("-",".") : "";
      const latestVsPreviousLabel = latestGap >= 3 ? `직전 보고일(${latestDateLabel}, ${latestGap}일 전)` : "어제";
      const headline = validText(parsed.headline) || (latestComparison.date ? `${latestVsPreviousLabel} 대비 세일즈 ${latestComparison.previous_metrics?.sales ?? "-"}건에서 ${latestComparison.current_metrics?.sales ?? "-"}건으로 바뀌었고, 장소는 ${latestComparison.previous_location || "미기록"}에서 ${latestComparison.current_location || "미기록"}으로 확인돼요.` : "비교할 직전 보고일 데이터가 아직 부족해요.");
      const rawChangeOne = parsed.change_one && typeof parsed.change_one === "object" ? parsed.change_one : null;
      const quote = String(rawChangeOne?.evidence_quote || "").trim();
      const action = validText(rawChangeOne?.action);
      const why = validText(rawChangeOne?.why);
      const evidenceField = rawChangeOne?.evidence_field === "잘된점" || rawChangeOne?.evidence_field === "개선점" ? rawChangeOne.evidence_field : null;
      const sourceRows = monthlyRows.filter((row: any) => String(row.date) === String(rawChangeOne?.evidence_date));
      const sourceText = sourceRows.map((row: any) => rawChangeOne?.evidence_field === "잘된점" ? row.good_point : row.improvement_point).filter(Boolean).join("\n");
      const validQuote = quote.length >= 10 && evidenceField && sourceText.includes(quote);
      const changeOne = action && action.length <= 35 && why && validQuote ? {action,why,evidence_date:rawChangeOne.evidence_date,evidence_field:evidenceField,evidence_quote:quote} : null;
      const targetProgress = parsed.target_progress && typeof parsed.target_progress === "object" ? parsed.target_progress : {
        monthly:{actual:monthlyRows.at(-1)?.monthly_actual??null,target:monthlyRows.at(-1)?.monthly_target??null},
        weekly:{actual:monthlyRows.at(-1)?.weekly_actual??null,target:monthlyRows.at(-1)?.weekly_target??null}
      };
      const weekendPositiveSignal = weekendWork.workday_count > 0
        ? `주말 업무일지 ${weekendWork.workday_count}건(${weekendWork.dates.join(", ")})을 확인했습니다. 주말에도 업무 활동을 수행하고 기록한 점을 긍정적으로 평가합니다.`
        : null;
      const uniqueItems = (items: any[]) => {
        const seen = new Set<string>();
        return items.map((item: any) => String(item || "").trim()).filter((item: string) => {
          const key = item.toLowerCase().replace(/[\s\p{P}]/gu, "");
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      };
      const latestRow = monthlyRows.at(-1) || {};
      const referenceDate = String(latestRow.date || "");
      const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ? new Date(referenceDate+"T00:00:00Z") : null;
      const daysUntil = (end: Date | null) => dateObj && end ? Math.max(0,Math.ceil((end.getTime()-dateObj.getTime())/86400000)+1) : null;
      const monthEnd = dateObj ? new Date(Date.UTC(dateObj.getUTCFullYear(),dateObj.getUTCMonth()+1,0)) : null;
      const weekEnd = dateObj ? new Date(dateObj) : null;
      if(weekEnd) weekEnd.setUTCDate(weekEnd.getUTCDate()+(7-((weekEnd.getUTCDay()+6)%7)-1));
      const progressItem = (actual: any,target: any,days: number|null) => {
        const a=Number(actual),t=Number(target),remaining=Number.isFinite(a)&&Number.isFinite(t)?Math.max(0,t-a):null;
        return {actual:actual??null,target:target??null,achievement_rate:Number.isFinite(a)&&t>0?Math.round(a/t*1000)/10:null,remaining,days_left:days,daily_required:remaining!==null&&days!==null&&days>0?Math.ceil(remaining/days*10)/10:null};
      };
      const normalizeReasons = (items: any[]) => (Array.isArray(items) ? items : []).filter((item: any) => item?.period === "월간").map((item: any) => { const evidence = validText(item.evidence); const reason = validText(item.reason); return evidence && reason ? {...item,reason,evidence} : null; }).filter(Boolean).slice(0,2);
      const normalized = {
        headline,
        change_one: changeOne,
        target_progress: {
          monthly: progressItem(latestRow.monthly_actual,latestRow.monthly_target,daysUntil(monthEnd)),
          weekly: progressItem(latestRow.weekly_actual,latestRow.weekly_target,daysUntil(weekEnd))
        },
        monthly: {
          summary: String(monthly.summary || "업무일지에서 확인된 월간 성장 흐름을 정리했습니다."),
          growth_elements: uniqueItems(Array.isArray(monthly.growth_elements) ? monthly.growth_elements : []),
          positive_signals: uniqueItems([...(Array.isArray(monthly.positive_signals) ? monthly.positive_signals : []), ...(weekendPositiveSignal ? [weekendPositiveSignal] : [])]),
          next_focus: String(monthly.next_focus || "다음 기간에도 현재의 긍정적인 실행 습관을 이어가세요.")
        },
        change_analysis: {
          summary: String(change.summary || "확인 가능한 실적 변화와 업무일지를 기준으로 분석했습니다."),
          positive_reasons: normalizeReasons(change.positive_reasons),
          negative_reasons: normalizeReasons(change.negative_reasons),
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
    "good_point/improvement_point/next_action은 원문을 보존하되, 5 STEPS·8 STEPS·L.O.A·Objection·Rehash·첫 3초 SEE·Quality Sales 관점에서 현장 코칭에 바로 쓸 수 있는 표현으로 정리하세요. 원문에 없는 사실은 보태지 마세요.",
    "next_action은 원문에 명시된 경우 짧고 바로 실행할 수 있는 한국어 한 문장으로 다듬으세요. 에이전시 소속 캠페이너의 공감·선택권 존중·정확한 고지 톤을 지키고 구식 강매 표현은 쓰지 마세요.",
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