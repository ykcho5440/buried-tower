'use strict';
/* ═══════════════════════════════════════════════════════════════
   죽은 자들의 탑 — 스킬별 모션 · 이펙트 엔진 (순수 SVG/CSS, 이미지 0)
   · 47개 스킬 전부를 BT_SKFX에 명시 매핑(+ el/type 폴백)
   · 영웅 몸동작(.meWrap.m-*) · 적 공격 · 단말마 폭발
   · 모든 시간은 G.spd(1x/2x)로 나눠 자동 모드에서도 경쾌
   ───────────────────────────────────────────────────────────────
   다크판타지 유화/먹빛 톤 통일 리스타일
   · 평면 네온 도형 폐기 → 물결 왜곡(feTurbulence+feDisplacementMap)으로
     찢긴 붓자국, 그을음 연기, 잔불, 재·불티, 잉크 번짐으로 표현
   · 팔레트: 뼈빛 은회색 · 마른 핏빛 진홍 · 숯검정 · 낡은 황동/촛불 호박 ·
     차가운 강철 청회 · 회보라 석회 · 이끼빛 독안개 (네온/파스텔 금지)
   · 밝은 층은 screen, 검은 잉크·그을음은 multiply/normal 로 배경화와
     겹쳐 그려 몬스터·영웅·회랑 석벽이 이펙트 안에서도 보이게 한다
   ═══════════════════════════════════════════════════════════════ */

/* 스테이지 좌표계(viewBox 390×230) — HTML %와 1:1 대응(50%,46% = 적 중심 / 14.4%,76% = 영웅) */
const FXG = { hero:{x:56, y:176}, foe:{x:195, y:106} };
let _fxSeq = 0;
function fxId(){ return 'fx' + (++_fxSeq); }
function FX_SPD(){ return Math.max(0.6, (typeof G !== 'undefined' && G && G.spd) ? G.spd : 1); }
function FX_T(ms){ return (ms / FX_SPD() / 1000).toFixed(3) + 's'; }   // CSS 시간(초)
function FX_MS(ms){ return Math.ceil(ms / FX_SPD()) + 140; }            // 제거 타이머(ms)
function fxA(hex, a){
  const h = String(hex||'#ffffff').replace('#','');
  const n = h.length===3 ? h.split('').map(c=>c+c).join('') : h;
  const r = parseInt(n.slice(0,2),16)||0, g = parseInt(n.slice(2,4),16)||0, b = parseInt(n.slice(4,6),16)||0;
  return `rgba(${r},${g},${b},${a})`;
}

/* ─────────── 색 유틸 — 어떤 스킬 색이든 '오래된' 톤으로 깎는다 ─────────── */
function fxToHsl(hex){
  const h = String(hex||'#888888').replace('#','');
  const n = h.length===3 ? h.split('').map(c=>c+c).join('') : h.padEnd(6,'0');
  const r = parseInt(n.slice(0,2),16)/255, g = parseInt(n.slice(2,4),16)/255, b = parseInt(n.slice(4,6),16)/255;
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), l = (mx+mn)/2; let hh=0, s=0;
  if(mx!==mn){ const d=mx-mn; s = l>0.5 ? d/(2-mx-mn) : d/(mx+mn);
    hh = mx===r ? ((g-b)/d + (g<b?6:0)) : mx===g ? (b-r)/d + 2 : (r-g)/d + 4; hh/=6; }
  return { h: hh*360, s: s*100, l: l*100 };
}
function fxHsl2Hex(h,s,l){
  h=((h%360)+360)%360; s=Math.max(0,Math.min(100,s))/100; l=Math.max(0,Math.min(100,l))/100;
  const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2; let r=0,g=0,b=0;
  if(h<60){r=c;g=x;} else if(h<120){r=x;g=c;} else if(h<180){g=c;b=x;} else if(h<240){g=x;b=c;} else if(h<300){r=x;b=c;} else {r=c;b=x;}
  const to=v=>Math.round((v+m)*255).toString(16).padStart(2,'0');
  return '#'+to(r)+to(g)+to(b);
}
/* fxMute — 채도를 낮추고 밝기를 조여 낡고 어두운 색으로. 분홍·자홍은 진홍으로 당긴다 */
function fxMute(hex, sMul, lCap){
  const c = fxToHsl(hex);
  let h = c.h; if(h>=325 || h<=14) h = 3 + (h>=325? (h-325)*0.1 : h*0.1);
  let s = c.s * (sMul===undefined? 0.55 : sMul); s = Math.max(6, Math.min(64, s));
  let l = Math.min(c.l, lCap===undefined? 56 : lCap); if(l < 30) l = 30; if(l > 66) l = 66;
  return fxHsl2Hex(h, s, l);
}
function fxDark(hex, f){ const c=fxToHsl(hex); return fxHsl2Hex(c.h, c.s*0.9, Math.max(6, c.l*(f===undefined?0.55:f))); }
function fxLight(hex, f){ const c=fxToHsl(hex); return fxHsl2Hex(c.h, c.s*0.72, Math.min(88, c.l*(f===undefined?1.35:f))); }

/* 다크판타지 고정 팔레트 */
const FXP = {
  bone:'#d6c9ae', boneHi:'#f2ead4', boneDk:'#8f8368',
  blood:'#7a221c', bloodHi:'#a83a2b', ox:'#4a1416',
  ink:'#0b090b', soot:'#15110e', ash:'#2c2724', stone:'#8a857c', stoneDk:'#3a3734',
  steel:'#8ea2b2', steelHi:'#d5dfe4', slate:'#43586a', teal:'#3d6263',
  ember:'#bc5622', emberHi:'#e09a4c', char:'#7c2a15', amber:'#c58f45',
  violet:'#7a6e92', storm:'#7b93a8', bolt:'#eae4d2',
  moss:'#5e7038', gold:'#c9a35b', goldHi:'#e9d4a0', candle:'#d4a552',
  dust:'#d6c59b'
};

/* ─────────── DOM / SVG 껍데기 ─────────── */
function fxRoot(){ return document.getElementById('btFx'); }
function fxClear(){ const h = fxRoot(); if(h){ while(h.firstChild) h.removeChild(h.firstChild); } }
function fxAdd(html, lifeMs, cls){
  const h = fxRoot(); if(!h || !html) return null;
  const d = document.createElement('div');
  d.className = 'fxIt ' + (cls||'');
  d.innerHTML = html;
  h.appendChild(d);
  setTimeout(()=>{ if(d.parentNode) d.parentNode.removeChild(d); }, FX_MS(lifeMs));
  return d;
}
/* mode: '' 일반 / 'lit' 화면(screen) 합성 / 'dark' 곱하기(multiply) 합성 */
function fxDefs(){
  return `<defs>
    <filter id="fxRough" x="-18%" y="-30%" width="136%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.031 0.045" numOctaves="2" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="fxRoughS" x="-18%" y="-30%" width="136%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.085 0.11" numOctaves="2" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="fxDry" x="-15%" y="-35%" width="130%" height="170%">
      <feTurbulence type="fractalNoise" baseFrequency="0.028 0.11" numOctaves="3" seed="14" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.8 0 0 -0.85" result="m"/>
      <feComposite in="d" in2="m" operator="in"/>
    </filter>
    <filter id="fxSmoke" x="-40%" y="-50%" width="180%" height="200%">
      <feTurbulence type="fractalNoise" baseFrequency="0.016 0.022" numOctaves="3" seed="8" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="40" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="2.4"/>
    </filter>
    <filter id="fxFlame" x="-20%" y="-40%" width="140%" height="180%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02 0.055" numOctaves="3" seed="21" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="20" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="fxBlur" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="fxBlurS" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="1.6"/></filter>
  </defs>`;
}
function fxSvg(inner, mode){
  return `<svg class="fxSvg${mode? ' fx-'+mode : ''}" viewBox="0 0 390 230" preserveAspectRatio="none">${fxDefs()}${inner||''}</svg>`;
}

/* ─────────── 공통 HTML 조각 (연기·불티·고리) ─────────── */
function fxRing(xp, yp, size, col, delay, dur){
  const c = fxMute(col, .68, 62);
  return `<i class="fxRng" style="left:${xp}%;top:${yp}%;width:${size}px;height:${size}px;margin:${-size/2}px 0 0 ${-size/2}px;border-color:${fxA(c,.72)};box-shadow:0 0 9px ${fxA(c,.3)},inset 0 0 7px ${fxA(c,.18)};animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}"></i>`;
}
function fxGlowDiv(x, y, size, col, delay, dur){
  const c = fxMute(col, .66, 60);
  return `<i class="fxGlow" style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;margin:${-size/2}px 0 0 ${-size/2}px;background:radial-gradient(circle,${fxA(c,.3)} 0%,${fxA(c,.12)} 38%,transparent 68%);animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}"></i>`;
}
function fxImpactFlash(col, delay, dur){
  const c = fxMute(col, .66, 60);
  return `<i class="fxImpl" style="background:radial-gradient(ellipse 60% 56% at 50% 47%,${fxA(c,.22)} 0%,${fxA(fxDark(c,.55),.13)} 34%,transparent 62%);animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}"></i>`;
}
function fxEmbers(col, delay, n, xPct, yPct){
  n = n || 8; const c = fxMute(col, .68, 58); let s = '';
  for(let i=0;i<n;i++){
    const sz = 2.6 + (i%4)*1.3, x = (xPct===undefined? 40 : xPct) + (i*7.3)%22, y = (yPct===undefined? 42 : yPct) + (i*11)%16;
    const hi = i%3===0 ? FXP.emberHi : c;
    s += `<i class="fxEmb" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;background:radial-gradient(circle,${fxA(hi,.95)} 0%,${fxA(c,.7)} 45%,transparent 100%);animation-delay:${FX_T(delay + i*36)};animation-duration:${FX_T(520 + (i%3)*90)}"></i>`;
  }
  return s;
}
function fxBubbles(col, delay, cxPct, n){
  n = n || 6; cxPct = cxPct===undefined? 50 : cxPct; const c = fxMute(col, .6, 50); let s = '';
  for(let i=0;i<n;i++){
    const sz = 4 + (i%3)*3, x = cxPct - 9 + (i*5.5)%20, y = 52 - (i*7)%18;
    s += `<i class="fxBub" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;border-color:${fxA(c,.7)};box-shadow:0 0 4px ${fxA(c,.3)},inset 0 0 3px ${fxA(c,.4)};animation-delay:${FX_T(delay + i*50)};animation-duration:${FX_T(520)}"></i>`;
  }
  return s;
}
function fxMistDots(col, cls, n){
  n = n || 4; const c = fxMute(col, .58, 55); let s = '';
  for(let i=0;i<n;i++){
    const sz = 80 + i*14;
    s += `<i class="fxMist ${cls||''}" style="width:${sz}px;height:${sz}px;margin:${-sz/2}px 0 0 ${-sz/2}px;background:radial-gradient(circle,${fxA(c,.36)} 0%,${fxA(fxDark(c,.5),.2)} 45%,transparent 70%);animation-delay:${FX_T(i*70)};animation-duration:${FX_T(660)};animation-direction:${i%2? 'reverse':'normal'}"></i>`;
  }
  return s;
}
function fxBloodOrbs(col, n){
  const c = fxMute(col, .7, 52); let s = '';
  for(let i=0;i<n;i++){
    const sx = 50 + (i%3-1)*5, sy = 46 + (i%2)*3;
    const mx = 26 + (i*13)%18, my = 20 + (i*17)%20;
    const ex = 14.4 + (i%3-1)*1.6, ey = 70 + (i%2)*4;
    const sz = 7 + (i%3)*2.4;
    s += `<i class="fxOrb fxBlood" style="--x0:${sx}%;--y0:${sy}%;--xm:${mx}%;--ym:${my}%;--x1:${ex}%;--y1:${ey}%;width:${sz}px;height:${sz}px;margin:${-sz/2}px 0 0 ${-sz/2}px;background:radial-gradient(circle at 38% 36%,${fxA(FXP.boneHi,.9)} 0%,${fxA(fxLight(c,1.3),.9)} 22%,${fxA(c,.95)} 55%,${fxA(fxDark(c,.5),.85)} 82%,transparent 100%);box-shadow:0 0 5px ${fxA(c,.4)};animation-delay:${FX_T(i*26)};animation-duration:${FX_T(430)}"></i>`;
  }
  return s;
}
function fxPlusDivs(col, n){
  const c = fxMute(col, .6, 64); let s = '';
  for(let i=0;i<n;i++){
    const x = 5 + (i*7.3)%22 + (i%2)*2, y = 46 + ((i*37)%26), sz = 11 + (i%3)*4;
    s += `<b class="fxPlus" style="left:${x.toFixed(1)}%;top:${y}%;color:${c};font-size:${sz}px;text-shadow:0 0 6px ${fxA(c,.45)};animation-delay:${FX_T(i*70)};animation-duration:${FX_T(640)}">+</b>`;
  }
  return s;
}

