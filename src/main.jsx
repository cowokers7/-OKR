import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import{createClient}from'@supabase/supabase-js';
import{Target,LayoutDashboard,Users,Settings,LogOut,Plus,ShieldCheck,RefreshCw,Menu,X,Trash2,Save,CheckCircle2,Check,Clock3,TrendingUp,Archive,Sparkles,Pencil,CalendarDays,UserRound,PlusCircle,Network,Upload,Coins,Store}from'lucide-react';
import './style.css';
import './style-v3.css';
import './style-v45.css';
import './style-v46.css';
import './style-v47.css';
import './style-v48.css';
import './style-v49.css';
import './style-v51.css';
import './style-v52.css';
import './style-v53.css';
import './style-v55.css';
import './style-v57.css';
import './style-v58.css';
import './style-v59.css';
import './style-v60.css';
import './style-v61.css';
import './style-v62.css';
import './style-v63.css';
import './style-v64.css';
import './style-v65.css';
import './style-v66.css';
import './style-v68.css';
import './style-v74.css';
import './style-v75.css';
import './style-v76.css';
import './style-v77.css';
import {calculateFieldTitles,selectRepresentativeTitle,pickNextTitle,isMonthlyCutoffTitle,titleDefById,titlesFromUnlockedIds,TITLE_DEFS} from './lib/titles';
import {AVATARS,getAvatar,assignAvatars,resolveAvatarId,loadAvatarOverrides,recordAvatarOverride,resolveEquippedAvatarId,isAvatarSelectable} from './lib/avatars';
import {computeMemberSeasonStats,computeSeasonStatsByMember,defaultSeasonStats,SEASON_EPOCH,getCurrentSeason,seasonStatsFromPublic} from './lib/season';
import {buildHomeFeed,publicFeedToHomeItems,mergeHomeFeeds} from './lib/homeFeed';
import {parseDailyReport,normalizeDailyAiReport,dailyReportHash,hasDailyReportCoreKeywords,dailyReportMissingFields,DAILY_AI_DEBOUNCE_MS} from './lib/dailyReport';
import {kstHourOf,timeGreetingOf} from './lib/characterQuotes';
import {getOpenerVariant,openerThemeColorOf,openerProgressTarget,stepOpenerProgress,OPENER_ASSET,LOBBY_THEME_COLOR} from './lib/openerV55';
import AvatarTurntable from './components/AvatarTurntable';
import AvatarPickerModal from './components/AvatarPickerModal';
import {getEffectiveMonthlyProgress,normalizeDevelopmentAmount} from './lib/monthly';
import {monthlyComparison,monthlyRewardPreview,weekDaysOf} from './lib/v62';
import {applyAutoKeyResults} from './lib/krAuto';
import {DEFAULT_POINT_SETTINGS,POINTS_EPOCH,buildMissions,getTitleRewardPoints,claimedKeysOfUser,baselineTitleIdsOfUser,balanceOfUserId,fetchPointsData,formatPoints,kstDateString,kstMonthString,daysBetween,normalizePointSettings,pointErrorMessage,pointEventKey,EMPTY_POINTS_DATA,hasAffordableItem} from './lib/points';
import MissionSheet from './components/MissionSheet';
import GoalBoard from './components/GoalBoard';
import {buildQuestBoard,findO1PersonalKr,getWeeklyPace,addDaysStr,kstQuarterOf,resolveCoreObjectives,normalizeGoalMilestones,salesCountLabel} from './lib/v45';
import {normalizeDailyBoard,isMissingV46Error,tutorialInboxStatusMap,dailyPaidDates,parseV46PreviewDate,nextTutorialKey,tutorialRemainingCount,tutorialStepOf,isDailyMissionUnseen,missionAlertCount,V47_DAILY_SEEN_KEY,V46_TUTORIAL_MISSIONS,V46_TUTORIAL_CORE_KEYS,V46_TUTORIAL_GUIDE,V49_GUIDED_LABELS,V49_STEP_CONFIRM_MS,V48_WELCOME_DISMISS_KEY,V48_ADVANCE_MS,V48_DONE_DELAY_MS,V48_WELCOME_TITLE,V48_WELCOME_SUB,V48_WELCOME_CTA,V48_WELCOME_META,V48_WELCOME_LATER,V48_REWARD_CHIP} from './lib/v46';
import NewsSheet from './components/NewsSheet';
import ShopTab from './components/ShopTab';
import TitleBookPanel from './components/TitleBookPanel';
import TitleDetailModal, { PREVIEW_TITLE_KEY } from './components/TitleDetailModal';
import AdminPointsPanel from './components/AdminPointsPanel';
import PointsModal from './components/PointsModal';
import DiamondsModal from './components/DiamondsModal';
import CharacterClosetSheet from './components/CharacterClosetSheet';
import MonthlyGoalModalView from './components/MonthlyGoalModal';
import WeeklyGoalModalView from './components/WeeklyGoalModal';
import CharacterTab from './components/CharacterTab';
import MemberProfileModal from './components/MemberProfileModal';
import DailyRewardModal from './components/DailyRewardModal';
import DiamondStorePanel from './components/DiamondStorePanel';
import RewardInboxSheet from './components/RewardInboxSheet';
import RewardRevealModal from './components/RewardRevealModal';
import TutorialOverlay from './components/TutorialOverlay';
import {IconStar as V48IconStar,IconBolt as V48IconBolt,IconArrowRight as V48IconArrowRight,IconCoinP as V48IconCoinP} from './components/V45Icons';
import RewardIcon from './components/RewardIcon';
import {calcDiamondEarnings,calcPersonalDiamondEarnings,DIAMOND_EPOCH,formatDiamonds,compactNumber as compactNumberText,loadDiamondStore,saveDiamondStore,diamondSpentOf,purchaseDiamondItem,toggleDiamondItem,equipDiamondItem,equippedDiamondsOf,grantOwnedItem,mergeDbUserCosmetics,userHasLocalCosmetics,userDiamondStore,STORE_ITEM_MAP,DIAMOND_ITEMS,DIAMOND_SLOT_LABEL,DIAMOND_ITEM_MAP,sanitizeNameplateText,withNameplateText,withNameplatePos,sanitizeNameplatePos} from './lib/diamonds';
import {fetchMyCosmetics,migrateMyCosmetics,buyCosmeticItemDb,equipCosmeticItemDb,setNameplateTextDb,setNameplatePosDb,isMissingCosmeticsError,cosmeticErrorMessage} from './lib/cosmetics';
import {buildRewardCandidates,normalizeInboxRow,pendingRewardItems,pendingRewardTotals,claimedInboxDiamonds,claimedInboxCosmeticIds,isMissingRewardInboxError,createRewardSyncRunner,fetchPendingRewardInbox,fetchRecentClaimedRewardInbox,fetchRewardInboxSummary,normalizeRewardInboxSummary} from './lib/rewardInbox';
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db=url&&key?createClient(url,key):null;
// 활성 탭 해시·세션 유지 + 경량 localStorage SWR 캐시(로그인 사용자 id 키, 비밀·토큰은 저장하지 않음)
const SWR_CACHE_PREFIX='champions-swr-v1:';
const SWR_LAST_KEY='champions-swr-v1:last';
// v64: 캐시 스키마 버전 — 이전 버전(v1) 캐시는 시작 시 즉시 삭제(타인 금액 포함 스냅샷 잔존 방지)
const SWR_CACHE_VER=2;
const ADMIN_PAGES=['members','history','settings','pointadmin'];
function pageHashOf(page){if(page==='okr')return '#okr';if(page==='shop')return '#store';if(page==='home')return '#missions';if(page==='news')return '#news';if(ADMIN_PAGES.includes(page))return '#admin';return '#character';}
function pageFromHash(hash){const h=String(hash||'').replace(/^#/,'').toLowerCase();if(h==='okr')return'okr';if(h==='shop'||h==='store')return'shop';if(h==='missions'||h==='mission')return'home';if(h==='news')return'news';if(h==='admin')return'members';return'weekly';}
function readActiveTab(){return'weekly';}
function saveActiveTab(page){try{sessionStorage.setItem('champions-active-tab',pageHashOf(page));}catch{}}
function readSwrCache(uid){try{if(!uid)return null;const raw=localStorage.getItem(SWR_CACHE_PREFIX+uid);if(!raw)return null;const c=JSON.parse(raw);if(!c||c.uid!==uid||!c.profile||c.v!==SWR_CACHE_VER)return null;return c;}catch{return null;}}
function writeSwrCache(uid,snapshot){
 if(!uid||!snapshot)return false;
 const slimPerf=list=>Array.isArray(list)?list.map(r=>({id:r.id,author_id:r.author_id,team_id:r.team_id,report_date:r.report_date,campaign:r.campaign,location:r.location,monthly_actual:r.monthly_actual,monthly_target:r.monthly_target,weekly_actual:r.weekly_actual,weekly_target:r.weekly_target,sales:r.sales,field_hours:r.field_hours,development_amount:r.development_amount,contacts:r.contacts,closes:r.closes,history_uploaded:r.history_uploaded,agreement_uploaded:r.agreement_uploaded,created_at:r.created_at,teams:r.teams})):[];
 for(const variant of [snapshot,{...snapshot,performanceReports:slimPerf(snapshot.performanceReports)},{...snapshot,performanceReports:[]}]){
  try{const payload=JSON.stringify({...variant,v:SWR_CACHE_VER,uid,savedAt:Date.now()});if(payload.length>4500000)continue;localStorage.setItem(SWR_CACHE_PREFIX+uid,payload);localStorage.setItem(SWR_LAST_KEY,uid);return true;}catch{}
 }
 try{localStorage.removeItem(SWR_CACHE_PREFIX+uid);}catch{}
 return false;
}
function clearSwrCache(){try{const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(SWR_CACHE_PREFIX))keys.push(k);}for(const k of keys)localStorage.removeItem(k);}catch{}}
function purgeOldSwrCache(){try{const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(SWR_CACHE_PREFIX)&&k!==SWR_LAST_KEY)keys.push(k);}for(const k of keys){try{const c=JSON.parse(localStorage.getItem(k)||'null');if(!c||c.v!==SWR_CACHE_VER)localStorage.removeItem(k);}catch{localStorage.removeItem(k);}}}catch{}}
function formatGrowthMemoText(value){return String(value??'').replace(/-?\d+\.\d+(?=(?:건|회|개|명|원|시간|%|p|$))/g,match=>String(Number(Number(match).toFixed(2))))}
function formatCompactPoints(value){const v=Math.max(0,Math.round(Number(value)||0));return compactNumberText(v);}
function computePlayerOvr(rows){const list=rows||[];const n=v=>Number.isFinite(Number(v))?Number(v):0;const sum=(arr,key)=>arr.reduce((a,r)=>a+n(r[key]),0);const uniqueDays=arr=>new Set(arr.map(r=>String(r.report_date||'').slice(0,10)).filter(Boolean)).size;const score=(value,max)=>value==null||!Number.isFinite(value)?null:Math.max(40,Math.min(99,Math.round(40+Math.max(0,value)/max*59)));const contacts=sum(list,'contacts'),closes=sum(list,'closes'),sales=sum(list,'sales'),hours=sum(list,'field_hours'),normalDevRows=list.filter(r=>Number(r.development_amount)<100),devSales=sum(normalDevRows,'sales'),dev=normalDevRows.reduce((a,r)=>a+n(r.development_amount),0),days=uniqueDays(list);const positive=new Set(list.filter(r=>n(r.sales)>0).map(r=>String(r.report_date||'').slice(0,10))).size,attendance=days;const stats=[hours>0?score(contacts/hours,8):null,contacts>0?score(closes/contacts,0.5):null,devSales>0?score(dev/devSales,2.5):null,attendance?Math.min(99,Math.round(40+Math.min(80,hours)/80*35+Math.min(20,days)/20*24)):null,attendance?score(positive/attendance,1):null,hours>0?score(dev/hours,10):null].filter(v=>v!==null);return stats.length?Math.round(stats.reduce((a,x)=>a+x,0)/stats.length):null}
function computePlayerStats6(rows){const list=rows||[];const n=v=>Number.isFinite(Number(v))?Number(v):0;const sum=(arr,key)=>arr.reduce((a,r)=>a+n(r[key]),0);const uniqueDays=arr=>new Set(arr.map(r=>String(r.report_date||'').slice(0,10)).filter(Boolean)).size;const score=(value,max)=>value==null||!Number.isFinite(value)?null:Math.max(40,Math.min(99,Math.round(40+Math.max(0,value)/max*59)));const contacts=sum(list,'contacts'),closes=sum(list,'closes'),sales=sum(list,'sales'),hours=sum(list,'field_hours'),normalDevRows=list.filter(r=>Number(r.development_amount)<100),devSales=sum(normalDevRows,'sales'),dev=normalDevRows.reduce((a,r)=>a+n(r.development_amount),0),days=uniqueDays(list);const positive=new Set(list.filter(r=>n(r.sales)>0).map(r=>String(r.report_date||'').slice(0,10))).size,attendance=days;return[hours>0?score(contacts/hours,8):null,contacts>0?score(closes/contacts,0.5):null,devSales>0?score(dev/devSales,2.5):null,attendance?Math.min(99,Math.round(40+Math.min(80,hours)/80*35+Math.min(20,days)/20*24)):null,attendance?score(positive/attendance,1):null,hours>0?score(dev/hours,10):null]}function playerTierLabel(v){return v==null?'':v>=90?'ACE':v>=80?'PLATINUM':v>=70?'GOLD':v>=55?'SILVER':'BRONZE'}
function titleRemainingText(title){if(!title)return '';const hint=String(title.hint||'').trim();const m=hint.match(/([\d,]+(?:\.\d+)?)\s*\/\s*([\d,]+(?:\.\d+)?)\s*(출근일|개월|만원|시간|건|명|일|곳|회)/);if(!m)return hint;const a=Number(m[1].replace(/,/g,'')),b=Number(m[2].replace(/,/g,''));const rawDiff=Math.max(0,b-a);const diff=rawDiff>0&&rawDiff<0.1?Number(rawDiff.toFixed(2)):Math.round(rawDiff*10)/10;if(diff<=0)return hint;const unit=m[3]==='출근일'?'일':m[3];return unit==='만원'?diff+'만원 남음':diff+unit+' 남음'}
function PlayerCard({member,rows,previousRows,titles=[],onOpenTitles,preferredTitle,avatarId,canPickAvatar=false,onPickAvatar}){
 const [avatarPickerOpen,setAvatarPickerOpen]=useState(false);
 const avatar=getAvatar(avatarId);
 const n=v=>Number.isFinite(Number(v))?Number(v):0;
 const sum=(list,key)=>list.reduce((a,r)=>a+n(r[key]),0);
 const uniqueDays=list=>new Set(list.map(r=>String(r.report_date||'').slice(0,10)).filter(Boolean)).size;
 const score=(value,max)=>value==null||!Number.isFinite(value)?null:Math.max(40,Math.min(99,Math.round(40+Math.max(0,value)/max*59)));
 const statsFor=list=>{
  const contacts=sum(list,'contacts'),closes=sum(list,'closes'),sales=sum(list,'sales'),hours=sum(list,'field_hours'),normalDevRows=list.filter(r=>Number(r.development_amount)<100),devSales=sum(normalDevRows,'sales'),dev=normalDevRows.reduce((a,r)=>a+n(r.development_amount),0),days=uniqueDays(list);
  const positive=new Set(list.filter(r=>n(r.sales)>0).map(r=>String(r.report_date||'').slice(0,10))).size,attendance=days;
  return [
   {name:'돌파력',value:hours>0?score(contacts/hours,8):null,detail:hours>0?'시간당 '+(contacts/hours).toFixed(1)+'명':'컨택·필드시간 기록 없음',coach:'먼저 활짝 웃고 눈을 맞추며 인사해요. 한 분이 끝나면 쉬지 말고 바로 다음 분께 말을 걸어요.'},
   {name:'마무리',value:contacts>0?score(closes/contacts,0.5):null,detail:contacts>0?'클로즈율 '+(closes/contacts*100).toFixed(1)+'%':'컨택 기록 없음',coach:'망설이면 “저도 그랬어요, 다들 그랬어요, 이렇게 하신 분도 있어요” 순서로 공감하고 가볍게 한 번 더 여쭤봐요.'},
   {name:'화력',value:devSales>0?score(dev/devSales,2.5):null,detail:devSales>0?'건당 '+Math.round(dev/devSales*10000).toLocaleString('ko-KR')+'원':'세일즈 기록 없음',coach:'핵심은 짧고 쉽게 전하고, 첫 출금과 정기 후원·소식지 안내까지 차분히 챙겨요.'},
   {name:'지구력',value:attendance?Math.min(99,Math.round(40+Math.min(80,hours)/80*35+Math.min(20,days)/20*24)):null,detail:attendance?hours.toFixed(1)+'시간 · '+days+'일':'출근 기록 없음',coach:'준비물과 목표를 미리 챙겨 제시간에 시작하고, 오늘 할 수 있는 만큼 최선을 다해요.'},
   {name:'안정감',value:attendance?score(positive/attendance,1):null,detail:attendance?'제로 방어 '+(positive/attendance*100).toFixed(0)+'%':'출근 기록 없음',coach:'거절은 내 탓이 아니에요. 어제의 나보다 한 걸음 더, 같은 페이스로 꾸준히 가요.'},
   {name:'효율성',value:hours>0?score(dev/hours,10):null,detail:hours>0?'시간당 '+Math.round(dev/hours*10000).toLocaleString('ko-KR')+'원':'개발액·필드시간 기록 없음',coach:'상권·행사장·거리마다 동선을 다르게 짜고, 빈 길과 쉬는 시간을 줄이며, 상대 말투와 속도에 맞춰 말해요.'}
  ];
 };
 const stats=statsFor(rows),prevStats=statsFor(previousRows);
 const valid=stats.filter(x=>x.value!==null),prevValid=prevStats.filter(x=>x.value!==null);
 const ovr=valid.length?Math.round(valid.reduce((a,x)=>a+x.value,0)/valid.length):null;
 const prevOvr=prevValid.length?Math.round(prevValid.reduce((a,x)=>a+x.value,0)/prevValid.length):null;
 const tier=v=>v==null?'—':v>=90?'ACE':v>=80?'PLATINUM':v>=70?'GOLD':v>=55?'SILVER':'BRONZE';
 const next=v=>v==null?null:v<55?55:v<70?70:v<80?80:v<90?90:null;
 const nextScore=next(ovr), delta=ovr!=null&&prevOvr!=null?ovr-prevOvr:null;
 const sorted=[...rows].sort((a,b)=>String(a.report_date).localeCompare(String(b.report_date)));
 const best=[...rows].sort((a,b)=>n(b.sales)-n(a.sales)||n(b.development_amount)-n(a.development_amount))[0];
 const regionMap=new Map();
 rows.forEach(r=>{const name=String(r.location||'').trim();if(!name)return;const v=regionMap.get(name)||{name,visits:0,sales:0,contacts:0};v.visits++;v.sales+=n(r.sales);v.contacts+=n(r.contacts);regionMap.set(name,v)});
 const regions=[...regionMap.values()].filter(x=>x.visits>=2).sort((a,b)=>(b.sales/b.visits)-(a.sales/a.visits)||(b.contacts/b.visits)-(a.contacts/a.visits));
 const mostVisited=[...regionMap.values()].sort((a,b)=>b.visits-a.visits)[0];
 const weekdayMap=new Map();
 rows.forEach(r=>{if(!r.report_date)return;const day=new Date(r.report_date+'T00:00:00').getDay(),v=weekdayMap.get(day)||{day,visits:0,sales:0,contacts:0,closes:0};v.visits++;v.sales+=n(r.sales);v.contacts+=n(r.contacts);v.closes+=n(r.closes);weekdayMap.set(day,v)});
 const weekdays=[...weekdayMap.values()].filter(x=>x.visits>=2).sort((a,b)=>(b.contacts?b.closes/b.contacts:0)-(a.contacts?a.closes/a.contacts:0)||b.sales/b.visits-a.sales/a.visits);
 const dayNames=['일요일','월요일','화요일','수요일','목요일','금요일','토요일'];
 const titleUnlocked=selectRepresentativeTitle(titles,preferredTitle);
 const titleNext=[...titles].filter(t=>!t.unlocked&&!(isMonthlyCutoffTitle(t)&&/^새 주기/.test(String(t.hint||'')))).sort((a,b)=>b.progress-a.progress)[0];
 const attendance=uniqueDays(rows),bestDate=best?.report_date?String(best.report_date).slice(5).replace('-','.'):null;
 const patternLocked=attendance<3;
 const fmt=v=>Number(v).toFixed(2).replace(/\.?0+$/,'');
 return <section className="player-experience">
  <article className="player-hero">
   <div className="player-card-top"><span className="player-card-kicker">CHAMPIONS · PLAYER PROFILE</span><span className={'player-tier tier-'+tier(ovr).toLowerCase()}>{tier(ovr)}</span></div>
   <div className="player-identity player-identity-avatar" style={{'--avatar-accent':avatar.accent}}>
    <div className="player-avatar-stage">
     <AvatarTurntable avatarId={avatar.id} label={(member?.full_name||'PLAYER')+' 캐릭터'} />
     <div className="player-avatar-meta">
      <span className="player-avatar-name" title={avatar.desc}><i aria-hidden="true"/>{avatar.name} · {avatar.statLabel}</span>
      {canPickAvatar&&<button type="button" className="player-avatar-pick" onClick={()=>setAvatarPickerOpen(true)} aria-haspopup="dialog" aria-label="캐릭터 변경">캐릭터</button>}
     </div>
    </div>
    <div className="player-identity-info">
     <div><h2>{member?.full_name||'PLAYER'}</h2><span className="player-title">{titleUnlocked?titleUnlocked.emoji+' '+titleUnlocked.name:'🌱 루키 플레이어'}{titleUnlocked&&titleUnlocked.streakTier&&<i className={'title-streak-chip streak-'+titleUnlocked.streakTier}>{titleUnlocked.streakLabel}</i>}</span></div>
     <div className="player-ovr"><strong>{ovr??'—'}</strong><small>OVR</small><em className={delta>0?'up':delta<0?'down':''}>{delta==null?'전월 데이터 없음':delta>0?'▲ +'+delta:delta<0?'▼ '+delta:'― 0'}</em></div>
    </div>
   </div>
   {avatarPickerOpen&&<AvatarPickerModal open={avatarPickerOpen} currentId={avatar.id} memberName={member?.full_name||''} onClose={()=>setAvatarPickerOpen(false)} maxLevelEver={1} isAdmin={false} onPick={id=>{if(onPickAvatar)onPickAvatar(id);setAvatarPickerOpen(false);}}/>}
   <div className="player-stats">{stats.map(x=><div className="player-stat" key={x.name}><div className="player-stat-top"><b>{x.name}</b><span>{x.value??'—'}</span></div><small className="player-stat-detail" title={x.detail}>{x.detail}</small><i><em style={{width:(x.value??0)+'%'}}/></i></div>)}</div>
   <div className="player-owned-titles"><div className="player-owned-titles-head"><div><b>보유 칭호 {titles.filter(t=>t.unlocked).length} / {titles.length}</b><small className="player-title-scope-count">월간 {titles.filter(t=>t.unlocked&&t.scope==='monthly').length} · 평생 {titles.filter(t=>t.unlocked&&t.scope==='lifetime').length}</small></div><button type="button" className="player-title-book-btn" onClick={onOpenTitles}>도감 보기</button></div>{(()=>{const earned=titles.filter(t=>t.unlocked).sort((a,b)=>({LEGEND:4,EPIC:3,RARE:2,NORMAL:1}[b.rarity]-{LEGEND:4,EPIC:3,RARE:2,NORMAL:1}[a.rarity])||a.name.localeCompare(b.name,'ko'));const chosen=selectRepresentativeTitle(titles,preferredTitle);const rest=earned.filter(t=>t.id!==chosen?.id).slice(0,6);const shown=[...(chosen?[chosen]:[]),...rest],remaining=Math.max(0,earned.length-shown.length);return earned.length?<div className="player-owned-title-badges">{shown.map(t=><span className={'field-title-pill '+t.tier+(t.streakTier?' has-streak streak-'+t.streakTier:'')} key={t.id}>{t.emoji} {t.name}{t.streakTier&&<i className={'title-streak-chip streak-'+t.streakTier}>{t.streakLabel}</i>}</span>)}{remaining>0&&<button type="button" className="player-title-more" onClick={onOpenTitles}>+{remaining}개 더 보기</button>}</div>:<p>아직 획득한 칭호가 없어요</p>})()}</div>
  </article>
  <div className="player-stat-coaching">{attendance<3?'출근 3일 이상 쌓이면 맞춤 코칭이 열려요':(()=>{const lowest=valid.reduce((a,b)=>a.value<=b.value?a:b);const boundary=next(lowest.value);return boundary?<>지금 가장 올리기 좋은 스탯은 <b>{lowest.name}({lowest.value}점)</b>이에요. 현재 {lowest.detail} · {lowest.coach} <b>{lowest.value}점 → {boundary}점({tier(boundary)})</b> 구간까지 한 끗 올려봐요.</>:'현재 모든 스탯이 최고 점수 구간입니다.'})()}</div>
  <div className="player-pattern-heading"><h3>🕵️ 나도 몰랐던 숨은 패턴</h3><span>이번 달 플레이 스타일</span></div>
  <div className="player-patterns">
   <article><small>🏆 이번 달 최고의 하루</small>{patternLocked?<b>🔒 출근 3일 이상 쌓이면 열려요</b>:best?<><strong>{bestDate} · {n(best.sales)}건{salesCountLabel(n(best.sales))?' · '+salesCountLabel(n(best.sales)):''}</strong><span>전환율 {n(best.contacts)>0?(n(best.closes)/n(best.contacts)*100).toFixed(1)+'%':'—'} · 개발액 {fmt(n(best.development_amount))}만원</span></>:<b>기록이 더 필요해요</b>}</article>
   <article><small>📍 찰떡 지역</small>{patternLocked?<b>🔒 출근 3일 이상 쌓이면 열려요</b>:regions[0]?<><strong>{regions[0].name}</strong><span>평균 {fmt(regions[0].sales/regions[0].visits)}건 · 컨택 {fmt(regions[0].contacts/regions[0].visits)}회</span></>:mostVisited?<><strong>{mostVisited.name}</strong><span>최다 방문 · {mostVisited.visits}회</span></>:<b>지역 기록이 필요해요</b>}</article>
   <article><small>📅 잘 풀리는 요일</small>{patternLocked?<b>🔒 출근 3일 이상 쌓이면 열려요</b>:weekdays[0]?<><strong>{dayNames[weekdays[0].day]}</strong><span>전환율 {weekdays[0].contacts>0?(weekdays[0].closes/weekdays[0].contacts*100).toFixed(1)+'%':'—'} · 평균 {fmt(weekdays[0].sales/weekdays[0].visits)}건</span></>:<b>같은 요일 기록 2회 이상 필요</b>}</article>
  </div>
  <div className="player-unlocks">
   <article><div><b>다음 티어 승급까지</b><strong>{nextScore==null?(ovr==null?'데이터 수집 중':'최고 티어 달성'):(tier(nextScore)+'까지 OVR +'+(nextScore-ovr)+'점')}</strong></div><i><em style={{width:(ovr??0)+'%'}}/></i></article>
   <article><div><b>가장 가까운 칭호 해금까지</b><strong>{titleNext?titleNext.emoji+' '+titleNext.name+' · '+titleRemainingText(titleNext):'모든 칭호 해금 완료'}</strong></div><i><em style={{width:(titleNext?.progress??100)+'%'}}/></i>{titleNext&&<small>{titleNext.hint}</small>}</article>
  </div>
 </section>;
}

