'use strict';
/* ═══════════════════════════════════════════════════════════════════════════
   《죽은 자들의 탑》 — 사운드 엔진 (v5-8 · 다크판타지 BGM 6곡 + 성당 리버브 SFX)

   · BGM  : 6곡 — bgm_title(탑의 테마) · bgm_dungeon(지하묘지) · bgm_cathedral(피의 성당)
            · bgm_abyss(심연) · bgm_boss(보스 격전) · bgm_finalboss(최종보스 종말)
            72초 심리스 루프 · 64 kbps 스테레오
            씬(title·dungeon·cathedral·abyss·boss·finalboss·dead) 전환 크로스페이드 · 강타 시 자동 덕킹
            첫 사용자 터치에서 언락(Android Chrome/WebView 자동재생 규칙)
   · SFX  : Web Audio 합성 + 성당 컨볼루션 리버브(ConvolverNode + 생성 IR)
            다층 합성(칼날 + 강철 울림 + 저음 충격 + 잔향)
            경쾌한 8비트·상승 피치 효과음은 없다 — 전부 어둡고 묵직하게.
   · 설정 : bt_sound_v1 = SFX 온/오프(기존 키 그대로) · bt_bgm_v1 = BGM 온/오프(신규)
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─────────────────────────── BGM 플레이어 ─────────────────────────── */
const BGM = (() => {
  const SRC = {
    title: 'audio/bgm_title.mp3', dungeon: 'audio/bgm_dungeon.mp3', cathedral: 'audio/bgm_cathedral.mp3',
    abyss: 'audio/bgm_abyss.mp3', boss: 'audio/bgm_boss.mp3', finalboss: 'audio/bgm_finalboss.mp3',
  };
  /* 씬별 트랙·음량·속도 — dead 는 던전 곡을 느리고 낮게 끌어 정적을 만든다 */
  const SCENE = {
    title:     { tr: 'title',     vol: 0.45, rate: 1.00, pitch: true  },
    dungeon:   { tr: 'dungeon',   vol: 0.48, rate: 1.00, pitch: true  },
    cathedral: { tr: 'cathedral', vol: 0.50, rate: 1.00, pitch: true  },
    abyss:     { tr: 'abyss',     vol: 0.50, rate: 1.00, pitch: true  },
    boss:      { tr: 'boss',      vol: 0.60, rate: 1.00, pitch: true  },
    finalboss: { tr: 'finalboss', vol: 0.64, rate: 1.00, pitch: true  },
    dead:      { tr: 'dungeon',   vol: 0.44, rate: 0.80, pitch: false },
  };
  const FADE_IN = 1.3, FADE_OUT = 0.7;
  const els = {};
  let cur = null, on = true, unlocked = false;
  let duckMul = 1, duckSec = 0.6;
  let timer = null, lastT = 0;

  function nowMs(){ return (typeof performance !== 'undefined' ? performance.now() : Date.now()); }
  function clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function elFor(tr){
    if(els[tr]) return els[tr];
    const a = new Audio();
    a.preload = 'auto';
    a.loop = true;
    a.volume = 0;
    a.src = SRC[tr];
    a._fade = 0; a._target = 0; a._dur = FADE_IN; a._vol = 0.45;
    els[tr] = a;
    return a;
  }
  function setRate(a, sc){
    try{
      a.preservesPitch = !!sc.pitch;
      a.webkitPreservesPitch = !!sc.pitch;
      a.playbackRate = sc.rate;
    }catch(e){}
  }
  function playEl(a){
    if(!on || !unlocked || !a) return;
    try{
      if(a.paused){
        const p = a.play();
        if(p && p.catch) p.catch(()=>{});
      }
    }catch(e){}
  }
  function tick(){
    const t = nowMs();
    const dt = Math.min(0.15, Math.max(0.001, (t - lastT) / 1000)); lastT = t;
    let busy = duckMul < 1;
    for(const k in els){
      const a = els[k];
      if(a._fade !== a._target){
        const st = dt / a._dur;
        a._fade = a._fade < a._target ? Math.min(a._target, a._fade + st) : Math.max(a._target, a._fade - st);
        busy = true;
      }
      if(a._target === 0 && a._fade <= 0.001 && !a.paused){
        try{ a.pause(); }catch(e){}
      }
      const v = on ? clamp01(a._vol * a._fade * duckMul) : 0;
      if(Math.abs(a.volume - v) > 0.002){ try{ a.volume = v; }catch(e){} }
    }
    if(duckMul < 1){
      duckMul = Math.min(1, duckMul + dt / Math.max(0.05, duckSec));
      busy = true;
    }
    if(!busy && timer){ clearInterval(timer); timer = null; }
  }
  function kick(){
    if(timer) return;
    lastT = nowMs();
    timer = setInterval(tick, 40);
  }
  function setScene(name){
    if(!SCENE[name]){ stop(); return; }
    if(cur === name) return;
    cur = name;
    const sc = SCENE[name];
    const a = elFor(sc.tr);
    a._vol = sc.vol;
    a._target = 1;
    a._dur = FADE_IN;
    if(a._fade <= 0) a._fade = 0.0001;
    setRate(a, sc);
    for(const k in els){ const o = els[k]; if(o !== a && o._target !== 0){ o._target = 0; o._dur = FADE_OUT; } }
    playEl(a);
    kick();
  }
  function stop(){
    cur = null;
    for(const k in els){ els[k]._target = 0; els[k]._dur = FADE_OUT; }
    kick();
  }
  function setOn(v){
    on = !!v;
    if(!on){
      for(const k in els){ const a = els[k]; a._target = 0; a._fade = 0; a._vol = 0; try{ a.pause(); a.volume = 0; }catch(e){} }
      if(timer){ clearInterval(timer); timer = null; }
    } else if(cur && unlocked){
      const sc = SCENE[cur], a = els[sc.tr];
      if(a){ a._vol = sc.vol; a._target = 1; a._dur = FADE_IN; setRate(a, sc); playEl(a); kick(); }
    }
  }
  function unlock(){
    unlocked = true;
    for(const k in SRC) elFor(k);              // 6곡 미리 로드(재생은 씬이 있을 때만)
    if(!on || !cur) return;
    const sc = SCENE[cur], a = els[sc.tr];
    if(a){
      if(a._target !== 1){ a._target = 1; a._dur = FADE_IN; a._vol = sc.vol; }
      setRate(a, sc);
      playEl(a);
      kick();
    }
  }
  function duck(amount, sec){
    if(!on || !cur) return;
    const m = clamp01(1 - amount);
    if(m < duckMul) duckMul = m;
    duckSec = sec || 0.6;
    kick();
  }
  return {
    setScene, stop, setOn, unlock, duck,
    get on(){ return on; }, get scene(){ return cur; }, get unlocked(){ return unlocked; },
    get level(){ return duckMul; },
    _els: els, _tick: tick,
  };
})();