/* ─────────── 공통 SVG 조각 ─────────── */
/* 찢긴 붓자국 베기 — 뼈빛 은회색 칼날 + 마른 핏빛 궤적 + 먹빛 밑그림 */
function fxBrushSlash(cx, cy, rot, sc, o){
  o = o || {};
  const id = fxId();
  const core = o.core || FXP.boneHi;
  const blood = o.blood || FXP.blood;
  const hi = fxLight(core, 1.15);
  const blade = 'M -128 -10 Q -6 -102 128 -24 Q 4 -86 -128 -10 Z';   // 가는 칼날 심
  const trail = 'M -120 4 Q -2 -80 126 -8 Q 6 -56 -112 20 Z';        // 칼날 아래로 번진 핏물 자락
  const inkP  = 'M -112 12 Q 4 -54 126 0 Q 6 -38 -104 24 Z';         // 먹빛 잔상
  return `<defs>
    <linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${core}" stop-opacity="0"/><stop offset=".16" stop-color="${core}" stop-opacity=".72"/><stop offset=".55" stop-color="${hi}" stop-opacity=".98"/><stop offset=".85" stop-color="${core}" stop-opacity=".75"/><stop offset="1" stop-color="${core}" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${blood}" stop-opacity="0"/><stop offset=".3" stop-color="${blood}" stop-opacity=".85"/><stop offset=".68" stop-color="${fxDark(blood,.55)}" stop-opacity=".8"/><stop offset="1" stop-color="${blood}" stop-opacity="0"/></linearGradient>
  </defs>
  <g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${sc})">
    <g class="fxArcG" style="animation-delay:${FX_T(o.delay||0)};animation-duration:${FX_T(o.dur||300)}">
      <path d="${inkP}" fill="${FXP.ink}" opacity=".55" style="filter:url(#fxDry)"/>
      <path d="${trail}" fill="url(#${id}b)" opacity=".9" style="filter:url(#fxDry)"/>
      <path d="${blade}" fill="url(#${id}c)" opacity=".96" style="filter:url(#fxRoughS)"/>
      <path d="M -120 -14 Q -6 -98 118 -30" fill="none" stroke="${hi}" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>
    </g>
  </g>`;
}
/* 잔해·불티가 튀는 충격 — 그을음 구름 + 뾰족한 파편 */
function fxImpactBurst(cx, cy, sz, col, delay, dur, lit){
  const c = fxMute(col, .66, 60), dk = fxDark(c, .42);
  let sh = '', dots = ''; const n = 9;
  for(let i=0;i<n;i++){
    const a = (i*40 + (i%2)*10) * Math.PI/180;
    const r0 = sz*(0.15 + (i%3)*0.03), r1 = sz*(0.6 + (i%3)*0.17), w = 1.1 + (i%3)*1.1;
    const x0 = Math.cos(a)*r0, y0 = Math.sin(a)*r0*0.8;
    const x1 = Math.cos(a)*r1, y1 = Math.sin(a)*r1*0.8;
    const px = Math.cos(a+1.5708)*w, py = Math.sin(a+1.5708)*w;
    sh += `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${(x1+px).toFixed(1)} ${(y1+py).toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} L ${(x1-px).toFixed(1)} ${(y1-py).toFixed(1)} Z" fill="${i%3? (lit? fxLight(c,1.12) : dk) : c}" opacity="${(lit? .26 + (i%3)*.1 : .42 + (i%3)*.14).toFixed(2)}"/>`;
    if(i%2===0) dots += `<circle cx="${(Math.cos(a)*r1*1.24).toFixed(1)}" cy="${(Math.sin(a)*r1*1.08).toFixed(1)}" r="${(0.7 + (i%3)*0.55).toFixed(1)}" fill="${i%4? FXP.emberHi : c}" opacity=".8"/>`;
  }
  return `<g transform="translate(${cx} ${cy})"><g class="fxBurstG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
    ${lit? '' : `<circle cx="0" cy="0" r="${(sz*0.6).toFixed(1)}" fill="${dk}" opacity=".5" style="filter:url(#fxSmoke)"/>`}
    <g style="filter:url(#fxRoughS)">${sh}</g>${dots}
  </g></g>`;
}
/* 흩뿌려지는 재·불티·피부스러기 */
function fxSpecks(col, cx, cy, n, spread, delay, dur){
  let s = '';
  for(let i=0;i<n;i++){
    const a = (i*137.5 + 20) * Math.PI/180, d = spread*(0.42 + ((i*53)%10)/14);
    const dx = (Math.cos(a)*d).toFixed(0), dy = (Math.sin(a)*d - 8).toFixed(0);
    const r = (0.7 + (i%4)*0.45).toFixed(1);
    const p = i%4===0 ? FXP.emberHi : i%4===1 ? FXP.ember : i%4===2 ? FXP.ash : fxMute(col, .7, 64);
    s += `<g transform="translate(${cx} ${cy})"><g class="fxShardG" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${FX_T(delay + (i%5)*24)};animation-duration:${FX_T(dur)}"><circle r="${r}" fill="${p}" opacity=".85"/></g></g>`;
  }
  return s;
}
/* 옅고 얇은 빛살 — 화면을 덮지 않도록 낮은 불투명도 */
function fxSoftRays(cx, cy, col, delay, dur, n, r0, r1){
  const c = fxMute(col, .5, 62); let s = '';
  for(let i=0;i<n;i++){
    const a = (i*360/n).toFixed(1), w = 1.3 + (i%2)*1.1;
    s += `<path d="M ${r0} ${-w} L ${r1} 0 L ${r0} ${w} Z" fill="${c}" opacity="${i%2? .26:.14}" transform="rotate(${a})" style="filter:url(#fxRoughS)"/>`;
  }
  return `<g transform="translate(${cx} ${cy})"><g class="fxBurstG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">${s}</g></g>`;
}
function fxPts(points){
  let s = '';
  for(let i=0;i<points.length;i++){ const a=Math.PI/180*(i*60-90); s += (points[0]+points[1]*Math.cos(a)).toFixed(1)+','+(points[2]+points[1]*Math.sin(a)).toFixed(1)+' '; }
  return s.trim();
}
/* 낡은 수호 문양 — 얇은 마법진 육각형(거친 테두리) */
function fxHexSigil(cx, cy, r, col, delay, dur, filled){
  const c = fxMute(col, .58, 62);
  const outer = fxPts([cx, r, cy]), inner = fxPts([cx, r*0.72, cy]), inner2 = fxPts([cx, r*0.42, cy]);
  return `<g class="fxDomeG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
    <polygon points="${outer}" fill="${filled? fxA(c,.09) : 'none'}" stroke="${fxA(c,.72)}" stroke-width="1.6" stroke-linejoin="round"/>
    <polygon points="${inner}" fill="none" stroke="${fxA(c,.4)}" stroke-width="1.1" stroke-dasharray="5 6"/>
    <polygon points="${inner2}" fill="none" stroke="${fxA(fxLight(c,1.2),.45)}" stroke-width="1"/>
  </g>`;
}
function runesUp(col, cx, cy, n){
  n = n || 6; const c = fxMute(col, .58, 62); let s = '';
  for(let i=0;i<n;i++){
    const x = cx - 44 + i*16 + (i%2)*4, y = cy - 10 - (i%3)*12, kind = i%3;
    const glyph = kind===0 ? `<path d="M 0 -7 L 5 0 L 0 7 L -5 0 Z" fill="none" stroke="${c}" stroke-width="1.5"/>`
      : kind===1 ? `<path d="M -5 -7 L 5 -7 L 0 7 Z" fill="none" stroke="${c}" stroke-width="1.5"/>`
      : `<path d="M 0 -8 L 0 8 M -5 -2 L 0 -8 L 5 -2" fill="none" stroke="${c}" stroke-width="1.5"/>`;
    s += `<g transform="translate(${x} ${y})"><g class="fxRuneG" style="animation-delay:${FX_T(i*70)};animation-duration:${FX_T(540)}" opacity=".85">${glyph}</g></g>`;
  }
  return s;
}
/* 갈라진 바닥 — 재빛 틈 + 은은한 잔불 자락 */
function fxGroundCracks(cx, y, col){
  const c = fxMute(col||FXP.ember, .64, 55);
  const paths = ['M 0 0 l -24 10 l 9 8 l -22 14','M 0 0 l 22 9 l -7 9 l 20 14','M 0 0 l -5 14 l 10 10 l -8 18','M 0 0 l 34 4 l 6 10 l 22 6','M 0 0 l -38 5 l -8 9'];
  return paths.map((d,i)=>`<g transform="translate(${cx} ${y})"><g class="fxArcG" style="animation-delay:${FX_T(70+i*30)};animation-duration:${FX_T(420)}"><path d="${d}" fill="none" stroke="${i%2? c : FXP.ink}" stroke-width="${i%2? 1.7: 2.6}" stroke-linecap="round" stroke-linejoin="round" opacity="${i%2? .78:.62}" style="filter:url(#fxRoughS)"/></g></g>`).join('');
}
/* 찢긴 불혀 — 위로 핥는 잔불 조각들 */
function fxFlameTongues(cx, cy, col, delay, dur, sc){
  const id = fxId(); sc = sc||1; const c = fxMute(col, .68, 54); let s = '';
  const angs = [0, 32, 68, 108, 148, -32, -68, -108, -148, 180];
  angs.forEach((a,i)=>{
    const len = (22 + (i%3)*11)*sc, w = (7 + (i%2)*2.6)*sc;
    s += `<path d="M 0 0 Q ${-w} ${-len*.45} 0 ${-len} Q ${w} ${-len*.45} 0 0 Z" fill="url(#${id})" transform="rotate(${a})" opacity="${i%2? .72:.5}"/>`;
  });
  return `<defs><radialGradient id="${id}" cx="50%" cy="82%" r="78%"><stop offset="0" stop-color="${FXP.emberHi}" stop-opacity=".9"/><stop offset=".42" stop-color="${c}" stop-opacity=".62"/><stop offset=".84" stop-color="${FXP.char}" stop-opacity=".32"/><stop offset="1" stop-color="${FXP.soot}" stop-opacity="0"/></radialGradient></defs>
   <g transform="translate(${cx} ${cy})"><g class="fxBurstG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)};filter:url(#fxRough)">${s}</g></g>`;
}
/* 적 발톱 자국 — 마른 핏빛 가느다란 세 줄기 */
function fxClawGash(cx, cy, rot, sc, col, delay, dur){
  const id = fxId(); const c = fxMute(col || FXP.bloodHi, .66, 48); let g = '';
  for(let i=0;i<3;i++){
    const oy = (i-1)*7.5, sh = 1 - Math.abs(i-1)*0.14;
    g += `<path d="M ${(-50*sh).toFixed(1)} ${(-36+oy).toFixed(1)} Q 0 ${(-68+oy).toFixed(1)} ${(52*sh).toFixed(1)} ${(-16+oy).toFixed(1)} Q 4 ${(-45+oy).toFixed(1)} ${(-50*sh).toFixed(1)} ${(-36+oy).toFixed(1)} Z" fill="url(#${id})" opacity="${(.95 - Math.abs(i-1)*.14).toFixed(2)}"/>`;
  }
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${fxLight(c,1.3)}" stop-opacity=".9"/><stop offset=".45" stop-color="${c}" stop-opacity=".98"/><stop offset="1" stop-color="${FXP.ox}" stop-opacity=".9"/></linearGradient></defs>
  <g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${sc})"><g class="fxClawG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
    <g style="filter:url(#fxRoughS)" opacity=".55">${g}</g>
    <g style="filter:url(#fxDry)">${g}</g>
    <path d="M -44 -34 Q 2 -60 46 -22" fill="none" stroke="${fxLight(c,1.4)}" stroke-width="0.9" stroke-linecap="round" opacity=".6"/>
  </g></g>`;
}

/* ─────────── 스킬 조각 ─────────── */
function fxArrowSvg(col, delay, dur, offY, rot){
  const ex = 190, ey = 104 + (offY||0);
  const c = fxMute(col, .55, 58);
  return `<g transform="translate(${ex} ${ey}) rotate(${rot||-26.1})"><g class="fxArrG" style="--ax:-136px;--ay:66px;animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
    <line x1="-48" y1="0" x2="10" y2="0" stroke="${c}" stroke-width="2.2" stroke-linecap="round" opacity=".3" style="filter:url(#fxRoughS)"/>
    <line x1="-42" y1="0" x2="6" y2="0" stroke="${FXP.boneHi}" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>
    <polygon points="14,0 1,-4 3,0 1,4" fill="${fxLight(c,1.3)}"/>
    <path d="M -42 0 l -7 -4.5 M -42 0 l -7 4.5 M -35 0 l -5 -3.6 M -35 0 l -5 3.6" stroke="${c}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>
  </g></g>`;
}
/* 찢긴 강풍 창날 — 얇은 뼈빛 바늘 심 + 강철빛 자락 + 룬 점멸 */
function fxLance(col, o, delay, dur){
  o = o || {};
  const id = fxId(); const holy = !!o.holy;
  const c = fxMute(col, .48, 60);
  const hi = holy ? FXP.goldHi : FXP.boneHi;
  const mid = holy ? FXP.gold : FXP.steel;
  const deep = holy ? FXP.amber : FXP.slate;
  const streaks = `
    <path d="M -6 -15 L 60 -21 L 118 -16 L 168 -20" fill="none" stroke="${mid}" stroke-width="1.6" stroke-linecap="round" opacity=".5" style="filter:url(#fxRoughS)"/>
    <path d="M -14 13 L 44 8 L 92 12 L 130 8" fill="none" stroke="${deep}" stroke-width="1.4" stroke-linecap="round" opacity=".6" style="filter:url(#fxRoughS)"/>
    <path d="M 22 -6 L 84 -12 L 138 -8" fill="none" stroke="${hi}" stroke-width="1" stroke-linecap="round" opacity=".45" style="filter:url(#fxRoughS)"/>
    <path d="M 6 19 L 58 15 L 96 19" fill="none" stroke="${mid}" stroke-width="1.1" stroke-linecap="round" opacity=".35" style="filter:url(#fxRoughS)"/>`;
  const lance = `M -16 0 L 26 -4 L 54 -1 L 82 -6 L 112 -2 L 146 -5 L 180 -1 L 208 0 L 178 2 L 140 5 L 104 2 L 76 6 L 46 3 L 22 5 Z`;
  const runes = [[92,0],[128,0],[160,0]].map((p,i)=>`<g transform="translate(${p[0]} ${p[1]})"><g class="fxShardG" style="--dx:6px;--dy:-7px;animation-delay:${FX_T(delay + 30 + i*40)};animation-duration:${FX_T(300)}"><path d="M 0 -4 L 3 0 L 0 4 L -3 0 Z" fill="none" stroke="${hi}" stroke-width=".8" opacity=".8"/></g></g>`).join('');
  return `<defs>
    <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${deep}" stop-opacity="0"/><stop offset=".25" stop-color="${deep}" stop-opacity=".72"/><stop offset=".7" stop-color="${mid}" stop-opacity=".9"/><stop offset=".94" stop-color="${hi}" stop-opacity="1"/><stop offset="1" stop-color="${hi}" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hi}" stop-opacity="0"/><stop offset=".5" stop-color="${hi}" stop-opacity=".8"/><stop offset="1" stop-color="${hi}" stop-opacity="1"/></linearGradient>
  </defs>
  <g transform="translate(56 176) rotate(-26.1) scale(${o.sc||1})">
    <g class="fxLncG" style="transform-origin:0 50%;transform-box:fill-box;animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
      <path d="${lance}" fill="url(#${id}a)" opacity=".88" style="filter:url(#fxRoughS)"/>
      <path d="M -10 0 L 60 -3 L 130 -1 L 200 0 L 130 1.5 L 60 3 Z" fill="url(#${id}n)" opacity=".68"/>
      <line x1="4" y1="0" x2="206" y2="0" stroke="${hi}" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>
      ${streaks}${runes}
    </g>
  </g>`;
}
function fxBoltSvg(col, x0, y0, x1, y1, delay, dur, seed){
  const c = fxMute(col, .45, 68);
  const jitter = ()=> (Math.random()*2-1);
  const segs = 9; const pts = [[x0, y0]];
  for(let i=1;i<segs;i++){ const t=i/segs; pts.push([x0+(x1-x0)*t + jitter()*26, y0+(y1-y0)*t]); }
  pts.push([x1,y1]);
  const str = pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const bi = 3 + (seed%2), bx=pts[bi][0], by=pts[bi][1];
  const br1 = `${bx.toFixed(1)},${by.toFixed(1)} ${(bx-18).toFixed(1)},${(by+18).toFixed(1)} ${(bx-12).toFixed(1)},${(by+24).toFixed(1)} ${(bx-30).toFixed(1)},${(by+42).toFixed(1)}`;
  const br2 = `${bx.toFixed(1)},${by.toFixed(1)} ${(bx+16).toFixed(1)},${(by+20).toFixed(1)} ${(bx+26).toFixed(1)},${(by+28).toFixed(1)}`;
  return `<g class="fxBoltG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
    <polyline points="${str}" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" opacity=".42" style="filter:url(#fxBlur)"/>
    <polyline points="${str}" fill="none" stroke="${FXP.storm}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity=".78"/>
    <polyline points="${str}" fill="none" stroke="${FXP.boneHi}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${br1}" fill="none" stroke="${FXP.storm}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/>
    <polyline points="${br2}" fill="none" stroke="${FXP.boneHi}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" opacity=".6"/>
  </g>`;
}
function fxIceSpikes(col, delay, sc){
  const id = fxId(); sc = sc || 1;
  const c = fxMute(col, .34, 36);
  const arr = [[140,10,34,-7],[156,13,58,5],[172,15,82,-4],[192,12,50,8],[208,16,92,-5],[228,13,62,4],[244,11,42,-8]];
  let s = '';
  arr.forEach((a,i)=>{
    const x=a[0], w=a[1], h=a[2]*sc;
    s += `<g transform="translate(${x} 172) rotate(${a[3]||0})"><g class="fxSpikeG" style="animation-delay:${FX_T(delay + (i%3)*35)};animation-duration:${FX_T(560)}">
      <path d="M ${-w} 0 L ${(-w*.3).toFixed(1)} ${(-h*.42).toFixed(1)} L 0 ${-h} L ${(w*.25).toFixed(1)} ${(-h*.5).toFixed(1)} L ${w} 0 Z" fill="url(#${id})" stroke="${fxA(fxDark(c,.5),.9)}" stroke-width="1.2" stroke-linejoin="round" style="filter:url(#fxRough)"/>
      <path d="M 0 ${-h} L ${(w*.2).toFixed(1)} ${(-h*.5).toFixed(1)} L 0 0 Z" fill="${fxA(fxLight(c,1.3),.32)}"/>
      <path d="M ${-w*.7} 0 L ${-w*.2} ${(-h*.42).toFixed(1)} L 0 ${-h}" fill="none" stroke="${fxA(fxLight(c,1.5),.6)}" stroke-width="0.8"/>
    </g></g>`;
  });
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fxLight(c,1.32)}"/><stop offset=".4" stop-color="${c}"/><stop offset="1" stop-color="${fxDark(c,.35)}"/></linearGradient></defs>${s}`;
}
function fxIceShards(col, delay){
  const c = fxMute(col, .42, 64); let s = '';
  for(let i=0;i<9;i++){
    const a = (i/9)*Math.PI*2, dx=(Math.cos(a)*86).toFixed(0), dy=(Math.sin(a)*66-8).toFixed(0);
    s += `<g transform="translate(195 120) rotate(${(i*47)%360})"><g class="fxShardG" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${FX_T(delay+i*22)};animation-duration:${FX_T(440)}"><polygon points="0,-7 3.5,0 0,7 -3.5,0" fill="${i%2? fxLight(c,1.4): c}" opacity=".85"/></g></g>`;
  }
  return s;
}
/* 위에서 내리쬐는 옅은 빛기둥 — 흐릿한 유백광 + 가는 심 */
function fxBeamSvg(col, wMul, delay, dur){
  const id = fxId(); const w = wMul || 1; const c = fxMute(col, .46, 64);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${fxLight(c,1.45)}" stop-opacity="0"/>
      <stop offset=".18" stop-color="${fxLight(c,1.32)}" stop-opacity=".42"/>
      <stop offset=".62" stop-color="${c}" stop-opacity=".26"/>
      <stop offset="1" stop-color="${c}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FXP.boneHi}" stop-opacity="0"/><stop offset=".5" stop-color="${FXP.boneHi}" stop-opacity=".42"/><stop offset="1" stop-color="${FXP.boneHi}" stop-opacity="0"/></linearGradient></defs>
    <g transform="translate(195 0)"><g class="fxBeamG" style="animation-delay:${FX_T(delay)};animation-duration:${FX_T(dur)}">
      <polygon points="${-22*w},0 ${22*w},0 ${46*w},176 ${26*w},204 ${-26*w},204 ${-46*w},176" fill="url(#${id})" style="filter:url(#fxBlur)"/>
      <polygon points="${-9*w},0 ${9*w},0 ${17*w},176 ${8*w},204 ${-8*w},204 ${-17*w},176" fill="url(#${id})" style="filter:url(#fxRoughS)"/>
      <rect x="${-1.3*w}" y="0" width="${2.6*w}" height="192" fill="url(#${id}d)" style="filter:url(#fxBlurS)"/>
    </g></g>`;
}
function fxPillarSvg(col, wMul){
  const id = fxId(), id2 = fxId(); const w = wMul || 1; const c = fxMute(col, .5, 60);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${fxLight(c,1.35)}" stop-opacity="0"/><stop offset=".22" stop-color="${fxLight(c,1.22)}" stop-opacity=".3"/><stop offset=".8" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id2}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset=".5" stop-color="${FXP.boneHi}" stop-opacity=".26"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
    <g class="fxPilG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(560)}">
      <polygon points="${56-24*w},2 ${56+24*w},2 ${56+36*w},212 ${56-36*w},212" fill="url(#${id})" style="filter:url(#fxBlur)"/>
      <polygon points="${56-9*w},2 ${56+9*w},2 ${56+13*w},208 ${56-13*w},208" fill="url(#${id2})" style="filter:url(#fxRoughS)"/>
    </g>`;
}
function fxLotusSvg(col, delay){
  const c = fxMute(col, .55, 58); let s = '';
  for(let i=0;i<3;i++){
    s += `<g transform="translate(56 196)"><g class="fxLotusG" style="animation-delay:${FX_T(delay + i*90)};animation-duration:${FX_T(520)}">
      <ellipse rx="${34 + i*15}" ry="${8 + i*3.6}" fill="none" stroke="${i%2? fxLight(c,1.3): c}" stroke-width="${2.2-i*.4}" opacity=".7" style="filter:url(#fxRoughS)"/>
    </g></g>`;
  }
  return s;
}

