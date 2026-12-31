/* 죽은 자들의 탑 — 오프라인 서비스 워커 (모두 상대 경로: /buried-tower/ 서브패스 대응) */
const CACHE = 'buried-tower-v5-10';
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
  './img/foe_wraith.webp', './img/hero_dragoon.webp', './img/hero_hunter.webp', './img/hero_mage.webp',
  './img/hero_priest.webp', './img/hero_saintess.webp', './img/hero_warrior.webp', './img/item_amulet.webp',
  './img/item_axe.webp', './img/item_chalice.webp', './img/item_crown.webp', './img/item_dagger.webp',
  './img/item_key.webp', './img/item_mace.webp', './img/item_plate.webp', './img/item_ring.webp',
  './img/item_robe.webp', './img/item_scythe.webp', './img/item_spear.webp', './img/item_sword.webp',
  './img/room_altar.webp', './img/room_battle.webp', './img/room_bonfire.webp', './img/room_boss.webp',
  './img/room_calamity.webp', './img/room_corpse.webp', './img/room_elite.webp', './img/room_gate.webp',
  './img/room_rest.webp', './img/room_treasure.webp', './img/skills_a.webp', './img/skills_b.webp',
  './img/skills_c.webp', './img/skills_d.webp', './img/title_skull.webp', './img/ui_soul.webp',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;
  const isNav = req.mode === 'navigate';
  e.respondWith(
    caches.match(req, {ignoreSearch: true}).then(hit => {
      if(hit) return hit;
      return fetch(req).then(res => {
        if(res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => isNav ? caches.match('./index.html') : caches.match('./index.html'));
    })
  );
});
