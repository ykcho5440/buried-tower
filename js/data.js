'use strict';
/* ═══════════ 죽은 자들의 탑 — 데이터 ═══════════ */
const DATA = {};

DATA.STATS = {
  str:{nm:'근력', col:'#ff9a7a'},
  dex:{nm:'기량', col:'#8fe39a'},
  int:{nm:'지능', col:'#b79cff'},
  fai:{nm:'신앙', col:'#ffd98a'},
};

DATA.ELS = {
  physical:{nm:'물리', col:'#e8dcc8'},
  magic:{nm:'마법', col:'#a892ff'},
  holy:{nm:'신성', col:'#f0c250'},
  poison:{nm:'독', col:'#7fd85a'},
  pierce:{nm:'관통', col:'#58c7e0'},
};

/* 등급 — 스킬·장비 공통 5단계 (별 5개 만점)
   일반 C(★☆☆☆☆) → 희귀 B(★★☆☆☆) → 영웅 A(★★★☆☆) → 전설 S(★★★★☆) → 고유 U(★★★★★) */
DATA.TIERS = {
  U: {k:'U', nm:'고유', col:'#ff4d6d', col2:'#ffd166', stars:5, star:'★★★★★', desc:'압도적인 핵심 스킬 — 최상위 등급'},
  S: {k:'S', nm:'전설', col:'#ffca42', stars:4, star:'★★★★☆', desc:'최상급 — 판을 바꾸는 주력'},
  A: {k:'A', nm:'영웅', col:'#b66dff', stars:3, star:'★★★☆☆', desc:'우수한 주력 스킬'},
  B: {k:'B', nm:'희귀', col:'#4da6ff', stars:2, star:'★★☆☆☆', desc:'쓸 만한 보조·기본기'},
  C: {k:'C', nm:'일반', col:'#9aa0a6', stars:1, star:'★☆☆☆☆', desc:'기본 — 더 좋은 스킬이 나오면 교체 대상'},
};
DATA.TIER_ORDER = ['U','S','A','B','C'];
DATA.tierOf = function(skOrId){
  const sk = (typeof skOrId === 'string')? DATA.SKILLS[skOrId] : skOrId;
  return DATA.TIERS[(sk && sk.tier) || 'C'] || DATA.TIERS.C;
};

/* 스킬: st=계수 스탯, pwr=위력(%), cd=쿨타임(턴), first=턴 미소모(선제), tier=등급
   등급 기준 — 기준 영웅(주스탯 45·최대HP 650·15층)에서 evalSkill(턴당 기대 점수) +
   고유 효과(처형·석화·관통·흡혈·방벽 등)의 전투 영향력으로 매겼다.
   v5.17 전수 리밸런스 — 15층 기준 점수 구간이 등급과 그대로 맞는다:
   C 18~23 < B 25~34 < A 35~47 < S 48~63 < U 64~70 (C<B<A<S<U 완전 분리). */
DATA.SKILLS = {
  /* ── 전사 ── */
  smash:   {nm:'강타', el:'physical', st:'str', pwr:165, cd:1, tier:'B'},
  combo:   {nm:'연속 베기', el:'physical', st:'str', pwr:82, cd:0, hits:2, tier:'S'},
  bash:    {nm:'방패 밀치기', el:'physical', st:'str', pwr:135, cd:2, fx:{barrier:1}, tier:'A'},
  vampcut: {nm:'흡혈 베기', el:'physical', st:'str', pwr:120, cd:2, fx:{lifesteal:.4}, tier:'C'},
  frenzy:  {nm:'광폭 참격', el:'physical', st:'str', pwr:240, cd:3, tier:'C'},
  /* ── 마법사 ── */
  fireball:{nm:'화염구', el:'magic', st:'int', pwr:175, cd:1, tier:'B'},
  bolt:    {nm:'연쇄 번개', el:'magic', st:'int', pwr:98, cd:1, hits:2, tier:'A'},
  frost:   {nm:'빙결의 손길', el:'magic', st:'int', pwr:125, cd:2, fx:{stun:.6}, tier:'B'},
  arcane:  {nm:'마력 폭주', el:'magic', st:'int', pwr:0, cd:3, fx:{buffAtk:.5, buffTurns:3, shieldPct:.2}, tier:'A'},
  drain:   {nm:'영혼 흡수', el:'magic', st:'int', pwr:130, cd:2, fx:{lifesteal:.5}, tier:'B'},
  /* ── 성직자 ── */
  smite:   {nm:'신성 타격', el:'holy', st:'fai', pwr:155, cd:1, tier:'B'},
  healLight:{nm:'치유의 빛', el:'holy', st:'fai', pwr:0, cd:3, fx:{healPct:.30}, tier:'S'},
  blessWall:{nm:'축복의 방벽', el:'holy', st:'fai', pwr:0, cd:3, fx:{barrier:1, shieldPct:.05}, tier:'C'},
  judgment:{nm:'심판의 빛', el:'holy', st:'fai', pwr:210, cd:3, tier:'C'},
  purify:  {nm:'정화의 성광', el:'holy', st:'fai', pwr:105, cd:2, fx:{healPct:.14}, tier:'A'},
  /* ── 사냥꾼 ── */
  venom:   {nm:'독침', el:'poison', st:'dex', pwr:88, cd:1, fx:{poison:3}, tier:'S'},
  vitals:  {nm:'급소 찌르기', el:'pierce', st:'dex', pwr:160, cd:2, fx:{pierce:true}, tier:'C'},
  bleedcut:{nm:'출혈 난도질', el:'physical', st:'dex', pwr:68, cd:1, hits:2, fx:{bleed:2}, tier:'S'},
  shadow:  {nm:'그림자 회피', el:'physical', st:'dex', pwr:0, cd:3, fx:{evade:.45, buffTurns:2, shieldPct:.12}, tier:'B'},
  volley:  {nm:'연발 사격', el:'pierce', st:'dex', pwr:72, cd:1, hits:3, tier:'A'},
  /* ── 드라군 ── */
  lance:   {nm:'용창 찌르기', el:'pierce', st:'str', pwr:175, cd:1, fx:{pierce:true}, tier:'A'},
  scales:  {nm:'비늘 반사', el:'physical', st:'str', pwr:0, cd:3, fx:{reflect:.45, buffTurns:2, shieldPct:.18}, tier:'A'},
  ironwall:{nm:'철벽 수호', el:'physical', st:'str', pwr:65, cd:3, fx:{barrier:1, shieldPct:.2}, tier:'S'},
  dragonwrath:{nm:'용의 분노', el:'physical', st:'str', pwr:380, cd:2, fx:{lifesteal:.4}, tier:'U'},
  bloodarmor:{nm:'피의 갑주', el:'physical', st:'str', pwr:105, cd:2, fx:{healPct:.13}, tier:'A'},
  /* ── 성녀 ── */
  sanctuary:{nm:'성역 전개', el:'holy', st:'fai', pwr:0, cd:3, fx:{barrier:2}, tier:'B'},
  holyHeal:{nm:'신성한 치유', el:'holy', st:'fai', pwr:0, cd:3, fx:{healPct:.35}, tier:'S'},
  radiance:{nm:'빛의 심판', el:'holy', st:'fai', pwr:195, cd:2, tier:'B'},
  grace:   {nm:'축복의 가호', el:'holy', st:'fai', pwr:0, cd:3, fx:{shieldPct:.25, buffAtk:.2, buffTurns:2}, tier:'A'},
  gracespear:{nm:'은총의 창', el:'holy', st:'fai', pwr:150, cd:1, fx:{lifesteal:.3}, tier:'A'},
  /* ── 보상 풀 ── */
  crush:   {nm:'분쇄 강타', el:'physical', st:'str', pwr:190, cd:2, fx:{defDown:.25, atkDown:.15, buffTurns:3}, tier:'B'},
  harvest: {nm:'피의 수확', el:'physical', st:'str', pwr:150, cd:2, fx:{lifesteal:.6}, tier:'B'},
  plague:  {nm:'역병 안개', el:'poison', st:'int', pwr:110, cd:2, fx:{poison:4}, tier:'S'},
  ruin:    {nm:'파멸의 일격', el:'physical', st:'str', pwr:530, cd:3, fx:{pierce:true, execute:true}, tier:'U'},
  renewal: {nm:'재생의 가호', el:'holy', st:'fai', pwr:0, cd:3, fx:{healPct:.25, shieldPct:.15}, tier:'S'},
  slaughter:{nm:'학살', el:'physical', st:'str', pwr:115, cd:2, hits:4, fx:{bleed:1}, tier:'U'},
  holyburst:{nm:'성스러운 폭발', el:'holy', st:'fai', pwr:340, cd:2, fx:{pierce:true, healPct:.08}, tier:'U'},
  shadowstrike:{nm:'그림자 일격', el:'pierce', st:'dex', pwr:190, cd:2, fx:{critAdd:.3, track:true}, tier:'A'},
  ward:    {nm:'수호의 방벽', el:'holy', st:'fai', pwr:70, cd:3, fx:{barrier:1, shieldPct:.12}, tier:'A'},
  bloodfang:{nm:'혈아', el:'physical', st:'str', pwr:170, cd:2, fx:{lifesteal:.45, bleed:2}, tier:'S'},
  arcaneNova:{nm:'비전 폭발', el:'magic', st:'int', pwr:205, cd:2, tier:'B'},
  frostNova:{nm:'서리 폭풍', el:'magic', st:'int', pwr:125, cd:2, hits:2, fx:{stun:.25}, tier:'A'},
  reflectPlate:{nm:'역반사 갑주', el:'physical', st:'str', pwr:0, cd:3, fx:{reflect:.8, buffTurns:2}, tier:'C'},
  execution:{nm:'처형', el:'physical', st:'str', pwr:390, cd:2, fx:{execute:true, pierce:true}, tier:'U'},
  huntmark:{nm:'사냥 표식', el:'pierce', st:'dex', pwr:110, cd:2, fx:{track:true, critAdd:.25, buffTurns:3}, tier:'C'},
  venombite:{nm:'맹독의 송곳니', el:'poison', st:'dex', pwr:135, cd:2, fx:{poison:3, lifesteal:.4}, tier:'S'},
  stonegaze:{nm:'석화의 시선', el:'magic', st:'int', pwr:200, cd:1, fx:{petrify:2, stun:.35}, tier:'U'},
  /* ── v5.16 신규 직업 4종 전용 스킬 12종 ── */
  /* 암살자 — 기량·치명타·회피·관통·처형 */
  silentstrike:{nm:'무음 참격', el:'pierce', st:'dex', pwr:175, cd:1, fx:{track:true, critAdd:.15, buffTurns:2}, tier:'A'},
  thousandcuts:{nm:'천겹 베기', el:'physical', st:'dex', pwr:58, cd:2, hits:5, fx:{bleed:2}, tier:'S'},
  assassinate: {nm:'암살', el:'pierce', st:'dex', pwr:285, cd:2, fx:{execute:true, pierce:true, lifesteal:.25, track:true}, tier:'U'},
  /* 네크로맨서 — 지능·중독·흡혈·보호막 */
  soulharvest: {nm:'영혼 수확', el:'magic', st:'int', pwr:150, cd:2, fx:{lifesteal:.35, poison:2}, tier:'A'},
  boneward:    {nm:'뼈 갑옷', el:'physical', st:'int', pwr:70, cd:3, fx:{barrier:1, shieldPct:.18}, tier:'A'},
  cursewail:   {nm:'저주의 곡', el:'poison', st:'int', pwr:112, cd:2, fx:{poison:3, petrify:1}, tier:'S'},
  /* 뱀파이어 — 극한 흡혈·출혈·높은 체력 */
  bloodlance:  {nm:'혈창', el:'physical', st:'str', pwr:150, cd:2, fx:{lifesteal:.45, bleed:2}, tier:'A'},
  crimsonfeast:{nm:'피의 향연', el:'physical', st:'str', pwr:110, cd:3, fx:{lifesteal:.4, healPct:.17, buffAtk:.3, buffTurns:3}, tier:'S'},
  crimsonmoon: {nm:'핏빛 월광', el:'physical', st:'str', pwr:265, cd:3, fx:{lifesteal:.5, bleed:3}, tier:'U'},
  /* 발키리 — 근력·신앙 하이브리드·다중 방벽·신성 강타 */
  valkshield:  {nm:'천상의 방패', el:'holy', st:'fai', pwr:0, cd:3, fx:{barrier:2, reflect:.35, buffTurns:2, shieldPct:.15}, tier:'S'},
  heavenspear: {nm:'천상의 창', el:'holy', st:'fai', pwr:180, cd:1, fx:{pierce:true, lifesteal:.2}, tier:'A'},
  ragnarok:    {nm:'신들의 황혼', el:'holy', st:'fai', pwr:400, cd:2, fx:{pierce:true, buffAtk:.25, buffTurns:3}, tier:'U'},
};