/* ─────────── 스킬 빌더 ─────────── */
const FX_BUILD = {
  /* 베기 계열 */
  arc1(col, o){
    const c = fxMute(col, .55, 58);
    return { ms:600, html: fxSvg(
      fxBrushSlash(195,106,-30,.93,{core:FXP.boneHi, blood:FXP.blood, delay:0, dur:300}) +
      fxBrushSlash(195,108, 25,.6,{core:FXP.bone, blood:FXP.ox, delay:40, dur:240}) +
      fxImpactBurst(200,104,50,c,40,260) + fxSpecks(FXP.emberHi,200,104,6,44,50,240)
    ) + fxRing(51,46,86,c,50,300) + fxImpactFlash(c,50,200) };
  },
  arc3(col, o){
    const c = fxMute(col, .55, 58);
    return { ms:680, html: fxSvg(
      fxBrushSlash(195,106,-34,.84,{core:FXP.boneHi, blood:FXP.blood, delay:0, dur:260}) +
      fxBrushSlash(195,106, 32,.84,{core:FXP.bone, blood:fxDark(FXP.blood,.8), delay:95, dur:260}) +
      fxBrushSlash(195,106,-24,.99,{core:FXP.boneHi, blood:FXP.bloodHi, delay:190, dur:280}) +
      fxImpactBurst(197,106,64,c,120,300) + fxSpecks(FXP.emberHi,197,106,8,54,100,280)
    ) + fxRing(51,46,80,c,90,280) + fxImpactFlash(c,110,220) };
  },
  arc4(col, o){
    const c = fxMute(col, .62, 50), hot = fxLight(c, 1.22);
    return { ms:820, html: fxSvg(
      fxBrushSlash(195,106,-40,.78,{core:hot, blood:FXP.bloodHi, delay:0, dur:260}) +
      fxBrushSlash(195,106, 38,.78,{core:FXP.bone, blood:FXP.blood, delay:80, dur:260}) +
      fxBrushSlash(195,106,-30,.95,{core:hot, blood:FXP.bloodHi, delay:160, dur:280}) +
      fxBrushSlash(195,106, 28,1.0,{core:fxLight(c,1.3), blood:FXP.ox, delay:240, dur:300}) +
      fxImpactBurst(196,106,84,c,150,340) + fxImpactBurst(200,104,52,FXP.blood,270,300) +
      fxSpecks(FXP.emberHi,197,106,12,70,120,320) + fxSpecks(FXP.bloodHi,198,106,7,58,230,340)
    ) + fxRing(51,46,114,c,150,340) + fxRing(51,46,76,FXP.bone,220,320) + fxImpactFlash(c,150,300) + fxEmbers(FXP.emberHi,180,8) };
  },
  cross(col, o){
    const c = fxMute(col, .62, 52), hot = fxLight(c,1.25);
    return { ms:880, html: fxSvg(
      fxBrushSlash(195,106, 34,1.0,{core:hot, blood:fxDark(c,.7), delay:0, dur:300}) +
      fxBrushSlash(195,106,-34,1.0,{core:hot, blood:fxDark(c,.7), delay:50, dur:300}) +
      fxBrushSlash(195,106, 27,.74,{core:FXP.boneHi, blood:FXP.blood, delay:110, dur:300}) +
      fxBrushSlash(195,106,-27,.74,{core:FXP.boneHi, blood:FXP.blood, delay:150, dur:300}) +
      fxImpactBurst(195,106,88,c,120,360) +
      fxSpecks(FXP.emberHi,195,106,14,76,120,340) + fxSpecks(FXP.bloodHi,195,106,8,62,180,380)
    ) + fxRing(51,46,122,c,110,360) + fxRing(51,46,82,FXP.bone,180,340) + fxImpactFlash(c,110,280) + fxEmbers(FXP.emberHi,140,9) };
  },
  bleed(col, o){
    const c = fxMute(col, .58, 52);
    const cuts = [[-58,.66],[52,.6],[-22,.8],[30,.84],[-6,.6]];
    let svg = '';
    cuts.forEach((s,i)=> { svg += fxBrushSlash(195,106,s[0], s[1], {core: i%2? FXP.bone : fxLight(c,1.15), blood:FXP.blood, delay:i*50, dur:260}); });
    let drops = '';
    for(let i=0;i<8;i++){
      const x = 150 + i*14 + (i%2)*6, y = 100 + (i%3)*14;
      drops += `<g transform="translate(${x} ${y})"><g class="fxDrop" style="animation-delay:${FX_T(110+i*26)};animation-duration:${FX_T(400)}"><path d="M 0 -6 C 2 -1 3 1 3 3 A 3 3 0 1 1 -3 3 C -3 1 -2 -1 0 -6 Z" fill="${i%2? FXP.bloodHi : FXP.blood}" opacity=".92"/><circle cx="-.8" cy="2" r=".8" fill="${FXP.boneHi}" opacity=".55"/></g></g>`;
    }
    return { ms:780, html: fxSvg(svg + drops + fxImpactBurst(195,106,52,c,90,280) + fxSpecks(FXP.bloodHi,195,108,8,50,110,320)) + fxRing(51,46,68,c,80,280) + fxImpactFlash(c,80,240) };
  },
  crush(col, o){
    const c = fxMute(col, .64, 56);
    return { ms:840, html: fxSvg(
      fxBrushSlash(195,104,-28,1.08,{core:FXP.boneHi, blood:FXP.blood, delay:0, dur:320}) +
      fxBrushSlash(195,106, 30,.9,{core:FXP.bone, blood:fxDark(FXP.blood,.8), delay:40, dur:300}) +
      fxImpactBurst(195,114,100,c,70,400) + fxGroundCracks(195,160,c) +
      fxSpecks(FXP.stone,195,150,10,74,80,420) + fxSpecks(FXP.emberHi,195,132,8,62,100,380)
    ) + fxRing(51,48,146,c,70,400) + fxRing(51,56,106,FXP.ash,130,360) + fxImpactFlash(c,70,280) + fxEmbers(FXP.ember,110,6) };
  },
  guillotine(col, o){
    const c = fxMute(col, .62, 50), id = fxId();
    const svg = `<defs>
        <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121012"/><stop offset=".5" stop-color="#2b282c"/><stop offset=".86" stop-color="#4b464b"/><stop offset="1" stop-color="#83756e"/></linearGradient>
        <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fxDark(c,.55)}"/><stop offset=".7" stop-color="${FXP.blood}"/><stop offset="1" stop-color="${fxLight(c,1.15)}"/></linearGradient>
        <linearGradient id="${id}k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FXP.boneHi}" stop-opacity="0"/><stop offset=".32" stop-color="${FXP.boneHi}" stop-opacity=".85"/><stop offset=".56" stop-color="${fxLight(c,1.12)}" stop-opacity=".95"/><stop offset="1" stop-color="${FXP.boneHi}" stop-opacity="0"/></linearGradient>
      </defs>
      <g transform="translate(195 106)">
        <g class="fxGuilG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(320)}">
          <line x1="0" y1="-230" x2="0" y2="-186" stroke="#2a2522" stroke-width="5" stroke-dasharray="7 5" opacity=".85"/>
          <line x1="-2" y1="-230" x2="-2" y2="-186" stroke="#6b6158" stroke-width="1.1" opacity=".45"/>
          <g style="filter:url(#fxRoughS)">
            <path d="M -54 -186 L 54 -186 L 70 -62 Q 38 4 0 22 Q -38 4 -70 -62 Z" fill="url(#${id}i)" stroke="#0a0809" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M -70 -62 Q -38 4 0 22 Q 38 4 70 -62 L 58 -52 Q 32 -2 0 8 Q -32 -2 -58 -52 Z" fill="url(#${id}c)" opacity=".9"/>
            <path d="M -36 -186 L 36 -186 L 44 -76 Q 0 -40 -44 -76 Z" fill="#0a0809" opacity=".5"/>
            <path d="M -54 -186 L 54 -186 L 56 -172 L -56 -172 Z" fill="#8d8378" opacity=".5"/>
          </g>
          <path d="M -56 -174 L -46 -170 M -60 -152 L -48 -148 M -63 -128 L -51 -124" stroke="#8d8378" stroke-width="1" opacity=".4"/>
        </g>
        <g class="fxCutG" style="animation-delay:${FX_T(290)};animation-duration:${FX_T(440)}">
          <rect x="-172" y="-4" width="344" height="8" fill="${FXP.ox}" opacity=".55" style="filter:url(#fxDry)"/>
          <rect x="-170" y="-1.6" width="340" height="3.2" fill="url(#${id}k)" style="filter:url(#fxRoughS)"/>
          <rect x="-146" y="-.6" width="292" height="1.2" fill="${FXP.boneHi}" opacity=".82"/>
        </g>
        <g class="fxGuilG" style="animation-delay:${FX_T(300)};animation-duration:${FX_T(500)}">
          <path d="M -150 -150 Q -100 -100 -116 -80 Q -78 -58 -96 -30" fill="none" stroke="${FXP.ink}" stroke-width="9" opacity=".5" style="filter:url(#fxRough)"/>
          <path d="M 150 -150 Q 100 -100 116 -80 Q 78 -58 96 -30" fill="none" stroke="${FXP.ink}" stroke-width="9" opacity=".5" style="filter:url(#fxRough)"/>
          <path d="M -144 -146 l 22 24 l -12 8 l 24 26" fill="none" stroke="${FXP.bloodHi}" stroke-width="1.8" opacity=".75" style="filter:url(#fxRoughS)"/>
          <path d="M 144 -146 l -22 24 l 12 8 l -24 26" fill="none" stroke="${FXP.bloodHi}" stroke-width="1.8" opacity=".75" style="filter:url(#fxRoughS)"/>
        </g>
      </g>${fxGroundCracks(195,152,c)}`;
    return { ms:1040, html: fxSvg(svg +
      fxBrushSlash(195,112,-3,1.16,{core:fxLight(c,1.25), blood:FXP.bloodHi, delay:300, dur:520}) +
      fxBrushSlash(195,112, 7,.78,{core:FXP.boneHi, blood:FXP.blood, delay:330, dur:480}) +
      fxImpactBurst(195,132,74,c,300,360) + fxSpecks(FXP.emberHi,195,130,10,66,320,360)
    ) + fxRing(51,46,190,c,290,500) + fxRing(51,46,128,FXP.bone,330,420) + fxImpactFlash(c,280,380) + fxGlowDiv(51,46,200,c,270,440) + fxEmbers(FXP.emberHi,320,8) };
  },
  /* 관통 계열 */
  pierce(col, o){
    const c = fxMute(col, .46, 62);
    return { ms:640, html: fxSvg(
      fxLance(col, {sc:.84, holy:o&&o.holy}, 0, 340) +
      fxImpactBurst(198,104,48,c,70,300,true) + fxSpecks(FXP.boneHi,200,104,7,46,70,300) +
      `<g transform="translate(196 104)"><g class="fxBurstG" style="animation-delay:${FX_T(70)};animation-duration:${FX_T(320)}"><circle r="24" fill="${fxA(c,.3)}" style="filter:url(#fxSmoke)"/></g></g>`
    , 'lit') + fxRing(51,46,84,c,70,320) + fxRing(51,46,56,FXP.boneHi,110,300) + fxImpactFlash(c,70,240) };
  },
  lance(col, o){
    const c = fxMute(col, .48, 62), holy = !!(o&&o.holy);
    return { ms:740, html: fxSvg(
      fxLance(col, {sc:1, holy}, 0, 380) +
      fxImpactBurst(200,103,64,c,120,360,true) + fxSpecks(holy? FXP.goldHi : FXP.boneHi, 200, 103, 9, 56, 110, 360) +
      fxSoftRays(197,104,c,130,340,7,12,52) +
      `<g transform="translate(197 104)"><g class="fxBurstG" style="animation-delay:${FX_T(120)};animation-duration:${FX_T(340)}"><circle r="30" fill="${fxA(c,.28)}" style="filter:url(#fxSmoke)"/></g></g>`
    , 'lit') + fxRing(51,46,124,c,120,400) + fxRing(51,46,84,FXP.boneHi,160,360) + fxImpactFlash(c,130,300) + fxGlowDiv(51,46,140,c,110,380) };
  },
  shadowstrike(col, o){
    const c = fxMute(col, .45, 56), id = fxId();
    return { ms:800, html: fxSvg(
      `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FXP.ink}" stop-opacity="0"/><stop offset=".5" stop-color="${FXP.ink}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity=".5"/></linearGradient></defs>
       <g class="fxArcG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(320)}"><path d="M 70 168 Q 130 134 192 108 Q 140 130 84 176 Z" fill="url(#${id})" style="filter:url(#fxRough)"/></g>
       <g class="fxArcG" style="animation-delay:${FX_T(20)};animation-duration:${FX_T(320)}"><path d="M 76 160 Q 132 130 190 104" fill="none" stroke="${fxA(c,.6)}" stroke-width="1.4" stroke-linecap="round" style="filter:url(#fxRoughS)"/></g>` +
      fxBrushSlash(195,106,-38,.85,{core:fxLight(c,1.25), blood:FXP.ox, delay:20, dur:280}) +
      fxBrushSlash(195,106, 34,.72,{core:FXP.bone, blood:fxDark(c,.7), delay:80, dur:260}) +
      fxImpactBurst(197,106,58,c,80,300) + fxSpecks(FXP.ash,195,106,8,50,90,320)
    ) + fxRing(51,46,88,c,80,300) + fxGlowDiv(51,46,110,c,60,320) };
  },
  /* 방패 계열 */
  bash(col, o){
    const c = fxMute(col, .55, 58);
    const wave = `<g class="fxFly" style="--tx:146px;--ty:-70px;animation-delay:${FX_T(40)};animation-duration:${FX_T(280)}">
        <path d="M 72 154 Q 112 178 70 204 Q 90 178 72 154 Z" fill="${fxA(c,.42)}" style="filter:url(#fxDry)"/>
        <path d="M 74 156 Q 108 178 72 202" fill="none" stroke="${fxA(c,.8)}" stroke-width="2" stroke-linecap="round" style="filter:url(#fxRoughS)"/>
        <path d="M 60 164 Q 86 178 60 194" fill="none" stroke="${FXP.boneHi}" stroke-width="1.8" stroke-linecap="round" opacity=".75" style="filter:url(#fxRoughS)"/>
        <path d="M 96 140 Q 132 178 94 216" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" opacity=".5" style="filter:url(#fxRoughS)"/>
      </g>`;
    return { ms:720, html: fxSvg(fxHexSigil(56,166,56,c,0,340,1) + wave + fxImpactBurst(195,106,62,c,270,320) + fxSpecks(FXP.stone,195,108,8,52,280,300)) + fxRing(14.4,74,108,c,0,360) + fxRing(51,46,108,c,270,320) + fxImpactFlash(c,270,240) };
  },
  iron(col, o){
    const c = fxMute(col, .55, 58);
    let bars = '';
    for(let i=0;i<3;i++) bars += `<rect x="${86+i*15}" y="${146-i*4}" width="7" height="${58+i*8}" rx="2" fill="${fxA(c,.72)}" style="filter:url(#fxRoughS)"/>`;
    const wall = `<g class="fxFly" style="--tx:112px;--ty:-52px;animation-delay:${FX_T(90)};animation-duration:${FX_T(280)}">${bars}</g>`;
    return { ms:820, html: fxSvg(fxHexSigil(56,166,66,c,0,400,1) + fxHexSigil(56,166,44,FXP.steel,40,360,0) + wall + fxImpactBurst(195,106,72,c,300,340) + fxSpecks(FXP.stone,195,108,9,56,300,320)) + fxRing(14.4,74,128,c,0,400) + fxRing(51,46,128,FXP.steel,300,340) + fxImpactFlash(c,300,240) };
  },
  dome(col, o){
    const c = fxMute(col, .52, 60);
    return { ms:840, html: fxSvg(fxHexSigil(56,166,62,c,0,440,1) + fxHexSigil(56,166,42,FXP.goldHi,90,400,0) + runesUp(c, 56, 152, 4) + fxSpecks(c, 56, 150, 6, 36, 60, 420), 'lit') + fxRing(14.4,74,126,c,0,440) + fxRing(14.4,74,90,FXP.goldHi,120,400) + fxGlowDiv(14.4,72,160,c,0,480) };
  },
  sanctuary(col, o){
    const c = fxMute(col, .5, 62), gid = fxId();
    const defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fxLight(c,1.3)}" stop-opacity="0"/><stop offset=".18" stop-color="${fxLight(c,1.2)}" stop-opacity=".5"/><stop offset=".7" stop-color="${c}" stop-opacity=".3"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`;
    let pil = '';
    [[26,10,20],[56,14,26],[92,9,18]].forEach((s,i)=>{ pil += `<g transform="translate(${s[0]} 0)"><g class="fxPilG" style="animation-delay:${FX_T(i*60)};animation-duration:${FX_T(620)}"><polygon points="${-s[1]},4 ${s[1]},4 ${s[2]},208 ${-s[2]},208" fill="url(#${gid})" style="filter:url(#fxBlur)"/></g></g>`; });
    return { ms:1180, html: fxSvg(defs + pil + fxHexSigil(56,166,96,c,0,560,1) + fxHexSigil(56,166,68,FXP.goldHi,90,520,0) + runesUp(FXP.goldHi, 56, 148, 6) + fxSpecks(FXP.dust, 56, 140, 10, 54, 60, 560), 'lit')
      + fxRing(14.4,78,190,c,0,600) + fxRing(14.4,78,136,FXP.goldHi,140,520) + fxGlowDiv(16,70,200,c,0,600) + fxEmbers(FXP.dust, 60, 8, 10, 30) };
  },
  scales(col, o){
    const c = fxMute(col, .5, 54); let fish = '';
    for(let row=0; row<3; row++) for(let i=0;i<5;i++){
      const x = 18 + i*16 + (row%2)*8, y = 170 - row*14;
      fish += `<path d="M ${x} ${y} a 9 9 0 0 1 18 0" fill="none" stroke="${row===1? fxLight(c,1.25) : fxA(c,.8)}" stroke-width="1.8" class="fxScaleG" style="animation-delay:${FX_T(row*60+i*24)};animation-duration:${FX_T(520)}"/>`;
    }
    return { ms:920, html: fxSvg(fish + fxHexSigil(56,166,64,c,40,500,0) + fxSpecks(c, 56, 150, 6, 34, 80, 480), 'lit') + fxRing(14.4,74,130,c,0,520) + fxRing(14.4,74,96,fxLight(c,1.3),130,460) + fxGlowDiv(14.4,72,160,c,0,540) };
  },
  reflect(col, o){
    const c = fxMute(col, .42, 66);
    return { ms:920, html: fxSvg(fxHexSigil(56,166,64,c,0,480,1) + fxHexSigil(56,166,46,FXP.bone,60,440,0) +
      `<g transform="translate(56 150)"><g class="fxSpinG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(500)}">
        <path d="M 0 -44 L 3.5 -4 L 44 0 L 3.5 4 L 0 44 L -3.5 4 L -44 0 L -3.5 -4 Z" fill="${fxA(FXP.boneHi,.7)}" style="filter:url(#fxRoughS)"/>
        <path d="M 0 -28 L 2 -2 L 28 0 L 2 2 L 0 28 L -2 2 L -28 0 L -2 -2 Z" fill="${fxA(c,.85)}"/>
      </g></g>`, 'lit') + fxRing(14.4,74,126,c,0,480) + fxRing(14.4,74,94,FXP.bone,150,420) + fxGlowDiv(14.4,72,160,c,0,500) };
  },
  shadow(col, o){
    const c = fxMute(col, .42, 50);
    const mists = [0,1,2].map(i=>{ const sz = 74+i*18; return `<i class="fxMist fxMistH fxMistDark" style="width:${sz}px;height:${sz}px;margin:${-sz/2}px 0 0 ${-sz/2}px;background:radial-gradient(circle,${fxA(fxDark('#241c33',1),.85)} 0%,${fxA(c,.34)} 45%,transparent 70%);animation-delay:${FX_T(i*60)};animation-duration:${FX_T(580)}"></i>`; }).join('');
    let w = '';
    for(let i=0;i<5;i++){ const x = 22 + i*17; w += `<g transform="translate(${x} 156)"><g class="fxRuneG" style="animation-delay:${FX_T(i*50)};animation-duration:${FX_T(540)}"><path d="M 0 22 Q -8 4 2 -12 Q 9 -24 0 -40" fill="none" stroke="${i%2? c : fxLight(c,1.3)}" stroke-width="2.2" stroke-linecap="round" opacity=".7" style="filter:url(#fxRough)"/></g></g>`; }
    return { ms:920, html: mists + fxSvg(w + fxHexSigil(56,168,60,c,0,480,0)) + fxRing(14.4,76,116,c,0,480) + fxGlowDiv(14.4,74,150,c,0,500) };
  },
  /* 마법 계열 */
  arcane(col, o){
    const c = fxMute(col, .46, 56), id = fxId();
    return { ms:920, html: fxSvg(`<defs><radialGradient id="${id}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${c}" stop-opacity=".26"/><stop offset=".7" stop-color="${c}" stop-opacity=".08"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
        <g class="fxCircleG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(540)}">
          <ellipse cx="56" cy="190" rx="66" ry="18" fill="url(#${id})"/>
          <ellipse cx="56" cy="190" rx="66" ry="18" fill="none" stroke="${fxA(c,.8)}" stroke-width="1.8" style="filter:url(#fxRoughS)"/>
          <ellipse cx="56" cy="190" rx="46" ry="12" fill="none" stroke="${fxA(fxLight(c,1.25),.7)}" stroke-width="1.2" stroke-dasharray="4 5"/>
          <path d="M 56 176 L 76 190 L 56 204 L 36 190 Z M 56 182 L 66 190 L 56 198 L 46 190 Z" fill="none" stroke="${fxA(c,.65)}" stroke-width="1.1"/>
        </g>` + runesUp(c, 56, 158, 6) + fxSpecks(c, 56, 150, 7, 44, 80, 480), 'lit') + fxRing(14.4,82,126,c,0,480) + fxGlowDiv(14.4,72,180,c,0,600) };
  },
  fire(col, o){
    const c = fxMute(col, .68, 52);
    const orb = `<i class="fxOrb" style="--x0:17%;--y0:74%;--xm:31%;--ym:24%;--x1:49%;--y1:45%;width:32px;height:32px;margin:-16px 0 0 -16px;background:radial-gradient(circle at 42% 40%,${fxA(FXP.boneHi,.95)} 0%,${fxA(FXP.emberHi,.95)} 18%,${fxA(FXP.ember,.9)} 46%,${fxA(FXP.char,.85)} 74%,transparent 100%);box-shadow:0 0 10px ${fxA(FXP.ember,.45)},0 0 22px ${fxA(FXP.char,.4)};animation-delay:${FX_T(0)};animation-duration:${FX_T(300)}"></i>`;
    return { ms:880, html: orb + fxMistDots(FXP.soot, 'fxMistDark', 2) + fxSvg(
      fxImpactBurst(195,106,84,c,280,360) + fxFlameTongues(195,108,FXP.ember,290,380,1.0) + fxSpecks(FXP.emberHi,195,106,10,60,290,360), 'lit')
      + fxRing(51,46,126,c,290,360) + fxRing(51,46,82,FXP.emberHi,320,320) + fxImpactFlash(c,280,300) + fxEmbers(FXP.emberHi,300,9, 42, 40) };
  },
  bolt(col, o){
    const n = o.n || 1; let svg = '', h = '';
    const c = fxMute(col, .46, 64);
    for(let i=0;i<n;i++){
      const dl = i*150, x0 = 195 + (i ? 58 : -42), x1 = 195 + (i ? -14 : 8);
      svg += fxBoltSvg(col, x0, -6, x1, 104, dl, 300, i);
      h += fxRing(51,46,98,c,dl+60,300) + fxImpactFlash(c,dl+50,220) + fxEmbers(FXP.emberHi, dl+60, 4, 44, 40);
    }
    return { ms: 320 + n*150 + 400, html: fxSvg(svg + fxSpecks(FXP.storm, 195, 104, 6, 40, 70, 280), 'lit') + h };
  },
  ice(col, o){
    const c = fxMute(col, .4, 42);
    return { ms:820, html: fxSvg(fxIceSpikes(col,0,1) + fxIceShards(col,70)) + fxSvg(fxImpactBurst(195,112,52,c,60,320,true) + fxSpecks(c,195,104,8,50,60,340), 'lit')
      + fxMistDots(c, '', 2) + fxRing(51,54,102,c,40,380) + fxGlowDiv(51,52,120,c,40,400) };
  },
  icenova(col, o){
    const c = fxMute(col, .4, 42);
    return { ms:1040, html: fxSvg(fxIceSpikes(col,0,1.12) + fxIceSpikes(col,180,1.0) + fxIceShards(col,80)) + fxSvg(fxImpactBurst(195,112,70,c,60,360,true) + fxSpecks(c,195,104,12,64,80,400), 'lit')
      + fxMistDots(c, '', 3) + fxRing(51,54,164,c,0,500) + fxRing(51,54,120,FXP.boneHi,170,440) + fxRing(51,54,225,c,200,480) + fxGlowDiv(51,52,170,c,0,500) };
  },
  nova(col, o){
    const c = fxMute(col, .5, 56);
    return { ms:920, html: fxSvg(fxSoftRays(195,108,c,0,460,14,36,150) + fxImpactBurst(195,108,96,c,20,420,true) + fxSpecks(c,195,108,12,66,30,420) +
      `<circle cx="195" cy="108" r="68" fill="none" stroke="${fxA(c,.45)}" stroke-width="1.2" stroke-dasharray="5 7" style="filter:url(#fxRoughS)"/>`, 'lit')
      + fxRing(51,46,188,c,0,480) + fxRing(51,46,132,FXP.boneHi,80,420) + fxGlowDiv(51,46,200,c,0,500) + fxMistDots(c,'',3) };
  },
  plague(col, o){
    const c = fxMute(col, .58, 46);
    return { ms:1040, html: fxMistDots(c, '', 4) + fxSvg(fxImpactBurst(195,106,74,c,80,420) + fxSpecks(c,195,108,12,46,100,440)) +
      fxBubbles(c, 120, 50, 7) + fxRing(51,46,106,c,90,400) + fxGlowDiv(51,46,160,c,60,440) + fxEmbers(c, 120, 6, 42, 46) };
  },
  petrify(col, o){
    const spd = FX_SPD();
    setTimeout(()=>{
      const ew = document.getElementById('foeWrap'); if(!ew) return;
      ew.classList.remove('petrified'); void ew.offsetWidth; ew.classList.add('petrified');
      ew.style.setProperty('--pd', FX_T(720));
      clearTimeout(ew._ptfxf); ew._ptfxf = setTimeout(()=>{ ew.classList.remove('petrified'); ew.style.removeProperty('--pd'); }, FX_MS(720));
    }, 70/spd);
    const g = fxMute('#8a83a0', .5, 60), hi = '#c9c2d6', id = fxId();
    const gaze = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${g}" stop-opacity="0"/><stop offset=".55" stop-color="${g}" stop-opacity=".32"/><stop offset="1" stop-color="${hi}" stop-opacity=".16"/></linearGradient></defs>
      <g class="fxArcG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(380)}">
        <path d="M 78 140 L 150 78 Q 214 74 240 104 Q 250 128 214 144 Q 160 150 86 150 Z" fill="url(#${id})" style="filter:url(#fxSmoke)"/>
      </g>`;
    const sigil = `<g transform="translate(195 108)"><g class="fxEyeG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(380)}">
        <circle r="54" fill="none" stroke="${fxA(hi,.72)}" stroke-width="2" stroke-dasharray="86 26 40 18" style="filter:url(#fxRoughS)"/>
        <circle r="38" fill="none" stroke="${fxA(g,.8)}" stroke-width="1.4" stroke-dasharray="4 7"/>
        <path d="M 0 -26 L 20 0 L 0 26 L -20 0 Z" fill="${fxA(g,.18)}" stroke="${fxA(hi,.8)}" stroke-width="1.6" style="filter:url(#fxRoughS)"/>
        <path d="M 0 -12 L 8 0 L 0 12 L -8 0 Z" fill="${fxA(hi,.5)}"/>
        <path d="M 0 -54 L 0 -40 M 0 40 L 0 54 M -54 0 L -40 0 M 40 0 L 54 0 M -38 -38 L -28 -28 M 38 -38 L 28 -28 M -38 38 L -28 28 M 38 38 L 28 28" stroke="${fxA(hi,.7)}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M -54 -14 l 12 6 l -7 10 M 46 22 l -12 4 l 5 10 M -20 46 l 8 6" fill="none" stroke="${fxA(hi,.75)}" stroke-width="1.4" stroke-linecap="round" style="filter:url(#fxRoughS)"/>
      </g></g>`;
    let cracks = '';
    [[152,88],[238,86],[168,132],[226,138],[195,66],[148,116],[242,112]].forEach((p,i)=>{
      const sx = i%2? 1 : -1;
      cracks += `<g transform="translate(${p[0]} ${p[1]})"><g class="fxArcG" style="animation-delay:${FX_T(140+i*28)};animation-duration:${FX_T(380)}"><path d="M 0 0 L ${sx*7} -8 L ${sx*14} -2 L ${sx*22} -11" fill="none" stroke="${fxA(hi,.8)}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
    });
    let shards = '';
    for(let i=0;i<9;i++){
      const a = (i/9)*Math.PI*2, dx=(Math.cos(a)*82).toFixed(0), dy=(Math.sin(a)*62).toFixed(0);
      shards += `<g transform="translate(195 110)"><g class="fxShardG" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${FX_T(140+i*20)};animation-duration:${FX_T(420)}"><polygon points="0,-6 5,-2 2,6 -4,4 -5,-2" fill="${i%2? '#6f6a66':'#4a4643'}" stroke="${fxA(hi,.6)}" stroke-width=".8"/></g></g>`;
    }
    return { ms:1040, html: fxSvg(gaze + fxSoftRays(195,108,g,0,420,10,60,132) + sigil + cracks, 'lit') + fxSvg(shards) +
      fxRing(51,46,124,g,40,420) + fxRing(51,46,84,hi,100,360) + fxGlowDiv(51,46,160,g,0,420) + fxMistDots(g,'',3) + fxEmbers(FXP.dust,120,5,44,40) };
  },
  /* 신성 계열 */
  hammer(col, o){
    const c = fxMute(col, .56, 52), id = fxId();
    const svg = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fxA(fxLight(c,1.25),.9)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${fxDark(c,.42)}"/></linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${fxDark(c,.3)}"/><stop offset=".34" stop-color="${c}"/><stop offset=".72" stop-color="${fxDark(c,.8)}"/><stop offset=".88" stop-color="${fxLight(c,1.1)}"/><stop offset="1" stop-color="${fxDark(c,.4)}"/></linearGradient></defs>
      <g transform="translate(195 148)">
        <g class="fxHamG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(320)}">
          <rect x="-4.5" y="-194" width="9" height="110" rx="3" fill="#3a2a16" stroke="#120c06" stroke-width="1.5"/>
          <line x1="-1.5" y1="-190" x2="-1.5" y2="-88" stroke="#6b5433" stroke-width="1" opacity=".5"/>
          <path d="M -46 -112 L 46 -112 L 52 -100 L 52 -70 L 44 -64 L -44 -64 L -52 -70 L -52 -100 Z" fill="url(#${id}h)" stroke="#140d06" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M -46 -112 L 46 -112 L 47 -105 L -47 -105 Z" fill="${fxA(FXP.boneHi,.25)}"/>
          <rect x="-46" y="-71" width="92" height="6" fill="${fxA(FXP.ink,.35)}"/>
          <path d="M 0 -106 L -7 -92 L 0 -78 L 7 -92 Z" fill="${fxA(FXP.boneHi,.55)}"/>
          <path d="M -36 -108 L -33 -66 M 36 -108 L 33 -66" stroke="${fxA(FXP.ink,.4)}" stroke-width="1.4"/>
          <path d="M -42 -112 L -38 -64 M 42 -112 L 38 -64" stroke="${fxA(FXP.ink,.45)}" stroke-width="1.4"/>
        </g>
        ${fxImpactBurst(2,2,86,c,290,360,true)}${fxSoftRays(0,0,c,300,380,12,26,108)}
      </g>`;
    return { ms:840, html: fxSvg(svg + fxSpecks(FXP.dust,195,146,12,60,300,380)) +
      fxRing(51,56,136,c,300,400) + fxRing(51,56,94,FXP.goldHi,340,360) + fxImpactFlash(c,290,300) + fxGlowDiv(51,56,160,c,290,400) + fxEmbers(FXP.dust, 320, 7, 40, 44) };
  },
  beam(col, o){
    const c = fxMute(col, .46, 64);
    return { ms:920, html: fxSvg(fxBeamSvg(col, o.big? 1.05 : .86, 0, 520) + fxImpactBurst(195,150,70,c,60,420,true) + fxSpecks(FXP.dust,195,140,10,60,80,440), 'lit')
      + fxRing(51,46,136,c,60,460) + fxRing(51,46,94,FXP.goldHi,130,420) + fxImpactFlash(c,40,300) + fxGlowDiv(51,46,160,c,40,500) + fxEmbers(FXP.dust, 90, 7, 40, 40) };
  },
  radiance(col, o){
    const c = fxMute(col, .46, 64);
    return { ms:1040, html: fxSvg(fxBeamSvg(col, 1.0, 0, 520) + fxSoftRays(195,108,c,0,500,13,58,160) + fxImpactBurst(195,108,80,c,80,420,true) + fxSpecks(FXP.dust,195,106,14,70,60,480), 'lit')
      + fxRing(51,46,160,c,0,520) + fxRing(51,46,116,FXP.goldHi,120,460) + fxRing(51,46,206,c,220,480) + fxImpactFlash(c,40,340) + fxGlowDiv(51,46,190,c,0,540) + fxEmbers(FXP.dust, 100, 10, 36, 34) };
  },
  holyburst(col, o){
    const c = fxMute(col, .46, 62);
    return { ms:1040, html: fxSvg(fxBeamSvg(col, 1.0, 0, 560) + fxSoftRays(195,108,c,40,480,10,40,130) + fxImpactBurst(195,108,64,c,60,460,true) + fxSpecks(FXP.dust,195,106,16,78,80,500), 'lit')
      + fxRing(51,46,180,c,40,560) + fxRing(51,46,132,FXP.goldHi,120,480) + fxRing(51,46,228,c,200,520) + fxImpactFlash(c,40,340) + fxGlowDiv(51,46,180,c,0,560) + fxEmbers(FXP.dust, 100, 12, 32, 30) };
  },
  purify(col, o){
    const c = fxMute(col, .46, 64), gr = fxMute('#7fd88a', .46, 54);
    return { ms:1040, html: fxSvg(fxSoftRays(195,108,c,30,440,12,34,160) + fxImpactBurst(195,108,74,c,50,400,true) + fxSpecks(FXP.dust,195,106,12,60,60,440), 'lit')
      + fxRing(51,46,146,c,30,480) + fxRing(51,46,102,FXP.goldHi,90,420) + fxImpactFlash(c,40,300)
      + fxRing(14.4,78,108,gr,0,480) + fxGlowDiv(14.4,74,150,gr,0,500) + fxPlusDivs(fxLight(gr,1.3), 6) };
  },
  heal(col, o){
    const big = !!o.big, c = fxMute(col, .52, 60);
    return { ms:1060, html: fxSvg(fxPillarSvg(col, big? 1.2 : 1) + fxLotusSvg(col, 40) + fxSpecks(FXP.dust, 56, 150, big? 12 : 8, 44, 60, 520), 'lit')
      + fxRing(14.4,78, big? 150 : 118, c, 0, 520) + fxRing(14.4,78, 82, fxLight(c,1.3), 130, 460) + fxGlowDiv(14.4,72, big? 210 : 165, c, 0, 580) + fxPlusDivs(c, big? 8 : 5) + fxEmbers(fxLight(c,1.25), 80, big? 9 : 6, 8, 34) };
  },
  grace(col, o){
    const c = fxMute(col, .52, 62), id = fxId();
    const defs = `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".42"/><stop offset=".55" stop-color="${c}" stop-opacity=".2"/><stop offset="1" stop-color="${fxLight(c,1.3)}" stop-opacity="0"/></linearGradient></defs>`;
    const pil = `<g class="fxPilG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(540)}"><polygon points="22,206 92,206 80,10 34,10" fill="url(#${id})" style="filter:url(#fxBlur)"/></g>`;
    return { ms:1000, html: fxSvg(defs + pil + runesUp(FXP.goldHi, 56, 160, 6) + fxHexSigil(56,166,60,c,60,480,0) + fxSpecks(FXP.dust, 56, 150, 9, 44, 60, 520), 'lit')
      + fxRing(14.4,76,126,c,0,520) + fxRing(14.4,76,94,FXP.goldHi,140,460) + fxGlowDiv(14.4,72,170,c,0,540) + fxEmbers(FXP.dust, 80, 6, 8, 36) };
  },
  /* 사격 계열 */
  dart(col, o){
    const c = fxMute(col, .58, 46);
    return { ms:740, html: fxSvg(fxArrowSvg(col, 0, 300, 0, -26.1) + fxImpactBurst(194,104,42,c,190,320) + fxSpecks(c,194,104,6,38,200,320)) +
      fxRing(51,46,76,c,200,320) + fxImpactFlash(c,190,260) + fxBubbles(c, 200, 50, 4) + fxMistDots(c, '', 2) };
  },
  volley(col, o){
    const c = fxMute(col, .46, 62);
    let svg = '';
    for(let i=0;i<3;i++) svg += fxArrowSvg(i===1? fxLight(c,1.4) : col, i*110, 300, (i-1)*15, -26.1 + (i-1)*3.2);
    return { ms:900, html: fxSvg(svg + fxImpactBurst(195,106,56,c,220,320) + fxSpecks(FXP.boneHi,195,106,8,44,240,320)) + fxImpactFlash(c,220,280) + fxRing(51,46,76,c,240,300) + fxRing(51,46,58,FXP.boneHi,340,260) + fxRing(51,46,82,c,430,280) };
  },
  mark(col, o){
    const c = fxMute(col, .58, 60);
    const ret = `<g transform="translate(195 106)"><g class="fxRetG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(300)}">
        <circle r="46" fill="none" stroke="${fxA(c,.85)}" stroke-width="1.8" stroke-dasharray="30 12 12 12" style="filter:url(#fxRoughS)"/>
        <circle r="26" fill="none" stroke="${fxA(FXP.boneHi,.55)}" stroke-width="1"/>
        <path d="M -62 0 L -36 0 M 62 0 L 36 0 M 0 -62 L 0 -36 M 0 62 L 0 36" stroke="${fxA(c,.85)}" stroke-width="1.8" stroke-linecap="round"/>
        <circle r="3.6" fill="${FXP.emberHi}"/>
      </g></g>`;
    return { ms:940, html: fxSvg(ret + fxArrowSvg(col, 60, 300, 0, -26.1) + fxSoftRays(195,106,c,300,360,8,44,86) + fxSpecks(FXP.emberHi,195,106,6,40,300,320), 'lit') + fxRing(51,46,100,c,300,360) + fxImpactFlash(c,280,260) };
  },
  /* 흡혈·영혼 */
  drain(col, o){
    const soul = !!o.soul, c1 = fxMute(o.c || '#a83a2b', .68, 50);
    const oc = soul ? fxMute('#8f7fb0', .5, 56) : c1;
    let svg = '';
    if(o.slash){
      svg += fxBrushSlash(195,106,-34,.9,{core:fxLight(c1,1.25), blood:FXP.blood, delay:0, dur:320}) + fxBrushSlash(195,106,30,.74,{core:FXP.bone, blood:FXP.ox, delay:50, dur:280});
      if(o.fang){
        let fangs = '';
        for(let i=0;i<4;i++) fangs += `<path d="M ${-52+i*30} -32 L ${-44+i*30} -2 L ${-56+i*30} -2 Z" fill="${fxA(FXP.boneHi,.9)}" stroke="${fxA(FXP.ink,.6)}" stroke-width=".6"/>`;
        svg += `<g transform="translate(195 106) rotate(-34)"><g class="fxArcG" style="animation-delay:${FX_T(40)};animation-duration:${FX_T(360)}">${fangs}</g></g>`;
      }
    }
    return { ms:1020, html: fxSvg(svg + fxImpactBurst(195,106,58,c1,30,300) + fxSpecks(oc,195,106,7,44,40,340)) + fxBloodOrbs(oc, soul? 7 : 6) + fxImpactFlash(c1,30,280) + fxRing(51,46,94,c1,40,340) + fxGlowDiv(51,46,126,c1,20,340) + fxRing(14.4,74,94,oc,360,400) + fxGlowDiv(14.4,72,126,oc,340,400) };
  },
  bloodarmor(col, o){
    const c = fxMute(col, .68, 50);
    return { ms:1020, html: fxSvg(fxBrushSlash(195,106,-30,.96,{core:fxLight(c,1.25), blood:FXP.blood, delay:0, dur:360}) + fxBrushSlash(195,106,26,.74,{core:FXP.bone, blood:FXP.ox, delay:50, dur:320}) + runesUp(fxLight(c,1.2), 56, 164, 5) + fxImpactBurst(195,106,58,c,60,300)) +
      fxRing(51,46,102,c,50,340) + fxImpactFlash(c,60,260) + fxRing(14.4,78,112,c,0,480) + fxRing(14.4,78,80,fxLight(c,1.3),140,440) + fxGlowDiv(14.4,74,150,c,0,500) + fxPlusDivs(fxLight(c,1.3), 4) };
  },
  dragon(col, o){
    const spd = FX_SPD(), id = fxId();
    setTimeout(()=>{ spawnSparks('foe', 18, FXP.emberHi, true); }, 220/spd);
    const c = fxMute(col, .7, 50);
    const sootPath = 'M -6 -8 C 30 -20 76 -34 128 -50 C 152 -42 170 -24 176 0 C 170 24 152 42 128 50 C 76 34 30 20 -6 8 Z';
    const corePath = 'M 0 -5 C 28 -12 70 -22 122 -34 C 142 -26 156 -14 162 0 C 156 14 142 26 122 34 C 70 22 28 12 0 5 Z';
    const hotPath  = 'M 2 -2 C 24 -6 58 -12 100 -22 C 114 -14 122 -6 126 0 C 122 6 114 14 100 22 C 58 12 24 6 2 2 Z';
    const tongueTop = 'M 26 -18 L 54 -34 L 46 -24 L 80 -44 L 70 -32 L 104 -54 L 92 -40 L 130 -64 L 116 -46 L 156 -70 L 140 -46 L 104 -32 L 114 -26 L 70 -14 L 80 -10 L 42 -6 Z';
    const tongueBot = 'M 26 18 L 54 34 L 46 24 L 80 44 L 70 32 L 104 54 L 92 40 L 130 64 L 116 46 L 156 70 L 140 46 L 104 32 L 114 26 L 70 14 L 80 10 L 42 6 Z';
    const sdefs = `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FXP.soot}" stop-opacity=".2"/><stop offset=".16" stop-color="${FXP.soot}" stop-opacity=".85"/><stop offset=".62" stop-color="#221811" stop-opacity=".55"/><stop offset="1" stop-color="${FXP.soot}" stop-opacity="0"/></linearGradient></defs>`;
    const ldefs = `<defs>
      <linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${FXP.boneHi}" stop-opacity=".62"/><stop offset=".14" stop-color="${FXP.emberHi}" stop-opacity=".58"/><stop offset=".42" stop-color="${c}" stop-opacity=".52"/><stop offset=".78" stop-color="${FXP.char}" stop-opacity=".34"/><stop offset="1" stop-color="${FXP.char}" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${fxA(FXP.boneHi,.62)}"/><stop offset=".3" stop-color="${fxA(FXP.emberHi,.48)}"/><stop offset=".7" stop-color="${fxA(c,.26)}"/><stop offset="1" stop-color="${fxA(FXP.char,0)}"/></linearGradient>
      <radialGradient id="${id}t" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${fxA(FXP.emberHi,.8)}"/><stop offset=".42" stop-color="${fxA(c,.46)}"/><stop offset="1" stop-color="${fxA(FXP.char,0)}"/></radialGradient>
    </defs>`;
    const soot = `<svg class="fxSvg fx-dark" viewBox="0 0 390 230" preserveAspectRatio="none">${fxDefs()}${sdefs}
      <g transform="translate(84 158) rotate(-26.2)"><g class="fxBreathG" style="transform-origin:0 50%;transform-box:fill-box;animation-delay:${FX_T(0)};animation-duration:${FX_T(640)}">
        <path d="${sootPath}" fill="url(#${id}s)" opacity=".9" style="filter:url(#fxSmoke)"/>
        <circle cx="46" cy="-4" r="17" fill="#14100d" opacity=".55" style="filter:url(#fxSmoke)"/>
        <circle cx="84" cy="10" r="21" fill="#14100d" opacity=".5" style="filter:url(#fxSmoke)"/>
        <circle cx="108" cy="-16" r="22" fill="#14100d" opacity=".5" style="filter:url(#fxSmoke)"/>
        <circle cx="134" cy="18" r="20" fill="#14100d" opacity=".45" style="filter:url(#fxSmoke)"/>
        <circle cx="58" cy="2" r="13" fill="#17120e" opacity=".6" style="filter:url(#fxSmoke)"/>
        <circle cx="96" cy="-5" r="16" fill="#17120e" opacity=".55" style="filter:url(#fxSmoke)"/>
        <circle cx="74" cy="8" r="12" fill="#17120e" opacity=".5" style="filter:url(#fxSmoke)"/>
      </g></g></svg>`;
    const lit = fxSvg(ldefs + `
      <g transform="translate(84 158) rotate(-26.2)"><g class="fxBreathG" style="transform-origin:0 50%;transform-box:fill-box;animation-delay:${FX_T(0)};animation-duration:${FX_T(640)}">
        <path d="${tongueTop}" fill="url(#${id}c)" opacity=".55" style="filter:url(#fxFlame)"/>
        <path d="${tongueBot}" fill="url(#${id}c)" opacity=".55" style="filter:url(#fxFlame)"/>
        <path d="${corePath}" fill="url(#${id}c)" opacity=".85" style="filter:url(#fxFlame)"/>
        <g style="filter:url(#fxRough)"><ellipse cx="38" cy="0" rx="30" ry="15" fill="url(#${id}t)"/><ellipse cx="76" cy="-4" rx="30" ry="20" fill="url(#${id}t)"/><ellipse cx="110" cy="-8" rx="28" ry="24" fill="url(#${id}t)"/><ellipse cx="134" cy="8" rx="20" ry="20" fill="url(#${id}t)"/><ellipse cx="62" cy="12" rx="22" ry="14" fill="url(#${id}t)"/></g>
        <path d="${hotPath}" fill="url(#${id}h)" opacity=".62" style="filter:url(#fxRough)"/>
        <path d="M 8 0 Q 46 -7 88 -2 T 142 -4" fill="none" stroke="${fxA(FXP.emberHi,.65)}" stroke-width="1.3" stroke-linecap="round" style="filter:url(#fxRoughS)"/>
        <path d="M 14 3 Q 54 8 92 3 T 132 5" fill="none" stroke="${fxA(FXP.emberHi,.5)}" stroke-width="1" stroke-linecap="round" style="filter:url(#fxRoughS)"/>
      </g></g>
      <g transform="translate(195 106)">${fxImpactBurst(0,0,92,c,210,460,true)}${fxFlameTongues(0,0,FXP.ember,230,460,1.0)}${fxSpecks(FXP.emberHi,0,0,14,74,220,460)}</g>`, 'lit');
    let em = '';
    for(let i=0;i<14;i++){
      const sz = 2.6 + (i%4)*1.5;
      em += `<i class="fxOrb" style="--x0:${22+(i%3)*3}%;--y0:${70+(i%2)*3}%;--xm:${30+(i*11)%20}%;--ym:${24+(i*7)%20}%;--x1:${48+(i%4)*3}%;--y1:${40+(i%3)*5}%;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;margin:${-sz/2}px 0 0 ${-sz/2}px;background:radial-gradient(circle,${fxA(FXP.boneHi,.95)} 0%,${fxA(FXP.emberHi,.9)} 35%,${fxA(FXP.ember,.75)} 70%,transparent 100%);animation-delay:${FX_T(20+i*34)};animation-duration:${FX_T(420)}"></i>`;
    }
    return { ms:1180, html: soot + lit + em + fxMistDots(FXP.soot, 'fxMistDark', 2) + fxRing(51,46,150,c,240,480) + fxRing(51,46,106,FXP.emberHi,300,420) + fxImpactFlash(c,230,400) + fxGlowDiv(51,46,170,c,200,480) + fxEmbers(FXP.emberHi, 260, 10, 38, 40) };
  },
};

