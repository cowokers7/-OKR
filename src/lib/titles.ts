export type TitleTier = 'normal' | 'rare' | 'epic';
export type FieldTitle = { id:string; name:string; emoji:string; tier:TitleTier; unlocked:boolean; progress:number; hint:string };
export type TitleMember = { id:string; full_name?:string; created_at?:string; team_id?:string|null };
const defs: Array<Omit<FieldTitle,'unlocked'|'progress'|'hint'>> = [
 {id:'ace',name:'이달의 에이스',emoji:'🔥',tier:'epic'},
 {id:'sniper',name:'어마운트 저격수',emoji:'🎯',tier:'rare'},
 {id:'clean',name:'클린 피니셔',emoji:'💎',tier:'rare'},
 {id:'closer',name:'클로징 장인',emoji:'🧠',tier:'rare'},
 {id:'openrun',name:'오픈런 킬러',emoji:'⚡',tier:'normal'},
 {id:'rocket',name:'로켓 스타트',emoji:'🚀',tier:'normal'},
 {id:'curve',name:'상승 커브',emoji:'📈',tier:'normal'},
 {id:'fieldking',name:'필드의 왕',emoji:'🗣️',tier:'normal'},
 {id:'bulldozer',name:'불도저',emoji:'🔥',tier:'normal'},
 {id:'zerobreaker',name:'제로 브레이커',emoji:'🛡️',tier:'normal'}
];
const num=(v:any)=>Number.isFinite(Number(v))?Number(v):0;
const pct=(kr:any)=>{const t=num(kr.target_value),c=num(kr.current_value),base=num(kr.baseline_value);if(t<=0)return 0;return kr.measurement_direction==='lower'?Math.max(0,Math.min(100,(base-c)/(base-t||1)*100)):Math.max(0,Math.min(100,c/t*100));};
const day=(v:any)=>String(v||'').slice(0,10);
const dateDiff=(a:string,b:string)=>Math.floor((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
export function calculateFieldTitles(member:TitleMember, keyResults:any[], reports:any[], allMembers:TitleMember[], allKeyResults:any[], allReports:any[], checkins:any[]=[], now=new Date()):FieldTitle[]{
 const id=member.id, month=now.toISOString().slice(0,7), today=now.toISOString().slice(0,10);
 const ownKR=keyResults.filter(k=>k.owner_id===id), own=reports.filter(r=>r.author_id===id), monthly=own.filter(r=>day(r.report_date).startsWith(month)).sort((a,b)=>day(a.report_date).localeCompare(day(b.report_date)));
 const sales=monthly.reduce((s,r)=>s+num(r.sales),0), dev=monthly.reduce((s,r)=>s+num(r.development_amount),0), contacts=monthly.reduce((s,r)=>s+num(r.contacts),0), closes=monthly.reduce((s,r)=>s+num(r.closes),0);
 const teamMonthly=allMembers.map(m=>{const rows=allReports.filter(r=>r.author_id===m.id&&day(r.report_date).startsWith(month));return{id:m.id,sales:rows.reduce((s,r)=>s+num(r.sales),0),dev:rows.reduce((s,r)=>s+num(r.development_amount),0)}}).filter(x=>x.sales>0||x.dev>0);
 const salesRank=teamMonthly.filter(x=>x.sales>sales).length+1, devRank=teamMonthly.filter(x=>x.dev>dev).length+1, aceRank=Math.min(salesRank,devRank);
 const avgDev=sales>0?dev*10000/sales:0, contactRate=contacts>0?closes/contacts:0;
 const zeroWords=/(비고|즉탈)/i, zeroTarget=ownKR.find(k=>zeroWords.test(String(k.title||'')+' '+String(k.description||'')));
 const recent=own.filter(r=>dateDiff(day(r.report_date),today)>=0&&dateDiff(day(r.report_date),today)<=30);
 const zeroSales30=recent.reduce((s,r)=>s+num(r.sales),0);
 const cleanRate=zeroTarget?pct(zeroTarget):0, zeroEvidence=recent.length>0&&recent.every(r=>/(비고|즉탈)\\s*[:：]?\\s*0/.test(String(r.good_point||'')+' '+String(r.improvement_point||''))), cleanUnlocked=!!zeroTarget&&cleanRate>=100||recent.length>0&&zeroSales30>=15&&zeroEvidence, cleanProgress=zeroTarget?cleanRate:Math.min(100,zeroSales30/15*50+(zeroEvidence?50:0));
 const firstReport=own.map(r=>day(r.report_date)).sort()[0]||'', joined=day(member.created_at), recentJoin=joined?dateDiff(joined,today)<=45:true;
 const firstMonthRows=firstReport?own.filter(r=>day(r.report_date).slice(0,7)===firstReport.slice(0,7)):[], firstMonthSales=firstMonthRows.reduce((s,r)=>s+num(r.sales),0);
 const rocketRate=ownKR.reduce((best,k)=>Math.max(best,pct(k)),0);
 const lastTwo=[...own].sort((a,b)=>day(a.report_date).localeCompare(day(b.report_date))).slice(-2);
 const curveGain=lastTwo.length===2&&num(lastTwo[0].sales)>0?(num(lastTwo[1].sales)-num(lastTwo[0].sales))/num(lastTwo[0].sales)*100:0;const curveRateGain=lastTwo.length===2&&num(lastTwo[0].monthly_target)>0?(num(lastTwo[1].monthly_actual)/num(lastTwo[1].monthly_target)-num(lastTwo[0].monthly_actual)/num(lastTwo[0].monthly_target))*100:0;
 const ownField=monthly.reduce((s,r)=>s+num(r.field_hours),0),ownContacts=contacts;
 const fieldRank=allMembers.map(m=>({id:m.id,h:allReports.filter(r=>r.author_id===m.id&&day(r.report_date).startsWith(month)).reduce((s,r)=>s+num(r.field_hours),0)})).sort((a,b)=>b.h-a.h).findIndex(x=>x.id===id)+1;
 const bulldozer=own.some(r=>num(r.sales)>=4), ordered=[...own].sort((a,b)=>day(a.report_date).localeCompare(day(b.report_date)));
 const zeroIndex=ordered.findIndex(r=>num(r.sales)===0), zeroBreak=zeroIndex>=0&&ordered.slice(zeroIndex+1).some(r=>num(r.sales)>=1);
 const vals:Record<string,{ok:boolean;progress:number;hint:string}> = {
  ace:{ok:teamMonthly.length>0&&((sales>0&&salesRank===1)||(dev>0&&devRank===1)),progress:teamMonthly.length?Math.max(0,100-(aceRank-1)*20):0,hint:teamMonthly.length?'이번 달 실적 현재 '+aceRank+'위 · 1위 달성':'이번 달 실적 데이터가 쌓이면 순위를 계산해요.'},
  sniper:{ok:sales>0&&avgDev>=25000,progress:Math.min(100,avgDev/25000*100),hint:sales?Math.max(0,Math.round(25000-avgDev)).toLocaleString('ko-KR')+'원까지 남음':'이번 달 세일즈와 개발액 기록이 필요해요.'},
  clean:{ok:cleanUnlocked,progress:cleanProgress,hint:zeroTarget?'목표 달성률 '+Math.round(cleanRate)+'% · 100% 필요':'최근 30일 '+zeroSales30+'/15건 · 비고·즉탈 0건 조건 확인 필요'},
  closer:{ok:contacts>=30&&contactRate>=.35,progress:Math.min(100,contacts/30*100,contactRate/.35*100),hint:contacts<30?'컨택 '+contacts+'/30회 · '+(30-contacts)+'회 남음':'클로즈율 '+(contactRate*100).toFixed(1)+'% · 35% 필요'},
  openrun:{ok:ownKR.some(k=>pct(k)>=80),progress:Math.min(100,Math.max(0,...ownKR.map(pct))),hint:ownKR.length?'최고 달성률 '+Math.round(Math.max(...ownKR.map(pct)))+'% · 80% 필요':'담당 KR이 등록되면 달성률을 계산해요.'},
  rocket:{ok:(recentJoin&&firstMonthSales>=5)||(!recentJoin&&rocketRate>=1&&rocketRate<=20),progress:Math.min(100,recentJoin?firstMonthSales/5*100:rocketRate/20*100),hint:recentJoin?'첫 달 누적 '+firstMonthSales+'/5건':'첫 달성 구간 '+Math.round(rocketRate)+'% · 1~20%'},
  curve:{ok:curveGain>=10||curveRateGain>=10,progress:Math.min(100,Math.max(0,Math.max(curveGain,curveRateGain)/10*100)),hint:lastTwo.length===2?'직전 보고일 대비 세일즈 '+(curveGain>=0?'+':'')+curveGain.toFixed(1)+'% · 달성률 '+(curveRateGain>=0?'+':'')+curveRateGain.toFixed(1)+'%p · 10%p 필요':'비교할 보고일이 2개 이상 필요해요.'},
  fieldking:{ok:ownContacts>=300||ownField>0&&fieldRank>0&&fieldRank<=2,progress:ownContacts>=300?100:Math.max(0,100-(fieldRank-1)*35),hint:'월간 필드시간 '+ownField+'시간 · 현재 '+(fieldRank||'-')+'위 (상위 2명)'},
  bulldozer:{ok:bulldozer,progress:bulldozer?100:Math.min(100,Math.max(0,...own.map(r=>num(r.sales)))/4*100),hint:'단일 보고일 최고 '+Math.max(0,...own.map(r=>num(r.sales)))+'건 · 4건 필요'},
  zerobreaker:{ok:zeroBreak,progress:zeroBreak?100:zeroIndex>=0?50:0,hint:zeroIndex>=0?'제로일 이후 다음 보고일 1건 이상 필요':'먼저 제로일과 다음 보고일 기록이 필요해요.'}
 };
 return defs.map(d=>({...d,unlocked:vals[d.id].ok,progress:Math.max(0,Math.min(100,Math.round(vals[d.id].progress))),hint:vals[d.id].hint}));
}
export function selectRepresentativeTitle(titles:FieldTitle[],preferred?:string|null){const rank={epic:3,rare:2,normal:1};return titles.find(t=>t.id===preferred&&t.unlocked)||[...titles].filter(t=>t.unlocked).sort((a,b)=>rank[b.tier]-rank[a.tier])[0]||null;}
