export type TitleScope = "monthly" | "lifetime";
export type TitleRarity = "EPIC" | "RARE" | "NORMAL";
export type TitleTier = "normal" | "rare" | "epic";
export interface TitleResult {
  id: string; name: string; icon: string; scope: TitleScope; rarity: TitleRarity;
  unlocked: boolean; progress: number; condition: string; hint: string;
  emoji: string; tier: TitleTier;
}
export type FieldTitle = TitleResult;
export type TitleMember = { id: string; full_name?: string; created_at?: string; team_id?: string | null };
const toNum = (v: unknown): number => Number.isFinite(Number(v)) ? Number(v) : 0;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 0)));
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
const defs: Array<{id:string;name:string;icon:string;scope:TitleScope;rarity:TitleRarity;condition:string}> = [
  {id:"ace",name:"이달의 에이스",icon:"🔥",scope:"monthly",rarity:"EPIC",condition:"월 실적 1위"},
  {id:"amount_sniper",name:"어마운트 저격수",icon:"🎯",scope:"monthly",rarity:"RARE",condition:"건당 평균 개발액 25,000원 이상"},
  {id:"clean_finisher",name:"클린 피니셔",icon:"💎",scope:"monthly",rarity:"RARE",condition:"비고·즉탈 관련 KR 달성률 100% 이상"},
  {id:"closing_master",name:"클로징 장인",icon:"🧠",scope:"monthly",rarity:"RARE",condition:"컨택 30회 및 클로즈율 35% 이상"},
  {id:"openrun_killer",name:"오픈런 킬러",icon:"⚡",scope:"monthly",rarity:"NORMAL",condition:"담당 KR 달성률 80% 이상"},
  {id:"rocket_start",name:"로켓 스타트",icon:"🚀",scope:"monthly",rarity:"NORMAL",condition:"첫 출근 이후 누적 세일즈 1건 이상"},
  {id:"rising_curve",name:"상승 커브",icon:"📈",scope:"monthly",rarity:"NORMAL",condition:"연속 보고일 세일즈 또는 달성률 10%p 상승"},
  {id:"field_king",name:"필드의 왕",icon:"🗣️",scope:"monthly",rarity:"NORMAL",condition:"컨택 300회 또는 필드시간 상위 2위"},
  {id:"bulldozer",name:"불도저",icon:"🔥",scope:"monthly",rarity:"NORMAL",condition:"하루 세일즈 4건 이상"},
  {id:"zero_breaker",name:"제로 브레이커",icon:"🛡️",scope:"monthly",rarity:"NORMAL",condition:"제로 세일즈 이후 세일즈 기록"},
  {id:"perfect_attendance",name:"개근상",icon:"📅",scope:"monthly",rarity:"NORMAL",condition:"고유 출근일 20일 이상"},
  {id:"iron_streak",name:"무적의 허리",icon:"🔗",scope:"monthly",rarity:"NORMAL",condition:"연속 출근 5일 이상"},
  {id:"weekend_warrior",name:"주말 전사",icon:"🌅",scope:"monthly",rarity:"NORMAL",condition:"토요일 또는 일요일 출근"},
  {id:"club_100h",name:"백시간 클럽",icon:"⏱️",scope:"monthly",rarity:"RARE",condition:"필드시간 100시간 이상"},
  {id:"no_zero_week",name:"노제로 위크",icon:"🧱",scope:"monthly",rarity:"RARE",condition:"연속 5출근일 세일즈 1건 이상"},
  {id:"sniper",name:"스나이퍼",icon:"🎯",scope:"monthly",rarity:"RARE",condition:"하루 컨택 20명 이상 및 전환율 50% 이상"},
  {id:"machine_gun",name:"기관총 토크",icon:"💬",scope:"monthly",rarity:"NORMAL",condition:"하루 컨택 80명 이상"},
  {id:"thousand_contacts",name:"천인참",icon:"⚔️",scope:"monthly",rarity:"EPIC",condition:"월 누적 컨택 1,000명 이상"},
  {id:"sharpshooter",name:"백발백중",icon:"🏹",scope:"monthly",rarity:"RARE",condition:"5일 이상 출근 및 월 전환율 35% 이상"},
  {id:"time_wizard",name:"시간의 마법사",icon:"⌛",scope:"monthly",rarity:"RARE",condition:"하루 6시간 이상 및 시간당 컨택 7명 이상"},
  {id:"one_shot",name:"원샷원킬",icon:"💥",scope:"monthly",rarity:"RARE",condition:"하루 세일즈 1건 및 개발액 3만원 이상"},
  {id:"hat_trick",name:"해트트릭",icon:"⚽",scope:"monthly",rarity:"NORMAL",condition:"하루 세일즈 3건 이상"},
  {id:"focus_king",name:"포커스 킹",icon:"👑",scope:"monthly",rarity:"EPIC",condition:"하루 세일즈 5건 이상"},
  {id:"monthly_finisher",name:"월간 완주자",icon:"🏁",scope:"monthly",rarity:"RARE",condition:"월간 목표 100% 이상"},
  {id:"overachiever",name:"초과 달성자",icon:"🚀",scope:"monthly",rarity:"EPIC",condition:"월간 목표 120% 이상"},
  {id:"first_step",name:"첫 발걸음",icon:"👟",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근일 1일 이상"},
  {id:"veteran",name:"베테랑 캠페이너",icon:"🎖️",scope:"lifetime",rarity:"NORMAL",condition:"누적 출근일 50일 이상"},
  {id:"hundred_battles",name:"백전노장",icon:"🏅",scope:"lifetime",rarity:"RARE",condition:"누적 출근일 100일 이상"},
  {id:"contact_collector",name:"컨택 수집가",icon:"📣",scope:"lifetime",rarity:"NORMAL",condition:"누적 컨택 1,000명 이상"},
  {id:"contact_monster",name:"컨택 괴물",icon:"👹",scope:"lifetime",rarity:"EPIC",condition:"누적 컨택 5,000명 이상"},
  {id:"half_century",name:"하프 센추리",icon:"⭐",scope:"lifetime",rarity:"RARE",condition:"누적 세일즈 50건 이상"},
  {id:"centurion",name:"센추리온",icon:"🏛️",scope:"lifetime",rarity:"EPIC",condition:"누적 세일즈 100건 이상"},
  {id:"nomad",name:"전국 유랑단",icon:"🗺️",scope:"lifetime",rarity:"RARE",condition:"서로 다른 지역 10곳 이상"},
  {id:"local_boss",name:"터줏대감",icon:"📍",scope:"lifetime",rarity:"NORMAL",condition:"한 지역 누적 출근일 15일 이상"},
  {id:"phoenix",name:"불사조",icon:"🦅",scope:"lifetime",rarity:"EPIC",condition:"월간 OVR 상승폭 10점 이상"}
];
const pctKR=(kr:any)=>{const t=toNum(kr.target_value),c=toNum(kr.current_value),base=toNum(kr.baseline_value);if(t<=0)return 0;return Math.max(0,Math.min(100,kr.measurement_direction==="lower"?(base-c)/(base-t||1)*100:c/t*100));};
function aggregate(rows:any[]){
  const byDate=new Map<string,any>();
  rows.forEach(r=>{const d=day(r.report_date);if(!d)return;const a=byDate.get(d)||{report_date:d,sales:0,development_amount:0,contacts:0,closes:0,field_hours:0,monthly_actual:toNum(r.monthly_actual),monthly_target:toNum(r.monthly_target),weekly_actual:toNum(r.weekly_actual),weekly_target:toNum(r.weekly_target),locations:new Set<string>(),hasOutlierDevAmount:false};a.sales+=toNum(r.sales);a.contacts+=toNum(r.contacts);a.closes+=toNum(r.closes);a.field_hours+=toNum(r.field_hours);const dev=toNum(r.development_amount);if(dev>=100)a.hasOutlierDevAmount=true;else a.development_amount+=dev;const loc=normalizeLocation(r.location);if(loc)a.locations.add(loc);a.monthly_actual=toNum(r.monthly_actual);a.monthly_target=toNum(r.monthly_target);a.weekly_actual=toNum(r.weekly_actual);a.weekly_target=toNum(r.weekly_target);byDate.set(d,a);});
  return [...byDate.values()].sort((a,b)=>a.report_date.localeCompare(b.report_date));
}
function ovrFor(rows:any[]){
  const days=rows.length,contacts=rows.reduce((s,r)=>s+r.contacts,0),closes=rows.reduce((s,r)=>s+r.closes,0),sales=rows.reduce((s,r)=>s+r.sales,0),hours=rows.reduce((s,r)=>s+r.field_hours,0),dev=rows.reduce((s,r)=>s+r.development_amount,0);
  const score=(v:number,max:number)=>Math.max(40,Math.min(99,Math.round(40+Math.max(0,v)/max*59)));
  const vals=[hours>0?score(contacts/hours,8):null,contacts>0?score(closes/contacts,.5):null,sales>0?score(dev/sales,2.5):null,days?Math.min(99,Math.round(40+Math.min(80,hours)/80*35+Math.min(20,days)/20*24)):null,days?score(new Set(rows.filter(r=>r.sales>0).map(r=>r.report_date)).size/days,1):null].filter(v=>v!==null) as number[];
  return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
}
export function calculateFieldTitles(member:TitleMember,keyResults:any[],reports:any[],allMembers:TitleMember[],allKeyResults:any[],allReports:any[],checkins:any[]=[],now=new Date(),selectedMonth?:string):FieldTitle[]{
  const id=member.id, month=selectedMonth||`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const ownAll=aggregate(reports.filter(r=>r.author_id===id)), monthly=ownAll.filter(r=>r.report_date.startsWith(month));
  const ownKR=keyResults.filter(k=>k.owner_id===id);
  const sales=monthly.reduce((s,r)=>s+r.sales,0),contacts=monthly.reduce((s,r)=>s+r.contacts,0),closes=monthly.reduce((s,r)=>s+r.closes,0),hours=monthly.reduce((s,r)=>s+r.field_hours,0),dev=monthly.reduce((s,r)=>s+r.development_amount,0);
  const validDevRows=monthly.filter(r=>!r.hasOutlierDevAmount),validSales=validDevRows.reduce((s,r)=>s+r.sales,0),validDev=validDevRows.reduce((s,r)=>s+r.development_amount,0),avgWon=validSales>0?validDev*10000/validSales:0;
  const activeMembers=allMembers.map(m=>{const rows=aggregate(allReports.filter(r=>r.author_id===m.id&&day(r.report_date).startsWith(month)));const v=rows.reduce((s,r)=>s+r.sales,0),d=rows.reduce((s,r)=>s+r.development_amount,0);return{id:m.id,sales:v,dev:d,has:rows.length>0};}).filter(x=>x.has);
  const salesRank=activeMembers.filter(x=>x.sales>sales).length+1,devRank=activeMembers.filter(x=>x.dev>dev).length+1,myRank=Math.min(salesRank,devRank);
  const maxRankedSales=activeMembers.length?Math.max(...activeMembers.map(x=>x.sales)):0;
  const days=monthly.length, sumContacts=contacts,sumCloses=closes,contactRate=sumContacts>0?sumCloses/sumContacts:0;
  const maxDayContacts=Math.max(0,...monthly.map(r=>r.contacts)),maxDaySales=Math.max(0,...monthly.map(r=>r.sales));
  const maxCalStreak=(()=>{let best=0,run=0,prev="";monthly.forEach(r=>{run=prev&&diffDays(prev,r.report_date)===1?run+1:1;best=Math.max(best,run);prev=r.report_date;});return best;})();
  const weekendDays=monthly.filter(r=>{const [y,m,d]=r.report_date.split("-").map(Number);const dow=new Date(y,m-1,d).getDay();return dow===0||dow===6;}).length;
  const maxNoZeroStreak=(()=>{let best=0,run=0;monthly.forEach(r=>{run=r.sales>=1?run+1:0;best=Math.max(best,run);});return best;})();
  const maxDayRate=Math.max(0,...monthly.filter(r=>r.contacts>=20).map(r=>r.closes/r.contacts));
  const maxContactsPerHour=Math.max(0,...monthly.filter(r=>r.field_hours>0&&r.field_hours>=6).map(r=>r.contacts/r.field_hours));
  const oneShotRows=monthly.filter(r=>r.sales===1&&!r.hasOutlierDevAmount);
  const oneShotDev=Math.max(0,...oneShotRows.map(r=>r.development_amount));
  const latest=monthly.at(-1),monthlyRate=latest&&latest.monthly_target>0?latest.monthly_actual/latest.monthly_target:0;
  const priorRows=ownAll.filter(r=>r.report_date.startsWith(getPrevYearMonth(month)));
  const monthDevOutlier=monthly.some(r=>r.hasOutlierDevAmount);
  const fieldRank=allMembers.map(m=>({id:m.id,h:aggregate(allReports.filter(r=>r.author_id===m.id&&day(r.report_date).startsWith(month))).reduce((s,r)=>s+r.field_hours,0)})).sort((a,b)=>b.h-a.h).findIndex(x=>x.id===id)+1;
  const first=monthly[0],rocketSales=monthly.reduce((s,r)=>s+r.sales,0);
  const ordered=monthly;
  const zeroIndex=ordered.findIndex(r=>r.sales===0),zeroBreak=zeroIndex>=0&&ordered.slice(zeroIndex+1).some(r=>r.sales>=1);
  const lastTwo=monthly.slice(-2),curveGain=lastTwo.length===2&&lastTwo[0].sales>0?(lastTwo[1].sales-lastTwo[0].sales)/lastTwo[0].sales*100:0;
  const curveRateGain=lastTwo.length===2&&lastTwo[0].monthly_target>0?(lastTwo[1].monthly_actual/lastTwo[1].monthly_target-lastTwo[0].monthly_actual/lastTwo[0].monthly_target)*100:0;
  const cleanKR=ownKR.find(k=>/(비고|즉탈)/i.test(String(k.title||"")+" "+String(k.description||"")));
  const cleanRate=cleanKR?pctKR(cleanKR):0;
  const locationDays=new Map<string,number>();ownAll.forEach(r=>r.locations.forEach((loc:string)=>locationDays.set(loc,(locationDays.get(loc)||0)+1)));
  const maxLocationDays=Math.max(0,...locationDays.values()),maxDelta=(()=>{const months=[...new Set(ownAll.map(r=>r.report_date.slice(0,7)))].sort();let best=0;for(let i=1;i<months.length;i++){const prev=ownAll.filter(r=>r.report_date.startsWith(months[i-1])),cur=ownAll.filter(r=>r.report_date.startsWith(months[i]));if(getPrevYearMonth(months[i])!==months[i-1]||prev.length<3||cur.length<3||prev.some(r=>r.hasOutlierDevAmount)||cur.some(r=>r.hasOutlierDevAmount))continue;const a=ovrFor(prev),b=ovrFor(cur);if(a!==null&&b!==null)best=Math.max(best,b-a);}return best;})();
  const lifetimeContacts=ownAll.reduce((s,r)=>s+r.contacts,0),lifetimeSales=ownAll.reduce((s,r)=>s+r.sales,0),hasOutlierDevAmount=ownAll.some(r=>r.hasOutlierDevAmount);
  const vals:Record<string,{ok:boolean;progress:number;hint:string}> = {
    ace:{ok:days>0&&((sales>0&&salesRank===1)||(dev>0&&devRank===1)),progress:days?clamp(100-(myRank-1)*20):0,hint:days?`현재 ${myRank}위 · 1위 필요`:"이번 달 기록이 필요해요"},
    amount_sniper:{ok:validSales>0&&avgWon>=25000,progress:clamp(avgWon/25000*100),hint:`건당 ${Math.round(avgWon).toLocaleString()}원 · ${Math.max(0,Math.round(25000-avgWon)).toLocaleString()}원 더 필요`},
    clean_finisher:{ok:!!cleanKR&&cleanRate>=100,progress:cleanKR?clamp(cleanRate):0,hint:cleanKR?`목표 달성률 ${Math.round(cleanRate)}% · 100% 필요`:"목표 달성률 100% 필요"},
    closing_master:{ok:contacts>=30&&contactRate>=.35,progress:clamp(Math.min(contacts/30,contactRate/.35)*100),hint:contacts<30?`컨택 ${contacts}/30회 · ${30-contacts}회 남음`:`클로즈율 ${Math.round(contactRate*100)}% · 35% 필요`},
    openrun_killer:{ok:ownKR.some(k=>pctKR(k)>=80),progress:clamp(Math.max(0,...ownKR.map(pctKR))),hint:ownKR.length?`최고 달성률 ${Math.round(Math.max(...ownKR.map(pctKR)))}% · 80% 필요`:"담당 KR 기록이 필요해요"},
    rocket_start:{ok:days>0&&rocketSales>=1,progress:clamp(rocketSales?100:0),hint:`월 누적 세일즈 ${rocketSales}/1건`},
    rising_curve:{ok:curveGain>=10||curveRateGain>=10,progress:clamp(Math.max(curveGain,curveRateGain)/10*100),hint:lastTwo.length===2?`세일즈 변화 ${Math.round(curveGain)}% · 달성률 변화 ${Math.round(curveRateGain)}%p`:"비교할 보고일 2일이 필요해요"},
    field_king:{ok:contacts>=300||fieldRank>0&&fieldRank<=2,progress:contacts>=300?100:fieldRank>0?clamp(100-(fieldRank-1)*35):0,hint:`월 컨택 ${contacts}회 · 필드시간 ${hours.toFixed(1)}시간 · 현재 ${fieldRank||"-"}위`},
    bulldozer:{ok:maxDaySales>=4,progress:clamp(maxDaySales/4*100),hint:`단일 보고일 최고 ${maxDaySales}/4건`},
    zero_breaker:{ok:zeroBreak,progress:zeroBreak?100:zeroIndex>=0?50:0,hint:zeroIndex>=0?"제로일 이후 세일즈 1건 필요":"제로 세일즈와 이후 기록이 필요해요"},
    perfect_attendance:{ok:days>=20,progress:clamp(days/20*100),hint:`출근 ${days}/20일 · ${Math.max(0,20-days)}일 남음`},
    iron_streak:{ok:maxCalStreak>=5,progress:clamp(maxCalStreak/5*100),hint:`최장 연속 ${maxCalStreak}/5일`},
    weekend_warrior:{ok:weekendDays>=1,progress:weekendDays?100:0,hint:`토·일 출근 ${weekendDays}회`},
    club_100h:{ok:hours>=100,progress:clamp(hours/100*100),hint:`누적 ${hours.toFixed(1)}/100시간`},
    no_zero_week:{ok:maxNoZeroStreak>=5,progress:clamp(maxNoZeroStreak/5*100),hint:`연속 세일즈 ${maxNoZeroStreak}/5출근일`},
    sniper:{ok:maxDayRate>=.5,progress:clamp(maxDayRate/.5*100),hint:`컨택 20명+ 중 최고 전환율 ${Math.round(maxDayRate*100)}% · 50% 필요`},
    machine_gun:{ok:maxDayContacts>=80,progress:clamp(maxDayContacts/80*100),hint:`최고 ${maxDayContacts}/80명`},
    thousand_contacts:{ok:sumContacts>=1000,progress:clamp(sumContacts/1000*100),hint:`누적 ${sumContacts.toLocaleString()}/1,000명`},
    sharpshooter:{ok:days>=5&&sumContacts>0&&contactRate>=.35,progress:days<5?clamp(days/5*40):clamp(contactRate/.35*100),hint:days<5?`출근 ${days}/5일 이상 필요`:`월 전환율 ${Math.round(contactRate*100)}% · 35% 필요`},
    time_wizard:{ok:maxContactsPerHour>=7,progress:clamp(maxContactsPerHour/7*100),hint:`6h+ 기준 최고 시간당 ${Math.round(maxContactsPerHour)}명 · 7명 필요`},
    one_shot:{ok:oneShotRows.some(r=>r.development_amount>=3),progress:clamp(oneShotDev/3*100),hint:`1건 최고 ${rounded(oneShotDev)}만원 · 3만원 필요`},
    hat_trick:{ok:maxDaySales>=3,progress:clamp(maxDaySales/3*100),hint:`일 최고 ${maxDaySales}/3건`},
    focus_king:{ok:maxDaySales>=5,progress:clamp(maxDaySales/5*100),hint:`일 최고 ${maxDaySales}/5건`},
    monthly_finisher:{ok:monthlyRate>=1,progress:clamp(monthlyRate*100),hint:`월간 목표 ${Math.round(monthlyRate*100)}% · 100% 필요`},
    overachiever:{ok:monthlyRate>=1.2,progress:clamp(monthlyRate/1.2*100),hint:`월간 목표 ${Math.round(monthlyRate*100)}% · 120% 필요`},
    first_step:{ok:ownAll.length>=1,progress:ownAll.length?100:0,hint:`누적 출근일 ${ownAll.length}/1일`},
    veteran:{ok:ownAll.length>=50,progress:clamp(ownAll.length/50*100),hint:`누적 출근일 ${ownAll.length}/50일`},
    hundred_battles:{ok:ownAll.length>=100,progress:clamp(ownAll.length/100*100),hint:`누적 출근일 ${ownAll.length}/100일`},
    contact_collector:{ok:lifetimeContacts>=1000,progress:clamp(lifetimeContacts/1000*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/1,000명`},
    contact_monster:{ok:lifetimeContacts>=5000,progress:clamp(lifetimeContacts/5000*100),hint:`누적 컨택 ${lifetimeContacts.toLocaleString()}/5,000명`},
    half_century:{ok:lifetimeSales>=50,progress:clamp(lifetimeSales/50*100),hint:`누적 세일즈 ${lifetimeSales}/50건`},
    centurion:{ok:lifetimeSales>=100,progress:clamp(lifetimeSales/100*100),hint:`누적 세일즈 ${lifetimeSales}/100건`},
    nomad:{ok:locationDays.size>=10,progress:clamp(locationDays.size/10*100),hint:`서로 다른 지역 ${locationDays.size}/10곳`},
    local_boss:{ok:maxLocationDays>=15,progress:clamp(maxLocationDays/15*100),hint:`최다 지역 출근 ${maxLocationDays}/15일`},
    phoenix:{ok:maxDelta>=10,progress:clamp(maxDelta/10*100),hint:`최고 월간 상승 +${maxDelta}점 · +10점 필요`}
  };
  return defs.map(d=>{const v=vals[d.id];const rarityTier=d.rarity.toLowerCase() as TitleTier;return{id:d.id,name:d.name,icon:d.icon,emoji:d.icon,scope:d.scope,rarity:d.rarity,tier:rarityTier,condition:d.condition,unlocked:v.ok,progress:v.ok?100:clamp(v.progress),hint:v.ok?"획득 완료":v.hint};});
}
export function selectRepresentativeTitle(titles:FieldTitle[],preferred?:string|null){const rank={epic:3,rare:2,normal:1};const legacy:Record<string,string>={sniper:"amount_sniper",clean:"clean_finisher",closer:"closing_master",openrun:"openrun_killer",rocket:"rocket_start",curve:"rising_curve",fieldking:"field_king",zerobreaker:"zero_breaker"};const preferredId=preferred?(legacy[preferred]||preferred):null;return titles.find(t=>t.id===preferredId&&t.unlocked)||[...titles].filter(t=>t.unlocked).sort((a,b)=>rank[b.tier]-rank[a.tier])[0]||null;}
