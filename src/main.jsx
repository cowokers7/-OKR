import React,{useEffect,useMemo,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{createClient}from'@supabase/supabase-js';
import{Target,LayoutDashboard,Users,Settings,LogOut,Plus,ShieldCheck,RefreshCw,Menu,X,Trash2,Save,CheckCircle2,Clock3,TrendingUp,Archive,Sparkles,Pencil,CalendarDays,UserRound,PlusCircle,Network,Upload}from'lucide-react';
import './style.css';
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db=url&&key?createClient(url,key):null;
function App(){
 const[showOpener,setShowOpener]=useState(true);
 useEffect(()=>{const closeTimer=window.setTimeout(()=>setShowOpener(false),1500);return()=>window.clearTimeout(closeTimer)},[]);
 const[session,S]=useState(null),[profile,P]=useState(null),[page,setPage]=useState('home'),[objectives,O]=useState([]),[members,M]=useState([]),[objectiveCounts,OC]=useState({}),[teams,T]=useState([]),[notice,N]=useState(''),[busy,B]=useState(false),[refreshState,RefreshState]=useState('idle'),[lastRefreshed,LastRefreshed]=useState(null),[email,E]=useState(''),[password,W]=useState(''),[name,Name]=useState(''),[mode,Mode]=useState('login'),[mobile,Mobile]=useState(false),[modal,Modal]=useState(false),[krModal,KRModal]=useState(false),[rewardModal,RewardModal]=useState(false),[rewardKR,RewardKR]=useState(null),[rewardTitle,RewardTitle]=useState(''),[rewardDescription,RewardDescription]=useState(''),[rewardValue,RewardValue]=useState(''),[rewardUnit,RewardUnit]=useState('원'),[selected,Selected]=useState(null),[teamName,TN]=useState(''),[parentTeam,ParentTeam]=useState(''),[roleName,RN]=useState(''),[period,Period]=useState('2027-Q1'),[objectiveStart,ObjectiveStart]=useState(''),[objectiveEnd,ObjectiveEnd]=useState(''),[objectiveTeam,ObjectiveTeam]=useState(''),[title,Title]=useState(''),[description,Desc]=useState(''),[krTitle,KT]=useState(''),[target,TargetVal]=useState('10'),[current,Current]=useState('0'),[krOwner,KROwner]=useState(''),[editOwner,EditOwner]=useState(''),[unit,Unit]=useState('건'),[krDirection,KRDirection]=useState('higher'),[krAverage,KRAverage]=useState('false'),[krStart,KRStart]=useState(''),[krEnd,KREnd]=useState(''),[aiQuestion,AIQuestion]=useState(''),[aiAnswer,AIAnswer]=useState(''),[aiBusy,AIBusy]=useState(false);const [coachByKR,CoachByKR]=useState({}),[coachBusy,CoachBusy]=useState(false),[coachSnapshot,CoachSnapshot]=useState(''),[editType,EditType]=useState(''),[editItem,EditItem]=useState(null),[editTitle,EditTitle]=useState(''),[editDescription,EditDescription]=useState(''),[editPeriod,EditPeriod]=useState('2027-Q1'),[editObjectiveStart,EditObjectiveStart]=useState(''),[editObjectiveEnd,EditObjectiveEnd]=useState(''),[editTarget,EditTarget]=useState('10'),[editCurrent,EditCurrent]=useState('0'),[editUnit,EditUnit]=useState('건'),[editDirection,EditDirection]=useState('higher'),[editAverage,EditAverage]=useState('false'),[editBaseline,EditBaseline]=useState('0'),[editStart,EditStart]=useState(''),[editEnd,EditEnd]=useState(''),[editShared,EditShared]=useState(false),[initiativeModal,InitiativeModal]=useState(false),[initiativeKR,InitiativeKR]=useState(null),[initiativeEdit,InitiativeEdit]=useState(null),[initiativeTitle,InitiativeTitle]=useState(''),[initiativeDescription,InitiativeDescription]=useState(''),[initiativeAssignee,InitiativeAssignee]=useState(''),[initiativeStart,InitiativeStart]=useState(''),[initiativeEnd,InitiativeEnd]=useState(''),[initiativeStatus,InitiativeStatus]=useState('planned');
 const [growthEntries,GrowthEntries]=useState([]),[growthText,GrowthText]=useState(''),[recognitionTarget,RecognitionTarget]=useState(''),[recognitionText,RecognitionText]=useState(''),[editingGrowthId,EditingGrowthId]=useState(null),[editingGrowthText,EditingGrowthText]=useState('');const [growthAiData,GrowthAiData]=useState(null),[growthMonth,GrowthMonth]=useState(''),[growthMemberId,GrowthMemberId]=useState(''),[growthAiBusy,GrowthAiBusy]=useState(false),[growthAiError,GrowthAiError]=useState('');const growthAiRequestKey=useRef('');const [performanceReports,PerformanceReports]=useState([]),[rawDailyReport,RawDailyReport]=useState(''),[editingPerformanceId,EditingPerformanceId]=useState(null),[dailyAiReport,DailyAiReport]=useState(null),[dailyAiBusy,DailyAiBusy]=useState(false),[dailyAiError,DailyAiError]=useState(''),[dailyAiResult,DailyAiResult]=useState(null),[dailyReportModal,DailyReportModal]=useState(false),[selectedPerformanceReport,SelectedPerformanceReport]=useState(null);
 const [quickKRValues,setQuickKRValues]=useState({}),[homeKRFilter,setHomeKRFilter]=useState('mine'),[homeKRQuery,setHomeKRQuery]=useState(''),[homeConfidenceHelp,HomeConfidenceHelp]=useState({}),[krSavedFlash,KRSavedFlash]=useState({}),[homeSummaryOpen,HomeSummaryOpen]=useState(()=>typeof window==='undefined'||window.innerWidth>768),[krDetailFilter,KRDetailFilter]=useState('all'),[krDetailSort,KRDetailSort]=useState('low'),[krDetailAssignee,KRDetailAssignee]=useState(''),[openKrDetail,OpenKrDetail]=useState(null),[reportTab,ReportTab]=useState('okr'),[reportSearch,ReportSearch]=useState(''),[reportOwner,ReportOwner]=useState('all'),[reportSort,ReportSort]=useState('low'),[memberQuery,MemberQuery]=useState(''),[memberStatusFilter,MemberStatusFilter]=useState('all'),[celebration,Celebration]=useState(false),[krSavedTimes,KRSavedTimes]=useState({}),[spotlightReactions,SpotlightReactions]=useState([]),[checkinHistory,CheckinHistory]=useState([]);const [quickInitiativeTitle,QuickInitiativeTitle]=useState({}),[quickInitiativeAssignee,QuickInitiativeAssignee]=useState({}),[quickInitiativeDue,QuickInitiativeDue]=useState({}),[quickInitiativeSaving,QuickInitiativeSaving]=useState(false),[initiativeBusy,InitiativeBusy]=useState({}),[homeInitiativeFilter,HomeInitiativeFilter]=useState('mine'),[initiativeMissingOnly,InitiativeMissingOnly]=useState(false);
 const pageRef=useRef(page);pageRef.current=page;
 const Page=(nextPage)=>{if(nextPage!==pageRef.current){window.history.pushState({okrPage:nextPage,okrNavigation:true},'',window.location.href);pageRef.current=nextPage;}setPage(nextPage);};
 const admin=profile?.system_role==='admin';const teamLeader=profile?.system_role==='team_leader';const canManageObjective=o=>admin||o?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(o?.team_id));
 useEffect(()=>{if(!db)return;db.auth.getSession().then(({data})=>S(data.session));const{data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>S(s));if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session?.user)load();else{P(null);O([])}},[session]);

 useEffect(()=>{
  // Keep a spare in-app history entry so Android/PWA back cannot exit at the root.
  window.history.replaceState({okrPage:'home',okrGuard:true},'',window.location.href);
  // Keep multiple in-app entries so Android/PWA does not exit after back actions.
  window.history.pushState({okrPage:'home',okrGuard:true},'',window.location.href);
  window.history.pushState({okrPage:'home',okrGuard:true},'',window.location.href);
 },[]);
 useEffect(()=>{
  // Back navigation is modeled as separate history steps:
  // modal -> current page -> dashboard -> guarded dashboard.
  const handleBack=()=>{
   if(dailyReportModal||initiativeModal||krModal||rewardModal||modal||editType||mobile){
    if(dailyReportModal){DailyReportModal(false);EditingPerformanceId(null);RawDailyReport('');}
    else if(initiativeModal){closeInitiative();}
    else if(krModal){KRModal(false);}
    else if(rewardModal){RewardModal(false);}
    else if(modal){Modal(false);}
    else if(editType){closeEdit();}
    else if(mobile){Mobile(false);}
    return;
   }
   if(pageRef.current!=='home'){
    pageRef.current='home';
    setPage('home');
    Selected(null);
   }
   // Keep one dashboard guard after consuming the previous history entry.
   window.history.pushState({okrPage:'home',okrGuard:true},'',window.location.href);
  };
  window.addEventListener('popstate',handleBack);
  return()=>window.removeEventListener('popstate',handleBack);
 },[dailyReportModal,initiativeModal,krModal,rewardModal,modal,editType,mobile]);
 async function load(){
  if(!db||!session?.user)return false;
  B(true);RefreshState('loading');N('');
  const errors=[];
  try{
   const id=session.user.id;
   const{data:p,error:pe}=await db.from('profiles').select('*').eq('id',id).maybeSingle();
   if(pe)throw new Error('회원 정보: '+pe.message);
   if(!p)throw new Error('회원 프로필이 없습니다. 관리자에게 문의해 주세요.');
   let profileData=p;
   if(p.team_id){
    const{data:team,error:te}=await db.from('teams').select('name').eq('id',p.team_id).maybeSingle();
    if(te)errors.push('소속 팀: '+te.message);
    else if(team)profileData={...p,teams:team};
   }
   P(profileData);
   if(p.status!=='approved'){N('계정 승인 대기 상태라 데이터를 불러올 수 없습니다.');RefreshState('error');return false;}
   const weekStart=new Date();weekStart.setHours(0,0,0,0);weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
   const[a,m,t,g,pr,rr,ch]=await Promise.all([
    db.from('objectives').select('*,key_results(*,initiatives(*)),profiles!objectives_owner_id_fkey(full_name),teams(name)').order('created_at',{ascending:false}),
    db.from('profiles').select('id,full_name,email,system_role,role_label,status,team_id').order('created_at'),
    db.from('teams').select('*').order('name'),
    db.from('growth_entries').select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').gte('created_at',weekStart.toISOString()).order('created_at',{ascending:false}).limit(100),
    db.from('daily_performance_reports').select('*,teams(name)').order('report_date',{ascending:false}).limit(5000),
    db.from('key_result_reactions').select('id,key_result_id,user_id,reaction,created_at'),
    db.from('key_result_checkins').select('id,key_result_id,changed_by,previous_value,current_value,created_at').order('created_at',{ascending:true})
   ]);
   if(a.error)errors.push('목표: '+a.error.message);
   else{
    const rows=a.data||[];O(rows);
    const teamIds=[...new Set(rows.map(o=>o.team_id).filter(Boolean))];
    const counts=await Promise.all(teamIds.map(async teamId=>{
     const{data,error}=await db.rpc('get_objective_team_headcount',{target_team_id:teamId});
     if(error)errors.push('팀 인원 집계: '+error.message);
     return [teamId,error?null:Number(data)];
    }));
    OC(Object.fromEntries(counts.filter(([,count])=>count!==null)));
   }
   if(m.error)errors.push('팀원: '+m.error.message);else M(m.data||[]);
   if(t.error)errors.push('팀: '+t.error.message);else T(t.data||[]);
   if(g.error)errors.push('성장 기록: '+g.error.message);else GrowthEntries(g.data||[]);
   if(pr.error)errors.push('업무일지: '+pr.error.message);else PerformanceReports(pr.data||[]);
   if(rr.error)errors.push('응원 기록: '+rr.error.message);else SpotlightReactions(rr.data||[]);
   if(ch.error)errors.push('체크인 기록: '+ch.error.message);else CheckinHistory(ch.data||[]);
   if(errors.length){
    N('일부 데이터를 새로고침하지 못했습니다. '+errors.join(' / '));
    RefreshState('error');
    return false;
   }
   LastRefreshed(new Date());
   RefreshState('success');
   N('');
   return true;
  }catch(error){
   const message=error?.message||'알 수 없는 오류';
   N('새로고침 실패: '+message);
   RefreshState('error');
   return false;
  }finally{B(false)}
 }
 function parseDailyReport(raw=''){
  const normalized=String(raw||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/[\u00a0\u2007\u202f]/g,' ');
  const lines=normalized.split('\n').map(x=>x.trim()).filter(Boolean);
  const stripNumber=(line)=>line.replace(/^\d+\s*[.)、]?\s*/,'');
  const labelLine=(label)=>lines.find(line=>{
   const clean=stripNumber(line);
   return clean.toLowerCase().startsWith(label.toLowerCase()) &&
    (clean.length===label.length || /^[:：\s]/.test(clean.slice(label.length)));
  })||'';
  const value=(label)=>{
   const line=labelLine(label);
   if(!line)return '';
   return stripNumber(line).slice(label.length).replace(/^\s*[:：]?\s*/,'').trim();
  };
  const number=(v)=>{
   const m=String(v??'').replace(/,/g,'.').match(/[0-9]+(?:\.[0-9]+)?/);
   return m?Number(m[0]):null;
  };
  const dm=normalized.match(/([0-9]{4})\s*[./-]\s*([0-9]{1,2})\s*[./-]\s*([0-9]{1,2})/);
  const reportDate=dm?dm[1]+'-'+dm[2].padStart(2,'0')+'-'+dm[3].padStart(2,'0'):new Date().toLocaleDateString('en-CA');
  const dateLine=lines.find(x=>/[0-9]{4}\s*[./-]\s*[0-9]{1,2}\s*[./-]\s*[0-9]{1,2}/.test(x))||'';
  const whoLine=lines.find(x=>x.includes('[')&&x.includes(']'))||'';
  const identity=whoLine.match(/^(.+?)\s*\[\s*(.*?)\s*\]\s*$/);
  let who=identity?identity[1].trim():'';
  const bracket=identity?identity[2].trim():whoLine.replace(/^\[\s*|\s*\]$/g,'').trim();
  if(!who&&dateLine){
   who=dateLine.replace(/[0-9]{4}\s*[./-]\s*[0-9]{1,2}\s*[./-]\s*[0-9]{1,2}/,'').replace(/\([^)]*\)/g,'').trim();
  }
  const place=bracket.includes('_')?bracket.slice(bracket.indexOf('_')+1).trim():bracket;
  const pair=(v)=>{
   const m=String(v||'').match(/([0-9]+(?:[.,][0-9]+)?)\s*[/／]\s*([0-9]+(?:[.,][0-9]+)?)/);
   return m?[number(m[1]),number(m[2])]:[number(v),null];
  };
  const [monthlyActual,monthlyTarget]=pair(value('월간목표'));
  const [weeklyActual,weeklyTarget]=pair(value('주간목표'));
  const activity=value('컨택');
  const contactsMatch=activity.match(/^\s*([0-9]+(?:[,.][0-9]+)?)/)||activity.match(/컨택\s*[:：]?\s*([0-9]+(?:[,.][0-9]+)?)/i);
  const closeMatch=activity.match(/클로즈\s*[:：]?\s*([0-9]+(?:[,.][0-9]+)?)/i)||activity.match(/[/／]\s*([0-9]+(?:[,.][0-9]+)?)\s*$/);
  const contacts=contactsMatch?number(contactsMatch[1]):null;
  const closes=closeMatch?number(closeMatch[1]):null;
  const codeHeader=lines.findIndex(x=>/^(?:\d+\s*[.)、]?\s*)?마지막코드\s*[:：]?$/i.test(x));
  const codes={};
  if(codeHeader>=0){
   for(const line of lines.slice(codeHeader+1)){
    const k=Math.max(line.indexOf(':'),line.indexOf('：'));
    if(k>0){const key=line.slice(0,k).trim(),code=line.slice(k+1).trim();if(key&&code)codes[key]=code;}
   }
  }
  const improve=value('개선점');
  const next=(improve.match(/재클로즈[^.!?。]*/)||[])[0]||'';
  return{
   report_date:reportDate,member_name:who,location:place,campaign:null,
   monthly_actual:monthlyActual,monthly_target:monthlyTarget,
   weekly_actual:weeklyActual,weekly_target:weeklyTarget,
   sales:number(value('세일즈'))||0,field_hours:number(value('필드시간')),
   development_amount:number(value('개발액')),contacts,closes,
   good_point:value('잘된점'),improvement_point:improve,
   last_codes:codes
  };
 }
 const dailyReportPreview=rawDailyReport.trim()?parseDailyReport(rawDailyReport):null;
 const dailyAiFieldLabels={report_date:'보고일',member_name:'이름',location:'지역',monthly_actual:'월간목표 실적',monthly_target:'월간목표',weekly_actual:'주간목표 실적',weekly_target:'주간목표',sales:'세일즈',field_hours:'필드시간',development_amount:'개발액',contacts:'컨택',closes:'클로즈'};
 const dailyAiDiffFields=dailyAiResult&&dailyReportPreview?['report_date','member_name','location','monthly_actual','monthly_target','weekly_actual','weekly_target','sales','field_hours','development_amount','contacts','closes'].filter(key=>dailyAiResult[key]!==null&&dailyAiResult[key]!==''&&dailyReportPreview[key]!==null&&dailyReportPreview[key]!==''&&String(dailyAiResult[key])!==String(dailyReportPreview[key])):[];
 function updateDailyAiField(key,value){
  const numeric=['monthly_actual','monthly_target','weekly_actual','weekly_target','sales','field_hours','development_amount','contacts','closes'].includes(key);
  DailyAiReport(previous=>({...previous,[key]:numeric?(value===''?null:Number(value)):value}));
 }
 function updateDailyAiCodes(value){
  const codes={};
  value.split('\n').forEach(line=>{const i=Math.max(line.indexOf(':'),line.indexOf('：'));if(i>0){const name=line.slice(0,i).trim(),code=line.slice(i+1).trim();if(name&&code)codes[name]=code;}});
  DailyAiReport(previous=>({...previous,last_codes:codes}));
 }
 function normalizeDailyAiReport(value){
  const result={...value};
  const numericFields=['monthly_actual','monthly_target','weekly_actual','weekly_target','sales','field_hours','development_amount','contacts','closes'];
  numericFields.forEach(key=>{const raw=result[key];result[key]=raw===null||raw===undefined||raw===''?null:Number(String(raw).replace(/,/g,'.'));if(!Number.isFinite(result[key]))result[key]=null;});
  if(Array.isArray(result.last_codes))result.last_codes=Object.fromEntries(result.last_codes.filter(x=>x&&x.organization&&x.code).map(x=>[String(x.organization).trim(),String(x.code).trim()]));
  if(!result.last_codes||typeof result.last_codes!=='object'||Array.isArray(result.last_codes))result.last_codes={};
  result.member_name=String(result.member_name||'').trim();result.location=String(result.location||'').trim();
  result.good_point=String(result.good_point||'').trim();result.improvement_point=String(result.improvement_point||'').trim();result.sales=result.sales??0;
  return result;
 }
 async function analyzeDailyReport(){
  if(!rawDailyReport.trim()){N('먼저 업무일지 원문을 입력해 주세요.');return}
  DailyAiBusy(true);DailyAiError('');DailyAiResult(null);
  try{
   const{data,error}=await db.functions.invoke('analyze-daily-report',{body:{report:rawDailyReport}});
   if(error)throw error;
   if(!data?.report)throw new Error(data?.message||'분석 결과를 받지 못했습니다.');
   const normalized=normalizeDailyAiReport(data.report);
   DailyAiResult(normalized);DailyAiReport(normalized);
   N('자동 분석 완료 · 결과를 확인하고 필요한 값을 수정한 뒤 저장해 주세요.');
  }catch(error){
   const fallback=normalizeDailyAiReport(parseDailyReport(rawDailyReport));
   DailyAiReport(fallback);
   const reason=error?.message||'분석 서버 연결 실패';
   DailyAiError('자동 분석을 사용할 수 없어 기존 인식 결과를 불러왔습니다. ('+reason+')');
   N('분석에 실패해 기존 자동 인식으로 전환했습니다. 결과를 확인해 주세요.');
  }finally{DailyAiBusy(false)}
 }

