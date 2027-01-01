/* 죽은 자들의 탑 — 오프라인 서비스 워커 (모두 상대 경로: /buried-tower/ 서브패스 대응)
   v5-11: 코드(HTML·JS·CSS·manifest)는 network-first — 업데이트 즉시 반영 · 미디어(webp·mp3·png)는 cache-first
   v5-14: 영웅 크기 확대(148×138)·일반 몹 176×156·보스/재앙 204×190 정면 대치 구도
   v5-15: 사망 원인 리포트(적 초상화·결정타 박스·직전 로그 4줄) — 캐시 이름만 갱신
   v5-16: 직업 4종(암살자·네크로맨서·뱀파이어·발키리) 원화 h_*.webp 프리캐시 + 부품 20종·5칸·확정 강화 Lv.5
   v5-17: 스킬 등급 전수 리밸런스(59종) · 흡혈 설명문 수정 — 캐시 이름만 갱신
   v5-18: 심층 QA 버그수정(적 기술 순환·반사 처치 레이스·쓰나미·레벨 스케일·전투 규칙·계약·문구) — 캐시 이름만 갱신 */
const CACHE = 'buried-tower-v5-18';
const ASSETS = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/data.js', './js/art.js', './js/skill-icons.js', './js/audio.js',
  './js/fx.js', './js/game.js',
  './audio/bgm_title.mp3', './audio/bgm_dungeon.mp3', './audio/bgm_cathedral.mp3',
  './audio/bgm_abyss.mp3', './audio/bgm_boss.mp3', './audio/bgm_finalboss.mp3',
  './icons/icon-192.png', './icons/icon-512.png',
  './img/bg_stage.webp', './img/bg_tower.webp', './img/el_holy.webp', './img/el_magic.webp',
  './img/el_physical.webp', './img/el_pierce.webp', './img/el_poison.webp', './img/eq_gloves.webp', './img/eq_helm.webp', './img/foe_armor.webp',
  './img/foe_bat.webp', './img/foe_duke.webp', './img/foe_eldritch.webp', './img/foe_ghoul.webp',
  './img/foe_hound.webp', './img/foe_king.webp', './img/foe_king_t.webp', './img/foe_lich.webp',
  './img/foe_paladin.webp', './img/foe_skeleton.webp', './img/foe_spider.webp', './img/foe_towerlord.webp',
  './img/foe_wraith.webp', './img/h_assassin.webp', './img/h_necromancer.webp', './img/h_valkyrie.webp', './img/h_vampire.webp',
  './img/hero_dragoon.webp', './img/hero_hunter.webp', './img/hero_mage.webp',
  './img/hero_priest.webp', './img/hero_saintess.webp', './img/hero_warrior.webp', './img/item_amulet.webp',
  './img/item_axe.webp', './img/item_chalice.webp', './img/item_crown.webp', './img/item_dagger.webp',
  './img/item_key.webp', './img/item_mace.webp', './img/item_plate.webp', './img/item_ring.webp',
  './img/item_robe.webp', './img/item_scythe.webp', './img/item_spear.webp', './img/item_sword.webp',
  './img/room_altar.webp', './img/room_battle.webp', './img/room_bonfire.webp', './img/room_boss.webp',
  './img/room_calamity.webp', './img/room_corpse.webp', './img/room_elite.webp', './img/room_gate.webp',
  './img/room_rest.webp', './img/room_treasure.webp', './img/skills_a.webp', './img/skills_b.webp',
  './img/skills_c.webp', './img/skills_d.webp', './img/title_skull.webp', './img/ui_soul.webp',
];

/* 캐시 키는 쿼리스트링(?v=5.18)을 뺀 경로로 정규화 — 버전이 올라가도 오프라인 캐시 히트 유지 */
function canon(url){
  try{ const u = new URL(url, self.location.href); u.search = ''; u.hash = ''; return u.href; }catch(e){ return url; }
}
/* network-first 대상: 문서 이동 · html · js · css · manifest.json */
function isCodeRequest(req){
  if(req.mode === 'navigate') return true;
  let p = '';
  try{ p = new URL(req.url).pathname; }catch(e){ return false; }
  return /\.(html|js|css)$/i.test(p) || /manifest\.json$/i.test(p) || p.endsWith('/');
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;

  if(isCodeRequest(req)){
    /* Network-first: 온라인이면 항상 최신 코드, 실패(오프라인) 시에만 캐시 폴백 */
    e.respondWith(
      fetch(req, {cache: 'no-store'}).then(res => {
        if(res && res.status === 200 && res.type === 'basic'){
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(canon(req.url), copy));
        }
        return res;
      }).catch(() => caches.match(req, {ignoreSearch: true}).then(hit => {
        if(hit) return hit;
        if(req.mode === 'navigate') return caches.match('./index.html');
        return caches.match(canon(req.url)).then(h2 => h2 || Response.error());
      }))
    );
    return;
  }

  /* Cache-first: webp · mp3 · png 등 무거운 정적 미디어 */
  e.respondWith(
    caches.match(req, {ignoreSearch: true}).then(hit => {
      if(hit) return hit;
      return fetch(req).then(res => {
        if(res && res.status === 200 && res.type === 'basic'){
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(canon(req.url), copy));
        }
        return res;
      }).catch(() => Response.error());
    })
  );
});