for(const _k in DATA.SKILLS) DATA.SKILLS[_k].id = _k;

DATA.REWARD_SKILLS = ['crush','harvest','plague','ruin','renewal','slaughter','holyburst','shadowstrike','ward','bloodfang','arcaneNova','frostNova','reflectPlate','execution','huntmark','venombite','stonegaze'];

DATA.skillDesc = function(id, lv){
  const sk = DATA.SKILLS[id]; if(!sk) return '';
  const m = 1 + 0.25*((lv||1)-1);
  const P = [];
  if(sk.pwr>0) P.push((sk.hits>1? sk.hits+'연타 ':'')+'위력 '+Math.round(sk.pwr*m)+'%('+DATA.STATS[sk.st].nm+')');
  if(sk.first) P.push('턴 미소모');
  /* v5.18 — 레벨 스케일(보호막·반사·회피·공세·방벽·회복)은 game.js skillFxAt()과 같은 규칙을 쓴다 */
  const f = (typeof skillFxAt === 'function') ? skillFxAt(sk, lv||1) : (sk.fx||{});
  if(f.pierce) P.push('관통');
  if(f.track) P.push('추적');
  if(f.lifesteal) P.push('흡혈 '+Math.round(f.lifesteal*100)+'%');
  if(f.healPct) P.push('HP '+Math.round(f.healPct*100)+'% 회복');
  if(f.shieldPct) P.push('보호막 '+Math.round(f.shieldPct*100)+'%');
  if(f.barrier) P.push('방벽 +'+f.barrier);
  if(f.poison) P.push('중독 '+f.poison+'중첩');
  if(f.bleed) P.push('출혈 '+f.bleed+'중첩');
  if(f.petrify) P.push('석화 '+f.petrify);
  if(f.stun) P.push('기절 '+Math.round(f.stun*100)+'%');
  if(f.buffAtk) P.push('공격 +'+Math.round(f.buffAtk*100)+'%('+(f.buffTurns||3)+'턴)');
  if(f.reflect) P.push('반사 +'+Math.round(f.reflect*100)+'%('+(f.buffTurns||2)+'턴)');
  if(f.evade) P.push('회피 +'+Math.round(f.evade*100)+'%('+(f.buffTurns||2)+'턴)');
  if(f.critAdd) P.push('치명타 +'+Math.round(f.critAdd*100)+'%');
  if(f.defDown) P.push('적 방어 −'+Math.round(f.defDown*100)+'%');
  if(f.atkDown) P.push('적 약화 −'+Math.round(f.atkDown*100)+'%('+(f.buffTurns||3)+'턴)');
  if(f.execute) P.push('잃은 HP 비례 추가');
  return P.join(' · ') || '효과 없음';
};
DATA.skillPow = function(sk, lv){ return Math.round((sk.pwr||0) * (1 + 0.25*((lv||1)-1))); };

/* 직업 */
DATA.JOBS = [
  /* v5.16 생존력 상향 — 전사·마법사·성직자·사냥꾼·성녀 HP/DEF/성장 보정 (드라군 210/11 유지) */
  {id:'warrior', nm:'전사', tag:'강철의 선봉', col:'#e04848', cost:0,
   desc:'높은 체력과 근력. 방벽으로 버티며 정면 돌파한다.',
   hp:185, def:9, st:{str:12, dex:6, int:2, fai:3}, gr:{hp:27, def:1.25, str:2.4, dex:0.9, int:0.2, fai:0.5},
   skills:['smash','combo','bash','vampcut','frenzy'], art:'h_warrior'},
  {id:'mage', nm:'마법사', tag:'재의 주술사', col:'#a892ff', cost:0,
   desc:'압도적 지능 화력, 얇은 몸. 쿨타임 짧은 폭딜형.',
   hp:145, def:5, st:{str:4, dex:6, int:14, fai:5}, gr:{hp:20, def:0.85, str:0.4, dex:1.0, int:2.7, fai:0.6},
   skills:['fireball','bolt','frost','arcane','drain'], art:'h_mage'},
  {id:'priest', nm:'성직자', tag:'빛의 사제', col:'#f0c250', cost:0,
   desc:'신앙 기반 신성 힐과 방벽으로 오래 버티는 생존형.',
   hp:165, def:7, st:{str:6, dex:5, int:6, fai:13}, gr:{hp:23, def:1.05, str:0.8, dex:0.7, int:0.8, fai:2.5},
   skills:['smite','healLight','blessWall','judgment','purify'], art:'h_priest'},
  {id:'hunter', nm:'사냥꾼', tag:'그림자 추적자', col:'#7fd85a', cost:0,
   desc:'독·출혈·관통으로 갉아먹고 회피로 흘려보낸다.',
   hp:158, def:6, st:{str:7, dex:13, int:4, fai:4}, gr:{hp:22, def:1.0, str:1.0, dex:2.5, int:0.4, fai:0.5},
   skills:['venom','vitals','bleedcut','shadow','volley'], art:'h_hunter'},
  {id:'dragoon', nm:'드라군', tag:'용혈의 수호자', col:'#58c7e0', cost:200,
   desc:'반사와 방벽, 압도적 체력. 맞을수록 강해진다.',
   hp:210, def:11, st:{str:13, dex:7, int:3, fai:5}, gr:{hp:30, def:1.4, str:2.3, dex:1.0, int:0.3, fai:0.8},
   skills:['lance','scales','ironwall','dragonwrath','bloodarmor'], art:'h_dragoon'},
  {id:'saintess', nm:'성녀', tag:'성역의 성녀', col:'#ffd98a', cost:300,
   desc:'다중 방벽과 강력한 신성 치유로 죽지 않는다.',
   hp:176, def:8, st:{str:6, dex:6, int:6, fai:14}, gr:{hp:25, def:1.2, str:0.7, dex:0.9, int:0.8, fai:2.6},
   skills:['sanctuary','holyHeal','radiance','grace','gracespear'], art:'h_saintess'},
  /* ── v5.16 신규 직업 4종 ── */
  {id:'assassin', nm:'암살자', tag:'침묵의 처형자', col:'#b07df0', cost:250,
   desc:'기량·치명타·회피·관통·처형에 특화된 극딜러. 약한 목을 한 번에 노린다.',
   hp:162, def:6, st:{str:8, dex:15, int:4, fai:4}, gr:{hp:22, def:1.0, str:1.2, dex:2.8, int:0.4, fai:0.5},
   trait:{k:'ambush', nm:'그림자 보법', desc:'치명타 +12% · 회피 +6%'},
   skills:['silentstrike','vitals','thousandcuts','shadow','assassinate'], art:'h_assassin'},
  {id:'necromancer', nm:'네크로맨서', tag:'망자의 주인', col:'#7fd85a', cost:300,
   desc:'지능·중독·흡혈·보호막에 특화. 망자의 주인이라 적의 단말마조차 침묵한다.',
   hp:155, def:6, st:{str:4, dex:6, int:15, fai:8}, gr:{hp:21, def:0.95, str:0.4, dex:0.8, int:2.7, fai:1.2},
   trait:{k:'deathlord', nm:'망자의 주인', desc:'적의 단말마(자폭) 완전 무시'},
   skills:['soulharvest','drain','plague','boneward','cursewail'], art:'h_necromancer'},
  {id:'vampire', nm:'뱀파이어', tag:'피의 군주', col:'#e04848', cost:350,
   desc:'극한의 흡혈과 출혈, 높은 체력. 피를 빨아들이며 버틴다.',
   hp:195, def:8, st:{str:13, dex:8, int:7, fai:5}, gr:{hp:28, def:1.15, str:2.4, dex:1.2, int:1.0, fai:0.6},
   trait:{k:'bloodthirst', nm:'피의 갈증', desc:'흡혈 +10%'},
   skills:['vampcut','bloodlance','crimsonfeast','bloodfang','crimsonmoon'], art:'h_vampire'},
  {id:'valkyrie', nm:'발키리', tag:'천상의 방패', col:'#ffd98a', cost:400,
   desc:'근력·신앙 하이브리드. 다중 방벽으로 단말마를 막고 신성 강타로 내려친다.',
   hp:192, def:10, st:{str:11, dex:7, int:5, fai:12}, gr:{hp:27, def:1.3, str:2.0, dex:1.0, int:0.6, fai:2.2},
   trait:{k:'aegis', nm:'천상의 방패', desc:'전투 시작 시 방벽 +2 (단말마 카운터)'},
   skills:['smite','valkshield','heavenspear','ward','ragnarok'], art:'h_valkyrie'},
];
DATA.JOB_MAP = Object.fromEntries(DATA.JOBS.map(j=>[j.id,j]));

/* 방 태그 — 실제 규칙을 바꾼다 */
DATA.TAGS = {
  maul:    {nm:'마물', col:'#ff8a8a', desc:'마물과 싸운다'},
  dark:    {nm:'어둠', col:'#b79cff', desc:'적의 이름과 HP를 알 수 없다'},
  flood:   {nm:'수몰', col:'#58c7e0', desc:'스킬 쿨타임이 1~2 늘어난 채 시작'},
  seal:    {nm:'봉인', col:'#c9a6ff', desc:'스킬 1칸이 봉인되어 쓸 수 없다'},
  flame:   {nm:'화염', col:'#ff9a4d', desc:'매 턴 화상 피해 (최대 HP 4%)'},
  torch:   {nm:'횃불', col:'#f0c250', desc:'밝다 — 명중 +15%, 치명타 +10%'},
  ward:    {nm:'결계', col:'#7fb7ff', desc:'적이 방벽을 1~2개 두르고 시작한다'},
  tail:    {nm:'순풍', col:'#8fe0c4', desc:'스킬 쿨타임이 1 줄어든 채 시작한다'},
  trace:   {nm:'흔적', col:'#e6cf8f', desc:'전리품 확률 +25%, 영혼석 +35%'},
  secret:  {nm:'비밀통로', col:'#ffd166', desc:'밟으면 2~3층을 건너뛰거나 숨은 보물방을 찾는다'},
  tomb:    {nm:'묘굴', col:'#c9a6ff', desc:'정예 마물 · 드롭·영혼석 상승'},
  calamity:{nm:'재앙', col:'#ff5b5b', desc:'강적 출현 · 전설 장비 확정'},
  corpse:  {nm:'시체', col:'#58c7e0', desc:'떠돌이 시체 — 유품 회수 또는 결투'},
  bonfire: {nm:'화톳불', col:'#f0c250', desc:'휴식 — HP 회복 또는 스킬 강화'},
  rest:    {nm:'휴식', col:'#c9c0d6', desc:'보스 앞 휴식 — HP 회복'},
  treasure:{nm:'보물', col:'#f0c250', desc:'장비와 영혼석을 얻는다'},
  altar:   {nm:'제단', col:'#c9a6ff', desc:'축복 또는 저주를 받는 2택'},
  dice:    {nm:'도박', col:'#ff9a5a', desc:'주사위 운을 시험한다 — 대박 아니면 함정'},
  boss:    {nm:'보스', col:'#ff5b5b', desc:'층계의 주인과 결전'},
};
/* v5-10 — 베리드본즈2식 '보상 방' 배지: 일반 마물 방에 붙어 클리어 시 해당 보상을 확정 지급한다 */
DATA.ROOM_REWARDS = {
  gear:     {nm:'장비', col:'#ffd166', ico:'⚔', desc:'클리어 시 장비 확정 드롭'},
  skill:    {nm:'스킬', col:'#8fd3ff', ico:'📜', desc:'클리어 시 스킬 선택 확정'},
  rune:     {nm:'룬',   col:'#c79bff', ico:'✦', desc:'클리어 시 룬 확정 획득'},
  contract: {nm:'계약', col:'#ff9a5a', ico:'◈', desc:'클리어 시 계약 확정 획득'},
};