/* ─────────── 47개 스킬 명시 매핑 ─────────── */
const BT_SKFX = {
  /* 전사 */
  smash:        ['lunge-slash','arc1',{c:'#f3e6cf', big:1}],
  combo:        ['lunge-slash','arc3',{c:'#ffe9c4'}],
  bash:         ['shield-ram','bash',{c:'#ffd166'}],
  vampcut:      ['drain-pull','drain',{c:'#ff3b5c', slash:1}],
  frenzy:       ['lunge-slash','cross',{c:'#ff2e4e', big:1, flash:1, stop:1}],
  /* 마법사 */
  fireball:     ['cast-up','fire',{c:'#ff9a3d'}],
  bolt:         ['cast-up','bolt',{c:'#9fd8ff', n:2}],
  frost:        ['cast-up','ice',{c:'#8fe6ff'}],
  arcane:       ['cast-up','arcane',{c:'#b79cff'}],
  drain:        ['drain-pull','drain',{c:'#c08cff', soul:1}],
  /* 성직자 */
  smite:        ['cast-up','hammer',{c:'#ffd166'}],
  healLight:    ['buff-aura','heal',{c:'#ffe08a'}],
  blessWall:    ['buff-aura','dome',{c:'#ffe08a'}],
  judgment:     ['cast-up','beam',{c:'#ffe27a', big:1}],
  purify:       ['cast-up','purify',{c:'#ffe9a0'}],
  /* 사냥꾼 */
  venom:        ['bow-shoot','dart',{c:'#7fd85a'}],
  vitals:       ['thrust-pierce','pierce',{c:'#c9f4ff'}],
  bleedcut:     ['lunge-slash','bleed',{c:'#ff5d6e'}],
  shadow:       ['buff-aura','shadow',{c:'#8a6cff'}],
  volley:       ['bow-shoot','volley',{c:'#dff6ff'}],
  /* 드라군 */
  lance:        ['thrust-pierce','lance',{c:'#58c7e0'}],
  scales:       ['buff-aura','scales',{c:'#4fe0c0'}],
  ironwall:     ['shield-ram','iron',{c:'#ffd166'}],
  dragonwrath:  ['buff-aura','dragon',{c:'#ff9a2e', big:1, flash:1, stop:1}],
  bloodarmor:   ['lunge-slash','bloodarmor',{c:'#ff4460'}],
  /* 성녀 */
  sanctuary:    ['buff-aura','sanctuary',{c:'#ffe08a', big:1}],
  holyHeal:     ['buff-aura','heal',{c:'#ffd76a', big:1}],
  radiance:     ['cast-up','radiance',{c:'#fff0b0', big:1}],
  grace:        ['buff-aura','grace',{c:'#ffe08a'}],
  gracespear:   ['thrust-pierce','lance',{c:'#ffd76a', holy:1}],
  /* 보상 풀 */
  crush:        ['lunge-slash','crush',{c:'#ffb066', big:1, stop:1}],
  harvest:      ['drain-pull','drain',{c:'#ff4d6d', slash:1, big:1}],
  plague:       ['cast-up','plague',{c:'#8fe05a'}],
  ruin:         ['lunge-slash','guillotine',{c:'#ff2e55', big:1, flash:1, stop:1}],
  renewal:      ['buff-aura','heal',{c:'#7de88e'}],
  slaughter:    ['lunge-slash','arc4',{c:'#ff4d6d', big:1, stop:1}],
  holyburst:    ['cast-up','holyburst',{c:'#ffe680', big:1, flash:1, stop:1}],
  shadowstrike: ['lunge-slash','shadowstrike',{c:'#9a6cff'}],
  ward:         ['buff-aura','dome',{c:'#9fd8ff'}],
  bloodfang:    ['drain-pull','drain',{c:'#ff2e55', slash:1}],
  arcaneNova:   ['cast-up','nova',{c:'#c98cff'}],
  frostNova:    ['cast-up','icenova',{c:'#a8ecff'}],
  reflectPlate: ['buff-aura','reflect',{c:'#c8e4ff'}],
  execution:    ['lunge-slash','guillotine',{c:'#ff2e55', big:1, flash:1, stop:1}],
  huntmark:     ['bow-shoot','mark',{c:'#ffd166'}],
  venombite:    ['drain-pull','drain',{c:'#9bf05a', slash:1, fang:1}],
  stonegaze:    ['cast-up','petrify',{c:'#b9a0ff'}],
  /* v5.16 신규 직업 4종 전용 12종 */
  silentstrike: ['lunge-slash','shadowstrike',{c:'#b07df0'}],
  thousandcuts: ['lunge-slash','arc4',{c:'#c9a0ff', slash:1}],
  assassinate:  ['lunge-slash','guillotine',{c:'#b07df0', big:1, flash:1, stop:1}],
  soulharvest:  ['drain-pull','drain',{c:'#7fd85a', soul:1}],
  boneward:     ['buff-aura','dome',{c:'#cfe4cf'}],
  cursewail:    ['cast-up','petrify',{c:'#9be86a'}],
  bloodlance:   ['thrust-pierce','lance',{c:'#e04848'}],
  crimsonfeast: ['drain-pull','drain',{c:'#ff2e55', slash:1, big:1}],
  crimsonmoon:  ['lunge-slash','cross',{c:'#e04848', big:1, flash:1, stop:1}],
  valkshield:   ['buff-aura','dome',{c:'#ffd98a', big:1}],
  heavenspear:  ['thrust-pierce','lance',{c:'#ffe08a', holy:1}],
  ragnarok:     ['cast-up','holyburst',{c:'#ffe680', big:1, flash:1, stop:1}],
};
const BT_MOTION_MS = { 'lunge-slash':440, 'thrust-pierce':460, 'shield-ram':460, 'cast-up':520, 'bow-shoot':380, 'buff-aura':560, 'drain-pull':480 };