function formatDailyReportForEdit(report){
  const date=new Date(report.report_date+'T00:00:00');
  const weekdays=['일','월','화','수','목','금','토'];
  const dateLabel=report.report_date.replace(/-/g,'.')+' ('+weekdays[date.getDay()]+')';
  const memberName=members.find(m=>m.id===report.author_id)?.full_name||(report.author_id===session?.user?.id?profile?.full_name:'팀원');
  const fmt=(value)=>value===null||value===undefined?'0':String(value);
  const codes=report.last_codes&&typeof report.last_codes==='object'?Object.entries(report.last_codes):[];
  return [
    dateLabel,
    memberName+' [ B_'+(report.location||'지역 미입력')+' ]',
    '0.월간목표: '+fmt(report.monthly_actual)+'/'+fmt(report.monthly_target),
    '1.주간목표: '+fmt(report.weekly_actual)+'/'+fmt(report.weekly_target),
    '2.세일즈: '+fmt(report.sales),
    '3.필드시간: '+fmt(report.field_hours)+'시간',
    '4.개발액: '+fmt(report.development_amount),
    '5.잘된점: '+(report.good_point||''),
    '6.개선점: '+(report.improvement_point||'') ,
    '7.컨택: '+fmt(report.contacts)+' / 클로즈: '+fmt(report.closes),
    '8.마지막코드:',
    ...codes.map(([key,value])=>key+':'+(value??''))
  ].join('\n');
}
function startDailyReportEdit(report){
  if(report.author_id!==session?.user?.id){N('본인이 등록한 일일 실적만 수정할 수 있습니다.');return}
  EditingPerformanceId(report.id);
  RawDailyReport(formatDailyReportForEdit(report));DailyAiReport(null);DailyAiResult(null);DailyAiError('');
  DailyReportModal(true);
  SelectedPerformanceReport(null);
  N('업무일지를 입력창에 불러왔습니다. 내용을 수정한 뒤 저장해 주세요.');
}
async function deleteDailyReport(report){
  if(report.author_id!==session?.user?.id){N('본인이 등록한 일일 실적만 삭제할 수 있습니다.');return}
  if(!window.confirm(new Date(report.report_date+'T00:00:00').toLocaleDateString('ko-KR')+' 일일 실적을 삭제할까요?\n삭제한 실적은 복구할 수 없습니다.'))return;
  const{error}=await db.from('daily_performance_reports').delete().eq('id',report.id).eq('author_id',session.user.id);
  if(error){N('일일 실적 삭제 실패: '+error.message);return}
  PerformanceReports(performanceReports.filter(r=>r.id!==report.id));
  if(editingPerformanceId===report.id){EditingPerformanceId(null);RawDailyReport('')}
  N('일일 실적을 삭제했습니다.');
}
async function saveDailyReport(e){
  e.preventDefault();
  if(!rawDailyReport.trim()){N('업무일지 원문을 입력해 주세요.');return}
  if(dailyAiBusy)return;
  const isEditing=Boolean(editingPerformanceId);
  DailyAiBusy(true);DailyAiError('');
  let parsed;
  try{
    if(isEditing){
      // Editing an existing report must not depend on the external analysis service.
      parsed=normalizeDailyAiReport(parseDailyReport(rawDailyReport));
    }else if(dailyAiReport){
      // Save the result the user has already reviewed or corrected; do not overwrite it with a second analysis pass.
      parsed=normalizeDailyAiReport(dailyAiReport);
    }else{
      const{data,error}=await db.functions.invoke('analyze-daily-report',{body:{report:rawDailyReport}});
      if(error)throw error;
      if(!data?.report)throw new Error(data?.message||'분석 결과를 받지 못했습니다.');
      parsed=normalizeDailyAiReport(data.report);
      DailyAiReport(parsed);DailyAiResult(parsed);
    }
  }catch(error){
    parsed=normalizeDailyAiReport(parseDailyReport(rawDailyReport));
    if(!isEditing)DailyAiReport(parsed);
    DailyAiError('분석에 실패해 기본 인식 방식으로 저장합니다. '+(error?.message||''));
  }
  try{
  if(!rawDailyReport.trim()||!parsed.member_name){N('업무일지 전체 내용을 붙여넣어 주세요.');return}
  if(parsed.contacts===null||parsed.closes===null){N('컨택 또는 클로즈 수치를 인식하지 못했습니다. 입력창의 자동 인식 결과를 확인해 주세요.');return}
  if(!parsed.good_point||!parsed.improvement_point){N('잘된 점과 개선점 항목을 확인해 주세요.');return}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(parsed.report_date||''))){N('보고일을 확인해 주세요.');return}if(!Number.isInteger(parsed.contacts)||!Number.isInteger(parsed.closes)||parsed.contacts<0||parsed.closes<0){N('컨택·클로즈는 0 이상의 정수여야 합니다.');return}if(!parsed.good_point||!parsed.improvement_point){N('잘된 점과 개선점을 확인해 주세요.');return}const payload={author_id:session.user.id,team_id:profile.team_id||null,report_date:parsed.report_date,campaign:parsed.campaign||null,location:parsed.location||null,monthly_actual:parsed.monthly_actual,monthly_target:parsed.monthly_target,weekly_actual:parsed.weekly_actual,weekly_target:parsed.weekly_target,sales:Math.max(0,Math.trunc(Number(parsed.sales)||0)),field_hours:parsed.field_hours,development_amount:parsed.development_amount,contacts:parsed.contacts,closes:parsed.closes,good_point:parsed.good_point,improvement_point:parsed.improvement_point,last_codes:parsed.last_codes||{}};
  const{data:existing,error:lookupError}=isEditing
    ?await db.from('daily_performance_reports').select('id').eq('id',editingPerformanceId).eq('author_id',session.user.id).maybeSingle()
    :await db.from('daily_performance_reports').select('id').eq('author_id',session.user.id).eq('report_date',parsed.report_date).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(lookupError){N('기존 보고서 확인 실패: '+lookupError.message);return}
  if(isEditing&&!existing){N('수정할 보고서를 찾지 못했거나 수정 권한이 없습니다.');return}
  const writeQuery=existing
    ?db.from('daily_performance_reports').update(payload).eq('id',existing.id).eq('author_id',session.user.id)
    :db.from('daily_performance_reports').insert(payload);
  const{data,error}=await writeQuery.select('*,teams(name)').single();
  if(error){N('실적 저장 실패: '+error.message);return}
  const nextPerformanceReports=[data,...performanceReports.filter(r=>r.id!==data.id)];
  PerformanceReports(nextPerformanceReports);
  const savedMonth=parsed.report_date.slice(0,7);
  GrowthMonth(savedMonth);
  GrowthMemberId(session.user.id);
  const savedMonthRows=nextPerformanceReports.filter(r=>r.author_id===session.user.id&&String(r.report_date||'').startsWith(savedMonth));
  growthAiRequestKey.current=session.user.id+'|'+savedMonth+'|'+growthSourceSignature(savedMonthRows);
  generateGrowthAiReport(nextPerformanceReports,savedMonth,session.user.id);
  if(!existing){
    const content='잘된 점: '+parsed.good_point+'\n개선점: '+parsed.improvement_point;
    const{data:growth,error:growthError}=await db.from('growth_entries').insert({author_id:session.user.id,entry_type:'reflection',content,good_point:parsed.good_point,improvement_point:parsed.improvement_point}).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();
    if(growthError){N('실적은 저장됐지만 성장기록 저장에 실패했습니다: '+growthError.message);return}
    GrowthEntries([growth,...growthEntries].slice(0,100));
  }
  RawDailyReport('');
  EditingPerformanceId(null);
  DailyAiReport(null);DailyAiResult(null);DailyAiError('');
  DailyReportModal(false);
  N('');
  window.setTimeout(()=>window.alert('작성 완료되었습니다.'),0);
  }finally{DailyAiBusy(false)}
}
 async function sendRecognition(e){e.preventDefault();if(!recognitionTarget||recognitionText.trim().length<3){N('인정할 팀원과 구체적인 피드백을 입력해 주세요.');return}const{data,error}=await db.from('growth_entries').insert({author_id:session.user.id,target_user_id:recognitionTarget,entry_type:'recognition',content:recognitionText.trim()}).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();if(error){N('칭찬 피드백 저장 실패: '+error.message);return}GrowthEntries([data,...growthEntries].slice(0,12));RecognitionText('');N('팀원의 성취를 인정했습니다.')}
 function startGrowthEdit(entry){EditingGrowthId(entry.id);EditingGrowthText(entry.content)}
 async function cancelGrowthEdit(){EditingGrowthId(null);EditingGrowthText('')}
 async function saveGrowthEdit(entry){const content=editingGrowthText.trim();if(content.length<3){N('내용은 3자 이상 입력해 주세요.');return}const lines=content.split('\n');const field=(label)=>{const line=lines.find(x=>x.startsWith(label+':'));return line?line.slice(label.length+1).trim():null};const{data,error}=await db.from('growth_entries').update({content,good_point:field('잘된 점'),improvement_point:field('개선점')}).eq('id',entry.id).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();if(error){N('수정 실패: '+error.message);return}GrowthEntries(growthEntries.map(x=>x.id===entry.id?data:x));EditingGrowthId(null);EditingGrowthText('');N('기록을 수정했습니다.')}
 async function deleteGrowthEntry(entry){if(entry.author_id!==session?.user?.id){N('본인이 작성한 성장 기록만 삭제할 수 있습니다.');return}if(!window.confirm('이 기록을 삭제할까요? 삭제 후 복구할 수 없습니다.'))return;const{error}=await db.from('growth_entries').delete().eq('id',entry.id).eq('author_id',session.user.id);if(error){N('삭제 실패: '+error.message);return}GrowthEntries(growthEntries.filter(x=>x.id!==entry.id));if(editingGrowthId===entry.id){EditingGrowthId(null);EditingGrowthText('')}N('기록을 삭제했습니다.')}
 async function auth(){if(!db){N('Supabase 연결 설정이 필요합니다.');return}B(true);N('');try{const result=mode==='signup'?await db.auth.signUp({email,password,options:{data:{full_name:name}}}):await db.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==='signup'){if(result.data?.user&&!result.data?.session)N('가입 신청이 접수됐습니다. 이메일로 인증 링크를 보냈습니다. 받은편지함 또는 스팸함에서 메일을 확인하고 링크를 눌러 이메일 인증을 완료해 주세요. 인증 후 로그인할 수 있으며, 서비스 이용은 관리자 승인 후 가능합니다.');else N('가입 신청이 접수됐습니다. 이메일 인증 설정에 따라 인증 절차가 생략될 수 있으며, 서비스 이용은 관리자 승인 후 가능합니다.')}}catch(e){N(e.message)}finally{B(false)}}
 // 무료 규칙 기반 코칭: 외부 AI API를 호출하지 않고 KR 수치와 기간으로 즉시 안내합니다.
 useEffect(()=>{CoachByKR({});CoachBusy(false)},[selected?.id]);
 const krIsLower=k=>k.measurement_direction==='lower'||(k.baseline_value!==null&&k.baseline_value!==undefined&&k.target_value!==null&&k.target_value!==undefined&&Number(k.target_value)<Number(k.baseline_value));const krHasCheckin=k=>checkinHistory.some(row=>row.key_result_id===k.id);const isCommonKR=k=>k.is_common===true||k.is_shared===true||k.objective?.is_common===true||!k.owner_id||/^(공통|팀 공통|지점 공통)/.test(String(k.title||''))||/^(공통|팀 공통|지점 공통)/.test(String(k.objective?.title||''));const krIsBeforeStart=(k,o=k.objective)=>{if(!o?.start_date)return false;const today=new Date();today.setHours(0,0,0,0);return today<new Date(o.start_date+'T00:00:00')};const krDaysUntilStart=(k,o=k.objective)=>{if(!o?.start_date)return null;const today=new Date();today.setHours(0,0,0,0);return Math.max(0,Math.ceil((new Date(o.start_date+'T00:00:00')-today)/86400000))};const krProgress=k=>{if(k.target_value===null||k.target_value===undefined||k.target_value===''||k.current_value===null||k.current_value===undefined||k.current_value==='')return null;const target=Number(k.target_value),current=Number(k.current_value),lower=krIsLower(k);if(!Number.isFinite(target)||!Number.isFinite(current))return null;if(lower){if(current<=target)return 100;const rawStart=k.baseline_value??k.start_value;if(rawStart===null||rawStart===undefined||rawStart==='')return null;const start=Number(rawStart);if(!Number.isFinite(start)||start<=target)return null;return Math.min(99,Math.max(0,Math.round((start-current)/(start-target)*10000)/100));}return target<=0?(current>=target?100:0):Math.round(Math.max(0,Math.min(100,current/target*100))*100)/100;};const krProgressLabel=(k,o=k.objective)=>krIsBeforeStart(k,o)&&!krHasCheckin(k)&&(k.current_value===null||k.current_value===undefined||k.current_value==='')?'—':krProgress(k)===null?'—':krProgress(k)+'%';const krStatusClass=(k,o=k.objective)=>krProgressLabel(k,o)==='—'?'status-gray':krProgress(k)>=80?'status-emerald':krProgress(k)>=50?'status-blue':krProgress(k)>0?'status-amber':'status-gray';
 const krGuidance=(k,objective=null)=>{
  const target=Number(k.target_value)||0,current=Number(k.current_value)||0,pct=krProgress(k),lower=krIsLower(k),unit=k.unit||'',baseline=Number(k.baseline_value??current);
  const today=new Date();today.setHours(0,0,0,0);
  const start=(objective?.start_date||k.start_date)?new Date((objective?.start_date||k.start_date)+'T00:00:00'):null;
  const end=k.end_date?new Date(k.end_date+'T23:59:59'):null;
  const daysLeft=end?Math.ceil((end-today)/86400000):null;
  const totalDays=start&&end?Math.max(1,Math.ceil((end-start)/86400000)):null;
  const elapsed=start&&totalDays?Math.max(0,Math.min(1,(today-start)/86400000/totalDays))*100:null;
  if(start&&today<start){const days=Math.ceil((start-today)/86400000);return{level:'neutral',title:'시작 전 (D-'+days+')',message:'목표 시작일까지 '+days+'일 남았습니다. 시작 전에 실행 과제와 담당자를 준비하세요.'};}
  if(pct===null)return{level:'neutral',title:'미입력',message:'아직 체크인 실적이 없습니다. 현재값을 입력하면 달성 흐름을 확인할 수 있습니다.'};
  if(pct>=100)return{level:'good',title:'목표 달성',message:lower?'현재 '+current+unit+'로 목표 '+target+unit+' 이하를 달성했습니다. 측정 기준과 집계 기간을 확인하고 유지 관리하세요.':'목표 수치를 달성했습니다. 결과를 검증하고 성공 요인을 기록해 다음 OKR에 재사용하세요.'};
  if(lower){
   const gap=Math.max(0,current-target),reduction=baseline-current;
   if(current>baseline)return{level:'danger',title:'제로율 악화',message:'시작 기준 '+baseline+unit+'보다 현재 '+current+unit+'로 '+(current-baseline)+unit+' 높아졌습니다. 원인 구간을 분해하고 즉시 개선 조치를 정하세요.'};
   if(daysLeft!==null&&daysLeft<0)return{level:'danger',title:'기간 초과 · '+Math.abs(daysLeft)+'일',message:'목표보다 '+gap+unit+' 높습니다. 미달 원인과 목표 재설정 여부를 검토하고 새 완료일을 합의하세요.'};
   if(daysLeft!==null&&daysLeft<=3)return{level:'danger',title:'마감 '+daysLeft+'일 전',message:'현재 '+current+unit+'에서 '+target+unit+' 이하로 '+gap+unit+' 더 낮춰야 합니다. 발생 원인 상위 항목부터 차단하고 매일 수치를 확인하세요.'};
   if(daysLeft!==null&&daysLeft>0){const daily=gap/daysLeft; if(elapsed!==null&&pct+10<elapsed)return{level:'warning',title:'제로율 개선 속도 부족',message:'기간 경과율 '+Math.round(elapsed)+'% 대비 개선 달성률 '+Math.round(pct)+'%입니다. 남은 '+gap+unit+'을 낮추려면 하루 평균 '+daily.toFixed(2)+unit+'씩 줄여야 합니다. 원인별 담당자와 조치를 지정하세요.'};}
   if(reduction<=0)return{level:'warning',title:'개선 시작 필요',message:'아직 시작 기준값에서 감소하지 않았습니다. 제로율을 만드는 주요 원인 3가지를 찾고 가장 영향이 큰 원인부터 제거하세요.'};
   if(daysLeft!==null&&daysLeft>0)return{level:'neutral',title:'개선 진행 중',message:'시작 대비 '+reduction+unit+' 낮아졌고 목표까지 '+gap+unit+' 남았습니다. 현재 감소 요인을 유지하고 주기적으로 재발 여부를 확인하세요.'};
   return{level:'neutral',title:'측정 기간 확인',message:'시작 기준 '+baseline+unit+', 현재 '+current+unit+', 목표 '+target+unit+'입니다. 시작일과 종료일을 설정하면 필요한 개선 속도를 계산할 수 있습니다.'};
  }
  const remaining=Math.max(0,target-current);
  if(daysLeft!==null&&daysLeft<0)return{level:'danger',title:'기간 초과',message:Math.abs(daysLeft)+'일 지났지만 달성률 '+Math.round(pct)+'%입니다. 남은 목표량 '+remaining+unit+'을 기준으로 완료 계획을 다시 합의하세요.'};
  if(daysLeft!==null&&daysLeft<=3)return{level:'danger',title:'마감 '+daysLeft+'일 전',message:'남은 목표량 '+remaining+unit+'을 남은 기간으로 나눠 일일 실행량을 정하고 매일 점검하세요.'};
  if(daysLeft!==null&&daysLeft<=7&&pct<80)return{level:'warning',title:'마감 임박',message:'마감까지 '+daysLeft+'일, 달성률 '+Math.round(pct)+'%입니다. 핵심 활동에 집중하세요.'};
  if(elapsed!==null&&pct+10<elapsed)return{level:'warning',title:'진행 속도 저하',message:'기간 경과율 '+Math.round(elapsed)+'% 대비 달성률 '+Math.round(pct)+'%입니다. 실행량을 높이거나 병목을 제거하세요.'};
  if(elapsed!==null&&pct>=elapsed+10)return{level:'good',title:'계획보다 빠른 진행',message:'현재 실행 방식을 유지하고 성공 요인을 기록하세요.'};
  if(!start||!end)return{level:'neutral',title:'기간 설정 권장',message:'시작일과 종료일을 설정하면 마감 위험과 진행 속도를 판단할 수 있습니다.'};
  if(pct<30)return{level:'warning',title:'초기 추진 필요',message:'이번 주 완료할 작은 실행 단위를 정하고 담당자와 완료 시점을 명확히 하세요.'};
  return{level:'neutral',title:'정상 진행',message:'실적을 꾸준히 갱신하고 다음 점검일까지 필요한 실행량을 확인하세요.'};
 };
 const progress=o=>{const a=(o.key_results||[]).map(k=>krProgress(k)).filter(v=>v!==null);return a.length?Math.round(a.reduce((sum,v)=>sum+v,0)/a.length):null};const canManageKR=k=>admin||selected?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(selected?.team_id));const visibleTeamIds=useMemo(()=>{const ids=new Set();if(profile?.team_id){ids.add(profile.team_id);let changed=true;while(changed){changed=false;for(const team of teams){if(team.parent_team_id&&ids.has(team.parent_team_id)&&!ids.has(team.id)){ids.add(team.id);changed=true;}}}}return ids;},[teams,profile?.team_id]);const readableTeamIds=useMemo(()=>{const ids=new Set(visibleTeamIds);let cursor=teams.find(t=>t.id===profile?.team_id);while(cursor?.parent_team_id&&!ids.has(cursor.parent_team_id)){ids.add(cursor.parent_team_id);cursor=teams.find(t=>t.id===cursor.parent_team_id);}return ids;},[teams,profile?.team_id,visibleTeamIds]);const scoped=useMemo(()=>admin?objectives:objectives.filter(o=>o.owner_id===session?.user?.id||readableTeamIds.has(o.team_id)),[objectives,admin,session,readableTeamIds]);const visible=scoped.filter(o=>o.objective_status!=='completed');const history=scoped.filter(o=>o.objective_status==='completed');const coachingItems=visible.flatMap(o=>(o.key_results||[]).map(k=>({...krGuidance(k,o),objectiveId:o.id,objectiveTitle:o.title,krTitle:k.title,progress:krProgress(k)}))).sort((a,b)=>({danger:0,warning:1,good:2,neutral:3}[a.level]-({danger:0,warning:1,good:2,neutral:3}[b.level])));const weeklyKR=visible.flatMap(o=>(o.key_results||[]).map(k=>({id:k.id,title:k.title,objectiveTitle:o.title,progress:krProgress(k),current:k.current_value,target:k.target_value,unit:k.unit||'',direction:k.measurement_direction||'higher'})));const weeklyProgressValues=weeklyKR.map(k=>k.progress).filter(v=>v!==null);const weeklyKRAvg=weeklyProgressValues.length?Math.round(weeklyProgressValues.reduce((sum,v)=>sum+v,0)/weeklyProgressValues.length):null;const dashboardKRs=visible.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o})));const homeKRs=homeKRFilter==='all'?dashboardKRs:homeKRFilter==='shared'?dashboardKRs.filter(isCommonKR):homeKRFilter==='mine'?dashboardKRs.filter(k=>k.owner_id===session?.user?.id):dashboardKRs.filter(k=>k.objective.id===homeKRFilter);const dashboardInitiatives=dashboardKRs.flatMap(k=>(k.initiatives||[]).map(i=>({...i,key_result_id:k.id,key_result_title:k.title,objective_title:k.objective.title,objective:k.objective})));const homeInitiativeRows=dashboardInitiatives.filter(i=>homeInitiativeFilter==='all'||(homeInitiativeFilter==='mine'?i.assigned_to===session?.user?.id:i.status!=='completed')).sort((a,b)=>{const da=initiativeDue(a),dbb=initiativeDue(b);return da.rank-dbb.rank||(a.due_date||'9999').localeCompare(b.due_date||'9999')});const pendingHomeInitiatives=homeInitiativeRows.filter(i=>i.status!=='completed');const completedHomeInitiatives=homeInitiativeRows.filter(i=>i.status==='completed');const championObjectives=visible.filter(o=>o.teams?.name==='챔피언');const voiceObjectives=visible.filter(o=>o.teams?.name==='보이스');const nearGoalKRs=dashboardKRs.filter(k=>krProgress(k)>=80&&krProgress(k)<100).sort((a,b)=>krProgress(b)-krProgress(a)).slice(0,3).sort((a,b)=>(a.owner_id===session?.user?.id?1:0)-(b.owner_id===session?.user?.id?1:0));const currentWeekStart=new Date();currentWeekStart.setHours(0,0,0,0);currentWeekStart.setDate(currentWeekStart.getDate()-((currentWeekStart.getDay()+6)%7));const thisWeekCheckins=checkinHistory.filter(row=>new Date(row.created_at)>=currentWeekStart);const weeklyGrowthRows=dashboardKRs.map(k=>{const rows=thisWeekCheckins.filter(row=>row.key_result_id===k.id);if(!rows.length||!k.owner_id)return null;const first=rows[0],last=rows[rows.length-1],before=krProgress({...k,current_value:first.previous_value}),after=krProgress({...k,current_value:last.current_value});return before===null||after===null?null:{...k,growth:Math.round((after-before)*100)/100}}).filter(k=>k&&k.growth>0);const weeklyGrowthKRs=[...weeklyGrowthRows.reduce((groups,k)=>{const rows=groups.get(k.owner_id)||[];rows.push(k);groups.set(k.owner_id,rows);return groups},new Map()).entries()].map(([owner_id,rows])=>({id:owner_id,owner_id,growth:Math.round(rows.reduce((sum,k)=>sum+k.growth,0)*100)/100,title:rows.map(k=>k.title).join(' · '),streak:Math.max(...rows.map(k=>krCheckinStreak(k.id)))})).sort((a,b)=>b.growth-a.growth).slice(0,3);const weeklyMissingKRs=dashboardKRs.filter(k=>k.owner_id&&!thisWeekCheckins.some(row=>row.key_result_id===k.id)).sort((a,b)=>(members.find(m=>m.id===a.owner_id)?.full_name||'').localeCompare(members.find(m=>m.id===b.owner_id)?.full_name||''));const championRates=championObjectives.map(progress).filter(v=>v!==null);const dashboardAverage=championRates.length?Math.round(championRates.reduce((sum,v)=>sum+v,0)/championRates.length):null;const filteredHomeKRs=homeKRs.filter(k=>!homeKRQuery.trim()||[k.title,k.objective?.title,members.find(m=>m.id===k.owner_id)?.full_name||''].some(v=>String(v).toLocaleLowerCase().includes(homeKRQuery.trim().toLocaleLowerCase()))).sort((a,b)=>(krProgressLabel(a,a.objective)==='—'?0:krProgress(a)>=100?2:1)-(krProgressLabel(b,b.objective)==='—'?0:krProgress(b)>=100?2:1)||krProgress(a)-krProgress(b)||a.title.localeCompare(b.title));const reportRows=dashboardKRs.filter(k=>(reportOwner==='all'||k.owner_id===reportOwner)&&(!reportSearch.trim()||[k.title,k.objective.title,members.find(m=>m.id===k.owner_id)?.full_name||''].some(v=>String(v).toLocaleLowerCase().includes(reportSearch.trim().toLocaleLowerCase())))).sort((a,b)=>reportSort==='owner'?(members.find(m=>m.id===a.owner_id)?.full_name||'').localeCompare(members.find(m=>m.id===b.owner_id)?.full_name||''):reportSort==='name'?a.title.localeCompare(b.title):reportSort==='high'?(krProgress(b)??-1)-(krProgress(a)??-1):(krProgress(a)??-1)-(krProgress(b)??-1));const weeklyReflections=growthEntries.filter(e=>e.entry_type==='reflection');const weeklyRecognitions=growthEntries.filter(e=>e.entry_type==='recognition');const canBrowseGrowthMembers=admin||teamLeader;const growthMemberOptions=members.filter(m=>m.status==='approved'&&(canBrowseGrowthMembers||m.id===session?.user?.id));const selectedGrowthMemberId=canBrowseGrowthMembers?(growthMemberId||growthMemberOptions.find(m=>m.id===session?.user?.id)?.id||growthMemberOptions[0]?.id||''):(session?.user?.id||'');const selectedGrowthMember=growthMemberOptions.find(m=>m.id===selectedGrowthMemberId)||members.find(m=>m.id===selectedGrowthMemberId)||(selectedGrowthMemberId===session?.user?.id?profile:null);const localDate=d=>d.toLocaleDateString('en-CA');const memberReportRows=performanceReports.filter(r=>r.author_id===selectedGrowthMemberId);const latestReportDate=memberReportRows.reduce((latest,r)=>r.report_date&&r.report_date>latest?r.report_date:latest,'');const latestMonth=latestReportDate?latestReportDate.slice(0,7):localDate(new Date()).slice(0,7);const selectedGrowthMonth=growthMonth||latestMonth;const availableGrowthMonths=[...new Set([selectedGrowthMonth,...memberReportRows.map(r=>String(r.report_date||'').slice(0,7)).filter(x=>/^\d{4}-\d{2}$/.test(x))])].sort((a,b)=>b.localeCompare(a));const monthlyPerformanceReports=memberReportRows.filter(r=>String(r.report_date||'').startsWith(selectedGrowthMonth));const growthSourceSignature=rows=>JSON.stringify([...rows].map(r=>({id:r.id,report_date:r.report_date,monthly_actual:r.monthly_actual,monthly_target:r.monthly_target,weekly_actual:r.weekly_actual,weekly_target:r.weekly_target,sales:r.sales,field_hours:r.field_hours,development_amount:r.development_amount,contacts:r.contacts,closes:r.closes,good_point:r.good_point,improvement_point:r.improvement_point,location:r.location,campaign:r.campaign,last_codes:r.last_codes})).sort((a,b)=>String(a.id).localeCompare(String(b.id))))+'|monthly-coach-payload-v8';const selectedMonthLatestDate=monthlyPerformanceReports.reduce((latest,r)=>r.report_date&&r.report_date>latest?r.report_date:latest,'');const reportReferenceDate=selectedMonthLatestDate?new Date(Number(selectedMonthLatestDate.slice(0,4)),Number(selectedMonthLatestDate.slice(5,7))-1,Number(selectedMonthLatestDate.slice(8,10))):new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);reportReferenceDate.setHours(0,0,0,0);const monthStartDate=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);const monthEndDate=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7)),0);const monthRange=monthStartDate.toLocaleDateString('ko-KR',{month:'long'})+' 전체';const rateFor=(actual,target)=>Number(target)>0?Math.round(Number(actual||0)/Number(target)*100):0;
 const goalToday=new Date(reportReferenceDate);
 const goalWeekStart=new Date(goalToday);goalWeekStart.setDate(goalWeekStart.getDate()-((goalWeekStart.getDay()+6)%7));
 const goalWeekEnd=new Date(goalWeekStart);goalWeekEnd.setDate(goalWeekEnd.getDate()+6);
 // 월간 분석은 선택한 달의 1일부터 말일까지 집계합니다.
 const goalMonthStart=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);
 const goalMonthEnd=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7)),0);
 const summarizeGoalProgress=(rows,actualKey,targetKey)=>{
  const latestByMember=new Map();
  [...rows].sort((a,b)=>String(b.report_date).localeCompare(String(a.report_date))).forEach(r=>{
   const key=r.author_id||r.id;
   if(!latestByMember.has(key))latestByMember.set(key,r);
  });
  const latest=[...latestByMember.values()];
  const valid=latest.filter(r=>Number(r[targetKey]||0)>0);
  const totalActual=valid.reduce((sum,r)=>sum+Number(r[actualKey]||0),0);
  const totalTarget=valid.reduce((sum,r)=>sum+Number(r[targetKey]||0),0);
  const achieved=valid.filter(r=>Number(r[actualKey]||0)>=Number(r[targetKey])).length;
  return {members:latest,valid,totalActual,totalTarget,remaining:Math.max(0,totalTarget-totalActual),rate:totalTarget?Math.round(totalActual/totalTarget*100):0,achieved,below:Math.max(0,valid.length-achieved)};
 };
 const weeklyGoalRows=memberReportRows.filter(r=>r.report_date>=localDate(goalWeekStart)&&r.report_date<=localDate(goalToday));
 const monthlyGoalRows=memberReportRows.filter(r=>r.report_date>=localDate(goalMonthStart)&&r.report_date<=localDate(goalMonthEnd));
 const weeklyGoalSummary=summarizeGoalProgress(weeklyGoalRows,'weekly_actual','weekly_target');
 const monthlyGoalSummary=summarizeGoalProgress(monthlyGoalRows,'monthly_actual','monthly_target');
 const goalStatusLabel=rate=>rate>=100?'목표 달성':rate>=80?'목표 근접':rate>=50?'추가 집중 필요':'달성 속도 점검 필요';
 const goalInsight=(summary,label)=>!summary.valid.length?label+' 목표 데이터가 아직 충분하지 않습니다.':summary.rate>=100?label+' 목표를 달성했습니다. 현재 성과를 유지하면서 다음 목표를 준비하세요.':label+' 목표까지 '+summary.remaining.toLocaleString('ko-KR')+'이 남았습니다. 남은 기간 동안 부족한 부분을 중심으로 실행 계획을 세우세요.';

 const previousMonthStart=new Date(goalMonthStart.getFullYear(),goalMonthStart.getMonth()-1,1);
 const previousMonthEnd=new Date(goalMonthStart.getFullYear(),goalMonthStart.getMonth(),0);
 const currentMonthEnd=goalMonthEnd;
 const changeMetricKeys=['sales','contacts','closes','field_hours','development_amount_manwon'];
 const changeMetricLabels={sales:'세일즈',contacts:'컨택',closes:'클로즈',field_hours:'필드시간',development_amount_manwon:'개발액'};
 const collectChangePeriod=(rows,start,end)=>{
  const startText=localDate(start),endText=localDate(end),periodRows=rows.filter(r=>r.report_date>=startText&&r.report_date<=endText);
  const dailyMap=new Map();
  periodRows.forEach(r=>{
   if(!dailyMap.has(r.report_date))dailyMap.set(r.report_date,{date:r.report_date,record_count:0,metrics:{sales:0,contacts:0,closes:0,field_hours:0,development_amount_manwon:0},good_points:[],improvement_points:[]});
   const day=dailyMap.get(r.report_date);day.record_count++;
   day.metrics.sales+=Number(r.sales||0);day.metrics.contacts+=Number(r.contacts||0);day.metrics.closes+=Number(r.closes||0);
   day.metrics.field_hours+=Number(r.field_hours||0);day.metrics.development_amount_manwon+=Number(r.development_amount||0);
   if(r.good_point)day.good_points.push(String(r.good_point));
   if(r.improvement_point)day.improvement_points.push(String(r.improvement_point));
  });
  const daily=[...dailyMap.values()].sort((x,y)=>x.date.localeCompare(y.date));
  const totals=Object.fromEntries(changeMetricKeys.map(key=>[key,daily.reduce((sum,day)=>sum+day.metrics[key],0)]));
  const riseEvents=[],dropEvents=[];
  for(let i=1;i<daily.length;i++){
   const previous=daily[i-1],current=daily[i];
   const gapDays=Math.round((new Date(current.date+'T00:00:00')-new Date(previous.date+'T00:00:00'))/86400000);
   const compare=direction=>changeMetricKeys.filter(key=>direction==='rise'?current.metrics[key]>previous.metrics[key]:current.metrics[key]<previous.metrics[key]).map(key=>{
    const before=previous.metrics[key],after=current.metrics[key];
    return {metric:key,label:changeMetricLabels[key],previous:before,current:after,change:Math.abs(after-before),change_percent:before>0?Math.round(Math.abs(after-before)/before*100):null};
   });
   const increases=compare('rise'),declines=compare('drop');
   const beforeLog={good_points:previous.good_points,improvement_points:previous.improvement_points},afterLog={good_points:current.good_points,improvement_points:current.improvement_points};
   // Any changed metric becomes a candidate. The AI explains it only when work-log evidence supports it.
   if(gapDays<=2&&increases.length>0)riseEvents.push({previous_date:previous.date,date:current.date,gap_days:gapDays,increases,previous_work_log:beforeLog,current_work_log:afterLog});
   if(gapDays<=2&&declines.length>0)dropEvents.push({previous_date:previous.date,date:current.date,gap_days:gapDays,declines,previous_work_log:beforeLog,current_work_log:afterLog});
  }
  const latest=[...periodRows].sort((x,y)=>String(x.report_date).localeCompare(String(y.report_date))).at(-1)||null;
  const latestVsPrevious=daily.length>1?(()=>{const previous=daily.at(-2),current=daily.at(-1),gapDays=Math.round((new Date(current.date+'T00:00:00')-new Date(previous.date+'T00:00:00'))/86400000);return {previous_date:previous.date,date:current.date,gap_days:gapDays,previous_metrics:previous.metrics,current_metrics:current.metrics,previous_location:periodRows.filter(r=>r.report_date===previous.date).at(-1)?.location||null,current_location:periodRows.filter(r=>r.report_date===current.date).at(-1)?.location||null,changes:changeMetricKeys.map(key=>({metric:key,label:changeMetricLabels[key],previous:previous.metrics[key],current:current.metrics[key],direction:current.metrics[key]>previous.metrics[key]?'up':current.metrics[key]<previous.metrics[key]?'down':'same'})).filter(x=>x.direction!=='same')}}:null;
  return {start:startText,end:endText,record_count:periodRows.length,metrics:totals,daily,rise_events:riseEvents,drop_events:dropEvents,latest_vs_previous:latestVsPrevious,cumulative:{monthly_actual:latest?Number(latest.monthly_actual||0):0,monthly_target:latest?Number(latest.monthly_target||0):0}};
 };
 const goalChangeComparison={monthly:{label:'월간',current:collectChangePeriod(memberReportRows,goalMonthStart,currentMonthEnd),previous:collectChangePeriod(memberReportRows,previousMonthStart,previousMonthEnd)}};


 async function generateGrowthAiReport(sourceReports=performanceReports,monthKey=selectedGrowthMonth,memberId=selectedGrowthMemberId){
  const monthRows=sourceReports.filter(r=>r.author_id===memberId&&String(r.report_date||'').startsWith(monthKey));
  const targetMember=members.find(m=>m.id===memberId)||(memberId===session?.user?.id?profile:null);
  const targetTeamId=targetMember?.team_id||(memberId===session?.user?.id?profile?.team_id:null);
  if(!monthRows.length||(!targetTeamId&&!admin)){GrowthAiError('선택한 팀원의 해당 월 업무일지가 없거나 소속 팀을 확인할 수 없습니다.');GrowthAiData(null);return}
  GrowthAiBusy(true);GrowthAiError('');
  const clipGrowthText=(value,max=500)=>String(value||'').slice(0,max);
  const safeRate=(a,b)=>Number(b)>0?Math.round(Number(a||0)/Number(b)*1000)/10:null;
  const summarize=rows=>rows.slice().sort((a,b)=>String(a.report_date).localeCompare(String(b.report_date))).map(r=>({date:r.report_date,member:targetMember?.full_name||'팀원',location:r.location||null,campaign:r.campaign||null,last_codes:r.last_codes||{},weekly_actual:r.weekly_actual??null,weekly_target:r.weekly_target??null,monthly_actual:r.monthly_actual??null,monthly_target:r.monthly_target??null,sales:r.sales,contacts:r.contacts,closes:r.closes,field_hours:r.field_hours,development_amount_manwon:r.development_amount,close_rate:Number(r.contacts)>0?Math.round(Number(r.closes||0)/Number(r.contacts)*1000)/10:null,contacts_per_hour:Number(r.field_hours)>0?Math.round(Number(r.contacts||0)/Number(r.field_hours)*10)/10:null,development_per_sale:Number(r.sales)>0?Math.round(Number(r.development_amount||0)/Number(r.sales)*10)/10:null,good_point:clipGrowthText(r.good_point),improvement_point:clipGrowthText(r.improvement_point)}));
  const compactEvents=(events,key)=>events.slice(0,10).map(event=>({previous_date:event.previous_date,date:event.date,gap_days:event.gap_days,[key]:event[key],previous_work_log:{good_points:(event.previous_work_log?.good_points||[]).slice(0,2).map(x=>String(x).slice(0,500)),improvement_points:(event.previous_work_log?.improvement_points||[]).slice(0,2).map(x=>String(x).slice(0,140))},current_work_log:{good_points:(event.current_work_log?.good_points||[]).slice(0,2).map(x=>String(x).slice(0,140)),improvement_points:(event.current_work_log?.improvement_points||[]).slice(0,2).map(x=>String(x).slice(0,140))}}));
  const compactPeriod=period=>({start:period.start,end:period.end,record_count:period.record_count,metrics:period.metrics,cumulative:period.cumulative,daily:(period.daily||[]).map(day=>({date:day.date,record_count:day.record_count,metrics:day.metrics,good_points:(day.good_points||[]).slice(0,2).map(x=>String(x).slice(0,500)),improvement_points:(day.improvement_points||[]).slice(0,2).map(x=>String(x).slice(0,120))})),rise_events:compactEvents(period.rise_events||[],'increases'),drop_events:compactEvents(period.drop_events||[],'declines')});
  const currentPeriod=compactPeriod(goalChangeComparison.monthly.current);
  const previousPeriod=compactPeriod(goalChangeComparison.monthly.previous);
  const reports={monthly:summarize(monthRows),change_comparison:{current:currentPeriod,previous:previousPeriod},daily_rise_candidates:currentPeriod.rise_events,daily_drop_candidates:currentPeriod.drop_events};
  // The Edge Function rejects requests above 45 KB. Keep a safety margin even when source notes are unusually long.
  let payloadSize=JSON.stringify(reports).length;
  if(payloadSize>40000){
   reports.monthly=reports.monthly.map(row=>({...row,good_point:clipGrowthText(row.good_point,35),improvement_point:clipGrowthText(row.improvement_point,35)}));
   for(const period of [reports.change_comparison.current,reports.change_comparison.previous]){
    period.daily=period.daily.slice(-16);
    period.rise_events=period.rise_events.slice(0,3);
    period.drop_events=period.drop_events.slice(0,3);
   }
   reports.daily_rise_candidates=reports.change_comparison.current.rise_events;
   reports.daily_drop_candidates=reports.change_comparison.current.drop_events;
   payloadSize=JSON.stringify(reports).length;
  }
  if(payloadSize>40000){
   for(const period of [reports.change_comparison.current,reports.change_comparison.previous]){
    period.daily=period.daily.slice(-8);
    period.rise_events=period.rise_events.slice(0,1);
    period.drop_events=period.drop_events.slice(0,1);
   }
   reports.daily_rise_candidates=reports.change_comparison.current.rise_events;
   reports.daily_drop_candidates=reports.change_comparison.current.drop_events;
   payloadSize=JSON.stringify(reports).length;
  }
  if(payloadSize>40000){GrowthAiError('분석 데이터가 제한을 초과했습니다. 업무일지 원문을 줄여 다시 시도해 주세요.');GrowthAiBusy(false);return;}
  try{
   const{data,error}=await db.functions.invoke('analyze-daily-report',{body:{mode:'team_growth',scope:'individual',reports}});
   if(error)throw error;
   if(!data?.reports)throw new Error(data?.message||'성장 분석 결과를 받지 못했습니다.');
   const{error:saveError}=await db.from('personal_growth_monthly_reports').upsert({team_id:targetTeamId,member_id:memberId,report_month:monthKey+'-01',reports:data.reports,source_signature:growthSourceSignature(monthRows),updated_at:new Date().toISOString()},{onConflict:'member_id,report_month'});
   if(saveError)throw saveError;
   GrowthAiData(data.reports);N((targetMember?.full_name||'팀원')+'의 '+monthKey.replace('-','년 ')+'월 성장 분석을 저장했습니다.');
  }catch(error){
   let detail=error?.message||'잠시 후 다시 시도해 주세요.';
   if(error?.context?.clone){
    try{
     const payload=await error.context.clone().json();
     detail=payload?.message||payload?.error||detail;
    }catch{}
   }
   GrowthAiError('성장 분석 저장에 실패했습니다. '+detail);
  }
  finally{GrowthAiBusy(false)}
}

useEffect(()=>{
 if(page!=='weekly'||!session?.user||!profile||profile.status!=='approved'||!selectedGrowthMemberId||(!selectedGrowthMember?.team_id&&!admin))return;
 let active=true;
 GrowthAiData(null);GrowthAiError('');
 db.from('personal_growth_monthly_reports').select('reports,source_signature,updated_at').eq('member_id',selectedGrowthMemberId).eq('report_month',selectedGrowthMonth+'-01').maybeSingle().then(({data,error})=>{
  if(!active)return;
  if(error){GrowthAiError('월별 성장 분석을 불러오지 못했습니다. '+error.message);return}
  if(data?.reports&&data.source_signature===growthSourceSignature(monthlyPerformanceReports)){GrowthAiData(data.reports);return}
  if(monthlyPerformanceReports.length){
   const signature=selectedGrowthMemberId+'|'+selectedGrowthMonth+'|'+growthSourceSignature(monthlyPerformanceReports);
   if(signature&&growthAiRequestKey.current!==signature){
    growthAiRequestKey.current=signature;
    generateGrowthAiReport(performanceReports,selectedGrowthMonth,selectedGrowthMemberId);
   }
  }else{
   GrowthAiData(null);
  }
 });
 return()=>{active=false};
},[page,session?.user?.id,profile?.status,profile?.team_id,performanceReports,selectedGrowthMonth,selectedGrowthMemberId,selectedGrowthMember?.team_id]);

async function addObjective(e){e.preventDefault();if(!objectiveStart||!objectiveEnd){N('목표 운영 시작일과 종료일을 설정해 주세요.');return}if(objectiveStart>objectiveEnd){N('목표 종료일은 시작일보다 빠를 수 없습니다.');return}const chosenTeam=admin?(objectiveTeam||profile.team_id||null):(profile.team_id||null);if(!chosenTeam){N('목표를 만들기 전에 팀을 배정해 주세요.');return}const{data,error}=await db.from('objectives').insert({title,description,period,start_date:objectiveStart,end_date:objectiveEnd,owner_id:session.user.id,team_id:chosenTeam}).select().single();if(error){N('목표 저장 실패: '+error.message);return}O([{...data,key_results:[],profiles:{full_name:profile.full_name},teams:{name:teams.find(t=>t.id===chosenTeam)?.name}},...objectives]);Title('');Desc('');ObjectiveStart('');ObjectiveEnd('');ObjectiveTeam(profile.team_id||'');Modal(false);N('목표 저장 완료.');}
 
 function openInitiative(kr,item=null){InitiativeKR(kr);InitiativeEdit(item);InitiativeTitle(item?.title||'');InitiativeDescription(item?.description||'');InitiativeAssignee(item?.assigned_to||kr?.owner_id||session.user.id);InitiativeStart(item?.start_date||'');InitiativeEnd(item?.due_date||item?.end_date||'');InitiativeStatus(item?.status||'planned');InitiativeModal(true)}
 function closeInitiative(){InitiativeModal(false);InitiativeKR(null);InitiativeEdit(null)}
 function patchInitiativeRows(krId,updater){const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===krId?{...k,initiatives:updater(k.initiatives||[])}:k)}));O(next);if(selected?.id)Selected(next.find(o=>o.id===selected.id)||null);return next}
 async function saveInitiative(e){e.preventDefault();if(!initiativeKR||!initiativeTitle.trim())return;if(initiativeStart&&initiativeEnd&&initiativeStart>initiativeEnd){N('마감일은 시작일보다 빠를 수 없습니다.');return}const payload={key_result_id:initiativeKR.id,title:initiativeTitle.trim(),description:initiativeDescription.trim(),assigned_to:initiativeAssignee||null,start_date:initiativeStart||null,due_date:initiativeEnd||null,status:initiativeStatus};if(!canManageObjective(selected)&&payload.assigned_to!==session.user.id){N('실행 과제를 수정하려면 담당자를 본인으로 지정해 주세요.');return}const q=initiativeEdit?db.from('initiatives').update(payload).eq('id',initiativeEdit.id):db.from('initiatives').insert(payload);const{data,error}=await q.select().single();if(error){N('실행 과제 저장 실패: '+error.message);return}patchInitiativeRows(initiativeKR.id,rows=>initiativeEdit?rows.map(i=>i.id===data.id?data:i):[...rows,data]);N(initiativeEdit?'실행 과제를 수정했습니다.':'실행 과제를 추가했습니다.');closeInitiative()}
 async function addQuickInitiative(e,kr){e.preventDefault();const action=(quickInitiativeTitle[kr.id]||'').trim();if(!action){N('실행할 행동을 입력해 주세요.');return}if((kr.initiatives||[]).some(i=>String(i.title||'').trim().toLocaleLowerCase()===action.toLocaleLowerCase())){N('이미 등록된 실행 과제입니다.');return}if(quickInitiativeSaving)return;const assignee=quickInitiativeAssignee[kr.id]??kr.owner_id??null;if(!canManageObjective(selected)&&assignee!==session.user.id){N('실행 과제를 추가하려면 담당자를 본인으로 선택해 주세요.');return}QuickInitiativeSaving(true);const payload={key_result_id:kr.id,title:action,description:'',assigned_to:assignee,start_date:null,due_date:quickInitiativeDue[kr.id]||null,status:'planned'};const{data,error}=await db.from('initiatives').insert(payload).select().single();if(error){N('실행 과제 추가 실패: '+error.message);QuickInitiativeSaving(false);return}patchInitiativeRows(kr.id,rows=>[...rows,data]);QuickInitiativeTitle(v=>({...v,[kr.id]:''}));QuickInitiativeDue(v=>({...v,[kr.id]:''}));QuickInitiativeAssignee(v=>({...v,[kr.id]:kr.owner_id||''}));QuickInitiativeSaving(false);N('실행 과제를 추가했습니다.')}
 async function updateInitiativeStatus(krId,item,nextStatus){if(initiativeBusy[item.id])return;InitiativeBusy(v=>({...v,[item.id]:true}));const{data,error}=await db.from('initiatives').update({status:nextStatus}).eq('id',item.id).select().single();InitiativeBusy(v=>({...v,[item.id]:false}));if(error){N('상태 저장 실패: '+error.message);return}patchInitiativeRows(krId,rows=>rows.map(i=>i.id===item.id?data:i));if(nextStatus==='completed'){Celebration(true);window.setTimeout(()=>Celebration(false),1100);}N(nextStatus==='completed'?'🎉 미션 클리어! 실행 과제를 완료했습니다.':nextStatus==='in_progress'?'실행 과제를 진행 중으로 변경했습니다.':'실행 과제를 예정으로 변경했습니다.')}
 async function deleteInitiative(kr,item){if(!window.confirm('“'+item.title+'” 실행 과제를 삭제할까요? 삭제한 항목은 복구할 수 없습니다.'))return;InitiativeBusy(v=>({...v,[item.id]:true}));const{error}=await db.from('initiatives').delete().eq('id',item.id);InitiativeBusy(v=>({...v,[item.id]:false}));if(error){N('실행 과제 삭제 실패: '+error.message);return}patchInitiativeRows(kr.id,rows=>rows.filter(i=>i.id!==item.id));N('실행 과제를 삭제했습니다.')}
 function initiativeDue(item){if(!item.due_date)return{label:'기한 없음',rank:3};const today=new Date();today.setHours(0,0,0,0);const due=new Date(item.due_date+'T00:00:00');const diff=Math.round((due-today)/86400000);if(diff<0)return{label:'지연',rank:0};if(diff===0)return{label:'오늘',rank:1};return{label:'D-'+diff,rank:2}}
 function changeInitiativeFromHome(item,nextStatus){updateInitiativeStatus(item.key_result_id,item,nextStatus)}
 function canUpdateInitiative(item,objective){return admin||canManageObjective(objective)||item.assigned_to===session?.user?.id||(item.created_by===session?.user?.id&&!item.assigned_to)}
 function teamHeadcount(teamId){if(!teamId)return 0;const scope=new Set([teamId]);let changed=true;while(changed){changed=false;for(const team of teams){if(team.parent_team_id&&scope.has(team.parent_team_id)&&!scope.has(team.id)){scope.add(team.id);changed=true;}}}return members.filter(m=>scope.has(m.team_id)&&m.status==='approved').length}function objectiveHeadcount(objective){const id=objective?.team_id;return id?Number(objectiveCounts[id]??0):0}function averageValue(value,count){return count>0?Number((Number(value||0)/count).toFixed(1)):null}async function addKR(e){e.preventDefault();const tv=Number(target),cv=Number(current);if(!Number.isFinite(tv)||!Number.isFinite(cv)||tv<0||cv<0||(krDirection==='lower'&&cv<tv)){N('목표값과 현재값을 확인해 주세요.');return}const{data,error}=await db.from('key_results').insert({objective_id:selected.id,title:krTitle,target_value:tv,current_value:cv,baseline_value:cv,measurement_direction:krDirection,display_average:krAverage==='true',unit,start_date:krStart||null,end_date:krEnd||null,owner_id:krOwner||null,confidence:null}).select().single();if(error){N('핵심 결과 저장 실패: '+error.message);return}const next=objectives.map(o=>o.id===selected.id?{...o,key_results:[...(o.key_results||[]),data]}:o);O(next);Selected(next.find(o=>o.id===selected.id));KT('');TargetVal('10');Current('0');KROwner('');KRStart('');KREnd('');KRDirection('higher');KRAverage('false');KRModal(false);N('핵심 결과를 저장했습니다.')}
 function openRewardEditor(k){RewardKR(k);RewardTitle(k.reward_title||'');RewardDescription(k.reward_description||'');RewardValue(k.reward_value===null||k.reward_value===undefined?'':String(k.reward_value));RewardUnit(k.reward_unit||'원');RewardModal(true)}
 async function saveKRReward(e){e.preventDefault();if(!rewardKR)return;const amount=rewardValue.trim()===''?null:Number(rewardValue);if(amount!==null&&(!Number.isFinite(amount)||amount<0)){N('보상 금액은 0 이상의 숫자로 입력해 주세요.');return}const patch={reward_title:rewardTitle.trim()||null,reward_description:rewardDescription.trim()||null,reward_value:amount,reward_unit:rewardUnit.trim()||'원'};const{data,error}=await db.from('key_results').update(patch).eq('id',rewardKR.id).select().single();if(error){N('보상 설정 저장 실패: '+error.message);return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===rewardKR.id?{...k,...data}:k)}));O(next);Selected(next.find(o=>o.id===selected?.id));RewardModal(false);RewardKR(null);N('핵심 결과 보상 설정을 저장했습니다.')}
 function krCheckinStreak(keyResultId){const weeks=new Set(checkinHistory.filter(row=>row.key_result_id===keyResultId).map(row=>{const d=new Date(row.created_at);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toLocaleDateString('en-CA')}));const cursor=new Date();cursor.setHours(0,0,0,0);cursor.setDate(cursor.getDate()-((cursor.getDay()+6)%7));let count=0;while(weeks.has(cursor.toLocaleDateString('en-CA'))){count++;cursor.setDate(cursor.getDate()-7)}return count}
 async function toggleSpotlightReaction(keyResultId,reaction){const existing=spotlightReactions.find(row=>row.key_result_id===keyResultId&&row.user_id===session?.user?.id&&row.reaction===reaction);const result=existing?await db.from('key_result_reactions').delete().eq('id',existing.id):await db.from('key_result_reactions').insert({key_result_id:keyResultId,user_id:session.user.id,reaction});if(result.error){N('응원 저장 실패: '+result.error.message);return}const{data,error}=await db.from('key_result_reactions').select('id,key_result_id,user_id,reaction,created_at');if(error){N('응원 현황을 불러오지 못했습니다: '+error.message);return}SpotlightReactions(data||[]);N(existing?'응원을 취소했어요.':'응원을 보냈어요! '+(reaction==='clap'?'👏':'🔥'))}
 async function updateKR(k,v,objective=null){const parentObjective=objective||selected;if(!(admin||k.owner_id===session?.user?.id||parentObjective?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(parentObjective?.team_id)))){N('현재 실적을 수정할 권한이 없습니다.');return false}const raw=String(v).trim();if(raw===''){N('현재 실적값을 입력해 주세요.');return false}const n=Number(raw);if(!Number.isFinite(n)||n<0){N('현재 실적값은 0 이상의 숫자여야 합니다.');return false}const{data,error}=await db.rpc('update_key_result_checkin',{target_kr_id:k.id,new_current_value:n});const saved=Array.isArray(data)?data[0]:data;if(error){N('현재 실적 저장 실패: '+error.message);return false}if(!saved){N('현재 실적이 저장되지 않았습니다. 수정 권한 또는 로그인 상태를 확인해 주세요.');return false}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,current_value:Number(saved.current_value)}:x)}));O(next);const{data:historyRows}=await db.from('key_result_checkins').select('id,key_result_id,changed_by,previous_value,current_value,created_at').order('created_at',{ascending:true});if(historyRows)CheckinHistory(historyRows);if(parentObjective?.id)Selected(next.find(o=>o.id===parentObjective.id));const before=krProgress(k),after=krProgress({...k,current_value:Number(saved.current_value)}),gain=Math.max(0,Math.round((after-before)*100)/100),savedAt=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});KRSavedTimes(v=>({...v,[k.id]:savedAt}));KRSavedFlash(v=>({...v,[k.id]:{message:gain>0?'🎉 +'+gain+'% 상승! ('+k.current_value+'→'+Number(saved.current_value)+')':'✓ 저장됨 · '+savedAt}}));window.setTimeout(()=>KRSavedFlash(v=>{const n={...v};delete n[k.id];return n}),2500);return true}
 async function updateKRConfidence(k,value,objective){if(!(admin||k.owner_id===session?.user?.id||objective?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(objective?.team_id)))){N('달성 예상을 수정할 권한이 없습니다.');return false}const{data,error}=await db.rpc('update_key_result_confidence',{target_kr_id:k.id,new_confidence:value});const saved=Array.isArray(data)?data[0]:data;if(error){N('달성 예상 저장 실패: '+error.message);return false}if(!saved){N('달성 예상이 저장되지 않았습니다.');return false}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,confidence:saved.confidence}:x)}));O(next);if(selected?.id)Selected(next.find(o=>o.id===selected.id));N('달성 예상을 저장했습니다.');return true}async function updateKRPeriod(k,field,value){const patch={[field]:value||null};const nextStart=field==='start_date'?value:k.start_date;const nextEnd=field==='end_date'?value:k.end_date;if(nextStart&&nextEnd&&nextStart>nextEnd){N('종료일은 시작일보다 빠를 수 없습니다.');return}const{error}=await db.from('key_results').update(patch).eq('id',k.id);if(error){N(error.message);return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,...patch}:x)}));O(next);Selected(next.find(o=>o.id===selected.id))}
 function openObjectiveEdit(o){EditType('objective');EditItem(o);EditTitle(o.title||'');EditDescription(o.description||'');EditPeriod(o.period||'2027-Q1');EditObjectiveStart(o.start_date||'');EditObjectiveEnd(o.end_date||'');}
 function openKREdit(k){EditType('kr');EditItem(k);EditTitle(k.title||'');EditTarget(String(k.target_value??10));EditCurrent(String(k.current_value??0));EditUnit(k.unit||'건');EditDirection(k.measurement_direction||'higher');EditAverage(k.display_average?'true':'false');EditBaseline(String(k.baseline_value??k.current_value??0));EditStart(k.start_date||'');EditEnd(k.end_date||'');EditOwner(k.owner_id||'');EditShared(k.is_shared===true);}
 function closeEdit(){EditType('');EditItem(null)}
 async function saveEdit(e){e.preventDefault();if(!editItem)return;if(editType==='objective'){if(editObjectiveStart&&editObjectiveEnd&&editObjectiveStart>editObjectiveEnd){N('목표 종료일은 시작일보다 빠를 수 없습니다.');return}const{data,error}=await db.from('objectives').update({title:editTitle.trim(),description:editDescription.trim(),period:editPeriod,start_date:editObjectiveStart||null,end_date:editObjectiveEnd||null}).eq('id',editItem.id).select().single();if(error){N('목표 수정 실패: '+error.message);return}const next=objectives.map(o=>o.id===editItem.id?{...o,...data}:o);O(next);Selected(next.find(o=>o.id===editItem.id));N('목표를 수정했습니다.');}else{const tv=Number(editTarget),cv=Number(editCurrent);if(!editTitle.trim()||!Number.isFinite(tv)||tv<0||!Number.isFinite(cv)||cv<0||(editDirection==='lower'&&(!Number.isFinite(Number(editBaseline))||Number(editBaseline)<0))){N('핵심 결과 이름과 올바른 목표값·현재값을 입력해 주세요.');return}if(editStart&&editEnd&&editStart>editEnd){N('종료일은 시작일보다 빠를 수 없습니다.');return}const patch={title:editTitle.trim(),target_value:tv,current_value:cv,measurement_direction:editDirection,display_average:editAverage==='true',baseline_value:editDirection==='lower'?Number(editBaseline):null,unit:editUnit.trim()||'건',start_date:editStart||null,end_date:editEnd||null,owner_id:editOwner||null,is_shared:editShared};const{data,error}=await db.from('key_results').update(patch).eq('id',editItem.id).select().single();if(error){N('핵심 결과 수정 실패: '+error.message);return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===editItem.id?{...k,...data}:k)}));O(next);Selected(next.find(o=>o.id===selected?.id));N('핵심 결과를 수정했습니다.');}closeEdit()}
 async function deleteKR(k){if(!window.confirm('이 핵심 결과를 삭제할까요? 삭제한 데이터는 복구할 수 없습니다.'))return;const{error}=await db.from('key_results').delete().eq('id',k.id);if(error){N('핵심 결과 삭제 실패: '+error.message);return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).filter(x=>x.id!==k.id)}));O(next);Selected(next.find(o=>o.id===selected?.id));N('핵심 결과를 삭제했습니다.')}
 async function deleteObjective(o){if(!window.confirm('이 목표와 연결된 모든 핵심 결과를 삭제할까요? 삭제한 데이터는 복구할 수 없습니다.'))return;const{error:krError}=await db.from('key_results').delete().eq('objective_id',o.id);if(krError){N('연결된 핵심 결과 삭제 실패: '+krError.message);return}const{error}=await db.from('objectives').delete().eq('id',o.id);if(error){N('목표 삭제 실패: '+error.message);return}O(objectives.filter(x=>x.id!==o.id));Selected(null);N('목표와 연결된 핵심 결과를 삭제했습니다.')}
 async function setObjectiveStatus(o,status){const{error}=await db.from('objectives').update({objective_status:status}).eq('id',o.id);if(error){N(error.message);return}const next=objectives.map(x=>x.id===o.id?{...x,objective_status:status}:x);O(next);Selected(status==='completed'?null:next.find(x=>x.id===o.id));N(status==='completed'?'목표를 히스토리로 이동했습니다.':'목표를 진행 중으로 복원했습니다.')}