/* 마물 (floor 1 기준 스탯, w=출현 가중치) */
DATA.MONSTERS = [
  {id:'skeleton', nm:'해골 병사', art:'skeleton', hp:44, atk:9, def:0, evade:0, w:5, min:1, agony:.28,
   moves:[{nm:'녹슨 검', pwr:100},{nm:'뼈 부수기', pwr:130}]},
  {id:'ghoul', nm:'굶주린 구울', art:'ghoul', hp:54, atk:10, def:0, evade:0, w:4, min:1, agony:0,
   moves:[{nm:'할퀴기', pwr:100, fx:{bleed:2}},{nm:'물어뜯기', pwr:120, fx:{lifesteal:.3}}]},
  {id:'bat', nm:'흡혈 박쥐', art:'bat', hp:32, atk:8, def:0, evade:18, w:3, min:1, agony:0,
   moves:[{nm:'핏빛 흡혈', pwr:90, fx:{lifesteal:.5}},{nm:'맹돌진', pwr:115}]},
  {id:'spider', nm:'동굴 독거미', art:'spider', hp:40, atk:9, def:0, evade:8, w:3, min:2, agony:0,
   moves:[{nm:'독니', pwr:85, fx:{poison:2}},{nm:'거미줄', pwr:65, fx:{stun:.25}}]},
  {id:'wraith', nm:'그림자 망령', art:'wraith', hp:48, atk:12, def:0, evade:12, w:3, min:3, agony:0,
   moves:[{nm:'원한의 손길', pwr:110},{nm:'절규', pwr:75, fx:{stun:.3, petrify:1}}]},
  {id:'armor', nm:'저주받은 갑옷', art:'armor', hp:78, atk:11, def:25, evade:0, w:3, min:4, agony:0,
   moves:[{nm:'갑주 파쇄', pwr:115},{nm:'저주받은 검', pwr:100, fx:{bleed:2}}]},
  {id:'lich', nm:'뼈 마법사', art:'lich', hp:52, atk:13, def:5, evade:0, w:3, min:5, agony:.22,
   moves:[{nm:'뼈 창', pwr:120},{nm:'쇠약의 저주', pwr:80, fx:{atkDown:.25, buffTurns:2}}]},
  {id:'hound', nm:'탑의 사냥개', art:'hound', hp:60, atk:12, def:8, evade:5, w:3, min:6, agony:.2,
   moves:[{nm:'물어뜯기', pwr:105, fx:{bleed:3}},{nm:'연속 할퀴기', pwr:70, hits:2}]},
  {id:'plague', nm:'역병 시종', art:'ghoul', tint:'#7fd85a', hp:66, atk:13, def:10, evade:0, w:3, min:8, agony:.3,
   moves:[{nm:'역병 손톱', pwr:95, fx:{poison:4}},{nm:'오염 폭발', pwr:135}]},
  {id:'deathknight', nm:'죽음의 기사', art:'armor', tint:'#e04848', hp:95, atk:15, def:30, evade:0, w:2, min:10, agony:.3,
   moves:[{nm:'죽음의 베기', pwr:125, fx:{bleed:3}},{nm:'공포의 일격', pwr:110, fx:{stun:.35}}]},
];

DATA.BOSSES = [
  {at:10, id:'overlord', nm:'고대의 패왕', title:'제10층의 지배자', art:'king', hp:986, atk:58, def:38, agony:.35,
   moves:[{nm:'왕의 참격', pwr:115},{nm:'멸왕일격', pwr:215},{nm:'패왕의 위엄', pwr:0, fx:{buffAtk:.3, healPct:.06}, buffTurns:3}]},
  {at:20, id:'archduke', nm:'심연의 대공', title:'제20층의 지배자', art:'duke', hp:3540, atk:207, def:44, agony:.35, reflect:.15,
   moves:[{nm:'심연의 손톱', pwr:110, fx:{poison:3}},{nm:'대공의 단죄', pwr:205},{nm:'어둠의 장막', pwr:95, fx:{stun:.3}}]},
  {at:30, id:'paladin', nm:'몰락한 성기사왕', title:'제30층의 지배자', art:'paladin', hp:12600, atk:686, def:51, agony:.4, barrier:1,
   moves:[{nm:'부서진 성검', pwr:120},{nm:'타락한 심판', pwr:220, fx:{healPct:.05}},{nm:'성역 파괴', pwr:160, fx:{defDown:.3}, buffTurns:2}]},
  {at:40, id:'lordwraith', nm:'탑의 망령 군주', title:'제40층의 지배자', art:'king_t', hp:23200, atk:1357, def:57, agony:.45, evade:15,
   moves:[{nm:'망령의 수확', pwr:115, fx:{lifesteal:.35}},{nm:'왕령 폭발', pwr:230},{nm:'저주의 속삭임', pwr:100, fx:{petrify:2}}]},
  {at:50, id:'primordial', nm:'시초의 망자', title:'제50층의 지배자', art:'eldritch', hp:50900, atk:2970, def:63, agony:.5, reflect:.2,
   moves:[{nm:'시초의 촉수', pwr:65, hits:2},{nm:'공허의 외침', pwr:235, fx:{stun:.35}},{nm:'망자의 재생', pwr:80, fx:{healPct:.08}}]},
  {at:60, id:'plaguelord', nm:'역병의 군주', title:'제60층의 지배자', art:'ghoul', tint:'#7fd85a', hp:106000, atk:6188, def:69, agony:.5,
   moves:[{nm:'역병 폭발', pwr:60, hits:2},{nm:'부패의 장막', pwr:230, fx:{poison:5}},{nm:'전염의 손길', pwr:150, fx:{healPct:.06}}]},
  {at:70, id:'frostruler', nm:'서리 군주', title:'제70층의 지배자', art:'paladin', tint:'#58c7e0', hp:214800, atk:12543, def:75, agony:.5, barrier:1,
   moves:[{nm:'서리 검', pwr:65, hits:2},{nm:'절대 영도', pwr:240, fx:{stun:.35}},{nm:'빙갑 강림', pwr:100, fx:{barrier:1, healPct:.05}}]},
  {at:80, id:'frostarch', nm:'서리 대군주', title:'제80층의 지배자', art:'king_t', tint:'#58c7e0', hp:428900, atk:25042, def:82, agony:.55, reflect:.15,
   moves:[{nm:'빙결의 왕검', pwr:65, hits:2},{nm:'서리 왕좌의 심판', pwr:250, fx:{bleed:4}},{nm:'한기의 손길', pwr:140, fx:{petrify:2}}]},
  {at:90, id:'gatekeeper', nm:'심연의 문지기', title:'제90층의 지배자', art:'eldritch', tint:'#8a6cff', hp:849700, atk:49605, def:88, agony:.55, reflect:.2,
   moves:[{nm:'심연의 촉수', pwr:65, hits:2},{nm:'문을 여는 외침', pwr:250, fx:{stun:.3}},{nm:'어둠의 재생', pwr:90, fx:{healPct:.06}}]},
  {at:100, id:'towerlord', nm:'탑의 주인', title:'제100층의 주인', art:'towerlord', hp:1676600, atk:97885, def:94, agony:.6, barrier:2, reflect:.25, evade:10,
   moves:[{nm:'탑의 심판', pwr:65, hits:2},{nm:'종말의 일격', pwr:260},{nm:'죽은 자들의 군무', pwr:150, fx:{poison:5, bleed:5}},{nm:'영겁의 방벽', pwr:90, fx:{barrier:1, healPct:.05}}]},
];

DATA.ELITE_PREFIX = ['흉포한','갑옷 입은','썩어빠진','광기의','피에 젖은','고대의'];
DATA.ELITE_TRAITS = [
  {k:'agony', nm:'단말마'},
  {k:'reflect', nm:'반사', v:.2},
  {k:'barrier', nm:'방벽', v:1},
  {k:'evade', nm:'회피', v:15},
  {k:'regen', nm:'재생', v:.04},
  {k:'tough', nm:'강인', v:.15},
];

/* 아이템 등급 — 스킬 등급과 같은 색·별·용어의 5단계 (전설 위에 고유!)
   일반 ★ → 희귀 ★★ → 영웅 ★★★ → 전설 ★★★★ → 고유 ★★★★★ */