function btSkFx(id, sk){
  const t = BT_SKFX[id];
  if(t) return t;
  const f = (sk && sk.fx) || {};
  if(f.healPct) return ['buff-aura','heal',{c:'#ffe08a'}];
  if(f.shieldPct || f.barrier || f.evade || f.reflect) return ['buff-aura','dome',{c:'#ffe08a'}];
  if(sk && sk.el==='holy') return ['cast-up','beam',{c:'#ffe27a'}];
  if(sk && sk.el==='poison') return ['cast-up','plague',{c:'#8fe05a'}];
  if(sk && sk.el==='pierce') return ['thrust-pierce','pierce',{c:'#c9f4ff'}];
  if(sk && sk.el==='magic') return ['cast-up','nova',{c:'#c98cff'}];
  return ['lunge-slash','arc1',{c:'#f3e6cf'}];
}
function fxHasStop(id){ const t = BT_SKFX[id]; return !!(t && t[2] && t[2].stop); }

/* ─────────── 몸동작 · 배지 ─────────── */
function fxMotion(el, cls, ms){
  if(!el) return;
  const all = ['m-lunge-slash','m-thrust-pierce','m-shield-ram','m-cast-up','m-bow-shoot','m-buff-aura','m-drain-pull','m-eLunge','m-eCast','m-eSlam'];
  all.forEach(c=>el.classList.remove(c));
  void el.offsetWidth;
  el.style.animationDuration = FX_T(ms);
  el.classList.add(cls);
  clearTimeout(el._fxMT);
  el._fxMT = setTimeout(()=>{ el.classList.remove(cls); el.style.animationDuration=''; }, FX_MS(ms));
}
function fxBadge(nm, col, kind){
  const h = fxRoot(); if(!h) return;
  const d = document.createElement('div');
  d.className = 'fxBadge' + (kind==='enemy'? ' enemy':'');
  d.style.setProperty('--c', fxMute(col, .62, 60));
  d.style.animationDuration = FX_T(760);
  d.innerHTML = `<b>${nm}</b>`;
  h.appendChild(d);
  setTimeout(()=>{ if(d.parentNode) d.parentNode.removeChild(d); }, FX_MS(760));
}