async function approve(id,status){const{error}=await db.rpc('admin_set_member_status',{member_id:id,new_status:status});if(error)N('처리하지 못했습니다. '+error.message);else{N(status==='approved'?'✓ 저장되었어요.':'상태를 변경했어요.');load()}}
 async function memberUpdate(id,fields){const{error}=await db.from('profiles').update(fields).eq('id',id);if(error)N('저장하지 못했습니다. '+error.message);else{N('✓ 저장되었어요.');load()}}
 async function addTeam(e){e.preventDefault();const{error}=await db.from('teams').insert({name:teamName,parent_team_id:parentTeam||null});if(error)N(error.message);else{TN('');ParentTeam('');load()}}
 async function setTeamParent(id,parentId){if(id===parentId){N('자기 자신을 상위 팀으로 지정할 수 없습니다.');return}let cursor=teams.find(t=>t.id===parentId),seen=new Set([id]);while(cursor){if(seen.has(cursor.id)){N('조직도 순환 구조는 허용되지 않습니다.');return}seen.add(cursor.id);cursor=teams.find(t=>t.id===cursor.parent_team_id)}const{error}=await db.from('teams').update({parent_team_id:parentId||null}).eq('id',id);if(error)N('조직도 변경 실패: '+error.message);else{N('조직도를 업데이트했습니다.');load()}}
 function renderTeamTree(parentId=null,depth=0){return teams.filter(t=>(t.parent_team_id||null)===parentId).map(t=>{const descendants=new Set([t.id]);let changed=true;while(changed){changed=false;for(const child of teams){if(child.parent_team_id&&descendants.has(child.parent_team_id)&&!descendants.has(child.id)){descendants.add(child.id);changed=true;}}}const direct=members.filter(m=>m.team_id===t.id&&m.status==='approved').length,total=members.filter(m=>descendants.has(m.team_id)&&m.status==='approved').length;return <div className="org-node" key={t.id} style={{marginLeft:depth*22}}><div className="org-node-card"><Network size={16}/><b>{t.name}</b><span>직속 {direct}명 · 하위 포함 {total}명</span><label>상위 팀<select value={t.parent_team_id||''} onChange={e=>setTeamParent(t.id,e.target.value)}><option value="">최상위 팀</option>{teams.filter(x=>x.id!==t.id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>{renderTeamTree(t.id,depth+1)}</div>})}
 if(showOpener)return <div className="app-opener" aria-label="Champions OKR 시작 화면"><div className="opener-brand opener-brand-only">Champions OKR</div></div>;
 if(!db)return <div className="setup"><div className="brand"><Target/> Champions OKR</div><h1>팀의 목표를<br/>하나로 연결합니다.</h1><p>서비스 연결 설정이 필요합니다.</p><ol><li>Supabase 프로젝트 생성</li><li>supabase/schema.sql 실행</li><li>배포 환경변수 VITE_SUPABASE_URL 및 VITE_SUPABASE_PUBLISHABLE_KEY 입력</li></ol><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase 열기 ↗</a></div>;
 if(!session)return <div className="auth-wrap"><div className="auth-card"><div className="brand"><Target/> Champions OKR</div><h1>{mode==='login'?'다시 만나서 반가워요':'팀원 가입 신청'}</h1><p className="muted">팀의 목표와 성과를 한곳에서 관리하세요.</p>{mode==='signup'&&<div className="email-verification-guide"><b>이메일 인증 안내</b><p>가입 신청 후 입력한 이메일 주소로 인증 링크가 발송됩니다.</p><ol><li>받은편지함에서 인증 메일을 확인하세요.</li><li>메일의 인증 링크를 눌러 이메일 인증을 완료하세요.</li><li>메일이 보이지 않으면 스팸함도 확인해 주세요.</li></ol><small>이메일 인증을 마친 뒤 로그인할 수 있으며, 서비스 이용은 관리자 승인 후 가능합니다.</small></div>}{mode==='signup'&&<label>이름<input value={name} onChange={e=>Name(e.target.value)} placeholder="이름"/></label>}<label>이메일<input type="email" value={email} onChange={e=>E(e.target.value)} placeholder="name@company.com"/></label><label>비밀번호<input type="password" value={password} onChange={e=>W(e.target.value)} placeholder="8자 이상"/></label><button className="primary wide" disabled={busy} onClick={auth}>{busy?'처리 중...':mode==='login'?'로그인':'가입 신청'}</button><button className="text-btn" onClick={()=>Mode(mode==='login'?'signup':'login')}>{mode==='login'?'처음이신가요? 가입 신청':'로그인으로 돌아가기'}</button>{notice&&<p className="notice">{notice}</p>}</div></div>;
 if(busy&&!profile)return <div className="center">불러오는 중...</div>;
 if(!profile||profile.status!=='approved')return <div className="auth-wrap"><div className="auth-card"><div className="brand"><ShieldCheck/> 가입 승인 대기</div><h1>관리자 승인을 기다리고 있습니다.</h1><p className="muted">가입 신청은 접수됐습니다. 승인 후 서비스를 이용할 수 있습니다.</p>{notice&&<p className="notice">확인 정보: {notice}</p>}<p className="muted">계정 상태: {profile?profile.status:'회원 정보 조회 실패'}</p><button className="secondary wide" onClick={()=>db.auth.signOut()}>로그아웃</button></div></div>;
 return <div className="app"><aside className={mobile?'sidebar open':'sidebar'}><div className="brand"><Target/> Champions OKR</div><div className="workspace">● {profile.teams?.name||'전체 조직'}</div><nav><button className={page==='home'?'active':''} onClick={()=>{Page('home');Mobile(false)}}><LayoutDashboard/> 홈</button><button className={page==='okr'?'active':''} onClick={()=>{Page('okr');Selected(null);Mobile(false)}}><Target/> 목표</button><button className={page==='weekly'?'active':''} onClick={()=>{Page('weekly');Selected(null);Mobile(false)}}><TrendingUp/> 리포트</button>{admin&&<button className={['settings','members','history'].includes(page)?'active':''} onClick={()=>{Page('members');Mobile(false)}}><Settings/> 관리</button>}</nav><div className="side-bottom"><b>{profile.full_name||profile.email}</b><small>{profile.role_label|| (admin?'관리자':'팀원')}</small><button className="logout" onClick={()=>db.auth.signOut()}><LogOut/> 로그아웃</button></div></aside><main><header className={'app-header page-'+page}><button className="mobile-menu" onClick={()=>Mobile(!mobile)}><Menu/></button><div><span className="eyebrow">팀 성과</span><h2>{({home:'홈',okr:'목표',history:'관리',weekly:'리포트',members:'관리',settings:'관리'})[page]}</h2></div><button className={`refresh-control ${refreshState}`} onClick={load} disabled={busy} aria-label={refreshState==='loading'?'새로고침 중':refreshState==='success'?'업데이트 완료':refreshState==='error'?'새로고침 실패':'최신 데이터 새로고침'} title={refreshState==='loading'?'새로고침 중...':refreshState==='success'?`업데이트 완료 · ${lastRefreshed?lastRefreshed.toLocaleTimeString('ko-KR'):''}`:refreshState==='error'?'새로고침 실패':'최신 데이터 새로고침'}><RefreshCw size={18}/></button></header><section className="content">{notice&&refreshState!=='success'&&<div className="notice-bar">{notice}<button onClick={()=>N('')}><X size={16}/></button></div>}{celebration&&<div className="celebration-pop" role="status">✨ 미션 클리어!</div>}
 {page==='home'&&<><div className="welcome welcome-compact"><div><h1>안녕하세요, {profile.full_name||'팀원'}님 👋</h1></div><button type="button" className="refresh-control" onClick={load} disabled={busy} aria-label="새로고침"><RefreshCw size={18}/></button></div>
<section className="home-checkin"><div className="home-section-head"><h3>핵심 결과 체크인</h3><div className="home-filter-controls"><select aria-label="핵심 결과 필터" value={homeKRFilter} onChange={e=>setHomeKRFilter(e.target.value)}><option value="mine">내 담당</option><option value="all">전체</option><option value="shared">지점 공통</option>{visible.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select><input aria-label="이름 또는 목표 검색" value={homeKRQuery} onChange={e=>setHomeKRQuery(e.target.value)} placeholder="이름 또는 목표 검색"/></div></div>
{filteredHomeKRs.map(k=>{const label=krProgressLabel(k,k.objective),owner=members.find(m=>m.id===k.owner_id)?.full_name||'담당자 미지정',last=checkinHistory.filter(row=>row.key_result_id===k.id).at(-1),saved=krSavedFlash[k.id];return <article className={'home-kr-row '+(saved?'is-flashing':'')} key={k.id}><div className="home-kr-info"><div className="home-kr-title-line"><b>{k.title}</b><strong className={krStatusClass(k,k.objective)}>{label}</strong></div>{krIsBeforeStart(k,k.objective)&&<em className="start-count-badge">시작 전 · D-{krDaysUntilStart(k,k.objective)}</em>}{krIsBeforeStart(k,k.objective)&&!krHasCheckin(k)&&k.current_value!==null&&k.current_value!==undefined&&<em className="prestart-badge">사전 기준</em>}<small>{k.objective.title} · {owner} {isCommonKR(k)&&<em className="common-badge">공통</em>}</small><span>{last?'마지막 체크인: '+new Date(last.created_at).toLocaleString('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'기록 없음'}</span></div><div className="home-kr-actions"><label className="home-current-value"><span>현재값</span><input type="number" min="0" value={quickKRValues[k.id]??String(k.current_value??0)} step="any" inputMode="decimal" onChange={e=>setQuickKRValues(v=>({...v,[k.id]:e.target.value}))}/></label><button type="button" className={'primary home-save '+(String(quickKRValues[k.id]??k.current_value??0)!==String(k.current_value??0)?'has-changes':'')} disabled={String(quickKRValues[k.id]??k.current_value??0)===String(k.current_value??0)||!(admin||k.owner_id===session?.user?.id||k.objective.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(k.objective.team_id)))} onClick={async()=>{const ok=await updateKR(k,quickKRValues[k.id]??String(k.current_value??0),k.objective);if(ok)setQuickKRValues(v=>{const n={...v};delete n[k.id];return n})}}>저장</button></div><div className="home-confidence"><span>달성 예상</span><button type="button" className="confidence-help" aria-label="달성 예상 도움말" aria-pressed={!!homeConfidenceHelp[k.id]} onClick={()=>HomeConfidenceHelp(v=>({...v,[k.id]:!v[k.id]}))}>?</button>{homeConfidenceHelp[k.id]&&<small className="confidence-tooltip">이번 분기 안에 목표를 채울 자신감이에요. 다시 누르면 해제돼요.</small>}{[['high','상'],['medium','중'],['low','하']].map(([v,label])=><button type="button" key={v} className={'confidence-choice '+(k.confidence===v?'selected '+v:'')} aria-label={'달성 예상 '+label} aria-pressed={k.confidence===v} disabled={!(admin||k.owner_id===session?.user?.id||k.objective.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(k.objective.team_id)))} onClick={()=>updateKRConfidence(k,k.confidence===v?null:v,k.objective)}>{k.confidence===v?'✓ ':''}{label}</button>)}</div>{saved&&<div className="home-save-flash" role="status">{saved.message}</div>}</article>})}
{!filteredHomeKRs.length&&<div className="home-empty">조건에 맞는 핵심 결과가 없어요. 필터를 초기화해 보세요. <button type="button" onClick={()=>{setHomeKRFilter('mine');setHomeKRQuery('')}}>초기화</button></div>}</section>
<section className="home-initiatives"><div className="home-section-head"><h3>{homeInitiativeFilter==='all'?'전체 실행 과제':homeInitiativeFilter==='uncompleted'?'미완료 실행 과제':'내 실행 과제'}</h3><div className="home-filter-controls">{[['mine','내 할 일'],['uncompleted','미완료'],['all','전체']].map(([v,label])=><button type="button" key={v} className={homeInitiativeFilter===v?'active':''} onClick={()=>HomeInitiativeFilter(v)}>{label}</button>)}</div></div><div className="home-initiative-list">{pendingHomeInitiatives.map(i=>{const due=initiativeDue(i);return <article className="home-initiative-row" key={i.id}><button type="button" className="initiative-check" disabled={!!initiativeBusy[i.id]||!canUpdateInitiative(i,i.objective)} aria-label="실행 과제 완료" onClick={()=>changeInitiativeFromHome(i,'completed')}></button><div className="home-initiative-copy"><b>{i.title}</b><small>{members.find(m=>m.id===i.assigned_to)?.full_name||'담당자 미지정'} · {i.key_result_title}</small></div><span className="initiative-due">{due.label}</span></article>})}{!pendingHomeInitiatives.length&&<p className="dashboard-empty">조건에 맞는 실행 과제가 없습니다.</p>}</div>{completedHomeInitiatives.length>0&&<details className="home-completed-initiatives"><summary>완료된 과제 {completedHomeInitiatives.length}개 보기</summary>{completedHomeInitiatives.map(i=><div className="home-initiative-row completed" key={i.id}><span className="initiative-check done">✓</span><div className="home-initiative-copy"><b>{i.title}</b><small>{i.key_result_title}</small></div></div>)}</details>}</section>
<section className="team-spotlight"><div className="home-section-head"><h3>달성 코앞! 🔥</h3><span>{nearGoalKRs.length}개</span></div>{nearGoalKRs.length?nearGoalKRs.map(k=>{const reactions=type=>spotlightReactions.filter(r=>r.key_result_id===k.id&&r.reaction===type),names=type=>[...new Set(reactions(type).map(r=>members.find(m=>m.id===r.user_id)?.full_name).filter(Boolean))],myClap=reactions('clap').some(r=>r.user_id===session?.user?.id),myFire=reactions('fire').some(r=>r.user_id===session?.user?.id);return <div className="spotlight-row" key={k.id}><div><b>{k.title} {k.owner_id===session?.user?.id&&<small className="mine-badge">내 KR</small>}</b><small>{k.objective.title} · {members.find(m=>m.id===k.owner_id)?.full_name||'담당자 미지정'}</small></div><strong>{Math.round(krProgress(k))}%</strong><div className="spotlight-reactions"><div><button type="button" className={myClap?'reacted':''} aria-label={myClap?'응원 취소':'👏 응원 보내기'} aria-pressed={myClap} onClick={()=>toggleSpotlightReaction(k.id,'clap')}>👏 {reactions('clap').length}</button><small>{names('clap').length?names('clap').length===1?names('clap')[0]:names('clap')[0]+' 외 '+(names('clap').length-1)+'명':''}</small></div><div><button type="button" className={myFire?'reacted':''} aria-label={myFire?'응원 취소':'🔥 응원 보내기'} aria-pressed={myFire} onClick={()=>toggleSpotlightReaction(k.id,'fire')}>🔥 {reactions('fire').length}</button><small>{names('fire').length?names('fire').length===1?names('fire')[0]:names('fire')[0]+' 외 '+(names('fire').length-1)+'명':''}</small></div></div></div>}):<p className="dashboard-empty">현재 80% 이상 진행 중인 항목이 없습니다.</p>}</section>
{weeklyGrowthKRs.length>0&&<section className="weekly-growth-spotlight"><div className="home-section-head"><h3>이번 주 성장폭 TOP 3</h3></div>{weeklyGrowthKRs.map((k,i)=><div className="weekly-growth-row" key={k.id}><div><b>{['🥇','🥈','🥉'][i]} {members.find(m=>m.id===k.owner_id)?.full_name||'담당자 미지정'}</b><small>{k.title}</small></div><div className="weekly-growth-meta"><strong>+{k.growth}%</strong>{k.streak>0&&<small>🔥 {k.streak}주 연속</small>}</div></div>)}</section>}
<details className="home-summary" open={homeSummaryOpen} onToggle={e=>HomeSummaryOpen(e.currentTarget.open)}><summary>챔피언 팀 평균 달성률 및 목표 현황</summary><div className="home-summary-inner"><div className="home-average"><div><span>챔피언 팀 평균 달성률 · {championObjectives.length}개 목표</span><strong>{dashboardAverage===null?'—':dashboardAverage+'%'}</strong></div><i><em style={{width:(dashboardAverage||0)+'%'}}/></i></div><div className="home-objectives">{[...championObjectives,...voiceObjectives].map(o=>{const pct=progress(o);return <button key={o.id} className={'home-objective '+(o.teams?.name==='보이스'?'voice-objective':'')} onClick={()=>{Selected(o);Page('okr')}}><span>{o.title}</span><small className="home-team-badge">{o.teams?.name||'개인'}</small><b>{pct===null?'—':pct+'%'}</b><i><em style={{width:(pct||0)+'%'}}/></i></button>})}</div></div></details>
<details className="home-more"><summary>전체 현황 더보기 · 주의 {coachingItems.filter(x=>x.level==='danger'||x.level==='warning').length}건 · 완료 목표 {history.length}건</summary><div className="home-more-grid"><div><h4>주의 항목</h4>{coachingItems.filter(x=>x.level==='danger'||x.level==='warning').map((x,i)=><p key={x.objectiveId+'-'+i}>{x.level==='danger'?'위험':'주의'} · {x.krTitle} · {x.progress}%</p>)}{!coachingItems.some(x=>x.level==='danger'||x.level==='warning')&&<p>지금 주의가 필요한 항목이 없어요. 잘 돌아가고 있어요! 👍</p>}</div><div><h4>팀별 비교</h4>{(admin?teams.filter(t=>visible.some(o=>o.team_id===t.id)):teams.filter(t=>visibleTeamIds.has(t.id))).map(team=>{const rows=scoped.filter(o=>o.team_id===team.id),rates=rows.map(progress).filter(v=>v!==null),pct=rates.length?Math.round(rates.reduce((sum,v)=>sum+v,0)/rates.length):null;return <p key={team.id}>{team.name} · {pct===null?'—':pct+'%'}</p>})}</div></div></details>
</>}{page==='okr'&&<><div className="welcome"><div><p>목표를 정하고 측정 가능한 핵심 결과로 실행을 관리하세요.</p></div>{selected?canManageKR(null)&&<button type="button" className="primary" onClick={()=>KRModal(true)}><PlusCircle size={17}/> 핵심 결과 추가</button>:<button className="primary" onClick={()=>{ObjectiveTeam(profile.team_id||'');window.history.pushState({okrPage:pageRef.current,okrModal:'objective'},'',window.location.href);Modal(true)}}><Plus size={17}/> 지점 목표 추가</button>}</div>{selected?<><div className="detail"><div className="detail-toolbar"><button className="back" onClick={()=>Selected(null)}>← 전체 목표</button>{canManageObjective(selected)&&<div className="detail-actions"><button className="edit-action" onClick={()=>openObjectiveEdit(selected)}><Pencil/>목표 수정</button>{(admin||selected.owner_id===session.user.id)&&<><button className="delete-action" onClick={()=>deleteObjective(selected)}><Trash2/>목표 삭제</button><button className="history-move-btn" onClick={()=>setObjectiveStatus(selected,selected.objective_status==='completed'?'active':'completed')}><CheckCircle2/>{selected.objective_status==='completed'?'진행 중으로 복원':'목표 완료 · 히스토리 이동'}</button></>}</div>}</div><div className="detail-head"><div><span className="pill">{selected.period}</span><h2>{selected.title}</h2><p>{selected.description}</p><small className="objective-team-count">목표 소속팀 기준 승인 인원 · {objectiveHeadcount(selected)}명</small></div><b className="big-progress">{progress(selected)===null?'—':progress(selected)+'%'}</b></div><div className="progress"><i style={{width:(progress(selected)||0)+'%'}}/></div><div className="section-head"><div><h3>핵심 결과</h3><p>핵심 결과는 달성할 결과 숫자, 실행 과제는 그 숫자를 만들 행동입니다.</p></div>{admin&&<button type="button" className={initiativeMissingOnly?'small-btn active-filter':'small-btn'} onClick={()=>InitiativeMissingOnly(v=>!v)}>{initiativeMissingOnly?'전체 KR 보기':'실행 과제가 없는 핵심 결과만 보기'}</button>}</div><div className="kr-filter-chips"><button className={krDetailFilter==='all'?'active':''} onClick={()=>KRDetailFilter('all')}>전체</button><button className={krDetailFilter==='mine'?'active':''} onClick={()=>KRDetailFilter('mine')}>내 담당</button><button className={krDetailFilter==='shared'?'active':''} onClick={()=>KRDetailFilter('shared')}>지점 공통</button><button className={krDetailFilter==='assignee'?'active':''} onClick={()=>KRDetailFilter('assignee')}>담당자별 ▾</button>{krDetailFilter==='assignee'&&<select aria-label="담당자 선택" value={krDetailAssignee} onChange={e=>KRDetailAssignee(e.target.value)}><option value="">전체 담당자</option>{members.filter(m=>m.status==='approved').map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}</option>)}</select>}<select aria-label="핵심 결과 정렬" value={krDetailSort} onChange={e=>KRDetailSort(e.target.value)}><option value="low">달성률 낮은 순</option><option value="high">달성률 높은 순</option><option value="name">이름순</option></select></div><div className="kr-list">{(selected.key_results||[]).filter(k=>(krDetailFilter!=='mine'||k.owner_id===session.user.id)&&(krDetailFilter!=='shared'||isCommonKR(k))&&(krDetailFilter!=='assignee'||!krDetailAssignee||k.owner_id===krDetailAssignee)).filter(k=>!admin||!initiativeMissingOnly||!(k.initiatives||[]).length).sort((a,b)=>krDetailSort==='name'?a.title.localeCompare(b.title):krDetailSort==='high'?krProgress(b)-krProgress(a):krProgress(a)-krProgress(b)).map(k=><div className="kr" key={k.id}>
  <div className="kr-main">
    <div className="kr-title-row">
      <div>
        <span className="kr-type-label">핵심 결과</span>
        <b>{k.title}</b><small className="kr-owner-label">{isCommonKR(k)?'공통 · ':'담당자 · '}{members.find(m=>m.id===k.owner_id)?.full_name||'미지정'}</small>
      </div>
      <div className="kr-result">
        {k.display_average ? (
          <>
            <strong>평균 {averageValue(k.current_value,objectiveHeadcount(selected)) ?? '—'}{averageValue(k.current_value,objectiveHeadcount(selected))===null?'':k.unit}</strong>
            <span>목표 {averageValue(k.target_value,objectiveHeadcount(selected)) ?? '—'}{averageValue(k.target_value,objectiveHeadcount(selected))===null?'':k.unit}</span>
          </>
        ) : (
          <>
            <strong>{k.current_value}{k.unit}</strong>
            <span>/ {k.target_value}{k.unit}</span>
          </>
        )}
      </div>
    </div>
    <details className="kr-more-menu"><summary aria-label="핵심 결과 메뉴">⋯</summary><div>{admin&&<button type="button" onClick={()=>openRewardEditor(k)}>보상 설정</button>}{canManageKR(k)&&<><button type="button" onClick={()=>openKREdit(k)}>핵심 결과 수정</button><button type="button" onClick={()=>openKREdit(k)}>현재 실적 직접 수정</button></>}{canManageKR(k)&&<button type="button" className="danger-text" onClick={()=>deleteKR(k)}>핵심 결과 삭제</button>}<div className="kr-menu-period"><span>기간 설정</span><DateRangePicker start={k.start_date||''} end={k.end_date||''} onChange={(a,b)=>{updateKRPeriod(k,'start_date',a);updateKRPeriod(k,'end_date',b)}}/></div></div></details>
        <div className="kr-progress-wrap">
      <div className="kr-progress-head"><span>달성률</span><strong>{krProgressLabel(k,selected)}</strong>{krIsBeforeStart(k,selected)&&!krHasCheckin(k)&&k.current_value!==null&&k.current_value!==undefined&&<em className="prestart-badge">사전 기준</em>}</div>
      <div className={'kr-progress '+krStatusClass(k,selected)}><i style={{width:krProgress(k)+'%'}}/></div>
    </div>
  </div>
  <details className="kr-details" open={openKrDetail===k.id} onToggle={e=>{if(e.currentTarget.open)OpenKrDetail(k.id);else if(openKrDetail===k.id)OpenKrDetail(null)}}>
    <summary><span>세부 실행 과제 보기</span><small className="initiative-summary-badge">실행 과제 {(k.initiatives||[]).filter(i=>i.status==='completed').length}/{(k.initiatives||[]).length} 완료</small></summary>
    <div className="kr-details-body">
      <section className="initiative-section">
        <div className="initiative-head"><div><b>실행 과제 체크리스트</b></div></div>
        <form className="initiative-quick-form" onSubmit={e=>addQuickInitiative(e,k)}><input id={'initiative-quick-'+k.id} aria-label="실행할 행동" value={quickInitiativeTitle[k.id]||''} onChange={e=>QuickInitiativeTitle(v=>({...v,[k.id]:e.target.value}))} placeholder="무엇을 해볼까요? (예: 주 2회 롤플레잉)"/><button className="primary" type="submit" disabled={quickInitiativeSaving}>{quickInitiativeSaving?'저장 중…':'추가'}</button><details className="quick-initiative-options"><summary>담당자 · 마감일</summary><select aria-label="실행 과제 담당자" value={quickInitiativeAssignee[k.id]??k.owner_id??''} onChange={e=>QuickInitiativeAssignee(v=>({...v,[k.id]:e.target.value}))}><option value="">담당자 미지정</option>{members.filter(m=>m.status==='approved').map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}</option>)}</select><input aria-label="마감일" type="date" value={quickInitiativeDue[k.id]||''} onChange={e=>QuickInitiativeDue(v=>({...v,[k.id]:e.target.value}))}/></details></form>
        {(k.initiatives||[]).map(i=>{const due=initiativeDue(i);return <article className={'initiative-item '+(i.status==='completed'?'is-completed':'')} key={i.id}>
          <button type="button" className={'initiative-check '+(i.status==='completed'?'done':'')} disabled={!!initiativeBusy[i.id]||!canUpdateInitiative(i,selected)} aria-label={i.status==='completed'?'완료 취소':'완료 처리'} onClick={()=>updateInitiativeStatus(k.id,i,i.status==='completed'?'planned':'completed')}>{i.status==='completed'?'✓':''}</button>
          <div className="initiative-main"><button type="button" className="initiative-title-button" onClick={()=>openInitiative(k,i)} disabled={!canUpdateInitiative(i,selected)}>{i.title}</button><div className="initiative-meta"><span><UserRound size={13}/>{members.find(m=>m.id===i.assigned_to)?.full_name||'담당자 미지정'}</span><span className={'initiative-due '+(due.rank===0?'late':'')}><CalendarDays size={13}/>{due.label}</span></div></div>
          <div className="initiative-actions"><button type="button" className={'initiative-status status-cycle '+(i.status||'planned')} onClick={()=>updateInitiativeStatus(k.id,i,i.status==='planned'?'in_progress':i.status==='in_progress'?'completed':'planned')} disabled={!!initiativeBusy[i.id]||!canUpdateInitiative(i,selected)}>{({planned:'예정',in_progress:'진행중',completed:'완료',on_hold:'보류'})[i.status]||'예정'}</button><button type="button" className="edit-action icon-action" aria-label="실행 과제 수정" title="수정" onClick={()=>openInitiative(k,i)} disabled={!canUpdateInitiative(i,selected)}><Pencil size={15}/></button><button type="button" className="delete-action icon-action" aria-label="실행 과제 삭제" title="삭제" onClick={()=>deleteInitiative(k,i)} disabled={!!initiativeBusy[i.id]||!canManageObjective(selected)}><Trash2 size={15}/></button></div>
        </article>})}
        {!(k.initiatives||[]).length&&<button type="button" className="initiative-empty initiative-empty-action" onClick={()=>document.getElementById('initiative-quick-'+k.id)?.focus()}>아직 실행 과제가 없어요. 첫 행동을 적어 보세요.</button>}
      </section>
      </div></details>
</div>)}{admin&&initiativeMissingOnly&&!(selected.key_results||[]).some(k=>!(k.initiatives||[]).length)&&<Empty text="실행 과제가 없는 핵심 결과가 없습니다."/>}</div>{!selected.key_results?.length&&<Empty text="첫 번째 핵심 결과를 추가하세요."/>}{selected.key_results?.length>0&&!(selected.key_results||[]).filter(k=>(krDetailFilter!=='mine'||k.owner_id===session.user.id)&&(krDetailFilter!=='shared'||isCommonKR(k))&&(krDetailFilter!=='assignee'||!krDetailAssignee||k.owner_id===krDetailAssignee)).filter(k=>!admin||!initiativeMissingOnly||!(k.initiatives||[]).length).length&&<Empty text={krDetailFilter==='shared'?'지점 공통 핵심 결과가 없어요.':'해당하는 핵심 결과가 없습니다.'}/>}</div></>:<div className="okr-list">{['챔피언','보이스'].map(group=><section className="objective-group" key={group}><h3>{group}</h3><div className="okr-list">{visible.filter(o=>o.teams?.name===group).map(o=><ObjectiveCard key={o.id} o={o} progress={progress} lastCheckin={checkinHistory.filter(row=>(o.key_results||[]).some(k=>k.id===row.key_result_id)).at(-1)?.created_at} onClick={()=>Selected(o)}/>)}</div></section>)}{visible.filter(o=>!['챔피언','보이스'].includes(o.teams?.name)).map(o=><ObjectiveCard key={o.id} o={o} progress={progress} lastCheckin={checkinHistory.filter(row=>(o.key_results||[]).some(k=>k.id===row.key_result_id)).at(-1)?.created_at} onClick={()=>Selected(o)}/>)}{!visible.length&&<Empty text="아직 등록된 목표가 없습니다."/>}</div>}</>}
 {page==='history'&&admin&&<><div className="admin-subnav"><button onClick={()=>Page('members')}>팀원 승인</button><button className="active" onClick={()=>Page('history')}>완료 목표</button><button onClick={()=>Page('settings')}>조직 설정</button></div><div className="welcome"><div><p>완료 처리한 목표는 이곳에 보관됩니다. 필요하면 다시 진행 중으로 복원할 수 있습니다.</p></div></div><div className="okr-list">{history.map(o=><ObjectiveCard key={o.id} o={o} progress={progress} lastCheckin={checkinHistory.filter(row=>(o.key_results||[]).some(k=>k.id===row.key_result_id)).at(-1)?.created_at} onClick={()=>{Selected(o);Page('okr')}}/>)}{!history.length&&<Empty text="완료된 목표가 없습니다."/>}</div></>}

 {page==='weekly'&&<><div className="welcome"><div><p>{reportTab==='okr'?'팀 전체 핵심 결과와 이번 주 체크인 흐름을 한눈에 봅니다.':`${monthRange} · ${profile.teams?.name||'전체 조직'} · 마지막 업무일지를 기준으로 월간 목표를 분석합니다.`}</p></div>{reportTab==='daily'&&<button type="button" className="secondary" onClick={()=>{EditingPerformanceId(null);RawDailyReport("");DailyAiReport(null);DailyAiResult(null);DailyAiError("");DailyReportModal(true)}}><Upload size={16}/> 업무일지 업로드</button>}</div><div className="report-tabs"><button className={reportTab==='okr'?'active':''} onClick={()=>ReportTab('okr')}>OKR 현황</button><button className={reportTab==='daily'?'active':''} onClick={()=>ReportTab('daily')}>업무일지 분석</button></div>{dailyReportModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal performance-upload-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{editingPerformanceId?'업무일지 수정':'업무일지 업로드'}</h3><button type="button" onClick={()=>DailyReportModal(false)}><X/></button></div><div className="performance-panel"><div className="performance-panel-head"><div><span className="coach-eyebrow">업무일지 입력</span><h3>업무일지 입력</h3><p>{editingPerformanceId?'기존 업무일지 내용을 수정하고 저장하세요.':'업무일지 원문을 붙여넣으면 실적 데이터로 등록됩니다.'}</p></div></div><form className="performance-form" onSubmit={saveDailyReport}><label className="performance-codes"><span>업무일지 원문</span><textarea value={rawDailyReport} onChange={e=>{RawDailyReport(e.target.value);DailyAiReport(null);DailyAiResult(null);DailyAiError('')}} placeholder="업무일지 원문을 여기에 붙여넣으세요." rows="12"/></label>{dailyAiReport&&<div className="ai-report-editor">
 <b>인식 결과 확인 및 수정</b>
 <div className="ai-report-grid">
  <label>보고일<input type="date" value={dailyAiReport.report_date||''} onChange={e=>updateDailyAiField('report_date',e.target.value)}/></label>
  <label>이름<input value={dailyAiReport.member_name||''} onChange={e=>updateDailyAiField('member_name',e.target.value)}/></label>
  <label>지역<input value={dailyAiReport.location||''} onChange={e=>updateDailyAiField('location',e.target.value)}/></label>
  <label>월간 실적<input type="number" value={dailyAiReport.monthly_actual??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('monthly_actual',e.target.value)}/></label>
  <label>월간 목표<input type="number" value={dailyAiReport.monthly_target??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('monthly_target',e.target.value)}/></label>
  <label>주간 실적<input type="number" value={dailyAiReport.weekly_actual??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('weekly_actual',e.target.value)}/></label>
  <label>주간 목표<input type="number" value={dailyAiReport.weekly_target??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('weekly_target',e.target.value)}/></label>
  <label>세일즈<input type="number" min="0" value={dailyAiReport.sales??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('sales',e.target.value)}/></label>
  <label>필드시간<input type="number" min="0" value={dailyAiReport.field_hours??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('field_hours',e.target.value)}/></label>
  <label>개발액<input type="number" min="0" value={dailyAiReport.development_amount??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('development_amount',e.target.value)}/></label>
  <label>컨택<input type="number" min="0" value={dailyAiReport.contacts??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('contacts',e.target.value)}/></label>
  <label>클로즈<input type="number" min="0" value={dailyAiReport.closes??''} step="any" inputMode="decimal" onChange={e=>updateDailyAiField('closes',e.target.value)}/></label>
 </div>
 <label className="ai-report-long">잘된 점<textarea rows="3" value={dailyAiReport.good_point||''} onChange={e=>updateDailyAiField('good_point',e.target.value)}/></label>
 <label className="ai-report-long">개선점<textarea rows="3" value={dailyAiReport.improvement_point||''} onChange={e=>updateDailyAiField('improvement_point',e.target.value)}/></label>
 <label className="ai-report-long">마지막 코드<textarea rows="4" value={Object.entries(dailyAiReport.last_codes||{}).map(([name,value])=>name+': '+value).join('\n')} onChange={e=>updateDailyAiCodes(e.target.value)} placeholder="월드비전: W1234567"/></label>
 </div>}{dailyAiResult&&dailyAiDiffFields.length>0&&<div className="ai-fallback-notice"><b>다음 항목의 인식 결과가 서로 다릅니다. 저장 전에 확인해 주세요.</b><ul>{dailyAiDiffFields.map(field=><li key={field}><strong>{dailyAiFieldLabels[field]||field}</strong><span>인식값: {String(dailyAiResult[field])}</span><span>기존 인식값: {String(dailyReportPreview[field])}</span><span>확인할 내용: 업무일지 원문과 대조해 올바른 값을 선택해 주세요.</span></li>)}</ul></div>}{dailyAiError&&<small className="ai-fallback-notice">{dailyAiError}</small>}{dailyReportPreview&&<div className="report-parse-preview"><b>자동 인식 결과</b><div><span>보고일 <strong>{dailyReportPreview.report_date}</strong></span><span>이름 <strong>{dailyReportPreview.member_name||'미인식'}</strong></span><span>지역 <strong>{dailyReportPreview.location||'미인식'}</strong></span><span>월간목표 <strong>{dailyReportPreview.monthly_actual??'-'} / {dailyReportPreview.monthly_target??'-'}</strong></span><span>주간목표 <strong>{dailyReportPreview.weekly_actual??'-'} / {dailyReportPreview.weekly_target??'-'}</strong></span><span>세일즈 <strong>{dailyReportPreview.sales}</strong></span><span>필드시간 <strong>{dailyReportPreview.field_hours??'인식 실패'}시간</strong></span><span>개발액 <strong>{dailyReportPreview.development_amount??'인식 실패'}</strong></span><span>컨택 <strong>{dailyReportPreview.contacts??'인식 실패'}회</strong></span><span>클로즈 <strong>{dailyReportPreview.closes??'인식 실패'}회</strong></span><span>마지막 코드 <strong>{Object.keys(dailyReportPreview.last_codes||{}).length}개</strong></span></div><small className={dailyReportPreview.contacts===null||dailyReportPreview.closes===null||!dailyReportPreview.member_name?'preview-error':'preview-ok'}>{dailyReportPreview.contacts===null||dailyReportPreview.closes===null||!dailyReportPreview.member_name?'인식되지 않은 항목이 있습니다. 보고서를 저장하지 말고 원문을 확인해 주세요.':'데이터가 확인되었습니다.'}</small></div>}<div className="report-form-actions"><button className="primary" disabled={!rawDailyReport.trim()||dailyAiBusy}>{dailyAiBusy?"자동 분석 및 등록 중...":editingPerformanceId?"수정 내용 저장":"업무일지 등록"}</button>{editingPerformanceId&&<button type="button" className="secondary" onClick={()=>{EditingPerformanceId(null);RawDailyReport("");N("수정을 취소했습니다.")}}>수정 취소</button>}</div></form><div className="performance-list"><b>최근 실적 데이터</b><div className="performance-list-items">{performanceReports.map(r=><div className="performance-row" key={r.id}><div className="performance-row-identity"><b>{new Date(r.report_date+'T00:00:00').toLocaleDateString('ko-KR')} · {members.find(m=>m.id===r.author_id)?.full_name||(r.author_id===session.user.id?profile?.full_name:'팀원')}</b><small>{r.location||r.campaign||'장소 미입력'}</small></div><div className="performance-row-side"><div className="performance-numbers"><span>세일즈 <b>{r.sales}</b></span><span>컨택 <b>{r.contacts??'-'}</b></span><span>클로즈 <b>{r.closes??'-'}</b></span></div>{r.author_id===session.user.id&&<div className="performance-actions"><button type="button" className="performance-edit-btn icon-action" aria-label="실적 수정" title="수정" onClick={()=>startDailyReportEdit(r)}><Pencil size={14}/></button><button type="button" className="performance-delete-btn icon-action" aria-label="실적 삭제" title="삭제" onClick={()=>deleteDailyReport(r)}><Trash2 size={14}/></button></div>}</div></div>)}</div>{!performanceReports.length&&<p className="growth-empty">저장된 실적 데이터가 없습니다.</p>}</div></div></div></div>}{selectedPerformanceReport&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal performance-upload-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>업무일지 열람</h3><button type="button" onClick={()=>SelectedPerformanceReport(null)}><X/></button></div><div className="performance-panel"><div className="report-parse-preview"><b>{new Date(selectedPerformanceReport.report_date+'T00:00:00').toLocaleDateString('ko-KR')} · {members.find(m=>m.id===selectedPerformanceReport.author_id)?.full_name||'팀원'}</b><div><span>캠페인 <strong>{selectedPerformanceReport.campaign||'-'}</strong></span><span>지역 <strong>{selectedPerformanceReport.location||'-'}</strong></span><span>월간 목표 <strong>{selectedPerformanceReport.monthly_actual??'-'} / {selectedPerformanceReport.monthly_target??'-'} ({rateFor(selectedPerformanceReport.monthly_actual,selectedPerformanceReport.monthly_target)}%)</strong></span><span>주간 목표 <strong>{selectedPerformanceReport.weekly_actual??'-'} / {selectedPerformanceReport.weekly_target??'-'} ({rateFor(selectedPerformanceReport.weekly_actual,selectedPerformanceReport.weekly_target)}%)</strong></span><span>세일즈 <strong>{selectedPerformanceReport.sales??'-'}</strong></span><span>필드시간 <strong>{selectedPerformanceReport.field_hours??'-'}</strong></span><span>개발액 <strong>{selectedPerformanceReport.development_amount??'-'}</strong></span><span>컨택 <strong>{selectedPerformanceReport.contacts??'-'}</strong></span><span>클로즈 <strong>{selectedPerformanceReport.closes??'-'}</strong></span></div><p><b>잘된 점</b><br/>{selectedPerformanceReport.good_point||'-'}</p><p><b>개선점</b><br/>{selectedPerformanceReport.improvement_point||'-'}</p><p><b>마지막 코드</b><br/>{Object.entries(selectedPerformanceReport.last_codes||{}).map(([k,v])=>k+': '+v).join(' · ')||'-'}</p></div><div className="report-form-actions"><button type="button" className="secondary" onClick={()=>SelectedPerformanceReport(null)}>닫기</button>{selectedPerformanceReport.author_id===session.user.id&&<button type="button" className="primary" onClick={()=>{const row=selectedPerformanceReport;SelectedPerformanceReport(null);startDailyReportEdit(row)}}>수정하기</button>}</div></div></div></div>}{reportTab==='okr' && (<section className="okr-report-overview"><section className="report-briefing"><h3>이번 주 30초 브리핑</h3><div className="report-briefing-lines"><p><b>👍 칭찬:</b><span>{(()=>{const rows=dashboardKRs.filter(k=>!krIsBeforeStart(k,k.objective)&&k.owner_id&&members.find(m=>m.id===k.owner_id)?.full_name&&krProgressLabel(k,k.objective)!=='—').sort((a,b)=>krProgress(b)-krProgress(a));const k=rows[0];return k?members.find(m=>m.id===k.owner_id).full_name+' · '+krProgress(k)+'%':'데이터 집계 중'})()}</span></p><p><b>🚨 챙길:</b><span>{(()=>{const rows=dashboardKRs.filter(k=>!krIsBeforeStart(k,k.objective)&&k.owner_id&&members.find(m=>m.id===k.owner_id)?.full_name&&krProgressLabel(k,k.objective)!=='—').sort((a,b)=>krProgress(a)-krProgress(b));const k=rows[0];return k?members.find(m=>m.id===k.owner_id).full_name+' · '+krProgress(k)+'%':dashboardKRs.length?'아직 시작 전 목표만 있어요':'데이터 집계 중'})()}</span></p><p><b>💬 화제:</b><span>챔피언 팀 평균 달성률 {dashboardAverage===null?'—':dashboardAverage+'%'} · 데이터 누적 중</span></p></div></section><section className="okr-report-columns"><section><h4>이번 주 미체크인</h4>{(()=>{const eligible=dashboardKRs.filter(k=>!krIsBeforeStart(k,k.objective)&&k.owner_id);const missing=[...new Set(eligible.filter(k=>!thisWeekCheckins.some(row=>row.key_result_id===k.id)).map(k=>k.owner_id))];return <>{missing.length?missing.map(id=><span className="report-person-chip" key={id}>{members.find(m=>m.id===id)?.full_name||'팀원'}</span>):eligible.length?'전원 체크인 완료! 🎉':'시작 전 목표라 미체크인 집계 대상이 없어요.'}</>})()}</section><section><h4>주의 핵심 결과 TOP 5</h4>{coachingItems.filter(x=>x.level==='danger'||x.level==='warning').slice(0,5).map((x,i)=><p key={x.objectiveId+'-'+i}>{x.krTitle} · {x.progress}%</p>)}{!coachingItems.some(x=>x.level==='danger'||x.level==='warning')&&<p>현재 주의가 필요한 핵심 결과가 없어요.</p>}</section></section><h3>담당자별 핵심 결과 현황</h3><div className="report-filters"><input aria-label="핵심 결과 검색" placeholder="이름 또는 목표 검색" value={reportSearch} onChange={e=>ReportSearch(e.target.value)}/><select aria-label="담당자 필터" value={reportOwner} onChange={e=>ReportOwner(e.target.value)}><option value="all">전체 담당자</option>{members.filter(m=>m.status==='approved').map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}</option>)}</select><select aria-label="정렬" value={reportSort} onChange={e=>ReportSort(e.target.value)}><option value="low">달성률 낮은 순</option><option value="high">달성률 높은 순</option><option value="name">핵심 결과 이름순</option><option value="owner">담당자순</option></select></div><div className="okr-report-table-wrap"><table className="okr-report-table"><thead><tr><th><button type="button" onClick={()=>ReportSort('owner')}>담당자 ↕</button></th><th>목표</th><th><button type="button" onClick={()=>ReportSort('name')}>핵심 결과 ↕</button></th><th>현재 / 목표</th><th><button type="button" onClick={()=>ReportSort(v=>v==='high'?'low':'high')}>달성률 ↕</button></th></tr></thead><tbody>{reportRows.map(k=><tr key={k.id}><td>{members.find(m=>m.id===k.owner_id)?.full_name||'담당자 미지정'}</td><td>{k.objective.title}</td><td>{k.title}</td><td>{k.current_value??'—'} / {k.target_value??'—'} {k.unit||''}</td><td><b className={krStatusClass(k,k.objective)}>{krProgressLabel(k,k.objective)}</b></td></tr>)}</tbody></table></div><div className="okr-report-mobile-list">{reportRows.map(k=><article className="okr-report-mobile-card" key={k.id}><div><p>{k.title}</p><b className={krStatusClass(k,k.objective)}>{krProgressLabel(k,k.objective)}</b></div><span>{members.find(m=>m.id===k.owner_id)?.full_name||'담당자 미지정'} · {k.objective.title} · {k.current_value??'—'}/{k.target_value??'—'} {k.unit||''}</span></article>)}</div>{!reportRows.length&&<p className="dashboard-empty">조건에 맞는 핵심 결과가 없습니다.</p>}<section className="okr-team-report"><h3>팀 전체 보기</h3>{['챔피언','보이스'].map(teamName=>{const rows=visible.filter(o=>o.teams?.name===teamName),rates=rows.map(progress).filter(v=>v!==null),pct=rates.length?Math.round(rates.reduce((sum,v)=>sum+v,0)/rates.length):null;return <div key={teamName}><b>{teamName}</b><span>{rows.length}개 목표 · {pct===null?'—':pct+'%'}<i className="team-report-progress"><em style={{width:(pct??0)+'%'}}/></i></span></div>})}</section></section>)}{reportTab==='daily'&&<><div className="weekly-report-banner"><span>GROWTH REPORT</span><h2>업무일지에서 발견한 {selectedGrowthMember?.full_name||'나'}의 성장</h2><p>선택한 팀원의 월별 업무일지를 바탕으로 강점과 긍정적인 변화, 다음 단계의 성장 포인트를 정리합니다.</p></div>{canBrowseGrowthMembers&&<div className="growth-month-filter"><label htmlFor="growth-member-select">조회 팀원</label><select id="growth-member-select" value={selectedGrowthMemberId} onChange={e=>{GrowthMemberId(e.target.value);const latest=performanceReports.filter(r=>r.author_id===e.target.value).reduce((v,r)=>r.report_date>v?r.report_date:v,'');if(latest)GrowthMonth(latest.slice(0,7));GrowthAiData(null)}}>{growthMemberOptions.map(m=><option key={m.id} value={m.id}>{m.full_name}{m.team_id?' · '+(teams.find(t=>t.id===m.team_id)?.name||'소속 팀'):''}</option>)}</select></div>}<div className="growth-month-filter"><label htmlFor="growth-month-select">조회 월</label><select id="growth-month-select" value={selectedGrowthMonth} onChange={e=>GrowthMonth(e.target.value)}>{availableGrowthMonths.map(month=><option key={month} value={month}>{month.replace('-','년 ')}월</option>)}</select><span>{monthlyPerformanceReports.length}건의 업무일지</span></div><div className="weekly-report-card weekly-performance-list"><div className="weekly-card-head"><div><h3>성장·목표 분석</h3><span>월간 업무일지 기반 · 개인 성장과 실적 흐름 통합 분석</span></div><span>{monthlyPerformanceReports.length}건</span></div>
 <section className="growth-ai-panel growth-ai-merged">
  <div className="growth-ai-content">
   {growthAiData&&<div className="daily-coach-top">
    <article className="daily-change-card"><div className="daily-coach-label">어제 → 오늘</div><h3>{growthAiData.headline||'비교할 보고일 데이터가 부족해요.'}</h3>{(()=>{const latest=goalChangeComparison.monthly.current.latest_vs_previous;return latest?.changes?.length?<div className="daily-metric-chips">{latest.changes.slice(0,5).map(item=><span key={item.metric}>{item.label} {item.previous}→{item.current}</span>)}</div>:null})()}</article>
    <article className="daily-one-action-card"><div className="daily-coach-label">내일 딱 1개</div>{growthAiData.change_one?<><h3>{growthAiData.change_one.action}</h3><p>{growthAiData.change_one.why}</p><span className="daily-quote-chip">“{growthAiData.change_one.evidence_quote}” · {growthAiData.change_one.evidence_date}</span></>:<p>실행 행동을 정할 만큼 구체적인 원문 근거가 아직 없어요.</p>}</article>
   </div>}
   {growthAiData?.target_progress&&<div className="daily-target-progress">{['monthly','weekly'].map(key=>{const item=growthAiData.target_progress[key]||{};return <span key={key}>{key==='monthly'?'월간':'주간'} {item.achievement_rate??'—'}% · 하루 {item.daily_required??'—'}건 필요</span>})}</div>}
   {growthAiError&&<div className="notice growth-ai-error"><span>{growthAiError}</span><button type="button" className="small-btn" onClick={()=>{growthAiRequestKey.current='';generateGrowthAiReport(performanceReports,selectedGrowthMonth,selectedGrowthMemberId)}} disabled={growthAiBusy}>다시 시도</button></div>}
   <div className="growth-ai-status">{growthAiBusy?'월간 업무일지 분석 중...':growthAiData?'월간 분석 완료':'월간 업무일지 데이터 확인 중'}</div>
   {growthAiData?.monthly?<><p className="growth-ai-summary">{growthAiData.monthly.summary}</p><div className="growth-ai-columns"><div><h4>발견한 성장 요소</h4><ul>{(growthAiData.monthly.growth_elements||[]).map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><h4>긍정적인 변화</h4><ul>{(growthAiData.monthly.positive_signals||[]).map((x,i)=><li key={i}>{x}</li>)}</ul></div></div><div className="growth-ai-focus"><b>다음 성장 포인트</b><p>{growthAiData.monthly.next_focus||'업무일지가 더 쌓이면 성장 방향을 제안합니다.'}</p></div></>:<p className="weekly-empty">{monthlyPerformanceReports.length?(growthAiBusy?'월간 성장 분석을 작성하고 있습니다.':'다시 시도 버튼으로 월간 분석을 생성할 수 있습니다.'):'선택한 월에 등록된 업무일지가 없습니다.'}</p>}
  </div>
 </section><div className="weekly-card-head"><div><h3>목표 분석</h3><span>기준일 {localDate(goalToday).replace(/-/g,'.')}</span></div><span>{monthlyPerformanceReports.length}건</span></div><div className="change-analysis-panel">
 <section className="change-chart-card monthly-daily-trend">
  <div className="change-card-head"><div><h4>월간 일자별 성과 흐름</h4><small>{goalChangeComparison.monthly.current.start.replace(/-/g,'.')} ~ {goalChangeComparison.monthly.current.end.replace(/-/g,'.')} · 보고일 기준</small></div><span>{goalChangeComparison.monthly.current.record_count}건</span></div>
  <div className="change-month-compare">
   <div><small>직전 월간 주기</small><b>{goalChangeComparison.monthly.previous.start.replace(/-/g,'.')} ~ {goalChangeComparison.monthly.previous.end.replace(/-/g,'.')}</b></div>
   <div><small>현재 월간 주기</small><b>{goalChangeComparison.monthly.current.start.replace(/-/g,'.')} ~ {goalChangeComparison.monthly.current.end.replace(/-/g,'.')}</b></div>
  </div>
  <div className="change-daily-chart-grid">
   {[{key:'sales',label:'세일즈',unit:'회'},{key:'contacts',label:'컨택',unit:'회'},{key:'closes',label:'클로즈',unit:'회'},{key:'field_hours',label:'필드시간',unit:'시간'},{key:'development_amount_manwon',label:'개발액',unit:'만원'}].map(metric=>{
    const dailyRows=goalChangeComparison.monthly.current.daily;
    const periodStart=dailyRows[0]?.date||goalChangeComparison.monthly.current.start;
    const periodEnd=dailyRows.at(-1)?.date||goalChangeComparison.monthly.current.end;
    const startTime=new Date(periodStart+'T00:00:00').getTime(),endTime=new Date(periodEnd+'T00:00:00').getTime();
    const dayPosition=date=>10+((new Date(date+'T00:00:00').getTime()-startTime)/Math.max(1,endTime-startTime))*260;
    const points=dailyRows.map(day=>({date:day.date,value:Number(day.metrics[metric.key]||0),x:dayPosition(day.date)}));
    const values=points.map(p=>p.value),min=Math.min(0,...values),max=Math.max(1,...values),range=max-min||1;
    const coords=points.map(p=>({...p,y:66-((p.value-min)/range)*52}));
    const polyline=coords.map(p=>p.x+','+p.y).join(' ');
    const format=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:1});
    const first=points[0],last=points[points.length-1];
    const ticks=[{date:periodStart,label:periodStart.slice(5).replace('-','.')},{date:periodEnd,label:periodEnd.slice(5).replace('-','.') }].filter((item,i,arr)=>i===0||item.date!==arr[0].date).map(item=>({day:item.label,x:dayPosition(item.date)}));
    return <div className="change-daily-chart" key={metric.key}>
     <div className="change-daily-chart-head"><b>{metric.label}</b><span>{first?format(first.value):'-'} <em>→</em> {last?format(last.value):'-'} {metric.unit}</span></div>
     {points.length>3?<svg viewBox="0 0 280 82" preserveAspectRatio="none" role="img" aria-label={metric.label+' 보고일 성과 추이'}>
      {ticks.map((tick,i)=><line key={'grid-'+i} x1={tick.x} y1="8" x2={tick.x} y2="67" stroke="#edf0f4" strokeWidth="1" strokeDasharray="2 3"/>)}
      <line x1="10" y1="67" x2="270" y2="67" stroke="#e8ebf0" strokeWidth="1"/>
      {coords.length>1&&<polyline points={polyline} fill="none" stroke="#5267d5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>}
      {coords.map((p,i)=><circle key={p.date+'-'+i} cx={p.x} cy={p.y} r="2.7" fill="#5267d5"><title>{p.date} · {format(p.value)}{metric.unit}</title></circle>)}
     </svg>:points.length>0?<div className="change-three-rows">{points.map(p=><div key={p.date}><span>{p.date.slice(5).replace('-','.')}</span><b>{format(p.value)} {metric.unit}</b></div>)}</div>:<p className="change-chart-note">표시할 업무일지가 없습니다.</p>}
     <div className="change-chart-dates">{ticks.map((p,i)=><span key={p.day+'-'+i}>{String(p.day).padStart(2,'0')}일</span>)}</div>
    </div>;
   })}
  </div>
  <p className="change-chart-note">업무일지가 작성된 날짜만 표시합니다. 보고가 없는 날짜는 0으로 계산하지 않습니다.</p>
 </section>
 <section className="change-rise-analysis">
  <div className="change-reason-heading"><h4>일자별 성과 상승 분석</h4><span>상승한 날짜의 전후 실적과 업무일지 대조</span></div>
  {growthAiData?.change_analysis?.daily_rise_analysis?.detected?
   <><p className="change-analysis-summary">{growthAiData.change_analysis.daily_rise_analysis.summary}</p>
    <div className="change-rise-list">{growthAiData.change_analysis.daily_rise_analysis.rise_events.map((item,i)=><article key={'rise-'+i}>
     <div className="change-rise-date"><b>{item.previous_date?.replace(/-/g,'.')} → {item.date?.replace(/-/g,'.')}</b><span>{(item.raised_metrics||[]).join(' · ')}</span></div>
     <p>{item.reason}</p><small>업무일지 근거 · {item.evidence}</small>
     {item.next_action&&<div className="change-rise-action"><b>성장 포인트</b><span>{item.next_action}</span></div>}
    </article>)}</div>
   </>:
   <p className="change-reason-empty">{growthAiBusy?'일자별 실적 상승 구간과 업무일지를 대조하고 있습니다.':growthAiData?.change_analysis?.daily_rise_analysis?.summary||'현재 월간 기간의 보고일별 실적에서 뚜렷한 상승 구간을 확인하지 못했습니다.'}</p>}
 </section>
 <section className="change-drop-analysis">
  <div className="change-reason-heading"><h4>일자별 성과 하락 분석</h4><span>연속된 보고일의 실적 변화와 업무일지 대조</span></div>
  {growthAiData?.change_analysis?.daily_drop_analysis?.detected?
   <><p className="change-analysis-summary">{growthAiData.change_analysis.daily_drop_analysis.summary}</p>
    <div className="change-drop-list">{growthAiData.change_analysis.daily_drop_analysis.drop_events.map((item,i)=><article key={'drop-'+i}>
     <div className="change-drop-date"><b>{item.previous_date?.replace(/-/g,'.')} → {item.date?.replace(/-/g,'.')}</b><span>{(item.dropped_metrics||[]).join(' · ')}</span></div>
     <p>{item.reason}</p><small>업무일지 근거 · {item.evidence}</small>
     {item.next_action&&<div className="change-drop-action"><b>개선 방향</b><span>{item.next_action}</span></div>}
    </article>)}</div>
   </>:
   <p className="change-reason-empty">{growthAiBusy?'일자별 실적 하락 구간과 업무일지를 대조하고 있습니다.':growthAiData?.change_analysis?.daily_drop_analysis?.summary||'현재 월간 기간의 보고일별 실적에서 뚜렷한 하락 구간을 확인하지 못했습니다.'}</p>}
 </section>
 <div className="change-reasons-grid">
  <section className="change-reason-card positive"><div className="change-reason-heading"><h4>계속 가져갈 것 1개</h4></div>
   {growthAiData?.change_analysis?.positive_reasons?.find(item=>String(item.evidence||'').trim())?<article><b>{growthAiData.change_analysis.positive_reasons.find(item=>String(item.evidence||'').trim()).factor}</b><p>{growthAiData.change_analysis.positive_reasons.find(item=>String(item.evidence||'').trim()).reason}</p><small>원문 근거 · {growthAiData.change_analysis.positive_reasons.find(item=>String(item.evidence||'').trim()).evidence}</small></article>:<p className="change-reason-empty">확인 가능한 원문 근거가 아직 부족해요.</p>}
  </section>
  <section className="change-reason-card negative"><div className="change-reason-heading"><h4>줄일 것 1개</h4></div>
   {growthAiData?.change_analysis?.negative_reasons?.find(item=>String(item.evidence||'').trim())?<article><b>{growthAiData.change_analysis.negative_reasons.find(item=>String(item.evidence||'').trim()).factor}</b><p>{growthAiData.change_analysis.negative_reasons.find(item=>String(item.evidence||'').trim()).reason}</p><small>원문 근거 · {growthAiData.change_analysis.negative_reasons.find(item=>String(item.evidence||'').trim()).evidence}</small></article>:<p className="change-reason-empty">줄일 행동을 특정할 원문 근거가 아직 부족해요.</p>}
  </section>
 </div>
 {growthAiData?.change_analysis?.summary&&<p className="change-analysis-summary">{growthAiData.change_analysis.summary}</p>}
 </div><div className="performance-log-heading"><h4>업무일지 열람 및 수정</h4><span>본인이 작성한 업무일지는 수정·삭제 가능</span></div>{monthlyPerformanceReports.map(r=><div className="performance-row" key={r.id}><div><b>{new Date(r.report_date+'T00:00:00').toLocaleDateString('ko-KR')} · {members.find(m=>m.id===r.author_id)?.full_name||'팀원'}</b><small>{r.location||r.campaign||'장소 미입력'} {r.campaign?'· '+r.campaign:''}</small></div><div className="performance-row-side"><div className="performance-numbers"><span>주간 <b>{r.weekly_actual??'-'}/{r.weekly_target??'-'} ({rateFor(r.weekly_actual,r.weekly_target)}%)</b></span><span>월간 <b>{r.monthly_actual??'-'}/{r.monthly_target??'-'} ({rateFor(r.monthly_actual,r.monthly_target)}%)</b></span></div><div className="performance-actions"><button type="button" className="performance-edit-btn" onClick={()=>SelectedPerformanceReport(r)}>열람</button>{r.author_id===session.user.id&&<><button type="button" className="performance-edit-btn icon-action" aria-label="업무일지 수정" title="수정" onClick={()=>startDailyReportEdit(r)}><Pencil size={14}/></button><button type="button" className="performance-delete-btn icon-action" aria-label="업무일지 삭제" title="삭제" onClick={()=>deleteDailyReport(r)}><Trash2 size={14}/></button></>}</div></div></div>)}{!monthlyPerformanceReports.length&&<p className="weekly-empty">선택한 월의 실적 데이터가 없습니다.</p>}</div><p className="weekly-report-note">주간·월간 목표 달성률은 가장 최근 업무일지 날짜를 기준으로 각 팀원의 해당 기간 최신 실적과 목표를 집계합니다.</p></>}</>}{page==='members'&&admin&&<><div className="admin-subnav"><button className="active" onClick={()=>Page('members')}>팀원 승인 {members.filter(m=>m.status==='pending').length>0&&<span className="pending-count">{members.filter(m=>m.status==='pending').length}</span>}</button><button onClick={()=>Page('history')}>완료 목표</button><button onClick={()=>Page('settings')}>조직 설정</button></div><div className="welcome"><div><h1>팀원 승인</h1><p>가입 신청을 승인하고 팀과 역할을 배정합니다.</p></div></div><div className="member-filters"><input value={memberQuery} onChange={e=>MemberQuery(e.target.value)} placeholder="이름 또는 이메일 검색"/><div className="member-status-chips">{[['all','전체'],['pending','대기'],['approved','승인'],['rejected','거절']].map(([v,label])=><button type="button" key={v} className={memberStatusFilter===v?'active':''} aria-pressed={memberStatusFilter===v} onClick={()=>MemberStatusFilter(v)}>{label}</button>)}</div></div><div className="member-card-list">{members.filter(m=>(memberStatusFilter==='all'||m.status===memberStatusFilter)&&(!memberQuery.trim()||[m.full_name,m.email].some(v=>String(v||'').toLowerCase().includes(memberQuery.trim().toLowerCase())))).map(m=><article className="member-card" key={m.id}><div className="member-card-head"><div><b>{m.full_name||'이름 없음'}</b><small>{m.email}</small></div><span className={'status '+m.status}>{m.status==='pending'?'승인 대기':m.status==='approved'?'승인됨':'거절됨'}</span></div><label>팀<select value={m.team_id||''} onChange={e=>memberUpdate(m.id,{team_id:e.target.value||null})}><option value="">미배정</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>직책<input defaultValue={m.role_label||''} placeholder="예: 캠페이너" onBlur={e=>e.target.value!==m.role_label&&memberUpdate(m.id,{role_label:e.target.value})}/></label><label>권한<select value={m.system_role} onChange={e=>memberUpdate(m.id,{system_role:e.target.value})}><option value="member">팀원</option><option value="team_leader">팀장</option><option value="admin">관리자</option></select></label><div className="member-card-actions">{m.status==='pending'?<><button className="approve" onClick={()=>approve(m.id,'approved')}>승인</button><button className="reject" onClick={()=>approve(m.id,'rejected')}>거절</button></>:<button className="small-btn" onClick={()=>approve(m.id,m.status==='approved'?'rejected':'approved')}>{m.status==='approved'?'접근 중지':'재승인'}</button>}</div></article>)}</div><div className="table-wrap"><table><thead><tr><th>이름 / 이메일</th><th>상태</th><th>팀</th><th>직책</th><th>권한</th><th>관리</th></tr></thead><tbody>{members.filter(m=>(memberStatusFilter==='all'||m.status===memberStatusFilter)&&(!memberQuery.trim()||[m.full_name,m.email].some(v=>String(v||'').toLowerCase().includes(memberQuery.trim().toLowerCase())))).map(m=><tr key={m.id}><td><b>{m.full_name||'이름 없음'}</b><small>{m.email}</small></td><td><span className={'status '+m.status}>{m.status==='pending'?'승인 대기':m.status==='approved'?'승인됨':'거절됨'}</span></td><td><select value={m.team_id||''} onChange={e=>memberUpdate(m.id,{team_id:e.target.value||null})}><option value="">미배정</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></td><td><input className="table-input" defaultValue={m.role_label||''} placeholder="예: 캠페이너" onBlur={e=>e.target.value!==m.role_label&&memberUpdate(m.id,{role_label:e.target.value})}/></td><td><select value={m.system_role} onChange={e=>memberUpdate(m.id,{system_role:e.target.value})}><option value="member">팀원</option><option value="team_leader">팀장</option><option value="admin">관리자</option></select></td><td>{m.status==='pending'?<div className="actions"><button className="approve" onClick={()=>approve(m.id,'approved')}>승인</button><button className="reject" onClick={()=>approve(m.id,'rejected')}>거절</button></div>:<button className="small-btn" onClick={()=>approve(m.id,m.status==='approved'?'rejected':'approved')}>{m.status==='approved'?'접근 중지':'재승인'}</button>}</td></tr>)}</tbody></table>{!members.length&&<Empty text="가입 신청자가 없습니다."/>}</div></>}
 {page==='settings'&&admin&&<><div className="welcome"><div><p>팀원 승인, 완료 목표, 조직 구성을 관리합니다.</p></div></div><div className="admin-subnav"><button onClick={()=>Page('members')}>팀원 승인</button><button onClick={()=>Page('history')}>완료 목표</button><button className="active" onClick={()=>Page('settings')}>조직 설정</button></div><div className="panel"><h3>조직도 · 상위/하위 팀 관리</h3><p className="muted">상위 팀을 지정하면 하위 팀 구조가 조직도에 표시됩니다. 관리자는 모든 팀의 지점 목표와 핵심 결과를 통합 관리할 수 있습니다.</p><div className="org-chart">{renderTeamTree()}</div><h3>팀 생성</h3><form className="inline-form" onSubmit={addTeam}><input required placeholder="새 팀 이름" value={teamName} onChange={e=>TN(e.target.value)}/><select value={parentTeam} onChange={e=>ParentTeam(e.target.value)}><option value="">최상위 팀으로 생성</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><button className="primary"><Plus size={16}/> 팀 추가</button></form><h3>역할 명칭</h3><p className="muted">각 팀원에게 직책·역할 명칭을 자유롭게 입력할 수 있습니다.</p><div className="role-tags">{[...new Set(members.map(m=>m.role_label).filter(Boolean))].map(r=><span key={r}>{r}</span>)}</div></div></>}
 </section></main>{modal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>새 지점 목표 만들기</h3><button onClick={()=>Modal(false)}><X/></button></div><form onSubmit={addObjective}><label>목표 이름<input required value={title} onChange={e=>Title(e.target.value)} placeholder="예: 1분기 팀 성과 극대화"/></label><label>목표의 의미와 기대 변화<textarea value={description} onChange={e=>Desc(e.target.value)} placeholder="이 목표를 달성하면 팀과 고객, 조직에 어떤 긍정적인 변화가 생기나요? 왜 지금 중요한 목표인가요?"/></label><label>담당 팀<select required value={objectiveTeam} onChange={e=>ObjectiveTeam(e.target.value)}><option value="">팀 선택</option>{teams.filter(t=>admin||t.id===profile.team_id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><div className="objective-guide"><div className="objective-guide-head"><b>목표 설정 가이드</b><span>좋은 지점 목표를 위한 4가지 기준</span></div><div className="objective-guide-grid"><div><b>01 방향성</b><span>팀이 어디로 나아가야 하는지 분명한가?</span></div><div><b>02 변화 중심</b><span>단순 업무가 아닌 의미 있는 변화를 표현하는가?</span></div><div><b>03 도전성</b><span>현재 수준보다 한 단계 성장하는 목표인가?</span></div><div><b>04 기간 적합성</b><span>설정한 운영 기간 안에 달성 가능한가?</span></div></div><div className="objective-guide-example"><span>작성 팁</span>목표에는 방향과 변화를 담고, 구체적인 숫자와 측정 기준은 KR에 작성하세요.</div></div><label className="range-field">운영 기간<DateRangePicker start={objectiveStart} end={objectiveEnd} onChange={(a,b)=>{ObjectiveStart(a);ObjectiveEnd(b)}}/></label><button className="primary wide"><Save size={17}/> 목표 저장</button></form></div></div>}{krModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal kr-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>새 핵심 결과 추가</h3><button type="button" onClick={()=>KRModal(false)}><X/></button></div><form onSubmit={addKR}><label>핵심 결과 이름<input required placeholder="예: 신규 후원자 30명 확보" value={krTitle} onChange={e=>KT(e.target.value)}/></label><label>측정 방향<select value={krDirection} onChange={e=>KRDirection(e.target.value)}><option value="higher">높을수록 좋음</option><option value="lower">낮을수록 좋음</option></select></label><label>수치 표시 방식<select value={krAverage} onChange={e=>KRAverage(e.target.value)}><option value="false">전체 수치 표시</option><option value="true">팀원 평균 표시</option></select></label><label>{krAverage==='true'?'전체 목표 건수':'목표값'}<input required type="number" min="0" value={target} step="any" inputMode="decimal" onChange={e=>TargetVal(e.target.value)}/></label><label>{krDirection==='lower'?'시작값 / 현재값':'현재값'}<input type="number" min="0" value={current} step="any" inputMode="decimal" onChange={e=>Current(e.target.value)}/></label><label>담당자<select value={krOwner} onChange={e=>KROwner(e.target.value)}><option value="">담당자 미지정</option>{members.filter(m=>m.status==='approved'&&(!profile.team_id||m.team_id===profile.team_id||admin)).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label>단위<input value={unit} onChange={e=>Unit(e.target.value)}/></label><label className="range-field">핵심 결과 기간<DateRangePicker start={krStart} end={krEnd} onChange={(a,b)=>{KRStart(a);KREnd(b)}}/></label><button className="primary wide"><Plus size={16}/> 핵심 결과 추가</button></form></div></div>}{rewardModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>핵심 결과 보상 설정</h3><button type="button" onClick={()=>RewardModal(false)}><X/></button></div><form onSubmit={saveKRReward}><p className="muted">대상 핵심 결과: {rewardKR?.title}</p><label>보상 이름<input value={rewardTitle} onChange={e=>RewardTitle(e.target.value)} placeholder="예: 목표 달성 인센티브"/></label><label>보상 금액 / 수량<input type="number" min="0" value={rewardValue} step="any" inputMode="decimal" onChange={e=>RewardValue(e.target.value)} placeholder="금액 또는 수량 (선택)"/></label><label>단위<input value={rewardUnit} onChange={e=>RewardUnit(e.target.value)} placeholder="원, 개, 회 등"/></label><label>보상 조건 및 설명<textarea value={rewardDescription} onChange={e=>RewardDescription(e.target.value)} placeholder="예: 핵심 결과 100% 달성 시 지급. 지급 시점과 기준을 입력하세요."/></label><button className="primary wide"><Save size={17}/> 보상 저장</button></form></div></div>}{initiativeModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal initiative-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{initiativeEdit?'실행 과제 수정':'실행 과제 추가'}</h3><button type="button" onClick={closeInitiative}><X/></button></div><form onSubmit={saveInitiative}><label>실행 과제명<input required value={initiativeTitle} onChange={e=>InitiativeTitle(e.target.value)} placeholder="예: 신규 캠페인 장소 5곳 발굴"/></label><label>상세 설명<textarea value={initiativeDescription} onChange={e=>InitiativeDescription(e.target.value)} placeholder="실행할 내용과 완료 기준을 적어주세요."/></label><label>담당자<select value={initiativeAssignee} onChange={e=>InitiativeAssignee(e.target.value)}><option value="">담당자 미지정</option>{members.filter(m=>m.status==='approved'&&(!profile.team_id||m.team_id===profile.team_id||admin)).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label className="range-field">실행 기간<DateRangePicker start={initiativeStart} end={initiativeEnd} onChange={(a,b)=>{InitiativeStart(a);InitiativeEnd(b)}}/></label><label>진행 상태<select value={initiativeStatus} onChange={e=>InitiativeStatus(e.target.value)}><option value="planned">예정</option><option value="in_progress">진행 중</option><option value="completed">완료</option><option value="on_hold">보류</option></select></label><button className="primary wide"><Save size={17}/> {initiativeEdit?'변경사항 저장':'실행 과제 등록'}</button></form></div></div>}{editType&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{editType==='objective'?'지점 목표 수정':'핵심 결과 수정'}</h3><button type="button" onClick={closeEdit}><X/></button></div><form onSubmit={saveEdit}><label>{editType==='objective'?'목표 이름':'핵심 결과 이름'}<input required value={editTitle} onChange={e=>EditTitle(e.target.value)}/></label>{editType==='objective'?<><label>목표 설명<textarea value={editDescription} onChange={e=>EditDescription(e.target.value)}/></label><label className="range-field">운영 기간<DateRangePicker start={editObjectiveStart} end={editObjectiveEnd} onChange={(a,b)=>{EditObjectiveStart(a);EditObjectiveEnd(b)}}/></label></>:<>{canManageKR(editItem)&&<><label>측정 방향<select value={editDirection} onChange={e=>EditDirection(e.target.value)}><option value="higher">높을수록 좋음</option><option value="lower">낮을수록 좋음</option></select></label>{editDirection==='lower'&&<label>시작 기준값<input type="number" min="0" required value={editBaseline} step="any" inputMode="decimal" onChange={e=>EditBaseline(e.target.value)}/></label>}<label>수치 표시 방식<select value={editAverage} onChange={e=>EditAverage(e.target.value)}><option value="false">전체 수치 표시</option><option value="true">팀원 평균 표시</option></select></label><label>{editAverage==='true'?'전체 목표 건수':'목표값'}<input type="number" min="0" required value={editTarget} step="any" inputMode="decimal" onChange={e=>EditTarget(e.target.value)}/></label><label>현재값<input type="number" min="0" required value={editCurrent} step="any" inputMode="decimal" onChange={e=>EditCurrent(e.target.value)}/></label><label>담당자<select value={editOwner} onChange={e=>EditOwner(e.target.value)}><option value="">담당자 미지정</option>{members.filter(m=>m.status==='approved'&&(!profile.team_id||m.team_id===profile.team_id||admin)).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label className="shared-kr-toggle"><input type="checkbox" checked={editShared} onChange={e=>EditShared(e.target.checked)}/> 지점 공통 핵심 결과</label><label>단위<input value={editUnit} onChange={e=>Unit(e.target.value)}/></label></>}<label className="range-field">핵심 결과 기간<DateRangePicker start={editStart} end={editEnd} onChange={(a,b)=>{EditStart(a);EditEnd(b)}}/></label></>}<button className="primary wide"><Save size={17}/> 변경사항 저장</button></form></div></div>}</div>
}
function DateRangePicker({start='',end='',onChange}){
 const [open,setOpen]=useState(false),[view,setView]=useState(()=>{const d=start?new Date(start+'T00:00:00'):new Date();return new Date(d.getFullYear(),d.getMonth(),1)});
 const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const label=v=>v?new Date(v+'T00:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'}):'선택 안 됨';
 const choose=v=>{if(!start||end||v<start)onChange(v,'');else onChange(start,v)};
 const month=offset=>{const first=new Date(view.getFullYear(),view.getMonth()+offset,1),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),pad=(first.getDay()+6)%7;return <section className="range-month" key={offset}><h4>{first.getFullYear()}년 {first.getMonth()+1}월</h4><div className="range-weekdays">{['월','화','수','목','금','토','일'].map((x,i)=><span key={x} className={i===6?'sun':''}>{x}</span>)}</div><div className="range-days">{Array.from({length:pad+count},(_,i)=>{if(i<pad)return <i key={'blank'+i}/>;const d=new Date(first.getFullYear(),first.getMonth(),i-pad+1),v=fmt(d),active=v===start||v===end,between=start&&end&&v>start&&v<end;return <button type="button" key={v} className={(active?'selected ':'')+(between?'between':'')} onClick={()=>choose(v)}>{d.getDate()}</button>})}</div></section>};
 return <div className="date-range-picker"><button type="button" className="date-range-trigger" onClick={()=>{setView(start?new Date(new Date(start+'T00:00:00').getFullYear(),new Date(start+'T00:00:00').getMonth(),1):new Date(new Date().getFullYear(),new Date().getMonth(),1));setOpen(true)}}><span className="range-trigger-values"><b>{start?label(start):'시작일 선택'}</b><span>→</span><b>{end?label(end):'종료일 선택'}</b></span><CalendarDays size={18}/></button>{open&&<div className="date-range-popover"><div className="range-popover-top"><div><strong>기간 선택</strong><small>시작일을 고른 다음 종료일을 선택하세요.</small></div></div><div className="range-selection"><div><small>시작일</small><b>{label(start)}</b></div><div><small>종료일</small><b>{label(end)}</b></div></div><div className="range-calendar-nav"><button type="button" onClick={()=>setView(d=>new Date(d.getFullYear(),d.getMonth()-1,1))}>‹ 이전 달</button><button type="button" onClick={()=>setView(d=>new Date(d.getFullYear(),d.getMonth()+1,1))}>다음 달 ›</button></div><div className="range-months">{month(0)}{month(1)}</div><div className="range-calendar-foot"><button type="button" onClick={()=>onChange('','')}>초기화</button><button type="button" onClick={()=>setOpen(false)}>완료</button></div></div>}</div>
}
function ObjectiveCard({o,progress,lastCheckin,onClick}){const p=progress(o),today=new Date();today.setHours(0,0,0,0);const start=o.start_date?new Date(o.start_date+'T00:00:00'):null;const daysBefore=start&&start>today?Math.ceil((start-today)/86400000):0;const count=(o.key_results||[]).length,owners=new Set((o.key_results||[]).map(k=>k.owner_id).filter(Boolean)).size;return <button className="objective-card" onClick={onClick}><div className="obj-top"><span className="pill">{o.period}</span>{o.objective_status==='completed'&&<span className="status approved">완료</span>}{daysBefore>0?<span className="objective-start-badge">시작 전 · D-{daysBefore}</span>:<span className="objective-start-badge">진행 중</span>}<span className="obj-team">{o.teams?.name||'개인 목표'}</span></div><h3>{o.title}</h3><p>{o.description||'목표 설명이 없습니다.'}</p><div className="obj-bottom"><div className="progress"><i style={{width:(p||0)+'%'}}/></div><b>{p===null?'—':p+'%'}</b></div><small>{o.period} · 핵심 결과 {count}개 · 담당 {owners}명</small><small>{lastCheckin?'최근 체크인 · '+new Date(lastCheckin).toLocaleString('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'최근 체크인 기록 없음'}</small></button>}
function Empty({text}){return <div className="empty"><Target size={28}/><b>{text}</b><span>목표를 등록하면 이곳에 표시됩니다.</span></div>}
createRoot(document.getElementById('root')).render(<App/>);