DATA.RARITY = [
  {nm:'일반', col:'#9aa0a6', mult:1.0, souls:10, pfx:'', stars:1, star:'★☆☆☆☆'},
  {nm:'희귀', col:'#4da6ff', mult:1.45, souls:25, pfx:'단단한 ', stars:2, star:'★★☆☆☆'},
  {nm:'영웅', col:'#b66dff', mult:2.1, souls:55, pfx:'영웅의 ', stars:3, star:'★★★☆☆'},
  {nm:'전설', col:'#ffca42', mult:3.1, souls:120, pfx:'전설의 ', stars:4, star:'★★★★☆'},
  {nm:'고유', col:'#ff4d6d', col2:'#ffd166', mult:4.35, souls:260, pfx:'', stars:5, star:'★★★★★', unique:true},
];
/* 고유 장비 전용 이름 프리셋 (전설 위 최상위 등급) */
DATA.UNIQUE_ITEMS = {
  weapon: ['심연의 파멸 대검', '불멸자의 절단검', '왕좌의 파쇄봉', '탑 주인의 피갈퀴', '성혈의 대낫', '원초의 창'],
  armor:  ['불멸자의 혈갑', '왕좌의 수호판금', '심연의 비늘갑주', '탑 주인의 성흔갑옷', '원초의 살갗'],
  acc:    ['왕좌의 성배', '심연의 심장', '탑 주인의 인장', '불멸자의 성유물', '원초의 눈동자'],
  helm:   ['불멸자의 투구', '왕좌의 면류관', '심연의 가면', '탑 주인의 관'],
  gloves: ['불멸자의 건틀릿', '왕좌의 수호장갑', '심연의 손아귀', '탑 주인의 철완'],
};
DATA.ITEM_BASES = {
  weapon:['녹슨 대검','해골 절단기','피의 도끼','망령의 창','서리 검','단두대 칼날','고대의 대검','성스러운 철퇴','저주받은 낫','용의 창','심연의 마검','탑의 파쇄봉','뼈 갈퀴','이빨 단검','수호자의 검'],
  armor:['누더기 갑주','사슬 조끼','해골 흉갑','피 묻은 판금','망령의 로브','고대 기사단 갑옷','성스러운 예복','흑요석 갑주','가시 갑옷','뼈 비늘 갑옷','저주받은 판금','수도사의 로브'],
  acc:['뼈 목걸이','피의 반지','낡은 부적','망자의 인장','심연의 성배','탑의 열쇠','성인의 유골','저주받은 왕관','수호 부적','행운의 뼈조각','고대의 반지','핏빛 성배'],
  helm:['녹슨 투구','해골 관','피 묻은 면류관','망령의 두건','철제 투구','기사의 대갈빗','사슬 코이프','성인의 후광','흑요석 왕관','가시 왕관','뼈 가면','수도자의 두건'],
  gloves:['누더기 장갑','가죽 건틀릿','해골 손아귀','피 묻은 철갑','망령의 손길','사슬 장갑','성기사의 건틀릿','흑요석 팔보호구','가시 장갑','뼈 손톱','저주받은 철완','수도자의 매듭'],
};
DATA.SLOT_NM = {weapon:'무기', helm:'투구', armor:'방어구', gloves:'장갑', acc:'장신구'};
DATA.SLOT_ORDER = ['weapon','helm','armor','gloves','acc'];
DATA.UNIQUES = [
  {k:'limitBreak', nm:'한계돌파', w:3, minRar:2, desc:'피해·체력 상한 개방 — 9,999 → 99,999 → 999,999 → 9,999,999'}, 
  {k:'lifesteal', nm:'흡혈+', w:6, desc:v=>'가한 피해의 '+v+'%만큼 HP 회복'},
  {k:'reflect', nm:'반사+', w:5, desc:v=>'받은 피해의 '+v+'%를 적에게 반사'},
  {k:'barrier', nm:'방벽+1', w:6, desc:v=>'전투 시작 시 방벽 +'+v},
  {k:'pierce', nm:'관통', w:5, desc:'공격이 적의 방벽·보호막·방어 50% 무시'},
  {k:'ignoreAgony', nm:'단말마 무시', w:4, desc:'적의 단말마(자폭)를 완전히 무시'},
  {k:'firstStrike', nm:'선제', w:3, desc:'전투 시작 시 주력기 1회 선제 발동'},
  {k:'unyielding', nm:'불굴', w:4, desc:'전투당 1회, 치명상을 HP 1로 버틴다'},
  /* ── 원작 감성 룰 파괴 패시브 (주황 글자 고유 효과) ── */
  {k:'dragonFlame', nm:'용의 화염', w:3, desc:v=>'근력 스킬을 쓸 때마다 추가 고정 피해 +근력의 '+v+'%(방어 무시)'},
  {k:'unholyBlood', nm:'부정한 피', w:3, desc:'중독 피해를 받는 대신 그만큼 HP를 회복한다'},
  {k:'adversity', nm:'역경', w:3, desc:'HP가 낮을수록 쿨타임이 빨리 돈다 — 50% 이하 매 턴 −1 · 25% 이하 −2'},
  {k:'eyeForEye', nm:'눈에는 눈', w:3, desc:v=>'피격 시 '+v+'% 확률로 주력 스탯으로 반격한다'},
  {k:'berserk', nm:'광전사', w:2, desc:'주는 피해 ×2 · 받는 피해 ×2'},
  {k:'transcendentHeal', nm:'초월 치유', w:3, desc:'HP를 넘치게 회복하면 초과분이 보호막으로 전환된다'},
  {k:'undying', nm:'불사', w:2, desc:'전투당 1회, 치명상을 HP 1로 버틴 뒤 최대 HP 20%를 되찾는다'},
  /* ── 룰 파괴 옵션 (전설 S 일부 · 고유 U 전용) ── */
  {k:'eternalDark', nm:'영원의 어둠', w:4, minRar:2, rb:true, desc:'어둠 방 패널티 무시 · 다른 장비 고유 효과 2배 각인 · 주는 피해 +20%'},
  {k:'dreadnote', nm:'드레드노트', w:4, minRar:2, rb:true, desc:'모든 상태이상(중독·출혈·석화·기절) 면역 + 전투 시작 방벽 +1'},
  {k:'omnipotence', nm:'전능', w:3, minRar:2, rb:true, desc:'근력·기량·지능·신앙이 가장 높은 주스탯으로 통일된다'},
  {k:'comboStrike', nm:'연격', w:5, minRar:2, rb:true, desc:v=>'공격 스킬이 '+v+'% 확률로 한 번 더 발동한다'},
  {k:'condemn', nm:'단죄', w:5, minRar:2, rb:true, desc:'적의 방벽·보호막·회피를 무시하고 치명타 확률 +25%'},
  {k:'timeRift', nm:'시간의 균열', w:4, minRar:2, rb:true, desc:'모든 스킬 쿨다운 −1 (최소 0 — CD 0 폭주 가능)'},
  {k:'vampire', nm:'흡혈귀', w:5, minRar:2, rb:true, desc:v=>'가하는 피해의 '+v+'% 흡혈 (넘친 회복은 초월 치유와 시너지)'},
  {k:'immortal', nm:'불사신', w:3, minRar:2, rb:true, desc:'전투당 1회 치명상을 HP 1로 되살아나고 다음 턴 주는 피해 ×2'},
  /* ── 금기(Forbidden) — 초고유 4종: w:1 · minRar:3 · forbidden:true (전설·고유 장비에서만 아주 드물게) ── */
  {k:'trueEternalDark', nm:'진·영원의 어둠', w:1, minRar:3, rb:true, forbidden:true, desc:'전설·고유 장비를 장착하거나 분해하면 그 고유 능력을 영구히 흡수한다 (이번 등반 내내 중첩 · 최대 24종)'},
  {k:'oneShotAim', nm:'일격필살', w:1, minRar:3, rb:true, forbidden:true, desc:'모든 공격이 100% 치명타(×2.2) — 대가로 명중 −20% (단죄가 있으면 빗나감 무시)'},
  {k:'warpedTime', nm:'비틀린 시간', w:1, minRar:3, rb:true, forbidden:true, desc:'스킬 사용 후 25% 확률로 턴이 끝나지 않고 한 번 더 행동한다 (연속 최대 3회)'},
  {k:'reapersScythe', nm:'사신의 낫', w:1, minRar:3, rb:true, forbidden:true, desc:'공격 적중 시 15% 확률 — 일반·정예는 즉사, 보스·재앙은 최대 HP 12% 추가 피해(방어 무시 · 피해 상한 적용)'},
  /* ── 원작 베리드본즈 '전설의 무구' 12종 ── */
  {k:'kingsRoad', nm:'왕의 길', w:2, minRar:3, rb:true, desc:'모든 방의 효과 무효화 — 어둠·수몰·봉인·화염·결계의 페널티를 무시한다'},
  {k:'soulEater', nm:'혼을 먹는 자', w:2, minRar:3, rb:true, desc:'적을 죽일 때마다 HP를 전부 회복한다'},
  {k:'revelation', nm:'계시', w:2, minRar:3, rb:true, desc:'체력을 회복하면 회복한 만큼의 성스러운 피해를 적에게 입힌다(방어 무시)'},
  {k:'keepShield', nm:'보호막 유지', w:3, minRar:3, rb:true, desc:'전투가 끝나도 보호막이 유지되어 다음 전투로 이어진다'},
  {k:'tempest', nm:'폭풍우', w:2, minRar:3, rb:true, forbidden:true, desc:'적과 자신의 대기 시간이 항상 1이 된다 — 모든 스킬 쿨타임 최대 1턴'},
  {k:'godSpeed', nm:'신의 속도', w:3, minRar:3, rb:true, desc:'턴 종료 시 무작위 기술 하나의 대기 시간이 1 줄어든다'},
  {k:'majesty', nm:'위엄', w:3, minRar:3, rb:true, desc:'적에게 직접 가하는 피해와 받는 피해가 절반이 된다'},
  {k:'dragonGod', nm:'용신', w:2, minRar:3, rb:true, desc:'자신의 반사 수치에 비례해 가하는 피해가 증가한다 (+반사% × 1.2)'},
  {k:'stormSlash', nm:'폭풍', w:3, minRar:3, rb:true, desc:'적에게 피해를 입힐 때마다 적 방어 감소가 10%씩 누적된다 (최대 60%)'},
  {k:'poisonMaster', nm:'독의 달인', w:3, minRar:3, rb:true, desc:'적에게 주는 중독·출혈 지속 피해가 두 배가 된다'},
  {k:'vigorous', nm:'혈기왕성', w:2, minRar:3, rb:true, forbidden:true, desc:'HP가 35% 이하일 때 스킬을 쓰면 전투당 1회 HP를 완전히 회복한다'},
  {k:'tsunami', nm:'쓰나미', w:2, minRar:3, rb:true, desc:'쿨다운 3 이상인 스킬을 쓰면 방어 무시 추가 일격(공격력 150%)이 터진다'},
  /* ── v5-7 원작 베리드본즈 상징 패시브 12종 ── */
  {k:'hpBoost', nm:'HP 부스트', w:3, rb:true, desc:'모든 최대 HP +% 보너스가 2배가 되고 최대 HP 상한을 무시한다 (최대 10,000,000)'},
  {k:'vitality', nm:'생명력', w:3, rb:true, desc:'전투 시작 시 방벽을 1 소모해 최대 HP +25% (최대 8중첩 · 전투가 길어지면 초기화)'},
  {k:'overhealTrue', nm:'초월 치유(진)', w:2, rb:true, desc:'회복이 최대 HP를 넘어설 수 있다 — 최대 HP ×2.5까지 (9,999 상한 무시)'},
  {k:'obsession', nm:'집착심', w:2, rb:true, desc:'만전 HP일 때 치명상을 HP 1로 버틴다 (피해 ≤ (최대 HP + 보호막) × 2)'},
  {k:'mirror', nm:'거울', w:2, rb:true, desc:'적의 반사 피해를 되돌리고, 적에게 받은 직접 피해의 35%를 적에게 돌려준다'},
  {k:'spiritBody', nm:'영체(정신체)', w:2, rb:true, risky:true, desc:'최대 HP가 1이 된다 · 적의 관통을 완전히 무시 · 방벽 +1 · 시작 보호막 +25%'},
  {k:'holyRefuge', nm:'성스러운 가호', w:3, rb:true, desc:'HP가 최대 HP 이상일 때 받는 피해가 50% 줄어든다'},
  {k:'juggernaut', nm:'저거너트', w:2, rb:true, desc:'자기 턴에 받는 자해 · 반사 · 단말마 피해를 완전히 무시한다'},
  {k:'burstHeal', nm:'폭발적 치유', w:3, rb:true, desc:'회복 스킬이 치명타(×2)로 터질 수 있고 회복 상한을 넘길 수 있다'},
  {k:'bloodArmor', nm:'혈액 갑옷', w:3, rb:true, desc:'상태이상(중독·출혈·석화·기절·약화·봉인) 면역 · 대신 매번 최대 HP 3% 피해 · 최대 HP +10%'},
  {k:'bloodFlow', nm:'혈류', w:3, rb:true, desc:'HP를 잃을 때마다 영구히 스킬 위력 +5% 누적 (최대 25중첩 · +125%)'},
  {k:'bloodCurse', nm:'사혈의 저주', w:2, rb:true, risky:true, desc:'턴 종료마다 최대 HP 10% 사혈(비치명) · 대신 모든 스킬 쿨타임이 매 턴 추가 −1'},
];

/* ── v5-7 원작 Namuwiki '전설의 무구' 고유 이름 155종 (슬롯별) ──
   각 이름은 고유(★★★★★) 장비 생성 시 60% 확률로 등장하며, 이름마다 대표 패시브(k)가 붙는다. */
