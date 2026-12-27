import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\\s+/i, "").trim();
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
  let body: { report?: unknown };
  try { body = await req.json(); } catch { return json({ error: "INVALID_JSON" }, 400); }
  const report = typeof body.report === "string" ? body.report.trim() : "";
  if (!report) return json({ error: "REPORT_REQUIRED", message: "보고서 원문을 입력해 주세요." }, 400);
  if (report.length > 18000) return json({ error: "REPORT_TOO_LONG", message: "보고서 원문은 18,000자 이하로 입력해 주세요." }, 413);
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "AI_NOT_CONFIGURED", message: "AI API 키가 아직 설정되지 않았습니다." }, 503);
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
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
  ].join("\\n");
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
    if (response.status === 429) return json({ error: "AI_QUOTA_EXCEEDED", message: "무료 AI 사용 한도에 도달했습니다." }, 429);
    if (response.status === 403) return json({ error: "AI_ACCESS_UNAVAILABLE", message: "현재 Google 프로젝트에서 무료 AI API 사용이 허용되지 않습니다." }, 503);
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
});