/* ─────────── 진입점: 아군 스킬 ─────────── */
function fxSkillStart(id, sk, mw){
  if(!fxRoot()) return;
  const spec = btSkFx(id, sk);
  const motion = spec[0], kind = spec[1], o = spec[2] || {};
  const col = o.c || ((DATA.ELS[sk.el]||DATA.ELS.physical).col);
  const spd = FX_SPD();
  fxClear();
  fxMotion(mw, 'm-'+motion, BT_MOTION_MS[motion] || 440);
  fxBadge(sk.nm, col, 'skill');
  const build = FX_BUILD[kind] || FX_BUILD.arc1;
  let out; try{ out = build(col, o, sk); }catch(e){ out = {html:'', ms:400}; }
  if(out && out.html) fxAdd(out.html, out.ms || 600, 'fx-'+kind);
  if(o.flash) setTimeout(()=>{ if(typeof G!=='undefined' && G.battle) flashWhite(); }, 140/spd);
  if(o.big || o.stop) setTimeout(()=>{ if(typeof G!=='undefined' && G.battle) critShake(); }, 170/spd);
  if(o.slash || kind==='hammer' || kind==='beam' || kind==='holyburst' || kind==='radiance' || kind==='dragon' || kind==='cross' || kind==='crush' || kind==='guillotine' || kind==='lance'){
    setTimeout(()=>{ spawnSparks('foe', o.big? 14 : 8, fxMute(col, .66, 58), !!o.big); }, 150/spd);
  }
  return spec;
}