DATA.NAMED_UNIQUES = {
  weapon: [
    {nm:'그람', k:'dragonFlame'},
    {nm:'바람수리검', k:'firstStrike'},
    {nm:'오베론', k:'godSpeed'},
    {nm:'카두세우스', k:'holyRefuge'},
    {nm:'타이타닉', k:'hpBoost'},
    {nm:'이그드라실', k:'vitality'},
    {nm:'비토', k:'bloodFlow'},
    {nm:'네크로노미콘', k:'reapersScythe'},
    {nm:'폭풍의검', k:'stormSlash'},
    {nm:'킬러 퀸', k:'condemn'},
    {nm:'아누비스', k:'poisonMaster'},
    {nm:'바빌론', k:'eyeForEye'},
    {nm:'검호', k:'comboStrike'},
    {nm:'악마', k:'vigorous'},
    {nm:'오로치', k:'dragonGod'},
    {nm:'책사', k:'timeRift'},
    {nm:'묘비', k:'soulEater'},
    {nm:'비전', k:'timeRift'},
    {nm:'청부업자', k:'pierce'},
    {nm:'브루탈', k:'berserk'},
    {nm:'영혼', k:'undying'},
    {nm:'질풍신뢰', k:'godSpeed'},
    {nm:'거인의 망치', k:'juggernaut'},
    {nm:'흐룬팅', k:'dragonFlame'},
    {nm:'티아멧', k:'omnipotence'},
    {nm:'티폰', k:'dragonGod'},
    {nm:'카르키노스', k:'bloodArmor'},
    {nm:'라마슈트', k:'stormSlash'},
    {nm:'야차', k:'bloodFlow'},
    {nm:'글레이프니르', k:'pierce'},
    {nm:'다인슬라이프', k:'reapersScythe'},
    {nm:'바쥬라', k:'unyielding'},
    {nm:'신성한 권리', k:'holyRefuge'},
    {nm:'기린의 뿔', k:'burstHeal'},
    {nm:'기도', k:'revelation'},
    {nm:'분노', k:'tempest'},
    {nm:'광선총', k:'firstStrike'},
    {nm:'조류의 지팡이', k:'tsunami'},
    {nm:'후손', k:'hpBoost'},
    {nm:'눈보라', k:'stormSlash'},
    {nm:'내장', k:'unholyBlood'},
    {nm:'패왕의 검', k:'oneShotAim'},
    {nm:'폭풍', k:'stormSlash'},
    {nm:'우레', k:'dragonGod'},
    {nm:'사신의 낫', k:'reapersScythe'},
    {nm:'열화', k:'dragonFlame'},
    {nm:'맨 이터', k:'vampire'},
    {nm:'본 액스', k:'dragonFlame'},
    {nm:'트윈 대거', k:'comboStrike'},
    {nm:'주문', k:'timeRift'},
    {nm:'꿈먹음', k:'soulEater'},
    {nm:'카다스', k:'bloodCurse'},
    {nm:'평삽', k:'reflect'},
    {nm:'존재의 비밀', k:'omnipotence'},
  ],
  helm: [
    {nm:'왕관', k:'kingsRoad'},
    {nm:'거대한 투구', k:'omnipotence'},
    {nm:'여우가면', k:'mirror'},
    {nm:'귀면', k:'berserk'},
    {nm:'황금 왕관', k:'majesty'},
    {nm:'환영', k:'spiritBody'},
    {nm:'현자의 돌', k:'timeRift'},
    {nm:'광채', k:'holyRefuge'},
    {nm:'용의 눈', k:'dragonGod'},
    {nm:'노멘', k:'obsession'},
  ],
  armor: [
    {nm:'그리폰의 날개', k:'mirror'},
    {nm:'달인', k:'keepShield'},
    {nm:'드라큘라', k:'soulEater'},
    {nm:'미카엘', k:'revelation'},
    {nm:'대장군', k:'majesty'},
    {nm:'안개', k:'bloodArmor'},
    {nm:'지의 권위', k:'vitality'},
    {nm:'대사제', k:'burstHeal'},
    {nm:'플루토', k:'unholyBlood'},
    {nm:'늑대', k:'godSpeed'},
    {nm:'모리건', k:'majesty'},
    {nm:'요르문간드', k:'reflect'},
    {nm:'검은 갑주', k:'dreadnote'},
    {nm:'혜안', k:'condemn'},
    {nm:'베히모스 가죽', k:'hpBoost'},
    {nm:'석양', k:'revelation'},
    {nm:'패왕의 법의', k:'kingsRoad'},
    {nm:'망령', k:'undying'},
    {nm:'살아있는 갑옷', k:'juggernaut'},
    {nm:'아자젤', k:'burstHeal'},
    {nm:'황금', k:'holyRefuge'},
    {nm:'백골', k:'unyielding'},
    {nm:'불사신', k:'immortal'},
    {nm:'천계', k:'holyRefuge'},
    {nm:'용 비늘', k:'reflect'},
    {nm:'부도덕', k:'bloodCurse'},
    {nm:'네글리제', k:'godSpeed'},
    {nm:'무녀복', k:'keepShield'},
    {nm:'여신', k:'overhealTrue'},
    {nm:'방종', k:'berserk'},
    {nm:'태양신', k:'holyRefuge'},
    {nm:'대해', k:'bloodArmor'},
    {nm:'대리석', k:'unyielding'},
    {nm:'북방 전사', k:'berserk'},
    {nm:'얼음 덩어리', k:'hpBoost'},
    {nm:'오래된 갑옷', k:'vitality'},
    {nm:'피의 희생', k:'hpBoost'},
    {nm:'브리건딘', k:'reflect'},
    {nm:'스포일러', k:'dreadnote'},
    {nm:'의식용 옷', k:'bloodCurse'},
    {nm:'달맞이', k:'godSpeed'},
    {nm:'흙', k:'vitality'},
    {nm:'환희', k:'transcendentHeal'},
    {nm:'고혹', k:'obsession'},
    {nm:'늙은이', k:'adversity'},
  ],
  gloves: [
    {nm:'이지스', k:'barrier'},
    {nm:'마법사 방패', k:'reflect'},
    {nm:'그레이트 실드', k:'juggernaut'},
    {nm:'오니', k:'dragonFlame'},
    {nm:'고에몬', k:'comboStrike'},
    {nm:'미미르', k:'timeRift'},
    {nm:'헤르메스', k:'godSpeed'},
    {nm:'시스템코어', k:'timeRift'},
    {nm:'다면체', k:'mirror'},
    {nm:'검붉은 핏덩이', k:'bloodFlow'},
    {nm:'날카로운 물체', k:'pierce'},
  ],
  acc: [
    {nm:'트라페조헤드론', k:'trueEternalDark'},
    {nm:'세포', k:'omnipotence'},
    {nm:'성스러운 유산', k:'omnipotence'},
    {nm:'향수', k:'majesty'},
    {nm:'부', k:'limitBreak'},
    {nm:'투명망토', k:'spiritBody'},
    {nm:'학식', k:'timeRift'},
    {nm:'공물', k:'soulEater'},
    {nm:'자료', k:'timeRift'},
    {nm:'맹신', k:'revelation'},
    {nm:'기괴한 고깃덩이', k:'hpBoost'},
    {nm:'사랑의 선물', k:'burstHeal'},
    {nm:'수수께끼의 계란', k:'hpBoost'},
    {nm:'죽음을 먹는 것', k:'reapersScythe'},
    {nm:'퇴마초', k:'obsession'},
    {nm:'오물', k:'unholyBlood'},
    {nm:'게헨나', k:'berserk'},
    {nm:'절망', k:'mirror'},
    {nm:'심장', k:'bloodFlow'},
    {nm:'대식', k:'vampire'},
    {nm:'스타더스트', k:'stormSlash'},
    {nm:'탯줄', k:'vitality'},
    {nm:'버섯', k:'poisonMaster'},
    {nm:'밧줄', k:'unyielding'},
    {nm:'빗자루', k:'godSpeed'},
    {nm:'씨앗', k:'hpBoost'},
    {nm:'공허의 반지', k:'eternalDark'},
    {nm:'수수께끼의 보석', k:'overhealTrue'},
    {nm:'계약자', k:'bloodCurse'},
    {nm:'소혼석', k:'soulEater'},
    {nm:'하얀 비늘', k:'reflect'},
    {nm:'역병', k:'poisonMaster'},
    {nm:'광석', k:'juggernaut'},
    {nm:'부정한 돈', k:'adversity'},
    {nm:'검은 책', k:'dreadnote'},
  ]
};


/* 고유 효과 → 키워드 사전 키 */
DATA.UNIQ_KW = {
  limitBreak:'한계돌파', lifesteal:'흡혈', reflect:'반사', barrier:'방벽', pierce:'관통', ignoreAgony:'단말마',
  firstStrike:'선제', unyielding:'불굴', dragonFlame:'용의 화염', unholyBlood:'부정한 피', adversity:'역경',
  eyeForEye:'눈에는 눈', berserk:'광전사', transcendentHeal:'초월 치유', undying:'불사',
  eternalDark:'영원의 어둠', dreadnote:'드레드노트', omnipotence:'전능', comboStrike:'연격', condemn:'단죄', timeRift:'시간의 균열', vampire:'흡혈귀', immortal:'불사신',
  trueEternalDark:'진·영원의 어둠', oneShotAim:'일격필살', warpedTime:'비틀린 시간', reapersScythe:'사신의 낫',
  kingsRoad:'왕의 길', soulEater:'혼을 먹는 자', revelation:'계시', keepShield:'보호막 유지', tempest:'폭풍우',
  godSpeed:'신의 속도', majesty:'위엄', dragonGod:'용신', stormSlash:'폭풍', poisonMaster:'독의 달인',
  vigorous:'혈기왕성', tsunami:'쓰나미',
  hpBoost:'HP 부스트', vitality:'생명력', overhealTrue:'초월 치유(진)', obsession:'집착심', mirror:'거울', spiritBody:'영체(정신체)',
  holyRefuge:'성스러운 가호', juggernaut:'저거너트', burstHeal:'폭발적 치유', bloodArmor:'혈액 갑옷', bloodFlow:'혈류', bloodCurse:'사혈의 저주',
};

/* 키워드 툴팁 사전 — 짧은 배지를 톡 누르면 이 설명이 뜬다 */
DATA.KEYWORDS = {
  '관통': {col:'#58c7e0', desc:'적의 방벽·보호막을 무시하고 적 방어를 50%만 적용한다.'},
  '흡혈': {col:'#ff9d7a', desc:'가한 피해의 일정 비율만큼 내 HP를 회복한다.'},
  '방벽': {col:'#8ee6fa', desc:'적의 공격 1회를 피해 없이 완전히 막는다. 단말마 폭발도 1회 막는다.'},
  '반사': {col:'#8ee6fa', desc:'받은 피해의 일정 비율을 적에게 그대로 되돌려준다.'},
  '단말마': {col:'#ff5b5b', desc:'적이 쓰러지는 순간 자기 최대 HP 비례 폭발을 일으킨다. 남은 방벽 1개나 단말마 무시로 막는다.'},
  '한계돌파': {col:'#ffd166', desc:'피해·체력 상한을 9,999 → 99,999로 연다. 41층·Lv.40+ 999,999, 81층·Lv.80+ 9,999,999까지 폭발한다.'},
  '영원의 어둠': {col:'#ffb347', desc:'어둠 방 패널티(명중 −20%·정보 은폐)를 무시하고, 다른 장비의 고유 효과를 2배로 각인하며 주는 피해 +20%.'},
  '드레드노트': {col:'#ffb347', desc:'중독·출혈·석화·기절·화상에 면역. 전투 시작 시 방벽 +1.'},
  '전능': {col:'#ffb347', desc:'근력·기량·지능·신앙이 가장 높은 주스탯 중 최고치로 통일된다.'},
  '연격': {col:'#ffb347', desc:'공격 스킬 사용 시 확률로 같은 스킬이 한 번 더 발동한다.'},
  '단죄': {col:'#ffb347', desc:'적의 방벽·보호막·회피를 무시하고 치명타 확률 +25%.'},
  '시간의 균열': {col:'#ffb347', desc:'모든 스킬 쿨다운 −1. 가속·현자의 룬과 겹치면 쿨다운 0 폭주가 가능하다.'},
  '흡혈귀': {col:'#ffb347', desc:'가하는 피해의 30%만큼 HP를 회복한다. 초월 치유와 겹치면 넘친 회복이 보호막이 된다.'},
  '불사신': {col:'#ffb347', desc:'전투당 1회 치명상을 HP 1로 버티고 부활하며, 다음 턴 주는 피해가 2배가 된다.'},
  /* ── 금기 능력 4종 (진홍·황금) ── */
  '진·영원의 어둠': {col:'#ff4d6d', fg:true, desc:'금기 — 전설·고유 장비를 장착하거나 분해하면 그 고유 능력을 G.run.absorbed에 영구히 흡수한다. 이번 등반 내내 현재 장비와 겹쳐 중첩된다(최대 24종 · 같은 키는 값만 갱신).'},
  '일격필살': {col:'#ff4d6d', fg:true, desc:'금기 — 모든 공격이 100% 치명타(피해 ×2.2)로 터진다. 대가로 명중률 −20%. 단죄(condemn)가 있으면 빗나감 페널티를 무시한다.'},
  '비틀린 시간': {col:'#ff4d6d', fg:true, desc:'금기 — 스킬 사용 후 25% 확률로 적이 반격하지 못하고 플레이어가 즉시 한 번 더 행동한다. 연속 추가 행동은 최대 3회까지.'},
  '사신의 낫': {col:'#ff4d6d', fg:true, desc:'금기 — 공격 적중 시 15% 확률로 일반·정예 적을 즉사시킨다. 보스·재앙에게는 대신 최대 HP의 12%를 방어 무시 추가 피해로 입힌다(피해 상한 적용).'},
  /* ── 원작 '전설의 무구' 12종 ── */
  '왕의 길': {col:'#ffb347', desc:'모든 방의 효과 무효화 — 어둠(명중 −20%·정보 은폐)·수몰(쿨타임 증가)·봉인(스킬 봉인)·화염(화상)·결계(적 방벽)의 페널티를 모두 무시한다.'},
  '혼을 먹는 자': {col:'#ffb347', desc:'적을 죽일 때마다 HP를 최대 HP까지 전부 회복한다. 단말마 폭발이 지나간 뒤에 회복된다.'},
  '계시': {col:'#ffb347', desc:'HP를 회복할 때마다 회복한 만큼의 성스러운 피해를 적에게 입힌다(방어 무시 · 피해 상한 적용). 흡혈·회복 스킬과 시너지.'},
  '보호막 유지': {col:'#ffb347', desc:'전투가 끝나도 남은 보호막이 사라지지 않고 다음 전투로 이어진다.'},
  '폭풍우': {col:'#ff4d6d', fg:true, desc:'금기 — 적과 자신의 대기 시간이 항상 1이 된다. 모든 스킬 쿨타임이 최대 1턴으로 묶여 스킬을 연달아 퍼붓는다.'},
  '신의 속도': {col:'#ffb347', desc:'턴이 끝날 때마다 쿨타임이 남은 무작위 기술 하나의 대기 시간이 1 줄어든다.'},
  '위엄': {col:'#ffb347', desc:'적에게 직접 가하는 피해와 적에게 받는 피해가 모두 절반(×0.5)이 된다.'},
  '용신': {col:'#ffb347', desc:'자신의 반사 수치에 비례해 가하는 피해가 증가한다 — 피해 ×(1 + 반사% × 1.2).'},
  '폭풍': {col:'#ffb347', desc:'적에게 피해를 입힐 때마다 적의 방어 감소가 10%씩 누적된다(최대 60%).'},
  '독의 달인': {col:'#ffb347', desc:'적에게 주는 중독·출혈 지속 피해가 두 배가 된다.'},
  '혈기왕성': {col:'#ff4d6d', fg:true, desc:'금기 — HP가 35% 이하일 때 스킬을 쓰면 전투당 1회 HP를 완전히 회복한다.'},
  '쓰나미': {col:'#ffb347', desc:'쿨다운 3 이상인 스킬(파멸의 일격·마력 폭주·성역 전개·축복의 방벽·그림자 회피 등)을 쓰면 공격력 150%의 방어 무시 추가 일격이 터진다.'},
  /* ── v5-7 신규 패시브 12종 ── */
  'HP 부스트': {col:'#ffb347', desc:'모든 최대 HP +% 보너스가 2배로 적용되고, 최대 HP 상한(9,999)을 무시해 최대 10,000,000까지 오른다.'},
  '생명력': {col:'#ffb347', desc:'전투 시작 시 방벽이 1개 이상 있으면 방벽 1개를 소모해 최대 HP +25%를 얻는다. 빠른 전투를 이어 갈수록 중첩된다(최대 8중첩). 전투가 길어지면 초기화된다.'},
  '초월 치유(진)': {col:'#ffb347', desc:'회복이 최대 HP를 넘어설 수 있다 — HP는 최대 HP ×2.5까지 오르며 9,999 상한을 무시한다.'},
  '집착심': {col:'#ffb347', desc:'HP가 최대 HP 이상(만전)일 때 치명상을 입으면 HP 1로 버틴다 — 피해가 (최대 HP + 보호막) × 2 이하일 때.'},
  '거울': {col:'#ffb347', desc:'적의 반사 피해를 적에게 그대로 되돌리고, 적에게 직접 받은 피해의 35%를 적에게 돌려준다.'},
  '영체(정신체)': {col:'#ffb347', desc:'최대 HP가 1이 되지만 적의 관통을 완전히 무시하고, 방벽 +1과 시작 보호막 +25%를 얻는다(방벽·보호막으로만 버틴다).'},
  '성스러운 가호': {col:'#ffb347', desc:'HP가 최대 HP 이상일 때 받는 모든 피해가 50% 줄어든다.'},
  '저거너트': {col:'#ffb347', desc:'자기 턴에 받는 자해 · 적의 반사 · 단말마 피해를 완전히 무시한다. 사혈의 저주 피해도 막아낸다.'},
  '폭발적 치유': {col:'#ffb347', desc:'회복 스킬이 치명타(×2)로 터질 수 있고, 회복량이 최대 HP 상한을 넘어설 수 있다(최대 HP ×2.5).'},
  '혈액 갑옷': {col:'#ffb347', desc:'중독·출혈·석화·기절·약화·봉인 상태이상에 면역이며, 대신 상태이상을 받을 때마다 최대 HP 3%의 피해를 입는다. 최대 HP +10%.'},
  '혈류': {col:'#ffb347', desc:'HP를 잃을 때마다 이번 등반 동안 영구히 스킬 위력 +5%가 누적된다(최대 25중첩 · +125%).'},
  '사혈의 저주': {col:'#ffb347', desc:'턴이 끝날 때마다 최대 HP 10%를 사혈한다(비치명). 대신 모든 스킬 쿨타임이 매 턴 추가로 1씩 더 줄어든다.'},
  '불굴': {col:'#ffd166', desc:'전투당 1회, 치명상을 HP 1로 버티고 살아남는다.'},
  '선제': {col:'#58c7e0', desc:'턴을 넘기지 않고 바로 발동한다. 한 턴에 최대 2회.'},
  '중독': {col:'#7fd85a', desc:'매 턴 중첩×유닛 피해를 입고 중첩이 1씩 준다.'},
  '출혈': {col:'#ff9d7a', desc:'매 턴 중첩×유닛 피해를 입고 중첩이 1씩 준다.'},
  '석화': {col:'#c9a6ff', desc:'3중첩이 되면 1턴 기절하고 석화가 초기화된다.'},
  '기절': {col:'#ffd166', desc:'적중하면 다음 턴 행동하지 못한다.'},
  '추적': {col:'#8fe39a', desc:'적의 회피를 무시한다(명중률 계산에서 적 회피를 빼고 계산).'},
  '용의 화염': {col:'#ff9a4d', desc:'근력 스킬을 쓸 때마다 방어를 무시하는 추가 고정 피해를 준다.'},
  '부정한 피': {col:'#ff9a4d', desc:'중독 피해를 받는 대신 그만큼 HP를 회복한다.'},
  '역경': {col:'#ff9a4d', desc:'HP가 낮을수록 스킬 쿨타임이 빨리 돈다 — 50% 이하 매 턴 −1 · 25% 이하 −2.'},
  '눈에는 눈': {col:'#ff9a4d', desc:'적에게 피격되면 확률로 주력 스탯 반격을 날린다.'},
  '반격': {col:'#ff9a4d', desc:'적에게 피격되면 확률로 주력 스탯 반격을 날린다. 눈에는 눈과 같은 방식.'},
  '광전사': {col:'#ff9a4d', desc:'주는 피해가 2배, 받는 피해도 2배가 된다.'},
  '초월 치유': {col:'#ff9a4d', desc:'HP를 넘치게 회복하면 넘친 양이 보호막으로 전환된다.'},
  '불사': {col:'#ff9a4d', desc:'전투당 1회, 치명상을 HP 1로 버틴 뒤 최대 HP 20%를 되찾는다.'},
  '처형': {col:'#ffd166', desc:'적이 잃은 HP 비율에 비례해 피해가 최대 +80%까지 커진다.'},
  '회피': {col:'#8fe39a', desc:'적의 공격을 확률로 피한다.'},
  '공세': {col:'#ff9d7a', desc:'몇 턴 동안 내 스킬 피해가 커진다.'},
  '보호막': {col:'#8ee6fa', desc:'피해를 먼저 흡수하는 임시 HP. 전투가 끝나면 사라진다.'},
  '재생': {col:'#8fe39a', desc:'매 턴 최대 HP의 일정 비율을 되찾는다.'},
  '치명타': {col:'#ffd166', desc:'확률로 터지며 피해가 ×1.8이 된다.'},
  '강인': {col:'#c9c0d6', desc:'최대 HP가 커진 정예 특성.'},
  '마물': {col:'#ff8a8a', desc:'마물과 싸운다.'},
};