// 보상 받기 성공 순간: +P 골드 숫자 둥둥 + 코인·스파클 팡 + 카드 통통 바운스 (순수 CSS, 0.9초 뒤 자동 제거)
function playRewardFx(rect, points, bounceEl){
 if(typeof document==='undefined')return;
 let reduce=false;try{reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch{}
 document.querySelectorAll('.reward-burst').forEach(el=>el.remove());
 if(reduce)return;
 const x=rect?Math.round(rect.left+rect.width/2):Math.round(window.innerWidth/2);
 const y=rect?Math.round(rect.top+rect.height/2):Math.round(window.innerHeight/2);
 if(bounceEl&&bounceEl.classList){bounceEl.classList.remove('reward-bounce');void bounceEl.offsetWidth;bounceEl.classList.add('reward-bounce');window.setTimeout(()=>{if(bounceEl&&bounceEl.classList)bounceEl.classList.remove('reward-bounce');},620);}
 const layer=document.createElement('div');layer.className='reward-burst';layer.style.left=x+'px';layer.style.top=y+'px';layer.setAttribute('aria-hidden','true');
 const amt=document.createElement('span');amt.className='reward-burst-amount';amt.textContent='+'+formatPoints(points)+'P';layer.appendChild(amt);
 const coinCount=8;
 for(let i=0;i<coinCount;i++){
  const c=document.createElement('i');c.className='reward-burst-coin';
  const ang=(Math.PI*2*i/coinCount)+(Math.random()*0.5-0.25);
  const dist=30+Math.random()*26;
  c.style.setProperty('--dx',(Math.cos(ang)*dist).toFixed(1)+'px');
  c.style.setProperty('--dy',(Math.sin(ang)*dist-6).toFixed(1)+'px');
  c.style.setProperty('--s',(5+Math.random()*5).toFixed(1)+'px');
  c.style.setProperty('--d',(i*12)+'ms');
  layer.appendChild(c);
 }
 document.body.appendChild(layer);
 window.setTimeout(()=>{if(layer.parentNode)layer.remove();},950);
}

function App(){
 const[showOpener,setShowOpener]=useState(true);
 const[openerLeaving,setOpenerLeaving]=useState(false);
 const[openerVariant]=useState(()=>getOpenerVariant(new Date(),typeof window!=='undefined'?window.location.search:''));
 const[openerImgLoaded,setOpenerImgLoaded]=useState(false);
 const[openerAuthChecked,setOpenerAuthChecked]=useState(()=>!db);
 const[session,S]=useState(null),[profile,P]=useState(null),[page,setPage]=useState(()=>typeof window==='undefined'?'home':readActiveTab()),[objectives,O]=useState([]),[members,M]=useState([]),[objectiveCounts,OC]=useState({}),[teams,T]=useState([]),[notice,N]=useState(''),[busy,B]=useState(false),[refreshState,RefreshState]=useState('idle'),[lastRefreshed,LastRefreshed]=useState(null),[email,E]=useState(''),[password,W]=useState(''),[name,Name]=useState(''),[mode,Mode]=useState('login'),[mobile,Mobile]=useState(false),[modal,Modal]=useState(false),[krModal,KRModal]=useState(false),[rewardModal,RewardModal]=useState(false),[rewardKR,RewardKR]=useState(null),[rewardTitle,RewardTitle]=useState(''),[rewardDescription,RewardDescription]=useState(''),[rewardValue,RewardValue]=useState(''),[rewardUnit,RewardUnit]=useState('원'),[selectedRaw,Selected]=useState(null),[teamName,TN]=useState(''),[parentTeam,ParentTeam]=useState(''),[roleName,RN]=useState(''),[period,Period]=useState(()=>kstQuarterOf(new Date())),[objectiveStart,ObjectiveStart]=useState(''),[objectiveEnd,ObjectiveEnd]=useState(''),[objectiveTeam,ObjectiveTeam]=useState(''),[title,Title]=useState(''),[description,Desc]=useState(''),[krTitle,KT]=useState(''),[target,TargetVal]=useState('10'),[current,Current]=useState('0'),[krOwner,KROwner]=useState(''),[editOwner,EditOwner]=useState(''),[unit,Unit]=useState('건'),[krDirection,KRDirection]=useState('higher'),[krAverage,KRAverage]=useState('false'),[krStart,KRStart]=useState(''),[krEnd,KREnd]=useState(''),[aiQuestion,AIQuestion]=useState(''),[aiAnswer,AIAnswer]=useState(''),[aiBusy,AIBusy]=useState(false);const [coachByKR,CoachByKR]=useState({}),[coachBusy,CoachBusy]=useState(false),[coachSnapshot,CoachSnapshot]=useState(''),[editType,EditType]=useState(''),[editItem,EditItem]=useState(null),[editTitle,EditTitle]=useState(''),[editDescription,EditDescription]=useState(''),[editPeriod,EditPeriod]=useState(()=>kstQuarterOf(new Date())),[editObjectiveStart,EditObjectiveStart]=useState(''),[editObjectiveEnd,EditObjectiveEnd]=useState(''),[editTarget,EditTarget]=useState('10'),[editCurrent,EditCurrent]=useState('0'),[editUnit,EditUnit]=useState('건'),[editDirection,EditDirection]=useState('higher'),[editAverage,EditAverage]=useState('false'),[editBaseline,EditBaseline]=useState('0'),[editStart,EditStart]=useState(''),[editEnd,EditEnd]=useState(''),[editShared,EditShared]=useState(false),[initiativeModal,InitiativeModal]=useState(false),[initiativeKR,InitiativeKR]=useState(null),[initiativeEdit,InitiativeEdit]=useState(null),[initiativeTitle,InitiativeTitle]=useState(''),[initiativeDescription,InitiativeDescription]=useState(''),[initiativeAssignee,InitiativeAssignee]=useState(''),[initiativeStart,InitiativeStart]=useState(''),[initiativeEnd,InitiativeEnd]=useState(''),[initiativeStatus,InitiativeStatus]=useState('planned');
 const [growthEntries,GrowthEntries]=useState([]),[growthText,GrowthText]=useState(''),[recognitionTarget,RecognitionTarget]=useState(''),[recognitionText,RecognitionText]=useState(''),[editingGrowthId,EditingGrowthId]=useState(null),[editingGrowthText,EditingGrowthText]=useState('');const [growthAiData,GrowthAiData]=useState(null),[growthMonth,GrowthMonth]=useState(''),[growthMemberId,GrowthMemberId]=useState(''),[growthAiBusy,GrowthAiBusy]=useState(false),[growthAiError,GrowthAiError]=useState('');const growthAiRequestKey=useRef('');const [publicRoster,PublicRoster]=useState([]),[publicFeed,PublicFeed]=useState([]);const [o1PctRows,O1PctRows]=useState([]);const [performanceReports,PerformanceReports]=useState([]),[titleLeaderboard,TitleLeaderboard]=useState([]),[branchAutoSummary,BranchAutoSummary]=useState(null),[rawDailyReport,RawDailyReport]=useState(''),[editingPerformanceId,EditingPerformanceId]=useState(null),[proxyAuthorId,ProxyAuthorId]=useState(''),[dailyAiReport,DailyAiReport]=useState(null),[dailyAiBusy,DailyAiBusy]=useState(false),[dailyAiError,DailyAiError]=useState(''),[dailyAiResult,DailyAiResult]=useState(null),[dailyReportModal,DailyReportModal]=useState(false),[selectedPerformanceReport,SelectedPerformanceReport]=useState(null);
 const [dailyAiFallback,DailyAiFallback]=useState(false);const dailyAiCacheRef=useRef(new Map());const dailyAiPromiseRef=useRef(null);const dailyAiSeqRef=useRef(0);const dailyAiTimerRef=useRef(null);const dailyAiTextRef=useRef('');const dailyAiErrorRef=useRef('');
 // v64 Y-12: 일지 등록 중 중복 클릭/중복 저장 방지
 const [dailySaving,DailySaving]=useState(false);const dailySavingRef=useRef(false);const npPosSeqRef=useRef(0);
 const [avatarOverrides,AvatarOverrides]=useState(()=>loadAvatarOverrides());
 const [titleExtrasByMember,setTitleExtrasByMember]=useState({});const [overlevelClaimRows,setOverlevelClaimRows]=useState([]);const [overlevelBusy,setOverlevelBusy]=useState(false);
 const [titleBookOpen,TitleBookOpen]=useState(false),[titleBookMemberId,TitleBookMemberId]=useState(''),[titleBookFilter,TitleBookFilter]=useState('전체'),[titleDetailId,TitleDetailId]=useState(''),[titleToast,TitleToast]=useState(''),[equippedTitle,EquippedTitle]=useState(()=>{try{return localStorage.getItem('champions-equipped-title')||''}catch{return ''}});
 const [quickKRValues,setQuickKRValues]=useState({}),[homeKRFilter,setHomeKRFilter]=useState('mine'),[homeKRQuery,setHomeKRQuery]=useState(''),[homeConfidenceHelp,HomeConfidenceHelp]=useState({}),[krSavedFlash,KRSavedFlash]=useState({}),[homeSummaryOpen,HomeSummaryOpen]=useState(()=>typeof window==='undefined'||window.innerWidth>768),[raceTab,HomeRaceTab]=useState('near'),[krDetailFilter,KRDetailFilter]=useState('all'),[krDetailSort,KRDetailSort]=useState('low'),[krDetailAssignee,KRDetailAssignee]=useState(''),[openKrDetail,OpenKrDetail]=useState(null),[reportSearch,ReportSearch]=useState(''),[reportOwner,ReportOwner]=useState('all'),[reportSort,ReportSort]=useState('low'),[memberQuery,MemberQuery]=useState(''),[memberStatusFilter,MemberStatusFilter]=useState('all'),[celebration,Celebration]=useState(false),[krSavedTimes,KRSavedTimes]=useState({}),[checkinHistory,CheckinHistory]=useState([]);const [quickInitiativeTitle,QuickInitiativeTitle]=useState({}),[quickInitiativeAssignee,QuickInitiativeAssignee]=useState({}),[quickInitiativeDue,QuickInitiativeDue]=useState({}),[quickInitiativeSaving,QuickInitiativeSaving]=useState(false),[initiativeBusy,InitiativeBusy]=useState({}),[homeInitiativeFilter,HomeInitiativeFilter]=useState('mine'),[initiativeMissingOnly,InitiativeMissingOnly]=useState(false);const [viewUserId,ViewUserId]=useState('');const [profileModalUserId,ProfileModalUserId]=useState('');const [dailyReward,DailyReward]=useState(null);
 const [pointsData,setPointsData]=useState(EMPTY_POINTS_DATA),[coinModal,setCoinModal]=useState(false),[claimBusy,setClaimBusy]=useState(''),[storeTab,setStoreTab]=useState('diamonds'),[diamondStore,setDiamondStore]=useState(()=>loadDiamondStore());
 // v65: 관리자 전용 미처리 주문(status='paid') 배지 카운트 — 일반 멤버는 조회하지 않는다
 const [pendingOrderCount,setPendingOrderCount]=useState(0);
 const [cosmeticsDbReady,setCosmeticsDbReady]=useState(false);const cosmeticsDbReadyRef=useRef(false);cosmeticsDbReadyRef.current=cosmeticsDbReady;const cosmeticBusyRef=useRef(false);const cosmeticsSyncedFor=useRef('');
 const [rewardInbox,setRewardInbox]=useState([]),[rewardInboxReady,setRewardInboxReady]=useState(false),[rewardInboxLoading,setRewardInboxLoading]=useState(true),[rewardInboxReason,setRewardInboxReason]=useState(''),[rewardInboxOpen,setRewardInboxOpen]=useState(false),[rewardClaimBusy,setRewardClaimBusy]=useState(false),[revealQueue,setRevealQueue]=useState([]);const [rewardInboxSummary,setRewardInboxSummary]=useState(null);
 // v66: 주간·월간 목표 마일스톤(evaluate_goal_milestones RPC 정본 · 보상함 자동 적립)
 const [goalMilestones,setGoalMilestones]=useState(null);const goalMsBusyRef=useRef(false);const goalMsLastRef=useRef(0);const goalMsMissingRef=useRef(false);
 // ===== 🚀 v46/v77: 첫 시작 튜토리얼(계정당 1회 · 상시 오픈) + 1/4~ 개인 맞춤 일간 미션 + 평일 3초 재미 미션 상태 =====
 const [v46TutKeys,setV46TutKeys]=useState([]);
 const [v46Daily,setV46Daily]=useState(null);
 const [v46DailyLoading,setV46DailyLoading]=useState(false);
 const [v46DailyError,setV46DailyError]=useState('');
 const [v46DailyMissing,setV46DailyMissing]=useState(false);
 const [v46Preview,setV46Preview]=useState({date:'',memberId:'',loading:false,board:null,error:''});
 const [v46PreviewMember,setV46PreviewMember]=useState('');
 // v76: 미리보기 이름 칩 목록 — 서버(get_daily_mission_preview_members)가 권한 범위 내 승인 팀원만 내려준다
 const [v46PreviewMembersDb,setV46PreviewMembersDb]=useState(null);
 const [v46InitialPreviewDate]=useState(()=>parseV46PreviewDate(typeof window!=='undefined'?window.location.search:''));
 const v46TutKeysRef=useRef([]);v46TutKeysRef.current=v46TutKeys;
 const v46TutBusyRef=useRef('');
 const v46TutPendingRef=useRef('');
 const v46TutTriesRef=useRef(0);
 const v46PreviewReqRef=useRef('');
 // ===== 🛠️ v47: 튜토리얼 하루 완주(순차 단계·스포트라이트·미니 토스트) + 미션 빨간 알림 배지 =====
 const [v47Guide,setV47Guide]=useState(null);
 const [v47Toast,setV47Toast]=useState(null);
 const [v47Celebrate,setV47Celebrate]=useState(false);
 const [v47TutPopKey,setV47TutPopKey]=useState([]);
 const [v47SeenDate,setV47SeenDate]=useState(()=>{try{return localStorage.getItem(V47_DAILY_SEEN_KEY)||''}catch{return ''}});
 const v47SeenRef=useRef(v47SeenDate);v47SeenRef.current=v47SeenDate;
 const v47ToastTimerRef=useRef(null);
 const v47GuideClearRef=useRef(null);
 // ===== 🔗 v48: 튜토리얼 논스탑 연속 체인(guidedMode) + 코치마크 + 첫 접속 웰컴 카드 =====
 const [v48Guided,setV48Guided]=useState(null);
 const v48GuidedRef=useRef(null);v48GuidedRef.current=v48Guided;
 const [v48CloseSignal,setV48CloseSignal]=useState(0);
 const v48AdvTimerRef=useRef(null);
 const v48DoneTimerRef=useRef(null);
 const v48PendingStepRef=useRef('');
 // 🛡️ v51: 보상 수령 연출(RewardRevealModal)이 실제로 렌더 중이면 코치마크·미니 바·다음 단계 자동 전환을 닫힐 때까지 멈춘다
 const revealModalOpen=revealQueue.some(e=>e&&(e.kind||e.avatarId));
 const revealModalOpenRef=useRef(false);revealModalOpenRef.current=revealModalOpen;
 function v48ClearTimers(){if(v48AdvTimerRef.current){clearTimeout(v48AdvTimerRef.current);v48AdvTimerRef.current=null;}if(v48DoneTimerRef.current){clearTimeout(v48DoneTimerRef.current);v48DoneTimerRef.current=null;}}
 function v48ClearToast(){if(v47ToastTimerRef.current){clearTimeout(v47ToastTimerRef.current);v47ToastTimerRef.current=null;}setV47Toast(null);}
 const [v46TutLoaded,setV46TutLoaded]=useState(false);
 // v50: 웰컴 카드 '나중에'는 세션 동안만 숨김(sessionStorage) — 0/8 이면 새 탭·재접속·새로고침마다 첫 로그인처럼 다시 노출
 const [v48WelcomeDismissed,setV48WelcomeDismissed]=useState(()=>{try{return sessionStorage.getItem(V48_WELCOME_DISMISS_KEY)==='1'}catch{return false}});
 const v48WelcomeRef=useRef(v48WelcomeDismissed);v48WelcomeRef.current=v48WelcomeDismissed;
 const [previewClaimed,PreviewClaimed]=useState([]),[previewGained,PreviewGained]=useState(0),[homeTitleDetailId,HomeTitleDetailId]=useState('');
 const [ptrPull,setPtrPull]=useState(0),[ptrRefreshing,setPtrRefreshing]=useState(false),[ptrDone,setPtrDone]=useState(false);
 const [coinPop,setCoinPop]=useState(false);const coinPopTimerRef=useRef(null);
 const [diamondPop,setDiamondPop]=useState(false);const diamondPopTimerRef=useRef(null);const diamondStoreRef=useRef(diamondStore);
 const [monthlyGoalModal,MonthlyGoalModal]=useState(false);
 const [closetOpen,setClosetOpen]=useState(false),[closetTab,setClosetTab]=useState('skin');
 const [diamondModal,setDiamondModal]=useState(false);
 const [weeklyGoalModal,setWeeklyGoalModal]=useState(false);
 const [storeCat,setStoreCat]=useState('skin');
 // v49: 인앱 확인 모달 · 로그아웃 모달 (window.confirm 대체)
 const[confirmBox,setConfirmBox]=useState(null);
 const confirmResolverRef=useRef(null);
 const[signOutOpen,setSignOutOpen]=useState(false);
 function askConfirm(opts){return new Promise(resolve=>{confirmResolverRef.current=resolve;setConfirmBox(opts||{});});}
 function closeConfirmBox(ok){if(confirmResolverRef.current){const r=confirmResolverRef.current;confirmResolverRef.current=null;r(!!ok);}setConfirmBox(null);}
 const pageRef=useRef(page);pageRef.current=page;
 // 로비에서는 상단 알림을 슬림 토스트로 띄우고 ~2.4초 뒤 자동으로 닫는다(다른 시트는 기존 ✕ 유지)
 useEffect(()=>{if(!notice||page!=='weekly')return undefined;const t=window.setTimeout(()=>{N('');},2400);return()=>window.clearTimeout(t)},[notice,page]);
 const swrHydratedFor=useRef('');const ptrRawRef=useRef(0);const ptrBusyRef=useRef(false);const ptrHandlerRef=useRef(null);
 const autoObjectives=useMemo(()=>applyAutoKeyResults(objectives,{members,performanceReports,now:new Date(),branchSummary:branchAutoSummary}),[objectives,members,performanceReports,branchAutoSummary]);
 const selected=useMemo(()=>selectedRaw?(autoObjectives.find(o=>o.id===selectedRaw.id)||selectedRaw):null,[selectedRaw,autoObjectives]);
 const seasonStatsByMember=useMemo(()=>computeSeasonStatsByMember(performanceReports||[],null,new Date()),[performanceReports]);
 // 💬 로비 말풍선 실데이터(본인): 오늘 일지 작성 여부 · 어제 세일즈 건수 (읽기 전용 계산)
 const selfQuoteInfo=useMemo(()=>{
  const uid=session?.user?.id||'';
  const tNow=kstDateString(new Date());
  if(!uid)return{hasTodayReport:true,yesterdaySales:0,todayKst:tNow};
  const yNow=kstDateString(new Date(Date.now()-86400000));
  let hasTodayReport=false,yesterdaySales=0;
  for(const r of (performanceReports||[])){
   if(r.author_id!==uid)continue;
   const d=String(r.report_date||'').slice(0,10);
   if(d===tNow)hasTodayReport=true;
   else if(d===yNow)yesterdaySales+=(Number(r.sales)||0);
  }
  return{hasTodayReport,yesterdaySales,todayKst:tNow};
 },[performanceReports,session?.user?.id]);
 const diamondEarnings=useMemo(()=>{const now=new Date();const approvedMembers=(members||[]).filter(m=>m.status==='approved');const krs=autoObjectives.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o})));const approvedIds=new Set(approvedMembers.map(m=>m.id));const rows=(performanceReports||[]).filter(r=>approvedIds.has(r.author_id));const thisMonth=kstMonthString(now);const titlesForMonth=(m,month)=>{const out=[];calculateFieldTitles(m,krs,performanceReports||[],approvedMembers,krs,performanceReports||[],checkinHistory||[],now,month,titleLeaderboard||null,titleExtrasByMember[m.id]||null).forEach(t=>{if(t.unlocked)out.push(t);});return out;};const monthKeysOf=list=>{const set=new Set([thisMonth]);(list||[]).forEach(r=>{const m=String(r&&r.report_date||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(m)&&m>='2027-01'&&m<=thisMonth)set.add(m);});return [...set].sort();};const viewerId=session?.user?.id||'';const mySeason=seasonStatsByMember[viewerId]||null;const seasonLevel=mySeason?mySeason.maxLevelEver:1;if(profile?.system_role==='admin'){const days=new Set(rows.map(r=>String(r.author_id)+'|'+String(r.report_date||'').slice(0,10)).filter(x=>!/\|$/.test(x))).size;const contacts=rows.reduce((a,r)=>a+(Number.isFinite(Number(r.contacts))?Number(r.contacts):0),0);const closes=rows.reduce((a,r)=>a+(Number.isFinite(Number(r.closes))?Number(r.closes):0),0);const allMonths=monthKeysOf(rows);const titles=[];approvedMembers.forEach(m=>{titlesForMonth(m,thisMonth).forEach(t=>{if(t.scope!=='monthly')titles.push(t);});allMonths.forEach(mm=>{titlesForMonth(m,mm).forEach(t=>{if(t.scope==='monthly')titles.push({...t,month:mm});});});});return calcDiamondEarnings({reportDays:days,contacts,closes,titles,seasonLevel});}const me=approvedMembers.find(m=>m.id===viewerId);if(!me)return calcDiamondEarnings({seasonLevel});const baseline=baselineTitleIdsOfUser(pointsData,viewerId);const todayKst=kstDateString(now);const myMonths=monthKeysOf((performanceReports||[]).filter(r=>r.author_id===viewerId));const myTitles=[];titlesForMonth(me,thisMonth).forEach(t=>{if(t.scope!=='monthly')myTitles.push({...t,unlockedDate:baseline.has(t.id)?'2026-12-31':todayKst});});myMonths.forEach(mm=>{titlesForMonth(me,mm).forEach(t=>{if(t.scope==='monthly')myTitles.push({...t,month:mm});});});return calcPersonalDiamondEarnings({userId:viewerId,reports:performanceReports||[],titles:myTitles,seasonLevel});},[autoObjectives,members,performanceReports,titleLeaderboard,checkinHistory,seasonStatsByMember,titleExtrasByMember,profile?.system_role,session?.user?.id,pointsData]);
 const Page=(nextPage)=>{if(nextPage!==pageRef.current){window.history.pushState({okrPage:nextPage,okrNavigation:true},'',window.location.href);pageRef.current=nextPage;N('');}setPage(nextPage);saveActiveTab(nextPage);try{const h=pageHashOf(nextPage);if(window.location.hash!==h)window.history.replaceState(window.history.state,'',h);}catch{}};
 const admin=profile?.system_role==='admin';const teamLeader=profile?.system_role==='team_leader';const canManageObjective=o=>admin||o?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(o?.team_id));
 useEffect(()=>{purgeOldSwrCache();if(!db)return;db.auth.getSession().then(({data})=>{S(data.session);setOpenerAuthChecked(true);}).catch(()=>setOpenerAuthChecked(true));const{data:{subscription}}=db.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_OUT')clearSwrCache();S(s);setOpenerAuthChecked(true)});if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{
  if(session?.user){
   const uid=session.user.id;
   if(swrHydratedFor.current!==uid){
    swrHydratedFor.current=uid;
    const c=readSwrCache(uid);
    if(c){try{
     if(c.profile)P(c.profile);
     if(Array.isArray(c.objectives))O(c.objectives);
     if(c.objectiveCounts&&typeof c.objectiveCounts==='object')OC(c.objectiveCounts);
     if(Array.isArray(c.members))M(c.members);
     if(Array.isArray(c.teams))T(c.teams);
     if(Array.isArray(c.growthEntries))GrowthEntries(c.growthEntries);
     if(Array.isArray(c.performanceReports))PerformanceReports(c.performanceReports);
     if(Array.isArray(c.publicRoster))PublicRoster(c.publicRoster);
     if(Array.isArray(c.publicFeed))PublicFeed(c.publicFeed);
     if(Array.isArray(c.checkinHistory))CheckinHistory(c.checkinHistory);
     if(c.pointsData&&typeof c.pointsData==='object')setPointsData(c.pointsData);
     if(Array.isArray(c.titleLeaderboard))TitleLeaderboard(c.titleLeaderboard);
     if(c.branchAutoSummary&&typeof c.branchAutoSummary==='object')BranchAutoSummary(c.branchAutoSummary);
     if(Array.isArray(c.o1PctRows))O1PctRows(c.o1PctRows);
     if(c.titleExtrasByMember&&typeof c.titleExtrasByMember==='object')setTitleExtrasByMember(c.titleExtrasByMember);
     if(Array.isArray(c.overlevelClaimRows))setOverlevelClaimRows(c.overlevelClaimRows);
     if(c.lastRefreshed)LastRefreshed(new Date(c.lastRefreshed));
    }catch{}}
   }
   load();
  }else{P(null);O([]);swrHydratedFor.current='';}
 },[session]);
 useEffect(()=>{
  if(profile&&page&&ADMIN_PAGES.includes(page)&&profile.system_role!=='admin'){pageRef.current='weekly';setPage('weekly');saveActiveTab('weekly');try{window.history.replaceState(window.history.state,'','#character');}catch{}}
 },[profile,page]);
 useEffect(()=>{
  const onHash=()=>{const next=pageFromHash(window.location.hash);if(ADMIN_PAGES.includes(next)&&profile?.system_role!=='admin')return;if(next!==pageRef.current){pageRef.current=next;setPage(next);saveActiveTab(next);}};
  window.addEventListener('hashchange',onHash);return()=>window.removeEventListener('hashchange',onHash);
 },[profile]);

 useEffect(()=>{
  // Keep a spare in-app history entry so Android/PWA back cannot exit at the root.
  window.history.replaceState({okrPage:'weekly',okrGuard:true},'',window.location.href);
  try{if(window.location.hash!=='#character')window.history.replaceState(window.history.state,'','#character');}catch{}
  // Keep multiple in-app entries so Android/PWA does not exit after back actions.
  window.history.pushState({okrPage:'weekly',okrGuard:true},'',window.location.href);
  window.history.pushState({okrPage:'weekly',okrGuard:true},'',window.location.href);
 },[]);
 useEffect(()=>{
  // Back navigation is modeled as separate history steps:
  // modal -> current page -> dashboard -> guarded dashboard.
  const handleBack=()=>{
   if(revealQueue.length){setRevealQueue([]);return;}
   if(rewardInboxOpen||titleBookOpen||closetOpen||weeklyGoalModal||diamondModal||dailyReportModal||initiativeModal||krModal||rewardModal||modal||editType||mobile||dailyReward||profileModalUserId){
    if(rewardInboxOpen){setRewardInboxOpen(false);}
    else if(titleBookOpen){TitleDetailId('');TitleBookOpen(false);}
    else if(closetOpen){setClosetOpen(false);}
    else if(weeklyGoalModal){setWeeklyGoalModal(false);}
    else if(diamondModal){setDiamondModal(false);}
    else if(dailyReportModal){closeDailyUpload();EditingPerformanceId(null);ProxyAuthorId('');RawDailyReport('');}
    else if(initiativeModal){closeInitiative();}
    else if(krModal){KRModal(false);}
    else if(rewardModal){RewardModal(false);}
    else if(modal){Modal(false);}
    else if(editType){closeEdit();}
    else if(mobile){Mobile(false);}
    else if(dailyReward){DailyReward(null);}
    else if(profileModalUserId){ProfileModalUserId('');}
    return;
   }
   const popHash=String(window.location.hash||'').toLowerCase();
   const popPage=pageFromHash(popHash);
   if(popPage!==pageRef.current){
    // 뒤로가기: 열려 있던 시트/모달만 닫히며 내 3D 캐릭터 로비(#character)로 복귀
    pageRef.current=popPage;
    setPage(popPage);
    saveActiveTab(popPage);
    Selected(null);
    try{if(window.location.hash!==pageHashOf(popPage))window.history.replaceState(window.history.state,'',pageHashOf(popPage));}catch{}
    return;
   }
   if(pageRef.current!=='weekly'){
    pageRef.current='weekly';
    setPage('weekly');
    saveActiveTab('weekly');
    try{if(window.location.hash!=='#character')window.history.replaceState(window.history.state,'','#character');}catch{}
    Selected(null);
   }
   // Keep one lobby guard after consuming the previous history entry.
   window.history.pushState({okrPage:'weekly',okrGuard:true},'',window.location.href);
  };
  window.addEventListener('popstate',handleBack);
  return()=>window.removeEventListener('popstate',handleBack);
 },[revealQueue,rewardInboxOpen,titleBookOpen,closetOpen,weeklyGoalModal,diamondModal,dailyReportModal,initiativeModal,krModal,rewardModal,modal,editType,mobile,dailyReward,profileModalUserId]);
 const PERFORMANCE_PAGE_SIZE=1000;
 async function fetchAllPerformanceReports(prof){
  // v64 R-2/R-7: 일반 팀원은 RLS가 본인 행만 반환하므로 author_id 필터 + count:exact 없이 인덱스 조회(빠름).
  // 관리자·팀장(매니저)만 기존 전체 페이지네이션 조회를 유지한다.
  const isManager=!!prof&&(prof.system_role==='admin'||prof.system_role==='team_leader');
  if(!isManager){
   const uid=prof&&prof.id;
   if(!uid)return{data:[],error:null};
   const all=[],seen=new Set();
   for(let i=0;i<8;i++){
    const from=i*PERFORMANCE_PAGE_SIZE;
    const res=await db.from('daily_performance_reports').select('*,teams(name)').eq('author_id',uid).order('report_date',{ascending:false}).order('id',{ascending:false}).range(from,from+PERFORMANCE_PAGE_SIZE-1);
    if(res.error)return{data:all,error:res.error};
    const rows=res.data||[];
    for(const r of rows){if(!seen.has(r.id)){seen.add(r.id);all.push(r);}}
    if(rows.length<PERFORMANCE_PAGE_SIZE)return{data:all,error:null};
   }
   return{data:all,error:null};
  }
  // 첫 페이지에서 전체 건수(count:exact)를 받아 나머지 페이지는 한꺼번에 병렬로 조회한다
  const first=await db.from('daily_performance_reports').select('*,teams(name)',{count:'exact'}).order('report_date',{ascending:false}).order('id',{ascending:false}).range(0,PERFORMANCE_PAGE_SIZE-1);
  if(first.error)return{data:[],error:first.error};
  const firstRows=first.data||[],total=typeof first.count==='number'?first.count:null;
  if(total==null||firstRows.length<PERFORMANCE_PAGE_SIZE)return{data:firstRows,error:null};
  const restPages=Math.max(0,Math.ceil(total/PERFORMANCE_PAGE_SIZE)-1);
  if(!restPages)return{data:firstRows,error:null};
  const pages=await Promise.all(Array.from({length:restPages},(_,i)=>{
   const from=(i+1)*PERFORMANCE_PAGE_SIZE;
   return db.from('daily_performance_reports').select('*,teams(name)').order('report_date',{ascending:false}).order('id',{ascending:false}).range(from,from+PERFORMANCE_PAGE_SIZE-1);
  }));
  const all=[],seen=new Set();
  for(const r of firstRows){if(!seen.has(r.id)){seen.add(r.id);all.push(r);}}
  for(const page of pages){
   if(page.error)return{data:all,error:page.error};
   for(const r of page.data||[]){if(!seen.has(r.id)){seen.add(r.id);all.push(r);}}
  }
  return{data:all,error:null};
 }
 // v64 R-3: 목표·핵심결과 조회 — 관리자는 전체, 그 외에는 RLS 허용분(본인/관리 팀) + 지점 전광판용 최소 필드 RPC를 합친다.
 async function fetchObjectives(prof){
  const fullQuery=()=>db.from('objectives').select('*,key_results(*,initiatives(*)),profiles!objectives_owner_id_fkey(full_name),teams(name)').order('created_at',{ascending:false});
  if(prof&&prof.system_role==='admin')return fullQuery();
  const[fullRes,boardRes]=await Promise.all([fullQuery(),Promise.resolve().then(()=>db.rpc('get_branch_goal_board')).catch(()=>({data:null,error:true}))]);
  const rlsRows=fullRes.error?[]:(fullRes.data||[]);
  const boardRows=boardRes&&!boardRes.error?(Array.isArray(boardRes.data)?boardRes.data:((boardRes.data&&boardRes.data.objectives)||[])):null;
  if(!boardRows)return{data:rlsRows,error:fullRes.error||boardRes.error||null};
  const seen=new Set(rlsRows.map(o=>o&&o.id));
  const merged=[...rlsRows,...boardRows.filter(o=>o&&!seen.has(o.id)).map(o=>({...o,key_results:(Array.isArray(o.key_results)?o.key_results:[]).map(k=>({...k,initiatives:Array.isArray(k.initiatives)?k.initiatives:[]}))}))];
  return{data:merged,error:null};
 }
 // ===== v57: 연속 칭호 배지·주말 칭호 진행도(서버 RPC) + Lv.100 오버레벨 보너스 상자 =====
 const normalizeTitleExtras=data=>{const d=(Array.isArray(data)?data[0]:data)||{};const counts={};const months={};const rawC=d.earn_counts&&typeof d.earn_counts==='object'?d.earn_counts:{};for(const k of Object.keys(rawC)){const n=Math.floor(Number(rawC[k])||0);if(n>0)counts[k]=n;}const rawM=d.earn_months&&typeof d.earn_months==='object'?d.earn_months:{};for(const k of Object.keys(rawM)){if(Array.isArray(rawM[k]))months[k]=rawM[k].map(x=>String(x||'').slice(0,7)).filter(x=>/^\d{4}-\d{2}$/.test(x));}return{earnCounts:counts,earnMonths:months,weekendOptinDays:Math.max(0,Math.floor(Number(d.weekend_optin_days)||0))};};
 async function refreshTitleExtras(ids){
  if(!db||!session?.user?.id)return;
  const list=[...new Set((ids||[]).filter(Boolean))];
  if(!list.length)return;
  try{
   const res=await Promise.all(list.map(id=>Promise.resolve().then(()=>db.rpc('get_title_extras',{p_user_id:id})).catch(()=>({data:null,error:true}))));
   const next={};
   list.forEach((id,i)=>{const r=res[i];if(r&&!r.error&&r.data)next[id]=normalizeTitleExtras(r.data);});
   if(Object.keys(next).length)setTitleExtrasByMember(prev=>({...prev,...next}));
  }catch(err){console.warn('title extras',err);}
 }
 async function refreshOverlevelClaims(){
  if(!db||!session?.user?.id)return;
  try{
   const{data,error}=await db.from('overlevel_bonus_claims').select('user_id,season_key,box_index,claimed_at');
   if(error)return;
   const uid=session.user.id;
   setOverlevelClaimRows((Array.isArray(data)?data:[]).filter(r=>r&&r.user_id===uid));
  }catch(err){console.warn('overlevel claims',err);}
 }
 async function claimOverlevelBonus(){
  if(!db||!session?.user?.id||overlevelBusy)return false;
  setOverlevelBusy(true);
  try{
   const{data,error}=await db.rpc('claim_overlevel_bonus');
   if(error){N(pointErrorMessage(error));return false;}
   const payload=(Array.isArray(data)?data[0]:data)||{};
   if(!payload.ok){N('보너스 상자를 열지 못했어요.');return false;}
   N('보너스 상자 #'+(payload.box_index||1)+'를 열었어요 · 보상함에서 받아요.');
   Promise.allSettled([Promise.resolve().then(()=>refreshOverlevelClaims()),Promise.resolve().then(()=>refreshRewardInbox()),Promise.resolve().then(()=>refreshPoints())]).catch(()=>{});
   return true;
  }catch(err){console.error(err);N(pointErrorMessage(err));return false;}
  finally{setOverlevelBusy(false);}
 }
 async function load(){
  if(!db||!session?.user)return false;
  B(true);RefreshState('loading');N('');
  const errors=[];
  try{
   const id=session.user.id;
   // v64: 역할(관리자/팀장/팀원)에 따라 조회 범위가 달라 프로필을 먼저 읽는다(왕복 1회 추가, 이후 나머지는 병렬).
   const pPrefetch=await db.from('profiles').select('*').eq('id',id).maybeSingle();
   const profRow=pPrefetch&&pPrefetch.data?pPrefetch.data:null;
   const weekStart=new Date();weekStart.setHours(0,0,0,0);weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
   // 독립된 읽기 요청을 모두 한 번에 병렬로 보낸다 (프로필·목표·팀원·팀·성장·업무일지·체크인·포인트·칭호 순위)
   const[a,m,t,g,pr,ch,pRes,pointsSnapshot,lb,pubR,pubF,bas,pctRes]=await Promise.all([
    fetchObjectives(profRow),
    db.from('profiles').select('id,full_name,email,system_role,role_label,status,team_id,created_at').order('created_at'),
    db.from('teams').select('*').order('name'),
    db.from('growth_entries').select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').gte('created_at',weekStart.toISOString()).order('created_at',{ascending:false}).limit(100),
    fetchAllPerformanceReports(profRow),
    db.from('key_result_checkins').select('id,key_result_id,changed_by,previous_value,current_value,created_at').order('created_at',{ascending:true}),
    Promise.resolve(pPrefetch),
    fetchPointsData(db),
    Promise.resolve().then(()=>db.rpc('get_title_monthly_leaderboard')).catch(()=>({data:null,error:true})),
    Promise.resolve().then(()=>db.rpc('get_branch_public_roster')).catch(()=>({data:null,error:true})),
    Promise.resolve().then(()=>db.rpc('get_branch_public_feed',{p_limit:30})).catch(()=>({data:null,error:true})),
    Promise.resolve().then(()=>db.rpc('get_branch_auto_kr_summary',{p_from:'2027-01-01'})).catch(()=>({data:null,error:true})),
    Promise.resolve().then(()=>db.rpc('get_branch_o1_progress_pct')).catch(()=>({data:null,error:true}))
   ]);
   const{data:p,error:pe}=pRes;
   if(pe)throw new Error('회원 정보: '+pe.message);
   if(!p)throw new Error('회원 정보를 찾지 못했어요. 관리자에게 알려 주세요.');
   const teamRows=t.error?[]:(t.data||[]);
   let profileData=p;
   if(p.team_id){
    if(t.error)errors.push('소속 팀: '+t.error.message);
    else{const team=teamRows.find(x=>x.id===p.team_id);if(team)profileData={...p,teams:{name:team.name}};}
   }
   P(profileData);
   if(p.status!=='approved'){N('아직 승인 전이라 데이터를 불러오지 않아요.');RefreshState('error');return false;}
   // 목표 인원 집계 RPC만 빼고 나머지 상태는 즉시 반영해 화면을 먼저 완성한다
   if(m.error)errors.push('팀원: '+m.error.message);else M(m.data||[]);
   if(t.error)errors.push('팀: '+t.error.message);else T(t.data||[]);
   if(g.error)errors.push('성장 기록: '+g.error.message);else GrowthEntries(g.data||[]);
   if(pr.error)errors.push('업무일지: '+pr.error.message);else PerformanceReports(pr.data||[]);
   if(ch.error)errors.push('체크인 기록: '+ch.error.message);else CheckinHistory(ch.data||[]);
   setPointsData(pointsSnapshot);
   try{if(profileData?.system_role==='admin')refreshPendingOrders(true);else setPendingOrderCount(0);}catch{}
   const leaderboardRows=(lb&&!lb.error&&Array.isArray(lb.data))?lb.data:[];
   TitleLeaderboard(leaderboardRows);
   const publicRosterRows=(pubR&&!pubR.error&&Array.isArray(pubR.data))?pubR.data:[];
   const publicFeedRows=(pubF&&!pubF.error&&Array.isArray(pubF.data))?pubF.data:[];
   PublicRoster(publicRosterRows);PublicFeed(publicFeedRows);
   const branchSummaryRow=(bas&&!bas.error&&bas.data)?(Array.isArray(bas.data)?bas.data[0]:bas.data):null;
   BranchAutoSummary(branchSummaryRow&&typeof branchSummaryRow==='object'?branchSummaryRow:null);
   const o1PctList=(pctRes&&!pctRes.error&&Array.isArray(pctRes.data))?pctRes.data.map(r=>({user_id:r&&r.user_id,pct:Number(r&&r.pct)||0})).filter(r=>r.user_id):[];
   O1PctRows(o1PctList);
   const titleExtrasIds=[...new Set([...((m&&!m.error&&Array.isArray(m.data))?m.data:[]).filter(x=>x&&x.status==='approved').map(x=>x.id),...publicRosterRows.map(r=>r&&r.user_id)].filter(Boolean))];
   await Promise.all([refreshTitleExtras(titleExtrasIds),refreshOverlevelClaims()]);
   let objectiveRows=[],countMap=null;
   if(a.error)errors.push('목표: '+a.error.message);
   else{
    objectiveRows=a.data||[];O(objectiveRows);
    const teamIds=[...new Set(objectiveRows.map(o=>o.team_id).filter(Boolean))];
    const counts=await Promise.all(teamIds.map(async teamId=>{
     const{data,error}=await db.rpc('get_objective_team_headcount',{target_team_id:teamId});
     if(error)errors.push('팀 인원 집계: '+error.message);
     return [teamId,error?null:Number(data)];
    }));
    countMap=Object.fromEntries(counts.filter(([,count])=>count!==null));OC(countMap);
   }
   const finishedAt=new Date();
   if(!errors.length){
    // 경량 SWR 캐시: 다음 재오픈 때 직전 화면을 즉시 그리기 위한 스냅샷 (로그인 사용자 id 키, 비밀·토큰 저장 안 함)
    writeSwrCache(id,{profile:profileData,objectives:objectiveRows,objectiveCounts:countMap||{},members:m.data||[],teams:t.data||[],growthEntries:g.data||[],performanceReports:pr.data||[],publicRoster:publicRosterRows,publicFeed:publicFeedRows,checkinHistory:ch.data||[],pointsData:pointsSnapshot,titleLeaderboard:leaderboardRows,branchAutoSummary:branchSummaryRow,o1PctRows:o1PctList,titleExtrasByMember,overlevelClaimRows,lastRefreshed:finishedAt.getTime()});
   }
   if(errors.length){
    console.error(errors.join(' / '));N('일부 데이터를 새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    RefreshState('error');
    return false;
   }
   LastRefreshed(finishedAt);
   RefreshState('success');
   N('');
   return true;
  }catch(error){
   console.error(error);
   N('새로고침하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
   RefreshState('error');
   return false;
  }finally{B(false)}
 }
 const dailyRulePreview=rawDailyReport.trim()?parseDailyReport(rawDailyReport):null;
 const dailyReportPreview=(dailyAiFallback||dailyAiError)?dailyRulePreview:null;
 // v52: 누락·불확실 필드가 있으면 '모두 읽었어요' 대신 확인 필요 목록을 강조한다
 const dailyPreviewMissing=dailyReportMissingFields(dailyReportPreview);
 const dailyAiMissingFields=dailyReportMissingFields(dailyAiReport).filter(f=>['sales','field_hours','development_amount','contacts','closes'].includes(f.key));
 // v42 #03: 일반 팀원은 profiles RLS 로 본인 1행만 받으므로, 공개 로스터(이름·팀)를 합친 '팀원 디렉터리'로
 //          담당자 이름·담당자별 필터·도감 팀원 선택을 정상 표시한다(개인정보·개인 수치는 로스터에 없음).
 const directoryMembers=useMemo(()=>{const have=new Set(members.map(m=>m.id));const fromRoster=(publicRoster||[]).filter(r=>r&&r.user_id&&!have.has(r.user_id)).map(r=>({id:r.user_id,full_name:r.full_name||'팀원',email:'',system_role:'member',role_label:'',status:'approved',team_id:r.team_id||null,created_at:'',teams:r.team_name?{name:r.team_name}:null,fromRoster:true}));return [...members,...fromRoster];},[members,publicRoster]);
 const directoryApprovedMembers=useMemo(()=>directoryMembers.filter(m=>m.status==='approved'),[directoryMembers]);
 const approvedMembers=members.filter(m=>m.status==='approved');
 const teamNameOf=id=>teams.find(t=>t.id===id)?.name||'팀 미배정';
 const proxyTargetId=admin?(proxyAuthorId||session?.user?.id||''):(session?.user?.id||'');
 const proxyTarget=admin?(approvedMembers.find(m=>m.id===proxyTargetId)||null):null;
 const isProxy=Boolean(admin&&proxyTargetId&&proxyTargetId!==session?.user?.id);
 const proxyOptions=admin?[...approvedMembers].sort((a,b)=>(a.id===session?.user?.id?0:1)-(b.id===session?.user?.id?0:1)||String(a.full_name||'').localeCompare(String(b.full_name||''),'ko')):[];
 useEffect(()=>{
  if(!dailyReportModal||!admin||editingPerformanceId)return;
  const parsedName=String((dailyAiReport&&dailyAiReport.member_name)||(dailyRulePreview&&dailyRulePreview.member_name)||'').trim();
  if(!parsedName)return;
  const matched=approvedMembers.find(m=>String(m.full_name||'').trim()===parsedName);
  if(matched&&proxyAuthorId!==matched.id)ProxyAuthorId(matched.id);
 },[dailyReportModal,admin,editingPerformanceId,dailyAiReport&&dailyAiReport.member_name,dailyRulePreview&&dailyRulePreview.member_name,members]);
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
 const dailyAiCoreReady=text=>hasDailyReportCoreKeywords(text);
 function ensureDailyAi(text,opts={}){
  const raw=String(text||'');const key=dailyReportHash(raw);
  const cached=dailyAiCacheRef.current.get(key);
  if(cached){if(dailyAiTextRef.current===raw){DailyAiReport(normalizeDailyAiReport(cached));DailyAiResult(null);DailyAiError('');DailyAiFallback(false);dailyAiErrorRef.current='';}return Promise.resolve(cached);}
  if(dailyAiPromiseRef.current&&dailyAiPromiseRef.current.key===key)return dailyAiPromiseRef.current.promise;
  const seq=++dailyAiSeqRef.current;
  DailyAiBusy(true);DailyAiError('');DailyAiFallback(false);dailyAiErrorRef.current='';
  const promise=(async()=>{
   try{
    const invoke=db.functions.invoke('analyze-daily-report',{body:{report:raw}});
    let timer=null;const timeout=new Promise((_,rej)=>{timer=window.setTimeout(()=>rej(new Error('AI 분석 시간 초과')),20000)});
    let data=null,error=null;
    try{const res=await Promise.race([invoke,timeout]);data=res.data;error=res.error;}finally{if(timer)window.clearTimeout(timer);}
    if(error)throw error;
    if(!data?.report)throw new Error(data?.message||'분석 결과를 받지 못했어요.');
    const normalized=normalizeDailyAiReport(data.report);
    dailyAiCacheRef.current.set(key,normalized);dailyAiErrorRef.current='';
    if(dailyAiSeqRef.current===seq){DailyAiResult(null);DailyAiFallback(false);DailyAiError('');if(dailyAiTextRef.current===raw)DailyAiReport(normalized);}
    return normalized;
   }catch(err){
    const reason=err?.message||'분석 서버 연결 실패';dailyAiErrorRef.current=reason;
    if(dailyAiSeqRef.current===seq){const fallback=normalizeDailyAiReport(parseDailyReport(raw));DailyAiReport(fallback);DailyAiResult(null);DailyAiFallback(true);console.error(reason);DailyAiError('AI 분석을 지금 쓸 수 없어 기본 방식으로 읽었어요. 틀린 곳만 고쳐 주세요.');N('AI 분석을 못 해서 기본 방식으로 읽어 뒀어요. 내용을 확인해 주세요.');}
    return null;
   }finally{
    if(dailyAiPromiseRef.current&&dailyAiPromiseRef.current.key===key){dailyAiPromiseRef.current=null;DailyAiBusy(false);}
   }
  })();
  dailyAiPromiseRef.current={key,promise};
  return promise;
 }
 async function analyzeDailyReport(){if(!rawDailyReport.trim()){N('일지 원문을 먼저 붙여넣어 주세요.');return}const res=await ensureDailyAi(rawDailyReport);if(res)N('분석을 마쳤어요. 확인하고 저장해 주세요.');}
 useEffect(()=>{
  if(!dailyReportModal)return undefined;
  const raw=rawDailyReport;
  dailyAiTextRef.current=raw;
  if(dailyAiTimerRef.current){window.clearTimeout(dailyAiTimerRef.current);dailyAiTimerRef.current=null;}
  if(!hasDailyReportCoreKeywords(raw))return undefined;
  dailyAiTimerRef.current=window.setTimeout(()=>{dailyAiTimerRef.current=null;ensureDailyAi(raw);},DAILY_AI_DEBOUNCE_MS);
  return ()=>{if(dailyAiTimerRef.current){window.clearTimeout(dailyAiTimerRef.current);dailyAiTimerRef.current=null;}};
 },[rawDailyReport,dailyReportModal]);

function formatDailyReportForEdit(report){
  const date=new Date(report.report_date+'T00:00:00');
  const weekdays=['일','월','화','수','목','금','토'];
  const dateLabel=report.report_date.replace(/-/g,'.')+' ('+weekdays[date.getDay()]+')';
  const memberName=directoryMembers.find(m=>m.id===report.author_id)?.full_name||(report.author_id===session?.user?.id?profile?.full_name:'팀원');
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
  if(!admin&&report.author_id!==session?.user?.id){N('이 일지는 담당자만 고칠 수 있어요.');return}
  EditingPerformanceId(report.id);
  ProxyAuthorId(admin?(report.author_id||''):'');
  RawDailyReport(formatDailyReportForEdit(report));DailyAiReport(null);DailyAiResult(null);DailyAiError('');DailyAiFallback(false);dailyAiTextRef.current=formatDailyReportForEdit(report);dailyAiErrorRef.current='';
  DailyReportModal(true);
  SelectedPerformanceReport(null);
  N('이 일지를 불러왔어요. 고칠 곳만 고치고 저장해 주세요.');
}
async function deleteDailyReport(report){
  if(!admin&&report.author_id!==session?.user?.id){N('이 일지는 담당자만 지울 수 있어요.');return}
  if(!(await askConfirm({message:'이 날의 일지를 지울까요? 지우면 되돌릴 수 없어요.',confirmLabel:'지우기',cancelLabel:'그만두기'})))return;
  let deleteQuery=db.from('daily_performance_reports').delete().eq('id',report.id);
  if(!admin)deleteQuery=deleteQuery.eq('author_id',session.user.id);
  const{error}=await deleteQuery;
  if(error){console.error(error);N('일지를 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}
  PerformanceReports(performanceReports.filter(r=>r.id!==report.id));
  if(editingPerformanceId===report.id){EditingPerformanceId(null);RawDailyReport('')}
  N('일지를 지웠어요.');
}
async function saveDailyReport(e){
  e.preventDefault();
  if(dailySavingRef.current)return;
  dailySavingRef.current=true;DailySaving(true);
  try{await saveDailyReportCore(e);}finally{dailySavingRef.current=false;DailySaving(false);}
}
async function saveDailyReportCore(e){
  e.preventDefault();
  if(!rawDailyReport.trim()){N('일지 원문을 붙여넣어 주세요.');return}
  const isEditing=Boolean(editingPerformanceId);
  const textNow=rawDailyReport;
  DailyAiError('');
  let parsed=null;
  try{
    if(isEditing){
      // Editing an existing report must not depend on the external analysis service.
      parsed=normalizeDailyAiReport(parseDailyReport(textNow));
    }else if(dailyAiReport&&!dailyAiBusy&&dailyAiTextRef.current===textNow){
      // Save the result the user has already reviewed or corrected; do not overwrite it with a second analysis pass.
      parsed=normalizeDailyAiReport(dailyAiReport);
    }else{
      // 1순위 AI 자동 분석: 진행 중인 Promise 가 있으면 중복 호출 없이 그대로 await 한다.
      const ai=await ensureDailyAi(textNow);
      if(ai)parsed=normalizeDailyAiReport(ai);
    }
  }catch(error){
    if(!isEditing){DailyAiFallback(true);}
    console.error(error);DailyAiError('AI 분석을 못 해서 기본 방식으로 읽었어요.');
  }
  if(!parsed){
    parsed=normalizeDailyAiReport(parseDailyReport(textNow));
    if(!isEditing){DailyAiReport(parsed);DailyAiFallback(true);}
    DailyAiError('AI 분석을 못 해서 기본 방식으로 읽었어요.');
  }
  try{
  if(!rawDailyReport.trim()||!parsed.member_name){N('일지 원문이 비어 있어요. 통째로 붙여넣어 주세요.');return}
  if(parsed.contacts===null||parsed.closes===null){N('컨택·클로즈 숫자를 못 찾았어요. 아래 칸에서 확인해 주세요.');return}
  if(parsed.sales===null||parsed.sales===undefined){N('세일즈 숫자를 못 찾았어요. 아래 칸에서 확인해 주세요.');return}
  if(!parsed.good_point||!parsed.improvement_point){N('잘된 점과 개선점을 채워 주세요.');return}
  if(Number(parsed.development_amount)>=100&&!(await askConfirm({message:'개발액이 '+Number(parsed.development_amount).toLocaleString('ko-KR')+'로 입력됐어요. 만원 단위가 맞나요?',confirmLabel:'맞아요',cancelLabel:'다시 볼게요'})))return;if(!/^\d{4}-\d{2}-\d{2}$/.test(String(parsed.report_date||''))){N('보고일을 확인해 주세요.');return}if(!Number.isInteger(parsed.contacts)||!Number.isInteger(parsed.closes)||parsed.contacts<0||parsed.closes<0){N('컨택·클로즈는 0 이상의 숫자로 넣어 주세요.');return}if(!parsed.good_point||!parsed.improvement_point){N('잘된 점과 개선점을 채워 주세요.');return}  const targetAuthorId=admin?(proxyAuthorId||session.user.id):session.user.id;const targetMember=approvedMembers.find(m=>m.id===targetAuthorId)||null;const targetTeamId=targetAuthorId===session.user.id?(profile.team_id||null):(targetMember?.team_id||null);const payload={author_id:targetAuthorId,team_id:targetTeamId,report_date:parsed.report_date,campaign:parsed.campaign||null,location:parsed.location||null,monthly_actual:parsed.monthly_actual,monthly_target:parsed.monthly_target,weekly_actual:parsed.weekly_actual,weekly_target:parsed.weekly_target,sales:Math.max(0,Math.trunc(Number(parsed.sales)||0)),field_hours:parsed.field_hours,development_amount:parsed.development_amount,contacts:parsed.contacts,closes:parsed.closes,good_point:parsed.good_point,improvement_point:parsed.improvement_point,last_codes:parsed.last_codes||{}};
  let lookupQuery=isEditing
    ?db.from('daily_performance_reports').select('id,author_id').eq('id',editingPerformanceId)
    :db.from('daily_performance_reports').select('id').eq('author_id',targetAuthorId).eq('report_date',parsed.report_date).order('created_at',{ascending:false}).limit(1);
  if(!admin)lookupQuery=lookupQuery.eq('author_id',session.user.id);
  const{data:existing,error:lookupError}=await lookupQuery.maybeSingle();
  if(lookupError){console.error(lookupError);N('잠시 문제가 생겼어요. 다시 시도해 주세요.');return}
  if(isEditing&&!existing){N('이 일지는 지금 고칠 수 없어요.');return}
  if(existing&&isEditing&&!admin&&existing.author_id&&existing.author_id!==session.user.id){N('이 일지는 담당자만 고칠 수 있어요.');return}
  let writeQuery=existing
    ?db.from('daily_performance_reports').update(payload).eq('id',existing.id)
    :db.from('daily_performance_reports').insert(payload);
  if(existing&&!admin)writeQuery=writeQuery.eq('author_id',session.user.id);
  const{data,error}=await writeQuery.select('*,teams(name)').single();
  if(error){if(error.code==='23505'){DailyAiReport(null);closeDailyUpload();N('이미 오늘 일지가 등록되어 있어요.');return}console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}
  const nextPerformanceReports=[data,...performanceReports.filter(r=>r.id!==data.id)];
  PerformanceReports(nextPerformanceReports);
  const savedMonth=parsed.report_date.slice(0,7);
  GrowthMonth(savedMonth);
  GrowthMemberId(targetAuthorId);
  const savedMonthRows=nextPerformanceReports.filter(r=>r.author_id===targetAuthorId&&String(r.report_date||'').startsWith(savedMonth));
  growthAiRequestKey.current=targetAuthorId+'|'+savedMonth+'|'+growthSourceSignature(savedMonthRows);
  generateGrowthAiReport(nextPerformanceReports,savedMonth,targetAuthorId);
  if(!existing&&targetAuthorId===session.user.id){
    const content='잘된 점: '+parsed.good_point+'\n개선점: '+parsed.improvement_point;
    const{data:growth,error:growthError}=await db.from('growth_entries').insert({author_id:session.user.id,entry_type:'reflection',content,good_point:parsed.good_point,improvement_point:parsed.improvement_point}).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();
    if(growthError){console.error(growthError);N('일지는 저장됐어요. 성장 기록은 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}
    GrowthEntries([growth,...growthEntries].slice(0,100));
  }
  const wasNewReport=!isEditing&&!existing;
  RawDailyReport('');
  EditingPerformanceId(null);
  ProxyAuthorId('');
  DailyAiReport(null);DailyAiResult(null);DailyAiError('');
  closeDailyUpload();
  N('');
  if(wasNewReport){
    try{
      const nowD=new Date();
      const dateStr=String(data.report_date||'').slice(0,10);
      const beforeStats=computeMemberSeasonStats(performanceReports,targetAuthorId,nowD);
      const afterStats=computeMemberSeasonStats(nextPerformanceReports,targetAuthorId,nowD);
      const season=getCurrentSeason(nowD);
      const inSeason=season.months.includes(dateStr.slice(0,7))&&dateStr>=SEASON_EPOCH;
      const isNewDate=!performanceReports.some(r=>r.author_id===targetAuthorId&&String(r.report_date||'').slice(0,10)===dateStr);
      const salesN=Math.max(0,Number(data.sales)||0),devN=normalizeDevelopmentAmount(data.development_amount);
      const xpBreak={attendance:inSeason&&isNewDate?100:0,sales:Math.round(salesN*30),development:Math.round(devN*10)};
      const xpTotal=Math.max(0,afterStats.xp-beforeStats.xp);
      const levelUp=afterStats.level>beforeStats.level;
      const unlockedAvatars=(afterStats.maxLevelEver>beforeStats.maxLevelEver)?AVATARS.filter(a=>a.unlockLevel>beforeStats.maxLevelEver&&a.unlockLevel<=afterStats.maxLevelEver).map(a=>({id:a.id,name:a.name,unlockLevel:a.unlockLevel,headUrl:a.headUrl})):[];
      const isAdminViewer=profile?.system_role==='admin';
      const diaOk=isAdminViewer||dateStr>=DIAMOND_EPOCH;
      const sumBy=(rows,key)=>rows.reduce((a,r)=>a+(Number(r[key])||0),0);
      const approvedIds=new Set(approvedMembers.map(m=>m.id));const eligibleOf=rows=>rows.filter(r=>isAdminViewer?(approvedIds.has(r.author_id)):(r.author_id===targetAuthorId&&String(r.report_date||'').slice(0,10)>=DIAMOND_EPOCH));
      const prevDiaRows=eligibleOf(performanceReports),nextDiaRows=eligibleOf(nextPerformanceReports);
      const diaContacts=diaOk?Math.max(0,Math.floor(sumBy(nextDiaRows,'contacts')/10)*10-Math.floor(sumBy(prevDiaRows,'contacts')/10)*10):0;
      const diaCloses=diaOk?Math.max(0,Math.round(sumBy(nextDiaRows,'closes')-sumBy(prevDiaRows,'closes'))*5):0;
      const diaAttendance=diaOk&&isNewDate?50:0;
      const dailyPoints=Number(pointSettings?.daily_report_points);
      DailyReward({
        memberId:targetAuthorId,
        memberName:targetAuthorId!==session.user.id?((targetMember?.full_name||'팀원')+'님'):(profile?.full_name||'플레이어'),
        reportDate:dateStr.replace(/-/g,'.'),
        xp:{total:xpTotal,attendance:xpBreak.attendance,sales:xpBreak.sales,development:xpBreak.development,salesCount:salesN,devAmount:devN,applied:inSeason},
        season:{shortLabel:afterStats.shortLabel,seasonLabel:afterStats.seasonLabel,beforeLevel:beforeStats.level,afterLevel:afterStats.level,beforeInLevel:beforeStats.currentInLevel,afterInLevel:afterStats.currentInLevel,beforePct:beforeStats.progressPct,afterPct:afterStats.progressPct,stepXp:afterStats.stepXp,maxed:afterStats.maxed,overlevelBoxes:afterStats.overlevelBoxes,boxProgressPct:afterStats.boxProgressPct,xpToNextBox:afterStats.xpToNextBox,beforePctMaxed:beforeStats.maxed?beforeStats.boxProgressPct:beforeStats.progressPct,afterPctMaxed:afterStats.maxed?afterStats.boxProgressPct:afterStats.progressPct},
        levelUp,gainedLevels:Math.max(0,afterStats.level-beforeStats.level),unlockedAvatars,
        diamonds:{total:diaAttendance+diaContacts+diaCloses,attendance:diaAttendance,contacts:diaContacts,closes:diaCloses,applied:diaOk},
        points:{amount:Number.isFinite(dailyPoints)?dailyPoints:50,eligible:dateStr>=POINTS_EPOCH},
        salesCount:salesN,
        hourKst:kstHourOf(new Date()),
      });
    }catch(rewardErr){console.error(rewardErr);N('일지를 저장했어요.');}
  }else{
    N(targetAuthorId!==session.user.id?((targetMember?.full_name||'팀원')+'님의 일지를 저장했어요.'):'일지를 저장했어요.');
  }
  try{syncRewardInbox(true);}catch{}
  try{refreshV46Daily();}catch{}
  try{refreshGoalMilestones(true);}catch{}
  }finally{DailyAiBusy(false)}
}
 async function sendRecognition(e){e.preventDefault();if(!recognitionTarget||recognitionText.trim().length<3){N('인정할 팀원과 구체적인 피드백을 입력해 주세요.');return}const{data,error}=await db.from('growth_entries').insert({author_id:session.user.id,target_user_id:recognitionTarget,entry_type:'recognition',content:recognitionText.trim()}).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();if(error){console.error(error);N('잠시 문제가 생겼어요. 다시 시도해 주세요.');return}GrowthEntries([data,...growthEntries].slice(0,12));RecognitionText('');N('팀원의 성취를 인정했어요.')}
 function startGrowthEdit(entry){EditingGrowthId(entry.id);EditingGrowthText(entry.content)}
 async function cancelGrowthEdit(){EditingGrowthId(null);EditingGrowthText('')}
 async function saveGrowthEdit(entry){const content=editingGrowthText.trim();if(content.length<3){N('내용은 3자 이상 입력해 주세요.');return}const lines=content.split('\n');const field=(label)=>{const line=lines.find(x=>x.startsWith(label+':'));return line?line.slice(label.length+1).trim():null};const{data,error}=await db.from('growth_entries').update({content,good_point:field('잘된 점'),improvement_point:field('개선점')}).eq('id',entry.id).select('*,author:profiles!growth_entries_author_id_fkey(full_name),target:profiles!growth_entries_target_user_id_fkey(full_name)').single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}GrowthEntries(growthEntries.map(x=>x.id===entry.id?data:x));EditingGrowthId(null);EditingGrowthText('');N('기록을 고쳤어요.')}
 async function deleteGrowthEntry(entry){if(entry.author_id!==session?.user?.id){N('내가 쓴 기록만 지울 수 있어요.');return}if(!(await askConfirm({message:'이 기록을 지울까요? 지우면 되돌릴 수 없어요.',confirmLabel:'지우기',cancelLabel:'그만두기'})))return;const{error}=await db.from('growth_entries').delete().eq('id',entry.id).eq('author_id',session.user.id);if(error){console.error(error);N('지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}GrowthEntries(growthEntries.filter(x=>x.id!==entry.id));if(editingGrowthId===entry.id){EditingGrowthId(null);EditingGrowthText('')}N('기록을 지웠어요.')}
 async function auth(){if(!db){N('서비스 연결 설정이 필요해요.');return}const em=String(email||'').trim();if(!em){N('이메일을 입력해 주세요.');return}if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){N('이메일 주소를 다시 확인해 주세요.');return}if(!password){N('비밀번호를 입력해 주세요.');return}if(mode==='signup'&&String(password).length<8){N('비밀번호는 8자 이상으로 정해 주세요.');return}if(mode==='signup'&&!String(name||'').trim()){N('이름을 입력해 주세요.');return}B(true);N('');try{const result=mode==='signup'?await db.auth.signUp({email,password,options:{data:{full_name:name}}}):await db.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(mode==='signup'){if(result.data?.user&&!result.data?.session)N('가입 신청이 접수됐어요. 인증 링크를 보냈으니 메일함(스팸함 포함)에서 확인해 주세요. 인증이 끝나면 관리자가 확인한 뒤 바로 시작할 수 있어요.');else N('가입 신청이 접수됐어요. 인증이 끝나면 관리자가 확인한 뒤 바로 시작할 수 있어요.')}}catch(e){console.error(e);const m=String(e?.message||'');N(mode==='signup'?(/already|registered/i.test(m)?'이미 가입된 이메일이에요. 로그인해 주세요.':'가입 신청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'):(/invalid|credentials/i.test(m)?'이메일 또는 비밀번호가 맞지 않아요.':'로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.'))}finally{B(false)}}
 // 무료 규칙 기반 코칭: 외부 AI API를 호출하지 않고 KR 수치와 기간으로 즉시 안내합니다.
 useEffect(()=>{CoachByKR({});CoachBusy(false)},[selected?.id]);
 const krIsLower=k=>k.measurement_direction==='lower'||(k.baseline_value!==null&&k.baseline_value!==undefined&&k.target_value!==null&&k.target_value!==undefined&&Number(k.target_value)<Number(k.baseline_value));const krHasCheckin=k=>checkinHistory.some(row=>row.key_result_id===k.id);const isCommonKR=k=>k.is_common===true||k.is_shared===true||k.objective?.is_common===true||!k.owner_id||/^(공통|팀 공통|지점 공통)/.test(String(k.title||''))||/^(공통|팀 공통|지점 공통)/.test(String(k.objective?.title||''));const krIsBeforeStart=(k,o=k.objective)=>{if(!o?.start_date)return false;const today=new Date();today.setHours(0,0,0,0);return today<new Date(o.start_date+'T00:00:00')};const krDaysUntilStart=(k,o=k.objective)=>{if(!o?.start_date)return null;const today=new Date();today.setHours(0,0,0,0);return Math.max(0,Math.ceil((new Date(o.start_date+'T00:00:00')-today)/86400000))};const krProgress=k=>{if(k.auto_pending)return 0;if(k.target_value===null||k.target_value===undefined||k.target_value===''||k.current_value===null||k.current_value===undefined||k.current_value==='')return null;const target=Number(k.target_value),current=Number(k.current_value),lower=krIsLower(k);if(!Number.isFinite(target)||!Number.isFinite(current))return null;if(lower){if(current<=target)return 100;const rawStart=k.baseline_value??k.start_value;if(rawStart===null||rawStart===undefined||rawStart==='')return null;const start=Number(rawStart);if(!Number.isFinite(start)||start<=target)return null;return Math.min(99,Math.max(0,Math.round((start-current)/(start-target)*10000)/100));}return target<=0?(current>=target?100:0):Math.round(Math.max(0,Math.min(100,current/target*100))*100)/100;};const krProgressLabel=(k,o=k.objective)=>krIsBeforeStart(k,o)&&!krHasCheckin(k)&&(k.current_value===null||k.current_value===undefined||k.current_value==='')?'—':krProgress(k)===null?'—':krProgress(k)+'%';const krStatusClass=(k,o=k.objective)=>krProgressLabel(k,o)==='—'?'status-gray':krProgress(k)>=80?'status-emerald':krProgress(k)>=50?'status-blue':krProgress(k)>0?'status-amber':'status-gray';
 const krAutoValueText=k=>{if(k?.auto_pending)return '—';const v=Number(k?.current_value);if(!Number.isFinite(v))return '—';return String(Math.round(v*100)/100)};const krAutoBadgeTitle=k=>[k?.auto_label,k?.auto_formula,k?.auto_detail].filter(Boolean).join(' · ');
 const krGuidance=(k,objective=null)=>{
  const target=Number(k.target_value)||0,current=Number(k.current_value)||0,pct=krProgress(k),lower=krIsLower(k),unit=k.unit||'',baseline=Number(k.baseline_value??current);
  const today=new Date();today.setHours(0,0,0,0);
  const start=(objective?.start_date||k.start_date)?new Date((objective?.start_date||k.start_date)+'T00:00:00'):null;
  const end=k.end_date?new Date(k.end_date+'T23:59:59'):null;
  const daysLeft=end?Math.ceil((end-today)/86400000):null;
  const totalDays=start&&end?Math.max(1,Math.ceil((end-start)/86400000)):null;
  const elapsed=start&&totalDays?Math.max(0,Math.min(1,(today-start)/86400000/totalDays))*100:null;
  if(start&&today<start){const days=Math.ceil((start-today)/86400000);return{level:'neutral',title:'시작 전 (D-'+days+')',message:'목표 시작일까지 '+days+'일 남았어요. 시작 전에 준비물과 동선, 실행 과제 담당자를 미리 챙겨 둬요.'};}
  if(pct===null)return{level:'neutral',title:'미입력',message:'아직 체크인 전이에요. 오늘 시도 횟수와 컨택 수부터 적으면 흐름이 보여요.'};
  if(pct>=100)return{level:'good',title:'목표 달성',message:lower?'현재 '+current+unit+'로 목표 '+target+unit+' 이하를 달성했어요. 같은 페이스를 유지하며 다시 올라가지 않게 점검해요.':'목표 수치를 달성했어요. 후원자분이 만족하고 오래 이어지는지 돌아보고, 잘 통한 한 마디를 적어 다음 목표에 써먹어요.'};
  if(lower){
   const gap=Math.max(0,current-target),reduction=baseline-current;
   if(current>baseline)return{level:'danger',title:'제로율 악화',message:'시작 기준보다 현재 '+current+unit+'로 '+(current-baseline)+unit+' 높아졌어요. 원인 구간을 나눠 보고 오늘 바로 할 개선 행동 하나를 정해요.'};
   if(daysLeft!==null&&daysLeft<0)return{level:'danger',title:'기간 초과 · '+Math.abs(daysLeft)+'일',message:'목표보다 '+gap+unit+' 높아요. 원인을 확인하고 새 완료일을 함께 정해요.'};
   if(daysLeft!==null&&daysLeft<=3)return{level:'danger',title:'마감 '+daysLeft+'일 전',message:'현재 '+current+unit+'에서 '+target+unit+' 이하로 '+gap+unit+' 더 낮춰야 해요. 큰 원인부터 막고 매일 수치를 확인해요.'};
   if(daysLeft!==null&&daysLeft>0){const daily=gap/daysLeft; if(elapsed!==null&&pct+10<elapsed)return{level:'warning',title:'제로율 개선 속도 부족',message:'기간 경과율 '+Math.round(elapsed)+'% 대비 개선 달성률 '+Math.round(pct)+'%예요. 남은 '+gap+unit+'을 줄이려면 하루 평균 '+daily.toFixed(2)+unit+'씩 필요해요. 원인별 담당자와 조치를 정해요.'};}
   if(reduction<=0)return{level:'warning',title:'개선 시작 필요',message:'아직 시작 기준값에서 줄지 않았어요. 제로를 만드는 주요 원인 세 가지를 찾고 가장 큰 원인부터 없애요.'};
   if(daysLeft!==null&&daysLeft>0)return{level:'neutral',title:'개선 진행 중',message:'시작 대비 '+reduction+unit+' 낮아졌고 목표까지 '+gap+unit+' 남았어요. 지금 페이스를 지키며 재발 여부를 주기적으로 확인해요.'};
   return{level:'neutral',title:'측정 기간 확인',message:'시작 기준 '+baseline+unit+', 현재 '+current+unit+', 목표 '+target+unit+'예요. 시작일과 종료일을 정하면 필요한 개선 속도를 계산할 수 있어요.'};
  }
  const remaining=Math.max(0,target-current);
  if(daysLeft!==null&&daysLeft<0)return{level:'danger',title:'기간 초과',message:Math.abs(daysLeft)+'일 지났지만 달성률 '+Math.round(pct)+'%예요. 남은 목표량 '+remaining+unit+'을 기준으로 완료 계획을 다시 세워요.'};
  if(daysLeft!==null&&daysLeft<=3)return{level:'danger',title:'마감 '+daysLeft+'일 전',message:'남은 목표량 '+remaining+unit+'을 남은 기간으로 나눠 매일 할 실행량을 정하고 점검해요.'};
  if(daysLeft!==null&&daysLeft<=7&&pct<80)return{level:'warning',title:'마감 임박',message:'마감까지 '+daysLeft+'일, 달성률 '+Math.round(pct)+'%예요. 쉬는 시간을 줄이고 핵심 활동에 집중해요.'};
  if(elapsed!==null&&pct+10<elapsed)return{level:'warning',title:'진행 속도 저하',message:'기간 경과율 '+Math.round(elapsed)+'% 대비 달성률 '+Math.round(pct)+'%예요. 시도 횟수를 늘리거나 병목을 없애요.'};
  if(elapsed!==null&&pct>=elapsed+10)return{level:'good',title:'계획보다 빠른 진행',message:'지금 페이스를 유지하고 잘 통한 방식을 기록해 이어 가요.'};
  if(!start||!end)return{level:'neutral',title:'기간 설정 권장',message:'시작일과 종료일을 정하면 마감 위험과 진행 속도를 볼 수 있어요.'};
  if(pct<30)return{level:'warning',title:'초기 추진 필요',message:'이번 주에 끝낼 작은 실행 하나를 정하고 담당자·완료 시점을 분명히 해요.'};
  return{level:'neutral',title:'정상 진행',message:'같은 페이스로 꾸준히 실적을 갱신하고 다음 점검일까지 필요한 실행량을 확인해요.'};
 };
 const progress=o=>{const a=(o.key_results||[]).map(k=>krProgress(k)).filter(v=>v!==null);return a.length?Math.round(a.reduce((sum,v)=>sum+v,0)/a.length):null};const adminViewMember=admin&&viewUserId?(directoryMembers.find(m=>m.id===viewUserId)||null):null;const viewingOther=admin&&!!adminViewMember&&adminViewMember.id!==session?.user?.id;const dashUserId=viewingOther?adminViewMember.id:session?.user?.id;const dashMember=viewingOther?adminViewMember:profile;const canManageKR=k=>admin||selected?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(selected?.team_id));const visibleTeamIds=useMemo(()=>{const ids=new Set();if(profile?.team_id){ids.add(profile.team_id);let changed=true;while(changed){changed=false;for(const team of teams){if(team.parent_team_id&&ids.has(team.parent_team_id)&&!ids.has(team.id)){ids.add(team.id);changed=true;}}}}return ids;},[teams,profile?.team_id]);const readableTeamIds=useMemo(()=>{const ids=new Set(visibleTeamIds);let cursor=teams.find(t=>t.id===profile?.team_id);while(cursor?.parent_team_id&&!ids.has(cursor.parent_team_id)){ids.add(cursor.parent_team_id);cursor=teams.find(t=>t.id===cursor.parent_team_id);}return ids;},[teams,profile?.team_id,visibleTeamIds]);const branchTeamIds=useMemo(()=>{const ids=new Set();if(!profile?.team_id)return ids;const rootOf=id=>{let cur=teams.find(t=>t.id===id);let guard=0;while(cur?.parent_team_id&&guard++<10)cur=teams.find(t=>t.id===cur.parent_team_id);return cur?.id||null;};const myRoot=rootOf(profile.team_id);if(!myRoot)return ids;for(const t of teams){if(rootOf(t.id)===myRoot)ids.add(t.id);}return ids;},[teams,profile?.team_id]);const scoped=useMemo(()=>admin?autoObjectives:autoObjectives.filter(o=>o.owner_id===session?.user?.id||readableTeamIds.has(o.team_id)||branchTeamIds.has(o.team_id)),[autoObjectives,admin,session,readableTeamIds,branchTeamIds]);const visible=scoped.filter(o=>o.objective_status!=='completed');const history=scoped.filter(o=>o.objective_status==='completed');const coachingItems=visible.flatMap(o=>(o.key_results||[]).map(k=>({...krGuidance(k,o),objectiveId:o.id,objectiveTitle:o.title,krTitle:k.title,progress:krProgress(k)}))).sort((a,b)=>({danger:0,warning:1,good:2,neutral:3}[a.level]-({danger:0,warning:1,good:2,neutral:3}[b.level])));const weeklyKR=visible.flatMap(o=>(o.key_results||[]).map(k=>({id:k.id,title:k.title,objectiveTitle:o.title,progress:krProgress(k),current:k.current_value,target:k.target_value,unit:k.unit||'',direction:k.measurement_direction||'higher'})));const weeklyProgressValues=weeklyKR.map(k=>k.progress).filter(v=>v!==null);const weeklyKRAvg=weeklyProgressValues.length?Math.round(weeklyProgressValues.reduce((sum,v)=>sum+v,0)/weeklyProgressValues.length):null;const dashboardKRs=visible.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o})));const homeKRs=homeKRFilter==='all'?dashboardKRs:homeKRFilter==='auto'?dashboardKRs.filter(k=>k.auto===true):homeKRFilter==='manual'?dashboardKRs.filter(k=>!k.auto):homeKRFilter==='shared'?dashboardKRs.filter(isCommonKR):homeKRFilter==='mine'?dashboardKRs.filter(k=>k.owner_id===dashUserId):dashboardKRs.filter(k=>k.objective.id===homeKRFilter);const dashboardInitiatives=dashboardKRs.flatMap(k=>(k.initiatives||[]).map(i=>({...i,key_result_id:k.id,key_result_title:k.title,objective_title:k.objective.title,objective:k.objective})));const homeInitiativeRows=dashboardInitiatives.filter(i=>{if(homeInitiativeFilter==='all')return true;if(homeInitiativeFilter==='completed')return i.status==='completed';if(homeInitiativeFilter==='mine')return i.assigned_to===dashUserId&&i.status!=='completed';return i.status!=='completed'}).sort((a,b)=>{const da=initiativeDue(a),dbb=initiativeDue(b);return da.rank-dbb.rank||(a.due_date||'9999').localeCompare(b.due_date||'9999')});const pendingHomeInitiatives=homeInitiativeRows.filter(i=>i.status!=='completed');const completedHomeInitiatives=homeInitiativeRows.filter(i=>i.status==='completed');const championObjectives=visible.filter(o=>o.teams?.name==='챔피언');const voiceObjectives=visible.filter(o=>o.teams?.name==='보이스');const nearGoalKRs=dashboardKRs.filter(k=>krProgress(k)>=80&&krProgress(k)<100).sort((a,b)=>krProgress(b)-krProgress(a)).slice(0,3).sort((a,b)=>(a.owner_id===dashUserId?1:0)-(b.owner_id===dashUserId?1:0));const currentWeekStart=new Date();currentWeekStart.setHours(0,0,0,0);currentWeekStart.setDate(currentWeekStart.getDate()-((currentWeekStart.getDay()+6)%7));const thisWeekCheckins=checkinHistory.filter(row=>new Date(row.created_at)>=currentWeekStart);const weeklyGrowthRows=dashboardKRs.map(k=>{const rows=thisWeekCheckins.filter(row=>row.key_result_id===k.id);if(!rows.length||!k.owner_id)return null;const first=rows[0],last=rows[rows.length-1],before=krProgress({...k,current_value:first.previous_value}),after=krProgress({...k,current_value:last.current_value});return before===null||after===null?null:{...k,growth:Math.round((after-before)*100)/100}}).filter(k=>k&&k.growth>0);const weeklyGrowthKRs=[...weeklyGrowthRows.reduce((groups,k)=>{const rows=groups.get(k.owner_id)||[];rows.push(k);groups.set(k.owner_id,rows);return groups},new Map()).entries()].map(([owner_id,rows])=>({id:owner_id,owner_id,growth:Math.round(rows.reduce((sum,k)=>sum+k.growth,0)*100)/100,title:rows.map(k=>k.title).join(' · '),streak:Math.max(...rows.map(k=>krCheckinStreak(k.id)))})).sort((a,b)=>b.growth-a.growth).slice(0,3);const weeklyMissingKRs=dashboardKRs.filter(k=>k.owner_id&&!thisWeekCheckins.some(row=>row.key_result_id===k.id)).sort((a,b)=>(directoryMembers.find(m=>m.id===a.owner_id)?.full_name||'').localeCompare(directoryMembers.find(m=>m.id===b.owner_id)?.full_name||''));const championRates=championObjectives.map(progress).filter(v=>v!==null);const dashboardAverage=championRates.length?Math.round(championRates.reduce((sum,v)=>sum+v,0)/championRates.length):null;const filteredHomeKRs=homeKRs.filter(k=>!homeKRQuery.trim()||[k.title,k.objective?.title,directoryMembers.find(m=>m.id===k.owner_id)?.full_name||''].some(v=>String(v).toLocaleLowerCase().includes(homeKRQuery.trim().toLocaleLowerCase()))).sort((a,b)=>(krProgressLabel(a,a.objective)==='—'?0:krProgress(a)>=100?2:1)-(krProgressLabel(b,b.objective)==='—'?0:krProgress(b)>=100?2:1)||krProgress(a)-krProgress(b)||a.title.localeCompare(b.title));const reportRows=dashboardKRs.filter(k=>(reportOwner==='all'||k.owner_id===reportOwner)&&(!reportSearch.trim()||[k.title,k.objective.title,directoryMembers.find(m=>m.id===k.owner_id)?.full_name||''].some(v=>String(v).toLocaleLowerCase().includes(reportSearch.trim().toLocaleLowerCase())))).sort((a,b)=>reportSort==='owner'?(directoryMembers.find(m=>m.id===a.owner_id)?.full_name||'').localeCompare(directoryMembers.find(m=>m.id===b.owner_id)?.full_name||''):reportSort==='name'?a.title.localeCompare(b.title):reportSort==='high'?(krProgress(b)??-1)-(krProgress(a)??-1):(krProgress(a)??-1)-(krProgress(b)??-1));const weeklyReflections=growthEntries.filter(e=>e.entry_type==='reflection');const weeklyRecognitions=growthEntries.filter(e=>e.entry_type==='recognition');const canBrowseGrowthMembers=true;const growthMemberOptions=members.filter(m=>m.status==='approved'&&(canBrowseGrowthMembers||m.id===session?.user?.id));const selectedGrowthMemberId=canBrowseGrowthMembers?(growthMemberId||growthMemberOptions.find(m=>m.id===session?.user?.id)?.id||growthMemberOptions[0]?.id||''):(session?.user?.id||'');const selectedGrowthMember=growthMemberOptions.find(m=>m.id===selectedGrowthMemberId)||directoryMembers.find(m=>m.id===selectedGrowthMemberId)||(selectedGrowthMemberId===session?.user?.id?profile:null);const localDate=d=>d.toLocaleDateString('en-CA');const memberReportRows=performanceReports.filter(r=>r.author_id===selectedGrowthMemberId);const latestReportDate=memberReportRows.reduce((latest,r)=>r.report_date&&r.report_date>latest?r.report_date:latest,'');const kstTodayStr=kstDateString(new Date());const kstMonthNow=kstTodayStr.slice(0,7);const latestMonth=latestReportDate?latestReportDate.slice(0,7):kstMonthNow;
 // v52: 로비·스탯·도감의 기준 월은 언제나 이번 달(KST) — 지난달 실적은 월 선택기에서만 본다 (1/1에 12월 목표, 2/1에 1월 목표 고정 방지)
 const selectedGrowthMonth=growthMonth||kstMonthNow;
 const availableGrowthMonths=[...new Set([kstMonthNow,selectedGrowthMonth,...memberReportRows.map(r=>String(r.report_date||'').slice(0,7)).filter(x=>/^\d{4}-\d{2}$/.test(x))])].sort((a,b)=>b.localeCompare(a));const monthlyPerformanceReports=memberReportRows.filter(r=>String(r.report_date||'').startsWith(selectedGrowthMonth));const myDashboardKRs=dashboardKRs.filter(k=>k.owner_id===dashUserId);const myDashboardRates=myDashboardKRs.map(k=>krProgress(k)).filter(v=>v!==null);const myDashboardAverage=myDashboardRates.length?Math.round(myDashboardRates.reduce((sum,v)=>sum+v,0)/myDashboardRates.length):null;const myDashboardInitiatives=dashboardInitiatives.filter(i=>i.assigned_to===dashUserId);const myDashboardInitiativeDone=myDashboardInitiatives.filter(i=>i.status==='completed').length;const objectiveThemeList=['indigo','violet','teal','amber','rose','cyan'];const objectiveIdentity=(()=>{const map={};const curQ=kstQuarterOf(new Date());const pick=name=>visible.filter(o=>o.teams?.name===name).map((o,i)=>({o,i})).sort((a,b)=>(String(a.o.period||'')===curQ?0:1)-(String(b.o.period||'')===curQ?0:1)||String(a.o.created_at||'').localeCompare(String(b.o.created_at||''))||b.i-a.i);const champ=pick('챔피언');champ.forEach(({o},i)=>{map[o.id]={code:'O'+(i+1),theme:objectiveThemeList[i%objectiveThemeList.length],index:i};});const voice=pick('보이스');voice.forEach(({o},i)=>{map[o.id]={code:voice.length>1?'보이스'+(i+1):'보이스',theme:'amber',index:i};});const others=visible.filter(o=>!['챔피언','보이스'].includes(o.teams?.name));others.sort((a,b)=>(String(a.period||'')===curQ?0:1)-(String(b.period||'')===curQ?0:1)||String(a.created_at||'').localeCompare(String(b.created_at||''))||0);others.forEach((o,i)=>{map[o.id]={code:'O'+(champ.length+i+1),theme:objectiveThemeList[(champ.length+i)%objectiveThemeList.length],index:i};});return map;})();
 // v52: 개인 월 목표 단일 소스 = O1 개인 '월 개발 N만원' KR target_value (없으면 자동 산출 폴백)
 const krMonthlyTargetOf=uid=>{const kr=findO1PersonalKr(autoObjectives,uid);const v=kr?Number(kr.target_value):NaN;return Number.isFinite(v)&&v>0?v:null;};
 const monthlyProgress=getEffectiveMonthlyProgress(monthlyPerformanceReports,selectedGrowthMonth,memberReportRows,krMonthlyTargetOf(selectedGrowthMemberId));
 const progressForReport=(report)=>{if(!report)return null;const rm=String(report.report_date||'').slice(0,7);const authorRows=performanceReports.filter(r=>r.author_id===report.author_id);const rowsForMonth=authorRows.filter(r=>String(r.report_date||'').startsWith(rm));return getEffectiveMonthlyProgress(rowsForMonth,rm,authorRows,krMonthlyTargetOf(report.author_id));};
 const monthlyGaugeHint=monthlyProgress.sourceDate?`1일~말일 기준 · ${monthlyProgress.sourceDate.slice(5).replace('-','.')}까지 실측 ${monthlyProgress.actual??'-'}만원 / 목표 ${monthlyProgress.target??'-'}만원${monthlyProgress.targetBasis?' · '+monthlyProgress.targetBasis:''}`:`1일~말일 기준${monthlyProgress.targetBasis?' · '+monthlyProgress.targetBasis:''}`;
 const weeklyGoalProgress=(()=>{const target=monthlyProgress.target;if(target===null||target===undefined||!(target>0))return null;const todayKst=kstDateString(new Date());const currentYm=todayKst.slice(0,7);const ym=String(selectedGrowthMonth||currentYm);let refDate=todayKst;if(ym<currentYm){const [y,m]=ym.split('-').map(Number);if(!y||!m)return null;refDate=addDaysStr(ym+'-01',new Date(Date.UTC(y,m,0)).getUTCDate()-1);}else if(ym>currentYm){refDate=ym+'-01';}const wp=getWeeklyPace({reports:memberReportRows,uid:selectedGrowthMemberId,today:refDate,monthTarget:target});if(!wp)return null;return {actual:wp.actual,weeklyTarget:wp.weeklyTarget,pct:wp.pct,start:wp.weekStart,end:wp.weekEnd,source:'auto'};})();
 const growthViewRef=useRef('');growthViewRef.current=selectedGrowthMemberId+'|'+selectedGrowthMonth;
 const monthlyLatestDate=[...monthlyPerformanceReports].sort((a,b)=>String(a.report_date).localeCompare(String(b.report_date))).at(-1)?.report_date||'';
 const monthlyDaysLeft=(()=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(monthlyLatestDate);if(!m)return null;const ref=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));const end=new Date(Date.UTC(+m[1],+m[2],0));return Math.max(0,Math.ceil((end-ref)/86400000)+1)})();
 const monthlyProgressNote=(()=>{const actual=monthlyProgress.actual,target=monthlyProgress.target;if(actual===null||target===null||monthlyDaysLeft===null)return null;const remaining=Math.max(0,target-actual);if(remaining>0)return monthlyDaysLeft>0?`월간 목표까지 ${formatGrowthMemoText(remaining)}만원 남았고, 남은 ${monthlyDaysLeft}일 동안 하루 평균 ${formatGrowthMemoText(Math.ceil(remaining/monthlyDaysLeft*10)/10)}만원이 필요해요.`:`월간 목표까지 ${formatGrowthMemoText(remaining)}만원 남았어요.`;return `월간 목표 ${formatGrowthMemoText(target)}만원을 이미 달성했어요.${monthlyDaysLeft>0?' 남은 '+monthlyDaysLeft+'일 동안 초과 달성에 도전해 보세요.':''}`})();
 const allTitleKRs=autoObjectives.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o})));
 const approvedTitleMembers=members.filter(m=>m.status==='approved');
 const publicRosterById=useMemo(()=>Object.fromEntries((publicRoster||[]).map(r=>[r.user_id,r])),[publicRoster]);
 const titleDataByMember={...Object.fromEntries((publicRoster||[]).filter(r=>!approvedTitleMembers.some(m=>m.id===r.user_id)).map(r=>[r.user_id,titlesFromUnlockedIds(r.unlocked_title_ids||[],titleExtrasByMember[r.user_id]||null)])),...Object.fromEntries(approvedTitleMembers.map(m=>[m.id,calculateFieldTitles(m,allTitleKRs,performanceReports,approvedTitleMembers,allTitleKRs,performanceReports,checkinHistory,new Date(),selectedGrowthMonth,titleLeaderboard,titleExtrasByMember[m.id]||null)]))};
 const avatarAssignments=useMemo(()=>assignAvatars(approvedTitleMembers,performanceReports),[members,performanceReports]);
 const avatarIdOf=uid=>{const pub=publicRosterById[uid];if(pub&&!admin&&uid!==session?.user?.id&&!avatarOverrides[uid]&&pub.avatar_id)return pub.avatar_id;const raw=resolveAvatarId(uid,avatarAssignments,avatarOverrides);const m=approvedTitleMembers.find(x=>x.id===uid);const st=seasonStatsByMember[uid];return resolveEquippedAvatarId(uid,raw,st?st.maxLevelEver:1,m?.system_role==='admin');};
 const changeAvatar=(uid,id)=>{const m=approvedTitleMembers.find(x=>x.id===uid);const st=seasonStatsByMember[uid]||defaultSeasonStats(new Date());const chosen=getAvatar(id);if(m?.system_role!=='admin'&&!isAvatarSelectable(chosen,st.maxLevelEver,false)){N(chosen.name+'는 '+st.shortLabel+' Lv.'+chosen.unlockLevel+'에 해금돼요 · 지금 최고 Lv.'+st.maxLevelEver);return false;}const next=recordAvatarOverride(uid,id);AvatarOverrides(next);N(chosen.name+' 캐릭터로 바꿨어요.');return true;};
 const homeFeedTitlesByMember=useMemo(()=>{const krs=autoObjectives.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o})));const mem=members.filter(m=>m.status==='approved');const out={};const nowD=new Date();const fallbackMonth=kstMonthString(nowD);for(const m of mem){const latest=performanceReports.filter(r=>r.author_id===m.id).reduce((v,r)=>{const d=String(r.report_date||'').slice(0,10);return d>v?d:v;},'');const month=latest?latest.slice(0,7):fallbackMonth;out[m.id]=calculateFieldTitles(m,krs,performanceReports,mem,krs,performanceReports,checkinHistory,nowD,month,titleLeaderboard,titleExtrasByMember[m.id]||null);}return out;},[performanceReports,titleLeaderboard,checkinHistory,autoObjectives,members,titleExtrasByMember]);
 const localHomeFeed=buildHomeFeed({members:approvedTitleMembers,reports:performanceReports,titlesByMember:homeFeedTitlesByMember,orders:pointsData.orders||[],avatarIdOf,titleLeaderboard,now:new Date(),viewerId:session?.user?.id,isAdmin:admin});
 const publicHomeFeedItems=publicFeedToHomeItems(publicFeed,publicRosterById,new Date());
 const homeFeed=mergeHomeFeeds(localHomeFeed,publicHomeFeedItems,{viewerId:session?.user?.id,isAdmin:admin,limit:5});
 const newsFeed=mergeHomeFeeds(localHomeFeed,publicHomeFeedItems,{viewerId:session?.user?.id,isAdmin:admin,limit:20});
 const profileModalMemberOf=(uid)=>{if(!uid)return null;const m=approvedTitleMembers.find(x=>x.id===uid);if(m){const tt=titleDataByMember[m.id]||[];const rep=selectRepresentativeTitle(tt,m.id===session?.user?.id?equippedTitle:null);const st=seasonStatsByMember[m.id]||defaultSeasonStats(new Date());const mr=performanceReports.filter(r=>r.author_id===m.id);const latest=mr.reduce((v,r)=>String(r.report_date||'').slice(0,7)>v?String(r.report_date||'').slice(0,7):v,'');return{id:m.id,name:m.full_name||m.email||'팀원',teamName:teamNameOf(m.team_id),avatarId:avatarIdOf(m.id),ovr:memberOvrMap[m.id]??null,seasonStats:st,representative:rep,unlockedTitleCount:tt.filter(t=>t.unlocked).length,totalTitleCount:tt.length,stats6:computePlayerStats6(latest?mr.filter(r=>String(r.report_date||'').startsWith(latest)):[])};}const pr=publicRosterById[uid];if(!pr)return null;const tt=titleDataByMember[uid]||titlesFromUnlockedIds(pr.unlocked_title_ids||[],titleExtrasByMember[uid]||null);const rep=titleDefById(pr.representative_title_id,titleExtrasByMember[uid]||null)||null;const st=seasonStatsFromPublic(pr.season_level,pr.season_xp);return{id:uid,name:pr.full_name||'팀원',teamName:pr.team_name||'팀 미배정',avatarId:avatarIdOf(uid),ovr:pr.ovr??null,seasonStats:st,representative:rep,unlockedTitleCount:(pr.unlocked_title_ids||[]).length,totalTitleCount:TITLE_DEFS.length,stats6:Array.isArray(pr.stats_6)?pr.stats_6:null};};
 const myTitles=titleDataByMember[dashUserId]||[];
 const myRepresentative=selectRepresentativeTitle(myTitles,viewingOther?null:equippedTitle);
 const lockedNext=pickNextTitle(myTitles,selectedGrowthMonth,new Date());
 // 🧪 보상 미리보기 모드 (?preview_rewards=1 · 관리자 전용 · 100% 클라이언트 메모리 · DB 무변경)
 const previewMode=admin&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('preview_rewards')==='1';
 const previewUid=session?.user?.id||'';
 const previewTitles=(()=>{if(!previewMode||!previewUid)return [];const list=titleDataByMember[previewUid]||[];const out=[];for(const id of ['no_zero_week','nomad']){const t=list.find(x=>x.id===id);if(t)out.push(t);}if(out.length<2){const rest=list.filter(t=>!out.some(p=>p.id===t.id)).sort((a,b)=>Number(b.unlocked)-Number(a.unlocked)||b.progress-a.progress);out.push(...rest.slice(0,2-out.length));}return out.slice(0,2);})();
 const previewTitleIds=previewTitles.map(t=>t.id);
 const previewKr=(()=>{if(!previewMode)return null;const all=visible.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o}))).filter(k=>String(k.objective?.period||'2027-Q1')>='2027');return all.find(k=>k.owner_id===previewUid)||all[0]||null;})();
 const previewKrEventKey=previewKr?('preview:kr:'+previewKr.id):'';
 const previewTitleActive=t=>previewMode&&previewTitleIds.includes(t.id)&&!previewClaimed.includes(PREVIEW_TITLE_KEY(t.id));
 const myReportRows=performanceReports.filter(r=>r.author_id===dashUserId);
 const myLatestReportMonth=myReportRows.reduce((latest,r)=>{const d=String(r.report_date||'').slice(0,7);return d>latest?d:latest},'');
 const myOvr=computePlayerOvr(myLatestReportMonth?myReportRows.filter(r=>String(r.report_date||'').startsWith(myLatestReportMonth)):[]);
 const activeRaceTab=nearGoalKRs.length>0?(raceTab==='growth'&&weeklyGrowthKRs.length>0?'growth':'near'):'growth';
 const adminPreviewMembers=approvedTitleMembers.filter(m=>m.id!==session?.user?.id).sort((a,b)=>{const ta=teams.find(t=>t.id===a.team_id)?.name||'',tb=teams.find(t=>t.id===b.team_id)?.name||'';return ta.localeCompare(tb,'ko')||String(a.full_name||'').localeCompare(String(b.full_name||''),'ko')});const badgeFor=(memberId)=>{const chosen=selectRepresentativeTitle(titleDataByMember[memberId]||[],memberId===session?.user?.id?equippedTitle:null);return chosen?<em className={'field-title-pill '+chosen.tier}>{chosen.emoji} {chosen.name}</em>:null};
 const equipTitle=(id)=>{EquippedTitle(id);try{localStorage.setItem('champions-equipped-title',id)}catch{}};
 // v62 ⑧: 칭호 도감은 항상 로그인한 '내 칭호 도감'만 — 팀원 필터 삭제
 const openTitleBook=(memberId)=>{TitleDetailId('');TitleBookMemberId(memberId||session?.user?.id||'');window.history.pushState({...window.history.state,championsTitleBook:true},'','#title-book');TitleBookOpen(true)};
 const closeTitleBook=()=>{TitleDetailId('');if(window.history.state?.championsTitleBook)window.history.back();else TitleBookOpen(false)};
 const openRewardInboxFromBook=()=>{TitleDetailId('');TitleBookOpen(false);setRewardInboxOpen(true);};
 const titleBookMember=directoryMembers.find(m=>m.id===titleBookMemberId)||(titleBookMemberId===session?.user?.id?profile:null);
 const titleBookTitles=titleDataByMember[titleBookMemberId]||[];
 const titleBookIsMine=titleBookMemberId===session?.user?.id;
 const titleBookRepresentative=selectRepresentativeTitle(titleBookTitles,titleBookIsMine?equippedTitle:null);
 const titleDetail=titleBookTitles.find(t=>t.id===titleDetailId)||null;
 const titleRarityRank={LEGEND:4,EPIC:3,RARE:2,NORMAL:1};
 useEffect(()=>{if(!titleBookOpen)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';const onKeyDown=e=>{if(e.key!=='Escape')return;if(titleDetailId){e.stopPropagation();TitleDetailId('')}else closeTitleBook()};const onPopState=()=>{TitleDetailId('');TitleBookOpen(false)};window.addEventListener('keydown',onKeyDown);window.addEventListener('popstate',onPopState);return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',onKeyDown);window.removeEventListener('popstate',onPopState)}},[titleBookOpen,titleDetailId]);
