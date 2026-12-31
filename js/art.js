'use strict';
/* ═══════════ 죽은 자들의 탑 — AI 다크판타지 원화 에셋 ═══════════
   영웅 · 마물 · 보스 · 던전 배경 · 방 아이콘 · 장비 일러스트는
   img/ 폴더의 WebP 원화(로컬 에셋, 외부 URL 없음)로 렌더한다. */
const ART = {};
const ART_IMG = {
  /* v5.16 — 신규 4직업 원화(h_assassin·h_necromancer·h_vampire·h_valkyrie) 등록 → 영웅 10종 */
  hero: {warrior:'hero_warrior', mage:'hero_mage', priest:'hero_priest', hunter:'hero_hunter', dragoon:'hero_dragoon', saintess:'hero_saintess',
         assassin:'h_assassin', necromancer:'h_necromancer', vampire:'h_vampire', valkyrie:'h_valkyrie'},
  foe: ['skeleton','ghoul','bat','spider','wraith','armor','lich','hound','king','king_t','duke','paladin','eldritch','towerlord'],
  room: ['battle','elite','calamity','boss','bonfire','rest','treasure','altar','corpse','gate'],
  el: ['physical','magic','holy','poison','pierce']
};

function _artImg(file, cls, extra){
  return `<img class="art-img${cls? ' '+cls : ''}" src="img/${file}.webp" alt="" draggable="false" decoding="async"${extra||''}>`;
}

/* ─────────── 영웅 (10종) ─────────── */
ART.hero = function(job){
  const id = (job && job.id) || 'warrior';
  const file = ART_IMG.hero[id] || ART_IMG.hero.warrior;
  return _artImg(file, 'hero-img');
};

/* ─────────── 마물 · 보스 (14종) ─────────── */
ART.foe = function(key, tint){
  const k = ART_IMG.foe.indexOf(key) >= 0 ? key : 'skeleton';
  let extra = '';
  if(tint){
    // 색조 변형 몬스터 · 지역 보스(역병=녹색 / 진홍 / 서리=청록 / 심연=보라)는 필터로 구분
    const tf = /^#7f/i.test(tint) ? 'hue-rotate(46deg) saturate(1.5) brightness(1.04)'
             : /^#e0/i.test(tint) ? 'hue-rotate(-12deg) saturate(1.5) brightness(1.06)'
             : /^#58/i.test(tint) ? 'hue-rotate(165deg) saturate(1.35) brightness(1.1)'
             : /^#8a/i.test(tint) ? 'hue-rotate(250deg) saturate(1.4) brightness(1.02)' : '';
    if(tf) extra = ` style="--tint:${tf}"`;
  }
  return _artImg('foe_' + k, 'foe-img', extra);
};

/* ─────────── 방 아이콘 (10종) ─────────── */
ART.room = function(kind){
  let k = kind || 'battle';
  if(k === 'tomb') k = 'elite';
  if(ART_IMG.room.indexOf(k) < 0) k = 'battle';
  return _artImg('room_' + k, 'room-img');
};
ART.roomCardIcon = function(tags, room){
  const t = tags||[];
  if(t.includes('dice')) return ART.room((room && room.dice && room.dice.ico) || 'altar');
  if(t.includes('boss')) return ART.room('boss');
  if(t.includes('calamity')) return ART.room('calamity');
  if(t.includes('tomb')) return ART.room('elite');
  if(t.includes('corpse')) return ART.room('corpse');
  if(t.includes('bonfire')) return ART.room('bonfire');
  if(t.includes('rest')) return ART.room('rest');
  if(t.includes('treasure')) return ART.room('treasure');
  if(t.includes('altar')) return ART.room('altar');
  if(t.includes('gate')) return ART.room('gate');
  return ART.room('battle');
};

/* ─────────── 속성 아이콘 (5종) ─────────── */
ART.elIcon = function(el){
  const k = ART_IMG.el.indexOf(el) >= 0 ? el : 'physical';
  return _artImg('el_' + k, 'el-img');
};

/* ─────────── 장비 일러스트 (15종 유형 — v5-10 투구·장갑 전용 아이콘 추가) ─────────── */
const ITEM_KIND = {
  weapon(nm){ const n = nm||''; if(/도끼/.test(n)) return 'axe'; if(/창/.test(n)) return 'spear'; if(/철퇴|파쇄봉/.test(n)) return 'mace'; if(/낫/.test(n)) return 'scythe'; if(/단검|갈퀴|이빨/.test(n)) return 'dagger'; return 'sword'; },
  helm(nm){ return 'helm'; },
  armor(nm){ return /로브|예복|누더기|조끼/.test(nm||'')? 'robe' : 'plate'; },
  gloves(nm){ return 'gloves'; },
  acc(nm){ const n = nm||''; if(/반지/.test(n)) return 'ring'; if(/성배/.test(n)) return 'chalice'; if(/왕관/.test(n)) return 'crown'; if(/열쇠/.test(n)) return 'key'; return 'amulet'; }
};
const ITEM_KINDS = ['sword','axe','spear','mace','scythe','dagger','helm','plate','robe','gloves','ring','amulet','chalice','crown','key'];
/* v5-10 — 투구·장갑은 전용 원화(eq_helm·eq_gloves), 나머지는 item_<유형> */
function itemArtFile(kind){ return (kind==='helm' || kind==='gloves') ? 'eq_'+kind : 'item_'+kind; }
/* opts.col2 — 고유(★★★★★) 장비의 이중 광택(진홍+황금) 링 + 오라 */
ART.item = function(slot, col, nm, opts){
  col = col || '#d8d0e2';
  opts = opts || {};
  const col2 = opts.col2 || null;
  let kind = (ITEM_KIND[slot] || ITEM_KIND.weapon)(nm);
  if(ITEM_KINDS.indexOf(kind) < 0) kind = 'sword';
  const aura = `radial-gradient(circle at 50% 50%, ${col}cc 0%, ${col}55 42%, ${col}14 66%, transparent 78%)`;
  const ring = col2 ? `<span class="ia-ring" style="border-color:${col2};box-shadow:0 0 10px ${col2}cc, inset 0 0 9px ${col2}77"></span>` : '';
  return `<span class="item-art${col2? ' uq' : ''}"><span class="ia-aura" style="background:${aura}"></span>${ring}<img class="art-img item-img" src="img/${itemArtFile(kind)}.webp" alt="" draggable="false" decoding="async"></span>`;
};

/* ─────────── 작은 UI 아이콘 ─────────── */
ART.soul = `<img class="art-img soul-img" src="img/ui_soul.webp" alt="" draggable="false">`;
ART.pip = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12,2 L20,5 L20,12 C20,17 16,20 12,22 C8,20 4,17 4,12 L4,5 Z" fill="#8fe3f6" stroke="#e8fbff" stroke-width="1.6"/></svg>`;
ART.seal = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="#b07df0" stroke="#1a1026" stroke-width="1.5"/><path d="M8,10 L8,7 C8,4 16,4 16,7 L16,10" fill="none" stroke="#b07df0" stroke-width="2.5"/></svg>`;
ART.lock = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="#c9c0d6" stroke="#14101b" stroke-width="1.5"/><path d="M8,10 L8,7 C8,4 16,4 16,7 L16,10" fill="none" stroke="#c9c0d6" stroke-width="2.5"/></svg>`;
ART.titleSkull = _artImg('title_skull', 'skull-img');

/* ─────────── 배경 ─────────── */
ART.stageBg = function(){ return _artImg('bg_stage', 'stage-bg-img'); };
ART.towerBg = function(){ return _artImg('bg_tower', 'tower-bg-img'); };