/* 실험실 부품 — v5.16: 8종 → 20종 · 장착 3칸 → 5칸 · 최대 강화 Lv.3 → Lv.5
   열린 효과형(개방형) 부품도 Lv.2+ / Lv.4+에서 보너스가 붙어 Lv.5까지 확정 강화할 맛이 난다. */
const _labPct = v => Math.round(v*100)+'%';
DATA.LAB = [
  /* v5.16 신규 부품 12종 */
  {id:'noAgony', nm:'단말마 봉인', desc:'적의 단말마 폭발 무시 (Lv.1 개방 · Lv.2+ 받는 피해 −4%/Lv · Lv.4+ 주는 피해 +5%/Lv)', base:1, per:0,
   val:lv=>'개방'+(lv>=2? ' · 받는 피해 −'+_labPct(.04*(lv-1)) : '')+(lv>=4? ' · 주는 피해 +'+_labPct(.05*(lv-3)) : '')},
  {id:'critEye', nm:'매의 눈', desc:'치명타 +8%', base:.08, per:.04, val:lv=>'+'+Math.round((.08+.04*(lv-1))*100)+'%'},
  {id:'pierceSeal', nm:'파갑의 인장', desc:'적 방어 무시 +15%', base:.15, per:.10, val:lv=>Math.round((.15+.10*(lv-1))*100)+'%'},
  {id:'hasteCore', nm:'가속의 핵', desc:'모든 스킬 쿨타임 −1 (Lv.2+ 스킬 위력 +6%/Lv)', base:1, per:0,
   val:lv=>'쿨타임 −1'+(lv>=2? ' · 위력 +'+_labPct(.06*(lv-1)) : '')},
  {id:'luckyDice', nm:'운명의 주사위', desc:'전설·고유 드롭 행운 +20%', base:.20, per:.15, val:lv=>'+'+Math.round((.20+.15*(lv-1))*100)+'%'},
  {id:'aegisCore', nm:'수호의 핵', desc:'전투 시작 보호막 최대 HP +10%', base:.10, per:.05, val:lv=>'+'+Math.round((.10+.05*(lv-1))*100)+'%'},
  {id:'sageRune', nm:'현자의 기억', desc:'경험치 획득 +25%', base:.25, per:.15, val:lv=>'+'+Math.round((.25+.15*(lv-1))*100)+'%'},
  {id:'ghostStep', nm:'유령 걸음', desc:'회피 +8%', base:.08, per:.04, val:lv=>'+'+Math.round((.08+.04*(lv-1))*100)+'%'},
  {id:'unyielding', nm:'불굴의 심장', desc:'전투당 1회 치명상 HP 1 생존 (Lv.2 2회 · Lv.3+ 생존 후 HP 10% · Lv.4 3회 · Lv.5 HP 20%)', base:1, per:0,
   val:lv=>(lv<=1? '1회' : (lv<=3? '2회' : '3회'))+(lv>=3? ' · 생존 후 HP '+(lv>=5? 20 : 10)+'%' : '')},
  {id:'immuneCore', nm:'정화의 성배', desc:'중독·출혈·석화·기절·봉인 면역 (Lv.2+ 최대 HP +5%/Lv · Lv.4+ 받는 피해 −5%/Lv)', base:1, per:0,
   val:lv=>'면역'+(lv>=2? ' · HP +'+_labPct(.05*(lv-1)) : '')+(lv>=4? ' · 받는 피해 −'+_labPct(.05*(lv-3)) : '')},
  {id:'counterFang', nm:'복수의 이빨', desc:'피격 시 20% 확률로 반격', base:.20, per:.10, val:lv=>Math.round((.20+.10*(lv-1))*100)+'%'},
  {id:'venomMaster', nm:'맹독의 샘', desc:'중독·출혈 지속 피해 +50%', base:.50, per:.25, val:lv=>'+'+Math.round((.50+.25*(lv-1))*100)+'%'},
  /* 기존 부품 8종 */
  {id:'heart', nm:'쇠퇴한 심장', desc:'최대 HP +20%', base:.20, per:.10, val:lv=>Math.round((.20+.10*(lv-1))*100)+'%'},
  {id:'skin', nm:'강철 피부', desc:'받는 피해 −8%', base:.08, per:.04, val:lv=>'−'+Math.round((.08+.04*(lv-1))*100)+'%'},
  {id:'reflect', nm:'반사 갑주', desc:'반사 +15', base:15, per:8, val:lv=>(15+8*(lv-1))},
  {id:'wall', nm:'성벽의 파편', desc:'전투 시작 시 방벽 +1', base:1, per:1, val:lv=>(lv)},
  {id:'greed', nm:'탐욕의 눈', desc:'영혼석 획득 +25%', base:.25, per:.12, val:lv=>'+'+Math.round((.25+.12*(lv-1))*100)+'%'},
  {id:'limit', nm:'한계돌파의 파편', desc:'한계돌파 개방 — 상한 9,999 → 99,999 → 999,999 → 9,999,999 (Lv.2+ 최대 HP · Lv.4+ 주는 피해)', base:1, per:0,
   val:lv=>'개방'+(lv>=2? ' · HP +'+_labPct(.06*(lv-1)) : '')+(lv>=4? ' · 피해 +'+_labPct(.05*(lv-3)) : '')},
  {id:'first', nm:'선제의 인장', desc:'전투 시작 시 주력기 선제 발동 (Lv.2+ 치명타 · Lv.4+ 시작 보호막)', base:1, per:0,
   val:lv=>'발동'+(lv>=2? ' · 치명타 +'+_labPct(.05*(lv-1)) : '')+(lv>=4? ' · 시작 보호막 +'+_labPct(.08*(lv-3)) : '')},
  {id:'fang', nm:'흡혈귀의 송곳니', desc:'흡혈 +10%', base:.10, per:.05, val:lv=>'+'+Math.round((.10+.05*(lv-1))*100)+'%'},
  /* ── v5.16 신규 부품 12종 ── */
];
DATA.LAB_DRAW_COST = 80;
DATA.LAB_MAX_LV = 5;
DATA.LAB_SLOTS = 5;
/* 확정 강화 단계별 비용 — 1→2 ◆120 · 2→3 ◆160 · 3→4 ◆240 · 4→5 ◆360 */
DATA.LAB_UPGRADE_COSTS = [120, 160, 240, 360];
DATA.labUpgradeCost = function(curLv){ const c = DATA.LAB_UPGRADE_COSTS[Math.max(0, Math.min(DATA.LAB_UPGRADE_COSTS.length-1, (curLv||1)-1))]; return c || 120; };

/* ═══════════ Batch 3 — 지역(6개 테마) · 계약 · 룬 · 주사위 도박 이벤트 ═══════════ */

