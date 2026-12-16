// 팬미팅 행사별 '직업 분야' 분류 사실(event-guide-preview/app.js 가 읽는 선택적 sidecar).
// ---------------------------------------------------------------------------
// 목적: 1MB 단일행 updates.js 자료를 다시 쓰지 않고, 공식 근거가 확인된 팬미팅 행사의
//       직업 분야(fanFields)만 행사 id 단위로 덮어씁니다. app.js 는 eventAxisValues()
//       에서 팬미팅(fanFields) 축에 한해 이 표를 우선 적용합니다.
// 원칙:
//   - 여기 값은 '공식 프로필/공식 안내'에서 확인된 직업 사실만 넣습니다(추측 금지).
//   - 자료(updates.js)나 일정·문구·확인시각은 바꾸지 않습니다. 직업 분야만 보정합니다.
//   - 확인 시각(checkedAt)은 조사 실행기록에서 확인된 실제 시각을 그대로 씁니다.
//   - profileSources 는 짧은 공식 출처 링크만 둡니다(긴 인용문 복사 없음).
// 이 파일은 index.html 에서 app.js 보다 먼저 로드됩니다.
(function () {
  "use strict";

  var CHECKED_AT = "2026-11-17T08:42:50.630Z";

  // 행사 id → { fanFields: [...], profileSources: [{label, url}] }
  var MAP = {
    // 정해인 — FNC 공식 배우(ACTOR) 프로필.
    "jung-hae-in-meet-me-there-seoul-20270320": {
      fanFields: ["배우"],
      profileSources: [
        { label: "FNC 공식 정해인 배우 프로필", url: "https://www.fncent.com/JHI/b/introduce/52949" }
      ]
    },
    "jung-hae-in-meet-me-there-manila-20270131": {
      fanFields: ["배우"],
      profileSources: [
        { label: "FNC 공식 정해인 배우 프로필", url: "https://www.fncent.com/JHI/b/introduce/52949" }
      ]
    },
    // 신혜선 — 매니지먼트 시선 공식 개별 프로필(여배우·연기 크레딧).
    "nol-26015892-shin-hye-sun-20261212": {
      fanFields: ["배우"],
      profileSources: [
        {
          label: "매니지먼트 시선 공식 신혜선 프로필",
          url: "https://seesunent.com/artists/artist.html?product_no=14&cate_no=42&display_group=1"
        }
      ]
    },
    // 정대현 — MA엔터테인먼트 공식 채널(앨범 활동) + 공식 홈.
    "nol-26015073-jung-dae-hyun-20261128": {
      fanFields: ["가수·아이돌"],
      profileSources: [
        { label: "MA엔터테인먼트 공식 인스타그램", url: "https://www.instagram.com/maenter_official/" },
        { label: "정대현 공식 홈페이지", url: "https://jdh.bstage.in/" }
      ]
    },
    // SUNWOO(선우) — THE BOYZ 공식 멤버 프로필 + 공식 주체(AT AREA) 회차 공지.
    "nol-26015133-sunwoo-20261121": {
      fanFields: ["가수·아이돌"],
      profileSources: [
        { label: "THE BOYZ 공식 SUNWOO 멤버 프로필", url: "https://theboyz.jp/s/n61/artist/11?ima=3755" },
        { label: "AT AREA 공식 회차 공지(Instagram)", url: "https://www.instagram.com/p/Deq4uTHyeU8/" }
      ]
    },
    // FLARE U(플레어 유) — FNC 공식 그룹 프로필(2인조·앨범).
    "fnc-66878-flareu-macau-20270116": {
      fanFields: ["가수·아이돌"],
      profileSources: [
        { label: "FNC 공식 FLARE U 프로필", url: "https://www.fncent.com/FLAREU/b/introduce/65083" }
      ]
    }
  };

  window.GUIDE_FAN_CLASSIFICATIONS = {
    version: "20261117-fanclass1",
    checkedAt: CHECKED_AT,
    byEventId: MAP
  };
})();
