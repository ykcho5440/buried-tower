'use strict';
/* ═══════════ Web Audio — 다크판타지 사운드 ═══════════
   필터링된 노이즈 버스트(칼날·살/갑옷 타격·돌가루·바람)
   + 깊은 저음 서브 타격(둔탁한 쿵)
   + 짧은 금속성 쇠소리 / 낮은 종소리(방벽·보호막·보스·한계돌파·사망)
   경쾌한 8비트/상승 피치 효과음은 없다.
   마스터 게인 + 컴프레서 + 최소 재생 간격(throttle)으로 3x 연타에도 찌그러짐을 막는다. */
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let on = true;
  const last = {};
  let lastAny = 0;
  const MIN = { click:45, step:70, hit:60, crit:85, block:110, shield:120, heal:150, poison:130, agony:260, levelup:220, boss:700, coin:90, death:450, flee:180, secret:350 };

  function ensure(){
    if(!on) return null;
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      if(!ctx){
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.72;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 9;
        comp.attack.value = 0.003; comp.release.value = 0.22;
        master.connect(comp); comp.connect(ctx.destination);
      }
      if(ctx.state === 'suspended') ctx.resume();
      return ctx;
    }catch(e){ return null; }
  }
  function ready(name){
    const c = ensure(); if(!c) return null;
    const now = (typeof performance !== 'undefined'? performance.now() : Date.now());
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
    for(let i=0;i<len;i++) d[i] = Math.random()*2 - 1;
    noiseBuf = buf; return buf;
  }
  /* 필터링된 노이즈 버스트 — 칼 베기 · 타격 · 돌가루 · 어두운 바람 */
  function nz(opts){
    const c = opts.c; if(!c) return;
    try{
      const t0 = c.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.15;
      const src = c.createBufferSource(); src.buffer = noiseBuffer(c);
      src.playbackRate.value = opts.rate || 1;
      const f = c.createBiquadFilter(); f.type = opts.type || 'bandpass';
      f.frequency.setValueAtTime(Math.max(30, opts.freq || 900), t0);
      if(opts.freqTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqTo), t0 + dur);
      f.Q.value = (opts.q == null? 0.9 : opts.q);
      const g = c.createGain();
      const v = (opts.vol == null? 0.25 : opts.vol);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + (opts.attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0, Math.random()*0.8); src.stop(t0 + dur + 0.05);
    }catch(e){}
  }
  /* 깊은 저음 서브 — 둔탁한 쿵 · 바닥 울림 (피치는 내려가기만 한다) */
  function sub(opts){
    const c = opts.c; if(!c) return;
    try{
      const t0 = c.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.18;
      const o = c.createOscillator(); o.type = opts.type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, opts.freq || 90), t0);
      if(opts.freqTo) o.frequency.exponentialRampToValueAtTime(Math.max(18, opts.freqTo), t0 + dur);
      const g = c.createGain();
      const v = (opts.vol == null? 0.4 : opts.vol);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + (opts.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let tail = g;
      if(opts.lp){
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opts.lp;
        g.connect(lp); tail = lp;
      }
      o.connect(g); tail.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    }catch(e){}
  }
  /* 짧은 금속성 쇠소리 / 낮은 종소리 — 비조화 배음(1, 1.47, 2.09, 2.76 …) */
  function met(opts){
    const c = opts.c; if(!c) return;
    try{
      const base = opts.freq || 220;
      const parts = opts.parts || [1, 1.47, 2.09, 2.76];
      const dur = opts.dur || 0.3;
      const v = (opts.vol == null? 0.12 : opts.vol);
      const t0 = c.currentTime + (opts.delay || 0);
      parts.forEach((p, i)=>{
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(base * p, t0);
        const g = c.createGain();
        const pv = v / (1 + i * 0.55);
        const pd = dur / (1 + i * 0.35);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pv), t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + pd);
        o.connect(g); g.connect(master);
        o.start(t0); o.stop(t0 + pd + 0.05);
      });
    }catch(e){}
  }
  return {
    get on(){ return on; },
    setOn(v){ on = !!v; if(on) ensure(); },
    unlock(){ ensure(); },
    click(){ const c = ready('click'); if(!c) return; nz({c, dur:.035, vol:.055, freq:420, freqTo:200, type:'lowpass', q:.7}); sub({c, freq:96, freqTo:68, dur:.05, vol:.05}); },
    step(){ const c = ready('step'); if(!c) return; sub({c, freq:80, freqTo:44, dur:.12, vol:.22}); nz({c, dur:.09, vol:.07, freq:240, type:'lowpass'}); },
    hit(){ const c = ready('hit'); if(!c) return;
      nz({c, dur:.1, vol:.24, freq:2100, freqTo:480, type:'bandpass', q:1.1});
      sub({c, freq:118, freqTo:40, dur:.18, vol:.44});
      nz({c, dur:.09, vol:.15, freq:280, type:'lowpass', delay:.015});
    },
    crit(){ const c = ready('crit'); if(!c) return;
      nz({c, dur:.14, vol:.3, freq:3200, freqTo:560, type:'bandpass', q:1.4});
      met({c, freq:168, dur:.26, vol:.08, parts:[1, 1.52, 2.31]});
      sub({c, freq:96, freqTo:28, dur:.32, vol:.54});
      nz({c, dur:.17, vol:.12, freq:170, type:'lowpass', delay:.03});
    },
    block(){ const c = ready('block'); if(!c) return;
      met({c, freq:330, dur:.24, vol:.17, parts:[1, 1.47, 2.09, 2.76, 3.9]});
      nz({c, dur:.06, vol:.12, freq:2600, freqTo:880, type:'bandpass', q:1.6});
      sub({c, freq:122, freqTo:52, dur:.15, vol:.3});
    },
    shield(){ const c = ready('shield'); if(!c) return;
      met({c, freq:186, dur:.32, vol:.1, parts:[1, 2, 3]});
      sub({c, freq:110, freqTo:80, dur:.24, vol:.13, type:'triangle', lp:500});
    },
    heal(){ const c = ready('heal'); if(!c) return;
      sub({c, freq:130.8, dur:.5, vol:.15, attack:.12});
      sub({c, freq:196, dur:.46, vol:.08, attack:.14, delay:.04});
      nz({c, dur:.42, vol:.04, freq:520, freqTo:200, type:'lowpass', attack:.12});
    },
    poison(){ const c = ready('poison'); if(!c) return;
      sub({c, freq:94, freqTo:62, dur:.3, vol:.17, type:'triangle'});
      nz({c, dur:.22, vol:.09, freq:430, freqTo:150, type:'lowpass', q:2});
    },
    agony(){ const c = ready('agony'); if(!c) return;
      sub({c, freq:72, freqTo:22, dur:.78, vol:.6});
      nz({c, dur:.66, vol:.34, freq:950, freqTo:110, type:'lowpass'});
      nz({c, dur:.26, vol:.2, freq:2200, freqTo:280, type:'bandpass', q:.8, delay:.02});
      met({c, freq:108, dur:.9, vol:.12, parts:[1, 1.41, 2.07, 2.98], delay:.05});
    },
    levelup(){ const c = ready('levelup'); if(!c) return;
      met({c, freq:146.8, dur:.6, vol:.14, parts:[1, 2.01, 2.99, 4.1]});
      met({c, freq:220, dur:.5, vol:.07, parts:[1, 2.0, 3.0], delay:.08});
      nz({c, dur:.45, vol:.05, freq:600, freqTo:180, type:'lowpass', attack:.05});
    },
    boss(){ const c = ready('boss'); if(!c) return;
      sub({c, freq:55, dur:1.25, vol:.3, type:'sawtooth', attack:.12, lp:340});
      sub({c, freq:82.4, dur:1.15, vol:.16, type:'sawtooth', attack:.15, lp:420, delay:.05});
      nz({c, dur:1.1, vol:.16, freq:260, freqTo:80, type:'lowpass', attack:.1});
      met({c, freq:73.4, dur:1.4, vol:.16, parts:[1, 1.5, 2.0, 2.66], delay:.35});
    },
    coin(){ const c = ready('coin'); if(!c) return;
      met({c, freq:520, dur:.12, vol:.1, parts:[1, 1.58, 2.42]});
      met({c, freq:390, dur:.16, vol:.07, parts:[1, 1.51, 2.13], delay:.05});
      nz({c, dur:.04, vol:.05, freq:1500, type:'highpass'});
    },
    death(){ const c = ready('death'); if(!c) return;
      sub({c, freq:112, freqTo:26, dur:1.5, vol:.5, type:'sawtooth', attack:.02, lp:300});
      nz({c, dur:1.4, vol:.22, freq:700, freqTo:80, type:'lowpass'});
      met({c, freq:87.3, dur:1.8, vol:.16, parts:[1, 1.5, 2.02, 2.7], delay:.15});
    },
    flee(){ const c = ready('flee'); if(!c) return;
      nz({c, dur:.32, vol:.2, freq:700, freqTo:170, type:'bandpass', q:.7});
      sub({c, freq:100, freqTo:58, dur:.2, vol:.1});
    },
    secret(){ const c = ready('secret'); if(!c) return;
      met({c, freq:196, dur:.8, vol:.13, parts:[1, 1.5, 2.0, 2.6, 3.4]});
      nz({c, dur:.5, vol:.1, freq:520, freqTo:150, type:'bandpass', q:.5, delay:.05});
      sub({c, freq:98, freqTo:64, dur:.42, vol:.16});
    },
  };
})();