/* 6개 테마 지역 — from~to 층, 보스 층, 재파밍 시작 레벨(startLv)과 화면 색조(css) */
DATA.REGIONS = [
  {id:'crypt',     nm:'폐허의 지하묘지', from:1,   to:20,   ico:'bonfire', col:'#b3a6c4', css:'reg-crypt',     bosses:[10,20],   startLv:1,    gearRar:0,
   desc:'무너진 묘비와 해골이 잠든 입구. 모든 등반이 여기서 시작된다.'},
  {id:'cathedral', nm:'피의 성당',       from:21,  to:40,   ico:'altar',   col:'#e04848', css:'reg-cathedral', bosses:[30,40],   startLv:22,   gearRar:3,
   desc:'핏빛 성상이 우는 성당. 타락한 성기사왕과 망령 군주가 지킨다.'},
  {id:'swamp',     nm:'부패한 늪지',     from:41,  to:60,   ico:'calamity',col:'#7fd85a', css:'reg-swamp',     bosses:[50,60],   startLv:42,   gearRar:3,
   desc:'독안개가 자욱한 늪. 시초의 망자와 역병의 군주가 잠들어 있다.'},
  {id:'frozen',    nm:'얼어붙은 왕좌',   from:61,  to:80,   ico:'rest',    col:'#58c7e0', css:'reg-frozen',    bosses:[70,80],   startLv:61,   gearRar:3,
   desc:'영원한 서리에 갇힌 왕좌. 서리 군주와 서리 대군주가 기다린다.'},
  {id:'abyss',     nm:'심연의 탑 정상',  from:81,  to:100,  ico:'boss',    col:'#b07df0', css:'reg-abyss',     bosses:[90,100],  startLv:81,   gearRar:4,
   desc:'탑의 정상. 심연의 문지기와 탑의 주인이 군림한다.'},
  {id:'endless',   nm:'무한의 나락',     from:101, to:9999, ico:'gate',    col:'#ff4d6d', css:'reg-endless',   bosses:[],        startLv:101,  gearRar:4,
   desc:'끝이 없는 나락. 강화된 지배자들이 끝없이 다시 선다.'},
];
DATA.REGION_MAP = Object.fromEntries(DATA.REGIONS.map(r=>[r.id,r]));
DATA.regionOf = function(F){
  F = Math.max(1, F||1);
  for(const r of DATA.REGIONS){ if(F >= r.from && F <= r.to) return r; }
  return DATA.REGIONS[DATA.REGIONS.length-1];
};
DATA.nextRegion = function(id){
  const i = DATA.REGIONS.findIndex(r=>r.id===id);
  return (i>=0 && i+1 < DATA.REGIONS.length)? DATA.REGIONS[i+1] : null;
};

/* 계약(부적) 20종 — C~U 등급, 계정 공용 해금(Lv.1~5) 후 등반에 1개 장착 */
DATA.CR_MAX = 5;
DATA.CONTRACTS = [
  {id:'greed',   nm:'탐욕의 부적', tier:'C', desc:'황금에 굶주린 자의 부적. 영혼석이 더 많이 모인다.',
   fx:lv=>({soulPct:0.10+0.10*lv}), lines:lv=>[`영혼석 획득 +${Math.round((0.10+0.10*lv)*100)}%`]},
  {id:'cool',    nm:'냉철한 지혜', tier:'C', desc:'차가운 판단은 첫 일격을 간파한다.',
   fx:lv=>({crit:3*lv, shieldPct:0.04+0.02*lv}), lines:lv=>[`치명타 +${3*lv}%`, `전투 시작 보호막 최대 HP ${Math.round((0.04+0.02*lv)*100)}%`]},
  {id:'iron',    nm:'철벽의 계약', tier:'B', desc:'굳은 맹세가 성채 같은 벽이 된다.',
   fx:lv=>({barrier:lv, dmgRed:0.03+0.03*lv}), lines:lv=>[`방벽 +${lv}`, `받는 피해 −${Math.round((0.03+0.03*lv)*100)}%`]},
  {id:'first',   nm:'선제의 서약', tier:'B', desc:'먼저 움직이는 자가 먼저 베어낸다.',
   fx:lv=>({firstStrike:true, crit:2*lv}), lines:lv=>['전투 시작 시 주력기 1회 선제 발동', `치명타 +${2*lv}%`]},
  {id:'luck',    nm:'행운의 징표', tier:'B', desc:'행운은 준비된 자에게만 미소 짓는다.',
   fx:lv=>({crit:6+2*lv, dropBonus:0.08+0.04*lv}), lines:lv=>[`치명타 +${6+2*lv}%`, `장비 드롭 확률 +${Math.round((0.08+0.04*lv)*100)}%p`]},
  {id:'blood',   nm:'피의 맹세', tier:'A', desc:'흘린 피가 다시 나를 채운다. 대가는 약간의 상처.',
   /* v5.18 — 같은 A급 「흡혈의 계약」보다 항상 높은 흡혈 + 페널티 상응 공격력 보너스(dmgUp)로 A급 개성 부여 */
   fx:lv=>({lifesteal:0.08+0.03*lv, dmgUp:0.05+0.01*lv, dmgTaken:0.05}),
   lines:lv=>[`흡혈 ${Math.round((0.08+0.03*lv)*100)}%`, `주는 피해 +${Math.round((0.05+0.01*lv)*100)}%`, '받는 피해 +5%']},
  {id:'vamp',    nm:'흡혈의 계약', tier:'A', desc:'어둠의 계약은 피를 갈증 삼아 되돌려준다.',
   fx:lv=>({lifesteal:0.06+0.03*lv}), lines:lv=>[`흡혈 ${Math.round((0.06+0.03*lv)*100)}%`]},
  {id:'fury',    nm:'광폭의 맹세', tier:'S', desc:'이성을 걸고 폭주를 얻는다.',
   fx:lv=>({dmgUp:0.15+0.05*lv, dmgTaken:0.15}), lines:lv=>[`주는 피해 +${Math.round((0.15+0.05*lv)*100)}%`, '받는 피해 +15%']},
  {id:'agony',   nm:'단말마의 각인', tier:'S', desc:'죽어가는 자들의 마지막 절규를 봉인한다.',
   fx:lv=>({ignoreAgony:true, crit:3*lv}), lines:lv=>['적의 단말마(자폭) 완전 무시', `치명타 +${3*lv}%`]},
  {id:'undying', nm:'불사의 서약', tier:'S', desc:'한 번은 죽음의 문턱에서 돌아온다.',
   /* v5.18 — S 등급이 A 「불굴의 성약」(0.05+0.03×lv)에게 Lv.1~4에서 열세던 역전 해소: 0.06+0.04×lv = 10%~26% */
   fx:lv=>({unyielding:1, dmgRed:0.06+0.04*lv}), lines:lv=>['전투당 1회 치명상을 HP 1로 버팀', `받는 피해 −${Math.round((0.06+0.04*lv)*100)}%`]},
  {id:'ward',    nm:'수호의 서약', tier:'S', desc:'지키겠다는 맹세가 갑주가 된다.',
   fx:lv=>({barrier:1+lv, hpPct:0.10+0.05*lv}), lines:lv=>[`방벽 +${1+lv}`, `최대 HP +${Math.round((0.10+0.05*lv)*100)}%`]},
  {id:'eternal', nm:'영겁의 맹세', tier:'U', desc:'영원을 건 맹세 — 힘도 신체도 죽음을 모른다.',
   fx:lv=>({hpPct:0.20+0.05*lv, barrier:lv+1, lifesteal:0.05+0.02*lv, dmgUp:0.05+0.03*lv}),
   lines:lv=>[`최대 HP +${Math.round((0.20+0.05*lv)*100)}%`, `방벽 +${lv+1}`, `흡혈 ${Math.round((0.05+0.02*lv)*100)}%`, `주는 피해 +${Math.round((0.05+0.03*lv)*100)}%`]},
  /* ── v5-4 신규 계약 8종 ── */
  {id:'thirst',   nm:'피의 갈증', tier:'B', desc:'목은 마르지 않는다. 흘린 피가 마실 것이 된다.',
   fx:lv=>({lifesteal:0.04+0.02*lv, dmgTaken:0.10}),
   lines:lv=>[`흡혈 ${Math.round((0.04+0.02*lv)*100)}%`, '받는 피해 +10%']},
  {id:'goldpact', nm:'황금의 맹약', tier:'B', desc:'영혼석에 손을 얹고 맹세했다. 값은 빛으로 돌아온다.',
   fx:lv=>({soulPct:0.20+0.10*lv, dropBonus:0.15}),
   lines:lv=>[`영혼석 획득 +${Math.round((0.20+0.10*lv)*100)}%`, '장비 드롭 확률 +15%p']},
  {id:'solitude', nm:'고독의 맹세', tier:'A', desc:'아무에게도 기대지 않기로 했다. 대신 칼은 더 무거워졌다.',
   fx:lv=>({dmgUp:0.12+0.06*lv, barrier:1, hpPct:-0.10}),
   lines:lv=>[`주는 피해 +${Math.round((0.12+0.06*lv)*100)}%`, '방벽 +1', '최대 HP −10%']},
  {id:'resolve',  nm:'불굴의 성약', tier:'A', desc:'한 번은 넘어져도 다시 일어선다는 맹세.',
   fx:lv=>({unyielding:1, dmgRed:0.05+0.03*lv}),
   lines:lv=>['전투당 1회 치명상 생존(불굴)', `받는 피해 −${Math.round((0.05+0.03*lv)*100)}%`]},
  {id:'serpent',  nm:'독사의 서약', tier:'A', desc:'혀끝에 독을 품고 거짓 맹세를 썼다.',
   fx:lv=>({poisonOnHit:1+lv, unholyBlood:true}),
   lines:lv=>[`공격 시 중독 부여(${1+lv}턴)`, '중독 피해 흡수(부정한 피)']},
  {id:'alpha',    nm:'선제의 계약', tier:'S', desc:'먼저 칼을 뽑은 자에게 맹세가 깃든다.',
   fx:lv=>({firstStrike:true, crit:5+3*lv}),
   lines:lv=>['전투 시작 시 주력기 1회 선제 발동', `치명타 +${5+3*lv}%`]},
  {id:'chronos',  nm:'시간의 서약', tier:'S', desc:'모래시계의 목을 비틀었다. 모래는 두 손으로 받아낸다.',
   fx:lv=>({cdCut:1, shieldPct:0.06+0.04*lv}),
   lines:lv=>['모든 스킬 쿨다운 −1', `전투 시작 보호막 최대 HP ${Math.round((0.06+0.04*lv)*100)}%`]},
  {id:'chaos',    nm:'혼돈의 왕관', tier:'U', desc:'쓴 자의 머리에 왕관이 얹히고, 세계의 규칙이 비틀린다.',
   fx:lv=>({cdCut:1, combo:Math.round((0.20+0.075*(lv-1))*100)/100, dmgUp:0.08+0.04*lv, firstStrike:true}),
   lines:lv=>['모든 스킬 쿨다운 −1', `공격 스킬 ${Math.round((0.20+0.075*(lv-1))*100)}% 연격`, `주는 피해 +${Math.round((0.08+0.04*lv)*100)}%`, '전투 시작 시 주력기 1회 선제 발동']},
];
DATA.CONTRACT_MAP = Object.fromEntries(DATA.CONTRACTS.map(c=>[c.id,c]));

