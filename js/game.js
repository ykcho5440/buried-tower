'use strict';
/* ═══════════════════════════════════════════════════════════
   죽은 자들의 탑 — Buriedbornes 1풍 하드코어 턴제 던전 RPG
   ═══════════════════════════════════════════════════════════ */

/* ─────────── 유틸 ─────────── */
const $ = s => document.querySelector(s);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const rand = (a,b)=>a+Math.random()*(b-a);
const rint = (a,b)=>Math.floor(rand(a,b+1));
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
const pickN = (arr,n)=>{ const c=arr.slice(), o=[]; while(o.length<n && c.length) o.push(c.splice(Math.floor(Math.random()*c.length),1)[0]); return o; };
const fmt = n => Math.round(n).toLocaleString('ko-KR');
/* 방 화면 1줄 스탯 바용 — 1만 이상은 만/억으로 줄여 좁은 칸에서도 4개가 넘치지 않게 */
function fmtStat(n){
  n = Math.round(n||0); if(n < 10000) return fmt(n);
  if(n < 100000000){ const v = n/10000; return (v < 10 ? v.toFixed(1).replace(/\.0$/,'') : String(Math.round(v))) + '만'; }
  const v = n/100000000; return (v < 10 ? v.toFixed(1).replace(/\.0$/,'') : String(Math.round(v))) + '억';
}
const r1 = n => Math.round(n*10)/10;
function weighted(list, wKey){
  wKey = wKey||'w';
  let tot=0; for(const it of list) tot += (it[wKey]||0);
  let r = Math.random()*tot;
  for(const it of list){ r -= (it[wKey]||0); if(r<=0) return it; }
  return list[list.length-1];
}
function weightedIdx(weights){
  let tot=0; for(const w of weights) tot+=w;
  let r=Math.random()*tot;
  for(let i=0;i<weights.length;i++){ r-=weights[i]; if(r<=0) return i; }
  return weights.length-1;
}
const sleepNoop = ()=>{};
function wait(ms){ return new Promise(res=>setTimeout(res, Math.max(10, ms/G.spd))); }

/* ─────────── 저장소 ─────────── */
const LS = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v===null? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} },
};
/* ─────────── 저장 슬롯 3칸 ───────────
   계정 공통(영혼석·통계·실험실·해금)은 그대로 두고, 등반(캐릭터+탐험 트리)만 3칸에 따로 저장한다.
   기존 단일 저장 bt_run_v1 이 있으면 1번 슬롯으로 안전하게 옮긴다. */
const SLOT_N = 3;
const SLOT_KEY = 'bt_slots_v1';
function loadSlots(){
  let s = LS.get(SLOT_KEY, null);
  const arr = [null, null, null];
  if(Array.isArray(s)) for(let i=0;i<Math.min(s.length, SLOT_N);i++) arr[i] = (s[i] && s[i].run && s[i].tree) ? {run: s[i].run, tree: s[i].tree} : null;
  const old = LS.get('bt_run_v1', null);
  if(old && old.run && old.tree){
    if(!arr[0]) arr[0] = {run: old.run, tree: old.tree};
    LS.set(SLOT_KEY, arr);
    LS.del('bt_run_v1');
  } else if(old !== null){
    LS.del('bt_run_v1');
  }
  return arr;
}
const SLOTS = loadSlots();
const saveSlots = ()=>LS.set(SLOT_KEY, SLOTS);
/* v5-9 — 전투 배속은 1x / 2x 두 단계만(3x 제거). 저장값이 3 이상이면 로드 시 2로 클램프 */
const SPD_KEY = 'bt_spd_v1';
function clampSpd(v){ v = parseInt(v, 10); return v === 1 ? 1 : 2; }
function loadSpd(){
  const cur = LS.get(SPD_KEY, null), legacy = LS.get('bt_spd', null);
  if(cur !== null && cur !== undefined) return clampSpd(cur);
  if(legacy !== null && legacy !== undefined) return clampSpd(legacy);
  const v4 = LS.get('bt_auto_v4', null);
  if(v4 && typeof v4 === 'object' && v4.speed != null) return clampSpd(v4.speed);
  return 2;
}
/* 자동 설정 저장 키 v4 — 기본값은 "전투만 자동(보스 포함)":
   방 고르기·장비 2택·스킬 선택·이벤트는 모두 직접(멈춤=true), 보스 전투는 자동 진행(멈춤=false). 메뉴에서 개별로 켤 수 있다.
   v3의 '보스에서 멈춤'(true) 설정은 v4로 이관하며 해제한다 — 보스방도 자동 */
const AUTO_CFG_DEFAULT = {stopRoom:true, stopBoss:false, stopLoot:true, stopSkill:true, speed:2};
function loadAutoCfg(){
  const d = Object.assign({}, AUTO_CFG_DEFAULT);
  const v4 = LS.get('bt_auto_v4', null);
  const old = LS.get('bt_auto_v3', null);
  if(v4 && typeof v4 === 'object'){
    for(const k of Object.keys(d)){ if(typeof v4[k] === typeof d[k]) d[k] = v4[k]; }
  } else if(old && typeof old === 'object'){
    for(const k of Object.keys(d)){ if(typeof old[k] === 'boolean' && typeof d[k] === 'boolean') d[k] = old[k]; }
    d.stopBoss = false;          // v3 → v4 이관: 기존 '보스에서 멈춤' 해제
    d.speed = 2;                 // v3 → v4 이관: 배속 2x 기본
    LS.set('bt_auto_v4', d);
  }
  d.speed = loadSpd();           // v5-9 — 3x 제거: 저장된 배속이 3이면 2로 클램프(bt_spd_v1·bt_spd·bt_auto_v4.speed 순)
  return d;
}
const P = {
  souls: LS.get('bt_souls_v1', 0),
  unlock: LS.get('bt_unlock_v1', {dragoon:false, saintess:false}),
  lab: LS.get('bt_lab_v1', {owned:{}, equipped:[]}),
  corpses: LS.get('bt_corpses_v1', []),
  stats: LS.get('bt_stats_v1', {best:0, runs:0, kills:0}),
  sound: LS.get('bt_sound_v1', true),
  bgm: LS.get('bt_bgm_v1', true),
  autoCfg: loadAutoCfg(),
  regions: LS.get('bt_regions_v1', {unlocked:['crypt']}),
  contracts: LS.get('bt_contracts_v1', {owned:{}}),
  runes: LS.get('bt_runes_v1', {owned:{}}),
  seen: LS.get('bt_codex_v1', {mon:{}, item:{}, skill:{}, cr:{}, region:{}}),
};
function saveAutoCfg(){ LS.set('bt_auto_v4', P.autoCfg); LS.set('bt_auto_v3', P.autoCfg); }
if(!P.lab || typeof P.lab!=='object') P.lab = {owned:{}, equipped:[]};
if(!Array.isArray(P.lab.equipped)) P.lab.equipped = [];
if(!P.lab.owned) P.lab.owned = {};
/* v5.16 — 장착 슬롯 3칸 → 5칸 확장: 구 3칸 저장은 그대로 유지하고, 중복·미보유·초과분만 안전하게 정리한다 */
(function normalizeLab(){ const seen = {}; P.lab.equipped = P.lab.equipped.filter(id=>{ if(typeof id!=='string' || seen[id]) return false; seen[id]=1; return (P.lab.owned[id]||0) > 0; }).slice(0, DATA.LAB_SLOTS); })();
if(!Array.isArray(P.corpses)) P.corpses = [];
/* Batch 3 — 지역 · 계약 · 룬 · 도감 저장 정리 */
if(!P.regions || typeof P.regions!=='object' || !Array.isArray(P.regions.unlocked)) P.regions = {unlocked:['crypt']};
if(P.regions.unlocked.indexOf('crypt') < 0) P.regions.unlocked.unshift('crypt');
if(!P.contracts || typeof P.contracts!=='object') P.contracts = {owned:{}};
if(!P.contracts.owned) P.contracts.owned = {};
if(!P.runes || typeof P.runes!=='object') P.runes = {owned:{}};
if(!P.runes.owned) P.runes.owned = {};
if(!P.seen || typeof P.seen!=='object') P.seen = {};
for(const k of ['mon','item','skill','cr','region']) if(!P.seen[k] || typeof P.seen[k]!=='object') P.seen[k] = {};
const saveSouls = ()=>LS.set('bt_souls_v1', P.souls);
const saveUnlock = ()=>LS.set('bt_unlock_v1', P.unlock);
const saveLab = ()=>LS.set('bt_lab_v1', P.lab);
const saveStats = ()=>LS.set('bt_stats_v1', P.stats);
const saveCorpses = ()=>LS.set('bt_corpses_v1', P.corpses);
const saveRegions = ()=>LS.set('bt_regions_v1', P.regions);
const saveContracts = ()=>LS.set('bt_contracts_v1', P.contracts);
const saveRunes = ()=>LS.set('bt_runes_v1', P.runes);
const saveCodex = ()=>LS.set('bt_codex_v1', P.seen);

/* ─────────── 게임 상태 ─────────── */
const G = {
  scr: 'title',
  slot: 0,             // 현재 활성 저장 슬롯 (0~2)
  confirm: null,       // 확인 모달 내용
  spd: loadSpd(),       // 전투 배속 — 1x / 2x만(기본 2x, 3x 제거 · 저장값 3은 2로 클램프)
  auto: true,          // 자동 ON/OFF 토글 — 기본 켜짐, 기본 동작은 "전투만 자동"
  selJob: 'warrior',
  run: null,
  tree: null,
  battle: null,
  loot: null,
  skPick: null,
  bonfireSub: null,
  event: null,
  deathInfo: null,
  queue: [],
  autoTimer: null,
  autoPaused: false,   // 자동 일시정지 — 메뉴의 '보스에서 멈춤'을 켰을 때만 보스 전투 진입 시 일시정지(기본 꺼짐)
  autoHold: false,     // 메뉴/상세 모달이 열려 있는 동안 자동 대기
  autoStopNoted: -1,   // 방 자동 이동 시 "보스 앞 정지" 안내를 한 번만
  sheetKind: null,
  isDetail: false,
  abandonArm: false,
  savedRunInfo: null,
  labTab: 'part',
  labUpFilter: 'all',
  codexTab: 'mon',
  subBack: null,
  dice: null,
  /* v5-3 — 등반 시작 화면에서 미리 고르는 계약·룬 (bt_start_cr_v1에 기억) */
  startContract: null,
  startRune: null,
};
(function loadStartCR(){
  const d = LS.get('bt_start_cr_v1', null);
  if(d && typeof d === 'object'){
    G.startContract = (typeof d.contract === 'string')? d.contract : null;
    G.startRune = (typeof d.rune === 'string')? d.rune : null;
  }
})();

function isJobUnlocked(id){
  const j = DATA.JOB_MAP[id]; if(!j) return false;
  return (j.cost||0) === 0 || !!P.unlock[id];
}
function xpNext(lv){ return Math.round(18 * Math.pow(lv, 1.25)); }
/* ── v5 밸런스 — 전투 공용 성장 곡선 ─────────────────────────────
   btBase(F)  = 1.07^(F-1)                        : 장비 스탯·레벨업 성장의 바탕 곡선 (1층 = 1)
   btRamp(F)  = 1 + 6.9·(1 − e^(−((F−1)/30)^1.5)) : 레벨업 스킬 강화(Lv1→5 ×2)·치명타 포화(×1.6)·장비 등급 상승(×~2)으로
                                                    중반까지 추가로 커지는 실제 화력 램프 (1 → 약 7.9에서 포화)
   btScale(F) = btBase(F) × btRamp(F)             : 적 HP·ATK·상태이상 피해 — 플레이어 실제 화력과 같은 속도로 오른다
   레벨업 성장분: gr × 9 × (btBase(lv) − btBase(lv−1)), 방어만 선형(+gr×0.45)  */
const BT_GROW = 1.07;
const BT_LVL_K = 9;
const BT_RAMP_K = 6.9, BT_RAMP_T = 30;
const BT_DEF_K = 0.45;
function btBase(F){ return Math.pow(BT_GROW, Math.max(0, (F||1) - 1)); }
function btRamp(F){ const x = Math.max(0, (F||1) - 1); return 1 + BT_RAMP_K * (1 - Math.exp(-Math.pow(x / BT_RAMP_T, 1.5))); }
function btScale(F){ return btBase(F) * btRamp(F); }
/* v5-7 — 21층+ 난이도 재조정: 적·보스 HP/ATK 배율 (1~20층은 그대로 1.0) */
function btFloorMul(F){
  F = F || 1;
  if(F <= 20) return 1;
  if(F <= 40) return 1.20;
  if(F <= 70) return 1.35;
  if(F <= 100) return 1.50;
  return 1.65;
}
/* v5-12 — 5부위(무기·투구·방어구·장갑·장신구) 확장으로 완화된 난이도를 상쇄하는 조임 배율.
   1층 1.25 → 20층 1.30(선형) → 21~40층 1.32 → 41~70층 1.34 → 71~100층 1.36 → 101층+ 1.38.
   적·정예·재앙·보스(그리고 떠돌이 시체)의 HP·ATK에만 곱한다 — DEF와 순서(일반<정예<재앙<보스)는 그대로. */
function btV512Mul(F){
  F = Math.max(1, F || 1);
  if(F <= 20) return Math.round((1.25 + (F - 1) * (0.05 / 19)) * 1000) / 1000;
  if(F <= 40) return 1.32;
  if(F <= 70) return 1.34;
  if(F <= 100) return 1.36;
  return 1.38;
}
/* v5.17 — 지속피해(중독·출혈) 성장 상한: 15층까지는 기존 btScale 그대로, 15층을 넘으면 btRamp를 15층 값에 고정한다.
   (btScale의 고층 램프 ×7.9가 지속피해에만 그대로 붙어 30·60층에서 중독·출혈이 직접 피해를 몇 배 앞지르던 역전을 막는다) */
function dotRamp(floor){ return Math.min(btRamp(floor), btRamp(15)); }
function poisonUnit(floor){ return 3 * btBase(floor) * dotRamp(floor); }
function bleedUnit(floor){ return 4 * btBase(floor) * dotRamp(floor); }
/* 레벨업 1회 성장분 — 구 세이브의 비정상 레벨도 층+3 이상으로 폭주하지 않게 층 기준으로 상한 */
function applyLevelGain(r, lv){
  const gr = DATA.JOB_MAP[r.job].gr;
  const i = Math.min(lv, (r.floor||1) + 3);
  const g = (btBase(i) - btBase(i-1)) * BT_LVL_K;
  r.base.hp += gr.hp * g; r.base.def = r1(r.base.def + gr.def * BT_DEF_K);
  r.base.str = r1(r.base.str + gr.str * g); r.base.dex = r1(r.base.dex + gr.dex * g);
  r.base.int = r1(r.base.int + gr.int * g); r.base.fai = r1(r.base.fai + gr.fai * g);
}
/* ── 한계돌파 단계 — 9,999 → 99,999 → 999,999 → 9,999,999 ── */
function capTier(limitBreak, floor, lv){
  if(!limitBreak) return {cap:9999, tier:0};
  if((floor||1) >= 81 || (lv||1) >= 80) return {cap:9999999, tier:3};
  if((floor||1) >= 41 || (lv||1) >= 40) return {cap:999999, tier:2};
  return {cap:99999, tier:1};
}
function capNow(b){
  const r = G.run || {};
  const t = capTier(!!(b && b.limitBreak), r.floor||1, r.lv||1);
  if(b && b.hpBoost) return {cap: Math.max(t.cap, 10000000), tier: t.tier};   // HP 부스트 — 상한 무시
  return t;
}
/* v5-7 — 초월 치유(진)·폭발적 치유용 HP 천장 (max(상한, 최대 HP × 2.5)) */
function overhealCeil(b){
  const c = capNow(b).cap;
  return Math.max(c, Math.round(b.hpMax * 2.5));
}
/* v5-7 — 등반 슬롯 HP 천장 (초월 치유(진) 보유 시 최대 HP × 2.5까지 유지) */
/* v5-11 — 초월 회복(오버힐) 표시: hp > hpMax 이면 HP 바를 황금·민트로 구분하고 '초월 +N' 미니 배지를 붙인다 */
function hpOverTag(hp, hpMax){
  const d = Math.round((hp||0) - (hpMax||0));
  return d > 0 ? `<span class="hpOverTag">초월 +${fmt(d)}</span>` : '';
}
function runHpCeil(st){
  if(st && st.eq && st.eq.overhealTrue) return Math.max(st.cap, Math.round(st.hpMax * 2.5));
  return st ? st.hpMax : 1;
}
/* v5.18 — 방 보상(보물·비밀통로·주사위) 영혼석 배율: 실험실 부품 + 계약의 soulPct를 전투 승리(victory)와 같은 방식으로 곱한다 */
function soulGainMul(){
  return (1 + (labBonus().soulPct||0)) * (1 + (contractBonus().soulPct||0));
}

/* ─────────── 특성/장비 계산 ─────────── */
/* v5.16 — 직업 특성: 망자의 주인(단말마 무시) · 천상의 방패(방벽 +2) · 그림자 보법(치명타·회피) · 피의 갈증(흡혈) */
function jobTraitOf(jobId){ const j = DATA.JOB_MAP[jobId]; return (j && j.trait) || null; }
/* 실험실 부품 20종(5칸 장착) — lv는 1~5. 상한이 필요한 값은 여기서 안전하게 클램프한다. */
function labBonus(){
  const o = {hpPct:0, dmgRed:0, reflect:0, barrier:0, soulPct:0, limitBreak:false, firstStrike:false, lifesteal:0,
    crit:0, defIgnore:0, cdCut:0, hastePwr:0, luckPct:0, aegisPct:0, xpPct:0, evade:0, unyielding:0, unyieldingHeal:0,
    immune:false, noAgony:false, dmgUp:0, counter:0, venomPct:0, firstShieldPct:0};
  const eqList = Array.isArray(P.lab.equipped) ? P.lab.equipped.slice(0, DATA.LAB_SLOTS) : [];
  for(const id of eqList){
    const lv = Math.min(DATA.LAB_MAX_LV, P.lab.owned[id]||0); if(!lv) continue;
    const def = DATA.LAB.find(l=>l.id===id); if(!def) continue;
    const val = def.base + def.per*(lv-1);
    if(id==='heart') o.hpPct += val;
    else if(id==='skin') o.dmgRed += val;
    else if(id==='reflect') o.reflect += val/100;
    else if(id==='wall') o.barrier += val;
    else if(id==='greed') o.soulPct += val;
    else if(id==='limit'){ o.limitBreak = true; if(lv>=2) o.hpPct += 0.06*(lv-1); if(lv>=4) o.dmgUp += 0.05*(lv-3); }
    else if(id==='first'){ o.firstStrike = true; if(lv>=2) o.crit += 0.05*(lv-1); if(lv>=4) o.firstShieldPct += 0.08*(lv-3); }
    else if(id==='fang') o.lifesteal += val;
    /* v5.16 신규 부품 12종 */
    else if(id==='noAgony'){ o.noAgony = true; if(lv>=2) o.dmgRed += 0.04*(lv-1); if(lv>=4) o.dmgUp += 0.05*(lv-3); }
    else if(id==='critEye') o.crit += val;
    else if(id==='pierceSeal') o.defIgnore += val;
    else if(id==='hasteCore'){ o.cdCut += 1; if(lv>=2) o.hastePwr += 0.06*(lv-1); }
    else if(id==='luckyDice') o.luckPct += val;
    else if(id==='aegisCore') o.aegisPct += val;
    else if(id==='sageRune') o.xpPct += val;
    else if(id==='ghostStep') o.evade += val;
    else if(id==='unyielding'){ o.unyielding += (lv<=1? 1 : (lv<=3? 2 : 3)); if(lv>=3) o.unyieldingHeal = Math.max(o.unyieldingHeal, lv>=5? 0.20 : 0.10); }
    else if(id==='immuneCore'){ o.immune = true; if(lv>=2) o.hpPct += 0.05*(lv-1); if(lv>=4) o.dmgRed += 0.05*(lv-3); }
    else if(id==='counterFang') o.counter += val;
    else if(id==='venomMaster') o.venomPct += val;
  }
  /* 안전 상한 — 받는 피해 감소 ≤ 75% · 방어 무시 ≤ 90% · 회피 ≤ 75% */
  o.dmgRed = clamp(o.dmgRed, 0, 0.75);
  o.defIgnore = clamp(o.defIgnore, 0, 0.9);
  o.evade = clamp(o.evade, 0, 0.75);
  o.luckPct = clamp(o.luckPct, 0, 2);
  o.xpPct = clamp(o.xpPct, 0, 2);
  o.crit = clamp(o.crit, 0, 1);
  o.counter = clamp(o.counter, 0, 0.9);
  return o;
}
/* ─────────── Batch 3 — 계약·룬·지역·도감 헬퍼 ─────────── */
function emptyCB(){ return {hpPct:0, crit:0, barrier:0, dmgRed:0, lifesteal:0, dmgUp:0, dmgTaken:0, soulPct:0, dropBonus:0, firstStrike:false, ignoreAgony:false, unyielding:0, shieldPct:0,
  cdCut:0, combo:0, poisonOnHit:0, bleedOnHit:0, unholyBlood:false}; }
function contractFx(contractId){
  const o = emptyCB();
  if(!contractId) return o;
  const def = DATA.CONTRACT_MAP[contractId]; if(!def) return o;
  const lv = P.contracts.owned[contractId]||0; if(!lv) return o;
  const fx = def.fx(lv)||{};
  for(const k in fx){ if(typeof o[k]==='boolean') o[k] = o[k] || !!fx[k]; else o[k] = (o[k]||0) + (fx[k]||0); }
  return o;
}
function contractBonus(){ return (G.run && G.run.contract)? contractFx(G.run.contract) : emptyCB(); }
function contractHpPct(id){ return id? contractFx(id).hpPct : 0; }
function runeFx(runeId){
  const o = {dmgUp:0, cdCut:0, crit:0, defIgnore:0, lifesteal:0, chain:0, shieldPct:0, flamePct:0,
    barrier:0, dmgRed:0, poisonOnHit:0, bleedOnHit:0, lowHpDmgUp:0, execDmgUp:0, counter:0, combo:0};
  if(!runeId) return o;
  const def = DATA.RUNE_MAP[runeId]; if(!def) return o;
  const lv = P.runes.owned[runeId]||0; if(!lv) return o;
  const fx = def.fx(lv)||{};
  for(const k in fx) o[k] = (o[k]||0) + (fx[k]||0);
  return o;
}
function runeBonus(){ return (G.run && G.run.rune)? runeFx(G.run.rune) : runeFx(null); }
function ownedContractLv(id){ return P.contracts.owned[id]||0; }
function ownedRuneLv(id){ return P.runes.owned[id]||0; }
/* ── 도감 ── */
function markSeen(cat, id){ if(!cat || !id || !P.seen[cat]) return; if(P.seen[cat][id]) return; P.seen[cat][id]=1; saveCodex(); }
function codexSeen(cat, id){ return !!(P.seen[cat] && P.seen[cat][id]); }
function regionUnlocked(id){ return P.regions.unlocked.indexOf(id) >= 0; }
function unlockRegion(id){
  if(!DATA.REGION_MAP[id] || regionUnlocked(id)) return false;
  P.regions.unlocked.push(id); saveRegions(); markSeen('region', id); return true;
}
function markItemSeen(it){
  if(!it) return;
  if(it.rar >= 4) markSeen('item', 'u:'+it.nm); else markSeen('item', it.slot+':'+it.rar);
}
function codexModel(){
  const mon = [];
  for(const m of DATA.MONSTERS) mon.push({key:m.id, nm:m.nm, sub:'마물 · '+m.min+'층+', art:ART.foe(m.art, m.tint), seen:codexSeen('mon', m.id)});
  for(const b of DATA.BOSSES) mon.push({key:b.id, nm:b.nm, sub:'보스 · '+b.at+'층', art:ART.foe(b.art, b.tint), seen:codexSeen('mon', b.id)});
  const item = [];
  for(const slot of DATA.SLOT_ORDER) for(let r=0; r<4; r++){
    const R = DATA.RARITY[r]; const key = slot+':'+r;
    item.push({key, nm:R.nm+' '+DATA.SLOT_NM[slot], sub:R.star, art:ART.item(slot, R.col, DATA.ITEM_BASES[slot][0]), seen:codexSeen('item', key)});
  }
  for(const slot of DATA.SLOT_ORDER) for(const nm of (DATA.UNIQUE_ITEMS[slot]||[])){
    const R = DATA.RARITY[4]; const key = 'u:'+nm;
    item.push({key, nm, sub:'고유 '+DATA.SLOT_NM[slot], art:ART.item(slot, R.col, nm, {col2:R.col2}), seen:codexSeen('item', key), uq:true});
  }
  const skill = Object.keys(DATA.SKILLS).map(id=>{ const sk=DATA.SKILLS[id]; const T=DATA.tierOf(sk); return {key:id, nm:sk.nm, sub:T.nm+' · CD '+sk.cd, art:ART.skillIcon(sk), seen:codexSeen('skill', id)}; });
  const cr = [];
  for(const c of DATA.CONTRACTS){ const T=DATA.TIERS[c.tier]; cr.push({key:'c:'+c.id, nm:c.nm, sub:T.nm+' 계약', art:ART.item('acc', T.col, '성배'), seen:codexSeen('cr','c:'+c.id) || ownedContractLv(c.id)>0 || !!(G.run && G.run.contract===c.id)}); }
  for(const rn of DATA.RUNES){ const T=DATA.TIERS[rn.tier]; cr.push({key:'r:'+rn.id, nm:rn.nm, sub:T.nm+' 룬', art:ART.item('acc', T.col, '부적'), seen:codexSeen('cr','r:'+rn.id) || ownedRuneLv(rn.id)>0 || !!(G.run && G.run.rune===rn.id)}); }
  const region = DATA.REGIONS.map(r=>({key:r.id, nm:r.nm, sub:r.from+'~'+(r.to>1000? '∞' : r.to)+'층', art:ART.room(r.ico), seen:codexSeen('region', r.id) || regionUnlocked(r.id)}));
  /* v5-7 — 원작 '전설의 무구' 155종 (도감 장비 탭의 별도 블록 · u:이름 키로 기록) */
  const named = [];
  for(const slot of DATA.SLOT_ORDER) for(const e of (DATA.NAMED_UNIQUES[slot]||[])){
    named.push({key:'u:'+e.nm, nm:e.nm, slot, sub:'전설의 무구 · '+DATA.SLOT_NM[slot], k:e.k, seen:codexSeen('item', 'u:'+e.nm)});
  }
  return {mon, item, skill, cr, region, named};
}
function codexStats(){
  const m = codexModel(); const out = {cats:{}}; let found=0, total=0;
  for(const k of ['mon','item','named','skill','cr','region']){
    const arr = m[k]; const f = arr.filter(x=>x.seen).length;
    out.cats[k] = {found:f, total:arr.length}; found += f; total += arr.length;
  }
  out.found = found; out.total = total; out.pct = total? Math.round(found/total*1000)/10 : 0;
  return out;
}
/* 장비의 고유 옵션 목록 — 고유(★★★★★) 장비는 고유 능력 2줄을 가진다 */
function uniqList(it){
  if(!it) return [];
  if(Array.isArray(it.uniqs) && it.uniqs.length) return it.uniqs;
  return it.uniq ? [it.uniq] : [];
}
function equipUniq(){
  const u = {limitBreak:false, lifesteal:0, reflect:0, barrier:0, pierce:false, ignoreAgony:false, firstStrike:false, unyielding:false,
    dragonFlame:0, unholyBlood:false, adversity:0, eyeForEye:0, berserk:false, transcendentHeal:false, undying:0,
    eternalDark:false, dreadnote:false, omnipotence:false, comboStrike:0, condemn:false, timeRift:false, vampire:false, immortal:0,
    /* v5-5 금기 4종 + 원작 '전설의 무구' 12종 */
    trueEternalDark:false, oneShotAim:false, warpedTime:false, reapersScythe:false,
    kingsRoad:false, soulEater:false, revelation:false, keepShield:false, tempest:false, godSpeed:false,
    majesty:false, dragonGod:false, stormSlash:false, poisonMaster:false, vigorous:false, tsunami:false,
    /* v5-7 신규 패시브 12종 */
    hpBoost:false, vitality:false, overhealTrue:false, obsession:false, mirror:false, spiritBody:false,
    holyRefuge:false, juggernaut:false, burstHeal:false, bloodArmor:false, bloodFlow:false, bloodCurse:false};
  if(!G.run) return u;
  const qs = [];
  for(const slot of DATA.SLOT_ORDER){
    const it = G.run.equip[slot]; if(!it) continue;
    for(const q of uniqList(it)) qs.push(q);
  }
  /* 진·영원의 어둠 — 영구 흡수한 고유 능력도 장착 장비와 똑같이 겹쳐서 작동한다 */
  const absorbed = absorbedList();
  for(const q of absorbed) qs.push(q);
  const hasED = qs.some(q=>q.k==='eternalDark');   // 영원의 어둠 — 다른 고유 효과 2배 각인
  for(const q of qs){
    const mul = (hasED && q.k!=='eternalDark') ? 2 : 1;
    if(q.k==='limitBreak') u.limitBreak = true;
    else if(q.k==='lifesteal') u.lifesteal += ((q.v||10)/100)*mul;
    else if(q.k==='reflect') u.reflect += ((q.v||15)/100)*mul;
    else if(q.k==='barrier') u.barrier += (q.v||1)*mul;
    else if(q.k==='pierce') u.pierce = true;
    else if(q.k==='ignoreAgony') u.ignoreAgony = true;
    else if(q.k==='firstStrike') u.firstStrike = true;
    else if(q.k==='unyielding') u.unyielding = true;
    else if(q.k==='dragonFlame') u.dragonFlame = Math.max(u.dragonFlame, (q.v||50)*mul);
    else if(q.k==='unholyBlood') u.unholyBlood = true;
    else if(q.k==='adversity') u.adversity = Math.max(u.adversity, 1);
    else if(q.k==='eyeForEye') u.eyeForEye = Math.max(u.eyeForEye, (q.v||25)*mul);
    else if(q.k==='berserk') u.berserk = true;
    else if(q.k==='transcendentHeal') u.transcendentHeal = true;
    else if(q.k==='undying') u.undying += mul;
    else if(q.k==='eternalDark') u.eternalDark = true;
    else if(q.k==='dreadnote') u.dreadnote = true;
    else if(q.k==='omnipotence') u.omnipotence = true;
    else if(q.k==='comboStrike') u.comboStrike = Math.max(u.comboStrike, q.v||35);
    else if(q.k==='condemn') u.condemn = true;
    else if(q.k==='timeRift') u.timeRift = true;
    else if(q.k==='vampire') u.vampire = true;
    else if(q.k==='immortal') u.immortal += 1;
    else if(q.k==='trueEternalDark') u.trueEternalDark = true;
    else if(q.k==='oneShotAim') u.oneShotAim = true;
    else if(q.k==='warpedTime') u.warpedTime = true;
    else if(q.k==='reapersScythe') u.reapersScythe = true;
    else if(q.k==='kingsRoad') u.kingsRoad = true;
    else if(q.k==='soulEater') u.soulEater = true;
    else if(q.k==='revelation') u.revelation = true;
    else if(q.k==='keepShield') u.keepShield = true;
    else if(q.k==='tempest') u.tempest = true;
    else if(q.k==='godSpeed') u.godSpeed = true;
    else if(q.k==='majesty') u.majesty = true;
    else if(q.k==='dragonGod') u.dragonGod = true;
    else if(q.k==='stormSlash') u.stormSlash = true;
    else if(q.k==='poisonMaster') u.poisonMaster = true;
    else if(q.k==='vigorous') u.vigorous = true;
    else if(q.k==='tsunami') u.tsunami = true;
    else if(q.k==='hpBoost') u.hpBoost = true;
    else if(q.k==='vitality') u.vitality = true;
    else if(q.k==='overhealTrue') u.overhealTrue = true;
    else if(q.k==='obsession') u.obsession = true;
    else if(q.k==='mirror') u.mirror = true;
    else if(q.k==='spiritBody') u.spiritBody = true;
    else if(q.k==='holyRefuge') u.holyRefuge = true;
    else if(q.k==='juggernaut') u.juggernaut = true;
    else if(q.k==='burstHeal') u.burstHeal = true;
    else if(q.k==='bloodArmor') u.bloodArmor = true;
    else if(q.k==='bloodFlow') u.bloodFlow = true;
    else if(q.k==='bloodCurse') u.bloodCurse = true;
  }
  if(hasED) u.eternalDark = true;
  return u;
}
/* ── 진·영원의 어둠: 영구 흡수 저장소 ──
   G.run.absorbed 에 고유 능력({k, nm, desc, v, from})을 키 기준으로 한 번만 저장한다(최대 24종).
   같은 키가 또 들어오면 값(v)만 높은 쪽으로 갱신해 무한 중첩/중복을 막는다. */
const ABSORB_MAX = 24;
function absorbedList(){
  if(!G.run) return [];
  if(!Array.isArray(G.run.absorbed)) G.run.absorbed = [];
  return G.run.absorbed;
}
function hasTrueEternalDark(){ return !!equipUniq().trueEternalDark; }
function absorbUniqueItem(it, hasTED){
  if(!G.run || !it || it.rar < 3) return 0;          // 전설(3)·고유(4) 장비만
  if(hasTED === undefined) hasTED = hasTrueEternalDark();
  if(!hasTED) return 0;
  const ups = uniqList(it); if(!ups.length) return 0;
  const list = absorbedList();
  let added = 0;
  for(const q of ups){
    const ex = list.find(x=>x.k === q.k);
    if(ex){
      if((q.v||0) > (ex.v||0)) ex.v = q.v;
      ex.nm = q.nm; ex.desc = q.desc; ex.from = it.nm;
    } else if(list.length < ABSORB_MAX){
      list.push({k:q.k, nm:q.nm, desc:q.desc, v:q.v, from:it.nm});
      added++;
    }
  }
  if(added > 0) saveRun();
  return added;
}
function isForbidden(k){ const d = DATA.UNIQUES.find(x=>x.k===k); return !!(d && d.forbidden); }
/* v5-7 — 원작 '전설의 무구' 이름 여부 / 화염 테두리 대상 / 빌드 주의 · 시너지 판정 */
function isNamedItem(it){
  if(!it || it.rar < 4) return false;
  const arr = DATA.NAMED_UNIQUES && DATA.NAMED_UNIQUES[it.slot];
  return !!(arr && arr.some(x=>x.nm === it.nm));
}
function itemHasForbidden(it){ return uniqList(it).some(u=>isForbidden(u.k)); }
/* 타오르는 불 테두리 — 금기(forbidden) · 고유/전설의 무구(rar 4) */
function itemFlame(it){ return !!it && (it.rar >= 4 || itemHasForbidden(it)); }
function uniqKeySet(it){
  const s = new Set();
  for(const q of uniqList(it)) s.add(q.k);
  return s;
}
/* 지금 빌드(다른 슬롯 + 영구 흡수 + 이 장비 자체) 기준 보유 고유 키 */
function buildKeysWith(it){
  const s = new Set();
  if(G.run){
    for(const slot of DATA.SLOT_ORDER){
      if(it && it.slot === slot) continue;
      const e = G.run.equip && G.run.equip[slot]; if(!e) continue;
      for(const q of uniqList(e)) s.add(q.k);
    }
    for(const q of absorbedList()) s.add(q.k);
  }
  for(const q of uniqList(it)) s.add(q.k);
  return s;
}
/* 빌드 주의(risky) 문구 — spiritBody · bloodCurse · majesty · oneShotAim(단죄 없음) */
function itemRiskyWarnings(it){
  if(!it) return [];
  const ks = uniqKeySet(it); const out = [];
  if(ks.has('spiritBody')) out.push('영체(정신체) — 최대 HP 1');
  if(ks.has('bloodCurse')) out.push('사혈의 저주 — 매 턴 HP 10% 소모');
  if(ks.has('majesty')) out.push('위엄 — 주는 피해·받는 피해 절반');
  if(ks.has('oneShotAim') && !buildKeysWith(it).has('condemn')) out.push('일격필살 — 단죄 없이는 명중 −20%');
  return out;
}
/* 상징 시너지 — 이 장비가 새로 더해지는 경우에만 표시 */
function itemSynergyList(it){
  if(!it) return [];
  const own = uniqKeySet(it); const ks = buildKeysWith(it); const out = [];
  const both = (a,b,label)=>{ if(ks.has(a) && ks.has(b) && (own.has(a) || own.has(b))) out.push(label); };
  both('oneShotAim','condemn','일격필살 + 단죄');
  both('hpBoost','vitality','HP 부스트 + 생명력');
  both('overhealTrue','revelation','초월 치유(진) + 계시');
  both('juggernaut','bloodCurse','저거너트 + 사혈의 저주');
  if(it.rar >= 3 && uniqList(it).length > 0 && ks.has('trueEternalDark') && (own.has('trueEternalDark') || hasTrueEternalDark())) out.push('진·영원의 어둠 + 전설의 무구');
  return out;
}
/* 진·영원의 어둠 보유 시 — 아직 흡수되지 않은 고유 능력 수 */
function unabsorbedCount(it){
  if(!it || !hasTrueEternalDark()) return 0;
  const keys = absorbedList().map(x=>x.k);
  return uniqList(it).filter(u=>keys.indexOf(u.k) < 0).length;
}
function totalStats(ov){
  const r = G.run; const b = r.base;
  const s = {str:b.str, dex:b.dex, int:b.int, fai:b.fai, def:b.def, hpMax:b.hp, crit: 5 + b.dex*0.12};
  const eqp = slot => (ov && ov[slot] !== undefined) ? ov[slot] : r.equip[slot];
  for(const slot of DATA.SLOT_ORDER){
    const it = eqp(slot); if(!it) continue;
    const st = it.st||{};
    s.str += st.str||0; s.dex += st.dex||0; s.int += st.int||0; s.fai += st.fai||0;
    s.def += st.def||0; s.hpMax += st.hp||0; s.crit += st.crit||0;
  }
  const lab = labBonus(), eq = equipUniq();
  const cb = contractBonus(), rb = runeBonus();
  if(eq.omnipotence){                              // 전능 — 모든 스탯을 최고 주스탯으로 통일
    const mx = Math.max(s.str, s.dex, s.int, s.fai);
    s.crit = r1(s.crit + (mx - b.dex)*0.12);
    s.str = s.dex = s.int = s.fai = mx;
  }
  /* 장비 %% 부가 옵션(stPct) — 평면 스탯·전능 뒤에 곱연산으로 합산(종류별 합계 %), HP 상한(cap)은 아래에서 그대로 건다 */
  const pc = {hp:0, str:0, dex:0, int:0, fai:0, def:0};
  for(const slot of DATA.SLOT_ORDER){
    const it = eqp(slot); const q = it && it.stPct; if(!q) continue;
    for(const k in pc) if(q[k]) pc[k] += q[k];
  }
  if(pc.str) s.str *= 1 + pc.str/100;
  if(pc.dex) s.dex *= 1 + pc.dex/100;
  if(pc.int) s.int *= 1 + pc.int/100;
  if(pc.fai) s.fai *= 1 + pc.fai/100;
  if(pc.def) s.def *= 1 + pc.def/100;
  const hpDbl = eq.hpBoost ? 2 : 1;                                       // HP 부스트 — 최대 HP +% 보너스 2배
  if(pc.hp) s.hpMax *= 1 + (pc.hp * hpDbl)/100;
  const vitPct = eq.vitality ? Math.min(8, Math.max(0, r.vitalityStacks||0)) * 0.25 : 0;   // 생명력 중첩 (+25%/스택)
  const baPct = eq.bloodArmor ? 0.10 : 0;                                 // 혈액 갑옷 +10%
  s.hpMax = Math.round(s.hpMax * (1 + (lab.hpPct + (cb.hpPct||0)) * hpDbl + vitPct + baPct));
  let cap = capTier(lab.limitBreak || eq.limitBreak, r.floor, r.lv).cap;
  if(eq.hpBoost) cap = Math.max(cap, 10000000);                           // HP 부스트 — 9,999 상한 무시 (최대 10,000,000)
  const spiritBaseHp = Math.max(1, Math.min(s.hpMax, cap));
  s.hpMax = eq.spiritBody ? 1 : spiritBaseHp;                             // 영체(정신체) — 최대 HP 1
  s.spiritBaseHp = spiritBaseHp;
  s.def = Math.round(s.def);
  const jt = jobTraitOf(r.job);                                       // v5.16 — 직업 특성
  s.crit = r1(s.crit + (cb.crit||0) + (rb.crit||0) + (r.critBonus||0) + (lab.crit||0)*100 + (jt && jt.k==='ambush'? 12 : 0));
  s.lab = lab; s.eq = eq; s.cap = cap; s.cb = cb; s.rb = rb; s.pct = pc; s.hpDbl = hpDbl;
  s.trait = jt;
  return s;
}

/* ─────────── 아이템 ─────────── */
const STAT_NM = {hp:'최대 HP', str:'근력', dex:'기량', int:'지능', fai:'신앙', def:'방어', crit:'치명타'};
function rollRarity(floor, bonus, luckMul){
  const w = [62, 26, 9, 3];
  const sh = Math.min(3, Math.floor(floor/12));
  w[0] = Math.max(14, w[0]-sh*9); w[1] = w[1]+sh*2; w[2] = w[2]+sh*3; w[3] = w[3]+sh*4;
  /* v5.16 운명의 주사위 — 전설·고유 가중치 ×(1+행운) */
  const lm = (luckMul && luckMul > 1) ? luckMul : 1;
  if(lm > 1){ w[2] *= lm; w[3] *= lm; }
  let out = weightedIdx(w);
  if(bonus && Math.random() < 0.55){
    out = Math.min(3, out + (Math.random() < (0.2 + bonus*0.15) ? 2 : 1));
  }
  return out;
}
/* 고유 옵션 하나 뽑기 — 고유(★★★★★) 등급에서는 수치가 강화판(흡혈 25%·반사 35%·방벽 +2) */
function makeUniq(ch, rar){
  let v = 1;
  if(ch.k==='lifesteal') v = rar>=4? 25 : (rar>=3? 15 : 10);
  else if(ch.k==='reflect') v = rar>=4? 35 : (rar>=3? 25 : 15);
  else if(ch.k==='barrier') v = rar>=4? 2 : 1;
  else if(ch.k==='dragonFlame') v = rar>=4? 80 : (rar>=3? 50 : 35);
  else if(ch.k==='eyeForEye') v = rar>=4? 50 : (rar>=3? 35 : 25);
  else if(ch.k==='berserk') v = 2;
  else if(ch.k==='comboStrike') v = rar>=4? 50 : 35;
  else if(ch.k==='vampire') v = rar>=4? 30 : 20;
  const desc = (typeof ch.desc==='function')? ch.desc(v) : ch.desc;
  const nm = (ch.k==='barrier')? ('방벽+'+v) : ch.nm;
  const out = {k:ch.k, nm, desc, v};
  if(rar===2 && ch.k!=='limitBreak') out.p = true;
  return out;
}
function rollUnique(rar){
  const pool = DATA.UNIQUES.filter(u=>(u.minRar||0) <= rar);
  return makeUniq(weighted(pool), rar);
}
/* 고유(★★★★★) 장비용 — 서로 다른 고유 옵션 count개를 중복 없이 뽑는다 */
function rollUniqueList(count, rar){
  const maxRar = Math.min(rar, 3);
  const pool = DATA.UNIQUES.filter(u=>(u.minRar||0) <= maxRar);
  const normal = pool.filter(u=>!u.forbidden);       // 금기(forbidden)는 일반 풀을 희석하지 않게 따로 뽑는다
  const forb = pool.filter(u=>u.forbidden);
  const out = []; const used = {};
  if(rar >= 4 && count > 0){          // 고유(★★★★★) — 룰 파괴 옵션 80% 보장
    if(forb.length && Math.random() < 0.12){   // 금기 — 12% 확률로 초고유 금기 각인
      const ch = weighted(forb); used[ch.k] = true; out.push(makeUniq(ch, rar));
    } else {
      const rbPool = normal.filter(u=>u.rb);
      if(rbPool.length && Math.random() < 0.8){ const ch = weighted(rbPool); used[ch.k] = true; out.push(makeUniq(ch, rar)); }
    }
  }
  while(out.length < count && Object.keys(used).length < normal.length){
    const left = normal.filter(u=>!used[u.k]);
    if(!left.length) break;
    const ch = weighted(left); used[ch.k] = true;
    out.push(makeUniq(ch, rar));
  }
  return out;
}
/* v5-7 행운 드롭 — 저층 일반(4%)·희귀(12%) 아이템에 가끔 고유 패시브 하나 (빌드 메이커 가중 + 1.2% 금기 잭팟) */
const LUCKY_KEYS = ['hpBoost','vitality','overhealTrue','mirror','obsession','bloodFlow','burstHeal','juggernaut','bloodArmor','holyRefuge','spiritBody','bloodCurse'];
const LUCKY_W = {hpBoost:9, vitality:8, overhealTrue:7, mirror:7, obsession:6, bloodFlow:7, burstHeal:6, juggernaut:5, bloodArmor:5, holyRefuge:5, spiritBody:4, bloodCurse:4};
function rollLuckyUnique(rar){
  if(Math.random() < 0.012){                       // 금기 잭팟
    const forb = DATA.UNIQUES.filter(u=>u.forbidden);
    if(forb.length) return makeUniq(weighted(forb), rar);
  }
  const pool = [];
  for(const k of LUCKY_KEYS){ const d = DATA.UNIQUES.find(u=>u.k===k); if(d) pool.push({ref:d, w:LUCKY_W[k]||4}); }
  for(const u of DATA.UNIQUES){ if(!u.rb && !u.forbidden && LUCKY_KEYS.indexOf(u.k)<0) pool.push({ref:u, w:Math.max(1, (u.w||2)*0.5)}); }
  return makeUniq(weighted(pool).ref, rar);
}
function genItem(floor, opts){
  opts = opts||{};
  const slot = opts.slot || pick(DATA.SLOT_ORDER);
  const rar = opts.rarity!=null? opts.rarity : rollRarity(floor, 0);
  const R = DATA.RARITY[rar] || DATA.RARITY[0];
  const isUnique = rar >= 4;
  let named = null, nm;
  if(isUnique){
    /* 고유(★★★★★) — 60% 확률로 원작 '전설의 무구' 155종 중 하나 */
    const np = DATA.NAMED_UNIQUES[slot] || [];
    if(np.length && Math.random() < 0.6) named = pick(np);
    nm = named ? named.nm : pick(DATA.UNIQUE_ITEMS[slot] || DATA.ITEM_BASES[slot]);
  } else nm = R.pfx + pick(DATA.ITEM_BASES[slot]);
  const j = DATA.JOB_MAP[G.run? G.run.job : 'warrior'];
  /* 스탯 뽑기 — 45% 직업 주력 스탯(가장 높은 기본 스탯) · 55% 나머지 3종 균등(각 ~18.3%)
     직업에 묶이지 않아 파밍의 맛은 살리되, 주스탯만 계속 비는 불운한 연속은 줄인다 */
  const wStat = ()=>{
    const ks=['str','dex','int','fai']; let main = ks[0];
    for(const k of ks) if((j.st[k]||0) > (j.st[main]||0)) main = k;
    if(Math.random() < 0.45) return main;
    return pick(ks.filter(k=>k !== main));
  };
  const st = {};
  const bs = btBase(floor);          // 장비 주스탯도 공용 성장 곡선(1.07^(F-1))을 탄다
  if(slot==='weapon'){
    const main = wStat();
    st[main] = Math.round(4.2 * bs * R.mult * rand(0.85,1.15));
    const sec = wStat(); if(sec!==main) st[sec] = Math.max(1, Math.round(st[main]*0.4));
    st.crit = r1((2 + floor*0.22) * R.mult * 0.7);
  } else if(slot==='armor'){
    st.hp = Math.round(26 * bs * R.mult * rand(0.85,1.15));
    st.def = Math.round((2 + floor*0.22) * R.mult * 0.55);
    // 방어구에도 부가 스탯 1종(근·기·지·신) — 무기 주스탯의 약 45% 수준
    st[wStat()] = Math.max(1, Math.round(1.9 * bs * R.mult * rand(0.85,1.15)));
  } else if(slot==='helm'){
    st.hp = Math.round(20 * bs * R.mult * rand(0.85,1.15));
    st.def = Math.round((1.5 + floor*0.18) * R.mult * 0.5);
    st[wStat()] = Math.max(1, Math.round(1.4 * bs * R.mult * rand(0.85,1.15)));
  } else if(slot==='gloves'){
    st[wStat()] = Math.round(2.2 * bs * R.mult * rand(0.85,1.15));
    st.crit = r1((3 + floor*0.3) * R.mult * 0.6);
    st.def = Math.round((1 + floor*0.12) * R.mult);
  } else {
    st.crit = r1((5 + floor*0.45) * R.mult * rand(0.85,1.15));
    st[wStat()] = Math.round(2.73 * bs * R.mult);
    if(Math.random()<0.55) st.hp = Math.round(11.7 * bs * R.mult);
    else st.def = Math.round((1 + floor*0.12) * R.mult);
  }
  let uniq = null, uniqs = null;
  if(isUnique){
    uniqs = rollUniqueList(2, rar);
    if(named && named.k){                       // 전설의 무구 — 대표 패시브를 첫 줄에 확정 배치
      const sd = DATA.UNIQUES.find(u=>u.k===named.k);
      if(sd){
        const sig = makeUniq(sd, rar);
        uniqs = [sig].concat(uniqs.filter(u=>u.k!==sig.k && u.k!==named.k));
        if(uniqs.length < 2){                   // 시그니처와 겹쳐 1줄이 되면 다른 고유 능력을 한 줄 더
          const used = {}; uniqs.forEach(u=>used[u.k]=1);
          const left = DATA.UNIQUES.filter(u=>!used[u.k] && !u.forbidden);
          if(left.length) uniqs.push(makeUniq(weighted(left), rar));
        }
        uniqs = uniqs.slice(0,2);
      }
    }
    uniq = uniqs[0] || null;
  } else if(rar>=2){
    const ch = rar===3? 1 : 0.5;
    if(Math.random()<ch) uniq = rollUnique(rar);
  } else {
    /* v5-7 저층 행운 드롭 — 일반(4%)·희귀(12%)에도 가끔 고유 패시브 한 줄 */
    const luckyCh = rar===1 ? 0.12 : (rar===0 ? 0.04 : 0);
    if(Math.random() < luckyCh) uniq = rollLuckyUnique(rar);
  }
  const item = {slot, rar, nm, st, uniq, uniqs};
  /* 희귀 %% 부가 옵션(stPct) — 기본이 아니라 등급이 높을수록 가끔 붙는다(일반 0 · 희귀 10 · 영웅 22 · 전설 35 · 고유 50%)
     st · uniq · uniqs 는 건드리지 않고 stPct만 따로 얻는다. 키는 wStat() 편향(근·기·지·신) 또는 hp/def */
  const pctCh = [0, 0.10, 0.22, 0.35, 0.50][rar] || 0;
  if(rar >= 1 && Math.random() < pctCh){
    const rg = [[0,0],[6,10],[10,16],[15,22],[20,30]][rar] || [6,10];
    const pk = Math.random() < 0.65 ? wStat() : pick(['hp','def']);
    item.stPct = {[pk]: rint(rg[0], rg[1])};
  }
  item.score = itemScore(item);
  return item;
}
function isRuleBreak(k){ const d = DATA.UNIQUES.find(x=>x.k===k); return !!(d && d.rb); }
function rbListOf(it){ return uniqList(it).filter(u=>isRuleBreak(u.k)); }
function rbCountOf(it){ return rbListOf(it).length; }
function rbBuildCount(){ if(!G.run) return 0; let n=0; for(const s of DATA.SLOT_ORDER) n += rbCountOf(G.run.equip[s]); return n; }
/* ═══════════ v5.13 — 장비 점수: 전 층·스탯 스케일 불변 '% 기여도' 공식 ═══════════
   구 공식은 근력 1점 = cur.str×0.85(고층 500점+)로 폭주해 방어·치명타·흡혈·고유 효과가 전부 잡템 취급을 받았다.
   새 공식은 모든 옵션을 '지금 내 스탯 대비 상대 기여도'로 환산해 100% = 1000점(BT_SCORE) 한 저울로 통일한다.
   → 1층이든 100층이든 스탯·층 스케일이 변해도 같은 옵션의 값어치가 일관되고, 주스탯 +49는 cur 600 기준 약 82점으로 절제된다. */
const BT_SCORE = 1000;          // 상대 기여 100% = 1000점 (공격·생존·치명타·고유 효과가 모두 같은 저울)
const BT_W_SURV = 1.0;          // 생존(최대 HP·방어) 가중치 — +20% HP → 약 200점
const BT_W_CRIT = 1.0;          // 치명타 가중치 — 기대 딜 증가율 그대로
const BT_W_MAIN = 1.0;          // 직업 주스탯 가중치
const BT_W_USED = 0.75;         // 장착 스킬이 실제로 쓰는 보조 스탯: 0.75~1.0 (사용 비중에 비례)
const BT_W_DEAD = 0.2;          // 전혀 안 쓰는 스탯: 0.15~0.25
const BT_STAT_FLOOR = 20;       // 1층·죽은 스탯의 극소 분모 폭주 방지 (기준 스탯은 최소 20으로 본다)
/* 장착 스킬 5칸이 실제로 쓰는 스탯 비중 — 위력×(1+0.25(Lv−1))÷(1+쿨다운) 합 */
function statSkillShare(k){
  const r = G.run; let sum = 0;
  if(r && r.skills){
    for(const s of r.skills){
      const sk = s && DATA.SKILLS[s.id]; if(!sk || !(sk.pwr > 0) || sk.st !== k) continue;
      sum += (sk.pwr||0) * (1 + 0.25*((s.lv||1) - 1)) / (1 + (sk.cd||0));
    }
  }
  return sum;
}
/* 스탯 가중치 — 직업 주스탯 1.0 · 스킬이 쓰는 보조 스탯 0.75~1.0 · 안 쓰는 스탯 0.2 (전능이면 전부 1.0) */
function statScoreWeight(k, cur){
  if(cur && cur.eq && cur.eq.omnipotence) return 1.0;
  if(k === jobMainStatKey()) return BT_W_MAIN;
  const sh = statSkillShare(k);
  if(!(sh > 0)) return BT_W_DEAD;
  const tot = statSkillShare('str') + statSkillShare('dex') + statSkillShare('int') + statSkillShare('fai');
  const frac = tot > 0 ? Math.min(1, sh / tot) : 0;
  return BT_W_USED + (1 - BT_W_USED) * frac;
}
function scoreCur(){
  if(G.run) return totalStats();
  const j = DATA.JOB_MAP[G.selJob] || DATA.JOBS[0];
  const st = j.st || {};
  return {str:st.str||12, dex:st.dex||12, int:st.int||12, fai:st.fai||12, hpMax:j.hp||150, def:j.def||6, crit:5 + (st.dex||12)*0.12};
}
/* 방어 — 실제 받는 피해 감소율(상대 개선): 1 − (100+curDef)/(100+curDef+effDef) */
function defRelGain(effDef, curDef){
  const c = Math.max(0, curDef||0), e = Math.max(0, effDef||0);
  if(e <= 0) return 0;
  return 1 - (100 + c) / (100 + c + e);
}
/* 치명타 — 기대 딜 증가율: (치명타% ÷ 100 × 0.8) ÷ (1 + curCrit ÷ 100 × 0.8) */
function critRelGain(critAdd, curCrit){
  const add = Math.max(0, critAdd||0);
  if(add <= 0) return 0;
  return (add/100 * 0.8) / (1 + Math.max(0, curCrit||0)/100 * 0.8);
}
/* 최대 HP — 상대 증가율: (평면 HP + curHpMax × HP% ÷ 100) ÷ max(curHpMax, 100) */
function hpRelGain(hpAdd, hpPct, curHpMax){
  const m = Math.max(curHpMax||150, 100);
  return ((hpAdd||0) + m * ((hpPct||0)/100)) / m;
}
/* 고유 효과 — v5.13 재정규화: 같은 1000점 만점 % 저울 (흡혈+ 15% ≈ 225 · 강한 전설 250~400 · 금기 400~600) */
function uniqScore(u){
  if(!u) return 0;
  const m = {limitBreak:330, barrier:150, pierce:130, ignoreAgony:100, firstStrike:115, unyielding:140,
    dragonFlame:120, unholyBlood:115, adversity:100, eyeForEye:110, berserk:170, transcendentHeal:125, undying:175,
    eternalDark:280, dreadnote:250, omnipotence:260, comboStrike:270, condemn:235, timeRift:260, vampire:230, immortal:240,
    trueEternalDark:600, oneShotAim:520, warpedTime:500, reapersScythe:510,
    kingsRoad:260, soulEater:250, revelation:240, keepShield:220, tempest:420, godSpeed:210, majesty:190,
    dragonGod:200, stormSlash:230, poisonMaster:190, vigorous:380, tsunami:260,
    hpBoost:400, vitality:260, overhealTrue:330, obsession:280, mirror:270, spiritBody:310,
    holyRefuge:230, juggernaut:280, burstHeal:240, bloodArmor:240, bloodFlow:300, bloodCurse:240};
  if(u.k==='lifesteal') return Math.round(150 * ((u.v||10)/10));      // 15% → 225 · 25%(고유) → 375 · 10% → 150
  if(u.k==='reflect') return Math.round(130 * ((u.v||15)/15));        // 15% → 130 · 35%(고유) → 303
  if(u.k==='barrier') return 150 * (u.v||1);                          // +1 → 150 · +2(고유) → 300
  return m[u.k]||90;
}
/* %% 부가 옵션(stPct) 기여분 — 평면 스탯과 같은 % 저울(기준 cur)로 환산: 그 스탯의 %만큼 늘어나는 상대 기여 */
function pctScoreParts(it, cur){
  const q = (it && it.stPct) || {};
  const o = {hp:0, def:0, str:0, dex:0, int:0, fai:0};
  if(q.hp) o.hp = hpRelGain(0, q.hp, cur.hpMax) * BT_SCORE * BT_W_SURV;
  if(q.def) o.def = defRelGain(Math.max(0, cur.def||0) * (q.def/100), cur.def) * BT_SCORE * BT_W_SURV;
  for(const k of ['str','dex','int','fai']) if(q[k]) o[k] = (q[k]/100) * BT_SCORE * statScoreWeight(k, cur);
  return o;
}
/* 평면 스탯 기여분 — 같은 % 저울(기준 cur) */
function flatScoreParts(it, cur){
  const s = (it && it.st) || {};
  const o = {hp:0, def:0, str:0, dex:0, int:0, fai:0, crit:0};
  if(s.hp) o.hp = hpRelGain(s.hp, 0, cur.hpMax) * BT_SCORE * BT_W_SURV;
  if(s.def) o.def = defRelGain(s.def, cur.def) * BT_SCORE * BT_W_SURV;
  for(const k of ['str','dex','int','fai']) if(s[k]) o[k] = (s[k] / Math.max(cur[k]||0, BT_STAT_FLOOR)) * BT_SCORE * statScoreWeight(k, cur);
  if(s.crit) o.crit = critRelGain(s.crit, cur.crit) * BT_SCORE * BT_W_CRIT;
  return o;
}
function itemScore(it){
  if(!it) return 0;
  const p = itemScoreParts(it);
  let sc = p.uqC; for(const k in p.w) sc += p.w[k];
  /* 소수 2자리 유지 — 고층에서 소량 업그레이드(근력 +20→+40) 비교 정밀도 확보. 화면 표시는 fmt()가 정수로 반올림 */
  return Math.round(sc * 100) / 100;
}
/* v5-11 — 장비 점수는 생성 당시(it.score)에 얼어붙은 값이 아니라 항상 지금 내 totalStats() 기준으로 실시간 계산한다 */
function liveScore(it){ return it ? itemScore(it) : 0; }
function disenchantValue(it){
  return Math.round(DATA.RARITY[it.rar].souls * 0.8 + (G.run? G.run.floor : 1) * 1.0);
}
/* ── 키워드 툴팁 헬퍼 — 짧은 키워드 배지를 누르면 설명 팝업이 뜨게 ── */
function kwKeyOf(text){
  if(!text) return null;
  let best = null;
  for(const k in DATA.KEYWORDS){ if(text.indexOf(k) >= 0 && (!best || k.length > best.length)) best = k; }
  return best;
}
function kwChip(text, key, cls){
  const k = key || kwKeyOf(text);
  if(!k || !DATA.KEYWORDS[k]) return `<span${cls? ` class="${cls}"`:''}>${text}</span>`;
  const col = DATA.KEYWORDS[k].col || '#ff9a4d';
  return `<span class="kwChip${cls? ' '+cls:''}" data-act="kwTip" data-k="${k}" style="--kwc:${col}" role="button" tabindex="0">${text}</span>`;
}
function uniqKw(u){
  if(!u) return null;
  const k = (DATA.UNIQ_KW||{})[u.k];
  if(k && DATA.KEYWORDS[k]) return k;
  const nm = String(u.nm||'').replace(/[+0-9\s]/g,'');
  for(const kk in DATA.KEYWORDS){ if(nm.indexOf(kk)>=0) return kk; }
  return null;
}
function uniqHtml(u, isU){
  if(!u) return '';
  const rb = isRuleBreak(u.k), fg = isForbidden(u.k);
  return `<div class="uniq ${u.p?'p':''}${isU?' u':''}${rb?' rb':''}${fg?' fg':''}"><b>◆ ${kwChip(u.nm, uniqKw(u), 'uniqKw')}</b>${fg?' <span class="fgBadge">금기</span>':(rb?' <span class="rbBadge">⚠ 룰 파괴</span>':'')} — ${u.desc}</div>`;
}
function uniqListHtml(it){
  const isU = it && it.rar>=4;
  return uniqList(it).map(u=>uniqHtml(u, isU)).join('');
}
/* 고유(★★★★★) 드롭 확률 — 보스(10층 단위)·재앙·정예 고층(15층+)에서만, 일반 전투에서는 절대 안 나온다 */
function uniqueDropChance(e, F){
  if(!e) return 0;
  /* v5-10 — 초반(1~20층) 고유·금기 드롭률을 살짝 죔(보스 10층 20%→14% · 20층 24%→18% · 재앙 15/10%→10/6% · 정예 15층+ 7%→5%) */
  if(e.kind==='boss'){
    if(F < 10) return 0;
    return Math.min(0.42, 0.14 + Math.floor(F/10 - 1)*0.04);   // 10층 14% · 20층 18% · 30층 22% … 최대 42%
  }
  if(e.kind==='calamity') return (F>=5? 0.10 : 0.06) + Math.min(0.06, Math.floor(F/10)*0.01);
  if(e.kind==='elite' && F >= 15) return 0.05 + Math.min(0.08, Math.floor((F-15)/10)*0.025);
  return 0;
}
function itemLinesHtml(it, cmp){
  const ks = ['hp','str','dex','int','fai','def','crit'];
  let out = '';
  for(const k of ks){
    const v = (it.st||{})[k]||0; if(!v) continue;
    const ov = cmp && cmp.st? (cmp.st[k]||0) : 0;
    const diff = Math.round((v-ov)*10)/10;
    let cls = '';
    if(cmp && diff>0) cls='up'; else if(cmp && diff<0) cls='down';
    const dv = k==='crit'? v.toFixed(1)+'%' : Math.round(v);
    const dd = k==='crit'? (diff>0?'+':'')+diff.toFixed(1)+'%' : (diff>0?'+':'')+Math.round(diff);
    out += `<li class="${cls}"><span>${STAT_NM[k]}</span><b>${dv}${cmp && diff!==0? ` (${dd})`:''}</b></li>`;
  }
  /* 희귀 %% 부가 옵션(stPct) — 금빛 한 줄, 비교 시 차이 병기 */
  const q = it.stPct||{}; const cq = (cmp && cmp.stPct) || {};
  for(const k of ['hp','str','dex','int','fai','def']){
    const v = q[k]||0; if(!v) continue;
    const diff = v - (cq[k]||0);
    const cls = cmp ? (diff > 0 ? 'up' : (diff < 0 ? 'down' : '')) : '';
    const dd = diff > 0 ? `+${diff}%` : (diff < 0 ? `−${Math.abs(diff)}%` : '±0%');
    out += `<li class="pct ${cls}"><span>${STAT_NM[k]} %</span><b>+${v}%${cmp? ` (${dd})`:''}</b></li>`;
  }
  /* 금기(forbidden) 고유 능력 — 진홍·황금 배지로 한 줄 강조 */
  const fgu = uniqList(it).filter(u=>isForbidden(u.k));
  if(fgu.length) out += `<li class="fgLine"><span><span class="fgBadge">금기</span></span><b>${fgu.map(u=>u.nm).join(' · ')}</b></li>`;
  return out || '<li><span>옵션 없음</span><span>—</span></li>';
}

/* ─────────── 마물/방 생성 ─────────── */
function applyTrait(traits, t){
  if(t.k==='agony') traits.agony = 1;
  else if(t.k==='reflect') traits.reflect = t.v;
  else if(t.k==='barrier') traits.barrier = t.v;
  else if(t.k==='evade') traits.evade = t.v;
  else if(t.k==='regen') traits.regen = t.v;
  else if(t.k==='tough') traits.tough = t.v;
}
function genEnemy(F, kind){
  let eligible = DATA.MONSTERS.filter(m=>m.min <= F);
  const near = eligible.filter(m=>m.min > F-25);
  if(near.length) eligible = near;
  const base = weighted(eligible);
  const s = btScale(F) * btFloorMul(F) * btV512Mul(F);      // v5-7 — 21~100+층 적 HP·ATK 상향 · v5-12 — 5부위 확장 상쇄(×1.25~1.38)
  const traits = {};
  let nm = base.nm; const trNames = [];
  let hpM = 1, atkM = 1, defM = 1, defAdd = 0, rarBonus = 0;
  if(kind==='elite'){
    nm = pick(DATA.ELITE_PREFIX)+' '+base.nm;
    const t = pick(DATA.ELITE_TRAITS); applyTrait(traits, t); trNames.push(t.nm);
    hpM = 1.7; atkM = 1.22; defM = 1.2; defAdd = 6; rarBonus = 1;
  } else if(kind==='calamity'){
    nm = '재앙 · '+base.nm;
    const ts = pickN(DATA.ELITE_TRAITS, 2); ts.forEach(t=>{ applyTrait(traits, t); trNames.push(t.nm); });
    hpM = 2.4; atkM = 1.5; defM = 1.35; defAdd = 11; rarBonus = 3;
  }
  const hp = Math.round(base.hp * 1.45 * s * hpM * (1 + (traits.tough||0)));
  const atk = Math.round(base.atk * 0.78 * s * atkM);
  const def = Math.round((base.def * 0.5 + 10 + F * 0.35) * defM + defAdd);
  const evade = (base.evade||0) + (traits.evade||0);
  const xp = Math.round(13 * Math.pow(F, 1.25) * ({battle:1, elite:2.2, calamity:4}[kind]||1));
  /* Batch 3 — 영혼석 경제 조정: 잡몹/정예/재앙 획득을 30% 안팎 줄이고 보스 보상은 그대로 둔다 */
  const soulTight = {battle:0.65, elite:0.8, calamity:0.9}[kind] || 1;
  const souls = Math.round((4 + F*1.4) * ({battle:1, elite:2.2, calamity:4}[kind]||1) * soulTight);
  return {
    id: base.id, nm, art: base.art, tint: base.tint||null,
    hp, hpMax: hp, atk, def, evade,
    agony: Math.max(base.agony||0, traits.agony? .3 : 0),
    reflect: (traits.reflect||0)/100, barrier: traits.barrier||0, regen: traits.regen||0,
    moves: base.moves.map(m=>Object.assign({}, m)),
    kind, xp, souls, rarBonus, trNames
  };
}
function genBoss(F){
  let b = DATA.BOSSES.find(x=>x.at===F);
  if(!b){
    const lower = DATA.BOSSES.filter(x=>x.at<=F).sort((a,b)=>b.at-a.at)[0];
    const mul = btScale(F) / btScale(lower.at);      // 공용 성장 곡선 그대로 (100층 이후도 매끄럽게)
    b = Object.assign({}, lower, {
      nm: F>100? ('환영의 '+lower.nm) : ('강화된 '+lower.nm),
      hp: Math.round(lower.hp * mul), atk: Math.round(lower.atk * mul), def: Math.round(32 + F * 0.62),
      title: `제${F}층의 지배자`
    });
  }
  const fm = btFloorMul(F) * btV512Mul(F);           // v5-7 — 21~100+층 보스 HP·ATK 상향 · v5-12 — 5부위 확장 상쇄(×1.25~1.38)
  const bhp = Math.round(b.hp * fm), batk = Math.round(b.atk * fm);
  return {
    id: b.id, nm: b.nm, title: b.title, art: b.art, tint: b.tint||null, hp: bhp, hpMax: bhp, atk: batk, def: b.def,
    evade: b.evade||0, barrier: b.barrier||0, reflect: b.reflect||0, agony: b.agony||0.35,
    kind: 'boss', moves: b.moves.map(m=>Object.assign({}, m)),
    xp: Math.round(13 * Math.pow(F, 1.25) * 5.5),
    souls: Math.round((4 + F*1.4) * 8), rarBonus: 3, trNames: []
  };
}
function makeCorpseEnemy(room){
  const c = room.corpse; const F = room.floor||G.run.floor;
  const lv = Math.max(1, c.lv||1);
  const lvc = Math.min(lv, F + 3);
  const ratio = btScale(F) / btBase(lvc);                  // 시체 주인 레벨 성장분을 현재 층 곡선으로 환산
  const gsum = BT_LVL_K * (btBase(lvc) - 1);
  const vm = btV512Mul(F);                                 // v5-12 — 떠돌이 시체도 같은 조임 배율(HP·ATK)
  const hp = Math.round((150 + 24 * gsum) * ratio * 0.55 * vm);
  const atk = Math.round((12 + 2.4 * gsum) * 0.78 * ratio * 0.5 * vm);
  const artMap = {warrior:'armor', mage:'lich', priest:'wraith', hunter:'ghoul', dragoon:'armor', saintess:'wraith'};
  return {
    nm: (c.nm||'떠돌이')+'의 시체', art: artMap[c.job]||'skeleton', tint: null,
    hp, hpMax: hp, atk, def: Math.round(32 + F * 0.62), evade: 5, agony: 0.3, reflect: 0, barrier: 0, regen: 0,
    moves: [{nm:'망자의 일격', pwr:110},{nm:'원한의 베기', pwr:135, fx:{bleed:2}}],
    kind: 'corpse', corpseItem: c.item,
    xp: Math.round(13 * Math.pow(F, 1.25) * 2.4),
    souls: Math.round((4 + F*1.4) * 2.4), rarBonus: 3, trNames: ['시체']
  };
}
/* ── 원작 베리드본즈 1식 복합 방 태그 — 메인 유형 + 환경 효과를 랜덤 0~2개(중복 없음) ── */
const ENV_TAG_POOL = [
  {k:'dark', w:3}, {k:'flood', w:3}, {k:'seal', w:3}, {k:'flame', w:3}, {k:'torch', w:3},
  {k:'ward', w:3}, {k:'tail', w:3}, {k:'trace', w:3}, {k:'secret', w:1.1},
];
function rollEnvTags(n){
  const out = []; let pool = ENV_TAG_POOL.slice();
  for(let i=0;i<n;i++){
    if(!pool.length) break;
    const k = weighted(pool).k; out.push(k);
    pool = pool.filter(x=>x.k!==k);
  }
  return out;
}
/* 방 카드 태그 수 — 1개 25% · 2개 55% · 3개 20% (전투 방) */
function rollEnvCount(){
  const r = Math.random();
  return r < 0.25? 0 : (r < 0.80? 1 : 2);
}
/* v5-10 — 재앙 방 희소화: 가중치 4 → 1.2 (방 하나당 약 4% → 약 1.2%), 3층 미만은 등장하지 않는다.
   한 쌍(2택)에 최대 1개, 한 화면(현재 1쌍 + 미리보기 2쌍 = 6방)에 최대 1개로 제한한다. */
const CALAMITY_W = 1.2;
function isCalamityRoom(r){ return !!(r && r.tags && r.tags.includes('calamity')); }
function genRoom(F, opts){
  opts = opts || {};
  const hasCorpse = P.corpses.length > 0;
  const calW = (opts.noCal || F < 3)? 0 : CALAMITY_W;
  const table = [
    {type:'battle', w:40},
    {type:'elite', w:11},
    {type:'calamity', w: calW},
    {type:'treasure', w:9},
    {type:'bonfire', w:9},
    {type:'altar', w:7},
    {type:'corpse', w: hasCorpse? 7 : 0},
    {type:'dice', w:14},
  ];
  const type = weighted(table).type;
  if(type==='battle' || type==='elite' || type==='calamity'){
    const tags = ['maul'];
    if(type==='elite') tags.push('tomb');
    if(type==='calamity'){ tags.push('tomb','calamity'); }
    for(const m of rollEnvTags(rollEnvCount())) tags.push(m);
    return {type:'battle', kind:type, tags, enemy: genEnemy(F, type), floor:F};
  }
  if(type==='treasure') return {type:'treasure', tags:['treasure'], floor:F};
  if(type==='bonfire') return {type:'bonfire', tags:['bonfire'], floor:F};
  if(type==='altar') return {type:'altar', tags:['altar'], floor:F};
  if(type==='dice'){ const ev = pick(DATA.DICE_EVENTS); return {type:'dice', tags:['dice'], floor:F, dice: ev}; }
  if(type==='corpse'){
    const c = P.corpses[rint(0, P.corpses.length-1)];
    return {type:'corpse', tags:['corpse'], floor:F, corpse: c};
  }
  return {type:'battle', kind:'battle', tags:['maul'], enemy: genEnemy(F,'battle'), floor:F};
}
function genPair(F, opts){
  opts = opts || {};
  if(F % 10 === 0){
    /* 보스방에도 환경 태그가 1~2개 붙는다 (원작: 보스+결계 / 보스+비밀통로 / 보스+수몰 …) */
    const bEnv = rollEnvTags(Math.random()<0.55? 1 : 2);
    const boss = {type:'boss', tags:['boss'].concat(bEnv), floor:F, enemy: genBoss(F)};
    const rest = {type:'rest', tags:['rest'], floor:F};
    return Math.random()<0.5? [boss, rest] : [rest, boss];
  }
  /* v5-10 — 같은 선택지 쌍에 재앙이 둘 겹치지 않게: 앞 방이 재앙이면 뒤 방은 재앙 금지 */
  const a = genRoom(F, opts);
  const b = genRoom(F, (opts.noCal || isCalamityRoom(a))? {noCal:true} : null);
  /* v5-10 — 보상 방 배지(베리드본즈2식): 일반 마물 방의 절반가량에 확정 보상 배지를 붙이고,
     한 쌍(좌/우 선택지)에서는 서로 다른 배지가 뜨게 해 '지금 필요한 파밍 방'을 고르게 한다 */
  let firstRew = null;
  for(const rm of [a, b]){
    if(rm.type==='battle' && rm.kind==='battle' && Math.random() < REWARD_ROOM_CHANCE){
      rm.reward = rollRoomReward(firstRew);
      if(!firstRew) firstRew = rm.reward;
    }
  }
  return [a, b];
}
/* v5-10 — 보상 방 배지 확률/배분: 일반 전투 방 50% · 장비 35 / 스킬 30 / 룬 20 / 계약 15 */
const REWARD_ROOM_CHANCE = 0.50;
const REWARD_POOL = [{k:'gear', w:35}, {k:'skill', w:30}, {k:'rune', w:20}, {k:'contract', w:15}];
function rollRoomReward(avoid){
  const pool = REWARD_POOL.filter(x=>x.k!==avoid);
  return weighted(pool).k;
}
/* v5-10 — 화면에 보이는 3쌍(현재 1쌍 + 미리보기 2쌍 = 6방)에 재앙은 최대 1개만 */
function genPreviewPairs(F, hasCal){
  const l = genPair(F, hasCal? {noCal:true} : null);
  const lCal = hasCal || l.some(isCalamityRoom);
  const r = genPair(F, lCal? {noCal:true} : null);
  return {l, r};
}

/* ─────────── 런 생명주기 ─────────── */
function saveRun(){
  if(!G.run || !G.tree){ SLOTS[G.slot] = null; saveSlots(); return; }
  SLOTS[G.slot] = {run: G.run, tree: G.tree};
  saveSlots();
}
/* 슬롯 카드용 최대 HP — 활성 런이 아니어도 현재 실험실 보정으로 계산한다 */
function runHpMax(run){
  if(!run) return 1;
  let hp = (run.base && run.base.hp) || run.hp || 1;
  let pct = 0;
  for(const slot of DATA.SLOT_ORDER){
    const it = run.equip && run.equip[slot]; if(!it) continue;
    if(it.st && it.st.hp) hp += it.st.hp||0;
    if(it.stPct && it.stPct.hp) pct += it.stPct.hp;
  }
  const eq = equipUniqOf(run);
  const hpDbl = eq.hpBoost ? 2 : 1;
  if(pct) hp *= 1 + (pct * hpDbl)/100;
  const lab = labBonus();
  const vitPct = eq.vitality ? Math.min(8, Math.max(0, run.vitalityStacks||0)) * 0.25 : 0;
  hp = Math.round(hp * (1 + (lab.hpPct||0)*hpDbl + contractHpPct(run && run.contract)*hpDbl + vitPct + (eq.bloodArmor?0.10:0)));
  let cap = capTier(lab.limitBreak || eq.limitBreak, run.floor, run.lv).cap;
  if(eq.hpBoost) cap = Math.max(cap, 10000000);
  hp = Math.max(1, Math.min(hp, cap));
  return eq.spiritBody ? 1 : hp;
}
function equipUniqOf(run){
  const u = {limitBreak:false, hpBoost:false, vitality:false, spiritBody:false, bloodArmor:false, overhealTrue:false};
  if(!run) return u;
  if(run.equip) for(const slot of DATA.SLOT_ORDER){
    const it = run.equip[slot]; if(!it) continue;
    for(const q of uniqList(it)){
      if(q.k==='limitBreak') u.limitBreak = true;
      else if(q.k==='hpBoost') u.hpBoost = true;
      else if(q.k==='vitality') u.vitality = true;
      else if(q.k==='spiritBody') u.spiritBody = true;
      else if(q.k==='bloodArmor') u.bloodArmor = true;
      else if(q.k==='overhealTrue') u.overhealTrue = true;
    }
  }
  if(Array.isArray(run.absorbed)) for(const q of run.absorbed){
    if(!q) continue;
    if(q.k==='limitBreak') u.limitBreak = true;
    else if(q.k==='hpBoost') u.hpBoost = true;
    else if(q.k==='vitality') u.vitality = true;
    else if(q.k==='spiritBody') u.spiritBody = true;
    else if(q.k==='bloodArmor') u.bloodArmor = true;
    else if(q.k==='overhealTrue') u.overhealTrue = true;
  }
  return u;
}
/* 옛 저장 슬롯 호환 — v5-5에서 추가된 run 필드(absorbed · savedShield)가 없으면 채워 넣는다 */
function normalizeRun(run){
  if(!run) return run;
  /* v5-7 — 옛 3슬롯({weapon,armor,acc}) 저장도 5슬롯으로 매끄럽게 이관 (helm·gloves = null) */
  if(!run.equip || typeof run.equip !== 'object') run.equip = {};
  for(const slot of DATA.SLOT_ORDER){ if(run.equip[slot] === undefined) run.equip[slot] = null; }
  if(!Array.isArray(run.absorbed)) run.absorbed = [];
  if(typeof run.savedShield !== 'number' || !isFinite(run.savedShield)) run.savedShield = 0;
  if(run.savedShield < 0) run.savedShield = 0;
  if(typeof run.vitalityStacks !== 'number' || !isFinite(run.vitalityStacks) || run.vitalityStacks < 0) run.vitalityStacks = 0;
  if(typeof run.bloodFlowStacks !== 'number' || !isFinite(run.bloodFlowStacks) || run.bloodFlowStacks < 0) run.bloodFlowStacks = 0;
  return run;
}
/* 새 등반 생성 — reg가 있으면 해당 지역 시작 층/레벨 + 희귀 3종 기본 장비로 재파밍 시작 */
function buildRun(job, reg){
  const names = ['기셀라','모르간','카시우스','엘렌','바르가','세라핀','드레이크','노엘','아셰','린델','이졸데','그레이스'];
  const F0 = reg? reg.from : 1;
  const gr = job.gr;
  const r = {
    job: job.id, nm: pick(names), lv:1, xp:0,
    base: {hp:job.hp, def:job.def, str:job.st.str, dex:job.st.dex, int:job.st.int, fai:job.st.fai},
    hp: job.hp,
    skills: job.skills.map(id=>({id, lv:1, cd:0})),
    equip: {weapon:null, helm:null, armor:null, gloves:null, acc:null},
    contract: startCrChosen('contract'), rune: startCrChosen('rune'), critBonus: 0, marks: [],
    absorbed: [], savedShield: 0, vitalityStacks: 0, bloodFlowStacks: 0,
    floor: F0, kills: 0, souls: 0,
  };
  if(reg){
    const n = Math.max(0, (reg.startLv||1) - 1);
    for(let i=0; i<n; i++){
      r.lv++;
      applyLevelGain(r, r.lv);
    }
  }
  G.run = r;
  if(reg){
    /* 재파밍 기본 장비 — 해당 지역 시작 층의 희귀(★★☆☆☆) 3종 */
    const grar = (reg.gearRar==null)? 2 : reg.gearRar;
    for(const slot of DATA.SLOT_ORDER) r.equip[slot] = genItem(F0, {slot, rarity:grar});
  }
  const p0 = genPair(F0);
  G.tree = { cur:null, pair: p0, pv: genPreviewPairs(F0+1, p0.some(isCalamityRoom)), side:null, boss:null };
  P.stats.runs++; saveStats();
  G.queue = []; G.battle = null; G.loot = null; G.skPick = null; G.event = null; G.bonfireSub = null; G.dice = null;
  G.auto = true; G.autoPaused = false; G.autoHold = false; G.autoStopNoted = -1;   // 새 등반은 "전투만 자동" ON으로 시작
  job.skills.forEach(id=>markSeen('skill', id));
  markSeen('region', DATA.regionOf(F0).id);
  if(r.contract) markSeen('cr', 'c:'+r.contract);
  if(r.rune) markSeen('cr', 'r:'+r.rune);
  const st = totalStats(); r.hp = st.hpMax;
  saveRun();
}
function startRun(){
  const job = DATA.JOB_MAP[G.selJob]; if(!job) return;
  if(!isJobUnlocked(job.id)){ toast('잠긴 직업이다 — 실험실/영혼석으로 해금'); return; }
  buildRun(job, null);
  G.scr = 'room';
  SFX.step();
  render();
  checkAutoRoom();
}
/* 지역 재파밍 입장 — 해금된 지역이면 어느 곳이든 그 시작 층부터 새 등반 */
function startRegionRun(regId){
  const reg = DATA.REGION_MAP[regId]; if(!reg || !regionUnlocked(regId)) return;
  const job = DATA.JOB_MAP[G.selJob]; if(!job) return;
  if(!isJobUnlocked(job.id)){ toast('잠긴 직업이다 — 실험실/영혼석으로 해금'); return; }
  let slot = -1;
  for(let i=0;i<SLOT_N;i++){ if(!SLOTS[i] || !SLOTS[i].run){ slot = i; break; } }
  if(slot < 0) slot = G.slot;
  const doIt = ()=>{
    clearAutoTimer(); hideSheet();
    G.slot = slot; G.abandonArm = false; G.subBack = null;
    buildRun(job, reg);
    G.scr = 'room';
    SFX.step();
    toast(`${reg.nm} ${reg.from}층 — ${job.nm} Lv.${G.run.lv} 재파밍 시작`);
    render(); checkAutoRoom();
  };
  const curHere = (slot === G.slot && G.run && G.tree);
  const saved = SLOTS[slot] && SLOTS[slot].run;
  if(curHere || saved){
    const oldRun = curHere? G.run : saved;
    const oldJob = DATA.JOB_MAP[oldRun.job];
    openConfirm({ title: `${slot+1}번 슬롯 — ${reg.nm} 재파밍`,
      msg: `이 슬롯의 ${oldJob? oldJob.nm : ''} Lv.${oldRun.lv} · ${oldRun.floor}층 등반을 버리고 ${reg.nm} ${reg.from}층부터 새로 시작할까요?`,
      sub: '다른 슬롯과 영혼석 · 실험실 · 계약 · 룬 · 해금은 그대로다',
      yes: '새로 시작', no: '취소', danger: true, onYes: doIt });
    return;
  }
  doIt();
}
function levelUp(){
  const r = G.run;
  r.lv++;
  applyLevelGain(r, r.lv);
  const st = totalStats();
  r.hp = Math.min(st.hpMax, r.hp + Math.round(st.hpMax*0.25));
  SFX.levelup();
}
function advanceFloor(){
  const t = G.tree, r = G.run;
  const cur = t.cur;
  if(cur && cur.type==='rest'){ // 보스 앞 휴식 — 층은 그대로, 보스만 남는다
    const boss = t.boss || (t.pair||[]).find(x=>x.type==='boss');
    if(boss){ t.boss = boss; t.pair = [boss]; t.pv = null; saveRun(); return; }
  }
  r.floor++;
  const F = r.floor;
  const reg = DATA.regionOf(F);
  if(!r._regSeen || r._regSeen !== reg.id){ r._regSeen = reg.id; markSeen('region', reg.id); }
  if(t.pv && t.side){
    t.pair = t.pv[t.side];
  } else {
    t.pair = genPair(F);
  }
  const bossRoom = (t.pair||[]).find(x=>x.type==='boss');
  if(bossRoom){ t.boss = bossRoom; t.pv = null; }
  else { t.boss = null; t.pv = genPreviewPairs(F+1, (t.pair||[]).some(isCalamityRoom)); }
  saveRun();
}
function runQueue(){
  if(G.queue && G.queue.length){ const f = G.queue.shift(); f(); return; }
  finishRoom();
}
function finishRoom(){
  if(!G.run || !G.tree) return;
  G.battle = null;
  const st = totalStats();
  /* v5.18 — 초월 치유(진) 보유 시 방 종료에도 오버힐 HP(최대 HP ×2.5)를 유지한다 */
  G.run.hp = Math.max(1, Math.min(G.run.hp, runHpCeil(st)));
  advanceFloor();
  G.autoPaused = false;
  G.scr = 'room';
  render();
  checkAutoRoom();
}
function continueEvent(){
  clearTimeout(G.autoTimer);
  if(G.scr!=='event' || !G.event) return;
  const ev = G.event; G.event = null;
  if(ev.next) ev.next();
}
function scheduleEventAuto(){
  // 이벤트(승리·휴식·제단 결과 등) 요약은 "방 자동 이동"을 켰을 때만 자동으로 넘긴다
  if(canAuto() && autoFlow()) scheduleAutoChoice(()=>continueEvent());
}
/* ─────────── 비밀통로 — 밟으면 층 점프(+2~+3층) 또는 숨은 보물방 ─────────── */
function secretPassage(room){
  const r = G.run;
  if(typeof SFX.secret === 'function') SFX.secret(); else SFX.coin();
  if(Math.random() < 0.56){
    const jump = rint(2,3);
    const from = r.floor;
    banner('비밀통로', 'gold', 0.8);
    G.event = {kind:'secret', title:'비밀통로', lines:[
      ['비밀통로', '벽 틈으로 좁은 계단이 이어진다'],
      ['층 점프', `${from}층 → ${from+jump}층 (+${jump})`],
      ['계속', '발밑에서 찬 바람이 분다'],
    ], next: ()=>doSecretJump(jump)};
  } else {
    const F = r.floor;
    const rar = rollRarity(F, 2);
    const item = genItem(F, {rarity: rar});
    const sGain = Math.round((26 + F*3.4) * soulGainMul());
    r.souls += sGain; P.souls += sGain; saveSouls(); SFX.coin();
    banner('숨은 보물방', 'gold', 0.8);
    G.queue = [()=> showLoot(item, 'treasure')];
    if(Math.random()<0.25) G.queue.push(()=> showSkillPick('treasure'));
    G.event = {kind:'secret', title:'비밀통로', lines:[
      ['비밀통로', '숨겨진 보물방을 찾았다'],
      ['영혼석', `+${sGain} ◆`],
      ['계속', '궤짝을 연다'],
    ], next: runQueue};
  }
  G.scr = 'event'; render(); scheduleEventAuto();
}
function doSecretJump(jump){
  const r = G.run, t = G.tree; if(!r || !t) return;
  r.floor += jump;
  const F = r.floor;
  const reg = DATA.regionOf(F);
  if(!r._regSeen || r._regSeen !== reg.id){ r._regSeen = reg.id; markSeen('region', reg.id); }
  t.cur = null; t.side = null;
  t.pair = genPair(F);
  const bossRoom = (t.pair||[]).find(x=>x.type==='boss');
  if(bossRoom){ t.boss = bossRoom; t.pv = null; }
  else { t.boss = null; t.pv = genPreviewPairs(F+1, (t.pair||[]).some(isCalamityRoom)); }
  saveRun();
  G.battle = null; G.autoPaused = false;
  G.scr = 'room'; render(); checkAutoRoom();
}
function enterRoom(room){
  const r = G.run;
  SFX.step();
  if(room.tags && room.tags.includes('secret')){ secretPassage(room); return; }
  if(room.type==='battle' || room.type==='boss'){
    startBattle(room, room.enemy); return;
  }
  if(room.type==='rest'){
    const st = totalStats(); const before = r.hp;
    const amt = Math.round(st.hpMax*0.35);
    r.hp = Math.min(st.hpMax, r.hp + amt); SFX.heal();
    G.event = {kind:'rest', title:'휴식', lines:[['숨 고르기', `+${fmt(r.hp-before)} HP`], ['남은 숨', `${fmt(r.hp)} / ${fmt(st.hpMax)}`], ['다음', '문 너머에서 무언가 숨을 쉰다']], next: runQueue};
    G.scr = 'event'; render(); scheduleEventAuto(); return;
  }
  if(room.type==='bonfire'){ G.scr='bonfire'; G.bonfireSub=null; render(); if(canAuto() && autoFlow()) scheduleAutoChoice(autoBonfire); return; }
  if(room.type==='altar'){ G.scr='altar'; render(); if(canAuto() && autoFlow()) scheduleAutoChoice(()=>ACT.altarPick({o:'0'})); return; }
  if(room.type==='corpse'){ G.scr='corpse'; render(); if(canAuto() && autoFlow()) scheduleAutoChoice(()=>ACT.corpseTake()); return; }
  if(room.type==='dice'){
    const ev = room.dice || pick(DATA.DICE_EVENTS);
    G.dice = {evId: ev.id, phase:'choose', choice:null, roll:null, result:null, queue:[]};
    G.scr = 'dice'; render();
    if(canAuto() && autoFlow()) scheduleAutoChoice(()=>ACT.diceChoice({o:'1'}));
    return;
  }
  if(room.type==='treasure'){
    const rar = rollRarity(r.floor, 1);
    const item = genItem(r.floor, {rarity: rar});
    const sGain = Math.round((11 + r.floor*2.2) * soulGainMul());
    r.souls += sGain; P.souls += sGain; saveSouls(); SFX.coin();
    G.queue = [()=> showLoot(item, 'treasure')];
    if(Math.random()<0.20) G.queue.push(()=> showSkillPick('treasure'));
    if(Math.random()<0.14) G.queue.push(()=> dropContractOrRune('treasure'));
    G.scr='event';
    G.event = {kind:'treasure', title:'보물', lines:[['영혼석', '+'+sGain+' ◆'], ['궤짝', '안에서 장비가 나왔다'], ['계속', '유물을 확인한다']], next: runQueue};
    render(); scheduleEventAuto(); return;
  }
}

/* ─────────── 전투 ─────────── */
/* ── 위협 경고 — 붉은 배너 + 찰나의 경직 ── */
function dangerBeat(label, logText, ms){
  banner(label, 'red warn', 0.8);
  const stage = document.getElementById('stage');
  if(stage){ stage.classList.remove('freezeBeat'); void stage.offsetWidth; stage.classList.add('freezeBeat'); setTimeout(()=>stage.classList.remove('freezeBeat'), Math.max(140, 380/G.spd)); }
  const vig = document.getElementById('dangerVig');
  if(vig){ vig.classList.remove('warn'); void vig.offsetWidth; vig.classList.add('warn'); setTimeout(()=>vig.classList.remove('warn'), Math.max(160, 520/G.spd)); }
  if(logText) blog(logText, 'warn');
  return ms || 200;
}
function enemyWarnings(e, b){
  const w = [];
  const moves = e.moves || [];
  const hasPetrify = moves.some(m=>m.fx && m.fx.petrify);
  const heavy = moves.find(m=>(m.pwr||0) >= 200);
  const nmShown = (b && b.dark) ? '???' : e.nm;   // v5.18 — 어둠 방에서는 보스 이름을 숨긴다
  if(e.kind==='calamity') w.push(['재 앙', `재앙 — ${nmShown}. 여기서 끝내라. 한 수만 삐끗해도 뼈도 못 남긴다.`]);
  if(heavy) w.push(['치명 강타', (b && b.dark) ? '치명 강타 — 정체를 감춘 일격이 온다. 정통으로 맞으면 그대로 끝이다.' : `치명 강타 — <b>${heavy.nm}</b>. 정통으로 맞으면 그대로 끝이다.`]);
  if(e.agony>0 && !b.ignoreAgony) w.push(['단말마', '단말마 — 숨이 끊기는 순간 폭발한다. 방벽을 남겨라.']);
  if(e.reflect>0) w.push(['반사', '반사 — 베인 만큼 그대로 되돌아온다.']);
  if(hasPetrify) w.push(['석화', '석화 — 시선을 마주치지 마라. 세 번 닿으면 굳는다.']);
  if(e.kind==='boss') w.push(['지배자', `${e.title||'층계의 지배자'} — ${nmShown}. 문이 닫혔다.`]);
  return w;
}
function startBattle(room, enemyDef){
  const r = G.run, F = r.floor;
  let st = totalStats();
  let tags = (room.tags||['maul']).slice();
  if(enemyDef.kind==='corpse' && !tags.includes('maul')) tags.unshift('maul');
  const mods = {};
  for(const t of tags) mods[t] = true;
  const isBossFight = !!(mods.boss || enemyDef.kind==='boss' || room.type==='boss');
  // 보스 전투도 자동 — 메뉴의 '보스에서 멈춤'을 직접 켰을 때만 일시정지(기본 꺼짐)
  if(isBossFight && P.autoCfg.stopBoss && G.auto){ G.autoPaused = true; clearAutoTimer(); }
  const e = Object.assign({}, enemyDef);
  e.moves = (enemyDef.moves||[{nm:'공격', pwr:100}]).map(m=>Object.assign({}, m));
  e.status = {poison:0, bleed:0, petrify:0, stun:0, defDown:0, defDownT:0, atkDown:0, atkDownT:0};
  e.buffAtk = 0; e.buffAtkT = 0;
  e.shield = e.shield||0;
  e.barrier = e.barrier||0;
  e.moveCd = e.moves.map(()=>0);
  e.evade = e.evade||0;
  let wardN = 0;
  const kr = !!st.eq.kingsRoad;          // 왕의 길 — 모든 방의 효과(페널티) 무효화
  if(mods.ward && !kr){ wardN = rint(1,2); e.barrier = (e.barrier||0) + wardN; }   // 결계 — 적 방벽 +1~2
  const cb = st.cb || contractBonus(), rb = st.rb || runeBonus();
  const jt = jobTraitOf(r.job) || {};             // v5.16 — 직업 특성
  const lab = st.lab || labBonus();               // v5.16 — 실험실 부품 20종
  /* v5-7 생명력 — 전투 시작 시 방벽이 있으면 1개를 태워 최대 HP +25% (최대 8중첩) */
  let baseBarrier = (st.eq.barrier||0) + (lab.barrier||0) + (cb.barrier||0) + (st.eq.dreadnote?1:0) + (rb.barrier||0);
  if(jt.k==='aegis') baseBarrier += 2;            // 발키리 — 천상의 방패: 전투 시작 방벽 +2
  let vitGained = false;
  if(st.eq.vitality && baseBarrier > 0){
    r.vitalityStacks = Math.min(8, (r.vitalityStacks||0) + 1);
    baseBarrier -= 1; vitGained = true;
    st = totalStats();                       // 새 중첩(+25%) 반영해 HP 재계산
  }
  if(st.eq.spiritBody) baseBarrier += 1;     // 영체(정신체) — 방벽 +1
  r.hp = Math.min(r.hp, runHpCeil(st));
  if(r.hp <= 0) r.hp = st.hpMax;
  /* 보호막 유지 — 지난 전투가 끝날 때 남긴 보호막을 그대로 들고 시작한다 */
  const carryShield = st.eq.keepShield ? Math.max(0, Math.round(r.savedShield||0)) : 0;
  if(!st.eq.keepShield) r.savedShield = 0;
  const b = {
    room, tags, mods, e,
    stats: st, hpMax: st.hpMax, hp: r.hp,
    shield: carryShield, barrier: baseBarrier,
    status: {poison:0, bleed:0, petrify:0, stun:0},
    buffs: {atkUp:0, atkUpT:0, reflect:0, reflectT:0, evade:0, evadeT:0, critAdd:0, critAddT:0, trackT:0, atkDown:0, atkDownT:0, defDown:0, defDownT:0},
    turn: 1, phase: 'player', busy: false, freeLeft: 2, over: false, deadHandled: false,
    limitBreak: !!(st.lab.limitBreak || st.eq.limitBreak),
    ignoreAgony: !!(st.eq.ignoreAgony || cb.ignoreAgony),
    pierce: !!st.eq.pierce,
    lifesteal: (st.eq.lifesteal||0) + (st.lab.lifesteal||0) + (cb.lifesteal||0) + (rb.lifesteal||0) + (st.eq.vampire?0.30:0),
    reflectBase: (st.eq.reflect||0) + (st.lab.reflect||0),
    dmgRed: (st.lab.dmgRed||0) + (cb.dmgRed||0) + (rb.dmgRed||0),
    unyielding: (st.eq.unyielding? 1 : 0) + (cb.unyielding||0),
    dragonFlame: st.eq.dragonFlame||0,
    unholyBlood: !!(st.eq.unholyBlood || cb.unholyBlood),
    adversity: st.eq.adversity||0,
    eyeForEye: st.eq.eyeForEye||0,
    berserk: !!st.eq.berserk,
    transcendentHeal: !!st.eq.transcendentHeal,
    undying: st.eq.undying||0,
    /* Batch 3 — 계약·룬 전투 보정 */
    contract: G.run.contract||null, rune: G.run.rune||null,
    dmgUp: (cb.dmgUp||0) + (rb.dmgUp||0) + (st.eq.eternalDark?0.2:0), dmgTaken: cb.dmgTaken||0,
    defIgnore: rb.defIgnore||0, cdCut: (rb.cdCut||0) + (cb.cdCut||0) + (st.eq.timeRift?1:0),
    /* v5-4 신규 계약·룬 전투 보정 */
    poisonOnHit: (cb.poisonOnHit||0) + (rb.poisonOnHit||0), bleedOnHit: (cb.bleedOnHit||0) + (rb.bleedOnHit||0),
    lowHpDmgUp: rb.lowHpDmgUp||0, execDmgUp: rb.execDmgUp||0, counter: Math.round((rb.counter||0)*100),
    /* 룰 파괴 옵션 */
    eternalDark: !!st.eq.eternalDark, dreadnote: !!st.eq.dreadnote, omnipotence: !!st.eq.omnipotence,
    comboStrike: (st.eq.comboStrike||0) + Math.round(((cb.combo||0) + (rb.combo||0))*100), condemn: !!st.eq.condemn, timeRift: !!st.eq.timeRift,
    vampire: !!st.eq.vampire, immortal: st.eq.immortal||0, immortalRageT: 0,
    /* v5-5 금기 4종 + 원작 '전설의 무구' 12종 */
    trueEternalDark: !!st.eq.trueEternalDark, oneShotAim: !!st.eq.oneShotAim, warpedTime: !!st.eq.warpedTime, reapersScythe: !!st.eq.reapersScythe,
    kingsRoad: kr, soulEater: !!st.eq.soulEater, revelation: !!st.eq.revelation, keepShield: !!st.eq.keepShield,
    tempest: !!st.eq.tempest, godSpeed: !!st.eq.godSpeed, majesty: !!st.eq.majesty, dragonGod: !!st.eq.dragonGod,
    stormSlash: !!st.eq.stormSlash, poisonMaster: !!st.eq.poisonMaster, vigorous: !!st.eq.vigorous, tsunami: !!st.eq.tsunami,
    /* v5-7 신규 패시브 12종 */
    hpBoost: !!st.eq.hpBoost, vitality: !!st.eq.vitality, overhealTrue: !!st.eq.overhealTrue, obsession: !!st.eq.obsession,
    mirror: !!st.eq.mirror, spiritBody: !!st.eq.spiritBody, holyRefuge: !!st.eq.holyRefuge, juggernaut: !!st.eq.juggernaut,
    burstHeal: !!st.eq.burstHeal, bloodArmor: !!st.eq.bloodArmor, bloodFlow: !!st.eq.bloodFlow, bloodCurse: !!st.eq.bloodCurse,
    bloodFlowStacks: Math.min(25, Math.max(0, r.bloodFlowStacks||0)), ownTurn: false, vitGained: vitGained,
    warpChain: 0, vigorousLeft: 1,
    chain: rb.chain||0, runeWard: rb.shieldPct||0, flamePct: rb.flamePct||0,
    soulPct: cb.soulPct||0, dropBonus: cb.dropBonus||0,
    dark: !!mods.dark, flame: !!mods.flame, torch: !!mods.torch,
    seals: [],
    log: [],
    firstStrike: !!(st.eq.firstStrike || st.lab.firstStrike || cb.firstStrike),
    isCorpseFight: enemyDef.kind==='corpse',
  };
  /* ── v5.16 실험실 부품 12종 + 직업 특성 전투 보정 ── */
  b.ignoreAgony = !!(b.ignoreAgony || lab.noAgony || jt.k==='deathlord');           // 단말마 봉인 · 네크로맨서
  b.lifesteal = (b.lifesteal||0) + (jt.k==='bloodthirst'? 0.10 : 0);                 // 뱀파이어 — 피의 갈증
  b.dmgRed = clamp((b.dmgRed||0), 0, 0.75);                                            // 받는 피해 감소 상한 75%
  b.defIgnore = clamp((b.defIgnore||0) + (lab.defIgnore||0), 0, 0.9);               // 파갑의 인장 — 적 방어 무시(상한 90%)
  b.dmgUp = (b.dmgUp||0) + (lab.dmgUp||0);
  b.cdCut = (b.cdCut||0) + (lab.cdCut||0);                                          // 가속의 핵 — 모든 스킬 쿨타임 −1
  b.hastePwr = lab.hastePwr||0;                                                     // 가속의 핵 Lv.2+ 위력 보너스
  b.labCounter = Math.round((lab.counter||0)*100);                                  // 복수의 이빨 — 피격 시 반격
  b.venomBoost = lab.venomPct||0;                                                   // 맹독의 샘 — 중독·출혈 지속 피해 증가
  b.unyielding = (b.unyielding||0) + (lab.unyielding||0);
  b.unyieldingHeal = lab.unyieldingHeal||0;
  b.evadeAdd = (lab.evade||0) + (jt.k==='ambush'? 0.06 : 0);                       // 유령 걸음 · 암살자 — 회피(상한 75%)
  b.labImmune = !!lab.immune;                                                       // 정화의 성배 — 상태이상·봉인 면역
  if(b.labImmune){ b.statusImmune = true; b.seals = []; }
  if(b.eternalDark) b.dark = false;                 // 영원의 어둠 — 어둠 방 패널티 무시
  if(b.kingsRoad){ b.dark = false; b.flame = false; }   // 왕의 길 — 모든 방의 효과 무효화
  if(mods.trace){ b.dropBonus = (b.dropBonus||0) + 0.25; b.soulPct = (b.soulPct||0) + 0.35; }   // 흔적 — 전리품·영혼석 상승
  if(mods.tail){ for(const s of r.skills){ if(s.cd>0) s.cd = Math.max(0, s.cd-1); } }           // 순풍 — 쿨타임 −1
  b.statusImmune = !!b.dreadnote || !!b.bloodArmor || !!lab.immune;   // 드레드노트 · 혈액 갑옷 · 정화의 성배 — 상태이상 면역
  if(cb.shieldPct > 0) b.shield += Math.round(b.hpMax * cb.shieldPct);
  if(lab.aegisPct > 0) b.shield += Math.round(b.hpMax * lab.aegisPct);        // 수호의 핵 — 전투 시작 보호막
  if(lab.firstShieldPct > 0) b.shield += Math.round(b.hpMax * lab.firstShieldPct);   // 선제의 인장 Lv.4+
  if(b.spiritBody) b.shield += Math.round((st.spiritBaseHp || 1) * 0.25);   // 영체(정신체) — 시작 보호막 +25%
  if(vitGained) blog(`생명력 — 방벽 1을 태워 최대 HP +25% (${Math.min(8, G.run.vitalityStacks||0)}중첩)`, 'sys');
  if(e.id) markSeen('mon', e.id);
  if(mods.seal && !b.kingsRoad && !b.bloodArmor && !lab.immune){ b.seals = [rint(0,4)]; }
  if(mods.flood && !b.kingsRoad){ for(const s of r.skills){ s.cd = Math.max(s.cd, rint(1,2)); } }
  G.battle = b;
  G.scr = 'battle';
  render();

  // 도입 로그 — 건조한 문체 + 위협 경고
  const warns = enemyWarnings(e, b);
  /* v5.18 — 어둠 방에서는 보스의 이름·칭호도 '???'로 가린다(배너·로그·위협 경고) */
  if(mods.boss){ banner(b.dark? '???' : e.nm, 'red'); SFX.boss(); blog(b.dark? `??? — ${e.title||'층계의 지배자'}` : `${e.nm} — ${e.title||'층계의 지배자'}`, 'crit'); }
  else blog(b.dark? '어둠이 짙다. 저편에서 발소리가 다가온다.' : `${e.nm}이(가) 앞을 막았다.`, 'sys');
  if(mods.flood && !b.kingsRoad) blog('수몰 — 발목까지 물이 찬다. 스킬 쿨타임이 늘어난 채 시작한다.', 'warn');
  if(mods.seal && !b.kingsRoad && !b.bloodArmor && !lab.immune && b.seals.length) blog(`봉인 — ${DATA.SKILLS[r.skills[b.seals[0]].id].nm}이(가) 봉인되었다.`, 'warn');
  if(mods.seal && lab.immune) blog('정화의 성배 — 봉인을 막아냈다.', 'sys');
  if(mods.torch) blog('횃불 — 시야가 밝다 (명중 +15%, 치명타 +10%)', 'sys');
  if(mods.flame && !b.kingsRoad) blog('화염 — 매 턴 살갗이 탄다.', 'warn');
  if(mods.ward && !b.kingsRoad) blog(`결계 — 적이 방벽 ${'*'.repeat(wardN)}을 두르고 있다.`, 'warn');
  if(b.kingsRoad && (mods.dark || mods.flood || mods.seal || mods.flame || mods.ward)) blog('왕의 길 — 방의 효과가 무효화되었다.', 'sys');
  if(mods.tail) blog('순풍 — 숨이 트인다. 스킬 쿨타임이 1 줄어든 채 시작한다.', 'sys');
  if(mods.trace) blog('흔적 — 무언가 남아 있다. 전리품과 영혼석이 늘어난다.', 'sys');
  const warnExtra = warns.length? 320 : 0;
  if(warns.length){
    setTimeout(()=>{
      if(G.scr!=='battle' || G.battle!==b || b.over) return;
      dangerBeat(warns[0][0], warns[0][1], 200);
      for(let k=1;k<warns.length;k++) setTimeout(()=>{ if(G.scr==='battle' && G.battle===b && !b.over) blog(warns[k][1], 'warn'); }, k*Math.max(90, 300/G.spd));
    }, 40/G.spd);
  }
  updateBattleHud();
  if(G.autoPaused) toast('보스 전투 — 직접 조작');

  if(b.firstStrike){
    setTimeout(()=>{
      if(G.scr!=='battle' || G.battle!==b || b.over || b.busy) return;
      const idx = bestSkillIdx();
      if(idx>=0){ blog('선제 — 먼저 움직였다.', 'sys'); doCast(idx, {free:true}); }
      else if(canAuto()) scheduleAuto();
    }, (420+warnExtra)/G.spd);
  } else if(canAuto()){
    if(warnExtra){ clearAutoTimer(); G.autoTimer = setTimeout(()=>{ G.autoTimer=null; if(G.battle===b && canAuto() && !b.busy) scheduleAuto(); }, (420+300)/G.spd); }
    else scheduleAuto();
  }
}

function blog(t, c){
  const b = G.battle; if(!b) return;
  b.log.push({t, c:c||''});
  if(b.log.length > 40) b.log.shift();
  const lb = document.getElementById('logBox');
  if(lb && G.scr==='battle') lb.innerHTML = b.log.slice(-2).map(l=>`<div class="lg ${l.c}">${l.t}</div>`).join('');
}
function banner(text, cls, dur){
  const host = $('#fxLayer'); if(!host) return;
  const d = document.createElement('div');
  d.className = 'banner '+(cls||'');
  d.textContent = text;
  const dd = dur||0.95;
  d.style.animationDuration = (dd/G.spd)+'s';
  host.appendChild(d);
  setTimeout(()=>d.remove(), (dd*1000+140)/G.spd);
}
function flashWhite(){
  const host = $('#fxLayer'); if(!host) return;
  const d = document.createElement('div');
  d.className = 'flashScreen';
  d.style.animationDuration = (0.32/G.spd)+'s';
  host.appendChild(d);
  requestAnimationFrame(()=>d.classList.add('go'));
  setTimeout(()=>d.remove(), 420/G.spd);
}
/* ── 타격감 — 치명타 화면 흔들림 + 불티 파티클 ── */
function critShake(){
  const app = document.getElementById('app'); if(!app) return;
  app.classList.remove('critShake'); void app.offsetWidth; app.classList.add('critShake');
  clearTimeout(critShake._t);
  critShake._t = setTimeout(()=>app.classList.remove('critShake'), 520);
}
function bigShake(){
  const app = document.getElementById('app'); if(!app) return;
  app.classList.remove('bigShake'); void app.offsetWidth; app.classList.add('bigShake');
  clearTimeout(bigShake._t);
  bigShake._t = setTimeout(()=>app.classList.remove('bigShake'), 400/G.spd);
}
function updateDangerVig(b){
  const v = document.getElementById('lowHpVig'); if(!v) return;
  const on = !!(b && G.scr==='battle' && !b.over && b.hpMax>0 && (b.hp/b.hpMax) < 0.30);
  v.classList.toggle('on', on);
}
const HIT_SCATTER = [[-7,0],[7,-5],[0,7],[-4,-8],[9,3],[4,9],[-9,5],[2,-9]];
let _hitSeq = 0;
/* v5.14 — 영웅·몹 스테이지 기준 좌표(%) — 확대·재배치된 .meWrap/.foeWrap 박스 중심에서 계산(데미지 숫자·불티·치명타 연출용) */
function fxAnchor(which){
  const el = document.getElementById(which==='foe'? 'foeWrap' : 'meWrap');
  const stage = document.getElementById('stage');
  if(el && stage){
    const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    if(s.width > 0 && r.width > 0){
      return { x: (r.left + r.width/2 - s.left) / s.width * 100, y: (r.top + r.height/2 - s.top) / s.height * 100 };
    }
  }
  return which==='foe' ? {x:58, y:44} : {x:20, y:80};
}
function spawnSparks(which, n, color, big){
  const stage = document.getElementById('stage'); if(!stage) return;
  /* v5.14 — 확대 배치된 영웅(.meWrap)·몹(.foeWrap) 박스 중심에서 불티가 튀도록 실제 좌표 계산 */
  const an = fxAnchor(which);
  const cx = an.x, cy = an.y;
  const spd = Math.max(0.8, G.spd || 1);
  for(let i=0;i<n;i++){
    const s = document.createElement('i');
    s.className = 'spark';
    const ang = Math.random()*Math.PI*2, dist = (big? 34:22) + Math.random()*(big? 46:26);
    const sz = (3 + Math.random()*(big? 6:3.5)).toFixed(1);
    s.style.left = (cx + (Math.random()*10-5)) + '%';
    s.style.top = (cy + (Math.random()*12-6)) + '%';
    s.style.width = sz + 'px'; s.style.height = sz + 'px';
    s.style.setProperty('--dx', (Math.cos(ang)*dist).toFixed(0)+'px');
    s.style.setProperty('--dy', (Math.sin(ang)*dist - 12).toFixed(0)+'px');
    s.style.setProperty('--c', color||'#ffb24a');
    s.style.setProperty('--d', ((big?0.62:0.45) + Math.random()*0.25)/spd + 's');
    stage.appendChild(s);
    setTimeout(()=>s.remove(), 1200);
  }
}
function dmgTierCls(n){
  n = Math.abs(n||0);
  if(n >= 1000000) return ' n1m';
  if(n >= 100000) return ' n100k';
  if(n >= 10000) return ' n10k';
  if(n >= 1000) return ' n1k';
  return '';
}
function fxNum(txt, cls, which, dx, dy, dur){
  const stage = document.getElementById('stage'); if(!stage) return;
  const d = document.createElement('div');
  d.className = 'fnum '+(cls||'');
  if(typeof txt === 'string' && txt.indexOf('<') >= 0) d.innerHTML = txt; else d.textContent = txt;
  const an = fxAnchor(which);
  const bx = an.x, by = Math.max(8, an.y - (which==='foe'? 16 : 18));
  d.style.left = (bx + (dx||0)) + '%';
  d.style.top = (by + (dy||0)) + '%';
  d.style.animationDuration = ((dur||0.85)/G.spd) + 's';
  stage.appendChild(d);
  setTimeout(()=>d.remove(), ((dur||0.85)+0.1)*1000/G.spd);
}

function buffAtkVal(){ const b = G.battle; return (b.buffs.atkUpT>0? b.buffs.atkUp : 0) - (b.buffs.atkDownT>0? b.buffs.atkDown : 0); }

function calcPlayerHit(sk, s, pierce){
  const b = G.battle, e = b.e, st = b.stats;
  const f = sk.fx||{};
  const stat = st[sk.st]||0;
  let base = stat * (DATA.skillPow(sk, s.lv)/100) * (1 + buffAtkVal() + (b.dmgUp||0));
  if(b.hastePwr > 0) base *= 1 + b.hastePwr;     // v5.16 가속의 핵 Lv.2+ — 스킬 위력 보너스
  if(b.bloodFlow && b.bloodFlowStacks > 0) base *= 1 + 0.05 * b.bloodFlowStacks;   // 혈류 — 흘린 피만큼 스킬 위력 누적
  let critChance = st.crit + (b.buffs.critAddT>0? b.buffs.critAdd*100 : 0) + (b.torch? 10:0) + (b.condemn? 25:0);
  let crit = Math.random()*100 < critChance;
  if(b.oneShotAim) crit = true;                    // 일격필살 — 100% 치명타 확정
  if(crit) base *= b.oneShotAim ? 2.2 : 1.8;      // 일격필살 — 치명타 배율 1.8 → 2.2 (+40%)
  base *= rand(0.9, 1.1);
  let def = e.def * (e.status.defDownT>0? (1 - e.status.defDown) : 1);
  if(b.defIgnore>0) def *= (1 - b.defIgnore);
  if(pierce) def *= 0.5;
  let dmg = base * 100/(100 + Math.max(0, def));
  if(f.execute){ dmg *= 1 + (1 - e.hp/Math.max(1,e.hpMax))*0.8; }
  if(b.lowHpDmgUp>0 && b.hp <= b.hpMax*0.5) dmg *= 1 + b.lowHpDmgUp;   // 역전의 룬 — HP 50% 이하
  if(b.execDmgUp>0 && e.hp <= e.hpMax*0.35) dmg *= 1 + b.execDmgUp;    // 처형의 룬 — 적 HP 35% 이하
  dmg = Math.max(1, Math.round(dmg));
  const cap = capNow(b).cap;                    // 한계돌파 단계 — 9,999 → 99,999 → 999,999 → 9,999,999
  if(b.berserk) dmg *= 2;                       // 광전사 — 주는 피해 ×2
  if(b.immortalRageT>0) dmg *= 2;               // 불사신 — 부활 후 다음 턴 피해 ×2
  if(b.dragonGod){                              // 용신 — 반사 수치에 비례해 가하는 피해 증가
    const rf = (b.reflectBase||0) + (b.buffs.reflectT>0? (b.buffs.reflect||0) : 0);
    if(rf > 0) dmg *= 1 + rf*1.2;
  }
  if(b.majesty) dmg *= 0.5;                     // 위엄 — 적에게 직접 가하는 피해 절반
  dmg = Math.round(dmg);
  let capped = false;
  if(dmg > cap){ dmg = cap; capped = true; }
  return {dmg, crit, capped};
}
function healPlayer(amt, opts){
  const b = G.battle; if(!b) return 0;
  let amt2 = amt, healCrit = false;
  if(opts && opts.skill && b.burstHeal){                    // 폭발적 치유 — 회복 스킬 치명타 ×2
    const cc = (b.stats.crit||0) + (b.torch?10:0) + (b.condemn?25:0);
    if(Math.random()*100 < cc){ amt2 = amt * 2; healCrit = true; }
  }
  const lim = (b.overhealTrue || b.burstHeal) ? overhealCeil(b) : Math.min(b.hpMax, capNow(b).cap);
  const before = b.hp;
  b.hp = Math.min(lim, b.hp + amt2);
  const healed = b.hp - before;
  if(healCrit && healed > 0){ fxNum('치명 회복!', 'crit', 'me', 0, -4); blog(`폭발적 치유 — 치명 회복 ×2! (+${fmt(healed)})`, 'crit'); }
  const over = Math.max(0, before + amt2 - b.hp);
  if(over > 0 && b.transcendentHeal){       // 초월 치유 — 넘친 회복은 보호막으로
    b.shield += over;
    fxNum('보호막 +'+over, 'shield', 'me', 0, 8);
    blog(`초월 치유 — 넘친 회복 ${over}이 보호막으로 전환!`, 'sys');
  }
  /* 계시 — 체력을 회복하면 회복한 만큼의 성스러운 피해를 적에게(방어 무시 · 피해 상한 적용) */
  if(healed > 0 && b.revelation && b.e && b.e.hp > 0 && !b.over){
    const rd = Math.max(1, Math.min(capNow(b).cap, healed));
    b.e.hp = Math.max(0, b.e.hp - rd);
    fxNum('계시 '+fmt(rd), 'agony', 'foe', rint(-8,8), 12);
    blog(`계시 — 회복한 만큼의 성스러운 피해 ${fmt(rd)}(방어 무시)`, 'crit');
    updateBattleHud();
  }
  return healed;
}

async function doCast(i, opts){
  opts = opts||{};
  const b = G.battle, r = G.run;
  if(!b || G.scr!=='battle' || b.over || b.busy || b.phase!=='player') return;
  const s = r.skills[i]; if(!s) return;
  if(b.seals.includes(i) && !opts.free){ toast('봉인된 스킬이다'); return; }
  if(s.cd>0 && !opts.free){ toast('쿨타임 중이다'); return; }
  const sk = DATA.SKILLS[s.id];
  const isFirst = !!sk.first || !!opts.free;
  let free = false;
  if(isFirst){
    if(opts.free) free = true;
    else if(b.freeLeft>0){ free = true; b.freeLeft--; }
  }
  b.busy = true;
  clearTimeout(G.autoTimer);
  s.cd = Math.max(0, (sk.cd||0) + 1 - (b.cdCut||0));
  if(b.tempest) s.cd = Math.min(s.cd, 1);           // 폭풍우 — 적과 자신의 대기 시간이 항상 1
  const mw = document.getElementById('meWrap');
  if(typeof fxSkillStart === 'function') fxSkillStart(s.id, sk, mw);
  SFX.click();
  await wait(140);
  if(G.battle!==b || b.over) return;
  b.ownTurn = true;                          // v5-7 저거너트 — 플레이어 턴 판정
  try { await resolvePlayerSkill(i, sk, s); } finally { b.ownTurn = false; }
  if(G.battle!==b || b.over || b.deadHandled) return;
  if(free){
    b.busy = false;
    updateBattleHud();
    if(canAuto()) scheduleAuto();
    return;
  }
  /* 비틀린 시간 — 25% 확률로 턴이 끝나지 않아 적이 반격하지 못하고 즉시 한 번 더 행동한다(연속 최대 3회) */
  if(b.warpedTime && (b.warpChain||0) < 3 && Math.random() < 0.25){
    b.warpChain = (b.warpChain||0) + 1;
    banner('비틀린 시간 — 추가 행동!', 'gold', 0.9);
    blog(`비틀린 시간 — 시간이 비틀렸다. 추가 행동! (${b.warpChain}/3)`, 'crit');
    if(typeof fxHasStop === 'function'){ /* noop */ }
    spawnSparks('foe', 10, '#ffd166', true);
    updateBattleHud();
    await wait(160);
    if(G.battle!==b || b.over) return;
    b.busy = false; b.phase = 'player';
    updateBattleHud();
    if(canAuto()) scheduleAuto();
    return;
  }
  await enemyPhase();
}

async function resolvePlayerSkill(i, sk, s, noCombo){
  const b = G.battle, e = b.e;
  const f = skillFxAt(sk, s.lv);     // v5.18 — 레벨 스케일 반영(회복·보호막·반사·회피·방벽·공세)
  const name = sk.nm;
  /* 혈기왕성(금기) — HP 35% 이하일 때 스킬을 쓰면 전투당 1회 HP를 완전히 회복한다 */
  if(b.vigorous && b.vigorousLeft>0 && b.hp>0 && b.hp <= b.hpMax*0.35){
    b.vigorousLeft--;
    const limV = Math.min(b.hpMax, capNow(b).cap);
    const healedV = healPlayer(limV - b.hp);
    if(healedV>0){
      banner('혈기왕성!', 'gold', 0.8);
      fxNum('+'+fmt(healedV), 'heal', 'me', 0, 12);
      blog(`혈기왕성 — HP가 위태로우니 스킬을 쓰자 몸이 타오른다. 전부 회복! (+${fmt(healedV)})`, 'crit');
      updateBattleHud();
    }
  }
  /* 보호의 룬 — 스킬을 시전할 때마다 옅은 보호막 */
  if(b.runeWard>0){
    const amt = Math.max(1, Math.round(b.hpMax * b.runeWard));
    b.shield += amt; fxNum('보호막 +'+amt, 'shield', 'me', 0, 8); blog(`보호의 룬 — 보호막 +${amt}`, 'sys');
  }
  // 자기 효과
  if(f.healPct){
    const amt = healPlayer(Math.round(b.hpMax * f.healPct), {skill:true});
    fxNum('+'+amt, 'heal', 'me'); blog(`<b>${name}</b> — HP ${amt} 회복`, 'sys'); SFX.heal();
    updateBattleHud();
  }
  if(f.shieldPct){
    const amt = Math.round(b.hpMax * f.shieldPct);
    b.shield += amt; fxNum('보호막 +'+amt, 'shield', 'me'); blog(`<b>${name}</b> — 보호막 +${amt}`, 'sys'); SFX.shield();
  }
  if(f.barrier){
    b.barrier += f.barrier; fxNum('방벽 +'+f.barrier, 'block', 'me'); blog(`<b>${name}</b> — 방벽 +${f.barrier}`, 'sys'); SFX.block();
  }
  if(f.buffAtk){ b.buffs.atkUp = f.buffAtk; b.buffs.atkUpT = f.buffTurns||3; blog(`${name} — 공세 +${Math.round(f.buffAtk*100)}% (${f.buffTurns||3}턴)`, 'sys'); }
  if(f.reflect){ b.buffs.reflect = f.reflect; b.buffs.reflectT = f.buffTurns||2; blog(`${name} — 반사 +${Math.round(f.reflect*100)}% (${f.buffTurns||2}턴)`, 'sys'); }
  if(f.evade){ b.buffs.evade = f.evade; b.buffs.evadeT = f.buffTurns||2; blog(`${name} — 회피 +${Math.round(f.evade*100)}% (${f.buffTurns||2}턴)`, 'sys'); }
  if(f.critAdd){ b.buffs.critAdd = f.critAdd; b.buffs.critAddT = f.buffTurns||3; blog(`${name} — 치명타 +${Math.round(f.critAdd*100)}% (${f.buffTurns||3}턴)`, 'sys'); }
  if(f.track){ b.buffs.trackT = f.buffTurns||2; blog(`${name} — 적을 추적한다 (회피 무시)`, 'sys'); }
  if(f.defDown){ e.status.defDown = f.defDown; e.status.defDownT = f.buffTurns||3; blog(`${name} — 적 방어 −${Math.round(f.defDown*100)}%`, 'sys'); }
  if(f.atkDown){ e.status.atkDown = f.atkDown; e.status.atkDownT = f.buffTurns||3; blog(`${name} — 적 약화 · 공격 −${Math.round(f.atkDown*100)}% (${f.buffTurns||3}턴)`, 'sys'); }
  if(sk.pwr>0){
    let hits = sk.hits||1;
    if(b.chain>0 && Math.random() < b.chain){ hits += 1; blog('연쇄의 룬 — 추가 타격!', 'sys'); }
    const pierce = !!f.pierce || b.pierce;
    const track = b.buffs.trackT>0 || !!b.condemn;   // 단죄 — 회피 무시
    let anyHit = false;
    for(let h=0; h<hits; h++){
      if(e.hp<=0 || b.over) break;
      let hitChance = 96 - (b.dark? 20:0) + (b.torch? 15:0) + b.stats.dex*0.1 - (track? 0 : e.evade);
      if(b.oneShotAim && !b.condemn) hitChance -= 20;   // 일격필살 — 대가로 명중 −20% (단죄가 있으면 무시)
      hitChance = clamp(hitChance, 25, 100);
      if(Math.random()*100 > hitChance){
        fxNum('빗나감', 'miss', 'foe', rint(-8,8));
        blog(`${name} — 허공을 갈랐다.`, 'sys');
        await wait(140);
        continue;
      }
      const hres = calcPlayerHit(sk, s, pierce);
      let dmg = hres.dmg;
      if(!pierce && !b.condemn){          // 단죄 — 방벽·보호막 무시
        if(e.barrier>0){
          e.barrier--; fxNum('방벽!', 'block', 'foe'); blog(`${b.dark?'???':e.nm}의 방벽이 막아냈다.`, 'sys'); SFX.block();
          updateBattleHud(); await wait(150); continue;
        }
        if(e.shield>0){
          const ab = Math.min(e.shield, dmg); e.shield -= ab; dmg -= ab;
          if(ab>0) fxNum('보호막 -'+ab, 'shield', 'foe', rint(-8,8), 8);
        }
      }
      if(dmg>0){
        anyHit = true;
        e.hp = Math.max(0, e.hp - dmg);
        /* 숫자 뻥튀기 — 자리수별 크기·색 진화 + 한계 표시 + 분산 오프셋 */
        const sc2 = HIT_SCATTER[(_hitSeq++) % HIT_SCATTER.length];
        let numTxt = (hres.crit? '치명타 ':'') + fmt(dmg);
        let numCls = (hres.crit? 'crit':'dmg') + dmgTierCls(dmg);
        if(hres.capped){ numTxt = fmt(dmg) + '!<em class="capTx">(한계)</em>'; numCls += ' cap'; }
        fxNum(numTxt, numCls, 'foe', sc2[0], sc2[1]);
        blog(`${name}${hits>1? ` (${h+1}/${hits})`:''} — <b>${fmt(dmg)}</b> 피해${hres.crit? ' (치명타!)':''}${hres.capped? ' (상한)':''}`, hres.crit? 'crit':'');
        if(hres.crit) SFX.crit(); else SFX.hit();
        const ew = document.getElementById('foeWrap');
        if(ew){ ew.classList.remove('hit'); void ew.offsetWidth; ew.classList.add('hit'); }
        if(hres.capped && b.limitBreak){ banner('한계돌파!', 'gold limitbrk', 0.7); bigShake(); }
        if(hres.crit){ critShake(); spawnSparks('foe', 14, '#ffd166', true); }
        else spawnSparks('foe', 6, '#ffb24a');
        if(dmg >= 100000){ bigShake(); spawnSparks('foe', 16, hres.capped? '#ffd166' : '#e0503c', true); }
        /* 폭풍 — 적에게 피해를 입힐 때마다 적 방어 감소 10% 누적(최대 60%) */
        if(b.stormSlash && e.hp>0){
          const st2 = Math.min(6, (e.status.stormStacks||0) + 1);
          e.status.stormStacks = st2;
          const nd = st2 * 0.10;
          e.status.defDown = Math.max(e.status.defDown||0, nd);
          e.status.defDownT = Math.max(e.status.defDownT||0, 3);
          fxNum('방어 −'+Math.round(nd*100)+'%', 'block', 'foe', rint(-6,6), 16);
          if(st2===1 || st2===6) blog(`폭풍 — 적 방어 −${Math.round(nd*100)}%${st2===6? ' (최대)' : ''}`, 'sys');
        }
        if(typeof fxHasStop === 'function' && fxHasStop(sk.id)) await wait(55);   // 히트스톱 — 2x에선 1/2로 줄어 자동 모드가 경쾌하다
        const ls = (b.lifesteal||0) + (f.lifesteal||0);
        if(ls>0){
          const heal = healPlayer(Math.max(1, Math.round(dmg*ls)), {skill:true});
          if(heal>0){ fxNum('+'+heal, 'heal', 'me', 0, 10); }
        }
        if(e.reflect>0 && e.hp>0 && !pierce){
          const rd = Math.max(1, Math.round(dmg*e.reflect));
          if(b.juggernaut){
            fxNum('무시', 'block', 'me', 0, 8);
            blog(`${b.dark?'???':e.nm}의 반사 — 저거너트가 흘려보냈다.`, 'sys');
          } else {
            fxNum('반사 '+rd, 'reflect', 'me', 0, 14);
            hitPlayerRaw(rd, {reason:'적 반사'});
            blog(`${b.dark?'???':e.nm}의 반사 — ${rd} 피해`, 'sys');
            /* 거울 — 적의 반사 피해를 그대로 되돌려준다 */
            if(b.mirror && e.hp>0 && !b.over){
              e.hp = Math.max(0, e.hp - rd);
              fxNum('거울 '+rd, 'reflect', 'foe', 0, 10);
              blog(`거울 — 반사 피해 ${rd}를 그대로 되돌렸다!`, 'crit');
            }
          }
          if(b.over) break;
        }
        /* 사신의 낫(금기) — 적중 시 15% 확률: 일반·정예는 즉사, 보스·재앙은 최대 HP 12% 방어 무시 추가 피해(피해 상한 적용) */
        if(b.reapersScythe && e.hp>0 && !b.over && Math.random() < 0.15){
          const isBigFoe = (e.kind==='boss' || e.kind==='calamity');
          if(isBigFoe){
            const scCap = capNow(b).cap;
            const bd = Math.max(1, Math.min(scCap, Math.round(e.hpMax * 0.12)));
            e.hp = Math.max(0, e.hp - bd);
            fxNum('사신의 낫 '+fmt(bd), 'agony', 'foe', rint(-8,8), 10);
            blog(`사신의 낫 — 최대 HP의 12% · ${fmt(bd)} 추가 피해(방어 무시)`, 'crit');
          } else {
            e.hp = 0;
            fxNum('즉사!', 'agony', 'foe', 0, -2);
            banner('즉사!', 'red', 0.8);
            blog(`사신의 낫 — ${b.dark? '???' : e.nm} 즉사!`, 'crit');
          }
          bigShake(); spawnSparks('foe', 18, '#ff4d6d', true);
        }
      }
      /* v5.18 — 적 보호막이 피해를 전부 흡수해 최종 dmg가 0이 돼도, '직접 적중'했다면(빗나감·방벽 차단은 위에서 continue)
         중독·출혈·석화·기절 같은 상태이상은 부여한다. 흡혈은 위 dmg>0 블록에서 실제 가한 HP 피해 기준으로만 발동한다. */
      if(!b.over && !b.deadHandled){
        if(f.poison){ e.status.poison += f.poison; fxNum('중독 +'+f.poison, 'poison', 'foe', rint(-10,10), 14); }
        if(f.bleed){ e.status.bleed += f.bleed; fxNum('출혈 +'+f.bleed, 'poison', 'foe', rint(-10,10), 14); }
        if(b.poisonOnHit){ e.status.poison += b.poisonOnHit; fxNum('중독 +'+b.poisonOnHit, 'poison', 'foe', rint(-10,10), 14); }
        if(b.bleedOnHit){ e.status.bleed += b.bleedOnHit; fxNum('출혈 +'+b.bleedOnHit, 'poison', 'foe', rint(-10,10), 14); }
        if(f.petrify){ e.status.petrify += f.petrify; fxNum('석화 +'+f.petrify, 'poison', 'foe', rint(-10,10), 14); }
        if(f.stun && Math.random() < f.stun){ e.status.stun = Math.max(e.status.stun, 1); fxNum('기절!', 'block', 'foe', 0, -6); blog(`${b.dark?'???':e.nm} 기절!`, 'sys'); }
      }
      updateBattleHud();
      await wait(180);
      if(e.hp<=0 || b.over) break;
    }
    // 용의 화염 — 근력 스킬을 쓸 때마다 방어 무시 고정 피해
    if(b.dragonFlame>0 && sk.st==='str' && e.hp>0 && !b.over){
      const fd = Math.max(1, Math.round((b.stats.str||0) * b.dragonFlame/100));
      e.hp = Math.max(0, e.hp - fd);
      fxNum('화염 '+fd, 'agony', 'foe', rint(-8,8), 10);
      blog(`용의 화염 — 추가 고정 ${fd} 피해(방어 무시)`, 'crit');
      updateBattleHud();
      await wait(130);
    }
    // 화염의 룬 — 적중 시 적 최대 HP 비례 추가 고정 피해(방어 무시, 1시전 1회)
    if(anyHit && b.flamePct>0 && e.hp>0 && !b.over){
      const fcap = capNow(b).cap;
      const fd = Math.max(1, Math.min(fcap, Math.round(e.hpMax * b.flamePct)));
      e.hp = Math.max(0, e.hp - fd);
      fxNum('화염 '+fd, 'agony', 'foe', rint(-8,8), 10);
      blog(`화염의 룬 — 추가 고정 ${fd} 피해(방어 무시)`, 'crit');
      updateBattleHud();
      await wait(130);
    }
  }
  /* 쓰나미 — 쿨다운 3 이상인 스킬을 쓰면 공격력 150%의 방어 무시 추가 일격 (v5.18: 스킬 cd 최대 3 체계에 맞춰 복구) */
  if(b.tsunami && !noCombo && e.hp>0 && !b.over){
    const tscd = Math.max(0, (sk.cd||0) + 1 - (b.cdCut||0));
    if((sk.cd||0) >= 3 || tscd >= 4){
      const stp = b.stats;
      const atk = Math.max(stp.str||0, stp.dex||0, stp.int||0, stp.fai||0);
      let td = atk * 1.5 * (1 + buffAtkVal() + (b.dmgUp||0));
      if(b.berserk) td *= 2;
      if(b.immortalRageT>0) td *= 2;
      if(b.majesty) td *= 0.5;
      td = Math.max(1, Math.min(capNow(b).cap, Math.round(td)));
      e.hp = Math.max(0, e.hp - td);
      banner('쓰나미!', 'cyan', 0.8);
      fxNum('쓰나미 '+fmt(td), 'agony', 'foe', rint(-8,8), 8);
      blog(`쓰나미 — 추가 일격! ${fmt(td)} 피해(방어 무시)`, 'crit');
      bigShake(); spawnSparks('foe', 14, '#58c7e0', true);
      updateBattleHud();
      await wait(150);
    }
  }
  /* 연격 — 공격 스킬이 확률로 한 번 더 발동 */
  if(sk.pwr>0 && b.comboStrike>0 && !noCombo && e.hp>0 && !b.over && Math.random()*100 < b.comboStrike){
    blog('연격 — 검이 한 번 더 떨어졌다.', 'crit');
    await wait(120);
    if(e.hp>0 && !b.over && G.battle===b) await resolvePlayerSkill(i, sk, s, true);
  }
  updateBattleHud();
  if(e.hp<=0 && !b.over) await onEnemyDead();
}

/* v5.15 — 사망 원인 리포트: 로그 HTML 태그 제거 · 화면 표시용 이스케이프 */
function cleanLogLine(t){
  return String(t==null? '' : t).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function escTxt(s){
  return String(s==null? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hitPlayerRaw(dmg, meta){
  const b = G.battle;
  if(!b || b.over) return true;
  /* v5.15 — meta(문자열 또는 {reason, isCrit})로 치명타 순간의 피해 원인을 기록 — 기존 호출(dmg만)도 하위 호환 */
  if(typeof meta === 'string') meta = {reason: meta};
  meta = meta || {};
  const hpBefore = Math.max(0, Math.round(b.hp));
  const shieldBefore = Math.max(0, Math.round(b.shield||0));
  const barrierBefore = Math.max(0, Math.round(b.barrier||0));
  /* 저거너트 — 자기 턴에 받는 자해·반사·단말마 피해를 완전히 무시 */
  if(b.juggernaut && b.ownTurn){
    fxNum('무시', 'block', 'me', 0, 8);
    blog('저거너트 — 피해를 흘려보냈다.', 'sys');
    return false;
  }
  /* 성스러운 가호 — 만전 HP일 때 받는 피해 −50% */
  if(b.holyRefuge && b.hp >= b.hpMax) dmg = Math.max(1, Math.round(dmg * 0.5));
  if(b.hp - dmg <= 0){
    /* 집착심 — 만전 HP에서 치명상은 HP 1로 버틴다 (피해 ≤ (최대 HP+보호막)×2) */
    if(b.obsession && b.hp >= b.hpMax && dmg <= (b.hpMax + (b.shield||0)) * 2){
      b.hp = 1; banner('집착심!', 'gold');
      blog('집착심 — 만전의 몸으로 죽음을 버텼다! HP 1', 'crit');
      updateBattleHud(); return false;
    }
    if(b.immortal>0){
      b.immortal--; b.hp = 1; b.immortalRageT = 2;
      banner('불사신!', 'gold'); blog('불사신 — 심장이 한 번 다시 뛰었다. 다음 턴 피해 ×2.', 'crit');
      updateBattleHud(); return false;
    }
    if(b.unyielding>0){
      b.unyielding--; b.hp = 1;
      /* v5.16 불굴의 심장 Lv.3+ — 생존 후 HP 10%(Lv.5 20%) 회복 */
      if(b.unyieldingHeal > 0) b.hp = Math.max(1, Math.round(b.hpMax * b.unyieldingHeal));
      banner('불굴!', 'gold'); blog(`불굴 — 치명상을 버텼다! HP ${fmt(b.hp)}${b.unyielding>0? ` (남은 불굴 ${b.unyielding}회)` : ''}`, 'sys');
      updateBattleHud(); return false;
    }
    if(b.undying>0){
      b.undying--; b.hp = Math.max(1, Math.round(b.hpMax*0.2));
      banner('불사!', 'gold'); blog(`불사 — 치명상을 버티고 HP ${fmt(b.hp)}를 되찾았다!`, 'sys');
      updateBattleHud(); return false;
    }
    b.hp = 0; updateBattleHud();
    b.over = true; b.busy = true; b.phase = 'over';
    /* v5.15 — 치명타 순간의 메타(적 정보·원인·피해량·직전 HP·턴)를 b.lastHit에 보존 → settleDeath가 G.deathInfo로 옮긴다 */
    const fe = b.e || {};
    b.lastHit = {
      foeNm: fe.nm || '알 수 없는 적', foeArt: fe.art || 'skeleton', foeTint: fe.tint || null, foeKind: fe.kind==='battle' ? 'normal' : (fe.kind || 'normal'),
      reason: meta.reason || '전투 중 사망',
      dmg: Math.max(0, Math.round(dmg)), hpBefore, shieldBefore, barrierBefore,
      turn: b.turn || 1, isCrit: !!meta.isCrit
    };
    defeat(b.lastHit.reason);
    return true;
  }
  b.hp -= dmg;
  /* 혈류 — HP를 잃을 때마다 영구히 스킬 위력 +5% 누적 (최대 25중첩) */
  if(b.bloodFlow && dmg > 0 && G.run){
    G.run.bloodFlowStacks = Math.min(25, (G.run.bloodFlowStacks||0) + 1);
    b.bloodFlowStacks = G.run.bloodFlowStacks;
    blog(`혈류 — 흘린 피가 힘이 된다 (+${b.bloodFlowStacks*5}% · ${b.bloodFlowStacks}/25)`, 'sys');
  }
  updateBattleHud(); return false;
}
function hitPlayer(dmg, meta){ return hitPlayerRaw(dmg, meta); }

function defeat(cause){
  const b = G.battle;
  if(b){ b.over = true; b.busy = true; b.phase = 'over'; }
  clearTimeout(G.autoTimer);
  SFX.death();
  banner('사망', 'red');
  const run = G.run;
  setTimeout(()=>{ if(G.run === run) settleDeath(cause); }, 720/G.spd);
}
function settleDeath(cause){
  const r = G.run; if(!r) return;
  const bonus = r.floor * 3;
  P.souls += bonus; saveSouls();
  const earned = r.souls + bonus;
  P.stats.runs = P.stats.runs; P.stats.best = Math.max(P.stats.best||0, r.floor);
  saveStats();
  let best = null;
  for(const slot of DATA.SLOT_ORDER){
    const it = r.equip[slot]; if(it && (!best || liveScore(it) > liveScore(best))) best = it;
  }
  /* v5.15 — 사망 원인 리포트: 마지막 타격 메타(b.lastHit) + 사망 직전 전투 로그 4줄(태그 정제) */
  const b = G.battle;
  const lh = (b && b.lastHit) || null;
  const lastLogs = (b && Array.isArray(b.log)) ? b.log.slice(-4).map(l=>cleanLogLine(l && l.t)).filter(t=>t) : [];
  const reason = (lh && lh.reason) || cause || '사망';
  const corpse = {
    nm: r.nm, job: r.job, jobNm: DATA.JOB_MAP[r.job].nm, lv: r.lv, floor: r.floor,
    item: best? JSON.parse(JSON.stringify(best)) : genItem(r.floor, {rarity: 1}),
    cause: reason, ts: Date.now()
  };
  P.corpses.unshift(corpse);
  if(P.corpses.length > 5) P.corpses.length = 5;
  saveCorpses();
  G.deathInfo = {
    name: r.nm, jobNm: DATA.JOB_MAP[r.job].nm, lv: r.lv, floor: r.floor, souls: earned, bonus, kills: r.kills, cause: reason, corpse,
    foeNm: lh ? (lh.foeNm || '') : '', foeArt: lh ? (lh.foeArt || 'skeleton') : 'skeleton', foeTint: lh ? (lh.foeTint || null) : null,
    foeKind: lh ? (lh.foeKind || 'normal') : 'normal',
    reason: lh ? (lh.reason || '전투 중 사망') : (cause || '사망'),
    dmg: lh ? Math.max(0, Math.round(lh.dmg || 0)) : 0,
    hpBefore: lh ? Math.max(0, Math.round(lh.hpBefore || 0)) : 0,
    shieldBefore: lh ? Math.max(0, Math.round(lh.shieldBefore || 0)) : 0,
    barrierBefore: lh ? Math.max(0, Math.round(lh.barrierBefore || 0)) : 0,
    turn: lh ? (lh.turn || 0) : 0,
    isCrit: !!(lh && lh.isCrit),
    lastLogs
  };
  G.run = null; G.battle = null; G.tree = null; G.queue = []; G.event = null;
  SLOTS[G.slot] = null; saveSlots();
  G.scr = 'death'; G.auto = false; G.autoPaused = false; clearAutoTimer();
  render();
}

async function enemyPhase(){
  const b = G.battle; if(!b || b.over || b.deadHandled) return;   // v5.18 — 반사·반격으로 이미 쓰러뜨린 적이면 적 턴을 진행하지 않는다
  b.ownTurn = false;
  b.phase = 'enemy';
  b.warpChain = 0;                 // 적이 행동하면 비틀린 시간 연속 추가 행동 카운트 초기화
  updateBattleHud();
  await wait(220);
  if(G.battle!==b || b.over || b.deadHandled) return;
  const e = b.e;
  const dotMul = (b.poisonMaster ? 2 : 1) * (1 + (b.venomBoost||0));   // 독의 달인 × v5.16 맹독의 샘(중독·출혈 지속 피해 증가)
  // 적 DoT
  if(e.status.poison>0){
    const dmg = Math.round(e.status.poison * poisonUnit(G.run.floor) * dotMul);
    e.hp = Math.max(0, e.hp - dmg);
    fxNum(dmg, 'poison', 'foe', rint(-8,8)); blog(`${b.dark?'???':e.nm} 중독 — ${dmg} 피해`, 'sys'); e.status.poison--; SFX.poison();
    updateBattleHud(); await wait(170);
    if(G.battle!==b || b.over) return;
    if(e.hp<=0){ await onEnemyDead(); return; }
  }
  if(e.status.bleed>0){
    const dmg = Math.round(e.status.bleed * bleedUnit(G.run.floor) * dotMul);
    e.hp = Math.max(0, e.hp - dmg);
    fxNum(dmg, 'poison', 'foe', rint(-8,8)); blog(`${b.dark?'???':e.nm} 출혈 — ${dmg} 피해`, 'sys'); e.status.bleed--;
    updateBattleHud(); await wait(170);
    if(G.battle!==b || b.over) return;
    if(e.hp<=0){ await onEnemyDead(); return; }
  }
  if(e.status.petrify >= 3){
    e.status.petrify = 0; e.status.stun = Math.max(e.status.stun, 1);
    banner('석화!', 'cyan'); blog(`${b.dark?'???':e.nm}이(가) 석화되었다!`, 'sys');
  }
  // 적 행동
  if(e.status.stun>0){
    e.status.stun--;
    blog(`${b.dark?'???':e.nm} — 굳어 버렸다.`, 'sys');
    fxNum('기절', 'block', 'foe', 0, -6);
    await wait(220);
  } else {
    /* v5.18 — 적 기술 순환 복구: data.js의 moves에는 cd가 없어 예전엔 moveCd가 항상 0 → 모든 적이 1번 기술만 사용했다.
       이제 기술마다 cd(없으면 moves.length−1)만큼 대기한 뒤 다음 순번 기술로 넘어가 1→2→3…이 고루 돈다. */
    let idx = e.moves.findIndex((m,i)=>(e.moveCd[i]||0)<=0);
    if(idx < 0){ let low = Infinity; for(let i=0;i<e.moveCd.length;i++){ if((e.moveCd[i]||0) < low){ low = e.moveCd[i]||0; idx = i; } } }
    if(idx < 0) idx = 0;
    const mv = e.moves[idx];
    const mvCd = (mv.cd != null) ? mv.cd : Math.max(0, e.moves.length - 1);
    e.moveCd[idx] = b.tempest ? 1 : (mvCd + 1);   // 폭풍우 — 적의 대기 시간도 최대 1
    if(mv.pwr>0){
      const heavyMv = (mv.pwr||0) >= 200, petrMv = !!(mv.fx && mv.fx.petrify);
      if(heavyMv || petrMv){
        dangerBeat(heavyMv? '치명 강타' : '석화', heavyMv? `${b.dark?'???':e.nm} — <b>${mv.nm}</b>. 치명 강타가 온다.` : `${b.dark?'???':e.nm} — <b>${mv.nm}</b>. 시선이 나를 붙잡는다. (석화)`, 160);
        await wait(170);
        if(b.over || b.deadHandled || G.battle!==b) return;
      }
      blog(`${b.dark?'???':e.nm} — <b>${mv.nm}</b>`, 'enemy');
      if(typeof fxEnemyStart === 'function'){ fxEnemyStart(mv, e); await wait(110); if(b.over || b.deadHandled || G.battle!==b) return; }
      const hits = mv.hits||1;
      b.enemyDealt = 0;                 // v5.18 — 이번 기술로 플레이어에게 실제 가한 HP 피해 누적(적 흡혈용)
      for(let h=0; h<hits; h++){
        if(b.over || b.deadHandled || G.battle!==b) return;
        const stop = enemyStrike(mv);
        await wait(230);
        /* v5.18 — 반사·반격·거울로 적이 이미 쓰러졌으면(deadHandled) 죽은 적의 fx·DoT·추가 턴을 실행하지 않고 완전히 빠져나간다 */
        if(G.battle!==b || b.over || b.deadHandled) return;
        if(stop) break;
      }
    } else {
      blog(`${b.dark?'???':e.nm} — ${mv.nm}`, 'enemy');
    }
    if(!b.over && !b.deadHandled){
      const fx = mv.fx||{};
      const ail = !!(fx.poison || fx.bleed || fx.petrify || fx.stun || fx.atkDown);
      if(b.bloodArmor && ail){
        /* 혈액 갑옷 — 상태이상을 피로 삼킨다 (최대 HP 3% 피해) */
        const baD = Math.max(1, Math.round(b.hpMax * 0.03));
        fxNum('혈액 갑옷 -'+baD, 'dmg', 'me', 0, 10);
        blog(`혈액 갑옷 — 상태이상을 삼켜냈다 (HP −${baD})`, 'sys');
        const baDead = hitPlayerRaw(baD, {reason:'혈액 갑옷'});
        if(baDead) return;
      } else if(!b.statusImmune){
        if(fx.poison){ b.status.poison += fx.poison; fxNum('중독 +'+fx.poison, 'poison', 'me', 0, 10); }
        if(fx.bleed){ b.status.bleed += fx.bleed; fxNum('출혈 +'+fx.bleed, 'poison', 'me', 0, 10); }
        if(fx.petrify){ b.status.petrify += fx.petrify; fxNum('석화 +'+fx.petrify, 'poison', 'me', 0, 10); }
        if(fx.stun && Math.random() < fx.stun){ b.status.stun = 1; fxNum('기절!', 'block', 'me', 0, 10); blog(`${G.run.nm} 기절!`, 'sys'); }
      } else if(fx.poison || fx.bleed || fx.petrify || fx.stun){ fxNum('면역', 'block', 'me', 0, 10); }
      if(fx.atkDown && !b.bloodArmor){ b.buffs.atkDown = fx.atkDown; b.buffs.atkDownT = fx.buffTurns||2; }
      if(fx.buffAtk){ e.buffAtk = fx.buffAtk; e.buffAtkT = fx.buffTurns||3; blog(`${b.dark?'???':e.nm} — 공세 +${Math.round(fx.buffAtk*100)}%`, 'sys'); }
      if(fx.barrier){ e.barrier += fx.barrier; fxNum('방벽 +'+fx.barrier, 'block', 'foe'); }
      if(fx.healPct){
        const heal = Math.min(e.hpMax - e.hp, Math.round(e.hpMax * fx.healPct));
        e.hp += heal; if(heal>0){ fxNum('+'+heal, 'heal', 'foe'); blog(`${b.dark?'???':e.nm} — ${heal} 회복`, 'sys'); }
      }
      /* v5.18 — 적 기술 fx.lifesteal 구현: 이번 기술로 실제 가한 HP 피해만큼 적이 회복(박쥐·구울·망령 군주 등) */
      if(fx.lifesteal && e.hp>0 && e.hp<e.hpMax){
        const dealt = Math.max(0, b.enemyDealt||0);
        if(dealt > 0){
          const heal = Math.min(e.hpMax - e.hp, Math.max(1, Math.round(dealt * fx.lifesteal)));
          if(heal > 0){ e.hp += heal; fxNum('+'+heal, 'heal', 'foe'); blog(`${b.dark?'???':e.nm} — 흡혈로 ${heal} 회복`, 'sys'); }
        }
      }
      /* v5.18 — 적 기술 fx.defDown 구현: 플레이어의 방어력을 일정 턴 감소(몰락한 성기사왕 「성역 파괴」) */
      if(fx.defDown){
        const ddn = clamp(fx.defDown, 0, 0.9);
        b.buffs.defDown = Math.max(b.buffs.defDown||0, ddn); b.buffs.defDownT = Math.max(b.buffs.defDownT||0, fx.buffTurns||2);
        fxNum('방어 −'+Math.round(ddn*100)+'%', 'block', 'me', 0, 10);
        blog(`${b.dark?'???':e.nm} — 방어 −${Math.round(ddn*100)}% (${fx.buffTurns||2}턴)`, 'warn');
      }
      updateBattleHud();
    }
  }
  if(b.over || b.deadHandled || G.battle!==b) return;
  // 적 재생
  if(e.regen>0 && e.hp>0 && e.hp<e.hpMax){
    const h = Math.min(e.hpMax-e.hp, Math.round(e.hpMax*e.regen));
    e.hp += h; if(h>0){ fxNum('+'+h, 'heal', 'foe'); }
  }
  await wait(140);
  if(G.battle!==b || b.over || b.deadHandled) return;
  // ── 라운드 종료: 플레이어 DoT·화상 (v5.18 — 화상과 같은 방식으로 받는 피해 감소 dmgRed · 증가 dmgTaken을 모두 적용)
  if(b.status.stun>0){ /* 턴 스킵은 아래에서 */ }
  if(b.status.poison>0){
    const raw = Math.round(b.status.poison * poisonUnit(G.run.floor));
    const dmg = Math.max(1, Math.round(b.status.poison * poisonUnit(G.run.floor) * (1 - (b.dmgRed||0)) * (1 + (b.dmgTaken||0))));
    if(b.unholyBlood){                       // 부정한 피 — 중독 피해 대신 HP 회복
      const h = healPlayer(raw);
      fxNum('+'+h, 'heal', 'me', 0, 10); blog(`부정한 피 — 중독 대신 HP ${h} 회복`, 'sys');
      b.status.poison--; SFX.poison(); updateBattleHud();
      await wait(150);
      if(G.battle!==b || b.over) return;
      if(e.hp<=0){ await onEnemyDead(); return; }   // 계시 등으로 적이 쓰러졌을 때
    } else {
      fxNum(dmg, 'poison', 'me', 0, 10); blog(`중독 — ${dmg} 피해`, 'sys'); b.status.poison--; SFX.poison();
      const dead = hitPlayerRaw(dmg, {reason:'중독'});
      if(dead) return;
      await wait(150);
    }
  }
  if(b.status.bleed>0){
    const dmg = Math.max(1, Math.round(b.status.bleed * bleedUnit(G.run.floor) * (1 - (b.dmgRed||0)) * (1 + (b.dmgTaken||0))));
    fxNum(dmg, 'poison', 'me', 0, 10); blog(`출혈 — ${dmg} 피해`, 'sys'); b.status.bleed--;
    const dead = hitPlayerRaw(dmg, {reason:'출혈'});
    if(dead) return;
    await wait(150);
  }
  if(b.flame && !b.statusImmune){
    const dmg = Math.max(1, Math.round(b.hpMax*0.04*(1-b.dmgRed)*(1+(b.dmgTaken||0))));
    fxNum(dmg, 'dmg', 'me', 0, 12); blog(`화상 — ${dmg} 피해`, 'sys');
    const dead = hitPlayerRaw(dmg, {reason:'화상'});
    if(dead) return;
    await wait(150);
  }
  if(b.status.petrify >= 3){
    b.status.petrify = 0; b.status.stun = 1;
    banner('석화!', 'cyan'); blog(`${G.run.nm}이(가) 석화되었다!`, 'sys');
  }
  // 버프/디버프 턴 감소
  const bf = b.buffs;
  if(bf.atkUpT>0) bf.atkUpT--; if(bf.reflectT>0) bf.reflectT--; if(bf.evadeT>0) bf.evadeT--;
  if(bf.critAddT>0) bf.critAddT--; if(bf.trackT>0) bf.trackT--; if(bf.atkDownT>0) bf.atkDownT--;
  if(bf.defDownT>0) bf.defDownT--;
  if(b.immortalRageT>0) b.immortalRageT--;
  for(let k=0;k<e.moveCd.length;k++) if(e.moveCd[k]>0) e.moveCd[k]--;
  if(e.buffAtkT>0){ e.buffAtkT--; if(e.buffAtkT<=0) e.buffAtk = 0; }
  if(e.status.defDownT>0) e.status.defDownT--;
  if(e.status.atkDownT>0) e.status.atkDownT--;
  // 다음 턴
  b.turn++;
  b.freeLeft = 2;
  for(const s of G.run.skills){ if(s.cd>0) s.cd--; }
  /* 사혈의 저주 — 매 턴 모든 스킬 쿨타임 추가 −1 · 대가로 턴 종료마다 최대 HP 10% 사혈(비치명) */
  if(b.bloodCurse){
    for(const s of G.run.skills){ if(s.cd>0) s.cd = Math.max(0, s.cd - 1); }
    blog('사혈의 저주 — 모든 스킬 쿨타임 추가 −1', 'sys');
    if(!b.juggernaut){
      const drain = Math.min(Math.max(0, b.hp - 1), Math.round(b.hpMax * 0.10));
      if(drain > 0){
        b.hp -= drain;
        fxNum('사혈 -'+drain, 'dmg', 'me', 0, 10);
        blog(`사혈의 저주 — HP ${drain}를 흘렸다 (비치명)`, 'sys');
        updateBattleHud();
      }
    } else {
      blog('저거너트 — 사혈의 저주를 흘려보냈다.', 'sys');
    }
  }
  /* 생명력 — 전투가 길어지면(16턴+) 쌓인 생기가 흩어진다 */
  if(b.vitality && b.turn >= 16 && (G.run.vitalityStacks||0) > 0){
    G.run.vitalityStacks = 0;
    blog('생명력 — 전투가 길어져 쌓인 생기가 흩어졌다.', 'sys');
  }
  /* 신의 속도 — 턴 종료 시 무작위 기술 하나의 대기 시간이 1 더 줄어든다 */
  if(b.godSpeed){
    const cool = [];
    for(let i=0;i<G.run.skills.length;i++) if(G.run.skills[i].cd>0) cool.push(i);
    if(cool.length){
      const gi = pick(cool); G.run.skills[gi].cd--;
      blog(`신의 속도 — ${DATA.SKILLS[G.run.skills[gi].id].nm} 쿨타임 −1`, 'sys');
    }
  }
  // 역경 — HP가 낮을수록 쿨타임이 더 빨리 돈다
  if(b.adversity>0){
    const hpPct = b.hp / Math.max(1, b.hpMax);
    const extra = hpPct <= 0.25 ? 2 : (hpPct <= 0.5 ? 1 : 0);
    if(extra>0){
      for(const s of G.run.skills){ if(s.cd>0) s.cd = Math.max(0, s.cd - extra); }
      blog(`역경 — HP ${Math.round(hpPct*100)}%, 쿨타임 추가 −${extra}`, 'sys');
    }
  }
  updateBattleHud();
  if(b.status.stun>0){
    b.status.stun = 0;
    blog(`${G.run.nm} — 몸이 굳어 움직이지 못했다.`, 'sys');
    await wait(380);
    if(G.battle!==b || b.over || b.deadHandled) return;
    b.busy = true;
    await enemyPhase();
    return;
  }
  b.phase = 'player'; b.busy = false;
  updateBattleHud();
  if(canAuto()) scheduleAuto();
}

function enemyStrike(mv){
  const b = G.battle, e = b.e;
  /* v5.16 유령 걸음(실험실) · 암살자 그림자 보법 — 회피 합산 후 상한 75% */
  const evade = clamp(b.stats.dex*0.12 + (b.buffs.evadeT>0? b.buffs.evade*100 : 0) + (b.evadeAdd||0)*100, 0, 75);
  const hitChance = clamp(97 - evade, 25, 100);
  if(Math.random()*100 > hitChance){
    fxNum('회피!', 'miss', 'me', 0, 10); blog(`${mv.nm} — 회피했다.`, 'sys');
    return false;
  }
  /* 적 약화(atkDownT) — 플레이어 스킬(분쇄 강타 등)이 건 디버프가 적 공격력을 실제로 낮춘다 (최대 −70%) */
  const eWeak = (e.status && e.status.atkDownT > 0) ? clamp(e.status.atkDown || 0, 0, 0.7) : 0;
  let base = e.atk * ((mv.pwr||100)/100) * (1 + (e.buffAtk||0)) * (1 - eWeak) * rand(0.9,1.1);
  /* v5.18 — 적 기술 defDown(성역 파괴 등): 플레이어 방어력 감소 디버프 반영 */
  const pdef = Math.max(0, (b.stats.def||0) * (1 - ((b.buffs && b.buffs.defDownT>0) ? clamp(b.buffs.defDown||0, 0, 0.9) : 0)));
  let dmg = base * 100/(100 + pdef);
  dmg *= (1 - b.dmgRed) * (1 + (b.dmgTaken||0));
  dmg = Math.max(1, Math.round(dmg));
  if(b.majesty) dmg = Math.max(1, Math.round(dmg * 0.5));   // 위엄 — 적에게 받는 피해 절반
  if(b.berserk) dmg = Math.min(capNow(b).cap, dmg*2);   // 광전사 — 받는 피해 ×2
  const ePierce = !!(mv.fx && mv.fx.pierce) && !b.spiritBody;   // v5-7 영체(정신체) — 적의 관통 무시
  if(!ePierce && b.barrier>0){
    b.barrier--; fxNum('방벽!', 'block', 'me', 0, 8); blog(`${mv.nm} → 방벽이 완전히 막아냈다!`, 'sys'); SFX.block();
    updateBattleHud(); return false;
  }
  if(!ePierce && b.shield>0){
    const ab = Math.min(b.shield, dmg); b.shield -= ab; dmg -= ab;
    if(ab>0) fxNum('보호막 -'+ab, 'shield', 'me', 0, 12);
  }
  if(dmg>0){
    fxNum('-'+dmg, 'dmg', 'me', rint(-6,6), 0);
    blog(`${mv.nm} — <b>${dmg}</b> 피해`, 'enemy');
    const mw = document.getElementById('meWrap');
    if(mw){ mw.classList.remove('hit'); void mw.offsetWidth; mw.classList.add('hit'); }
    spawnSparks('me', 6, '#ff6a5a');
    SFX.hit();
    const ref = b.reflectBase + (b.buffs.reflectT>0? b.buffs.reflect : 0);
    const hpBeforeEv = Math.max(0, b.hp);
    const dead = hitPlayerRaw(dmg, {reason: mv.nm || '일반 공격', isCrit: false});
    /* v5.18 — 실제 가한 HP 피해 기록(적 기술 fx.lifesteal 계산용) */
    b.enemyDealt = (b.enemyDealt||0) + Math.max(0, Math.round(hpBeforeEv - Math.max(0, b.hp)));
    /* 거울 — 적에게 받은 직접 피해의 35%를 적에게 돌려준다 */
    if(!dead && b.mirror && e.hp>0 && dmg>0 && !b.over){
      const mr = Math.max(1, Math.round(dmg * 0.35));
      e.hp = Math.max(0, e.hp - mr);
      fxNum('거울 '+mr, 'reflect', 'foe', 0, 10);
      blog(`거울 — 받은 피해의 35% · ${mr} 피해를 되돌렸다`, 'crit');
      updateBattleHud();
      if(e.hp<=0){ onEnemyDead(); return true; }
    }
    if(ref>0 && e.hp>0 && !b.over){
      const rd = Math.max(1, Math.round(dmg*ref));
      e.hp = Math.max(0, e.hp - rd);
      fxNum('반사 '+rd, 'reflect', 'foe', 0, 8); blog(`반사 — ${rd} 피해`, 'sys');
      updateBattleHud();
      if(e.hp<=0){ onEnemyDead(); return true; }
    }
    if(dead) return true;
    // 눈에는 눈 — 피격되면 확률로 반격
    if(b.eyeForEye>0 && e.hp>0 && !b.over && Math.random()*100 < b.eyeForEye){
      const stp = b.stats; const atkStat = Math.max(stp.str, stp.dex, stp.int, stp.fai);
      const cd = Math.max(1, Math.round(atkStat * 0.8 * 100/(100 + Math.max(0, e.def))));
      e.hp = Math.max(0, e.hp - cd);
      fxNum('반격 '+cd, 'crit', 'foe', 0, 12); blog(`눈에는 눈 — 반격! ${cd} 피해`, 'crit');
      updateBattleHud();
      if(e.hp<=0){ onEnemyDead(); return true; }
    }
    // 반격의 룬 — 피격 시 확률로 반격 (눈에는 눈과 같은 방식, 방어 무시는 룬 defIgnore 반영)
    if(b.counter>0 && e.hp>0 && !b.over && Math.random()*100 < b.counter){
      const stp = b.stats; const atkStat = Math.max(stp.str, stp.dex, stp.int, stp.fai);
      let cdef = e.def * (e.status.defDownT>0? (1 - e.status.defDown) : 1);
      if(b.defIgnore>0) cdef *= (1 - b.defIgnore);
      const cd = Math.max(1, Math.round(atkStat * 0.8 * 100/(100 + Math.max(0, cdef))));
      e.hp = Math.max(0, e.hp - cd);
      fxNum('반격 '+cd, 'crit', 'foe', 0, 12); blog(`반격의 룬 — 반격! ${cd} 피해`, 'crit');
      updateBattleHud();
      if(e.hp<=0){ onEnemyDead(); return true; }
    }
    // v5.16 복수의 이빨(실험실 부품) — 피격 시 확률로 반격 (파갑의 인장 defIgnore 반영)
    if(b.labCounter>0 && e.hp>0 && !b.over && Math.random()*100 < b.labCounter){
      const stp = b.stats; const atkStat = Math.max(stp.str, stp.dex, stp.int, stp.fai);
      let cdef = e.def * (e.status.defDownT>0? (1 - e.status.defDown) : 1);
      if(b.defIgnore>0) cdef *= (1 - b.defIgnore);
      const cd = Math.max(1, Math.round(atkStat * 0.8 * 100/(100 + Math.max(0, cdef))));
      e.hp = Math.max(0, e.hp - cd);
      fxNum('반격 '+cd, 'crit', 'foe', 0, 12); blog(`복수의 이빨 — 반격! ${cd} 피해`, 'crit');
      updateBattleHud();
      if(e.hp<=0){ onEnemyDead(); return true; }
    }
  }
  updateBattleHud();
  return false;
}

async function skipTurn(){
  const b = G.battle;
  if(!b || b.busy || b.over || b.phase!=='player') return;
  b.busy = true; clearTimeout(G.autoTimer);
  blog(`${G.run.nm} — 숨을 고른다. 적이 다가온다.`, 'sys');
  await wait(200);
  if(G.battle!==b || b.over) return;
  await enemyPhase();
}

async function onEnemyDead(){
  const b = G.battle; if(!b || b.deadHandled) return;
  b.deadHandled = true;
  const e = b.e; b.phase = 'over';
  if(typeof fxFoeDown === 'function') fxFoeDown();
  updateBattleHud();
  await wait(180);
  if(Boolean(e.agony) && e.agony>0){
    if(b.ignoreAgony){
      blog('단말마 무시 — 폭발이 침묵했다.', 'sys');
      await wait(240);
    } else if(b.juggernaut){
      blog('저거너트 — 단말마가 칼끝에서 흩어졌다.', 'sys');
      fxNum('무시', 'block', 'me', 0, -6);
      await wait(240);
    } else {
      banner('단말마!', 'red'); SFX.agony(); flashWhite();
      if(typeof fxAgony === 'function') fxAgony();
      await wait(280);
      if(b.barrier>0){
        b.barrier--; fxNum('방벽이 삼켰다', 'block', 'me', 0, -12);
        blog('단말마 — 방벽이 폭발을 삼켰다!', 'sys'); SFX.block(); updateBattleHud();
        await wait(280);
      } else {
        let dmg = Math.round(e.hpMax * e.agony * (1 - b.dmgRed));
        dmg = Math.max(1, dmg);
        dmg = Math.min(dmg, capNow(b).cap);
        fxNum('단말마 '+dmg, 'agony', 'me', 0, -4);
        blog(`${b.dark?'???':e.nm}의 단말마! — <b>${dmg}</b> 피해`, 'crit');
        const dead = hitPlayerRaw(dmg, {reason:'단말마 폭발'});
        await wait(300);
        if(dead) return;
      }
    }
  }
  /* 혼을 먹는 자 — 적을 죽일 때마다 HP를 전부 회복한다(단말마 폭발 뒤) */
  if(b.soulEater && !b.over && b.hp > 0 && b.hp < b.hpMax){
    const beforeSE = b.hp;
    const limSE = Math.min(b.hpMax, capNow(b).cap);
    healPlayer(limSE - b.hp);
    const gainSE = b.hp - beforeSE;
    if(gainSE > 0){
      fxNum('+'+fmt(gainSE), 'heal', 'me', 0, 10);
      blog(`혼을 먹는 자 — 적의 혼을 삼켜 HP ${fmt(gainSE)} 완전 회복`, 'crit');
      updateBattleHud();
      await wait(140);
    }
  }
  victory();
}

function computeDrop(e, b){
  const F = G.run.floor;
  if(e.kind==='corpse' && e.corpseItem) return JSON.parse(JSON.stringify(e.corpseItem));
  const rw = (b && b.room && b.room.reward) || null;      // v5-10 — 보상 방 배지
  const gearRoom = rw === 'gear';
  const guaranteed = (e.kind==='boss' || e.kind==='elite' || e.kind==='calamity') || gearRoom;
  /* v5-10 — 일반 전투 드롭 0.42 → 0.12(보상 방 없음). [⚔ 장비] 보상 방은 100% 확정 + 등급 소폭 보너스 */
  let chance = e.kind==='battle'? (gearRoom? 1 : 0.12) : 1;
  if(b && b.tags && b.tags.includes('tomb')) chance += 0.2;
  if(b && b.dropBonus) chance += b.dropBonus;
  if(!guaranteed && Math.random() > chance) return null;
  /* v5.16 운명의 주사위(실험실) — 전설·고유 드롭 행운 +20%~ (고유 확률과 전설 가중치에 곱연산) */
  const luckMul = 1 + ((b && b.stats && b.stats.lab && b.stats.lab.luckPct) || 0);
  let rarity;
  const uq = uniqueDropChance(e, F) * luckMul;
  if(uq>0 && Math.random() < uq) rarity = 4;         // 고유(★★★★★) — 전설 위 최상위
  else if(e.kind==='calamity') rarity = 3;
  else if(e.kind==='boss') rarity = F>=20? 3 : 2;
  else if(e.kind==='elite') rarity = rollRarity(F, 1, luckMul);
  else rarity = rollRarity(F, ((gearRoom || (b && b.tags && (b.tags.includes('tomb') || b.tags.includes('trace'))))? 1 : 0) + (gearRoom? 1 : 0), luckMul);
  return genItem(F, {rarity});
}

function victory(){
  const b = G.battle; if(!b) return;
  const e = b.e, r = G.run;
  if(b.victoryDone) return;
  b.victoryDone = true; b.over = true; b.busy = true; b.phase = 'over';
  r.hp = Math.max(1, b.hp);
  /* 보호막 유지 — 전투가 끝나도 남은 보호막을 다음 전투로 이어 간다 */
  r.savedShield = b.keepShield ? Math.max(0, Math.round(b.shield||0)) : 0;
  r.kills++; P.stats.kills++; P.stats.best = Math.max(P.stats.best||0, r.floor);
  /* v5.16 현자의 기억(실험실) — 경험치 획득 증가 */
  const xpMul = 1 + ((b.stats && b.stats.lab && b.stats.lab.xpPct) || 0);
  const xp = Math.round((e.xp||0) * xpMul);
  const soulMul = (1 + (b.stats.lab.soulPct||0)) * (1 + (b.soulPct||0));
  const sGain = Math.round((e.souls||0) * soulMul);
  r.xp += xp; r.souls += sGain; P.souls += sGain;
  saveSouls(); saveStats();
  const lvBefore = r.lv;
  while(r.xp >= xpNext(r.lv)){ r.xp -= xpNext(r.lv); levelUp(); }
  const lvUps = r.lv - lvBefore;
  if(lvUps>0){ banner('LEVEL UP', 'gold'); blog(`LEVEL UP! Lv.${r.lv}`, 'crit'); }
  G.queue = [];
  const drop = computeDrop(e, b);
  if(drop) G.queue.push(()=> showLoot(drop, e.kind==='corpse'? 'corpse' : 'drop'));
  /* 계약·룬 드롭 — 보스 확정권은 높게, 정예·재앙은 드물게 (v5-10: 정예 0.08 → 0.04 · 보상 방에서 확정 획득) */
  const rw = (b.room && b.room.reward) || null;
  let crChance = 0;
  if(e.kind==='boss') crChance = 0.45;
  else if(e.kind==='calamity') crChance = 0.20;
  else if(e.kind==='elite') crChance = 0.04;
  if(crChance > 0 && Math.random() < crChance) G.queue.push(()=> dropContractOrRune(e.kind));
  /* v5-10 — 보상 방 배지 확정 지급 */
  if(rw==='skill') G.queue.push(()=> showSkillPick('room'));
  else if(rw==='rune') G.queue.push(()=> dropContractOrRune('room', 'rune'));
  else if(rw==='contract') G.queue.push(()=> dropContractOrRune('room', 'contract'));
  /* v5-10 — 레벨업 스킬 선택은 매 레벨업 → 3레벨마다(3·6·9·12… 통과 시)만. 그 사이는 [📜 스킬] 보상 방에서 */
  const skUps = Math.floor(r.lv/3) - Math.floor(lvBefore/3);
  for(let k=0;k<Math.min(skUps, lvUps);k++) G.queue.push(()=> showSkillPick('levelup'));
  const lines = [
    ['처치', b.dark? '???' : e.nm],
    ['경험치', '+'+xp+' XP'+(lvUps? ` · LEVEL UP! Lv.${r.lv}` : '')],
    ['영혼석', '+'+sGain+' ◆'],
  ];
  if(rw && DATA.ROOM_REWARDS[rw]) lines.push(['보상 방', DATA.ROOM_REWARDS[rw].ico+' '+DATA.ROOM_REWARDS[rw].nm+' — '+DATA.ROOM_REWARDS[rw].desc]);
  if(e.kind==='boss') lines.push(['격파', '층계의 지배자가 쓰러졌다']);
  if(e.kind==='boss'){
    const reg = DATA.regionOf(r.floor);
    if(reg && r.floor === reg.to){
      const nxt = DATA.nextRegion(reg.id);
      if(nxt && unlockRegion(nxt.id)){
        lines.push(['해금', '새 지역 — '+nxt.nm+' ('+nxt.from+'층~)']);
        banner('새 지역 해금!', 'gold'); toast('새 지역 해금 — '+nxt.nm);
      }
    }
  }
  if(b.tags.includes('flame')) lines.push(['화염', '방을 빠져나왔다']);
  G.event = {kind:'victory', title: e.kind==='boss'? '지배자 격파' : '전투 종료', lines, next: runQueue};
  G.scr = 'event';
  render();
  scheduleEventAuto();
}

/* ═══════════ Batch 3 — 계약·룬 획득 / 뽑기 / 장착 / 확정 강화 ═══════════ */
const CR_TIER_W = {C:40, B:30, A:20, S:8, U:2};
const CR_DRAW_COST = 100;
const CR_UPGRADE_COST = 120;   // v5.16 — 확정 강화는 단계별 비용 DATA.labUpgradeCost(curLv) (1→2 ◆120 · 2→3 ◆160 · 3→4 ◆240 · 4→5 ◆360)
function contractStore(kind){ return kind==='contract'? P.contracts : P.runes; }
function saveCrStore(kind){ if(kind==='contract') saveContracts(); else saveRunes(); }
function crDef(kind, id){ return kind==='contract'? DATA.CONTRACT_MAP[id] : DATA.RUNE_MAP[id]; }
function crList(kind){ return kind==='contract'? DATA.CONTRACTS : DATA.RUNES; }
function crOwnedLv(kind, id){ return contractStore(kind).owned[id]||0; }
function crName(kind){ return kind==='contract'? '계약' : '룬'; }
function crKeyPrefix(kind){ return kind==='contract'? 'c:' : 'r:'; }
/* ── v5-3 — 등반 시작 전 계약·룬 미리 선택 (bt_start_cr_v1 · 마지막 선택을 다음 등반에도 기억) ── */
function crOwnedCount(kind){
  const o = contractStore(kind).owned || {}; let n = 0;
  for(const k in o) if((o[k]||0) > 0) n++;
  return n;
}
/* 저장된 선택이 아직 보유 중(레벨>0)일 때만 유효 — 아니면 안전하게 null(없음) */
function startCrChosen(kind){
  const id = kind==='contract'? G.startContract : G.startRune;
  if(!id || !crDef(kind, id) || !crOwnedLv(kind, id)) return null;
  return id;
}
function setStartCr(kind, id){
  if(kind==='contract') G.startContract = id || null; else G.startRune = id || null;
  LS.set('bt_start_cr_v1', {contract: G.startContract || null, rune: G.startRune || null});
}
/* 시작 화면용 컴팩트 칩 — 오른쪽 위 계약·룬 슬롯(xBtn)과 같은 모양 */
function startCrChipHtml(kind){
  const kn = crName(kind), glyph = kind==='contract'? '◆' : '✦';
  const id = startCrChosen(kind);
  if(!id){
    const none = crOwnedCount(kind) > 0;
    return `<button class="xBtn empty none" data-act="startCrPick" data-kind="${kind}" aria-label="${kn} ${none? '없음 — 눌러서 고르기' : '없음 (보스·실험실 해금)'}">
      <span class="xIco">${glyph}</span>
      <span class="xTx"><b><em class="xK">${kn}</em></b><small>${none? '없음 · 눌러서 고르기' : '없음 (보스·실험실 해금)'}</small></span>
    </button>`;
  }
  const def = crDef(kind, id), lv = crOwnedLv(kind, id), T = DATA.TIERS[def.tier];
  const line0 = def.lines(lv)[0] || '';
  return `<button class="xBtn ${kind==='contract'?'xc':'xr'} tier-${def.tier}" data-act="startCrPick" data-kind="${kind}" style="border-color:${T.col}99" aria-label="${kn} ${def.nm} (${T.nm} ${T.stars}성) Lv.${lv} — 눌러서 변경">
    <span class="xIco" style="color:${T.col};border-color:${T.col}">${glyph}<i>${T.k}</i></span>
    <span class="xTx"><b><em class="xK" style="color:${T.col}">${kn}</em> <span style="color:${T.col}">${def.nm}</span> <em class="xLv">Lv.${lv}</em></b><small>${line0}</small></span>
  </button>`;
}
function crGrant(kind, id, opts){
  opts = opts||{};
  const store = contractStore(kind); const all = crList(kind);
  let def = id? crDef(kind, id) : null;
  if(!def){ def = weighted(all.map(x=>({ref:x, w:CR_TIER_W[x.tier]||10}))).ref; }
  const cur = store.owned[def.id]||0;
  let res;
  if(cur===0){ store.owned[def.id]=1; res={def, lv:1, isNew:true, maxed:false}; }
  else if(cur < DATA.CR_MAX){ store.owned[def.id]=cur+1; res={def, lv:cur+1, isNew:false, maxed:false}; }
  else { res={def, lv:cur, isNew:false, maxed:true}; }
  saveCrStore(kind);
  markSeen('cr', crKeyPrefix(kind)+def.id);
  if(G.run && !opts.noEquip){   // v5-4 — Lv.3/3 최대 강화 중복이라도 슬롯이 비어 있으면 자동 장착
    if(kind==='contract' && !G.run.contract){ G.run.contract=def.id; saveRun(); res.autoEq=true; }
    if(kind==='rune' && !G.run.rune){ G.run.rune=def.id; saveRun(); res.autoEq=true; }
  }
  return res;
}
function crResText(kind, res){
  const k = crName(kind);
  if(res.maxed) return `${k} ${res.def.nm} 최대 강화(Lv.${DATA.CR_MAX}) — 이미 보유 중${res.autoEq? ' (자동 장착)':''}`;
  if(res.isNew) return `새 ${k}: ${res.def.nm}${res.autoEq? ' (자동 장착)':''}`;
  return `${k} 강화: ${res.def.nm} Lv.${res.lv}${res.autoEq? ' (자동 장착)':''}`;
}
function equipCr(kind, id){
  if(!G.run) return false;
  if(!crOwnedLv(kind, id)) return false;
  const key = kind==='contract'? 'contract' : 'rune';
  if(G.run[key] === id){ G.run[key] = null; toast(crName(kind)+' 해제'); }
  else { G.run[key] = id; toast(crName(kind)+' 장착: '+crDef(kind, id).nm); }
  const st = totalStats(); if(G.run.hp > st.hpMax) G.run.hp = st.hpMax;   // 최대 HP −10% 계약 장착 시 현재 HP도 즉시 맞춘다
  saveRun(); return true;
}
/* 보스·정예·보물·도박 방 드롭 — 획득 결과 화면 (v5-10: 보상 방에서 kind 강제 가능) */
function dropContractOrRune(src, forceKind){
  const kind = (forceKind==='contract' || forceKind==='rune')? forceKind : (Math.random()<0.5? 'contract' : 'rune');
  const res = crGrant(kind);
  SFX.levelup(); toast(crResText(kind, res));
  const T = DATA.TIERS[res.def.tier];
  const lines = [
    [crName(kind), `${res.def.nm} · ${T.nm} ${T.star}`],
    ['상태', res.maxed? `최대 강화(Lv.${DATA.CR_MAX}) — 이미 보유 중${res.autoEq? ' (자동 장착)':''}` : (res.isNew? `새로 해금 · Lv.1${res.autoEq? ' (자동 장착)':''}` : `Lv.${res.lv}로 강화${res.autoEq? ' (자동 장착)':''}`)],
  ];
  for(const ln of res.def.lines(res.lv)) lines.push(['효과', ln]);
  G.event = {kind:'cr', title: kind==='contract'? '계약 획득' : '룬 획득', lines, next: runQueue};
  G.battle = null; G.scr = 'event'; render();
}
/* 실험실 계약/룬 뽑기 (◆100) */
function doCrDraw(kind){
  if(P.souls < CR_DRAW_COST){ toast('영혼석이 부족하다'); return; }
  /* v5-8 hotfix — 뽑기 비용(◆100)을 먼저 차감한 뒤 만렙 중복이면 40 ◆ 환급(순 −60 ◆, labDraw 와 동일).
     (이전에는 차감 전에 +40 ◆ 환급 → 만렙 중복 뽑기로 영혼석이 무한히 늘어나는 버그) */
  P.souls -= CR_DRAW_COST;
  const store = contractStore(kind); const all = crList(kind);
  const trial = weighted(all.map(x=>({ref:x, w:CR_TIER_W[x.tier]||10}))).ref;
  if((store.owned[trial.id]||0) >= DATA.CR_MAX){
    P.souls += 40; saveSouls(); SFX.coin(); toast(`${trial.nm} 최대 강화 — 40 ◆ 환급`); render(); return;
  }
  const res = crGrant(kind, trial.id);
  saveSouls(); SFX.levelup(); toast(crResText(kind, res));
  render();
}
/* 실험실 확정 강화 — 부품/계약/룬을 운 없이 Lv+1 (v5.16: 최대 Lv.5 · 단계별 비용 ◆120/160/240/360) */
function doLabUpgrade(kind, id){
  if(kind==='part'){
    const cur = P.lab.owned[id]||0; const def = DATA.LAB.find(l=>l.id===id); if(!def) return;
    if(!cur){ toast('아직 없는 부품이다'); return; }
    if(cur >= DATA.LAB_MAX_LV){ toast(`이미 최대 강화(Lv.${DATA.LAB_MAX_LV})다`); return; }
    const cost = DATA.labUpgradeCost(cur);
    if(P.souls < cost){ toast(`영혼석이 부족하다 (◆${cost} 필요)`); return; }
    P.souls -= cost; P.lab.owned[id] = cur+1; saveSouls(); saveLab(); SFX.levelup();
    toast(`${def.nm} Lv.${cur+1} 확정 강화! (◆${cost})`); render(); return;
  }
  const store = contractStore(kind); const cur = store.owned[id]||0; const def = crDef(kind, id); if(!def) return;
  if(!cur){ toast(`아직 없는 ${crName(kind)}다`); return; }
  if(cur >= DATA.CR_MAX){ toast(`이미 최대 강화(Lv.${DATA.CR_MAX})다`); return; }
  const cost = DATA.labUpgradeCost(cur);
  if(P.souls < cost){ toast(`영혼석이 부족하다 (◆${cost} 필요)`); return; }
  P.souls -= cost; store.owned[id] = cur+1; saveSouls(); saveCrStore(kind); SFX.levelup();
  toast(`${def.nm} Lv.${cur+1} 확정 강화! (◆${cost})`); render();
}

/* ─────────── 자동 전투/등반 ─────────── */
function clearAutoTimer(){ clearTimeout(G.autoTimer); G.autoTimer = null; }
/* 자동이 지금 움직여도 되는 상태인가 — 사용자 토글 ON · 모달 대기 아님 · 일시정지 아님 */
function canAuto(){ return !!G.auto && !G.autoHold && !G.autoPaused; }
/* 메뉴 "방 자동 이동" 토글(기본 꺼짐 = 직접 고름). 켜면 방·이벤트·화톳불/제단/시체도 자동 진행 */
function autoFlow(){ return !P.autoCfg.stopRoom; }
function scheduleAutoChoice(fn, ms){
  if(!canAuto()) return;
  clearAutoTimer();
  G.autoTimer = setTimeout(()=>{ G.autoTimer = null; if(canAuto()) fn(); }, ms || 460/G.spd);
}
function scheduleAuto(){
  if(!canAuto()) return;
  clearAutoTimer();
  if(!G.battle) return;
  G.autoTimer = setTimeout(()=>{ G.autoTimer = null; autoBattleStep(); }, 380/G.spd);
}
function autoBattleStep(){
  if(!canAuto()) return;
  const b = G.battle;
  if(G.scr!=='battle' || !b) return;
  if(b.over) return;
  // 바쁘거나 적 턴이면 버리지 않고 다시 예약 — 자동이 영구 정지하지 않게
  if(b.busy || b.phase!=='player'){ scheduleAuto(); return; }
  const idx = bestSkillIdx();
  if(idx<0){ skipTurn(); return; }   // 스킬 전부 쿨타임 → 자동 턴 넘김
  doCast(idx, {});
}
function kickAuto(){
  if(!canAuto()) return;
  if(G.scr==='battle'){ scheduleAuto(); }
  else if(G.scr==='room'){ checkAutoRoom(); }
  else if(G.scr==='event'){ if(autoFlow()) scheduleEventAuto(); }
  else if(G.scr==='loot'){ if(!P.autoCfg.stopLoot) scheduleAutoChoice(autoLoot); }
  else if(G.scr==='skillpick'){ if(G.skPick && (G.skPick.mode==='pick' || G.skPick.mode==='dup') && !P.autoCfg.stopSkill) scheduleAutoChoice(autoSkillPick); }
  else if(G.scr==='bonfire'){ if(autoFlow()) scheduleAutoChoice(autoBonfire); }
  else if(G.scr==='altar'){ if(autoFlow()) scheduleAutoChoice(()=>ACT.altarPick({o:'0'})); }
  else if(G.scr==='corpse'){ if(autoFlow()) scheduleAutoChoice(()=>ACT.corpseTake()); }
  else if(G.scr==='dice'){ if(autoFlow() && G.dice){ if(G.dice.phase==='choose') scheduleAutoChoice(()=>ACT.diceChoice({o:'1'})); else if(G.dice.phase==='result') scheduleAutoChoice(()=>ACT.diceNext()); } }
}
/* 자동 감시자 — 타이머가 어디서든 유실돼도 0.45초 안에 다시 깨운다.
   기본 설정(stopRoom/stopLoot/stopSkill=true)에서는 room·event·loot·skillpick·bonfire·altar·corpse에서
   아무것도 하지 않는다 — 사용자가 직접 고를 때까지 기다린다 */
function autoWatchdog(){
  if(!canAuto() || G.autoTimer || G.isDetail) return;
  if(G.scr==='battle'){
    const b = G.battle; if(!b || b.over || b.busy || b.phase!=='player') return;
    scheduleAuto();
  } else if(G.scr==='room'){
    if(autoFlow() && G.tree) checkAutoRoom();
  } else if(G.scr==='event'){
    if(autoFlow() && G.event) scheduleAutoChoice(()=>continueEvent());
  } else if(G.scr==='bonfire'){
    if(autoFlow()) scheduleAutoChoice(autoBonfire);
  } else if(G.scr==='altar'){
    if(autoFlow()) scheduleAutoChoice(()=>ACT.altarPick({o:'0'}));
  } else if(G.scr==='corpse'){
    if(autoFlow()) scheduleAutoChoice(()=>ACT.corpseTake());
  } else if(G.scr==='dice'){
    if(autoFlow() && G.dice && !G.autoTimer){ if(G.dice.phase==='choose') scheduleAutoChoice(()=>ACT.diceChoice({o:'1'})); else if(G.dice.phase==='result') scheduleAutoChoice(()=>ACT.diceNext()); }
  } else if(G.scr==='loot'){
    if(G.loot && !P.autoCfg.stopLoot) scheduleAutoChoice(autoLoot);
  } else if(G.scr==='skillpick'){
    if(G.skPick && (G.skPick.mode==='pick' || G.skPick.mode==='dup') && !P.autoCfg.stopSkill) scheduleAutoChoice(autoSkillPick);
  }
}
function bestSkillIdx(){
  const b = G.battle, r = G.run, e = b.e;
  if(!b || !e) return -1;
  let best=-1, bestScore=-1e9;
  for(let i=0;i<5;i++){
    const s = r.skills[i]; if(!s) continue;
    if(s.cd>0 || b.seals.includes(i)) continue;
    const sk = DATA.SKILLS[s.id]; const f = sk.fx||{};
    let sc = 0;
    const hpPct = b.hp / b.hpMax;
    if(f.healPct){ sc = hpPct < 0.55 ? 620 + f.healPct*600 : 5; }
    else if(f.barrier && !sk.pwr){ sc = (b.barrier===0 && (e.kind==='boss'||e.kind==='elite'||e.kind==='calamity'||b.dark))? 480 : 20; }
    else if(f.evade || f.reflect){ sc = 150 + (e.atk > b.hpMax*0.14 ? 140 : 0) + (b.buffs.reflectT>0||b.buffs.evadeT>0? -120:0); }
    else if(f.buffAtk){ sc = b.buffs.atkUpT>0? 5 : 330; }
    else {
      sc = DATA.skillPow(sk, s.lv) * (sk.hits||1);
      if(f.pierce && (e.barrier>0 || e.shield>0 || e.def>60)) sc *= 1.35;
      if(f.poison) sc += 55*f.poison;
      if(f.bleed) sc += 35*f.bleed;
      if(f.stun) sc += f.stun*90;
      if(f.execute) sc *= 1 + (1-e.hp/Math.max(1,e.hpMax))*0.6;
      if(sk.first) sc += 25;
    }
    /* v5.18 — 장기전 자동 고착 방지: 30턴을 넘긴 전투에서는 회복·방벽(비공격)보다 공격 스킬을 우선해 자동 전투가 제자리걸음하지 않게 한다 */
    if(b.turn >= 24 && (sk.pwr === 0 || f.healPct)) sc *= 0.15;
    if(sc > bestScore && sc > 0){ bestScore = sc; best = i; }
  }
  return best;
}
function autoLoot(){
  if(G.scr!=='loot' || !G.loot) return;
  const L = G.loot, cur = L.old;
  const v = lootVerdict(L.item, cur);
  if(v.blocked){ doLootKeep(); return; }          // 빌드 주의 — 자동으로 위험한 장착을 하지 않는다
  /* v5-11 — 낡은 .score 대신 실시간 점수(lootVerdict가 방금 계산한 newScore/oldScore)로 비교 */
  if(!cur || v.newScore > v.oldScore) doLootTake(); else doLootKeep();
}
function autoSkillPick(){
  if(G.scr!=='skillpick' || !G.skPick) return;
  const sp = G.skPick;
  if(sp.mode==='dup'){ ACT.skSlot({i:String(sp.slot)}); return; }
  if(sp.mode!=='pick') return;
  const nv = evalSkill(sp.skillId, 1);
  let weak=-1, weakVal=1e18;
  for(let i=0;i<5;i++){
    const s = G.run.skills[i]; const v = evalSkill(s.id, s.lv);
    if(v < weakVal){ weakVal = v; weak = i; }
  }
  if(weak>=0 && nv > weakVal*1.08) ACT.skSlot({i:String(weak)}); else ACT.skPass({});
}
function autoBonfire(){
  if(G.scr!=='bonfire') return;
  const b = G.battle; // null
  const st = totalStats(); const hpPct = G.run.hp / st.hpMax;
  if(hpPct < 0.6){ ACT.bonfireHeal({}); return; }
  // 스킬 강화: 가장 낮은 lv 슬롯
  let low = 0;
  for(let i=1;i<5;i++){ if(G.run.skills[i].lv < G.run.skills[low].lv) low = i; }
  if(G.run.skills[low].lv >= 5){ ACT.bonfireHeal({}); return; }
  ACT.bonfireSlot({i:String(low)});
}
function checkAutoRoom(){
  // 기본 설정(stopRoom=true)에서는 방을 절대 자동으로 고르지 않는다 — 사용자가 방 카드를 직접 누른다
  if(G.scr!=='room' || !canAuto() || !autoFlow()) return;
  clearAutoTimer();
  G.autoTimer = setTimeout(()=>{
    G.autoTimer = null;
    if(G.scr!=='room' || !canAuto() || !autoFlow() || !G.tree) return;
    const pair = (G.tree.pair||[]).filter(Boolean);
    if(pair.some(rm=>rm.tags && rm.tags.includes('boss')) && P.autoCfg.stopBoss){
      if(G.autoStopNoted !== G.run.floor){ G.autoStopNoted = G.run.floor; toast('보스 앞 — 방을 직접 고르시오'); }
      return;
    }
    const side = pickAutoSide();
    if(side) ACT.chooseRoom({side});
  }, 420/G.spd);
}
function pickAutoSide(){
  const t = G.tree; const opts = [];
  if(t.pair[0]) opts.push({room:t.pair[0], side:'l'});
  if(t.pair[1]) opts.push({room:t.pair[1], side:'r'});
  if(!opts.length) return null;
  const r = G.run; const hpPct = r.hp / totalStats().hpMax;
  const score = rm => {
    const g = rm.tags||[];
    if(g.includes('secret')) return 95;
    if(g.includes('bonfire')) return hpPct < 0.6? 100 : 52;
    if(g.includes('treasure')) return 90;
    if(g.includes('corpse')) return 72;
    if(g.includes('altar')) return 66;
    if(g.includes('dice')) return hpPct > 0.75? 62 : 26;
    if(g.includes('boss')) return 40;
    if(g.includes('calamity')) return 18;
    if(g.includes('tomb')) return hpPct > 0.7? 58 : 28;
    return 50;
  };
  opts.sort((a,b)=>score(b.room)-score(a.room));
  return opts[0].side;
}

/* ═══════════ 스킬 · 장비 상세 모달 ═══════════ */
function skillStatRef(){
  if(G.run){ const st = totalStats(); return {str:st.str, dex:st.dex, int:st.int, fai:st.fai, def:st.def, hpMax:st.hpMax, crit:st.crit}; }
  const j = DATA.JOB_MAP[G.selJob] || DATA.JOBS[0];
  return {str:j.st.str, dex:j.st.dex, int:j.st.int, fai:j.st.fai, def:j.def, hpMax:j.hp, crit:r1(5+j.st.dex*0.12)};
}
/* v5.18 — 스킬 레벨 스케일(fx) 계산: 실제 시전(resolvePlayerSkill) · 점수(evalSkillParts) · 모든 UI 문구가 이 함수 하나를 쓴다.
   · 회복 healPct +5%p/Lv (기존 규칙) · 보호막 shieldPct +2%p/Lv
   · 반사 reflect +4%p/Lv · 회피 evade +4%p/Lv
   · 위력(pwr)이 없는 버프형의 공세 buffAtk +5%p/Lv
   · 위력(pwr)이 없는 방어형의 방벽 barrier +1은 Lv.3·Lv.5마다 — Lv.1~5에서 아무 변화가 없던 8종(blessWall·arcane·shadow·scales·sanctuary·grace·reflectPlate·valkshield)이 자란다 */
function skillFxAt(sk, lv){
  const base = sk.fx || {};
  const o = Object.assign({}, base);
  const k = Math.max(0, (lv||1) - 1);
  if(!k) return o;
  const pwr = sk.pwr || 0;
  if(o.healPct) o.healPct = o.healPct + 0.05*k;
  if(o.shieldPct) o.shieldPct = Math.round((o.shieldPct + 0.02*k)*1000)/1000;
  if(o.reflect) o.reflect = Math.round((o.reflect + 0.04*k)*1000)/1000;
  if(o.evade) o.evade = Math.round((o.evade + 0.04*k)*1000)/1000;
  if(!pwr && o.buffAtk) o.buffAtk = Math.round((o.buffAtk + 0.05*k)*1000)/1000;
  if(!pwr && o.barrier) o.barrier = o.barrier + Math.floor(k/2);
  return o;
}
function skillNumbers(id, lv){
  lv = lv||1;
  const sk = DATA.SKILLS[id]; const f = skillFxAt(sk, lv); const st = skillStatRef();
  const floor = G.run? G.run.floor : 1;
  const m = 1 + 0.25*(lv-1);
  const stat = st[sk.st]||0;
  const hits = sk.hits||1;
  const perHit = Math.round(stat * (sk.pwr||0)/100 * m);
  const healPct = f.healPct||0;
  return {
    stat, m, hits, perHit, total: perHit*hits,
    healPct, heal: f.healPct? Math.round(st.hpMax*healPct) : 0,
    shield: f.shieldPct? Math.round(st.hpMax*f.shieldPct) : 0,
    barrier: f.barrier||0,
    poisonDmg: f.poison? Math.round(f.poison*poisonUnit(floor)) : 0,
    bleedDmg: f.bleed? Math.round(f.bleed*bleedUnit(floor)) : 0,
    hpMax: st.hpMax, floor
  };
}
function skillTagsArr(sk, lv){
  const f = skillFxAt(sk, lv||1); const t = [];
  if(sk.hits>1) t.push(sk.hits+'연타');
  if(sk.first) t.push('선제');
  if(f.pierce) t.push('관통');
  if(f.track) t.push('추적');
  if(f.lifesteal) t.push('흡혈 '+Math.round(f.lifesteal*100)+'%');
  if(f.healPct) t.push('HP 회복 '+Math.round(f.healPct*100)+'%');
  if(f.shieldPct) t.push('보호막 '+Math.round(f.shieldPct*100)+'%');
  if(f.barrier) t.push('방벽 +'+f.barrier);
  if(f.poison) t.push('중독 '+f.poison+'중첩');
  if(f.bleed) t.push('출혈 '+f.bleed+'중첩');
  if(f.petrify) t.push('석화 '+f.petrify);
  if(f.stun) t.push('기절 '+Math.round(f.stun*100)+'%');
  if(f.buffAtk) t.push('공세 +'+Math.round(f.buffAtk*100)+'%');
  if(f.reflect) t.push('반사 +'+Math.round(f.reflect*100)+'%');
  if(f.evade) t.push('회피 +'+Math.round(f.evade*100)+'%');
  if(f.critAdd) t.push('치명타 +'+Math.round(f.critAdd*100)+'%');
  if(f.defDown) t.push('방어 −'+Math.round(f.defDown*100)+'%');
  if(f.atkDown) t.push('약화 −'+Math.round(f.atkDown*100)+'%');
  if(f.execute) t.push('처형');
  return t;
}
/* ═══════════ 스킬 등급 · 종합 점수(evalSkill) ═══════════
   현재 영웅 스탯(근력·기량·지능·신앙·최대HP·방어·치명·현재 층)으로 스킬의 턴당 기대 가치를 점수로 환산한다.
   · 직접 피해: 스탯 × 위력 × (치명 기대 ×1+0.8·치명확률) × 명중(추적=1, 보통 0.93) × 적 방어 감쇠 100/(100+방어) — 관통은 방어 절반
   · 부가 효과: 회복·보호막·방벽(적 공격 1회 상당)·흡혈(가한 피해 비례)·중독/출혈(층 비례 DoT)·기절·석화·공세·치명·반사·회피·방어↓
   · 쿨타임: 사용 후 (cd+1)턴 주기로 나눠 턴당 기대 효율로 만든다. 선제(턴 미소모)는 ×1.5.
   모든 값은 유한값으로 보정한다(NaN/Infinity 금지). */
function skillEffKeys(sk){
  const f = sk.fx||{}; const K = [];
  if(f.healPct) K.push('회복');
  if(f.shieldPct) K.push('보호막');
  if(f.barrier) K.push('방벽');
  if(f.lifesteal) K.push('흡혈');
  if(f.poison) K.push('중독');
  if(f.bleed) K.push('출혈');
  if(f.stun) K.push('기절');
  if(f.petrify) K.push('석화');
  if(f.pierce) K.push('관통');
  if(f.execute) K.push('처형');
  if(f.buffAtk) K.push('공세');
  if(f.critAdd) K.push('치명');
  if(f.reflect) K.push('반사');
  if(f.evade) K.push('회피');
  if(f.defDown) K.push('방어↓');
  if(f.atkDown) K.push('약화');
  if(f.track) K.push('추적');
  if(sk.first) K.push('선제');
  return K;
}
function _evalFinite(x){ return (typeof x==='number' && isFinite(x))? x : 0; }
function _evalEnemyHit(st, floor){
  const eAtk = 8.5 * btScale(Math.max(1, floor));   // v5 곡선의 일반 마물 평균 공격력
  return eAtk * 100/(100 + Math.max(0, st.def||0));
}
/* v5.18 — 기준 턴딜 레퍼런스: 지금 장착한 5스킬이 아니라 '기준 영웅의 대표 5스킬'로 고정한다.
   (예전엔 장착 스킬 평균에 의존해 전사 기본 5스킬에서 U 신들의 황혼 < S 연속 베기 같은 로드아웃 역전이 생겼다.)
   — 공세·치명·방어↓ 같은 버프류 효과의 가치를 재는 지표일 뿐, 점수는 어느 직업/로드아웃에서도 같은 기준으로 매긴다. */
const HERO_REF_SKILLS = ['smash','fireball','bolt','combo','smite'];
function heroTurnDmgRef(st, floor){
  let sum = 0, n = 0;
  for(const id of HERO_REF_SKILLS){
    const sk = DATA.SKILLS[id]; if(!sk || !(sk.pwr>0)) continue;
    const f = sk.fx||{};
    const avgDef = 12 + floor*0.35;
    const defEff = f.pierce? avgDef*0.5 : avgDef;
    const mit = 100/(100 + Math.max(0, defEff));
    const critF = 1 + clamp(st.crit||0, 0, 100)/100*0.8;
    const hitRate = f.track? 1 : 0.93;
    let d = (st[sk.st]||0) * (sk.pwr||0)/100 * critF * mit * (sk.hits||1) * hitRate;
    if(f.execute) d *= 1.28;
    sum += d / ((sk.cd||0)+1); n++;
  }
  return n? sum/n : Math.max(0, (st.str||0))*0.6;
}
function evalSkillParts(id, lv){
  const sk = DATA.SKILLS[id]; if(!sk) return null;
  lv = lv || 1;
  const f = skillFxAt(sk, lv);     // v5.18 — 레벨 스케일 fx 기준(시전·UI와 같은 함수)
  const st = skillStatRef();
  const floor = (G.run && G.run.floor) ? G.run.floor : 1;
  const m = 1 + 0.25*(lv-1);
  const hits = sk.hits || 1;
  const stat = st[sk.st] || 0;
  const critF = 1 + clamp(st.crit||0, 0, 100)/100 * 0.8;
  const avgDef = 12 + floor*0.35;
  const defEff = f.pierce ? avgDef*0.5 : avgDef;
  const mit = 100/(100 + Math.max(0, defEff));
  const hitRate = f.track ? 1 : 0.93;
  const refDmg = heroTurnDmgRef(st, floor);
  const eHit = _evalEnemyHit(st, floor);
  const stunVal = eHit * 1.15;

  let dmgCast = stat * (sk.pwr||0)/100 * m * critF * mit * hits * hitRate;
  if(f.execute) dmgCast *= 1.28;                                        // 잃은 HP 비례 최대 +80% → 평균 보정
  if(f.defDown) dmgCast *= (100 + avgDef)/(100 + avgDef*(1 - f.defDown)); // 이 스킬 자신도 방어 감소 효과를 받는다

  const eff = {}; let effSum = 0;
  const add = (k, v)=>{ v = _evalFinite(v); if(v){ eff[k] = (eff[k]||0) + v; effSum += v; } };
  if(f.healPct) add('heal', (st.hpMax||0) * f.healPct);
  if(f.shieldPct) add('shield', (st.hpMax||0) * f.shieldPct * 0.9);
  if(f.barrier) add('barrier', f.barrier * eHit);
  if(f.lifesteal) add('lifesteal', dmgCast * f.lifesteal);
  if(f.poison){ const n = f.poison; add('dot', poisonUnit(floor) * n*(n+1)/2 * 0.65); }
  if(f.bleed){ const n = f.bleed; add('dot', bleedUnit(floor) * n*(n+1)/2 * 0.65); }
  if(f.stun){ const pe = 1 - Math.pow(1 - clamp(f.stun,0,1), hits); add('stun', pe * stunVal * hitRate); }
  if(f.petrify) add('petrify', (f.petrify/3) * stunVal * 0.8 * hitRate);
  if(f.buffAtk) add('buff', f.buffAtk * refDmg * (f.buffTurns||3) * 0.9);
  if(f.critAdd) add('crit', f.critAdd * 0.8 * refDmg * (f.buffTurns||3));
  if(f.defDown) add('defDown', ((100+avgDef)/(100+avgDef*(1-f.defDown)) - 1) * refDmg * (f.buffTurns||3) * 0.9);
  if(f.evade) add('evade', f.evade * eHit * (f.buffTurns||2) * 0.9);
  if(f.reflect) add('reflect', f.reflect * eHit * (f.buffTurns||2) * 0.85);
  if(f.atkDown) add('atkDown', f.atkDown * eHit * (f.buffTurns||3) * 0.9);

  dmgCast = _evalFinite(dmgCast); effSum = _evalFinite(effSum);
  const cyc = (sk.cd||0) + 1;
  const firstMul = sk.first ? 1.5 : 1;
  const score = _evalFinite((dmgCast + effSum) / cyc * firstMul);
  const dmgTurn = _evalFinite((dmgCast + (eff.dot||0)) / cyc * firstMul);
  const effTurn = _evalFinite((effSum - (eff.dot||0)) / cyc * firstMul);
  return { id, lv, sk, f, stat, hits, m, mit, eHit, refDmg, dmgCast, effSum, eff, score, dmgTurn, effTurn, tags: skillEffKeys(sk) };
}
function evalSkill(id, lv){
  const p = evalSkillParts(id, lv);
  return p ? p.score : 0;
}
function skillDiffReason(nP, oP, winner){
  const R = [];
  const dd = nP.dmgTurn - oP.dmgTurn;
  const base = Math.max(nP.dmgTurn, oP.dmgTurn, 1);
  if(Math.abs(dd) >= base*0.08) R.push(`턴당 딜 ${dd>0? '+':'\u2212'}${fmt(Math.round(Math.abs(dd)))}`);
  const nOnly = (nP.tags||[]).filter(k=>!(oP.tags||[]).includes(k));
  const oOnly = (oP.tags||[]).filter(k=>!(nP.tags||[]).includes(k));
  if(winner==='new'){
    if(nOnly.length) R.push(`${nOnly.slice(0,2).join('+')} 우위`);
    else if(oOnly.length) R.push(`다만 기존은 ${oOnly.slice(0,2).join('+')}`);
  } else if(winner==='old'){
    if(oOnly.length) R.push(`기존은 ${oOnly.slice(0,2).join('+')} 보유`);
    const stO = DATA.STATS[oP.sk.st].nm;
    if((nP.stat||0) < (oP.stat||0)*0.7) R.push(`주 스탯(${stO}) 효율 높음`);
    if((oP.sk.cd||0) < (nP.sk.cd||0)) R.push(`CD ${oP.sk.cd}턴으로 짧음`);
  } else {
    if(dd > 0) R.push('딜은 새 스킬 소폭 우위');
    else if(dd < 0) R.push('딜은 기존 소폭 우위');
    if(oOnly.length && !nOnly.length) R.push(`기존은 ${oOnly.slice(0,2).join('+')} 보유`);
    else if(nOnly.length && !oOnly.length) R.push(`새 스킬은 ${nOnly.slice(0,2).join('+')} 추가`);
    else if(nOnly.length && oOnly.length) R.push(`${nOnly[0]} vs 기존 ${oOnly[0]}`);
  }
  if(!R.length) R.push(`종합 점수 ${Math.round(nP.score)} vs ${Math.round(oP.score)}`);
  return R.slice(0, 2).join(' · ');
}
function skillVerdict(newId, newLv, oldId, oldLv){
  const nP = evalSkillParts(newId, newLv) || {score:0, dmgTurn:0, tags:[], sk:DATA.SKILLS[newId]||DATA.SKILLS.smash, stat:0};
  const oP = evalSkillParts(oldId, oldLv) || {score:0, dmgTurn:0, tags:[], sk:DATA.SKILLS[oldId]||DATA.SKILLS.smash, stat:0};
  const ns = nP.score, os = oP.score;
  const ratio = (ns - os) / Math.max(os, 1e-6);
  const pct = Math.min(999, Math.round(Math.abs(ratio) * 100));
  let winner = 'tie';
  if(ratio >= 0.08) winner = 'new';
  else if(ratio <= -0.08) winner = 'old';
  const deltaTxt = winner==='new'? `(+${pct}%)` : (winner==='old'? `(-${pct}%)` : `(±${(Math.abs(ratio)*100).toFixed(1)}%)`);
  const headline = winner==='new'? `▲ 새 스킬이 더 좋아요! ${deltaTxt}`
    : (winner==='old'? `▼ 기존 유지 추천! ${deltaTxt}` : `≒ 취향 차이 (거의 비슷함)`);
  const reason = skillDiffReason(nP, oP, winner);
  return {winner, ratio, pct, deltaTxt, headline, reason, newScore: Math.round(ns), oldScore: Math.round(os), nP, oP};
}
function tierBadgeHtml(skOrId, cls){
  const sk = (typeof skOrId === 'string')? DATA.SKILLS[skOrId] : skOrId;
  const T = DATA.tierOf(sk);
  return `<span class="tierBadge tier-${T.k}${cls? ' '+cls:''}">${T.nm} <i class="tierStar">${T.star}</i></span>`;
}
function rarBadgeHtml(rar, cls){
  const R = DATA.RARITY[rar] || DATA.RARITY[0];
  const k = rar>=4? 'U' : (rar===3? 'S' : rar===2? 'A' : rar===1? 'B' : 'C');
  return `<span class="tierBadge tier-${k}${cls? ' '+cls:''}">${R.nm} <i class="tierStar">${R.star}</i></span>`;
}
function skillExplain(sk, num, lv){
  const f = skillFxAt(sk, lv||1); const L = [];
  if(sk.first) L.push('선제(턴 미소모) — 턴을 넘기지 않고 바로 쓴다. 한 턴에 최대 2회.');
  if(f.pierce) L.push('관통 — 적의 방벽·보호막을 무시하고 적 방어를 절반(50%)만 적용한다.');
  if(f.track) L.push('추적 — 적의 회피를 무시한다(명중률 계산에서 적 회피를 빼고 계산).');
  if(f.execute) L.push('처형 — 적이 잃은 HP 비율에 비례해 피해가 최대 +80%까지 커진다.');
  if(f.lifesteal) L.push(`흡혈 ${Math.round(f.lifesteal*100)}% — 가한 피해의 ${Math.round(f.lifesteal*100)}%만큼 내 HP를 회복한다.`);
  if(f.healPct) L.push(`HP 회복 — 최대 HP의 ${Math.round(num.healPct*100)}%만큼 즉시 회복한다(약 ${fmt(num.heal)}). 레벨이 오를 때마다 +5%p.`);
  if(f.shieldPct) L.push(`보호막 — 최대 HP의 ${Math.round(f.shieldPct*100)}%만큼 보호막을 얻는다(약 ${fmt(num.shield)}). 보호막은 피해를 먼저 흡수하고 전투가 끝나면 사라진다. 레벨이 오를 때마다 +2%p.`);
  if(f.barrier) L.push(`방벽 +${f.barrier} — 적의 공격 ${f.barrier}회를 피해 없이 완전히 막아낸다. 단말마 폭발도 1회 막는다.${sk.pwr? '' : ' (위력 없는 방어형은 Lv.3·Lv.5에 방벽 +1)'}`);
  if(f.poison) L.push(`중독 ${f.poison}중첩 — 적이 매 턴 중첩×${Math.round(poisonUnit(num.floor))} 피해(약 ${fmt(num.poisonDmg)})를 받고 중첩이 1씩 준다.`);
  if(f.bleed) L.push(`출혈 ${f.bleed}중첩 — 적이 매 턴 중첩×${Math.round(bleedUnit(num.floor))} 피해(약 ${fmt(num.bleedDmg)})를 받고 중첩이 1씩 준다.`);
  if(f.petrify) L.push(`석화 ${f.petrify} — 적에게 석화를 ${f.petrify}중첩 쌓는다. 3중첩이 되면 1턴 기절하고 석화가 초기화된다.`);
  if(f.stun) L.push(`기절 ${Math.round(f.stun*100)}% — 적중하면 적이 다음 턴 행동하지 못한다.`);
  if(f.buffAtk) L.push(`공세 +${Math.round(f.buffAtk*100)}% — ${f.buffTurns||3}턴 동안 내 스킬 피해가 ${Math.round(f.buffAtk*100)}% 증가한다.${sk.pwr? '' : ' 레벨이 오를 때마다 +5%p.'}`);
  if(f.reflect) L.push(`반사 +${Math.round(f.reflect*100)}% — ${f.buffTurns||2}턴 동안 적에게 받은 피해의 ${Math.round(f.reflect*100)}%를 되돌려준다. 레벨이 오를 때마다 +4%p.`);
  if(f.evade) L.push(`회피 +${Math.round(f.evade*100)}% — ${f.buffTurns||2}턴 동안 적 공격을 ${Math.round(f.evade*100)}% 확률로 피한다. 레벨이 오를 때마다 +4%p.`);
  if(f.critAdd) L.push(`치명타 +${Math.round(f.critAdd*100)}% — ${f.buffTurns||3}턴 동안 치명타 확률이 ${Math.round(f.critAdd*100)}%p 오른다.`);
  if(f.defDown) L.push(`적 방어 −${Math.round(f.defDown*100)}% — ${f.buffTurns||3}턴 동안 적 방어력이 ${Math.round(f.defDown*100)}% 줄어든다.`);
  if(f.atkDown) L.push(`적 약화 −${Math.round(f.atkDown*100)}% — ${f.buffTurns||3}턴 동안 적의 공격 피해가 ${Math.round(f.atkDown*100)}% 줄어든다.`);
  return L;
}
function skillDetailHtml(id, lv, opts){
  opts = opts||{};
  const sk = DATA.SKILLS[id]; if(!sk) return '';
  lv = lv||1;
  const el = DATA.ELS[sk.el]; const num = skillNumbers(id, lv);
  const sf = skillFxAt(sk, lv);       // v5.18 — 레벨 스케일된 fx(보호막·반사·회피·공세·방벽)
  const T = DATA.tierOf(sk); const ev = evalSkillParts(id, lv);
  const cur = (opts.slot!=null && G.run)? G.run.skills[opts.slot] : null;
  const sealed = !!(G.battle && opts.slot!=null && G.battle.seals && G.battle.seals.includes(opts.slot));
  const rows = [];
  if(sk.pwr>0){
    rows.push(['1회 피해', `<b>약 ${fmt(num.perHit)}</b>`, `${DATA.STATS[sk.st].nm} ${Math.round(num.stat)} × ${Math.round(sk.pwr*num.m)}%` + (num.hits>1? ` · ${num.hits}연타 합계 약 ${fmt(num.total)}` : '')]);
  }
  if(sf.healPct) rows.push(['HP 회복', `<b>약 ${fmt(num.heal)}</b>`, `최대 HP ${fmt(num.hpMax)}의 ${Math.round(num.healPct*100)}%`]);
  if(sf.shieldPct) rows.push(['보호막', `<b>약 ${fmt(num.shield)}</b>`, `최대 HP의 ${Math.round(sf.shieldPct*100)}%`]);
  if(num.barrier) rows.push(['방벽', `<b>+${num.barrier}</b>`, `적 공격 ${num.barrier}회 무효`]);
  if(num.poisonDmg) rows.push(['중독 피해', `턴당 <b>약 ${fmt(num.poisonDmg)}</b>`, `${sf.poison}중첩 기준 · 현재 ${num.floor}층`]);
  if(num.bleedDmg) rows.push(['출혈 피해', `턴당 <b>약 ${fmt(num.bleedDmg)}</b>`, `${sf.bleed}중첩 기준 · 현재 ${num.floor}층`]);
  if(sf.lifesteal) rows.push(['흡혈', `<b>${Math.round(sf.lifesteal*100)}%</b>`, '가한 피해의 비율만큼 HP 회복']);
  if(sf.buffAtk) rows.push(['공세', `<b>+${Math.round(sf.buffAtk*100)}%</b>`, `${sf.buffTurns||3}턴 지속`]);
  if(sf.reflect) rows.push(['반사', `<b>+${Math.round(sf.reflect*100)}%</b>`, `${sf.buffTurns||2}턴 지속`]);
  if(sf.evade) rows.push(['회피', `<b>+${Math.round(sf.evade*100)}%</b>`, `${sf.buffTurns||2}턴 지속`]);
  if(sf.critAdd) rows.push(['치명타', `<b>+${Math.round(sf.critAdd*100)}%</b>`, `${sf.buffTurns||3}턴 지속`]);
  if(sf.defDown) rows.push(['적 방어', `<b>−${Math.round(sf.defDown*100)}%</b>`, `${sf.buffTurns||3}턴 지속`]);
  if(sf.atkDown) rows.push(['적 약화', `<b>−${Math.round(sf.atkDown*100)}%</b>`, `${sf.buffTurns||3}턴 지속 · 적 공격력 감소`]);
  if(sf.stun) rows.push(['기절 확률', `<b>${Math.round(sf.stun*100)}%</b>`, '적중 시 적 1턴 행동 불가']);
  if(sf.petrify) rows.push(['석화', `<b>${sf.petrify}중첩</b>`, '3중첩 시 1턴 기절']);
  const rowsHtml = rows.map(r=>`<div class="dstatRow"><span>${r[0]}</span><b>${r[1]}</b><em>${r[2]}</em></div>`).join('');
  const explain = skillExplain(sk, num, lv);
  const chips = skillTagsArr(sk, lv).map(t=>kwChip(t, null, 'dtTag')).join('');
  let cdLine = `기본 쿨타임 ${sk.cd}턴`;
  if(G.battle && G.battle.mods && G.battle.mods.flood) cdLine += ' · 수몰 적용 중(전투 시작 시 +1~2턴)';
  if(G.battle && G.battle.cdCut) cdLine += ` · 룬 효과 −${G.battle.cdCut}턴`;
  if(cur){
    if(sealed) cdLine += ' · 현재 봉인됨';
    else if(cur.cd>0) cdLine += ` · 남은 쿨타임 ${cur.cd}턴`;
    else cdLine += ' · 지금 사용 가능';
  }
  let nextHtml = '';
  if(lv < 5){
    const nx = skillNumbers(id, lv+1); const nf = skillFxAt(sk, lv+1); const nl = [];
    if(sk.pwr>0) nl.push(`피해 ${Math.round(sk.pwr*num.m)}% → <b>${Math.round(sk.pwr*nx.m)}%</b> (1회 약 ${fmt(num.perHit)} → <b>${fmt(nx.perHit)}</b>${num.hits>1? ' ×'+num.hits:''})`);
    if(sf.healPct) nl.push(`회복 ${Math.round(sf.healPct*100)}% → <b>${Math.round(nf.healPct*100)}%</b> (약 ${fmt(num.heal)} → <b>${fmt(nx.heal)}</b>)`);
    if(sf.shieldPct) nl.push(`보호막 ${Math.round(sf.shieldPct*100)}% → <b>${Math.round(nf.shieldPct*100)}%</b> (약 ${fmt(num.shield)} → <b>${fmt(nx.shield)}</b>)`);
    if(sf.reflect) nl.push(`반사 ${Math.round(sf.reflect*100)}% → <b>${Math.round(nf.reflect*100)}%</b>`);
    if(sf.evade) nl.push(`회피 ${Math.round(sf.evade*100)}% → <b>${Math.round(nf.evade*100)}%</b>`);
    if(sf.buffAtk && nf.buffAtk !== sf.buffAtk) nl.push(`공세 ${Math.round(sf.buffAtk*100)}% → <b>${Math.round(nf.buffAtk*100)}%</b>`);
    if(nf.barrier !== sf.barrier) nl.push(`방벽 +${sf.barrier} → <b>+${nf.barrier}</b>`);
    if(!nl.length) nl.push('위력·회복 수치는 그대로이고 쿨타임·효과도 변하지 않는다.');
    nextHtml = `<div class="detailSec"><h4>다음 강화 — Lv.${lv+1}${sk.pwr>0? ' (위력 +25%)' : ' (효과 강화)'}</h4><ul class="fxList">${nl.map(x=>`<li>${x}</li>`).join('')}</ul></div>`;
  } else {
    nextHtml = `<div class="detailSec"><h4>다음 강화</h4><p class="dnote">이미 최대 강화(Lv.5)다.</p></div>`;
  }
  return `<div class="detailWrap">
    <div class="detailHead">
      <div class="detailIco ${sk.tier==='U'?'uq':''}" style="border-color:${T.col}">${ART.skillIcon(sk)}</div>
      <div class="detailTitle">
        <div class="dtName" style="color:${T.col}">${sk.nm} <span class="dtLv">Lv.${lv}</span></div>
        <div class="dtChips">
          ${tierBadgeHtml(sk)}
          <span class="tag" style="border-color:${el.col};color:${el.col}">${el.nm}</span>
          <span class="tag">CD ${sk.cd}</span>
          ${opts.slot!=null? `<span class="tag c">${opts.slot+1}번 칸</span>`:''}
          ${sealed? '<span class="tag p">봉인됨</span>':''}
        </div>
      </div>
      <button class="closeX" data-act="closeSheet" aria-label="닫기">✕</button>
    </div>
    ${chips? `<div class="dtTags">${chips}</div>`:''}
    <div class="dtCdLine">${cdLine}</div>
    <div class="detailSec"><h4>등급 · 종합 점수 (현재 스탯 기준)</h4><div class="dstat">
      <div class="dstatRow"><span>등급</span><b style="color:${T.col}">${T.nm} ${T.star}</b><em>${T.desc}</em></div>
      <div class="dstatRow"><span>종합 점수</span><b>${Math.round(ev.score)}점</b><em>CD ${sk.cd}턴 포함 턴당 기대 효율</em></div>
      <div class="dstatRow"><span>턴당 딜</span><b>${fmt(Math.round(ev.dmgTurn))}</b><em>턴당 보조 ${fmt(Math.round(ev.effTurn))}</em></div>
    </div></div>
    <div class="detailSec"><h4>지금 내 스탯 기준 수치</h4><div class="dstat">${rowsHtml || '<div class="dnote">수치 효과 없음</div>'}</div></div>
    <div class="detailSec"><h4>효과 설명</h4><ul class="fxList">${explain.map(x=>`<li>${x}</li>`).join('') || '<li>부가 효과 없음</li>'}</ul></div>
    ${nextHtml}
    <p class="dnote">실제 피해는 적 방어·난수(±10%)에 따라 달라지고, 치명타가 터지면 ×1.8이다. 위 수치는 방어 0·치명타 없음 기준.</p>
    <button class="btn block" data-act="closeSheet">닫기</button>
  </div>`;
}
function uniqExplain(u){
  if(!u) return '';
  const v = u.v;
  if(u.k==='limitBreak') return '피해·체력 상한을 9,999 → 99,999로 넓힌다. 41층·Lv.40+에는 999,999, 81층·Lv.80+에는 9,999,999까지 열린다. 이 장비를 끼는 동안 모든 공격 피해와 HP 상한이 그 단계까지 오른다.';
  if(u.k==='lifesteal') return `가한 피해의 ${v}%만큼 HP를 회복한다. 모든 공격 스킬에 항상 적용된다.`;
  if(u.k==='reflect') return `적에게 받은 피해의 ${v}%를 적에게 그대로 되돌려준다. 항상 적용된다.`;
  if(u.k==='barrier') return `전투 시작 시 방벽 +${v}. 방벽 1개는 적의 공격 1회를 피해 없이 완전히 막는다(단말마도 1회 막는다).`;
  if(u.k==='pierce') return '공격이 적의 방벽·보호막을 무시하고 적 방어를 50%만 적용한다.';
  if(u.k==='ignoreAgony') return '적이 쓰러질 때 터지는 단말마(자폭) 피해를 완전히 무시한다.';
  if(u.k==='firstStrike') return '전투 시작 시 가장 좋은 스킬 1개를 턴 소모 없이 선제 발동한다.';
  if(u.k==='unyielding') return '전투당 1회, 치명상을 HP 1로 버티고 살아남는다.';
  if(u.k==='dragonFlame') return `근력 스킬을 쓸 때마다 방어를 무시하는 추가 고정 피해를 근력의 ${v}%만큼 준다.`;
  if(u.k==='unholyBlood') return '중독 피해를 받는 대신 그만큼 HP를 회복한다. 중독 중첩은 평소처럼 1씩 준다.';
  if(u.k==='adversity') return 'HP가 50% 이하일 때 매 턴 모든 스킬의 남은 쿨타임이 1 더 줄고, 25% 이하면 2 더 줄어든다.';
  if(u.k==='eyeForEye') return `적에게 피격되어 피해를 입으면 ${v}% 확률로 주력 스탯으로 반격한다(적 방어 적용).`;
  if(u.k==='berserk') return '내가 주는 피해가 2배가 되고, 적에게 받는 피해도 2배가 된다.';
  if(u.k==='transcendentHeal') return 'HP를 회복할 때 최대 HP를 넘는 초과분이 보호막으로 전환된다. HP가 가득 찬 상태의 회복도 보호막이 된다.';
  if(u.k==='undying') return '전투당 1회, 치명상을 HP 1로 버틴 뒤 최대 HP의 20%를 되찾는다(불굴 다음으로 발동).';
  /* ── 금기 4종 ── */
  if(u.k==='trueEternalDark') return '전설·고유 등급의 장비를 장착하거나 분해할 때마다, 그 장비의 고유 능력을 이번 등반 내내 영구히 흡수한다(G.run.absorbed · 같은 키는 한 번만, 최대 24종). 흡수한 능력은 장착 장비와 겹쳐서 중첩된다.';
  if(u.k==='oneShotAim') return '모든 플레이어 공격이 100% 치명타로 터지고 치명타 배율이 1.8배 대신 2.2배가 된다. 대가로 명중률이 −20% 떨어지며, 단죄(condemn)가 있으면 이 빗나감 페널티를 무시한다.';
  if(u.k==='warpedTime') return '스킬을 사용한 뒤 25% 확률로 턴이 끝나지 않아 적이 반격하지 못하고 즉시 한 번 더 행동한다. 연속 추가 행동은 최대 3회까지(그 뒤에는 반드시 적이 행동한다).';
  if(u.k==='reapersScythe') return '공격을 적중시킬 때마다 15% 확률로 발동. 일반·정예 적은 즉사하고, 보스·재앙에게는 최대 HP의 12%를 방어 무시 추가 피해로 입힌다(현재 피해 상한 적용).';
  /* ── 원작 '전설의 무구' 12종 ── */
  if(u.k==='kingsRoad') return '어둠(명중 −20%·정보 은폐)·수몰(쿨타임 증가)·봉인(스킬 봉인)·화염(화상)·결계(적 방벽) 등 모든 방의 페널티를 무시한다.';
  if(u.k==='soulEater') return '적을 쓰러뜨릴 때마다 HP를 최대 HP까지 전부 회복한다(단말마 폭발이 지나간 뒤에 회복).';
  if(u.k==='revelation') return 'HP를 회복할 때마다 회복한 양만큼의 성스러운 피해를 적에게 입힌다(방어 무시 · 피해 상한 적용). 흡혈·회복 스킬과 시너지가 좋다.';
  if(u.k==='keepShield') return '전투가 끝나도 남은 보호막이 사라지지 않고 다음 전투로 이어진다.';
  if(u.k==='tempest') return '적과 자신의 대기 시간이 항상 1이 된다 — 플레이어 스킬 쿨타임이 최대 1턴으로 묶이고, 적 기술의 쿨타임도 1턴을 넘지 않는다.';
  if(u.k==='godSpeed') return '턴이 끝날 때마다 쿨타임이 남은 무작위 기술 하나의 대기 시간이 1 줄어든다.';
  if(u.k==='majesty') return '적에게 직접 가하는 피해와 적에게 받는 피해가 모두 절반(×0.5)이 된다.';
  if(u.k==='dragonGod') return '자신의 반사 수치에 비례해 가하는 피해가 증가한다 — 피해 ×(1 + 반사% × 1.2). 받은 피해의 반사%를 그대로 화력으로 돌려준다.';
  if(u.k==='stormSlash') return '적에게 피해를 입힐 때마다 적의 방어 감소가 10%씩 누적된다(최대 60%). 방어 감소는 3턴간 유지된다.';
  if(u.k==='poisonMaster') return '적에게 주는 중독·출혈 지속 피해가 두 배가 된다.';
  if(u.k==='vigorous') return 'HP가 35% 이하로 떨어졌을 때 스킬을 쓰면 전투당 1회 HP를 최대치까지 완전히 회복한다.';
  if(u.k==='tsunami') return '쿨다운 3 이상인 스킬(파멸의 일격·마력 폭주·성역 전개·축복의 방벽·그림자 회피 등)을 쓰면 공격력 150%의 방어 무시 추가 일격이 터진다.';
  /* ── 룰 파괴 고유 8종 해설 (v5.18 — 빈 칸으로 나오던 8종 추가) ── */
  if(u.k==='eternalDark') return '어둠 방의 페널티(명중 −20%·적 정보 은폐)를 무시하고, 다른 장비 고유 효과의 수치를 2배로 각인하며, 주는 피해가 +20% 오른다.';
  if(u.k==='dreadnote') return '중독·출혈·석화·기절 상태이상과 화상에 면역이 되고, 전투 시작 시 방벽이 +1 늘어난다.';
  if(u.k==='omnipotence') return '근력·기량·지능·신앙이 가장 높은 주스탯 하나의 값으로 통일된다 — 모든 스킬이 최고 주스탯으로 계산된다.';
  if(u.k==='comboStrike') return `공격 스킬을 쓸 때 ${v||35}% 확률로 같은 스킬이 턴을 더 쓰지 않고 한 번 더 발동한다.`;
  if(u.k==='condemn') return '적의 방벽·보호막을 무시하고 적의 회피도 무시하며, 치명타 확률이 +25%p 오른다.';
  if(u.k==='timeRift') return '모든 스킬의 쿨다운이 1 줄어든다(최소 0). CD 0 스킬은 매 턴 쓸 수 있고, 가속·현자의 룬과 겹치면 쿨다운 0 폭주가 가능하다.';
  if(u.k==='vampire') return '가하는 피해의 30%만큼 HP를 회복한다. 초월 치유와 겹치면 넘친 회복이 보호막으로 바뀐다.';
  if(u.k==='immortal') return '전투당 1회, 치명상을 HP 1로 버티고 되살아나며, 그 다음 턴에 주는 피해가 2배가 된다.';
  /* ── v5-7 신규 패시브 12종 ── */
  if(u.k==='hpBoost') return '모든 최대 HP +% 보너스(장비 %, 실험실, 계약)가 2배로 적용되고, 최대 HP 상한(9,999)을 무시해 최대 10,000,000까지 오른다.';
  if(u.k==='vitality') return '전투 시작 시 방벽이 1개 이상 있으면 방벽 1개를 소모해 그 전투의 최대 HP +25%를 얻는다. 빠른 전투를 이어 가면 최대 8중첩(+200%)까지 쌓이고, 16턴 이상 길어지면 초기화된다.';
  if(u.k==='overhealTrue') return '회복이 최대 HP를 넘어설 수 있다 — HP는 max(피해 상한, 최대 HP × 2.5)까지 오르며 9,999 상한을 무시한다.';
  if(u.k==='obsession') return 'HP가 최대 HP 이상(만전)일 때 치명상을 입으면 HP 1로 버틴다 — 피해가 (최대 HP + 보호막) × 2 이하일 때.';
  if(u.k==='mirror') return '적의 반사 피해를 그대로 되돌려주고, 적에게 직접 받은 피해의 35%를 적에게 돌려준다.';
  if(u.k==='spiritBody') return '최대 HP가 1이 되지만 적의 관통을 완전히 무시하고, 방벽 +1과 시작 보호막 +25%(원래 최대 HP 기준)를 얻는다. 방벽·보호막으로만 버틴다.';
  if(u.k==='holyRefuge') return 'HP가 최대 HP 이상일 때 받는 모든 피해가 50% 줄어든다.';
  if(u.k==='juggernaut') return '자기 턴에 받는 자해·적의 반사·단말마 피해를 완전히 무시한다. 사혈의 저주 피해도 막아낸다.';
  if(u.k==='burstHeal') return '회복 스킬이 치명타(×2)로 터질 수 있고, 회복량이 최대 HP 상한을 넘어설 수 있다(최대 HP ×2.5).';
  if(u.k==='bloodArmor') return '중독·출혈·석화·기절·약화·봉인에 면역이며, 대신 상태이상을 받을 때마다 최대 HP 3%의 피해를 입는다. 최대 HP +10%.';
  if(u.k==='bloodFlow') return 'HP를 잃을 때마다 이번 등반 동안 영구히 스킬 위력 +5%가 누적된다(최대 25중첩 · +125%).';
  if(u.k==='bloodCurse') return '턴이 끝날 때마다 최대 HP 10%를 사혈한다(비치명). 대신 모든 스킬 쿨타임이 매 턴 추가로 1씩 더 줄어든다.';
  return '';
}
function statAfterSwap(slot, it){
  if(!G.run) return null;
  /* 실제 장착했을 때의 합계(평면 스탯 + stPct 곱연산 + 상한까지) — 바꿔 끼운 장비로 totalStats 를 다시 계산 */
  const ov = {}; ov[slot] = it;
  const t = totalStats(ov);
  return {str:t.str, dex:t.dex, int:t.int, fai:t.fai, def:t.def, hpMax:t.hpMax, crit:t.crit};
}
function itemDetailHtml(it, opts){
  opts = opts||{};
  const R = DATA.RARITY[it.rar]; const s = it.st||{};
  const now = G.run? totalStats() : null;
  const after = (G.run && !opts.equipped)? statAfterSwap(it.slot, it) : null;
  const nowMap = now? {hp:now.hpMax, str:now.str, dex:now.dex, int:now.int, fai:now.fai, def:now.def, crit:now.crit} : null;
  const rows = ['hp','str','dex','int','fai','def','crit'].filter(k=>s[k]).map(k=>{
    const v = s[k]; const dv = k==='crit'? v.toFixed(1)+'%' : '+'+Math.round(v);
    let em = '';
    if(nowMap && opts.equipped) em = `현재 합계 ${k==='crit'? nowMap[k].toFixed(1)+'%' : Math.round(nowMap[k])}`;
    else if(nowMap && after) em = `장착 시 ${k==='crit'? after[k].toFixed(1)+'%' : Math.round(after[k])}`;
    else if(opts.cmp){ const ov = (opts.cmp.st||{})[k]||0; const d = v-ov; em = `비교 ${k==='crit'? ov.toFixed(1)+'%' : Math.round(ov)} (${d>=0?'+':''}${k==='crit'? d.toFixed(1)+'%' : Math.round(d)})`; }
    return `<div class="dstatRow"><span>${STAT_NM[k]}</span><b>${dv}</b><em>${em}</em></div>`;
  }).join('') + ['hp','str','dex','int','fai','def'].filter(k=>(it.stPct||{})[k]).map(k=>{
    const v = (it.stPct||{})[k];
    let em = opts.equipped ? '적용 중 (곱연산)' : '장착 시 곱연산';
    if(opts.cmp){ const ov = ((opts.cmp.stPct||{})[k])||0; const d = v-ov; em = `비교 ${ov}% (${d>=0?'+':'−'}${Math.abs(d)}%)`; }
    return `<div class="dstatRow pctRow"><span>${STAT_NM[k]} %</span><b>+${v}%</b><em>${em}</em></div>`;
  }).join('');
  const us = uniqList(it);
  const isU = it.rar >= 4;
  const uniqHtml2 = us.length
    ? `<div class="detailSec"><h4>${isU? '고유 능력 ('+us.length+'종)' : '고유 옵션'}</h4>${us.map((u,idx)=>{ const fg = isForbidden(u.k); return `<div class="uniqBox ${u.p?'p':''}${isU?' u':''}${fg?' fg':''}"><b>◆ ${kwChip(u.nm, uniqKw(u), 'uniqKw')}${fg? ' <span class="fgBadge">금기</span>':''}${isU? ` <span class="ubIdx">${idx+1}</span>`:''}</b><span>${u.desc}</span><em>${uniqExplain(u)}</em></div>`; }).join('')}</div>`
    : `<div class="detailSec"><h4>고유 옵션</h4><p class="dnote">고유 옵션이 없는 장비다(영웅 이상 등급에서 붙는다).</p></div>`;
  /* v5-11 — 상세 시트 점수도 실시간 itemScore() 기준(낡은 it.score 사용 금지) */
  const scIt = itemScore(it);
  let cmpLine = `<div class="dstatRow"><span>장비 점수</span><b>${fmt(scIt)}</b><em>높을수록 강하다</em></div>`;
  if(opts.cmp){
    const scCmp = itemScore(opts.cmp);
    const d = scIt - scCmp;
    cmpLine = `<div class="dstatRow"><span>장비 점수</span><b>${fmt(scIt)}</b><em>비교 ${fmt(scCmp)} · ${d>=0?'▲ +':'▼ '}${fmt(Math.abs(d))}</em></div>`;
  }
  const dis = disenchantValue(it);
  const badge = opts.equipped? '<span class="tag g">장착 중</span>' : (opts.which==='new'? '<span class="tag c">새 장비</span>' : (opts.cmp? '<span class="tag">현재 장비</span>':''));
  const detFlame = itemFlame(it);
  return `<div class="detailWrap">
    <div class="detailHead${detFlame?' flameBorder':''}">
      ${detFlame? '<span class="flameFx" aria-hidden="true"></span>':''}
      <div class="detailIco ${isU?'uq':''}" style="border-color:${R.col}">${ART.item(it.slot, R.col, it.nm, isU? {col2:R.col2} : null)}</div>
      <div class="detailTitle">
        <div class="dtName" style="color:${R.col}">${it.nm}</div>
        <div class="dtChips">${rarBadgeHtml(it.rar)}<span class="tag">${DATA.SLOT_NM[it.slot]}</span>${isNamedItem(it)? '<span class="tag" style="border-color:#ffd166;color:#ffd166">전설의 무구</span>':''}${badge}${isU? '<span class="tag" style="border-color:#ffd166;color:#ffd166">고유 능력 2종</span>':''}</div>
      </div>
      <button class="closeX" data-act="closeSheet" aria-label="닫기">✕</button>
    </div>
    <div class="detailSec"><h4>스탯 기여</h4><div class="dstat">${rows || '<div class="dnote">옵션 없음</div>'}${cmpLine}</div></div>
    ${uniqHtml2}
    <div class="detailSec"><h4>분해</h4><div class="dstat"><div class="dstatRow"><span>분해 시 영혼석</span><b>+${fmt(dis)} ◆</b><em>유지·분해를 고르면 획득</em></div></div></div>
    <p class="dnote">근력·기량·지능·신앙은 스킬 위력에 비례한다. 장비 점수는 현재 스탯 대비 상대 기여도(100% = 1,000점) 환산 점수다.</p>
    <button class="btn block" data-act="closeSheet">닫기</button>
  </div>`;
}

/* ═══════════ 렌더링 ═══════════ */
function render(){
  const S = $('#screen'); if(!S) return;
  let html = '';
  switch(G.scr){
    case 'title': html = htmlTitle(); break;
    case 'job': html = htmlJob(); break;
    case 'lab': html = htmlLab(); break;
    case 'room': html = htmlRoom(); break;
    case 'battle': html = htmlBattle(); break;
    case 'loot': html = htmlLoot(); break;
    case 'skillpick': html = htmlSkillPick(); break;
    case 'bonfire': html = htmlBonfire(); break;
    case 'altar': html = htmlAltar(); break;
    case 'corpse': html = htmlCorpse(); break;
    case 'event': html = htmlEvent(); break;
    case 'death': html = htmlDeath(); break;
    case 'regions': html = htmlRegions(); break;
    case 'codex': html = htmlCodex(); break;
    case 'dice': html = htmlDice(); break;
    default: html = htmlTitle();
  }
  S.innerHTML = html;
  S.scrollTop = 0;
  if(G.scr==='battle') updateBattleHud();
  else updateDangerVig(null);
  syncBgmScene();
}
/* v5-8 — 장면별 6곡 BGM: title(탑의 테마) / dungeon(1~20F 묘지) / cathedral(21~60F 성당·늪지) / abyss(61F+ 심연)
   / boss(보스 <50F) / finalboss(50F+ · 재앙 · 60F+ 20층 배수 보스) / dead(사망 · 던전 곡 0.8배속) */
function regionBgmScene(F){
  F = F || 1;
  if(F >= 61) return 'abyss';
  if(F >= 21) return 'cathedral';
  return 'dungeon';
}
function syncBgmScene(){
  try{
    if(typeof SFX === 'undefined' || !SFX.setScene) return;
    if(G.scr === 'death'){ SFX.setScene('dead'); return; }
    if(G.scr === 'title'){ SFX.setScene('title'); return; }
    const b = G.battle;
    const F = (G.run && G.run.floor) || 1;
    if(G.scr === 'battle' && b && !b.over){
      const ek = b.e && b.e.kind;
      const boss = !!(b.mods && b.mods.boss) || ek === 'boss' || ek === 'calamity' || !!(b.room && b.room.type === 'boss');
      if(boss){
        const finalBoss = F >= 50 || ek === 'calamity' || (F % 20 === 0 && F >= 60);
        SFX.setScene(finalBoss ? 'finalboss' : 'boss');
      } else {
        SFX.setScene(regionBgmScene(F));
      }
      return;
    }
    SFX.setScene(regionBgmScene(F));
  }catch(e){}
}

function slotCardHtml(i, opts){
  opts = opts || {};
  const s = SLOTS[i];
  const cur = !!opts.current;
  if(!s || !s.run || !s.tree){
    return `<div class="slotCard empty${cur?' cur':''}" data-slot="${i}">
      <div class="sc-head"><span class="sc-no">${i+1}번 슬롯</span>${cur? '<span class="sc-cur">현재</span>':''}<span class="sc-empty">비어 있음</span></div>
      <div class="sc-body">
        <button class="btn teal sc-btn sc-start" data-act="slotNew" data-i="${i}">새로 시작</button>
      </div>
    </div>`;
  }
  const run = s.run; const j = DATA.JOB_MAP[run.job] || DATA.JOBS[0];
  const hpMax = runHpMax(run); const hp = clamp(run.hp||0, 0, hpMax);
  const pct = clamp(hp / Math.max(1, hpMax) * 100, 0, 100);
  return `<div class="slotCard filled${cur?' cur':''}" data-slot="${i}">
    <div class="sc-head"><span class="sc-no">${i+1}번 슬롯</span>${cur? '<span class="sc-cur">현재</span>':''}<span class="sc-nm2" style="color:${j.col}">${j.nm} <em>Lv.${run.lv}</em></span></div>
    <div class="sc-body">
      <span class="sc-ico">${ART.hero(j)}</span>
      <span class="sc-info">
        <span class="hpBar sc-hp"><i style="width:${pct}%"></i><span>미궁 ${run.floor}층 · ${fmt(hp)}/${fmt(hpMax)}</span></span>
      </span>
      <span class="sc-btns">
        <button class="btn gold sc-btn" data-act="resumeSlot" data-i="${i}">이어하기</button>
        <button class="btn ghost sc-btn sc-new" data-act="slotNewAsk" data-i="${i}">새로 시작</button>
      </span>
    </div>
  </div>`;
}
function htmlTitle(){
  const active = (G.run && G.tree) ? G.slot : -1;
  const slotsHtml = [0,1,2].map(i=>slotCardHtml(i, {current: i===active})).join('');
  const cs = codexStats();
  const regs = P.regions.unlocked.length;
  return `<div class="screenIn titleScreen">
    <div class="tower-bg">${ART.towerBg()}</div>
    <div class="titleTop">
      <div class="soulPill">${ART.soul}<b>${fmt(P.souls)}</b><span style="font-size:10px;color:#9c92aa">영혼석</span></div>
      <button class="tb-btn" data-act="toggleSound" aria-label="사운드">${(P.sound||P.bgm)? '🔊':'🔇'}</button>
    </div>
    <div class="titleMain">
      <div class="skull">${ART.titleSkull}</div>
      <h1>죽은 자들의<br><em>탑</em></h1>
      <div class="sub">끝없는 단말마</div>
    </div>
    <div class="titleRec">최고 도달 <b>${P.stats.best||0}층</b> · 등반 <b>${P.stats.runs||0}회</b> · 처치 <b>${fmt(P.stats.kills||0)}</b> · 도감 <b>${cs.pct}%</b></div>
    <div class="slotBox">
      <div class="slotBoxHead"><b>등반 슬롯 3칸</b><small>전사를 안 날리고 갈아탄다 — 영혼석·실험실·계약·룬·해금은 공통</small></div>
      <div class="slotList">${slotsHtml}</div>
    </div>
    <div class="titleBtns titleBtns3">
      <button class="btn teal tbtn" data-act="goRegions" aria-label="지역 이동 및 재파밍 — ${regs}/6 해금"><b>지역 이동</b><small>${regs}/6 해금 · 재파밍</small></button>
      <button class="btn gold tbtn" data-act="goCodex" aria-label="도감 — 발견 ${cs.pct}%"><b>도감</b><small>발견 ${cs.pct}%</small></button>
      <button class="btn ghost tbtn" data-act="goLab" aria-label="실험실 — 뽑기와 확정 강화"><b>실험실</b><small>뽑기 · 확정 강화</small></button>
    </div>
    <div class="titleFoot">하드코어 턴제 던전 RPG · 죽으면 그 슬롯의 전사는 돌아오지 않는다</div>
  </div>`;
}

function htmlJob(){
  const sel = DATA.JOB_MAP[G.selJob] || DATA.JOBS[0];
  const unlocked = isJobUnlocked(sel.id);
  const cards = DATA.JOBS.map(j=>{
    const u = isJobUnlocked(j.id);
    const isSel = sel.id === j.id;
    return `<button class="jobCard ${isSel?'sel':''} ${u?'':'locked'}" data-act="selJob" data-id="${j.id}">
      ${isSel? '<span class="jsel">선택</span>':''}
      ${!u? `<span class="jcost">◆ ${j.cost}</span>`:''}
      <div class="jart">${ART.hero(j)}</div>
      <h3 style="color:${u? j.col:'#b8b0c6'}">${j.nm}</h3>
      <small style="color:#9c92aa;font-size:10px">${j.tag}${u?'':' · 잠김'}</small>
      <p>${j.desc}</p>
    </button>`;
  }).join('');
  const selSkills = sel.skills.map(id=>{
    const sk = DATA.SKILLS[id]; const c = DATA.ELS[sk.el].col; const T = DATA.tierOf(sk);
    return `<button class="jobSkill tier-${T.k}" data-act="skillInfo" data-id="${id}" data-lv="1" style="border-color:${T.col}88;color:${c}" aria-label="${sk.nm} (${T.nm} ${T.stars}성) 자세히 보기"><span class="jsTier" style="color:${T.col};border-color:${T.col}">${T.k}</span>${ART.skillIcon(sk)}<span>${sk.nm}</span><i class="ii">i</i></button>`;
  }).join('');
  return `<div class="screenIn jobScreen">
    <div class="hd"><button class="backBtn" data-act="goTitle" aria-label="뒤로">←</button><h2>직업 선택</h2><span class="sp"></span><div class="soulPill">${ART.soul}<b>${fmt(P.souls)}</b></div></div>
    <div class="jobGrid">${cards}</div>
    <div class="jobFoot">
      <div class="jobDetail">
        <b style="color:${sel.col};font-size:14px">${sel.nm} <span style="font-size:10.5px;color:#9c92aa">${sel.tag}</span></b>
        <div class="row jobSkills">${selSkills}</div>
        <div class="row" style="color:#b8b0c6;font-size:10.5px;gap:8px"><span>HP ${sel.hp}</span><span>방어 ${sel.def}</span><span>근 ${sel.st.str}</span><span>기 ${sel.st.dex}</span><span>지 ${sel.st.int}</span><span>신 ${sel.st.fai}</span></div>
        ${sel.trait? `<div class="row jobTrait"><span class="jtK" style="border-color:${sel.col};color:${sel.col}">◆ ${sel.trait.nm}</span><span class="jtD">${sel.trait.desc}</span></div>`:''}
      </div>
      <div class="startCrRow">${startCrChipHtml('contract')}${startCrChipHtml('rune')}</div>
      ${unlocked
        ? `<button class="btn red block" data-act="startRun" style="min-height:54px;font-size:17px">${sel.nm}(으)로 등반 시작</button>`
        : `<button class="btn gold block" data-act="unlockJob" data-id="${sel.id}" style="min-height:54px;font-size:14px" ${P.souls < sel.cost? 'disabled':''}>${sel.nm} 해금 — ◆ ${sel.cost}${P.souls < sel.cost? ` (◆${sel.cost-P.souls} 부족)` : ''}</button>`}
    </div>
  </div>`;
}

function labTabsHtml(tab){
  const T = [['part','부품'],['contract','계약'],['rune','룬'],['upgrade','확정 강화']];
  return `<div class="labTabs">${T.map(([k,nm])=>`<button class="labTab ${tab===k?'on':''}" data-act="labTab" data-t="${k}" aria-pressed="${tab===k}">${nm}</button>`).join('')}</div>`;
}
function labCrRowsHtml(kind){
  const all = crList(kind); const store = contractStore(kind);
  return all.map(def=>{
    const lv = store.owned[def.id]||0; const T = DATA.TIERS[def.tier];
    const key = kind==='contract'? 'contract' : 'rune';
    const equipped = !!(G.run && G.run[key] === def.id);
    const lines = lv? def.lines(lv) : [def.desc];
    return `<div class="labCrRow ${equipped?'on':''} ${lv?'':'locked'}" style="border-color:${lv? T.col+'88' : '#4a4458'}">
      <div class="lc-ico" style="border-color:${lv? T.col : '#4a4458'}">${ART.item('acc', lv? T.col : '#5a5468', kind==='contract'? '성배' : '부적')}</div>
      <div class="lc-tx">
        <b><span style="color:${lv? T.col : '#8a8296'}">${def.nm}</span> ${lv? `<span class="li-lv">Lv.${lv}/${DATA.CR_MAX}</span>` : ''} <span class="tierBadge tier-${def.tier}" style="font-size:9px;padding:0 4px">${T.nm} ${T.star}</span></b>
        <span>${lines.join(' · ')}</span>
      </div>
      ${lv
        ? `<button class="lc-btn ${equipped?'eq':''}" data-act="crEquip" data-kind="${kind}" data-id="${def.id}" ${G.run? '' : 'disabled'} aria-label="${def.nm} ${equipped?'장착 해제':'장착'}">${equipped? '해제' : (G.run? '장착' : '등반 중')}</button>`
        : `<span class="tag">미보유</span>`}
    </div>`;
  }).join('');
}
function labUpgradeCards(){
  const cards = [];
  for(const p of DATA.LAB){ const lv=P.lab.owned[p.id]||0; if(lv>0 && lv<DATA.LAB_MAX_LV) cards.push({kind:'part', id:p.id, nm:p.nm, lv, max:DATA.LAB_MAX_LV, sub:p.desc+` (${p.val(lv)} → ${p.val(lv+1)})`, col:'#f0c250'}); }
  for(const c of DATA.CONTRACTS){ const lv=P.contracts.owned[c.id]||0; if(lv>0 && lv<DATA.CR_MAX) cards.push({kind:'contract', id:c.id, nm:c.nm, lv, max:DATA.CR_MAX, sub:'→ '+upNextSub(c, lv), col:DATA.TIERS[c.tier].col}); }
  for(const rn of DATA.RUNES){ const lv=P.runes.owned[rn.id]||0; if(lv>0 && lv<DATA.CR_MAX) cards.push({kind:'rune', id:rn.id, nm:rn.nm, lv, max:DATA.CR_MAX, sub:'→ '+upNextSub(rn, lv), col:DATA.TIERS[rn.tier].col}); }
  return cards;
}
function upNextSub(def, lv){
  const cur = def.lines(lv), nx = def.lines(lv+1);
  const ch = nx.filter((x,i)=> x !== cur[i]);
  return ch.length? ch.join(' · ') : (nx[0]||'');
}
function labUpFilterHtml(){
  const f = G.labUpFilter || 'all';
  const all = labUpgradeCards();
  const cnt = k => k==='all'? all.length : all.filter(c=>c.kind===k).length;
  const T = [['all','전체'],['part','부품'],['contract','계약'],['rune','룬']];
  return `<div class="upChips">${T.map(([k,nm])=>`<button class="upChip ${f===k?'on':''}" data-act="labUpFilter" data-t="${k}" aria-pressed="${f===k}">${nm} <small>${cnt(k)}</small></button>`).join('')}</div>`;
}
function labUpgradeRowsHtml(){
  const f = G.labUpFilter || 'all';
  const all = labUpgradeCards();
  const kindNm = {part:'부품', contract:'계약', rune:'룬'};
  if(!all.length) return `<p class="dnote" style="text-align:center;padding:10px 0">확정 강화할 부품·계약·룬이 없다 — 아직 보유하지 않았거나 모두 최대 강화(Lv.${DATA.LAB_MAX_LV}) 상태다. 먼저 뽑기로 해금하시오.</p>`;
  const cards = f==='all'? all : all.filter(c=>c.kind===f);
  if(!cards.length) return `<p class="dnote" style="text-align:center;padding:10px 0">${kindNm[f]||''} 중 확정 강화할 항목이 없다 — 모두 최대 강화(Lv.${f==='part'? DATA.LAB_MAX_LV : DATA.CR_MAX}) 상태다.</p>`;
  return cards.map(c=>{ const cost = DATA.labUpgradeCost(c.lv); return `<button class="labUpBtn" data-act="labUpgrade" data-kind="${c.kind}" data-id="${c.id}" ${P.souls<cost?'disabled':''} aria-label="${c.nm} Lv.${c.lv}→${c.lv+1} 확정 강화 ◆${cost}">
    <span class="lu-ico" style="border-color:${c.col};color:${c.col}">Lv.${c.lv}<i>→${c.lv+1}</i></span>
    <span class="lu-tx"><b style="color:${c.col}">${c.nm} <em class="lu-kind">${kindNm[c.kind]||''}</em></b><small>${c.sub}</small></span>
    <span class="lu-cost">◆ ${cost}</span>
  </button>`; }).join('');
}
/* v5.16 실험실 부품 20종 아이콘 매핑 (기존 속성 원화 el_*.webp 재사용) */
const LAB_ICO = {heart:'poison', skin:'physical', reflect:'pierce', wall:'pierce', greed:'holy', limit:'holy', first:'holy', fang:'physical',
  noAgony:'holy', critEye:'pierce', pierceSeal:'pierce', hasteCore:'magic', luckyDice:'holy', aegisCore:'holy', sageRune:'magic', ghostStep:'magic',
  unyielding:'physical', immuneCore:'holy', counterFang:'physical', venomMaster:'poison'};
function htmlLab(){
  const tab = G.labTab || 'part';
  let body = '';
  if(tab === 'part'){
    const eq = P.lab.equipped;
    const rows = DATA.LAB.map(p=>{
      const lv = P.lab.owned[p.id]||0; const on = eq.includes(p.id);
      return `<button class="labItem ${on?'on':''}" data-act="labToggle" data-id="${p.id}" ${lv? '' : 'disabled'} aria-pressed="${on}">
        <div class="li-ico">${ART.elIcon(LAB_ICO[p.id]||'physical')}</div>
        <div class="li-tx">
          <b>${p.nm} ${lv? `<span class="li-lv">Lv.${lv}/${DATA.LAB_MAX_LV}</span>` : ''}</b>
          <span>${p.desc}${lv? ' → 현재 '+p.val(lv) : ''} ${on? ' · 장착 중':''}</span>
        </div>
        ${lv? `<span class="tag ${on?'c':''}">${on?'장착 중':'장착'}</span>` : `<span class="tag">미보유</span>`}
      </button>`;
    }).join('');
    body = `<div class="labHead">
        <b>실험실 부품 ${DATA.LAB.length}종 — ${eq.length}/${DATA.LAB_SLOTS}칸 장착 중</b>
        <p>영혼석으로 부품을 뽑아 모든 등반에 적용한다. 최대 ${DATA.LAB_SLOTS}칸 장착 · 중복 부품은 강화(최대 Lv.${DATA.LAB_MAX_LV}).</p>
        <button class="btn gold block" data-act="labDraw" style="margin-top:9px" ${P.souls < DATA.LAB_DRAW_COST? 'disabled':''}>부품 뽑기 — ◆ ${DATA.LAB_DRAW_COST}</button>
      </div>
      <div class="labList">${rows}</div>
      <div class="labHead" style="margin-top:10px">
        <b>떠돌이 시체 보관함 — ${P.corpses.length}/5</b>
        <p style="text-align:left">${P.corpses.length? P.corpses.map(c=>`${c.nm}(${c.jobNm||''} Lv.${c.lv}) · ${c.floor}층 · ${c.item? c.item.nm:''}`).join('<br>') : '아직 시체가 없다. 죽으면 시체가 탑에 남는다.'}</p>
      </div>`;
  } else if(tab === 'contract' || tab === 'rune'){
    const kn = crName(tab);
    body = `<div class="labHead">
        <b>${kn} 뽑기 — ◆ ${CR_DRAW_COST}</b>
        <p>${tab==='contract'? '계약(부적)' : '룬'} 최대 1개 장착 · 중복은 Lv.${DATA.CR_MAX}까지 강화, 만렙 중복은 40 ◆ 환급. 보스·정예·보물·도박 방에서도 나온다.</p>
        <button class="btn gold block" data-act="crDraw" data-kind="${tab}" style="margin-top:9px" ${P.souls < CR_DRAW_COST? 'disabled':''}>${kn} 뽑기 — ◆ ${CR_DRAW_COST}</button>
      </div>
      <div class="labList">${labCrRowsHtml(tab)}</div>`;
  } else {
    body = `<div class="labHead">
        <b>확정 강화 — 단계별 ◆ ${DATA.labUpgradeCost(1)} → ${DATA.labUpgradeCost(2)} → ${DATA.labUpgradeCost(3)} → ${DATA.labUpgradeCost(4)}</b>
        <p>운 없이 원하는 부품·계약·룬 하나를 골라 Lv +1. (최대 Lv.${DATA.LAB_MAX_LV} · 현재 단계보다 높을수록 비용이 오른다)</p>
      </div>
      ${labUpFilterHtml()}
      <div class="labList">${labUpgradeRowsHtml()}</div>`;
  }
  return `<div class="screenIn labScreen" style="padding-top:6px">
    <div class="hd"><button class="backBtn" data-act="goTitle" aria-label="뒤로">←</button><h2>실험실</h2><span class="sp"></span><div class="soulPill">${ART.soul}<b>${fmt(P.souls)}</b></div></div>
    ${labTabsHtml(tab)}
    ${body}
  </div>`;
}

/* ─────────── 도감 화면 ─────────── */
function htmlCodex(){
  const tab = G.codexTab || 'mon';
  const cs = codexStats(); const m = codexModel();
  const tabs = [['mon','마물'],['item','장비'],['skill','스킬'],['cr','계약·룬'],['region','지역']];
  const list = m[tab] || [];
  const tiles = list.map(x=>{
    const lock = !x.seen;
    return `<div class="cxTile ${lock?'locked':''} ${x.uq?'uq':''}" data-key="${x.key}">
      <div class="cxArt">${x.art}${lock? `<span class="cxLock">${ART.lock}</span>`:''}</div>
      <b>${lock? '???' : x.nm}</b>
      <small>${x.sub}</small>
    </div>`;
  }).join('');
  const c = cs.cats[tab] || {found:0,total:0};
  /* v5-7 — 장비 탭에 '전설의 무구' 155종 진행률 + 발견 이름 칩 (UI 비대 없이 한 블록) */
  const nlist = m.named || []; const nseen = nlist.filter(x=>x.seen);
  const nPct = nlist.length? Math.round(nseen.length/nlist.length*100) : 0;
  const namedBlock = tab === 'item' ? `<div class="cxNamed" id="cxNamed">
    <div class="cxNamedHead"><b>✦ 전설의 무구</b><small>발견 <b>${nseen.length}</b> / ${nlist.length} · ${nPct}%</small></div>
    <div class="cxNamedBar"><i style="width:${nPct}%"></i></div>
    ${nseen.length
      ? `<div class="cxNamedChips">${nseen.map(x=>{ const u = DATA.UNIQUES.find(q=>q.k===x.k); const fg = !!(u && u.forbidden); return `<span class="cxNamedChip${fg?' fg':''}">${x.nm}<em>${DATA.SLOT_NM[x.slot]}</em></span>`; }).join('')}</div>`
      : `<p class="dnote" style="margin:2px 0 0;text-align:center">아직 발견한 전설의 무구가 없다 — 고유(★★★★★) 장비에서 60% 확률로 등장</p>`}
  </div>` : '';
  return `<div class="screenIn cxScreen">
    <div class="hd"><button class="backBtn" data-act="subBack" aria-label="뒤로">←</button><h2>도감</h2><span class="sp"></span><div class="soulPill">${ART.soul}<b>${fmt(P.souls)}</b></div></div>
    <div class="cxTop">
      <div class="cxPctRow"><b class="cxPct">${cs.pct}%</b><span>전체 발견 <b>${cs.found}</b> / ${cs.total}</span></div>
      <div class="cxBar"><i style="width:${cs.pct}%"></i></div>
    </div>
    <div class="cxTabs">${tabs.map(([k,nm])=>{ const cc=cs.cats[k]; return `<button class="cxTab ${tab===k?'on':''}" data-act="codexTab" data-t="${k}" aria-pressed="${tab===k}"><b>${nm}</b><small>${cc.found}/${cc.total}</small></button>`; }).join('')}</div>
    <div class="cxHead"><b>${tabs.find(t=>t[0]===tab)[1]}</b><small>발견 ${c.found} / ${c.total} · ${c.total? Math.round(c.found/c.total*100):0}%</small></div>
    ${namedBlock}
    <div class="cxGrid">${tiles}</div>
    <p class="dnote" style="text-align:center">발견한 마물·보스·장비·스킬·계약·룬·지역이 색으로 밝혀진다 · 흑백 실루엣은 아직 미발견</p>
  </div>`;
}

/* ─────────── 지역 선택 / 재파밍 화면 ─────────── */
function htmlRegions(){
  const jobs = DATA.JOBS.map(j=>{
    const u = isJobUnlocked(j.id); const sel = G.selJob === j.id;
    return `<button class="rjChip ${sel?'on':''} ${u?'':'locked'}" data-act="selRegJob" data-id="${j.id}" ${u? '' : 'disabled'} aria-pressed="${sel}" style="border-color:${sel? j.col : '#6c6478'};${sel? 'color:'+j.col+';':''}">${j.nm}${u? '' : `<small>◆ ${j.cost}</small>`}</button>`;
  }).join('');
  const cards = DATA.REGIONS.map((r,idx)=>{
    const un = regionUnlocked(r.id);
    const prev = idx>0? DATA.REGIONS[idx-1] : null;
    const bossesTxt = r.bosses.length? r.bosses.map(f=>{ const b=DATA.BOSSES.find(x=>x.at===f); return f+'층 '+(b? b.nm : ''); }).join(' · ') : '강화 지배자 무한 등장';
    return `<div class="rgCard ${un?'open':'locked'}" style="border-color:${un? r.col+'aa' : '#4a4458'}">
      <div class="rgIco" style="box-shadow:0 0 0 1.5px ${un? r.col+'99' : '#4a4458'}">${ART.room(r.ico)}</div>
      <div class="rgTx">
        <b style="color:${un? r.col : '#8a8296'}">${r.nm} <em>${r.from}~${r.to>1000?'∞':r.to}층</em></b>
        <small>${un? r.desc : (prev? prev.nm+' 보스 격파로 해금된다' : '잠김')}</small>
        <span class="rgBoss">보스: ${bossesTxt}</span>
      </div>
      ${un
        ? `<button class="btn ${r.id==='crypt'?'green':'gold'} rgGo" data-act="regionStart" data-id="${r.id}" aria-label="${r.nm} ${r.from}층부터 재파밍 시작">재파밍<small>${r.from}층 · Lv.${r.startLv}</small></button>`
        : `<span class="rgLock" aria-label="잠김">${ART.lock}</span>`}
    </div>`;
  }).join('');
  return `<div class="screenIn rgScreen">
    <div class="hd"><button class="backBtn" data-act="subBack" aria-label="뒤로">←</button><h2>지역 이동 · 재파밍</h2><span class="sp"></span><div class="soulPill">${ART.soul}<b>${fmt(P.souls)}</b></div></div>
    <div class="rgHint">해금한 지역은 <b>어디든 그 시작 층부터</b> 새 등반으로 들어가 장비·계약·룬·영혼석을 다시 모은다. 직업을 고르고 [재파밍]을 누른다.</div>
    <div class="rjChips">${jobs}</div>
    <div class="startCrRow rgCrRow">${startCrChipHtml('contract')}${startCrChipHtml('rune')}</div>
    <div class="rgList">${cards}</div>
    <p class="dnote" style="text-align:center">지역의 마지막 보스를 쓰러뜨리면 다음 지역이 열린다 · 진행 중인 등반이 있으면 그 슬롯을 버리고 새로 시작한다</p>
  </div>`;
}

/* ─────────── 주사위 도박 · 함정 이벤트 ─────────── */
const DIE_PIPS = {1:[5], 2:[1,9], 3:[1,5,9], 4:[1,3,7,9], 5:[1,3,5,7,9], 6:[1,3,4,6,7,9]};
function dieHtml(n, opts){
  opts = opts||{}; const pips = DIE_PIPS[n] || []; let cells = '';
  for(let i=1;i<=9;i++) cells += `<i class="${pips.includes(i)?'on':''}"></i>`;
  return `<span class="die ${opts.cls||''}"${opts.id? ` id="${opts.id}"`:''} role="img" aria-label="주사위 ${n}">${cells}</span>`;
}
function diceMainKey(){
  const j = DATA.JOB_MAP[G.run.job] || DATA.JOBS[0];
  let best = 'str'; for(const k of ['str','dex','int','fai']) if((j.st[k]||0) > (j.st[best]||0)) best = k;
  return best;
}
function diceHpCost(pct){
  const r = G.run, st = totalStats();
  const d = Math.max(1, Math.round(st.hpMax * pct));
  const before = r.hp; r.hp = Math.max(1, r.hp - d);
  return before - r.hp;
}
function diceSouls(n){
  /* v5.18 — 주사위 방의 영혼석 획득에도 계약·실험실의 soulPct 배율을 적용(잃는 금액은 그대로) */
  n = (n >= 0) ? Math.round(n * soulGainMul()) : Math.round(n);
  if(n >= 0){ P.souls += n; G.run.souls += n; saveSouls(); return n; }
  const cut = Math.min(P.souls, -n); P.souls -= cut; G.run.souls = Math.max(0, (G.run.souls||0) - cut); saveSouls(); return -cut;
}
function diceStatUp(n){
  const key = diceMainKey(); const before = G.run.base[key];
  const add = Math.max(1, Math.round(n * btBase(G.run.floor)));   // 층 성장 곡선에 맞춰 보정
  G.run.base[key] = r1(G.run.base[key] + add);
  return {nm: DATA.STATS[key].nm, delta: r1(G.run.base[key] - before)};
}
function diceMaxHpCut(pct){
  const r = G.run; const before = r.base.hp;
  r.base.hp = Math.max(10, Math.round(r.base.hp * (1 - pct)));
  const st = totalStats(); if(r.hp > st.hpMax) r.hp = st.hpMax;
  return before - r.base.hp;
}
const PASS_IDS = ['chest','altar','stele','merchant'];
function addMark(nm, desc){ if(!G.run) return; if(!Array.isArray(G.run.marks)) G.run.marks = []; G.run.marks.push({nm, desc}); }
const DICE_RESOLVE = {
  chest(roll){
    const F = G.run.floor;
    if(roll >= 6){
      const item = genItem(F, {rarity:4});
      return {grade:'big', headline:'대박! 고유 장비 출현 ✦', lines:[['주사위','6'],['보물', item.nm],['등급','고유 ★★★★★ — 전설 위 최상위']], queue:[()=>showLoot(item,'dice')], toast:'대박! 고유 장비!'};
    }
    if(roll === 5){
      const item = genItem(F, {rarity:3});
      const kind = Math.random()<0.5? 'contract':'rune';
      const res = crGrant(kind);
      return {grade:'big', headline:'대박! 전설 장비 + '+crName(kind), lines:[['주사위','5'],['보물', item.nm+' (전설 ★★★★☆)'], [crName(kind), res.def.nm+' · '+(res.isNew? 'Lv.1 새로 해금' : 'Lv.'+res.lv+' 강화')]], queue:[()=>showLoot(item,'dice')], toast:'대박! 전설 장비 + '+crName(kind)};
    }
    if(roll >= 3){
      const g = diceSouls(24 + F*4);
      return {grade:'mid', headline:'궤짝에서 영혼석이 쏟아졌다', lines:[['주사위', String(roll)],['영혼석','+'+g+' ◆']], toast:'소소한 보상 +'+g+' ◆'};
    }
    const d = diceHpCost(0.22);
    return {grade:'bad', headline:'함정! 미믹의 기습', lines:[['주사위', String(roll)],['미믹의 일격','HP −'+fmt(d)],['남은 HP', fmt(G.run.hp)+' / '+fmt(totalStats().hpMax)]], toast:'함정! 미믹의 기습 — HP −'+fmt(d)};
  },
  altar(roll){
    const F = G.run.floor;
    if(roll >= 5){
      const kind = Math.random()<0.5? 'contract':'rune';
      const res = crGrant(kind); const su = diceStatUp(2);
      return {grade:'big', headline:'대박! 제단의 축복', lines:[['주사위', String(roll)],[crName(kind), res.def.nm+' · '+(res.isNew? 'Lv.1 해금' : 'Lv.'+res.lv+' 강화')],[su.nm,'+'+su.delta+' (영구)']], toast:'대박! '+crName(kind)+' + '+su.nm+' +'+su.delta};
    }
    if(roll >= 3){
      const su = diceStatUp(1); const g = diceSouls(30 + F*3);
      return {grade:'mid', headline:'제단의 은총', lines:[['주사위', String(roll)],[su.nm,'+'+su.delta+' (영구)'],['영혼석','+'+g+' ◆']], toast:'은총 — '+su.nm+' +'+su.delta+' · +'+g+' ◆'};
    }
    const cut = diceMaxHpCut(0.06);
    return {grade:'bad', headline:'함정! 제단의 저주', lines:[['주사위', String(roll)],['저주','최대 HP −'+fmt(cut)],['남은 HP', fmt(G.run.hp)+' / '+fmt(totalStats().hpMax)]], toast:'제단의 저주 — 최대 HP −'+fmt(cut)};
  },
  stele(roll){
    const F = G.run.floor;
    if(roll >= 5){ const su = diceStatUp(3); const g = diceSouls(30 + F*2); return {grade:'big', headline:'대박! 비석의 축복', lines:[['주사위', String(roll)],[su.nm,'+'+su.delta+' (영구)'],['영혼석','+'+g+' ◆']], toast:'비석의 축복 — '+su.nm+' +'+su.delta}; }
    if(roll >= 3){ const g = diceSouls(48 + F*4); return {grade:'mid', headline:'영혼석이 쏟아졌다', lines:[['주사위', String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    const cut = diceMaxHpCut(0.08); const d = diceHpCost(0.10);
    return {grade:'bad', headline:'함정! 비석의 저주', lines:[['주사위', String(roll)],['최대 HP','−'+fmt(cut)],['HP','−'+fmt(d)]], toast:'비석의 저주 — 최대 HP −'+fmt(cut)};
  },
  corridor(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const su = diceStatUp(1); const g = diceSouls(60 + F*5); return {grade:'big', headline:'대박! 무사 통과', lines:[['주사위', String(roll)],['영혼석','+'+g+' ◆'],[su.nm,'+'+su.delta+' (영구)']], toast:'무사 통과! +'+g+' ◆'}; }
      if(roll === 4){ const g = diceSouls(50 + F*4); return {grade:'mid', headline:'아슬아슬하게 통과', lines:[['주사위', String(roll)],['영혼석','+'+g+' ◆']], toast:'통과! +'+g+' ◆'}; }
      const d = diceHpCost(0.18);
      return {grade:'bad', headline:'함정! 독침에 맞았다', lines:[['주사위', String(roll)],['독침','HP −'+fmt(d)],['남은 HP', fmt(G.run.hp)+' / '+fmt(totalStats().hpMax)]], toast:'독침! HP −'+fmt(d)};
    }
    if(roll >= 2){ const g = diceSouls(25 + F*2); return {grade: roll>=6? 'big':'mid', headline: roll>=6? '완벽하게 해제!' : '안전하게 통과', lines:[['주사위', String(roll)],['영혼석','+'+g+' ◆']], toast:'안전 통과 +'+g+' ◆'}; }
    const d = diceHpCost(0.08);
    return {grade:'bad', headline:'함정! 해제 실패', lines:[['주사위', String(roll)],['독침','HP −'+fmt(d)]], toast:'해제 실패 — HP −'+fmt(d)};
  },
  merchant(roll, choice, ctx){
    const stake = (ctx && ctx.stake) || 0;
    if(roll >= 5){
      const back = diceSouls(stake * 2);
      const lines = [['주사위', String(roll)],['도박 성공','영혼석 +'+back+' ◆ (2배 반환)']];
      let queue = [];
      if(roll === 6){ const item = genItem(G.run.floor, {rarity:3}); lines.push(['상인의 선물', item.nm+' (전설)']); queue = [()=>showLoot(item,'dice')]; }
      return {grade:'big', headline:'대박! '+(roll===6? '2배 반환 + 전설 장비' : '2배 획득'), lines, queue, toast:'도박 성공! +'+back+' ◆'};
    }
    if(roll >= 3){
      const back = diceSouls(Math.round(stake * 1.5));
      return {grade:'mid', headline:'본전 이상 — 1.5배', lines:[['주사위', String(roll)],['반환','영혼석 +'+back+' ◆']], toast:'1.5배 반환 +'+back+' ◆'};
    }
    return {grade:'bad', headline:'함정! 판돈을 잃었다', lines:[['주사위', String(roll)],['결과','판돈 '+stake+' ◆ 를 잃었다']], toast:'판돈 '+stake+' ◆ 를 잃었다'};
  },
  /* ── 원작풍 기묘한 이벤트 6종 ── */
  drywell(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const su = diceStatUp(5); const inc = Math.round(totalStats().hpMax*0.08); G.run.base.hp += inc; G.run.hp += inc; return {grade:'big', headline:'물은 차가웠다 — 목이 타들어간다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta+' (영구)'],['최대 HP','+'+fmt(inc)]], toast:'스탯 폭등 — '+su.nm+' +'+su.delta}; }
      if(roll >= 3){ const g = diceSouls(40 + F*4); return {grade:'mid', headline:'밑바닥에서 무언가 건져 올렸다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
      const cut = diceMaxHpCut(0.10); const d = diceHpCost(0.15);
      return {grade:'bad', headline:'함정 — 물이 살을 파고든다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)],['HP','−'+fmt(d)]], toast:'마른 우물의 저주 — 최대 HP −'+fmt(cut)};
    }
    if(roll === 6){ const item = genItem(F, {rarity: rollRarity(F, 1)}); return {grade:'big', headline:'우물 밑에서 유품이 떠올랐다', lines:[['주사위',String(roll)],['유품',item.nm]], queue:[()=>showLoot(item,'dice')], toast:'유품 발견 — '+item.nm}; }
    return {grade:'pass', headline:'돌소리만 메아리쳤다', lines:[['주사위',String(roll)],['결과','아무 일도 없었다']], toast:'…돌소리만 남았다'};
  },
  confession(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const su = diceStatUp(4); const g = diceSouls(50 + F*3); return {grade:'big', headline:'면죄 — 무언가가 등을 쓸어내렸다', lines:[['주사위',String(roll)],['축복',su.nm+' +'+su.delta+' (영구)'],['영혼석','+'+g+' ◆']], toast:'면죄 — '+su.nm+' +'+su.delta}; }
      if(roll >= 3){ const g = diceSouls(40 + F*3); return {grade:'mid', headline:'고해는 들리지 않았다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
      const cut = diceMaxHpCut(0.08);
      return {grade:'bad', headline:'함정 — 고해는 거절당했다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)],['결과','칸막이 안에서 웃음소리만 들린다']], toast:'고해 거절 — 최대 HP −'+fmt(cut)};
    }
    if(roll >= 4){ const g = diceSouls(20 + F*2); return {grade:'mid', headline:'입을 다물고 나왔다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    const d = diceHpCost(0.10);
    return {grade:'bad', headline:'함정 — 칸막이 너머에서 손이 뻗었다', lines:[['주사위',String(roll)],['손톱','HP −'+fmt(d)]], toast:'칸막이 너머의 손 — HP −'+fmt(d)};
  },
  crackedmirror(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const su = diceStatUp(6); const cut = diceMaxHpCut(0.05); addMark('거울 속의 나', su.nm+' +'+su.delta+' · 최대 HP −'+fmt(cut));
        return {grade:'big', headline:'변이 — 거울 속의 내가 먼저 웃었다', lines:[['주사위',String(roll)],['변이',su.nm+' +'+su.delta+' (영구)'],['대가','최대 HP −'+fmt(cut)]], toast:'스탯 폭등 — '+su.nm+' +'+su.delta}; }
      if(roll >= 3){ const su = diceStatUp(1); const g = diceSouls(30 + F*3); return {grade:'mid', headline:'금 간 틈으로 내가 더 보인다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
      const cut = diceMaxHpCut(0.12);
      return {grade:'bad', headline:'함정 — 거울이 내 이름을 먹었다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)]], toast:'거울의 저주 — 최대 HP −'+fmt(cut)};
    }
    if(roll >= 5){ const su = diceStatUp(2); const g = diceSouls(60 + F*5); return {grade:'big', headline:'유리가 갈라져 길이 열렸다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta],['영혼석','+'+g+' ◆']], toast:'유리 파편 — '+su.nm+' +'+su.delta}; }
    if(roll >= 3){ const g = diceSouls(30 + F*2); return {grade:'mid', headline:'깨진 유리가 반짝였다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    const d = diceHpCost(0.12);
    return {grade:'bad', headline:'함정 — 파편이 살을 갈랐다', lines:[['주사위',String(roll)],['파편','HP −'+fmt(d)]], toast:'유리 파편 — HP −'+fmt(d)};
  },
  whispergrave(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const item = genItem(F, {rarity: Math.max(3, rollRarity(F, 1))}); return {grade:'big', headline:'묘비가 이름을 삼키고 유품을 뱉었다', lines:[['주사위',String(roll)],['유품',item.nm]], queue:[()=>showLoot(item,'dice')], toast:'유품 — '+item.nm}; }
      if(roll >= 3){ const g = diceSouls(45 + F*4); return {grade:'mid', headline:'속삭임이 영혼석으로 바뀌었다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
      const cut = diceMaxHpCut(0.10); const d = diceHpCost(0.10);
      return {grade:'bad', headline:'함정 — 묘비가 내 이름을 불렀다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)],['HP','−'+fmt(d)]], toast:'속삭이는 묘비 — 최대 HP −'+fmt(cut)};
    }
    if(roll >= 5){ const su = diceStatUp(1); const g = diceSouls(30 + F*3); return {grade:'mid', headline:'귀를 막았더니 속삭임이 가라앉았다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    return {grade:'pass', headline:'묘비는 더 말을 걸지 않았다', lines:[['주사위',String(roll)],['결과','아무 일도 없었다']], toast:'…묘비가 조용해졌다'};
  },
  nameless(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 4){ const su = diceStatUp(8); const g = diceSouls(50 + F*4); addMark('이름 없는 자', su.nm+' +'+su.delta+' · 영혼석 +'+g);
        return {grade:'big', headline:'이름을 적었다 — 종이가 검게 타올랐다', lines:[['주사위',String(roll)],['변이',su.nm+' +'+su.delta+' (영구)'],['영혼석','+'+g+' ◆']], toast:'스탯 폭등 — '+su.nm+' +'+su.delta}; }
      const cut = diceMaxHpCut(0.15); const d = diceHpCost(0.10); addMark('이름 잃음', '최대 HP −'+fmt(cut));
      return {grade:'bad', headline:'함정 — 이름을 적었더니 나를 잊기 시작했다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)],['HP','−'+fmt(d)]], toast:'이름 없는 제물 — 최대 HP −'+fmt(cut)};
    }
    if(roll >= 5){ const su = diceStatUp(2); const g = diceSouls(30 + F*3); return {grade:'mid', headline:'종이를 찢었다 — 바람이 불었다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    return {grade:'pass', headline:'찢긴 종이는 다시 붙지 않았다', lines:[['주사위',String(roll)],['결과','아무 일도 없었다']], toast:'…종이가 바스러졌다'};
  },
  rottencrown(roll, choice){
    const F = G.run.floor;
    if(choice === 0){
      if(roll >= 5){ const su = diceStatUp(6); const g = diceSouls(60 + F*5); G.run.critBonus = (G.run.critBonus||0) + 10; addMark('썩은 왕관', su.nm+' +'+su.delta+' · 치명타 +10%');
        return {grade:'big', headline:'썩은 왕관이 머리에 달라붙었다', lines:[['주사위',String(roll)],['왕의 힘',su.nm+' +'+su.delta+' · 치명타 +10%'],['영혼석','+'+g+' ◆']], toast:'스탯 폭등 — '+su.nm+' +'+su.delta+' · 치명타 +10%'}; }
      if(roll >= 3){ const su = diceStatUp(3); const cut = diceMaxHpCut(0.06); return {grade:'mid', headline:'왕관이 무겁다 — 그만큼 힘은 들어찼다', lines:[['주사위',String(roll)],[su.nm,'+'+su.delta],['저주','최대 HP −'+fmt(cut)]], toast:'왕관 — '+su.nm+' +'+su.delta+' · 최대 HP −'+fmt(cut)}; }
      const cut = diceMaxHpCut(0.14); const d = diceHpCost(0.12);
      return {grade:'bad', headline:'함정 — 왕관이 목을 조여 왔다', lines:[['주사위',String(roll)],['저주','최대 HP −'+fmt(cut)],['HP','−'+fmt(d)]], toast:'썩은 왕관 — 최대 HP −'+fmt(cut)};
    }
    if(roll >= 4){ const g = diceSouls(30 + F*3); return {grade:'mid', headline:'왕관을 밟고 지나왔다', lines:[['주사위',String(roll)],['영혼석','+'+g+' ◆']], toast:'영혼석 +'+g+' ◆'}; }
    const d = diceHpCost(0.08);
    return {grade:'bad', headline:'함정 — 왕관에서 검은 연기가 뿜었다', lines:[['주사위',String(roll)],['연기','HP −'+fmt(d)]], toast:'검은 연기 — HP −'+fmt(d)};
  },
};
function settleDice(D){
  if(G.dice !== D || D.phase !== 'rolling') return;
  const ev = DATA.DICE_EVENTS.find(x=>x.id === D.evId);
  const fn = ev && DICE_RESOLVE[ev.id]; if(!fn) return;
  let res;
  try{ res = fn(D.roll, D.choice, D.ctx || {}); }
  catch(err){ console.error(err); res = {grade:'pass', headline:'아무 일도 없었다', lines:[['결과','조용히 지나간다']], queue:[]}; }
  res.lines = (D.pre || []).concat(res.lines || []);
  if(!res.queue) res.queue = [];
  res.roll = D.roll;
  D.result = res; D.phase = 'result';
  if(res.grade === 'big' || res.grade === 'mid') SFX.coin(); else if(res.grade === 'bad') SFX.poison(); else SFX.step();
  if(res.toast) toast(res.toast);
  if(G.run) saveRun();
  render();
  if(canAuto() && autoFlow()) scheduleAutoChoice(()=>ACT.diceNext());
}
function htmlDice(){
  const D = G.dice, r = G.run;
  if(!D || !r) return htmlTitle();
  const ev = DATA.DICE_EVENTS.find(x=>x.id === D.evId); if(!ev) return htmlTitle();
  const reg = DATA.regionOf(r.floor);
  const res = D.result; const rolling = D.phase === 'rolling';
  const face = rolling? (D.face||1) : (res && res.roll? res.roll : 0);
  const gradeCls = res? ('g-'+res.grade) : '';
  const dieStr = face
    ? dieHtml(face, {cls: (rolling? 'rolling ' : (res && res.roll? 'pop ' : '')) + gradeCls})
    : `<span class="dieBlank" aria-hidden="true">?</span>`;
  let body = '';
  if(D.phase === 'choose'){
    body = `<div class="diceChoices">${ev.choices.map((ch,i)=>`<button class="choiceCard ${i===0? 'gold':'cyan'} dChoice" data-act="diceChoice" data-o="${i}">
        <div class="cc-ico">${ART.room(i===0? ev.ico : 'gate')}</div>
        <div><b>${ch.label}</b><span>${ch.sub}</span></div>
      </button>`).join('')}</div>
      <p class="diceNote">${ev.rollNote || '주사위 1~6 — 5~6 대박 · 3~4 소소 · 1~2 함정'}</p>`;
  } else if(rolling){
    body = `<div class="diceRolling">주사위가 굴러간다…</div>`;
  } else if(res){
    const gTxt = res.grade === 'big'? '대박' : res.grade === 'mid'? '소소한 보상' : res.grade === 'bad'? '함정' : '지나감';
    body = `<div class="diceResult ${res.grade}">
        <div class="drGrade">${gTxt}</div>
        <div class="drHead">${res.headline}</div>
        <div class="sumCard">${res.lines.map(l=>`<div class="row"><span>${l[0]}</span><b>${l[1]}</b></div>`).join('')}</div>
      </div>
      <button class="btn gold block diceNextBtn" data-act="diceNext">계속</button>`;
  }
  return `<div class="lootScreen diceScreen">
    <div class="lootTitle"><h2>${ev.title}</h2><p><span style="color:${reg.col};font-weight:700">${reg.nm}</span> · 미궁 ${r.floor}층 · 기묘한 이벤트</p></div>
    <div class="diceStage"><div class="diceGlow ${gradeCls}"></div><div class="diceBox" id="diceBox">${dieStr}</div></div>
    <p class="diceDesc">${ev.desc}</p>
    ${body}
  </div>`;
}

/* ─────────── 계약 · 룬 시트 / 상세 ─────────── */
function crSheetHtml(kind){
  const kn = crName(kind);
  const key = kind==='contract'? 'contract' : 'rune';
  const curId = G.run && G.run[key];
  const all = crList(kind); const store = contractStore(kind);
  const owned = all.filter(d=>(store.owned[d.id]||0) > 0).sort((a,b)=>DATA.TIER_ORDER.indexOf(a.tier) - DATA.TIER_ORDER.indexOf(b.tier));
  const canEq = G.scr === 'room';
  const curDef = curId? crDef(kind, curId) : null; const curLv = curId? (store.owned[curId]||0) : 0;
  const curBox = (curDef && curLv)
    ? `<div class="crCur tier-${curDef.tier}" style="border-color:${DATA.TIERS[curDef.tier].col}">
        <div class="crCurTop"><b style="color:${DATA.TIERS[curDef.tier].col}">${curDef.nm} <em>Lv.${curLv}</em></b><button class="crInfo" data-act="crDetail" data-kind="${kind}" data-id="${curDef.id}" aria-label="${curDef.nm} 상세 보기"><i class="ii">i</i></button></div>
        <div class="crCurLines">${curDef.lines(curLv).map(x=>kwChip(x)).join(' · ')}</div>
        <p class="dnote">${curDef.desc}</p>
      </div>`
    : `<div class="dnote" style="text-align:center;padding:2px 0 4px">장착 중인 ${kn}이 없다${canEq? ' — 아래에서 고르세요' : ''}</div>`;
  const rows = owned.map(d=>{
    const lv = store.owned[d.id]||0; const T = DATA.TIERS[d.tier]; const on = curId === d.id;
    return `<div class="crRow ${on?'on':''}" style="border-color:${on? T.col : T.col+'55'}">
      <button class="crPick" data-act="crEquip" data-kind="${kind}" data-id="${d.id}" ${canEq? '' : 'disabled'} aria-label="${d.nm} ${on?'장착 해제':'장착'}">
        <span class="crIco" style="color:${T.col};border-color:${T.col}">${kind==='contract'?'◆':'✦'}</span>
        <span class="crTx"><b style="color:${T.col}">${d.nm} <em class="xLv">Lv.${lv}</em></b><small>${d.lines(lv).join(' · ')}</small></span>
        <span class="crSt ${on?'on':''}">${on? '장착 중' : (canEq? '장착' : '—')}</span>
      </button>
      <button class="crInfo" data-act="crDetail" data-kind="${kind}" data-id="${d.id}" aria-label="${d.nm} 상세 보기"><i class="ii">i</i></button>
    </div>`;
  }).join('');
  return `<h3><span>${kn}${kind==='contract'? ' (부적)' : ''}</span><span class="sp"></span><button class="closeX" data-act="closeSheet" aria-label="닫기">✕</button></h3>
    <p class="dnote" style="margin-bottom:6px">${kind==='contract'? '등반에 계약 1개' : '등반에 룬 1개'}를 장착한다 · 보스·정예·보물·도박 방·실험실 ${kn} 뽑기로 해금·강화(Lv.${DATA.CR_MAX})${canEq? '' : ' · 전투 중에는 교체할 수 없다 — 방에서 교체'}</p>
    ${curBox}
    <div class="crList">${rows || `<p class="dnote" style="text-align:center;padding:10px 0">아직 ${kn}이 없다 — 보스·정예·보물·도박 방·실험실 뽑기에서 얻는다.</p>`}</div>`;
}
function crDetailHtml(kind, id){
  const def = crDef(kind, id); if(!def) return '';
  const lv = crOwnedLv(kind, id); const T = DATA.TIERS[def.tier]; const kn = crName(kind);
  const showLv = lv || 1; const lines = def.lines(showLv);
  const key = kind==='contract'? 'contract' : 'rune';
  const equipped = !!(G.run && G.run[key] === id);
  const canEq = G.scr === 'room' && lv > 0;
  const nextLv = (lv > 0 && lv < DATA.CR_MAX)? def.lines(lv+1) : null;
  return `<div class="detailWrap">
    <div class="detailHead">
      <div class="detailIco ${def.tier==='U'?'uq':''}" style="border-color:${T.col}">${ART.item('acc', T.col, kind==='contract'? '성배' : '부적')}</div>
      <div class="detailTitle">
        <div class="dtName" style="color:${T.col}">${def.nm} <span class="dtLv">Lv.${showLv}${lv? '' : ' (미보유)'}</span></div>
        <div class="dtChips">${tierBadgeHtml({tier:def.tier})}<span class="tag">${kn}</span>${equipped? '<span class="tag g">장착 중</span>':''}${lv? '': '<span class="tag">미보유</span>'}</div>
      </div>
      <button class="closeX" data-act="closeSheet" aria-label="닫기">✕</button>
    </div>
    <p class="dnote">${def.desc}</p>
    <div class="detailSec"><h4>효과 (Lv.${showLv})</h4><ul class="fxList">${lines.map(x=>`<li>${kwChip(x)}</li>`).join('')}</ul></div>
    ${nextLv? `<div class="detailSec"><h4>다음 강화 — Lv.${lv+1}</h4><ul class="fxList">${nextLv.map((x,i)=>`<li>${lines[i]? lines[i]+' → ' : ''}<b>${x}</b></li>`).join('')}</ul></div>` : (lv >= DATA.CR_MAX? `<div class="detailSec"><p class="dnote">최대 강화(Lv.${DATA.CR_MAX})다.</p></div>` : '')}
    <p class="dnote">${kn}은 계정에 한 번 해금하면 모든 등반에서 쓸 수 있고, 등반에는 1개만 장착한다. 보스·정예·보물·도박 방 드롭과 실험실 ${kn} 뽑기(◆${CR_DRAW_COST}), 확정 강화(단계별 ◆120→160→240→360)로 강화한다.</p>
    ${canEq? `<button class="btn ${equipped?'ghost':'gold'} block" data-act="crEquip" data-kind="${kind}" data-id="${id}">${equipped? kn+' 해제' : kn+' 장착'}</button>` : ''}
    <button class="btn ghost block" data-act="closeSheet">닫기</button>
  </div>`;
}

function roomName(room){
  if(!room) return '';
  const t = room.tags||[];
  if(t.includes('dice')) return room.dice? room.dice.nm : '도박';
  if(t.includes('boss')) return '보스';
  if(t.includes('calamity')) return '재앙';
  if(t.includes('bonfire')) return '화톳불';
  if(t.includes('rest')) return '휴식';
  if(t.includes('treasure')) return '보물';
  if(t.includes('altar')) return '제단';
  if(t.includes('corpse')) return '시체';
  return '마물';
}
function roomPrimaryTag(room){
  const t = room.tags||[];
  if(t.includes('dice')) return 'dice';
  if(t.includes('boss')) return 'boss';
  if(t.includes('calamity')) return 'calamity';
  if(t.includes('bonfire')) return 'bonfire';
  if(t.includes('rest')) return 'rest';
  if(t.includes('treasure')) return 'treasure';
  if(t.includes('altar')) return 'altar';
  if(t.includes('corpse')) return 'corpse';
  return 'maul';
}
function roomClass(room){
  const t = room.tags||[];
  if(t.includes('dice')) return 'dice';
  if(t.includes('boss')) return 'boss';
  if(t.includes('treasure')) return 'treasure';
  if(t.includes('altar')) return 'altar';
  if(t.includes('corpse')) return 'corpse';
  if(t.includes('bonfire')||t.includes('rest')) return 'torch';
  if(t.includes('torch')) return 'torch';
  if(t.includes('dark')||t.includes('flood')||t.includes('seal')||t.includes('flame')||t.includes('secret')) return 'special';
  return 'battle';
}
function roomDot(room){
  const t = room.tags||[];
  if(t.includes('dice')) return '#ff9a5a';
  if(t.includes('boss')) return '#ff3030';
  if(t.includes('corpse')) return '#58c7e0';
  if(t.includes('treasure')||t.includes('bonfire')||t.includes('rest')) return '#f0c250';
  if(t.includes('altar')) return '#b07df0';
  if(t.includes('secret')) return '#ffd166';
  if(t.includes('maul')) return '#e04848';
  return '#f4efe4';
}
function roomSub(room){
  const t = room.tags||[];
  if(t.includes('dice')) return room.dice? room.dice.title : '주사위 1~6 도박';
  if(t.includes('boss')) return room.enemy.nm;
  if(t.includes('corpse')) return `${room.corpse.nm} Lv.${room.corpse.lv} · ${room.corpse.floor}층`;
  if(t.includes('treasure')) return '장비 · 영혼석';
  if(t.includes('bonfire')) return '숨 고르기 / 스킬 강화';
  if(t.includes('rest')) return 'HP 35% 회복 후 보스전';
  if(t.includes('altar')) return '축복 아니면 저주';
  if(room.enemy){
    let s = t.includes('dark')? '???' : room.enemy.nm;
    if(t.includes('calamity')) s = '전설 확정 · '+s;
    else if(t.includes('tomb')) s = '정예 · '+s;
    return s;
  }
  return '';
}
/* 계약 · 룬 슬롯 버튼 (방·전투 공통) */
function crSlotBtnHtml(kind){
  const key = kind==='contract'? 'contract' : 'rune';
  const id = G.run && G.run[key];
  const def = id? crDef(kind, id) : null;
  const lv = id? crOwnedLv(kind, id) : 0;
  const act = kind==='contract'? 'contractInfo' : 'runeInfo';
  const glyph = kind==='contract'? '◆' : '✦';
  const kn = crName(kind);
  if(!def || !lv){
    return `<button class="xBtn empty" data-act="${act}" aria-label="${kn} 슬롯 비어 있음 — 자세히 보기">
      <span class="xIco">${glyph}</span>
      <span class="xTx"><b>${kn} 없음</b><small>${kind==='contract'? '보스·보물·도박 방에서 획득' : '탭해서 룬 장착하기'}</small></span>
    </button>`;
  }
  const T = DATA.TIERS[def.tier];
  const line0 = (def.lines(lv)[0] || '');
  return `<button class="xBtn ${kind==='contract'?'xc':'xr'} tier-${def.tier}" data-act="${act}" style="border-color:${T.col}99" aria-label="${kn} ${def.nm} (${T.nm} ${T.stars}성) Lv.${lv} 자세히 보기">
    <span class="xIco" style="color:${T.col};border-color:${T.col}">${glyph}<i>${T.k}</i></span>
    <span class="xTx"><b><em class="xK" style="color:${T.col}">${kn}</em> <span style="color:${T.col}">${def.nm}</span> <em class="xLv">Lv.${lv}</em></b><small>${line0}</small></span>
  </button>`;
}
/* v5-10 — 보상 방 배지 칩 (라벨 앞에 미니 칩으로) */
function roomRewardChip(room){
  const rw = room && room.reward; const R = rw && DATA.ROOM_REWARDS[rw]; if(!R) return '';
  return `<span class="rc-tag rew rew-${rw}" style="border-color:${R.col};color:${R.col}" aria-label="보상 방 — ${R.desc}">${R.ico} ${R.nm}</span>`;
}
function roomCard(room, kind, side){
  const cls = roomClass(room);
  const prim = roomPrimaryTag(room);
  const tags = roomRewardChip(room) + (room.tags||[]).filter(k=>k!=='maul' && k!==prim).map(k=>{
    const T = DATA.TAGS[k]; if(!T) return '';
    return `<span class="rc-tag${k==='secret'?' sec':''}" style="border-color:${T.col}99;color:${T.col}">${T.nm}</span>`;
  }).join('');
  const selCls = kind==='sel'? (side==='l'? 'selL':'selR') : '';
  const act = kind==='sel'? `data-act="chooseRoom" data-side="${side}"` : 'disabled';
  return `<button class="rcard ${cls} ${kind} ${selCls}" ${act}>
    <span class="dot" style="background:${roomDot(room)}"></span>
    <div class="rc-ico">${ART.roomCardIcon(room.tags, room)}</div>
    <div class="rc-nm">${roomName(room)}</div>
    <div class="rc-tags">${tags}</div>
    ${kind==='sel'? `<div class="rc-sub">${roomSub(room)}</div>`:''}
  </button>`;
}
function htmlRoom(){
  const r = G.run, t = G.tree, st = totalStats();
  if(!r || !t) return htmlTitle();
  const F = r.floor;
  const pair = t.pair || [];
  const pv = t.pv;
  const pvHtml = pv ? `<div class="rt-pv">
      <div class="rt-pair L">${roomCard(pv.l[0],'pv')}${roomCard(pv.l[1],'pv')}</div>
      <div class="rt-pair R">${roomCard(pv.r[0],'pv')}${roomCard(pv.r[1],'pv')}</div>
    </div>` : `<div class="rt-pv">
      <div class="rt-pair L" style="min-height:74px;display:flex;align-items:center;justify-content:center"><div style="text-align:center;color:#9a92aa;font-size:11px;line-height:1.5">보스 층계<br>앞이 보이지 않는다</div></div>
      <div class="rt-pair R" style="min-height:74px;display:flex;align-items:center;justify-content:center"><div style="text-align:center;color:#9a92aa;font-size:11px;line-height:1.5">보스를 쓰러뜨려야<br>다음 층이 보인다</div></div>
    </div>`;
  const two = pair.length >= 2;
  const selHtml = two
    ? `<div class="rt-sel"><div class="rcSlot">${roomCard(pair[0],'sel','l')}</div><div class="rcSlot">${roomCard(pair[1],'sel','r')}</div></div>
       <div class="arrowRow"><div class="arr">▲</div><div class="arr">▲</div></div>`
    : `<div class="rt-sel" style="grid-template-columns:minmax(0,1fr);padding:0 56px"><div class="rcSlot">${roomCard(pair[0],'sel','l')}</div></div>
       <div class="arrowRow" style="grid-template-columns:minmax(0,1fr);padding:0 56px"><div class="arr">▲</div></div>`;
  const hint = `<div class="hintRow"><span class="hrTx">어느 문으로 들어갈 것인가</span>
      <button class="autoChip ${G.autoPaused?'paused':(G.auto?'on':'')}" data-act="toggleAuto">${G.autoPaused? '자동 일시정지':(G.auto?'자동 ON':'자동 OFF')}</button></div>
    <div class="hintSub">${G.auto? '방 고르면 전투 자동 · 방·장비·스킬 직접' : '자동 OFF — 직접 조작'} · 좌(청록)/우(황금) 문 = 다음 방 · 배속 ${G.spd}x</div>`;
  const cur = t.cur;
  const reg = DATA.regionOf(F);
  const curBox = `<div class="curBox"><span class="cb-k">현재 위치</span><div class="cb-ico">${cur? ART.roomCardIcon(cur.tags, cur) : ART.room('gate')}</div><div class="cb-nm" style="font-size:10.5px">${cur? roomName(cur) : '진입로'}</div></div>`;
  const hpPct = clamp(r.hp / st.hpMax * 100, 0, 100);
  const xpNeed = xpNext(r.lv), xpPct = clamp(r.xp/xpNeed*100, 0, 100);
  /* ── 1줄 스탯 바 (근·기·지·신) — 주력 스탯은 금색 강조, 탭하면 캐릭터 시트 ── */
  const mainSk = jobMainStatKey();
  const statStrip = `<button class="statStrip" data-act="statSheet" aria-label="스탯 자세히 보기 — 근력 ${fmt(Math.round(st.str))} · 기량 ${fmt(Math.round(st.dex))} · 지능 ${fmt(Math.round(st.int))} · 신앙 ${fmt(Math.round(st.fai))}">` +
    [['str','근'],['dex','기'],['int','지'],['fai','신']].map(([k,lb])=>`<span class="ssK${k===mainSk?' main':''}">${lb} <b>${fmtStat(st[k])}</b></span>`).join('<i class="ssDot">·</i>') +
    `<i class="ssGo">›</i></button>`;
  const heroSkills = r.skills.map(s=>{
    const sk = DATA.SKILLS[s.id]; const T = DATA.tierOf(sk);
    return `<span class="hs-ic tier-${T.k}" style="border-color:${T.col}" aria-label="${sk.nm} ${T.nm}">${ART.skillIcon(sk)}</span>`;
  }).join('');
  /* v5-7 — 5슬롯 컴팩트 장비 타일 (무기·투구·방어구·장갑·장신구) — 390×680 무스크롤 유지 */
  const eqButtons = DATA.SLOT_ORDER.map(slot=>{
    const it = r.equip[slot];
    const SN = DATA.SLOT_NM[slot];
    if(!it) return `<button class="eqTile empty" data-act="itemInfo" data-slot="${slot}" aria-label="${SN} 비어 있음 — 자세히 보기"><span class="eqIco">${ART.item(slot,'#6c6478', SN)}</span><span class="etK">${SN}</span><b class="etN">비어 있음</b></button>`;
    const R = DATA.RARITY[it.rar]; const isU = it.rar>=4; const us = uniqList(it);
    const fgN = us.filter(u=>isForbidden(u.k)).length;
    const flame = itemFlame(it);
    /* v5-10 — 좁은 5슬롯 타일 이름: 등급 접두어(전설의·영웅의·단단한)는 색·불꽃 테두리로 이미 드러나므로 타일 표기에서만 생략 */
  const dn = it.nm.replace(/^(전설의|영웅의|단단한)\s+/, '');
  const dnCls = dn.length >= 7? ' lg' : '';
  return `<button class="eqTile${isU?' uq':''}${fgN?' fg':''}${flame?' flameBorder':''}" data-act="itemInfo" data-slot="${slot}" style="border-color:${fgN? '#ff4d6d' : (isU? R.col : R.col+'66')}" aria-label="${it.nm} (${R.nm} ${R.stars}성) ${SN} 자세히 보기">${flame? '<span class="flameFx" aria-hidden="true"></span>':''}<span class="eqIco">${ART.item(slot, R.col, it.nm, isU? {col2:R.col2} : null)}</span><span class="etK" style="color:${R.col}">${SN}</span><b class="etN${dnCls}" style="color:${R.col}">${dn}</b>${fgN? '<span class="etFg">금기</span>':(isU? '<span class="etUq">★5</span>':'')}</button>`;
  }).join('');
  const roomSkillChips = r.skills.map((s,i)=>{
    const sk = DATA.SKILLS[s.id]; const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
    return `<button class="roomSkill tier-${T.k}" data-act="skillInfo" data-i="${i}" style="border-color:${T.col}99" aria-label="${sk.nm} (${T.nm} ${T.stars}성) 자세히 보기"><span class="rsTier" style="color:${T.col};border-color:${T.col}">${T.k}</span><span class="rsIco">${ART.skillIcon(sk)}</span><span class="rsNm">${sk.nm}</span><span class="rsLv" style="color:${el.col}">Lv.${s.lv}</span></button>`;
  }).join('');
  const nextBoss = Math.ceil(F/10)*10;
  return `<div class="roomScreen">
    <div class="topBar">
      <div class="tb-cell floor"><div class="v">미궁 ${F}층</div><div class="k"><span style="color:${reg.col};font-weight:700">${reg.nm}</span> · 보스 ${nextBoss}층 · Lv.${r.lv}</div></div>
      <div class="tb-cell souls"><div class="v" style="color:#b8e6ff">◆ ${fmt(P.souls)}</div><div class="k">영혼석</div></div>
      <button class="tb-btn" data-act="help" aria-label="도움말">?</button>
      <button class="tb-btn" data-act="menu" aria-label="메뉴">☰</button>
    </div>
    <div class="roomTree">
      ${pvHtml}
      ${selHtml}
      ${hint}
      <div class="rt-bottom">
        <div class="rt-hero"><div class="heroArt">${ART.hero(DATA.JOB_MAP[r.job])}</div><div class="heroSkills">${heroSkills}</div></div>
        ${curBox}
        <div class="statBox">
          <div class="sb-name"><b>${r.nm} <span>Lv.${r.lv}</span></b><em style="font-style:normal;font-size:10px;color:#9c92aa">${DATA.JOB_MAP[r.job].nm}</em></div>
          <div class="hpBar${r.hp > st.hpMax + 0.5 ? ' over' : ''}"><i style="width:${hpPct}%"></i><span>${fmt(r.hp)}/${fmt(st.hpMax)}${hpOverTag(r.hp, st.hpMax)}</span></div>
          <div class="xpBar"><i style="width:${xpPct}%"></i><span>Exp ${xpPct.toFixed(1)}%</span></div>
          ${statStrip}
        </div>
      </div>
      <div class="eqRow5">${eqButtons}</div>
      <div class="eqExtraRow">${crSlotBtnHtml('contract')}${crSlotBtnHtml('rune')}</div>
      <div class="roomSkills">${roomSkillChips}</div>
    </div>
  </div>`;
}

/* ─────────── 전투 화면 ─────────── */
function tagColor(k){
  return ({dark:'p', flood:'c', seal:'p', flame:'r', torch:'g', ward:'c', tail:'g', trace:'g', secret:'g', tomb:'p', calamity:'r', boss:'r', corpse:'c', altar:'p', treasure:'g', bonfire:'g', rest:'g'})[k]||'';
}
function foeTagsHtml(b){
  const e = b.e; let out = '';
  if(e.kind==='elite') out += `<span class="tag p">정예</span>`;
  if(e.kind==='calamity') out += `<span class="tag r">재앙</span>`;
  if(e.kind==='corpse') out += `<span class="tag c">시체</span>`;
  if(e.kind==='boss') out += `<span class="tag r">보스</span>`;
  for(const k of (b.tags||[])){
    if(k==='maul' || k==='boss' || k==='tomb' || k==='calamity' || k==='corpse') continue;
    out += kwChip(DATA.TAGS[k].nm, DATA.TAGS[k].nm, 'tag '+tagColor(k));
  }
  if(e.agony>0) out += kwChip('단말마', '단말마', 'tag r');
  if(e.reflect>0) out += kwChip('반사', '반사', 'tag c');
  if(e.regen>0) out += kwChip('재생', '재생', 'tag gr');
  return out;
}
function pipsHtml(n){
  if(!n) return '';
  let out = '';
  for(let i=0;i<Math.min(n,8);i++) out += `<span class="pip on">${ART.pip}</span>`;
  if(n>8) out += `<span style="font-size:10px">+${n-8}</span>`;
  return out;
}
/* HP 바 위 노란 수치 — 방벽은 갯수만큼 * 나열(10개 초과 시 ×n), 보호막은 숫자 */
function barrierStarsHtml(n){
  n = Math.max(0, n|0);
  if(n <= 0) return '';
  if(n <= 10) return '*'.repeat(n);
  return '*'.repeat(10) + `<i class="gx">×${fmt(n)}</i>`;
}
function guardHtml(barrier, shield){
  const bn = Math.max(0, barrier|0), sn = Math.max(0, Math.round(shield||0));
  const bPart = bn > 0
    ? `<span class="gd gdB on">방벽 <b class="stars">${barrierStarsHtml(bn)}</b></span>`
    : `<span class="gd gdB off">방벽 <b>-</b></span>`;
  const sPart = sn > 0
    ? `<span class="gd gdS on">보호막 <b>${fmt(sn)}</b></span>`
    : `<span class="gd gdS off">보호막 <b>0</b></span>`;
  return bPart + `<span class="gdSep">·</span>` + sPart;
}
function statusHtml(side){
  const b = G.battle; if(!b) return '';
  let out = '';
  if(side==='foe'){
    const e = b.e; const s = e.status||{};
    if(s.poison>0) out += kwChip(`중독 ${s.poison}`, '중독', 'stChip gr');
    if(s.bleed>0) out += kwChip(`출혈 ${s.bleed}`, '출혈', 'stChip bad');
    if(s.petrify>0) out += kwChip(`석화 ${s.petrify}/3`, '석화', 'stChip gold');
    if(s.stun>0) out += kwChip(`기절 ${s.stun}`, '기절', 'stChip gold');
    if(s.defDownT>0) out += `<span class="stChip good">방어 −${Math.round(s.defDown*100)}%</span>`;
    if(s.atkDownT>0) out += `<span class="stChip good">약화 · 공격 −${Math.round(s.atkDown*100)}%</span>`;
    if(e.buffAtkT>0) out += kwChip(`공세 +${Math.round(e.buffAtk*100)}%`, '공세', 'stChip bad');
  } else {
    const s = b.status, bf = b.buffs;
    if(b.dark) out += kwChip('어둠', '어둠', 'stChip p');
    if(b.torch) out += kwChip('횃불', '횃불', 'stChip gold');
    if(b.flame) out += kwChip('화염', '화염', 'stChip bad');
    if(s.poison>0) out += kwChip(`중독 ${s.poison}`, '중독', 'stChip gr');
    if(s.bleed>0) out += kwChip(`출혈 ${s.bleed}`, '출혈', 'stChip bad');
    if(s.petrify>0) out += kwChip(`석화 ${s.petrify}/3`, '석화', 'stChip gold');
    if(bf.atkUpT>0) out += kwChip(`공세 +${Math.round(bf.atkUp*100)}% (${bf.atkUpT})`, '공세', 'stChip bad');
    if(bf.reflectT>0) out += kwChip(`반사 +${Math.round(bf.reflect*100)}% (${bf.reflectT})`, '반사', 'stChip good');
    if(bf.evadeT>0) out += kwChip(`회피 +${Math.round(bf.evade*100)}% (${bf.evadeT})`, '회피', 'stChip good');
    if(bf.critAddT>0) out += kwChip(`치명타 +${Math.round(bf.critAdd*100)}% (${bf.critAddT})`, '치명타', 'stChip good');
    if(bf.trackT>0) out += kwChip(`추적 (${bf.trackT})`, '추적', 'stChip good');
    if(bf.atkDownT>0) out += `<span class="stChip bad">약화 −${Math.round(bf.atkDown*100)}% (${bf.atkDownT})</span>`;
    if(bf.defDownT>0) out += `<span class="stChip bad">방어 −${Math.round(bf.defDown*100)}% (${bf.defDownT})</span>`;
    if(b.reflectBase>0) out += kwChip(`반사 ${Math.round(b.reflectBase*100)}%`, '반사', 'stChip good');
    if(b.lifesteal>0) out += kwChip(`흡혈 ${Math.round(b.lifesteal*100)}%`, '흡혈', 'stChip good');
    if(b.unyielding>0) out += kwChip(`불굴 ${b.unyielding}`, '불굴', 'stChip gold');
    if(b.dragonFlame>0) out += kwChip('용의 화염', '용의 화염', 'stChip pw');
    if(b.unholyBlood) out += kwChip('부정한 피', '부정한 피', 'stChip pw');
    if(b.poisonOnHit>0) out += kwChip(`독 부여 ${b.poisonOnHit}`, '중독', 'stChip gr');
    if(b.bleedOnHit>0) out += kwChip(`출혈 부여 ${b.bleedOnHit}`, '출혈', 'stChip bad');
    if(b.counter>0) out += kwChip(`반격 ${b.counter}%`, '반격', 'stChip good');
    if(b.adversity>0) out += kwChip('역경', '역경', 'stChip pw');
    if(b.eyeForEye>0) out += kwChip(`눈에는 눈 ${b.eyeForEye}%`, '눈에는 눈', 'stChip pw');
    if(b.berserk) out += kwChip('광전사', '광전사', 'stChip pw');
    if(b.transcendentHeal) out += kwChip('초월 치유', '초월 치유', 'stChip pw');
    if(b.undying>0) out += kwChip(`불사 ${b.undying}`, '불사', 'stChip pw');
  }
  return out;
}
function skillBtnHtml(i){
  const b = G.battle, r = G.run;
  const s = r.skills[i]; const sk = DATA.SKILLS[s.id];
  const sealed = b.seals.includes(i);
  const cooling = s.cd>0;
  const el = DATA.ELS[sk.el]; const fx = sk.fx||{}; const sf = skillFxAt(sk, s.lv); const T = DATA.tierOf(sk);
  const dm = 1 + (b.dmgUp||0);
  const sub = sk.pwr>0 ? Math.round(DATA.skillPow(sk, s.lv)*dm)+'%' : (sf.healPct? '회복 '+Math.round(sf.healPct*100)+'%' : sf.barrier? '방벽+'+sf.barrier : sf.buffAtk? '공세' : '보조');
  const cdShow = Math.max(0, (sk.cd||0) - (b.cdCut||0));
  return `<div class="skwrap"><button class="skbtn tier-${T.k} ${sealed?'disabled':''} ${cooling&&!sealed?'cooling':''}" style="border-color:${T.col}" data-act="useSkill" data-i="${i}" aria-label="${sk.nm} (${T.nm} ${T.stars}성) 사용">
    <span class="sk-el" style="background:${el.col}"></span>
    <span class="sk-tier" style="color:${T.col};border-color:${T.col}">${T.k}</span>
    ${sk.first? '<span class="firstTag">선제</span>':''}
    <span class="sk-ico">${ART.skillIcon(sk)}${cooling&&!sealed? `<span class="cdBadge">${s.cd}</span>`:''}</span>
    <span class="sk-nm">${sk.nm}</span>
    <span class="sk-pw" style="color:${el.col}">${sub}</span>
    <span class="sk-cd ${s.cd===0?'cd0':''}">CD ${cdShow}</span>
    ${sealed? `<span class="sealedOv">${ART.seal}<span>봉인</span></span>`:''}
  </button></div>`;
}
function usableSkillCount(){
  const b = G.battle, r = G.run; if(!b || !r) return 0;
  let n = 0;
  for(let i=0;i<5;i++){ const s = r.skills[i]; if(s && s.cd<=0 && !b.seals.includes(i)) n++; }
  return n;
}
function skillInfoRowHtml(){
  if(!G.run) return '';
  return `<div class="skinfoRow">${[0,1,2,3,4].map(i=>{
    const s = G.run.skills[i]; if(!s) return '<span></span>';
    const sk = DATA.SKILLS[s.id]; const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
    return `<button class="skinfoBtn" data-act="skillInfo" data-i="${i}" style="border-color:${T.col}88" aria-label="${sk.nm} (${T.nm} ${T.stars}성) 자세히 보기"><span class="ii">i</span> 자세히</button>`;
  }).join('')}</div>`;
}
function meEquipRowHtml(){
  if(!G.run) return '';
  return `<div class="meEqRow">${DATA.SLOT_ORDER.map(slot=>{
    const it = G.run.equip && G.run.equip[slot];
    const SN = DATA.SLOT_NM[slot];
    if(!it) return `<button class="meEqBtn empty" data-act="itemInfo" data-slot="${slot}" aria-label="${SN} 비어 있음 — 자세히 보기"><span class="meEqIco">${ART.item(slot,'#6c6478', SN)}</span><span class="meEqName">${SN} · 없음</span></button>`;
    const R = DATA.RARITY[it.rar]; const isU = it.rar>=4; const flame = itemFlame(it);
    return `<button class="meEqBtn${isU?' uq':''}${flame?' flameBorder':''}" data-act="itemInfo" data-slot="${slot}" style="border-color:${isU? R.col : R.col+'66'}" aria-label="${it.nm} (${R.nm} ${R.stars}성) ${SN} 자세히 보기"><span class="meEqIco">${ART.item(slot, R.col, it.nm, isU? {col2:R.col2} : null)}</span><span class="meEqName${it.nm.replace(/^(전설의|영웅의|단단한)\s+/, '').length >= 7? ' lg':''}" style="color:${R.col}">${it.nm.replace(/^(전설의|영웅의|단단한)\s+/, '')}</span></button>`;
  }).join('')}</div>`;
}
function refreshSkillBtns(){
  const box = document.getElementById('skills'); if(!box || !G.battle) return;
  box.innerHTML = [0,1,2,3,4].map(i=>skillBtnHtml(i)).join('');
}
function htmlBattle(){
  const b = G.battle, r = G.run;
  if(!b || !r) return htmlTitle();
  const e = b.e;
  const hide = b.dark;
  const mods = (b.tags||[]).filter(k=>['dark','flood','seal','flame','torch','ward','tail','trace'].includes(k)).map(k=>DATA.TAGS[k].nm);
  const roomTxt = (b.tags.includes('boss')? '보스 결전' : b.isCorpseFight? '시체 결투' : '전투') + (mods.length? ' · '+mods.join(' ') : '');
  const reg = DATA.regionOf(r.floor);
  /* v5.14 — 보스·재앙은 전용 대형 크기(.boss/.calamity)로 위압감 차이를 준다 */
  const foeBig = e.kind==='boss' ? ' boss' : (e.kind==='calamity' ? ' calamity' : '');
  return `<div class="battleScreen">
    <div class="topBar">
      <button class="tb-btn" data-act="menu" aria-label="메뉴">☰</button>
      <div class="tb-cell floor"><div class="v">미궁 ${r.floor}층</div><div class="k"><span style="color:${reg.col};font-weight:700">${reg.nm}</span> · ${roomTxt}</div></div>
      <div class="tb-cell souls"><div class="k">턴</div><div class="v" id="turnTx">${b.turn}</div></div>
      <button class="tb-btn" data-act="help" aria-label="도움말">?</button>
    </div>
    <div class="stage ${reg.css}" id="stage">
      <div class="stageBg">${ART.stageBg()}</div>
      <div class="foeInfo">
        <div class="foeName"><span id="foeName">${hide? '???' : e.nm}</span><span class="sp"></span><span class="pips" id="foeBarrier"></span></div>
        <div class="guardRow foe" id="foeGuard" aria-label="방벽·보호막"></div>
        <div class="hpBar enemy"><i id="foeHpFill" style="width:100%"></i><span id="foeHpTx"></span></div>
        <div class="shBar" id="foeShWrap" style="display:none"><i id="foeShFill"></i></div>
        <div class="statusRow" id="foeSt"></div>
      </div>
      <div class="foeWrap${foeBig}" id="foeWrap">${ART.foe(e.art, e.tint)}</div>
      <div class="meWrap" id="meWrap">${ART.hero(DATA.JOB_MAP[r.job])}</div>
      <div class="btFx" id="btFx" aria-hidden="true"></div>
    </div>
    <div class="meBar">
      <div class="mb-top"><b>${r.nm}</b><span>Lv.${r.lv}</span><span class="sp"></span></div>
      <div class="guardRow me" id="meGuard" aria-label="방벽·보호막"></div>
      <div class="hpBar me" id="meHpBar"><i id="meHpFill" style="width:100%"></i><span id="meHpTx"></span></div>
      <div class="meShieldRow"><span class="shBar" id="meShWrap" style="flex:1"><i id="meShFill"></i></span><span class="pips" id="meBarrier"></span></div>
      <div class="statusRow" id="meSt"></div>
      ${meEquipRowHtml()}
      <div class="meExtraRow">${crSlotBtnHtml('contract')}${crSlotBtnHtml('rune')}</div>
    </div>
    <div class="logBox" id="logBox"></div>
    <div class="skills" id="skills">${[0,1,2,3,4].map(i=>skillBtnHtml(i)).join('')}</div>
    ${skillInfoRowHtml()}
    <div class="ctrlRow">
      <button class="btn autoBtn ${G.autoPaused?'paused':(G.auto?'on':'')}" data-act="toggleAuto">${G.autoPaused? '자동 일시정지':('자동 '+(G.auto?'ON':'OFF'))}</button>
      <button class="btn skipBtn" id="skipBtn" data-act="passTurn">턴 넘김</button>
      <button class="btn spdBtn${G.spd===1?' slow':''}" id="spdBtn" data-act="setSpd" data-n="${G.spd===1?2:1}" aria-label="전투 배속 ${G.spd}x — 누르면 ${G.spd===1?2:1}x">배속 ${G.spd}x</button>
      <button class="btn ghost" data-act="flee">도주</button>
    </div>
  </div>`;
}
function updateBattleHud(){
  const b = G.battle; if(!b) return;
  const e = b.e;
  const hide = b.dark;
  const byId = id => document.getElementById(id);
  const setT = (id, txt)=>{ const el = byId(id); if(el) el.textContent = txt; };
  setT('foeName', hide? '???' : e.nm);
  const ft = byId('foeTags');
  // (태그는 foeName 옆이 아니라 status 상단에 표시) — foeName 아래 statusRow에 결합
  const fst = byId('foeSt');
  if(fst) fst.innerHTML = foeTagsHtml(b) + statusHtml('foe');
  const fhf = byId('foeHpFill'), fht = byId('foeHpTx');
  if(hide){
    if(fhf) fhf.style.width = '100%';
    if(fht) fht.textContent = '??? / ???';
  } else {
    if(fhf) fhf.style.width = clamp(e.hp/Math.max(1,e.hpMax)*100,0,100)+'%';
    if(fht) fht.textContent = `${fmt(e.hp)} / ${fmt(e.hpMax)}`;
  }
  const fsw = byId('foeShWrap'); if(fsw) fsw.style.display = e.shield>0? '' : 'none';
  const fsf = byId('foeShFill'); if(fsf) fsf.style.width = clamp(e.shield/Math.max(1,e.hpMax)*100*2,0,100)+'%';
  const fbp = byId('foeBarrier'); if(fbp) fbp.innerHTML = pipsHtml(e.barrier||0);
  const fg = byId('foeGuard');
  if(fg){
    const fb = Math.max(0, (e.barrier||0)|0), fs = Math.max(0, Math.round(e.shield||0));
    fg.innerHTML = guardHtml(fb, fs);
    fg.classList.toggle('none', fb<=0 && fs<=0);
  }
  // me
  const mhf = byId('meHpFill'); if(mhf) mhf.style.width = clamp(b.hp/Math.max(1,b.hpMax)*100,0,100)+'%';
  /* v5-11 — 초월 회복(오버힐)이면 바에 over 클래스 + '초월 +N' 배지 */
  const mht = byId('meHpTx'); if(mht) mht.innerHTML = `${fmt(b.hp)} / ${fmt(b.hpMax)}${hpOverTag(b.hp, b.hpMax)}`;
  const mhb = byId('meHpBar'); if(mhb) mhb.classList.toggle('over', b.hp > b.hpMax + 0.5);
  const msf = byId('meShFill'); if(msf) msf.style.width = clamp(b.shield/Math.max(1,b.hpMax)*100,0,100)+'%';
  const msw = byId('meShWrap'); if(msw) msw.style.display = b.shield>0? '' : 'none';
  const mbp = byId('meBarrier'); if(mbp) mbp.innerHTML = pipsHtml(b.barrier||0);
  const mg = byId('meGuard');
  if(mg){
    const mb = Math.max(0, (b.barrier||0)|0), ms = Math.max(0, Math.round(b.shield||0));
    mg.innerHTML = guardHtml(mb, ms);
    mg.classList.toggle('dimall', mb<=0 && ms<=0);
  }
  const mst = byId('meSt'); if(mst) mst.innerHTML = statusHtml('me');
  setT('turnTx', String(b.turn));
  const lb = byId('logBox');
  if(lb) lb.innerHTML = b.log.slice(-2).map(l=>`<div class="lg ${l.c}">${l.t}</div>`).join('');
  const skb = byId('skipBtn');
  if(skb) skb.classList.toggle('urgent', usableSkillCount()===0 && b.phase==='player' && !b.over);
  refreshSkillBtns();
  updateDangerVig(b);
}

/* ─────────── 장비 2택 ─────────── */
function showLoot(item, src){
  G.loot = {item, src, old: G.run.equip[item.slot] || null};
  markItemSeen(item);
  G.battle = null;
  G.scr = 'loot';
  render();
  // 기본 설정(stopLoot=true)에서는 장비 2택을 절대 자동으로 고르지 않는다 — 자동 ON 토글은 그대로 유지
  if(canAuto() && !P.autoCfg.stopLoot) scheduleAutoChoice(autoLoot);
}
/* ── 장비 점수 구성 요소 — 판정 이유 한 줄 설명용 ── */
function itemScoreParts(it, curOv){
  /* v5.13 — 단일 진실 소스: 평면(flatScoreParts) + % 옵션(pctScoreParts) + 고유 효과(uniqScore). 전부 같은 % 저울 */
  const cur = curOv || scoreCur();
  const f = flatScoreParts(it, cur), p = pctScoreParts(it, cur);
  const w = {}; for(const k in f) w[k] = f[k] + (p[k]||0);
  const uq = uniqList(it);
  return {w, uqC: uq.reduce((a,u)=>a+uniqScore(u),0), uqN: uq.length, cur};
}
function jobMainStatKey(){
  const j = DATA.JOB_MAP[G.run? G.run.job : (G.selJob || 'warrior')] || DATA.JOBS[0];
  const ks = ['str','dex','int','fai']; let best = ks[0];
  for(const k of ks) if((j.st[k]||0) > (j.st[best]||0)) best = k;
  return best;
}
/* 왜 이쪽이 더 좋은지 — 주 스탯/방어/고유 효과 우위를 짧은 한 줄로 (예: `주 스탯(근력) +7 · 방어 +4 우위`) */
function lootWhy(it, old){
  if(!it) return '';
  let base = '';
  if(old){
    /* v5-11 — totalDiff는 lootVerdict가 쓰는 실시간 itemScore 차이와 같은 값(반올림 포함)이라 방향이 100% 일치 */
    const totalDiff = itemScore(it) - itemScore(old);
    if(totalDiff === 0) base = '옵션 총합 거의 동일';
    else {
      const win = totalDiff > 0 ? it : old, lose = totalDiff > 0 ? old : it;
      const WA = itemScoreParts(win), WB = itemScoreParts(lose);
      const uqDiff = WA.uqC - WB.uqC;
      const main = jobMainStatKey();
      const stats = [];
      for(const k of ['str','dex','int','fai','def','hp','crit']){
        const dv = Math.round(((win.st||{})[k]||0) * 10) / 10 - Math.round(((lose.st||{})[k]||0) * 10) / 10;
        const ds = WA.w[k] - WB.w[k];
        if(dv > 0 && ds > 0){
          let tx = k==='crit' ? `치명타 +${dv.toFixed(1)}%` : `${STAT_NM[k]} +${Math.round(dv)}`;
          if(k === main) tx = `주 스탯(${STAT_NM[k]}) +${Math.round(dv)}`;
          stats.push({ds, tx});
        }
      }
      /* %% 부가 옵션(stPct) 우위도 한 줄 이유로 */
      const wp = win.stPct||{}, lp = lose.stPct||{};
      for(const k of ['str','dex','int','fai','def','hp']){
        const dvp = (wp[k]||0) - (lp[k]||0);
        if(dvp > 0){
          const ds = WA.w[k] - WB.w[k];
          if(ds > 0){
            let tx = `${STAT_NM[k]} +${dvp}%`;
            if(k === main) tx = `주 스탯(${STAT_NM[k]}) +${dvp}%`;
            stats.push({ds, tx});
          }
        }
      }
      stats.sort((a,b)=>b.ds-a.ds);
      let uniqTx = '';
      if(uqDiff > 0) uniqTx = WA.uqN > WB.uqN ? `고유 효과 ${WA.uqN}종` : '고유 효과';
      const out = [];
      const topStat = stats[0] ? stats[0].ds : 0;
      if(uniqTx && uqDiff >= topStat) out.push(uniqTx);
      for(let i=0; i<Math.min(2, stats.length); i++) out.push(stats[i].tx);
      if(uniqTx && out.indexOf(uniqTx) < 0) out.push(uniqTx);
      const rbl = rbListOf(it);
      if(rbl.length){
        const fgl = rbl.filter(u=>isForbidden(u.k));
        const pre = fgl.length ? '⚠ 금기: ' + fgl.map(u=>u.nm).join('·') + (rbl.length>fgl.length ? ' · ' + rbl.filter(u=>!isForbidden(u.k)).map(u=>u.nm).join('·') : '') : '⚠ 룰 파괴: ' + rbl.map(u=>u.nm).join('·');
        base = pre + (out.length? ' — ' + out.join(' · ') + ' 우위' : '');
      } else base = out.length ? out.join(' · ') + ' 우위' : '';
    }
  }
  /* v5-7 스마트 추천 — 빌드 주의 · 상징 시너지 · 영구 흡수 안내 */
  const pre = [];
  const risk = itemRiskyWarnings(it);
  if(risk.length) pre.push('⚠ 빌드 주의: ' + risk.join(' · '));
  const syn = itemSynergyList(it);
  if(syn.length) pre.push('🔥 시너지 폭발! ' + syn.join(' · '));
  if(unabsorbedCount(it) > 0) pre.push('✨ 장착·분해 시 영구 흡수!');
  if(pre.length) return pre.join(' — ') + (base ? ' — ' + base : '');
  return base;
}
/* 장비 2택 한 줄 결론 — 새 장비 우세(+5%↑) / 비슷함 / 기존 우세(분해 추천) */
function lootVerdict(it, old){
  const dis = disenchantValue(it);
  const risky = itemRiskyWarnings(it);
  const why = lootWhy(it, old);
  /* v5-7 — 빌드 주의(spiritBody·bloodCurse·majesty·단죄 없는 oneShotAim)면 장착 추천을 보류한다 */
  const blockIfRisky = v => (risky.length && v.winner === 'new')
    ? Object.assign({}, v, {winner:'tie', cls:'warn', blocked:true, headline:'⚠ 빌드 주의 — 직접 확인 후 장착', why})
    : Object.assign({}, v, {why});
  if(!old){
    const ns0 = itemScore(it);
    return blockIfRisky({winner:'new', ratio:1, pct:0, gain:ns0, dis, cls:'new', why, newScore:ns0, oldScore:0,
      headline:'▲ 빈 슬롯 — 바로 장착 추천!', sub:`장비 점수 ▲ +${fmt(ns0)}`});
  }
  /* v5-11 — 생성 당시 얼어붙은 it.score/old.score 대신 비교 순간의 totalStats() 기준 실시간 점수로 비교(낡은 전설 장비가 잡템에게 지는 역전 버그 수정) */
  const ns = itemScore(it), os = itemScore(old);
  const ratio = (ns - os) / Math.max(os, 1);
  const pct = Math.min(999, Math.round(Math.abs(ratio)*100));
  const gain = ns - os;
  const sc = `장비 점수 ${fmt(ns)} vs ${fmt(os)}`;
  if(ratio >= 0.05) return blockIfRisky({winner:'new', ratio, pct, gain, dis, cls:'new', why, newScore:ns, oldScore:os,
    headline:`▲ 새 장비 장착 추천! (+${pct}%)`, sub:`${sc} · ▲ +${fmt(gain)}`});
  if(ratio <= -0.05) return blockIfRisky({winner:'old', ratio, pct, gain, dis, cls:'old', why, newScore:ns, oldScore:os,
    headline:`▼ 분해 추천! (영혼석 +${dis})`, sub:`${sc} · ▼ −${fmt(Math.abs(gain))}`});
  return blockIfRisky({winner:'tie', ratio, pct, gain, dis, cls:'tie', why, newScore:ns, oldScore:os,
    headline:'≒ 취향 차이 (고유 효과 확인)', sub:`${sc} · ${gain>=0?'+':'−'}${fmt(Math.abs(gain))} (±${pct}%)`});
}
function htmlLoot(){
  const L = G.loot; if(!L) return htmlTitle();
  const it = L.item, old = L.old;
  const R = DATA.RARITY[it.rar];
  const isU = it.rar >= 4;
  const dis = disenchantValue(it);
  const v = lootVerdict(it, old);
  const newRec = v.winner === 'new';
  const oldRec = v.winner === 'old';
  const srcTxt = ({drop:'전투 보상', treasure:'보물 궤짝', corpse:'떠돌이 시체의 유품', altar:'제단의 은총', dice:'기묘한 이벤트'})[L.src] || '획득';
  const newRb = rbCountOf(it), oldRb = rbCountOf(old), buildRb = rbBuildCount();
  const newFg = uniqList(it).filter(u=>isForbidden(u.k)).length;
  const oldFg = uniqList(old).filter(u=>isForbidden(u.k)).length;
  const rbTagHtml = (rbN, fgN) => fgN ? '<span class="rbTag fgTag">금기</span>' : (rbN ? '<span class="rbTag">⚠ 룰 파괴</span>' : '');
  const synergy = newRb>0 && (buildRb - oldRb + newRb) >= 2;
  /* v5-7 — 타오르는 불 테두리 · 스마트 추천 배지 */
  const namedNew = isNamedItem(it);
  const absorbN = unabsorbedCount(it);
  const riskW = itemRiskyWarnings(it);
  const synList = itemSynergyList(it);
  const flameNew = itemFlame(it), flameOld = itemFlame(old);
  const absorbTag = absorbN>0 ? '<span class="absorbTag">✨ 장착·분해 시 영구 흡수!</span>' : '';
  const warnTag = riskW.length ? '<span class="warnBadge">⚠ 빌드 주의</span>' : '';
  const synBadge2 = synList.length ? '<span class="synBadge">🔥 시너지 폭발!</span>' : '';
  const newCard = `<div class="itemCard new tappable${isU?' uq':''}${newRec?' rec':''}${flameNew?' flameBorder':''}" data-act="itemInfo" data-which="new" role="button" tabindex="0" style="border-color:${R.col}">
    ${flameNew? '<span class="flameFx" aria-hidden="true"></span>':''}
    <div class="icBadges">${newRec? '<span class="recBadge">★ 추천</span>':''}${warnTag}${rbTagHtml(newRb, newFg)}${synBadge2}${synergy? '<span class="synBadge">시너지!</span>':''}${absorbTag}</div>
    <div class="ic-top"><span>새 장비</span><span class="rar" style="color:${R.col}">${R.nm} <i class="tierStar">${R.star}</i></span></div>
    <div class="ic-art">${ART.item(it.slot, R.col, it.nm, isU? {col2:R.col2} : null)}</div>
    <h3 style="color:${R.col}">${it.nm}</h3>
    <div class="ic-slot">${DATA.SLOT_NM[it.slot]}${namedNew? ' · 전설의 무구':''}</div>
    <ul>${itemLinesHtml(it, old)}</ul>
    ${uniqListHtml(it)}
    <span class="tapHint"><i class="ii">i</i> 탭해서 자세히</span>
  </div>`;
  const oldAbsorbN = unabsorbedCount(old);
  const oldCard = old ? `<div class="itemCard tappable${old.rar>=4?' uq':''}${oldRec?' rec':''}${flameOld?' flameBorder':''}" data-act="itemInfo" data-which="old" role="button" tabindex="0" style="border-color:${DATA.RARITY[old.rar].col}">
    ${flameOld? '<span class="flameFx" aria-hidden="true"></span>':''}
    <div class="icBadges">${oldRec? '<span class="recBadge">★ 추천</span>':''}${rbTagHtml(oldRb, oldFg)}${oldAbsorbN>0? '<span class="absorbTag">✨ 장착·분해 시 영구 흡수!</span>':''}</div>
    <div class="ic-top"><span>현재 장비</span><span class="rar" style="color:${DATA.RARITY[old.rar].col}">${DATA.RARITY[old.rar].nm} <i class="tierStar">${DATA.RARITY[old.rar].star}</i></span></div>
    <div class="ic-art">${ART.item(old.slot, DATA.RARITY[old.rar].col, old.nm, old.rar>=4? {col2:DATA.RARITY[old.rar].col2} : null)}</div>
    <h3 style="color:${DATA.RARITY[old.rar].col}">${old.nm}</h3>
    <div class="ic-slot">${DATA.SLOT_NM[old.slot]}</div>
    <ul>${itemLinesHtml(old, it)}</ul>
    ${uniqListHtml(old)}
    <span class="tapHint"><i class="ii">i</i> 탭해서 자세히</span>
  </div>` : `<div class="itemCard"><div class="ic-top"><span>현재 장비</span></div><div class="empty">${DATA.SLOT_NM[it.slot]} 슬롯이<br>비어 있다</div></div>`;
  const recTxt = v.winner === 'old' ? '현재 장비 유지 · 새 장비 분해' : '새 장비 장착';
  return `<div class="lootScreen${isU?' hasUq':''}">
    <div class="lootTitle"><h2>획득한 장비</h2><p>${srcTxt} · ${DATA.SLOT_NM[it.slot]} 슬롯 — 어느 쪽을 가질지 고르시오</p></div>
    ${isU? `<div class="uqBanner">✦ 고유 장비 출현 — 전설 위의 최상위 등급 ✦</div>`:''}
    <div class="lootGrid">${newCard}${oldCard}</div>
    <div class="lootVerdict ${v.cls}" id="lootVerdict" role="status" data-winner="${v.winner}" data-blocked="${v.blocked? '1':'0'}" data-why="${v.why||''}">
      <div class="lvMain">${v.headline}</div>
      ${v.why? `<div class="lvWhy${riskW.length? ' warn':(synList.length? ' syn':'')}">${v.why}</div>` : ''}
      <div class="lvSub">${v.sub}</div>
    </div>
    <div class="lootBtns">
      <button class="btn green" data-act="lootTake">장착<small>${old? '현재 장비 교체' : '빈 슬롯에 장착'}</small></button>
      <button class="btn ghost" data-act="lootKeep">${old? '유지 · 분해':'분해'}<small>+${dis} ◆</small></button>
    </div>
    <button class="btn gold block recOneTap${v.blocked? ' blocked':''}" data-act="lootRec">★ 추천대로 고르기<small>${v.blocked? '⚠ 빌드 주의 — 직접 선택' : recTxt}</small></button>
    <p class="tapNote">장비 카드를 탭하면 모든 옵션과 고유 능력의 발동 조건·수치를 볼 수 있다 · 주황 키워드를 톡 누르면 설명이 뜬다</p>
  </div>`;
}

/* ─────────── 스킬 교체/강화 ─────────── */
function slotOptHtml(i, act){
  const s = G.run.skills[i]; const sk = DATA.SKILLS[s.id];
  const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
  return `<div class="slotCell">
    <button class="slotOpt tier-${T.k}" style="border-color:${T.col}" data-act="${act||'skSlot'}" data-i="${i}" aria-label="${i+1}번 칸 ${sk.nm} (${T.nm} ${T.stars}성) 고르기">
      <span class="so-top"><span class="so-k">${i+1}번 칸</span><span class="so-tier" style="color:${T.col};border-color:${T.col}">${T.k}</span></span>
      <span class="so-ico">${ART.skillIcon(sk)}</span>
      <span class="so-nm">${sk.nm}</span>
      <span class="so-lv">Lv.${s.lv}</span>
      <span class="so-stars" style="color:${T.col}">${T.star}</span>
    </button>
    <button class="slotInfo" style="border-color:${T.col}88" data-act="skillInfo" data-i="${i}" aria-label="${sk.nm} 자세히 보기"><span class="ii">i</span> 자세히</button>
  </div>`;
}
function skillPassSouls(){ return 8 + (G.run? G.run.floor*2 : 2); }
function showSkillPick(from){
  const owned = new Set(G.run.skills.map(s=>s.id));
  const pool = DATA.REWARD_SKILLS.filter(id=>!owned.has(id));
  // ── 중복 등장 — 이미 가진 스킬(Lv<5)이 40% 확률로 다시 나와 "Lv +1 강화" 찬스가 된다 ──
  const dupCands = [];
  G.run.skills.forEach((s,i)=>{ if(s && DATA.SKILLS[s.id] && s.lv < 5) dupCands.push(i); });
  if(dupCands.length && (Math.random() < 0.4 || !pool.length)){
    const slot = pick(dupCands);
    G.skPick = {skillId: G.run.skills[slot].id, slot, from, mode:'dup', sel:null};
  } else {
    const skillId = pick(pool.length? pool : DATA.REWARD_SKILLS);
    G.skPick = {skillId, from, mode:'pick', sel:null};
  }
  G.scr = 'skillpick';
  markSeen('skill', G.skPick.skillId);
  render();
  // 기본 설정(stopSkill=true)에서는 새 스킬을 절대 자동으로 고르거나 넘기지 않는다 — 자동 ON 토글은 그대로 유지
  if(canAuto() && !P.autoCfg.stopSkill) scheduleAutoChoice(autoSkillPick);
}
/* ── 원탭 추천 계산 — 가장 큰 이득이 나는 약한 칸(새 스킬 pick) / 약한 강화 칸(upgrade) ── */
function skPickRecCalc(){
  const sp = G.skPick; const r = G.run; if(!sp || !r || sp.mode!=='pick') return {i:-1};
  const nScore = evalSkill(sp.skillId, 1);
  let best = -1, bd = 0;
  for(let i=0;i<5;i++){
    const s = r.skills[i]; if(!s) continue;
    const ov = evalSkill(s.id, s.lv);
    if(nScore > ov*1.08){ const d = nScore - ov; if(d > bd){ bd = d; best = i; } }
  }
  return {i:best, nScore};
}
function skUpRecCalc(){
  const r = G.run; let best = -1, low = Infinity;
  for(let i=0;i<5;i++){
    const s = r.skills[i]; if(s && s.lv < 5){ const v = evalSkill(s.id, s.lv); if(v < low){ low = v; best = i; } }
  }
  return {i:best};
}
/* ── 스킬 픽: 현재 스탯 기준 한 줄 수치 요약 ── */
function skNumBrief(id, lv){
  const sk = DATA.SKILLS[id]; if(!sk) return '';
  const num = skillNumbers(id, lv); const f = skillFxAt(sk, lv||1); const P2 = [];
  if(sk.pwr>0){
    const stNm = DATA.STATS[sk.st].nm; const pct = Math.round(sk.pwr*num.m);
    if(num.hits>1) P2.push(`${num.hits}연타 · 각 ${stNm} ${Math.round(num.stat)}×${pct}% ≈ ${fmt(num.perHit)} · 합계 ${fmt(num.total)}`);
    else P2.push(`${stNm} ${Math.round(num.stat)}×${pct}% ≈ ${fmt(num.perHit)}`);
  }
  if(f.healPct) P2.push(`HP 회복 ${fmt(num.heal)} (${Math.round(num.healPct*100)}%)`);
  if(f.shieldPct) P2.push(`보호막 ${fmt(num.shield)} (${Math.round(f.shieldPct*100)}%)`);
  if(f.barrier) P2.push(`방벽 +${f.barrier}`);
  if(num.poisonDmg) P2.push(`중독 턴당 ${fmt(num.poisonDmg)}`);
  if(num.bleedDmg) P2.push(`출혈 턴당 ${fmt(num.bleedDmg)}`);
  return P2.join(' · ') || '수치 효과 없음';
}
/* ── 스킬 픽: 비교 패널용 수치 행 (양쪽 같은 함수로 만들어 정렬이 맞는다) ── */
function skCmpRows(id, lv){
  const sk = DATA.SKILLS[id]; if(!sk) return [];
  const num = skillNumbers(id, lv); const f = skillFxAt(sk, lv||1); const rows = [];
  if(sk.pwr>0){
    const stNm = DATA.STATS[sk.st].nm; const pct = Math.round(sk.pwr*num.m);
    if(num.hits>1) rows.push(['연타 피해', `각 ${fmt(num.perHit)} · 합 ${fmt(num.total)}`, `${num.hits}연타 · ${stNm} ${Math.round(num.stat)}×${pct}%`]);
    else rows.push(['1회 피해', `약 ${fmt(num.perHit)}`, `${stNm} ${Math.round(num.stat)} × ${pct}%`]);
  }
  if(f.healPct) rows.push(['HP 회복', `약 ${fmt(num.heal)}`, `최대 HP의 ${Math.round(num.healPct*100)}%`]);
  if(f.shieldPct) rows.push(['보호막', `약 ${fmt(num.shield)}`, `최대 HP의 ${Math.round(f.shieldPct*100)}%`]);
  if(f.barrier) rows.push(['방벽', `+${f.barrier}`, `적 공격 ${f.barrier}회 무효`]);
  if(num.poisonDmg) rows.push(['중독 피해', `턴당 약 ${fmt(num.poisonDmg)}`, `${f.poison}중첩 · ${num.floor}층 기준`]);
  if(num.bleedDmg) rows.push(['출혈 피해', `턴당 약 ${fmt(num.bleedDmg)}`, `${f.bleed}중첩 · ${num.floor}층 기준`]);
  if(f.lifesteal) rows.push(['흡혈', `${Math.round(f.lifesteal*100)}%`, `가한 피해의 ${Math.round(f.lifesteal*100)}%만큼 HP 회복`]);
  if(f.stun) rows.push(['기절', `${Math.round(f.stun*100)}%`, '적중 시 적 1턴 행동 불가']);
  if(f.petrify) rows.push(['석화', `${f.petrify}중첩`, '3중첩 시 1턴 기절']);
  if(f.buffAtk) rows.push(['공세', `+${Math.round(f.buffAtk*100)}%`, `${f.buffTurns||3}턴 지속`]);
  if(f.reflect) rows.push(['반사', `+${Math.round(f.reflect*100)}%`, `${f.buffTurns||2}턴 지속`]);
  if(f.evade) rows.push(['회피', `+${Math.round(f.evade*100)}%`, `${f.buffTurns||2}턴 지속`]);
  if(f.critAdd) rows.push(['치명타', `+${Math.round(f.critAdd*100)}%`, `${f.buffTurns||3}턴 지속`]);
  if(f.defDown) rows.push(['적 방어', `−${Math.round(f.defDown*100)}%`, `${f.buffTurns||3}턴 지속`]);
  if(f.atkDown) rows.push(['적 약화', `−${Math.round(f.atkDown*100)}%`, `${f.buffTurns||3}턴 지속`]);
  if(f.pierce) rows.push(['관통', '적용', '방벽·보호막 무시 · 방어 절반']);
  if(f.track) rows.push(['추적', '적용', '적의 회피 무시']);
  if(f.execute) rows.push(['처형', '적용', '잃은 HP 비례 최대 +80%']);
  if(sk.first) rows.push(['선제', '턴 미소모', '턴을 넘기지 않고 사용']);
  if(!rows.length) rows.push(['수치 효과', '없음', '']);
  return rows;
}
/* ── 부가 효과 짧은 설명(칸이 좁아 한 줄 설명으로 압축) ── */
function skFxBrief(sk, lv){
  const f = skillFxAt(sk, lv||1); const L = [];
  if(sk.first) L.push('선제 — 턴을 넘기지 않고 바로 사용');
  if(f.pierce) L.push('관통 — 적 방벽·보호막을 무시하고 방어 절반만 적용');
  if(f.track) L.push('추적 — 적의 회피를 무시');
  if(f.execute) L.push('처형 — 적이 잃은 HP 비례 최대 +80% 추가');
  if(f.lifesteal) L.push(`흡혈 ${Math.round(f.lifesteal*100)}% — 가한 피해의 ${Math.round(f.lifesteal*100)}%만큼 HP 회복`);
  if(f.healPct) L.push(`최대 HP의 ${Math.round(f.healPct*100)}% 즉시 회복 (+5%p/Lv)`);
  if(f.shieldPct) L.push(`최대 HP의 ${Math.round(f.shieldPct*100)}% 보호막 (피해 먼저 흡수)`);
  if(f.barrier) L.push(`방벽 +${f.barrier} — 적 공격 ${f.barrier}회를 피해 없이 막음`);
  if(f.poison) L.push(`중독 ${f.poison}중첩 — 매 턴 중첩만큼 피해, 중첩 −1`);
  if(f.bleed) L.push(`출혈 ${f.bleed}중첩 — 매 턴 중첩만큼 피해, 중첩 −1`);
  if(f.petrify) L.push(`석화 ${f.petrify} — 3중첩이 되면 1턴 기절`);
  if(f.stun) L.push(`기절 ${Math.round(f.stun*100)}% — 적 1턴 행동 불가`);
  if(f.buffAtk) L.push(`공세 +${Math.round(f.buffAtk*100)}% — ${f.buffTurns||3}턴간 스킬 피해 증가`);
  if(f.reflect) L.push(`받은 피해의 ${Math.round(f.reflect*100)}% 반사 (${f.buffTurns||2}턴)`);
  if(f.evade) L.push(`적 공격 ${Math.round(f.evade*100)}% 회피 (${f.buffTurns||2}턴)`);
  if(f.critAdd) L.push(`치명타 확률 +${Math.round(f.critAdd*100)}%p (${f.buffTurns||3}턴)`);
  if(f.defDown) L.push(`적 방어 −${Math.round(f.defDown*100)}% (${f.buffTurns||3}턴)`);
  if(f.atkDown) L.push(`적 약화 −${Math.round(f.atkDown*100)}% (${f.buffTurns||3}턴)`);
  return L;
}
/* 현재 5칸 평균 대비 한 줄 평가 — 약함 / 보통 / 강함 */
function skillPowerLabel(score){
  let avg = 0, n = 0;
  if(G.run && G.run.skills) for(const s of G.run.skills){ if(s && DATA.SKILLS[s.id]){ avg += evalSkill(s.id, s.lv); n++; } }
  if(!n) return {txt:'', cls:''};
  avg /= n;
  if(score < avg*0.75) return {txt:'약함', cls:'weak'};
  if(score > avg*1.25) return {txt:'강함', cls:'strong'};
  return {txt:'보통', cls:''};
}
function skPickNewCardHtml(id){
  const sk = DATA.SKILLS[id]; const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
  const tags = skillTagsArr(sk);
  const chips = tags.length ? tags.map(t=>kwChip(t, null, 'dtTag')).join('') : '<span class="dtTag dim">부가 효과 없음</span>';
  const score = Math.round(evalSkill(id, 1));
  const pw = skillPowerLabel(score);
  return `<div class="skPickCard tier-${T.k}" style="border-color:${T.col}">
    <div class="sp-ico" style="filter:drop-shadow(0 0 8px ${T.col})">${ART.skillIcon(sk)}</div>
    <div class="sp-tx">
      <div class="sp-topRow">
        <h3 style="color:${T.col}">${sk.nm}</h3>
        ${tierBadgeHtml(sk)}
      </div>
      <div class="sp-tags"><span class="tag" style="border-color:${el.col};color:${el.col}">${el.nm}</span><span class="tag">CD ${sk.cd}</span>${sk.first? '<span class="tag c">턴 미소모</span>':''}<span class="tag scoreTag ${pw.cls}">종합 <b>${score}</b>점${pw.txt? ` · ${pw.txt}`:''}</span></div>
      <div class="sp-num">${skNumBrief(id, 1)}</div>
      <div class="sp-fx">${chips}</div>
    </div>
    <button class="sp-info" data-act="skillInfoNew" aria-label="새 스킬 자세히 보기"><span class="ii">i</span><small>자세히</small></button>
  </div>`;
}
function skPickSlotHtml(i, sel, opts){
  opts = opts || {};
  const s = G.run.skills[i]; const sk = DATA.SKILLS[s.id]; const T = DATA.tierOf(sk);
  const on = sel === i; const rec = !!opts.rec;
  return `<button class="slotOpt tier-${T.k} ${on?'sel':''} ${rec?'rec':''}" style="border-color:${on? '#f0c250' : T.col}" data-act="skSelect" data-i="${i}" aria-pressed="${on}" aria-label="${i+1}번 칸 ${sk.nm} (${T.nm} ${T.stars}성) 선택${rec? ' — 새 스킬로 교체 추천':''}">
    <span class="so-top"><span class="so-k">${on? '✓ ':''}${i+1}번 칸</span><span class="so-tier" style="color:${T.col};border-color:${T.col}">${T.k}</span></span>
    <span class="so-ico">${ART.skillIcon(sk)}</span>
    <span class="so-nm">${sk.nm}</span>
    <span class="so-lv">Lv.${s.lv}</span>
    <span class="so-stars" style="color:${T.col}">${T.star}</span>
    ${rec? '<span class="so-rec">▲ 교체 추천</span>':''}
  </button>`;
}
function skCmpColHtml(id, lv, o){
  o = o || {};
  const sk = DATA.SKILLS[id]; const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
  const ev = evalSkillParts(id, lv);
  const rows = skCmpRows(id, lv);
  const rowsHtml = rows.map((r,idx)=>{
    const up = o.upRows && o.upRows.indexOf(idx) >= 0;
    return `<div class="skCmpRow${up?' up':''}"><span class="l">${r[0]}</span><span class="v">${r[1]}</span>${r[2]? `<span class="n">${r[2]}</span>`:''}</div>`;
  }).join('');
  const border = o.win? '#5fce6f' : (o.border || T.col+'99');
  const actAttr = o.act ? ` data-act="${o.act}"${o.i!=null? ` data-i="${o.i}"`:''} role="button" tabindex="0" aria-label="${sk.nm} Lv.${lv} 자세히 보기"` : '';
  return `<div class="skCmpCol ${o.cls||''} tier-${T.k}${o.win?' win':''}${o.lose?' lose':''}${o.act?' tappable':''}"${actAttr} style="border-color:${border}">
    ${o.win? '<div class="skCmpWin">★ 추천</div>':''}
    <div class="skCmpHead">
      <span class="skCmpIco" style="filter:drop-shadow(0 0 5px ${T.col})">${ART.skillIcon(sk)}</span>
      <span class="skCmpName"><span class="k">${o.label||''}</span><b style="color:${T.col}">${sk.nm}</b><span class="lv">Lv.${lv}</span></span>
      ${o.act? '<span class="skCmpInfo" aria-hidden="true"><i class="ii">i</i></span>':''}
    </div>
    <div class="skCmpBadges">
      ${tierBadgeHtml(sk)}
      <span class="tag" style="border-color:${el.col};color:${el.col}">${el.nm}</span>
      <span class="tag skCmpCd ${o.cdCls||''}">CD ${sk.cd}${o.cdArrow||''}</span>
      ${sk.first? '<span class="tag c">턴 미소모</span>':''}
    </div>
    <div class="skCmpScore">현재 스탯 종합 점수 <b>${Math.round(ev.score)}</b>점</div>
    <div class="skCmpRows">${rowsHtml}</div>
  </div>`;
}
function skCmpHintHtml(){
  const sp = G.skPick;
  const txt = sp.mode==='upgrade' ? '칸을 터치하면 강화 전 → 후 비교' : '칸을 터치하면 새 스킬과 나란히 비교';
  return `<div class="skCmpHint" id="skCmp"><span class="schTx">${txt}</span><button class="btn gold skRecMini" data-act="skRec">★ 추천대로</button></div>`;
}
function skPickCmpHtml(i){
  const sp = G.skPick; const s = G.run.skills[i];
  const oldSk = DATA.SKILLS[s.id]; const newSk = DATA.SKILLS[sp.skillId];
  const cdInfo = d => d>0? {cls:'good', arrow:` ▼${d}`} : d<0? {cls:'bad', arrow:` ▲${-d}`} : {cls:'', arrow:''};
  const a = cdInfo(oldSk.cd - newSk.cd), b = cdInfo(newSk.cd - oldSk.cd);
  const v = skillVerdict(sp.skillId, 1, s.id, s.lv);
  const winNew = v.winner === 'new', winOld = v.winner === 'old';
  return `<div class="skCmp" id="skCmp">
    ${skCmpColHtml(sp.skillId, 1, {label:'새 스킬', cls:'new', cdCls:a.cls, cdArrow:a.arrow, win:winNew, lose:winOld, act:'skillInfoNew'})}
    ${skCmpColHtml(s.id, s.lv, {label:`${i+1}번 칸 · 기존`, cls:'now', cdCls:b.cls, cdArrow:b.arrow, win:winOld, lose:winNew, act:'skillInfo', i})}
    <div class="skVerdict ${v.winner}" id="skVerdict" role="status" data-winner="${v.winner}">
      <div class="svTx"><div class="svMain">${v.headline}</div><div class="svWhy">${v.reason}</div></div>
      <button class="btn gold skRecMini" data-act="skRec">★ 추천대로</button>
    </div>
  </div>`;
}
function skUpgradeCmpHtml(i){
  const s = G.run.skills[i];
  if(s.lv >= 5){
    return `<div class="skCmp one" id="skCmp">
      ${skCmpColHtml(s.id, s.lv, {label:`${i+1}번 칸 · 현재`, cls:'now', act:'skillInfo', i})}
      <div class="skCmpDelta">이미 최대 강화(Lv.5)다 — 더 강화할 수 없다.</div>
    </div>`;
  }
  const cur = skCmpRows(s.id, s.lv), nx = skCmpRows(s.id, s.lv+1);
  const upRows = [];
  for(let k=0;k<nx.length;k++){ if(!cur[k] || cur[k][1]!==nx[k][1] || cur[k][2]!==nx[k][2]) upRows.push(k); }
  const deltas = upRows.map(k=>`${nx[k][0]} ${cur[k][1]} → <b>${nx[k][1]}</b>`);
  const deltaHtml = deltas.length ? `강화 변화 — ${deltas.join(' · ')}` : '수치 변화 없음 — 지속형 효과만 강화된다';
  return `<div class="skCmp" id="skCmp">
    ${skCmpColHtml(s.id, s.lv, {label:`${i+1}번 칸 · 현재`, cls:'now', act:'skillInfo', i})}
    ${skCmpColHtml(s.id, s.lv+1, {label:'강화 후', cls:'up', upRows, act:'skillInfo', i})}
    <div class="skCmpDelta svRow"><span class="svDeltaTx">${deltaHtml}</span><button class="btn gold skRecMini" data-act="skRec">★ 추천대로</button></div>
  </div>`;
}
function htmlSkillPick(){
  const sp = G.skPick; if(!sp) return htmlTitle();
  const sk = DATA.SKILLS[sp.skillId]; const r = G.run;
  const sel = (sp.sel!=null && r.skills[sp.sel]) ? sp.sel : null;
  const passBtn = `<button class="btn ghost" data-act="skPass">패스<small>+${skillPassSouls()} ◆</small></button>`;
  let body = '';
  if(sp.mode==='dup'){
    const i = sp.slot; const s = r.skills[i];
    if(!s) return htmlTitle();
    const T = DATA.tierOf(sk); const el = DATA.ELS[sk.el];
    const cur = skCmpRows(s.id, s.lv), nx = skCmpRows(s.id, s.lv+1);
    const upRows = [];
    for(let k=0;k<nx.length;k++){ if(!cur[k] || cur[k][1]!==nx[k][1] || cur[k][2]!==nx[k][2]) upRows.push(k); }
    const deltas = upRows.map(k=>`${nx[k][0]} ${cur[k][1]} → <b>${nx[k][1]}</b>`);
    const deltaHtml = deltas.length ? `강화 변화 — ${deltas.join(' · ')}` : '위력 수치는 그대로 — 지속·회복 효과가 강화된다';
    body = `<div class="lootTitle dupTitle"><h2>★ 중복 획득! 강화 찬스!</h2><p>${sp.from==='levelup'? '레벨 업' : (sp.from==='room'? '보상 방' : '보물')} — 이미 가진 스킬이 다시 나왔다</p></div>
    <div class="dupHero tier-${T.k}" style="border-color:${T.col}">
      <div class="dupIco" style="filter:drop-shadow(0 0 10px ${T.col})">${ART.skillIcon(sk)}</div>
      <div class="dupTx">
        <div class="dupTop"><h3 style="color:${T.col}">${sk.nm}</h3>${tierBadgeHtml(sk)}<span class="tag" style="border-color:${el.col};color:${el.col}">${el.nm}</span><span class="tag c">CD ${sk.cd}</span></div>
        <div class="dupLv"><b>Lv.${s.lv}</b> <span class="dupArrow">→</span> <b class="up">Lv.${s.lv+1}</b><em>${i+1}번 칸 · ${sk.pwr>0? '위력 +25%' : '효과 강화'}</em></div>
      </div>
    </div>
    <div class="skCmp" id="skCmp">
      ${skCmpColHtml(s.id, s.lv, {label:`${i+1}번 칸 · 현재`, cls:'now', act:'skillInfo', i})}
      ${skCmpColHtml(s.id, s.lv+1, {label:'강화 후', cls:'up', upRows, act:'skillInfo', i})}
      <div class="skCmpDelta">${deltaHtml}</div>
    </div>
    <button class="btn gold block skConfirm rec" data-act="skSlot" data-i="${i}"><span>강화하기 — ${sk.nm} Lv.${s.lv} → Lv.${s.lv+1}</span><small>${sk.pwr>0? '위력 +25%' : '효과 강화'} · 같은 스킬을 한 단계 더 키운다</small></button>
    <div class="lootBtns">
      <button class="btn ghost" data-act="skPass">패스<small>+${skillPassSouls()} ◆</small></button>
      <button class="btn gold" data-act="skRec">★ 추천대로 고르기<small>강화하기 추천</small></button>
    </div>`;
  } else if(sp.mode==='pick'){
    const nScore = evalSkill(sp.skillId, 1);
    const recs = [0,1,2,3,4].map(i=>{ const s = r.skills[i]; if(!s) return false; return nScore > evalSkill(s.id, s.lv)*1.08; });
    let confirmHtml = '';
    if(sel!=null){
      const v = skillVerdict(sp.skillId, 1, r.skills[sel].id, r.skills[sel].lv);
      const oldNm = DATA.SKILLS[r.skills[sel].id].nm;
      if(v.winner==='new') confirmHtml = `<button class="btn gold block skConfirm rec" data-act="skSlot" data-i="${sel}"><span>★ 교체 추천 — ${sel+1}번 칸 교체</span><small>${oldNm} → ${sk.nm} · ${v.deltaTxt}</small></button>`;
      else if(v.winner==='old') confirmHtml = `<button class="btn ghost block skConfirm warn" data-act="skSlot" data-i="${sel}"><span>${sel+1}번 칸 교체 <em>(약해짐 주의)</em></span><small>${oldNm} → ${sk.nm} · ${v.deltaTxt}</small></button>`;
      else confirmHtml = `<button class="btn gold block skConfirm tie" data-act="skSlot" data-i="${sel}"><span>${sel+1}번 칸 교체</span><small>거의 비슷함 ${v.deltaTxt} · ${oldNm} → ${sk.nm}</small></button>`;
    }
    const Tn = DATA.tierOf(sk); const eln = DATA.ELS[sk.el];
    const newStrip = `<div class="spStrip tier-${Tn.k}" style="border-color:${Tn.col}"><span class="spsK">새 스킬</span><b style="color:${Tn.col}">${sk.nm}</b>${tierBadgeHtml(sk)}<span class="tag" style="border-color:${eln.col};color:${eln.col}">${eln.nm}</span><span class="tag">CD ${sk.cd}</span></div>`;
    body = `<div class="lootTitle"><h2>새 스킬</h2><p>${sp.from==='levelup'? '레벨 업 — 스킬 하나를 배운다' : (sp.from==='room'? '보상 방 — 스킬을 얻는다' : '보물에서 발견한 스킬')}</p></div>
    ${sel==null ? skPickNewCardHtml(sp.skillId) : newStrip}
    <div class="hintLine spHint">칸을 터치해 비교 — 초록 ▲ = 교체 추천</div>
    <div class="slotGrid">${[0,1,2,3,4].map(i=>skPickSlotHtml(i, sel, {rec: recs[i]})).join('')}</div>
    ${sel==null ? skCmpHintHtml() : skPickCmpHtml(sel)}
    ${confirmHtml}
    <div class="lootBtns">
      ${passBtn}
      <button class="btn teal" data-act="skUpgradeMode">기존 스킬 강화<small>하나 골라 Lv +1 (위력 +25% · 효과 강화)</small></button>
    </div>`;
  } else {
    const s = sel!=null ? r.skills[sel] : null;
    body = `<div class="lootTitle"><h2>스킬 강화</h2><p>강화할 스킬을 골라라 (위력 +25% · 효과 강화 · 최대 Lv.5)</p></div>
    <div class="hintLine spHint">강화할 칸을 터치 — 위력 +25% · 효과 강화 · 최대 Lv.5</div>
    <div class="slotGrid">${[0,1,2,3,4].map(i=>skPickSlotHtml(i, sel)).join('')}</div>
    ${sel==null ? skCmpHintHtml() : skUpgradeCmpHtml(sel)}
    ${sel!=null ? (s.lv>=5
      ? `<button class="btn ghost block skConfirm" disabled><span>${sel+1}번 칸 · 이미 최대 강화 (Lv.5)</span></button>`
      : `<button class="btn gold block skConfirm" data-act="skSlot" data-i="${sel}"><span>${sel+1}번 칸 강화</span><small>${DATA.SKILLS[s.id].nm} Lv.${s.lv} → Lv.${s.lv+1} (${DATA.SKILLS[s.id].pwr>0? '위력 +25%' : '효과 강화'})</small></button>`) : ''}
    <div class="lootBtns">
      <button class="btn ghost" data-act="skBack">돌아가기</button>
      ${passBtn}
    </div>`;
  }
  return `<div class="lootScreen spScreen">${body}</div>`;
}

/* ─────────── 화톳불 / 제단 / 시체 ─────────── */
function htmlBonfire(){
  const r = G.run; const st = totalStats();
  const healAmt = Math.min(st.hpMax - r.hp, Math.round(st.hpMax*0.4));
  let body = `<div class="lootTitle"><h2>화톳불</h2><p>불은 아직 꺼지지 않았다. 숨을 고르거나, 칼을 갈거나.</p></div>`;
  if(G.bonfireSub==='upgrade'){
    body += `<div class="hintLine" style="font-size:11.5px">단련할 스킬을 골라라 (+25% 위력 · 효과 강화, 최대 Lv.5)</div>
    <div class="slotGrid">${[0,1,2,3,4].map(i=>slotOptHtml(i,'bonfireSlot')).join('')}</div>
    <button class="btn ghost block" data-act="bonfireBack" style="margin-top:8px">돌아가기</button>`;
  } else {
    body += `<div class="choiceList">
      <button class="choiceCard gold" data-act="bonfireHeal"><div class="cc-ico">${ART.room('bonfire')}</div><div><b>숨 고르기 — HP 회복</b><span>최대 HP의 40% 회복 (+${fmt(healAmt)}) · ${fmt(r.hp)} → ${fmt(r.hp+healAmt)}</span></div></button>
      <button class="choiceCard cyan" data-act="bonfireMeditate"><div class="cc-ico">${ART.elIcon('holy')}</div><div><b>단련 — 스킬 강화</b><span>스킬 하나를 강화한다 (위력 +25% · 효과 강화, 최대 Lv.5)</span></div></button>
    </div>`;
  }
  return `<div class="lootScreen">${body}</div>`;
}
function htmlAltar(){
  return `<div class="lootScreen">
    <div class="lootTitle"><h2>제단</h2><p>제단이 속삭인다. 축복이냐, 저주냐. 하나만 가져가라.</p></div>
    <div class="choiceList">
      <button class="choiceCard gold" data-act="altarPick" data-o="0"><div class="cc-ico">${ART.elIcon('holy')}</div><div><b>축복</b><span>무작위 은총 — 최대 HP +12% · 주력 스탯 +2 · 영혼석 +40 · 장비 1점 중 하나</span></div></button>
      <button class="choiceCard red" data-act="altarPick" data-o="1"><div class="cc-ico">${ART.elIcon('magic')}</div><div><b>저주</b><span>최대 HP −15% 대신 주력 스탯 +8 & 영혼석 +90</span></div></button>
    </div>
  </div>`;
}
function htmlCorpse(){
  const room = G.tree.cur; const c = room.corpse; const it = c.item;
  const R = DATA.RARITY[it.rar];
  return `<div class="lootScreen">
    <div class="lootTitle"><h2>떠돌이 시체</h2><p>앞선 등반에서 쓰러진 자다. 아직 식지 않았다.</p></div>
    <div class="sumCard">
      <div class="row"><span>이름</span><b>${c.nm} · ${c.jobNm||DATA.JOB_MAP[c.job].nm} Lv.${c.lv}</b></div>
      <div class="row"><span>쓰러진 곳</span><b>${c.floor}층</b></div>
      <div class="row"><span>남긴 유품</span><b style="color:${R.col}">${it.nm} (${R.nm} ${R.star})</b></div>
      <div class="row" style="border:0"><span>사인</span><b>${c.cause||'사망'}</b></div>
    </div>
    <div class="choiceList">
      <button class="choiceCard cyan" data-act="corpseTake"><div class="cc-ico">${ART.item(it.slot, R.col)}</div><div><b>유품 회수</b><span>싸우지 않고 남은 장비를 가져간다 (장비 2택 비교)</span></div></button>
      <button class="choiceCard red" data-act="corpseFight"><div class="cc-ico">${ART.room('corpse')}</div><div><b>시체와의 결투</b><span>망령이 된 시체와 전투 — 영혼석 2.4배 · 유품 확정</span></div></button>
    </div>
  </div>`;
}
function htmlEvent(){
  const ev = G.event; if(!ev) return htmlTitle();
  return `<div class="sumScreen">
    <h2 class="${ev.kind==='victory'?'win':''}">${ev.title}</h2>
    <div class="sumCard">${ev.lines.map(l=>`<div class="row"><span>${l[0]}</span><b>${l[1]}</b></div>`).join('')}</div>
    <button class="btn ${ev.kind==='victory'?'gold':'teal'} block" data-act="eventNext">계속</button>
  </div>`;
}
/* v5.15 — 사망 원인 리포트: 처치한 적 초상화 · 결정타 박스 · 사망 직전 로그 4줄 */
const DEATH_KIND = {
  boss:    {nm:'보스', cls:'boss'},
  calamity:{nm:'재앙', cls:'calamity'},
  elite:   {nm:'정예', cls:'elite'},
  corpse:  {nm:'시체', cls:'corpse'},
  normal:  {nm:'일반', cls:'normal'}
};
function htmlDeath(){
  const d = G.deathInfo;
  if(!d) return htmlTitle();
  const K = DEATH_KIND[d.foeKind] || DEATH_KIND.normal;
  const art = ART.foe(d.foeArt || 'skeleton', d.foeTint || null);
  const reason = d.reason || d.cause || '사망';
  const logs = (Array.isArray(d.lastLogs) ? d.lastLogs : []).slice(-4);
  const dmg = Math.round(d.dmg || 0);
  const logsHtml = logs.length ? `<div class="deathLogs" id="deathLogs">
      <div class="dlHead">사망 직전 기록</div>
      ${logs.map((l,i)=>`<div class="dlLine${i===logs.length-1? ' last':''}">${escTxt(l)}</div>`).join('')}
    </div>` : '';
  return `<div class="sumScreen deathScreen">
    <div class="deathTop">
      <div class="deathPortrait ${K.cls}" id="deathPortrait" aria-label="${escTxt(d.foeNm || '알 수 없는 적')} 초상화">${art}</div>
      <div class="deathHeadTx">
        <h2>사망</h2>
        <p>영구 사망. 이름은 탑에 남는다.</p>
      </div>
    </div>
    <div class="deathKiller" id="deathKiller">
      <div class="dkTitle">
        <span class="dkBadge ${K.cls}" id="dkBadge">${K.nm}</span>
        <b class="dkName" id="dkName">${escTxt(d.foeNm || '탑의 어둠')}</b>
        <span class="dkDot">·</span>
        <span class="dkReason" id="dkReason">${escTxt(reason)}</span>
      </div>
      ${dmg>0 ? `<div class="dkDmg" id="dkDmg"><b>${fmt(dmg)}</b><span>피해</span>${d.isCrit? '<em class="dkCrit">치명타</em>':''}</div>` : ''}
      <div class="dkMeta" id="dkMeta">직전 HP ${fmt(Math.max(0, d.hpBefore||0))} · 보호막 ${fmt(Math.max(0, d.shieldBefore||0))} · 방벽 ${Math.max(0, Math.round(d.barrierBefore||0))} · ${Math.max(0, Math.round(d.turn||0))}턴</div>
    </div>
    ${logsHtml}
    <div class="sumCard">
      <div class="row"><span>이름 / 직업</span><b>${escTxt(d.name)} · ${escTxt(d.jobNm)} Lv.${d.lv}</b></div>
      <div class="row"><span>도달 층</span><b>${d.floor}층</b></div>
      <div class="row"><span>처치</span><b>${d.kills}마리</b></div>
      <div class="row"><span>획득 영혼석</span><b>${fmt(d.souls)} ◆ (층 보너스 +${d.bonus})</b></div>
      <div class="row" style="border:0"><span>보유 영혼석</span><b class="bigNum">◆ ${fmt(P.souls)}</b></div>
    </div>
    <p class="deathNote">시체는 탑에 남았다. 다음 등반에서 유품을 주워 가거나, 함께 묻히거나.</p>
    <button class="btn red block deathRetry" data-act="goJob">다시 도전</button>
    <button class="btn ghost block deathTitleBtn" data-act="goTitle">타이틀로</button>
  </div>`;
}

/* ─────────── 시트 (메뉴/도움말) ─────────── */
function slotMenuHtml(){
  const rows = [0,1,2].map(i=>{
    const s = SLOTS[i];
    const cur = !!G.run && i === G.slot;
    if(!s || !s.run){
      return `<button class="msSlot empty${cur?' cur':''}" data-act="slotSwitch" data-i="${i}" aria-label="${i+1}번 슬롯 — 비어 있음, 새로 시작"><b class="msNo">${i+1}번</b><span class="msTx">비어 있음</span>${cur?'<em class="msCur">현재</em>':'<em class="msGo">새로 시작</em>'}</button>`;
    }
    const run = s.run; const j = DATA.JOB_MAP[run.job] || DATA.JOBS[0];
    const hpMax = runHpMax(run); const hp = clamp(run.hp||0, 0, hpMax);
    return `<button class="msSlot${cur?' cur':''}" data-act="slotSwitch" data-i="${i}" aria-label="${i+1}번 슬롯 ${j.nm} Lv.${run.lv} ${run.floor}층 — ${cur? '현재 슬롯' : '이 슬롯으로 전환'}"><b class="msNo">${i+1}번</b><span class="msTx"><i style="color:${j.col};font-style:normal">${j.nm} Lv.${run.lv}</i><small>${run.floor}층 · HP ${fmt(hp)}/${fmt(hpMax)}</small></span>${cur?'<em class="msCur">현재</em>':'<em class="msGo">전환</em>'}</button>`;
  }).join('');
  return `<h3 style="margin-top:12px;font-size:14px"><span>등반 슬롯 3칸</span><small style="font-weight:400;font-size:10px;color:#9c92aa;margin-left:auto">탭해서 갈아타기 — 전사는 유지</small></h3><div class="msSlots">${rows}</div>`;
}
function htmlMenuSheet(){
  const r = G.run;
  let out = slotMenuHtml() + `<h3><span>메뉴</span><span class="sp"></span><button class="closeX" data-act="closeSheet">✕</button></h3>
  <div class="menuQuick">
    <button class="btn gold" data-act="menuCodex"><b>도감</b><small>발견 ${codexStats().pct}%</small></button>
    <button class="btn teal" data-act="menuRegions"><b>지역 이동</b><small>재파밍</small></button>
  </div>
  <div class="tglRow"><div>효과음<small>검격·치명타·방벽·보스종·단말마 — 효과음 온/오프</small></div><div class="switch ${P.sound?'on':''}" data-act="toggleSound"><i></i></div></div>
  <div class="tglRow"><div>배경음악<small>다크판타지 BGM 6곡 — 탑의 테마·묘지·성당·심연·보스·최종보스 온/오프</small></div><div class="switch ${P.bgm?'on':''}" data-act="toggleBgm"><i></i></div></div>
  <div class="tglRow"><div>보스에서 멈춤<small>켜면 보스 전투에 들어갈 때 자동을 일시정지한다(기본 꺼짐 — 보스도 자동)</small></div><div class="switch ${P.autoCfg.stopBoss?'on':''}" data-act="toggleAutoCfg" data-k="stopBoss"><i></i></div></div>
  <div class="tglRow"><div>방 자동 이동<small>켜면 방·이벤트·화톳불·제단·시체를 자동으로 고른다(기본 꺼짐 — 내가 직접 고름)</small></div><div class="switch ${!P.autoCfg.stopRoom?'on':''}" data-act="toggleAutoCfg" data-k="stopRoom"><i></i></div></div>
  <div class="tglRow"><div>장비 자동 분해<small>켜면 장비 2택을 자동으로 고른다(기본 꺼짐 — 내가 직접 고름)</small></div><div class="switch ${!P.autoCfg.stopLoot?'on':''}" data-act="toggleAutoCfg" data-k="stopLoot"><i></i></div></div>
  <div class="tglRow"><div>스킬 자동 패스<small>켜면 새 스킬을 자동으로 고르거나 패스한다(기본 꺼짐 — 내가 직접 고름)</small></div><div class="switch ${!P.autoCfg.stopSkill?'on':''}" data-act="toggleAutoCfg" data-k="stopSkill"><i></i></div></div>`;
  if(r){
    const st = totalStats();
    const eqs = DATA.SLOT_ORDER.map(slot=>{
      const it = r.equip[slot];
      if(!it) return `<div class="eqRow flat"><div class="eq-ico" style="opacity:.4">${ART.item(slot,'#6c6478', DATA.SLOT_NM[slot])}</div><div class="eq-tx"><b>${DATA.SLOT_NM[slot]} — 비어 있음</b></div></div>`;
      const R = DATA.RARITY[it.rar]; const us = uniqList(it);
      const fgNm = us.some(u=>isForbidden(u.k));
      return `<button class="eqRow${it.rar>=4?' uq':''}${fgNm?' fg':''}${itemFlame(it)?' flameBorder':''}" data-act="itemInfo" data-slot="${slot}" aria-label="${it.nm} 자세히 보기">${itemFlame(it)? '<span class="flameFx" aria-hidden="true"></span>':''}<div class="eq-ico">${ART.item(slot, R.col, it.nm, it.rar>=4? {col2:R.col2} : null)}</div><div class="eq-tx"><b style="color:${R.col}">${it.nm}${fgNm?' <span class="fgBadge">금기</span>':''} <i style="font-style:normal;font-size:9.5px">${R.star}</i></b><span>${itemPlain(it)}${us.length? ' · ◆'+us.map(u=>u.nm).join('·'):''}</span></div><i class="ii">i</i></button>`;
    }).join('');
    const sks = r.skills.map((s,i)=>{ const sk = DATA.SKILLS[s.id]; const el = DATA.ELS[sk.el]; const T = DATA.tierOf(sk);
      return `<button class="eqRow" data-act="skillInfo" data-i="${i}" aria-label="${sk.nm} 자세히 보기"><div class="eq-ico" style="border:1.5px solid ${T.col};border-radius:8px;padding:4px">${ART.skillIcon(sk)}</div><div class="eq-tx"><b style="color:${el.col}">${i+1}. ${sk.nm} <span style="color:#f0c250;font-size:10.5px">Lv.${s.lv}</span> <i style="font-style:normal;color:${T.col};font-size:10px">${T.nm} ${T.star}</i></b><span>${DATA.skillDesc(s.id, s.lv)} · CD ${sk.cd}</span></div><i class="ii">i</i></button>`; }).join('');
    /* 진·영원의 어둠 — 영구 흡수한 고유 능력 (캐릭터 시트에 개수·목록 표시) */
    const ab = Array.isArray(r.absorbed)? r.absorbed : [];
    const abHtml = ab.length ? `<div class="absorbBlock" id="absorbBlock"><div class="abHead"><b>◈ 영구 흡수한 능력 ${ab.length}개</b><small>진·영원의 어둠 — 이번 등반 내내 영구 적용</small></div>${ab.map(q=>`<div class="abRow${isForbidden(q.k)?' fg':''}"><b>${isForbidden(q.k)? '<span class="fgBadge">금기</span> ':''}◆ ${kwChip(q.nm, uniqKw(q), 'uniqKw')}</b><span>${q.desc||''}</span></div>`).join('')}</div>` : '';
    out += `<h3 id="charSec" style="margin-top:12px"><span>캐릭터</span></h3>
    <div class="kvList">
      <div class="kv"><span>이름</span><b>${r.nm} · ${DATA.JOB_MAP[r.job].nm} Lv.${r.lv}</b></div>
      <div class="kv"><span>HP / 상한</span><b>${fmt(r.hp)} / ${fmt(st.hpMax)} ${st.cap>9999? '(한계돌파)':''}</b></div>
      <div class="kv"><span>근력 / 기량 / 지능 / 신앙</span><b>${Math.round(st.str)} / ${Math.round(st.dex)} / ${Math.round(st.int)} / ${Math.round(st.fai)}</b></div>
      <div class="kv"><span>방어 / 치명타</span><b>${st.def} / ${st.crit.toFixed(1)}%</b></div>
      <div class="kv"><span>층 / 킬 / 영혼석</span><b>${r.floor}층 · ${r.kills} · ◆${fmt(P.souls)}</b></div>
      ${ab.length? `<div class="kv abCount"><span>영구 흡수한 능력</span><b>${ab.length}개</b></div>`:''}
      ${(r.marks && r.marks.length)? `<div class="kv"><span>변이</span><b>${r.marks.map(m=>m.nm).join(' · ')}</b></div>`:''}
    </div>
    ${abHtml}
    <h3 style="margin-top:12px;font-size:14px"><span>장비</span></h3>${eqs}
    <h3 style="margin-top:12px;font-size:14px"><span>계약 · 룬</span></h3><div class="eqExtraMenu">${crSlotBtnHtml('contract')}${crSlotBtnHtml('rune')}</div>
    <h3 style="margin-top:12px;font-size:14px"><span>스킬 5칸</span></h3>${sks}
    <button class="btn red block" data-act="abandonRun" style="margin-top:10px">${G.abandonArm? '한 번 더 누르면 등반을 포기한다' : '등반 포기'}</button>`;
  }
  return out;
}
function itemPlain(it){
  const s = it.st||{}; const P2 = [];
  for(const k of ['hp','str','dex','int','fai','def','crit']){ if(s[k]) P2.push(`${STAT_NM[k]} ${k==='crit'? s[k].toFixed(1)+'%' : Math.round(s[k])}`); }
  const q = it.stPct||{};
  for(const k of ['hp','str','dex','int','fai','def']){ if(q[k]) P2.push(`${STAT_NM[k]} +${q[k]}%`); }
  return P2.join(' · ') || '옵션 없음';
}
function htmlHelpSheet(){
  const tags = Object.keys(DATA.TAGS).map(k=>{ const t = DATA.TAGS[k]; return `<li><b style="color:${t.col}">${t.nm}</b> — ${t.desc}</li>`; }).join('');
  return `<h3><span>도움말</span><span class="sp"></span><button class="closeX" data-act="closeSheet">✕</button></h3>
  <div class="helpSec"><h4>등급 — 스킬·장비 공통 5단계 (별 5개 만점)</h4><ul>
    <li><b style="color:#9aa0a6">일반 ★☆☆☆☆</b> → <b style="color:#4da6ff">희귀 ★★☆☆☆</b> → <b style="color:#b66dff">영웅 ★★★☆☆</b> → <b style="color:#ffca42">전설 ★★★★☆</b> → <b style="color:#ff4d6d">고유 ★★★★★</b></li>
    <li><b>스킬 등급</b>은 기준 영웅(주스탯 45·최대HP 650·15층)에서의 턴당 기대 점수와 고유 효과로 매긴다. v5.18부터 점수 계산이 장착 스킬과 무관한 고정 기준이라, 15층 기준 영웅에서는 어느 직업·로드아웃에서도 점수 구간이 등급 순서 그대로다 — 일반 &lt; 희귀 &lt; 영웅 &lt; 전설 &lt; 고유. 다만 실제 내 스탯·층수에 따라 회복·보호막·지속피해 스킬의 점수는 달라질 수 있으니, 스킬 선택 화면이 <b>지금 내 스탯 기준 종합 점수</b>로 새 스킬과 고친 칸을 비교해 <b>▲ 새 스킬이 더 좋아요 / ≒ 취향 차이 / ▼ 기존 유지 추천</b>을 바로 알려준다.</li>
    <li><b>장비 점수</b> — 지금 내 스탯 대비 각 옵션의 <b>상대 기여도</b>(100% = 1,000점)다. 공격 스탯은 직업 주스탯 1.0 · 장착 스킬이 쓰는 보조 스탯 0.75~1.0 · 안 쓰는 스탯 0.2 가중, 방어는 받는 피해 감소율, 치명타는 기대 딜 증가율, 최대 HP는 늘어난 비율, 고유 효과(흡혈+·방벽·금기 등)도 같은 저울로 환산한다 — 1층이든 100층이든 주스탯 몇 점이 방어·치명타·흡혈을 압도하지 않는다.</li>
    <li><b>고유 장비(★★★★★)</b> — 전설 위의 최상위 등급. 전설보다 기본 스탯이 약 +40% 높고, <b>고유 능력 2종</b>이 붙는다. 10층 단위 <b>보스</b>(10층 14%·20층 18%·30층 22%…), <b>재앙</b>(10%), <b>15층+ 정예</b>(5%~)에서만 드물게 나온다(일반 전투에서는 안 나온다). 분해 시 영혼석 208+층(예: 15층 223). <b>60% 확률로 원작 '전설의 무구' 155종</b>(무기 54·투구 10·방어구 45·장갑 11·장신구 35) 중 하나의 이름과 대표 패시브가 붙는다.</li>
    <li>등급마다 색·별이 같다: 회색/파랑/보라/금색/진홍·황금 이중 광택.</li>
  </ul></div>
  <div class="helpSec"><h4>방 태그 (한 방에 1~3개가 랜덤으로 붙는다)</h4><ul>${tags}
    <li><b>보상 방 배지</b> — 일반 마물 방의 절반가량에 <b style="color:#ffd166">⚔ 장비</b> · <b style="color:#8fd3ff">📜 스킬</b> · <b style="color:#c79bff">✦ 룬</b> · <b style="color:#ff9a5a">◈ 계약</b> 배지가 붙는다(한 쌍에서는 서로 다른 배지). 클리어하면 그 보상이 확정 지급된다 — 장비 100% 드롭 · 스킬 선택 · 룬/계약 획득. 배지 없는 일반 전투의 장비 드롭은 12%뿐이고, 레벨업 스킬 선택은 3레벨마다(3·6·9·12…) 한 번뿐이니 필요한 파밍 방을 골라 들어가라. 재앙 방은 3층부터 아주 드물게(화면당 최대 1개) 나온다.</li>
  </ul></div>
  <div class="helpSec"><h4>전투 규칙</h4><ul>
    <li>1턴 = 스킬 1회. 스킬마다 고유 쿨타임이 있다.</li>
    <li><b>턴 미소모(선제)</b> 스킬은 턴을 넘기지 않고 연달아 쓸 수 있다 (턴당 최대 2회).</li>
    <li><b>보호막</b>은 피해를 먼저 흡수하는 임시 HP. <b>방벽</b>은 피격 1회를 완전히 무효화한다.</li>
    <li><b>관통</b>은 방벽·보호막을 무시하고 적 방어를 반으로 깎는다.</li>
    <li><b>단말마</b> — 쓰러지는 순간 자기 최대 HP 비례 폭발. 남은 방벽 1개나 <b>단말마 무시</b>로 막는다.</li>
    <li><b>한계돌파</b> — 기본 피해·HP 상한 9,999를 연다. 보유 시 99,999 → (41층·Lv.40+) 999,999 → (81층·Lv.80+) 9,999,999. 상한에 닿으면 <b>9,999! (한계)</b>와 <b>한계돌파!</b> 배너가 터진다.</li>
    <li><b>룰 파괴 옵션</b> — 영원의 어둠 · 드레드노트 · 전능 · 연격 · 단죄 · 시간의 균열 · 흡혈귀 · 불사신. 전설 일부·고유 장비·보스 드롭에서 나오고 장비 2택에서 <b>⚠ 룰 파괴</b>·<b>시너지!</b>로 강조된다.</li>
    <li><b>금기(Forbidden) 4종</b> — <b style="color:#ff4d6d">진·영원의 어둠</b>(전설·고유 장비를 장착/분해하면 그 고유 능력을 영구 흡수·중첩) · <b style="color:#ff4d6d">일격필살</b>(100% 치명타 ×2.2 · 명중 −20%, 단죄가 있으면 무시) · <b style="color:#ff4d6d">비틀린 시간</b>(25% 확률로 턴이 끝나지 않고 추가 행동, 연속 최대 3회) · <b style="color:#ff4d6d">사신의 낫</b>(적중 시 15% 확률 — 일반·정예 즉사, 보스·재앙은 최대 HP 12% 추가 피해). 고유(★★★★★) 장비에만 아주 드물게 나오고 <b>금기</b> 진홍·황금 배지로 표시된다.</li>
    <li><b>원작 전설의 무구 12종</b> — 왕의 길 · 혼을 먹는 자 · 계시 · 보호막 유지 · 폭풍우(금기) · 신의 속도 · 위엄 · 용신 · 폭풍 · 독의 달인 · 혈기왕성(금기) · 쓰나미. 전설·고유 장비에 붙는다.</li>
    <li><b>v5-7 신규 패시브 12종</b> — <b>HP 부스트</b>(최대 HP +% 2배 · 상한 무시 10,000,000) · <b>생명력</b>(시작 방벽 1 소모 → 최대 HP +25%, 최대 8중첩) · <b>초월 치유(진)</b>(회복이 최대 HP ×2.5까지) · <b>집착심</b>(만전 HP에서 치명상 HP 1 생존) · <b>거울</b>(반사 되돌림 + 받은 직접 피해 35% 반사) · <b>영체(정신체)</b>(최대 HP 1 · 관통 무시 · 방벽 +1 · 시작 보호막 +25%) · <b>성스러운 가호</b>(만전 HP 피해 −50%) · <b>저거너트</b>(자기 턴 자해·반사·단말마 무시) · <b>폭발적 치유</b>(회복 치명타 ×2 · 상한 초과) · <b>혈액 갑옷</b>(상태이상 면역 · 대신 HP 3% 피해 · 최대 HP +10%) · <b>혈류</b>(HP를 잃을 때마다 영구 스킬 위력 +5% · 최대 25중첩) · <b>사혈의 저주</b>(턴 종료 HP 10% 사혈 · 모든 쿨타임 추가 −1).</li>
    <li><b>저층 행운 드롭</b> — 일반(4%)·희귀(12%) 아이템에도 가끔 고유 패시브 한 줄이 깃든다(1.2% 금기 잭팟). 1~20층에서도 판이 뒤집힌다.</li>
    <li><b>타오르는 불 테두리</b> — 금기와 전설의 무구/고유(★★★★★) 장비는 카드·장비칸·상세에 불타는 테두리로 표시된다. 빌드를 뒤집는 선택(영체·사혈의 저주·위엄·단죄 없는 일격필살)은 <b>⚠ 빌드 주의</b>로 추천이 보류되고, 상징 조합은 <b>🔥 시너지 폭발!</b>로 강조된다.</li>
    <li><b>층별 난이도</b> — v5.12 조임: 적·정예·재앙·보스의 HP·공격력이 1층 ×1.25 → 20층 ×1.30, 21~40층 ×1.32 · 41~70층 ×1.34 · 71~100층 ×1.36 · 101층+ 무한의 나락 ×1.38로 조여진다(5부위 장비 확장 상쇄). 그 위에 v5.7 배율(21~40층 +20% · 41~70층 +35% · 71~100층 +50% · 101층+ +65%)이 더해진다.</li>
    <li>중독·출혈·석화(3중첩→기절)·반사·흡혈·추적(회피 무시)·불굴(치명상 1회 HP 1 생존)이 작동한다.</li>
    <li><b>룰 파괴 고유 패시브</b> — <b>용의 화염</b>(근력 스킬마다 방어 무시 추가 고정 피해) · <b>부정한 피</b>(중독 피해 대신 HP 회복) · <b>역경</b>(HP 낮을수록 쿨타임 감소) · <b>눈에는 눈</b>(피격 시 반격) · <b>광전사</b>(주는 딜 ×2 · 받는 딜 ×2) · <b>초월 치유</b>(넘친 회복 → 보호막) · <b>불사</b>(전투 1회 치명상 버팀). 주황 글자로 표시되며 누르면 설명이 뜬다.</li>
    <li>위력은 스탯(근력·기량·지능·신앙)에 비례하고, 방어는 피해를 100/(100+방어) 비율로 줄인다.</li>
    <li><b>턴 넘김</b> — 쓸 수 있는 스킬이 없거나 아낄 때 한 턴을 넘긴다. 스킬·장비의 <b>i 자세히</b>를 누르면 지금 스탯 기준 수치와 고유 옵션을 볼 수 있다.</li>
    <li><b>자동</b>은 기본적으로 <b>전투만 자동</b>이다 — 방 고르기·장비 2택·스킬 선택·이벤트·화톳불·제단·시체는 직접 고르고, <b>전투(일반·정예·재앙·보스)</b>는 자동으로 진행된다. 방 화면의 <b>자동 ON</b> 상태에서 방 카드를 누르면 전투가 자동으로 진행되고(스킬이 모두 쿨타임이면 턴을 넘긴다), 보스 전투도 자동이다(메뉴의 '보스에서 멈춤'을 켜면 보스에서 멈춘다).</li>
  </ul></div>
  <div class="helpSec"><h4>지역 · 계약 · 룬 · 주사위 도박 · 도감 (Batch 3)</h4><ul>
    <li><b>6개 지역</b> — 1.폐허의 지하묘지(1~20층) → 2.피의 성당(21~40층) → 3.부패한 늪지(41~60층) → 4.얼어붙은 왕좌(61~80층) → 5.심연의 탑 정상(81~100층) → 6.무한의 나락(101층+). 지역의 마지막 보스(20·40·60·80·100층)를 쓰러뜨리면 다음 지역이 해금된다.</li>
    <li><b>지역 이동 · 재파밍</b> — 타이틀의 [지역 이동]에서 해금한 지역을 골라 그 시작 층부터 새 등반을 시작해 장비·계약·룬·영혼석을 다시 모은다(직업 선택 가능 · 지역 시작 층·시작 레벨과 함께 지역 등급의 장비 5종 지급 — 폐허의 지하묘지 일반 · 피의 성당/부패한 늪지/얼어붙은 왕좌 전설 · 심연의 탑 정상/무한의 나락 고유).</li>
    <li><b>계약(부적) 1칸 · 룬 1칸</b> — 장비 5칸(무기·투구·방어구·장갑·장신구) 외에 계약과 룬을 하나씩 장착한다. 계약은 방어·흡혈·선제·영혼석 등, 룬은 스킬 쿨타임·위력·연쇄·화염 등 전투 스타일을 바꾼다. 방 화면의 계약/룬 배지를 탭해 교체·상세 확인. 보스·정예·보물·도박 방 드롭과 실험실 뽑기(◆100)·확정 강화(단계별 ◆120→160→240→360)로 해금·강화(Lv.1~5, 계정 공용).</li>
    <li><b>기묘한 이벤트 방</b> — 방 후보에 14% 안팎으로 등장. 보물 상자·피의 제단·낡은 비석·독침 회랑·떠돌이 상인에 <b>마른 우물·피의 고해성사실·금 간 거울·속삭이는 묘비·이름 없는 제물·썩은 왕관</b> 6종이 더해졌다. 주사위 1~6: <b>5~6 대박 · 3~4 소소 · 1~2 함정</b>.</li>
    <li><b>도감</b> — 타이틀/메뉴에서 열어 마물·보스(20) · 장비(고유 24 포함 44) · 스킬(${Object.keys(DATA.SKILLS).length}) · 계약·룬(38) · 지역(6) · <b>전설의 무구(155)</b>의 발견률 %를 본다. 미발견은 검은 실루엣.</li>
    <li><b>영혼석</b> — 일반 잡몹·분해·보물에서 얻는 양이 30% 안팎 줄었고 보스 보상은 그대로다. 실험실은 부품 뽑기·계약 뽑기·룬 뽑기·확정 강화 4개 탭.</li>
  </ul></div>
  <div class="helpSec"><h4>직업 10종 · 실험실 부품 20종 · 5칸 (v5.16)</h4><ul>
    <li><b>직업 10종</b> — 전사 · 마법사 · 성직자 · 사냥꾼 · 드라군 · 성녀에 신규 <b>암살자</b>(◆250 · 침묵의 처형자) · <b>네크로맨서</b>(◆300 · 망자의 주인) · <b>뱀파이어</b>(◆350 · 피의 군주) · <b>발키리</b>(◆400 · 천상의 방패)가 합류했다. 직업마다 고유 특성(암살자 치명타·회피, 네크로맨서 단말마 무시, 뱀파이어 흡혈, 발키리 시작 방벽 +2)과 전용 스킬 5개를 가진다.</li>
    <li><b>실험실 부품 20종 · 5칸</b> — 기존 8종에 단말마 봉인 · 매의 눈 · 파갑의 인장 · 가속의 핵 · 운명의 주사위 · 수호의 핵 · 현자의 기억 · 유령 걸음 · 불굴의 심장 · 정화의 성배 · 복수의 이빨 · 맹독의 샘 12종이 추가되어 총 20종을 <b>5칸</b>에 장착한다. 받는 피해 감소는 75% · 적 방어 무시는 90% · 회피는 75%로 상한이 걸린다.</li>
    <li><b>확정 강화 Lv.5</b> — 부품·계약·룬 모두 Lv.5까지 확정 강화하며, 단계별 비용은 Lv.1→2 ◆120 · 2→3 ◆160 · 3→4 ◆240 · 4→5 ◆360이다. 확정 강화 탭 상단의 <b>전체 · 부품 · 계약 · 룬</b> 필터 칩으로 찾고, 열린 효과형 부품(한계돌파·선제·단말마 봉인·정화의 성배·가속의 핵)도 Lv.2+ / Lv.4+ 보너스로 Lv.5까지 강화할 맛이 난다.</li>
  </ul></div>
  <div class="helpSec"><h4>키워드 사전 — 글자를 톡 누르면 설명 팝업</h4>
    <div class="kwDict">${Object.keys(DATA.KEYWORDS).map(k=>kwChip(k, k, 'kwDictChip')).join('')}</div>
    <p style="margin-top:5px;font-size:11px;color:#a89fba">주황·색상 키워드 배지([관통]·[흡혈]·[용의 화염]·[광전사]…)는 어디서든 톡 누르면 이 사전에서 설명이 뜬다.</p>
  </div>
  <div class="helpSec"><h4>등반</h4><ul>
    <li>두 갈래 문 중 하나를 골라 한 층씩 오른다. 위의 4칸은 각 문 뒤에 이어질 다음 방 미리보기.</li>
    <li>10층마다 보스 — 10층 <b>고대의 패왕</b>, 20층 <b>심연의 대공</b>, 30층 몰락한 성기사왕, 40층 망령 군주, 50층 시초의 망자, 100층 <b>탑의 주인</b>. 그 뒤로 무한 등반.</li>
    <li>죽으면 영구 사망. 영혼석이 정산되어 직업 해금·실험실 부품에 쓰이고, 캐릭터는 <b>떠돌이 시체</b>로 남아 다음 등반의 시체 방에서 만난다.</li>
    <li>자동 전투는 1x / 2x 두 단계 배속으로 돌릴 수 있다(기본·시작 배속 2x, 전투 화면의 <b>배속</b> 버튼을 누르면 2x ↔ 1x). 메뉴에서 방 자동 이동·장비 자동 분해·스킬 자동 패스·보스에서 멈춤을 따로 켜고 끌 수 있다(기본: 방·장비·스킬은 직접 고름, 보스도 자동으로 진행).</li>
  </ul></div>`;
}
/* ── v5-3 — 등반 시작 화면 계약·룬 미니 선택 시트 (기존 crRow 모양 그대로) ── */
function startCrSheetHtml(kind){
  const kn = crName(kind);
  const all = crList(kind); const store = contractStore(kind);
  const owned = all.filter(d=>(store.owned[d.id]||0) > 0).sort((a,b)=>DATA.TIER_ORDER.indexOf(a.tier) - DATA.TIER_ORDER.indexOf(b.tier));
  const curId = startCrChosen(kind);
  const rows = owned.map(d=>{
    const lv = store.owned[d.id]||0; const T = DATA.TIERS[d.tier]; const on = curId === d.id;
    return `<div class="crRow ${on?'on':''}" style="border-color:${on? T.col : T.col+'55'}">
      <button class="crPick" data-act="startCrChoose" data-kind="${kind}" data-id="${d.id}" aria-label="${d.nm} Lv.${lv} ${on?'선택됨':'선택'}">
        <span class="crIco" style="color:${T.col};border-color:${T.col}">${kind==='contract'?'◆':'✦'}</span>
        <span class="crTx"><b style="color:${T.col}">${d.nm} <em class="xLv">Lv.${lv}</em></b><small>${d.lines(lv).join(' · ')}</small></span>
        <span class="crSt ${on?'on':''}">${on? '선택됨' : '선택'}</span>
      </button>
    </div>`;
  }).join('');
  const noneOn = !curId;
  return `<h3><span>${kn} 선택${kind==='contract'? ' (부적)' : ''}</span><span class="sp"></span><button class="closeX" data-act="closeSheet" aria-label="닫기">✕</button></h3>
    <p class="dnote" style="margin-bottom:6px">등반을 시작하기 전에 ${kn} 1개를 미리 장착한다 · 고른 ${kn}은 다음 등반에도 그대로 기억된다 · 방에서도 바꿀 수 있다</p>
    <div class="crList">
      <div class="crRow ${noneOn?'on':''}" style="border-color:${noneOn? '#8c8499' : '#4c4658'}">
        <button class="crPick" data-act="startCrChoose" data-kind="${kind}" data-id="" aria-label="${kn} 없이 시작${noneOn?' — 선택됨':''}">
          <span class="crIco" style="color:#9c92aa;border-color:#6c6478">∅</span>
          <span class="crTx"><b style="color:#c9c0d6">없음</b><small>${kn} 없이 등반 시작</small></span>
          <span class="crSt ${noneOn?'on':''}">${noneOn? '선택됨' : '선택'}</span>
        </button>
      </div>
      ${rows}
    </div>
    ${owned.length? '' : `<p class="dnote" style="text-align:center;padding:10px 0">아직 가진 ${kn}이 없다 — 보스·정예·보물·도박 방 드롭, 실험실 ${kn} 뽑기(◆${CR_DRAW_COST})·확정 강화(단계별 ◆120→160→240→360)로 해금한다.</p>`}
    <button class="btn ghost block" data-act="closeSheet" style="margin-top:8px">닫기</button>`;
}
function sheetHtml(kind){
  if(kind==='menu') return htmlMenuSheet();
  if(kind==='help') return htmlHelpSheet();
  if(kind==='contract') return crSheetHtml('contract');
  if(kind==='rune') return crSheetHtml('rune');
  if(kind==='startContract') return startCrSheetHtml('contract');
  if(kind==='startRune') return startCrSheetHtml('rune');
  return '';
}
function openSheet(kind){
  G.sheetKind = kind; G.isDetail = false;
  const el = $('#sheet'); if(el) el.innerHTML = sheetHtml(kind);
  const w = $('#sheetWrap'); if(w) w.classList.remove('hidden');
  if(G.auto){ G.autoHold = true; clearAutoTimer(); }
}
function openDetail(html){
  G.sheetKind = null; G.isDetail = true;
  const el = $('#sheet'); if(el) el.innerHTML = html;
  const w = $('#sheetWrap'); if(w) w.classList.remove('hidden');
  const sc = $('#sheet'); if(sc) sc.scrollTop = 0;
  if(G.auto){ G.autoHold = true; clearAutoTimer(); }
  SFX.click();
}
function closeSheet(){
  const w = $('#sheetWrap'); if(w) w.classList.add('hidden');
  G.sheetKind = null; G.isDetail = false; G.confirm = null;
  if(G.autoHold){ G.autoHold = false; kickAuto(); }
}
/* 시트를 소리 없이 내린다 (슬롯 전환처럼 상태가 통째로 바뀔 때) */
function hideSheet(){
  const w = $('#sheetWrap'); if(w) w.classList.add('hidden');
  G.sheetKind = null; G.isDetail = false; G.confirm = null; G.autoHold = false;
}
/* ── 확인 모달 (실수 분해 방지 · 슬롯 덮어쓰기) — alert/confirm 은 미니앱에서 안 뜨므로 직접 만든다 ── */
function confirmHtml(){
  const c = G.confirm || {};
  return `<div class="confirmWrap">
    <div class="cfTitle">${c.title||'확인'}</div>
    <div class="cfMsg">${c.msg||''}</div>
    ${c.sub? `<div class="cfSub">${c.sub}</div>`:''}
    <div class="cfBtns">
      <button class="btn ghost block cfNo" data-act="confirmNo">${c.no||'취소'}</button>
      <button class="btn ${c.danger? 'red':'gold'} block cfYes" data-act="confirmYes">${c.yes||'확인'}</button>
    </div>
  </div>`;
}
function openConfirm(o){
  G.confirm = o || {}; G.sheetKind = null; G.isDetail = true;
  const el = $('#sheet'); if(el) el.innerHTML = confirmHtml();
  const w = $('#sheetWrap'); if(w) w.classList.remove('hidden');
  if(G.auto){ G.autoHold = true; clearAutoTimer(); }
  SFX.click();
}
function refreshSheet(){ if(G.sheetKind){ const el = $('#sheet'); if(el) el.innerHTML = sheetHtml(G.sheetKind); } else if(G.confirm){ const el = $('#sheet'); if(el) el.innerHTML = confirmHtml(); } }

let toastTimer = null;
function toast(msg){
  const t = $('#toast'); if(!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 1500);
}
/* ── 키워드 툴팁 미니 팝업 — 글자를 톡 누르면 한 줄 설명이 뜬다 ── */
let kwPopTimer = null;
function showKwPop(k){
  const info = DATA.KEYWORDS[k]; const pop = document.getElementById('kwPop'); if(!info || !pop) return;
  pop.innerHTML = `<div class="kwpHead" style="color:${info.col||'#ff9a4d'}">[${k}]</div><div class="kwpBody">${info.desc}</div>`;
  pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
  clearTimeout(kwPopTimer);
  kwPopTimer = setTimeout(()=>pop.classList.remove('show'), 1900);
}
function hideKwPop(){ const pop = document.getElementById('kwPop'); if(pop) pop.classList.remove('show'); clearTimeout(kwPopTimer); }

/* ═══════════ 액션 ═══════════ */
function doLootTake(){
  const L = G.loot; if(!L) return;
  const hadTED = hasTrueEternalDark();              // 교체 전에 이미 진·영원의 어둠을 갖고 있었는지
  G.run.equip[L.item.slot] = L.item;
  const st = totalStats(); if(G.run.hp > st.hpMax) G.run.hp = st.hpMax;
  /* 진·영원의 어둠 — 장착한 전설·고유 장비의 고유 능력을 G.run.absorbed에 영구 흡수 */
  const absN = absorbUniqueItem(L.item, hadTED || hasTrueEternalDark());
  SFX.levelup();
  toast(absN>0? `장착: ${L.item.nm} · 고유 능력 ${absN}개 영구 흡수` : `장착: ${L.item.nm}`);
  if(absN>0){ banner('진·영원의 어둠', 'gold', 0.8); }
  G.loot = null; clearAutoTimer();
  runQueue();
}
function doLootKeep(){
  const L = G.loot; if(!L) return;
  /* 진·영원의 어둠 — 분해하는 전설·고유 장비의 고유 능력도 영구 흡수된다 */
  const absN = absorbUniqueItem(L.item);
  const dis = disenchantValue(L.item);
  P.souls += dis; G.run.souls += dis; saveSouls(); SFX.coin();
  toast(absN>0? `분해 +${dis} ◆ · 고유 능력 ${absN}개 영구 흡수` : `분해 +${dis} ◆`);
  if(absN>0){ banner('진·영원의 어둠', 'gold', 0.8); }
  G.loot = null; clearAutoTimer();
  runQueue();
}
const ACT = {
  goTitle(){ G.scr='title'; G.abandonArm=false; render(); },
  goJob(){ G.scr='job'; G.abandonArm=false; render(); },
  goLab(){ G.scr='lab'; render(); },
  selJob(d){ if(DATA.JOB_MAP[d.id]){ G.selJob = d.id; SFX.click(); render(); } },
  unlockJob(d){
    const j = DATA.JOB_MAP[d.id]; if(!j || isJobUnlocked(j.id)) return;
    if(P.souls < j.cost){ toast('영혼석이 부족하다'); return; }
    P.souls -= j.cost; P.unlock[j.id] = true;
    saveSouls(); saveUnlock(); SFX.levelup();
    toast(`${j.nm} 해금!`);
    render();
  },
  startRun(){ startRun(); },
  /* ── 슬롯 3칸 ── */
  slotNew(d){
    const i = parseInt(d.i, 10); if(!(i>=0 && i<SLOT_N)) return;
    if(SLOTS[i] && SLOTS[i].run){ ACT._slotOverwrite(i); return; }
    G.slot = i; G.abandonArm = false;
    G.scr = 'job'; SFX.click(); render();
  },
  slotNewAsk(d){
    const i = parseInt(d.i, 10); if(!(i>=0 && i<SLOT_N)) return;
    if(SLOTS[i] && SLOTS[i].run){ ACT._slotOverwrite(i); return; }
    ACT.slotNew(d);
  },
  _slotOverwrite(i){
    const run = SLOTS[i].run; const j = DATA.JOB_MAP[run.job] || DATA.JOBS[0];
    openConfirm({ title: `${i+1}번 슬롯 덮어쓰기`,
      msg: `이 슬롯의 ${j.nm} Lv.${run.lv} · ${run.floor}층 등반을 버리고 새로 시작할까요?`,
      sub: '던지는 것은 이 슬롯뿐 — 다른 슬롯과 영혼석·실험실·해금은 그대로다',
      yes: '새로 시작', no: '취소', danger: true,
      onYes: ()=>{
        SLOTS[i] = null; saveSlots();
        if(G.run && G.slot === i){ G.run = null; G.tree = null; G.battle = null; G.loot = null; G.skPick = null; G.event = null; G.queue = []; }
        G.slot = i; G.scr = 'job'; G.abandonArm = false; render();
      } });
  },
  resumeSlot(d){
    const i = parseInt(d.i, 10); const sl = SLOTS[i];
    if(!(i>=0 && i<SLOT_N) || !sl || !sl.run || !sl.tree){ toast('이어갈 등반이 없다'); return; }
    const cp = JSON.parse(JSON.stringify(sl));
    G.slot = i; G.run = normalizeRun(cp.run); G.tree = cp.tree;
    if(!G.tree.pv) G.tree.pv = null;
    G.battle = null; G.loot = null; G.skPick = null; G.event = null; G.queue = []; G.bonfireSub = null; G.dice = null;
    G.autoPaused = false; G.autoHold = false; G.abandonArm = false;
    SFX.click();
    G.scr = 'room'; render(); checkAutoRoom();
  },
  slotSwitch(d){
    const i = parseInt(d.i, 10); if(!(i>=0 && i<SLOT_N)) return;
    if(G.run && i === G.slot){ toast('지금 이 슬롯을 키우고 있다'); return; }
    if(G.scr === 'room' && G.run) saveRun();
    clearAutoTimer();
    hideSheet();
    G.battle = null; G.loot = null; G.skPick = null; G.event = null; G.queue = []; G.bonfireSub = null; G.dice = null;
    G.autoPaused = false; G.abandonArm = false;
    const sl = SLOTS[i];
    if(sl && sl.run && sl.tree){
      const cp = JSON.parse(JSON.stringify(sl));
      G.slot = i; G.run = normalizeRun(cp.run); G.tree = cp.tree;
      G.scr = 'room'; SFX.click(); render(); checkAutoRoom();
      toast(`${i+1}번 슬롯 — ${DATA.JOB_MAP[G.run.job].nm} Lv.${G.run.lv} · ${G.run.floor}층`);
    } else {
      G.slot = i; G.run = null; G.tree = null; G.auto = false;
      G.scr = 'job'; SFX.click(); render();
      toast(`${i+1}번 슬롯은 비어 있다 — 직업을 골라 새로 시작`);
    }
  },
  kwTip(d){ showKwPop(d.k); SFX.click(); },
  confirmNo(){ closeSheet(); },
  confirmYes(){
    const c = G.confirm; closeSheet();
    if(c && typeof c.onYes === 'function') c.onYes();
  },
  chooseRoom(d){
    if(G.scr!=='room' || !G.tree) return;
    const side = d.side;
    const idx = side==='l'? 0 : 1;
    const room = G.tree.pair[idx]; if(!room) return;
    const bossRoom = (G.tree.pair||[]).find(x=>x&&x.type==='boss');
    if(bossRoom) G.tree.boss = bossRoom;
    G.tree.cur = room; G.tree.side = side;
    G.autoPaused = false;
    clearAutoTimer();
    enterRoom(room);
  },
  help(){ openSheet('help'); },
  menu(){ G.abandonArm=false; openSheet('menu'); },
  /* 방 스탯 바 탭 — 캐릭터 시트(근력·기량·지능·신앙)를 바로 보여준다 */
  statSheet(){
    if(!G.run) return;
    SFX.click(); openSheet('menu');
    const sec = document.getElementById('charSec'), sh = $('#sheet');
    if(sec && sh) sh.scrollTop = Math.max(0, sec.offsetTop - 12);
  },
  closeSheet(){ closeSheet(); },
  toggleSound(){
    P.sound = !P.sound; LS.set('bt_sound_v1', P.sound); SFX.setOn(P.sound); SFX.click();
    refreshSheet();
    if(G.scr==='title') render();
  },
  /* v5-6 — 배경음악(BGM) 온/오프 (bt_bgm_v1) */
  toggleBgm(){
    P.bgm = !P.bgm; LS.set('bt_bgm_v1', P.bgm);
    if(SFX.bgm && SFX.bgm.setOn) SFX.bgm.setOn(P.bgm);
    SFX.click();
    refreshSheet();
    if(G.scr==='title') render();
  },
  toggleAutoCfg(d){
    const k = d.k;
    P.autoCfg[k] = !P.autoCfg[k];
    saveAutoCfg(); SFX.click();
    refreshSheet();
  },
  useSkill(d){
    const i = parseInt(d.i, 10);
    if(G.scr!=='battle') return;
    doCast(i, {});
  },
  passTurn(){
    if(G.scr!=='battle' || !G.battle) return;
    const b = G.battle;
    if(b.over || b.busy || b.phase!=='player') return;
    clearAutoTimer(); SFX.click();
    skipTurn();
  },
  skillInfo(d){
    let id = d.id, lv = parseInt(d.lv, 10)||1, slot = null;
    if(d.i != null && d.i !== '' && G.run){ slot = parseInt(d.i, 10); const s = G.run.skills[slot]; if(!s) return; id = s.id; lv = s.lv; }
    if(!id || !DATA.SKILLS[id]) return;
    openDetail(skillDetailHtml(id, lv, {slot}));
  },
  skillInfoNew(){
    const sp = G.skPick; if(!sp) return;
    openDetail(skillDetailHtml(sp.skillId, 1, {slot:null}));
  },
  itemInfo(d){
    let it = null, opts = {};
    if(d.which){ const L = G.loot; if(!L) return; it = d.which==='old'? L.old : L.item; if(!it) return; opts = {cmp: d.which==='old'? L.item : L.old, equipped: d.which==='old', which: d.which}; }
    else if(d.slot){ if(!G.run) return; it = G.run.equip[d.slot]; if(!it){ toast('빈 슬롯이다 — 장비를 먼저 장착하시오'); return; } opts = {equipped: true}; }
    if(!it) return;
    openDetail(itemDetailHtml(it, opts));
  },
  toggleAuto(){
    // 일시정지(보스) 중이면 → 자동을 켜서 보스도 자동 진행 · 그 외에는 ON/OFF 토글
    if(G.autoPaused){ G.autoPaused = false; G.auto = true; }
    else if(G.auto){ G.auto = false; G.autoPaused = false; }
    else { G.auto = true; G.autoPaused = false; }
    SFX.click(); clearAutoTimer();
    render();
    if(canAuto()) kickAuto();
  },
  setSpd(d){
    /* v5-9 — 2x ↔ 1x 토글(3x 없음). data-n이 3이어도 2로 클램프 */
    const cur = clampSpd(G.spd);
    const has = d && d.n !== undefined && d.n !== '';
    G.spd = clampSpd(has ? d.n : (cur === 1 ? 2 : 1));
    LS.set(SPD_KEY, G.spd);
    P.autoCfg.speed = G.spd; saveAutoCfg();
    document.documentElement.style.setProperty('--spd', G.spd);
    SFX.click();
    const btn = document.getElementById('spdBtn');
    if(btn){
      const nx = G.spd === 1 ? 2 : 1;
      btn.classList.toggle('slow', G.spd === 1);
      btn.textContent = '배속 ' + G.spd + 'x';
      btn.dataset.n = String(nx);
      btn.setAttribute('aria-label', '전투 배속 ' + G.spd + 'x — 누르면 ' + nx + 'x');
    }
  },
  async flee(){
    const b = G.battle;
    if(!b || b.over || b.busy) return;
    if(b.tags.includes('boss') || b.isCorpseFight){ toast('도망칠 수 없다.'); return; }
    b.busy = true; clearAutoTimer();
    const chance = 45 + b.stats.dex*0.6;
    if(Math.random()*100 < chance){
      SFX.flee(); blog('등을 돌렸다. 발은 붙잡히지 않았다.', 'sys'); toast('도주 — 보상 없이 다음 층으로');
      await wait(320);
      G.battle = null;
      G.run.hp = Math.max(1, b.hp);
      G.run.savedShield = b.keepShield ? Math.max(0, Math.round(b.shield||0)) : 0;
      G.queue = [];
      finishRoom();
    } else {
      blog('도주 실패 — 등 뒤에 숨소리가 가깝다.', 'enemy'); toast('도주 실패 — 발이 붙잡혔다');
      await wait(260);
      b.busy = false;
      await enemyPhase();
    }
  },
  eventNext(){ clearAutoTimer(); continueEvent(); },
  lootTake(){ doLootTake(); },
  lootKeep(){
    const L = G.loot; if(!L) return;
    const v = lootVerdict(L.item, L.old);
    // 실수 분해 방지 — 새 장비가 기존보다 강할 때(장착 추천)는 한 번 더 묻는다
    if(L.old && v.winner === 'new'){
      openConfirm({ title: '잠깐!',
        msg: `새 장비가 더 강해요(+${v.pct}%). 정말 분해할까요?`,
        sub: `${L.item.nm} (${fmt(v.newScore)}점) vs ${L.old.nm} (${fmt(v.oldScore)}점) — 분해하면 영혼석 +${v.dis} ◆만 받는다`,
        yes: '그래도 분해', no: '취소하고 돌아가기', danger: true,
        onYes: ()=>doLootKeep() });
      return;
    }
    doLootKeep();
  },
  lootRec(){
    const L = G.loot; if(!L) return;
    const v = lootVerdict(L.item, L.old);
    if(v.blocked){ toast('⚠ 빌드 주의 — 장착·분해를 직접 선택하시오'); return; }
    if(v.winner === 'old') doLootKeep(); else doLootTake();
  },
  skRec(){
    const sp = G.skPick; if(!sp || !G.run) return;
    if(sp.mode === 'dup'){ ACT.skSlot({i: String(sp.slot)}); return; }
    if(sp.mode === 'upgrade'){
      const ur = skUpRecCalc();
      if(ur.i >= 0) ACT.skSlot({i: String(ur.i)}); else ACT.skPass();
      return;
    }
    const rc = skPickRecCalc();
    if(rc.i >= 0) ACT.skSlot({i: String(rc.i)}); else ACT.skPass();
  },
  skSlot(d){
    const sp = G.skPick; if(!sp) return;
    const i = parseInt(d.i, 10);
    const s = G.run.skills[i]; if(!s) return;
    if(sp.mode==='pick'){
      const oldNm = DATA.SKILLS[s.id].nm;
      G.run.skills[i] = {id: sp.skillId, lv:1, cd:0};
      SFX.levelup(); toast(`${oldNm} → ${DATA.SKILLS[sp.skillId].nm}`);
    } else {
      if(s.lv >= 5){ toast('이미 최대 강화다'); return; }
      s.lv++; SFX.levelup(); toast(`${DATA.SKILLS[s.id].nm} Lv.${s.lv}`);
    }
    G.skPick = null; clearAutoTimer();
    runQueue();
  },
  skPass(){
    if(!G.skPick) return;
    const gain = skillPassSouls();
    P.souls += gain; G.run.souls += gain; saveSouls(); SFX.coin();
    toast(`패스 +${gain} ◆`);
    G.skPick = null; clearAutoTimer();
    runQueue();
  },
  skSelect(d){
    const sp = G.skPick; if(!sp || !G.run) return;
    const i = parseInt(d.i, 10);
    if(!G.run.skills[i]) return;
    if(sp.sel === i) return; // 이미 선택된 칸 — 다시 눌러도 유지
    sp.sel = i; SFX.click();
    const S = $('#screen'); const sc = S? S.scrollTop : 0;
    render();
    const S2 = $('#screen'); if(S2) S2.scrollTop = sc;
    const cmp = document.getElementById('skCmp');
    if(cmp && S2){
      const r = cmp.getBoundingClientRect(); const vh = window.innerHeight;
      if(r.bottom > vh - 6) S2.scrollTop = Math.max(0, S2.scrollTop + (r.bottom - vh) + 10);
    }
  },
  skUpgradeMode(){ if(G.skPick){ G.skPick.mode = 'upgrade'; G.skPick.sel = null; render(); } },
  skBack(){ if(G.skPick){ G.skPick.mode = 'pick'; G.skPick.sel = null; render(); } },
  bonfireHeal(){
    const r = G.run; const st = totalStats();
    const before = r.hp;
    r.hp = Math.min(st.hpMax, r.hp + Math.round(st.hpMax*0.4));
    SFX.heal(); toast(`HP +${fmt(r.hp-before)}`);
    G.bonfireSub = null; clearAutoTimer();
    runQueue();
  },
  bonfireMeditate(){ G.bonfireSub = 'upgrade'; render(); },
  bonfireBack(){ G.bonfireSub = null; render(); },
  bonfireSlot(d){
    const i = parseInt(d.i, 10);
    const s = G.run.skills[i]; if(!s) return;
    if(s.lv >= 5){ toast('이미 최대 강화다'); return; }
    s.lv++; SFX.levelup(); toast(`${DATA.SKILLS[s.id].nm} Lv.${s.lv}`);
    G.bonfireSub = null; clearAutoTimer();
    runQueue();
  },
  altarPick(d){
    const o = parseInt(d.o, 10);
    const r = G.run; const st0 = totalStats();
    const jobDef = DATA.JOB_MAP[r.job];
    const mainKeys = ['str','dex','int','fai'].sort((a,b)=>jobDef.st[b]-jobDef.st[a]);
    const main = mainKeys[0];
    let lines = [];
    if(o===0){
      const roll = rint(0,3);
      if(roll===0){
        const inc = Math.round(st0.hpMax*0.12);
        r.base.hp += inc; r.hp += inc; lines.push(['축복', '최대 HP +'+fmt(inc)]);
      } else if(roll===1){
        r.base[main] = r1(r.base[main] + 2 * btBase(r.floor)); lines.push(['축복', DATA.STATS[main].nm+' +'+Math.round(2 * btBase(r.floor))+' (영구)']);
      } else if(roll===2){
        const g = 40 + r.floor*2; P.souls += g; r.souls += g; saveSouls(); lines.push(['축복', '영혼석 +'+g+' ◆']);
      } else {
        const it = genItem(r.floor, {rarity: rollRarity(r.floor, 1)});
        lines.push(['축복', '장비 발견: '+it.nm]);
        G.queue = [()=>showLoot(it, 'altar')];
      }
      SFX.heal();
    } else {
      const cut = Math.round(r.base.hp*0.15);
      r.base.hp -= cut; r.base[main] = r1(r.base[main] + 8 * btBase(r.floor));
      const g = 90 + r.floor*3; P.souls += g; r.souls += g; saveSouls();
      const st = totalStats(); r.hp = Math.min(r.hp, st.hpMax);
      lines.push(['저주', '최대 HP −'+fmt(cut)+' · '+DATA.STATS[main].nm+' +'+Math.round(8 * btBase(r.floor))]);
      lines.push(['대가', '영혼석 +'+g+' ◆']);
      SFX.poison();
    }
    G.event = {kind:'altar', title: o===0? '축복':'저주', lines, next: runQueue};
    G.scr = 'event'; render(); scheduleEventAuto();
  },
  corpseTake(){
    const c = G.tree.cur.corpse;
    const item = JSON.parse(JSON.stringify(c.item));
    G.battle = null;
    showLoot(item, 'corpse');
  },  
  corpseFight(){
    const room = G.tree.cur;
    clearAutoTimer();
    startBattle(room, makeCorpseEnemy(room));
  },
  labDraw(){
    if(P.souls < DATA.LAB_DRAW_COST){ toast('영혼석이 부족하다'); return; }
    P.souls -= DATA.LAB_DRAW_COST;
    const p = pick(DATA.LAB);
    const cur = P.lab.owned[p.id] || 0;
    if(cur === 0){ P.lab.owned[p.id] = 1; toast(`새 부품: ${p.nm}`); }
    else if(cur < DATA.LAB_MAX_LV){ P.lab.owned[p.id] = cur + 1; toast(`${p.nm} 강화 Lv.${cur+1}`); }
    else { P.souls += 40; toast(`${p.nm} 최대 강화 — 40 ◆ 환급`); }
    saveSouls(); saveLab(); SFX.levelup();
    render();
  },
  labToggle(d){
    const id = d.id; const lv = P.lab.owned[id]||0;
    if(!lv){ toast('아직 없는 부품이다 — 뽑기로 획득'); return; }
    const eq = P.lab.equipped;
    const idx = eq.indexOf(id);
    if(idx>=0){ eq.splice(idx,1); toast('장착 해제'); }
    else {
      if(eq.length >= DATA.LAB_SLOTS){ toast(`최대 ${DATA.LAB_SLOTS}개까지 장착 가능`); return; }
      eq.push(id); toast('장착');
    }
    saveLab(); SFX.click(); render();
  },
  /* ── Batch 3: 실험실 탭 · 계약/룬 ── */
  labTab(d){ G.labTab = d.t || 'part'; SFX.click(); render(); },
  labUpFilter(d){ G.labUpFilter = d.t || 'all'; SFX.click(); render(); },
  crDraw(d){ doCrDraw(d.kind); },
  crEquip(d){
    const kind = d.kind, id = d.id;
    if(G.scr === 'battle'){ toast('전투 중에는 교체할 수 없다 — 방에서 교체'); return; }
    if(!G.run){ toast('등반 중에 장착할 수 있다'); return; }
    if(!crOwnedLv(kind, id)){ toast('아직 없는 '+crName(kind)+'다'); return; }
    equipCr(kind, id); SFX.click();
    /* v5-4 — 방/실험실에서 장착·해제한 계약·룬을 다음 등반 시작 선택에도 반영(bt_start_cr_v1) */
    const key = kind==='contract'? 'contract' : 'rune';
    setStartCr(kind, G.run[key] || null);
    if(G.scr === 'lab'){ render(); return; }
    render();
    if(G.isDetail) openSheet(kind);
    else if(G.sheetKind) refreshSheet();
  },
  crDetail(d){ if(d.id && crDef(d.kind, d.id)) openDetail(crDetailHtml(d.kind, d.id)); },
  labUpgrade(d){ doLabUpgrade(d.kind, d.id); },
  contractInfo(){ if(!G.run) return; openSheet('contract'); },
  runeInfo(){ if(!G.run) return; openSheet('rune'); },
  /* ── v5-3: 등반 시작 화면 계약·룬 미리 선택 ── */
  startCrPick(d){
    const kind = d.kind==='rune'? 'rune' : 'contract'; const kn = crName(kind);
    if(!crOwnedCount(kind)){ toast(`아직 가진 ${kn}이 없다 — 보스·정예·보물·도박 방 또는 실험실 ${kn} 뽑기로 해금`); return; }
    SFX.click();
    openSheet(kind==='contract'? 'startContract' : 'startRune');
  },
  startCrChoose(d){
    const kind = d.kind==='rune'? 'rune' : 'contract'; const kn = crName(kind);
    const id = d.id || null;
    if(id && !crOwnedLv(kind, id)){ toast(`아직 없는 ${kn}이다`); return; }
    setStartCr(kind, id); SFX.click();
    closeSheet(); render();
    toast(id? `${kn} 선택: ${crDef(kind, id).nm} Lv.${crOwnedLv(kind, id)}` : `${kn} 없이 시작`);
  },
  /* ── Batch 3: 지역 이동 · 도감 ── */
  goCodex(){ G.subBack = 'title'; G.scr = 'codex'; render(); },
  goRegions(){ G.subBack = 'title'; G.scr = 'regions'; render(); },
  menuCodex(){ const back = G.scr; closeSheet(); clearAutoTimer(); G.autoHold = true; G.subBack = back; G.scr = 'codex'; render(); },
  menuRegions(){ const back = G.scr; closeSheet(); clearAutoTimer(); G.autoHold = true; G.subBack = back; G.scr = 'regions'; render(); },
  subBack(){
    const b = G.subBack || 'title'; G.subBack = null; G.autoHold = false; G.scr = b;
    render();
    if(canAuto()) kickAuto();
  },
  codexTab(d){ G.codexTab = d.t || 'mon'; SFX.click(); render(); },
  selRegJob(d){ if(DATA.JOB_MAP[d.id] && isJobUnlocked(d.id)){ G.selJob = d.id; SFX.click(); render(); } },
  regionStart(d){ startRegionRun(d.id); },
  /* ── Batch 3: 주사위 도박 ── */
  diceChoice(d){
    const D = G.dice; if(!D || D.phase !== 'choose') return;
    const ev = DATA.DICE_EVENTS.find(x=>x.id === D.evId); if(!ev) return;
    const o = parseInt(d.o, 10) || 0;
    const ch = ev.choices[o]; if(!ch) return;
    const pass = (o === 1 && PASS_IDS.indexOf(ev.id) >= 0);
    if(pass){
      D.choice = o; D.phase = 'result';
      D.result = {grade:'pass', roll:0, headline:'조용히 지나간다', lines:[['결과','아무 일도 일어나지 않았다']], queue:[]};
      SFX.step(); render();
      if(canAuto() && autoFlow()) scheduleAutoChoice(()=>ACT.diceNext());
      return;
    }
    D.choice = o; D.ctx = {}; const pre = [];
    if(ev.id === 'altar'){ const dmg = diceHpCost(0.20); pre.push(['제단에 바친 피', 'HP −'+fmt(dmg)]); }
    if(ev.id === 'confession'){ const dmg = diceHpCost(0.20); pre.push(['바친 피', 'HP −'+fmt(dmg)]); }
    if(ev.id === 'merchant'){
      const F = G.run.floor; const stake = Math.min(P.souls, 30 + F*4);
      if(stake < 10){ toast('걸 영혼석이 부족하다 (10 ◆ 이상 필요)'); return; }
      diceSouls(-stake); D.ctx.stake = stake; pre.push(['건 돈', '−'+stake+' ◆']);
    }
    D.pre = pre;
    D.roll = rint(1, 6); D.phase = 'rolling'; D.face = rint(1, 6);
    SFX.click(); render();
    let ticks = 0; const totalTicks = 9;
    const step = ()=>{
      if(G.dice !== D || D.phase !== 'rolling') return;
      ticks++;
      const box = document.getElementById('diceBox');
      if(box) box.innerHTML = dieHtml(rint(1, 6), {cls:'rolling'});
      if(ticks < totalTicks){ D.timer = setTimeout(step, 70 / Math.max(1, G.spd)); }
      else { D.timer = setTimeout(()=>settleDice(D), 130 / Math.max(1, G.spd)); }
    };
    D.timer = setTimeout(step, 40 / Math.max(1, G.spd));
  },
  diceNext(){
    const D = G.dice; if(!D || D.phase !== 'result') return;
    if(D.timer) clearTimeout(D.timer);
    const q = (D.result && D.result.queue) ? D.result.queue.slice() : [];
    G.dice = null; G.queue = q; clearAutoTimer(); SFX.click();
    runQueue();
  },
  abandonRun(){
    if(G.scr!=='room' && G.scr!=='battle'){ closeSheet(); return; }
    if(!G.abandonArm){ G.abandonArm = true; refreshSheet(); return; }
    G.abandonArm = false;
    closeSheet();
    G.run = null; G.tree = null; G.battle = null; G.queue = []; G.event = null;
    SLOTS[G.slot] = null; saveSlots();
    G.auto = false; G.autoPaused = false; clearAutoTimer();
    G.scr = 'title'; SFX.click(); render();
  },
};

/* ═══════════ 초기화 ═══════════ */
/* v5-8 — 오프닝 화면(#openingOverlay): 첫 로드 1회만 표시.
   아무 곳이나 터치/클릭 또는 Enter·Space·Escape → 즉시 오디오 언락(bgm_title 재생) + 120ms 페이드로 타이틀 진입(강제 대기 없음) */
let OPENING_DONE = false;
function dismissOpening(){
  const ov = document.getElementById('openingOverlay');
  if(OPENING_DONE || !ov) return;
  OPENING_DONE = true;
  try{ SFX.unlock(); }catch(e){}
  try{ SFX.click(); }catch(e){}
  ov.classList.add('out');
  setTimeout(()=>{ if(ov && ov.parentNode) ov.parentNode.removeChild(ov); }, 150);
}
function initOpening(){
  if(OPENING_DONE) return;
  const ov = document.getElementById('openingOverlay');
  if(!ov) return;
  ov.addEventListener('click', dismissOpening);
  document.addEventListener('keydown', (e)=>{
    if(OPENING_DONE) return;
    if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'Escape'){ e.preventDefault(); dismissOpening(); }
  });
}
function onClick(ev){
  const el = ev.target.closest('[data-act]');
  if(!el){ hideKwPop(); return; }
  const act = el.dataset.act;
  if(act !== 'kwTip') hideKwPop();
  const fn = ACT[act];
  if(fn){ ev.preventDefault(); try{ fn(el.dataset, el); }catch(err){ console.error(err); } }
}
function init(){
  SFX.setOn(P.sound);
  if(SFX.bgm && SFX.bgm.setOn) SFX.bgm.setOn(P.bgm);
  document.documentElement.style.setProperty('--spd', String(G.spd));
  document.addEventListener('click', onClick);
  /* v5-6 — 첫 터치에서 AudioContext·BGM 언락(Android 자동재생 규칙). 이후 터치에서도 재개 시도 */
  const unlockAudio = ()=>{ try{ SFX.unlock(); }catch(e){} };
  document.addEventListener('pointerdown', unlockAudio, {capture:true, passive:true});
  document.addEventListener('keydown', unlockAudio);
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && P.bgm) unlockAudio(); });
  setInterval(autoWatchdog, 450);
  // 저장된 슬롯 현황만 기록 (기본값 덮어쓰기 금지)
  G.savedRunInfo = SLOTS.map(s=>s && s.run ? s.run : null);
  initOpening();
  render();
}
init();