const growthSourceSignature=rows=>JSON.stringify([...rows].map(r=>({id:r.id,report_date:r.report_date,monthly_actual:r.monthly_actual,monthly_target:r.monthly_target,weekly_actual:r.weekly_actual,weekly_target:r.weekly_target,sales:r.sales,field_hours:r.field_hours,development_amount:r.development_amount,contacts:r.contacts,closes:r.closes,good_point:r.good_point,improvement_point:r.improvement_point,location:r.location,campaign:r.campaign,last_codes:r.last_codes})).sort((a,b)=>String(a.id).localeCompare(String(b.id))))+'|monthly-coach-payload-v13-dev-target-calendar';const selectedMonthLatestDate=monthlyPerformanceReports.reduce((latest,r)=>r.report_date&&r.report_date>latest?r.report_date:latest,'');const reportReferenceDate=selectedMonthLatestDate?new Date(Number(selectedMonthLatestDate.slice(0,4)),Number(selectedMonthLatestDate.slice(5,7))-1,Number(selectedMonthLatestDate.slice(8,10))):new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);reportReferenceDate.setHours(0,0,0,0);const monthStartDate=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);const monthEndDate=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7)),0);const monthRange=monthStartDate.toLocaleDateString('ko-KR',{month:'long'})+' 전체';const rateFor=(actual,target)=>Number(target)>0?Math.round(Number(actual||0)/Number(target)*100):0;
 const goalToday=new Date(reportReferenceDate);
 const goalWeekStart=new Date(goalToday);goalWeekStart.setDate(goalWeekStart.getDate()-((goalWeekStart.getDay()+6)%7));
 const goalWeekEnd=new Date(goalWeekStart);goalWeekEnd.setDate(goalWeekEnd.getDate()+6);
 // 월간 분석은 선택한 달의 1일부터 말일까지 집계합니다.
 const goalMonthStart=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7))-1,1);
 const goalMonthEnd=new Date(Number(selectedGrowthMonth.slice(0,4)),Number(selectedGrowthMonth.slice(5,7)),0);
 const summarizeGoalProgress=(rows,actualKey,targetKey)=>{
  if(actualKey==='monthly_actual'){
   // 월간 목표는 1일~말일 실측 개발액 합계(이상치 제외)를 자동 산출 목표로 나눠 집계합니다.
   const rowsByMember=new Map();
   rows.forEach(r=>{const key=r.author_id||r.id;if(!rowsByMember.has(key))rowsByMember.set(key,[]);rowsByMember.get(key).push(r)});
   const latest=[...rowsByMember.entries()].map(([key,list])=>{const allForMember=memberReportRows.filter(r=>String(r.author_id||r.id)===String(key));const eff=getEffectiveMonthlyProgress(list,selectedGrowthMonth,allForMember.length?allForMember:memberReportRows,krMonthlyTargetOf(String(key)));if(eff.target===null||eff.actual===null)return null;return {...list[0],monthly_actual:eff.actual,monthly_target:eff.target,monthly_rate:eff.ratePercent,monthly_basis:eff.targetBasis,monthly_new_cycle_actual:eff.newCycleActual,monthly_new_cycle_rate:eff.newCycleRatePercent}}).filter(Boolean);
   const valid=latest.filter(r=>Number(r[targetKey]||0)>0);
   const totalActual=valid.reduce((sum,r)=>sum+Number(r[actualKey]||0),0);
   const totalTarget=valid.reduce((sum,r)=>sum+Number(r[targetKey]||0),0);
   const achieved=valid.filter(r=>Number(r[actualKey]||0)>=Number(r[targetKey])).length;
   return {members:latest,valid,totalActual,totalTarget,remaining:Math.max(0,totalTarget-totalActual),rate:totalTarget?Math.round(totalActual/totalTarget*100):0,achieved,below:Math.max(0,valid.length-achieved)};
  }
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
 const goalInsight=(summary,label)=>!summary.valid.length?label+' 목표 데이터가 아직 충분하지 않아요.':summary.rate>=100?label+' 목표를 달성했어요! 지금 성과를 지키면서 다음 목표를 준비해요.':label+' 목표까지 '+summary.remaining.toLocaleString('ko-KR')+'이 남았어요. 남은 기간 동안 부족한 부분에 오늘 바로 할 행동 하나를 정해 보세요.';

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
   if(gapDays<=2&&increases.length>0)riseEvents.push({previous_date:previous.date,date:current.date,gap_days:gapDays,previous_location:periodRows.filter(r=>r.report_date===previous.date).at(-1)?.location||null,current_location:periodRows.filter(r=>r.report_date===current.date).at(-1)?.location||null,increases,previous_work_log:beforeLog,current_work_log:afterLog});
   if(gapDays<=2&&declines.length>0)dropEvents.push({previous_date:previous.date,date:current.date,gap_days:gapDays,previous_location:periodRows.filter(r=>r.report_date===previous.date).at(-1)?.location||null,current_location:periodRows.filter(r=>r.report_date===current.date).at(-1)?.location||null,declines,previous_work_log:beforeLog,current_work_log:afterLog});
  }
  const latest=[...periodRows].sort((x,y)=>String(x.report_date).localeCompare(String(y.report_date))).at(-1)||null;
  const latestVsPrevious=daily.length>1?(()=>{const previous=daily.at(-2),current=daily.at(-1),gapDays=Math.round((new Date(current.date+'T00:00:00')-new Date(previous.date+'T00:00:00'))/86400000);return {previous_date:previous.date,date:current.date,gap_days:gapDays,previous_metrics:previous.metrics,current_metrics:current.metrics,previous_location:periodRows.filter(r=>r.report_date===previous.date).at(-1)?.location||null,current_location:periodRows.filter(r=>r.report_date===current.date).at(-1)?.location||null,changes:changeMetricKeys.map(key=>({metric:key,label:changeMetricLabels[key],previous:previous.metrics[key],current:current.metrics[key],direction:current.metrics[key]>previous.metrics[key]?'up':current.metrics[key]<previous.metrics[key]?'down':'same'})).filter(x=>x.direction!=='same')}})():null;
  const periodMonth=startText.slice(0,7);
  const monthlyEff=getEffectiveMonthlyProgress(periodRows,periodMonth,memberReportRows,krMonthlyTargetOf(selectedGrowthMemberId));
  return {start:startText,end:endText,record_count:periodRows.length,metrics:totals,daily,rise_events:riseEvents,drop_events:dropEvents,latest_vs_previous:latestVsPrevious,cumulative:{monthly_actual:monthlyEff.actual??0,monthly_target:monthlyEff.target??0,monthly_rate:monthlyEff.ratePercent,monthly_source_date:monthlyEff.sourceDate,month_scope:'1일~말일',monthly_target_basis:monthlyEff.targetBasis}};
 };
 const goalChangeComparison={monthly:{label:'월간',current:collectChangePeriod(memberReportRows,goalMonthStart,currentMonthEnd),previous:collectChangePeriod(memberReportRows,previousMonthStart,previousMonthEnd)}};


 async function generateGrowthAiReport(sourceReports=performanceReports,monthKey=selectedGrowthMonth,memberId=selectedGrowthMemberId){
  const viewKey=memberId+'|'+monthKey;
  const monthRows=sourceReports.filter(r=>r.author_id===memberId&&String(r.report_date||'').startsWith(monthKey));
  const targetMember=directoryMembers.find(m=>m.id===memberId)||(memberId===session?.user?.id?profile:null);
  const targetTeamId=targetMember?.team_id||(memberId===session?.user?.id?profile?.team_id:null);
  if(!monthRows.length||(!targetTeamId&&!admin)){GrowthAiError('이 달에 남긴 일지가 없거나 소속 팀을 확인할 수 없어요.');GrowthAiData(null);return}
  GrowthAiBusy(true);GrowthAiError('');
  const clipGrowthText=(value)=>String(value||'');
  const safeRate=(a,b)=>Number(b)>0?Math.round(Number(a||0)/Number(b)*1000)/10:null;
  const memberAllRows=sourceReports.filter(r=>r.author_id===memberId);
  const monthlyEffective=getEffectiveMonthlyProgress(monthRows,monthKey,memberAllRows,krMonthlyTargetOf(memberId));
  const summarize=rows=>{const sorted=rows.slice().sort((a,b)=>String(a.report_date).localeCompare(String(b.report_date)));return sorted.map((r,i)=>{const previous=sorted[i-1];const gapDays=previous?Math.round((new Date(r.report_date+'T00:00:00')-new Date(previous.report_date+'T00:00:00'))/86400000):null;return {date:r.report_date,gap_days:gapDays,previous_date:previous?.report_date||null,previous_location:previous?.location||null,member:targetMember?.full_name||'팀원',location:r.location||null,campaign:r.campaign||null,last_codes:r.last_codes||{},weekly_actual:r.weekly_actual??null,weekly_target:r.weekly_target??null,monthly_actual:monthlyEffective.actual??null,monthly_target:monthlyEffective.target??null,sales:r.sales,contacts:r.contacts,closes:r.closes,field_hours:r.field_hours,development_amount_manwon:r.development_amount,close_rate:Number(r.contacts)>0?Number(r.closes||0)/Number(r.contacts):null,contact_per_hour:Number(r.field_hours)>0?Number(r.contacts||0)/Number(r.field_hours):null,amount_per_sale:Number(r.sales)>0?Number(r.development_amount||0)/Number(r.sales):null,good_point:clipGrowthText(r.good_point),improvement_point:clipGrowthText(r.improvement_point)};});};
  const compactEvents=(events,key)=>events.slice(0,10).map(event=>({previous_date:event.previous_date,date:event.date,gap_days:event.gap_days,previous_location:event.previous_location,current_location:event.current_location,[key]:event[key],previous_work_log:{good_points:(event.previous_work_log?.good_points||[]).slice(0,2).map(x=>String(x)),improvement_points:(event.previous_work_log?.improvement_points||[]).map(x=>String(x))},current_work_log:{good_points:(event.current_work_log?.good_points||[]).slice(0,2).map(x=>String(x)),improvement_points:(event.current_work_log?.improvement_points||[]).slice(0,2).map(x=>String(x))}}));
  const compactPeriod=period=>({start:period.start,end:period.end,record_count:period.record_count,metrics:period.metrics,cumulative:period.cumulative,daily:(period.daily||[]).map(day=>({date:day.date,record_count:day.record_count,metrics:day.metrics,good_points:(day.good_points||[]).slice(0,2).map(x=>String(x)),improvement_points:(day.improvement_points||[]).map(x=>String(x))})),rise_events:compactEvents(period.rise_events||[],'increases'),drop_events:compactEvents(period.drop_events||[],'declines')});
  const currentPeriod=compactPeriod(goalChangeComparison.monthly.current);
  const previousPeriod=compactPeriod(goalChangeComparison.monthly.previous);
  const reports={monthly:summarize(monthRows),monthly_effective:{monthly_actual:monthlyEffective.actual,monthly_target:monthlyEffective.target,monthly_rate:monthlyEffective.ratePercent,target_basis:monthlyEffective.targetBasis,target_detail:monthlyEffective.targetDetail,source_date:monthlyEffective.sourceDate,month_scope:'1일~말일'}, change_comparison:{current:currentPeriod,previous:previousPeriod},daily_rise_candidates:currentPeriod.rise_events,daily_drop_candidates:currentPeriod.drop_events};
  // The Edge Function rejects requests above 45 KB. Keep a safety margin even when source notes are unusually long.
  let payloadSize=JSON.stringify(reports).length;
  if(payloadSize>40000){
   // Only oversized payloads are reduced; preserve the newest dates first.
   while(payloadSize>40000&&reports.monthly.length>8){reports.monthly.shift();payloadSize=JSON.stringify(reports).length;}
   for(const period of [reports.change_comparison.current,reports.change_comparison.previous]){
    while(payloadSize>40000&&period.daily.length>5){period.daily.shift();payloadSize=JSON.stringify(reports).length;}
    while(payloadSize>40000&&period.rise_events.length>1){period.rise_events.shift();payloadSize=JSON.stringify(reports).length;}
    while(payloadSize>40000&&period.drop_events.length>1){period.drop_events.shift();payloadSize=JSON.stringify(reports).length;}
   }
   reports.daily_rise_candidates=reports.change_comparison.current.rise_events;
   reports.daily_drop_candidates=reports.change_comparison.current.drop_events;
   payloadSize=JSON.stringify(reports).length;
  }
  if(payloadSize>40000){GrowthAiError('분석할 내용이 너무 많아요. 일지 원문을 줄여서 다시 시도해 주세요.');GrowthAiBusy(false);return;}
  try{
   let data=null,error=null;
    for(let attempt=0;attempt<2;attempt++){
     const result=await db.functions.invoke('analyze-daily-report',{body:{mode:'team_growth',scope:'individual',reports,refresh_nonce:attempt?Date.now():null}});
     data=result.data;error=result.error;
     if(error)throw error;
     if(!data?.reports)throw new Error(data?.message||'성장 분석 결과를 받지 못했어요.');
     const missing=['one_line','good_point_summary','next_one_action'].some(key=>{const value=data.reports[key];return !value||(typeof value==='object'&&!String(value.text||'').trim())||(typeof value==='string'&&!value.trim());});
     if(!missing||attempt===1)break;
    }
    if(!data?.reports)throw new Error('성장 분석 결과를 받지 못했어요.');
    const latestSource=[...monthRows].sort((a,b)=>String(a.report_date).localeCompare(String(b.report_date))).at(-1);
    if(latestSource){const effective=monthlyEffective;const actual=effective.actual,target=effective.target;const rate=effective.ratePercent;const location=String(latestSource.location||'').trim();const date=String(latestSource.report_date||'').slice(5).replace('-','.');const amount=actual!==null?String(actual):'-';const goal=target!==null?String(target):'-';data.reports.one_line=`${date} ${location?location+'에서 ':''}월간 목표 ${amount}/${goal}만원${rate===null?'':' · '+rate+'%'} 달성`;const tp=data.reports.target_progress&&typeof data.reports.target_progress==='object'?data.reports.target_progress:{};const prevMonthly=tp.monthly&&typeof tp.monthly==='object'?tp.monthly:{};const refDate=latestSource.report_date?new Date(latestSource.report_date+'T00:00:00Z'):null;const monthEnd=refDate?new Date(Date.UTC(refDate.getUTCFullYear(),refDate.getUTCMonth()+1,0)):null;const daysLeft=refDate&&monthEnd?Math.max(0,Math.ceil((monthEnd.getTime()-refDate.getTime())/86400000)+1):null;const remaining=actual!==null&&target!==null?Math.max(0,target-actual):null;const dailyRequired=remaining!==null&&daysLeft!==null&&daysLeft>0?Math.ceil(remaining/daysLeft*10)/10:null;data.reports.target_progress={...tp,note:remaining!==null&&daysLeft!==null?(remaining>0?(daysLeft>0?`월간 목표까지 ${formatGrowthMemoText(remaining)}만원 남았고, 남은 ${daysLeft}일 동안 하루 평균 ${formatGrowthMemoText(dailyRequired)}만원이 필요해요.`:`월간 목표까지 ${formatGrowthMemoText(remaining)}만원 남았어요.`):`월간 목표 ${formatGrowthMemoText(target)}만원을 이미 달성했어요.${daysLeft>0?' 남은 '+daysLeft+'일 동안 꾸준한 페이스로 한 걸음 더 도전해 보세요.':''}`):null,monthly:{...prevMonthly,actual,target,achievement_rate:rate===null?null:Math.round(effective.ratio*1000)/10,remaining,days_left:daysLeft,daily_required:dailyRequired,monthly_rate:rate,month_scope:'1일~말일',target_basis:effective.targetBasis,target_detail:effective.targetDetail,source_date:effective.sourceDate},monthly_rate:rate};}
    const{error:saveError}=await db.from('personal_growth_monthly_reports').upsert({member_id:memberId,report_month:monthKey+'-01',reports:data.reports,source_signature:growthSourceSignature(monthRows),updated_at:new Date().toISOString()},{onConflict:'member_id,report_month'});if(saveError)throw saveError;if(growthViewRef.current===viewKey){GrowthAiData(data.reports);}
  }catch(error){
   let detail=error?.message||'잠시 후 다시 시도해 주세요.';
   if(error?.context?.clone){
    try{
     const payload=await error.context.clone().json();
     detail=payload?.message||payload?.error||detail;
    }catch{}
   }
   console.error(detail);if(growthViewRef.current===viewKey)GrowthAiError('성장 분석을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }
  finally{GrowthAiBusy(false)}
}


async function addObjective(e){e.preventDefault();if(!objectiveStart||!objectiveEnd){N('목표 운영 시작일과 종료일을 정해 주세요.');return}if(objectiveStart>objectiveEnd){N('목표 종료일은 시작일보다 빠를 수 없어요.');return}const chosenTeam=admin?(objectiveTeam||profile.team_id||null):(profile.team_id||null);if(!chosenTeam){N('목표를 만들기 전에 팀을 배정해 주세요.');return}const{data,error}=await db.from('objectives').insert({title,description,period,start_date:objectiveStart,end_date:objectiveEnd,owner_id:session.user.id,team_id:chosenTeam}).select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}O([{...data,key_results:[],profiles:{full_name:profile.full_name},teams:{name:teams.find(t=>t.id===chosenTeam)?.name}},...objectives]);Title('');Desc('');ObjectiveStart('');ObjectiveEnd('');ObjectiveTeam(profile.team_id||'');Modal(false);N('목표를 저장했어요.');}
 
 function openInitiative(kr,item=null){InitiativeKR(kr);InitiativeEdit(item);InitiativeTitle(item?.title||'');InitiativeDescription(item?.description||'');InitiativeAssignee(item?.assigned_to||kr?.owner_id||session.user.id);InitiativeStart(item?.start_date||'');InitiativeEnd(item?.due_date||item?.end_date||'');InitiativeStatus(item?.status||'planned');InitiativeModal(true)}
 function closeInitiative(){InitiativeModal(false);InitiativeKR(null);InitiativeEdit(null)}
 function patchInitiativeRows(krId,updater){const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===krId?{...k,initiatives:updater(k.initiatives||[])}:k)}));O(next);if(selected?.id)Selected(next.find(o=>o.id===selected.id)||null);return next}
 async function saveInitiative(e){e.preventDefault();if(!initiativeKR||!initiativeTitle.trim())return;if(initiativeStart&&initiativeEnd&&initiativeStart>initiativeEnd){N('마감일은 시작일보다 빠를 수 없어요.');return}const payload={key_result_id:initiativeKR.id,title:initiativeTitle.trim(),description:initiativeDescription.trim(),assigned_to:initiativeAssignee||null,start_date:initiativeStart||null,due_date:initiativeEnd||null,status:initiativeStatus};if(!canManageObjective(selected)&&payload.assigned_to!==session.user.id){N('실행 과제를 수정하려면 담당자를 본인으로 지정해 주세요.');return}const q=initiativeEdit?db.from('initiatives').update(payload).eq('id',initiativeEdit.id):db.from('initiatives').insert(payload);const{data,error}=await q.select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}patchInitiativeRows(initiativeKR.id,rows=>initiativeEdit?rows.map(i=>i.id===data.id?data:i):[...rows,data]);N(initiativeEdit?'실행 과제를 고쳤어요.':'실행 과제를 추가했어요.');closeInitiative()}
 async function addQuickInitiative(e,kr){e.preventDefault();const action=(quickInitiativeTitle[kr.id]||'').trim();if(!action){N('실행할 행동을 적어 주세요.');return}if((kr.initiatives||[]).some(i=>String(i.title||'').trim().toLocaleLowerCase()===action.toLocaleLowerCase())){N('이미 등록된 실행 과제예요.');return}if(quickInitiativeSaving)return;const assignee=quickInitiativeAssignee[kr.id]??kr.owner_id??null;if(!canManageObjective(selected)&&assignee!==session.user.id){N('실행 과제를 추가하려면 담당자를 본인으로 선택해 주세요.');return}QuickInitiativeSaving(true);const payload={key_result_id:kr.id,title:action,description:'',assigned_to:assignee,start_date:null,due_date:quickInitiativeDue[kr.id]||null,status:'planned'};const{data,error}=await db.from('initiatives').insert(payload).select().single();if(error){console.error(error);N('추가하지 못했어요. 잠시 뒤 다시 시도해 주세요.');QuickInitiativeSaving(false);return}patchInitiativeRows(kr.id,rows=>[...rows,data]);QuickInitiativeTitle(v=>({...v,[kr.id]:''}));QuickInitiativeDue(v=>({...v,[kr.id]:''}));QuickInitiativeAssignee(v=>({...v,[kr.id]:kr.owner_id||''}));QuickInitiativeSaving(false);N('실행 과제를 추가했어요.')}
 async function updateInitiativeStatus(krId,item,nextStatus){if(initiativeBusy[item.id])return;InitiativeBusy(v=>({...v,[item.id]:true}));const{data,error}=await db.from('initiatives').update({status:nextStatus}).eq('id',item.id).select().single();InitiativeBusy(v=>({...v,[item.id]:false}));if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}patchInitiativeRows(krId,rows=>rows.map(i=>i.id===item.id?data:i));if(nextStatus==='completed'){Celebration(true);window.setTimeout(()=>Celebration(false),1100);}N(nextStatus==='completed'?'실행 과제 하나 끝! 수고했어요.':nextStatus==='in_progress'?'실행 과제를 진행 중으로 바꿨어요.':item.status==='completed'?'실행 과제를 다시 열었어요.':'실행 과제를 예정으로 바꿨어요.')}
 async function deleteInitiative(kr,item){if(!window.confirm('“'+item.title+'” 실행 과제를 지울까요? 지운 항목은 되돌릴 수 없어요.'))return;InitiativeBusy(v=>({...v,[item.id]:true}));const{error}=await db.from('initiatives').delete().eq('id',item.id);InitiativeBusy(v=>({...v,[item.id]:false}));if(error){console.error(error);N('지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}patchInitiativeRows(kr.id,rows=>rows.filter(i=>i.id!==item.id));N('실행 과제를 지웠어요.')}
 function initiativeDue(item){if(!item.due_date)return{label:'기한 없음',rank:3};const today=new Date();today.setHours(0,0,0,0);const due=new Date(item.due_date+'T00:00:00');const diff=Math.round((due-today)/86400000);if(diff<0)return{label:'지연',rank:0};if(diff===0)return{label:'오늘',rank:1};return{label:'D-'+diff,rank:2}}
 function changeInitiativeFromHome(item,nextStatus){if(viewingOther)return;updateInitiativeStatus(item.key_result_id,item,nextStatus)}
 function canUpdateInitiative(item,objective){return admin||canManageObjective(objective)||item.assigned_to===session?.user?.id||(item.created_by===session?.user?.id&&!item.assigned_to)}
 function teamHeadcount(teamId){if(!teamId)return 0;const scope=new Set([teamId]);let changed=true;while(changed){changed=false;for(const team of teams){if(team.parent_team_id&&scope.has(team.parent_team_id)&&!scope.has(team.id)){scope.add(team.id);changed=true;}}}return members.filter(m=>scope.has(m.team_id)&&m.status==='approved').length}function objectiveHeadcount(objective){const id=objective?.team_id;return id?Number(objectiveCounts[id]??0):0}function averageValue(value,count){return count>0?Number((Number(value||0)/count).toFixed(1)):null}async function addKR(e){e.preventDefault();const tv=Number(target),cv=Number(current);if(!Number.isFinite(tv)||!Number.isFinite(cv)||tv<0||cv<0||(krDirection==='lower'&&cv<tv)){N('목표값과 현재값을 확인해 주세요.');return}const{data,error}=await db.from('key_results').insert({objective_id:selected.id,title:krTitle,target_value:tv,current_value:cv,baseline_value:cv,measurement_direction:krDirection,display_average:krAverage==='true',unit,start_date:krStart||null,end_date:krEnd||null,owner_id:krOwner||null,confidence:null}).select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>o.id===selected.id?{...o,key_results:[...(o.key_results||[]),data]}:o);O(next);Selected(next.find(o=>o.id===selected.id));KT('');TargetVal('10');Current('0');KROwner('');KRStart('');KREnd('');KRDirection('higher');KRAverage('false');KRModal(false);N('핵심 결과를 저장했어요.')}
 function openRewardEditor(k){RewardKR(k);RewardTitle(k.reward_title||'');RewardDescription(k.reward_description||'');RewardValue(k.reward_value===null||k.reward_value===undefined?'':String(k.reward_value));RewardUnit(k.reward_unit||'원');RewardModal(true)}
 async function saveKRReward(e){e.preventDefault();if(!rewardKR)return;const amount=rewardValue.trim()===''?null:Number(rewardValue);if(amount!==null&&(!Number.isFinite(amount)||amount<0)){N('보상 금액은 0 이상의 숫자로 입력해 주세요.');return}const patch={reward_title:rewardTitle.trim()||null,reward_description:rewardDescription.trim()||null,reward_value:amount,reward_unit:rewardUnit.trim()||'원'};const{data,error}=await db.from('key_results').update(patch).eq('id',rewardKR.id).select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===rewardKR.id?{...k,...data}:k)}));O(next);Selected(next.find(o=>o.id===selected?.id));RewardModal(false);RewardKR(null);N('핵심 결과 보상 설정을 저장했어요.')}
 function krCheckinStreak(keyResultId){const weeks=new Set(checkinHistory.filter(row=>row.key_result_id===keyResultId).map(row=>{const d=new Date(row.created_at);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toLocaleDateString('en-CA')}));const cursor=new Date();cursor.setHours(0,0,0,0);cursor.setDate(cursor.getDate()-((cursor.getDay()+6)%7));let count=0;while(weeks.has(cursor.toLocaleDateString('en-CA'))){count++;cursor.setDate(cursor.getDate()-7)}return count}
 async function updateKR(k,v,objective=null){const wasUnlocked=new Set((titleDataByMember[k.owner_id]||[]).filter(t=>t.unlocked).map(t=>t.id));const parentObjective=objective||selected;if(!(admin||k.owner_id===session?.user?.id||parentObjective?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(parentObjective?.team_id)))){N('이 실적은 담당자만 고칠 수 있어요.');return false}const raw=String(v).trim();if(raw===''){N('현재 실적값을 넣어 주세요.');return false}const n=Number(raw);if(!Number.isFinite(n)||n<0){N('0 이상의 숫자로 넣어 주세요.');return false}const{data,error}=await db.rpc('update_key_result_checkin',{target_kr_id:k.id,new_current_value:n});const saved=Array.isArray(data)?data[0]:data;if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return false}if(!saved){N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return false}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,current_value:Number(saved.current_value)}:x)}));O(next);const updatedTitleKRs=next.flatMap(o=>(o.key_results||[]).map(x=>({...x,objective:o})));const afterTitles=calculateFieldTitles(directoryMembers.find(m=>m.id===k.owner_id)||{id:k.owner_id},updatedTitleKRs,performanceReports,approvedTitleMembers,updatedTitleKRs,performanceReports,checkinHistory,new Date(),undefined,titleLeaderboard,titleExtrasByMember[k.owner_id]||null);const earned=afterTitles.find(t=>t.unlocked&&!wasUnlocked.has(t.id));if(earned){TitleToast('새 칭호를 받았어요 · '+earned.name);window.setTimeout(()=>TitleToast(''),3000)}const{data:historyRows}=await db.from('key_result_checkins').select('id,key_result_id,changed_by,previous_value,current_value,created_at').order('created_at',{ascending:true});if(historyRows)CheckinHistory(historyRows);if(parentObjective?.id)Selected(next.find(o=>o.id===parentObjective.id));const before=krProgress(k),after=krProgress({...k,current_value:Number(saved.current_value)}),gain=Math.max(0,Math.round((after-before)*100)/100),savedAt=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});KRSavedTimes(v=>({...v,[k.id]:savedAt}));KRSavedFlash(v=>({...v,[k.id]:{message:gain>0?'✓ +'+gain+'% 상승! ('+k.current_value+'→'+Number(saved.current_value)+')':'✓ 저장됨 · '+savedAt}}));window.setTimeout(()=>KRSavedFlash(v=>{const n={...v};delete n[k.id];return n}),2500);return true}
 async function updateKRConfidence(k,value,objective){if(!(admin||k.owner_id===session?.user?.id||objective?.owner_id===session?.user?.id||(teamLeader&&visibleTeamIds.has(objective?.team_id)))){N('달성 예상은 담당자만 바꿀 수 있어요.');return false}const{data,error}=await db.rpc('update_key_result_confidence',{target_kr_id:k.id,new_confidence:value});const saved=Array.isArray(data)?data[0]:data;if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return false}if(!saved){N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return false}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,confidence:saved.confidence}:x)}));O(next);if(selected?.id)Selected(next.find(o=>o.id===selected.id));N('달성 예상을 저장했어요.');return true}async function updateKRPeriod(k,field,value){const patch={[field]:value||null};const nextStart=field==='start_date'?value:k.start_date;const nextEnd=field==='end_date'?value:k.end_date;if(nextStart&&nextEnd&&nextStart>nextEnd){N('종료일은 시작일보다 빠를 수 없어요.');return}const{error}=await db.from('key_results').update(patch).eq('id',k.id);if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(x=>x.id===k.id?{...x,...patch}:x)}));O(next);Selected(next.find(o=>o.id===selected.id))}
 function openObjectiveEdit(o){EditType('objective');EditItem(o);EditTitle(o.title||'');EditDescription(o.description||'');EditPeriod(o.period||kstQuarterOf(new Date()));EditObjectiveStart(o.start_date||'');EditObjectiveEnd(o.end_date||'');}
 function openKREdit(k){EditType('kr');EditItem(k);EditTitle(k.title||'');EditTarget(String(k.target_value??10));EditCurrent(String(k.current_value??0));EditUnit(k.unit||'건');EditDirection(k.measurement_direction||'higher');EditAverage(k.display_average?'true':'false');EditBaseline(String(k.baseline_value??k.current_value??0));EditStart(k.start_date||'');EditEnd(k.end_date||'');EditOwner(k.owner_id||'');EditShared(k.is_shared===true);}
 function closeEdit(){EditType('');EditItem(null)}
 async function saveEdit(e){e.preventDefault();if(!editItem)return;if(editType==='objective'){if(editObjectiveStart&&editObjectiveEnd&&editObjectiveStart>editObjectiveEnd){N('목표 종료일은 시작일보다 빠를 수 없어요.');return}const{data,error}=await db.from('objectives').update({title:editTitle.trim(),description:editDescription.trim(),period:editPeriod,start_date:editObjectiveStart||null,end_date:editObjectiveEnd||null}).eq('id',editItem.id).select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>o.id===editItem.id?{...o,...data}:o);O(next);Selected(next.find(o=>o.id===editItem.id));N('목표를 고쳤어요.');}else{const tv=Number(editTarget),cv=Number(editCurrent);if(!editTitle.trim()||!Number.isFinite(tv)||tv<0||!Number.isFinite(cv)||cv<0||(editDirection==='lower'&&(!Number.isFinite(Number(editBaseline))||Number(editBaseline)<0))){N('핵심 결과 이름과 올바른 목표값·현재값을 입력해 주세요.');return}if(editStart&&editEnd&&editStart>editEnd){N('종료일은 시작일보다 빠를 수 없어요.');return}const patch={title:editTitle.trim(),target_value:tv,current_value:cv,measurement_direction:editDirection,display_average:editAverage==='true',baseline_value:editDirection==='lower'?Number(editBaseline):null,unit:editUnit.trim()||'건',start_date:editStart||null,end_date:editEnd||null,owner_id:editOwner||null,is_shared:editShared};const{data,error}=await db.from('key_results').update(patch).eq('id',editItem.id).select().single();if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).map(k=>k.id===editItem.id?{...k,...data}:k)}));O(next);Selected(next.find(o=>o.id===selected?.id));N('핵심 결과를 고쳤어요.');}closeEdit()}
 async function deleteKR(k){if(!window.confirm('이 핵심 결과를 지울까요? 지운 데이터는 되돌릴 수 없어요.'))return;const{error}=await db.from('key_results').delete().eq('id',k.id);if(error){console.error(error);N('지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(o=>({...o,key_results:(o.key_results||[]).filter(x=>x.id!==k.id)}));O(next);Selected(next.find(o=>o.id===selected?.id));N('핵심 결과를 지웠어요.')}
 async function deleteObjective(o){if(!window.confirm('이 목표와 연결된 핵심 결과를 모두 지울까요? 지운 데이터는 되돌릴 수 없어요.'))return;const{error:krError}=await db.from('key_results').delete().eq('objective_id',o.id);if(krError){console.error(krError);N('지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const{error}=await db.from('objectives').delete().eq('id',o.id);if(error){console.error(error);N('지우지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}O(objectives.filter(x=>x.id!==o.id));Selected(null);N('목표와 핵심 결과를 지웠어요.')}
 async function setObjectiveStatus(o,status){const{error}=await db.from('objectives').update({objective_status:status}).eq('id',o.id);if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');return}const next=objectives.map(x=>x.id===o.id?{...x,objective_status:status}:x);O(next);Selected(status==='completed'?null:next.find(x=>x.id===o.id));N(status==='completed'?'목표를 완료 목록으로 옮겼어요.':'목표를 진행 중으로 되돌렸어요.')}

async function approve(id,status){const{error}=await db.rpc('admin_set_member_status',{member_id:id,new_status:status});if(error){console.error(error);N('처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');}else{N(status==='approved'?'✓ 저장되었어요.':'상태를 변경했어요.');load()}}
 async function memberUpdate(id,fields){const{error}=await db.from('profiles').update(fields).eq('id',id);if(error){console.error(error);N('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');}else{N('✓ 저장되었어요.');load()}}
 async function addTeam(e){e.preventDefault();const{error}=await db.from('teams').insert({name:teamName,parent_team_id:parentTeam||null});if(error){console.error(error);N('팀을 추가하지 못했어요. 잠시 뒤 다시 시도해 주세요.');}else{TN('');ParentTeam('');load()}}
 async function setTeamParent(id,parentId){if(id===parentId){N('자기 자신을 상위 팀으로 지정할 수 없어요.');return}let cursor=teams.find(t=>t.id===parentId),seen=new Set([id]);while(cursor){if(seen.has(cursor.id)){N('조직도가 서로 돌아가게는 만들 수 없어요.');return}seen.add(cursor.id);cursor=teams.find(t=>t.id===cursor.parent_team_id)}const{error}=await db.from('teams').update({parent_team_id:parentId||null}).eq('id',id);if(error){console.error(error);N('조직도를 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.');}else{N('조직도를 바꿨어요.');load()}}
 function renderTeamTree(parentId=null,depth=0){return teams.filter(t=>(t.parent_team_id||null)===parentId).map(t=>{const descendants=new Set([t.id]);let changed=true;while(changed){changed=false;for(const child of teams){if(child.parent_team_id&&descendants.has(child.parent_team_id)&&!descendants.has(child.id)){descendants.add(child.id);changed=true;}}}const direct=members.filter(m=>m.team_id===t.id&&m.status==='approved').length,total=members.filter(m=>descendants.has(m.team_id)&&m.status==='approved').length;return <div className="org-node" key={t.id} style={{marginLeft:depth*22}}><div className="org-node-card"><Network size={16}/><b>{t.name}</b><span>직속 {direct}명 · 하위 포함 {total}명</span><label>상위 팀<select value={t.parent_team_id||''} onChange={e=>setTeamParent(t.id,e.target.value)}><option value="">최상위 팀</option>{teams.filter(x=>x.id!==t.id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>{renderTeamTree(t.id,depth+1)}</div>})}
 // ===== 포인트 시스템 + 샵 (2027-01-01 00:00 KST 시작) =====
 const pointSettings=normalizePointSettings(pointsData.settings||DEFAULT_POINT_SETTINGS);
 const pointReady=pointsData.ready===true;
 const pointsLoading=pointsData.loading===true;
 const myPointBalance=balanceOfUserId(pointsData,session?.user?.id)+Number(previewGained||0);
 const previewKrMission=previewKr?{key:previewKrEventKey,kind:'kr',categoryLabel:'KR 달성',eventKey:previewKrEventKey,title:previewKr.title||'핵심 결과',condition:'🧪 보상 미리보기 · KR 100% 달성',progress:100,reward:Number(pointSettings?.kr_points)||3000,claimable:true,waitLabel:'',krId:previewKr.id,period:String(previewKr.objective?.period||'2027-Q1'),krCurrent:Number.isFinite(Number(previewKr.current_value))?Number(previewKr.current_value):null,preview:true}:null;
 const previewTitleMissions=previewTitles.map(t=>({key:PREVIEW_TITLE_KEY(t.id),kind:'title',categoryLabel:'칭호 해금',eventKey:PREVIEW_TITLE_KEY(t.id),title:`${t.emoji||t.icon||'🏅'} ${t.name}`,condition:'🧪 보상 미리보기 · 칭호 해금',progress:100,reward:getTitleRewardPoints(t.id,t.rarity,pointSettings,pointsData.titleRewards||{}),claimable:true,waitLabel:'',titleId:t.id,scope:t.scope==='lifetime'?'lifetime':'monthly',month:null,preview:true}));
 const pToday=kstDateString(new Date());
 const pMonth=pToday.slice(0,7);
 const pEpochOk=pToday>=POINTS_EPOCH;
 const pDaysToEpoch=pEpochOk?0:Math.max(0,daysBetween(pToday,POINTS_EPOCH));
 async function refreshPendingOrders(isAdminFlag){const isAdmin=isAdminFlag===true||(profile?.system_role==='admin');if(!db||!isAdmin){setPendingOrderCount(0);return;}try{const{count,error}=await db.from('shop_orders').select('id',{count:'exact',head:true}).eq('status','paid');if(!error)setPendingOrderCount(Math.max(0,Number(count)||0));}catch{}}
 async function refreshPoints(){const pd=await fetchPointsData(db);setPointsData(pd);try{await refreshPendingOrders();}catch{}try{const uid=session?.user?.id;if(uid){const c=readSwrCache(uid);if(c)writeSwrCache(uid,{...c,pointsData:pd,lastRefreshed:Date.now()});}}catch{}return pd;}
 async function signOutNow(){clearSwrCache();try{sessionStorage.removeItem('champions-active-tab');}catch{}try{await db.auth.signOut();}catch{}}
 async function requestSignOut(){setSignOutOpen(true);}
 async function runTabRefresh(){
  if(ptrBusyRef.current)return;
  ptrBusyRef.current=true;setPtrRefreshing(true);setPtrDone(false);
  try{
   if(pageRef.current==='shop')await refreshPoints();
   else {await load();try{await syncRewardInbox(true);}catch{}}
   setPtrDone(true);window.setTimeout(()=>setPtrDone(false),900);
  }catch(err){}
  finally{ptrBusyRef.current=false;ptrRawRef.current=0;setPtrRefreshing(false);setPtrPull(0);}
 }
 ptrHandlerRef.current=runTabRefresh;
 useEffect(()=>{
  if(typeof window==='undefined')return undefined;
  const blocked=t=>!!(t&&typeof t.closest==='function'&&t.closest('.modal-bg,.modal,.modal-card,.modal-backdrop,.sidebar.open,.shop-orders-modal,.shop-confirm-modal,.shop-item-modal'));
  let tracking=false,startY=0,lastVisual=0;
  const atTop=()=>((window.scrollY||document.documentElement.scrollTop||0)<=0);
  const onStart=e=>{
   if(!e.touches||e.touches.length!==1)return;
   if(blocked(e.target))return;
   if(!atTop())return;
   tracking=true;startY=e.touches[0].clientY;lastVisual=0;ptrRawRef.current=0;
  };
  const onMove=e=>{
   if(!tracking||!e.touches||e.touches.length!==1)return;
   if(!atTop()){tracking=false;lastVisual=0;ptrRawRef.current=0;setPtrPull(0);return;}
   const dy=e.touches[0].clientY-startY;
   if(dy<=0){ptrRawRef.current=0;if(lastVisual!==0){lastVisual=0;setPtrPull(0);}return;}
   ptrRawRef.current=dy;
   const visual=Math.min(96,Math.round(dy*0.6));
   if(Math.abs(visual-lastVisual)>1){lastVisual=visual;setPtrPull(visual);}
  };
  const onEnd=()=>{
   if(!tracking)return;
   tracking=false;
   const raw=ptrRawRef.current;
   if(raw>=72&&!ptrBusyRef.current){setPtrPull(72);ptrHandlerRef.current&&ptrHandlerRef.current();}
   else{ptrRawRef.current=0;lastVisual=0;setPtrPull(0);}
  };
  window.addEventListener('touchstart',onStart,{passive:true});
  window.addEventListener('touchmove',onMove,{passive:true});
  window.addEventListener('touchend',onEnd,{passive:true});
  window.addEventListener('touchcancel',onEnd,{passive:true});
  return()=>{window.removeEventListener('touchstart',onStart);window.removeEventListener('touchmove',onMove);window.removeEventListener('touchend',onEnd);window.removeEventListener('touchcancel',onEnd);};
 },[]);
 function closeDailyUpload(){DailyReportModal(false);}
 function openDailyUpload(){EditingPerformanceId(null);ProxyAuthorId('');RawDailyReport('');DailyAiReport(null);DailyAiResult(null);DailyAiError('');DailyAiFallback(false);dailyAiTextRef.current='';dailyAiErrorRef.current='';DailyReportModal(true);}
 function pointTitlesFor(uid){const m=approvedTitleMembers.find(x=>x.id===uid);if(!m)return [];return calculateFieldTitles(m,allTitleKRs,performanceReports,approvedTitleMembers,allTitleKRs,performanceReports,checkinHistory,new Date(),kstMonthString(new Date()),titleLeaderboard,titleExtrasByMember[uid]||null);}
 function buildUserMissions(uid){
  if(!uid)return [];
  const reportDates=performanceReports.filter(r=>r.author_id===uid).map(r=>String(r.report_date||'').slice(0,10)).filter(Boolean);
  const initiatives=visible.flatMap(o=>(o.key_results||[]).flatMap(k=>(k.initiatives||[]).map(i=>({...i,krTitle:k.title,objective:o})))).filter(i=>i.assigned_to===uid).map(i=>({id:i.id,title:i.title,status:i.status,krTitle:i.krTitle,reward_points:i.reward_points??null,completedAt:i.completed_at||i.updated_at||i.created_at||null}));
  const krs=visible.flatMap(o=>(o.key_results||[]).map(k=>({...k,objective:o}))).filter(k=>k.owner_id===uid).map(k=>{const pct=krProgress(k);const achieved=!k.auto_pending&&pct!==null&&pct>=100;const unit=k.unit||'';const curText=k.auto?(k.auto_pending?'집계 대기':`${krAutoValueText(k)}${unit}`):`${k.current_value??'-'}${unit}`;const targetText=(k.target_value===null||k.target_value===undefined||k.target_value==='')?'':`${k.target_value}${unit}`;return{id:k.id,title:k.title,period:k.objective?.period||'2027-Q1',progress:achieved?100:(pct===null?0:pct),achieved,currentValue:Number.isFinite(Number(k.current_value))?Number(k.current_value):null,currentText:k.auto&&k.auto_pending?curText:(targetText?`${curText} / 목표 ${targetText}`:curText),pending:!!k.auto_pending,reward_points:k.reward_points??null}});
  const built=buildMissions({epochOk:pEpochOk,today:pToday,month:pMonth,settings:pointSettings,reportDates,initiatives,krs,titles:pointTitlesFor(uid),baselineTitleIds:[...baselineTitleIdsOfUser(pointsData,uid)],claimedKeys:[...claimedKeysOfUser(pointsData,uid)],titleRewards:pointsData.titleRewards||{}});
  if(previewMode&&uid===previewUid){const extra=[...([previewKrMission].filter(Boolean)),...previewTitleMissions].filter(m=>!previewClaimed.includes(m.eventKey));return [...extra,...built];}
  return built;
 }
 const v46Uid=session?.user?.id||'';
 const v46TutInbox=useMemo(()=>{if(rewardInboxSummary&&rewardInboxSummary.tutorial&&Object.keys(rewardInboxSummary.tutorial).length)return rewardInboxSummary.tutorial;return tutorialInboxStatusMap(rewardInbox,v46Uid);},[rewardInbox,v46Uid,rewardInboxSummary]);
 const v46DailyPaid=useMemo(()=>{const set=dailyPaidDates(rewardInbox,v46Uid);for(const d of ((rewardInboxSummary&&rewardInboxSummary.daily_paid_dates)||[]))if(/^\d{4}-\d{2}-\d{2}$/.test(String(d)))set.add(String(d));return set;},[rewardInbox,v46Uid,rewardInboxSummary]);
 const v46DailyPaidFilter=m=>!(m&&m.kind==='daily'&&v46DailyPaid.has(String(m.date||'')));
 const pMissionsAll=buildUserMissions(dashUserId);
 const pMissions=dashUserId===v46Uid?pMissionsAll.filter(v46DailyPaidFilter):pMissionsAll;
 const pMyDotMissions=dashUserId===v46Uid?pMissions:buildUserMissions(v46Uid).filter(v46DailyPaidFilter);
 const myClaimedKeySet=claimedKeysOfUser(pointsData,session?.user?.id);
 const homeBadgeCount=pMyDotMissions.filter(m=>m.claimable).length;
 // v47: 미션 빨간 배지 — 미완료 튜토리얼 단계 수 + 아직 확인하지 않은 새 일간 미션(보상함 배지와 별개)
 const v47TutRemaining=useMemo(()=>tutorialRemainingCount(v46TutKeys),[v46TutKeys]);
 const v47UnseenDaily=useMemo(()=>isDailyMissionUnseen(v46Daily,v47SeenDate),[v46Daily,v47SeenDate]);
 const v47MissionBadge=missionAlertCount(v47TutRemaining,v47UnseenDaily);
 function markV47DailySeen(){
  const d=(v46Daily&&v46Daily.active&&v46Daily.date)?String(v46Daily.date).slice(0,10):String(pToday||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return;
  if(v47SeenRef.current===d)return;
  v47SeenRef.current=d;
  try{localStorage.setItem(V47_DAILY_SEEN_KEY,d);}catch{}
  setV47SeenDate(d);
 }
 // ===== 🎁 보상함 (reward_inbox · DB 영속 · 초기 백필 없음 · 기존 지급분은 sync 가 claimed 정리) =====
 const rewardInboxSupportedRef=useRef(true);
 const rewardInboxUidRef=useRef('');
 // v42 #1: 콜드 로드 초기 sync(빈 후보)가 끝나기 전에 실제 후보가 도착해도 유실되지 않도록
 //          최신 후보를 ref 로 들고, busy 중 요청은 pending 으로 기억해 직전 sync 종료 즉시 1회 재실행한다.
 const rewardCandidates=buildRewardCandidates(pMyDotMissions);
 const rewardCandidatesKey=rewardCandidates.map(c=>c.event_key+':'+c.points+':'+c.title).join('|');
 const rewardCandidatesRef=useRef({key:'none',items:[]});
 rewardCandidatesRef.current={key:rewardCandidatesKey||'none',items:rewardCandidates};
 const rewardRefreshRef=useRef(null);
 const rewardSyncRunnerRef=useRef(null);
 async function refreshRewardInbox(){
  if(!db||!session?.user?.id){setRewardInboxLoading(false);return;}
  const uid=session.user.id;
  // v53 B1: pending 전량(1,000행 페이지네이션) + claimed 최근 50건 + 서버 집계 RPC(누적 합계·tutorial·일일지급·꾸미기)
  const[pendRes,claimedRes,sumRes]=await Promise.all([fetchPendingRewardInbox(db,uid),fetchRecentClaimedRewardInbox(db,uid),fetchRewardInboxSummary(db)]);
  const firstErr=pendRes.error||claimedRes.error;
  if(firstErr){if(isMissingRewardInboxError(firstErr)){rewardInboxSupportedRef.current=false;setRewardInboxReady(false);setRewardInboxLoading(false);setRewardInboxReason('');}else{setRewardInboxReady(false);setRewardInboxLoading(false);setRewardInboxReason('보상함을 불러오지 못했어요.');}return;}
  if(sumRes.error&&isMissingRewardInboxError(sumRes.error)){
   // 구버전 DB(요약 RPC 미적용) 안전 폴백 — 이전 방식(최근 200행)
   const{data,error}=await db.from('reward_inbox').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(200);
   if(error){rewardInboxSupportedRef.current=false;setRewardInboxReady(false);setRewardInboxLoading(false);setRewardInboxReason('');return;}
   setRewardInboxSummary(null);setRewardInbox((Array.isArray(data)?data:[]).map(normalizeInboxRow));setRewardInboxReady(true);setRewardInboxLoading(false);setRewardInboxReason('');return;
  }
  const merged=[...pendRes.data,...claimedRes.data];const seen=new Set();const rows=[];for(const r of merged){const id=String(r?.id||'');if(!id||seen.has(id))continue;seen.add(id);rows.push(r);}
  setRewardInboxSummary(sumRes.error?null:normalizeRewardInboxSummary(sumRes.data));
  setRewardInbox(rows.map(normalizeInboxRow));setRewardInboxReady(true);setRewardInboxLoading(false);setRewardInboxReason('');
 }
 rewardRefreshRef.current=refreshRewardInbox;
 if(!rewardSyncRunnerRef.current){
  rewardSyncRunnerRef.current=createRewardSyncRunner(async()=>{
   if(!db||!rewardInboxSupportedRef.current||!rewardInboxUidRef.current)return false;
   const items=rewardCandidatesRef.current.items;
   let error=null;
   try{const res=await db.rpc('reward_inbox_sync',{p_items:items});error=res?.error||null;}catch(err){error=err;}
   if(error){if(isMissingRewardInboxError(error)){rewardInboxSupportedRef.current=false;setRewardInboxReady(false);setRewardInboxLoading(false);return false;}console.error(error);N(pointErrorMessage(error));return false;}
   await rewardRefreshRef.current?.();
   try{const curUid=rewardInboxUidRef.current;if(curUid)refreshTitleExtras([curUid]);}catch{}
   return true;
  });
 }
 async function syncRewardInbox(force){
  if(!db||!session?.user?.id||!rewardInboxSupportedRef.current)return;
  rewardInboxUidRef.current=session.user.id;
  await rewardSyncRunnerRef.current.request(()=>rewardCandidatesRef.current.key,!!force);
 }
 async function refreshGoalMilestones(force){
  if(!db||!session?.user?.id||goalMsMissingRef.current)return null;
  const now=Date.now();
  if(!force&&(goalMsBusyRef.current||now-goalMsLastRef.current<4000))return null;
  if(goalMsBusyRef.current)return null;
  goalMsBusyRef.current=true;
  try{
   const res=await db.rpc('evaluate_goal_milestones');
   if(res&&res.error){
    const code=String(res.error.code||'');const msg=String(res.error.message||'');
    if(['PGRST202','PGRST205','42883','42P01'].includes(code)||/evaluate_goal_milestones|Could not find the function/i.test(msg)){goalMsMissingRef.current=true;setGoalMilestones(null);return null;}
    console.warn('goal milestones',res.error);return null;
   }
   const norm=normalizeGoalMilestones(res&&res.data);
   if(!norm)return null;
   setGoalMilestones(norm);
   goalMsLastRef.current=Date.now();
   if(norm.granted>0){try{await refreshRewardInbox();}catch{}try{await refreshPoints();}catch{}}
   return norm;
  }catch(err){console.warn('goal milestones',err);return null;}
  finally{goalMsBusyRef.current=false;}
 }
 async function claimRewardInbox(ids){
  if(!db||!session?.user?.id||rewardClaimBusy)return null;
  setV47Guide(g=>g&&g.key==='reward_claim_all'?null:g);
  setRewardClaimBusy(true);
  try{
   const p_ids=Array.isArray(ids)&&ids.length?ids:null;
   const {data,error}=await db.rpc('claim_reward_inbox',{p_ids});
   if(error)throw error;
   const payload=(Array.isArray(data)?data[0]:data)||{};
   // v53 #5: 수령 RPC 응답 즉시 반환 → RewardRevealModal 이 바로 열린다. 새로고침은 백그라운드 병렬(await 안 함).
   const bg=Promise.allSettled([Promise.resolve().then(()=>refreshPoints()),Promise.resolve().then(()=>refreshRewardInbox()),Promise.resolve().then(()=>refreshV46Daily()),Promise.resolve().then(()=>refreshTitleExtras([session?.user?.id||''])),Promise.resolve().then(()=>refreshOverlevelClaims()),Promise.resolve().then(()=>refreshGoalMilestones(true))]);
   bg.catch(()=>{});
   return payload;
  }catch(err){console.error(err);N(pointErrorMessage(err));return null;}
  finally{setRewardClaimBusy(false);}
 }
 // ✨ v30 전 보상 수령 풀스크린 연출 — 보상함에서 어떤 보상이든 수령 시 큐로 재생 · '캐릭터 보기'는 로비로 이동
 function handleRevealCeremony(entries){if(Array.isArray(entries)&&entries.length)setRevealQueue(entries);}
 function viewUnlockedCharacter(entry){
  setRevealQueue([]);setRewardInboxOpen(false);
  if(!entry||!entry.avatarId)return;
  const av=getAvatar(entry.avatarId);
  const st=seasonStatsByMember[session?.user?.id]||defaultSeasonStats(new Date());
  const selectable=isAvatarSelectable(av,st.maxLevelEver,profile?.system_role==='admin');
  if(session?.user?.id)selectCharacterMember(session.user.id);
  Selected(null);Page('weekly');
  N(selectable?av.name+' 캐릭터는 보관함 캐릭터 탭에서 고를 수 있어요.':av.name+' 캐릭터는 '+(st.shortLabel||'시즌')+' Lv.'+av.unlockLevel+'부터 고를 수 있어요.');
 }
 useEffect(()=>{
  const uid=session?.user?.id;
  if(!uid||!rewardInboxSupportedRef.current)return undefined;
  const switched=rewardInboxUidRef.current!==uid;
  if(switched){rewardInboxUidRef.current=uid;rewardSyncRunnerRef.current?.reset();setRewardInbox([]);setRewardInboxReady(false);setRewardInboxLoading(true);}
  let cancelled=false;
  (async()=>{if(switched||!rewardInboxReady){await refreshRewardInbox();return;}if(!cancelled&&rewardInboxSupportedRef.current)await syncRewardInbox(false);})();
  return ()=>{cancelled=true;};
},[session?.user?.id,rewardInboxReady,rewardCandidatesKey]);
 // ===== v66: 주간·월간 목표 마일스톤 — 앱 로드·미션 시트 열기 때 서버가 직접 판정(경량 RPC) =====
 useEffect(()=>{
  const uid=session?.user?.id;
  if(!uid||!db||!profile||profile.status!=='approved')return undefined;
  goalMsMissingRef.current=false;goalMsLastRef.current=0;
  let cancelled=false;
  (async()=>{if(!cancelled){try{await refreshGoalMilestones(true);}catch{}}})();
  return ()=>{cancelled=true;};
 },[session?.user?.id,profile?.status]);
 useEffect(()=>{
  if(page!=='home'||!session?.user?.id)return undefined;
  const t=setTimeout(()=>{try{refreshGoalMilestones(true);}catch{}},150);
  return ()=>clearTimeout(t);
 },[page,session?.user?.id]);
 // ===== 🚀 v46: 튜토리얼 미션 + 개인 맞춤 +5% 일간 미션 (판정·지급은 서버 RPC) =====
 async function loadV46Tutorial(){
  if(!db||!v46Uid)return;
  try{
   const{data,error}=await db.from('tutorial_mission_progress').select('mission_key').eq('user_id',v46Uid);
   if(error){if(isMissingV46Error(error))return;return;}
   const keys=(data||[]).map(r=>String(r.mission_key));
   v46TutKeysRef.current=keys;
   setV46TutKeys(keys);
   setV46TutLoaded(true);
  }catch{}
 }
 function showV47Toast(text,diamonds){
  const id=Date.now()+'-'+Math.random();
  setV47Toast({id,text:String(text||''),diamonds:Math.max(0,Number(diamonds)||0)});
  if(v47ToastTimerRef.current)clearTimeout(v47ToastTimerRef.current);
  v47ToastTimerRef.current=setTimeout(()=>setV47Toast(null),2400);
 }
 function closeV47Guide(){
  if(v47GuideClearRef.current)clearTimeout(v47GuideClearRef.current);
  setV47Guide(null);
 }
 function clearV47GuideSoon(key,delay){
  if(v47GuideClearRef.current)clearTimeout(v47GuideClearRef.current);
  v47GuideClearRef.current=setTimeout(()=>setV47Guide(g=>g&&g.key===key?null:g),Math.max(0,Number(delay)||0));
 }
 function startV47TutorialGuide(key){
  if(viewingOther||!key||v46TutKeysRef.current.includes(key))return;
  const g=V46_TUTORIAL_GUIDE[key];
  if(!g)return;
  // v48: 요약 카드 '시작하기 · 이어하기' → guidedMode(논스탑 체인) 진입
  v48StartGuided(key);
 }
 function v48StartGuided(key){
  if(viewingOther)return;
  const cur=v46TutKeysRef.current||[];
  // 이미 깬 단계는 자동 스킵 — 지금 열려 있는 '다음 미완료 단계'부터 시작
  let startKey=nextTutorialKey(cur);
  if(key&&!cur.includes(key)&&(!startKey||startKey===key))startKey=key;
  if(!startKey)return;
  v48ClearTimers();
  setV48Guided({key:startKey});v48GuidedRef.current={key:startKey};
  v48EnterStep(startKey);
 }
 // v48: 단계 화면 진입 — 이전 시트·모달을 같은 렌더에서 닫고 다음 화면 + 코치마크를 세팅(딤 깜빡임 0)
 function v48EnterStep(key){
  if(!key)return;
  const g=V46_TUTORIAL_GUIDE[key];
  if(!g)return;
  v48ClearTimers();
  v48ClearToast();
  setRewardInboxOpen(false);
  TitleDetailId('');
  TitleBookOpen(false);
  closeDailyUpload();
  try{if(window.history.state&&window.history.state.championsTitleBook)window.history.replaceState({...window.history.state,championsTitleBook:false},'',window.location.href);}catch{}
  setV48CloseSignal(n=>n+1);
  Selected(null);
  if(key==='tut_goal'){Page('okr');}
  else if(key==='tut_store'){Page('shop');}
  else if(key==='tut_reward_box'){Page('weekly');setRewardInboxOpen(true);}
  else if(key==='tut_titles'){Page('weekly');openTitleBook();}
  else if(key==='tut_character'||key==='tut_stats'||key==='tut_quotes'||key==='tut_upload'){Page('weekly');}
  if(v48GuidedRef.current){const gp=v48GuidedRef.current;const nxt=gp.practice?{key,practice:true}:{key};v48GuidedRef.current=nxt;setV48Guided(nxt);}
  setV47Guide({key,target:g.target,hint:g.hint,nonce:Date.now()});
  setV47Guide(prev=>prev?{...prev,gesture:g.gesture||'tap',step:tutorialStepOf(key),done:false,count:0,persist:true}:prev);
  // v50: 자동 완료 타이머 없음 — 각 단계는 사용자가 스포트라이트 타깃을 실제로 탭·드래그했을 때만 완료된다(훅훅 넘어감 0)
  v46TutTriesRef.current=0;
 }
 // v48: 미니 바 ×(그만하기) — 예약된 자동 전환 취소 + 가이드 종료(화면은 그대로)
 function v48StopGuided(){
  v48ClearTimers();
  v48PendingStepRef.current='';
  v48GuidedRef.current=null;
  setV48Guided(null);
  closeV47Guide();
 }
 // v48: 축하 모달 '보상 받기' → 보상함 자동 오픈 + [모두 받기] 코치마크(여기를 눌러 한 번에 받아요!)
 function v48OpenRewardFromCelebrate(){
  v48ClearTimers();
  v48ClearToast();
  setV47Celebrate(false);
  v48GuidedRef.current=null;
  setV48Guided(null);
  setV48CloseSignal(n=>n+1);
  Selected(null);Page('weekly');
  setRewardInboxOpen(true);
  setV47Guide({key:'reward_claim_all',target:'reward_all',hint:V48_REWARD_CHIP,nonce:Date.now(),gesture:'tap',step:8,done:false,count:0,persist:true});
 }
 // v48: 첫 접속 웰컴 카드 — '나중에'는 이 세션에서만 숨김(v50: sessionStorage) · '둘러보기 시작' 1탭으로 바로 Step 1 코치마크
 function v48DismissWelcome(){
  v48WelcomeRef.current=true;
  try{sessionStorage.setItem(V48_WELCOME_DISMISS_KEY,'1');}catch{}
  setV48WelcomeDismissed(true);
 }
 function v48StartFromWelcome(){
  v48DismissWelcome();
  v48StartGuided('tut_character');
 }
 // 🛡️ v51: 미션 → 일간 '첫 시작 튜토리얼 완료' 카드 [다시 보기] — 연습 모드(complete_tutorial_mission RPC 0건 · 보상 0 · 프론트 코치마크만 Step 1 → … → 8)
 function v48StartPractice(){
  if(viewingOther)return;
  const first=V46_TUTORIAL_CORE_KEYS[0];
  if(!first)return;
  v48ClearTimers();
  v48ClearToast();
  v48PendingStepRef.current='';
  setV47Celebrate(false);
  v48GuidedRef.current={key:first,practice:true};
  setV48Guided({key:first,practice:true});
  v48EnterStep(first);
 }
 // 🛡️ v51: 연습 모드 단계 완료 — 서버 호출·보상 없이 프론트 상태로만 다음 단계로 이어 간다
 function v48PracticeComplete(key){
  const gp=v48GuidedRef.current;
  if(!gp||!gp.practice||gp.key!==key||gp.done===key)return;
  gp.done=key;
  const idx=V46_TUTORIAL_CORE_KEYS.indexOf(key);
  const targetKey=idx>=0?(V46_TUTORIAL_CORE_KEYS[idx+1]||''):'';
  v48ClearTimers();
  if(!targetKey){
   try{closeDailyUpload();}catch{}
   v48ClearToast();
   v48PendingStepRef.current='';
   v48GuidedRef.current=null;setV48Guided(null);
   closeV47Guide();
   showV47Toast('튜토리얼 다시 보기를 마쳤어요.');
   return;
  }
  v48DoneTimerRef.current=setTimeout(()=>{
   setV47Guide(g=>g&&g.key===key?{...g,done:true,nonce:Date.now(),persist:true}:g);
   showV47Toast('완료 · 다음 단계로 넘어가요');
  },V48_DONE_DELAY_MS);
  v48AdvTimerRef.current=setTimeout(()=>{
   if(!v48GuidedRef.current)return;
   if(revealModalOpenRef.current){v48PendingStepRef.current=targetKey;return;}
   v48EnterStep(targetKey);
  },V48_ADVANCE_MS);
 }
 // 🛡️ v51: 보상 수령 연출이 닫히는 즉시 보류해 둔 다음 단계(Step 4 스탯 등)로 전환 — 연출 위에 코치마크가 겹치지 않는다(페인트 전 layout effect)
 useLayoutEffect(()=>{
  if(revealModalOpen){setV47Guide(g=>g&&g.key==='reward_claim_all'?null:g);return;}
  const pending=v48PendingStepRef.current;
  if(!pending)return;
  v48PendingStepRef.current='';
  if(v48GuidedRef.current)v48EnterStep(pending);
 },[revealModalOpen]);
 // v48: 말풍선 3탭 카운터(1/3 → 2/3 → 3/3) 코치마크 말풍선에 실시간 반영
 function v48QuoteProgress(count){
  setV47Guide(g=>g&&g.key==='tut_quotes'?{...g,count:Math.min(3,Math.max(0,Number(count)||0))}:g);
 }
 function v49RecoverGuidedStep(key){
  const gg=v48GuidedRef.current;
  if(gg&&gg.key===key&&v46TutTriesRef.current<3){v46TutTriesRef.current+=1;try{loadV46Tutorial();}catch{}}
 }
 async function completeV46Tutorial(key){
  if(viewingOther||!key)return;
  // 🛡️ v51: 연습 모드에서는 complete_tutorial_mission RPC·보상 지급 없이 프론트 상태로만 다음 단계로 진행한다
  const practiceGuided=v48GuidedRef.current;
  if(practiceGuided&&practiceGuided.practice){if(practiceGuided.key===key)v48PracticeComplete(key);return;}
  if(!db||!v46Uid)return;
  if(v46TutKeysRef.current.includes(key)){if(v46TutPendingRef.current===key)v46TutPendingRef.current='';return;}
  // v49: 이전 단계의 RPC·보상함 동기화가 끝나기 전에 다음 화면이 열려 호출이 버려지지 않도록, 바쁘면 대기열에 남겨 끝난 뒤 반드시 재시도한다.
  if(v46TutBusyRef.current){v46TutPendingRef.current=key;return;}
  // v47 순차 단계 해금: 지금 열려 있는 '다음 단계'만 기록한다(서버도 순서 위반은 PT400 으로 차단).
  const nextKey=nextTutorialKey(v46TutKeysRef.current);
  // v49: guided 단계인데 로컬 키가 서버보다 뒤처져 있으면 튜토리얼 상태를 다시 읽어 복구한다.
  if(nextKey&&key!==nextKey)v49RecoverGuidedStep(key);
  if(nextKey&&key!==nextKey)return;
  v46TutBusyRef.current=key;
  setV46TutKeys(prev=>prev.includes(key)?prev:[...prev,key]);
  try{
   const{data,error}=await db.rpc('complete_tutorial_mission',{p_mission_key:key});
   if(error){
    if(isMissingV46Error(error))return;
    setV46TutKeys(prev=>prev.filter(k=>k!==key));
    if(String(error.message||'').includes('순서대로')||String(error.code||'')==='PT400'){try{loadV46Tutorial();}catch{}return;}
    console.error(error);N(pointErrorMessage(error));return;
   }
   const payload=(Array.isArray(data)?data[0]:data)||{};
   const nextKeys=Array.isArray(payload.completed_keys)?payload.completed_keys.map(String):(v46TutKeysRef.current.includes(key)?v46TutKeysRef.current:[...v46TutKeysRef.current,key]);
   v46TutKeysRef.current=nextKeys;
   setV46TutKeys(nextKeys);
   // v49: 키가 반영된 즉시 busy 해제 — 다음 단계 자동 전환이 이전 단계의 보상함 동기화를 기다리다 버려지지 않게 한다.
   if(v46TutBusyRef.current===key)v46TutBusyRef.current='';
   v46TutTriesRef.current=0;
   const inserted=!!payload.inserted;
   const def=V46_TUTORIAL_MISSIONS.find(m=>m.key===key)||{points:50,diamonds:5};
   const parts=[];if(Number(def.points)>0)parts.push('+'+formatPoints(def.points)+'P');if(Number(def.diamonds)>0)parts.push('+'+def.diamonds+' 다이아');
   const toastMsg='완료 · '+(parts.join(' · ')||'보상 획득');
   if(inserted){
    setV47TutPopKey(payload.all_clear_inserted?[key,'tut_all_clear']:[key]);
    if(payload.all_clear_inserted)setV47Celebrate(true);
   }
   if(v48GuidedRef.current){
    if(payload.all_clear_inserted||!nextTutorialKey(nextKeys)){
     // 8/8 완주: 업로드 시트를 닫고 축하 모달 즉시 노출 · guidedMode 종료(토스트는 축하 모달로 대체)
     try{closeDailyUpload();}catch{}
     v48ClearTimers();
     v48ClearToast();
     v48PendingStepRef.current='';
     v48GuidedRef.current=null;setV48Guided(null);
     closeV47Guide();
    }else if(inserted){
     // v48 논스탑: 제스처 코치마크를 먼저 보여준 뒤(체크 팝 + 완료 · +50P·💎5 스프링 피드백) 자동으로 다음 미완료 단계로 이동
     const targetKey=nextTutorialKey(nextKeys);
     v48ClearTimers();
     v48DoneTimerRef.current=setTimeout(()=>{
      setV47Guide(g=>g&&g.key===key?{...g,done:true,nonce:Date.now(),persist:true}:g);
      showV47Toast(toastMsg,def.diamonds);
     },V48_DONE_DELAY_MS);
     // v51: 보상 수령 연출(RewardRevealModal)이 열려 있으면 닫힐 때까지 다음 단계 전환·보상함 닫기를 보류한다(연출 위 코치마크 겹침 0)
     v48AdvTimerRef.current=setTimeout(()=>{
      if(!v48GuidedRef.current)return;
      if(revealModalOpenRef.current){v48PendingStepRef.current=targetKey;return;}
      v48EnterStep(targetKey);
     },V48_ADVANCE_MS);
    }else{
     // v49: 서버에 이미 완료된 단계(inserted=false)라도 guidedMode면 잠시 뒤 다음 단계로 이어 간다(멈춤 0)
     const targetKey=nextTutorialKey(nextKeys);
     if(targetKey){v48ClearTimers();v48AdvTimerRef.current=setTimeout(()=>{
      if(!v48GuidedRef.current)return;
      if(revealModalOpenRef.current){v48PendingStepRef.current=targetKey;return;}
      v48EnterStep(targetKey);
     },V49_STEP_CONFIRM_MS);}
    }
   }else if(inserted){
    showV47Toast(toastMsg,def.diamonds);
    clearV47GuideSoon(key,1100);
   }
   if(inserted){
    try{await syncRewardInbox(true);}catch{}
    try{await refreshRewardInbox();}catch{}
   }
  }catch(err){setV46TutKeys(prev=>prev.filter(k=>k!==key));}
  finally{
   if(v46TutBusyRef.current===key)v46TutBusyRef.current='';
   // v49: busy 때문에 버려졌던 완료 요청은 끝난 뒤 반드시 이어서 처리한다(최대 6회).
   const pend=v46TutPendingRef.current;
   if(pend){v46TutPendingRef.current='';if(v46TutTriesRef.current<6){v46TutTriesRef.current+=1;setTimeout(()=>{completeV46Tutorial(pend);},30);}}
  }
 }
 async function refreshV46Daily(){
  if(!db||!v46Uid)return null;
  setV46DailyLoading(true);setV46DailyError('');
  try{
   const{data,error}=await db.rpc('get_my_daily_missions',{p_date:null});
   if(error){
    if(isMissingV46Error(error)){setV46DailyMissing(true);setV46Daily({ok:true,active:false,preview:false,date:'',assignments:[]});return null;}
    setV46DailyError(pointErrorMessage(error));setV46Daily({ok:true,active:false,preview:false,date:'',assignments:[]});return null;
   }
   const board=normalizeDailyBoard(data);
   setV46Daily(board);
   if(board.granted>0){try{await refreshRewardInbox();}catch{}try{await refreshPoints();}catch{}}
   return board;
  }catch(err){console.error(err);setV46DailyError(pointErrorMessage(err));setV46Daily({ok:true,active:false,preview:false,date:'',assignments:[]});return null;}
  finally{setV46DailyLoading(false);}
 }
 // v53 #6: 주말 [오늘 나가요] → 주말 보너스 3종 열기(서버 판정·적립)
 async function optInWeekendMission(){
  if(!db||!v46Uid)return null;
  setV46DailyLoading(true);setV46DailyError('');
  try{
   const{data,error}=await db.rpc('opt_in_weekend_mission',{p_date:null});
   if(error){
    if(isMissingV46Error(error)){setV46DailyError('');return null;}
    setV46DailyError(pointErrorMessage(error));return null;
   }
   const board=normalizeDailyBoard(data);
   setV46Daily(board);
   if(board.granted>0){try{refreshRewardInbox();}catch{}try{refreshPoints();}catch{}}
   return board;
  }catch(err){console.error(err);setV46DailyError(pointErrorMessage(err));return null;}
  finally{setV46DailyLoading(false);}
 }
 // v77: 오늘의 3초 재미 미션 제출 — 서버 RPC(submit_daily_participation)가 검증·멱등·보상함 적립까지 결정한다.
 async function submitV77Participation(kind,payload){
  if(!db||!v46Uid)return{ok:false,error:'잠시 뒤 다시 시도해 주세요.'};
  try{
   const{data,error}=await db.rpc('submit_daily_participation',{p_kind:String(kind||''),p_payload:payload||{}});
   if(error){
    if(isMissingV46Error(error))return{ok:false,error:'지금은 참여 미션을 쓸 수 없어요.'};
    return{ok:false,error:pointErrorMessage(error)};
   }
   const sub=(data&&typeof data==='object'&&data.submit)?data.submit:{};
   const board=normalizeDailyBoard(data);
   setV46Daily(board);
   if(board.granted>0){try{await refreshRewardInbox();}catch{}try{await refreshPoints();}catch{}}
   return{ok:true,accepted:sub.accepted===true,duplicate:sub.duplicate===true,correct:(sub.correct===true?true:(sub.correct===false?false:null)),explanation:String(sub.explanation||'')};
  }catch(err){console.error(err);return{ok:false,error:pointErrorMessage(err)};}
 }
 async function refreshV46PreviewMembers(){
  if(!db||!v46Uid)return null;
  try{
   const{data,error}=await db.rpc('get_daily_mission_preview_members');
   if(error){setV46PreviewMembersDb(null);return null;}
   const rows=Array.isArray(data)?data:(data?[data]:[]);
   setV46PreviewMembersDb(rows.map(r=>({id:String(r.user_id||r.id||''),name:r.full_name||'팀원',teamName:r.team_name||'',isSelf:r.is_self===true})).filter(r=>r.id));
   return rows;
  }catch(err){setV46PreviewMembersDb(null);return null;}
 }
 async function requestV46Preview(date,memberId){
  if(!db||!v46Uid||!date)return;
  const mid=String(memberId||'');
  const key=date+'|'+mid;
  if(v46PreviewReqRef.current===key)return;
  v46PreviewReqRef.current=key;
  setV46Preview({date,memberId:mid,loading:true,board:null,error:''});
  try{
   const{data,error}=await db.rpc('preview_daily_missions',{p_date:date,p_user_id:mid||null});
   if(error){
    if(isMissingV46Error(error)){setV46Preview({date,memberId:mid,loading:false,board:normalizeDailyBoard({ok:true,active:false,preview:true,date,assignments:[]}),error:''});return;}
    throw error;
   }
   setV46Preview({date,memberId:mid,loading:false,board:normalizeDailyBoard(data),error:''});
  }catch(err){
   v46PreviewReqRef.current='';
   setV46Preview({date,memberId:mid,loading:false,board:null,error:pointErrorMessage(err)});
  }
 }
 useEffect(()=>{
  if(!v46Uid)return;
  v46PreviewReqRef.current='';
  setV46PreviewMember('');
  loadV46Tutorial();
  refreshV46Daily();
  refreshV46PreviewMembers();
 },[v46Uid]);
 // v50: 화면이 열렸다는 이유만으로 튜토리얼 단계를 자동 완료하지 않는다(목표·스토어·보상함·도감·일지 모두 실제 클릭 시 완료)
 // v48: 보상함을 닫으면 [모두 받기] 코치마크도 함께 해제(완주 후 1회 클릭/닫기 시 종료)
 useEffect(()=>{if(!rewardInboxOpen)setV47Guide(g=>g&&g.key==='reward_claim_all'?null:g);},[rewardInboxOpen]);
 const rewardInboxPending=useMemo(()=>pendingRewardItems(rewardInbox),[rewardInbox]);
 const rewardInboxTotals=useMemo(()=>pendingRewardTotals(rewardInboxPending),[rewardInboxPending]);
 const rewardInboxBadge=rewardInboxTotals.count;
 const inboxDiamondClaimed=useMemo(()=>rewardInboxSummary?Math.max(0,Number(rewardInboxSummary.claimed&&rewardInboxSummary.claimed.diamonds)||0):claimedInboxDiamonds(rewardInbox,session?.user?.id),[rewardInbox,rewardInboxSummary,session?.user?.id]);
 useEffect(()=>{
  const uid=session?.user?.id;if(!uid)return;
  const ids=claimedInboxCosmeticIds(rewardInbox,uid);if(!ids.length)return;
  let next=diamondStoreRef.current,changed=false;
  for(const id of ids){const res=grantOwnedItem(next,uid,id);if(res&&res.changed){next=res.state;changed=true;}}
  if(changed){diamondStoreRef.current=next;saveDiamondStore(next);setDiamondStore(next);} // v31: updateDiamondStore TDZ(선언 전 참조) 회피
 },[rewardInbox,session?.user?.id]);
 // ===== v53 B2: 꾸미기 소유권·장착 DB 동기화 (DB 정본 · 기존 localStorage 최초 1회 이관) =====
 useEffect(()=>{
  const uid=session?.user?.id;if(!uid||!db)return undefined;
  if(cosmeticsSyncedFor.current===uid)return undefined;
  cosmeticsSyncedFor.current=uid;
  let cancelled=false;
  (async()=>{
   try{
    const res=await fetchMyCosmetics(db);
    if(cancelled||res.missing||res.error||!res.data)return;
    let data=res.data;
    if(data.has_row===false){
     const local=userDiamondStore(diamondStoreRef.current,uid);
     if(userHasLocalCosmetics(local)){
      const mig=await migrateMyCosmetics(db,local.owned,local.equipped,local.equippedSkinsBySpecies);
      if(cancelled)return;
      if(!mig.missing&&!mig.error&&mig.data)data=mig.data;
     }
    }
    if(cancelled)return;
    setCosmeticsDbReady(true);
    const next=mergeDbUserCosmetics(diamondStoreRef.current,uid,data);
    diamondStoreRef.current=next;saveDiamondStore(next);setDiamondStore(next);
   }catch(err){if(isMissingCosmeticsError(err))return;console.error(err);}
  })();
  return ()=>{cancelled=true;};
 },[session?.user?.id]);
 const badgeText=n=>n>99?'99+':String(n);
 const growthTitleMemberId=titleBookMemberId||selectedGrowthMemberId||session?.user?.id||'';
 const growthTitleMember=directoryMembers.find(m=>m.id===growthTitleMemberId)||(growthTitleMemberId===session?.user?.id?profile:null)||{full_name:profile?.full_name};
 const growthTitleTitles=titleDataByMember[growthTitleMemberId]||[];
 const growthTitleIsSelf=growthTitleMemberId===session?.user?.id;
 async function claimMission(m,e){
  if(!m||claimBusy)return;
  if(m.preview){
   if(previewClaimed.includes(m.eventKey))return;
   const fxBtn=e&&e.currentTarget?e.currentTarget:null;const fxRect=fxBtn&&fxBtn.getBoundingClientRect?fxBtn.getBoundingClientRect():null;const fxEl=fxBtn&&fxBtn.closest?fxBtn.closest('.kr, .mission-row, .title-book-card, .title-inline-detail, .title-detail-sheet'):null;
   setClaimBusy(m.eventKey);
   PreviewClaimed(prev=>prev.includes(m.eventKey)?prev:[...prev,m.eventKey]);
   PreviewGained(v=>v+Number(m.reward||0));
   playRewardFx(fxRect,Number(m.reward||0),fxEl);setCoinPop(true);if(coinPopTimerRef.current)clearTimeout(coinPopTimerRef.current);coinPopTimerRef.current=setTimeout(()=>setCoinPop(false),700);
   window.setTimeout(()=>setClaimBusy(''),350);
   return;
  }
  if(viewingOther){N('미리보기 중이라 포인트는 받지 않아요.');return;}
  if(!pointReady){N('지금 준비 중이에요. 잠시 뒤 다시 확인해 주세요.');return;}
  const fxBtn=e&&e.currentTarget?e.currentTarget:null;const fxRect=fxBtn&&fxBtn.getBoundingClientRect?fxBtn.getBoundingClientRect():null;const fxEl=fxBtn&&fxBtn.closest?fxBtn.closest('.kr, .mission-row, .title-book-card, .title-inline-detail'):null;
  setClaimBusy(m.eventKey);
  try{
   let res;
   if(m.kind==='daily')res=await db.rpc('claim_daily_point',{p_date:m.date});
   else if(m.kind==='task')res=await db.rpc('claim_task_point',{p_initiative_id:m.initiativeId});
   else if(m.kind==='kr')res=await db.rpc('claim_kr_point',{p_kr_id:m.krId,p_period:m.period});
   else if(m.kind==='title')res=await db.rpc('claim_title_point',{p_title_id:m.titleId,p_month:m.scope==='monthly'?(m.month||pMonth):null});
   if(!res){N('포인트 적립을 요청하지 못했어요.');return;}
   if(res.error)throw res.error;
   const payload=(Array.isArray(res.data)?res.data[0]:res.data)||{};
   playRewardFx(fxRect,payload.delta??m.reward,fxEl);setCoinPop(true);if(coinPopTimerRef.current)clearTimeout(coinPopTimerRef.current);coinPopTimerRef.current=setTimeout(()=>setCoinPop(false),700);
   await refreshPoints();await refreshRewardInbox();
  }catch(err){console.error(err);N(pointErrorMessage(err));}
  finally{setClaimBusy('');}
 }
 async function claimTitleFromBook(t,e){
  // v42 #5: 칭호 보상 수령은 🎁 보상함(claim_reward_inbox)으로 일원화 — 도감/상세에서 claim_title_point 직접 호출 제거.
  //         여기서는 관리자 ?preview_rewards=1 미리보기(메모리 연출 · DB 무변경)만 처리한다.
  if(!t||claimBusy)return;
  if(!(previewMode&&previewTitleIds.includes(t.id)))return;
  const pKey=PREVIEW_TITLE_KEY(t.id);
  if(previewClaimed.includes(pKey))return;
  const fxBtn=e&&e.currentTarget?e.currentTarget:null;const fxRect=fxBtn&&fxBtn.getBoundingClientRect?fxBtn.getBoundingClientRect():null;const fxEl=fxBtn&&fxBtn.closest?fxBtn.closest('.title-inline-detail, .title-detail-sheet, .title-book-card'):null;
  const pts=getTitleRewardPoints(t.id,t.rarity,pointSettings,pointsData.titleRewards||{});
  setClaimBusy(pKey);
  PreviewClaimed(prev=>prev.includes(pKey)?prev:[...prev,pKey]);
  PreviewGained(v=>v+pts);
  playRewardFx(fxRect,pts,fxEl);setCoinPop(true);if(coinPopTimerRef.current)clearTimeout(coinPopTimerRef.current);coinPopTimerRef.current=setTimeout(()=>setCoinPop(false),700);
  window.setTimeout(()=>setClaimBusy(''),350);
 }

 const openerGaugeRef=useRef(null);
 const openerFlagsRef=useRef({});
 openerFlagsRef.current={imgLoaded:openerImgLoaded,authChecked:openerAuthChecked,hasSession:!!session,hasProfile:!!profile,dataSettled:refreshState==='success'||refreshState==='error'};
 useEffect(()=>{
  if(!showOpener)return undefined;
  if(typeof document!=='undefined'){const tm=document.querySelector('meta[name="theme-color"]');if(tm)tm.setAttribute('content',openerThemeColorOf(openerVariant));}
  const start=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
  const MIN_MS=1650,MAX_MS=3000;
  let raf=0,p=4,finished=false,t1=0,t2=0;
  const paint=v=>{const f=openerGaugeRef.current?openerGaugeRef.current.querySelector('.v55-gauge-fill'):null;if(f)f.style.width=v.toFixed(1)+'%';if(openerGaugeRef.current)openerGaugeRef.current.setAttribute('aria-valuenow',String(Math.round(v)));};
  paint(p);
  const finish=()=>{if(finished)return;finished=true;paint(100);t1=window.setTimeout(()=>setOpenerLeaving(true),160);t2=window.setTimeout(()=>setShowOpener(false),160+420);};
  const tick=ts=>{
   if(finished)return;
   const now=typeof ts==='number'?ts:Date.now();
   const elapsed=now-start;
   const ramp=Math.max(4,Math.min(100,103*(1-Math.pow(1-Math.min(1,elapsed/(MIN_MS*.9)),2))));
   let target=Math.min(openerProgressTarget(openerFlagsRef.current),ramp);
   if(elapsed>=MAX_MS)target=100;
   if(target>=100&&elapsed<MIN_MS)target=96;
   p=stepOpenerProgress(p,target);
   paint(p);
   if(target>=100&&p>=99.4&&elapsed>=MIN_MS){finish();return;}
   raf=window.requestAnimationFrame(tick);
  };
  raf=window.requestAnimationFrame(tick);
  return()=>{window.cancelAnimationFrame(raf);window.clearTimeout(t1);window.clearTimeout(t2);};
 },[showOpener,openerVariant]);
 useEffect(()=>{if(showOpener||typeof document==='undefined')return;const tm=document.querySelector('meta[name="theme-color"]');if(tm)tm.setAttribute('content',LOBBY_THEME_COLOR);},[showOpener]);
 if(showOpener)return <div className={'app-opener v55-opener'+(openerLeaving?' is-leaving':'')} data-opener-variant={openerVariant} aria-label="Champions OKR 시작 화면">
  <div className="v55-stage v55-opener-stage">
   <img className="v55-bg" src={OPENER_ASSET[openerVariant]} alt="" draggable={false} decoding="async" fetchpriority="high" onLoad={()=>setOpenerImgLoaded(true)} onError={()=>setOpenerImgLoaded(true)}/>
   <div className="v55-gauge" ref={openerGaugeRef} role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="불러오는 중"><span className="v55-gauge-fill"/></div>
   <p className="opener-greeting" data-opener-greeting="1">{timeGreetingOf(new Date(),profile?.full_name||'')}</p>
  </div>
 </div>;
 if(!db)return <div className="setup"><div className="brand"><Target/> Champions OKR</div><h1>팀의 목표를<br/>하나로 연결합니다.</h1><p>설정을 마치면 바로 시작할 수 있어요. 서비스 연결 설정이 필요해요.</p><ol><li>Supabase 프로젝트 생성</li><li>supabase/schema.sql 실행</li><li>배포 환경변수 VITE_SUPABASE_URL 및 VITE_SUPABASE_PUBLISHABLE_KEY 입력</li></ol><a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase 열기 ↗</a></div>;
 if(!session)return <div className="auth-wrap"><div className="auth-card"><div className="brand"><Target/> Champions OKR</div><h1>{mode==='login'?'다시 만나서 반가워요':'팀원 가입 신청'}</h1><p className="muted">팀 목표와 실적을 한곳에서 봐요.</p>{mode==='signup'&&<div className="email-verification-guide"><b>이메일 인증 안내</b><p>가입 신청을 보내면 인증 메일이 도착해요. 받은편지함에서 인증 메일을 열고, 메일의 링크를 누르면 인증이 끝나요.</p><ol><li>받은편지함에서 인증 메일을 열어요.</li><li>메일의 링크를 누르면 인증이 끝나요.</li><li>메일이 보이지 않으면 스팸함도 확인해 주세요.</li></ol><small>인증을 마치면 로그인할 수 있고, 관리자가 확인한 뒤 바로 시작할 수 있어요.</small></div>}{mode==='signup'&&<label>이름<input value={name} onChange={e=>Name(e.target.value)} placeholder="이름" required minLength={1}/></label>}<label>이메일<input type="email" value={email} onChange={e=>E(e.target.value)} placeholder="이메일 주소" required autoComplete="email"/></label><label>비밀번호<input type="password" value={password} onChange={e=>W(e.target.value)} placeholder="8자 이상" required minLength={mode==='signup'?8:1} autoComplete={mode==='signup'?'new-password':'current-password'}/></label><button className="primary wide" disabled={busy} onClick={auth}>{busy?(mode==='login'?'로그인하는 중…':'가입 신청 보내는 중…'):mode==='login'?'로그인':'가입 신청'}</button><button className="text-btn" onClick={()=>Mode(mode==='login'?'signup':'login')}>{mode==='login'?'처음이신가요? 가입 신청':'로그인으로 돌아가기'}</button>{mode==='login'&&<small className="auth-help">비밀번호가 기억나지 않으면 지점 관리자에게 재설정을 요청해 주세요.</small>}{notice&&<p className="notice">{notice}</p>}</div></div>;
 if(busy&&!profile)return <div className="center">오늘 기록을 불러오고 있어요…</div>;
 if(!profile||profile.status!=='approved'){const rejected=!!profile&&profile.status==='rejected';return <div className="auth-wrap"><div className="auth-card"><div className="brand"><ShieldCheck/> {rejected?'가입 승인 안내':'가입 승인 대기'}</div><h1>{rejected?'지금은 함께하기 어려워요':'곧 함께할 수 있어요'}</h1><p className="muted">{rejected?'보내주신 가입 신청은 이번에 승인되지 않았어요. 궁금한 점이 있으면 지점 관리자에게 물어봐 주세요.':'가입 신청이 접수됐어요. 확인되는 대로 바로 열어드릴게요.'}</p>{notice&&<p className="notice">확인 정보: {notice}</p>}<p className="muted">상태: {rejected?'승인되지 않았어요':'확인 중'}</p><button className="secondary wide" onClick={signOutNow}>로그아웃</button></div></div>;}
 const ptrVisible=ptrPull>0||ptrRefreshing||ptrDone;
 const ptrY=ptrRefreshing||ptrDone?0:Math.round(-54+Math.min(1,ptrPull/72)*54);
 const ptrPill=ptrVisible?<div className={'ptr-pill'+(ptrRefreshing?' is-busy':'')+(ptrDone?' is-done':'')+(ptrPull>=72&&!ptrRefreshing&&!ptrDone?' is-ready':'')} style={{transform:`translate(-50%, ${ptrY}px)`,opacity:ptrRefreshing||ptrDone?1:Math.max(.2,Math.min(1,ptrPull/48))}} role="status" aria-live="polite"><RefreshCw size={13} className={ptrRefreshing?'ptr-spin':''}/> {ptrRefreshing?'새로고침 중…':ptrDone?'업데이트 완료':ptrPull>=72?'놓으면 새로고침':'아래로 당겨 새로고침'}</div>:null;
 // ===== 💎 다이아 2재화 (캐릭터 꾸미기 전용 · localStorage 영속 · DB 무변경) =====
 const diamondUid=session?.user?.id||'';
 const inboxCosmeticIds=(rewardInboxSummary&&Array.isArray(rewardInboxSummary.claimed_item_ids))?rewardInboxSummary.claimed_item_ids:claimedInboxCosmeticIds(rewardInbox,diamondUid);
 const myDiamondSpent=diamondSpentOf(diamondStore,diamondUid,inboxCosmeticIds);
 const myDiamondEarned=diamondEarnings.total+inboxDiamondClaimed;
 const myDiamondBalance=Math.max(0,myDiamondEarned-myDiamondSpent);
 const viewerSeasonStats=seasonStatsByMember[diamondUid]||defaultSeasonStats(new Date());
 const viewerMaxLevel=viewerSeasonStats.maxLevelEver||1;
 const currentSeasonKeyNow=getCurrentSeason(new Date()).seasonKey;
 const mySeasonOverlevelClaimed=overlevelClaimRows.filter(r=>r&&String(r.season_key||'')===currentSeasonKeyNow).length;
 // v40: 관리자 테스트 계정은 스토어 스킨 해금 검증도 100레벨 전체 해금으로 통과 (일반 팀원은 기존 maxLevelEver)
 const viewerUnlockLevel=admin?100:viewerMaxLevel;
 const updateDiamondStore=next=>{diamondStoreRef.current=next;saveDiamondStore(next);setDiamondStore(next);};
 function pulseDiamondPop(){setDiamondPop(true);if(diamondPopTimerRef.current)window.clearTimeout(diamondPopTimerRef.current);diamondPopTimerRef.current=window.setTimeout(()=>setDiamondPop(false),700);}
 // v53 B2: DB 동기화 모드에서는 서버 RPC가 구매·장착을 원자적으로 저장한다(실패 시 서버 메시지 표시).
 async function handleBuyDiamond(itemId){
  const base=diamondStoreRef.current;
  const localRes=purchaseDiamondItem(base,diamondDuidSafe(),itemId,myDiamondEarned,{maxLevelEver:viewerUnlockLevel});
  if(!localRes.ok){N(localRes.message||'구매할 수 없어요.');return localRes;}
  const doneMsg='💎 '+localRes.item.name+' 구매 완료! '+formatDiamonds(localRes.item.price)+'💎 차감';
  if(!cosmeticsDbReadyRef.current||!db||!diamondUid){updateDiamondStore(localRes.state);pulseDiamondPop();N(doneMsg);return localRes;}
  if(cosmeticBusyRef.current)return {ok:false,message:'잠시만요.',state:base};
  cosmeticBusyRef.current=true;
  try{
   const r=await buyCosmeticItemDb(db,itemId,myDiamondEarned);
   if(r.error){N(cosmeticErrorMessage(r.error));return {ok:false,message:cosmeticErrorMessage(r.error),state:base,item:localRes.item};}
   const next=mergeDbUserCosmetics(diamondStoreRef.current,diamondDuidSafe(),r.data);updateDiamondStore(next);pulseDiamondPop();N(doneMsg);return {...localRes,ok:true,state:next};
  }finally{cosmeticBusyRef.current=false;}
 }
 function diamondDuidSafe(){return session?.user?.id||'';}
 async function handleStoreEquip(itemId){
  const base=diamondStoreRef.current;
  const localRes=equipDiamondItem(base,diamondDuidSafe(),itemId,{maxLevelEver:viewerUnlockLevel});
  if(localRes&&!localRes.ok){N(localRes.message||'장착할 수 없어요.');return localRes;}
  const finish=(state)=>{updateDiamondStore(state);pulseDiamondPop();if(diamondUid)selectCharacterMember(diamondUid);Selected(null);Page('weekly');N('💎 '+(localRes&&localRes.item?localRes.item.name:'아이템')+' 장착 완료! 보관함에서 확인해 보세요.');return {...(localRes||{ok:true}),ok:true,state,changed:true};};
  if(!cosmeticsDbReadyRef.current||!db||!diamondUid){if(localRes&&localRes.changed)updateDiamondStore(localRes.state);return finish(localRes&&localRes.changed?localRes.state:base);}
  if(cosmeticBusyRef.current)return {ok:false,state:base};
  cosmeticBusyRef.current=true;
  try{
   const r=await equipCosmeticItemDb(db,itemId,false);
   if(r.error){if(r.missing&&localRes&&localRes.ok)return finish(localRes.state);N(cosmeticErrorMessage(r.error));return {ok:false,state:base,item:localRes&&localRes.item};}
   return finish(mergeDbUserCosmetics(diamondStoreRef.current,diamondDuidSafe(),r.data));
  }finally{cosmeticBusyRef.current=false;}
 }
 async function handleToggleDiamond(itemId){
  const base=diamondStoreRef.current;
  const localRes=toggleDiamondItem(base,diamondDuidSafe(),itemId,{maxLevelEver:viewerUnlockLevel});
  if(!localRes.ok){N(localRes.message||'장착할 수 없어요.');return localRes;}
  const msgOf=(reverted)=>reverted?'💎 '+localRes.item.name+' 장착을 해제하고 기본으로 되돌렸어요.':'💎 '+localRes.item.name+' 장착 완료!';
  if(!localRes.changed)return localRes;
  if(!cosmeticsDbReadyRef.current||!db||!diamondUid){updateDiamondStore(localRes.state);if(!localRes.reverted)pulseDiamondPop();N(msgOf(!!localRes.reverted));return localRes;}
  if(cosmeticBusyRef.current)return {ok:false,state:base,item:localRes.item};
  cosmeticBusyRef.current=true;
  try{
   const r=await equipCosmeticItemDb(db,itemId,true);
   if(r.error){
    if(r.missing){updateDiamondStore(localRes.state);if(!localRes.reverted)pulseDiamondPop();N(msgOf(!!localRes.reverted));return localRes;}
    N(cosmeticErrorMessage(r.error));return {ok:false,state:base,item:localRes.item};
   }
   const next=mergeDbUserCosmetics(diamondStoreRef.current,diamondDuidSafe(),r.data);updateDiamondStore(next);
   const reverted=r.data&&r.data.reverted===true;if(!reverted)pulseDiamondPop();N(msgOf(reverted));return {...localRes,state:next,reverted};
  }finally{cosmeticBusyRef.current=false;}
 }
 // v59: 구매 직후 "나중에" — 이전 장착 아이템이 있으면 그 아이템으로 복귀, 없으면 방금 산 아이템을 해제(보유는 유지)
 // v74: 명패 직접 기입 문구 저장 — 서버 set_nameplate_text(최대 12자·금지어 검증) · DB nameplate_text 가 정본
 async function handleSaveNameplateText(text){
  const clean=sanitizeNameplateText(text);
  const uid=diamondDuidSafe();
  const base=diamondStoreRef.current;
  if(!uid)return {ok:false,message:'로그인 정보를 확인할 수 없어요.'};
  if(!cosmeticsDbReadyRef.current||!db){updateDiamondStore(withNameplateText(base,uid,clean));return {ok:true,nameplateText:clean};}
  if(cosmeticBusyRef.current)return {ok:false,message:'잠시만요.'};
  cosmeticBusyRef.current=true;
  try{
   const r=await setNameplateTextDb(db,clean);
   if(r.error){
    if(r.missing){updateDiamondStore(withNameplateText(diamondStoreRef.current,uid,clean));return {ok:true,nameplateText:clean};}
    const msg=cosmeticErrorMessage(r.error);N(msg);return {ok:false,message:msg};
   }
   updateDiamondStore(mergeDbUserCosmetics(diamondStoreRef.current,uid,r.data));
   return {ok:true,nameplateText:clean};
  }finally{cosmeticBusyRef.current=false;}
 }
 // v75: 로비 명패 위치(%) 저장 — 낙관적 반영 후 서버 set_nameplate_pos · 실패 시 이전 위치 복귀 + 안내
 async function handleSaveNameplatePos(x,y){
  const uid=diamondDuidSafe();
  if(!uid)return {ok:false,message:'로그인 정보를 확인할 수 없어요.'};
  const prev=userDiamondStore(diamondStoreRef.current,uid);
  const clean=sanitizeNameplatePos(x,y);
  const seq=++npPosSeqRef.current;
  updateDiamondStore(withNameplatePos(diamondStoreRef.current,uid,clean.x,clean.y));
  if(!cosmeticsDbReadyRef.current||!db)return {ok:true,nameplateX:clean.x,nameplateY:clean.y};
  const r=await setNameplatePosDb(db,clean.x,clean.y);
  if(seq!==npPosSeqRef.current)return {ok:true,nameplateX:clean.x,nameplateY:clean.y};
  if(r.error){
   if(r.missing)return {ok:true,nameplateX:clean.x,nameplateY:clean.y};
   updateDiamondStore(withNameplatePos(diamondStoreRef.current,uid,prev.nameplateX,prev.nameplateY));
   const msg=cosmeticErrorMessage(r.error);N(msg);return {ok:false,message:msg};
  }
  updateDiamondStore(mergeDbUserCosmetics(diamondStoreRef.current,uid,r.data));
  return {ok:true,nameplateX:clean.x,nameplateY:clean.y};
 }
 const publicBubbleOf=id=>{const row=id?publicRosterById[id]:null;const b=row&&row.bubble;if(typeof b==='string'){const it=DIAMOND_ITEM_MAP[b];if(it&&it.slot==='bubble')return it;}return null;};
 const publicNameplateOf=id=>{const row=id?publicRosterById[id]:null;const pn=row&&row.nameplate;if(pn&&typeof pn==='object'&&pn.id){const it=DIAMOND_ITEM_MAP[pn.id];if(it&&it.slot==='nameplate'){const pos=sanitizeNameplatePos(pn.x,pn.y);return{id:it.id,text:typeof pn.text==='string'?sanitizeNameplateText(pn.text):'',x:pos.x,y:pos.y};}}return null;};
 const nameplatePosFor=id=>{if(!id)return null;if(id===diamondUid){const st=userDiamondStore(diamondStore,id);return (st.nameplateX!=null&&st.nameplateY!=null)?{x:st.nameplateX,y:st.nameplateY}:null;}const pn=publicNameplateOf(id);return (pn&&pn.x!=null&&pn.y!=null)?{x:pn.x,y:pn.y}:null;};
 const equippedForMember=id=>{const eq=equippedDiamondsOf(diamondStore,id,avatarIdOf(id));if(id&&id!==diamondUid){const pn=publicNameplateOf(id);if(pn)eq.nameplate=DIAMOND_ITEM_MAP[pn.id];const pb=publicBubbleOf(id);if(pb)eq.bubble=pb;}return eq;};
 const nameplateTextFor=id=>{if(!id)return '';if(id===diamondUid)return userDiamondStore(diamondStore,id).nameplateText||'';const pn=publicNameplateOf(id);return pn?pn.text:'';};
 const teamNameOfMemberId=id=>{const mm=(approvedTitleMembers||[]).find(m=>m.id===id)||(members||[]).find(m=>m.id===id);return (mm&&mm.teams&&mm.teams.name)||(mm&&mm.team_name)||'';};
 async function handleSkipEquip(itemId,prevId){
  const base=diamondStoreRef.current;
  const bought=STORE_ITEM_MAP[itemId];
  const prev=prevId?STORE_ITEM_MAP[prevId]:null;
  const restorePrev=!!(prev&&prev.price>0&&prev.id!==itemId);
  const localRes=restorePrev?equipDiamondItem(base,diamondDuidSafe(),prev.id,{maxLevelEver:viewerUnlockLevel}):toggleDiamondItem(base,diamondDuidSafe(),itemId,{maxLevelEver:viewerUnlockLevel});
  const msg='💎 '+(bought?bought.name:'아이템')+' 구매 완료! 보관해 두었어요. 스토어에서 필요할 때 장착할 수 있어요.';
  if(localRes&&!localRes.ok){N(localRes.message||'장착을 되돌릴 수 없어요.');return localRes;}
  const applyLocal=()=>{if(localRes&&localRes.changed)updateDiamondStore(localRes.state);};
  if(!cosmeticsDbReadyRef.current||!db||!diamondUid){applyLocal();N(msg);return {...(localRes||{ok:true}),ok:true};}
  if(cosmeticBusyRef.current)return {ok:false,state:base};
  cosmeticBusyRef.current=true;
  try{
   const r=restorePrev?await equipCosmeticItemDb(db,prev.id,false):await equipCosmeticItemDb(db,itemId,true);
   if(r.error){
    if(r.missing){applyLocal();N(msg);return {...(localRes||{ok:true}),ok:true};}
    N(cosmeticErrorMessage(r.error));return {ok:false,state:base};
   }
   const next=mergeDbUserCosmetics(diamondStoreRef.current,diamondDuidSafe(),r.data);updateDiamondStore(next);N(msg);return {...(localRes||{ok:true}),ok:true,state:next};
  }finally{cosmeticBusyRef.current=false;}
 }
 const memberOvrMap={...Object.fromEntries((publicRoster||[]).filter(r=>!approvedTitleMembers.some(m=>m.id===r.user_id)).map(r=>[r.user_id,r.ovr??null])),...Object.fromEntries(approvedTitleMembers.map(m=>{const rows=performanceReports.filter(r=>r.author_id===m.id);const latest=rows.reduce((v,r)=>String(r.report_date||'').slice(0,7)>v?String(r.report_date||'').slice(0,7):v,'');return [m.id,computePlayerOvr(latest?rows.filter(r=>String(r.report_date||'').startsWith(latest)):[])];}))};
 const localCharacterMembers=approvedTitleMembers.map(m=>{const t=titleDataByMember[m.id]||[];const rep=selectRepresentativeTitle(t,m.id===session?.user?.id?equippedTitle:null);const sst=seasonStatsByMember[m.id]||null;return {id:m.id,name:m.full_name||m.email||'팀원',teamName:teamNameOf(m.team_id),avatarId:avatarIdOf(m.id),ovr:memberOvrMap[m.id]??null,title:rep?{emoji:rep.emoji,name:rep.name,tier:rep.tier}:null,seasonShort:sst?sst.shortLabel:null,seasonLevel:sst?sst.level:1};});
 const characterMembers=(admin||!publicRoster.length?localCharacterMembers:(()=>{const localById=Object.fromEntries(localCharacterMembers.map(x=>[x.id,x]));return publicRoster.map(r=>{const local=localById[r.user_id];if(local&&r.user_id===session?.user?.id)return local;const t=titleDataByMember[r.user_id]||titlesFromUnlockedIds(r.unlocked_title_ids||[],titleExtrasByMember[r.user_id]||null);const rep=selectRepresentativeTitle(t,null);const sst=seasonStatsFromPublic(r.season_level,r.season_xp);return {id:r.user_id,name:r.full_name||'팀원',teamName:r.team_name||'팀 미배정',avatarId:avatarIdOf(r.user_id),ovr:r.ovr??null,title:rep?{emoji:rep.emoji,name:rep.name,tier:rep.tier}:null,seasonShort:sst?sst.shortLabel:null,seasonLevel:sst?sst.level:1};});})()).sort((a,b)=>(a.id===session?.user?.id?0:1)-(b.id===session?.user?.id?0:1)||String(a.teamName).localeCompare(String(b.teamName),'ko')||String(a.name).localeCompare(String(b.name),'ko'));
 const characterRepresentative=selectRepresentativeTitle(titleDataByMember[selectedGrowthMemberId]||[],selectedGrowthMemberId===session?.user?.id?equippedTitle:null);
 function selectCharacterMember(id){GrowthMemberId(id);GrowthMonth('');}
  const sheetMeta=(()=>{if(page==='okr')return{icon:'🎯',kicker:'CHAMPIONS · OBJECTIVES',title:'목표'};if(page==='shop')return{icon:'🛍️',kicker:'CHAMPIONS · STORE',title:storeTab==='diamonds'?'스토어 · 💎 다이아':'스토어 · 🪙 포인트'};if(page==='home')return{icon:'🎁',kicker:'CHAMPIONS · MISSIONS',title:'미션'};if(page==='news')return{icon:'📰',kicker:'CHAMPIONS · NEWS',title:'소식'};return{icon:'⚙️',kicker:'CHAMPIONS · ADMIN',title:'관리 · '+({members:'팀원 승인',history:'완료 목표',settings:'조직 설정',pointadmin:'포인트 관리'}[page]||'관리')};})();
 const closeSheet=()=>{Selected(null);Page('weekly');};
 const myInitiatives=(()=>{const out=[];if(!session?.user?.id)return out;for(const o of autoObjectives){const idn=objectiveIdentity[o.id];for(const k of (o.key_results||[])){for(const i of (k.initiatives||[])){if(i.assigned_to===session.user.id){out.push({id:i.id,title:i.title,status:i.status||'planned',due:i.due_date||'',krTitle:k.title,objectiveCode:idn?idn.code:'',objectiveTitle:o.title});}}}}const rank={in_progress:0,planned:1,on_hold:2,completed:3};return out.sort((a,b)=>(rank[a.status]??9)-(rank[b.status]??9)||String(a.due).localeCompare(String(b.due)));})();
 // v45: 내 퀘스트 보드 (일간/주간/월간) — 내 데이터만 사용, 보상 수령은 보상함 일원화
 const v45QuestBoard=buildQuestBoard({uid:dashUserId,name:(dashMember&&dashMember.full_name)||(profile&&profile.full_name)||'내',now:new Date(),reports:performanceReports,objectives:autoObjectives,branchSummary:branchAutoSummary,settings:pointSettings,missions:pMissions});
 const v45Sheet=page==='okr'||page==='home';
 // v46 미리보기 대상 (관리자: 팀원 선택 / 일반: 본인) · 미리보기는 실지급 0건
 // v76: 서버 목록(관리자=전원 · 팀장·리더=본인+하위 팀 재귀 · 일반=본인 1명) 우선 · RPC 미적용 DB 는 기존 관리자 계산으로 폴백
 const v46PreviewMembers=Array.isArray(v46PreviewMembersDb)?v46PreviewMembersDb:(admin?approvedTitleMembers.filter(m=>m.id!==v46Uid&&m.team_id).map(m=>({id:m.id,name:m.full_name||m.email||'팀원',teamName:teamNameOf(m.team_id)})).sort((a,b)=>String(a.teamName).localeCompare(String(b.teamName),'ko')||String(a.name).localeCompare(String(b.name),'ko')):[]);
 const v46PreviewMemberId=v46PreviewMembers.length?(v46PreviewMembers.some(m=>m.id===v46PreviewMember)?v46PreviewMember:v46PreviewMembers[0].id):'';
 const v46Prop={todayKst:pToday,admin,viewingOther,dashMember,dashUserId,tutorialKeys:v46TutKeys,tutorialInbox:v46TutInbox,dailyBoard:v46Daily,dailyLoading:v46DailyLoading,dailyError:v46DailyError,dailyMissing:v46DailyMissing,initialPreviewDate:v46InitialPreviewDate,preview:v46Preview,previewMembers:v46PreviewMembers,previewMemberId:v46PreviewMemberId,onPreviewMember:id=>setV46PreviewMember(String(id||'')),onRequestPreview:requestV46Preview,onRefreshDaily:refreshV46Daily,tutorialPopKey:v47TutPopKey,onTutorialPopShown:()=>setV47TutPopKey([]),onTutorialGuide:startV47TutorialGuide,tutorialRemaining:v47TutRemaining,unseenDaily:v47UnseenDaily,missionBadge:v47MissionBadge,onDailySeen:markV47DailySeen,onOptInWeekend:optInWeekendMission,onSubmitParticipation:submitV77Participation,onTutorialReplay:v48StartPractice};
 // ===== 🔗 v48: 연속 가이드 뷰 + 첫 접속 웰컴 카드 조건 =====
 const v48GuidedView=v48Guided?{key:v48Guided.key,step:tutorialStepOf(v48Guided.key),total:8,practice:!!v48Guided.practice,doneCount:v48Guided.practice?Math.max(0,tutorialStepOf(v48Guided.key)-1):V46_TUTORIAL_CORE_KEYS.filter(k=>v46TutKeys.includes(k)).length,hint:(V46_TUTORIAL_GUIDE[v48Guided.key]||{}).hint||'',barLabel:V49_GUIDED_LABELS[v48Guided.key]||''}:null;
 const v48DoneCount=v46TutKeys.filter(k=>V46_TUTORIAL_CORE_KEYS.includes(k)).length;
 const v48WelcomeOpen=!!(v46Uid&&!viewingOther&&v46TutLoaded&&!v48WelcomeDismissed&&!v48Guided&&v48DoneCount===0&&page==='weekly'&&!rewardInboxOpen&&!titleBookOpen&&!dailyReportModal&&!revealQueue.length&&!v47Celebrate&&!dailyReward&&!profileModalUserId&&!coinModal&&!monthlyGoalModal);
 // 🔒 점검 모드: 관리자(박동혁님) · 박동주님(dhj8701@naver.com, v50 예외 허용) 외 전체 접근 차단 (해제 시 이 블록 제거 또는 false)
 const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';
 const MAINTENANCE_LOCK_NON_ADMIN=true;
 if(MAINTENANCE_LOCK_NON_ADMIN&&!admin&&session?.user?.id!==MAINTENANCE_LOCK_UID_ALLOW){return <div style={{minHeight:'100dvh',display:'grid',placeItems:'center',padding:24,background:'linear-gradient(180deg,#0f2964 0%,#1d4ed8 55%,#38bdf8 100%)',color:'#fff',textAlign:'center'}}><div style={{maxWidth:340,width:'100%',padding:'32px 24px',borderRadius:24,background:'rgba(15,35,82,0.74)',border:'1px solid rgba(255,255,255,0.22)',boxShadow:'0 24px 60px rgba(0,0,0,0.35)'}}><div style={{fontSize:12,fontWeight:800,letterSpacing:'0.16em',color:'#93c5fd',marginBottom:10}}>CHAMPIONS OKR</div><h1 style={{fontSize:22,fontWeight:900,margin:'0 0 10px'}}>잠시 점검 중이에요</h1><p style={{fontSize:14,lineHeight:1.6,color:'rgba(255,255,255,0.88)',margin:'0 0 22px'}}>지금 확인하고 있어요.<br/>조금 뒤에 다시 들어와 주세요.</p><button type="button" onClick={signOutNow} style={{width:'100%',padding:'12px 16px',borderRadius:14,border:'1px solid rgba(255,255,255,0.28)',background:'rgba(255,255,255,0.14)',color:'#fff',fontSize:14,fontWeight:700,cursor:'pointer'}}>로그아웃</button></div></div>;}
 return <div className={'app v3-app'+(v48Guided&&v48Guided.key!=='tut_quotes'?' v48-coaching':'')}>{ptrPill}<main className="v3-main">
 
 <section className={'content page-'+page+(page==='weekly'?' is-lobby':' is-v3sheet')+(v45Sheet?' is-v45':'')}>
 {page!=='weekly'&&!v45Sheet&&<header className="v3-sheet-head"><div className="v3-sheet-title"><span className="v3-sheet-icon" aria-hidden="true">{sheetMeta.icon}</span><div><span className="v3-kicker">{sheetMeta.kicker}</span><h2>{sheetMeta.title}</h2></div></div><button type="button" className="v3-sheet-close" onClick={closeSheet} aria-label="닫기"><X size={26}/></button></header>}
 <div className={'v3-sheet-body'+(page==='weekly'?' is-lobby':'')+(v45Sheet?' is-v45-body':'')}>
 {page==='weekly'&&<CharacterTab canBrowse={canBrowseGrowthMembers} profileName={profile?.full_name||profile?.email||'팀원'} members={characterMembers} selectedMemberId={selectedGrowthMemberId} onSelectMember={selectCharacterMember} titles={titleDataByMember[selectedGrowthMemberId]||[]} representative={characterRepresentative} ovr={memberOvrMap[selectedGrowthMemberId]??null} rows={monthlyPerformanceReports} avatarId={avatarIdOf(selectedGrowthMemberId)} isSelf={selectedGrowthMemberId===session?.user?.id} onPickAvatar={id=>changeAvatar(selectedGrowthMemberId,id)} onOpenTitleBook={()=>openTitleBook(selectedGrowthMemberId)} monthlyProgress={monthlyProgress} weeklyGoalProgress={weeklyGoalProgress} onOpenGoalBasis={()=>MonthlyGoalModal(true)} equipped={equippedForMember(selectedGrowthMemberId)} nameplateText={nameplateTextFor(selectedGrowthMemberId)} nameplatePos={nameplatePosFor(selectedGrowthMemberId)} onSaveNameplatePos={handleSaveNameplatePos} selectedGrowthMonth={selectedGrowthMonth} availableMonths={availableGrowthMonths} onSelectMonth={m=>GrowthMonth(m)} memberName={selectedGrowthMember?.full_name||profile?.full_name||'PLAYER'} diamondBalance={myDiamondBalance} seasonStats={(selectedGrowthMemberId===session?.user?.id||admin||!publicRosterById[selectedGrowthMemberId])?(seasonStatsByMember[selectedGrowthMemberId]||defaultSeasonStats(new Date())):seasonStatsFromPublic(publicRosterById[selectedGrowthMemberId].season_level,publicRosterById[selectedGrowthMemberId].season_xp)} isAdmin={admin} isTeamLeader={teamLeader} overlevelClaimed={(selectedGrowthMemberId===session?.user?.id)?mySeasonOverlevelClaimed:0} overlevelBusy={overlevelBusy} onClaimOverlevel={(selectedGrowthMemberId===session?.user?.id)?claimOverlevelBonus:undefined} pointsReady={pointReady} pointSettings={pointSettings} titleRewards={pointsData.titleRewards||{}} claimedKeys={claimedKeysOfUser(pointsData,selectedGrowthMemberId)} baselineIds={baselineTitleIdsOfUser(pointsData,selectedGrowthMemberId)} todayMonth={pToday.slice(0,7)} onClaimTitle={claimTitleFromBook} claimBusy={claimBusy} onEquipTitle={equipTitle} pointBalance={myPointBalance} pointsLoading={pointsLoading} missionBadge={v47MissionBadge} rewardInboxBadge={rewardInboxBadge} storeOrderBadge={admin?pendingOrderCount:0} onOpenRewardInbox={()=>setRewardInboxOpen(true)} onOpenPoints={()=>setCoinModal(true)} onOpenDiamonds={()=>setDiamondModal(true)} onOpenCloset={()=>{setClosetTab('skin');setClosetOpen(true);}} onOpenWeekly={()=>setWeeklyGoalModal(true)} onOpenStore={()=>{setStoreCat('skin');Page('shop');}} onOpenMissions={()=>Page('home')} onOpenNews={()=>Page('news')} onOpenOkr={()=>{Selected(null);Page('okr');}} onOpenAdmin={()=>Page('members')} onOpenUpload={()=>{Selected(null);openDailyUpload();completeV46Tutorial('tut_upload');}} onSignOut={requestSignOut} hasTodayReport={selfQuoteInfo.hasTodayReport} yesterdaySales={selfQuoteInfo.yesterdaySales} todayKst={selfQuoteInfo.todayKst} noticeVisible={!!notice} onTutorialRotate={()=>completeV46Tutorial('tut_character')} onTutorialStats={()=>completeV46Tutorial('tut_stats')} onTutorialQuotes={()=>completeV46Tutorial('tut_quotes')} closeSignal={v48CloseSignal} onTutorialQuoteProgress={v48QuoteProgress} quoteTapOnly={!!(v48Guided&&v48Guided.key==='tut_quotes')}/>}
{previewMode&&<div className="preview-rewards-banner" role="status"><span><b>보상 미리보기</b> (저장 안 됨)</span><button type="button" onClick={()=>{const u=new URL(window.location.href);u.searchParams.delete('preview_rewards');window.location.replace(u.toString())}}>끄기</button></div>}{page==='weekly'&&refreshState==='error'&&<div className="v64-retry-bar" role="alert"><span>기록을 불러오지 못했어요.</span><button type="button" onClick={()=>load()}>다시 시도</button></div>}{notice&&<div className="notice-bar" role="status"><span className="notice-text">{notice}</span><button type="button" aria-label="알림 닫기" onClick={()=>N('')}><X size={16}/></button></div>}{celebration&&<div className="celebration-pop" role="status">실행 과제 완료</div>}
 {page==='home'&&<MissionSheet viewingOther={viewingOther} missions={pMissions} pointsLoading={pointsLoading} pointsReady={pointReady} pointsReason={pointsData.reason} epochOk={pEpochOk} daysToEpoch={pDaysToEpoch} myBalance={myPointBalance} onOpenPoints={()=>setCoinModal(true)} onGoOkr={()=>{Page('okr');Selected(null);}} onOpenRewardInbox={()=>setRewardInboxOpen(true)} myInitiatives={myInitiatives} questBoard={v45QuestBoard} v46={v46Prop} inboxSummary={{count:rewardInboxTotals.count,points:rewardInboxTotals.points}} goalMilestones={goalMilestones} onClose={closeSheet}/>}{page==='news'&&<NewsSheet feed={newsFeed} onFeedSelect={it=>ProfileModalUserId(it.userId)}/>}{page==='shop'&&<div className={'store-wrap'+(storeTab==='diamonds'?' is-diamond':'')} data-v47-guide-alt="store" onClick={()=>{if(v48GuidedRef.current&&v48GuidedRef.current.key==='tut_store')completeV46Tutorial('tut_store');}}><div className="store-segment" data-v47-guide="store" role="tablist" aria-label="스토어 구분"><button type="button" role="tab" aria-selected={storeTab==='points'} className={storeTab==='points'?'active':''} onClick={()=>setStoreTab('points')}>🪙 포인트{admin&&pendingOrderCount>0&&<i className="store-seg-badge" aria-label={`새 주문 ${pendingOrderCount}건`}>{pendingOrderCount>99?'99+':pendingOrderCount}</i>}</button><button type="button" role="tab" aria-selected={storeTab==='diamonds'} className={storeTab==='diamonds'?'active':''} onClick={()=>setStoreTab('diamonds')}>💎 다이아</button></div>{storeTab==='points'?<ShopTab db={db} session={session} admin={admin} loading={pointsLoading} ready={pointReady} reason={pointsData.reason} items={pointsData.items} orders={pointsData.orders} balance={myPointBalance} members={members} pendingCount={admin?pendingOrderCount:0} onRefresh={refreshPoints} notify={N}/>:<DiamondStorePanel state={diamondStore} uid={session?.user?.id||''} avatarId={avatarIdOf(session?.user?.id||selectedGrowthMemberId)} nameplateText={nameplateTextFor(diamondUid)} nameplateFallback={teamNameOfMemberId(diamondUid)||(profile?.teams&&profile.teams.name)||''} earnings={{...diamondEarnings,total:myDiamondEarned}} balance={myDiamondBalance} onBuy={handleBuyDiamond} onToggle={handleToggleDiamond} onEquip={handleStoreEquip} onSkipEquip={handleSkipEquip} isAdmin={admin} seasonLevel={(seasonStatsByMember[session?.user?.id||'']||defaultSeasonStats(new Date())).level} maxLevelEver={viewerMaxLevel} freeItemIds={inboxCosmeticIds} initialCat={storeCat}/>}</div>}{page==='okr'&&<GoalBoard objectives={autoObjectives} branchSummary={branchAutoSummary} publicRoster={publicRoster} o1PctRows={o1PctRows} userId={session?.user?.id||''} now={new Date()} onClose={closeSheet} onGoalInteract={()=>completeV46Tutorial('tut_goal')} onMemberClick={id=>ProfileModalUserId(id)}/>}
 {page==='history'&&admin&&<><div className="admin-subnav"><button onClick={()=>Page('members')}>팀원 승인</button><button className="active" onClick={()=>Page('history')}>완료 목표</button><button onClick={()=>Page('settings')}>조직 설정</button><button onClick={()=>Page('pointadmin')}>포인트 관리</button></div><div className="welcome"><div><p>완료한 목표는 여기에 있어요. 필요하면 다시 진행 중으로 되돌릴 수 있어요.</p></div></div><div className="okr-list">{history.map(o=><ObjectiveCard key={o.id} o={o} progress={progress} lastCheckin={checkinHistory.filter(row=>(o.key_results||[]).some(k=>k.id===row.key_result_id)).at(-1)?.created_at} onClick={()=>{Selected(o);Page('okr')}} identity={objectiveIdentity[o.id]}/>)}{!history.length&&<Empty text="완료된 목표가 없어요."/>}</div></>}

 {page==='members'&&admin&&<><div className="admin-subnav"><button className="active" onClick={()=>Page('members')}>팀원 승인 {members.filter(m=>m.status==='pending').length>0&&<span className="pending-count">{members.filter(m=>m.status==='pending').length}</span>}</button><button onClick={()=>Page('history')}>완료 목표</button><button onClick={()=>Page('settings')}>조직 설정</button><button onClick={()=>Page('pointadmin')}>포인트 관리</button></div><div className="welcome"><div><h1>팀원 승인</h1><p>가입 신청을 승인하고 팀과 역할을 정해요.</p></div></div><div className="member-filters"><input value={memberQuery} onChange={e=>MemberQuery(e.target.value)} placeholder="이름 또는 이메일 검색"/><div className="member-status-chips">{[['all','전체'],['pending','대기'],['approved','승인'],['rejected','거절']].map(([v,label])=><button type="button" key={v} className={memberStatusFilter===v?'active':''} aria-pressed={memberStatusFilter===v} onClick={()=>MemberStatusFilter(v)}>{label}</button>)}</div></div><div className="member-card-list">{members.filter(m=>(memberStatusFilter==='all'||m.status===memberStatusFilter)&&(!memberQuery.trim()||[m.full_name,m.email].some(v=>String(v||'').toLowerCase().includes(memberQuery.trim().toLowerCase())))).map(m=><article className="member-card" key={m.id}><div className="member-card-head"><div><b>{m.full_name||'이름 없음'}</b><small>{m.email}</small></div><span className={'status '+m.status}>{m.status==='pending'?'승인 대기':m.status==='approved'?'승인됨':'거절됨'}</span></div><label>팀<select value={m.team_id||''} onChange={e=>memberUpdate(m.id,{team_id:e.target.value||null})}><option value="">미배정</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>직책<input defaultValue={m.role_label||''} placeholder="예: 캠페이너" onBlur={e=>e.target.value!==m.role_label&&memberUpdate(m.id,{role_label:e.target.value})}/></label><label>권한<select value={m.system_role} onChange={e=>memberUpdate(m.id,{system_role:e.target.value})}><option value="member">팀원</option><option value="team_leader">팀장</option><option value="admin">관리자</option></select></label><div className="member-card-actions">{m.status==='pending'?<><button className="approve" onClick={()=>approve(m.id,'approved')}>승인</button><button className="reject" onClick={()=>approve(m.id,'rejected')}>거절</button></>:<button className="small-btn" onClick={()=>approve(m.id,m.status==='approved'?'rejected':'approved')}>{m.status==='approved'?'접근 중지':'재승인'}</button>}</div></article>)}</div><div className="table-wrap"><table><thead><tr><th>이름 / 이메일</th><th>상태</th><th>팀</th><th>직책</th><th>권한</th><th>관리</th></tr></thead><tbody>{members.filter(m=>(memberStatusFilter==='all'||m.status===memberStatusFilter)&&(!memberQuery.trim()||[m.full_name,m.email].some(v=>String(v||'').toLowerCase().includes(memberQuery.trim().toLowerCase())))).map(m=><tr key={m.id}><td><b>{m.full_name||'이름 없음'}</b><small>{m.email}</small></td><td><span className={'status '+m.status}>{m.status==='pending'?'승인 대기':m.status==='approved'?'승인됨':'거절됨'}</span></td><td><select value={m.team_id||''} onChange={e=>memberUpdate(m.id,{team_id:e.target.value||null})}><option value="">미배정</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></td><td><input className="table-input" defaultValue={m.role_label||''} placeholder="예: 캠페이너" onBlur={e=>e.target.value!==m.role_label&&memberUpdate(m.id,{role_label:e.target.value})}/></td><td><select value={m.system_role} onChange={e=>memberUpdate(m.id,{system_role:e.target.value})}><option value="member">팀원</option><option value="team_leader">팀장</option><option value="admin">관리자</option></select></td><td>{m.status==='pending'?<div className="actions"><button className="approve" onClick={()=>approve(m.id,'approved')}>승인</button><button className="reject" onClick={()=>approve(m.id,'rejected')}>거절</button></div>:<button className="small-btn" onClick={()=>approve(m.id,m.status==='approved'?'rejected':'approved')}>{m.status==='approved'?'접근 중지':'재승인'}</button>}</td></tr>)}</tbody></table>{!members.length&&<Empty text="가입 신청자가 없어요."/>}</div></>}
 {page==='settings'&&admin&&<><div className="welcome"><div><p>팀원 승인·완료 목표·조직 구성을 관리해요.</p></div></div><div className="admin-subnav"><button onClick={()=>Page('members')}>팀원 승인</button><button onClick={()=>Page('history')}>완료 목표</button><button className="active" onClick={()=>Page('settings')}>조직 설정</button><button onClick={()=>Page('pointadmin')}>포인트 관리</button></div><div className="panel"><h3>조직도 · 상위/하위 팀 관리</h3><p className="muted">상위 팀을 정하면 하위 팀 구조가 조직도에 보여요. 관리자는 모든 팀 목표를 함께 볼 수 있어요.</p><div className="org-chart">{renderTeamTree()}</div><h3>팀 생성</h3><form className="inline-form" onSubmit={addTeam}><input required placeholder="새 팀 이름" value={teamName} onChange={e=>TN(e.target.value)}/><select value={parentTeam} onChange={e=>ParentTeam(e.target.value)}><option value="">최상위 팀으로 생성</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select><button className="primary"><Plus size={16}/> 팀 추가</button></form><h3>역할 명칭</h3><p className="muted">팀원마다 직책·역할 이름을 자유롭게 넣을 수 있어요.</p><div className="role-tags">{[...new Set(members.map(m=>m.role_label).filter(Boolean))].map(r=><span key={r}>{r}</span>)}</div></div></>}
{page==='pointadmin'&&admin&&<><div className="admin-subnav"><button onClick={()=>Page('members')}>팀원 승인</button><button onClick={()=>Page('history')}>완료 목표</button><button onClick={()=>Page('settings')}>조직 설정</button><button className="active" onClick={()=>Page('pointadmin')}>포인트 관리</button></div><AdminPointsPanel db={db} admin={admin} loading={pointsLoading} ready={pointReady} reason={pointsData.reason} settings={pointsData.settings} members={members} ledger={pointsData.ledger} balances={pointsData.balances} objectives={autoObjectives} titleRewards={pointsData.titleRewards||{}} onRefresh={refreshPoints} onReloadAll={load} onRewardsRefresh={refreshRewardInbox} notify={N}/></>}
 </div></section></main>{titleBookOpen&&<div className="v3-sheet-bg" onClick={closeTitleBook}><section className="v3-fullsheet v3-titlebook-sheet" role="dialog" aria-modal="true" aria-label="칭호 도감" data-v47-guide-alt="titles" onClick={e=>e.stopPropagation()}><header className="v3-sheet-head"><div className="v3-sheet-title"><span className="v3-sheet-icon" aria-hidden="true">🏆</span><div><span className="v3-kicker">CHAMPIONS · TITLE BOOK</span><h2>칭호 도감</h2></div></div><button type="button" className="v3-sheet-close" onClick={closeTitleBook} aria-label="닫기"><X size={26}/></button></header><div className="v3-sheet-body v3-titlebook-body"><TitleBookPanel memberName={titleBookMember?.full_name||profile?.full_name||''} titles={titleBookTitles} selectedMonth={selectedGrowthMonth} todayMonth={pToday.slice(0,7)} isSelf={titleBookIsMine} equippedId={titleBookRepresentative?titleBookRepresentative.id:''} onEquip={equipTitle} pointsReady={pointReady} pointsReason={pointsData.reason} settings={pointSettings} titleRewards={pointsData.titleRewards||{}} claimedKeys={claimedKeysOfUser(pointsData,titleBookMemberId)} baselineIds={baselineTitleIdsOfUser(pointsData,titleBookMemberId)} onClaimTitle={claimTitleFromBook} claimBusy={claimBusy} onOpenRewardInbox={openRewardInboxFromBook} previewMode={previewMode&&titleBookIsMine} previewIds={previewTitleIds} previewClaimed={previewClaimed} onTitleInteract={()=>completeV46Tutorial('tut_titles')}/></div></section></div>}{modal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>새 지점 목표 만들기</h3><button onClick={()=>Modal(false)}><X/></button></div><form onSubmit={addObjective}><label>목표 이름<input required value={title} onChange={e=>Title(e.target.value)} placeholder="예: 1분기 팀 성과 극대화"/></label><label>목표의 의미와 기대 변화<textarea value={description} onChange={e=>Desc(e.target.value)} placeholder="이 목표를 달성하면 팀과 시민·후원자분께 어떤 변화가 생기는지 적어 주세요."/></label><label>담당 팀<select required value={objectiveTeam} onChange={e=>ObjectiveTeam(e.target.value)}><option value="">팀 선택</option>{teams.filter(t=>admin||t.id===profile.team_id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><div className="objective-guide"><div className="objective-guide-head"><b>목표 설정 가이드</b><span>좋은 지점 목표를 위한 4가지 기준</span></div><div className="objective-guide-grid"><div><b>01 방향성</b><span>방향: 팀이 나아갈 방향이 분명한지</span></div><div><b>02 변화 중심</b><span>변화: 업무 나열이 아닌 변화를 담았는지</span></div><div><b>03 도전성</b><span>도전: 지금보다 한 단계 높은 목표인지</span></div><div><b>04 기간 적합성</b><span>기간: 정한 기간 안에 이룰 수 있는지</span></div></div><div className="objective-guide-example"><span>작성 팁</span>목표에는 방향과 변화를 쓰고, 숫자와 측정 기준은 KR에 적어 주세요.</div></div><label className="range-field">운영 기간<DateRangePicker start={objectiveStart} end={objectiveEnd} onChange={(a,b)=>{ObjectiveStart(a);ObjectiveEnd(b)}}/></label><button className="primary wide"><Save size={17}/> 목표 저장</button></form></div></div>}{krModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal kr-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>새 핵심 결과 추가</h3><button type="button" onClick={()=>KRModal(false)}><X/></button></div><form onSubmit={addKR}><label>핵심 결과 이름<input required placeholder="예: 신규 후원자 30명 확보" value={krTitle} onChange={e=>KT(e.target.value)}/></label><label>측정 방향<select value={krDirection} onChange={e=>KRDirection(e.target.value)}><option value="higher">높을수록 좋음</option><option value="lower">낮을수록 좋음</option></select></label><label>수치 표시 방식<select value={krAverage} onChange={e=>KRAverage(e.target.value)}><option value="false">전체 수치 표시</option><option value="true">팀원 평균 표시</option></select></label><label>{krAverage==='true'?'전체 목표 건수':'목표값'}<input required type="number" min="0" value={target} step="any" inputMode="decimal" onChange={e=>TargetVal(e.target.value)}/></label><label>{krDirection==='lower'?'시작값 / 현재값':'현재값'}<input type="number" min="0" value={current} step="any" inputMode="decimal" onChange={e=>Current(e.target.value)}/></label><label>담당자<select value={krOwner} onChange={e=>KROwner(e.target.value)}><option value="">담당자 미지정</option>{directoryApprovedMembers.filter(m=>!profile.team_id||m.team_id===profile.team_id||admin).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label>단위<input value={unit} onChange={e=>Unit(e.target.value)}/></label><label className="range-field">핵심 결과 기간<DateRangePicker start={krStart} end={krEnd} onChange={(a,b)=>{KRStart(a);KREnd(b)}}/></label><button className="primary wide"><Plus size={16}/> 핵심 결과 추가</button></form></div></div>}{rewardModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>핵심 결과 보상 설정</h3><button type="button" onClick={()=>RewardModal(false)}><X/></button></div><form onSubmit={saveKRReward}><p className="muted">대상 핵심 결과: {rewardKR?.title}</p><label>보상 이름<input value={rewardTitle} onChange={e=>RewardTitle(e.target.value)} placeholder="예: 목표 달성 인센티브"/></label><label>보상 금액 / 수량<input type="number" min="0" value={rewardValue} step="any" inputMode="decimal" onChange={e=>RewardValue(e.target.value)} placeholder="금액 또는 수량 (선택)"/></label><label>단위<input value={rewardUnit} onChange={e=>RewardUnit(e.target.value)} placeholder="원, 개, 회 등"/></label><label>보상 조건 및 설명<textarea value={rewardDescription} onChange={e=>RewardDescription(e.target.value)} placeholder="예: 핵심 결과 100% 달성 시 지급. 지급 시점과 기준을 적어 주세요."/></label><button className="primary wide"><Save size={17}/> 보상 저장</button></form></div></div>}{initiativeModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal initiative-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{initiativeEdit?'실행 과제 수정':'실행 과제 추가'}</h3><button type="button" onClick={closeInitiative}><X/></button></div><form onSubmit={saveInitiative}><label>실행 과제명<input required value={initiativeTitle} onChange={e=>InitiativeTitle(e.target.value)} placeholder="예: 신규 캠페인 장소 5곳 발굴"/></label><label>상세 설명<textarea value={initiativeDescription} onChange={e=>InitiativeDescription(e.target.value)} placeholder="실행할 내용과 완료 기준을 적어 주세요."/></label><label>담당자<select value={initiativeAssignee} onChange={e=>InitiativeAssignee(e.target.value)}><option value="">담당자 미지정</option>{directoryApprovedMembers.filter(m=>!profile.team_id||m.team_id===profile.team_id||admin).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label className="range-field">실행 기간<DateRangePicker start={initiativeStart} end={initiativeEnd} onChange={(a,b)=>{InitiativeStart(a);InitiativeEnd(b)}}/></label><label>진행 상태<select value={initiativeStatus} onChange={e=>InitiativeStatus(e.target.value)}><option value="planned">예정</option><option value="in_progress">진행 중</option><option value="completed">완료</option><option value="on_hold">보류</option></select></label><button className="primary wide"><Save size={17}/> {initiativeEdit?'변경사항 저장':'실행 과제 등록'}</button></form></div></div>}{editType&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{editType==='objective'?'지점 목표 수정':'핵심 결과 수정'}</h3><button type="button" onClick={closeEdit}><X/></button></div><form onSubmit={saveEdit}><label>{editType==='objective'?'목표 이름':'핵심 결과 이름'}<input required value={editTitle} onChange={e=>EditTitle(e.target.value)}/></label>{editType==='objective'?<><label>목표 설명<textarea value={editDescription} onChange={e=>EditDescription(e.target.value)}/></label><label className="range-field">운영 기간<DateRangePicker start={editObjectiveStart} end={editObjectiveEnd} onChange={(a,b)=>{EditObjectiveStart(a);EditObjectiveEnd(b)}}/></label></>:<>{canManageKR(editItem)&&<><label>측정 방향<select value={editDirection} onChange={e=>EditDirection(e.target.value)}><option value="higher">높을수록 좋음</option><option value="lower">낮을수록 좋음</option></select></label>{editDirection==='lower'&&<label>시작 기준값<input type="number" min="0" required value={editBaseline} step="any" inputMode="decimal" onChange={e=>EditBaseline(e.target.value)}/></label>}<label>수치 표시 방식<select value={editAverage} onChange={e=>EditAverage(e.target.value)}><option value="false">전체 수치 표시</option><option value="true">팀원 평균 표시</option></select></label><label>{editAverage==='true'?'전체 목표 건수':'목표값'}<input type="number" min="0" required value={editTarget} step="any" inputMode="decimal" onChange={e=>EditTarget(e.target.value)}/></label><label>현재값<input type="number" min="0" required value={editCurrent} step="any" inputMode="decimal" onChange={e=>EditCurrent(e.target.value)}/></label><label>담당자<select value={editOwner} onChange={e=>EditOwner(e.target.value)}><option value="">담당자 미지정</option>{directoryApprovedMembers.filter(m=>!profile.team_id||m.team_id===profile.team_id||admin).map(m=><option key={m.id} value={m.id}>{m.full_name||m.email}{m.role_label?' · '+m.role_label:''}</option>)}</select></label><label className="shared-kr-toggle"><input type="checkbox" checked={editShared} onChange={e=>EditShared(e.target.checked)}/> 지점 공통 핵심 결과</label><label>단위<input value={editUnit} onChange={e=>Unit(e.target.value)}/></label></>}<label className="range-field">핵심 결과 기간<DateRangePicker start={editStart} end={editEnd} onChange={(a,b)=>{EditStart(a);EditEnd(b)}}/></label></>}<button className="primary wide"><Save size={17}/> 변경사항 저장</button></form></div></div>}{page==='home'&&homeTitleDetailId&&(()=>{const t=myTitles.find(x=>x.id===homeTitleDetailId);if(!t)return null;return <TitleDetailModal variant="inline" title={t} isSelf={!viewingOther} representative={viewingOther?null:myRepresentative} onEquip={equipTitle} onClose={()=>HomeTitleDetailId('')} pointsReady={pointReady} settings={pointSettings} titleRewards={pointsData.titleRewards||{}} claimedKeys={claimedKeysOfUser(pointsData,dashUserId)} baselineIds={baselineTitleIdsOfUser(pointsData,dashUserId)} selectedMonth={selectedGrowthMonth} todayMonth={pToday.slice(0,7)} onClaimTitle={claimTitleFromBook} claimBusy={claimBusy} onOpenRewardInbox={()=>setRewardInboxOpen(true)} previewClaimable={previewMode&&!viewingOther&&previewTitleIds.includes(t.id)} previewClaimed={previewClaimed.includes(PREVIEW_TITLE_KEY(t.id))}/>;})()}
{monthlyGoalModal&&<MonthlyGoalModalView name={(selectedGrowthMember&&selectedGrowthMember.full_name)||(selectedGrowthMemberId===session?.user?.id?'내':'팀원')} periodText={(()=>{const parts=String(selectedGrowthMonth||'').split('-');return parts.length===2?parts[0]+'년 '+parts[1]+'월':'이번 달';})()} eff={monthlyProgress} month={selectedGrowthMonth} comparison={monthlyComparison(memberReportRows,selectedGrowthMonth)} reward={monthlyRewardPreview(pointSettings,pointsData.titleRewards||{})} onClose={()=>MonthlyGoalModal(false)}/>}
{dailyReportModal&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal performance-upload-modal" data-v47-guide="upload" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{editingPerformanceId?'일지 수정':'오늘의 일지'}</h3><button type="button" onClick={()=>closeDailyUpload()}><X/></button></div><div className="performance-panel"><div className="performance-panel-head"><div><p>{editingPerformanceId?'기존 일지 내용을 고치고 저장해 주세요.':(kstHourOf(new Date())>=17?'오늘 하루 수고 많았어요. 일지 원문을 붙여넣고 마무리해요.':'시간 될 때 미리 남겨 둬요.')}</p></div></div>{!editingPerformanceId&&<div className="v52-upload-guide" data-v52-upload-guide="1"><p className="v52-upload-tip">카톡·메모에 적은 오늘 일지를 <b>통째로 복사해 그대로 붙여넣어 주세요.</b> 번호와 항목 이름만 맞으면 돼요.</p><details className="v52-upload-sample" data-v52-upload-sample="1"><summary>이렇게 붙여넣으면 돼요 · 예시 보기</summary><pre className="v52-upload-pre">{`27.01.04(월) 홍길동 [ B_경북 칠곡군 ]
0.월간목표: 4/40
1.주간목표: 1/10
2.세일즈: 1
3.필드시간: 4시간
4.개발액: 1
5.잘된점: 먼저 밝게 인사하고 이야기를 끝까지 들었어요
6.개선점: 클로즈 질문을 조금 더 침착하게 해요
7.컨택: 25 / 클로즈: 5
8.마지막코드:
월드비전: W1234567`}</pre><small className="v52-upload-note">세일즈·필드시간·개발액은 숫자로 적으면 자동으로 읽어요. 한 건·두 건처럼 적어도 읽어요.</small></details></div>}<form className="performance-form" onSubmit={saveDailyReport}>{admin&&<div className="proxy-author-box"><label>작성자(팀원)<select aria-label="작성자 팀원 선택" value={proxyTargetId} onChange={e=>ProxyAuthorId(e.target.value)}>{proxyOptions.map(m=><option key={m.id} value={m.id}>{(m.full_name||m.email||'이름 없음')+(m.id===session?.user?.id?' (본인)':'')+' · '+teamNameOf(m.team_id)}</option>)}</select></label>{isProxy&&proxyTarget&&<span className="proxy-author-badge">대리 등록 대상: {proxyTarget.full_name||proxyTarget.email} · {teamNameOf(proxyTarget.team_id)}</span>}</div>}<label className="performance-codes"><span>업무일지 원문</span><textarea value={rawDailyReport} onChange={e=>{const v=e.target.value;RawDailyReport(v);DailyAiReport(null);DailyAiResult(null);DailyAiError('');DailyAiFallback(false);dailyAiTextRef.current=v;dailyAiSeqRef.current++;}} placeholder="업무일지 원문을 그대로 붙여넣어 주세요." rows="12"/></label>{dailyAiBusy&&<div className="ai-analyzing-badge" role="status" aria-live="polite">일지를 읽고 있어요… 숫자는 자동으로 채워져요</div>}{dailyAiReport&&<div className="ai-report-editor">
 <b>인식 결과 확인 및 수정</b>
 {dailyAiMissingFields.length>0&&<div className="v52-ai-missing" role="alert" data-v52-ai-missing="1">확인 필요: {dailyAiMissingFields.map(f=>f.label).join(', ')} · 비어 있는 칸은 원문과 맞게 채워 주세요.</div>}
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
 </div>}{dailyAiResult&&dailyAiDiffFields.length>0&&<div className="ai-fallback-notice"><b>AI와 기본 인식이 다른 부분이 있어요. 한 번만 확인해 주세요.</b><ul>{dailyAiDiffFields.map(field=><li key={field}><strong>{dailyAiFieldLabels[field]||field}</strong><span>인식값: {String(dailyAiResult[field])}</span><span>기존 인식값: {String(dailyReportPreview[field])}</span><span>원문과 맞춰 보고 맞는 값을 골라 주세요.</span></li>)}</ul></div>}{dailyAiError&&<small className="ai-fallback-notice">{dailyAiError}</small>}{dailyReportPreview&&<div className="report-parse-preview"><b>자동 인식 결과</b><div><span>보고일 <strong>{dailyReportPreview.report_date}</strong></span><span>이름 <strong>{dailyReportPreview.member_name||'미인식'}</strong></span><span>지역 <strong>{dailyReportPreview.location||'미인식'}</strong></span><span>월간목표 <strong>{dailyReportPreview.monthly_actual??'-'} / {dailyReportPreview.monthly_target??'-'}</strong></span><span>주간목표 <strong>{dailyReportPreview.weekly_actual??'-'} / {dailyReportPreview.weekly_target??'-'}</strong></span><span className={dailyReportPreview.sales===null||dailyReportPreview.sales===undefined?'is-missing':''}>세일즈 <strong>{dailyReportPreview.sales??'확인 필요'}</strong></span><span>필드시간 <strong>{dailyReportPreview.field_hours??'확인 필요'}시간</strong></span><span>개발액 <strong>{dailyReportPreview.development_amount??'확인 필요'}</strong></span><span>컨택 <strong>{dailyReportPreview.contacts??'확인 필요'}회</strong></span><span>클로즈 <strong>{dailyReportPreview.closes??'확인 필요'}회</strong></span><span>마지막 코드 <strong>{Object.keys(dailyReportPreview.last_codes||{}).length}개</strong></span></div><small className={dailyPreviewMissing.length?'preview-error':'preview-ok'} data-v52-preview-status={dailyPreviewMissing.length?'check':'ok'}>{dailyPreviewMissing.length?('확인 필요: '+dailyPreviewMissing.map(f=>f.label).join(', ')+' · 아래 칸에서 원문과 맞게 고쳐 주세요.'):'모두 읽었어요. 저장해도 좋아요.'}</small></div>}<div className="report-form-actions"><button className="primary" disabled={!rawDailyReport.trim()||dailySaving}>{dailySaving?"등록 중…":dailyAiBusy?"일지 읽는 중… (누르면 바로 등록)":editingPerformanceId?"수정 내용 저장":"일지 등록"}</button>{editingPerformanceId&&<button type="button" className="secondary" onClick={()=>{EditingPerformanceId(null);ProxyAuthorId("");RawDailyReport("");N("수정을 취소했어요.")}}>수정 취소</button>}</div></form><div className="performance-list"><b>최근에 남긴 일지</b>{!admin&&<small className="performance-list-scope">내 일지</small>}<div className="performance-list-items">{(admin?performanceReports:performanceReports.filter(r=>r.author_id===session.user.id)).map(r=><div className="performance-row" key={r.id}><div className="performance-row-identity"><b>{new Date(r.report_date+'T00:00:00').toLocaleDateString('ko-KR')} · {directoryMembers.find(m=>m.id===r.author_id)?.full_name||(r.author_id===session.user.id?profile?.full_name:'팀원')}</b><small>{r.location||r.campaign||'장소 미입력'}</small></div><div className="performance-row-side"><div className="performance-numbers"><span>세일즈 <b>{r.sales}</b></span><span>컨택 <b>{r.contacts??'-'}</b></span><span>클로즈 <b>{r.closes??'-'}</b></span></div>{(admin||r.author_id===session.user.id)&&<div className="performance-actions"><button type="button" className="performance-edit-btn icon-action" aria-label="일지 수정" title="수정" onClick={()=>startDailyReportEdit(r)}><Pencil size={14}/></button><button type="button" className="performance-delete-btn icon-action" aria-label="일지 삭제" title="삭제" onClick={()=>deleteDailyReport(r)}><Trash2 size={14}/></button></div>}</div></div>)}</div>{!(admin?performanceReports:performanceReports.filter(r=>r.author_id===session.user.id)).length&&<p className="growth-empty">아직 남긴 일지가 없어요. 오늘 첫 일지를 남겨 볼까요?</p>}</div></div></div></div>}{selectedPerformanceReport&&<div className="modal-bg" onClick={e=>e.stopPropagation()}><div className="modal performance-upload-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>일지 보기</h3><button type="button" onClick={()=>SelectedPerformanceReport(null)}><X/></button></div><div className="performance-panel"><div className="report-parse-preview"><b>{new Date(selectedPerformanceReport.report_date+'T00:00:00').toLocaleDateString('ko-KR')} · {directoryMembers.find(m=>m.id===selectedPerformanceReport.author_id)?.full_name||'팀원'}</b><div><span>캠페인 <strong>{selectedPerformanceReport.campaign||'-'}</strong></span><span>지역 <strong>{selectedPerformanceReport.location||'-'}</strong></span>{(()=>{const eff=progressForReport(selectedPerformanceReport);return <span>월간 목표 <strong>{eff?.actual??'-'}/{eff?.target??'-'}만원 ({eff?.ratePercent??0}%)</strong></span>})()}<span>주간 목표 <strong>{selectedPerformanceReport.weekly_actual??'-'} / {selectedPerformanceReport.weekly_target??'-'} ({rateFor(selectedPerformanceReport.weekly_actual,selectedPerformanceReport.weekly_target)}%)</strong></span><span>세일즈 <strong>{selectedPerformanceReport.sales??'-'}</strong></span><span>필드시간 <strong>{selectedPerformanceReport.field_hours??'-'}</strong></span><span>개발액 <strong>{selectedPerformanceReport.development_amount??'-'}</strong></span><span>컨택 <strong>{selectedPerformanceReport.contacts??'-'}</strong></span><span>클로즈 <strong>{selectedPerformanceReport.closes??'-'}</strong></span></div><p><b>잘된 점</b><br/>{selectedPerformanceReport.good_point||'-'}</p><p><b>개선점</b><br/>{selectedPerformanceReport.improvement_point||'-'}</p><p><b>마지막 코드</b><br/>{Object.entries(selectedPerformanceReport.last_codes||{}).map(([k,v])=>k+': '+v).join(' · ')||'-'}</p></div><div className="report-form-actions"><button type="button" className="secondary" onClick={()=>SelectedPerformanceReport(null)}>닫기</button>{(selectedPerformanceReport.author_id===session.user.id||admin)&&<button type="button" className="primary" onClick={()=>{const row=selectedPerformanceReport;SelectedPerformanceReport(null);startDailyReportEdit(row)}}>수정하기</button>}</div></div></div></div>}
{profileModalUserId&&<MemberProfileModal open={!!profileModalUserId} member={profileModalMemberOf(profileModalUserId)} equipped={equippedForMember(profileModalUserId)} onClose={()=>ProfileModalUserId('')} onViewCharacter={id=>{selectCharacterMember(id);Page('weekly');ProfileModalUserId('');}}/>}
{dailyReward&&<DailyRewardModal open={!!dailyReward} data={dailyReward} onClose={()=>DailyReward(null)} onGoCharacter={()=>{if(dailyReward&&dailyReward.memberId)selectCharacterMember(dailyReward.memberId);DailyReward(null);Page('weekly');}}/>}
{rewardInboxOpen&&<RewardInboxSheet open={rewardInboxOpen} items={rewardInbox} loading={rewardInboxLoading} ready={rewardInboxReady} reason={rewardInboxReason} busy={rewardClaimBusy} onClose={()=>setRewardInboxOpen(false)} onClaim={(ids)=>{const pg=v48GuidedRef.current;if(pg&&pg.practice)return Promise.resolve({ok:true,claimed:0,points:0,diamonds:0,items:[],skipped:[]});return claimRewardInbox(ids);}} onReveal={handleRevealCeremony} unlockLayerOpen={revealQueue.length>0} pointBalance={myPointBalance} diamondBalance={myDiamondBalance} onRewardInteract={()=>completeV46Tutorial('tut_reward_box')}/>}
{revealQueue.length>0&&<RewardRevealModal entries={revealQueue} onClose={()=>setRevealQueue([])} onViewCharacter={viewUnlockedCharacter}/>}
{v48WelcomeOpen&&<div className="v48-welcome-bg" role="presentation" data-v48-welcome="1"><section className="v48-welcome" role="dialog" aria-modal="true" aria-label="앱 사용법 안내" title={V48_WELCOME_META} onClick={e=>e.stopPropagation()}><span className="v48-welcome-burst" aria-hidden="true"/><span className="v48-welcome-ico" aria-hidden="true"><V48IconStar size={26}/></span><h3>{V48_WELCOME_TITLE}</h3><p>{V48_WELCOME_SUB}</p><div className="v48-welcome-chips"><span className="v48-welcome-chip t"><V48IconBolt size={13}/>3분</span><span className="v48-welcome-chip p"><V48IconCoinP size={13}/>400P</span><span className="v48-welcome-chip d"><RewardIcon name="diamond" size={13}/>다이아 110</span></div><div className="v48-welcome-btns"><button type="button" className="v48-welcome-btn primary" data-v48-welcome-start="1" onClick={v48StartFromWelcome}>{V48_WELCOME_CTA}<V48IconArrowRight size={15}/></button><button type="button" className="v48-welcome-btn ghost" data-v48-welcome-later="1" onClick={v48DismissWelcome}>{V48_WELCOME_LATER}</button></div></section></div>}<TutorialOverlay guide={v47Guide} toast={v47Toast} paused={revealModalOpen} celebrate={v47Celebrate?{title:'튜토리얼 끝!',sub:'400P · 다이아 110이 보상함에 있어요'}:null} guided={v48GuidedView} onStopGuided={v48StopGuided} onCloseGuide={closeV47Guide} onOpenRewardInbox={v48OpenRewardFromCelebrate} onCloseCelebrate={()=>setV47Celebrate(false)}/>
{confirmBox&&<div className="v49-confirm-bg" role="presentation" onClick={()=>closeConfirmBox(false)}><section className="v49-confirm" role="dialog" aria-modal="true" aria-label="확인" data-v49-confirm="1" onClick={e=>e.stopPropagation()}><p className="v49-confirm-msg">{confirmBox.message||''}</p><div className="v49-confirm-btns"><button type="button" className="v49-confirm-cancel" onClick={()=>closeConfirmBox(false)}>{confirmBox.cancelLabel||'취소'}</button><button type="button" className="v49-confirm-ok" onClick={()=>closeConfirmBox(true)}>{confirmBox.confirmLabel||'확인'}</button></div></section></div>}{signOutOpen&&<div className="v49-confirm-bg" role="presentation" onClick={()=>{setSignOutOpen(false);N('오늘도 수고했어요.');}}><section className="v49-confirm" role="dialog" aria-modal="true" aria-label="로그아웃 확인" data-v49-logout="1" onClick={e=>e.stopPropagation()}><span className="v49-confirm-ico" aria-hidden="true"><LogOut size={20}/></span><h3>잠깐 쉬어갈까요?</h3><p className="v49-confirm-msg">기록은 그대로 저장돼 있어요.</p><div className="v49-confirm-btns"><button type="button" className="v49-confirm-cancel" onClick={()=>{setSignOutOpen(false);N('오늘도 수고했어요.');}}>조금 더 볼게요</button><button type="button" className="v49-confirm-ok" onClick={()=>{setSignOutOpen(false);signOutNow();}}>로그아웃</button></div></section></div>}{' '}<PointsModal open={coinModal} onClose={()=>setCoinModal(false)} loading={pointsLoading} ready={pointReady} reason={pointsData.reason} ledger={pointsData.ledger.filter(r=>r.user_id===session?.user?.id)} balance={myPointBalance} name={profile?.full_name||'내'} settings={pointSettings} onGoStore={()=>{setCoinModal(false);setStoreTab('points');Page('shop');}}/>
<DiamondsModal open={diamondModal} onClose={()=>setDiamondModal(false)} name={profile?.full_name||'내'} balance={myDiamondBalance} earnings={{...diamondEarnings,total:myDiamondEarned}} spent={myDiamondSpent} ownedPaid={(userDiamondStore(diamondStore,diamondUid).owned||[]).map(id=>STORE_ITEM_MAP[id]).filter(it=>it&&it.price>0&&DIAMOND_ITEMS.some(d=>d.id===it.id))} recentDays={admin?[]:[...new Set((performanceReports||[]).filter(r=>r.author_id===diamondUid&&String(r.report_date||'').slice(0,10)>=DIAMOND_EPOCH).map(r=>String(r.report_date||'').slice(0,10)))].sort().reverse().slice(0,3)} onGoStore={()=>{setDiamondModal(false);setStoreCat('skin');setStoreTab('diamonds');Page('shop');}}/>
<CharacterClosetSheet open={closetOpen} initialTab={closetTab} onClose={()=>setClosetOpen(false)} avatarId={avatarIdOf(selectedGrowthMemberId)} memberName={selectedGrowthMember?.full_name||profile?.full_name||'PLAYER'} seasonStats={(selectedGrowthMemberId===session?.user?.id||admin||!publicRosterById[selectedGrowthMemberId])?(seasonStatsByMember[selectedGrowthMemberId]||defaultSeasonStats(new Date())):seasonStatsFromPublic(publicRosterById[selectedGrowthMemberId].season_level,publicRosterById[selectedGrowthMemberId].season_xp)} maxLevelEver={(seasonStatsByMember[selectedGrowthMemberId]||defaultSeasonStats(new Date())).maxLevelEver||1} isAdmin={admin} shortLabel={(seasonStatsByMember[selectedGrowthMemberId]||defaultSeasonStats(new Date())).shortLabel||'Q1'} onPickAvatar={id=>changeAvatar(selectedGrowthMemberId,id)} diamondStore={diamondStore} uid={selectedGrowthMemberId} equipped={equippedForMember(selectedGrowthMemberId)} nameplateText={nameplateTextFor(selectedGrowthMemberId)} teamName={teamNameOfMemberId(selectedGrowthMemberId)} onSaveNameplateText={handleSaveNameplateText} nameplatePos={selectedGrowthMemberId===diamondUid?nameplatePosFor(selectedGrowthMemberId):null} onSaveNameplatePos={handleSaveNameplatePos} onToggle={handleToggleDiamond} onGoStore={tab=>{setClosetOpen(false);setStoreCat(tab==='skins'?'skin':(tab||'skin'));setStoreTab('diamonds');Page('shop');}}/>
{weeklyGoalModal&&<WeeklyGoalModalView name={(selectedGrowthMember&&selectedGrowthMember.full_name)||(selectedGrowthMemberId===session?.user?.id?'내':'팀원')} week={weeklyGoalProgress} days={weekDaysOf(pToday,memberReportRows,selectedGrowthMemberId)} monthTarget={monthlyProgress.target} quests={selectedGrowthMemberId===dashUserId?(v45QuestBoard.weekly||[]):[]} onClose={()=>setWeeklyGoalModal(false)}/>}</div>
}
function DateRangePicker({start='',end='',onChange}){
 const [open,setOpen]=useState(false),[view,setView]=useState(()=>{const d=start?new Date(start+'T00:00:00'):new Date();return new Date(d.getFullYear(),d.getMonth(),1)});
 const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const label=v=>v?new Date(v+'T00:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'}):'선택 안 됨';
 const choose=v=>{if(!start||end||v<start)onChange(v,'');else onChange(start,v)};
 const month=offset=>{const first=new Date(view.getFullYear(),view.getMonth()+offset,1),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),pad=(first.getDay()+6)%7;return <section className="range-month" key={offset}><h4>{first.getFullYear()}년 {first.getMonth()+1}월</h4><div className="range-weekdays">{['월','화','수','목','금','토','일'].map((x,i)=><span key={x} className={i===6?'sun':''}>{x}</span>)}</div><div className="range-days">{Array.from({length:pad+count},(_,i)=>{if(i<pad)return <i key={'blank'+i}/>;const d=new Date(first.getFullYear(),first.getMonth(),i-pad+1),v=fmt(d),active=v===start||v===end,between=start&&end&&v>start&&v<end;return <button type="button" key={v} className={(active?'selected ':'')+(between?'between':'')} onClick={()=>choose(v)}>{d.getDate()}</button>})}</div></section>};
 return <div className="date-range-picker"><button type="button" className="date-range-trigger" onClick={()=>{setView(start?new Date(new Date(start+'T00:00:00').getFullYear(),new Date(start+'T00:00:00').getMonth(),1):new Date(new Date().getFullYear(),new Date().getMonth(),1));setOpen(true)}}><span className="range-trigger-values"><b>{start?label(start):'시작일 선택'}</b><span>→</span><b>{end?label(end):'종료일 선택'}</b></span><CalendarDays size={18}/></button>{open&&<div className="date-range-popover"><div className="range-popover-top"><div><strong>기간 선택</strong><small>시작일을 고르고, 이어서 종료일을 선택해 주세요.</small></div></div><div className="range-selection"><div><small>시작일</small><b>{label(start)}</b></div><div><small>종료일</small><b>{label(end)}</b></div></div><div className="range-calendar-nav"><button type="button" onClick={()=>setView(d=>new Date(d.getFullYear(),d.getMonth()-1,1))}>‹ 이전 달</button><button type="button" onClick={()=>setView(d=>new Date(d.getFullYear(),d.getMonth()+1,1))}>다음 달 ›</button></div><div className="range-months">{month(0)}{month(1)}</div><div className="range-calendar-foot"><button type="button" onClick={()=>onChange('','')}>초기화</button><button type="button" onClick={()=>setOpen(false)}>완료</button></div></div>}</div>
}
function ObjectiveCard({o,progress,lastCheckin,onClick,identity}){const p=progress(o),today=new Date();today.setHours(0,0,0,0);const start=o.start_date?new Date(o.start_date+'T00:00:00'):null;const daysBefore=start&&start>today?Math.ceil((start-today)/86400000):0;const krs=o.key_results||[],count=krs.length,owners=new Set(krs.map(k=>k.owner_id).filter(Boolean)).size;const autoCount=krs.filter(k=>k.auto).length;const idn=identity||{code:'',theme:'indigo'};return <button className={'objective-card obj-theme-'+idn.theme} onClick={onClick}><div className="obj-top">{idn.code&&<span className="obj-code">{idn.code}</span>}<span className="pill">{o.period}</span>{o.objective_status==='completed'&&<span className="status approved">완료</span>}{daysBefore>0?<span className="objective-start-badge">시작 전 · D-{daysBefore}</span>:<span className="objective-start-badge">진행 중</span>}{!['챔피언','보이스'].includes(o.teams?.name)&&<span className="obj-team">{o.teams?.name||'개인 목표'}</span>}</div><h3>{o.title}</h3><p>{o.description||'목표 설명이 없어요.'}</p><div className="obj-bottom"><div className="progress"><i style={{width:(p||0)+'%'}}/></div><b>{p===null?'—':p+'%'}</b></div><small>핵심 결과 {count}개 · 담당 {owners}명{autoCount>0?' · 자동 '+autoCount+'개':''}{lastCheckin?' · 체크인 '+new Date(lastCheckin).toLocaleDateString('ko-KR',{month:'2-digit',day:'2-digit'}):''}</small></button>}
function Empty({text}){return <div className="empty"><Target size={28}/><b>{text}</b><span>새 목표를 만들면 여기에 정리돼요.</span></div>}
createRoot(document.getElementById('root')).render(<App/>);