/* 스킬 룬 18종 — C~U 등급, 계정 공용 해금(Lv.1~5) 후 등반에 1개 장착 */
DATA.RUNES = [
  {id:'pierce', nm:'관통의 룬', tier:'C', desc:'모든 공격이 적의 방어를 일부 무시한다.',
   fx:lv=>({defIgnore:0.15+0.05*lv}), lines:lv=>[`적 방어 ${Math.round((0.15+0.05*lv)*100)}% 무시`]},
  {id:'crit',   nm:'급소의 룬', tier:'C', desc:'약점을 꿰뚫는 감각을 깨운다.',
   fx:lv=>({crit:5+3*lv}), lines:lv=>[`치명타 +${5+3*lv}%`]},
  {id:'haste',  nm:'가속의 룬', tier:'B', desc:'시간의 흐름을 앞당긴다.',
   fx:lv=>({cdCut:1, dmgUp:0.04*(lv-1)}), lines:lv=>['모든 스킬 쿨타임 −1', ...(lv>1? [`스킬 위력 +${Math.round(0.04*(lv-1)*100)}%`]:[])]},
  {id:'vamp',   nm:'흡혈의 룬', tier:'B', desc:'상처에서 스며드는 생기를 빨아들인다.',
   fx:lv=>({lifesteal:0.03+0.02*lv}), lines:lv=>[`흡혈 ${Math.round((0.03+0.02*lv)*100)}%`]},
  {id:'ward',   nm:'보호의 룬', tier:'B', desc:'스킬을 펼칠 때마다 옅은 장막이 나를 감싼다.',
   fx:lv=>({shieldPct:0.02+0.02*lv}), lines:lv=>[`스킬 시전 시마다 보호막 최대 HP ${Math.round((0.02+0.02*lv)*100)}%`]},
  {id:'chain',  nm:'연쇄의 룬', tier:'A', desc:'한 번의 일격이 이어져 다시 터진다.',
   fx:lv=>({chain:0.18+0.07*lv}), lines:lv=>[`공격 스킬 ${Math.round((0.18+0.07*lv)*100)}% 확률로 1회 추가 타격`]},
  {id:'power',  nm:'강화의 룬', tier:'A', desc:'스킬의 힘을 있는 그대로 끌어올린다.',
   fx:lv=>({dmgUp:0.12+0.06*lv}), lines:lv=>[`스킬 위력 +${Math.round((0.12+0.06*lv)*100)}%`]},
  {id:'flame',  nm:'화염의 룬', tier:'A', desc:'적중할 때마다 적의 몸에 불이 옮겨붙는다.',
   fx:lv=>({flamePct:0.008+0.003*lv}), lines:lv=>[`공격 적중 시 적 최대 HP ${( (0.008+0.003*lv)*100 ).toFixed(1)}% 추가 고정 피해(방어 무시)`]},
  {id:'sage',   nm:'현자의 룬', tier:'S', desc:'빠른 시전과 강한 마력을 함께 준다.',
   fx:lv=>({cdCut:1, dmgUp:0.05+0.05*lv}), lines:lv=>['모든 스킬 쿨타임 −1', `스킬 위력 +${Math.round((0.05+0.05*lv)*100)}%`]},
  {id:'abyss',  nm:'탑의 룬', tier:'U', desc:'탑의 심연에서 빚어진 최상위 룬.',
   fx:lv=>({dmgUp:0.15+0.07*lv, cdCut:1, defIgnore:0.25, lifesteal:0.03+0.02*lv}),
   lines:lv=>[`스킬 위력 +${Math.round((0.15+0.07*lv)*100)}%`, '모든 스킬 쿨타임 −1', '적 방어 25% 무시', `흡혈 ${Math.round((0.03+0.02*lv)*100)}%`]},
  /* ── v5-4 신규 룬 8종 ── */
  {id:'aegis',   nm:'방벽의 룬', tier:'C', desc:'막아낸다는 것은 가장 오래된 주문이다.',
   fx:lv=>({barrier: lv>=5? 3 : (lv>=3? 2 : 1)}), lines:lv=>[`전투 시작 방벽 +${lv>=5? 3 : (lv>=3? 2 : 1)}`]},
  {id:'ironhide', nm:'철갑의 룬', tier:'C', desc:'피부 아래로 강철이 자라난다.',
   fx:lv=>({dmgRed:0.03+0.03*lv}), lines:lv=>[`받는 피해 −${Math.round((0.03+0.03*lv)*100)}%`]},
  {id:'venomfang', nm:'독니의 룬', tier:'B', desc:'베일 때마다 이빨 자국에 독이 스민다.',
   fx:lv=>({poisonOnHit:lv}), lines:lv=>[`공격 적중 시 중독 ${lv}중첩 부여`]},
  {id:'hemorrhage', nm:'출혈의 룬', tier:'B', desc:'칼날이 지나간 자리에서 피가 멈추지 않는다.',
   fx:lv=>({bleedOnHit:lv}), lines:lv=>[`공격 적중 시 출혈 ${lv}중첩 부여`]},
  {id:'comeback', nm:'역전의 룬', tier:'A', desc:'벼랑 끝에서 손은 더 정확해진다.',
   fx:lv=>({lowHpDmgUp:0.15+0.10*lv}), lines:lv=>[`HP 50% 이하일 때 주는 피해 +${Math.round((0.15+0.10*lv)*100)}%`]},
  {id:'executioner', nm:'처형의 룬', tier:'A', desc:'상처 입은 목을 노린다.',
   fx:lv=>({execDmgUp:[0.35, 0.475, 0.60, 0.70, 0.80][Math.min(4, Math.max(0, lv-1))]}), lines:lv=>[`적 HP 35% 이하일 때 주는 피해 +${Math.round([0.35, 0.475, 0.60, 0.70, 0.80][Math.min(4, Math.max(0, lv-1))]*100)}%`]},
  {id:'retaliate', nm:'반격의 룬', tier:'S', desc:'맞은 자리는 정확히 기억한다.',
   fx:lv=>({counter:0.15+0.10*lv}), lines:lv=>[`피격 시 ${Math.round((0.15+0.10*lv)*100)}% 확률로 반격`]},
  {id:'abyssfury', nm:'심연의 폭주', tier:'U', desc:'탑 밑바닥의 무언가가 나를 대신해 팔을 휘두른다.',
   fx:lv=>({defIgnore:0.45, crit:10+5*lv, combo:Math.round((0.25+0.075*(lv-1))*100)/100}),
   lines:lv=>['적 방어 45% 무시', `치명타 +${10+5*lv}%`, `공격 스킬 ${Math.round((0.25+0.075*(lv-1))*100)}% 연격`]},
];
DATA.RUNE_MAP = Object.fromEntries(DATA.RUNES.map(r=>[r.id,r]));

/* 주사위 함정 · 랜덤 이벤트 방 (5종) — choice 0 = 주사위 도박, choice 1 = 안전/다른 방식 */
DATA.DICE_EVENTS = [
  {id:'chest', nm:'보물 상자', ico:'treasure', title:'저주받은 보물 상자',
   desc:'봉인이 풀린 궤짝이 희미하게 으스스한 빛을 낸다. 열면 무엇이 나올지 모른다.',
   choices:[{label:'궤짝 열기', sub:'주사위 5~6 대박(전설·고유) · 3~4 소소 · 1~2 미믹의 기습'},
            {label:'지나가기', sub:'위험을 피해 조용히 다음 층으로'}]},
  {id:'altar', nm:'피의 제단', ico:'altar', title:'피의 주사위 제단',
   desc:'제단 위 낡은 주사위가 나를 본다. 피를 바치면 운을 보여준다고 한다.',
   choices:[{label:'HP 20% 바치고 굴리기', sub:'주사위 5~6 계약/룬 + 스탯 · 3~4 소소 · 1~2 저주'},
            {label:'그냥 지나간다', sub:'제단을 건드리지 않는다'}]},
  {id:'stele', nm:'낡은 비석', ico:'bonfire', title:'수상한 낡은 비석',
   desc:'뿌옇게 빛나는 비석에 고대 문자가 새겨져 있다. 만지면 무언가 일어난다.',
   choices:[{label:'비석 만지기', sub:'주사위 5~6 스탯 폭등 · 3~4 영혼석 · 1~2 저주'},
            {label:'떠난다', sub:'모르는 것은 건드리지 않는다'}]},
  {id:'corridor', nm:'독침 회랑', ico:'calamity', title:'독침 회랑',
   desc:'천장 가득 독침이 박힌 회랑. 반대편에 보물의 빛이 보인다.',
   choices:[{label:'뛰어넘기', sub:'주사위 4~6 무사 통과 보상 · 1~3 독침 피해'},
            {label:'조심히 해제', sub:'주사위 2~6 안전 통과 · 1만 독침 피해'}]},
  {id:'merchant', nm:'상인의 도박', ico:'treasure', title:'떠돌이 상인의 도박',
   desc:'낡은 망토의 상인이 주사위를 내민다. 영혼석을 걸면 불려준다고 한다.',
   choices:[{label:'영혼석 걸고 굴리기', sub:'주사위 5~6 2~3배+전설 · 3~4 1.5배 · 1~2 전부 잃음'},
            {label:'구경만 하고 떠난다', sub:'도박에 빠지지 않는다'}]},
  /* ── 원작풍 기묘한 이벤트 6종 (건조한 서술 · 하이리스크/하이리턴 2택) ── */
  {id:'drywell', nm:'마른 우물', ico:'gate', title:'마른 우물',
   desc:'바닥이 보이지 않는 마른 우물. 밑에서 마른 숨소리가 올라온다. 목이 탄다.',
   rollNote:'주사위 1~6 — 5~6 스탯 폭등 · 3~4 영혼석 · 1~2 저주',
   choices:[{label:'물을 마신다', sub:'주사위 5~6 스탯 +5 · 최대 HP +8% / 3~4 영혼석 / 1~2 최대 HP −10% · HP −15%'},
            {label:'돌을 던지고 떠난다', sub:'주사위 6 우물 밑에서 유품(장비) · 그 외 아무 일도 없다'}]},
  {id:'confession', nm:'피의 고해성사실', ico:'altar', title:'피의 고해성사실',
   desc:'칸막이 너머에서 누군가 속삭인다. "죄를 고하라. 값을 치르면 면죄하겠다."',
   rollNote:'주사위 1~6 — 5~6 축복 · 3~4 영혼석 · 1~2 저주',
   choices:[{label:'죄를 고한다 (HP 20%)', sub:'주사위 5~6 스탯 +4 · 영혼석 / 3~4 영혼석 / 1~2 최대 HP −8%'},
            {label:'입을 다물고 나온다', sub:'주사위 4~6 영혼석 / 1~3 칸막이 너머의 손 — HP −10%'}]},
  {id:'crackedmirror', nm:'금 간 거울', ico:'altar', title:'금 간 거울',
   desc:'금이 간 거울 속의 내가 나보다 먼저 웃는다. 아직 웃지 않았는데.',
   rollNote:'주사위 1~6 — 5~6 변이 폭등 · 3~4 영혼석 · 1~2 저주',
   choices:[{label:'거울을 들여다본다', sub:'주사위 5~6 변이 — 주스탯 +6 · 최대 HP −5% / 3~4 영혼석 / 1~2 최대 HP −12%'},
            {label:'거울을 깬다', sub:'주사위 5~6 스탯 +2 · 영혼석 / 3~4 영혼석 / 1~2 파편 HP −12%'}]},
  {id:'whispergrave', nm:'속삭이는 묘비', ico:'corpse', title:'속삭이는 묘비',
   desc:'묘비가 내 이름을 부른다. 대답하면 무언가를 주겠다고 한다. 이름은 어디서 알았을까.',
   rollNote:'주사위 1~6 — 5~6 전설급 유품 · 3~4 영혼석 · 1~2 저주',
   choices:[{label:'이름에 대답한다', sub:'주사위 5~6 전설 이상 장비 / 3~4 영혼석 / 1~2 최대 HP −10% · HP −10%'},
            {label:'귀를 막고 지나간다', sub:'주사위 5~6 스탯 +1 · 영혼석 / 그 외 아무 일도 없다'}]},
  {id:'nameless', nm:'이름 없는 제물', ico:'altar', title:'이름 없는 제물',
   desc:'제단 위에 이름을 적을 종이가 놓여 있다. 적으면 소원을 들어준다고 한다. 지우면 잊힌다고.',
   rollNote:'주사위 1~6 — 4~6 변이 폭등 · 1~3 저주',
   choices:[{label:'이름을 적는다 (영구 변이)', sub:'주사위 4~6 주스탯 +8 · 영혼석 / 1~3 최대 HP −15% · HP −10%'},
            {label:'종이를 찢는다', sub:'주사위 5~6 스탯 +2 · 영혼석 / 그 외 아무 일도 없다'}]},
  {id:'rottencrown', nm:'썩은 왕관', ico:'treasure', title:'썩은 왕관',
   desc:'썩어 문드러진 왕관. 쓴 자는 왕이 된다고, 벗은 자는 살아남는다고 한다.',
   rollNote:'주사위 1~6 — 5~6 스탯 +6 · 치명타 +10% / 3~4 스탯 +3 · 저주 / 1~2 저주',
   choices:[{label:'왕관을 쓴다', sub:'주사위 5~6 스탯 +6 · 치명타 +10% · 영혼석 / 3~4 스탯 +3 · 최대 HP −6% / 1~2 최대 HP −14% · HP −12%'},
            {label:'왕관을 밟고 지나간다', sub:'주사위 4~6 영혼석 / 1~3 검은 연기 HP −8%'}]},
];

/* 방 태그도 키워드 사전에 합류 (묘굴·재앙·화톳불·보물…) */
for(const _tk in DATA.TAGS){ const _t = DATA.TAGS[_tk]; if(!DATA.KEYWORDS[_t.nm]) DATA.KEYWORDS[_t.nm] = {col:_t.col, desc:_t.desc}; }
/* Batch 3 키워드 */
DATA.KEYWORDS['도박'] = {col:'#ff9a5a', desc:'주사위(1~6)를 굴려 대박·소소·함정 중 하나가 나온다.'};
DATA.KEYWORDS['계약'] = {col:'#ffd166', desc:'등반에 1개 장착하는 부적. 보스·정예·보물·도박 방 드롭과 실험실 계약 뽑기로 해금·강화한다(Lv.1~5).'};
DATA.KEYWORDS['룬'] = {col:'#b79cff', desc:'스킬·전투 스타일을 바꾸는 각인. 등반에 1개 장착한다. 보스·정예·보물·도박 방 드롭과 실험실 룬 뽑기로 해금·강화한다(Lv.1~5).'};