/* ─────────── 진입점: 적 공격 ─────────── */
function fxEnemyStart(mv, e){
  if(!fxRoot()) return;
  const nm = mv.nm || '', f = mv.fx || {};
  const kind = (e && e.kind) || 'battle';
  const boss = kind==='boss' || kind==='calamity';
  const heavy = boss || (mv.pwr||0) >= 180 || !!f.stun || !!f.petrify;
  const hits = mv.hits || 1;
  let col = '#a83a2b';
  if(f.poison) col = '#5e7038'; else if(f.petrify || f.stun) col = '#7a6e92'; else if(f.bleed) col = '#8a2a20';
  const dark = /외침|절규|장막|위엄|군무|심판|폭발|파괴|저주|속삭|재생|빙갑|방벽|단죄/.test(nm);
  const fw = document.getElementById('foeWrap');
  fxClear();
  fxBadge('적 · ' + nm, dark ? '#9a86c4' : '#b0453a', 'enemy');
  if(dark && !boss && (mv.pwr||0) < 200){
    fxMotion(fw, 'm-eCast', 440);
    const c = fxMute(col, .5, 52);
    let waves = '';
    for(let i=0;i<3;i++){
      waves += `<g class="fxFly" style="--tx:-128px;--ty:52px;animation-delay:${FX_T(i*70)};animation-duration:${FX_T(320)}"><path d="M 182 ${90+i*12} Q 150 ${112+i*16} 112 ${96+i*20} Q 144 ${120+i*14} 182 ${104+i*12} Z" fill="${fxA(fxDark(c,.6), .5)}" style="filter:url(#fxRough)"/></g>`;
    }
    const html = fxSvg(
      `<g transform="translate(195 108)"><g class="fxBurstG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(380)}">
        <circle r="52" fill="${fxA(fxDark(c,.45), .5)}" style="filter:url(#fxSmoke)"/>
        <circle r="36" fill="none" stroke="${fxA(c,.7)}" stroke-width="1.6" stroke-dasharray="10 8" style="filter:url(#fxRoughS)"/>
      </g></g>` + waves + fxSpecks(c, 195, 106, 8, 46, 60, 340)
    ) + fxRing(14.4,78,126,c,120,400) + fxRing(14.4,78,86,FXP.bone,190,340) + fxImpactFlash(c,140,300);
    fxAdd(html, 760, 'fx-eDark');
    setTimeout(()=>{ spawnSparks('me', 8, fxMute(col, .66, 56)); }, 160/FX_SPD());
    return;
  }
  if(heavy){
    fxMotion(fw, 'm-eSlam', 500);
    const c = fxMute(col, .66, 50);
    const waves = hits>1? 2 : 1;
    let fly = '';
    for(let i=0;i<waves;i++){
      const dl = 140 + i*230;
      fly += `<g class="fxFly" style="--tx:-118px;--ty:58px;animation-delay:${FX_T(dl)};animation-duration:${FX_T(300)}">
          <path d="M 174 92 Q 148 122 172 152 Q 156 122 174 92 Z" fill="${fxA(fxDark(c,.5), .6)}" style="filter:url(#fxRough)"/>
          <path d="M 160 98 Q 142 122 160 146" fill="none" stroke="${FXP.bloodHi}" stroke-width="2.4" stroke-linecap="round" opacity=".85" style="filter:url(#fxRoughS)"/>
          <path d="M 152 104 Q 138 122 152 140" fill="none" stroke="${fxLight(c,1.2)}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
        </g>`;
    }
    const html = fxSvg(
      fxImpactBurst(195,112,96,c,0,420) + fxGroundCracks(195,160,c) +
      fxClawGash(64,166,150,.78,FXP.bloodHi,60,420) + fxClawGash(66,170,138,.66,FXP.ox,80,420) +
      fxSpecks(FXP.stone, 195, 140, 10, 70, 30, 420) + fly
    ) + fxRing(51,46,186,c,0,480) + fxRing(51,46,128,fxLight(c,1.2),70,420) + fxGlowDiv(51,46,190,c,0,460) +
      fxRing(14.4,78,128,c,300,420) + fxRing(14.4,78,86,FXP.bone,360,360) + fxImpactFlash(c,300,320) + fxEmbers(FXP.ember, 120, 7);
    fxAdd(html, 1100, 'fx-eSlam');
    setTimeout(()=>{ spawnSparks('me', 12, fxMute(col, .66, 56), true); }, 320/FX_SPD());
    return;
  }
  fxMotion(fw, 'm-eLunge', 420);
  const c = fxMute(col, .66, 50);
  const claws = hits>1? 2 : 1;
  let svg = '';
  for(let i=0;i<claws;i++){
    const dl = i*220;
    svg += fxClawGash(63,166,153,.72,FXP.bloodHi,dl+30,380) + fxClawGash(66,170,138,.64,fxLight(c,1.15),dl+120,380) + fxClawGash(61,172,160,.56,FXP.ox,dl+200,380);
  }
  const html = fxSvg(svg + fxImpactBurst(63,168,54,c,150,340) + fxSpecks(FXP.bloodHi,63,168,8,44,170,340)) + fxRing(14.4,78,102,c,150,360) + fxRing(14.4,78,68,FXP.bone,210,300) + fxImpactFlash(c,160,260);
  fxAdd(html, 900, 'fx-eClaw');
}

