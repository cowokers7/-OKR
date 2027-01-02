import {getEffectiveMonthlyProgress} from './monthly';
import {detectAutoMetric} from './krAuto';
import {kstQuarterOf} from './v45';
/** v52: 순위형 월간 칭호 — 월 마감 전 · 지점 보고일 10일 미만이면 '집계 중'으로 미해금 (SQL private.v52_rank_title_locked 와 동일) */
export const RANK_MONTHLY_TITLE_IDS = ['ace', 'field_king'];
export const RANK_MONTHLY_MIN_BRANCH_DAYS = 10;
export function isRankMonthlyTitle(id: string | null | undefined): boolean {
  return RANK_MONTHLY_TITLE_IDS.includes(String(id || ''));
}
/** 팀이 정한 개인 월 목표(만원) — 현재 분기(또는 최신 활성 분기)의 개인 '월 개발 N만원' KR target_value. 없으면 null(자동 산출 폴백) */
export function personalMonthlyTargetOf(uid: string, keyResults: any[], now: Date = new Date()): number | null {
  if (!uid) return null;
  const q = kstQuarterOf(now);
  const list = (keyResults || []).filter(k => k && k.owner_id === uid && k.is_shared !== true && k.is_common !== true && detectAutoMetric(k) === 'dev_sum');
  const inQuarter = list.filter(k => k.objective && String(k.objective.period || '') === q);
  const kr = inQuarter[0] || list.find(k => !k.objective)
    || [...list].sort((a, b) => String(b.objective?.start_date || b.objective?.period || '').localeCompare(String(a.objective?.start_date || a.objective?.period || '')))[0]
    || null;
  const v = kr ? Number(kr.target_value) : NaN;
  return Number.isFinite(v) && v > 0 ? v : null;
}
export type TitleScope = "monthly" | "lifetime";
export type TitleRarity = "NORMAL" | "RARE" | "EPIC" | "LEGEND";
export type TitleTier = "normal" | "rare" | "epic" | "legend";
/** v57: 월간 칭호 누적 획득 기반 연속 배지 티어 — 2회 브론즈 ×2 · 3~5회 실버 ×3+ · 6회+ 골드 ×6+ */
export type TitleStreakTierKey = 'bronze' | 'silver' | 'gold';
export interface TitleStreakTier { key: TitleStreakTierKey; name: string; label: string; mult: number; min: number; }
export const TITLE_STREAK_TIERS: TitleStreakTier[] = [
  { key: 'gold', name: '골드', label: '×6+', mult: 6, min: 6 },
  { key: 'silver', name: '실버', label: '×3+', mult: 3, min: 3 },
  { key: 'bronze', name: '브론즈', label: '×2', mult: 2, min: 2 },
];
export function titleStreakTier(count: number | null | undefined): TitleStreakTier | null {
  const n = Number.isFinite(Number(count)) ? Math.floor(Number(count)) : 0;
  return TITLE_STREAK_TIERS.find(t => n >= t.min) || null;
}
/** 'YYYY-MM' 목록에서 가장 긴 연속 달 수(월 단위). 값이 없으면 0 */
export function longestConsecutiveMonths(months: Array<string | null | undefined> | null | undefined): number {
  const nums = [...new Set((months || []).map(m => String(m || '').slice(0, 7)))]
    .map(m => { const mm = /^(\d{4})-(\d{2})$/.exec(m); return mm ? Number(mm[1]) * 12 + Number(mm[2]) : NaN; })
    .filter(n => Number.isFinite(n))
    .sort((a, b) => a - b);
  let best = 0, run = 0, prev = NaN;
  for (const n of nums) { run = (n === prev + 1) ? run + 1 : 1; if (run > best) best = run; prev = n; }
  return best;
}
/** v57: 칭호 이력 기반 보조 정보 — 월간 칭호 누적 횟수 · 연속 달 · 주말 [오늘 나가요] 출근 일수 */
export interface TitleExtras {
  earnCounts?: Record<string, number> | null;
  earnMonths?: Record<string, string[]> | null;
  weekendOptinDays?: number | null;
}
export interface TitleResult {
  id: string; name: string; icon: string; scope: TitleScope; rarity: TitleRarity;
  unlocked: boolean; progress: number; condition: string; hint: string; flavor: string;
  emoji: string; tier: TitleTier; basis?: string;
  /** 월간 연속 칭호(노제로 위크) 현재 진행 중 연속 일수 — 참고·추천 필터용 */
  streak?: number;
  /** 월간 연속 칭호 달성까지 남은 출근일 (해금 시 0) */
  needDays?: number;
  /** v57: 월간 칭호 누적 획득 횟수 · 연속 배지 티어(2회 미만이면 빈 문자열) · 최장 연속 달 */
  earnCount?: number;
  streakTier?: TitleStreakTierKey | '';
  streakLabel?: string;
  streakName?: string;
  streakRun?: number;
}
export type FieldTitle = TitleResult;
export type TitleMember = { id: string; full_name?: string; created_at?: string; team_id?: string | null };
export type TitleLeaderboardRow = { user_id: string; ym: string; sales: number | null; development_amount: number | null; field_hours: number | null; report_days: number; sales_rank?: number | null; field_rank?: number | null; masked?: boolean };
const toNum = (v: unknown): number => Number.isFinite(Number(v)) ? Number(v) : 0;
const nullableNum = (v: unknown): number | null => { if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const clamp = (v: number) => Math.max(0, Math.min(99, Math.floor(Number.isFinite(v) ? v : 0)));
const floor2 = (v: number) => Math.floor((Number.isFinite(v) ? v : 0) * 100) / 100;
const rounded = (v: number) => Number(v.toFixed(2));
const day = (v: unknown) => String(v ?? "").slice(0, 10);
const dateEpoch = (s: string) => Date.parse(s + "T00:00:00Z");
const diffDays = (a: string, b: string) => Math.round((dateEpoch(b) - dateEpoch(a)) / 86400000);
export function getPrevYearMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}
export function normalizeLocation(value: unknown): string {
  const raw = String(value ?? "").trim().replace(/^[A-Z]_/, "").trim();
  return !raw || raw === "-" ? "" : raw;
}
const defs: Array<{id:string;name:string;icon:string;scope:TitleScope;rarity:TitleRarity;condition:string;flavor:string}> = [
  {id:"ace",name:"이달의 에이스",icon:"🔥",scope:"monthly",rarity:"LEGEND",condition:"전체 월 실적 1위",flavor:"이번 달 1위예요. 시도 횟수와 꾸준한 페이스가 만든 결과예요."},
  {id:"amount_sniper",name:"어마운트 저격수",icon:"🎯",scope:"monthly",rarity:"LEGEND",condition:"건당 평균 개발액 25,000원 이상",flavor:"핵심 가치를 짧고 쉽게 전한 덕분에 건당 금액도 제대로 나왔어요."},
  {id:"clean_finisher",name:"클린 피니셔",icon:"💎",scope:"monthly",rarity:"RARE",condition:"비고·즉탈 관련 KR 달성률 100% 이상",flavor:"체크박스부터 이메일·주소·첫 출금 안내까지 빠짐없이 챙긴 깔끔한 마무리예요. 보기만 해도 홀가분하네요."},
  {id:"closing_master",name:"클로징 장인",icon:"🧠",scope:"monthly",rarity:"NORMAL",condition:"컨택 30회 및 클로즈율 35% 이상",flavor:"말 한마디로 마음을 여는 솜씨가 남다르네요. 공감하며 선택을 상대에게 맡긴 덕분에 클로즈까지 이어졌어요."},
  {id:"openrun_killer",name:"오픈런 킬러",icon:"⚡",scope:"monthly",rarity:"NORMAL",condition:"담당 KR 달성률 80% 이상",flavor:"문 열리자마자 달려가는 속도감, 담당 목표도 어느새 성큼 다가섰어요."},
  {id:"rocket_start",name:"로켓 스타트",icon:"🚀",scope:"monthly",rarity:"NORMAL",condition:"첫 출근 이후 누적 세일즈 1건 이상",flavor:"첫 출근 이후 첫 세일즈까지, 발사 카운트다운이 유난히 짧았네요."},
  {id:"rising_curve",name:"상승 커브",icon:"📈",scope:"monthly",rarity:"EPIC",condition:"연속 보고일 세일즈 또는 달성률 10%p 상승",flavor:"어제보다 나아졌어요. 이 흐름이면 다음 기록도 기대돼요."},
  {id:"field_king",name:"필드의 왕",icon:"🗣️",scope:"monthly",rarity:"NORMAL",condition:"컨택 300회 또는 필드시간 상위 2위",flavor:"말 한마디로 현장을 이끄는 존재감이네요. 첫인사부터 활짝 웃고 눈을 맞춘 게 통했어요."},
  {id:"bulldozer",name:"불도저",icon:"🔥",scope:"monthly",rarity:"NORMAL",condition:"하루 세일즈 4건 이상",flavor:"하루에 4건이라니, 준비한 동선을 밀고 나가는 추진력이 정말 불도저급이에요."},
  {id:"zero_breaker",name:"제로 브레이커",icon:"🛡️",scope:"monthly",rarity:"NORMAL",condition:"제로 세일즈 이후 세일즈 기록",flavor:"0의 벽을 깨고 다시 기록을 쌓기 시작했어요. 거절은 개인 탓으로 돌리지 않고 많이 시도한 덕에 평균의 법칙이 통했어요."},
  {id:"perfect_attendance",name:"개근상",icon:"📅",scope:"monthly",rarity:"RARE",condition:"고유 출근일 20일 이상",flavor:"한 달 내내 현장을 지킨 성실함, 정한 시간에 제때 서는 습관이 도장으로 빽빽하네요."},
  {id:"iron_streak",name:"무적의 허리",icon:"🔗",scope:"monthly",rarity:"NORMAL",condition:"연속 출근 5일 이상",flavor:"쉬지 않고 이어 온 출근, 꾸준한 발걸음이 대단해요."},
  {id:"weekend_warrior",name:"주말 전사",icon:"🌅",scope:"monthly",rarity:"RARE",condition:"토요일 또는 일요일 출근",flavor:"주말에도 현장에 나선 열정, 일요일 아침도 지켰어요."},
  {id:"club_100h",name:"백시간 클럽",icon:"⏱️",scope:"monthly",rarity:"NORMAL",condition:"필드시간 100시간 이상",flavor:"한 달에 100시간 현장이에요. 시계를 봐도 믿기지 않을 정도예요."},
  {id:"no_zero_week",name:"노제로 위크",icon:"🧱",scope:"monthly",rarity:"NORMAL",condition:"연속 5출근일 세일즈 1건 이상",flavor:"5일 연속으로 세일즈가 끊기지 않았다니, 꾸준함이 벽돌처럼 쌓였어요."},
  {id:"sniper",name:"스나이퍼",icon:"🎯",scope:"monthly",rarity:"NORMAL",condition:"하루 컨택 20명 이상 및 전환율 50% 이상",flavor:"컨택한 분 중 절반이 클로즈라니, 질문 듣고 공감하며 짧게 답한 화법이네요."},
  {id:"machine_gun",name:"기관총 토크",icon:"💬",scope:"monthly",rarity:"LEGEND",condition:"하루 컨택 80명 이상",flavor:"하루에 80명이라니, 말할 틈도 없이 바빴겠어요. 그 에너지 대단해요."},
  {id:"thousand_contacts",name:"천인참",icon:"⚔️",scope:"monthly",rarity:"LEGEND",condition:"월 누적 컨택 1,000명 이상",flavor:"한 달에 1,000명과 대화를 나눴다니, 사람 만나는 내공이 보통이 아니네요."},
  {id:"sharpshooter",name:"백발백중",icon:"🏹",scope:"monthly",rarity:"NORMAL",condition:"5일 이상 출근 및 월 전환율 35% 이상",flavor:"꾸준히 나가며 전환율까지 챙겼어요. 시도가 쌓여 만든 정확함이네요."},
  {id:"time_wizard",name:"시간의 마법사",icon:"⌛",scope:"monthly",rarity:"EPIC",condition:"하루 6시간 이상 및 시간당 컨택 7명 이상",flavor:"6시간 넘게 시간당 7명, 데드타임을 지운 솜씨가 마법 같아요."},
  {id:"one_shot",name:"원샷원킬",icon:"💥",scope:"monthly",rarity:"RARE",condition:"하루 세일즈 1건 및 개발액 3만원 이상",flavor:"한 건으로 3만원 이상, 짧고 굵은 한 방이 제대로 통했어요."},
  {id:"hat_trick",name:"해트트릭",icon:"⚽",scope:"monthly",rarity:"NORMAL",condition:"하루 세일즈 3건 이상",flavor:"하루 세 건 세일즈, 해트트릭이네요."},
  {id:"focus_king",name:"포커스 킹",icon:"👑",scope:"monthly",rarity:"RARE",condition:"하루 세일즈 5건 이상",flavor:"하루에 다섯 건이라니, 집중력으로 왕좌에 오르셨네요."},
  {id:"monthly_finisher",name:"월간 완주자",icon:"🏁",scope:"monthly",rarity:"EPIC",condition:"월간 목표 100% 이상",flavor:"이번 달 목표를 끝까지 달려 완주했어요. 같은 페이스를 지킨 꾸준함이 결승선을 끊었네요."},
  {id:"overachiever",name:"초과 달성자",icon:"🚀",scope:"monthly",rarity:"LEGEND",condition:"월간 목표 120% 이상",flavor:"목표를 훌쩍 넘긴 120%, 준비한 실행과 꾸준한 페이스가 만든 실력이네요."},
  {id:"first_step",name:"첫 발걸음",icon:"👟",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근일 1일 이상",flavor:"첫 출근 첫 도장이에요. 여기서부터 쌓여요."},
  {id:"veteran",name:"베테랑 캠페이너",icon:"🎖️",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근일 30일 이상",flavor:"누적 30일 현장 경력, 이제 현장의 지도가 머릿속에 그려지시겠네요."},
  {id:"hundred_battles",name:"백전노장",icon:"🏅",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근일 100일 이상",flavor:"100일 현장을 누볐다니, 어떤 시민을 만나도 흔들림이 없겠어요."},
  {id:"contact_collector",name:"컨택 수집가",icon:"📣",scope:"lifetime",rarity:"NORMAL",condition:"누적 컨택 1,000명 이상",flavor:"1,000명과 인사를 나눴어요. 명함첩보다 넓은 인맥이네요."},
  {id:"contact_monster",name:"컨택 괴물",icon:"👹",scope:"lifetime",rarity:"RARE",condition:"누적 컨택 5,000명 이상",flavor:"5,000명이라니, 이제 동네에서 아는 사람이 없는 게 이상할 정도예요."},
  {id:"half_century",name:"하프 센추리",icon:"⭐",scope:"lifetime",rarity:"NORMAL",condition:"누적 세일즈 50건 이상",flavor:"누적 50건 세일즈, 반백의 기록이 반짝반짝 빛나요."},
  {id:"centurion",name:"센추리온",icon:"🏛️",scope:"lifetime",rarity:"NORMAL",condition:"누적 세일즈 100건 이상",flavor:"100건 세일즈 달성! 로마의 백부장급 기록이네요."},
  {id:"nomad",name:"전국 유랑단",icon:"🗺️",scope:"lifetime",rarity:"NORMAL",condition:"서로 다른 지역 10곳 이상",flavor:"서로 다른 지역 10곳을 다녔어요. 이제 어디를 가도 길이 익숙하겠죠."},
  {id:"local_boss",name:"터줏대감",icon:"📍",scope:"lifetime",rarity:"RARE",condition:"한 지역 누적 출근일 15일 이상",flavor:"이 동네 강아지도 이제 아는 얼굴일 거예요. 구역은 이미 다 꿰고 계시네요!"},
  {id:"phoenix",name:"불사조",icon:"🦅",scope:"lifetime",rarity:"EPIC",condition:"월간 OVR 상승폭 10점 이상",flavor:"월간 OVR이 10점이나 상승, 다시 일어나 더 높이 날아오르셨어요."},
  {id:"rookie_grad",name:"루키 졸업",icon:"🐣",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근 10일 이상",flavor:"누적 10일 출근, 이제 루키 졸업이에요."},
  {id:"half_hundred_days",name:"반백의 필드",icon:"🧱",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근 50일 이상",flavor:"누적 50일, 하루하루 벽돌처럼 쌓아 올린 필드 경험이네요."},
  {id:"hours_300",name:"300시간 전설",icon:"⏱️",scope:"lifetime",rarity:"NORMAL",condition:"누적 현장 시간 300시간 이상",flavor:"현장에서 보낸 300시간, 시계 바늘이 다 기억하고 있어요."},
  {id:"hours_1000",name:"1000시간 마스터",icon:"👑",scope:"lifetime",rarity:"RARE",condition:"누적 현장 시간 1,000시간 이상",flavor:"1,000시간이면 어떤 현장도 내려다보는 마스터의 경지예요."},
  {id:"talk_rookie",name:"수다쟁이 입문",icon:"🗣️",scope:"lifetime",rarity:"NORMAL",condition:"누적 컨택 500명 이상",flavor:"누적 500명과 대화했어요. 낯선 사람에게 말 거는 첫인사가 이제 익숙해졌겠어요."},
  {id:"contact_10k",name:"만인의 친구",icon:"🌟",scope:"lifetime",rarity:"LEGEND",condition:"누적 컨택 10,000명 이상",flavor:"누적 10,000명 컨택, 동네 어디를 가도 아는 사람투성이겠어요."},
  {id:"closing_lover",name:"클로징 러버",icon:"🤝",scope:"lifetime",rarity:"NORMAL",condition:"누적 클로즈 100회 이상",flavor:"누적 100번의 클로즈, 결정은 시민이, 시도는 내가! 악수하는 순간이 제일 설레시겠어요."},
  {id:"handshake_god",name:"악수의 신",icon:"✨",scope:"lifetime",rarity:"NORMAL",condition:"누적 클로즈 500회 이상",flavor:"누적 클로즈 500번이에요. 악수만 해도 자신감이 묻어나겠어요."},
  {id:"first_harvest",name:"첫 수확",icon:"🌱",scope:"lifetime",rarity:"NORMAL",condition:"누적 세일즈 10건 이상",flavor:"누적 10건 세일즈, 뿌린 씨앗이 드디어 첫 열매를 맺었어요."},
  {id:"legend_200",name:"레전드 200",icon:"🏆",scope:"lifetime",rarity:"NORMAL",condition:"누적 세일즈 200건 이상",flavor:"누적 200건 세일즈, 이제 현장의 전설로 초대할 만하네요."},
  {id:"sales_300",name:"스파르타",icon:"⚔️",scope:"lifetime",rarity:"RARE",condition:"누적 세일즈 300건 이상",flavor:"300건을 모은 실행력, 스파르타급이에요."},
  {id:"sales_400",name:"도장깨기 장인",icon:"🥋",scope:"lifetime",rarity:"RARE",condition:"누적 세일즈 400건 이상",flavor:"동네마다 한 건씩 쌓았더니 벌써 400번이나 도장을 찍었네요."},
  {id:"sales_500",name:"하프 밀레니엄",icon:"🌟",scope:"lifetime",rarity:"RARE",condition:"누적 세일즈 500건 이상",flavor:"천 건의 절반, 이제 현장에서 이름 좀 알려졌네요."},
  {id:"sales_600",name:"고지 정복자",icon:"⛰️",scope:"lifetime",rarity:"EPIC",condition:"누적 세일즈 600건 이상",flavor:"남들이 숨 고르는 600 고지, 깃발을 꽂으셨군요."},
  {id:"sales_700",name:"잭팟 메이커",icon:"🎰",scope:"lifetime",rarity:"EPIC",condition:"누적 세일즈 700건 이상",flavor:"운이 아니라 실력으로 모은 700건이에요."},
  {id:"sales_800",name:"필드의 제왕",icon:"🦁",scope:"lifetime",rarity:"LEGEND",condition:"누적 세일즈 800건 이상",flavor:"걸어가면 길이 열리고, 멈춰 서면 약정이 따라오네요."},
  {id:"sales_900",name:"아홉수 파괴자",icon:"🔥",scope:"lifetime",rarity:"LEGEND",condition:"누적 세일즈 900건 이상",flavor:"가장 길게 느껴지는 900대 구간, 지금 페이스로 지나가요."},
  {id:"sales_1000",name:"밀레니엄 킹",icon:"👑",scope:"lifetime",rarity:"LEGEND",condition:"누적 세일즈 1,000건 이상",flavor:"누적 1,000건 달성! 이제 레전드 명예의 전당에 이름을 올리셨네요."},
  {id:"million_field",name:"백만장자 필드",icon:"💰",scope:"lifetime",rarity:"NORMAL",condition:"누적 개발액 100만원 이상",flavor:"한 걸음씩 모은 100만원, 발자국이 그대로 돈이 됐네요!"},
  {id:"three_million_club",name:"삼백클럽",icon:"💎",scope:"lifetime",rarity:"NORMAL",condition:"누적 개발액 300만원 이상",flavor:"누적 개발액 300만원, 클럽 회원 자격 심사도 통과하셨네요."},
  {id:"town_explorer",name:"동네 탐색꾼",icon:"🧭",scope:"lifetime",rarity:"NORMAL",condition:"서로 다른 지역 5곳 이상",flavor:"서로 다른 지역 5곳, 이제 골목마다 사정을 꿰고 계시겠네요."},
  {id:"map_master",name:"대동여지도",icon:"📜",scope:"lifetime",rarity:"NORMAL",condition:"서로 다른 지역 20곳 이상",flavor:"김정호 선생님도 지도 한 번 빌려 달라실 기세예요."},
  {id:"alley_captain",name:"골목 대장",icon:"🚩",scope:"lifetime",rarity:"EPIC",condition:"한 지역 누적 출근 30일 이상",flavor:"한 지역에서 30일을 지냈어요. 이제 이 골목이 집 앞마당처럼 익숙하겠어요."},
  {id:"weekend_artisan",name:"주말 누적 장인",icon:"🗓️",scope:"lifetime",rarity:"NORMAL",condition:"누적 주말(토·일) 출근 10일 이상",flavor:"주말 출근 10일, 남들이 쉴 때도 꾸준히 챙기는 성실함이에요."},
  {id:"four_seasons",name:"사계절 러너",icon:"🍃",scope:"lifetime",rarity:"NORMAL",condition:"서로 다른 활동 월 4개월 이상",flavor:"네 달을 가로지른 열정, 계절이 바뀌어도 발걸음은 그대로였네요."},
  {id:"half_year_runner",name:"반년 개근러",icon:"🔥",scope:"lifetime",rarity:"NORMAL",condition:"서로 다른 활동 월 6개월 이상",flavor:"여섯 달을 이어 왔어요. 이제 현장이 몸에 익었겠어요."},
  {id:"multikill_artisan",name:"멀티킬 장인",icon:"🎯",scope:"lifetime",rarity:"NORMAL",condition:"하루 3건 이상 달성 누적 5회 이상",flavor:"하루 3건 이상을 다섯 번, 한 번의 운이 아닌 실력이에요."},
  {id:"iron_stamina",name:"무쇠 체력",icon:"💪",scope:"lifetime",rarity:"NORMAL",condition:"하루 현장 8시간 이상 근무 누적 10일 이상",flavor:"하루 8시간 이상 10일, 지치지 않는 체력이 무쇠 같으시네요."},
  {id:"month_sales_10",name:"열 걸음 달성",icon:"👟",scope:"monthly",rarity:"NORMAL",condition:"월간 세일즈 10건 이상",flavor:"한 달에 열 건이에요. 이 페이스면 다음 건도 가볍게 나올 거예요."},
  {id:"month_sales_20",name:"스무고개 돌파",icon:"🧩",scope:"monthly",rarity:"NORMAL",condition:"월간 세일즈 20건 이상",flavor:"스무 개의 질문에 스무 개의 답을 찾아냈어요. 관점을 바꿔 묻는 순간 시민의 마음도 열렸네요."},
  {id:"month_sales_30",name:"서른 컷 명장",icon:"🎬",scope:"monthly",rarity:"RARE",condition:"월간 세일즈 30건 이상",flavor:"한 달에 서른 건이에요. 편집 없이도 장면마다 깔끔했어요."},
  {id:"month_dev_30",name:"삼십만 슛",icon:"💸",scope:"monthly",rarity:"NORMAL",condition:"월간 개발액 30만원 이상",flavor:"한 달에 30만원, 핵심 가치를 짧고 쉽게 전한 슛이 골망을 흔드네요!"},
  {id:"month_dev_60",name:"육십만 캐논",icon:"🚀",scope:"monthly",rarity:"RARE",condition:"월간 개발액 60만원 이상",flavor:"60만원을 향해 직진하는 추진력, 대포 한 방의 무게감이 느껴져요."},
  {id:"month_dev_100",name:"월간 백만 클럽",icon:"💎",scope:"monthly",rarity:"EPIC",condition:"월간 개발액 100만원 이상",flavor:"한 달에 100만원이라니, 핵심만 짧게 전하고 후속 안내까지 챙긴 덕이죠. 이제 백만 클럽 회원이에요."},
  {id:"month_hours_50",name:"하프 마라톤",icon:"🏃",scope:"monthly",rarity:"NORMAL",condition:"월간 현장시간 50시간 이상",flavor:"한 달에 50시간, 숨이 차올라도 페이스를 잃지 않았어요. 절반을 넘어 완주의 문턱이에요."},
  {id:"month_hours_150",name:"철인 150",icon:"🦾",scope:"monthly",rarity:"LEGEND",condition:"월간 현장시간 150시간 이상",flavor:"한 달에 150시간 현장, 강철 같은 지구력으로 완주하셨네요. 체력이 곧 무기예요!"},
  {id:"month_regions_5",name:"다섯 동네 섭렵",icon:"🗺️",scope:"monthly",rarity:"NORMAL",condition:"월간 서로 다른 지역 5곳 이상",flavor:"한 달에 다섯 동네를 누볐어요. 구역마다 다른 강점을 읽는 눈이 생겼네요."},
  {id:"month_contact_500",name:"오백 목소리",icon:"📢",scope:"monthly",rarity:"RARE",condition:"월간 누적 컨택 500명 이상",flavor:"한 달에 500명의 목소리를 들었어요. 첫인사부터 밝게 웃은 덕이네요."},
  {id:"weekend_pioneer",name:"주말의 개척자",icon:"🚩",scope:"lifetime",rarity:"NORMAL",condition:"주말 [오늘 나가요] 업무일지 1일 이상",flavor:"주말에도 나선다는 선택, 그 첫 발걸음을 남겼어요."},
  {id:"weekend_champion",name:"주말 챔피언",icon:"🏆",scope:"lifetime",rarity:"RARE",condition:"주말 [오늘 나가요] 업무일지 3일 이상",flavor:"주말 세 번의 출근, 쉬는 날에도 꾸준함을 챙긴 성실함이에요."}
];
const pctKR=(kr:any)=>{const t=toNum(kr.target_value),c=toNum(kr.current_value),base=toNum(kr.baseline_value);if(t<=0)return 0;return Math.max(0,Math.min(100,kr.measurement_direction==="lower"?(base-c)/(base-t||1)*100:c/t*100));};
function aggregate(rows:any[]){
  const byDate=new Map<string,any>();
  rows.forEach(r=>{const d=day(r.report_date);if(!d)return;const a=byDate.get(d)||{report_date:d,sales:0,development_amount:0,contacts:0,closes:0,field_hours:0,monthly_actual:nullableNum(r.monthly_actual),monthly_target:nullableNum(r.monthly_target),weekly_actual:toNum(r.weekly_actual),weekly_target:toNum(r.weekly_target),locations:new Set<string>(),hasOutlierDevAmount:false};a.sales+=toNum(r.sales);a.contacts+=toNum(r.contacts);a.closes+=toNum(r.closes);a.field_hours+=toNum(r.field_hours);const dev=toNum(r.development_amount);if(dev>=100)a.hasOutlierDevAmount=true;else a.development_amount+=dev;const loc=normalizeLocation(r.location);if(loc)a.locations.add(loc);a.monthly_actual=nullableNum(r.monthly_actual);a.monthly_target=nullableNum(r.monthly_target);a.weekly_actual=toNum(r.weekly_actual);a.weekly_target=toNum(r.weekly_target);byDate.set(d,a);});
  return [...byDate.values()].sort((a,b)=>a.report_date.localeCompare(b.report_date));
}
function ovrFor(rows:any[]){
  const days=rows.length,contacts=rows.reduce((s,r)=>s+r.contacts,0),closes=rows.reduce((s,r)=>s+r.closes,0),sales=rows.reduce((s,r)=>s+r.sales,0),hours=rows.reduce((s,r)=>s+r.field_hours,0),dev=rows.reduce((s,r)=>s+r.development_amount,0);
  const score=(v:number,max:number)=>Math.max(40,Math.min(99,Math.round(40+Math.max(0,v)/max*59)));
  const vals=[hours>0?score(contacts/hours,8):null,contacts>0?score(closes/contacts,.5):null,sales>0?score(dev/sales,2.5):null,days?Math.min(99,Math.round(40+Math.min(80,hours)/80*35+Math.min(20,days)/20*24)):null,days?score(new Set(rows.filter(r=>r.sales>0).map(r=>r.report_date)).size/days,1):null].filter(v=>v!==null) as number[];
  return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
}
/** 월간 목표(1일~말일) 달성률 기준인 월간 목표 칭호 */
export const MONTHLY_CUTOFF_TITLE_IDS = ["monthly_finisher", "overachiever"];
export function isMonthlyCutoffTitle(t:{id?:string}|null|undefined){ return !!t && MONTHLY_CUTOFF_TITLE_IDS.includes(String(t.id||"")); }
/** 달력 월 기준: selectedMonth가 KST 현재 월보다 과거인 달이면 그 달의 월간 목표 기간이 끝난 것 */
export function isMonthlyCutoffClosed(selectedMonth:string|undefined|null,now:Date=new Date()){
  const m=String(selectedMonth||"").slice(0,7); if(!/^\d{4}-\d{2}$/.test(m)) return false;
  const kstToday=new Date(now.getTime()+9*3600*1000).toISOString().slice(0,10);
  const todayMonth=kstToday.slice(0,7);
  return m<todayMonth;
}
/** KST 기준 오늘 연·월·일 */
function kstToday(now:Date=new Date()){
  const k=new Date(now.getTime()+9*3600*1000);
  return {year:k.getUTCFullYear(),month:k.getUTCMonth()+1,day:k.getUTCDate()};
}
/** 선택 월의 '오늘부터 남은 일수'(오늘 포함). 지난 달이면 0, 다음 달이면 그 달 전체 일수 */
export function remainingDaysInMonth(selectedMonth:string|undefined|null,now:Date=new Date()):number{
  const today=kstToday(now);
  const pad2=(v:number)=>String(v).padStart(2,'0');
  const todayMonth=`${today.year}-${pad2(today.month)}`;
  const mk=/^\d{4}-\d{2}$/.test(String(selectedMonth||''))?String(selectedMonth):todayMonth;
  const [y,m]=mk.split('-').map(Number);
  const daysInMonth=new Date(Date.UTC(y,m,0)).getUTCDate();
  if(mk<todayMonth) return 0;
  if(mk>todayMonth) return daysInMonth;
  return Math.max(0,daysInMonth-today.day+1);
}
/** 월간 연속 칭호(노제로 위크)는 남은 일수 안에 달성 불가하면 추천 후보에서 제외 */
export function isStreakTitleAchievableInMonth(title:FieldTitle|null|undefined,selectedMonth:string|undefined|null,now:Date=new Date()):boolean{
  if(!title) return false;
  if(title.unlocked) return false;
  if(String(title.id)!=='no_zero_week') return true;
  const need=Number.isFinite(Number(title.needDays))?Number(title.needDays):5;
  return need<=remainingDaysInMonth(selectedMonth,now);
}
/** 홈 '다음 칭호' 후보 — 미해금 중 진행률 최고. 지난 달의 월간 목표 칭호·이번 달 안에 달성 불가능한 연속 칭호는 제외 */
export function pickNextTitle(titles:FieldTitle[],selectedMonth:string|undefined|null,now:Date=new Date()):FieldTitle|null{
  const closed=isMonthlyCutoffClosed(selectedMonth,now);
  return [...(titles||[])].filter(t=>!t.unlocked&&!(closed&&isMonthlyCutoffTitle(t))&&isStreakTitleAchievableInMonth(t,selectedMonth,now)).sort((a,b)=>b.progress-a.progress)[0]||null;
}
export function calculateFieldTitles(member:TitleMember,keyResults:any[],reports:any[],allMembers:TitleMember[],allKeyResults:any[],allReports:any[],checkins:any[]=[],now=new Date(),selectedMonth?:string,leaderboard?:TitleLeaderboardRow[]|null,extras?:TitleExtras|null):FieldTitle[]{
  const id=member.id, month=selectedMonth||`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const weekendOptinDays=Math.max(0,Math.floor(Number(extras?.weekendOptinDays)||0));
  const ownRaw=reports.filter(r=>r.author_id===id);
  // v68: 2027-01 월간 칭호는 1/4(월)부터 집계 — 1/1~1/3 보고서는 2027-01 월간 칭호 판정에서 제외 (SQL private.branch_member_titles 와 동일)
  const inTitleMonth=(d:string)=>d.startsWith(month)&&!(month==="2027-01"&&d<"2027-01-04");
  const ownAll=aggregate(ownRaw), monthly=ownAll.filter(r=>inTitleMonth(r.report_date));
  const ownKR=keyResults.filter(k=>k.owner_id===id);
  const sales=monthly.reduce((s,r)=>s+r.sales,0),contacts=monthly.reduce((s,r)=>s+r.contacts,0),closes=monthly.reduce((s,r)=>s+r.closes,0),hours=monthly.reduce((s,r)=>s+r.field_hours,0),dev=monthly.reduce((s,r)=>s+r.development_amount,0);
  const validDevRows=monthly.filter(r=>!r.hasOutlierDevAmount),validSales=validDevRows.reduce((s,r)=>s+r.sales,0),validDev=validDevRows.reduce((s,r)=>s+r.development_amount,0),avgWon=validSales>0?validDev*10000/validSales:0;
  const boardRows=(leaderboard||[]).filter(r=>r.ym===month);
  // v64: 일반 팀원에게는 RPC가 금액을 마스킹해 내려준다(타인 sales/development_amount/field_hours = null) — 순위(sales_rank/field_rank)로 판정
  const boardMasked=boardRows.some(r=>r&&(r.masked===true||r.sales===null||r.sales===undefined));
  const selfBoardRow=boardRows.find(r=>r.user_id===id)||null;
  const boardActive=boardRows.filter(r=>toNum(r.report_days)>0).map(r=>({id:r.user_id,sales:toNum(r.sales),dev:toNum(r.development_amount),hours:toNum(r.field_hours),has:true}));
  const activeMembers=boardRows.length?boardActive:allMembers.map(m=>{const rows=aggregate(allReports.filter(r=>r.author_id===m.id&&inTitleMonth(day(r.report_date))));const v=rows.reduce((s,r)=>s+r.sales,0),d=rows.reduce((s,r)=>s+r.development_amount,0),h=rows.reduce((s,r)=>s+r.field_hours,0);return{id:m.id,sales:v,dev:d,hours:h,has:rows.length>0};}).filter(x=>x.has);
  const salesRank=activeMembers.filter(x=>x.sales>sales).length+1,devRank=activeMembers.filter(x=>x.dev>dev).length+1;
  // '이달의 에이스'(전체 월 실적 1위)는 세일즈→개발액→필드시간→id 순으로 유일한 1위 1명만 (동률 시 개발액·필드시간으로 판정)
  const overallOrdered=[...activeMembers].sort((a,b)=>b.sales-a.sales||b.dev-a.dev||b.hours-a.hours||String(a.id).localeCompare(String(b.id)));
  const myRank=boardMasked?(selfBoardRow?toNum(selfBoardRow.sales_rank):0):Math.max(1,overallOrdered.findIndex(x=>x.id===id)+1);
  const maxRankedSales=activeMembers.length?Math.max(...activeMembers.map(x=>x.sales)):0;
  const days=monthly.length, sumContacts=contacts,sumCloses=closes,contactRate=sumContacts>0?sumCloses/sumContacts:0;
  const maxDayContacts=Math.max(0,...monthly.map(r=>r.contacts)),maxDaySales=Math.max(0,...monthly.map(r=>r.sales));
  const maxCalStreak=(()=>{let best=0,run=0,prev="";monthly.forEach(r=>{run=prev&&diffDays(prev,r.report_date)===1?run+1:1;best=Math.max(best,run);prev=r.report_date;});return best;})();
  const weekendDays=monthly.filter(r=>{const [y,m,d]=r.report_date.split("-").map(Number);const dow=new Date(y,m-1,d).getDay();return dow===0||dow===6;}).length;
  const maxNoZeroStreak=(()=>{let best=0,run=0;monthly.forEach(r=>{run=r.sales>=1?run+1:0;best=Math.max(best,run);});return best;})();
  const currentNoZeroStreak=(()=>{let run=0;for(let i=monthly.length-1;i>=0;i--){if(monthly[i].sales>=1)run++;else break;}return run;})();
  const maxDayRate=Math.max(0,...monthly.filter(r=>r.contacts>=20).map(r=>r.closes/r.contacts));
  const maxContactsPerHour=Math.max(0,...monthly.filter(r=>r.field_hours>0&&r.field_hours>=6).map(r=>r.contacts/r.field_hours));
  const oneShotRows=monthly.filter(r=>r.sales===1&&!r.hasOutlierDevAmount);
  const oneShotDev=Math.max(0,...oneShotRows.map(r=>r.development_amount));
  const monthRaw=ownRaw.filter(r=>inTitleMonth(day(r.report_date)));
  const personalTarget=personalMonthlyTargetOf(id,keyResults);
  const monthlyProgress=getEffectiveMonthlyProgress(monthRaw as any,month,ownRaw as any,personalTarget);
  const monthlyRate=monthlyProgress.target!==null&&monthlyProgress.target>0?monthlyProgress.ratio:0;
  const priorRows=ownAll.filter(r=>r.report_date.startsWith(getPrevYearMonth(month)));
  const monthDevOutlier=monthly.some(r=>r.hasOutlierDevAmount);
  const fieldRank=boardMasked?(selfBoardRow?toNum(selfBoardRow.field_rank):0):(boardRows.length?boardActive.filter(x=>x.hours>hours).length+1:allMembers.map(m=>({id:m.id,h:aggregate(allReports.filter(r=>r.author_id===m.id&&inTitleMonth(day(r.report_date)))).reduce((s,r)=>s+r.field_hours,0)})).sort((a,b)=>b.h-a.h).findIndex(x=>x.id===id)+1);
  const monthLocationCount=(()=>{const s=new Set<string>();monthly.forEach(r=>r.locations.forEach((loc:string)=>s.add(loc)));return s.size;})();
  const first=monthly[0],rocketSales=monthly.reduce((s,r)=>s+r.sales,0);
  const ordered=monthly;
  const zeroIndex=ordered.findIndex(r=>r.sales===0),zeroBreak=zeroIndex>=0&&ordered.slice(zeroIndex+1).some(r=>r.sales>=1);
  const lastTwo=monthly.slice(-2),curveGain=lastTwo.length===2&&lastTwo[0].sales>0?(lastTwo[1].sales-lastTwo[0].sales)/lastTwo[0].sales*100:0;
  const prevMonthlyProgress=lastTwo.length===2?getEffectiveMonthlyProgress(ownRaw.filter(r=>{const d=day(r.report_date);return inTitleMonth(d)&&d<day(lastTwo[1].report_date);}) as any,month,ownRaw as any,personalTarget):null;
  const curveRateGain=lastTwo.length===2&&prevMonthlyProgress&&prevMonthlyProgress.target!==null&&monthlyProgress.target!==null?(monthlyProgress.ratio-prevMonthlyProgress.ratio)*100:0;
  const cleanKR=ownKR.find(k=>/(비고|즉탈)/i.test(String(k.title||"")+" "+String(k.description||"")));
  const cleanRate=cleanKR?pctKR(cleanKR):0;
  const locationDays=new Map<string,number>();ownAll.forEach(r=>r.locations.forEach((loc:string)=>locationDays.set(loc,(locationDays.get(loc)||0)+1)));
  const maxLocationDays=Math.max(0,...locationDays.values()),maxDelta=(()=>{const months=[...new Set(ownAll.map(r=>r.report_date.slice(0,7)))].sort();let best=0;for(let i=1;i<months.length;i++){const prev=ownAll.filter(r=>r.report_date.startsWith(months[i-1])),cur=ownAll.filter(r=>r.report_date.startsWith(months[i]));if(getPrevYearMonth(months[i])!==months[i-1]||prev.length<3||cur.length<3||prev.some(r=>r.hasOutlierDevAmount)||cur.some(r=>r.hasOutlierDevAmount))continue;const a=ovrFor(prev),b=ovrFor(cur);if(a!==null&&b!==null)best=Math.max(best,b-a);}return best;})();
  const lifetimeContacts=ownAll.reduce((s,r)=>s+r.contacts,0),lifetimeSales=ownAll.reduce((s,r)=>s+r.sales,0),hasOutlierDevAmount=ownAll.some(r=>r.hasOutlierDevAmount);
  const lifetimeCloses=ownAll.reduce((s,r)=>s+r.closes,0),lifetimeHours=ownAll.reduce((s,r)=>s+r.field_hours,0),lifetimeDev=ownAll.reduce((s,r)=>s+r.development_amount,0);
  const weekendLifetimeDays=ownAll.filter(r=>{const [y,m,d]=r.report_date.split("-").map(Number);const dow=new Date(y,m-1,d).getDay();return dow===0||dow===6;}).length;
  const activeMonthCount=new Set(ownAll.map(r=>r.report_date.slice(0,7))).size;
  const multikillDays=ownAll.filter(r=>r.sales>=3).length;
  const longDayCount=ownAll.filter(r=>r.field_hours>=8).length;
  // v52: 그 달 지점(승인 팀원) 보고일 수 — 순위형 월간 칭호(ace · field_king) 잠금 판정
  const branchReportDays=(()=>{const okIds=new Set((allMembers||[]).filter(m=>m&&(!m.status||m.status==='approved')).map(m=>m.id));const set=new Set<string>();(allReports||[]).forEach(r=>{if(!r||!okIds.has(r.author_id))return;const d=day(r.report_date);if(inTitleMonth(d))set.add(d);});return set.size;})();
  const rankLocked=!isMonthlyCutoffClosed(month,now)&&branchReportDays<RANK_MONTHLY_MIN_BRANCH_DAYS;
  const rankLockHint='집계 중 · 지점 보고일 '+branchReportDays+'/'+RANK_MONTHLY_MIN_BRANCH_DAYS+'일';
  const rankLockProgress=clamp(branchReportDays/RANK_MONTHLY_MIN_BRANCH_DAYS*100);
  const vals:Record<string,{ok:boolean;progress:number;hint:string;basis?:string}> = {
    ace:{ok:!rankLocked&&days>0&&sales>0&&myRank===1,progress:rankLocked?rankLockProgress:(days?clamp(100-Math.max(0,(myRank||6)-1)*20):0),hint:rankLocked?rankLockHint:(days?`현재 ${myRank||'-'}위 · 1위 필요`:"이번 달 기록이 필요해요")},
    amount_sniper:{ok:validSales>0&&avgWon>=25000,progress:clamp(avgWon/25000*100),hint:`건당 ${Math.floor(avgWon).toLocaleString()}원 · ${Math.max(1,Math.ceil(25000-avgWon)).toLocaleString()}원 더 필요`},
    clean_finisher:{ok:!!cleanKR&&cleanRate>=100,progress:cleanKR?clamp(cleanRate):0,hint:cleanKR?`목표 달성률 ${Math.floor(cleanRate)}% · 100% 필요`:"목표 달성률 100% 필요"},
    closing_master:{ok:contacts>=30&&contactRate>=.35,progress:clamp(Math.min(contacts/30,contactRate/.35)*100),hint:contacts<30?`컨택 ${contacts}/30회 · ${30-contacts}회 남음`:`클로즈율 ${Math.floor(contactRate*100)}% · 35% 필요`},
    openrun_killer:{ok:ownKR.some(k=>pctKR(k)>=80),progress:clamp(Math.max(0,...ownKR.map(pctKR))),hint:ownKR.length?`최고 달성률 ${Math.floor(Math.max(...ownKR.map(pctKR)))}% · 80% 필요`:"담당 KR 기록이 필요해요"},
    rocket_start:{ok:days>0&&rocketSales>=1,progress:clamp(rocketSales?100:0),hint:`월 누적 세일즈 ${rocketSales}/1건`},
    rising_curve:{ok:curveGain>=10||curveRateGain>=10,progress:clamp(Math.max(curveGain,curveRateGain)/10*100),hint:lastTwo.length===2?`세일즈 변화 ${Math.round(curveGain)}% · 달성률 변화 ${Math.round(curveRateGain)}%p`:"비교할 보고일 2일이 필요해요"},
    field_king:{ok:!rankLocked&&(contacts>=300||(days>0&&fieldRank>0&&fieldRank<=2)),progress:rankLocked?rankLockProgress:(contacts>=300?100:fieldRank>0?clamp(100-(fieldRank-1)*35):0),hint:rankLocked?rankLockHint:`월 컨택 ${contacts}회 · 필드시간 ${hours.toFixed(1)}시간 · 현재 ${fieldRank||"-"}위`},
    bulldozer:{ok:maxDaySales>=4,progress:clamp(maxDaySales/4*100),hint:`단일 보고일 최고 ${maxDaySales}/4건`},
    zero_breaker:{ok:zeroBreak,progress:zeroBreak?100:zeroIndex>=0?50:0,hint:zeroIndex>=0?"제로일 이후 세일즈 1건 필요":"제로 세일즈와 이후 기록이 필요해요"},
    perfect_attendance:{ok:days>=20,progress:clamp(days/20*100),hint:`출근 ${days}/20일 · ${Math.max(0,20-days)}일 남음`},
    iron_streak:{ok:maxCalStreak>=5,progress:clamp(maxCalStreak/5*100),hint:`최장 연속 ${maxCalStreak}/5일`},
    weekend_warrior:{ok:weekendDays>=1,progress:weekendDays?100:0,hint:`토·일 출근 ${weekendDays}회`},
    club_100h:{ok:hours>=100,progress:clamp(hours/100*100),hint:`누적 ${hours.toFixed(1)}/100시간`},
    no_zero_week:{ok:maxNoZeroStreak>=5,progress:maxNoZeroStreak>=5?100:clamp(currentNoZeroStreak/5*100),hint:`연속 세일즈 ${currentNoZeroStreak}/5출근일`},
    sniper:{ok:maxDayRate>=.5,progress:clamp(maxDayRate/.5*100),hint:`컨택 20명+ 중 최고 전환율 ${Math.floor(maxDayRate*100)}% · 50% 필요`},
    machine_gun:{ok:maxDayContacts>=80,progress:clamp(maxDayContacts/80*100),hint:`최고 ${maxDayContacts}/80명`},
    thousand_contacts:{ok:sumContacts>=1000,progress:clamp(sumContacts/1000*100),hint:`누적 ${sumContacts.toLocaleString()}/1,000명`},
    sharpshooter:{ok:days>=5&&sumContacts>0&&contactRate>=.35,progress:days<5?clamp(days/5*40):clamp(contactRate/.35*100),hint:days<5?`출근 ${days}/5일 이상 필요`:`월 전환율 ${Math.floor(contactRate*100)}% · 35% 필요`},
    time_wizard:{ok:maxContactsPerHour>=7,progress:clamp(maxContactsPerHour/7*100),hint:`6h+ 기준 최고 시간당 ${Math.floor(maxContactsPerHour*10)/10}명 · 7명 필요`},
    one_shot:{ok:oneShotRows.some(r=>r.development_amount>=3),progress:clamp(oneShotDev/3*100),hint:`1건 최고 ${floor2(oneShotDev)}만원 · 3만원 필요`},
    hat_trick:{ok:maxDaySales>=3,progress:clamp(maxDaySales/3*100),hint:`일 최고 ${maxDaySales}/3건`},
    focus_king:{ok:maxDaySales>=5,progress:clamp(maxDaySales/5*100),hint:`일 최고 ${maxDaySales}/5건`},
    monthly_finisher:{ok:monthlyRate>=1,progress:clamp(monthlyRate*100),hint:`월간 목표 ${Math.floor(monthlyRate*100)}% (1일~말일) · 100% 필요`,basis:monthlyProgress.targetBasis},
    overachiever:{ok:monthlyRate>=1.2,progress:clamp(monthlyRate/1.2*100),hint:`월간 목표 ${Math.floor(monthlyRate*100)}% (1일~말일) · 120% 필요`,basis:monthlyProgress.targetBasis},
    first_step:{ok:ownAll.length>=1,progress:ownAll.length?100:0,hint:`누적 출근일 ${ownAll.length}/1일`},
    veteran:{ok:ownAll.length>=30,progress:clamp(ownAll.length/30*100),hint:`누적 출근일 ${ownAll.length}/30일`},
    hundred_battles:{ok:ownAll.length>=100,progress:clamp(ownAll.length/100*100),hint:`누적 출근일 ${ownAll.length}/100일`},
    contact_collector:{ok:lifetimeContacts>=1000,progress:clamp(lifetimeContacts/1000*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/1,000명`},
    contact_monster:{ok:lifetimeContacts>=5000,progress:clamp(lifetimeContacts/5000*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/5,000명`},
    half_century:{ok:lifetimeSales>=50,progress:clamp(lifetimeSales/50*100),hint:`누적 세일즈 ${lifetimeSales}/50건`},
    centurion:{ok:lifetimeSales>=100,progress:clamp(lifetimeSales/100*100),hint:`누적 세일즈 ${lifetimeSales}/100건`},
    nomad:{ok:locationDays.size>=10,progress:clamp(locationDays.size/10*100),hint:`서로 다른 지역 ${locationDays.size}/10곳`},
    local_boss:{ok:maxLocationDays>=15,progress:clamp(maxLocationDays/15*100),hint:`최다 지역 출근 ${maxLocationDays}/15일`},
    phoenix:{ok:maxDelta>=10,progress:clamp(maxDelta/10*100),hint:`최고 월간 상승 +${maxDelta}점 · +10점 필요`},
    rookie_grad:{ok:ownAll.length>=10,progress:clamp(ownAll.length/10*100),hint:`누적 출근 ${ownAll.length}/10일`},
    half_hundred_days:{ok:ownAll.length>=50,progress:clamp(ownAll.length/50*100),hint:`누적 출근 ${ownAll.length}/50일`},
    hours_300:{ok:lifetimeHours>=300,progress:clamp(lifetimeHours/300*100),hint:`누적 현장 시간 ${lifetimeHours.toFixed(1)}/300시간`},
    hours_1000:{ok:lifetimeHours>=1000,progress:clamp(lifetimeHours/1000*100),hint:`누적 현장 시간 ${lifetimeHours.toFixed(1)}/1,000시간`},
    talk_rookie:{ok:lifetimeContacts>=500,progress:clamp(lifetimeContacts/500*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/500명`},
    contact_10k:{ok:lifetimeContacts>=10000,progress:clamp(lifetimeContacts/10000*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/10,000명`},
    closing_lover:{ok:lifetimeCloses>=100,progress:clamp(lifetimeCloses/100*100),hint:`누적 클로즈 ${lifetimeCloses}/100회`},
    handshake_god:{ok:lifetimeCloses>=500,progress:clamp(lifetimeCloses/500*100),hint:`누적 클로즈 ${lifetimeCloses}/500회`},
    first_harvest:{ok:lifetimeSales>=10,progress:clamp(lifetimeSales/10*100),hint:`누적 세일즈 ${lifetimeSales}/10건`},
    legend_200:{ok:lifetimeSales>=200,progress:clamp(lifetimeSales/200*100),hint:`누적 세일즈 ${lifetimeSales}/200건`},
    sales_300:{ok:lifetimeSales>=300,progress:clamp(lifetimeSales/300*100),hint:`누적 세일즈 ${lifetimeSales}/300건 · ${Math.max(0,300-lifetimeSales)}건 남음`},
    sales_400:{ok:lifetimeSales>=400,progress:clamp(lifetimeSales/400*100),hint:`누적 세일즈 ${lifetimeSales}/400건 · ${Math.max(0,400-lifetimeSales)}건 남음`},
    sales_500:{ok:lifetimeSales>=500,progress:clamp(lifetimeSales/500*100),hint:`누적 세일즈 ${lifetimeSales}/500건 · ${Math.max(0,500-lifetimeSales)}건 남음`},
    sales_600:{ok:lifetimeSales>=600,progress:clamp(lifetimeSales/600*100),hint:`누적 세일즈 ${lifetimeSales}/600건 · ${Math.max(0,600-lifetimeSales)}건 남음`},
    sales_700:{ok:lifetimeSales>=700,progress:clamp(lifetimeSales/700*100),hint:`누적 세일즈 ${lifetimeSales}/700건 · ${Math.max(0,700-lifetimeSales)}건 남음`},
    sales_800:{ok:lifetimeSales>=800,progress:clamp(lifetimeSales/800*100),hint:`누적 세일즈 ${lifetimeSales}/800건 · ${Math.max(0,800-lifetimeSales)}건 남음`},
    sales_900:{ok:lifetimeSales>=900,progress:clamp(lifetimeSales/900*100),hint:`누적 세일즈 ${lifetimeSales}/900건 · ${Math.max(0,900-lifetimeSales)}건 남음`},
    sales_1000:{ok:lifetimeSales>=1000,progress:clamp(lifetimeSales/1000*100),hint:`누적 세일즈 ${lifetimeSales}/1,000건 · ${Math.max(0,1000-lifetimeSales)}건 남음`},
    million_field:{ok:lifetimeDev>=100,progress:clamp(lifetimeDev/100*100),hint:`누적 개발액 ${rounded(lifetimeDev).toLocaleString()}/100만원`},
    three_million_club:{ok:lifetimeDev>=300,progress:clamp(lifetimeDev/300*100),hint:`누적 개발액 ${rounded(lifetimeDev).toLocaleString()}/300만원`},
    town_explorer:{ok:locationDays.size>=5,progress:clamp(locationDays.size/5*100),hint:`서로 다른 지역 ${locationDays.size}/5곳`},
    map_master:{ok:locationDays.size>=20,progress:clamp(locationDays.size/20*100),hint:`서로 다른 지역 ${locationDays.size}/20곳`},
    alley_captain:{ok:maxLocationDays>=30,progress:clamp(maxLocationDays/30*100),hint:`최다 지역 출근 ${maxLocationDays}/30일`},
    weekend_artisan:{ok:weekendLifetimeDays>=10,progress:clamp(weekendLifetimeDays/10*100),hint:`주말(토·일) 출근 ${weekendLifetimeDays}/10일`},
    four_seasons:{ok:activeMonthCount>=4,progress:clamp(activeMonthCount/4*100),hint:`활동한 달 ${activeMonthCount}/4개월`},
    half_year_runner:{ok:activeMonthCount>=6,progress:clamp(activeMonthCount/6*100),hint:`활동한 달 ${activeMonthCount}/6개월`},
    multikill_artisan:{ok:multikillDays>=5,progress:clamp(multikillDays/5*100),hint:`하루 3건 이상 세일즈 ${multikillDays}/5회`},
    iron_stamina:{ok:longDayCount>=10,progress:clamp(longDayCount/10*100),hint:`하루 8시간 이상 근무 ${longDayCount}/10일`}
    ,month_sales_10:{ok:sales>=10,progress:clamp(sales/10*100),hint:`월 누적 세일즈 ${sales}/10건`}
    ,month_sales_20:{ok:sales>=20,progress:clamp(sales/20*100),hint:`월 누적 세일즈 ${sales}/20건`}
    ,month_sales_30:{ok:sales>=30,progress:clamp(sales/30*100),hint:`월 누적 세일즈 ${sales}/30건`}
    ,month_dev_30:{ok:dev>=30,progress:clamp(dev/30*100),hint:`월 개발액 ${floor2(dev)}/30만원`}
    ,month_dev_60:{ok:dev>=60,progress:clamp(dev/60*100),hint:`월 개발액 ${floor2(dev)}/60만원`}
    ,month_dev_100:{ok:dev>=100,progress:clamp(dev/100*100),hint:`월 개발액 ${floor2(dev)}/100만원`}
    ,month_hours_50:{ok:hours>=50,progress:clamp(hours/50*100),hint:`월 현장시간 ${hours.toFixed(1)}/50시간`}
    ,month_hours_150:{ok:hours>=150,progress:clamp(hours/150*100),hint:`월 현장시간 ${hours.toFixed(1)}/150시간`}
    ,month_regions_5:{ok:monthLocationCount>=5,progress:clamp(monthLocationCount/5*100),hint:`월 서로 다른 지역 ${monthLocationCount}/5곳`}
    ,month_contact_500:{ok:sumContacts>=500,progress:clamp(sumContacts/500*100),hint:`월 누적 컨택 ${sumContacts.toLocaleString()}/500명`}
    ,weekend_pioneer:{ok:weekendOptinDays>=1,progress:clamp(weekendOptinDays/1*100),hint:`주말 [오늘 나가요] 출근 ${weekendOptinDays}/1일`}
    ,weekend_champion:{ok:weekendOptinDays>=3,progress:clamp(weekendOptinDays/3*100),hint:`주말 [오늘 나가요] 출근 ${weekendOptinDays}/3일`}
  };
  return defs.map(d=>{const v=vals[d.id];const rarityTier=d.rarity.toLowerCase() as TitleTier;const extra:Partial<FieldTitle>=d.id==='no_zero_week'?{streak:currentNoZeroStreak,needDays:v.ok?0:Math.max(0,5-currentNoZeroStreak)}:{};if(d.scope==='monthly'){const cnt=Math.max(0,Math.floor(Number(extras?.earnCounts?.[d.id])||0));const st=titleStreakTier(cnt);const run=longestConsecutiveMonths(extras?.earnMonths?.[d.id]);extra.earnCount=cnt;extra.streakTier=st?st.key:'';extra.streakLabel=st?st.label:'';extra.streakName=st?st.name:'';extra.streakRun=run;}else{extra.earnCount=0;extra.streakTier='';extra.streakLabel='';extra.streakName='';extra.streakRun=0;}return{id:d.id,name:d.name,icon:d.icon,emoji:d.icon,scope:d.scope,rarity:d.rarity,tier:rarityTier,condition:d.condition,flavor:d.flavor,unlocked:v.ok,progress:v.ok?100:clamp(v.progress),hint:v.ok?"획득 완료":v.hint,basis:v.basis||"",...extra};});
}
export function selectRepresentativeTitle(titles:FieldTitle[],preferred?:string|null){const rank={legend:4,epic:3,rare:2,normal:1};const legacy:Record<string,string>={sniper:"amount_sniper",clean:"clean_finisher",closer:"closing_master",openrun:"openrun_killer",rocket:"rocket_start",curve:"rising_curve",fieldking:"field_king",zerobreaker:"zero_breaker"};const preferredId=preferred?(legacy[preferred]||preferred):null;return titles.find(t=>t.id===preferredId&&t.unlocked)||[...titles].filter(t=>t.unlocked).sort((a,b)=>rank[b.tier]-rank[a.tier])[0]||null;}

/** 73종 칭호 정의(순서 유지) — 서버 공개 프로필 RPC가 돌려준 unlocked_title_ids를 화면용 칭호 목록으로 복원할 때 사용 */
export const TITLE_DEFS = defs.map(d => ({ ...d }));
export function titleDefById(id: string | null | undefined, extras?: TitleExtras | null) {
  const found = defs.find(d => d.id === String(id || ''));
  if (!found) return null;
  let streakExtra: Partial<FieldTitle> = {earnCount:0,streakTier:'',streakLabel:'',streakName:'',streakRun:0};
  if (found.scope === 'monthly') {
    const cnt = Math.max(0, Math.floor(Number(extras?.earnCounts?.[found.id]) || 0));
    const st = titleStreakTier(cnt);
    streakExtra = { earnCount: cnt, streakTier: st ? st.key : '', streakLabel: st ? st.label : '', streakName: st ? st.name : '', streakRun: longestConsecutiveMonths(extras?.earnMonths?.[found.id]) };
  }
  return { ...found, emoji: found.icon, tier: found.rarity.toLowerCase() as TitleTier, ...streakExtra };
}
/** 해금된 칭호 id 목록 → FieldTitle[] (해금 외 칭호는 미해금·진행률 0으로 표시) */
export function titlesFromUnlockedIds(ids: Array<string | null | undefined> | null | undefined, extras?: TitleExtras | null): FieldTitle[] {
  const set = new Set((ids || []).map(x => String(x || '')).filter(Boolean));
  return defs.map(d => {
    const unlocked = set.has(d.id);
    let streakExtra: Partial<FieldTitle> = {earnCount:0,streakTier:'',streakLabel:'',streakName:'',streakRun:0};
    if (d.scope === 'monthly') {
      const cnt = Math.max(0, Math.floor(Number(extras?.earnCounts?.[d.id]) || 0));
      const st = titleStreakTier(cnt);
      streakExtra = { earnCount: cnt, streakTier: st ? st.key : '', streakLabel: st ? st.label : '', streakName: st ? st.name : '', streakRun: longestConsecutiveMonths(extras?.earnMonths?.[d.id]) };
    }
    return {
      id: d.id, name: d.name, icon: d.icon, emoji: d.icon, scope: d.scope, rarity: d.rarity,
      tier: d.rarity.toLowerCase() as TitleTier, condition: d.condition, flavor: d.flavor,
      unlocked, progress: unlocked ? 100 : 0, hint: unlocked ? '획득 완료' : '', ...streakExtra,
    };
  });
}
