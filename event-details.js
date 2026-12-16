// 공연·행사 상세 보강 자료 (2026-12-15)
// 공식 예매처·공식 공지 원문에서 확인한 내용만 행사 id별로 정리합니다.
// 화면 문구는 app.js의 상세 렌더가 읽고, 확인하지 않은 내용은 넣지 않습니다.
// 공식 원문 확인일: 2026-12-15 (한국 시각). 기록: docs/progress/2026-12-15-detail-enrichment/
window.GUIDE_EVENT_DETAILS = {
  "nol-26015604-katseye-20270204": {
    updatedAt: "2026-12-15T14:20:00+09:00",
    ageText: "만 12세 이상",
    genreText: "콘서트 · 내한공연",
    overview: [
      "KATSEYE가 첫 월드투어 'THE WILDWORLD TOUR'의 일환으로 2027년 2월 4일(목) 오후 8시 서울 올림픽공원 KSPO DOME에서 첫 단독 내한공연을 엽니다.",
      "공식 예매는 NOL에서 진행하며, 공식 공지에서 EYEKONS 멤버십 선예매·KATSEYE.world Artist 선예매·일반 예매 일정을 안내하고 있습니다. 공연 입장권과 별도로 VIP 상품은 KATSEYE Weverse Shop에서 판매합니다."
    ],
    basics: [
      { labelKey: "detailHost", value: "(주)라이브네이션코리아" },
      { labelKey: "detailContact", value: "1544-1555 (09:00~18:00 연중무휴)" }
    ],
    booking: {
      rows: [
        { labelKey: "detailProvider", value: "NOL 티켓" },
        { labelKey: "detailGeneralSale", value: "2026.11.12(목) 12:00 (KST)" },
        { labelKey: "detailDeadline", value: "2027.02.03(수) 17:00까지" },
        { labelKey: "detailBookingHours", value: "월~토요일 관람 시 전일 17시까지 / 일요일 관람 시 전일 11시까지" }
      ],
      notes: [
        "EYEKONS 멤버십 선예매와 KATSEYE.world Artist 선예매는 2026.11.11(수)까지 종료되었습니다.",
        "VIP 상품은 KATSEYE Weverse Shop에서 구매할 수 있으며, 공연 입장권은 NOL에서 별도로 예매합니다."
      ]
    },
    prices: {
      items: [
        { grade: "스탠딩", price: "165,000원" },
        { grade: "지정석 P", price: "176,000원" },
        { grade: "지정석 R", price: "165,000원" },
        { grade: "지정석 S", price: "154,000원" },
        { grade: "지정석 A", price: "143,000원" },
        { grade: "지정석 B", price: "132,000원" }
      ],
      note: "특정 기간, 특정 공연일에만 판매하는 가격이 있으니 예매 전 NOL 공식 페이지의 [가격 전체 보기]에서 확인하세요. 가격과 잔여석은 변동될 수 있습니다."
    },
    delivery: {
      items: [
        "티켓은 배송으로만 받을 수 있으며 배송료 3,700원이 추가됩니다.",
        "2027.01.11(월) ~ 01.14(목) 4일간 일괄 배송됩니다. NOL 마이페이지 > 배송지 확인에서 주소를 확인하세요.",
        "무통장입금은 2026.11.10 00:00 ~ 2027.02.04 23:59 동안 사용할 수 없습니다.",
        "선택한 공연일·가격에 따라 티켓 수령 방법이 달라질 수 있습니다."
      ]
    },
    refunds: {
      lead: "예매 취소 조건보다 취소 수수료 규정이 우선 적용됩니다. 예매 당일 자정(밤 12시) 이전 취소는 취소 수수료가 없으며 예매 수수료도 환불됩니다. (취소기한 내)",
      items: [
        { period: "관람일 10일 전까지", fee: "장당 4,000원 (티켓 금액의 10% 이내)" },
        { period: "관람일 9~7일 전", fee: "티켓 금액의 10%" },
        { period: "관람일 6~3일 전", fee: "티켓 금액의 20%" },
        { period: "관람일 2일 전 ~ 취소기한", fee: "티켓 금액의 30%" },
        { period: "예매 후 7일 이내", fee: "티켓 금액 전액 환불 (예매 수수료 제외)" }
      ],
      note: "취소 기한이 지난 관람일은 예매와 동시에 취소·환불이 불가합니다. 자세한 규정은 NOL 공식 페이지의 취소 및 환불 안내를 확인하세요."
    },
    venue: {
      name: "KSPO DOME (올림픽공원 체조경기장)",
      address: "서울특별시 송파구 올림픽로 424 (방이동 88-2) 올림픽공원",
      phone: "02-410-1114",
      websiteLabel: "올림픽공원 공식 홈페이지",
      websiteUrl: "https://www.ksponco.or.kr/olympicpark/",
      traffic: [
        "지하철 5·9호선 올림픽공원역 3번 출구",
        "공연장에 늦게 도착하면 관람에 불편이 생길 수 있으니 대중교통을 이용하세요."
      ],
      parking: "주차 안내는 올림픽공원 공식 홈페이지에서 확인하세요."
    },
    notices: [
      "티켓 예매 시 공연 안내사항에 동의한 것으로 간주하며, 내용은 상황에 따라 추가·변경될 수 있습니다. 관람 전 공연 안내사항을 다시 확인하세요."
    ],
    sources: [
      { label: "NOL 공식 예매 페이지", url: "https://nol.yanolja.com/ticket/products/26015604" },
      { label: "NOL World 공식 상품 페이지(영문)", url: "https://world.nol.com/en/ticket/products/26015604" },
      { label: "KATSEYE 공식 Weverse 공지", url: "https://weverse.io/katseye/notice/40503?hl=ko" },
      { label: "NOL World 공식 공연 소개", url: "https://world.nol.com/en/content/festas/01a18b06-06a6-7ddf-88e0-cd08f46254eb" }
    ]
  }
};