/* ─────────── 진입점: 단말마 폭발 ─────────── */
function fxAgony(){
  if(!fxRoot()) return;
  fxClear();
  const id = fxId();
  const cr = fxMute('#c0392f', .66, 36);
  const defs = `<defs>
      <radialGradient id="${id}r" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#4a1613" stop-opacity=".8"/><stop offset=".5" stop-color="#260c0b" stop-opacity=".6"/><stop offset="1" stop-color="#0a0606" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}s" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#7c382e"/><stop offset=".42" stop-color="#58221c"/><stop offset="1" stop-color="#1f0b0a"/></linearGradient>
    </defs>`;
  const svg = fxSvg(defs +
    `<g transform="translate(195 106)">
      <g class="fxBurstG" style="animation-delay:${FX_T(0)};animation-duration:${FX_T(560)}">
        <circle r="118" fill="url(#${id}r)" opacity=".85" style="filter:url(#fxSmoke)"/>
        <circle r="96" fill="none" stroke="${fxA(FXP.ox,.55)}" stroke-width="2" stroke-dasharray="28 16 8 20" style="filter:url(#fxRough)"/>
      </g>
      ${fxSoftRays(0,0,cr,0,560,12,46,144)}
      <g class="fxAgSkull" style="animation-delay:${FX_T(10)};animation-duration:${FX_T(620)}">
        <g transform="scale(.96) rotate(-2)">
          <g style="filter:url(#fxRoughS)">
            <path d="M -40 -8 Q -42 -32 -26 -44 Q -12 -52 0 -52 Q 12 -52 26 -44 Q 42 -32 40 -8 Q 40 4 30 10 Q 25 12 23 19 L 23 28 L -23 28 L -23 19 Q -25 12 -30 10 Q -40 4 -40 -8 Z" fill="url(#${id}s)" stroke="#0c0404" stroke-width="2.2"/>
            <ellipse cx="-29" cy="-18" rx="6" ry="13" fill="#170808" opacity=".55"/>
            <ellipse cx="29" cy="-18" rx="6" ry="13" fill="#170808" opacity=".55"/>
            <path d="M 40 -8 Q 42 -32 26 -44 Q 38 -30 34 -4 Q 33 8 25 14 L 23 28 L 10 28 Q 24 16 26 0 Z" fill="#100606" opacity=".55"/>
            <path d="M -34 -22 Q -27 -41 -7 -47" fill="none" stroke="#c99b86" stroke-opacity=".32" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M -27 -14 Q -18 -23 -8 -15 Q -7 -2 -16 4 Q -27 2 -27 -14 Z" fill="#0a0404"/>
            <path d="M 27 -14 Q 18 -23 8 -15 Q 7 -2 16 4 Q 27 2 27 -14 Z" fill="#0a0404"/>
            <path d="M 0 -4 L -5 9 L 0 11 L 5 9 Z" fill="#0a0404"/>
            <path d="M 22 -42 l -4 12 l 5 7 l -3 12" fill="none" stroke="#120707" stroke-width="1.5" opacity=".85"/>
            <path d="M -20 -30 l 5 8 l -4 5" fill="none" stroke="#120707" stroke-width="1.3" opacity=".7"/>
            <path d="M -8 -52 l 3 8 l -4 5" fill="none" stroke="#120707" stroke-width="1.2" opacity=".6"/>
          </g>
          <g style="filter:url(#fxDry)" opacity=".92">
            <path d="M -23 26 L 23 26 L 22 40 Q 12 47 0 47 Q -12 47 -22 40 Z" fill="url(#${id}s)"/>
            <path d="M -14 28 L -13 44 M -5 28 L -4 46 M 5 28 L 4 46 M 14 28 L 13 44" stroke="#0a0404" stroke-width="2.4" opacity=".85"/>
          </g>
          <ellipse cx="0" cy="43" rx="40" ry="12" fill="#15110e" opacity=".5" style="filter:url(#fxSmoke)"/>
        </g>
      </g>
    </g>`) + fxSvg(fxSpecks(FXP.ash, 195, 106, 16, 86, 120, 520) + fxSpecks(FXP.emberHi, 195, 106, 12, 70, 80, 480) + fxSpecks(cr, 140, 60, 8, 130, 100, 540));
  const html = svg + fxMistDots(FXP.soot, 'fxMistDark', 2) + fxRing(51,46,196,cr,30,560) + fxRing(51,46,136,FXP.ash,90,480) + fxRing(51,46,252,cr,140,560) + fxRing(14.4,78,146,cr,300,460) + fxImpactFlash(cr,20,480) + fxGlowDiv(51,46,220,cr,0,560) + fxEmbers(FXP.emberHi, 80, 10, 36, 34);
  fxAdd(html, 1200, 'fx-agony');
  critShake();
}

/* 적 처치 소소한 폭발 */
function fxFoeDown(){
  if(!fxRoot()) return;
  const c = fxMute('#b0564a', .6, 50);
  const html = fxSvg(fxImpactBurst(195,108,70,c,0,360) + fxBrushSlash(195,108,-20,.62,{core:FXP.bone, blood:FXP.blood, delay:0, dur:340}) + fxBrushSlash(195,108,24,.54,{core:FXP.bone, blood:FXP.ox, delay:60, dur:300}) + fxSpecks(FXP.ash,195,108,10,60,60,360) + fxSpecks(FXP.emberHi,195,108,6,50,40,340)) + fxRing(51,46,98,c,0,360) + fxImpactFlash(c,0,280);
  fxAdd(html, 560, 'fx-down');
}