/* ─────────────────────────── SFX 신시사이저 ─────────────────────────── */
const SFX = (() => {
  let ctx = null, master = null, sfxBus = null, revIn = null;
  let noiseBuf = null;
  let on = true, unlocked = false;
  const last = {};
  let lastAny = 0;
  const MIN = { click:45, step:70, hit:55, crit:80, block:110, shield:130, heal:160, poison:130, agony:260, levelup:220, boss:700, coin:90, death:450, flee:180, secret:350 };

  /* 콘볼루션 리버브 IR 생성 — RT60 2.2초의 어두운 성당 잔향 (스테레오, 좌우 초기반사 다름) */
  function buildIR(c){
    const sr = c.sampleRate;
    const RT = 2.2, LEN_S = 2.45;
    const len = Math.floor(sr * LEN_S);
    const buf = c.createBuffer(2, len, sr);
    const pd = Math.floor(sr * 0.02);                    // 20ms 프리딜레이
    const decayRate = 6.9 / RT;
    const tapsL = [0.023, 0.037, 0.052, 0.071, 0.097, 0.131];
    for(let ch = 0; ch < 2; ch++){
      const d = buf.getChannelData(ch);
      const taps = ch === 0 ? tapsL : tapsL.map((t, i)=> t + 0.0031 + (i % 3) * 0.0011);
      let y1 = 0, y2 = 0, env = 1, a = 0.3;
      const envStep = Math.exp(-decayRate / sr);
      for(let i = pd; i < len; i++){
        const tt = (i - pd) / sr;
        if(((i - pd) & 63) === 0){                       // 64샘플마다 컷오프를 내려 어두운 꼬리로
          const fc = 5600 * Math.exp(-tt * 0.95) + 820;
          a = 1 - Math.exp(-2 * Math.PI * fc / sr);
        }
        const n = Math.random() * 2 - 1;
        y1 += a * (n - y1); y2 += a * (y1 - y2);         // 2극 저역 필터
        env *= envStep;
        const fadeTail = 1 - tt / LEN_S;
        d[i] = y2 * env * (fadeTail > 0 ? fadeTail : 0);
      }
      taps.forEach((tap, k)=>{                           // 초기 반사
        const idx = pd + Math.floor(tap * sr);
        if(idx < len) d[idx] += (k % 2 ? -1 : 1) * 0.45 * Math.exp(-k * 0.38);
      });
      /* 채널별 에너지 정규화(목표 진폭 이득 ≈ 0.8) */
      let e = 0;
      for(let i = 0; i < len; i++) e += d[i] * d[i];
      const sc = 0.8 / Math.sqrt(e || 1);
      for(let i = 0; i < len; i++) d[i] *= sc;
    }
    return buf;
  }

  function ensure(){
    if(!on) return null;
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      if(!ctx){
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.82;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 7;
        comp.attack.value = 0.003; comp.release.value = 0.24;
        master.connect(comp); comp.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = 1;
        sfxBus.connect(master);
        /* 성당 리버브 버스: revIn → convolver → revOut → master */
        const conv = ctx.createConvolver();
        conv.normalize = false;
        conv.buffer = buildIR(ctx);
        revIn = ctx.createGain(); revIn.gain.value = 1;
        const revOut = ctx.createGain(); revOut.gain.value = 1.1;
        revIn.connect(conv); conv.connect(revOut); revOut.connect(master);
      }
      if(ctx.state === 'suspended'){ try{ ctx.resume(); }catch(e){} }
      return ctx;
    }catch(e){ return null; }
  }
  function ready(name){
    const c = ensure(); if(!c) return null;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if(last[name] && now - last[name] < (MIN[name] || 50)) return null;
    if(now - lastAny < 28) return null;
    last[name] = now; lastAny = now;
    return c;
  }
  function noiseBuffer(c){
    if(noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    const len = Math.floor(c.sampleRate * 1.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf; return buf;
  }
  /* 드라이(sfxBus) + 선택적 리버브 센드(send 0..1)로 연결 */
  function route(node, send){
    node.connect(sfxBus);
    if(send && send > 0 && revIn){
      const s = ctx.createGain(); s.gain.value = send;
      node.connect(s); s.connect(revIn);
    }
  }
  function duck(amount, sec){ try{ BGM.duck(amount, sec); }catch(e){} }

  /* 필터링된 노이즈 버스트 — 칼날 · 충격 · 뼈 크랙 · 성당의 바람 */
  function nz(o){
    const c = o.c; if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const dur = o.dur || 0.15;
      const src = c.createBufferSource(); src.buffer = noiseBuffer(c);
      src.playbackRate.value = o.rate || 1;
      const f = c.createBiquadFilter(); f.type = o.type || 'bandpass';
      f.frequency.setValueAtTime(Math.max(30, o.freq || 900), t0);
      if(o.freqTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.freqTo), t0 + dur * (o.sweepAt || 1));
      f.Q.value = (o.q == null ? 0.9 : o.q);
      const g = c.createGain();
      const v = (o.vol == null ? 0.25 : o.vol);
      const atk = (o.attack || 0.004);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + atk);
      if(o.hold) g.gain.setValueAtTime(Math.max(0.0002, v), t0 + atk + o.hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g);
      route(g, o.send == null ? 0.28 : o.send);
      src.start(t0, Math.random() * 0.9); src.stop(t0 + dur + 0.05);
    }catch(e){}
  }
  /* 저음 진동 — 둔탁한 쿵 · 서브 드롭 (피치는 내려가기만 한다) */
  function sub(o){
    const c = o.c; if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const dur = o.dur || 0.18;
      const osc = c.createOscillator(); osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, o.freq || 90), t0);
      if(o.freqTo) osc.frequency.exponentialRampToValueAtTime(Math.max(18, o.freqTo), t0 + dur * (o.sweepAt || 1));
      const g = c.createGain();
      const v = (o.vol == null ? 0.4 : o.vol);
      const atk = (o.attack || 0.008);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + atk);
      if(o.hold) g.gain.setValueAtTime(Math.max(0.0002, v), t0 + atk + o.hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let tail = g;
      if(o.lp){
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; lp.Q.value = o.q || 0.7;
        g.connect(lp); tail = lp;
      }
      osc.connect(g); route(tail, o.send == null ? 0.12 : o.send);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    }catch(e){}
  }
  /* 금속·종 — 비조화 배음(1, 1.47, 2.09, 2.76 …) + 선택적 비팅(느린 맥놀이) */
  function met(o){
    const c = o.c; if(!c) return;
    try{
      const base = o.freq || 220;
      const parts = o.parts || [1, 1.47, 2.09, 2.76];
      const gains = o.gains || null;
      const dur = o.dur || 0.3;
      const v = (o.vol == null ? 0.12 : o.vol);
      const t0 = c.currentTime + (o.delay || 0);
      const send = o.send == null ? 0.4 : o.send;
      parts.forEach((p, i)=>{
        const pv = v * (gains ? gains[i] : 1 / (1 + i * 0.55));
        const pd = dur / (1 + i * 0.3);
        const mk = (mult, gmul)=>{
          const osc = c.createOscillator(); osc.type = o.type || 'sine';
          osc.frequency.setValueAtTime(base * p * mult, t0);
          const g = c.createGain();
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pv * gmul), t0 + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + pd);
          osc.connect(g); route(g, send);
          osc.start(t0); osc.stop(t0 + pd + 0.05);
        };
        mk(1, o.beat ? 0.72 : 1);
        if(o.beat) mk(1 + (o.beat === true ? 0.0024 : o.beat), 0.45);
      });
    }catch(e){}
  }
  /* ADSR 톤 — 오르간·바람·신음 */
  function tone(o){
    const c = o.c; if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const dur = o.dur || 0.4, atk = o.attack || 0.01, rel = o.release || 0.1;
      const v = (o.vol == null ? 0.1 : o.vol);
      const osc = c.createOscillator(); osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, o.freq || 220), t0);
      if(o.freqTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo), t0 + (o.glide || dur));
      let tail = osc;
      if(o.lp || o.lpQ){
        const lp = c.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(o.lp || 1200, t0);
        if(o.lpTo) lp.frequency.exponentialRampToValueAtTime(o.lpTo, t0 + dur + rel);
        lp.Q.value = o.q || 0.7;
        osc.connect(lp); tail = lp;
      }
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + atk);
      g.gain.setValueAtTime(Math.max(0.0002, v), t0 + Math.max(dur, atk + 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(dur, atk + 0.005) + rel);
      tail.connect(g); route(g, o.send == null ? 0.3 : o.send);
      osc.start(t0); osc.stop(t0 + dur + rel + 0.06);
    }catch(e){}
  }
  /* 화음 스웰 — 활현/오르간(디튠 톱니 + 삼각) 저역필터 스웰 */
  function chord(o){
    const c = o.c; if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const dur = o.dur || 0.8, atk = o.attack || 0.08, rel = o.release || 0.5;
      const vol = (o.vol == null ? 0.1 : o.vol);
      const notes = o.notes || []; if(!notes.length) return;
      const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = (o.q == null ? 0.7 : o.q);
      filt.frequency.setValueAtTime(Math.max(60, o.lp || 1200), t0);
      if(o.lpTo) filt.frequency.exponentialRampToValueAtTime(Math.max(60, o.lpTo), t0 + dur + rel);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
      g.gain.setValueAtTime(Math.max(0.0002, vol), t0 + Math.max(dur, atk + 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(dur, atk + 0.01) + rel);
      filt.connect(g); route(g, o.send == null ? 0.5 : o.send);
      const per = 1 / Math.sqrt(notes.length);
      notes.forEach((f)=>{
        const ng = c.createGain(); ng.gain.value = per; ng.connect(filt);
        const types = o.type ? [o.type] : ['sawtooth', 'triangle'];
        types.forEach((ty, k)=>{
          const osc = c.createOscillator(); osc.type = ty;
          osc.frequency.setValueAtTime(f * (k === 0 ? 0.9985 : 1.0015), t0);
          if(k === 1) osc.detune.value = 6;
          osc.connect(ng);
          osc.start(t0); osc.stop(t0 + dur + rel + 0.06);
        });
      });
    }catch(e){}
  }

  return {
    get on(){ return on; },
    get ctx(){ return ctx; },
    get unlocked(){ return unlocked; },
    setOn(v){ on = !!v; if(on && unlocked) ensure(); },
    unlock(){ unlocked = true; BGM.unlock(); if(on) ensure(); },
    setScene(n){ BGM.setScene(n); },
    bgm: BGM,

    /* ── UI: 돌을 톡 누르는 소리 (높은 삑삑거림 없음) ── */
    click(){
      const c = ready('click'); if(!c) return;
      nz({c, dur:.028, vol:.065, freq:1400, freqTo:520, type:'bandpass', q:1.1, send:.14});
      sub({c, freq:150, freqTo:92, dur:.05, vol:.065, send:.08});
    },
    step(){
      const c = ready('step'); if(!c) return;
      sub({c, freq:82, freqTo:42, dur:.13, vol:.2, send:.2});
      nz({c, dur:.09, vol:.055, freq:260, type:'lowpass', send:.22});
    },
    /* ── 검격: 무거운 칼날 + 강철 울림 + 내장을 때리는 저음 ── */
    hit(){
      const c = ready('hit'); if(!c) return;
      nz({c, dur:.13, vol:.3, freq:4200, freqTo:780, type:'bandpass', q:1.3, sweepAt:.7, send:.3});
      met({c, freq:610, dur:.3, vol:.038, parts:[1, 1.41, 2.09, 2.76, 3.93], send:.55, delay:.01});
      sub({c, freq:132, freqTo:36, dur:.2, vol:.46, send:.16});
      nz({c, dur:.11, vol:.17, freq:230, type:'lowpass', delay:.012, send:.2});
    },
    /* ── 치명타: 더 날카로운 칼날 + 큰 종 같은 강철 링 + 서브 드롭 + 히트스톱 핑 ── */
    crit(){
      const c = ready('crit'); if(!c) return;
      nz({c, dur:.17, vol:.36, freq:5400, freqTo:640, type:'bandpass', q:1.5, sweepAt:.65, send:.35});
      met({c, freq:440, dur:.5, vol:.055, parts:[1, 1.51, 2.31, 3.17, 4.66], send:.7, beat:.003, delay:.01});
      sub({c, freq:104, freqTo:25, dur:.4, vol:.56, send:.15});
      nz({c, dur:.2, vol:.15, freq:160, type:'lowpass', delay:.03, send:.25});
      met({c, freq:1568, dur:.12, vol:.032, parts:[1, 2.41], send:.45, delay:.045});
      duck(.38, .42);
    },
    /* ── 방벽: 깊게 공명하는 쇠방패 강타 + 성당 잔향 꼬리 ── */
    block(){
      const c = ready('block'); if(!c) return;
      met({c, freq:196, dur:.62, vol:.095, parts:[1, 1.47, 2.09, 2.76, 3.9, 5.2], send:.8, beat:.0026});
      met({c, freq:98, dur:.5, vol:.075, parts:[1, 2.01, 2.98], send:.5});
      nz({c, dur:.06, vol:.115, freq:2600, freqTo:800, type:'bandpass', q:1.6, send:.4});
      sub({c, freq:120, freqTo:46, dur:.2, vol:.32, send:.15});
    },
    /* ── 보호막: 은은한 성광의 화음 스웰 ── */
    shield(){
      const c = ready('shield'); if(!c) return;
      met({c, freq:186, dur:.45, vol:.07, parts:[1, 2, 3, 4.1], send:.65, beat:.002});
      tone({c, freq:220, freqTo:293.66, dur:.3, vol:.045, type:'triangle', attack:.07, release:.32, lp:900, send:.5});
      sub({c, freq:110, freqTo:82, dur:.26, vol:.11, type:'triangle', lp:520, send:.2});
    },
    /* ── 회복: 따뜻한 단소9도(Dm9) 활현 스웰 + 낮은 종 ── */
    heal(){
      const c = ready('heal'); if(!c) return;
      chord({c, notes:[146.83, 174.61, 220, 261.63, 329.63], dur:.5, attack:.15, release:.62, vol:.105, lp:1500, lpTo:720, send:.6});
      met({c, freq:523.25, dur:.7, vol:.028, parts:[1, 2, 2.99], send:.7, delay:.09});
      nz({c, dur:.5, vol:.028, freq:650, freqTo:220, type:'lowpass', attack:.15, send:.5});
    },
    /* ── 중독: 어두운 기포 + 내려앉는 신음 ── */
    poison(){
      const c = ready('poison'); if(!c) return;
      sub({c, freq:96, freqTo:58, dur:.32, vol:.16, type:'triangle', send:.2});
      nz({c, dur:.24, vol:.08, freq:440, freqTo:150, type:'bandpass', q:2.4, send:.25});
      tone({c, freq:210, freqTo:120, dur:.12, vol:.045, attack:.01, release:.1, send:.3, delay:.07});
      tone({c, freq:170, freqTo:92, dur:.12, vol:.04, attack:.01, release:.1, send:.3, delay:.15});
    },
    /* ── 단말마: 뼈가 부서지는 크랙 + 불씨 흩어짐 + 대지의 울림 ── */
    agony(){
      const c = ready('agony'); if(!c) return;
      sub({c, freq:76, freqTo:20, dur:.95, vol:.55, send:.2});
      nz({c, dur:.7, vol:.28, freq:1500, freqTo:90, type:'lowpass', attack:.006, send:.35});
      nz({c, dur:.028, vol:.15, freq:3200, type:'highpass', send:.3});
      nz({c, dur:.022, vol:.12, freq:2800, type:'bandpass', q:1.2, delay:.035, send:.3});
      nz({c, dur:.03, vol:.11, freq:3600, type:'bandpass', q:1.6, delay:.082, send:.3});
      nz({c, dur:.55, vol:.045, freq:5200, freqTo:2200, type:'bandpass', q:.6, attack:.03, delay:.04, send:.5});
      met({c, freq:108, dur:1.1, vol:.09, parts:[1, 1.41, 2.07, 2.98], send:.85, beat:.003, delay:.05});
      duck(.5, .9);
    },
    /* ── 레벨업: 장엄한 Dm 화음 스웰 + 은빛 종소리 ── */
    levelup(){
      const c = ready('levelup'); if(!c) return;
      chord({c, notes:[146.83, 220, 293.66, 349.23, 440], dur:.5, attack:.07, release:.78, vol:.115, lp:1800, lpTo:900, send:.6});
      met({c, freq:293.66, dur:.9, vol:.062, parts:[1, 2.01, 2.99, 4.1], send:.75, beat:.002, delay:.04});
      met({c, freq:440, dur:.7, vol:.04, parts:[1, 2.0, 3.0], send:.75, delay:.1});
    },
    /* ── 보스 등장: 동굴을 가르는 거대한 종 + 서브 드롭 + 불협 오르간 ── */
    boss(){
      const c = ready('boss'); if(!c) return;
      met({c, freq:65.41, dur:3.2, vol:.2, parts:[0.5, 1, 1.19, 1.5, 2, 2.67, 3.5, 4.1], send:1, beat:.0018});
      sub({c, freq:64, freqTo:22, dur:1.7, vol:.34, type:'sawtooth', attack:.03, lp:300, send:.3});
      nz({c, dur:1.5, vol:.15, freq:300, freqTo:70, type:'lowpass', attack:.16, send:.6});
      tone({c, freq:55, dur:1.9, vol:.085, type:'sawtooth', attack:.2, release:.8, lp:360, send:.6, delay:.05});
      tone({c, freq:58.27, dur:1.9, vol:.07, type:'sawtooth', attack:.22, release:.8, lp:360, send:.6, delay:.05});
      duck(.55, 1.5);
    },
    /* ── 영혼석: 어두운 금속 동전 소리 ── */
    coin(){
      const c = ready('coin'); if(!c) return;
      met({c, freq:587.33, dur:.16, vol:.055, parts:[1, 1.58, 2.42], send:.45, beat:.004});
      met({c, freq:440, dur:.2, vol:.042, parts:[1, 1.51, 2.13], send:.5, delay:.055, beat:.004});
      nz({c, dur:.035, vol:.03, freq:1700, type:'bandpass', q:1.4, send:.3});
      sub({c, freq:140, freqTo:80, dur:.06, vol:.055, send:.1});
    },
    /* ── 죽음: 거대한 장송 종 + 감음 화음(D·A♭·C♯) + 붕괴하는 저음 ── */
    death(){
      const c = ready('death'); if(!c) return;
      sub({c, freq:110, freqTo:24, dur:2.0, vol:.48, type:'sawtooth', attack:.02, lp:280, send:.3});
      nz({c, dur:1.8, vol:.2, freq:800, freqTo:60, type:'lowpass', attack:.01, send:.5});
      met({c, freq:87.31, dur:2.8, vol:.155, parts:[1, 1.5, 2.02, 2.7, 3.6], send:.95, beat:.002});
      chord({c, notes:[73.42, 103.83, 138.59], dur:1.0, attack:.35, release:1.2, vol:.09, lp:520, lpTo:260, send:.7, delay:.1});
      duck(.6, 1.8);
    },
    flee(){
      const c = ready('flee'); if(!c) return;
      nz({c, dur:.36, vol:.19, freq:950, freqTo:180, type:'bandpass', q:.7, send:.3});
      sub({c, freq:104, freqTo:54, dur:.24, vol:.11, send:.1});
    },
    /* ── 비밀/발견: 성당의 은밀한 종소리 ── */
    secret(){
      const c = ready('secret'); if(!c) return;
      met({c, freq:196, dur:1.3, vol:.11, parts:[1, 1.5, 2.0, 2.6, 3.4, 4.6], send:.85, beat:.0025});
      chord({c, notes:[196, 293.66, 392, 587.33], dur:.45, attack:.12, release:.8, vol:.045, lp:1600, send:.7});
      nz({c, dur:.55, vol:.055, freq:520, freqTo:150, type:'bandpass', q:.5, delay:.05, send:.5});
      sub({c, freq:98, freqTo:64, dur:.45, vol:.13, send:.15});
    },
  };
})();
