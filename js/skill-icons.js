'use strict';
/* ═══════════ 죽은 자들의 탑 — 스킬 아이콘 (59종 = 기존 47 + v5.16 신규 12 매핑, AI 페인팅 스프라이트 시트 4×3 재사용) ═══════════
   img/skills_a~d.webp : 4×3 그리드(160px 셀). 스킬 id마다 속성·형태에 맞는 고유 일러스트를 매핑한다.
   id는 고정(결정적)이라 중복 호출해도 같은 그림이 나온다. */
(function(){
  const SKILL_ICON_IDS = ['smash','combo','bash','vampcut','frenzy','fireball','bolt','frost','arcane','drain','smite','healLight','blessWall','judgment','purify','venom','vitals','bleedcut','shadow','volley','lance','scales','ironwall','dragonwrath','bloodarmor','sanctuary','holyHeal','radiance','grace','gracespear','crush','harvest','plague','ruin','renewal','slaughter','holyburst','shadowstrike','ward','bloodfang','arcaneNova','frostNova','reflectPlate','execution','huntmark','venombite','stonegaze',
    'silentstrike','thousandcuts','assassinate','soulharvest','boneward','cursewail','bloodlance','crimsonfeast','crimsonmoon','valkshield','heavenspear','ragnarok'];
  /* id → [시트 인덱스, 열(0~3), 행(0~2)] */
  const SK_POS = {
    smash:[0,0,0],
    combo:[0,1,0],
    bash:[0,2,0],
    vampcut:[0,3,0],
    frenzy:[0,0,1],
    fireball:[0,1,1],
    bolt:[0,2,1],
    frost:[0,3,1],
    arcane:[0,0,2],
    drain:[0,1,2],
    smite:[0,2,2],
    healLight:[0,3,2],
    blessWall:[1,0,0],
    judgment:[1,1,0],
    purify:[1,2,0],
    venom:[1,3,0],
    vitals:[1,0,1],
    bleedcut:[1,1,1],
    shadow:[1,2,1],
    volley:[1,3,1],
    lance:[1,0,2],
    scales:[1,1,2],
    ironwall:[1,2,2],
    dragonwrath:[1,3,2],
    bloodarmor:[2,0,0],
    sanctuary:[2,1,0],
    holyHeal:[2,2,0],
    radiance:[2,3,0],
    grace:[2,0,1],
    gracespear:[2,1,1],
    crush:[2,2,1],
    harvest:[2,3,1],
    plague:[2,0,2],
    ruin:[2,1,2],
    renewal:[2,2,2],
    slaughter:[2,3,2],
    holyburst:[3,0,0],
    shadowstrike:[3,1,0],
    ward:[3,2,0],
    bloodfang:[3,3,0],
    arcaneNova:[3,0,1],
    frostNova:[3,1,1],
    reflectPlate:[3,2,1],
    execution:[3,3,1],
    huntmark:[3,0,2],
    venombite:[3,1,2],
    stonegaze:[3,2,2],
    /* v5.16 신규 직업 4종 전용 12종 — 기존 스프라이트 시트 재사용 (남아 있던 48번째 셀 + 주제에 맞는 셀 공유) */
    silentstrike:[3,3,2],
    thousandcuts:[2,3,2],
    assassinate:[3,3,1],
    soulharvest:[2,3,1],
    boneward:[3,2,0],
    cursewail:[3,2,2],
    bloodlance:[1,0,2],
    crimsonfeast:[3,3,0],
    crimsonmoon:[0,3,0],
    valkshield:[1,0,0],
    heavenspear:[2,1,1],
    ragnarok:[3,0,0],
  };
  const SK_SHEETS = ['img/skills_a.webp','img/skills_b.webp','img/skills_c.webp','img/skills_d.webp'];

  /* `skillIcon(skill)` — skill 객체 또는 id 문자열을 받는다. 4×3 스프라이트 시트의 해당 셀을 CSS 배경으로 잘라 보여준다. */
  ART.skillIcon = function(skill){
    const id = typeof skill === 'string' ? skill : (skill && skill.id);
    const p = id ? SK_POS[id] : null;
    if(p){
      const x = (p[1] / 3 * 100).toFixed(4), y = (p[2] / 2 * 100).toFixed(4);
      return `<span class="sk-sprite sk-${id}" role="img" aria-label="${(DATA.SKILLS[id]&&DATA.SKILLS[id].nm)||''}" style="background-image:url(${SK_SHEETS[p[0]]});background-position:${x}% ${y}%"></span>`;
    }
    // 알 수 없는 스킬은 속성 아이콘으로 폴백
    const el = (skill && typeof skill === 'object' && skill.el) || (typeof skill === 'string' && DATA.SKILLS[skill] ? DATA.SKILLS[skill].el : null);
    return ART.elIcon(el || 'physical');
  };
  ART.SKILL_ICON_IDS = SKILL_ICON_IDS;
  ART.SKILL_SHEETS = SK_SHEETS;
  ART.SKILL_ICON_RAW = null;
})();