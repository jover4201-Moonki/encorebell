// 공연·방청 준비 안내 — 화면 동작
// 이 파일은 생성물입니다. 직접 수정하지 마세요.
// 원본: src/date-utils.js, src/app/*.js
// 다시 만들기: event-guide-preview 폴더에서 python tools/build_app.py
// 변경 확인: python tools/build_app.py --check
// 배포 사본 동기화: python tools/build_app.py --sync-public
// 일반 script로 불러오므로 모듈 import/export를 쓰지 않습니다.
// 원본 순서:
//   src/date-utils.js
//   src/app/01-config.js
//   src/app/02-classification.js
//   src/app/03-data-search.js
//   src/app/04-icons-theme.js
//   src/app/05-state-events.js
//   src/app/06-guides.js
//   src/app/07-navigation.js
//   src/app/08-list.js
//   src/app/08-verified-links.js
//   src/app/09-banner.js
//   src/app/09-detail.js
//   src/app/10-i18n.js
//   src/app/11-schedule.js
//   src/app/11-suggestions.js
//   src/app/12-results-status.js
//   src/app/13-router.js
//   src/app/14-backup.js
//   src/app/14-collections.js
//   src/app/14-home.js
//   src/app/14-interest-visited.js
//   src/app/14-p0-tools.js
//   src/app/14-p1-tools.js
//   src/app/14-ratings.js
//   src/app/14-reminders.js
//   src/app/14-saved.js
//   src/app/14-stage.js
//   src/app/15-init.js
//   src/app/16-content-i18n.js
//   src/app/17-app-update.js

// 공연·방청 준비 안내 — 화면 동작
// 종료 다음날부터 숨김 판정,
// 대분류/소분류 선택, 한 글자 검색과 추천 목록, 상세 전환과 제목 초점,
// 행사별 개인 메모 상태, 업데이트 상태 표시.
// 일반 script로 불러오므로 모듈 import/export를 쓰지 않습니다.
// 개인 메모는 현재 페이지 메모리에만 저장하며 새로고침하면 초기화됩니다.

// ---- 날짜 관련 순수 함수 (독립 시험용) ----
// 정기 검색이 교체하는 updates.js에는 데이터만 두고, 이 실행 코드는 app.js가 담당합니다.
(function () {
  "use strict";

  var KST_FORMATTER = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  // 'YYYY-MM-DD' 형식과 실제 달력 날짜인지 검사합니다.
  function isIsoDate(value) {
    if (typeof value !== "string") {
      return false;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    var parts = value.split("-");
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    if (m < 1 || m > 12 || d < 1 || d > 31) {
      return false;
    }
    var probe = new Date(Date.UTC(y, m - 1, d));
    return (
      probe.getUTCFullYear() === y &&
      probe.getUTCMonth() === m - 1 &&
      probe.getUTCDate() === d
    );
  }

  // 주어진 Date를 한국 시각 기준 'YYYY-MM-DD'로 변환합니다.
  function kstIsoFromDate(date) {
    var parts = KST_FORMATTER.formatToParts(date);
    var map = {};
    parts.forEach(function (part) {
      map[part.type] = part.value;
    });
    return map.year + "-" + map.month + "-" + map.day;
  }

  // ISO/ms 시각(UTC 등)을 한국 시각 'YYYY-MM-DD'로 바꿉니다. 해석 불가면 "".
  function kstIsoFromInstant(value) {
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) {
      return "";
    }
    return kstIsoFromDate(d);
  }

  // ISO/ms 시각을 한국 시각 'HH:MM'으로 바꿉니다. 해석 불가면 "".
  function kstClockFromInstant(value) {
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) {
      return "";
    }
    var parts = KST_DATETIME_FORMATTER.formatToParts(d);
    var map = {};
    parts.forEach(function (part) {
      map[part.type] = part.value;
    });
    var hour = map.hour === "24" ? "00" : map.hour;
    return hour + ":" + map.minute;
  }

  // 한국 시각 기준 시:분:초를 채운 시각 포맷터(확인 시각 원본 시분초 표시용).
  var KST_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });

  // ISO/문자열 시각을 한국 시각 'YYYY-MM-DD HH:MM:SS'로 변환합니다(원본 시분초 보존).
  // 값이 없거나 해석 불가면 ""를 반환합니다(추정하지 않음).
  function kstDateTime(value) {
    if (typeof value !== "string" || value.trim() === "") {
      return "";
    }
    var trimmed = value.trim();
    // 날짜만 있는 경우: 시분초를 만들지 않고 날짜만 그대로 둡니다.
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return isIsoDate(trimmed) ? trimmed : "";
    }
    var parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) {
      return "";
    }
    var parts = KST_DATETIME_FORMATTER.formatToParts(parsed);
    var map = {};
    parts.forEach(function (part) {
      map[part.type] = part.value;
    });
    return map.year + "-" + map.month + "-" + map.day + " " + map.hour + ":" + map.minute + ":" + map.second;
  }

  // 현재 한국 날짜를 'YYYY-MM-DD'로 반환합니다.
  function todayKstIsoFromNow() {
    return kstIsoFromDate(new Date());
  }

  // ISO 문자열에서 'YYYY-MM-DD' 부분만 KST 날짜로 정규화합니다.
  // 'YYYY-MM-DD' 또는 시간이 포함된 ISO('...T...Z', '...+09:00')를 받습니다.
  function normalizeToKstDate(value) {
    if (typeof value !== "string") {
      return "";
    }
    var trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && isIsoDate(trimmed)) {
      return trimmed;
    }
    // 시간이 포함된 ISO만 Date로 해석하고, KST 날짜로 변환합니다.
    if (/^\d{4}-\d{2}-\d{2}[T ]/.test(trimmed)) {
      var parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        return kstIsoFromDate(parsed);
      }
    }
    return "";
  }

  function isoToUtcDayNumber(iso) {
    var parts = iso.split("-");
    return Math.floor(
      Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) / 86400000
    );
  }

  // 종료된 행사는 한국 시각 기준 종료일까지 포함해 표시하고, 종료 다음날부터 즉시 제외합니다.
  // (기존 '종료 후 7일 노출' 규칙을 폐기: 종료일 당일은 표시, 다음날부터 숨김.)
  // 종료일 미확인·잘못된 값, 잘못된 오늘 날짜는 기존 정책대로 숨깁니다.
  // 오픈런(종료일 미정) 판정(순수 함수, 2026-11-21 QA 강화).
  //  요구: 유효한 시작일 + 확인일(openRunCheckedAt) + 명시적 true + 종료일 없음 일 때만 오픈런으로 인정합니다.
  //  - 나중에 원문에 endDate 가 명시되면(값이 생기면) 오픈런으로 보지 않고 기존 종료 숨김 규칙을 우선합니다.
  //  - startDate/openRunCheckedAt 중 하나라도 유효하지 않으면 오픈런이 아닙니다(추정 금지).
  function isConfirmedOpenRun(event) {
    if (!event || event.confirmedOpenRun !== true) {
      return false;
    }
    if (isIsoDate(event.endDate)) {
      // 종료일이 명시되면 오픈런 미적용(기존 종료 숨김 우선).
      return false;
    }
    return isIsoDate(event.startDate) && isIsoDate(event.openRunCheckedAt);
  }

  function isEventVisibleOnDate(event, todayIso) {
    // 오픈런(종료일 미정)은 공식 원문에 '오픈런'이 명시되고 정확한 시작일·확인일이 확인된 경우에만 표시합니다.
    // 오픈런은 종료일이 없으므로 임의 endDate를 만들지 않습니다. 대신 기준일(openRunCheckedAt)을 함께 보관합니다.
    if (isConfirmedOpenRun(event)) {
      if (!isIsoDate(todayIso)) {
        return false;
      }
      // 시작일 이전이면 아직 '예정', 시작일 이후면 기준일 기준 '진행중'으로 봅니다(무기한 진행 단정 아님 — 화면에 기준일 표시).
      return true;
    }
    if (!event || !isIsoDate(event.endDate)) {
      return false;
    }
    if (!isIsoDate(todayIso)) {
      return false;
    }
    var diff = isoToUtcDayNumber(todayIso) - isoToUtcDayNumber(event.endDate);
    if (diff < 0) {
      return true;
    }
    // 종료일 당일(diff === 0)은 표시, 종료 다음날(diff >= 1)부터 제외.
    return diff <= 0;
  }

  // 행사 상태 분류(순수 함수).
  // todayIso: 오늘(한국) 'YYYY-MM-DD'.
  // 반환: "ongoing"(진행중) | "upcoming"(예정) | "ended"(최근 종료) | "unknown"(미확인).
  // - endDate가 잘못/없음이면 "unknown" (진행중으로 추정하지 않음).
  // - 시작일(startDate)이 확인되지 않으면 진행중/예정을 판정하지 않고 "unknown".
  //   (종료일만 미래라는 이유로 '예정'으로 추정하지 않습니다.)
  // - 표시 여부(종료일 당일까지 표시, 다음날부터 숨김)는 isEventVisibleOnDate가 따로 판정합니다.
  function eventStatusKind(event, todayIso) {
    // 오픈런(종료일 미정, 공식 원문에 '오픈런' 명시 + 정확한 시작일·확인일 확인)은 시작일로 진행중/예정을 판정합니다.
    // 종료 결과는 확인되지 않았으므로 '진행중'은 '마지막 확인 기준 진행중'의 의미입니다(화면에 기준일 표시).
    if (isConfirmedOpenRun(event)) {
      if (!isIsoDate(event.startDate) || !isIsoDate(todayIso)) {
        return "unknown";
      }
      var oRunDiff = isoToUtcDayNumber(todayIso) - isoToUtcDayNumber(event.startDate);
      if (oRunDiff < 0) {
        return "upcoming";
      }
      return "ongoing";
    }
    if (!event || !isIsoDate(event.endDate) || !isIsoDate(todayIso)) {
      return "unknown";
    }
    var today = isoToUtcDayNumber(todayIso);
    var end = isoToUtcDayNumber(event.endDate);
    if (today > end) {
      return "ended";
    }
    // 시작일·종료일 모두 확인된 경우에만 진행중/예정을 구분합니다.
    if (isIsoDate(event.startDate)) {
      var start = isoToUtcDayNumber(event.startDate);
      if (today < start) {
        return "upcoming";
      }
      return "ongoing";
    }
    // 시작일 미확인: 추정하지 않고 미확인으로 둡니다.
    return "unknown";
  }

  // ---- 2026-12-15: 예매·방청 접수 상태 (공식 일정 근거만 사용) ----
  // 공식 일정(schedule)의 예매·신청 기간/문구만으로 상태를 계산합니다.
  // - 임의의 '마감 임박' D-day 기준, 판매 여부 추정, 당첨 발표일을 마감일로 대체하는 처리는 하지 않습니다.
  // - 공식 일정에 마감일이 없고 시작일만 지났으면 현재 판매 여부를 추정하지 않고 "확인 필요"로 둡니다.
  var BOOKING_APPLY_LABEL = /신청|접수|응모|모집/;
  var BOOKING_TICKET_LABEL = /예매|티켓/;
  var BOOKING_SKIP_LABEL = /인증|당첨|발표|결과/;
  var BOOKING_SPECIAL_LABEL = /선예매|휠체어|프리뷰|2차/;
  var BOOKING_EXPLICIT_CLOSED = /(?:신청|예매|접수|모집|판매)\s*마감(?!\s*(?:시각\s*미확인|임박))|(?:신청|예매|접수|판매)\s*종료|마감\s*지남/;
  var BOOKING_EXPLICIT_OPEN = /(?:신청|예매|접수|모집|판매)\s*(?:가능|중)(?!\s*여부)/;
  var BOOKING_URGENT_TEXT = /마감\s*임박/;
  var BOOKING_UNKNOWN_TEXT = /미확인|공식\s*(?:신청|예매)\s*화면에서\s*확인|확인\s*필요/;

  function bookingTwo(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function bookingMinutes(hour, minute) {
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }
    return hour * 60 + minute;
  }

  function bookingParseTime(text) {
    var value = String(text || "");
    var m = value.match(/(오전|오후)?\s*(\d{1,2})\s*:\s*(\d{2})/);
    var ap = "";
    var hour;
    var minute;
    if (m) {
      ap = m[1] || "";
      hour = Number(m[2]);
      minute = Number(m[3]);
    } else {
      m = value.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
      if (!m) {
        return null;
      }
      ap = m[1] || "";
      hour = Number(m[2]);
      minute = m[3] ? Number(m[3]) : 0;
    }
    if (ap === "오후" && hour < 12) {
      hour += 12;
    }
    if (ap === "오전" && hour === 12) {
      hour = 0;
    }
    return bookingMinutes(hour, minute);
  }

  // 날짜 토큰 하나를 읽습니다. 연도가 없는 '11월 20일'은 defaultYear가 있을 때만 해석합니다.
  function bookingParseDateToken(text, defaultYear) {
    var value = String(text || "");
    var m = value.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:\([^)]*\))?(?:\s*(?:(?:오전|오후)\s*)?\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분)?))?/);
    var year;
    var month;
    var day;
    var minutes;
    var noYear = false;
    if (m) {
      year = Number(m[1]);
      month = Number(m[2]);
      day = Number(m[3]);
    } else {
      m = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
      if (m) {
        year = Number(m[1]);
        month = Number(m[2]);
        day = Number(m[3]);
        if (m[4]) {
          minutes = bookingMinutes(Number(m[4]), Number(m[5]));
        }
      } else if (defaultYear) {
        m = value.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:\([^)]*\))?(?:\s*(?:(?:오전|오후)\s*)?\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분)?))?/);
        if (!m) {
          return null;
        }
        year = defaultYear;
        month = Number(m[1]);
        day = Number(m[2]);
        noYear = true;
      } else {
        return null;
      }
    }
    if (minutes === undefined) {
      minutes = bookingParseTime(m[0]);
    }
    var iso = year + "-" + bookingTwo(month) + "-" + bookingTwo(day);
    if (!isIsoDate(iso)) {
      return null;
    }
    return {
      iso: iso,
      year: year,
      month: month,
      day: day,
      minutes: minutes === null ? null : minutes,
      noYear: noYear,
      endIndex: m[0].length
    };
  }

  function bookingParseRange(value) {
    var text = String(value || "").trim();
    if (!text) {
      return null;
    }
    var start = bookingParseDateToken(text, null);
    if (!start) {
      return null;
    }
    var rest = text.slice(start.endIndex);
    var local = /^\s*현지/.test(rest);
    var result = {
      start: {
        iso: start.iso,
        minutes: start.minutes === null ? 0 : start.minutes,
        local: local
      },
      end: null
    };
    var rangeMark = rest.match(/^\s*(?:~|–|—|-|부터)\s*/);
    if (!rangeMark) {
      return result;
    }
    var tail = rest.slice(rangeMark[0].length);
    var endToken = bookingParseDateToken(tail, start.year);
    if (endToken) {
      var endYear = endToken.year;
      if (endToken.noYear && endToken.month < start.month - 6) {
        endYear += 1;
      }
      var endIso = endYear + "-" + bookingTwo(endToken.month) + "-" + bookingTwo(endToken.day);
      if (isIsoDate(endIso)) {
        result.end = {
          iso: endIso,
          minutes: endToken.minutes === null ? 23 * 60 + 59 : endToken.minutes,
          local: /^\s*현지/.test(tail.slice(endToken.endIndex))
        };
      }
      return result;
    }
    var tm = tail.match(/^(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{2})|시(?:\s*(\d{1,2})\s*분)?)/);
    if (tm) {
      var hour = Number(tm[2]);
      var minute = tm[3] ? Number(tm[3]) : (tm[4] ? Number(tm[4]) : 0);
      if (tm[1] === "오후" && hour < 12) {
        hour += 12;
      }
      if (tm[1] === "오전" && hour === 12) {
        hour = 0;
      }
      var mm = bookingMinutes(hour, minute);
      if (mm !== null) {
        result.end = { iso: start.iso, minutes: mm, local: local };
      }
    }
    return result;
  }

  function bookingPseudoMs(dt) {
    var parts = dt.iso.split("-");
    return Date.UTC(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2]),
      Math.floor(dt.minutes / 60),
      dt.minutes % 60
    );
  }

  function bookingActualMs(dt) {
    var parts = dt.iso.split("-");
    return Date.UTC(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2]),
      Math.floor(dt.minutes / 60) - 9,
      dt.minutes % 60
    );
  }

  function bookingDtFromActualMs(ms) {
    var d = new Date(ms + 9 * 3600000);
    return {
      iso:
        d.getUTCFullYear() +
        "-" +
        bookingTwo(d.getUTCMonth() + 1) +
        "-" +
        bookingTwo(d.getUTCDate()),
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
      local: false
    };
  }

  // 신청 마감 값(applicationEnd: ISO 시각 또는 날짜만)을 실제 UTC 밀리초로 읽습니다.
  // 날짜만 있으면 그날 한국 시각 23:59까지입니다. 해석할 수 없으면 null입니다.
  function applicationEndToUtcMs(value) {
    if (typeof value !== "string") {
      return null;
    }
    var text = value.trim();
    if (!text) {
      return null;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      if (!isIsoDate(text)) {
        return null;
      }
      var p = text.split("-");
      return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 14, 59, 59, 999);
    }
    var plain = text.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (plain) {
      var iso = plain[1] + "-" + plain[2] + "-" + plain[3];
      if (!isIsoDate(iso)) {
        return null;
      }
      return Date.UTC(
        Number(plain[1]),
        Number(plain[2]) - 1,
        Number(plain[3]),
        Number(plain[4]) - 9,
        Number(plain[5]),
        Number(plain[6] || 0)
      );
    }
    var parsed = Date.parse(text);
    if (isFinite(parsed)) {
      return parsed;
    }
    var dotted = text.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/);
    if (dotted) {
      var dIso =
        dotted[1] + "-" + bookingTwo(Number(dotted[2])) + "-" + bookingTwo(Number(dotted[3]));
      if (isIsoDate(dIso)) {
        return Date.UTC(Number(dotted[1]), Number(dotted[2]) - 1, Number(dotted[3]), 14, 59, 59, 999);
      }
    }
    return null;
  }

  // 방청 행사 신청 상태 판정(순수 함수). 행사 카드·방청 회차·상세·중복 회차 선택이 함께 씁니다.
  // 하나라도 해당하면 신청 마감입니다:
  //  - applicationEnd가 지남 / 일정의 신청 기간이 끝남(둘 중 더 이른 쪽)
  //  - 상태 글에 신청 마감 같은 종료 표현이 적힘
  //  - 당첨 발표일이 오늘이거나 지남
  //  - 녹화일(시작일)이 오늘이거나 지남
  function eventApplicationInfo(event, nowInput) {
    var now = nowInput instanceof Date ? nowInput : nowInput ? new Date(nowInput) : new Date();
    if (isNaN(now.getTime())) {
      now = new Date();
    }
    var nowMs = now.getTime();
    var nowIso = kstIsoFromDate(now);
    if (!event) {
      return {
        ended: false,
        deadlineMs: null,
        deadlineHasTime: false,
        closedText: false,
        openSignal: false,
        announcementPassed: false,
        recordingPassed: false,
        reason: ""
      };
    }
    var statusText = String(event.statusLabel || "");
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    var appRows = [];
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "").trim();
      var value = String(row.value || "").trim();
      if (!label || !value || BOOKING_SKIP_LABEL.test(label)) {
        return;
      }
      if (BOOKING_APPLY_LABEL.test(label)) {
        appRows.push({ label: label, value: value });
      }
    });
    var deadlineMs = null;
    var deadlineHasTime = false;
    appRows.forEach(function (row) {
      var range = bookingParseRange(row.value);
      if (!range) {
        return;
      }
      var deadlineOnly = /마감|종료|까지/.test(row.label) && !/시작|오픈|기간/.test(row.label);
      var endDt = deadlineOnly ? range.end || range.start : range.end;
      if (!endDt) {
        return;
      }
      var ms = bookingActualMs(endDt);
      if (deadlineMs === null || ms < deadlineMs) {
        deadlineMs = ms;
        deadlineHasTime = /:\d{2}|\d{1,2}\s*시/.test(row.value);
      }
    });
    var appEndMs = applicationEndToUtcMs(event.applicationEnd);
    if (appEndMs !== null && (deadlineMs === null || appEndMs < deadlineMs)) {
      deadlineMs = appEndMs;
      deadlineHasTime = /T|:\d{2}/.test(String(event.applicationEnd || ""));
    }
    var cleanedStatus = [statusText]
      .concat(
        appRows.map(function (row) {
          return row.value;
        })
      )
      .join(" \n ")
      .replace(/정확한\s*마감\s*시각\s*미확인/g, " ")
      .replace(/마감\s*시각\s*미확인/g, " ")
      .replace(/마감\s*일\s*(?:미확인|미표기)/g, " ")
      .replace(/정확한\s*신청\s*기간\s*미확인/g, " ")
      .replace(/마감\s*\d{1,2}\s*[-./]\s*\d{1,2}(?:\s+\d{1,2}:\d{2})?/g, " ");
    var closedText =
      /(?:신청|접수|모집|응모|예매|판매)\s*마감(?!\s*(?:시각|일))|(?:신청|예매|접수|판매)\s*종료|공개녹화\s*종료|종영/.test(
        cleanedStatus
      );
    var openSignal =
      /(?:신청|접수|모집|응모|예매|판매)\s*(?:가능|중)(?!\s*여부)|공식\s*목록\s*신청가능/.test(
        cleanedStatus
      );
    var announcementPassed = false;
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "").trim();
      if (!/당첨|발표/.test(label)) {
        return;
      }
      var valueText = String(row.value || "").trim();
      var tok = bookingParseDateToken(valueText, null);
      if (!tok) {
        var anyDate = valueText.match(/(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?/);
        if (anyDate) {
          var anyIso =
            anyDate[1] + "-" + bookingTwo(Number(anyDate[2])) + "-" + bookingTwo(Number(anyDate[3]));
          if (isIsoDate(anyIso)) {
            tok = { iso: anyIso, minutes: null };
          }
        }
      }
      if (tok && tok.iso <= nowIso) {
        announcementPassed = true;
      }
    });
    var recordingPassed = isIsoDate(event.startDate) && event.startDate <= nowIso;
    var endedByDeadline = deadlineMs !== null && nowMs > deadlineMs;
    var ended = closedText || endedByDeadline || announcementPassed || recordingPassed;
    return {
      ended: ended,
      deadlineMs: deadlineMs,
      deadlineHasTime: deadlineHasTime,
      closedText: closedText,
      openSignal: openSignal,
      announcementPassed: announcementPassed,
      recordingPassed: recordingPassed,
      reason: closedText
        ? "closed-text"
        : endedByDeadline
        ? "deadline"
        : announcementPassed
        ? "announcement"
        : recordingPassed
        ? "recording"
        : ""
    };
  }

  // 반환: null(예매·신청 근거 없음) 또는
  // { kind: "open"|"upcoming"|"closing_soon"|"today"|"closed"|"check", type: "booking"|"application", date?: "YYYY-MM-DD" }
  function bookingStatusInfo(event, nowInput) {
    if (!event) {
      return null;
    }
    var now = nowInput instanceof Date ? nowInput : (nowInput ? new Date(nowInput) : new Date());
    if (isNaN(now.getTime())) {
      return null;
    }
    var parts = KST_DATETIME_FORMATTER.formatToParts(now);
    var map = {};
    parts.forEach(function (part) {
      map[part.type] = part.value;
    });
    var nowIso = map.year + "-" + map.month + "-" + map.day;
    var nowHour = Number(map.hour) % 24;
    var nowMs = Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day), nowHour, Number(map.minute), Number(map.second));
    var statusText = String(event.statusLabel || "");
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    var appRows = [];
    var bookRows = [];
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "").trim();
      var value = String(row.value || "").trim();
      if (!label || !value || BOOKING_SKIP_LABEL.test(label)) {
        return;
      }
      if (BOOKING_APPLY_LABEL.test(label)) {
        appRows.push({ label: label, value: value });
      } else if (BOOKING_TICKET_LABEL.test(label)) {
        bookRows.push({ label: label, value: value });
      }
    });
    var type = "";
    if (appRows.length) {
      type = "application";
    } else if (bookRows.length) {
      type = "booking";
    } else if (/신청\s*(?:가능|마감)|접수\s*(?:가능|중|마감)|모집\s*(?:중|마감)/.test(statusText)) {
      type = "application";
    } else if (/예매|티켓/.test(statusText)) {
      type = "booking";
    } else {
      return null;
    }
    var appInfo = type === "application" ? eventApplicationInfo(event, now) : null;
    if (appInfo && appInfo.ended) {
      return { kind: "closed", type: type };
    }
    var rows = type === "application" ? appRows : bookRows;
    if (type === "booking" && rows.length) {
      var general = rows.filter(function (row) {
        return /일반\s*예매/.test(row.label);
      });
      if (general.length) {
        rows = general;
      } else {
        var regular = rows.filter(function (row) {
          return !BOOKING_SPECIAL_LABEL.test(row.label);
        });
        if (regular.length) {
          rows = regular;
        }
      }
    }
    var combined = statusText + " " + rows.map(function (row) {
      return row.label + " " + row.value;
    }).join(" ");
    // '일반 예매 마감' 같은 행 라벨의 '마감'은 마감 상태 문구가 아니므로 값·상태 문구만 검사합니다.
    var valueText = statusText + " " + rows.map(function (row) {
      return row.value;
    }).join(" ");
    if (BOOKING_EXPLICIT_CLOSED.test(valueText)) {
      return { kind: "closed", type: type };
    }
    var starts = [];
    var ends = [];
    rows.forEach(function (row) {
      var range = bookingParseRange(row.value);
      if (!range) {
        return;
      }
      var deadlineOnly = /마감|종료|까지/.test(row.label) && !/시작|오픈|기간/.test(row.label);
      if (deadlineOnly) {
        ends.push(range.end || range.start);
      } else {
        starts.push(range.start);
        if (range.end) {
          ends.push(range.end);
        }
      }
    });
    if (appInfo && appInfo.deadlineMs !== null) {
      ends.push(bookingDtFromActualMs(appInfo.deadlineMs));
    }
    starts.sort(function (a, b) {
      return bookingPseudoMs(a) - bookingPseudoMs(b);
    });
    ends.sort(function (a, b) {
      return bookingPseudoMs(a) - bookingPseudoMs(b);
    });
    if (!starts.length && !ends.length) {
      if (BOOKING_URGENT_TEXT.test(combined)) {
        return { kind: "closing_soon", type: type };
      }
      if (BOOKING_EXPLICIT_OPEN.test(combined) && !BOOKING_UNKNOWN_TEXT.test(combined)) {
        return { kind: "open", type: type };
      }
      return { kind: "check", type: type };
    }
    function dayDiff(iso) {
      if (!isIsoDate(iso) || !isIsoDate(nowIso)) {
        return null;
      }
      return isoToUtcDayNumber(iso) - isoToUtcDayNumber(nowIso);
    }
    var start = starts.length ? starts[0] : null;
    var end = ends.length ? ends[0] : null;
    if (start) {
      var startDiff = dayDiff(start.iso);
      if (startDiff > 0 || (startDiff === 0 && !start.local && bookingPseudoMs(start) > nowMs)) {
        // 2026-12-19: 이미 예매 중(예매 가능 표시)이거나 공연이 시작됐으면 '추가' 오픈입니다(more).
        var alreadyOnSale =
          (isIsoDate(event.startDate) && event.startDate <= nowIso) ||
          (type === "booking" && bookRows.some(function (row) {
            return BOOKING_EXPLICIT_OPEN.test(row.value);
          }));
        return alreadyOnSale && type === "booking"
          ? { kind: "upcoming", type: type, date: start.iso, more: true }
          : { kind: "upcoming", type: type, date: start.iso };
      }
      if (startDiff === 0 && start.local) {
        return { kind: "check", type: type, date: start.iso };
      }
    }
    if (end) {
      var endDiff = dayDiff(end.iso);
      if (endDiff < 0 || (endDiff === 0 && !end.local && bookingPseudoMs(end) < nowMs)) {
        return { kind: "closed", type: type, date: end.iso };
      }
      if (endDiff === 0) {
        if (end.local) {
          return { kind: "check", type: type, date: end.iso };
        }
        return { kind: "today", type: type, date: end.iso };
      }
      if (BOOKING_URGENT_TEXT.test(combined)) {
        return { kind: "closing_soon", type: type, date: end.iso };
      }
      if (!start) {
        if (BOOKING_EXPLICIT_OPEN.test(combined) && !BOOKING_UNKNOWN_TEXT.test(combined)) {
          return { kind: "open", type: type, date: end.iso };
        }
        return { kind: "check", type: type, date: end.iso };
      }
      return { kind: "open", type: type, date: end.iso };
    }
    if (!start) {
      return { kind: "check", type: type };
    }
    if (BOOKING_URGENT_TEXT.test(combined)) {
      return { kind: "closing_soon", type: type, date: start.iso };
    }
    if (BOOKING_EXPLICIT_OPEN.test(combined) && !BOOKING_UNKNOWN_TEXT.test(combined)) {
      return { kind: "open", type: type, date: start.iso };
    }
    return { kind: "check", type: type, date: start.iso };
  }

  // ---- 2026-12-15: 오픈·마감·당첨 발표 모아보기용 공식 일정 항목 ----
  // 공식 일정에서 날짜를 확인할 수 있는 항목만 돌려줍니다.
  // - 오픈/마감은 예매·신청 관련 행에서만, 일반 예매가 있으면 선예매·휠체어 등을 제외합니다.
  // - 당첨 발표일은 '오픈/마감' 상태 계산과 분리해 별도 종류(announcement)로 돌려줍니다.
  // - 연도가 없는 날짜·기간 미확인 문구는 날짜를 추정하지 않고 제외합니다(상세 일정표에는 유지).
  function scheduleCollectionItems(event) {
    if (!event) {
      return [];
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    var appRows = [];
    var bookRows = [];
    var announcementRows = [];
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "").trim();
      var value = String(row.value || "").trim();
      if (!label || !value) {
        return;
      }
      if (/당첨|발표/.test(label)) {
        announcementRows.push({ label: label, value: value });
        return;
      }
      if (BOOKING_SKIP_LABEL.test(label)) {
        return;
      }
      if (BOOKING_APPLY_LABEL.test(label)) {
        appRows.push({ label: label, value: value });
      } else if (BOOKING_TICKET_LABEL.test(label)) {
        bookRows.push({ label: label, value: value });
      }
    });
    var type = appRows.length ? "application" : (bookRows.length ? "booking" : "");
    var rows = type === "application" ? appRows : (type === "booking" ? bookRows : []);
    if (type === "booking" && rows.length) {
      var general = rows.filter(function (row) {
        return /일반\s*예매/.test(row.label);
      });
      if (general.length) {
        rows = general;
      } else {
        var regular = rows.filter(function (row) {
          return !BOOKING_SPECIAL_LABEL.test(row.label);
        });
        if (regular.length) {
          rows = regular;
        }
      }
    }
    var items = [];
    var seen = {};
    function addItem(kind, itemType, iso, minutes, label, value) {
      if (!isIsoDate(iso)) {
        return;
      }
      var minuteValue = minutes === null || minutes === undefined ? null : minutes;
      var key = kind + "|" + iso + "|" + (minuteValue === null ? "" : minuteValue);
      var item = {
        kind: kind,
        type: itemType || "",
        iso: iso,
        minutes: minuteValue,
        label: label,
        value: value
      };
      if (seen[key] !== undefined) {
        var previous = items[seen[key]];
        if (String(item.value).length > String(previous.value).length) {
          items[seen[key]] = item;
        }
        return;
      }
      seen[key] = items.length;
      items.push(item);
    }
    rows.forEach(function (row) {
      var range = bookingParseRange(row.value);
      if (!range) {
        return;
      }
      var deadlineOnly = /마감|종료|까지/.test(row.label) && !/시작|오픈|기간/.test(row.label);
      if (deadlineOnly) {
        var endOnly = range.end || range.start;
        addItem("close", type, endOnly.iso, endOnly.minutes, row.label, row.value);
        return;
      }
      addItem("open", type, range.start.iso, range.start.minutes, row.label, row.value);
      if (range.end) {
        addItem("close", type, range.end.iso, range.end.minutes, row.label, row.value);
      }
    });
    announcementRows.forEach(function (row) {
      var dateToken = bookingParseDateToken(row.value, null);
      if (!dateToken) {
        return;
      }
      addItem("announcement", "", dateToken.iso, dateToken.minutes, row.label, row.value);
    });
    return items;
  }

  // 오늘(한국 날짜)부터 이번 주 일요일까지를 '이번 주'로 계산합니다.
  function collectionWeekEndIso(todayIso) {
    if (!isIsoDate(todayIso)) {
      return todayIso;
    }
    var todayNum = isoToUtcDayNumber(todayIso);
    var dow = new Date(todayNum * 86400000).getUTCDay();
    var daysToSunday = (7 - dow) % 7;
    var end = new Date((todayNum + daysToSunday) * 86400000);
    return end.getUTCFullYear() + "-" + bookingTwo(end.getUTCMonth() + 1) + "-" + bookingTwo(end.getUTCDate());
  }

  // ---- 2026-12-15: 기기 달력 저장(.ics) ----
  // 공식 날짜·시간과 개인 일정만 달력 파일로 내려받습니다. 서버 전송·자동 알림 발송은 없습니다.
  function icsPad2(value) {
    return (value < 10 ? "0" : "") + value;
  }

  function icsEscapeText(value) {
    return String(value == null ? "" : value)
      .replace(/\r\n?/g, "\n")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");
  }

  // RFC 5545: 각 줄은 UTF-8 바이트 기준 75바이트를 넘지 않게 접고 이어지는 줄은 공백으로 시작합니다.
  function icsFoldLine(line) {
    var text = String(line == null ? "" : line);
    var out = [];
    var current = "";
    var currentBytes = 0;
    for (var i = 0; i < text.length; i += 1) {
      var ch = text.charAt(i);
      var code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        ch += text.charAt(i + 1);
        i += 1;
      }
      var chBytes = 0;
      for (var j = 0; j < ch.length; j += 1) {
        var c = ch.charCodeAt(j);
        if (c <= 0x7f) {
          chBytes += 1;
        } else if (c <= 0x7ff) {
          chBytes += 2;
        } else if (c >= 0xd800 && c <= 0xdbff) {
          chBytes += 4;
        } else if (c >= 0xdc00 && c <= 0xdfff) {
          // 서로게이트 쌍의 뒤쪽은 앞쪽에서 4바이트로 함께 셉니다.
        } else {
          chBytes += 3;
        }
      }
      // 첫 줄은 75바이트, 이어지는 줄은 앞의 공백 1바이트를 포함해 75바이트까지 허용합니다.
      if (currentBytes + chBytes > 75) {
        out.push(current);
        current = " " + ch;
        currentBytes = 1 + chBytes;
      } else {
        current += ch;
        currentBytes += chBytes;
      }
    }
    out.push(current);
    return out.join("\r\n");
  }

  function icsDateCompact(iso) {
    return String(iso).replace(/-/g, "");
  }

  function icsNextDateIso(iso) {
    if (!isIsoDate(iso)) {
      return "";
    }
    var parts = String(iso).split("-");
    var next = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
    return (
      next.getUTCFullYear() +
      "-" +
      icsPad2(next.getUTCMonth() + 1) +
      "-" +
      icsPad2(next.getUTCDate())
    );
  }

  function icsUtcStamp(dateObj) {
    return (
      dateObj.getUTCFullYear() +
      icsPad2(dateObj.getUTCMonth() + 1) +
      icsPad2(dateObj.getUTCDate()) +
      "T" +
      icsPad2(dateObj.getUTCHours()) +
      icsPad2(dateObj.getUTCMinutes()) +
      icsPad2(dateObj.getUTCSeconds()) +
      "Z"
    );
  }

  function icsKstDateTimeToUtc(iso, time) {
    var d = String(iso).split("-");
    var t = String(time).split(":");
    var utcMs = Date.UTC(Number(d[0]), Number(d[1]) - 1, Number(d[2]), Number(t[0]) - 9, Number(t[1]), 0);
    return icsUtcStamp(new Date(utcMs));
  }

  function icsDuration(minutes) {
    var total = Math.max(0, Math.round(Number(minutes) || 0));
    if (total === 0) {
      return "PT0M";
    }
    if (total % 60 === 0) {
      return "PT" + total / 60 + "H";
    }
    if (total > 60) {
      var hours = Math.floor(total / 60);
      return "PT" + hours + "H" + (total - hours * 60) + "M";
    }
    return "PT" + total + "M";
  }

  function icsSafeUid(value) {
    var clean = String(value == null ? "" : value)
      .replace(/[^A-Za-z0-9_.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 96);
    return clean || "item";
  }

  function icsValidTime(time) {
    if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) {
      return "";
    }
    var hh = Number(time.slice(0, 2));
    var mm = Number(time.slice(3, 5));
    if (hh > 23 || mm > 59) {
      return "";
    }
    return time;
  }

  // entries: [{ uid, date, endDate?, time?, durationMinutes?, summary, description?, location?, url?, alarmMinutes?, alarm? }]
  // 날짜만 있으면 종일 일정(VALUE=DATE), 시간이 있으면 한국 시각을 UTC로 바꿔 저장합니다.
  // 알림은 기본적으로 종일 일정은 15시간 전(전날 오전 9시 무렵), 시간 일정은 1시간 전입니다.
  // 2026-12-18: 알림 시각은 시작 기준 앞(minutesBefore)과 뒤(minutesAfter) 분을 모두 지원합니다.
  // alarmMinutes(alarmBefore)는 시작 전, alarmAfterMinutes 는 시작 뒤 분입니다(둘 다 없으면 위 기본값).
  // 뒤쪽(예: 종일 일정을 당일 오전 9시에 알리기)은 alarmAfterOnly=true 로 TRIGGER:PT9H 를 씁니다.
  function buildCalendarIcs(entries, stampInput) {
    if (!Array.isArray(entries) || entries.length === 0) {
      return "";
    }
    var stampDate =
      stampInput instanceof Date && !isNaN(stampInput.getTime()) ? stampInput : new Date();
    var stamp = icsUtcStamp(stampDate);
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Boreogallae//Calendar//KO",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];
    var eventCount = 0;
    entries.forEach(function (entry, index) {
      if (!entry || !isIsoDate(entry.date)) {
        return;
      }
      var time = icsValidTime(entry.time);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + icsSafeUid(entry.uid || "item-" + index + "-" + entry.date) + "@boreogallae.local");
      lines.push("DTSTAMP:" + stamp);
      var endDate = isIsoDate(entry.endDate) && entry.endDate > entry.date ? entry.endDate : "";
      if (time) {
        lines.push("DTSTART:" + icsKstDateTimeToUtc(entry.date, time));
        var durationMinutes = Number(entry.durationMinutes);
        if (!isFinite(durationMinutes) || durationMinutes <= 0) {
          durationMinutes = 60;
        }
        lines.push("DURATION:" + icsDuration(durationMinutes));
      } else {
        lines.push("DTSTART;VALUE=DATE:" + icsDateCompact(entry.date));
        var endExclusive = icsNextDateIso(endDate || entry.date);
        if (endExclusive) {
          lines.push("DTEND;VALUE=DATE:" + icsDateCompact(endExclusive));
        }
      }
      lines.push("SUMMARY:" + icsEscapeText(entry.summary || ""));
      if (entry.description) {
        lines.push("DESCRIPTION:" + icsEscapeText(entry.description));
      }
      if (entry.location) {
        lines.push("LOCATION:" + icsEscapeText(entry.location));
      }
      if (entry.url && /^https:\/\//i.test(String(entry.url).trim())) {
        lines.push("URL:" + String(entry.url).trim().replace(/[\r\n]/g, ""));
      }
      if (entry.alarm !== false) {
        var trigger = "";
        if (entry.alarmAfterOnly === true) {
          // 종일 일정을 시작 시각(그날 00:00) 이후 특정 시각에 알리기 위해 TRIGGER:PT9H 처럼 씁니다.
          var afterOnly = Number(entry.alarmAfterMinutes);
          if (!isFinite(afterOnly) || afterOnly < 0) {
            afterOnly = 9 * 60;
          }
          trigger = "+" + icsDuration(afterOnly);
        } else {
          var alarmAfter = Number(entry.alarmAfterMinutes);
          if (isFinite(alarmAfter) && alarmAfter > 0) {
            trigger = "+" + icsDuration(alarmAfter);
          } else {
            var alarmMinutes = Number(entry.alarmMinutes);
            if (!isFinite(alarmMinutes) || alarmMinutes < 0) {
              alarmMinutes = time ? 60 : 15 * 60;
            }
            trigger = "-" + icsDuration(alarmMinutes);
          }
        }
        lines.push("BEGIN:VALARM");
        lines.push("ACTION:DISPLAY");
        lines.push("DESCRIPTION:" + icsEscapeText(entry.summary || ""));
        lines.push("TRIGGER:" + trigger);
        lines.push("END:VALARM");
      }
      lines.push("END:VEVENT");
      eventCount += 1;
    });
    if (eventCount === 0) {
      return "";
    }
    lines.push("END:VCALENDAR");
    return lines.map(icsFoldLine).join("\r\n") + "\r\n";
  }

  // ---- 2026-12-18: 공연 시각·입장 시각 읽기(자료의 공식 원문 글만 사용, 추정 금지) ----
  // schedule 행에서 '공연/방청일시'처럼 공연 시각을 적은 행만 봅니다.
  var SHOW_TIME_LABEL = /공연\s*(?:일시|시간|기간)|공연$|방청\s*(?:일시|시간)|행사\s*일정|팬미팅|팬콘|팬콘서트|정규\s*상연\s*시간|상연\s*시간/;
  // 입장 시각은 공식 원문에 '입장 시작/객석 입장/티켓 배부 후 입장/입장 개시'로 분명히 적힌 것만 읽습니다.
  var DOORS_TIME_LABEL = /입장\s*시작|객석\s*입장|티켓\s*배부\s*후\s*입장|입장\s*개시|입장\s*시각/;

  // "14:00", "오후 2시 30분", "19:00", "7:30PM", "6PM", "6 p.m." 같은 문자열에서
  // 시각 후보를 뽑습니다(위치 정보 포함). 시각이 아닌 숫자("2시간", "24시간")와
  // 시간 범위의 끝 시각("14:00~15:30"의 15:30)은 넣지 않습니다.
  // 반환: [{ clock: "19:30", index: 12, end: 17 }] — index 는 원문에서의 위치입니다.
  var CLOCK_MERIDIEM = "(오전|오후|밤|저녁|AM|PM|am|pm|A\\.M\\.|P\\.M\\.|a\\.m\\.|p\\.m\\.)";
  function readClockMatches(text) {
    var value = String(text || "");
    var out = [];
    // 1) 한글식: "오후 2시 30분", "19:00", "14시"
    var reKorean = new RegExp(
      "(오전|오후|밤|저녁)?\\s*(\\d{1,2})\\s*(?::\\s*(\\d{2})|시(?:\\s*(\\d{1,2})\\s*분)?)",
      "g"
    );
    var m;
    while ((m = reKorean.exec(value)) !== null) {
      var hour = Number(m[2]);
      var minute = m[3] ? Number(m[3]) : (m[4] ? Number(m[4]) : 0);
      var meridiem = m[1] || "";
      var end = m.index + m[0].length;
      // 바로 뒤에 영문 오전·오후 표기(7:30PM)가 있으면 영문식이 잡도록 넘깁니다.
      if (!m[1] && /^\s*[AaPp]\.?[Mm]\.?/.test(value.slice(end))) {
        reKorean.lastIndex = m.index + 1;
        continue;
      }
      var push = buildClockMatch(value, hour, minute, meridiem, m.index, end);
      if (push) {
        out.push(push);
      }
    }
    // 2) 영문식: "7:30PM", "6PM", "6 p.m." — 콜론이 없거나 영문 표기가 붙은 것만(중복 방지).
    var reEnglish = new RegExp(
      "(\\d{1,2})\\s*(?::\\s*(\\d{2}))?\\s*" + CLOCK_MERIDIEM,
      "g"
    );
    while ((m = reEnglish.exec(value)) !== null) {
      var h2 = Number(m[1]);
      var min2 = m[2] ? Number(m[2]) : 0;
      var mer2 = m[3] || "";
      var end2 = m.index + m[0].length;
      var push2 = buildClockMatch(value, h2, min2, mer2, m.index, end2);
      if (!push2) {
        continue;
      }
      // 같은 자리를 한글식이 이미 잡았으면 넣지 않습니다.
      var dup = false;
      for (var i = 0; i < out.length; i += 1) {
        if (out[i].index === push2.index || (out[i].start === push2.start && out[i].end === push2.end)) {
          dup = true;
          break;
        }
      }
      if (!dup) {
        out.push(push2);
      }
    }
    out.sort(function (a, b) {
      return a.index - b.index;
    });
    return out;
  }

  function buildClockMatch(value, hour, minute, meridiem, index, end) {
    var mer = String(meridiem || "").replace(/\./g, "").toLowerCase();
    var pm = mer === "오후" || mer === "밤" || mer === "저녁" || mer === "pm";
    var am = mer === "오전" || mer === "am";
    if (pm && hour < 12) {
      hour += 12;
    }
    if (am && hour === 12) {
      hour = 0;
    }
    if (hour > 23 || minute > 59) {
      return null;
    }
    // "2시간", "24시간"처럼 '시간'이 붙은 숫자는 시각이 아닙니다.
    var tail = value.slice(end, end + 2);
    var head = value.slice(Math.max(0, index - 1), index);
    var hasColon = /:/.test(value.slice(index, end));
    if (!hasColon) {
      if (/시간|일|개월|주/.test(tail)) {
        return null;
      }
      if (/[\d:]/.test(head)) {
        return null;
      }
      // "12월 25일"의 숫자를 시각으로 잘못 읽지 않도록, 시각 표시(시/오전/오후/AM/PM)가 있어야 합니다.
      if (!/시\s*$|시\s*\d|오전|오후|밤|저녁|[AaPp]\.?[Mm]/.test(value.slice(index, end))) {
        return null;
      }
    }
    // 시간 범위의 끝 시각은 시작 시각이 아니므로 넣지 않습니다("14:00~15:30").
    if (/[~∼–—-]\s*$/.test(value.slice(Math.max(0, index - 3), index))) {
      return null;
    }
    var clock = (hour < 10 ? "0" : "") + hour + ":" + (minute < 10 ? "0" : "") + minute;
    return { clock: clock, index: index, start: index, end: end };
  }

  // "14:00", "오후 2시 30분", "19:00", "7:30PM" 같은 문자열에서 HH:MM 만 뽑습니다.
  function readClockTimes(text) {
    var out = [];
    readClockMatches(text).forEach(function (item) {
      if (out.indexOf(item.clock) === -1) {
        out.push(item.clock);
      }
    });
    return out;
  }

  // 날짜 토막("12월 27일 (일)", "12/25(금)", "19일(토)", "2027-01-01(금)")을 위치와 함께 뽑습니다.
  // 월·해가 생략된 날짜는 앞서 나온 연·월을 이어받습니다(12/31 → 1/1도 맞음).
  // 반환: [{ iso, index, end, hasTime }] — index 순서대로.
  function readDateTokenMatches(text, defaultYear, eventStartIso, eventEndIso) {
    var value = String(text || "");
    var out = [];
    // 앞뒤가 숫자·콜론이면 날짜로 보지 않습니다("18:00 / 26"에서 "00 / 26"을 막음).
    // 2026-12-19 수정 1: '일간·일부·일정·일시·일요일'처럼 날짜가 아닌 '일'도 날짜로 보지 않습니다.
    var re =
      /(?<![\d:])(\d{4})\s*[-.년]\s*(\d{1,2})\s*[-.월]\s*(\d{1,2})\s*일?|(?<![\d:])(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?\s*(?:\(([일월화수목금토])\))?|(?<![\d:])(\d{1,2})\s*일(?!반|간|부|정|시|요|째)(?!\s*요일)/g;
    var m;
    var ctxYear = Number(defaultYear) || 0;
    var ctxMonth = 0;
    var ctxDay = 0;
    var ctxEnd = 0;
    while ((m = re.exec(value)) !== null) {
      var year;
      var month;
      var day;
      var kind;
      var statedWeekday = -1;
      if (m[1]) {
        year = Number(m[1]);
        month = Number(m[2]);
        day = Number(m[3]);
        kind = "full";
      } else if (m[4]) {
        month = Number(m[4]);
        day = Number(m[5]);
        kind = "short";
        if (m[6]) {
          statedWeekday = weekdayIndexOfToken(m[6]);
        }
      } else if (m[7]) {
        month = ctxMonth;
        day = Number(m[7]);
        kind = "dayonly";
      } else {
        continue;
      }
      // 짧은 날짜는 월·일 순서가 바뀌었을 수 있으니(12/25 vs 25/12) 보정합니다.
      if ((kind === "short" || kind === "dayonly") && month > 12 && day <= 12) {
        var swap = month;
        month = day;
        day = swap;
      }
      if (kind === "dayonly" && ctxMonth) {
        // "20일"처럼 앞 날짜의 연·월을 이어받습니다.
        year = ctxYear;
        if (ctxDay && day < ctxDay) {
          // 범위 표시로 이어진 날짜에서 숫자가 앞 날짜보다 작으면 다음 달로 봅니다.
          // "12월 31일 ~ 1일" → 다음 해 1월 1일, "11월 30일 ~ 1일" → 12월 1일.
          // 쉼표 등으로 나열한 날짜("12월 25일, 24일")는 같은 달·같은 해로 둡니다.
          var betweenDates = value.slice(ctxEnd, m.index);
          if (/[~～∼–—\-]\s*$/.test(betweenDates)) {
            month += 1;
            if (month > 12) {
              month = 1;
              year += 1;
            }
          }
        }
      } else if (kind !== "full") {
        year = resolveShortDateYear(month, day, ctxYear || defaultYear, eventStartIso, eventEndIso, statedWeekday);
      }
      if (!year || !month || !day || month > 12 || day > 31) {
        continue;
      }
      var iso = year + "-" + bookingTwo(month) + "-" + bookingTwo(day);
      if (!isIsoDate(iso)) {
        continue;
      }
      if (kind === "full" || kind === "short" || kind === "dayonly") {
        ctxYear = year;
        ctxMonth = month;
        ctxDay = day;
        ctxEnd = m.index + m[0].length;
      }
      out.push({
        iso: iso,
        index: m.index,
        end: m.index + m[0].length,
        year: year,
        month: month,
        day: day,
        kind: kind
      });
    }
    // 같은 위치에 겹친 것은 앞의 것만 남깁니다.
    var dedup = [];
    out.forEach(function (item) {
      var last = dedup[dedup.length - 1];
      if (last && item.index < last.end) {
        return;
      }
      dedup.push(item);
    });
    return dedup;
  }

  // 요일 이름 → 0(일) ~ 6(토). "일요일"·"일"·"(일)" 모두.
  function weekdayIndexOfToken(text) {
    var v = String(text || "");
    var map = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };
    var m = v.match(/([일월화수목금토])\s*요?\s*일?/);
    if (!m) {
      return -1;
    }
    return map[m[1]];
  }

  // ISO 날짜의 요일(0=일).
  function isoWeekday(iso) {
    var parts = String(iso).split("-");
    return new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))).getUTCDay();
  }

  // 한 줄 안의 날짜·시각·요일 규칙을 "날짜별"로 나눕니다.
  // 반환: { byDate: { "YYYY-MM-DD": {times:[], weekdayTimes:{}, period:{from,to,weekdayTimes:{}}} }, anyDate: bool }
  //  - 각 시각은 바로 앞 날짜(또는 바로 앞 요일)에 묶입니다.
  // "공연일: …" 표시 뒤에 실제 공연 날짜가 날짜로 나열되어 있으면 그 날짜들만 돌려줍니다.
  // 이렇게 하면 "일요일 11:00 · 13:00"처럼 요일 규칙이 있어도 명시된 날짜에만 시각을 붙입니다.
  function readListedShowDates(text, dateTokens) {
    var value = String(text || "");
    var marker = value.search(/공연일|공연\s*날짜|공연\s*일자/);
    if (marker === -1) {
      return [];
    }
    var out = [];
    (dateTokens || []).forEach(function (tok) {
      if (tok.index > marker && out.indexOf(tok.iso) === -1) {
        out.push(tok.iso);
      }
    });
    return out;
  }

  function readDateScopedTimes(text, defaultYear, fallbackIso, eventStartIso, eventEndIso) {
    var value = String(text || "");
    var result = {
      byDate: {},
      hasDateMarker: false,
      byWeekday: {},
      period: null
    };
    var matches = readClockMatches(value);
    if (!matches.length) {
      return result;
    }
    // 요일별 규칙("수·목·금 19:30 / 토 15:00·19:00")과 기간별 규칙을 함께 봅니다.
    var weekdayRules = readWeekdayRules(value);
    var periodRules = readPeriodWeekdayRules(value);
    var dateTokens = readDateTokenMatches(value, defaultYear, eventStartIso, eventEndIso);
    result.hasDateMarker = dateTokens.length > 0 || weekdayRules.length > 0 || !!periodRules;

    // "공연일: 7월 26일 · 9월 20일 · …"처럼 실제 공연 날짜가 날짜로 적혀 있으면
    // 그 날짜들만 공연일로 봅니다(요일 규칙으로 다른 날에 채우지 않음).
    var listedShowDates = readListedShowDates(value, dateTokens);
    result.listedShowDates = listedShowDates;
    if (listedShowDates.length) {
      result.hasDateMarker = true;
    }
    if (listedShowDates.length) {
      matches.forEach(function (item) {
        // 이 시각 바로 앞에 "· 날짜 · 날짜"로 이어진 공연일 목록을 모읍니다.
        // 이미 자기 시각을 가진 날짜 앞에서 목록이 끊깁니다.
        var chain = findListedDatesBefore(dateTokens, item.index, value, 1);
        var targets = chain && chain.length ? chain : [];
        if (!targets.length) {
          // 앞에 날짜가 전혀 없으면(예: "일요일 11:00 · 13:00 · 공연일: …") 명시된 공연일 모두에 붙입니다.
          var hadDate = false;
          dateTokens.forEach(function (t) {
            if (t.index < item.index) {
              hadDate = true;
            }
          });
          if (!hadDate) {
            targets = listedShowDates.slice();
          } else {
            // 날짜 목록이 시각 바로 앞에 없으면(예: 목록 뒤에 시각만 나열) 명시된 공연일 모두에 붙입니다.
            var lastDate = null;
            dateTokens.forEach(function (t) {
              if (t.index < item.index && (!lastDate || t.index > lastDate.index)) {
                lastDate = t;
              }
            });
            var tail = String(value).slice(lastDate ? lastDate.end : 0, item.index);
            if (/^[\s·,、]*$/.test(tail)) {
              targets = listedShowDates.slice();
            }
          }
        }
        targets.forEach(function (iso) {
          if (listedShowDates.indexOf(iso) === -1) {
            return;
          }
          if (!result.byDate[iso]) {
            result.byDate[iso] = { times: [], scoped: true };
          }
          if (result.byDate[iso].times.indexOf(item.clock) === -1) {
            result.byDate[iso].times.push(item.clock);
          }
        });
      });
      result.weekdayRules = [];
      return result;
    }

    matches.forEach(function (item) {
      // 이 시각 바로 앞(같은 줄에서 가장 가까운) 날짜를 찾습니다.
      var owner = null;
      for (var i = dateTokens.length - 1; i >= 0; i -= 1) {
        if (dateTokens[i].index < item.index) {
          owner = dateTokens[i];
          break;
        }
      }
      var slashOwner = findSlashDateBefore(value, item.index, defaultYear, dateTokens, eventStartIso, eventEndIso);
      if (slashOwner && (!owner || slashOwner.index > owner.index)) {
        owner = slashOwner;
      }
      // "12월 25일(금) ~ 26일(토) 17:00"처럼 기간 뒤에 온 시각은 그 기간의 모든 날에 적용합니다.
      var range = findDateRangeBefore(dateTokens, item.index, value);
      if (range && range.length > 1) {
        // "1/05~3/02 화·수·목 14:00"처럼 기간 바로 뒤에 요일 목록이 오면
        // 그 기간 안에서 그 요일들에만 시각을 붙입니다(기간의 모든 날이 아님).
        var rangeDays = findRangeWeekdayDays(dateTokens, item.index, value);
        var rangeIsos =
          rangeDays && eventStartIso && eventEndIso
            ? expandRangeAllYears(dateTokens, item.index, value, rangeDays, eventStartIso, eventEndIso, range)
            : range;
        rangeIsos.forEach(function (iso) {
          if (rangeDays && rangeDays.indexOf(isoWeekday(iso)) === -1) {
            return;
          }
          if (!result.byDate[iso]) {
            result.byDate[iso] = { times: [], scoped: true };
          }
          if (result.byDate[iso].times.indexOf(item.clock) === -1) {
            result.byDate[iso].times.push(item.clock);
          }
        });
        return;
      }
      // "12월 19일 · 20일 · 25일 · 26일 · 13:00"처럼 날짜를 · 로 나열하고 뒤에 시각을 둔 경우,
      // 앞에 나열된 모든 날짜에 그 시각을 적용합니다.
      var listed = findListedDatesBefore(dateTokens, item.index, value);
      if (listed && listed.length > 1) {
        listed.forEach(function (iso) {
          if (!result.byDate[iso]) {
            result.byDate[iso] = { times: [], scoped: true };
          }
          if (result.byDate[iso].times.indexOf(item.clock) === -1) {
            result.byDate[iso].times.push(item.clock);
          }
        });
        return;
      }
      if (owner) {
        if (!result.byDate[owner.iso]) {
          result.byDate[owner.iso] = { times: [], scoped: true };
        }
        if (result.byDate[owner.iso].times.indexOf(item.clock) === -1) {
          result.byDate[owner.iso].times.push(item.clock);
        }
        return;
      }
      // 날짜가 없으면 바로 앞 요일 규칙에 묶습니다.
      var wRule = findWeekdayRuleBefore(weekdayRules, item.index);
      if (wRule) {
        wRule.times.push(item.clock);
        return;
      }
      // 기간 규칙 안에서 앞에 요일 목록이 있으면 그 요일들에 붙입니다.
      var pRule = findPeriodRuleBefore(periodRules, item.index);
      if (pRule) {
        pRule.times.push(item.clock);
        return;
      }
      if (!fallbackIso) {
        return;
      }
      if (!result.byDate[fallbackIso]) {
        result.byDate[fallbackIso] = { times: [], scoped: false };
      }
      if (result.byDate[fallbackIso].times.indexOf(item.clock) === -1) {
        result.byDate[fallbackIso].times.push(item.clock);
      }
    });
    periodRules.forEach(function (rule) {
      result.periodRules = result.periodRules || [];
      result.periodRules.push(rule);
    });
    result.weekdayRules = weekdayRules;
    return result;
  }

  // 시각 앞에서 "날짜 ~ 날짜" 형태를 찾아 그 사이 모든 날짜를 돌려줍니다.
  //  - "12월 25일(금) ~ 26일(토)", "12/25~12/26"
  //  - 붙어 있는 시각이 기간 전체에 적용되어야 하는지 판단할 때 씁니다.
  function findDateRangeBefore(dateTokens, index, text) {
    if (!dateTokens || dateTokens.length < 2) {
      return null;
    }
    var before = dateTokens.filter(function (tok) {
      return tok.index < index;
    });
    if (before.length < 2) {
      return null;
    }
    var last = before[before.length - 1];
    var prev = before[before.length - 2];
    // 두 날짜 사이에 "~ / ‑ ∼" 같은 기간 표시가 있어야 기간으로 봅니다.
    var between = String(text || "").slice(prev.end, last.index);
    if (!/[~∼–—-]|부터|에서/.test(between)) {
      return null;
    }
    return expandDateRange(prev, last, index);
  }

  // 두 날짜 토막 사이가 "~ / ‑ ∼" 로 이어졌는지 정확히 보려면 원문이 필요합니다.
  // readDateScopedTimes 에서 원문을 넘겨받아 판단합니다.
  function expandDateRange(prev, last, index) {
    var a = dayNumberFromIso(prev.iso);
    var b = dayNumberFromIso(last.iso);
    if (!(b >= a) || b - a > 62) {
      return null;
    }
    var out = [];
    for (var d = a; d <= b; d += 1) {
      out.push(isoFromDayNumber(d));
    }
    return out;
  }

  // 시각 앞에 "날짜 · 날짜 · 날짜" 처럼 나열된 날짜가 있으면 그 모두를 돌려줍니다.
  // 나열이 끊기지 않고 시각까지 이어져야 합니다(사이에 다른 문장이 없어야 함).
  function findListedDatesBefore(dateTokens, index, text, minCount) {
    var need = minCount || 2;
    if (!dateTokens || dateTokens.length < 1) {
      return null;
    }
    var before = dateTokens.filter(function (tok) {
      return tok.index < index;
    });
    if (before.length < 1) {
      return null;
    }
    // 시각 바로 앞에서부터 거꾸로 이어지는 날짜 목록을 모읍니다.
    // 시각이 여러 개 나열된 경우("13:00 · 15:00")도 같은 날짜 목록에 묶습니다.
    // 단, "/" 는 다른 날짜를 잇는 구분자일 수 있으므로 시각 목록에서는 쓰지 않습니다.
    var chain = [before[before.length - 1]];
    for (var i = before.length - 2; i >= 0; i -= 1) {
      var prev = before[i];
      var next = chain[0];
      var between = String(text || "").slice(prev.end, next.index);
      var normalized = between.replace(/\d{1,2}\s*[:시]\s*\d{0,2}\s*분?/g, "T");
      // "· 13:00 ·" 처럼 · 로만 이어진 경우에만 같은 목록으로 봅니다.
      if (!/^\s*(?:\([일월화수목금토]\))?\s*(?:[·,、]\s*(?:T\s*)?){1,2}$/.test(normalized)) {
        break;
      }
      chain.unshift(prev);
    }
    if (chain.length < need) {
      return null;
    }
    // 목록과 시각 사이에는 구분 기호와 앞서 나온 다른 시각만 있어야 합니다.
    var tail = String(text || "").slice(chain[chain.length - 1].end, index);
    if (!/^(?:\s*\([일월화수목금토]\))?(?:\s*[·,、\s]|\d{1,2}\s*[:시]\s*\d{0,2}\s*분?)*$/.test(tail)) {
      return null;
    }
    return chain.map(function (tok) {
      return tok.iso;
    });
  }

  // 행사 기간을 고려해 짧은 날짜("12/24")의 연도를 정합니다.
  // 기간 안에 들어가는 연도를 먼저 쓰고, 없으면 기간 시작 연도를 씁니다.
  // statedWeekday(0~6)가 있으면 그 요일과 맞는 연도를 우선합니다.
  function resolveShortDateYear(month, day, fallbackYear, eventStartIso, eventEndIso, statedWeekday) {
    var startYear = isIsoDate(eventStartIso) ? Number(String(eventStartIso).slice(0, 4)) : 0;
    var endYear = isIsoDate(eventEndIso) ? Number(String(eventEndIso).slice(0, 4)) : startYear;
    var years = [];
    if (startYear) {
      for (var y = startYear; y <= Math.max(endYear, startYear) + 1; y += 1) {
        years.push(y);
      }
    }
    if (!years.length) {
      years.push(Number(fallbackYear) || new Date().getUTCFullYear());
    }
    var monthStr = bookingTwo(month);
    var dayStr = bookingTwo(day);
    var inRange = [];
    var weekdayMatch = [];
    for (var i = 0; i < years.length; i += 1) {
      var iso = years[i] + "-" + monthStr + "-" + dayStr;
      if (!isIsoDate(iso)) {
        continue;
      }
      if (isIsoDate(eventStartIso) && isIsoDate(eventEndIso) && iso >= eventStartIso && iso <= eventEndIso) {
        inRange.push(years[i]);
        if (statedWeekday !== undefined && statedWeekday !== null && statedWeekday >= 0 && isoWeekday(iso) === statedWeekday) {
          weekdayMatch.push(years[i]);
        }
      }
    }
    // 요일 표시가 맞는 연도를 가장 먼저 씁니다.
    if (weekdayMatch.length) {
      return weekdayMatch[0];
    }
    if (inRange.length) {
      return inRange[0];
    }
    if (startYear) {
      return startYear;
    }
    return Number(fallbackYear) || new Date().getUTCFullYear();
  }

  function dayNumberFromIso(iso) {
    var parts = String(iso).split("-");
    return Math.floor(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) / 86400000);
  }

  function isoFromDayNumber(dayNum) {
    var d = new Date(dayNum * 86400000);
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return d.getUTCFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  // "12/25(금)"처럼 슬래시·점으로 쓴 짧은 날짜를 시각 앞에서 찾습니다.
  function findSlashDateBefore(text, index, defaultYear, known, eventStartIso, eventEndIso) {
    var hay = String(text).slice(0, index);
    var re = /(\d{1,2})\s*[./]\s*(\d{1,2})\s*일?\s*(?:\(([일월화수목금토])\))?/g;
    var m;
    var found = null;
    while ((m = re.exec(hay)) !== null) {
      var month = Number(m[1]);
      var day = Number(m[2]);
      if (month > 12 && day <= 12) {
        var sw = month;
        month = day;
        day = sw;
      }
      var stated = m[3] ? weekdayIndexOfToken(m[3]) : -1;
      var year = resolveShortDateYear(month, day, defaultYear, eventStartIso, eventEndIso, stated);
      var iso = year + "-" + bookingTwo(month) + "-" + bookingTwo(day);
      if (!isIsoDate(iso)) {
        continue;
      }
      found = { iso: iso, index: m.index, end: m.index + m[0].length };
    }
    // 긴 형태("2026년 12월 25일")와 겹치면 긴 쪽을 우선합니다.
    known.forEach(function (tok) {
      if (tok.index < index && (!found || tok.index > found.index)) {
        found = { iso: tok.iso, index: tok.index, end: tok.end };
      }
    });
    return found;
  }

  // "수·목·금 19:30"처럼 요일 목록 뒤에 온 시각의 요일 목록을 찾습니다.
  //  - 시작 위치는 첫 요일 글자입니다(시각은 그 뒤).
  //  - "(토)"처럼 괄호 안 요일은 날짜 토막의 일부이므로 요일 규칙에서 뺍니다.
  //  - "수·목·금"처럼 · , / 로만 이어지는 요일을 한 묶음으로 봅니다.
  function readWeekdayRules(text) {
    var value = String(text || "");
    var rules = [];
    // "평일"(월~금), "주말"(토·일)은 요일 묶음으로 봅니다.
    var wordRe = /(평일|주말)/g;
    var wm;
    while ((wm = wordRe.exec(value)) !== null) {
      var wDays = wm[1] === "평일" ? [1, 2, 3, 4, 5] : [6, 0];
      rules.push({ days: wDays, at: wm.index, end: wm.index + wm[1].length, times: [] });
    }
    var re = /([일월화수목금토])(?:요일?)?/g;
    var m;
    var lastEnd = -1;
    while ((m = re.exec(value)) !== null) {
      if (m.index < lastEnd) {
        continue;
      }
      // "평일"/"주말"의 "일"은 이미 처리했으므로 건너뜁니다.
      var before2 = value.slice(Math.max(0, m.index - 1), m.index);
      if (before2 === "평" || before2 === "말") {
        continue;
      }
      // 괄호 안("(토)")이면 날짜 토막의 일부라 요일 규칙이 아닙니다.
      var prevChar = m.index > 0 ? value.charAt(m.index - 1) : "";
      if (prevChar === "(" || prevChar === "[" || prevChar === "（") {
        continue;
      }
      // 바로 앞 글자가 숫자면 날짜("12월")의 일부입니다.
      if (/\d/.test(prevChar)) {
        continue;
      }
      var days = [];
      var at = m.index;
      var cursor = m.index;
      // 요일 목록을 · , / 로 이어 붙입니다.
      while (true) {
        var seg = /^([일월화수목금토])(?:요일?)?/.exec(value.slice(cursor));
        if (!seg) {
          break;
        }
        var p = cursor > 0 ? value.charAt(cursor - 1) : "";
        if (cursor !== m.index && (p === "(" || /\d/.test(p))) {
          break;
        }
        var idx = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 }[seg[1]];
        if (days.indexOf(idx) === -1) {
          days.push(idx);
        }
        cursor += seg[0].length;
        var sep = /^\s*[·,、\/]\s*/.exec(value.slice(cursor));
        if (sep) {
          var after = value.slice(cursor + sep[0].length);
          if (/^[일월화수목금토](?:요일?)?/.test(after)) {
            cursor += sep[0].length;
            continue;
          }
        }
        break;
      }
      if (!days.length) {
        continue;
      }
      lastEnd = cursor;
      rules.push({ days: days, at: at, end: cursor, times: [] });
    }
    rules.sort(function (a, b) {
      return a.at - b.at;
    });
    return rules;
  }

  function findWeekdayRuleBefore(rules, index) {
    var best = null;
    (rules || []).forEach(function (rule) {
      // 시각이 이 요일 목록 뒤에 있어야 하고, 그 사이에 다른 요일 목록이 없어야 합니다.
      if (rule.end <= index && (!best || rule.end > best.end)) {
        best = rule;
      }
    });
    return best;
  }

  // "1/05~3/02 화·수·목 14:00"처럼 기간이 붙은 규칙을 찾습니다.
  function readPeriodWeekdayRules(text) {
    var value = String(text || "");
    var rules = [];
    var re = /(\d{1,2})\s*\/\s*(\d{1,2})\s*[~∼–—-]\s*(\d{1,2})\s*\/\s*(\d{1,2})/g;
    var m;
    while ((m = re.exec(value)) !== null) {
      rules.push({ at: m.index + m[0].length, from: [Number(m[1]), Number(m[2])], to: [Number(m[3]), Number(m[4])], times: [] });
    }
    return rules;
  }

  function findPeriodRuleBefore(rules, index) {
    var best = null;
    (rules || []).forEach(function (rule) {
      if (rule.at <= index && (!best || rule.at > best.at)) {
        best = rule;
      }
    });
    return best;
  }

  // 공식 원문(자료 칸)에서 그 행사·그 날짜의 공연 시각과 입장 시각을 읽습니다.
  // 반환: { date, times: [...], doors, timeUnknown, checkOfficial, sawAnyDate }
  //  - 날짜별 시각은 "시각 바로 앞 날짜"에 묶습니다(한 줄에 여러 날짜가 있어도 섞이지 않음).
  //  - "19:00 한국 / 현지 18:00"은 한국 시각만 쓰고, 현지 시각만 있으면 시각 없음입니다.
  //  - 요일별 규칙("토 15:00·19:00")은 고른 날의 요일로 맞춥니다.
  //  - 특정 날짜가 적힌 규칙이 있으면 요일 규칙보다 먼저 씁니다.
  function eventShowTimeInfo(event, dateIso) {
    var out = { date: dateIso || "", times: [], doors: "", timeUnknown: true, checkOfficial: false };
    if (!event) {
      return out;
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    var target = isIsoDate(dateIso) ? dateIso : "";
    var fallbackYear =
      (isIsoDate(event.startDate) && Number(event.startDate.slice(0, 4))) || new Date().getUTCFullYear();
    var multiDay = isIsoDate(event.startDate) && isIsoDate(event.endDate) && event.endDate !== event.startDate;
    var times = [];
    var doors = "";
    var sawAnyDate = false;
    var checkOfficial = false;
    var exact = [];        // 특정 날짜에 묶인 시각(요일 규칙보다 먼저)
    var byWeekday = [];    // 요일 규칙에서 나온 시각
    if (typeof event.doorsOpen === "string") {
      var doorTimes = readClockTimes(event.doorsOpen);
      if (doorTimes.length) {
        doors = doorTimes[0];
      }
    }
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "").trim();
      var value = String(row.value || "").trim();
      if (!label || !value || /예매|신청|접수|모집|당첨|취소표|휠체어/.test(label)) {
        return;
      }
      var isShowRow = SHOW_TIME_LABEL.test(label);
      var isDoorsRow = DOORS_TIME_LABEL.test(label);
      if (!isShowRow && !isDoorsRow) {
        return;
      }
      // 원문에 "날짜마다 다를 수 있음"이 있으면 공식 페이지에서 확인하라는 안내를 둡니다.
      if (/날짜마다\s*다를\s*수\s*있|변동\s*가능|확인\s*필요/.test(value)) {
        checkOfficial = true;
      }
      // 현지 시각(한국 시각 아님)은 빼고 한국 시각만 씁니다.
      var valueNoLocal = stripLocalTimes(value);
      if (isDoorsRow) {
        var doorClock = readClockMatches(valueNoLocal);
        if (doorClock.length && !doors) {
          doors = doorClock[0].clock;
        }
        return;
      }
      var scoped = readDateScopedTimes(valueNoLocal, fallbackYear, target, event.startDate, event.endDate);
      if (scoped.hasDateMarker) {
        sawAnyDate = true;
      }
      var picked = pickScopedTimes(scoped, target, fallbackYear, valueNoLocal, multiDay);
      if (picked.exact.length) {
        picked.exact.forEach(function (t) {
          if (exact.indexOf(t) === -1) {
            exact.push(t);
          }
        });
      }
      picked.weekday.forEach(function (t) {
        if (byWeekday.indexOf(t) === -1) {
          byWeekday.push(t);
        }
      });
      if (picked.period) {
        picked.period.forEach(function (t) {
          if (byWeekday.indexOf(t) === -1) {
            byWeekday.push(t);
          }
        });
      }
      if (picked.unscoped.length) {
        picked.unscoped.forEach(function (t) {
          if (byWeekday.indexOf(t) === -1) {
            byWeekday.push(t);
          }
        });
      }
    });
    if (exact.length) {
      times = exact;
    } else if (byWeekday.length) {
      times = byWeekday;
    }
    times = times.filter(function (t, i) {
      return times.indexOf(t) === i;
    });
    times.sort();
    out.times = times;
    out.doors = doors;
    out.timeUnknown = times.length === 0;
    out.checkOfficial = checkOfficial;
    out.sawAnyDate = sawAnyDate;
    return out;
  }

  // "19:00 한국 / 현지(마닐라) 18:00"에서 현지 시각 부분을 지웁니다.
  // 한국 시각 표시가 있으면 한국 쪽만 남기고, 현지 시각만 있으면 모두 지웁니다.
  function stripLocalTimes(text) {
    var value = String(text || "");
    if (!/한국/.test(value) && !/현지/.test(value)) {
      return value;
    }
    var koreanIdx = value.indexOf("한국");
    if (koreanIdx !== -1) {
      // "한국" 앞의 시각은 한국 시각, "한국" 뒤의 시각은 현지 시각입니다.
      return value.slice(0, koreanIdx + 2);
    }
    // 현지 시각만 있으면 시각으로 쓰지 않습니다.
    return value.replace(/현지\s*\d{1,2}\s*[:시]\s*\d{0,2}\s*분?/g, "현지 ");
  }

  // 기간("1/05~3/02")의 두 날짜 토막을 행사 기간 안 모든 해로 펼칩니다.
  // 짧은 날짜는 해가 여러 개일 수 있으므로(예: 2026-01-05 vs 2027-01-05),
  // 기간 시작 날짜의 요일이 뒤에 온 요일 목록과 맞는 해를 우선합니다.
  function expandRangeAllYears(dateTokens, index, text, days, eventStartIso, eventEndIso, fallbackRange) {
    var before = (dateTokens || []).filter(function (tok) {
      return tok.index < index;
    });
    if (before.length < 2) {
      return fallbackRange || [];
    }
    var last = before[before.length - 1];
    var prev = before[before.length - 2];
    var startYear = isIsoDate(eventStartIso) ? Number(String(eventStartIso).slice(0, 4)) : 0;
    var endYear = isIsoDate(eventEndIso) ? Number(String(eventEndIso).slice(0, 4)) : startYear;
    var out = [];
    for (var y = startYear; y <= Math.max(endYear, startYear) + 1; y += 1) {
      var aIso = y + "-" + bookingTwo(prev.month) + "-" + bookingTwo(prev.day);
      var bIso = y + "-" + bookingTwo(last.month) + "-" + bookingTwo(last.day);
      if (!isIsoDate(aIso) || !isIsoDate(bIso)) {
        continue;
      }
      // 해가 넘어가는 기간("12/20~1/05")도 이어서 봅니다.
      var aNum = dayNumberFromIso(aIso);
      var bNum = dayNumberFromIso(bIso);
      if (bNum < aNum) {
        bIso = y + 1 + "-" + bookingTwo(last.month) + "-" + bookingTwo(last.day);
        bNum = dayNumberFromIso(bIso);
      }
      // 기간의 어느 날이라도 요일 목록에 맞아야 그 해를 씁니다.
      var matched = false;
      for (var d = aNum; d <= bNum; d += 1) {
        var iso = isoFromDayNumber(d);
        if (iso >= eventStartIso && iso <= eventEndIso && days.indexOf(isoWeekday(iso)) !== -1) {
          matched = true;
          out.push(iso);
        }
      }
      if (matched) {
        // 다른 해도 이어서 봅니다(장기 공연에서 여러 해에 걸친 기간).
        continue;
      }
    }
    return out.length ? out : fallbackRange || [];
  }

  // 기간 바로 뒤에 "화·수·목"처럼 요일 목록이 오면 그 요일들(0=일)을 돌려줍니다.
  // 없으면 null(기간의 모든 날에 적용).
  function findRangeWeekdayDays(dateTokens, index, text) {    var range = findDateRangeBefore(dateTokens, index, text);
    if (!range || range.length < 2) {
      return null;
    }
    var last = null;
    (dateTokens || []).forEach(function (tok) {
      if (tok.index < index && (!last || tok.index > last.index)) {
        // 기간의 마지막 날짜 토막을 찾습니다.
        last = tok;
      }
    });
    if (!last) {
      return null;
    }
    var tail = String(text || "").slice(last.end, index);
    // 기간과 시각 사이에는 요일 목록과 구분 기호, 앞서 나온 시각만 있어야 합니다.
    // (마지막 시각 뒤에 구분 기호 "·" 하나가 남을 수 있으므로 끝은 느슨하게 봅니다.)
    var m = tail.match(/^\s*([일월화수목금토](?:\s*[·,、/]\s*[일월화수목금토]){0,6})(?:\s*[·,、]?\s*\d{1,2}\s*[:시]\s*\d{0,2}\s*분?\s*[·,、]?)*\s*$/);
    if (!m) {
      return null;
    }
    var days = [];
    m[1].split(/[·,、/]/).forEach(function (ch) {
      var d = weekdayIndexOfToken(ch);
      if (d >= 0 && days.indexOf(d) === -1) {
        days.push(d);
      }
    });
    return days.length ? days : null;
  }

  // 기간 규칙 안에서 고른 날에 맞는 시각만 고릅니다.
  function pickScopedTimes(scoped, target, fallbackYear, valueNoLocal, multiDay) {
    var res = { exact: [], weekday: [], period: [], unscoped: [] };
    var byDate = scoped.byDate || {};
    if (target && byDate[target]) {
      res.exact = byDate[target].times.slice();
    }
    // 짧은 날짜("1/05")는 해가 여러 개일 수 있으므로, 정확한 ISO가 없으면 월·일로 맞춥니다.
    if (target && !res.exact.length) {
      var md = target.slice(5);
      Object.keys(byDate).forEach(function (iso) {
        if (iso.slice(5) === md) {
          byDate[iso].times.forEach(function (t) {
            if (res.exact.indexOf(t) === -1) {
              res.exact.push(t);
            }
          });
        }
      });
    }
    (scoped.weekdayRules || []).forEach(function (rule) {
      if (!rule.times.length) {
        return;
      }
      if (target && rule.days.indexOf(isoWeekday(target)) !== -1) {
        rule.times.forEach(function (t) {
          if (res.weekday.indexOf(t) === -1) {
            res.weekday.push(t);
          }
        });
      } else if (!target) {
        rule.times.forEach(function (t) {
          if (res.weekday.indexOf(t) === -1) {
            res.weekday.push(t);
          }
        });
      }
    });
    (scoped.periodRules || []).forEach(function (rule) {
      if (!rule.times.length || !target) {
        return;
      }
      if (!isoInMonthDayRange(target, rule.from, rule.to, fallbackYear)) {
        return;
      }
      rule.times.forEach(function (t) {
        if (res.period.indexOf(t) === -1) {
          res.period.push(t);
        }
      });
    });
    // 어느 날짜·요일에도 묶이지 않은 시각(날짜 표시가 없는 한 줄짜리 공연).
    if (!scoped.hasDateMarker) {
      readClockMatches(valueNoLocal).forEach(function (item) {
        if (res.unscoped.indexOf(item.clock) === -1) {
          res.unscoped.push(item.clock);
        }
      });
    }
    return res;
  }

  function isoInMonthDayRange(iso, from, to, year) {
    var parts = String(iso).split("-");
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var value = month * 100 + day;
    var a = from[0] * 100 + from[1];
    var b = to[0] * 100 + to[1];
    return value >= a && value <= b;
  }

  window.isEventVisibleOnDate = isEventVisibleOnDate;
  window.guideEventStatusKind = eventStatusKind;
  window.guideBookingStatusInfo = bookingStatusInfo;
  window.guideEventApplicationInfo = eventApplicationInfo;
  window.guideApplicationEndToUtcMs = applicationEndToUtcMs;
  window.guideScheduleCollectionItems = scheduleCollectionItems;
  window.guideCollectionWeekEndIso = collectionWeekEndIso;
  // 2026-11-21 QA: isConfirmedOpenRun 은 첫 번째(날짜) IIFE 에 정의되지만 카드/상세(두 번째 UI IIFE)와
  // 검증기 주입에서 함께 써야 하므로 전역으로 공개합니다. 두 번째 IIFE 시작에서 이 전역을 다시 참조합니다.
  window.guideIsConfirmedOpenRun = isConfirmedOpenRun;
  window.guideTodayKstIso = todayKstIsoFromNow;
  window.guideKstIsoFromDate = kstIsoFromDate;
  window.guideKstIsoFromInstant = kstIsoFromInstant;
  window.guideKstClockFromInstant = kstClockFromInstant;
  window.guideNormalizeToKstDate = normalizeToKstDate;
  window.guideIsIsoDate = isIsoDate;
  window.guideKstDateTime = kstDateTime;
  window.guideBuildCalendarIcs = buildCalendarIcs;
  window.guideEventShowTimeInfo = eventShowTimeInfo;
  window.guideReadClockTimes = readClockTimes;
  window.guideReadDateScopedTimes = readDateScopedTimes;
})();

(function () {
  "use strict";

  if (typeof EVENTS === "undefined") {
    return;
  }

  // 2026-11-21 QA: 오픈런 엄격 판정 함수는 첫 번째(날짜) IIFE 에 정의되어 있고,
  // 이 UI IIFE 에서는 그 전역 참조를 그대로 씁니다(카드·상세·검증기가 같은 함수를 사용).
  var isConfirmedOpenRun = window.guideIsConfirmedOpenRun;

  // 2026-12-20: 홈 '다가오는 행사' 기본 정렬(추천순: 콘서트·방청·연극 먼저).
  var HOME_SORT_DEFAULT = "featured";

  // 2026-12-11 사용자 요청: 기업 정보 화면을 완전히 제거했습니다.
  // 사용자 요청으로 분류영역의 '전체' 항목은 화면에서 제거했습니다.
  // 내부 all 값은 소분류 선택 해제 상태로만 유지합니다(화면에 표시하지 않음).
  // 2026-11-21 사용자 교정: 공연을 하나의 탭이 아니라 5개 독립 대분류 탭으로 나눕니다.
  //   - 콘서트 / 연극 / 뮤지컬 / 페스티벌 / 클래식 (홈 다음 상단 nav 독립 탭).
  //   - 2026-11-21 후속: '뮤직' 탭을 '페스티벌'로 바꿉니다(단순 글자 아님·분류도 함께).
  //   - 각 항목은 같은 저장 category("공연")를 쓰되 concertType 으로 구분합니다(자료 불변).
  //   - '콘서트' 탭만 사이드바에 6개 공연 장르(1단)를 둡니다. 나머지 4개엔 하위 장르가 없습니다.
  var CONCERT_TAB_KEYS = ["콘서트", "연극", "뮤지컬", "페스티벌", "클래식"];
  // 2026-12-13 사용자 요청: 상단 주요 메뉴 순서를
  // 홈 → 콘서트 → 연극 → 뮤지컬 → 팬미팅 → 음악방송 → 페스티벌 → 클래식·무용 →
  // 아동·가족 → 전시 → 축제·레저 → 공연장 → 기타 행사·방송 으로 맞춥니다.
  //  - '클래식' 내부 key 는 기존 주소(#/events/classic)와 자료 호환을 위해 유지하고 라벨만 '클래식·무용'입니다.
  //  - 아동·가족/전시/축제·레저는 공식 분류 근거가 확인된 자료만 표시하고, 현재 확인분이 없으면
  //    빈 상태를 보여줍니다(추정 분류·가짜 자료 금지).
  //  - '공연장'은 행사 목록이 아니라 실제 자료의 공연장을 지역·장소로 묶는 별도 화면입니다.
  var MAJOR_GROUPS = [
    { key: "콘서트", label: "콘서트", kind: "events", category: "공연", concertType: "콘서트" },
    { key: "연극", label: "연극", kind: "events", category: "공연", concertType: "연극" },
    { key: "뮤지컬", label: "뮤지컬", kind: "events", category: "공연", concertType: "뮤지컬" },
    { key: "팬미팅", label: "팬미팅", kind: "events", category: "팬미팅" },
    { key: "음악방송", label: "방송·방청", kind: "events", category: "음악방송" },
    // '페스티벌' = 옛 공연 태그 '페스티벌·복합 공연' + 확인된 음악 페스티벌 3건.
    { key: "페스티벌", label: "페스티벌", kind: "events", category: "공연", concertType: "페스티벌" },
    { key: "클래식", label: "클래식·무용", kind: "events", category: "공연", concertType: "클래식" },
    { key: "아동·가족", label: "아동·가족", kind: "events", category: "공연", concertType: "아동·가족" },
    { key: "전시", label: "전시", kind: "events", category: "전시" },
    { key: "축제·레저", label: "축제·레저", kind: "events", category: "축제·레저" },
    { key: "공연장", label: "공연장", kind: "venues" },
    // 2026-11-17 사용자 승인: 공연/팬미팅/음악방송 외 '기타 연예인 행사·방송'을 탐색하는 새 대분류.
    { key: "기타 행사·방송", label: "기타 행사·방송", kind: "events", category: "기타 행사·방송" }
  ];

  // 공연장 화면인지(행사 카드 대신 장소 목록을 그립니다).
  function isVenueMajorKey(key) {
    return key === "공연장";
  }

  // 대분류 key 가 공연 5개 탭(콘서트/연극/뮤지컬/페스티벌/클래식) 중 하나인지.
  function isConcertTabKey(key) {
    return CONCERT_TAB_KEYS.indexOf(key) !== -1;
  }
  // 행사 하나가 속한 대분류 탭 key 를 돌려줍니다(상세/검색/링크의 탭 연결용).
  //  - 기타 행사·방송으로 옮겨온 잔여 공연 분류(현우/발레/페스티벌 등)는 '기타 행사·방송' 탭으로.
  //  - 공연은 정규화한 1차(연극/뮤지컬/콘서트/뮤직/클래식) 탭으로.
  function tabKeyForEvent(event) {
    if (!event) {
      return "콘서트";
    }
    // 2026-12-13: 발레·무용은 공식 performanceType 근거가 있으므로 '클래식·무용' 탭으로 보냅니다.
    if (event.performanceType === "발레" || event.performanceType === "무용") {
      return "클래식";
    }
    if (movedOtherTypeFor(event)) {
      return "기타 행사·방송";
    }
    if (event.category === "공연") {
      // 아동·가족으로 확인된 공연은 아동·가족 탭에서 봅니다.
      if (eventAxisValues(event, "concertTypes").indexOf("아동·가족") !== -1) {
        return "아동·가족";
      }
      var values = eventAxisValues(event, "concertTypes");
      for (var i = 0; i < CONCERT_TAB_KEYS.length; i += 1) {
        if (values.indexOf(CONCERT_TAB_KEYS[i]) !== -1) {
          return CONCERT_TAB_KEYS[i];
        }
      }
      return "콘서트"; // 1차 미확인 공연은 콘서트 탭에서 봅니다(중복 계상 없음).
    }
    if (
      event.category === "전시" ||
      event.category === "축제·레저" ||
      event.category === "아동·가족"
    ) {
      return event.category;
    }
    return event.category;
  }

  // ---- 추천 분류 축(2026-11-16 사용자 승인) ----
  // 공연/팬미팅/음악방송을 '추천' 관점의 축별 분류로 다시 묶습니다.
  // 값은 공식 프로필·공식 원문 근거가 있을 때만 자료에 넣고, 근거가 없으면
  // "기타·장르 미확인" / "기타·분야 미확인"으로 둡니다(추측 분류 금지).
  // 2026-11-21 사용자 교정: 공연 5개 탭(연극/뮤지컬/콘서트/뮤직/클래식)은 이미 대분류 탭이므로
  // 사이드바에 1차 장르 칩을 다시 두지 않습니다(중복 금지).
  // '콘서트' 탭만 사이드바에 6개 공연 장르(2차)를 1단으로 둡니다. 나머지 4개엔 하위 장르가 없습니다.

  // 콘서트 2차(공연 스타일) — 순서 고정. '콘서트' 선택 시에만 노출합니다.
  // 2026-12-18: 공식 예매처 개별 원문으로 확인된 '마술'/'토크 콘서트' 공연을 찾기 쉽게
  // 두 스타일을 뒤에 추가합니다(기존 6개 순서는 그대로. 추정 분류 금지 원칙 유지).
  var CONCERT_STYLES = [
    "K-pop·아이돌",
    "발라드·R&B",
    "힙합·댄스·전자음악",
    "록·밴드·인디",
    "트로트",
    "7080·추억의 음악",
    "마술",
    "토크 콘서트"
  ];

  // 2026-11-21 후속: '연극' 대분류 전용 7개 장르 소분류(요청 순서 고정).
  //  - 근거: 네이버 공연(연극) 장르 필터(공식 공개 파라미터)와 작품별 공식 개요
  //    ("연극 > 드라마극 60분" 등)로 확인된 값만 씁니다(추정 금지).
  //  - 라벨은 화면 표기 정확히 '추리스릴러극'(중간점 없음), '시대/역사극'.
  //  - 근거가 확인되지 않은 작품은 어느 장르에도 넣지 않고 '전체'(해제)에서만 보입니다.
  var THEATER_GENRES = [
    "로맨스극",
    "코미디극",
    "드라마극",
    "공포극",
    "추리스릴러극",
    "판타지극",
    "시대/역사극"
  ];

  // 연극 장르 sidecar(event-guide-preview/updates.js 의 theaterGenres) 정규화 표기.
  //  - 저장 값의 여러 별칭을 위 7개 라벨로만 맞춥니다(없는 라벨은 만들지 않음).
  var THEATER_GENRE_ALIASES = {
    "로맨스극": "로맨스극",
    "코미디극": "코미디극",
    "드라마극": "드라마극",
    "공포극": "공포극",
    "추리·스릴러극": "추리스릴러극",
    "추리스릴러극": "추리스릴러극",
    "추리 스릴러극": "추리스릴러극",
    "판타지극": "판타지극",
    "시대·역사극": "시대/역사극",
    "시대/역사극": "시대/역사극",
    "시대역사극": "시대/역사극"
  };

  // event id 로 연극 장르(정규화된 7개 라벨)를 돌려줍니다. 없으면 [].
  // 자료(updates.js)의 theaterGenres 맵을 읽습니다(값을 새로 만들지 않음).
  function theaterGenresFor(eventId) {
    if (!eventId) {
      return [];
    }
    var data =
      typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES
        ? window.GUIDE_UPDATES.theaterGenres
        : null;
    if (!data) {
      return [];
    }
    var raw = data[eventId];
    if (raw == null) {
      return [];
    }
    var list = Array.isArray(raw) ? raw : [raw];
    var out = [];
    list.forEach(function (v) {
      var label = THEATER_GENRE_ALIASES[normalizeGenreName(v)] || "";
      if (label !== "" && THEATER_GENRES.indexOf(label) !== -1 && out.indexOf(label) === -1) {
        out.push(label);
      }
    });
    return out;
  }

  // 옛(저장) 공연 장르 값 → 새 1차 값(+ 선택적 콘서트 2차 값) 정규화 표.
  //  - 저장 자료(updates.js)를 바꾸지 않고, 화면 판정에서만 새 분류로 옮깁니다.
  //  - 향후 업데이트가 같은 옛 값을 넣어도 같은 규칙으로 정규화됩니다.
  //  - 2차 값(콘서트 스타일)을 알 수 있는 옛 값만 style 을 지정하고, 모르면 style 없이
  //    '콘서트' 전체에서 찾습니다(추정 금지).
  var CONCERT_TYPE_REMAP = {
    // 이미 새 1차 값이면 그대로.
    "콘서트": { primary: "콘서트" },
    "연극": { primary: "연극" },
    "뮤지컬": { primary: "뮤지컬" },
    "페스티벌": { primary: "페스티벌" },
    "클래식": { primary: "클래식" },
    // 콘서트 2차 값(옛 값) → 콘서트 + 스타일.
    "K-pop·아이돌": { primary: "콘서트", style: "K-pop·아이돌" },
    "발라드·R&B": { primary: "콘서트", style: "발라드·R&B" },
    "힙합·댄스·전자음악": { primary: "콘서트", style: "힙합·댄스·전자음악" },
    "록·밴드·인디": { primary: "콘서트", style: "록·밴드·인디" },
    "트로트": { primary: "콘서트", style: "트로트" },
    "7080·추억의 음악": { primary: "콘서트", style: "7080·추억의 음악" },
    "70·80": { primary: "콘서트", style: "7080·추억의 음악" },
    // 2026-11-21 후속: '뮤직' 탭이 사라졌습니다. 옛 '뮤직'(정성하 어쿠스틱·기악, 송소희 국악 등)
    // 단독 공연은 강제로 페스티벌에 넣지 않고 '콘서트 전체'에서 찾습니다(세부장르 추측 금지).
    "뮤직": { primary: "콘서트" },
    "어쿠스틱·기악": { primary: "콘서트" },
    // 국악(송소희)도 서양 클래식으로 혼동하지 않고 콘서트 전체로 둡니다(단독 콘서트).
    "클래식·재즈·국악": { primary: "콘서트" },
    // 삭제된 잔여 분류: 세부 장르를 모르는 명시 콘서트(서경수 등)는 '콘서트' 전체에서 찾습니다.
    "기타·장르 미확인": { primary: "콘서트" },
    // 2026-11-21 후속: 옛 공연 태그 '페스티벌·복합 공연' → '페스티벌' 대분류(단독 콘서트 아님).
    "페스티벌·복합 공연": { primary: "페스티벌" },
    "페스티벌·복합": { primary: "페스티벌" },
    "페스티벌": { primary: "페스티벌" }
  };

  // 2026-11-21 사용자 교정: 삭제된 잔여 공연 분류(저장 값 기준)를 기타 행사·방송 하위분류로
  // 옮기는 규칙입니다. id 예외뿐 아니라 '옛 저장 값'에 대해서도 같은 규칙으로 처리합니다.
  //  - 새 검색이 같은 옛 값을 넣어도(또는 기존 자료·향후 업데이트가) 같은 규칙으로 이동합니다.
  //  - 저장 자료(updates.js)는 바꾸지 않고 화면 판정에서만 옮깁니다.
  //  - 옮긴 뒤에는 공연 5개 탭 어디에도 속하지 않습니다(중복 계상 금지).
  //  - 단, '페스티벌·복합'은 2026-11-21 후속으로 '페스티벌' 대분류로 갑니다(여기서 옮기지 않음).
  var MOVED_CONCERT_STORED_VALUES = {
    // 2026-12-13: 발레·무용은 '클래식·무용' 대분류에서 표시하므로 기타 행사로 옮기지 않습니다.
    // 뮤직·토크쇼(공개 방송 아님) → 기타 행사.
    "뮤직·토크쇼": "기타 행사"
  };

  // id 단위 공식 근거로 새 1차(및 콘서트 2차)를 지정하는 표.
  //  - 저장 자료를 바꾸지 않고 화면 판정에서만 씁니다.
  //  - '삭제된 잔여 분류'의 이동 근거를 여기에 명시합니다(추측 분류 금지).
  var GUIDE_CONCERT_TYPE_OVERRIDES = {
    // 뮤직·토크쇼(현우 'Music & Talk Show'): 공개 방송이 아니므로 기타 행사로 옮깁니다.
    "nol-26014670-hyunwoo-20261119": { otherType: "기타 행사" }
  };

  // 행사/안내가 '삭제된 잔여 공연 분류'로 기타 행사·방송으로 옮겨졌는지, 옮겼다면 하위분류.
  //  - 우선순위: 옛 저장 값 규칙(위 MOVED_CONCERT_STORED_VALUES)이 id 근거보다 일반적입니다.
  //  - id 예외(GUIDE_CONCERT_TYPE_OVERRIDES)는 저장 값이 이미 새 값이거나 비어 있는데도
  //    근거상 이동해야 하는 항목(예: performanceType='발레', 빈 concertTypes)을 잡습니다.
  //  - 반환: 옮긴 하위분류 값(문자열) 또는 ""(이동 아님).
  function movedOtherTypeFor(item) {
    if (!item) {
      return "";
    }
    // 옛 저장 값(concertTypes/performanceType) 기준 규칙.
    var rawValues = [];
    if (Array.isArray(item.concertTypes)) {
      rawValues = rawValues.concat(item.concertTypes);
    } else if (item.concertTypes != null && item.concertTypes !== "") {
      rawValues = rawValues.concat([item.concertTypes]);
    }
    if (item.performanceType != null && item.performanceType !== "") {
      rawValues = rawValues.concat([item.performanceType]);
    }
    for (var i = 0; i < rawValues.length; i += 1) {
      var key = normalizeGenreName(String(rawValues[i]).trim());
      if (MOVED_CONCERT_STORED_VALUES[key]) {
        return MOVED_CONCERT_STORED_VALUES[key];
      }
    }
    // id 단위 공식 근거(예외).
    var moved = item.id ? GUIDE_CONCERT_TYPE_OVERRIDES[item.id] : null;
    if (moved && moved.otherType) {
      return moved.otherType;
    }
    return "";
  }

  var FAN_FIELDS = [
    "가수·아이돌",
    "배우",
    "코미디언",
    "방송인",
    "뮤지컬·성우",
    "크리에이터",
    "스포츠·e스포츠",
    "기타·분야 미확인"
  ];
  // 팬사인회는 '직업 분야'(fanFields)가 아니라 '행사 형식'입니다.
  // 따라서 FAN_FIELDS(직업 8종)에는 넣지 않고, 팬미팅 대분류 안의 별도 특수 필터 키로만 둡니다.
  // 선택 칩 라벨은 '행사 종류: 팬사인회'로 쓰고, fanFields 값으로는 기록하지 않습니다.
  var FANSIGN_GENRE_KEY = "팬사인회";
  var BROADCAST_PROGRAMS = [
    "뮤직뱅크",
    "쇼! 음악중심",
    "인기가요",
    "쇼챔피언",
    "더쇼",
    // 2026-11-17: 공식 방청게시판 경로가 확인된 음악 프로그램(안내 카드와 연결).
    // 2026-12-18: '미스트롯 포유' 삭제(사용자 지시)에 따라 그 자리에 '미스&미스터 불타는 금요일'을 둡니다.
    "미스&미스터 불타는 금요일",
    // 2026-11-20: 기존에 없던 KBS 가요무대 / KBS 열린음악회를 개별 프로그램 pill 로 추가합니다.
    // 내부 값은 안내(broadcastGuides)의 broadcastProgram("기타 음악 프로그램·특집")과 다르고,
    // 아래 BROADCAST_PROGRAM_GUIDE_IDS 로 해당 안내 카드에만 연결합니다(자료 값은 그대로).
    "KBS 가요무대",
    "KBS 열린음악회",
    // 2026-12-16: 방송·방청 사이드바 — 현재 방송 안내·회차 자료의 개별 프로그램을 모두 둡니다.
    // (공식 방송사·프로그램명 기준이며, 아래 방송사 라벨과 안내 카드 id 로 연결합니다.)
    "더 시즌즈",
    "불후의 명곡",
    "KBS 가요대축제",
    "KBS 시청자 감사음악회",
    "이현우의 체크인 콘서트",
    "성탄 특집 K-입소리 콘서트",
    "미스터트롯4",
    "2026 SBS 가요대전 30th",
    // 트로트 방송 묶음 선택: genres 에 트로트가 있는 안내와 매칭됩니다.
    "트로트 방송",
    "기타 음악 프로그램·특집"
  ];

  // 개별 프로그램 pill 에 붙일 방송사 이름(공식 자료 우선).
  // 묶음 필터('트로트 방송'/'기타 음악 프로그램·특집')에는 방송사를 붙이지 않습니다.
  var BROADCAST_PROGRAM_BROADCASTER = {
    "뮤직뱅크": "KBS",
    "쇼! 음악중심": "MBC",
    "인기가요": "SBS",
    "쇼챔피언": "MBC M",
    "더쇼": "SBS M",
    "KBS 가요무대": "KBS",
    "KBS 열린음악회": "KBS",
    "더 시즌즈": "KBS",
    "불후의 명곡": "KBS",
    "KBS 가요대축제": "KBS",
    "KBS 시청자 감사음악회": "KBS",
    "이현우의 체크인 콘서트": "KBS",
    "성탄 특집 K-입소리 콘서트": "KBS",
    "미스터트롯4": "TV조선",
    "미스&미스터 불타는 금요일": "TV조선",
    "2026 SBS 가요대전 30th": "SBS"
  };

  // 2026-11-20: 새 pill(KBS 가요무대/KBS 열린음악회)은 자료의 broadcastProgram 값이 아니라
  // 특정 공식 안내 카드 id 로만 연결합니다(자료·broadcastProgram 값은 수정하지 않음).
  // 2026-12-16: 방송·방청 개별 프로그램에도 같은 공식 안내 카드 id 연결을 적용합니다.
  var BROADCAST_PROGRAM_GUIDE_IDS = {
    "KBS 가요무대": ["broadcast-guide-kbs-gayomudae"],
    "KBS 열린음악회": ["broadcast-guide-kbs-openconcert"],
    "더 시즌즈": ["discovery-kbs-theseasons-official"],
    "불후의 명곡": ["discovery-kbs-immortalsongs-official"],
    "KBS 가요대축제": ["discovery-kbs-gayofestival-official"],
    "KBS 시청자 감사음악회": ["discovery-kbs-thanksconcert-official"],
    "이현우의 체크인 콘서트": ["discovery-kbs-checkin-concert-official"],
    "성탄 특집 K-입소리 콘서트": ["discovery-kbs-christmas-kipsori-official"],
    "미스터트롯4": ["discovery-tvchosun-misstrot4-official"],
    "미스&미스터 불타는 금요일": ["discovery-tvchosun-burningfriday-official"],
    "2026 SBS 가요대전 30th": ["discovery-sbs-gayodaejeon-2026-official"]
  };

  // 2026-12-16: 개별 방송 프로그램 pill 과 실제 회차(event.program/제목) 매칭 단서.
  // 공식 원문의 프로그램명에서 확인된 표기만 씁니다(없는 회차를 추정하지 않음).
  var BROADCAST_PROGRAM_EVENT_NEEDLES = {
    "KBS 가요무대": ["가요무대"],
    "KBS 열린음악회": ["열린음악회"],
    "더 시즌즈": ["더 시즌즈", "더시즌즈"],
    "불후의 명곡": ["불후의 명곡"],
    "KBS 가요대축제": ["가요대축제"],
    "KBS 시청자 감사음악회": ["감사음악회"],
    "이현우의 체크인 콘서트": ["체크인 콘서트"],
    "성탄 특집 K-입소리 콘서트": ["입소리"],
    "미스터트롯4": ["미스터트롯4"],
    "미스&미스터 불타는 금요일": ["불타는 금요일"],
    "2026 SBS 가요대전 30th": ["가요대전"]
  };
  var PARTICIPATION_TYPES = [
    "일반 방청",
    "팬클럽 참여·사전녹화",
    "생방송 참여",
    "특집·야외 공개방송",
    "일반 신청 안내"
  ];
  // 2026-11-20: '기타 행사·방송' 대분류 하위분류를 정밀화했습니다(사용자 요청).
  // 예전에는 '예능·토크·방송 안내', '공개녹화·라디오', '시사회·무대인사'처럼 서로 다른 성격을
  // 한 값에 묶었습니다. 이제 다음 9개로 나눕니다. 한 항목이 여러 유형에 해당할 수 있습니다.
  // 자료(updates.js)의 옛 묶음 값은 그대로 두고(수정 금지), 화면 분류는 아래
  // GUIDE_OTHER_TYPE_OVERRIDES(id 단위 공식 근거)로만 정밀 값을 얻습니다(맹목적 확장 금지).
  var OTHER_TYPES = [
    "예능 방송",
    "토크 방송",
    "공개 녹화 방송",
    "라디오",
    "시사회",
    "무대인사",
    // 2026-11-17: '팬사인회'는 팬미팅 범주(특수 필터)로 옮겼고, 기타에는 '팬이벤트'만 남깁니다.
    // 현재 이 유형의 discoveryGuides 는 0건이지만 값은 보존합니다(추측 분류 금지).
    "팬이벤트",
    "축제",
    "기타 행사"
  ];

  // '기타 행사·방송' 하위분류 정밀 분류표(안정된 id 기준, 공식 근거).
  //  - 자료의 옛 묶음 값('예능·토크·방송 안내' 등)을 모든 구성 요소로 맹목 확장하지 않습니다.
  //  - 여기 id 에 대해 각 항목이 실제로 해당하는 유형만 정확히 나열합니다.
  //  - 표에 없는 id 는 자료의 저장 값(정규화)을 그대로 사용합니다(추측 분류 금지).
  //  - 한 항목이 여러 유형에 들 수 있습니다(예: 개그콘서트=예능+공개 녹화 방송).
  //  - '무대인사'는 공식 근거가 확인된 경우에만 넣습니다(현재 0건, SBS 무비월드는 '시사회'만).
  var GUIDE_OTHER_TYPE_OVERRIDES = {
    // ── 공식 안내(discoveryGuides) 8건 ──
    // TV조선 '천만기인쇼': 음악 쇼(예능) 프로그램 안내.
    "discovery-tvchosun-cheonmangisin": ["예능 방송"],
    // TV조선 '트롯 키친': 예능 프로그램 안내(방청 게시판 없음, 사연신청만 해당).
    "discovery-tvchosun-trotkitchen": ["예능 방송"],
    // MBN '언포게터블 듀엣2': 예능 프로그램 안내.
    "discovery-mbn-unforgettable-duet2": ["예능 방송"],
    // SBS '틈만나면,': 예능 프로그램 시청자 공모 안내.
    "discovery-sbs-teum-viewer-public-offer": ["예능 방송"],
    // SBS '두시탈출 컬투쇼': 라디오 프로그램 방청 안내(녹화되어도 라디오).
    "discovery-sbs-cultwoshow-radioticket": ["라디오"],
    // SBS '접속! 무비월드' 시사회&예매권 신청: 시사회(무대인사 근거는 확인되지 않아 넣지 않음).
    "discovery-sbs-movieworld-preview-directory": ["시사회"],
    // KBS '개그콘서트': 예능이자 공개 녹화(공개방청).
    "discovery-kbs-gagconcert-official": ["예능 방송", "공개 녹화 방송"],
    // KBS '말자쇼': 토크이자 공개 녹화(공개방청).
    "discovery-kbs-maljashow-official": ["토크 방송", "공개 녹화 방송"],
    // ── 실제 회차(개그콘서트 6회차): 예능 + 공개 녹화 방송 ──
    "kbs-gagconcert-20261216": ["예능 방송", "공개 녹화 방송"],
    "kbs-gagconcert-20261223": ["예능 방송", "공개 녹화 방송"],
    "kbs-gagconcert-20261230": ["예능 방송", "공개 녹화 방송"],
    "kbs-gagconcert-20261125": ["예능 방송", "공개 녹화 방송"],
    "kbs-gagconcert-20261202": ["예능 방송", "공개 녹화 방송"],
    "kbs-gagconcert-20261209": ["예능 방송", "공개 녹화 방송"],
    // ── 실제 회차(말자쇼 13회차): 토크 + 공개 녹화 방송 ──
    "kbs-maljashow-20270214": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270221": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270228": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20261129": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20261206": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20261213": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20261220": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20261227": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270103": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270110": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270117": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270124": ["토크 방송", "공개 녹화 방송"],
    "kbs-maljashow-20270131": ["토크 방송", "공개 녹화 방송"]
  };

  // 대분류별 분류 축 정의.
  // axis: 자료에서 읽을 필드(단일 문자열 또는 배열), options: 화면에 보일 칩 목록,
  // title: 접근성 라벨, minorTitle: 하위(가수·주체) 라벨.
  // unknownValue: 근거 없는 자료를 모으는 "미확인" 칩 값.
  var CLASSIFICATION_BY_MAJOR = {
    // 2026-11-21: 공연 5개 탭은 대분류 자체가 1차 종류입니다.
    //  - '연극'은 장르 7개(요청 순서)를 소분류로 둡니다(근거 확인된 작품만 배정).
    //  - 사이드바 하위 장르는 '연극'과 '콘서트'가 가집니다.
    "연극": {
      axis: "theaterGenres",
      axisKind: "genre",
      options: THEATER_GENRES,
      concertType: "연극",
      unknownValue: "",
      title: "연극 장르",
      minorTitle: "작품"
    },
    "뮤지컬": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      concertType: "뮤지컬",
      unknownValue: "",
      title: "공연 종류",
      minorTitle: "가수·작품"
    },
    "콘서트": {
      axis: "concertTypes",
      axisKind: "genre",
      // 콘서트 탭의 사이드바 1단 = 6개 공연 장르(2차 스타일).
      options: CONCERT_STYLES,
      concertType: "콘서트",
      styleAxis: true,
      unknownValue: "",
      title: "공연 장르",
      minorTitle: "가수·작품"
    },
    "페스티벌": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      concertType: "페스티벌",
      unknownValue: "",
      title: "공연 종류",
      minorTitle: "가수·작품"
    },
    "클래식": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      concertType: "클래식",
      unknownValue: "",
      title: "공연 종류",
      minorTitle: "가수·작품"
    },
    // 2026-12-13: 새 대분류는 공식 근거가 확인된 자료만 표시합니다.
    // 현재 확인분이 없으면 빈 상태를 보여 주고, 장르를 추정해 채우지 않습니다.
    "아동·가족": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      concertType: "아동·가족",
      unknownValue: "",
      title: "공연 종류",
      minorTitle: "가수·작품"
    },
    "전시": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      unknownValue: "",
      title: "전시 종류",
      minorTitle: "전시·주체"
    },
    "축제·레저": {
      axis: "concertTypes",
      axisKind: "genre",
      options: [],
      unknownValue: "",
      title: "행사 종류",
      minorTitle: "행사·주체"
    },
    "팬미팅": {
      axis: "fanFields",
      axisKind: "genre",
      options: FAN_FIELDS,
      unknownValue: "기타·분야 미확인",
      title: "직업 분야",
      minorTitle: "인물"
    },
    "음악방송": {
      axis: "broadcastProgram",
      axisKind: "program",
      options: BROADCAST_PROGRAMS,
      unknownValue: "기타 음악 프로그램·특집",
      title: "음악 프로그램",
      minorTitle: "참여방식",
      // 음악방송은 두 번째 축(참여방식)을 함께 씁니다.
      secondaryAxis: "participationTypes",
      secondaryOptions: PARTICIPATION_TYPES,
      secondaryTitle: "참여 방식"
    },
    // 기타 행사·방송: 하위분류(otherTypes)를 읽는 단일 축.
    // 값은 공식 원문 근거가 있을 때만 자료에 넣고, 없으면 미확인으로 둡니다(추측 금지).
    "기타 행사·방송": {
      axis: "otherTypes",
      axisKind: "other",
      options: OTHER_TYPES,
      // 2026-11-20: 정밀 분류 도입으로 '미확인' 전용 값은 더 두지 않습니다(빈 값 → 미확인 분기 미사용).
      // 근거 없는 항목은 어떤 정밀 하위분류에도 속하지 않고 '전체'(해제)에서만 보입니다.
      unknownValue: "",
      title: "행사·방송 종류",
      minorTitle: "방송사·주체"
    }
  };

  // 예전 genre 필드(단일 문자열)는 새 축으로 옮겨 호환합니다.
  // 기존 자료에 genre가 있어도 그것을 새 축 값으로 읽습니다(삭제하지 않음).
  var GENRE_BY_MAJOR = {
    "콘서트": CONCERT_STYLES,
    // 2026-11-21 후속: '연극'은 7개 장르 소분류를 가집니다.
    "연극": THEATER_GENRES,
    "뮤지컬": [],
    "페스티벌": [],
    "클래식": [],
    "아동·가족": [],
    "전시": [],
    "축제·레저": [],
    "공연장": [],
    "팬미팅": FAN_FIELDS,
    "음악방송": BROADCAST_PROGRAMS,
    "기타 행사·방송": OTHER_TYPES
  };

  // 장르 이름 표기 정규화(별칭 통일).
  // 70.80 / 7080 / 70·80 → "70·80", kpop / k-pop / 케이팝 → "K-pop".
  function normalizeGenreName(text) {
    var t = normalize(text).replace(/\s+/g, "");
    if (t === "") {
      return "";
    }
    if (t === "kpop" || t === "k-pop" || t === "케이팝") {
      return "K-pop";
    }
    if (t === "70.80" || t === "7080" || t === "70·80" || t === "70-80" || t === "70_80") {
      return "70·80";
    }
    return String(text).trim();
  }

  // 2026-11-20: 표시용 라벨만 다듬습니다(내부 키·매칭 로직은 그대로).
  // 팬미팅 사이드바의 미확인/기타 분야 필터는 화면에서 '기타'로만 보이게 합니다.
  // 공연 사이드바의 '기타·장르 미확인' 필터는 화면에서 '기타 장르'로만 보이게 합니다.
  // 내부 값(unknownValue, 자료의 fanFields, state.genre 등)은 "기타·분야 미확인"/
  // "기타·장르 미확인"을 그대로 유지합니다(표시 문구만 변경, 데이터 키 불변).
  function displayAxisLabelForMajor(majorKey, value) {
    var cls = classificationForMajor(majorKey);
    if (cls && cls.unknownValue && value === cls.unknownValue) {
      if (majorKey === "팬미팅") {
        return "기타";
      }
      if (majorKey === "공연") {
        return "기타 장르";
      }
      return value;
    }
    // 2026-11-20: 음악방송의 개별 프로그램 pill 에 방송사 이름을 덧붙입니다.
    // 묶음 필터('트로트 방송'/'기타 음악 프로그램·특집')에는 붙이지 않습니다(맵에 없음).
    if (majorKey === "음악방송" && BROADCAST_PROGRAM_BROADCASTER[value]) {
      return value + " (" + BROADCAST_PROGRAM_BROADCASTER[value] + ")";
    }
    return value;
  }

  function genreOptionsForMajor(majorKey) {
    return GENRE_BY_MAJOR[majorKey] || [];
  }

  // 기타 행사·방송 하위분류(otherTypes) 값 표기 정규화.
  // 2026-11-17: '팬사인회·팬이벤트'(과거 합쳐진 값) → '팬이벤트' 별칭. 합쳐진 값은
  // '팬사인회'로 단정하지 않고(모호한 자료), '팬이벤트' 쪽으로만 호환합니다.
  function normalizeOtherTypeName(text) {
    var t = normalizeGenreName(text);
    if (t === "팬사인회·팬이벤트") {
      return "팬이벤트";
    }
    return t;
  }

  // 2026-11-20: '기타 행사·방송' 하위분류 정밀 값 계산.
  //  - id 에 대한 공식 근거(GUIDE_OTHER_TYPE_OVERRIDES)가 있으면 그 정밀 값을 씁니다.
  //  - 없으면 자료의 저장 값(정규화)을 그대로 씁니다(맹목 확장·추측 금지).
  //  - 안내(recordType 있음)와 실제 회차(event) 모두 같은 표를 공유합니다.
  function resolvedOtherTypes(item) {
    if (!item) {
      return [];
    }
    // 2026-11-21: 삭제된 잔여 공연 분류에서 옮겨온 항목은 저장 값 또는 id 근거로 기타 하위분류를 지정합니다.
    // (페스티벌·복합→축제, 발레→기타 행사, 뮤직·토크쇼→기타 행사)
    var movedType = movedOtherTypeFor(item);
    if (movedType) {
      return [movedType];
    }
    var override = item.id ? GUIDE_OTHER_TYPE_OVERRIDES[item.id] : null;
    if (override && override.length) {
      return override.slice();
    }
    var raw = Array.isArray(item.otherTypes) ? item.otherTypes : [];
    var out = [];
    raw.forEach(function (t) {
      var v = normalizeOtherTypeName(t);
      if (v !== "" && out.indexOf(v) === -1) {
        out.push(v);
      }
    });
    return out;
  }

  // 2026-11-21: 저장 자료 category("공연" 등) 기준의 축 정의.
  // 공연 5개 탭은 저장 category 가 모두 "공연"이므로, 자료를 읽을 때는 이 표를 씁니다.
  var CATEGORY_CLASSIFICATION = {
    "공연": {
      axis: "concertTypes",
      axisKind: "genre",
      unknownValue: "",
      title: "공연 종류",
      minorTitle: "가수·작품"
    },
    "팬미팅": null,
    "음악방송": null,
    "기타 행사·방송": null
  };

  // 대분류 key(탭) 또는 저장 category 로 분류 축 정의를 돌려줍니다. 없으면 null.
  function classificationForMajor(majorKey) {
    if (CLASSIFICATION_BY_MAJOR[majorKey]) {
      return CLASSIFICATION_BY_MAJOR[majorKey];
    }
    // 저장 category("공연") 로 들어온 경우(자료 판정) 호환.
    if (majorKey === "공연") {
      return CATEGORY_CLASSIFICATION["공연"];
    }
    return null;
  }

  // 자료의 저장 category 로 분류 축 정의를 돌려줍니다(탭 key 가 아닌 category 전용).
  function classificationForCategory(category) {
    if (category === "공연") {
      return CATEGORY_CLASSIFICATION["공연"];
    }
    return CLASSIFICATION_BY_MAJOR[category] || null;
  }

  // 행사에서 분류 축 값(배열 또는 단일 문자열)을 정규화된 값으로 꺼냅니다.
  // 자료에 근거가 없으면 "" 를 돌려주고, 미확인 값으로 채우는 것은 호출부가 합니다.
  function eventAxisValues(event, axisField) {
    if (!event || !axisField) {
      return [];
    }
    // 기타 행사·방송 하위분류(otherTypes)는 id 단위 공식 근거(정밀 분류표)를 우선합니다.
    // 표에 없는 id 는 자료의 저장 값을 그대로 씁니다(맹목 확장·추측 금지).
    if (axisField === "otherTypes") {
      var otherValues = resolvedOtherTypes(event);
      if (otherValues.length > 0) {
        return otherValues;
      }
      return [];
    }
    // 2026-11-21 후속: '연극' 장르(theaterGenres)는 sidecar(updates.js 의 theaterGenres)를 읽습니다.
    //  - 공식 근거(네이버 장르 필터·작품별 공개 개요)가 확인된 작품만 값이 있습니다.
    //  - 근거가 없으면 [] → 어느 장르에도 속하지 않고 '전체'에서만 보입니다(추정 금지).
    if (axisField === "theaterGenres") {
      return theaterGenresFor(event.id);
    }
    // 팬미팅 직업 분야(fanFields)는 공식 근거로 확인된 sidecar(event-id 단위)를 우선합니다.
    // 자료(updates.js)의 fanFields 가 없거나 어긋나도, 확인된 값이 있으면 그 값을 씁니다.
    if (axisField === "fanFields") {
      var override = fanClassificationFor(event.id);
      if (override && Array.isArray(override.fanFields) && override.fanFields.length > 0) {
        var outs = [];
        override.fanFields.forEach(function (v) {
          var ot = normalizeAxisValue(axisField, v);
          if (ot !== "" && outs.indexOf(ot) === -1) {
            outs.push(ot);
          }
        });
        if (outs.length > 0) {
          return outs;
        }
      }
    }
    var raw = event[axisField];
    if (raw == null || raw === "") {
      return [];
    }
    var list = Array.isArray(raw) ? raw : [raw];
    var out = [];
    list.forEach(function (v) {
      var t = normalizeAxisValue(axisField, v);
      // 2026-11-20: 공연 종류(concertTypes)의 옛 합친 태그 "뮤지컬·연극"은
      // 어느 쪽인지 단정하지 않고, 자료의 확인된 performanceType("뮤지컬"/"연극")으로만
      // "뮤지컬"/"연극" 두 값으로 나눕니다(추정 금지·합친 태그만으로는 판정 안 함).
      var split = splitCombinedConcertType(event, axisField, t);
      if (split.length > 0) {
        split.forEach(function (sv) {
          if (out.indexOf(sv) === -1) {
            out.push(sv);
          }
        });
      } else if (t !== "" && out.indexOf(t) === -1) {
        out.push(t);
      }
    });
    // 2026-11-21: 공연 종류(concertTypes)는 저장 자료를 바꾸지 않고, 화면 판정용으로만
    // 새 1차(콘서트/연극/뮤지컬/페스티벌/클래식)로 정규화합니다. 세부 장르는 아래 별도 축으로 옮깁니다.
    if (axisField === "concertTypes") {
      var outPrimary = [];
      out.forEach(function (v) {
        var mapped = concertPrimaryForStoredValue(event, v);
        if (mapped && outPrimary.indexOf(mapped) === -1) {
          outPrimary.push(mapped);
        }
      });
      // 2026-11-21 사용자 교정: 저장된 concertTypes 가 비어 있어도, 자료에 명시된 확인 필드
      // performanceType 이 공연 5개 1차 중 하나면 그 값을 씁니다(추정 아님·명시 근거).
      //  - 예: FORESTELLA(performanceType=콘서트, concertTypes=[]) → 콘서트 탭 전체에서 보임.
      //  - 세부 장르(2차)는 여전히 비워 둡니다(장르 미지정 콘서트는 장르 필터에서 제외, 추정 금지).
      //  - '발레'처럼 1차에 없는 값은 넣지 않습니다(공연 탭 아님).
      if (outPrimary.length === 0) {
        var ptypeFallback = concertPrimaryForPerformanceType(event);
        if (ptypeFallback && outPrimary.indexOf(ptypeFallback) === -1) {
          outPrimary.push(ptypeFallback);
        }
      }
      // 2026-11-21 후속: '페스티벌'은 옛 '공연' 태그(콘서트 등)와 겹쳐 저장돼 있어도
      // 페스티벌 대분류 우선입니다(기타 행사에서 빼온 음악 페스티벌이 콘서트에 중복 계상되지 않게).
      if (outPrimary.indexOf("페스티벌") !== -1) {
        outPrimary = outPrimary.filter(function (v) { return v !== "콘서트"; });
      }
      return outPrimary;
    }
    return out;
  }

  // 저장된 공연 장르 값 하나를 새 1차 값으로 정규화합니다(추정 금지).
  //  - id 단위 override(otherType 이동 등)로 공연이 아니게 된 항목은 ""(공연 아님).
  //  - 성능 유형(performanceType=발레)처럼 1차에 없는 값도 ""(공연 1차 아님).
  //  - 옛 합친 태그 "뮤지컬·연극"은 확인된 performanceType 으로만 나눕니다.
  function concertPrimaryForStoredValue(event, storedValue) {
    var t = normalizeGenreName(String(storedValue == null ? "" : storedValue).trim());
    if (t === "") {
      return "";
    }
    var ov = movedOtherTypeFor(event);
    if (ov) {
      return ""; // 기타 행사·방송으로 이동한 항목은 공연 1차에 넣지 않습니다.
    }
    var mapped = CONCERT_TYPE_REMAP[t];
    if (mapped) {
      return mapped.primary;
    }
    // 표에 없는 값: 알려진 콘서트 스타일이면 콘서트, 아니면 근거 없음 → ""(미확인).
    if (CONCERT_STYLES.indexOf(t) !== -1) {
      return "콘서트";
    }
    if (t === "기타·장르 미확인" || t === "unknown") {
      return "콘서트"; // 세부 장르를 모르는 명시 콘서트 → 콘서트 전체에서 찾습니다.
    }
    if (t === "아동·가족") {
      return t; // 2026-12-19: 아동·가족 대분류가 이 값을 읽습니다(빠지면 목록이 0건이 됨).
    }
    return "";
  }

  // 저장된 performanceType(확인된 공연 유형) 하나를 새 1차 값으로 정규화합니다(추정 금지).
  //  - 자료에 명시된 확인 필드이므로, concertTypes 가 비어 있을 때만 보조 근거로 씁니다.
  //  - 뮤지컬/연극/콘서트만 1차에 대응합니다. 발레 등 그 밖의 값은 ""(공연 1차 아님).
  //  - id 단위 override(otherType 이동)로 공연이 아니게 된 항목은 ""(공연 아님).
  function concertPrimaryForPerformanceType(event) {
    if (!event) {
      return "";
    }
    var ov = movedOtherTypeFor(event);
    if (ov) {
      return ""; // 기타 행사·방송으로 이동한 항목은 공연 1차에 넣지 않습니다.
    }
    var ptype = normalizeGenreName(String(event.performanceType == null ? "" : event.performanceType).trim());
    if (ptype === "뮤지컬" || ptype === "연극" || ptype === "콘서트") {
      return ptype;
    }
    return "";
  }

  // 공연의 콘서트 2차 스타일 값 목록(콘서트일 때만). 저장 값을 새 2차 값으로 정규화합니다.
  //  - 1차가 '콘서트'가 아닌 항목은 빈 배열입니다(다른 1차엔 2차 메뉴 없음).
  //  - 2차 값을 알 수 없으면 빈 배열(콘서트 전체에서만 보임, 추정 금지).
  function eventConcertStyles(event) {
    if (!event || !isConcertPrimaryEvent(event)) {
      return [];
    }
    var raw = event.concertTypes;
    if (raw == null || raw === "") {
      return [];
    }
    var list = Array.isArray(raw) ? raw : [raw];
    var out = [];
    list.forEach(function (v) {
      var t = normalizeGenreName(normalizeAxisValue("concertTypes", v));
      var mapped = CONCERT_TYPE_REMAP[t];
      var style = mapped && mapped.style ? mapped.style : CONCERT_STYLES.indexOf(t) !== -1 ? t : "";
      if (mapped && mapped.primary === "뮤지컬" && t === "뮤지컬·연극") {
        // 합친 태그는 2차 스타일이 아닙니다.
        style = "";
      }
      if (style !== "" && out.indexOf(style) === -1) {
        out.push(style);
      }
    });
    return out;
  }

  // 1차 값이 '콘서트'인지 판정합니다(2차 스타일 축을 쓸 수 있는지 판단).
  function isConcertPrimaryEvent(event) {
    if (!event) {
      return false;
    }
    var ov = movedOtherTypeFor(event);
    if (ov) {
      return false;
    }
    return eventAxisValues(event, "concertTypes").indexOf("콘서트") !== -1;
  }

  // 2026-11-20: 공연 종류 축에서 옛 합친 태그 "뮤지컬·연극"을 확인된 performanceType 으로 나눕니다.
  //  - performanceType 이 "뮤지컬"/"연극"으로 확인된 경우에만 그 값을 돌려줍니다.
  //  - 확인되지 않으면 빈 배열을 돌려주고, 호출부가 원래(합친) 값을 그대로 쓰게 합니다(추정 금지).
  function splitCombinedConcertType(event, axisField, normalizedValue) {
    if (axisField !== "concertTypes" || normalizedValue !== "뮤지컬·연극") {
      return [];
    }
    var ptype = event && event.performanceType;
    if (ptype === "뮤지컬" || ptype === "연극") {
      return [ptype];
    }
    return [];
  }

  // 팬미팅 직업 분야 sidecar(event-guide-preview/fan-classifications.js) 읽기.
  // window.GUIDE_FAN_CLASSIFICATIONS.byEventId[id] 가 있으면 그 항목을 돌려줍니다.
  // 없으면 null(자료의 기존 fanFields 를 그대로 씁니다). 값을 새로 만들지 않습니다.
  function fanClassificationFor(eventId) {
    if (!eventId) {
      return null;
    }
    var data =
      typeof window.GUIDE_FAN_CLASSIFICATIONS !== "undefined" && window.GUIDE_FAN_CLASSIFICATIONS
        ? window.GUIDE_FAN_CLASSIFICATIONS
        : null;
    if (!data || !data.byEventId) {
      return null;
    }
    var row = data.byEventId[eventId];
    return row && typeof row === "object" ? row : null;
  }

  // 자료에 남은 영문 "unknown" 같은 표기를 축별 한국어 '미확인' 값으로 바꿉니다.
  // 화면(배지·칩)에 영문 unknown이 그대로 나오지 않게 하는 방어 처리입니다.
  function normalizeAxisValue(axisField, value) {
    var t = String(value == null ? "" : value).trim();
    if (t === "") {
      return "";
    }
    if (t.toLowerCase() === "unknown") {
      if (axisField === "fanFields") {
        return "기타·분야 미확인";
      }
      if (axisField === "broadcastProgram") {
        return "기타 음악 프로그램·특집";
      }
      if (axisField === "participationTypes") {
        return "일반 신청 안내";
      }
      return "기타·장르 미확인";
    }
    return t;
  }

  function normalize(text) {
    return String(text == null ? "" : text).trim().toLowerCase();
  }
  function normalizeQuery(text) {
    return normalize(text);
  }

  function todayKstIso() {
    if (typeof window.guideTodayKstIso === "function") {
      return window.guideTodayKstIso();
    }
    return "";
  }

  function kstDate(value) {
    if (typeof window.guideNormalizeToKstDate === "function") {
      return window.guideNormalizeToKstDate(value);
    }
    return "";
  }

  // 공개된 순수 날짜 함수를 안전하게 감싼 로컬 도우미.
  // (첫 IIFE의 private 함수를 직접 참조하면 ReferenceError가 나므로 window 공개 API만 씁니다.)
  function isIsoDate(value) {
    if (typeof window.guideIsIsoDate === "function") {
      return window.guideIsIsoDate(value);
    }
    return false;
  }

  // 달력상 유효한 (연,월,일)인지 검사합니다(윤일 포함). 연도 미입력이면 year=null.
  // 잘못된 월/일·없는 윤일은 false.
  function isValidCalendarParts(year, month, day) {
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return false;
    }
    if (year === null || year === undefined) {
      // 연도 미입력: 월별 최대 일수(윤년 2/29 포함)까지 허용.
      var maxByMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      return day <= maxByMonth[month - 1];
    }
    var probe = new Date(Date.UTC(year, month - 1, day));
    return (
      probe.getUTCFullYear() === year &&
      probe.getUTCMonth() === month - 1 &&
      probe.getUTCDate() === day
    );
  }

  // 저장된 startDate/endDate 의 '월·일'만 비교합니다.
  function isoMonthDayEquals(isoValue, month, day) {
    if (!isIsoDate(isoValue)) {
      return false;
    }
    var parts = isoValue.split("-");
    return Number(parts[1]) === month && Number(parts[2]) === day;
  }

  // 저장된 startDate/endDate 가 (연,월,일)과 정확히 같은지 비교합니다(연도 포함).
  function isoFullDateEquals(isoValue, year, month, day) {
    if (!isIsoDate(isoValue)) {
      return false;
    }
    var parts = isoValue.split("-");
    return Number(parts[0]) === year && Number(parts[1]) === month && Number(parts[2]) === day;
  }

  // 검색어가 날짜 형식인지 해석합니다.
  // 형식: YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD / YYYY년M월D일(공백 허용) / M/D / MM/DD / M월D일(공백 허용).
  // 반환: { kind:"date", year, month, day } | { kind:"date-invalid" } | { kind:"text" }.
  // kind:"date" 는 달력상 유효한 날짜만이고, kind:"date-invalid" 는 날짜 형식이지만 잘못된 값입니다.
  function parseDateQuery(query) {
    var q = String(query == null ? "" : query).trim();
    if (q === "") {
      return { kind: "text" };
    }
    // 연도 포함: 숫자 구분자(- . /) 또는 한국어 '년/월/일'.
    var ySep = q.match(/^(\d{4})([-./])(\d{1,2})\2(\d{1,2})$/);
    if (ySep) {
      var y = Number(ySep[1]);
      var m = Number(ySep[3]);
      var d = Number(ySep[4]);
      return isValidCalendarParts(y, m, d)
        ? { kind: "date", year: y, month: m, day: d }
        : { kind: "date-invalid" };
    }
    var yKor = q.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일$/);
    if (yKor) {
      var ky = Number(yKor[1]);
      var km = Number(yKor[2]);
      var kd = Number(yKor[3]);
      return isValidCalendarParts(ky, km, kd)
        ? { kind: "date", year: ky, month: km, day: kd }
        : { kind: "date-invalid" };
    }
    // 연도 미입력: M/D 또는 MM/DD.
    var md = q.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (md) {
      var m2 = Number(md[1]);
      var d2 = Number(md[2]);
      return isValidCalendarParts(null, m2, d2)
        ? { kind: "date", year: null, month: m2, day: d2 }
        : { kind: "date-invalid" };
    }
    // 연도 미입력: M월D일(공백 허용).
    var mdKor = q.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일$/);
    if (mdKor) {
      var m3 = Number(mdKor[1]);
      var d3 = Number(mdKor[2]);
      return isValidCalendarParts(null, m3, d3)
        ? { kind: "date", year: null, month: m3, day: d3 }
        : { kind: "date-invalid" };
    }
    return { kind: "text" };
  }

  // 날짜 형식 검색어(연도 포함/미포함)와 행사의 시작·종료일을 비교합니다.
  function eventMatchesDateQuery(event, parsed) {
    var startIso = kstDate(event.startDate);
    var endIso = kstDate(event.endDate);
    if (parsed.year === null) {
      return (
        isoMonthDayEquals(startIso, parsed.month, parsed.day) ||
        isoMonthDayEquals(endIso, parsed.month, parsed.day)
      );
    }
    return (
      isoFullDateEquals(startIso, parsed.year, parsed.month, parsed.day) ||
      isoFullDateEquals(endIso, parsed.year, parsed.month, parsed.day)
    );
  }

  // 행사 검색 판정(순수 함수). 목록·실제 회차 건수·행사 추천이 공유합니다.
  // - 날짜 형식 검색어: 저장된 startDate/endDate 와만 비교(기간 중간 날짜·회차 추정 없음).
  // - 일반 문자열: 빈칸으로 나눈 모든 낱말이 검색용 글자에 있어야 합니다(순서 무관).
  //   낱말 중 날짜 모양('12/25')은 그 낱말만 날짜로 비교하고, 달력에 없는 날짜면 결과 없음.
  // query 는 normalizeQuery 를 거친 값(소문자·trim)이어야 합니다.
  function eventMatchesQuery(event, query) {
    if (!event) {
      return false;
    }
    var q = query == null ? "" : String(query);
    if (q === "") {
      return true;
    }
    var parsed = parseDateQuery(q);
    if (parsed.kind === "date-invalid") {
      // 날짜 형식이지만 달력상 잘못된 값이면 결과 없음(일반 문자열로 되돌리지 않음).
      return false;
    }
    if (parsed.kind === "date") {
      return eventMatchesDateQuery(event, parsed);
    }
    var tokens = q.split(/\s+/).filter(function (token) {
      return token !== "";
    });
    if (tokens.length === 0) {
      return true;
    }
    var haystack = eventSearchHaystack(event);
    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      var tokenDate = parseDateQuery(token);
      if (tokenDate.kind === "date-invalid") {
        return false;
      }
      if (tokenDate.kind === "date") {
        if (!eventMatchesDateQuery(event, tokenDate)) {
          return false;
        }
      } else if (haystack.indexOf(token) === -1) {
        return false;
      }
    }
    return true;
  }

  // 검색용 글자에 안전하게 넣을 수 있는 값만 펼칩니다(배열·null·객체 방어).
  function appendSearchText(parts, value) {
    if (value === undefined || value === null) {
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(function (item) {
        appendSearchText(parts, item);
      });
      return;
    }
    if (typeof value === "object") {
      return;
    }
    var text = String(value);
    if (text !== "") {
      parts.push(text);
    }
  }

  // 전체 자료(지역 근거 포함)가 준비되기 전에는 검색용 글자를 굳혀 두지 않습니다.
  function eventSearchCacheReady() {
    if (typeof ALL_EVENTS_FULL === "undefined" || !Array.isArray(ALL_EVENTS_FULL)) {
      return false;
    }
    if (typeof window === "undefined" || !window) {
      return false;
    }
    if (typeof window.GUIDE_EVENT_OFFICIAL_DETAILS === "undefined") {
      return false;
    }
    if (typeof window.GUIDE_EVENT_DETAILS === "undefined") {
      return false;
    }
    return true;
  }

  // 행사 하나의 검색용 문자열(소문자·trim)을 처음 한 번만 만들어 붙여 둡니다.
  function eventSearchHaystack(event) {
    var cacheReady = eventSearchCacheReady();
    if (cacheReady && event.__guideSearchHaystack !== undefined) {
      return event.__guideSearchHaystack;
    }
    var parts = [];
    [
      event.artist,
      event.title,
      event.category,
      event.placeText,
      event.dateText,
      event.startDate,
      event.endDate,
      event.region,
      event.performanceType,
      event.concertTypes
    ].forEach(function (value) {
      appendSearchText(parts, value);
    });
    // 2026-12-24: 찾은 지역 이름(unknown 제외)과 표기 원문도 검색에 포함합니다.
    try {
      if (typeof eventRegionInfo === "function") {
        var regionInfo = eventRegionInfo(event);
        if (regionInfo && regionInfo.key && regionInfo.key !== "unknown") {
          appendSearchText(parts, regionInfo.key);
          if (regionInfo.text && regionInfo.text !== regionInfo.key) {
            appendSearchText(parts, regionInfo.text);
          }
        }
      }
    } catch (err) {
      // 지역 정보를 못 읽어도 기존 필드 검색은 그대로 동작합니다.
    }
    var hay = normalizeQuery(parts.join(" "));
    if (!cacheReady) {
      return hay;
    }
    try {
      Object.defineProperty(event, "__guideSearchHaystack", {
        value: hay,
        enumerable: false,
        configurable: true,
        writable: true
      });
    } catch (e) {
      event.__guideSearchHaystack = hay;
    }
    return hay;
  }

  // 한국 시각 'YYYY-MM-DD HH:MM:SS' (원본 시분초 보존). 없으면 빈 문자열.
  function kstDateTime(value) {
    if (typeof window.guideKstDateTime === "function") {
      return window.guideKstDateTime(value);
    }
    return "";
  }

  // 기간·상시 운영·예매일은 유지하고 날짜가 분명한 회차만 걸러 냅니다.
  // 일시 문자열과 시간표에 같은 회차가 들어 있으므로 화면용 사본에서 함께 처리합니다.
  function withoutPastRounds(event, today) {
    if (!today || !Array.isArray(event.schedule)) return event;
    var dateText = event.dateText || "";
    var schedule = event.schedule.filter(function (row) {
      if (!row || !/회차/.test(row.label) || /예매|신청|접수|발표/.test(row.label)) return true;
      var value = String(row.value || "").trim();
      var formatted = formatKoreanDateTextFull(value, event.startDate);
      if (/\d\s*[~–]\s*\d{1,2}(?:일|월|\s|$)/.test(formatted)) return true;
      var dates = formatted.match(/\d{4}[.-]\d{2}[.-]\d{2}/g);
      if (!dates || !dates.every(function (date) {
        var iso = kstDate(date.replace(/\./g, "-"));
        return iso && iso < today;
      })) return true;
      // 기간 뒤에 붙은 동일 회차만 지웁니다. 불확실한 문구는 그대로 둡니다.
      dateText = dateText.replace(value, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim();
      return false;
    });
    return schedule.length === event.schedule.length ? event :
      Object.assign({}, event, { schedule: schedule, dateText: dateText });
  }

  // 기존 EVENTS와 GUIDE_UPDATES.events를 id 기준으로 합쳐 중복을 제거합니다.
  function mergeEvents() {
    var today = todayKstIso();
    var merged = [];
    var seen = {};
    function add(list) {
      (list || []).forEach(function (event) {
        if (event && event.id && !seen[event.id]) {
          seen[event.id] = true;
          merged.push(withoutPastRounds(event, today));
        }
      });
    }
    add(EVENTS);
    if (typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES) {
      add(window.GUIDE_UPDATES.events);
    }
    return merged;
  }

  // 2026-12-20: 같은 방송(broadcaster + program)의 방청·녹화 회차는 화면에 하나만 남깁니다.
  // 자료는 지우지 않고, 전체 목록(ALL_EVENTS_FULL)은 찜·가는 날·상세 주소용으로 따로 보관합니다.
  function broadcastRoundGroupKey(event) {
    if (!event) {
      return "";
    }
    var broadcaster = normalize(event.broadcaster).replace(/\s+/g, " ");
    var program = normalize(event.program).replace(/\s+/g, " ");
    if (!broadcaster || !program) {
      return "";
    }
    return broadcaster + "|" + program;
  }

  function broadcastRoundSortDate(event) {
    return kstDate(event && event.startDate) || kstDate(event && event.endDate) || "9999-99-99";
  }

  function selectBroadcastRounds(fullList, nowInput) {
    var now = nowInput instanceof Date ? nowInput : nowInput ? new Date(nowInput) : new Date();
    if (isNaN(now.getTime())) {
      now = new Date();
    }
    var today =
      typeof window.guideKstIsoFromInstant === "function"
        ? window.guideKstIsoFromInstant(now)
        : todayKstIso();
    var groups = {};
    var order = [];
    (fullList || []).forEach(function (event, index) {
      var key = broadcastRoundGroupKey(event);
      if (!key) {
        return;
      }
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push({ event: event, index: index, date: broadcastRoundSortDate(event) });
    });
    var drop = {};
    order.forEach(function (key) {
      var all = groups[key];
      var remaining = all.filter(function (item) {
        return !item.date || item.date === "9999-99-99" || !today || item.date >= today;
      });
      if (!remaining.length) {
        // 지나지 않은 회차가 없으면 화면 목록에는 아무 회차도 남기지 않습니다(전체 보관 목록에는 그대로).
        all.forEach(function (item) {
          drop[item.index] = true;
        });
        return;
      }
      var open = remaining.filter(function (item) {
        if (typeof window.guideEventApplicationInfo !== "function") {
          return false;
        }
        var info = window.guideEventApplicationInfo(item.event, now);
        return !!(info && !info.ended);
      });
      var pool = open.length ? open : remaining;
      pool.sort(function (a, b) {
        if (a.date !== b.date) {
          return a.date < b.date ? -1 : 1;
        }
        return a.index - b.index;
      });
      var chosen = pool[0];
      all.forEach(function (item) {
        if (item.index !== chosen.index) {
          drop[item.index] = true;
        }
      });
    });
    return (fullList || []).filter(function (event, index) {
      return !drop[index];
    });
  }

  var ALL_EVENTS_FULL = mergeEvents();
  var ALL_EVENTS = selectBroadcastRounds(ALL_EVENTS_FULL, new Date());
  if (typeof window !== "undefined") {
    window.guideAllEventsFull = ALL_EVENTS_FULL;
    window.guideAllEvents = ALL_EVENTS;
  }

  function buildTextElement(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    el.textContent = text; // 사용자 입력·자료를 textContent로만 넣습니다(innerHTML 금지).
    return el;
  }

  // 장식 아이콘 이미지(로컬 SVG): alt 빈값 + aria-hidden으로 접근성 트리에서 제외합니다.
  // DOM id를 만들지 않아 중복 id가 생기지 않습니다.
  function buildIconImage(className, file) {
    var img = document.createElement("img");
    img.className = className;
    img.src = "assets/img/" + file;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.width = 32;
    img.height = 32;
    img.decoding = "async";
    return img;
  }

  // ---- 색이 있는 벡터 아이콘(인라인 SVG data URI) ----
  // 고정/신뢰 글리프를 외부 서비스 없이 선명한 벡터로 그립니다. 배경·타일·테두리·그림자 없이
  // 아이콘 도형만 그려, CSS에서도 필터를 걸지 않습니다. (요구: 전체 아이콘 컬러·선명)
  // key는 기존 글리프(이모지) 문자이며, 매핑이 없으면 기존 텍스트 글리프를 그대로 씁니다.
  // 색은 주제에 맞는 선명한 멀티컬러로 칠합니다(골드 단색 금지).
  // 각 도형은 자체 색을 가지므로 CSS 배경/필터 없이도 컬러로 보입니다.
  var ICON_SVG = {
    // 대분류
    "🎭": { body: '<path d="M12 6c-4.2 0-8 1.1-8 2.6v6.8C4 19 9.6 22 12 22s8-3 8-6.6V8.6C20 7.1 16.2 6 12 6z" fill="#FFCC33"/><path d="M6 20V12c0-2.2 3.5-3.6 6-3.6s6 1.4 6 3.6v8c0 2.4-4.4 4.6-6 4.6s-6-2.2-6-4.6z" fill="#FF5DA2"/><circle cx="9" cy="13" r="1.5" fill="#2B1B33"/><circle cx="15" cy="13" r="1.5" fill="#2B1B33"/><path d="M9 17c1.6 1.4 4.4 1.4 6 0" stroke="#2B1B33" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M4 8c2.6-1.2 5.4-1.8 8-1.8s5.4.6 8 1.8" stroke="#00C2B2" stroke-width="1.2" fill="none"/><circle cx="12" cy="3" r="1.4" fill="#7B5CFF"/><path d="M12 4.4v1.6" stroke="#7B5CFF" stroke-width="1.2"/><path d="M4 8v-1.6a1.6 1.6 0 0 1 1.6-1.6H7" stroke="#00C2B2" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M20 8v-1.6A1.6 1.6 0 0 0 18.4 4.8H17" stroke="#00C2B2" stroke-width="1.2" fill="none" stroke-linecap="round"/>', view: "0 0 24 24" },
    "💖": { body: '<path d="M12 21s-7.5-4.7-9.6-9.2C.9 8.7 2.4 5 6 5c2.1 0 3.6 1.2 4.5 2.6h3C14.4 6.2 15.9 5 18 5c3.6 0 5.1 3.7 3.6 6.8C19.5 16.3 12 21 12 21z" fill="#FF3D74"/><path d="M12 19.4S6.2 15.6 4.6 11.8C3.6 9.4 4.6 7 7.1 7c1.6 0 2.8 1 3.5 2.1h2.8C14.1 8 15.3 7 16.9 7c2.5 0 3.5 2.4 2.5 4.8C17.8 15.6 12 19.4 12 19.4z" fill="#FF8FB8"/><path d="M9 9.2c-1.4.9-3 2.4-3.3 4.3" stroke="#FFFFFF" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".75"/>', view: "0 0 24 24" },
    "🎤": { body: '<rect x="9.2" y="2.4" width="5.6" height="10.4" rx="2.8" fill="#EC4899"/><rect x="9.6" y="3.4" width="4.8" height="8.4" rx="2.4" fill="none" stroke="#FBCFE8" stroke-width="0.9"/><path d="M6.4 11.2a5.6 5.6 0 0 0 11.2 0" stroke="#22D3EE" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12 16.8v3.2" stroke="#8B5CF6" stroke-width="1.6" stroke-linecap="round"/><path d="M8.6 21.2h6.8" stroke="#8B5CF6" stroke-width="1.6" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🎬": { body: '<rect x="2.6" y="6" width="18.8" height="12" rx="2" fill="#7B5CFF" stroke="#4C1D95" stroke-width="1.2"/><rect x="2.6" y="6" width="18.8" height="3.6" fill="#22D3EE"/><path d="M4 6l2.4-2.6 2 2.6M8.6 6l2.4-2.6 2 2.6M13.2 6l2.4-2.6 2 2.6" stroke="#ECFEFF" stroke-width="1.2" fill="none"/><path d="M10.6 12.4l3.4 2-3.4 2z" fill="#FFD60A"/>', view: "0 0 24 24" },
    "📊": { body: '<rect x="3" y="3" width="18" height="18" rx="2.4" fill="#0F172A" stroke="#22D3EE" stroke-width="1.2"/><rect x="6" y="13" width="2.6" height="5.4" rx=".6" fill="#22D3EE"/><rect x="10.7" y="9" width="2.6" height="9.4" rx=".6" fill="#7B5CFF"/><rect x="15.4" y="11" width="2.6" height="7.4" rx=".6" fill="#FF3D74"/><path d="M6 8.4l3.4-2.2 3 1.6 4-2.6" stroke="#FFD60A" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', view: "0 0 24 24" },
    "✳": { body: '<g stroke="#22D3EE" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M3.5 7.5l17 9M3.5 16.5l17-9"/></g><circle cx="12" cy="12" r="2.4" fill="#FF3D74"/>', view: "0 0 24 24" },
    // 장르/분류 공용
    "✨": { body: '<path d="M12 2l2.2 6.2L20.5 10l-5.2 3.2L16.6 20 12 16.4 7.4 20l1.3-6.8L3.5 10l6.3-1.8z" fill="#FFD60A"/><path d="M18.5 3.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#22D3EE"/>', view: "0 0 24 24" },
    "🎧": { body: '<path d="M4 14v-2a8 8 0 0 1 16 0v2" stroke="#22D3EE" stroke-width="1.8" fill="none" stroke-linecap="round"/><rect x="2.6" y="13" width="4.4" height="7" rx="1.6" fill="#7B5CFF"/><rect x="17" y="13" width="4.4" height="7" rx="1.6" fill="#7B5CFF"/><rect x="3.4" y="14.2" width="2.8" height="4.6" rx="1" fill="#22D3EE"/><rect x="17.8" y="14.2" width="2.8" height="4.6" rx="1" fill="#22D3EE"/>', view: "0 0 24 24" },
    "🎹": { body: '<rect x="2.6" y="6" width="18.8" height="11" rx="1.6" fill="#F8FAFC" stroke="#7B5CFF" stroke-width="1.2"/><path d="M6 6v6.4M9 6v6.4M12 6v6.4M15 6v6.4M18 6v6.4" stroke="#94A3B8" stroke-width="1"/><rect x="5" y="6" width="2.6" height="4" fill="#1E1B4B"/><rect x="8.6" y="6" width="2.6" height="4" fill="#1E1B4B"/><rect x="13.4" y="6" width="2.6" height="4" fill="#1E1B4B"/><rect x="17" y="6" width="2.6" height="4" fill="#1E1B4B"/><rect x="2.6" y="14.4" width="18.8" height="2.6" fill="#8B5CF6"/>', view: "0 0 24 24" },
    "📻": { body: '<rect x="2.6" y="8" width="18.8" height="11" rx="2" fill="#1E3A8A" stroke="#22D3EE" stroke-width="1.2"/><circle cx="8" cy="13.5" r="3.1" fill="#22D3EE"/><circle cx="8" cy="13.5" r="1.4" fill="#1E3A8A"/><path d="M13 10.4h6M13 12.6h6M13 14.8h4" stroke="#A5F3FC" stroke-width="1.1" stroke-linecap="round"/><path d="M6 8l9-4.4" stroke="#F59E0B" stroke-width="1.4" stroke-linecap="round"/><circle cx="15" cy="3.4" r="1.1" fill="#F59E0B"/>', view: "0 0 24 24" },
    "🎙": { body: '<rect x="8.6" y="7.4" width="6.8" height="9.6" rx="1.4" fill="#EC4899"/><path d="M8.6 10.4h6.8M8.6 13.4h6.8" stroke="#FBCFE8" stroke-width="1"/><path d="M5.4 11a6.6 6.6 0 0 0 13.2 0" stroke="#22D3EE" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M12 17.6v2.4M9 21h6" stroke="#8B5CF6" stroke-width="1.5" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🎚": { body: '<rect x="3" y="4" width="3.2" height="16" rx="1" fill="#0F172A" stroke="#22D3EE" stroke-width="1"/><rect x="10.4" y="4" width="3.2" height="16" rx="1" fill="#0F172A" stroke="#EC4899" stroke-width="1"/><rect x="17.8" y="4" width="3.2" height="16" rx="1" fill="#0F172A" stroke="#F59E0B" stroke-width="1"/><rect x="2.6" y="7" width="4" height="2.6" rx="1" fill="#22D3EE"/><rect x="10" y="13" width="4" height="2.6" rx="1" fill="#EC4899"/><rect x="17.4" y="9.4" width="4" height="2.6" rx="1" fill="#F59E0B"/>', view: "0 0 24 24" },
    "🎸": { body: '<path d="M14.5 3.2l6.3 6.3" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/><path d="M17.6 6.3l-7.2 7.2" stroke="#FCD34D" stroke-width="1.6"/><ellipse cx="8" cy="16" rx="5.4" ry="4.6" fill="#F97316"/><ellipse cx="8" cy="16" rx="2.6" ry="2.2" fill="#7C2D12"/><circle cx="13.6" cy="8.6" r="1.2" fill="#22D3EE"/><circle cx="15.6" cy="6.6" r="1.2" fill="#22D3EE"/>', view: "0 0 24 24" },
    "🎻": { body: '<path d="M9.4 3.4c-2.4 1-3.8 3.6-3.2 6.2.5 2.2 2.2 3.6 2.2 6 0 2.4-1.6 3.8-1.6 3.8l1.6 1.2s1.8-1.6 2.4-4c.4-1.8-.6-3.2-1-4.6 1.6 1 3.8 1.2 5.4 0 2-1.4 2.6-4.2 1.4-6.4-1.2-2.2-4.2-3-6.8-2z" fill="#B45309"/><path d="M14.6 6.2l6 6" stroke="#F59E0B" stroke-width="1.8" stroke-linecap="round"/><path d="M9 8.6c-1.2.6-2 1.8-1.8 3.2" stroke="#7C2D12" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M11.4 7.8c1 .2 1.8 1 2 2" stroke="#7C2D12" stroke-width="1" fill="none" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🎪": { body: '<path d="M12 3l9 8H3z" fill="#FF3D74"/><path d="M12 3l4.5 8h-9z" fill="#FFD60A" opacity=".9"/><path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" fill="none" stroke="#22D3EE" stroke-width="1.4"/><path d="M12 3v-1M9 11v9M15 11v9M12 11v10" stroke="#7B5CFF" stroke-width="1" opacity=".8"/><path d="M12 21l1.6-3.4h-3.2z" fill="#22D3EE"/>', view: "0 0 24 24" },
    "❔": { body: '<circle cx="12" cy="12" r="9" fill="#1E293B" stroke="#F59E0B" stroke-width="1.4"/><path d="M9.4 9.4c0-1.6 1.4-2.6 2.8-2.6 1.6 0 2.8 1 2.8 2.4 0 2-2.6 2.2-2.6 4" stroke="#FFD60A" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="12.4" cy="16.6" r="1.2" fill="#22D3EE"/>', view: "0 0 24 24" },
    "📺": { body: '<rect x="2.6" y="6" width="18.8" height="12.4" rx="2" fill="#111827" stroke="#22D3EE" stroke-width="1.2"/><rect x="4.4" y="7.8" width="15.2" height="8.8" rx="1.2" fill="#1E3A8A"/><path d="M10.4 9.6l4.4 2.6-4.4 2.6z" fill="#FFD60A"/><path d="M8 18.4l1.4-2M16 18.4l-1.4-2" stroke="#7B5CFF" stroke-width="1.2" stroke-linecap="round"/>', view: "0 0 24 24" },
    "📹": { body: '<rect x="2.6" y="7" width="12.8" height="10" rx="2" fill="#312E81" stroke="#22D3EE" stroke-width="1.2"/><path d="M15.4 10.6l5-2.8v8.4l-5-2.8z" fill="#EC4899"/><circle cx="9" cy="12" r="2.4" fill="#22D3EE"/><circle cx="9" cy="12" r="1" fill="#312E81"/><circle cx="13.6" cy="9.6" r=".8" fill="#FFD60A"/>', view: "0 0 24 24" },
    "🏅": { body: '<path d="M8 2.6l2 5h-4z" fill="#22D3EE"/><path d="M16 2.6l-2 5h4z" fill="#7B5CFF"/><circle cx="12" cy="14.4" r="6" fill="#F59E0B"/><circle cx="12" cy="14.4" r="4.2" fill="#FFD60A"/><path d="M12 11.4l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#7C2D12"/>', view: "0 0 24 24" },
    "🏦": { body: '<path d="M12 3l9 5v1.6H3V8z" fill="#22D3EE"/><rect x="4.4" y="10" width="15.2" height="9" rx="1" fill="#0F172A" stroke="#7B5CFF" stroke-width="1.2"/><path d="M7.4 10.8v7M10.6 10.8v7M13.8 10.8v7M17 10.8v7" stroke="#A5F3FC" stroke-width="1.2"/><rect x="2.6" y="19" width="18.8" height="2.2" rx="1" fill="#7B5CFF"/>', view: "0 0 24 24" },
    "🎼": { body: '<circle cx="7.6" cy="17.2" r="2.8" fill="#EC4899"/><circle cx="17" cy="15" r="2.8" fill="#22D3EE"/><path d="M10.4 17.2V6.2l9.4-2v10.8" stroke="#8B5CF6" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M10.4 9.4l9.4-2" stroke="#F59E0B" stroke-width="1.6"/>', view: "0 0 24 24" },
    "🌈": { body: '<path d="M3 18a9 9 0 0 1 18 0" stroke="#FF3D74" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M6 18a6 6 0 0 1 12 0" stroke="#FFD60A" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M9 18a3 3 0 0 1 6 0" stroke="#22D3EE" stroke-width="2.6" fill="none" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🏆": { body: '<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#F59E0B"/><path d="M7 4.4H4.4V7a3.4 3.4 0 0 0 3 3.4M17 4.4h2.6V7a3.4 3.4 0 0 1-3 3.4" stroke="#FFD60A" stroke-width="1.4" fill="none"/><path d="M12 13v3" stroke="#F59E0B" stroke-width="1.8"/><path d="M8 21h8l-1-3.4H9z" fill="#7B5CFF"/><path d="M9.6 6.4h4.8" stroke="#7C2D12" stroke-width="1"/>', view: "0 0 24 24" },
    "⭐": { body: '<path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z" fill="#FFD60A"/><path d="M12 6l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#F59E0B"/>', view: "0 0 24 24" },
    "🌐": { body: '<circle cx="12" cy="12" r="9" fill="#0EA5E9" opacity=".25"/><circle cx="12" cy="12" r="9" fill="none" stroke="#0EA5E9" stroke-width="1.6"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18" stroke="#22D3EE" stroke-width="1.3" fill="none"/>', view: "0 0 24 24" },
    "🎶": { body: '<circle cx="7" cy="17.4" r="2.6" fill="#EC4899"/><circle cx="17.4" cy="15.4" r="2.6" fill="#22D3EE"/><path d="M9.6 17.4V7l10.4-2.4v10.8" stroke="#8B5CF6" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M9.6 10l10.4-2.4" stroke="#F59E0B" stroke-width="1.6"/>', view: "0 0 24 24" },
    "✍": { body: '<path d="M3 21l1.2-4.2L16 5l3 3L7.2 19.8z" fill="#FCD34D" stroke="#F59E0B" stroke-width="1.2"/><path d="M14.4 6.6l3 3" stroke="#B45309" stroke-width="1.2"/><path d="M3 21l4.2-1.2" stroke="#F59E0B" stroke-width="1.4"/>', view: "0 0 24 24" },
    "🎟": { body: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4z" fill="#22D3EE"/><path d="M14 6.4v11.2" stroke="#0E7490" stroke-width="1.2" stroke-dasharray="2 2"/><circle cx="8" cy="11" r="1.4" fill="#FF3D74"/><path d="M6 14.4h4" stroke="#ECFEFF" stroke-width="1.2" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🔴": { body: '<circle cx="12" cy="12" r="8" fill="#EF4444"/><circle cx="12" cy="12" r="8" fill="none" stroke="#FCA5A5" stroke-width="1.4"/><circle cx="9.4" cy="9.4" r="2.4" fill="#FCA5A5" opacity=".8"/>', view: "0 0 24 24" },
    "📋": { body: '<rect x="5" y="4.2" width="14" height="16.4" rx="2" fill="#F8FAFC" stroke="#0EA5E9" stroke-width="1.3"/><rect x="8.4" y="2.8" width="7.2" height="3.4" rx="1.2" fill="#0EA5E9"/><path d="M8.4 10.4h7.2M8.4 13.4h7.2M8.4 16.4h4.4" stroke="#64748B" stroke-width="1.3" stroke-linecap="round"/>', view: "0 0 24 24" },
    // 기업 분야
    "💻": { body: '<rect x="3.4" y="5" width="17.2" height="11" rx="1.6" fill="#0F172A" stroke="#22D3EE" stroke-width="1.3"/><rect x="5" y="6.6" width="14" height="7.8" rx="1" fill="#1E3A8A"/><path d="M8.6 9.4h6.8M8.6 11.6h4.4" stroke="#A5F3FC" stroke-width="1.2" stroke-linecap="round"/><path d="M2 18.4h20l-1.6 2.2H3.6z" fill="#7B5CFF"/>', view: "0 0 24 24" },
    "⚡": { body: '<path d="M13.4 2L5 13.4h5.4L9 22l9-12h-5.6z" fill="#FFD60A" stroke="#F59E0B" stroke-width="1.1" stroke-linejoin="round"/>', view: "0 0 24 24" },
    "🔌": { body: '<path d="M9 2.6v5M15 2.6v5" stroke="#EC4899" stroke-width="2" stroke-linecap="round"/><path d="M6.6 7.6h10.8v2.2a5.4 5.4 0 0 1-10.8 0z" fill="#F59E0B"/><path d="M12 15.2v2.6a3 3 0 0 0 3 3h1.4" stroke="#22D3EE" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="18.4" cy="20.8" r="1.4" fill="#22D3EE"/>', view: "0 0 24 24" },
    "🧬": { body: '<path d="M7 3c0 5 10 5 10 10S7 20 7 21" stroke="#22D3EE" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M17 3c0 5-10 5-10 10s10 5 10 8" stroke="#EC4899" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M8.6 7h6.8M7.6 9.6h8.8M7.6 14.4h8.8M8.6 17h6.8" stroke="#7B5CFF" stroke-width="1.4" stroke-linecap="round"/>', view: "0 0 24 24" },
    "💊": { body: '<rect x="3.4" y="8.4" width="17.2" height="7.2" rx="3.6" transform="rotate(-45 12 12)" fill="#F8FAFC" stroke="#0EA5E9" stroke-width="1.3"/><path d="M9 9l6 6" stroke="#0EA5E9" stroke-width="1.3"/><rect x="3.4" y="8.4" width="8.6" height="7.2" rx="3.6" transform="rotate(-45 12 12)" fill="#EF4444" opacity=".85"/>', view: "0 0 24 24" },
    "⚛": { body: '<circle cx="12" cy="12" r="2" fill="#EC4899"/><ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#22D3EE" stroke-width="1.3"/><ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#7B5CFF" stroke-width="1.3" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" fill="none" stroke="#F59E0B" stroke-width="1.3" transform="rotate(120 12 12)"/>', view: "0 0 24 24" },
    "🏗": { body: '<path d="M3 21h18" stroke="#F59E0B" stroke-width="1.6"/><path d="M4.4 21V6.6h3.2V21M16.4 21V9h3.2v12" stroke="#0EA5E9" stroke-width="1.6" fill="none"/><path d="M4.4 6.6h15.2M12 6.6V3M4.4 15h15.2" stroke="#FFD60A" stroke-width="1.4"/><path d="M8.6 21v-4h6.8v4" stroke="#7B5CFF" stroke-width="1.2" fill="none"/>', view: "0 0 24 24" },
    "🚢": { body: '<path d="M3 13l9-3 9 3-2 6H5z" fill="#0EA5E9"/><path d="M12 4v6M12 10l6 2.2M12 10L6 12.2" stroke="#F8FAFC" stroke-width="1.4" stroke-linecap="round"/><path d="M4 19h16" stroke="#22D3EE" stroke-width="1.4"/><path d="M8 10V6.6h8V10" fill="#FFD60A" opacity=".85"/>', view: "0 0 24 24" },
    "🤖": { body: '<rect x="4.4" y="7" width="15.2" height="11" rx="2.4" fill="#1E293B" stroke="#22D3EE" stroke-width="1.3"/><circle cx="9" cy="12" r="1.7" fill="#22D3EE"/><circle cx="15" cy="12" r="1.7" fill="#22D3EE"/><path d="M9.4 15.2h5.2" stroke="#EC4899" stroke-width="1.2" stroke-linecap="round"/><path d="M12 7V4.4" stroke="#7B5CFF" stroke-width="1.4"/><circle cx="12" cy="3.4" r="1.4" fill="#FFD60A"/><path d="M2.6 11v3M21.4 11v3" stroke="#7B5CFF" stroke-width="1.4" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🔋": { body: '<rect x="2.6" y="7.4" width="17" height="9.2" rx="2" fill="none" stroke="#22C55E" stroke-width="1.4"/><rect x="4.4" y="9.2" width="9.4" height="5.6" rx="1" fill="#4ADE80"/><path d="M21.4 10.4v3.2" stroke="#22C55E" stroke-width="2" stroke-linecap="round"/><path d="M8.4 10.6l-2 2.6h2.4l-1.4 2.4 3.6-3h-2.2z" fill="#166534"/>', view: "0 0 24 24" },
    "🌱": { body: '<path d="M12 21V11" stroke="#16A34A" stroke-width="1.6" stroke-linecap="round"/><path d="M12 12c0-4-3-6.4-7-6.4 0 4 3 6.4 7 6.4z" fill="#22C55E"/><path d="M12 13c0-3.4 2.6-5.6 6-5.6 0 3.4-2.6 5.6-6 5.6z" fill="#86EFAC"/>', view: "0 0 24 24" },
    // 유틸리티/섹션(있으면 벡터로)
    "🔔": { body: '<path d="M6 18v-5a6 6 0 0 1 12 0v5z" fill="#FFD60A"/><path d="M4.6 18h14.8" stroke="#F59E0B" stroke-width="1.6" stroke-linecap="round"/><path d="M10 20.4a2 2 0 0 0 4 0" stroke="#F59E0B" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M12 4.4v-2M6.6 6.4L5 4.8M17.4 6.4L19 4.8" stroke="#EC4899" stroke-width="1.2" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🔄": { body: '<path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.4" stroke="#22D3EE" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M20 4.4v4h-4" stroke="#22D3EE" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.6" stroke="#7B5CFF" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M4 19.6v-4h4" stroke="#7B5CFF" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', view: "0 0 24 24" },
    "ℹ": { body: '<circle cx="12" cy="12" r="9" fill="#0EA5E9" opacity=".22"/><circle cx="12" cy="12" r="9" fill="none" stroke="#0EA5E9" stroke-width="1.6"/><path d="M12 11v6" stroke="#0369A1" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.2" fill="#0369A1"/>', view: "0 0 24 24" },
    "ℹ️": { body: '<circle cx="12" cy="12" r="9" fill="#0EA5E9" opacity=".22"/><circle cx="12" cy="12" r="9" fill="none" stroke="#0EA5E9" stroke-width="1.6"/><path d="M12 11v6" stroke="#0369A1" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.2" fill="#0369A1"/>', view: "0 0 24 24" },
    "🔎": { body: '<circle cx="10.4" cy="10.4" r="6.4" fill="#22D3EE" opacity=".28"/><circle cx="10.4" cy="10.4" r="6.4" fill="none" stroke="#7B5CFF" stroke-width="2"/><path d="M15.2 15.2l5 5" stroke="#EC4899" stroke-width="2.4" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🎫": { body: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4z" fill="#FF3D74"/><path d="M14 6.4v11.2" stroke="#7F1D1D" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M6.4 10h4M6.4 13.4h4" stroke="#FFE4E6" stroke-width="1.3" stroke-linecap="round"/>', view: "0 0 24 24" },
    "🕒": { body: '<circle cx="12" cy="12" r="9" fill="#0F172A" stroke="#22D3EE" stroke-width="1.6"/><path d="M12 7v5l3.4 2" stroke="#FFD60A" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', view: "0 0 24 24" },
    "✉": { body: '<rect x="3" y="6" width="18" height="12" rx="2" fill="#7B5CFF" stroke="#4C1D95" stroke-width="1.3"/><path d="M3.6 7.2L12 13l8.4-5.8" stroke="#FFD60A" stroke-width="1.5" fill="none" stroke-linejoin="round"/>', view: "0 0 24 24" }
  };

  // 글리프(이모지) → 인라인 SVG data URI. 매핑이 없으면 null을 돌려줍니다.
  function svgIconDataUri(glyph) {
    if (!glyph || !ICON_SVG[glyph]) {
      return null;
    }
    var spec = ICON_SVG[glyph];
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + spec.view + '" width="32" height="32">' +
      spec.body +
      "</svg>";
    // 특수문자(#, 따옴표 등)를 안전하게 인코딩해 data URI로 넣습니다(외부 요청 없음).
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  // 장식 아이콘 span: aria-hidden으로 접근성 트리에서 제외하고 화면에만 표시합니다.
  // 고정 글리프에 색 벡터(SVG data URI)가 있으면 <img>로 선명하게 그리고,
  // 없으면 기존 텍스트 글리프를 그대로 씁니다. (배경/테두리/그림자 없음)
  function buildIconSpan(className, glyph) {
    var span = document.createElement("span");
    span.className = "filter-icon " + className;
    span.setAttribute("aria-hidden", "true");
    var uri = svgIconDataUri(glyph);
    if (uri && document && typeof document.createElement === "function") {
      var img = document.createElement("img");
      img.className = "icon-vector";
      img.src = uri;
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.width = 32;
      img.height = 32;
      img.decoding = "async";
      span.appendChild(img);
    } else {
      span.textContent = glyph; // 고정 장식 문자만 넣습니다(신뢰할 수 없는 값 아님).
    }
    return span;
  }

  // 빈 결과 안내문은 전용 일러스트(.empty-illust)를 지우지 않도록 텍스트 span에만 씁니다.
  function setEmptyMessageText(text) {
    if (!emptyMessage) {
      return;
    }
    var span = emptyMessage.querySelector(".empty-text");
    if (span) {
      span.textContent = text;
    } else {
      emptyMessage.textContent = text;
    }
  }

  // 주요 섹션 제목(h2.section-title)에 장식 아이콘을 붙입니다.
  // aria-hidden 아이콘을 앞에 두고, 기존 라벨 텍스트는 그대로 남겨 접근성 텍스트를 보존합니다.
  // 로컬 SVG 아이콘(SECTION_ICON)이 있으면 이미지로, 없으면 기존 글리프로 표시합니다.
  function applySectionIcons() {
    var titles = document.querySelectorAll("h2.section-title");
    Array.prototype.forEach.call(titles, function (h2) {
      if (!h2 || h2.querySelector(".section-icon") || h2.querySelector(".section-icon-img")) {
        return;
      }
      var cssEscape =
        window.CSS && typeof window.CSS.escape === "function"
          ? window.CSS.escape
          : function (s) { return s; };
      var iconFile = SECTION_ICON[h2.id];
      var icon = document.querySelector("#" + cssEscape(h2.id) + "-icon");
      var glyph = icon ? icon.getAttribute("data-icon") : "";
      if (!iconFile && !glyph) {
        return;
      }
      var label = h2.textContent;
      h2.textContent = "";
      // 고정 글리프에 색 벡터(SVG data URI)가 있으면 그것을 우선 사용하고,
      // 없으면 로컬 SVG 파일, 그것도 없으면 텍스트 글리프로 표시합니다.
      if (glyph && svgIconDataUri(glyph)) {
        h2.appendChild(buildIconSpan("section-icon", glyph));
      } else if (iconFile) {
        h2.appendChild(buildIconImage("section-icon-img", iconFile));
      } else {
        h2.appendChild(buildIconSpan("section-icon", glyph));
      }
      h2.appendChild(buildTextElement("span", "section-text", label));
    });
  }

  // 대분류 장식 아이콘(aria-hidden, 접근성 텍스트에는 포함하지 않음).
  var MAJOR_GLYPH = {
    "전체": "✳",
    "공연": "🎭",
    // 2026-11-21: 공연 5개 탭 글리프.
    "연극": "🎭",
    "뮤지컬": "🎼",
    "콘서트": "🎤",
    "페스티벌": "🎪",
    "클래식": "🎻",
    "팬미팅": "💖",
    "음악방송": "🎤",
    "기타 행사·방송": "🎬"
  };

  // 분류 축 값별 장식 아이콘(공연종류/직업분야/음악프로그램 공용).
  var GENRE_GLYPH = {
    "전체": "✨",
    // 예전 장르 표기(호환)
    "K-pop": "🎧",
    "발라드": "🎹",
    "70·80": "📻",
    "트로트": "🎙",
    // 2026-12-18: 콘서트 2차 신규 스타일 아이콘.
    "마술": "🎩",
    "토크 콘서트": "🎙",
    "뮤지컬": "🎭",
    // 공연 종류
    "K-pop·아이돌": "🎧",
    "발라드·R&B": "🎹",
    "힙합·댄스·전자음악": "🎚",
    "록·밴드·인디": "🎸",
    "7080·추억의 음악": "📻",
    // 2026-11-20: '뮤지컬·연극'을 별도 두 값으로 나눴습니다(기존 합친 값 키도 호환용으로 남김).
    // ('뮤지컬' 아이콘은 위 호환 키와 같아 여기서 중복 정의하지 않습니다.)
    "연극": "🎭",
    "뮤지컬·연극": "🎭",
    "클래식·재즈·국악": "🎻",
    // 2026-11-21: 공연 5개 탭 1차 값 아이콘.
    "콘서트": "🎤",
    "페스티벌": "🎪",
    "클래식": "🎻",
    // 2026-11-21 QA 신규 필터 아이콘.
    "어쿠스틱·기악": "🎸",
    "뮤직·토크쇼": "🎙",
    "페스티벌·복합 공연": "🎪",
    "기타·장르 미확인": "❔",
    // 2026-11-21 후속: '연극' 7개 장르 소분류 아이콘.
    "로맨스극": "💕",
    "코미디극": "🤣",
    "드라마극": "🎭",
    "공포극": "👻",
    "추리스릴러극": "🔍",
    "판타지극": "🦄",
    "시대/역사극": "🏯",
    // 팬미팅 직업 분야
    "가수·아이돌": "🎤",
    "배우": "🎬",
    "코미디언": "🎭",
    "방송인": "📺",
    "뮤지컬·성우": "🎙",
    "크리에이터": "📹",
    "스포츠·e스포츠": "🏅",
    "기타·분야 미확인": "❔",
    // 음악방송 프로그램
    "뮤직뱅크": "🏦",
    "쇼! 음악중심": "🎼",
    "인기가요": "🌈",
    "쇼챔피언": "🏆",
    "더쇼": "⭐",
    "기타 음악 프로그램·특집": "❔",
    // 2026-11-17 신규 음악 프로그램/트로트 방송
    // 2026-12-18: '미스트롯 포유' 삭제에 따라 그 자리에 '미스&미스터 불타는 금요일' 아이콘을 둡니다.
    "미스&미스터 불타는 금요일": "🎙",
    "트로트 방송": "🎶",
    // 기타 행사·방송 하위분류
    "예능·토크·방송 안내": "📺",
    "공개녹화·라디오": "🎙",
    "시사회·무대인사": "🎬",
    // 2026-11-20: 기타 행사·방송 하위분류 정밀 9종.
    "예능 방송": "📺",
    "토크 방송": "🗣",
    "공개 녹화 방송": "🎬",
    "라디오": "📻",
    "시사회": "🍿",
    "무대인사": "🙋",
    // 2026-11-17: 팬사인회는 팬미팅 범주로 옮겨(특수 필터), 기타에는 '팬이벤트'만 남깁니다.
    "팬이벤트": "✍",
    "축제": "🎪",
    "기타 행사": "📌",
    "축제·기타 행사": "🎪",
    // 팬미팅 특수 필터: 팬사인회(행사 형식). 사인(서명) 아이콘.
    "팬사인회": "✍"
  };

  // 가수·주체·작품 등 그 밖의 소분류에 쓸 기본 장식 아이콘.
  var SUB_DEFAULT_GLYPH = "🏷";

  // ---- 배경 테마(대분류·소분류별 바탕 배경 이미지) ----
  // 소분류/대분류 key → assets/img/theme-*.svg 매핑. 아이콘·색만 바뀌는 것이 아니라
  // 실제 배경 이미지 파일이 바뀝니다. 파일이 없으면(로드 실패) 색상 레이어만 남습니다.
  var THEME_ART = {
    "공연": "theme-gongyeon.svg",
    // 2026-11-21: 공연 5개 탭은 각자 저장 category("공연")와 별개 탭 key 를 씁니다.
    // 새 이미지를 만들지 않고 기존 공연/뮤지컬 테마를 재사용합니다.
    "연극": "theme-musical.svg",
    "뮤지컬": "theme-musical.svg",
    "콘서트": "theme-gongyeon.svg",
    "페스티벌": "theme-gongyeon.svg",
    "클래식": "theme-gongyeon.svg",
    "팬미팅": "theme-fanmeeting.svg",
    "음악방송": "theme-music.svg",
    // '기타 행사·방송'은 음악방송 테마 배경을 재사용합니다(새 이미지 없음).
    "기타 행사·방송": "theme-music.svg",
    "K-pop": "theme-kpop.svg",
    "발라드": "theme-ballad.svg",
    "70·80": "theme-retro.svg",
    "트로트": "theme-trot.svg",
    "뮤지컬": "theme-musical.svg",
    // 2026-11-20: '연극'은 새 이미지 없이 기존 뮤지컬 테마를 재사용합니다.
    "연극": "theme-musical.svg"
  };

  // 유틸리티 뷰(view!=browse) 전용 배경 테마 키와 그림.
  // view 키 -> data-theme 값(색) 매핑.
  var UTILITY_THEME = {
    push: "알림설정",
    updates: "업데이트상태",
    about: "이용안내"
  };
  var UTILITY_THEME_ART = {
    push: "theme-push.svg",
    updates: "theme-updates.svg",
    about: "theme-about.svg"
  };

  // ---- 히어로(상단 큰 그림) 대분류별 테마 사진 ----
  // 공연/팬미팅/음악방송 등 대분류에 맞는 앱 전용 테마 사진입니다.
  // 실제 연예인/공식 방송 로고 이미지가 아니며(파일은 Astra가 생성·복사), 캡션으로 고지합니다.
  // 소분류(장르·분야·가수)를 골라도 대분류 사진을 그대로 씁니다(이전 그림이 남지 않음).
  // 2026-11-21 (v3): 홈 + 9 대분류를 새 WebP 테마 이미지로 매핑합니다.
  // 파일은 assets/img/hero-v3-*.webp 이며 이미지 자체는 Astra가 별도 생성합니다(여기선 이름 매핑만).
  // 실제 행사 사진이 아니며 alt/캡션으로 고지합니다.
  var HERO_V3_EXT = ".webp";
  var HERO_V3_BASE = "hero-v3-";
  var HERO_MAJOR_IMAGE = {
    "공연": HERO_V3_BASE + "concert" + HERO_V3_EXT,
    "연극": HERO_V3_BASE + "theater" + HERO_V3_EXT,
    "뮤지컬": HERO_V3_BASE + "musical" + HERO_V3_EXT,
    "콘서트": HERO_V3_BASE + "concert" + HERO_V3_EXT,
    "페스티벌": HERO_V3_BASE + "festival" + HERO_V3_EXT,
    "클래식": HERO_V3_BASE + "classical" + HERO_V3_EXT,
    "팬미팅": HERO_V3_BASE + "fanmeeting" + HERO_V3_EXT,
    "음악방송": HERO_V3_BASE + "music-tv" + HERO_V3_EXT,
    // '기타 행사·방송'은 전용 파일(events-tv)을 씁니다.
    "기타 행사·방송": HERO_V3_BASE + "events-tv" + HERO_V3_EXT
  };
  // 홈 배너 전용 이미지(대분류 특정 불가 시 기본으로도 씁니다).
  var HERO_HOME_IMAGE = HERO_V3_BASE + "home" + HERO_V3_EXT;
  // 대분류를 특정할 수 없을 때(초기/알 수 없음) 쓰는 기본 사진.
  var HERO_DEFAULT_IMAGE = HERO_HOME_IMAGE;

  // 대분류 테마 사진의 의미 있는 대체 텍스트(장식 아님·실제 행사 사진 아님 고지 포함).
  var ALT_HERO_IMAGE = {
    "공연": "공연 무대 조명을 표현한 테마 이미지 · 실제 행사 사진 아님",
    "연극": "연극 무대와 극장 조명을 표현한 테마 이미지 · 실제 행사 사진 아님",
    "뮤지컬": "뮤지컬 무대와 조명을 표현한 테마 이미지 · 실제 행사 사진 아님",
    "콘서트": "K-pop 여성 아이돌 그룹 공연 장면을 표현한 테마 이미지",
    "페스티벌": "야외 페스티벌 무대를 표현한 테마 이미지 · 실제 행사 사진 아님",
    "클래식": "클래식 연주회 무대를 표현한 테마 이미지 · 실제 행사 사진 아님",
    "팬미팅": "팬미팅 응원 분위기를 표현한 테마 이미지 · 실제 행사 사진 아님",
    "음악방송": "음악방송 무대 분위기를 표현한 테마 이미지 · 실제 행사 사진 아님",
    "기타 행사·방송": "방송 무대 분위기를 표현한 테마 이미지 · 실제 행사 사진 아님"
  };
  // 홈 배너 alt(대분류 특정 불가 시).
  var ALT_HERO_HOME = "보러갈래 홈을 표현한 테마 이미지";

  // 현재 state에서 히어로 큰 그림 파일 이름을 정합니다(순수 함수).
  // 홈(대분류 없음)이면 홈 이미지, 그 외에는 '대분류' 기준이며 소분류 선택에는 흔들리지 않습니다.
  function heroImageForState(s) {
    if (s && s.major && HERO_MAJOR_IMAGE[s.major]) {
      return HERO_MAJOR_IMAGE[s.major];
    }
    return HERO_HOME_IMAGE || HERO_DEFAULT_IMAGE;
  }

  // 대분류/유틸리티 로컬 SVG 아이콘 (assets/img, 장식 전용).
  var MAJOR_ICON = {
    "공연": "icon-gongyeon.svg",
    "연극": "icon-gongyeon.svg",
    "뮤지컬": "icon-gongyeon.svg",
    "콘서트": "icon-gongyeon.svg",
    "페스티벌": "icon-gongyeon.svg",
    "클래식": "icon-gongyeon.svg",
    "팬미팅": "icon-fanmeeting.svg",
    "음악방송": "icon-music.svg",
    // '기타 행사·방송' 아이콘은 기존 음악방송 아이콘을 재사용합니다(새 이미지 생성 없음).
    "기타 행사·방송": "icon-music.svg"
  };
  var UTILITY_ICON = {
    push: "icon-push.svg",
    updates: "icon-updates.svg",
    about: "icon-about.svg"
  };
  // 섹션 제목 id -> 로컬 아이콘 (있으면 글리프 대신 이미지로 표시).
  var SECTION_ICON = {
    "finder-title": "icon-gongyeon.svg",
    "list-title": "icon-fanmeeting.svg",
    "detail-title": "icon-music.svg",
    "push-title": "icon-push.svg",
    "status-title": "icon-updates.svg",
    "about-title": "icon-about.svg"
  };

  // 히어로 패널 문구: 선택 주제(대분류/장르/기업분야/유틸리티)에 맞는 제목+설명.
  // 과장·가짜 행사·자료 새 확인 주장 없음, 주식 기업별 투자 분석/추천 없음.
  var HERO_MAJOR_TOPIC = {
    "공연": ["공연", "티켓·관람·신청 준비를 공식 공지에서 확인하세요."],
    // 2026-11-21: 공연 5개 탭 주제 문구.
    // 2026-11-27: 배너에서 '무대' 표현을 빼고 자연스러운 구역 이름으로 바꿨습니다.
    "연극": ["연극", "극장·티켓·관람 준비를 공식 공지에서 확인하세요."],
    "뮤지컬": ["뮤지컬", "극장·티켓·관람 준비를 공식 공지에서 확인하세요."],
    "콘서트": ["콘서트", "티켓·관람·준비물을 공식 공지에서 확인하세요."],
    "페스티벌": ["페스티벌", "축제·공연·티켓 안내를 공식 공지에서 확인하세요."],
    "클래식": ["클래식", "연주회·티켓·관람 준비를 공식 공지에서 확인하세요."],
    "팬미팅": ["팬미팅 준비", "응원봉·참여 조건·준비물을 공식 안내에서 확인하세요."],
    "음악방송": ["음악방송 참여", "카메라·참여 안내·방청 조건을 공식 공지에서 확인하세요."],
    "기타 행사·방송": ["기타 행사·방송", "예능·공개녹화·시사회 등 공식 안내 경로를 확인하세요."]
  };
  var HERO_GENRE_TOPIC = {
    "K-pop": "화려한 조명 아래 K-pop 공연 준비 안내.",
    "발라드": "피아노·감성 보컬의 발라드 공연 준비 안내.",
    "70·80": "카세트·레코드 감성의 70·80 공연 준비 안내.",
    "트로트": "마이크를 든 트로트 공연 준비 안내.",
    "뮤지컬": "극장에서 만나는 뮤지컬 공연 준비 안내.",
    "K-pop·아이돌": "화려한 조명 아래 K-pop·아이돌 공연 준비 안내.",
    "발라드·R&B": "감성 보컬의 발라드·R&B 공연 준비 안내.",
    "힙합·댄스·전자음악": "비트와 댄스의 공연 준비 안내.",
    "록·밴드·인디": "기타·드럼이 살아 있는 밴드 공연 준비 안내.",
    "7080·추억의 음악": "카세트·레코드 감성의 7080 공연 준비 안내.",
    // 2026-11-20: '뮤지컬'/'연극' 분리(합친 값도 호환용으로 남김).
    "뮤지컬": "극장에서 만나는 뮤지컬 공연 준비 안내.",
    "연극": "극장에서 만나는 연극 공연 준비 안내.",
    "뮤지컬·연극": "극장에서 만나는 뮤지컬·연극 준비 안내.",
    "클래식·재즈·국악": "클래식·재즈·국악 연주 준비 안내.",
    "어쿠스틱·기악": "어쿠스틱·기악(핑거스타일 등) 연주 준비 안내.",
    "뮤직·토크쇼": "음악과 이야기가 함께하는 뮤직·토크쇼 준비 안내.",
    // 2026-12-18: 콘서트 2차 신규 스타일 안내 문구.
    "마술": "무대에서 펼쳐지는 마술·일루션 공연 준비 안내.",
    "토크 콘서트": "이야기와 강연이 함께하는 토크 콘서트 준비 안내.",
    "페스티벌·복합 공연": "여러 공연이 모인 페스티벌 준비 안내.",
    "예능·토크·방송 안내": "예능·토크·음악 방송 공식 안내 경로(방청 모집 확인 아님).",
    "공개녹화·라디오": "공개녹화·라디오 공식 안내 경로(방청 근거·현재 접수 여부는 미확인).",
    "시사회·무대인사": "시사회·출연진 인사 공식 안내 경로(개별 회차·일시는 미확인).",
    "팬이벤트": "팬이벤트 공식 안내 경로(확인된 자료 없음).",
    "축제·기타 행사": "축제·기타 행사 공식 안내 경로(확인된 자료 없음).",
    // 2026-11-20: 기타 행사·방송 하위분류 정밀 9종.
    "예능 방송": "예능 방송 공식 안내·방청 경로(방청 모집 여부는 회차마다 확인).",
    "토크 방송": "토크 방송 공식 안내·방청 경로(방청 모집 여부는 회차마다 확인).",
    "공개 녹화 방송": "공개 녹화(공개방청) 안내 경로. 방송 편성과 녹화 참여는 다릅니다.",
    "라디오": "라디오 방청 안내 경로(현재 접수 여부는 미확인).",
    "시사회": "영화 시사회·예매권 공식 안내 경로(개별 회차·일시는 미확인).",
    "무대인사": "출연진 인사 공식 안내 경로(확인된 자료 없음).",
    "축제": "축제 공식 안내 경로(확인된 자료 없음).",
    "기타 행사": "기타 행사 공식 안내 경로(확인된 자료 없음).",
    "가수·아이돌": "가수·아이돌 팬미팅 준비 안내.",
    "배우": "배우 팬미팅 준비 안내.",
    "코미디언": "코미디언 팬미팅 준비 안내.",
    "방송인": "방송인 팬미팅 준비 안내.",
    "뮤지컬·성우": "뮤지컬·성우 팬미팅 준비 안내.",
    "크리에이터": "크리에이터 팬미팅 준비 안내.",
    "스포츠·e스포츠": "스포츠·e스포츠 팬미팅 준비 안내."
  };
  var HERO_UTILITY_TOPIC = {
    push: ["알림 설정", "휴대폰 푸시 알림 등록·해제와 상태를 관리합니다."],
    updates: ["업데이트 상태", "최근 업데이트와 자료 상태를 확인합니다."],
    about: ["이용 안내", "이용 방법과 주의 사항을 안내합니다."]
  };

  // 현재 state에 맞는 히어로 패널 (제목, 설명)을 정합니다(순수 함수).
  // 우선순위: 유틸리티 view > 장르 소분류 > 대분류.
  function heroTopicForState(s) {
    if (s.view && s.view !== "browse" && HERO_UTILITY_TOPIC[s.view]) {
      var u = HERO_UTILITY_TOPIC[s.view];
      return [u[0], u[1]];
    }
    if (s.genre !== "all" && HERO_GENRE_TOPIC[s.genre]) {
      // 2026-11-27: 장르명을 제목으로 쓸 때, 정확히 이 두 키만 배너 표시 문구를
      // '출연진 인사' 계열로 바꿉니다(등록 분류명·검색·자료 키는 그대로 유지).
      var genreTitle = s.genre;
      if (s.genre === "무대인사") {
        genreTitle = "출연진 인사";
      } else if (s.genre === "시사회·무대인사") {
        genreTitle = "시사회·출연진 인사";
      }
      return [genreTitle + " · " + s.major, HERO_GENRE_TOPIC[s.genre]];
    }
    var major = HERO_MAJOR_TOPIC[s.major];
    return major ? [major[0], major[1]] : [s.major, ""];
  }

  // 현재 state를 기준으로 배경 테마 키를 정합니다(순수 함수).
  // 우선순위: 유틸리티 view > 장르 > 대분류.
  // 소분류 재클릭 해제 시 상위(장르/대분류) 테마로 자연스럽게 복귀합니다.
  function themeKeyForState(s) {
    // 유틸리티 탭(알림/업데이트/안내)은 분류보다 우선해 전용 테마를 씁니다.
    if (s.view && s.view !== "browse" && UTILITY_THEME[s.view]) {
      return UTILITY_THEME[s.view];
    }
    // 공연/팬미팅/음악방송: 장르가 확인되면 장르 테마.
    if (s.genre !== "all" && THEME_ART[s.genre]) {
      return s.genre;
    }
    // '기타 행사·방송'은 기존 음악방송 테마(사진·색)를 재사용합니다(제목/아이콘만 기타).
    if (s.major === "기타 행사·방송") {
      return "음악방송";
    }
    // 2026-11-21: 공연 5개 탭은 기존 테마(공연/뮤지컬)를 재사용합니다(색상 규칙 호환).
    if (s.major === "연극" || s.major === "뮤지컬") {
      return "뮤지컬";
    }
    if (s.major === "콘서트" || s.major === "페스티벌" || s.major === "클래식") {
      return "공연";
    }
    return s.major;
  }

  // 배경 이미지 레이어 요소(있으면 갱신). 색상 레이어(.app-bg)는 body[data-theme] CSS가 담당합니다.
  var appBgArtEl = document.getElementById("app-bg-art");
  // 히어로 큰 대표 그림과 안내 패널(선택 주제에 맞춰 갱신).
  var heroArtImg = document.querySelector(".hero-art img");
  var heroPanelLabel = document.querySelector(".hero-panel-label");
  var heroPanelLead = document.querySelector(".hero-panel-lead");
  var heroPanelText = document.querySelector(".hero-panel-text");

  // 2026-12-20: 분류 배너 제목 바로 위 1줄 안내. 분류 열쇠(state.major)에 맞는 문구가 없으면 빈 문자열입니다.
  function heroLeadTextForState(s) {
    if (!s || s.view !== "browse" || s.searchCross) {
      return "";
    }
    var dict = I18N[currentLang()] || I18N.ko;
    var map = dict && dict.text && dict.text.heroLead;
    return map && map[s.major] ? String(map[s.major]) : "";
  }

  // 현재 state에 맞춰 바탕 배경(색 + 이미지)과 히어로 큰 그림/패널 문구를 갱신합니다.
  // 배경 이미지 경로를 실제로 교체하므로 항목이 바뀔 때마다 그림이 달라집니다.
  // 모든 진입(대분류/소분류 선택·해제/utility 전환/검색추천/major-select)이 이 함수로 모입니다.
  function applyTheme() {
    var key = themeKeyForState(state);
    var art;
    if (state.view && state.view !== "browse" && UTILITY_THEME_ART[state.view]) {
      // 유틸리티 탭: 전용 그림. (탭 클릭은 시각/뷰 전환일 뿐 등록·발송·조회가 아닙니다.)
      art = UTILITY_THEME_ART[state.view];
    } else {
      art = THEME_ART[key] || THEME_ART[state.major] || "";
    }
    document.body.setAttribute("data-theme", key);
    // 오른쪽/좌측 뷰 식별용 속성(선택만, 동작 변화 없음).
    document.body.setAttribute("data-view", state.view || "browse");
    document.body.setAttribute("data-major", state.major || "");
    if (appBgArtEl) {
      appBgArtEl.style.backgroundImage = art ? 'url("assets/img/' + art + '")' : "none";
    }
    // 큰 대표 그림은 '대분류' 테마 사진으로 동기 적용합니다(탭 클릭 즉시 반영).
    // 소분류(장르/분야/가수)를 골라도 대분류 사진을 유지하므로 이전 그림이 남지 않습니다.
    if (heroArtImg) {
      var heroArt = heroImageForState(state);
      var heroSrc = "assets/img/" + heroArt;
      if (heroArtImg.getAttribute("src") !== heroSrc) {
        heroArtImg.setAttribute("src", heroSrc);
      }
      // 분류별 테마 사진 설명(의미 있는 alt). 실제 행사 사진이 아님을 함께 밝힙니다.
      // 대분류가 없으면(홈) 홈 전용 alt를 씁니다.
      if (state.major && HERO_MAJOR_IMAGE[state.major]) {
        heroArtImg.setAttribute("alt", ALT_HERO_IMAGE[state.major] || ALT_HERO_IMAGE["공연"]);
      } else {
        heroArtImg.setAttribute("alt", ALT_HERO_HOME);
      }
    }
    // 안내 패널 문구도 현재 선택 주제에 맞춰 안전하게(textContent) 갱신합니다.
    var topic = heroTopicForState(state);
    if (heroPanelLabel) {
      heroPanelLabel.textContent =
        state.view === "home"
          ? tr("navHome")
          : genreLabel(state.major) || localizeTerm(topic[0]);
    }
    if (heroPanelLead) {
      var heroLead = heroLeadTextForState(state);
      if (heroLead) {
        heroPanelLead.textContent = heroLead;
        heroPanelLead.hidden = false;
      } else {
        heroPanelLead.textContent = "";
        heroPanelLead.hidden = true;
      }
    }
    if (heroPanelText) {
      var panelText = topic[1];
      if (!panelText) {
        panelText =
          state.major === "공연장"
            ? tr("venueLead")
            : tr("heroPanelText");
      }
      heroPanelText.textContent =
        currentLang() === "ko" ? panelText : tr("heroPanelText");
    }
    // 메뉴별 Canvas 배너 그림을 현재 화면에 맞춰 다시 그립니다.
    paintBannersForState();
    // app-bg 색상은 CSS body[data-theme] 규칙이 담당합니다(이미지 실패 시에도 유지).
  }


  function majorGlyph(key) {
    return MAJOR_GLYPH[key] || "•";
  }

  function genreGlyph(name) {
    if (name === "all") {
      return GENRE_GLYPH["전체"];
    }
    return GENRE_GLYPH[name] || SUB_DEFAULT_GLYPH;
  }

  function buildLink(label, url) {
    var a = document.createElement("a");
    a.href = typeof officialApplyUrl === "function" ? officialApplyUrl(url) : url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    return a;
  }

  // ---- 상태 ----
  var state = {
    view: "home",      // 표시 뷰: home(홈) | browse(검색) | push | updates
    major: "콘서트",     // 대분류 key (최초 선택은 '콘서트')
    genre: "all",      // 분류 축 선택값(공연종류/직업분야/음악프로그램), 'all'은 전체
    // 참여방식 필터는 사용자 요청으로 제거했습니다. 자료(source metadata)는 그대로 두고,
    // 화면 필터·상태만 끕니다. 선택값은 항상 비어 있고 필터는 동작하지 않습니다.
    participationDisabled: true,
    minor: "all",      // 가수·주체(작품·인물), 'all'은 전체/해제 상태
    query: "",         // 주 검색어
    searchCross: false,// 홈 통합 검색: 분류를 넘나드는 추천
    selectedId: null,
    // 행사 목록 정렬: schedule(일정순) | latest(최신순) | rating(평점순) | reviews(리뷰 많은 순) | views(조회수 많은 순)
    sort: "schedule",
    // 해시 상세 라우트(#/event/<id>)로 들어온 선택 표시(전환 시 초기화 규칙과 분리).
    routeDetailId: null,
    // 해시가 분류 목록 주소를 명시해 이전 상세를 닫아야 하는지(라우터 1회용).
    routeListOnly: false,
    // 홈 행사 목록: 상태 필터(기본=전체)와 분류 필터(all=전체).
    homeStatus: "all",
    homeCategory: "all",
    // 2026-12-13: 날짜·지역 필터(홈과 분류 화면이 같은 조건을 공유), 목록/달력 전환.
    scheduleDate: "all",   // all | today | weekend | month
    scheduleRegion: "all", // all | 서울 | 경기 | ... | 해외 | unknown
    // 2026-12-19: 연극 화면 전용 극장 필터. all(전체 극장) | small(소극장).
    scheduleTheater: "all",
    scheduleView: "list",  // list | calendar
    calendarMonth: "",     // 비우면 오늘 기준 이번 달(YYYY-MM)
    // 2026-12-17 P0: 상황별 빠른 조건(오픈 예정/마감 임박)과 결과 내 재검색어.
    quickFilter: "",       // "" | openSoon | closingSoon
    refineQuery: "",       // 현재 검색 결과 안에서 AND로 더 좁히는 검색어
    // 읽기 편한 화면 설정(이 기기에 저장).
    fontSize: "normal",    // normal | large | xlarge
    reduceMotion: false,
    // 공연장 화면에서 선택한 장소(없으면 장소 목록).
    venueName: null,
    // 화면 언어: ko | en | ja | zh (선택은 localStorage에 저장).
    lang: "ko",
    // 홈 행사 목록 정렬(2026-12-11). 2026-12-20: 기본값은 추천순(featured).
    homeSort: HOME_SORT_DEFAULT,
    // 홈에서 한 번에 보여줄 행사 카드 수(‘더 보기’로 늘림). 분류 화면과 같은 기준(PC 24·휴대폰 12).
    homeLimit: moreEventsStep(),
    // 2026-12-19: 분류 화면도 카드가 너무 많으면 끊어 그립니다(‘더 보기’로 늘림).
    browseLimit: 24,
    // 2026-11-21: 대분류(공연 등) 화면의 상태 필터(기본=전체). statusFilterMatches 를 재사용합니다.
    // 탭을 바꾸면 초기화됩니다(아래 resetNavBrowseState 등).
    browseStatus: "all",
    // 2026-12-15: 오픈·마감·당첨 발표 모아보기 탭(전체 일정/오늘 오픈/이번 주 오픈/오늘 마감/당첨 발표).
    collectionsTab: "all"
  };

  // 유틸리티 탭 정의(주요 분류와 구별). view 키와 표시할 영역/아이콘 라벨입니다.
  // 2026-12-14 사용자 요청: 설명 위주의 '이용 안내' 화면은 메뉴에서 제거했습니다.
  var UTILITY_TABS = [
    { view: "push", label: "알림 설정", glyph: "🔔", id: "push-view" },
    { view: "updates", label: "업데이트 상태", glyph: "🕒", id: "updates-view" },
    { view: "collections", label: "모아보기", glyph: "🎫", id: "collections-view" },
    { view: "saved", label: "내 목록", glyph: "⭐", id: "saved-view" }
  ];

  // ---- 요소 ----
  var majorFilters = document.getElementById("major-filters");
  var utilityFilters = document.getElementById("utility-filters");
  var browseView = document.getElementById("browse-view");
  var majorSelect = document.getElementById("major-select");
  var selectedFilters = document.getElementById("selected-filters");
  var selectedChips = document.getElementById("selected-chips");
  var selectedReset = document.getElementById("selected-reset");
  var finderTitle = document.getElementById("finder-title");
  var searchInput = document.getElementById("search-input");
  var searchLabel = document.querySelector('label[for="search-input"]');
  var suggestionList = document.getElementById("suggestion-list");
  var suggestionsEmpty = document.getElementById("suggestions-empty");
  var resultCount = document.getElementById("result-count");
  var sidebarCount = document.getElementById("sidebar-count");
  var eventsArea = document.getElementById("events-area");
  var broadcastGuideArea = document.getElementById("broadcast-guide-area");
  // 2026-12-19: 검색 결과에서 방송·방청 안내(가이드)를 행사 목록 위에 보여 주는 영역.
  var searchGuideArea = document.getElementById("search-guide-area");
  var eventList = document.getElementById("event-list");
  // 2026-12-19: 분류 목록의 '더 보기'(카드가 많을 때 끊어 그림).
  var browseMoreBtn = document.getElementById("browse-more-btn");
  var eventSummaryArea = document.getElementById("event-summary-area");
  var emptyMessage = document.getElementById("empty-message");
  var expiredMessage = document.getElementById("expired-message");
  var upcomingMessage = document.getElementById("upcoming-message");
  var detail = document.getElementById("detail");
  var updateStatusBox = document.getElementById("update-status");
  // 홈 뷰 요소
  var homeView = document.getElementById("home-view");
  var browseShell = document.getElementById("browse-shell");
  var homeEventList = document.getElementById("home-event-list");
  var homeStatusFilters = document.getElementById("home-status-filters");
  var homeCategoryFilters = document.getElementById("home-category-filters");
  var homeSortSelect = document.getElementById("home-sort-select");
  // 2026-11-21: 대분류(공연) 화면 상태 필터 컨테이너.
  var browseStatusFilters = document.getElementById("browse-status-filters");
  // 2026-12-11: 행사 목록 정렬 컨트롤(최신순·평점순·조회수순).
  var browseSortRow = document.getElementById("browse-sort-row");
  var browseSortSelect = document.getElementById("browse-sort-select");
  // 2026-12-13: 날짜·지역·목록/달력·공연장 화면 요소.
  var homeDateFilter = document.getElementById("home-date-filter");
  var homeRegionFilter = document.getElementById("home-region-filter");
  var homeViewToggle = document.getElementById("home-view-toggle");
  var homeFilterReset = document.getElementById("home-filter-reset");
  var homeCalendar = document.getElementById("home-calendar");
  var homeQuickFilters = document.getElementById("home-quick-filters");
  var browseQuickFilters = document.getElementById("browse-quick-filters");
  var homeAppliedConditions = document.getElementById("home-applied-conditions");
  var browseAppliedConditions = document.getElementById("browse-applied-conditions");
  var browseRefineBar = document.getElementById("browse-refine-bar");
  var refineSearchInput = document.getElementById("refine-search-input");
  var refineClearBtn = document.getElementById("refine-clear-btn");
  var emptyActions = document.getElementById("empty-actions");
  var browseDateFilter = document.getElementById("browse-date-filter");
  var browseRegionFilter = document.getElementById("browse-region-filter");
  // 2026-12-19: 연극 전용 극장 필터(전체 극장/소극장).
  var browseTheaterFilter = document.getElementById("browse-theater-filter");
  var browseViewToggle = document.getElementById("browse-view-toggle");
  var browseFilterReset = document.getElementById("browse-filter-reset");
  var browseFilterPanel = document.getElementById("browse-filter-panel");
  var browseCalendar = document.getElementById("browse-calendar");
  var venueArea = document.getElementById("venue-area");
  var mobileCategorySelect = document.getElementById("mobile-category-select");
  var languageSelect = document.getElementById("language-select");
  var homeEventMore = document.getElementById("home-event-more");
  // 2026-12-15: 오픈·마감·당첨 발표 모아보기 요소.
  var collectionsView = document.getElementById("collections-view");
  var collectionTabs = document.getElementById("collection-tabs");
  var collectionCount = document.getElementById("collection-count");
  var collectionList = document.getElementById("collection-list");
  var collectionEmpty = document.getElementById("collection-empty");
  // 2026-12-15: 찜·최근 본 공연·최근 검색어(이 기기 저장) 화면 요소.
  var savedView = document.getElementById("saved-view");
  var savedContent = document.getElementById("saved-content");
  // 상단 내비
  var primaryNav = document.getElementById("primary-nav");
  var navDropdown = document.getElementById("nav-dropdown");
  var topSearchForm = document.getElementById("top-search");
  // 건너뛰기 링크 대상(홈에서는 #home-view, 그 외에는 숨김 없는 main).
  var skipLink = document.getElementById("skip-link");
  var mainContent = document.getElementById("main");
  // sticky 상단 헤더(스크롤 가림 방지용 높이 계산에 사용).
  var topbar = document.querySelector(".topbar");

  // 현재 대분류 그룹을 돌려줍니다.
  // 홈 통합 검색(cross) 중에는 '전체'(all)로 취급해 모든 행사를 함께 찾습니다.
  function currentMajor() {
    if (state.searchCross) {
      return { key: "all", label: "통합 검색", kind: "all" };
    }
    for (var i = 0; i < MAJOR_GROUPS.length; i += 1) {
      if (MAJOR_GROUPS[i].key === state.major) {
        return MAJOR_GROUPS[i];
      }
    }
    return MAJOR_GROUPS[0];
  }

  function isEventVisible(event) {
    if (typeof window.isEventVisibleOnDate === "function") {
      return window.isEventVisibleOnDate(event, todayKstIso());
    }
    return true;
  }

  // 행사 상태 종류를 반환합니다(진행중/예정/최근종료/미확인).
  function eventStatus(event) {
    if (typeof window.guideEventStatusKind === "function") {
      return window.guideEventStatusKind(event, todayKstIso());
    }
    return "unknown";
  }

  // 상태 라벨(한국어). 상태 필터와 카드 배지에 함께 씁니다.
  var STATUS_LABEL = {
    ongoing: "진행중",
    upcoming: "예정",
    ended: "최근 종료",
    unknown: "미확인"
  };

  // 상태 필터 기본값. 진행중+예정만 보여주고 최근 종료·미확인은 선택 시에만.
  function statusFilterMatches(event, statusKey) {
    if (statusKey === "active") {
      var k = eventStatus(event);
      return k === "ongoing" || k === "upcoming";
    }
    if (statusKey === "all") {
      return true;
    }
    return eventStatus(event) === statusKey;
  }

  // 대분류 화면 상태 필터 값. 행사를 보여 주는 모든 분류에서 선택값을 적용하고,
  // 공연장·통합 검색처럼 상태 버튼이 없는 화면에서는 항상 "all"입니다.
  function browseStatusKey() {
    var major = currentMajor();
    return major && major.kind === "events" ? state.browseStatus : "all";
  }

  // 공연 화면 상태 필터 칩(전체/공연 중/공연 예정). 기존 statusFilterMatches 를 재사용합니다.
  function buildBrowseStatusChip(key, label) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "home-status-chip" + (state.browseStatus === key ? " is-active" : "");
    btn.setAttribute("data-browse-status", key);
    btn.setAttribute("aria-pressed", state.browseStatus === key ? "true" : "false");
    btn.textContent = label;
    btn.addEventListener("click", function () {
      state.browseStatus = key;
      state.selectedId = null;
      // 2026-11-21 회귀 수정: 이전에 골라 둔 출연자(minor) 필터가 새 상태 목록을 통째로 막지 않도록
      // 출연자 선택을 해제합니다. (장르 선택은 유지 — 같은 장르 안에서 상태만 바꾸는 동작.)
      state.minor = "all";
      // 사이드 출연자 목록·요약·카드·건수가 같은 조건을 쓰도록 전체 재렌더.
      buildMajorButtons();
      // 재생성된 상태 칩으로 초점을 되돌립니다(키보드 Tab/Enter 계속 사용).
      pendingFocus = { kind: "browse-status", value: key };
      renderAllResults();
      restoreFocus();
    });
    return btn;
  }

  // 특정 행사 종류(공연/팬미팅/음악방송)에 해당하는지 판정합니다.
  function eventMatchesMajorCategory(event, majorKey) {
    if (majorKey === "all") {
      return true;
    }
    if (!event) {
      return false;
    }
    // 공연장 화면은 장소 목록/장소별 일정 전용입니다(행사 대분류 판정 없음).
    if (isVenueMajorKey(majorKey)) {
      return false;
    }
    // 2026-12-13: 발레·무용은 공식 performanceType 근거로 '클래식·무용'에 포함합니다.
    if (
      majorKey === "클래식" &&
      (event.performanceType === "발레" || event.performanceType === "무용")
    ) {
      return true;
    }
    // 아동·가족: 저장 category 또는 공연 축 값이 명시된 경우만 포함합니다(추정 금지).
    if (majorKey === "아동·가족") {
      return (
        event.category === "아동·가족" ||
        (event.category === "공연" &&
          eventAxisValues(event, "concertTypes").indexOf("아동·가족") !== -1)
      );
    }
    // 전시·축제·레저: 자료의 저장 category 가 확인된 경우만 포함합니다.
    if (majorKey === "전시" || majorKey === "축제·레저") {
      return event.category === majorKey;
    }
    // 명시적으로 category === "팬사인회" 로 표기된 자료는 팬미팅 대분류에도 포함합니다.
    // (팬사인회는 팬미팅 범주. 단 '기타 행사·방송' 쪽 중복 계상을 막기 위해 여기서만 확장.)
    if (majorKey === "팬미팅" && event.category === FANSIGN_GENRE_KEY) {
      return true;
    }
    // 2026-11-21: 삭제된 잔여 공연 분류(뮤직·토크쇼/발레/페스티벌·복합)에서 옮겨온 항목은
    // 저장 category(공연)를 바꾸지 않고 화면 판정만 '기타 행사·방송'으로 옮깁니다(중복 계상 금지).
    // 저장 값 규칙(옛 값·performanceType)과 id 근거를 함께 씁니다(향후·기존 자료 동일 처리).
    if (movedOtherTypeFor(event)) {
      return majorKey === "기타 행사·방송";
    }
    // 2026-11-21: 공연 5개 탭(연극/뮤지컬/콘서트/뮤직/클래식)은 저장 category("공연")에 더해
    // concertType 이 일치해야 합니다(새 1차로 정규화한 값 기준).
    if (isConcertTabKey(majorKey)) {
      if (event.category !== "공연") {
        return false;
      }
      var tabType = "";
      for (var i = 0; i < MAJOR_GROUPS.length; i += 1) {
        if (MAJOR_GROUPS[i].key === majorKey) {
          tabType = MAJOR_GROUPS[i].concertType || "";
          break;
        }
      }
      if (tabType === "") {
        return true;
      }
      return eventAxisValues(event, "concertTypes").indexOf(tabType) !== -1;
    }
    return event.category === majorKey;
  }

  // 행사에 지정된 분류 축 값(표기 정규화). 없으면 "" (미분류, 추측하지 않음).
  // 자료의 축 필드(concertTypes/fanFields/broadcastProgram)와 예전 genre 필드를 함께 읽습니다.
  function eventGenre(event) {
    if (!event) {
      return "";
    }
    var cls = classificationForCategory(event.category);
    var values = [];
    if (cls) {
      values = eventAxisValues(event, cls.axis);
    }
    // 예전 genre 필드 호환(값이 있으면 같은 축으로 인정).
    if (values.length === 0 && event.genre) {
      values = eventAxisValues(event, "genre");
    }
    if (values.length === 0) {
      if (event.performanceType === "발레" || event.performanceType === "무용") {
        return event.performanceType;
      }
      return "";
    }
    return normalizeGenreName(values[0]);
  }

  // 명시적 '팬사인회' 신호만 인정합니다(추정 금지).
  //  - event.fanEventType === "팬사인회"
  //  - event.fanEventTypes 배열에 "팬사인회" 포함
  //  - event.category === "팬사인회"
  // 제목 단어나 사인 포스터 혜택(signed poster 등)으로는 절대 추정하지 않습니다.
  function isExplicitFanSigningEvent(event) {
    if (!event) {
      return false;
    }
    if (event.fanEventType === FANSIGN_GENRE_KEY) {
      return true;
    }
    if (Array.isArray(event.fanEventTypes) && event.fanEventTypes.indexOf(FANSIGN_GENRE_KEY) !== -1) {
      return true;
    }
    if (event.category === FANSIGN_GENRE_KEY) {
      return true;
    }
    return false;
  }

  // 선택한 분류 값과 행사 축 값이 일치하는지 판정합니다.
  // 'all'은 모든 값(미확인 포함)을 통과시키고, 미확인 칩은 축 근거가 없는 자료만 통과시킵니다.
  function eventMatchesGenre(event, genreKey) {
    if (genreKey === "all") {
      return true;
    }
    // 2026-11-20: 새 프로그램 pill(KBS 가요무대/KBS 열린음악회 등)은 자료의 program/제목 근거로만
    // 해당 회차를 매칭합니다(추측 없음). '기타 음악 프로그램·특집' 값은 그대로 두고 pill 만 좁힙니다.
    var programNeedles = BROADCAST_PROGRAM_EVENT_NEEDLES[genreKey];
    if (programNeedles) {
      var progText = normalizeGenreName(
        (event && (event.program || event.artist || event.title)) || ""
      );
      return programNeedles.some(function (needle) {
        return progText.indexOf(normalizeGenreName(needle)) !== -1;
      });
    }
    // 팬사인회 특수 필터: 직업 분야(fanFields)가 아니라 '행사 형식' 메타데이터로만 판정합니다.
    // 제목 단어·포스터 혜택 문구로 추정하지 않고, 명시적 신호만 인정합니다.
    if (genreKey === FANSIGN_GENRE_KEY) {
      return isExplicitFanSigningEvent(event);
    }
    var cls = classificationForCategory(event && event.category);
    var rawValues = eventAxisValues(event, cls ? cls.axis : "genre");
    if (rawValues.length === 0 && event && event.genre) {
      rawValues = eventAxisValues(event, "genre");
    }
    var target = normalizeGenreName(genreKey);
    // 2026-11-21 후속: '연극' 장르(7개)는 concertTypes 가 아니라 sidecar(theaterGenres)로 판정합니다.
    //  - '연극' 대분류 안에서만 일치하며, 근거 없는 작품은 어떤 장르에도 걸리지 않습니다.
    if (THEATER_GENRES.indexOf(target) !== -1) {
      return theaterGenresFor(event && event.id).indexOf(target) !== -1;
    }
    // 2026-11-21: 공연 5개 탭 — 선택한 대분류 탭 기준으로 장르/스타일을 판정합니다.
    //  - 콘서트 탭: state.genre 는 6개 장르(2차 스타일) 중 하나입니다(콘서트 안에서만 일치).
    //  - 뮤지컬/페스티벌/클래식 탭: 하위 장르가 없으므로 'all'(해제)만 사용합니다.
    //  - 1차 단독(탭 전체)으로 전체 일치 항목을 보여주며, 항목은 각 탭에서만 계상(중복 없음).
    if (CONCERT_STYLES.indexOf(target) !== -1) {
      return eventConcertStyles(event).indexOf(target) !== -1;
    }
    // 축 값이 축별 '미확인' 값만 있으면(또는 없으면) 실제 장르 근거가 없는 것으로 봅니다.
    var unknownKey = cls ? normalizeGenreName(cls.unknownValue) : "";
    rawValues = rawValues.filter(function (v) {
      return unknownKey === "" || normalizeGenreName(v) !== unknownKey;
    });
    if (cls && target === unknownKey) {
      // 미확인 칩: 축 근거가 전혀 없는 자료만 해당합니다(추측 분류 금지).
      return rawValues.length === 0;
    }
    for (var i = 0; i < rawValues.length; i += 1) {
      if (normalizeGenreName(rawValues[i]) === target) {
        return true;
      }
    }
    return false;
  }

  // ---- 음악방송 공식 신청 안내(가이드) ----
  // 가이드는 행사(events)가 아닙니다. 건수·소분류·행사 검색 결과에 합산하지 않습니다.
  // 데이터는 GUIDE_UPDATES.broadcastGuides(공식 안내 본문이 확인된 항목만)입니다.
  function broadcastGuides() {
    var u =
      typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES
        ? window.GUIDE_UPDATES
        : null;
    return u && Array.isArray(u.broadcastGuides) ? u.broadcastGuides : [];
  }

  // ---- 2026-11-17 신규: 방송·기타 행사 안내(discoveryGuides) ----
  // 기존 broadcastGuides 2건은 그대로 두고, 새로 확인한 방송·기타 행사 안내는
  // 별도 배열(discoveryGuides)에서 읽습니다. 가이드는 행사 건수에 합산하지 않습니다.
  function discoveryGuides() {
    var u =
      typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES
        ? window.GUIDE_UPDATES
        : null;
    return u && Array.isArray(u.discoveryGuides) ? u.discoveryGuides : [];
  }

  // 안내(프로그램 가이드)가 '공식적으로 종료'되었다는 명시적 근거가 있을 때만 숨깁니다.
  //  - 과거 회차의 신청 마감(closed recruitment)이나 지난 시즌 종료를 현재 안내의 종료로 쓰지 않습니다.
  //  - 현재 시즌이 안내되어 있으면(자료에 명시적 종료 근거가 없으면) 숨기지 않습니다.
  // 현재 자료에는 이런 명시적 종료 필드가 없으므로 아무 것도 숨기지 않습니다(근거 없이 추정 금지).
  function isGuideOfficiallyEnded(guide) {
    return !!(guide && (guide.officiallyEnded === true || guide.guideEnded === true));
  }

  // 안내의 대분류 분류: major 또는 otherTypes/broadcastProgram 으로 판단합니다.
  function discoveryGuideMajor(guide) {
    if (!guide) {
      return "";
    }
    if (guide.major === "기타 행사·방송") {
      return "기타 행사·방송";
    }
    if (guide.major === "음악방송") {
      return "음악방송";
    }
    if (Array.isArray(guide.otherTypes) && guide.otherTypes.length) {
      return "기타 행사·방송";
    }
    return "음악방송";
  }

  function discoveryGuidesForMajor(majorKey) {
    return discoveryGuides().filter(function (g) {
      return discoveryGuideMajor(g) === majorKey;
    });
  }

  // 안내 검색어 매칭(프로그램명·방송사·제목·장르·하위분류·확인/미확인 항목).
  function discoveryGuideText(guide) {
    if (!guide) {
      return "";
    }
    var parts = [
      guide.broadcastName,
      guide.title,
      guide.broadcastProgram,
      guide.broadcaster,
      guide.broadcastName && guide.broadcaster ? guide.broadcastName + " " + guide.broadcaster : "",
      Array.isArray(guide.genres) ? guide.genres.join(" ") : "",
      resolvedOtherTypes(guide).join(" "),
      Array.isArray(guide.confirmed) ? guide.confirmed.join(" ") : "",
      Array.isArray(guide.unconfirmed) ? guide.unconfirmed.join(" ") : "",
      guide.roundStatusNote
    ];
    return normalizeQuery(parts.filter(Boolean).join(" "));
  }

  // 안내 검색은 띄어쓰기 차이를 무시합니다(예: '천만 기인쇼' = '천만기인쇼').
  function compactGuideSearchText(value) {
    return normalizeQuery(value).replace(/\s+/g, "");
  }

  function guideMatchesSearchQuery(guide, query) {
    var q = compactGuideSearchText(query);
    if (q === "") {
      return true;
    }
    return compactGuideSearchText(discoveryGuideText(guide)).indexOf(q) !== -1;
  }

  // 안내가 현재 선택한 축 값(장르/프로그램/하위분류)·검색어와 맞는지 판정합니다.
  // 가이드는 실제 회차가 아니므로 가이드 자체의 분류값으로만 좁힙니다.
  function discoveryGuideMatchesFilters(guide, majorKey, query) {
    var axisValue = state.genre;
    if (axisValue !== "all" && axisValue !== "") {
      var want = normalizeGenreName(axisValue);
      var has = false;
      // 2026-12-16: 개별 방송 프로그램 pill 은 공식 안내 카드 id 로 정확히 연결합니다.
      var specificIds = BROADCAST_PROGRAM_GUIDE_IDS[axisValue] || BROADCAST_PROGRAM_GUIDE_IDS[state.genre];
      if (specificIds && specificIds.length) {
        has = specificIds.indexOf(guide.id) !== -1;
      } else {
        // '트로트 방송' 묶음 선택은 genres 에 트로트가 있는 안내와 매칭합니다.
        if (want === normalizeGenreName("트로트 방송") || want === "트로트") {
          if (Array.isArray(guide.genres) && guide.genres.some(function (g) {
            return normalizeGenreName(g) === "트로트";
          })) {
            has = true;
          }
        }
        if (!has && Array.isArray(guide.genres)) {
          has = guide.genres.some(function (g) {
            return normalizeGenreName(g) === want;
          });
        }
        if (!has && Array.isArray(guide.otherTypes)) {
          has = resolvedOtherTypes(guide).some(function (t) {
            return normalizeOtherTypeName(t) === want;
          });
        }
        if (!has && normalizeGenreName(guide.broadcastProgram) === want) {
          has = true;
        }
      }
      if (!has) {
        return false;
      }
    }
    // 참여방식 필터는 제거했습니다. participationTypes 는 카드 근거 배지로만 남고
    // 프로그램·검색 필터와 무관하게 모든 음악 안내가 그대로 보입니다.
    if (query && query !== "") {
      if (!guideMatchesSearchQuery(guide, query)) {
        return false;
      }
    }
    return true;
  }

  // 현재 표시 가능한(종료일 당일까지 표시·다음날부터 숨김 규칙 통과) 실제 '회차 모집/행사' 목록입니다.
  // 대분류(음악방송/기타 행사·방송)와 장르·참여방식·검색 필터를 그대로 적용해, 다른 대분류의
  // 모집이 섞이지 않게 합니다. filterEvents() 와 같은 기준을 쓰되, 회차 영역은 대분류 전체 기준으로
  // 계산해 회차가 생기면 0건 문구를 쓰지 않습니다(가이드는 행사가 아니므로 제외).
  function majorRecruitEvents(majorKey) {
    var key = majorKey || state.major;
    var query = normalizeQuery(state.query);
    return ALL_EVENTS.filter(function (event) {
      if (!isEventVisible(event)) {
        return false;
      }
      if (!eventMatchesMajorCategory(event, key)) {
        return false;
      }
      if (!eventMatchesGenre(event, state.genre)) {
        return false;
      }
      // 날짜·지역·상태 필터를 행사 목록(filterEvents)과 똑같이 적용해 요약·건수·카드를 맞춥니다.
      if (!eventMatchesScheduleFilters(event)) {
        return false;
      }
      // 분류 화면에서만 선택한 상태 버튼을 적용합니다(홈 음악방송 블록은 홈 상태를 따로 적용).
      var statusKey = state.view === "browse" ? browseStatusKey() : "all";
      if (statusKey !== "all" && !statusFilterMatches(event, statusKey)) {
        return false;
      }
      if (state.minor !== "all" && event.artist !== state.minor) {
        return false;
      }
      // 검색어 필터: filterEvents() 와 같은 판정 함수(eventMatchesQuery)를 공유합니다.
      return eventMatchesQuery(event, query);
    });
  }

  // 홈 음악방송 블록 전용: 홈 필터는 대분류와 무관하게 음악방송만 셈합니다.
  function musicBroadcastEvents() {
    return majorRecruitEvents("음악방송");
  }

  // http(s) URL만 새 탭 링크로 허용합니다(그 외 스킴은 링크로 만들지 않음).
  function isSafeHttpUrl(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url.trim());
  }

  // 2026-12-20: KBS 방청 신청 주소(m_seq)를 실제 신청 화면(프로그램 게시판)으로 바꿉니다.
  // kbsticket.kbs.co.kr/requestnew/list.do?m_seq=N 조각은 혼자 열면 신청 버튼이 반응하지 않습니다.
  var KBS_APPLY_URL_BY_MSEQ = {
    "8": "https://program.kbs.co.kr/2tv/enter/gagcon/pc/board.html?smenu=3b7ca1&m_seq=8",
    "172": "https://program.kbs.co.kr/2tv/enter/gagcon/pc/board.html?smenu=2a6be9&m_seq=172",
    "9": "https://program.kbs.co.kr/2tv/enter/musicbank/pc/board.html?smenu=3b7ca1&m_seq=9",
    "7": "https://program.kbs.co.kr/1tv/enter/gayo/pc/board.html?smenu=3b7ca1&m_seq=7",
    "24": "https://program.kbs.co.kr/1tv/enter/openconcert/pc/board.html?smenu=3b7ca1&m_seq=24",
    "139": "https://program.kbs.co.kr/2tv/enter/theseasons/pc/board.html?smenu=8c80ee&m_seq=139",
    "114": "https://program.kbs.co.kr/2tv/enter/satfreedom/pc/board.html?smenu=9c116f&m_seq=114",
    "180": "https://program.kbs.co.kr/2tv/enter/globalfestival2026/pc/board.html?smenu=fb128e&m_seq=180",
    "124": "https://program.kbs.co.kr/special/office/2026thanksconcert/pc/board.html?smenu=3b7ca1&m_seq=124",
    "162": "https://program.kbs.co.kr/2tv/drama/2026dramaawards/pc/board.html?smenu=3b7ca1&m_seq=162",
    "17": "https://program.kbs.co.kr/1tv/enter/kookakawards2019/pc/board.html?smenu=3b7ca1&m_seq=17",
    "182": "https://program.kbs.co.kr/2tv/enter/2026kbsentawards/pc/board.html?smenu=46ffde&m_seq=182",
    "178": "https://program.kbs.co.kr/1tv/enter/tourconcert/pc/board.html?smenu=724efa&m_seq=178",
    "181": "https://program.kbs.co.kr/1tv/local/2026fromjeju/pc/board.html?smenu=986b69&m_seq=181"
  };
  var KBS_APPLY_FALLBACK_URL = "https://fun.kbs.co.kr/";

  function officialApplyUrl(url) {
    if (typeof url !== "string") {
      return url;
    }
    var text = url.trim();
    if (!text) {
      return url;
    }
    if (!/^https?:\/\/(?:www\.)?kbsticket\.kbs\.co\.kr\/requestnew(?:\/|$|\?)/i.test(text)) {
      return url;
    }
    var seq = "";
    var q = text.indexOf("?");
    if (q !== -1) {
      var query = text.slice(q + 1).split("#")[0];
      query.split("&").forEach(function (pair) {
        var eq = pair.indexOf("=");
        var key = eq === -1 ? pair : pair.slice(0, eq);
        var val = eq === -1 ? "" : pair.slice(eq + 1);
        try {
          key = decodeURIComponent(key);
          val = decodeURIComponent(val.replace(/\+/g, " "));
        } catch (err) {
          // 인코딩이 깨진 값은 그대로 씁니다.
        }
        if (key.trim() === "m_seq") {
          seq = val.trim();
        }
      });
    }
    if (seq && Object.prototype.hasOwnProperty.call(KBS_APPLY_URL_BY_MSEQ, seq)) {
      return KBS_APPLY_URL_BY_MSEQ[seq];
    }
    return KBS_APPLY_FALLBACK_URL;
  }
  if (typeof window !== "undefined") {
    window.officialApplyUrl = officialApplyUrl;
    window.guideOfficialApplyUrl = officialApplyUrl;
  }

  var GUIDE_URL_DEFAULT_LABELS = {
    programHome: "프로그램 홈",
    recruitBoard: "공식 방청 게시판",
    storyBoard: "공식 사연 게시판",
    noticeBoard: "공식 공지",
    board: "공식 게시판",
    guide: "방청신청 가이드"
  };

  function guideUrlPriority(key) {
    if (/^applyForm/i.test(key)) {
      return 0;
    }
    if (key === "notice") {
      return 1;
    }
    if (key === "recruitBoard") {
      return 2;
    }
    if (key === "programHome") {
      return 4;
    }
    if (key === "guide") {
      return 5;
    }
    return 3;
  }

  function guideRawLinks(guide) {
    var list = [];
    if (!guide) {
      return list;
    }
    if (guide.officialUrls && typeof guide.officialUrls === "object") {
      var overrides = guide.officialUrlLabels || {};
      Object.keys(guide.officialUrls).forEach(function (key) {
        var url = guide.officialUrls[key];
        if (typeof url !== "string" || !url.trim()) {
          return;
        }
        list.push({
          key: key,
          label: overrides[key] || GUIDE_URL_DEFAULT_LABELS[key] || "공식 안내",
          url: url
        });
      });
    } else {
      if (typeof guide.officialGuideUrl === "string" && guide.officialGuideUrl) {
        list.push({
          key: "guide",
          label: guide.officialGuideLabel || "공식 안내",
          url: guide.officialGuideUrl
        });
      }
      if (typeof guide.boardUrl === "string" && guide.boardUrl) {
        list.push({
          key: "recruitBoard",
          label: guide.boardLabel || "공식 게시판",
          url: guide.boardUrl
        });
      }
      var homeUrl = guide.programPageUrl || guide.programHomeUrl;
      if (typeof homeUrl === "string" && homeUrl) {
        list.push({ key: "programHome", label: "프로그램 홈", url: homeUrl });
      }
    }
    list.sort(function (a, b) {
      return guideUrlPriority(a.key) - guideUrlPriority(b.key);
    });
    return list;
  }

  function isKbsGuide(guide) {
    if (!guide) {
      return false;
    }
    var text = String(
      (guide.broadcasterLabel || "") +
        " " +
        (guide.broadcaster || "") +
        " " +
        (guide.broadcastName || "") +
        " " +
        (guide.id || "")
    );
    if (/KBS/i.test(text)) {
      return true;
    }
    return guideRawLinks(guide).some(function (item) {
      return /^https?:\/\/(?:www\.)?kbsticket\.kbs\.co\.kr\//i.test(String(item.url || "").trim());
    });
  }

  // 안내 카드 버튼 순서와 이름을 한곳에서 정합니다.
  // KBS: 방청 신청하기(또는 끝난 모집은 신청 화면 보기) → 프로그램 홈 → 방청 안내 보기.
  // 그 밖: 신청 폼 → 모집 안내 → 신청 게시판 → 그 밖 → 프로그램 홈 → 안내.
  function guideActionLinkModels(guide) {
    var raw = guideRawLinks(guide);
    var out = [];
    if (isKbsGuide(guide)) {
      var ended = guideRecruitInfo(guide, new Date()).state === "ended";
      var applyEntry = raw.filter(function (item) {
        // 자료가 이미 실제 신청 화면(프로그램 게시판의 m_seq) 주소로 바뀐 경우도 신청 버튼으로 봅니다.
        return (
          /kbsticket\.kbs\.co\.kr\/requestnew/i.test(item.url) ||
          /^https:\/\/program\.kbs\.co\.kr\/.+\/board\.html\?(?:.*&)?m_seq=\d+/i.test(String(item.url).trim())
        );
      })[0];
      if (!applyEntry) {
        applyEntry = raw.filter(function (item) {
          return /^applyForm/i.test(item.key);
        })[0];
      }
      if (!applyEntry) {
        applyEntry = raw.filter(function (item) {
          return /kbsticket\.kbs\.co\.kr\//i.test(item.url);
        })[0];
      }
      if (applyEntry) {
        out.push({
          key: "apply",
          label: ended ? tr("guideApplyViewPage") : tr("guideApplyGo"),
          url: officialApplyUrl(applyEntry.url),
          className: "broadcast-guide-btn guide-apply-btn" + (ended ? "" : " guide-apply-primary")
        });
      }
      var homeEntry = raw.filter(function (item) {
        return item.key === "programHome";
      })[0];
      if (homeEntry) {
        out.push({
          key: "programHome",
          label: "프로그램 홈",
          url: officialApplyUrl(homeEntry.url),
          className: "broadcast-guide-btn"
        });
      }
      var guideEntry = raw.filter(function (item) {
        return item !== applyEntry && (item.key === "guide" || /\/popupnew\/guide\.do/i.test(item.url));
      })[0];
      if (guideEntry) {
        out.push({
          key: "guide",
          label: tr("guideAttendanceGuide"),
          url: officialApplyUrl(guideEntry.url),
          className: "broadcast-guide-btn"
        });
      }
      raw.forEach(function (item) {
        if (item === applyEntry || item === homeEntry || item === guideEntry) {
          return;
        }
        out.push({
          key: item.key,
          label: item.label,
          url: officialApplyUrl(item.url),
          className: "broadcast-guide-btn"
        });
      });
    } else {
      raw.forEach(function (item) {
        out.push({
          key: item.key,
          label: item.label,
          url: officialApplyUrl(item.url),
          className: "broadcast-guide-btn"
        });
      });
    }
    var seen = {};
    var deduped = [];
    out.forEach(function (item) {
      if (!isSafeHttpUrl(item.url)) {
        return;
      }
      var finalUrl = String(item.url).trim();
      if (seen[finalUrl]) {
        return;
      }
      seen[finalUrl] = true;
      item.url = finalUrl;
      deduped.push(item);
    });
    return deduped;
  }

  // 안전한 외부 링크(새 탭, noopener noreferrer). http(s)가 아니면 null.
  function buildSafeExternalLink(label, url, className) {
    var targetUrl = typeof officialApplyUrl === "function" ? officialApplyUrl(url) : url;
    if (!isSafeHttpUrl(targetUrl)) {
      return null;
    }
    var a = document.createElement("a");
    a.href = targetUrl.trim();
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    if (className) {
      a.className = className;
    }
    return a;
  }

  // 방송·행사 공식 안내 영역을 렌더합니다.
  //  - 음악방송 대분류: 기존 2 안내(broadcastGuides) + 신규 음악방송 discoveryGuides
  //  - 기타 행사·방송 대분류: 신규 기타 discoveryGuides
  // (A) 회차별 모집 — 확인된 회차만(현재 0건이면 미확인 안내), 가이드는 여기에 합산하지 않음
  // (B) 방송·행사별 공식 안내 — 위 조건에 맞는 안내 카드 + 미확인 방송 표기
  // 대분류별 안내 카드 원본 목록(필터 전). 렌더와 결과 숫자가 같은 출처를 쓰도록 공유합니다.
  function guideSourceForMajor(majorKey) {
    var src;
    if (majorKey === "음악방송") {
      src = broadcastGuides().concat(discoveryGuidesForMajor("음악방송"));
      // 2026-12-19: '천만기인쇼'는 기타 행사·방송 화면에 그대로 두고,
      // 방송·방청 화면의 방청 안내 목록에도 보이게 합니다(한 화면에서 중복 없음).
      discoveryGuides().forEach(function (g) {
        if (!g || g.id !== "discovery-tvchosun-cheonmangisin") {
          return;
        }
        var exists = src.some(function (x) {
          return x && x.id === g.id;
        });
        if (!exists) {
          src.push(g);
        }
      });
    } else {
      src = discoveryGuidesForMajor("기타 행사·방송");
    }
    // 2026-11-20: '공식 종료' 명시 근거가 있는 안내만 숨깁니다(추정 금지).
    return src.filter(function (g) {
      return !isGuideOfficiallyEnded(g);
    });
  }

  // 2026-12-19: 검색 결과에 함께 보여 줄 방송·방청 안내.
  // broadcastGuides·discoveryGuides 모두에서 방송사·프로그램 이름 등이 맞는 안내만 고릅니다.
  // 가이드는 행사 건수에 합산하지 않습니다.
  function searchGuidesForQuery(query) {
    var q = compactGuideSearchText(query);
    if (q === "") {
      return [];
    }
    var out = [];
    var seen = {};
    function collect(list) {
      (list || []).forEach(function (guide) {
        if (!guide || isGuideOfficiallyEnded(guide)) {
          return;
        }
        if (guide.id) {
          if (seen[guide.id]) {
            return;
          }
          seen[guide.id] = true;
        }
        if (guideMatchesSearchQuery(guide, q)) {
          out.push(guide);
        }
      });
    }
    collect(broadcastGuides());
    collect(discoveryGuides());
    return out;
  }

  // 검색 결과(분류·홈 통합 검색)의 행사 목록 위에 맞는 방송·방청 안내 카드를 보여 줍니다.
  // 방송·방청/기타 행사·방송 화면은 이미 안내 영역이 있으므로 그 화면에서는 숨겨 중복을 막습니다.
  function renderSearchGuides() {
    if (!searchGuideArea) {
      return 0;
    }
    var q = normalizeQuery(state.query);
    var major = currentMajor();
    var guideMajorScreen =
      state.view === "browse" &&
      !state.searchCross &&
      (major.key === "음악방송" || major.key === "기타 행사·방송");
    if (state.view !== "browse" || q === "" || guideMajorScreen) {
      searchGuideArea.hidden = true;
      searchGuideArea.innerHTML = "";
      return 0;
    }
    var guides = searchGuidesForQuery(q);
    if (!guides.length) {
      searchGuideArea.hidden = true;
      searchGuideArea.innerHTML = "";
      return 0;
    }
    searchGuideArea.hidden = false;
    searchGuideArea.innerHTML = "";
    var heading = buildTextElement(
      "h3",
      "search-guide-heading summary-heading",
      tr("searchGuidesHeading", { value: guides.length })
    );
    heading.id = "search-guide-heading";
    searchGuideArea.appendChild(heading);
    var cards = document.createElement("div");
    cards.className = "broadcast-guide-cards search-guide-cards";
    guides.forEach(function (guide) {
      if (typeof guide.recordType === "string") {
        cards.appendChild(buildDiscoveryGuideCard(guide, discoveryGuideMajor(guide)));
      } else {
        cards.appendChild(buildBroadcastGuideCard(guide, "음악방송"));
      }
    });
    searchGuideArea.appendChild(cards);
    return guides.length;
  }

  // 안내 카드에 현재 선택한 장르·참여방식·검색어를 적용한 결과(렌더와 결과 숫자가 공유).
  function filterGuidesForMajor(source, majorKey, query) {
    var q = query === undefined || query === null ? normalizeQuery(state.query) : query;
    return source.filter(function (g) {
      // 기존 가이드는 broadcastProgram/participationTypes 로, 신규는 genres/otherTypes 로 좁힙니다.
      if (typeof g.recordType === "string") {
        return discoveryGuideMatchesFilters(g, majorKey, q);
      }
      return legacyGuideMatchesFilters(g, q);
    });
  }

  // ---------- 2026-12-19 B: 방청 안내 모집 상태 판정 ----------
  // guideRecruitState(guide, now) -> "open" | "soon" | "ended" | "check"
  // 상세(읽은 기간·마감 시각·확인 시각)는 guideRecruitInfo(guide, now)가 돌려줍니다.
  // 규칙: 공식 안내 글의 신청·접수·모집·응모 기간만 읽습니다. 공연일·녹화일·방송 시각·게시일은 기간으로 읽지 않습니다.
  // 해가 없는 날짜는 verifiedAt에 가장 가까운 해로 읽고, 모든 비교는 한국 시각 기준입니다.
  function recruitPad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function recruitKstMs(year, month, day, minutes) {
    var mm = minutes === null || minutes === undefined ? 0 : minutes;
    return Date.UTC(year, month - 1, day, Math.floor(mm / 60) - 9, mm % 60, 0);
  }

  function recruitKstParts(ms) {
    var d = new Date(ms + 9 * 3600000);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes()
    };
  }

  function recruitIsoFromMs(ms) {
    var p = recruitKstParts(ms);
    return p.year + "-" + recruitPad2(p.month) + "-" + recruitPad2(p.day);
  }

  function recruitClockFromMs(ms) {
    var p = recruitKstParts(ms);
    return recruitPad2(p.hour) + ":" + recruitPad2(p.minute);
  }

  function recruitClosestYear(month, day, baseYear, baseMs) {
    var best = null;
    for (var y = baseYear - 1; y <= baseYear + 1; y += 1) {
      var ms = recruitKstMs(y, month, day, 0);
      var diff = Math.abs(ms - baseMs);
      if (!best || diff < best.diff) {
        best = { year: y, diff: diff };
      }
    }
    return best ? best.year : baseYear;
  }

  function recruitFindDateTokens(text, baseMs, baseYear) {
    var out = [];
    var value = String(text || "");
    var re = /(?<![\d])(?:(\d{4})\s*[.\-\/년]\s*)?(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*일?(?!\d)/g;
    var m;
    while ((m = re.exec(value)) !== null) {
      var month = Number(m[2]);
      var day = Number(m[3]);
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        continue;
      }
      var explicitYear = m[1] ? Number(m[1]) : null;
      var year = explicitYear || recruitClosestYear(month, day, baseYear, baseMs);
      var checkDate = new Date(Date.UTC(year, month - 1, day));
      if (checkDate.getUTCMonth() !== month - 1 || checkDate.getUTCDate() !== day) {
        continue;
      }
      var end = m.index + m[0].length;
      var minutes = null;
      var hasTime = false;
      var after = value.slice(end);
      var tm = /^\s*(?:\([일월화수목금토]\)\s*)?(\d{1,2})\s*(?::|시)\s*(\d{2})?\s*분?/.exec(after);
      if (tm) {
        var hh = Number(tm[1]);
        var mm = tm[2] ? Number(tm[2]) : 0;
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
          minutes = hh * 60 + mm;
          hasTime = true;
          end += tm[0].length;
        }
      }
      out.push({
        index: m.index,
        end: end,
        year: year,
        month: month,
        day: day,
        minutes: minutes,
        hasTime: hasTime,
        explicitYear: !!explicitYear
      });
    }
    return out;
  }

  // 2026-12-19 수정 1: 시청자 위원회·서포터즈·사연·공모처럼 방청이 아닌 모집 글은 방청 상태 근거로 쓰지 않습니다.
  function recruitIsNonAudienceText(value) {
    return /시청자\s*위원회|서포터즈|사연|공모/.test(String(value || ""));
  }

  function recruitSanitizeAudienceText(text) {
    return String(text || "")
      .split(/(?<=[.!?。])\s+|\n+|·/)
      .map(function (part) {
        return part.trim();
      })
      .filter(function (part) {
        return part && !recruitIsNonAudienceText(part);
      })
      .join(" \n ");
  }

  function guideRecruitInfo(guide, nowInput) {
    var nowMs;
    if (nowInput instanceof Date) {
      nowMs = nowInput.getTime();
    } else if (typeof nowInput === "number") {
      nowMs = nowInput;
    } else if (typeof nowInput === "string" && nowInput) {
      nowMs = Date.parse(nowInput);
    } else {
      nowMs = Date.now();
    }
    if (!isFinite(nowMs)) {
      nowMs = Date.now();
    }
    var g = guide && typeof guide === "object" ? guide : {};
    var fields = [g.roundStatusNote, g.status, g.applyPeriod, g.periodNote].filter(function (v) {
      return typeof v === "string" && v.trim();
    });
    var text = fields.join(" \n ");
    var analysisText = recruitSanitizeAudienceText(text);
    var verifiedMs = g.verifiedAt ? Date.parse(g.verifiedAt) : NaN;
    var verifiedIso = isFinite(verifiedMs) ? recruitIsoFromMs(verifiedMs) : "";
    var baseMs = isFinite(verifiedMs) ? verifiedMs : nowMs;
    var baseParts = recruitKstParts(baseMs);
    var baseYear = baseParts.year;
    var periods = [];
    var seenPeriod = {};

    function addPeriod(period) {
      if (!period || !isFinite(period.endMs)) {
        return;
      }
      if (period.startMs !== null && period.startMs !== undefined && !isFinite(period.startMs)) {
        period.startMs = null;
      }
      var key = (period.startMs === null ? "" : period.startMs) + "|" + period.endMs + "|" + period.source;
      if (seenPeriod[key]) {
        return;
      }
      seenPeriod[key] = true;
      period.startIso = period.startMs === null ? "" : recruitIsoFromMs(period.startMs);
      period.endIso = recruitIsoFromMs(period.endMs);
      period.startClock = period.startMs === null ? "" : recruitClockFromMs(period.startMs);
      period.endClock = recruitClockFromMs(period.endMs);
      periods.push(period);
    }

    // 1) 구조화된 최신 모집 공지(latestRecruitNotice)의 시작·마감 시각.
    var notice = g.latestRecruitNotice;
    if (notice && typeof notice === "object" && !recruitIsNonAudienceText(notice.title)) {
      var noticeStart = notice.startsAt ? Date.parse(notice.startsAt) : NaN;
      var noticeEnd = notice.endsAt ? Date.parse(notice.endsAt) : NaN;
      if (isFinite(noticeEnd)) {
        addPeriod({
          startMs: isFinite(noticeStart) ? noticeStart : null,
          endMs: noticeEnd,
          hasStartTime: isFinite(noticeStart),
          hasEndTime: true,
          source: "notice",
          raw: String(notice.title || "latestRecruitNotice")
        });
      }
    }

    var tokens = recruitFindDateTokens(analysisText, baseMs, baseYear);

    // 2) 글 안의 명시적 기간(시작~마감). 신청·접수·모집·응모 글자가 가까이 있을 때만 기간으로 봅니다.
    var labelRe = /신청|접수|모집|응모/;
    for (var i = 0; i < tokens.length - 1; i += 1) {
      var a = tokens[i];
      var b = tokens[i + 1];
      var between = analysisText.slice(a.end, b.index);
      if (!/^\s*(?:~|～|∼|–|—|-)\s*$/.test(between)) {
        continue;
      }
      var contextBefore = analysisText.slice(Math.max(0, a.index - 28), a.index);
      var contextAfter = analysisText.slice(b.end, b.end + 12);
      if (!labelRe.test(contextBefore) && !labelRe.test(contextAfter)) {
        continue;
      }
      // 공연 기간·회차 목록(예: 2026.12.27~2027.02.28 일요일 ... 회차)은 신청 기간이 아닙니다.
      if (/^\s*(?:일요일|토요일|월요일|화요일|수요일|목요일|금요일|회차|녹화|공연|방송)/.test(contextAfter)) {
        continue;
      }
      var startMs = recruitKstMs(a.year, a.month, a.day, a.hasTime ? a.minutes : 0);
      var endMs = recruitKstMs(b.year, b.month, b.day, b.hasTime ? b.minutes : 23 * 60 + 59);
      if (endMs <= startMs && !b.explicitYear) {
        b.year += 1;
        endMs = recruitKstMs(b.year, b.month, b.day, b.hasTime ? b.minutes : 23 * 60 + 59);
      }
      addPeriod({
        startMs: startMs,
        endMs: endMs,
        hasStartTime: a.hasTime,
        hasEndTime: b.hasTime,
        source: "text",
        raw: analysisText.slice(a.index, b.end).trim()
      });
      i += 1;
    }

    // 3) 마감 시각만 적힌 글(예: "12.27 회차는 12.20 23:59, 2.28 회차는 2.21 23:59 마감입니다").
    //    '신청마감'은 끝난 표시로만 쓰고, '마감일 미표기' 같은 문구는 마감 시각이 아닙니다.
    var sentences = analysisText.split(/\n+|(?<=[.!?。])\s+/);
    sentences.forEach(function (sentence) {
      if (!/(?<!신청)마감(?!일)/.test(sentence)) {
        return;
      }
      var sentenceTokens = recruitFindDateTokens(sentence, baseMs, baseYear);
      sentenceTokens.forEach(function (tok) {
        var after = sentence.slice(tok.end, tok.end + 12);
        if (/^\s*신청\s*마감/.test(after)) {
          return;
        }
        // "2026.12.22 19:30 녹화는 신청 마감입니다"의 날짜는 녹화·공연 시각이지 신청 마감 시각이 아닙니다.
        if (/^\s*(?:\([일월화수목금토]\)\s*)?(?:공개\s*)?(?:녹화|방청|공연|방송|회차)/.test(after)) {
          return;
        }
        var immediate = /^\s*(?:까지\s*)?마감/.test(after);
        if (!(tok.hasTime || immediate)) {
          return;
        }
        var endMs = recruitKstMs(tok.year, tok.month, tok.day, tok.hasTime ? tok.minutes : 23 * 60 + 59);
        var duplicate = periods.some(function (p) {
          return p.source !== "deadline" && p.endMs === endMs;
        });
        if (duplicate) {
          return;
        }
        addPeriod({
          startMs: null,
          endMs: endMs,
          hasStartTime: false,
          hasEndTime: tok.hasTime,
          source: "deadline",
          raw: sentence.trim()
        });
      });
    });

    periods.sort(function (p1, p2) {
      return p1.endMs - p2.endMs;
    });

    var cleaned = analysisText
      .replace(/마감\s*일\s*(?:미표기|미확인|안\s*적힘|없음)/g, " ")
      .replace(/마감\s*시각\s*미확인/g, " ")
      .replace(/정확한\s*마감\s*시각\s*미확인/g, " ")
      .replace(/정확한\s*신청\s*기간\s*미확인/g, " ")
      .replace(/종료\s*일/g, " ");
    var hasClosedMarker = /신청\s*마감|접수\s*마감|모집\s*마감|마감\s*(?:되었|됐|입니다)|마감\s*표시|끝났|종료|종영/.test(cleaned);
    var hasActiveConflict = /언제나\s*방청\s*가능|상시\s*(?:접수|모집)|접수\s*중|모집\s*중|진행\s*중/.test(cleaned);
    var explicitEnded = g.officiallyEnded === true || g.guideEnded === true;
    var closedCheckedDate = String(g.recruitClosedCheckedAt || "").trim();
    var recruitClosedChecked =
      !!closedCheckedDate &&
      (isIsoDate(closedCheckedDate) || /^\d{4}-\d{2}-\d{2}[T ]/.test(closedCheckedDate));
    var programEnded = /종영/.test(cleaned) || explicitEnded;

    var openPeriods = periods.filter(function (p) {
      return nowMs < p.endMs && (p.startMs === null || nowMs >= p.startMs);
    });
    var futurePeriods = periods.filter(function (p) {
      return p.startMs !== null && nowMs < p.startMs && p.endMs > nowMs;
    });

    var state = "check";
    var deadlineMs = null;
    var deadlineHasTime = false;
    var soonStartMs = null;
    var soonStartHasTime = false;
    if (explicitEnded) {
      state = "ended";
    } else if (openPeriods.length) {
      state = "open";
      var openSorted = openPeriods.slice().sort(function (p1, p2) {
        return p1.endMs - p2.endMs;
      });
      deadlineMs = openSorted[0].endMs;
      deadlineHasTime = openSorted[0].hasEndTime === true;
    } else if (recruitClosedChecked) {
      state = "ended";
    } else if (futurePeriods.length) {
      state = "soon";
      var futureSorted = futurePeriods.slice().sort(function (p1, p2) {
        return p1.startMs - p2.startMs;
      });
      soonStartMs = futureSorted[0].startMs;
      soonStartHasTime = futureSorted[0].hasStartTime === true;
      deadlineMs = futureSorted[0].endMs;
      deadlineHasTime = futureSorted[0].hasEndTime === true;
    } else if (periods.length) {
      state = "ended";
      var endedSorted = periods.slice().sort(function (p1, p2) {
        return p2.endMs - p1.endMs;
      });
      deadlineMs = endedSorted[0].endMs;
      deadlineHasTime = endedSorted[0].hasEndTime === true;
    } else if (hasClosedMarker && !hasActiveConflict) {
      state = "ended";
    } else {
      state = "check";
    }

    var stale = false;
    if (isFinite(verifiedMs)) {
      stale = nowMs - verifiedMs > 7 * 24 * 3600000;
    }
    return {
      state: state,
      periods: periods,
      deadlineMs: deadlineMs,
      deadlineIso: deadlineMs === null ? "" : recruitIsoFromMs(deadlineMs),
      deadlineClock: deadlineMs === null ? "" : recruitClockFromMs(deadlineMs),
      deadlineHasTime: deadlineHasTime,
      soonStartMs: soonStartMs,
      soonStartIso: soonStartMs === null ? "" : recruitIsoFromMs(soonStartMs),
      soonStartClock: soonStartMs === null ? "" : recruitClockFromMs(soonStartMs),
      soonStartHasTime: soonStartHasTime,
      verifiedAt: isFinite(verifiedMs) ? g.verifiedAt : "",
      verifiedIso: verifiedIso,
      stale: stale,
      programEnded: programEnded,
      evidence: text
    };
  }

  function guideRecruitState(guide, nowInput) {
    return guideRecruitInfo(guide, nowInput).state;
  }

  function recruitFormatDay(iso) {
    if (!isIsoDate(iso)) {
      return String(iso || "");
    }
    var parts = iso.split("-");
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var date = new Date(Date.UTC(Number(parts[0]), month - 1, day));
    var weekdayKo = ["일", "월", "화", "수", "목", "금", "토"][date.getUTCDay()];
    var lang = typeof currentLang === "function" ? currentLang() : "ko";
    if (lang === "ko") {
      return month + "월 " + day + "일(" + weekdayKo + ")";
    }
    if (lang === "en") {
      var enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      var enDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return enMonths[month - 1] + " " + day + " (" + enDays[date.getUTCDay()] + ")";
    }
    if (lang === "ja") {
      var jaDays = ["日", "月", "火", "水", "木", "金", "土"];
      return month + "月" + day + "日（" + jaDays[date.getUTCDay()] + "）";
    }
    var zhDays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return month + "月" + day + "日（" + zhDays[date.getUTCDay()] + "）";
  }

  function recruitFormatMonthDay(iso) {
    if (!isIsoDate(iso)) {
      return String(iso || "");
    }
    var parts = iso.split("-");
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var lang = typeof currentLang === "function" ? currentLang() : "ko";
    if (lang === "ko") {
      return month + "월 " + day + "일";
    }
    if (lang === "en") {
      var enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return enMonths[month - 1] + " " + day;
    }
    return month + "月" + day + "日";
  }

  function recruitDeadlineText(info) {
    if (!info || !info.deadlineIso) {
      return "";
    }
    var out = recruitFormatDay(info.deadlineIso);
    if (info.deadlineHasTime && info.deadlineClock) {
      out += " " + info.deadlineClock;
    }
    return out;
  }

  function recruitStartText(info) {
    if (!info || !info.soonStartIso) {
      return "";
    }
    var out = recruitFormatDay(info.soonStartIso);
    if (info.soonStartHasTime && info.soonStartClock) {
      out += " " + info.soonStartClock;
    }
    return out;
  }

  function guideRecruitStatusTextFromInfo(info) {
    if (!info) {
      return tr("recruitCheckStatus");
    }
    if (info.state === "open") {
      return tr("recruitOpenUntil", { value: recruitDeadlineText(info) });
    }
    if (info.state === "soon") {
      return tr("recruitSoonFrom", { value: recruitStartText(info) });
    }
    if (info.state === "ended") {
      if (info.programEnded) {
        return tr("recruitProgramEnded");
      }
      if (info.deadlineIso) {
        return tr("recruitEndedAt", { value: recruitDeadlineText(info) });
      }
      return tr("recruitEndedNoDate");
    }
    return tr("recruitCheckStatus");
  }

  function guideRecruitStatusText(guide, nowInput) {
    return guideRecruitStatusTextFromInfo(guideRecruitInfo(guide, nowInput));
  }

  // 안내 카드 안의 상태 표시(배지·근거·확인일)를 만듭니다.
  function buildGuideRecruitStatusBlock(guide) {
    var info = guideRecruitInfo(guide, new Date());
    var wrap = document.createElement("div");
    wrap.className = "guide-recruit-status recruit-state-" + info.state;
    wrap.setAttribute("data-recruit-state", info.state);
    wrap.appendChild(
      buildTextElement(
        "span",
        "guide-recruit-badge recruit-state-" + info.state,
        guideRecruitStatusTextFromInfo(info)
      )
    );
    if (info.stale && (info.state === "open" || info.state === "soon")) {
      wrap.appendChild(buildTextElement("p", "guide-recruit-recheck", tr("recruitRecheck")));
    }
    if (info.verifiedIso) {
      wrap.appendChild(
        buildTextElement(
          "p",
          "guide-recruit-verified",
          tr("recruitVerifiedOn", { value: recruitFormatMonthDay(info.verifiedIso) })
        )
      );
    }
    return wrap;
  }

  // 검색 결과·내 목록처럼 묶지 않는 곳에서 쓰는 상태 배지 하나.
  function buildGuideRecruitBadge(guide) {
    var info = guideRecruitInfo(guide, new Date());
    var badge = buildTextElement(
      "span",
      "guide-recruit-badge recruit-state-" + info.state,
      guideRecruitStatusTextFromInfo(info)
    );
    badge.setAttribute("data-recruit-state", info.state);
    return badge;
  }

  if (typeof window !== "undefined") {
    window.guideRecruitState = guideRecruitState;
    window.guideRecruitInfo = guideRecruitInfo;
    window.guideRecruitStatusText = guideRecruitStatusText;
  }

  // 방청 회차(행사 기록)의 신청 상태·마감 정보.
  //  - 신청 마감이라고 statusLabel·신청 기간에 분명히 적히면 시각이 없어도 끝난 것입니다.
  //    ('마감시각 미확인'·'마감일 미확인'은 끝난 것이 아닙니다.)
  function eventRoundAudienceText(event) {
    var parts = [];
    if (event && event.statusLabel) {
      parts.push(String(event.statusLabel));
    }
    var schedule = event && Array.isArray(event.schedule) ? event.schedule : [];
    schedule.forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "");
      if (/신청|접수|모집|응모|예매|티켓|기간|마감/.test(label)) {
        parts.push(String(row.value || ""));
      }
    });
    return parts.join(" \n ");
  }

  function eventRecruitDeadlineInfo(event, nowMs) {
    var now = isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    if (typeof window.guideEventApplicationInfo === "function") {
      var shared = window.guideEventApplicationInfo(event, new Date(now));
      var sharedDeadline =
        shared.deadlineMs === null || shared.deadlineMs === undefined ? null : shared.deadlineMs;
      var sharedOpen = !shared.ended && (shared.openSignal || (sharedDeadline !== null && sharedDeadline >= now));
      return {
        ended: !!shared.ended,
        deadlineMs: sharedDeadline,
        deadlineHasTime: !!shared.deadlineHasTime,
        closedText: !!shared.closedText,
        openSignal: sharedOpen
      };
    }
    var deadlineMs = null;
    var deadlineHasTime = false;
    if (event && typeof window.guideScheduleCollectionItems === "function") {
      var items = [];
      try {
        items = window.guideScheduleCollectionItems(event) || [];
      } catch (err) {
        items = [];
      }
      var closes = items.filter(function (row) {
        return row && row.kind === "close" && isIsoDate(row.iso);
      });
      closes.forEach(function (row) {
        var hasClock =
          row.minutes !== null && row.minutes !== undefined && isFinite(Number(row.minutes));
        var minutes = hasClock ? Number(row.minutes) : 23 * 60 + 59;
        var ms = recruitKstMs(
          Number(row.iso.slice(0, 4)),
          Number(row.iso.slice(5, 7)),
          Number(row.iso.slice(8, 10)),
          minutes
        );
        if (deadlineMs === null || ms > deadlineMs) {
          deadlineMs = ms;
          deadlineHasTime = hasClock;
        }
      });
    }
    var cleaned = eventRoundAudienceText(event)
      .replace(/정확한\s*마감\s*시각\s*미확인/g, " ")
      .replace(/마감\s*시각\s*미확인/g, " ")
      .replace(/마감\s*일\s*미확인/g, " ")
      .replace(/마감일\s*미확인/g, " ")
      .replace(/마감일\s*미표기/g, " ")
      .replace(/정확한\s*신청\s*기간\s*미확인/g, " ");
    var closedText = /신청\s*마감|접수\s*마감|모집\s*마감|응모\s*마감|예매\s*마감|판매\s*마감/.test(cleaned);
    var openSignal =
      /신청\s*가능|접수\s*가능|모집\s*중|예매\s*가능|판매\s*중|예매\s*중|접수\s*중/.test(cleaned) ||
      (deadlineMs !== null && deadlineMs >= now);
    var ended = closedText || (deadlineMs !== null && deadlineMs < now);
    return {
      ended: ended,
      deadlineMs: deadlineMs,
      deadlineHasTime: deadlineHasTime,
      closedText: closedText,
      openSignal: openSignal
    };
  }

  function eventRecruitDeadlineMs(event) {
    var info = eventRecruitDeadlineInfo(event, Date.now());
    return info.deadlineMs;
  }

  function eventRoundSortInfo(event, nowMs) {
    var info = eventRecruitDeadlineInfo(event, nowMs);
    var statusText = String((event && event.statusLabel) || "");
    var open =
      !info.ended &&
      (info.openSignal ||
        /신청\s*가능|접수\s*가능|공식\s*목록\s*신청가능/.test(statusText));
    var rank = 2;
    if (open && info.deadlineMs !== null && info.deadlineMs >= nowMs) {
      rank = 0;
    } else if (open) {
      rank = 1;
    }
    return {
      rank: rank,
      deadline: info.deadlineMs === null ? Infinity : info.deadlineMs,
      start: String((event && event.startDate) || "9999-99-99")
    };
  }

  function renderBroadcastGuides() {
    if (!broadcastGuideArea) {
      return;
    }
    broadcastGuideArea.innerHTML = "";
    var major = currentMajor();
    var isMusic = major.kind === "events" && major.key === "음악방송";
    var isOther = major.kind === "events" && major.key === "기타 행사·방송";
    if (!isMusic && !isOther) {
      broadcastGuideArea.hidden = true;
      return;
    }
    broadcastGuideArea.hidden = false;

    var query = normalizeQuery(state.query);
    var guides = filterGuidesForMajor(guideSourceForMajor(major.key), major.key, query);
    var recruitEvents = majorRecruitEvents();
    var nowMs = Date.now();
    var roundsLabel = "방청 회차";
    var guidesLabel = "프로그램 안내";
    var guideDetailHeading = isOther ? "행사·방송 안내" : guidesLabel;

    // 2026-12-19 B: 안내를 신청 가능(open·soon) / 확인 필요(check) / 모집 끝남(ended)으로 나눕니다.
    var openGuides = [];
    var soonGuides = [];
    var checkGuides = [];
    var endedGuides = [];
    guides.forEach(function (guide) {
      var info = guideRecruitInfo(guide, nowMs);
      if (info.state === "open") {
        openGuides.push({ guide: guide, info: info });
      } else if (info.state === "soon") {
        soonGuides.push({ guide: guide, info: info });
      } else if (info.state === "ended") {
        endedGuides.push(guide);
      } else {
        checkGuides.push(guide);
      }
    });
    openGuides.sort(function (a, b) {
      return (a.info.deadlineMs || 0) - (b.info.deadlineMs || 0);
    });
    soonGuides.sort(function (a, b) {
      return (a.info.soonStartMs || 0) - (b.info.soonStartMs || 0);
    });
    var openGroupGuides = openGuides
      .map(function (item) {
        return item.guide;
      })
      .concat(
        soonGuides.map(function (item) {
          return item.guide;
        })
      );

    var activeRounds = [];
    var endedRounds = [];
    recruitEvents.forEach(function (event) {
      var roundInfo = eventRecruitDeadlineInfo(event, nowMs);
      if (roundInfo.ended) {
        endedRounds.push(event);
      } else {
        activeRounds.push(event);
      }
    });
    activeRounds.sort(function (a, b) {
      var sa = eventRoundSortInfo(a, nowMs);
      var sb = eventRoundSortInfo(b, nowMs);
      if (sa.rank !== sb.rank) {
        return sa.rank - sb.rank;
      }
      if (sa.deadline !== sb.deadline) {
        return sa.deadline - sb.deadline;
      }
      if (sa.start !== sb.start) {
        return sa.start < sb.start ? -1 : 1;
      }
      return 0;
    });

    var jumpNav = document.createElement("nav");
    jumpNav.className = "broadcast-guide-jump";
    jumpNav.setAttribute("aria-label", "안내 구역 바로 가기");
    var jumpRounds = document.createElement("button");
    jumpRounds.type = "button";
    jumpRounds.className = "broadcast-guide-jump-btn";
    jumpRounds.textContent = roundsLabel + " " + activeRounds.length + "건";
    jumpRounds.addEventListener("click", function (ev) {
      ev.preventDefault();
      var target =
        document.getElementById("broadcast-rounds-heading") ||
        document.getElementById("recruit-group-heading-ended") ||
        document.getElementById("broadcast-guides-heading");
      focusBelowHeader(target);
    });
    var jumpGuides = document.createElement("button");
    jumpGuides.type = "button";
    jumpGuides.className = "broadcast-guide-jump-btn";
    jumpGuides.textContent = guidesLabel + " " + guides.length + "건";
    jumpGuides.addEventListener("click", function (ev) {
      ev.preventDefault();
      focusBelowHeader(document.getElementById("broadcast-guides-heading"));
    });
    jumpNav.appendChild(jumpRounds);
    jumpNav.appendChild(jumpGuides);
    if ((activeRounds.length || endedRounds.length) && guides.length) broadcastGuideArea.appendChild(jumpNav);

    var topSummary = document.createElement("section");
    topSummary.className = "broadcast-summary";
    topSummary.setAttribute("aria-label", "방송·행사 요약");

    var roundsGroup = document.createElement("div");
    roundsGroup.className = "broadcast-summary-group";
    var roundsHeading = buildTextElement("h3", "broadcast-summary-heading summary-heading", roundsLabel);
    roundsHeading.id = "broadcast-rounds-heading";
    roundsHeading.tabIndex = -1;
    roundsGroup.appendChild(roundsHeading);
    if (activeRounds.length) {
      var roundsList = document.createElement("ul");
      roundsList.className = "summary-list broadcast-guide-event-list";
      activeRounds.forEach(function (event) {
        roundsList.appendChild(buildEventSummaryRow(event, "broadcast-guide-event-item"));
      });
      roundsGroup.appendChild(roundsList);
    }
    if (activeRounds.length) topSummary.appendChild(roundsGroup);

    if (!isMusic) {
      var guidesGroup = document.createElement("div");
      guidesGroup.className = "broadcast-summary-group";
      var guidesHeading = buildTextElement(
        "h3",
        "broadcast-summary-heading summary-heading",
        guidesLabel
      );
      guidesHeading.id = "broadcast-guides-summary-heading";
      guidesGroup.appendChild(guidesHeading);
      if (guides.length > 0) {
        var guideSummaryList = document.createElement("ul");
        guideSummaryList.className = "summary-list";
        guides.forEach(function (guide) {
          guideSummaryList.appendChild(buildGuideSummaryRow(guide));
        });
        guidesGroup.appendChild(guideSummaryList);
      } else {
        guidesGroup.appendChild(buildTextElement("p", "home-empty", "등록된 안내가 없습니다."));
      }
      topSummary.appendChild(guidesGroup);
    }
    if (topSummary.childElementCount) broadcastGuideArea.appendChild(topSummary);

    var box = document.createElement("section");
    box.className = "broadcast-guide";
    var head = document.createElement("div");
    head.className = "broadcast-guide-head";
    var boxTitle = buildTextElement("h3", "broadcast-guide-title", guideDetailHeading);
    boxTitle.id = "broadcast-guides-heading";
    boxTitle.tabIndex = -1;
    head.appendChild(boxTitle);
    box.appendChild(head);

    function appendGuideCard(container, guide) {
      container.appendChild(
        typeof guide.recordType === "string"
          ? buildDiscoveryGuideCard(guide, major.key)
          : buildBroadcastGuideCard(guide, major.key)
      );
    }

    function buildRecruitGroup(groupKey, titleText, groupGuides, groupRounds, collapsible) {
      var section = document.createElement("section");
      section.className = "recruit-group recruit-group-" + groupKey;
      section.setAttribute("data-recruit-group", groupKey);
      var panelId = "recruit-group-panel-" + groupKey;
      var content = document.createElement("div");
      content.className = "recruit-group-content";
      if (collapsible) {
        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "recruit-group-toggle";
        toggle.id = "recruit-group-heading-" + groupKey;
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", panelId);
        toggle.textContent = titleText;
        section.appendChild(toggle);
        content.id = panelId;
        content.className += " recruit-group-panel is-collapsed";
        toggle.addEventListener("click", function () {
          var isOpen = toggle.getAttribute("aria-expanded") === "true";
          toggle.setAttribute("aria-expanded", isOpen ? "false" : "true");
          content.classList.toggle("is-collapsed", isOpen);
        });
      } else {
        var heading = buildTextElement("h4", "recruit-group-title", titleText);
        heading.id = "recruit-group-heading-" + groupKey;
        section.appendChild(heading);
        if (groupKey === "check") {
          section.appendChild(buildTextElement("p", "recruit-group-hint", tr("recruitGroupCheckHint")));
        }
      }
      if (groupRounds && groupRounds.length) {
        content.appendChild(buildTextElement("h5", "recruit-group-subtitle", "방청 회차"));
        var roundsList = document.createElement("ul");
        roundsList.className = "summary-list recruit-ended-rounds";
        groupRounds.forEach(function (event) {
          roundsList.appendChild(buildEventSummaryRow(event, "broadcast-guide-event-item"));
        });
        content.appendChild(roundsList);
      }
      if (groupGuides && groupGuides.length) {
        var cards = document.createElement("div");
        cards.className = "broadcast-guide-cards";
        groupGuides.forEach(function (guide) {
          appendGuideCard(cards, guide);
        });
        content.appendChild(cards);
      }
      section.appendChild(content);
      return section;
    }

    var groupsRoot = document.createElement("div");
    groupsRoot.className = "recruit-groups";
    if (openGroupGuides.length) {
      groupsRoot.appendChild(
        buildRecruitGroup(
          "open",
          tr("recruitGroupOpen", { value: openGroupGuides.length }),
          openGroupGuides,
          [],
          false
        )
      );
    }
    if (checkGuides.length) {
      groupsRoot.appendChild(
        buildRecruitGroup(
          "check",
          tr("recruitGroupCheck", { value: checkGuides.length }),
          checkGuides,
          [],
          false
        )
      );
    }
    var endedTotal = endedGuides.length + endedRounds.length;
    if (endedTotal) {
      groupsRoot.appendChild(
        buildRecruitGroup(
          "ended",
          tr("recruitGroupEnded", { value: endedTotal }),
          endedGuides,
          endedRounds,
          true
        )
      );
    }
    if (!groupsRoot.childElementCount) {
      groupsRoot.appendChild(buildTextElement("p", "home-empty", "등록된 안내가 없습니다."));
    }
    box.appendChild(groupsRoot);
    broadcastGuideArea.appendChild(box);
  }

  // 기존 음악방송 가이드(broadcastProgram/participationTypes) 필터.
  // 새로 추가한 KBS 등 broadcastGuides 도 이 경로로 들어오므로, 검색어(query)가 있으면
  // discoveryGuideText(g) 로 다른 안내와 동일하게 검색어를 적용합니다(빈 값이면 전체 유지).
  function legacyGuideMatchesFilters(g, query) {
    if (state.genre !== "all") {
      // 새 pill(KBS 가요무대/KBS 열린음악회)은 안내 카드 id 로만 매칭합니다.
      var guideIds = BROADCAST_PROGRAM_GUIDE_IDS[state.genre];
      if (guideIds) {
        if (guideIds.indexOf(g.id) === -1) {
          return false;
        }
      } else if (normalizeGenreName(g.broadcastProgram) !== normalizeGenreName(state.genre)) {
        return false;
      }
    }
    // 참여방식 필터는 제거했습니다(participationTypes 는 카드 배지로만 유지).
    if (query && query !== "") {
      if (!guideMatchesSearchQuery(g, query)) {
        return false;
      }
    }
    return true;
  }

  function guideApplyMethodText(guide) {
    var text = String(guide.applyMethod || "");
    if (/^SBS Player 앱/.test(text)) return "SBS Player 앱에서 방청 신청, 당첨 확인, 입장이 가능합니다.";
    if (/^공식 시청자위원회/.test(text)) return "시청자위원회와 방청 게시판에서 모집 일정을 확인하세요.";
    if (/^KBS 회원 로그인/.test(text)) return "KBS에 로그인해 회차를 선택하세요. 당첨 여부는 ‘방청 확인/취소’에서 확인할 수 있습니다.";
    return text;
  }

  function guideHeading(guide) {
    var name = guide.broadcastName || guide.title || guide.broadcastProgram || "";
    var station = guide.broadcasterLabel || guide.broadcaster;
    if (station && !name.includes(station)) name = station + " " + name;
    var head = document.createElement("div");
    head.className = "broadcast-guide-card-head";
    head.appendChild(buildTextElement("h4", "broadcast-guide-name", name));
    return head;
  }

  // 방송별 공식 신청 안내 카드 1개.
  // majorKey는 이 카드가 속한 대분류(대체 그림의 분류 기준). 기본은 '음악방송'.
  function buildBroadcastGuideCard(guide, majorKey) {
    var card = document.createElement("article");
    card.className = "broadcast-guide-card";
    if (guide && guide.id) {
      card.setAttribute("data-guide-id", guide.id);
    }
    card.appendChild(
      buildMediaFigure(guide, "event-poster event-poster-guide", false, majorKey || "음악방송")
    );

    card.appendChild(guideHeading(guide));
    if (guide && guide.id) {
      var legacyRecruitInfo = guideRecruitInfo(guide, new Date());
      card.setAttribute("data-recruit-state", legacyRecruitInfo.state);
    }
    card.appendChild(buildGuideRecruitStatusBlock(guide));

    if (guide.applyMethod) {
      card.appendChild(
        buildTextElement("p", "broadcast-guide-method", guideApplyMethodText(guide))
      );
    }

    var actions = document.createElement("div");
    actions.className = "broadcast-guide-actions";
    guideActionLinkModels(guide).forEach(function (item) {
      var link = buildSafeExternalLink(item.label, item.url, item.className);
      if (link) {
        actions.appendChild(link);
      }
    });
    var guideFavoriteBtn =
      typeof buildGuideFavoriteButton === "function"
        ? buildGuideFavoriteButton(guide, "guide-favorite-btn")
        : null;
    if (guideFavoriteBtn) {
      actions.appendChild(guideFavoriteBtn);
    }
    if (actions.children.length > 0) {
      card.appendChild(actions);
    }

    return card;
  }

  // 신규 방송·기타 행사 안내 카드 1개(discoveryGuides 레코드).
  function buildDiscoveryGuideCard(guide, majorKey) {
    var card = document.createElement("article");
    card.className = "broadcast-guide-card";
    if (guide && guide.id) {
      card.setAttribute("data-guide-id", guide.id);
    }
    card.appendChild(
      buildMediaFigure(guide, "event-poster event-poster-guide", false, majorKey || "기타 행사·방송")
    );

    card.appendChild(guideHeading(guide));
    if (guide && guide.id) {
      var discoveryRecruitInfo = guideRecruitInfo(guide, new Date());
      card.setAttribute("data-recruit-state", discoveryRecruitInfo.state);
    }
    card.appendChild(buildGuideRecruitStatusBlock(guide));

    if (guide.applyMethod && guide.applyMethodConfirmed === true) {
      card.appendChild(
        buildTextElement("p", "broadcast-guide-method", guideApplyMethodText(guide))
      );
    }

    var actions = document.createElement("div");
    actions.className = "broadcast-guide-actions";
    guideActionLinkModels(guide).forEach(function (item) {
      var link = buildSafeExternalLink(item.label, item.url, item.className);
      if (link) {
        actions.appendChild(link);
      }
    });
    var discoveryFavoriteBtn =
      typeof buildGuideFavoriteButton === "function"
        ? buildGuideFavoriteButton(guide, "guide-favorite-btn")
        : null;
    if (discoveryFavoriteBtn) {
      actions.appendChild(discoveryFavoriteBtn);
    }
    if (actions.children.length > 0) {
      card.appendChild(actions);
    }
    return card;
  }

  // 대분류 버튼(콘서트/연극/뮤지컬/페스티벌/클래식/팬미팅/음악방송/기타 행사·방송)을 한 열로 만들고, 선택된 버튼 바로 뒤에 그 대분류의
  // 소분류(장르/분야/가수·주체) 패널을 붙입니다. 다른 대분류를 고르면 패널이
  // 해당 버튼 아래로 이동합니다. DOM은 매 선택마다 다시 만들어 위치가 어긋나지 않게 합니다.
  // 패널에는 고유 id를 주고, 부모 버튼은 aria-expanded/aria-controls로 그 패널을 가리킵니다.

  // 선택 후 재생성 때 되돌릴 포커스 대상(정확한 data 키). 예: {kind:"major", value:"공연"}.
  var pendingFocus = null;

  function focusKeyAttr(kind) {
    if (kind === "major") {
      return "data-major";
    }
    if (kind === "genre") {
      return "data-genre";
    }
    return "data-minor";
  }

  // 재생성 뒤 직전 포커스 대상 버튼을 찾아 초점을 복구합니다(키보드 Tab/Enter 계속 사용).
  function restoreFocus() {
    if (!pendingFocus) {
      return;
    }
    var kind = pendingFocus.kind;
    var value = pendingFocus.value;
    // 2026-11-21: 공연 상태 칩은 '.filter-btn'이 아니라 '.home-status-chip'입니다(별도 처리).
    if (kind === "browse-status") {
      var chips = document.querySelectorAll(".home-status-chip[data-browse-status]");
      var chip = null;
      Array.prototype.some.call(chips, function (btn) {
        if (btn.getAttribute("data-browse-status") === value) {
          chip = btn;
          return true;
        }
        return false;
      });
      pendingFocus = null;
      if (chip && typeof chip.focus === "function") {
        chip.focus();
      }
      return;
    }
    var attr = focusKeyAttr(kind);
    var target = null;
    var selector = ".filter-btn[" + attr + "]";
    var buttons = document.querySelectorAll(selector);
    Array.prototype.some.call(buttons, function (btn) {
      if (btn.getAttribute(attr) === value) {
        target = btn;
        return true;
      }
      return false;
    });
    // 사이드바에서 큰 분류 버튼을 없앴으므로, kind가 major인데 사이드에 대상이 없으면
    // 상단 주메뉴 탭(primary-tab[data-nav]) 중 같은 값으로 초점을 되돌립니다.
    if (!target && kind === "major") {
      var tabs = document.querySelectorAll(".primary-tab[data-nav]");
      Array.prototype.some.call(tabs, function (tab) {
        if (tab.getAttribute("data-nav") === value) {
          target = tab;
          return true;
        }
        return false;
      });
    }
    pendingFocus = null;
    if (target && typeof target.focus === "function") {
      target.focus();
    }
  }

  // 사이드바(#major-filters)에는 큰 분류 5버튼을 더 이상 만들지 않습니다.
  // 상단 주메뉴(nav.primary-nav)가 큰 분류 이동을 담당하고, 사이드는 "현재 분류의
  // 세부 필터"만 보여줍니다. 기존 sub-panel-id 규칙과 선택/해제/상태 초기화는 유지합니다.
  function buildMajorButtons() {
    if (!majorFilters) {
      return;
    }
    majorFilters.innerHTML = "";
    var group = currentMajor();
    if (!group) {
      return;
    }
    var wrapper = document.createElement("div");
    wrapper.className = "major-filter-group";
    var panel = buildSubPanel(group);
    if (panel) {
      panel.id = "sub-panel-" + panelSlug(group.key);
      wrapper.appendChild(panel);
    }
    majorFilters.appendChild(wrapper);
    // 2026-12-13 디자인 적용: 하위 필터 패널이 없는 탭(뮤지컬·연극 등)은
    // 빈 사이드바를 화면에서 접고 본문이 전체 폭을 쓰게 합니다.
    // 2026-12-19 사용자 요청: '기타 행사·방송'은 사이드바를 아예 쓰지 않으므로
    // (PC·휴대폰 모두) 사이드바를 완전히 숨기고 빈 자리도 남기지 않습니다.
    var shell = document.getElementById("browse-shell");
    var hideSidebar = isSidebarHiddenMajor(group.key);
    if (shell) {
      shell.classList.toggle("sidebar-empty", !panel || hideSidebar);
      shell.classList.toggle("sidebar-hidden", hideSidebar);
    }
  }

  // 사이드바를 통째로 쓰지 않는 대분류(PC·휴대폰 모두 숨기고 본문이 전체 폭을 씁니다).
  //  - '기타 행사·방송': 하위분류·방송사 필터 대신 상단 안내 카드와 목록을 씁니다.
  //  - '팬미팅': 위쪽 대분류 펼침 목록(분야·팬사인회 고르기)은 그대로 두고 사이드바만 없앱니다.
  //  - 이 대분류에서 이전에 고른 하위 필터가 남아 있어도 목록은 그대로 보이며,
  //    조건칩/초기화로 빠져나올 수 있습니다(필터 선택 상태는 지우지 않음).
  function isSidebarHiddenMajor(key) {
    return key === "기타 행사·방송" || key === "팬미팅";
  }

  // id에 쓸 수 있도록 대분류 key를 안전한 문자열로 바꿉니다(공연→gongyeon 등 한글은 그대로 허용).
  function panelSlug(text) {
    return String(text).replace(/[^0-9a-zA-Z가-힣_-]/g, "-");
  }

  // 소분류 패널(장르 + 가수·주체 또는 분야)을 만듭니다.
  // 장르/분야 제목은 화면에 보이지 않게 하고(접근성 sr-only만 유지) 아이콘 목록이
  // 부모 버튼 바로 밑에서 시작하게 합니다. 가수·주체 제목만 작게 표시합니다.
  function buildSubPanel(group) {
    if (!group) {
      return null;
    }
    var cls = classificationForMajor(group.key);
    if (!cls || cls.options.length === 0) {
      return null;
    }
    var panel = document.createElement("div");
    panel.className = "sub-panel";
    // 현재 분류의 세부 필터 축 제목은 작은 맥락 제목으로 "보이게" 표시합니다.
    panel.appendChild(buildPanelTitle(cls.title, false));

    // 2026-11-20: 팬미팅은 '팬사인회'(행사 형식, 특수 필터)를 직업 8종 맨 앞이 아니라
    // '스포츠·e스포츠' 바로 뒤·'기타'(기타·분야 미확인) 바로 앞에 둡니다.
    // 내부 키(FANSIGN_GENRE_KEY)와 매칭 로직은 그대로이고, 위치와 표시 라벨만 바뀝니다.
    if (group.key === "팬미팅") {
      var axisBox = document.createElement("div");
      axisBox.className = "filters filters-sub";
      axisBox.setAttribute("role", "group");
      axisBox.setAttribute("aria-label", cls.title + " 소분류");
      var fanOptions = cls.options;
      var fanLast = fanOptions.length - 1; // 마지막 = '기타·분야 미확인'(미확인/기타 필터)
      fanOptions.forEach(function (value, index) {
        // '기타'(마지막) 바로 앞에 팬사인회 pill 을 끼워 넣습니다.
        // 별도 박스 대신 같은 flex 목록에 두고, 기존 'filters-fansign' 클래스(스타일 훅)를
        // 버튼 자체에 붙여 보존합니다(자산·폭 규칙 그대로, 레이아웃 깨짐 없음).
        if (index === fanLast) {
          var fansignBtn = buildGenreButton(FANSIGN_GENRE_KEY, FANSIGN_GENRE_KEY);
          fansignBtn.className += " filters-fansign";
          axisBox.appendChild(fansignBtn);
        }
        axisBox.appendChild(
          buildGenreButton(value, displayAxisLabelForMajor(group.key, value))
        );
      });
      panel.appendChild(axisBox);
      return panel;
    }

    // 1) 대분류별 분류 축(공연종류/직업분야/음악프로그램) 칩.
    var axisBox2 = document.createElement("div");
    axisBox2.className = "filters filters-sub";
    axisBox2.setAttribute("role", "group");
    axisBox2.setAttribute("aria-label", cls.title + " 소분류");
    cls.options.forEach(function (value) {
      axisBox2.appendChild(
        buildGenreButton(value, displayAxisLabelForMajor(group.key, value))
      );
    });
    panel.appendChild(axisBox2);

    // 2) 참여방식 필터는 사용자 요청으로 화면에서 완전히 제거했습니다.
    //    음악방송은 두 번째 축(participationTypes)을 내부적으로 계속 보유하므로
    //    (아래 가수·주체 블록이 음악방송에 잘못 열리지 않도록) 여기서는 아무 것도 그리지 않습니다.
    //    자료의 participationTypes(source metadata)는 카드 근거 배지로만 유지됩니다.
    // 3) 하위 분류를 골라도 그 아래에 인물·공연 이름 목록은 만들지 않습니다(모든 분류·화면 폭).
    return panel;
  }

  // srOnly가 true면 제목을 화면에서 숨기고 접근성 텍스트로만 유지합니다.
  // (요청: 장르/분야 텍스트 제목도 화면에 보이지 않게)
  function buildPanelTitle(text, srOnly) {
    var p = document.createElement("p");
    p.className = srOnly ? "sub-title sub-title-sr" : "sub-title";
    if (!srOnly) {
      // 가수·주체 제목은 작은 라벨로 표시합니다.
      p.appendChild(buildIconSpan("panel-icon", "•"));
    }
    p.appendChild(buildTextElement("span", "panel-title-text", text));
    return p;
  }

  function buildMajorSelect() {
    majorSelect.innerHTML = "";
    MAJOR_GROUPS.forEach(function (group) {
      var option = document.createElement("option");
      option.value = group.key;
      option.textContent = genreLabel(group.key);
      majorSelect.appendChild(option);
    });
    majorSelect.value = state.major;
  }

  function setMajor(key) {
    // 유틸리티 탭에서 같은 대분류를 눌러 검색 뷰로 되돌아오는 경우에는
    // 기존 장르·소분류 선택을 유지합니다(가능한 경우 유지 규칙).
    // 다른 대분류를 고를 때만 기존 초기화 규칙을 적용합니다.
    var isReturnToSameMajor = state.view !== "browse" && state.major === key;
    // 분류 버튼 클릭은 항상 검색 뷰로 복귀합니다.
    state.view = "browse";
    state.major = key;
    // 분류를 명시적으로 고르면 통합(cross) 검색을 끕니다.
    state.searchCross = false;
    if (!isReturnToSameMajor) {
      state.genre = "all";
      state.minor = "all";
      state.selectedId = null;
      state.venueName = null;
      state.browseStatus = "all"; // 2026-11-21: 분류를 바꾸면 상태 필터도 초기화.
    }
    if (majorSelect) {
      majorSelect.value = key;
    }
    // 버튼·소분류 패널을 다시 그려, 패널이 선택한 버튼 바로 아래로 이동하게 합니다.
    // 재생성 후 선택한 새 버튼으로 초점을 되돌립니다(키보드 Tab/Enter 계속 사용).
    pendingFocus = { kind: "major", value: key };
    buildMajorButtons();
    restoreFocus();
    syncUtilityButtons();
    applyView();
    applyTheme();
    renderTitlesAndAreas();
    renderAllResults();
    syncHashFromState(false);
  }

  // ---- 유틸리티 탭(알림/업데이트/안내) 뷰 전환 ----
  // 주요 분류(major/genre/minor/query)와 선택·메모 상태는 뷰 전환만으로 초기화하지 않습니다.
  // 대분류/유틸리티 탭 표시 라벨(현재 화면 언어).
  function utilityTabLabel(view) {
    if (view === "push") {
      return tr("alerts");
    }
    if (view === "updates") {
      return tr("updates");
    }
    if (view === "collections") {
      return tr("collections");
    }
    if (view === "saved") {
      return tr("saved");
    }
    return tr("guide");
  }

  function buildUtilityButtonNode(tab) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "filter-btn utility-btn" + (tab.view === state.view ? " is-active" : "");
    button.setAttribute("data-view", tab.view);
    button.setAttribute("aria-pressed", tab.view === state.view ? "true" : "false");
    button.setAttribute("aria-controls", tab.id);
    // 유틸리티 탭도 고정 글리프의 색 벡터(SVG data URI)를 우선 사용하고,
    // 없으면 로컬 SVG 파일, 그것도 없으면 텍스트 글리프로 표시합니다. 접근성 라벨 유지.
    if (tab.glyph && svgIconDataUri(tab.glyph)) {
      button.appendChild(buildIconSpan("utility-icon", tab.glyph));
    } else if (UTILITY_ICON[tab.view]) {
      button.appendChild(buildIconImage("utility-icon tab-icon", UTILITY_ICON[tab.view]));
    } else {
      button.appendChild(buildIconSpan("utility-icon", tab.glyph));
    }
    button.appendChild(
      buildTextElement("span", "filter-label", utilityTabLabel(tab.view))
    );
    button.addEventListener("click", function () {
      setView(tab.view);
    });
    return button;
  }

  // 2026-12-20: 상단 버튼 순서를 화면 폭에 맞춥니다.
  //  - PC: 로고 · 찾기 · 알림 설정 · 내 목록 · 언어 · 색 모드
  //  - 휴대폰(760px 이하): 첫 줄 로고 · 색 모드, 둘째 줄 찾기(전체 폭),
  //    셋째 줄 알림 설정 · 내 목록 · 언어
  // 보이는 순서와 Tab 이동 순서가 같도록 실제 DOM 순서를 바꿉니다.
  function syncTopbarOrder() {
    var inner = document.querySelector(".topbar-inner");
    if (!inner) {
      return;
    }
    var brand = inner.querySelector(".brand");
    var topSearch = inner.querySelector(".top-search");
    var utilNav = inner.querySelector(".utility-nav");
    var langSwitch = inner.querySelector(".language-switch");
    var colorSwitch =
      inner.querySelector("#color-mode-switch") || inner.querySelector(".color-mode-switch");
    var breakEl = inner.querySelector("#topbar-break");
    if (!breakEl) {
      breakEl = document.createElement("span");
      breakEl.className = "topbar-break";
      breakEl.id = "topbar-break";
      breakEl.setAttribute("aria-hidden", "true");
    }
    var compact = typeof window !== "undefined" && window.innerWidth <= 760;
    var order = compact
      ? [brand, colorSwitch, breakEl, topSearch, utilNav, langSwitch]
      : [brand, topSearch, utilNav, langSwitch, colorSwitch, breakEl];
    order.forEach(function (node) {
      if (node) {
        inner.appendChild(node);
      }
    });
  }

  function buildUtilityButtons() {
    if (!utilityFilters) {
      return;
    }
    utilityFilters.innerHTML = "";
    UTILITY_TABS.forEach(function (tab) {
      // 2026-12-19: '주요 일정'은 홈의 '다가오는 행사' 아래 버튼으로 옮겼습니다.
      // 2026-12-22: '업데이트'는 상단에서 빼고 맨 아래 메뉴에서만 엽니다.
      if (tab.view === "collections" || tab.view === "updates") {
        return;
      }
      utilityFilters.appendChild(buildUtilityButtonNode(tab));
    });
    syncTopbarOrder();
  }

  function syncUtilityButtons() {
    var buttons = document.querySelectorAll(".utility-btn[data-view]");
    Array.prototype.forEach.call(buttons, function (btn) {
      var isActive = btn.getAttribute("data-view") === state.view;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
  }

  // ============================================================================
  // 색 모드(다크/화이트) — 기존 카테고리 테마(body[data-theme])와 완전히 분리합니다.
  //   - html[data-color-mode="light"] 일 때만 라이트 테마 CSS가 적용됩니다(기본은 다크).
  //   - 선택 값은 표준 localStorage에 저장/복원(try/catch로 실패해도 앱은 계속 동작).
  //   - 최초 렌더 때 복원하고, 버튼 클릭 시 실시간 전환하며 aria-pressed를 동기화합니다.
  // ============================================================================
  var COLOR_MODE_KEY = "guide-color-mode";

  function readStoredColorMode() {
    // 저장소 접근이 막힌 환경(사생활 모드 등)에서도 예외 없이 기본값을 씁니다.
    try {
      var v = window.localStorage.getItem(COLOR_MODE_KEY);
      return v === "light" || v === "dark" ? v : null;
    } catch (e) {
      return null;
    }
  }

  function storeColorMode(mode) {
    try {
      window.localStorage.setItem(COLOR_MODE_KEY, mode);
    } catch (e) {
      // 저장 실패는 무시합니다(화면 전환은 그대로 동작).
    }
  }

  // 현재 색 모드를 html[data-color-mode]와 단일 전환 버튼에 반영합니다.
  function applyColorMode(mode) {
    var next = mode === "light" ? "light" : "dark";
    var isDark = next === "dark";
    document.documentElement.setAttribute("data-color-mode", next);
    // 모바일 브라우저 상단 색도 새 팔레트에 맞춥니다(있을 때만).
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", isDark ? "#0B0B0D" : "#FBF9F4");
    }
    var btn = document.getElementById("color-mode-toggle");
    if (!btn) {
      return;
    }
    btn.setAttribute("data-color-mode", next);
    btn.setAttribute("aria-pressed", isDark ? "true" : "false");
    btn.setAttribute("aria-label", isDark ? tr("toLight") : tr("toDark"));
    var icon = btn.querySelector(".color-mode-icon");
    var label = btn.querySelector(".color-mode-label");
    if (icon) {
      icon.textContent = isDark ? "🌙" : "☀️";
    }
    if (label) {
      label.textContent = isDark ? tr("dark") : tr("light");
      // 반대쪽 글자의 폭도 미리 잡아, 전환해도 옆 버튼이 밀리지 않게 합니다(CSS ::after).
      label.setAttribute("data-other-label", isDark ? tr("light") : tr("dark"));
    }
  }

  // 색 모드 스위치 초기화: 저장값 복원 + 단일 버튼 클릭 전환(최초 1회).
  // 2026-12-13 디자인 적용: 새 화면의 기준 모드는 크림 라이트입니다.
  // 저장된 사용자 선택(다크/화이트)은 그대로 우선합니다.
  function initColorMode() {
    var stored = readStoredColorMode();
    applyColorMode(stored || "light");
    var btn = document.getElementById("color-mode-toggle");
    if (!btn) {
      return;
    }
    btn.addEventListener("click", function () {
      var next =
        document.documentElement.getAttribute("data-color-mode") === "light"
          ? "dark"
          : "light";
      applyColorMode(next);
      storeColorMode(next);
    });
  }
  // ===================== 색 모드 함수 끝 =====================

  function setView(view) {
    // 같은 유틸리티 탭을 다시 누르면 검색 뷰로 돌아갑니다.
    state.view = state.view === view ? "browse" : view;
    syncUtilityButtons();
    applyView();
    syncHashFromState(false);
    // 상단 유틸리티 탭(알림/업데이트/안내) 전환도 동기 재렌더 뒤 맨 위로.
    scrollScreenToTop();
  }

  // 뷰 상태에 맞춰 검색 영역 묶음과 유틸리티 영역을 보이거나 숨깁니다.
  // 숨긴 영역은 hidden 처리라 키보드 탐색에서도 제외됩니다.
  function applyView() {
    var isBrowse = state.view === "browse";
    var isHome = state.view === "home";
    if (isBrowse && !state.selectedId && detail && detail.querySelector(".detail-hero")) {
      renderDetailPlaceholder();
    }
    // 홈 뷰와 분류 상세뷰 묶음을 분리합니다(홈에서는 좌측 분류·결과를 통째로 숨김).
    if (homeView) {
      homeView.hidden = !isHome;
    }
    if (browseShell) {
      browseShell.hidden = isHome;
    }
    if (browseView) {
      browseView.hidden = !isBrowse;
    }
    UTILITY_TABS.forEach(function (tab) {
      var el = document.getElementById(tab.id);
      if (el) {
        el.hidden = !(state.view === tab.view);
      }
    });
    // 유틸리티 뷰에서는 대분류 버튼/하위 패널을 숨겨 선택 표시가 하나만 보이게 합니다(상태는 보존).
    if (majorFilters) {
      majorFilters.hidden = !isBrowse;
    }
    var majorButtonsList = document.querySelectorAll(".filter-btn[data-major]");
    Array.prototype.forEach.call(majorButtonsList, function (btn) {
      if (!isBrowse) {
        btn.classList.remove("is-active");
        btn.setAttribute("aria-pressed", "false");
      } else {
        var isActive = btn.getAttribute("data-major") === state.major;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      }
    });
    if (isBrowse) {
      // 검색 뷰로 복귀하면 행사 영역 표시를 다시 계산합니다.
      renderAreasForMajor();
      renderBroadcastGuides();
    }
    syncPrimaryNav();
    syncMobileCategorySelect();
    applyDocumentTitle();
    if (state.view === "collections") {
      renderCollections();
    }
    if (state.view === "saved") {
      renderSavedView();
    }
    // 유틸리티 탭으로 전환해도 현재 분류(major/genre/minor) 기준 배경을 유지합니다.
    applyTheme();
  }
  function buildGenreButton(value, label) {
    var isActive =
      state.genre !== "all" && normalizeGenreName(state.genre) === normalizeGenreName(value);
    var button = document.createElement("button");
    button.type = "button";
    button.className = "filter-btn" + (isActive ? " is-active" : "");
    button.setAttribute("data-genre", value);
    button.setAttribute("aria-pressed", isActive ? "true" : "false");
    button.appendChild(buildIconSpan("filter-icon-sub", genreGlyph(value)));
    button.appendChild(buildTextElement("span", "filter-label", label));
    button.addEventListener("click", function () {
      setGenre(value);
    });
    return button;
  }

  // 분류 축 값 선택: 활성 값을 다시 누르면 해제(해당 대분류 안에서 미필터)합니다.
  function setGenre(value) {
    var normalized = normalizeGenreName(value);
    state.searchCross = false;
    if (state.genre !== "all" && normalizeGenreName(state.genre) === normalized) {
      state.genre = "all"; // 재클릭 → 선택 해제
    } else {
      state.genre = normalized;
    }
    // 2026-11-20: 새 프로그램 pill(KBS 가요무대/KBS 열린음악회)은 검색어로 카드가 숨어 있지 않도록
    // 선택 시 검색어를 비웁니다(기존 방송 안내 추천의 상태 리셋과 동일한 효과).
    var isNewProgramPill =
      state.genre !== "all" && !!BROADCAST_PROGRAM_GUIDE_IDS[state.genre];
    if (isNewProgramPill) {
      state.query = "";
      if (searchInput) {
        searchInput.value = "";
      }
    }
    state.minor = "all";
    state.selectedId = null;
    // 활성 표시와 가수·주체 블록을 다시 그린 뒤, 방금 누른 버튼으로 초점을 되돌립니다.
    pendingFocus = { kind: "genre", value: normalized };
    buildMajorButtons();
    restoreFocus();
    applyTheme();
    renderAllResults();
    // 선택한 새 프로그램 pill 은 그 안내 카드로 바로 스크롤합니다(카드가 없으면 영역 상단).
    // renderAllResults() 가 이미 renderBroadcastGuides() 를 포함하므로 다시 그리지 않습니다.
    if (isNewProgramPill && state.major === "음악방송") {
      scrollToBroadcastGuide(BROADCAST_PROGRAM_GUIDE_IDS[state.genre][0]);
      syncHashFromState(false);
      return;
    }
    // 동기 재렌더 뒤 선택된 화면 맨 위로(포커스는 그대로). 요약/상세/링크 경로는 영향 없음.
    scrollScreenToTop();
  }

  // 음악방송 참여방식 축 선택은 제거했습니다(화면·상태·추천 어디에도 없음).

  // 2026-11-21 사용자 교정: 기타 행사·방송으로 옮겨온 잔여 공연 분류는 카드/상세의
  // 분류 문구도 실제 소속(기타 행사·방송 + 하위분류)으로 표시합니다.
  //  - 저장 자료(categoryLabel)는 바꾸지 않고 화면 표시만 바꿉니다.
  //  - 옮기지 않은 항목은 기존 저장 label 을 그대로 씁니다.
  function displayCategoryLabel(event) {
    if (!event) {
      return "";
    }
    var moved = movedOtherTypeFor(event);
    if (moved) {
      return "기타 행사·방송 · " + moved;
    }
    var label = event.categoryLabel || "";
    // 2026-12-16: 저장 라벨은 그대로 두고 화면 표시만 '방송·방청'으로 바꿉니다.
    return label.indexOf("음악방송") === 0
      ? "방송·방청" + label.slice("음악방송".length)
      : label;
  }

  // 축 값이 없으면 대분류의 미확인 라벨을 돌려줍니다(추측하지 않음).
  // 표시 라벨만 다듬습니다(팬미팅 미확인/기타 분야 → '기타'). 내부 분류 값은 그대로입니다.
  function formatBadgeValue(axisField, values, majorKey) {
    if (values && values.length > 0) {
      return values
        .map(function (v) {
          return majorKey ? displayAxisLabelForMajor(majorKey, v) : v;
        })
        .join(", ");
    }
    if (axisField === "fanFields") {
      return "기타";
    }
    if (axisField === "broadcastProgram") {
      return "기타 음악 프로그램·특집";
    }
    // 공연(concertTypes) 미확인 배지 표시: 내부 값('기타·장르 미확인')은 그대로 두고 문구만 '기타 장르'.
    return "기타 장르";
  }

  function minorButtons() {
    return Array.prototype.slice.call(
      document.querySelectorAll(".filter-btn[data-minor]")
    );
  }

  // 소분류 선택: 활성 소분류를 다시 누르면 해제(해당 대분류 안에서 미필터)합니다.
  function setMinor(name) {
    state.searchCross = false;
    if (name !== "all" && state.minor === name) {
      state.minor = "all"; // 재클릭 → 선택 해제
    } else {
      state.minor = name;
    }
    minorButtons().forEach(function (btn) {
      var isActive = btn.getAttribute("data-minor") === state.minor;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
    applyTheme();
    renderAllResults();
    // 소분류(장르 하위·가수·주체·기타·분야) 선택도 동기 재렌더 뒤 맨 위로.
    scrollScreenToTop();
  }

  // 섹션 제목의 장식 아이콘을 유지한 채 라벨 텍스트만 교체합니다.
  function setSectionTitleText(el, text) {
    if (!el) {
      return;
    }
    var label = el.querySelector(".section-text");
    if (label) {
      label.textContent = text;
    } else {
      el.textContent = text;
    }
  }

  // 검색 뷰에서 행사 영역을 표시합니다.
  function renderAreasForMajor() {
    if (state.view !== "browse") {
      return;
    }
    var venue = isVenueMajorKey(currentMajor().key) && !state.searchCross;
    if (venueArea) {
      venueArea.hidden = !venue;
    }
    if (eventsArea) {
      eventsArea.hidden = venue;
    }
    if (!venue && eventsArea) {
      eventsArea.hidden = false;
    }
    renderVenueArea();
  }

  // 2026-12-18 C-1: 상세(#/event/<id>)가 열려 있으면 탭 제목을 '공연명 — EncoreBell'로 둡니다.
  // 네 언어 모두 같은 규칙이며, 목록으로 돌아오면 원래 분류 제목으로 되돌아갑니다.
  function selectedDetailEventForTitle() {
    if (state.view !== "browse" || !state.selectedId) {
      return null;
    }
    var wanted = typeof resolveEventAlias === "function" ? resolveEventAlias(state.selectedId) : state.selectedId;
    var found = null;
    ALL_EVENTS.forEach(function (event) {
      if (event.id === wanted) {
        found = event;
      }
    });
    return found;
  }

  // 현재 뷰/분류에 맞는 탭 제목(document.title)을 정합니다. 홈/유틸/분류를 구분합니다.
  function applyDocumentTitle() {
    var base = "EncoreBell";
    var detailEvent = state.view === "browse" ? selectedDetailEventForTitle() : null;
    if (detailEvent) {
      // 공연명은 고유명이라 원문 그대로 두고, 접미사만 언어별 값을 씁니다.
      var detailTitle = displayDetailText(detailEvent.title) || detailEvent.title || "";
      document.title = String(detailTitle).trim()
        ? String(detailTitle).trim() + tr("titleSuffix")
        : tr("titleBrowse", { value: genreLabel(state.major) }) + tr("titleSuffix");
      if (typeof localizeContentDocumentTitle === "function") {
        localizeContentDocumentTitle();
      }
      return;
    }
    if (state.view === "browse") {
      if (state.searchCross) {
        document.title = tr("titleSearch") + tr("titleSuffix");
      } else {
        document.title = tr("titleBrowse", { value: genreLabel(state.major) }) + tr("titleSuffix");
      }
    } else if (state.view === "push") {
      document.title = tr("titlePush") + tr("titleSuffix");
    } else if (state.view === "updates") {
      document.title = tr("titleUpdates") + tr("titleSuffix");
    } else if (state.view === "collections") {
      document.title = tr("titleCollections") + tr("titleSuffix");
    } else if (state.view === "saved") {
      document.title = tr("titleSaved") + tr("titleSuffix");
    } else {
      document.title = base;
    }
    if (typeof localizeContentDocumentTitle === "function") {
      localizeContentDocumentTitle();
    }
  }

  function renderTitlesAndAreas() {
    var major = currentMajor();
    // 홈 통합 검색(cross) 중에는 특정 대분류가 아니므로 중립 제목을 씁니다.
    var title = state.searchCross
      ? tr("titleSearch")
      : tr("titleBrowse", { value: genreLabel(major.key) });
    setSectionTitleText(finderTitle, title);
    // 오른쪽 '찾기' 제목 아이콘을 현재 대분류에 맞춰 갱신합니다(초기 공연 아이콘 고정 방지).
    // 벡터(span>.icon-vector)면 data URI를, 파일 이미지면 src를 바꿉니다(새 id 생성 없음).
    if (finderTitle) {
      var finderImg = finderTitle.querySelector("img.section-icon-img, img.icon-vector");
      var majorGlyphChar = majorGlyph(major.key);
      var majorUri = svgIconDataUri(majorGlyphChar);
      if (finderImg && majorUri) {
        finderImg.src = majorUri;
      } else if (finderImg && MAJOR_ICON[major.key]) {
        finderImg.src = "assets/img/" + MAJOR_ICON[major.key];
      }
    }
    if (searchLabel) {
      searchLabel.textContent = title;
    }
    // 탭 제목은 뷰에 따라 달라지므로 applyDocumentTitle이 담당합니다.
    applyDocumentTitle();

    renderAreasForMajor();
  }

  // ---- 행사 목록 ----
  function filterEvents() {
    var major = currentMajor();
    var query = normalizeQuery(state.query);
    var statusKey = browseStatusKey();
    return ALL_EVENTS.filter(function (event) {
      // 종료일이 확인된 행사만 만료 판정합니다. 날짜 미확인 행사는 '미확인' 필터에서 볼 수 있습니다.
      if (isIsoDate(event.endDate) && !isEventVisible(event)) {
        return false;
      }
      if (!eventMatchesMajorCategory(event, major.key)) {
        return false;
      }
      if (!eventMatchesGenre(event, state.genre)) {
        return false;
      }
      // 2026-12-13: 날짜·지역 조건과 종료 행사 제외를 목록·달력에 함께 적용합니다.
      if (!eventMatchesScheduleFilters(event)) {
        return false;
      }
      // 행사를 보여 주는 모든 분류의 상태 필터(전체/진행 중/예정/미확인). 기본 "all"은 무영향.
      if (statusKey !== "all" && !statusFilterMatches(event, statusKey)) {
        return false;
      }
      if (state.minor !== "all" && event.artist !== state.minor) {
        return false;
      }
      if (!eventMatchesQuery(event, query)) {
        return false;
      }
      var refine = normalizeQuery(state.refineQuery);
      if (refine !== "" && !eventMatchesQuery(event, refine)) {
        return false;
      }
      return true;
    });
  }

  // ---- 일정 그룹·정렬 (2026-11-21 사용자 요청) ----
  //  요구: 일정이 있는 모든 행사(공연/팬미팅/음악방송/기타 행사·방송)를 한국시각 날짜 기준
  //  '그룹' + 오름차순으로 홈/검색 요약·카드에 표시합니다. 프로그램 일반안내는 제외합니다.
  //  - 과거부터 진행 중인 기간 공연은 현재 날짜 기준 '진행중' 묶음으로 일관되게 표시합니다.
  //  - 예정 행사는 시작일별로 묶고, 같은 날짜에 시간이 확인되면 시간 오름차순으로 정렬합니다.
  //  - 정확한 회차(날짜)를 확인하지 못한 기간 공연을 날마다 복제하거나 추정하지 않습니다
  //    (행사 1건은 첫 시작일 그룹에 1번만 나타납니다).
  //  - 시작일이 확인되지 않은 행사는 '시작일 미확인' 그룹으로 따로 모읍니다(추정 금지).
  //
  //  정렬 키는 'YYYY-MM-DD' → 정수 YYYYMMDD 로 만들어 씁니다(예: 2026-11-21 → 20261121).
  //  이 IIFE 안에는 첫 IIFE 전용 함수(isoToUtcDayNumber 등)가 없으므로 직접 계산합니다.
  //  '시작일 미확인' 그룹은 어떤 실제 날짜 키(약 2천만)보다도 항상 뒤가 되도록 99999999 을 씁니다.

  // 'YYYY-MM-DD' → 정수 YYYYMMDD. 유효하지 않으면 null.
  function isoYmdNumber(iso) {
    if (!isIsoDate(iso)) {
      return null;
    }
    var parts = String(iso).split("-");
    return Number(parts[0]) * 10000 + Number(parts[1]) * 100 + Number(parts[2]);
  }

  // 저장된 일정(schedule)에서 '공연/방청 시각'만 골라 첫 HH:MM 을 반환합니다(사실 그대로).
  //  - 예매·접수 시작/마감 등 '공연 시각이 아닌' 항목은 쓰지 않습니다(그런 라벨은 건너뜀).
  //  - dateText 는 공연/방청 일시 텍스트이므로 보조 소스로 씁니다(예매 문구가 있으면 제외).
  //  - 정확한 HH:MM 이 없으면 ""(추정하지 않음).
  // 공연 시각이 아니므로 시각 추출에서 제외하는 라벨(예매·접수·마감 등).
  var NON_EVENT_TIME_LABELS = [
    "예매",
    "예약",
    "접수",
    "신청",
    "마감",
    "오픈",
    "판매",
    "결제",
    "취소"
  ];
  function containsNonEventLabel(text) {
    var t = normalize(String(text || ""));
    if (t === "") {
      return false;
    }
    for (var i = 0; i < NON_EVENT_TIME_LABELS.length; i += 1) {
      if (t.indexOf(normalize(NON_EVENT_TIME_LABELS[i])) !== -1) {
        return true;
      }
    }
    return false;
  }
  function firstHhMm(text) {
    var m = String(text || "").match(/(\d{1,2}):(\d{2})/);
    if (!m) {
      return "";
    }
    return ("0" + m[1]).slice(-2) + ":" + m[2];
  }
  function eventTimeText(event) {
    if (!event) {
      return "";
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    for (var i = 0; i < schedule.length; i += 1) {
      var it = schedule[i];
      if (!it || !it.value) {
        continue;
      }
      // 예매·접수·마감 등 공연 시각이 아닌 라벨은 제외합니다.
      if (containsNonEventLabel(it.label)) {
        continue;
      }
      var hhmm = firstHhMm(it.value);
      if (hhmm) {
        return hhmm;
      }
    }
    // 저장된 공연일시 텍스트(사실 그대로)에서만 보조로 읽습니다.
    var direct = firstHhMm(event.performanceTime || event.showTime || "");
    if (direct) {
      return direct;
    }
    // dateText 는 공연/방청 일시 텍스트입니다(예매/접수 문구가 있으면 쓰지 않음).
    if (event.dateText && !containsNonEventLabel(event.dateText)) {
      var fromDateText = firstHhMm(event.dateText);
      if (fromDateText) {
        return fromDateText;
      }
    }
    return "";
  }

  // ---- 2026-12-19 포스터 격자 카드용 짧은 날짜 표기 ----
  //  요구: 날짜를 줄임표로 자르지 않고 전부 보이게 합니다.
  //  - 올해: 12.19(토) 18:00 / 다른 해: 27.02.04(목)
  //  - 여러 날: 시작 ~ 끝 / 오픈런: 시작 ~ 오픈런
  //  - 시각은 eventTimeText로 확인된 공연 시각만 붙입니다(지어내지 않음).
  function cardWeekdayKo(iso) {
    var parts = String(iso).split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return ["일", "월", "화", "수", "목", "금", "토"][date.getUTCDay()] || "";
  }

  function formatCardShortDate(iso) {
    if (!isIsoDate(iso)) {
      return "";
    }
    var parts = String(iso).split("-");
    var year = String(Number(parts[0]));
    var currentYear = String(todayKstIso() || "").slice(0, 4);
    if (currentLang() === "ko") {
      var yearPrefix = year === currentYear ? "" : year.slice(-2) + ".";
      return yearPrefix + parts[1] + "." + parts[2] + "(" + cardWeekdayKo(iso) + ")";
    }
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    try {
      var options = { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" };
      if (year !== currentYear) {
        options.year = "numeric";
      }
      return new Intl.DateTimeFormat(languageTag(), options).format(date);
    } catch (err) {
      return iso;
    }
  }

  // 2026-12-19 수정 1: 카드용 한국 시각 목록.
  //  - 하루 공연에 시각이 여러 개면(14:00 / 19:00) 모두 돌려줍니다.
  //  - 현지 시각(예: (마닐라 현지 18:00), / 마카오 현지 18:00)은 섞지 않고 한국 시각만 씁니다.
  //    한국 시각 표시가 없는 현지 시간 문구만 있으면 시각을 붙이지 않습니다.
  function cardKoreanTimeList(event) {
    if (!event) {
      return [];
    }
    var text = String(event.dateText || "");
    var hasLocal = /현지/.test(text);
    var hasKorean = /한국/.test(text);
    if (hasLocal && !hasKorean) {
      return [];
    }
    var source = text;
    if (hasLocal) {
      source = source.replace(/\([^)]*현지[^)]*\)/g, " ");
      source = source
        .split("/")
        .filter(function (part) {
          return !/현지/.test(part);
        })
        .join(" ");
    }
    var times = [];
    var re = /(?<!\d)(\d{1,2}):(\d{2})(?!\d)/g;
    var match;
    while ((match = re.exec(source)) !== null) {
      var hh = Number(match[1]);
      var mm = Number(match[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        continue;
      }
      var value = ("0" + hh).slice(-2) + ":" + match[2];
      if (times.indexOf(value) === -1) {
        times.push(value);
      }
    }
    if (times.length > 0) {
      return times;
    }
    if (!hasLocal) {
      var single = eventTimeText(event);
      if (single) {
        return [single];
      }
    }
    return [];
  }

  function formatCardDateText(event) {
    if (!event) {
      return tr("unknownDate");
    }
    var startIso = kstDate(event.startDate) || (isIsoDate(event.startDate) ? event.startDate : "");
    var endIso = kstDate(event.endDate) || (isIsoDate(event.endDate) ? event.endDate : "");
    var dateText = String(event.dateText || "");
    var isOpenRun = event.confirmedOpenRun === true || /오픈런/.test(dateText);
    if (!isOpenRun && typeof window.isConfirmedOpenRun === "function") {
      try {
        isOpenRun = !!window.isConfirmedOpenRun(event);
      } catch (err) {
        isOpenRun = false;
      }
    }
    if (isIsoDate(startIso)) {
      var startShort = formatCardShortDate(startIso);
      if (isOpenRun) {
        var todayIso = todayKstIso();
        // 2026-12-19 수정 1: 이미 시작한 오픈런은 옛 시작일 대신 '오픈런 (종료일 미정)'만 씁니다.
        if (isIsoDate(todayIso) && startIso < todayIso) {
          return tr("openRunNoEnd");
        }
        return startShort + " ~ " + tr("openRun");
      }
      if (isIsoDate(endIso) && endIso !== startIso) {
        return startShort + " ~ " + formatCardShortDate(endIso);
      }
      var times = cardKoreanTimeList(event);
      return times.length > 0 ? startShort + " " + times.join(" · ") : startShort;
    }
    var fallback = formatLocalizedDateRange(event);
    return fallback || tr("unknownDate");
  }

  // 표시용 일정 그룹·정렬 키를 만듭니다(순수 함수). todayIso: 한국 오늘 'YYYY-MM-DD'.
  //  반환: { key, label, order } — order 오름차순으로 그룹을 배열합니다.
  //   - 진행중: 시작일이 '오늘보다 과거'인 표시가능 행사(order=0). 당일 시작은 진행중이 아니라 오늘 날짜 그룹.
  //   - 날짜 그룹(오늘 포함 이후 시작일): order=YYYYMMDD(오름차순, 같은 날짜는 시간 오름차순)
  //   - 시작일 미확인: order=99999999 (어떤 실제 날짜보다도 뒤)
  function eventScheduleGroup(event, todayIso) {
    var startIso = kstDate(event && event.startDate);
    var today = isIsoDate(todayIso) ? todayIso : kstDate(todayIso);
    var startNum = isoYmdNumber(startIso);
    var todayNum = isoYmdNumber(today);
    // 당일 새로 시작하는 공연은 '오늘 날짜 그룹'으로 보냅니다. 과거 시작만 진행중.
    if (startNum !== null && todayNum !== null && startNum < todayNum) {
      return { key: "ongoing", label: "진행중", order: 0 };
    }
    if (startNum !== null) {
      return { key: "start:" + startIso, label: startIso, order: startNum };
    }
    return { key: "start-unknown", label: "시작일 미확인", order: 99999999 };
  }

  // 행사 목록을 그룹·오름차순으로 정렬합니다(원본 배열은 바꾸지 않음).
  //  비교: 그룹 order → 시작일(ISO) 오름차순 → (같은 날짜) 시간 오름차순 → 자료 순서(안정 정렬).
  //   - 진행중 그룹은 시작일이 서로 다르므로 시작일 오름차순이 그대로 적용됩니다.
  //   - 같은 시작일 그룹은 시작일이 같아 시간 오름차순이 적용됩니다.
  function sortEventsBySchedule(events, todayIso) {
    var dt = todayIso || todayKstIso();
    var decorated = events.map(function (event, index) {
      var group = eventScheduleGroup(event, dt);
      return {
        event: event,
        group: group,
        startKey: kstDate(event && event.startDate) || "9999-99-99",
        time: eventTimeText(event),
        index: index
      };
    });
    decorated.sort(function (a, b) {
      if (a.group.order !== b.group.order) {
        return a.group.order - b.group.order;
      }
      if (a.startKey !== b.startKey) {
        return a.startKey < b.startKey ? -1 : 1;
      }
      // 같은 시작일(그룹)에서는 확인된 시각 오름차순. 시간 미확인은 뒤로.
      var at = a.time || "99:99";
      var bt = b.time || "99:99";
      if (at !== bt) {
        return at < bt ? -1 : 1;
      }
      return a.index - b.index; // 안정 정렬(자료 순서 보존)
    });
    return decorated.map(function (item) {
      return item.event;
    });
  }

  // 정렬된 목록을 그룹 헤더와 함께 <ul class="summary-list"> 로 만듭니다.
  //  - 그룹 라벨: '진행중'(현재 기준) / 'YYYY-MM-DD 시작' / '시작일 미확인'.
  //  - listExtraClass: 각 <ul> 에 추가로 붙일 클래스(선택). 기본은 없음.
  //  - 반환: 문서 조각(DocumentFragment) 배열(그룹별).
  function buildGroupedSummaryList(events, todayIso, rowBuilder, listExtraClass) {
    var dt = todayIso || todayKstIso();
    var buildRow = rowBuilder || buildEventSummaryRow;
    var listClass = "summary-list" + (listExtraClass ? " " + listExtraClass : "");
    var list = sortEventsBySchedule(events, dt);
    var grouped = [];
    var byKey = {};
    list.forEach(function (event) {
      var group = eventScheduleGroup(event, dt);
      if (!byKey[group.key]) {
        byKey[group.key] = { group: group, items: [] };
        grouped.push(byKey[group.key]);
      }
      byKey[group.key].items.push(event);
    });
    return grouped.map(function (bucket) {
      var frag = document.createDocumentFragment();
      var heading = buildTextElement(
        "p",
        "summary-group-heading",
        scheduleGroupLabel(bucket.group)
      );
      frag.appendChild(heading);
      var ul = document.createElement("ul");
      ul.className = listClass;
      bucket.items.forEach(function (event) {
        ul.appendChild(buildRow(event));
      });
      frag.appendChild(ul);
      return frag;
    });
  }

  // ---- 요약 목록 ----
  // renderBroadcastGuides의 '회차별 모집' 요약 행과 같은 개념(간단한 제목 + 메타)을
  // 다른 분류에서도 재사용합니다. 전체 카드보다 위에 먼저 보여 주어 한눈에 훑을 수 있게 합니다.
  // 방송·방청 행사는 '방청일'과 '방송일'을 명시적으로 구분해 표시하고, 방송일이 자료에
  // 없으면 추정하지 않고 '방송일 미확인'으로 적습니다. 그 밖의 행사는 행사 날짜와 장소를 씁니다.
  //
  // 방송·방청으로 분류하는 기준(추정 금지):
  //  - 음악방송: 그 자체로 방송 대분류입니다.
  //  - 기타 행사·방송: 명시적 양성 근거가 있을 때만. 즉
  //    (a) 저장된 방송사(broadcaster)와 프로그램(program)이 모두 있거나,
  //    (b) 저장된 일정에 방청/녹화/방송 라벨(아래 정확한 허용 라벨)이 있거나,
  //    (c) 저장된 방송일 필드(broadcastDate)가 있을 때.
  //    영화 시사회·축제 등 미래의 일반 기타 행사는 근거가 없으면 방송이 아니므로 일반 날짜를 씁니다.
  var AUDIENCE_DATE_LABELS = [
    "방청일",
    "방청일시",
    "공개녹화일",
    "녹화일",
    "녹화일시",
    "방송(녹화)일시"
  ];
  var AIR_DATE_LABELS = ["방송일", "방송일시", "방영일", "방영일시"];

  function scheduleHasLabel(event, allowedLabels) {
    if (!event) {
      return false;
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    for (var i = 0; i < schedule.length; i += 1) {
      var label = schedule[i] && schedule[i].label ? String(schedule[i].label).trim() : "";
      if (allowedLabels.indexOf(label) !== -1) {
        return true;
      }
    }
    return false;
  }

  function isBroadcastAudienceEvent(event) {
    if (!event) {
      return false;
    }
    if (event.category === "음악방송") {
      return true;
    }
    if (event.category !== "기타 행사·방송") {
      return false;
    }
    // 기타: 명시적 양성 근거가 있을 때만 방송·방청으로 봅니다.
    if (
      typeof event.broadcaster === "string" &&
      event.broadcaster.trim() !== "" &&
      typeof event.program === "string" &&
      event.program.trim() !== ""
    ) {
      return true;
    }
    if (broadcastAirDateText(event) !== "") {
      return true;
    }
    return (
      scheduleHasLabel(event, AUDIENCE_DATE_LABELS) || scheduleHasLabel(event, AIR_DATE_LABELS)
    );
  }

  // 방청일(관객이 실제로 참여하는 날) — 저장된 일정의 정확한 허용 라벨 또는 dateText에서만 가져옵니다.
  // '방청 신청' 같은 신청 라벨은 방청일이 아니므로 쓰지 않습니다(부분 문자열 판정 금지).
  function broadcastAudienceDateText(event) {
    if (!event) {
      return "";
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    for (var i = 0; i < schedule.length; i += 1) {
      var label = schedule[i] && schedule[i].label ? String(schedule[i].label).trim() : "";
      if (AUDIENCE_DATE_LABELS.indexOf(label) !== -1) {
        return String(schedule[i].value || "");
      }
    }
    return event.dateText || "";
  }

  // 방송일(실제 전파 송출일) — 저장된 broadcastDate, 또는 저장된 일정의 정확한 허용 라벨에서만 가져옵니다.
  // 혼합 라벨 '방송(녹화)일시'는 송출일이 아니므로 쓰지 않습니다(방청·녹화일로만 인정).
  function broadcastAirDateText(event) {
    if (!event) {
      return "";
    }
    if (typeof event.broadcastDate === "string" && event.broadcastDate.trim() !== "") {
      return event.broadcastDate.trim();
    }
    var schedule = Array.isArray(event.schedule) ? event.schedule : [];
    for (var i = 0; i < schedule.length; i += 1) {
      var label = schedule[i] && schedule[i].label ? String(schedule[i].label).trim() : "";
      if (AIR_DATE_LABELS.indexOf(label) !== -1) {
        return String(schedule[i].value || "");
      }
    }
    return "";
  }

  function displayStatusLabel(text) {
    if (/오픈런/.test(text)) return "오픈런";
    // 접수 중·마감은 배지(bookingStatusInfoFor)가 알려 주므로 여기서 "신청 마감"이라고 쓰지 않습니다.
    if (/목록 신청가능 표시/.test(text)) return "공개방청";
    return String(text || "").replace(" (상세 추후 공지)", "").replace(/^확인된 공연$/, "공연").replace(" (예매 전)", "").replace(/ · .+예매 오픈$/, "");
  }

  // 2026-12-15: 진행 상태와 별도로 공식 일정 근거에서만 예매·신청 접수 상태를 가져옵니다.
  function bookingStatusInfoFor(event) {
    if (typeof window.guideBookingStatusInfo !== "function") {
      return null;
    }
    return window.guideBookingStatusInfo(event, new Date());
  }

  function bookingStatusText(info) {
    if (!info) {
      return "";
    }
    var isApply = info.type === "application";
    var key = isApply ? "applyCheck" : "bookingCheck";
    if (info.kind === "open") key = isApply ? "applyOpen" : "bookingOpen";
    else if (info.kind === "upcoming") key = isApply ? "applyUpcoming" : (info.more ? "bookingMoreUpcoming" : "bookingUpcoming");
    else if (info.kind === "closing_soon") key = isApply ? "applyClosingSoon" : "bookingClosingSoon";
    else if (info.kind === "today") key = isApply ? "applyToday" : "bookingToday";
    else if (info.kind === "closed") key = isApply ? "applyClosed" : "bookingClosed";
    return tr(key);
  }

  function bookingStatusClass(info) {
    var kind = info && info.kind ? String(info.kind) : "check";
    return "td-booking-" + kind.replace(/_/g, "-");
  }

  function buildBookingStatusBadge(info, extraClass) {
    var label = bookingStatusText(info);
    if (!label) {
      return null;
    }
    var badge = buildTextElement(
      "span",
      "td-booking-status " + bookingStatusClass(info) + (extraClass ? " " + extraClass : ""),
      label
    );
    badge.setAttribute("data-booking-status", info.kind);
    badge.setAttribute("data-booking-type", info.type || "");
    return badge;
  }

  // 자료의 statusLabel에서 예매·신청 문구를 걷어낸 분류·형태 설명만 남깁니다.
  function classificationLabelFor(event) {
    if (!event || !event.statusLabel) {
      return "";
    }
    var raw = String(event.statusLabel);
    if (/신청가능|마감시각\s*미확인|신청\s*마감|예매\s*마감/.test(raw)) {
      return localizeTerm(cardCategoryKey(event)) || "";
    }
    raw = raw.replace(/\s*\(예매\s*전\)/g, "");
    raw = raw.replace(/\s*·\s*[^·]*(?:예매\s*오픈|예매\s*마감|신청\s*기간|접수\s*기간|오픈\s*예정)[^·]*$/g, "");
    var text = displayStatusLabel(raw);
    text = text.replace(/^예정\s+/, "");
    return text;
  }

  // 요약 행 하나(제목 링크 + 라벨된 메타)를 만듭니다.
  // 상세는 같은 탭 해시 경로로 열어 브라우저·기기 뒤로 가기로 이전 화면에 돌아올 수 있게 합니다.
  function eventDetailLink(event, className) {
    var link = document.createElement("a");
    link.href = "#/event/" + encodeURIComponent(event.id);
    link.className = className;
    return link;
  }

  function stripBroadcastSummarySuffix(value) {
    return String(value || "")
      .replace(/\s*·\s*한국\s*시각\s*$/g, "")
      .trim();
  }

  function addKoreanWeekdayToDates(value) {
    var text = String(value || "");
    function weekdayFor(iso) {
      if (!isIsoDate(iso)) {
        return "";
      }
      var parts = iso.split("-");
      var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      return ["일", "월", "화", "수", "목", "금", "토"][date.getUTCDay()] || "";
    }
    text = text.replace(/(\d{4})\.(\d{2})\.(\d{2})(?!\s*\()/g, function (match, y, m, d) {
      var weekday = weekdayFor(y + "-" + m + "-" + d);
      return weekday ? match + "(" + weekday + ")" : match;
    });
    text = text.replace(
      /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?!\s*\()/g,
      function (match, y, m, d) {
        var iso = y + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2);
        var weekday = weekdayFor(iso);
        return weekday ? match + "(" + weekday + ")" : match;
      }
    );
    return text.replace(/\s+/g, " ").trim();
  }

  function buildEventSummaryRow(event, extraClass) {
    var li = document.createElement("li");
    li.className = "summary-item" + (extraClass ? " " + extraClass : "");

    var title = eventDetailLink(event, "summary-title summary-title-btn event-summary-title");
    title.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
    li.appendChild(title);

    // 진행 상태와 예매·신청 접수 상태를 분리해 표시합니다(근거가 없으면 접수 상태는 생략).
    li.appendChild(buildTextElement("span", "summary-status", statusLabelText(eventStatus(event))));
    var summaryBookingInfo = bookingStatusInfoFor(event);
    if (summaryBookingInfo) {
      var summaryBookingBadge = buildBookingStatusBadge(summaryBookingInfo, "summary-booking-status");
      if (summaryBookingBadge) {
        li.appendChild(summaryBookingBadge);
      }
    }
    if (currentLang() === "ko") {
      var summaryClassification = classificationLabelFor(event);
      if (summaryClassification) {
        li.appendChild(buildTextElement("span", "summary-meta summary-classification", summaryClassification));
      }
    }
    appendEventMetrics(li, event, "summary-meta", false);

    if (isBroadcastAudienceEvent(event)) {
      var audience = stripBroadcastSummarySuffix(broadcastAudienceDateText(event));
      var airDate = stripBroadcastSummarySuffix(broadcastAirDateText(event));
      if (currentLang() === "ko") {
        audience = addKoreanWeekdayToDates(
          formatKoreanDateTextFull(audience, event.startDate),
          null
        );
        airDate = formatKoreanDateTextFull(airDate, event.startDate);
      }
      li.appendChild(
        buildTextElement("span", "summary-meta", "방청일: " + (audience || "미확인"))
      );
      var airText = String(airDate || "").trim();
      if (airText && airText !== "미확인" && airText !== tr("unknown")) {
        li.appendChild(buildTextElement("span", "summary-meta", "방송일: " + airText));
      }
    } else {
      var period = formatLocalizedDateRange(event);
      if (period === tr("unknownDate")) {
        period = tr("unknown");
      }
      li.appendChild(buildTextElement("span", "summary-meta", "일정: " + (period || "미확인")));
    }
    if (event.placeText) {
      li.appendChild(buildTextElement("span", "summary-meta", "장소: " + event.placeText));
    }
    return li;
  }

  // 라벨이 붙은 제목·목록을 담은 요약 구역을 만듭니다(전체 카드 위에 삽입).
  //  2026-11-21: 일정 그룹(진행중/시작일 오름차순)·오름차순으로 묶어 표시합니다.
  function buildEventSummarySection(events, title) {
    var section = document.createElement("section");
    section.className = "summary-section";
    section.appendChild(buildTextElement("h3", "summary-heading", title));
    // 일정순일 때만 날짜 그룹 헤더를 붙입니다. 평점·조회수 정렬에서는
    // 날짜 그룹이 의미를 잃으므로 정렬된 한 목록으로 보여 줍니다.
    if ((state.sort || "schedule") === "schedule") {
      var todayIso = todayKstIso();
      buildGroupedSummaryList(events, todayIso).forEach(function (frag) {
        section.appendChild(frag);
      });
    } else {
      var ul = document.createElement("ul");
      ul.className = "summary-list";
      sortEventsForDisplay(events).forEach(function (event) {
        ul.appendChild(buildEventSummaryRow(event));
      });
      section.appendChild(ul);
    }
    return section;
  }

  // 안내(가이드) 요약 행 하나: 제목(클릭 시 그 카드로 정확히 이동) + 방송사 + 짧은 상태.
  // 제목 텍스트나 순번이 아니라 안내의 안정된 id로만 카드를 찾습니다(중복 제목 허용).
  // 클릭 시 해시·필터·검색어를 그대로 두고, 아래 해당 안내 카드로 초점·스크롤을 옮깁니다.
  function guideStationText(guide) {
    if (!guide) {
      return "";
    }
    return guide.broadcaster || guide.broadcasterLabel || "";
  }

  function buildGuideSummaryRow(guide) {
    var li = document.createElement("li");
    li.className = "summary-item";

    var title = document.createElement("button");
    title.type = "button";
    title.className = "summary-title summary-title-btn";
    title.textContent = guide.broadcastName || guide.title || "(안내)";
    if (guide && guide.id) {
      title.setAttribute("data-guide-id", guide.id);
    }
    var guideId = guide && guide.id ? guide.id : "";
    title.addEventListener("click", function (ev) {
      // 해시·검색·필터를 바꾸지 않고, 해당 안내 카드로만 이동합니다.
      ev.preventDefault();
      scrollToBroadcastGuide(guideId);
    });
    li.appendChild(title);

    // 방송사(있으면).
    var station = guideStationText(guide);
    if (station) {
      li.appendChild(buildTextElement("span", "summary-meta", station));
    }
    return li;
  }

  function isSafeHttpsUrl(url) {
    return typeof url === "string" && /^https:\/\//i.test(url.trim());
  }

  // 오프라인/배포 공통 포스터 자산 경로(상대경로)만 허용합니다.
  // 외부 URL·상위 경로·이중 슬래시·쿼리/프래그먼트는 받지 않습니다.
  function isSafeLocalAssetPath(value) {
    if (typeof value !== "string") {
      return false;
    }
    var path = value.trim();
    return (
      /^assets\/posters\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpg|jpeg|png|webp)$/i.test(path) &&
      path.indexOf("..") === -1 &&
      path.indexOf("//") === -1
    );
  }

  // 행사/안내 id에 연결된 로컬 포스터 경로를 찾습니다.
  //  - posterLocal 필드가 있으면 우선 사용합니다.
  //  - DB 행사 스트림처럼 원격 데이터만 내려온 경우를 위해 poster-local.js의
  //    id 맵을 사용합니다. 단, 원문 posterUrl이 함께 있고 맵의 원문과 다르면
  //    오래된 이미지를 붙이지 않도록 로컬 자산을 쓰지 않습니다.
  function posterLocalFor(item) {
    if (!item) {
      return "";
    }
    if (isSafeLocalAssetPath(item.posterLocal)) {
      return item.posterLocal.trim();
    }
    var map =
      typeof window !== "undefined" &&
      window.GUIDE_POSTER_LOCALS &&
      typeof window.GUIDE_POSTER_LOCALS === "object"
        ? window.GUIDE_POSTER_LOCALS
        : null;
    if (!map) {
      return "";
    }
    var ids = [];
    if (typeof item.id === "string" && item.id) {
      ids.push(item.id);
    }
    if (Array.isArray(item.aliases)) {
      for (var i = 0; i < item.aliases.length; i += 1) {
        if (typeof item.aliases[i] === "string" && item.aliases[i]) {
          ids.push(item.aliases[i]);
        }
      }
    }
    var remote = isSafeHttpsUrl(item.posterUrl) ? item.posterUrl.trim() : "";
    for (var j = 0; j < ids.length; j += 1) {
      var entry = map[ids[j]];
      if (!entry || !isSafeLocalAssetPath(entry.local)) {
        continue;
      }
      if (!remote || entry.source === remote) {
        return entry.local.trim();
      }
    }
    return "";
  }

  // 실제 포스터 후보를 로컬 자산 → 원격 원문 순서로 돌려줍니다.
  // 로컬 자산은 같은 출처라 CSP·광고차단의 영향을 받지 않고,
  // 원격 URL은 로컬 자산이 없거나 깨졌을 때만 대체로 사용합니다.
  function posterSourceList(item) {
    var sources = [];
    var local = posterLocalFor(item);
    if (local) {
      sources.push({ url: local, local: true });
    }
    if (item && isSafeHttpsUrl(item.posterUrl)) {
      sources.push({ url: item.posterUrl.trim(), local: false });
    }
    return sources;
  }

  // 2026-12-20: 가로로 긴 포스터(naturalWidth > naturalHeight * 1.1)만 같은 그림을
  // 흐리게 깔아(cover) 빈 공간을 채우고, 원래 그림 전체를 contain으로 그 위에 보여 줍니다.
  function isWidePosterImage(img) {
    return !!(
      img &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0 &&
      img.naturalWidth > img.naturalHeight * 1.1
    );
  }

  function setupWidePosterBackdrop(container, img, backdropClass) {
    if (!container || !img) {
      return;
    }
    function removeBackdrop() {
      var old = container.querySelector(":scope > ." + backdropClass);
      if (old && old.parentNode) {
        old.parentNode.removeChild(old);
      }
      container.classList.remove("has-wide-poster");
    }
    function update() {
      if (!isWidePosterImage(img)) {
        removeBackdrop();
        return;
      }
      var src = img.currentSrc || img.src || "";
      if (!src) {
        return;
      }
      var backdrop = container.querySelector(":scope > ." + backdropClass);
      if (!backdrop) {
        backdrop = document.createElement("img");
        backdrop.className = backdropClass;
        backdrop.alt = "";
        backdrop.setAttribute("aria-hidden", "true");
        backdrop.decoding = "async";
        container.insertBefore(backdrop, container.firstChild);
      }
      if (backdrop.getAttribute("src") !== src) {
        backdrop.src = src;
      }
      container.classList.add("has-wide-poster");
    }
    if (!img.__widePosterBackdropBound) {
      img.addEventListener("load", update);
      img.addEventListener("error", removeBackdrop);
      img.__widePosterBackdropBound = true;
    }
    img.__widePosterBackdropUpdate = update;
    update();
  }

  // 행사/안내 카드의 시각 요소(그림)를 만듭니다.
  //  - posterLocal(같은 출처 자산) 또는 확인된 공식 포스터(event.posterUrl, HTTPS)를 그립니다.
  //  - 없으면 그 항목의 '분류'(대분류/장르)에 맞는 기존 테마 자산·내장 벡터를 사용하고,
  //    '분류 이미지 · 공식 포스터 미확인'이라는 사실 그대로의 캡션을 함께 표시합니다.
  //  - 포스터 URL은 있는데 로드가 실패하면 '미확인'이 아니라 '불러오지 못했습니다'로 구분합니다.
  //  - 다른 행사 사진·가짜 공식 이미지·3자 이미지는 절대 쓰지 않습니다.
  //  - 실패 시 분류 대체 그림을 바꾸고, 그마저 없으면 상자를 조용히 숨깁니다.
  //  - alt는 장식(카드 옆)이면 빈 값, 상세(meaningfulAlt)면 제목 기반으로 둡니다.
  function buildMediaFigure(item, className, meaningfulAlt, fallbackMajorKey, bookingUrl) {
    var fig = document.createElement("figure");
    fig.className = className || "event-poster";

    // 실제 포스터를 그리는 내부 함수. 실패하면 다음 후보(원격)를 시도하고,
    // 모든 후보가 실패하면 분류 대체 그림으로 바꿉니다(빈 상자 방지).
    function applyPoster(source, index) {
      fig.classList.remove("event-poster-fallback", "has-wide-poster");
      fig.innerHTML = "";
      var img = document.createElement("img");
      // 2026-12-12: 이미지를 받는 동안 자리 표시(스켈레톤)를 보여 줍니다.
      fig.classList.add("is-loading");
      img.alt = meaningfulAlt ? (item && item.title ? item.title : "행사") + " 포스터" : "";
      img.loading = "lazy";
      img.decoding = "async";
      if (!source.local) {
        img.referrerPolicy = "no-referrer";
      }
      img.width = 120;
      img.height = 180;
      img.addEventListener("load", function () {
        fig.classList.remove("is-loading");
      });
      img.addEventListener("error", function () {
        var next = index + 1;
        if (next < sources.length) {
          applyPoster(sources[next], next);
        } else {
          applyFallback("load-failed");
        }
      });
      img.src = source.url;
      // 캐시에 이미 있던 이미지는 load 이벤트가 오지 않을 수 있으므로 바로 해제합니다.
      if (img.complete && img.naturalWidth > 0) {
        fig.classList.remove("is-loading");
      }
      var bookingLink = buildSafeExternalLink("", bookingUrl, "booking-poster-link");
      if (bookingLink) {
        bookingLink.appendChild(img);
        fig.appendChild(bookingLink);
      } else {
        fig.appendChild(img);
      }
      setupWidePosterBackdrop(fig, img, "event-poster-backdrop");
    }

    // 분류 대체 그림을 그리는 내부 함수(내장 SVG/테마 자산 + 진실 캡션).
    function applyFallback(reason) {
      fig.classList.remove("is-loading", "has-wide-poster");
      var majorKey = fallbackMajorKey || mediaFigureMajorKey(item);
      var uri = mediaFigureFallbackUri(majorKey);
      fig.innerHTML = "";
      fig.classList.add("event-poster-fallback");
      if (uri) {
        var img = document.createElement("img");
        img.src = uri;
        img.alt = "";
        img.setAttribute("aria-hidden", "true");
        img.decoding = "async";
        img.width = 120;
        img.height = 180;
        fig.appendChild(img);
      }
    }

    var sources = posterSourceList(item);
    if (sources.length > 0) {
      applyPoster(sources[0], 0);
    } else {
      applyFallback("missing");
    }
    return fig;
  }

  // 항목(행사/안내)이 속한 대분류 키를 찾습니다(대체 그림의 분류 기준).
  function mediaFigureMajorKey(item) {
    if (!item) {
      return "공연";
    }
    if (item.majorKey) {
      return item.majorKey;
    }
    var category = item.category;
    if (category === "공연" || category === "팬미팅" || category === "음악방송") {
      return category;
    }
    if (category === FANSIGN_GENRE_KEY) {
      return "팬미팅";
    }
    if (category === "기타 행사·방송") {
      return "기타 행사·방송";
    }
    // 안내 카드(discoveryGuides/broadcastGuides)는 majorKey/kind 로 대분류를 알 수 있습니다.
    if (item.guideMajor) {
      return item.guideMajor;
    }
    return "공연";
  }

  // 대분류에 맞는 대체 그림 URI. (1) 오프라인 팩커가 넣어 둔 window.GUIDE_OFFLINE_IMAGES
  // 상대경로 자산이 있으면 그것을, (2) 없으면 기존 ICON_SVG 글리프의 내장 벡터를 씁니다.
  // 외부 요청·새 파일 생성 없이 이미 지원되는 경로만 사용합니다.
  function mediaFigureFallbackUri(majorKey) {
    // (1) 오프라인 팩커 지원: 이미 지원되는 전역 맵이 있으면 상대경로 자산을 우선 사용.
    if (
      typeof window !== "undefined" &&
      window.GUIDE_OFFLINE_IMAGES &&
      typeof window.GUIDE_OFFLINE_IMAGES === "object" &&
      typeof window.GUIDE_OFFLINE_IMAGES[majorKey] === "string" &&
      window.GUIDE_OFFLINE_IMAGES[majorKey]
    ) {
      return window.GUIDE_OFFLINE_IMAGES[majorKey];
    }
    // (2) 기본: 기존 대분류 글리프의 내장 벡터(ICON_SVG)를 data URI로.
    return svgIconDataUri(majorGlyph(majorKey));
  }

  // 2026-12-13: 카드 상단 색 띠/정보 표에 쓰는 큰 분류 키.
  //  - 기타 행사·방송으로 옮겨온 잔여 공연은 표시와 같은 '기타 행사·방송'으로 둡니다.
  function cardCategoryKey(event) {
    if (movedOtherTypeFor(event)) {
      return "기타 행사·방송";
    }
    var category = event && event.category ? event.category : "";
    if (
      category === "공연" ||
      category === "팬미팅" ||
      category === "음악방송" ||
      category === "기타 행사·방송"
    ) {
      return category;
    }
    // 2026-12-19 사용자 요청(지시 6): 전시·축제·레저처럼 공연용 칸이 없는 대분류는
    //  카드에 '공연'이라는 맞지 않는 말을 쓰지 않고 그 대분류 이름을 그대로 씁니다.
    if (category === "전시" || category === "축제·레저" || category === "아동·가족" || category === "클래식" || category === "페스티벌" || category === "연극" || category === "뮤지컬" || category === "콘서트") {
      return category;
    }
    return "공연";
  }

  // 카드 정보 표의 '신청' 줄: 일정 배열에서 신청·접수 성격의 첫 값을 찾습니다.
  // 값이 없으면 줄을 만들지 않습니다(추측 금지).
  function conciseScheduleValue(value) {
    return String(value || "")
      .replace(/^시작·마감시각 미확인 — 로그인 후 공식 신청 화면에서 확인$/, "신청 기간 미확인")
      .replace(/^2차 티켓 오픈 안내\s*[:：]\s*/, "");
  }

  function firstScheduleValue(event, keywords) {
    var schedule = event && event.schedule;
    if (!Array.isArray(schedule)) {
      return "";
    }
    for (var i = 0; i < schedule.length; i++) {
      var row = schedule[i];
      if (!row || !row.value) {
        continue;
      }
      var label = String(row.label || "");
      for (var k = 0; k < keywords.length; k++) {
        if (label.indexOf(keywords[k]) !== -1) {
          return conciseScheduleValue(row.value);
        }
      }
    }
    return "";
  }

  // 2026-12-14 사용자 요청: 카드의 '공연 · 콘서트' 줄 위에 예매 시작 일자를 표시합니다.
  //  - 공식 일정(schedule)의 예매·티켓 라벨에서만 가져옵니다(날짜 추정 금지).
  //  - '일반 예매'를 우선하고, 없으면 첫 예매/티켓 오픈 값을 씁니다.
  //  - 안내·마감·취소·변경·인증 문구는 시작일이 아니므로 제외합니다.
  function bookingStartValue(event) {
    var schedule = event && Array.isArray(event.schedule) ? event.schedule : [];
    var general = "";
    var fallback = "";
    for (var i = 0; i < schedule.length; i += 1) {
      var row = schedule[i] || {};
      var label = String(row.label || "").trim();
      var value = String(row.value || "").trim();
      if (!label || !value) {
        continue;
      }
      if (label.indexOf("예매") === -1 && label.indexOf("티켓") === -1) {
        continue;
      }
      if (/공식\s*예매\s*안내|마감|취소|변경|인증/.test(label)) {
        continue;
      }
      if (label.indexOf("일반") !== -1) {
        if (!general) {
          general = value;
        }
        continue;
      }
      if (!fallback) {
        fallback = value;
      }
    }
    return general || fallback;
  }

  // 예매 시작 값 표시용 정리:
  //  - '2차 티켓 오픈 안내 : 11월 20일 ...'처럼 안내 문구가 앞에 붙으면 날짜 부분만 씁니다.
  //  - 연도가 명시된 값만 formatKoreanDateTextFull로 yyyy.mm.dd로 바꿉니다.
  //    (연도가 없는 값에 공연 시작일을 기준으로 연도를 붙이면 예매일이 다음 해로 잘못 표시될 수 있습니다.)
  //  - 카드에서는 한국 시각과 첫 날짜만 보여 주고, 현지 시각·회차 설명은 상세에서 확인합니다.
  function formatBookingStartText(value, event) {
    var text = String(value || "").trim();
    text = text.replace(/^.*?(?:티켓|예매)[^:：]*[:：]\s*/, "");
    if (/\d{4}\s*년|\d{4}[.\-/]\d{1,2}/.test(text)) {
      text = formatKoreanDateTextFull(text, event && event.startDate);
    } else {
      text = formatKoreanDateText(text);
    }
    return text.split(" / ")[0].split(" · ")[0];
  }

  // 예매 시작 값에서 연·월·일이 모두 확인되는 날짜만 'YYYY-MM-DD'로 읽습니다.
  // 연도가 없는 값(예: '11월 20일')은 해석하지 않아 올해/내년을 임의로 추정하지 않습니다.
  function bookingStartIsoDate(value) {
    var text = String(value || "");
    var match = text.match(/(?:19|20)\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}/);
    if (!match) {
      return "";
    }
    var parts = match[0].match(/(?:19|20)\d{2}|\d{1,2}/g);
    if (!parts || parts.length < 3) {
      return "";
    }
    var iso =
      parts[0] + "-" + ("0" + parts[1]).slice(-2) + "-" + ("0" + parts[2]).slice(-2);
    return isIsoDate(iso) ? iso : "";
  }

  // '예매 시작' 줄에는 실제 날짜·시각이 있는 값만 표시합니다.
  // '예매 가능' 같은 상태 문구를 '예매 시작 예매 가능'처럼 앞에 붙여 어색하게 보이지 않게 합니다.
  function hasBookingStartWhen(value) {
    return /(?:\d{1,2}\s*[월.\-\/]\s*\d{1,2})|(?:\d{1,2}:\d{2})/.test(String(value || ""));
  }

  // 오늘(한국 날짜)보다 이미 지난 '예매 시작'은 카드 맨 위 강조 줄에서 숨깁니다.
  // 지난 날짜가 카드 첫 줄을 차지하면 지금 예매할 수 있는지 읽기 어렵기 때문입니다.
  // 날짜를 확인할 수 없는 값은 숨기지 않고 그대로 둡니다.
  function isPastBookingStart(value) {
    var iso = bookingStartIsoDate(value);
    if (!iso) {
      return false;
    }
    return iso < todayKstIso();
  }

  // 상세 화면에 사용할 첫 번째 HTTPS 출처를 찾습니다.
  function firstSafeSource(event) {
    var sources = event && event.sources;
    if (!Array.isArray(sources)) {
      return null;
    }
    for (var i = 0; i < sources.length; i++) {
      var source = sources[i];
      if (source && source.label && isSafeHttpsUrl(source.url)) {
        if (typeof officialApplyUrl === "function") {
          return { label: source.label, url: officialApplyUrl(source.url) };
        }
        return source;
      }
    }
    return null;
  }

  function buildCardSpecRow(label, value) {
    if (!value) {
      return null;
    }
    var row = document.createElement("div");
    row.appendChild(buildTextElement("dt", null, label));
    row.appendChild(buildTextElement("dd", null, value));
    return row;
  }

  // 카드 왼쪽의 작은 공식 포스터. 확인된 로컬 사본/원문만 쓰고, 없으면 만들지 않습니다.
  function buildCardPoster(event) {
    var sources = posterSourceList(event);
    if (sources.length === 0) {
      return null;
    }
    var img = document.createElement("img");
    img.className = "td-card-poster";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.loading = "lazy";
    img.decoding = "async";
    // 2026-12-18 A-6: 화면 밖 포스터가 자리 크기를 미리 알게 해 레이아웃이 밀리지 않도록
    // 기본 크기(가로×세로)를 넣습니다. 실제 표시 크기는 CSS가 정합니다.
    img.width = 120;
    img.height = 180;
    var index = 0;
    img.addEventListener("error", function () {
      index += 1;
      if (index < sources.length) {
        img.src = sources[index].url;
      } else if (img.parentNode) {
        var link = img.parentNode;
        if (link.parentNode) link.parentNode.classList.remove("has-poster");
        link.remove();
      }
    });
    img.src = sources[0].url;
    return img;
  }

  // 2026-12-19: 포스터가 없거나 읽지 못한 행사도 같은 2:3 자리에 분류 그림과 분류 이름을 둡니다.
  // 새 그림 파일을 만들지 않고 기존 분류 아이콘(내장 SVG/테마 자산)만 씁니다.
  function buildCardPosterFallback(event) {
    var wrap = document.createElement("span");
    wrap.className = "td-card-poster-fallback";
    var iconKey = (event && (event.performanceType || eventGenre(event))) || cardCategoryKey(event);
    var uri = mediaFigureFallbackUri(iconKey);
    if (!uri) {
      uri = mediaFigureFallbackUri(mediaFigureMajorKey(event));
    }
    if (!uri && typeof svgIconDataUri === "function") {
      uri = svgIconDataUri("🎭");
    }
    if (uri) {
      var icon = document.createElement("img");
      icon.className = "td-card-fallback-icon";
      icon.src = uri;
      icon.alt = "";
      icon.setAttribute("aria-hidden", "true");
      icon.decoding = "async";
      icon.width = 64;
      icon.height = 64;
      wrap.appendChild(icon);
    }
    var label = document.createElement("span");
    label.className = "td-card-fallback-label";
    label.textContent = localizeTerm(iconKey || cardCategoryKey(event)) || "";
    wrap.appendChild(label);
    return wrap;
  }

  // 카드 위쪽 포스터 자리(2:3). 실제 포스터는 contain으로 전체를 보이고,
  // 없거나 실패하면 같은 자리에 분류 그림+이름을 유지합니다(자리 높이 동일).
  function buildTicketCardMedia(event) {
    var media = document.createElement("div");
    media.className = "td-card-media";
    var link = eventDetailLink(event, "card-poster-link");
    link.setAttribute("aria-label", displayTextWithKoreanDates(event.title) || "(제목 없음)");
    media.appendChild(link);

    function showFallback(stateName) {
      link.innerHTML = "";
      link.classList.remove("is-loading", "has-wide-poster");
      link.appendChild(buildCardPosterFallback(event));
      media.setAttribute("data-poster-state", stateName || "fallback");
    }

    var sources = posterSourceList(event);
    if (sources.length === 0) {
      showFallback("missing");
    } else {
      media.setAttribute("data-poster-state", "image");
      link.classList.add("is-loading");
      var img = document.createElement("img");
      img.className = "td-card-poster";
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.loading = "lazy";
      img.decoding = "async";
      img.width = 120;
      img.height = 180;
      var sourceIndex = 0;
      img.addEventListener("load", function () {
        link.classList.remove("is-loading");
      });
      img.addEventListener("error", function () {
        sourceIndex += 1;
        if (sourceIndex < sources.length) {
          link.classList.add("is-loading");
          img.src = sources[sourceIndex].url;
        } else {
          showFallback("error");
        }
      });
      img.src = sources[0].url;
      if (img.complete && img.naturalWidth > 0) {
        link.classList.remove("is-loading");
      }
      link.appendChild(img);
      setupWidePosterBackdrop(link, img, "td-card-poster-backdrop");
    }
    return media;
  }

  // 홈과 분류 목록이 공유하는 행사 카드(2026-12-19 포스터 격자형).
  //  글 순서: 상태 배지 → 제목(2줄) → 날짜 → 장소 → 평점.
  //  조회수는 카드에서 빼고(상세에는 유지), 예매 시작·분류·부제 줄은 상세에서 봅니다.
  function buildTicketCardBody(event) {
    var cardBody = document.createElement("div");
    cardBody.className = "td-card-body";

    var media = buildTicketCardMedia(event);
    var cardFavoriteBtn = buildFavoriteButton(event, "card-favorite-btn", true);
    if (cardFavoriteBtn) {
      media.appendChild(cardFavoriteBtn);
    }
    cardBody.appendChild(media);

    var info = document.createElement("div");
    info.className = "td-card-info";

    var statusKey = eventStatus(event);
    var badges = document.createElement("div");
    badges.className = "td-card-badges";
    badges.appendChild(
      buildTextElement("span", "td-status td-status-" + statusKey, statusLabelText(statusKey))
    );
    var cardBookingInfo = bookingStatusInfoFor(event);
    if (cardBookingInfo) {
      var cardBookingBadge = buildBookingStatusBadge(cardBookingInfo);
      if (cardBookingBadge) {
        badges.appendChild(cardBookingBadge);
      }
    }
    info.appendChild(badges);

    var title = buildTextElement("h3", "td-card-title", "");
    var titleLink = eventDetailLink(event, "event-title-link");
    titleLink.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
    title.appendChild(titleLink);
    info.appendChild(title);

    var spec = document.createElement("dl");
    spec.className = "td-card-spec";
    var dateRow = document.createElement("div");
    dateRow.className = "td-card-date-row";
    dateRow.appendChild(buildTextElement("dt", null, tr("schedule")));
    dateRow.appendChild(
      buildTextElement("dd", "td-card-date", formatCardDateText(event))
    );
    spec.appendChild(dateRow);
    var placeRow = document.createElement("div");
    placeRow.className = "td-card-place-row";
    placeRow.appendChild(buildTextElement("dt", null, tr("venue")));
    placeRow.appendChild(
      buildTextElement(
        "dd",
        "td-card-place card-place",
        localizePlaceText(event.placeText) || tr("unknownPlace")
      )
    );
    spec.appendChild(placeRow);
    info.appendChild(spec);

    appendEventMetrics(info, event, "td-card-metrics", false);
    cardBody.appendChild(info);
    return cardBody;
  }

  function buildEventCard(event) {
    var li = document.createElement("li");
    li.className = "card td-card td-card-grid";
    if (event.id) {
      li.setAttribute("data-event-id", event.id);
    }
    li.setAttribute("data-category", cardCategoryKey(event));

    var stripe = document.createElement("span");
    stripe.className = "td-card-stripe";
    stripe.setAttribute("aria-hidden", "true");
    li.appendChild(stripe);

    li.appendChild(buildTicketCardBody(event));
    return li;
  }

  function renderList() {
    var major = currentMajor();
    // 2026-12-17 P0: 상황별 바로가기·적용 조건 요약·결과 내 재검색 표시를 현재 상태와 맞춥니다.
    renderQuickFilters("browse");
    renderAppliedConditions("browse");
    syncRefineSearchUI();
    // 공연장 화면: 행사 카드 대신 장소 목록/장소별 일정을 그립니다.
    if (isVenueMajorKey(major.key) && !state.searchCross) {
      if (browseStatusFilters) {
        browseStatusFilters.hidden = true;
      }
      if (browseSortRow) {
        browseSortRow.hidden = true;
      }
      if (eventSummaryArea) {
        eventSummaryArea.innerHTML = "";
        eventSummaryArea.hidden = true;
      }
      eventList.innerHTML = "";
      if (eventList) {
        eventList.hidden = true;
      }
      if (browseCalendar) {
        browseCalendar.hidden = true;
      }
      if (searchGuideArea) {
        searchGuideArea.hidden = true;
        searchGuideArea.innerHTML = "";
      }
      emptyMessage.hidden = true;
      expiredMessage.hidden = true;
      upcomingMessage.hidden = true;
      if (resultCount) {
        resultCount.textContent = "";
      }
      renderVenueArea();
      return;
    }
    if (eventList) {
      eventList.hidden = state.scheduleView === "calendar";
    }
    if (eventSummaryArea) {
      eventSummaryArea.hidden = state.scheduleView === "calendar";
    }
    // 2026-12-13: 날짜·지역·상태 필터를 모든 행사 화면에서 같은 순서로 제공합니다.
    if (browseStatusFilters) {
      browseStatusFilters.innerHTML = "";
      if (major.kind === "events") {
        browseStatusFilters.hidden = false;
        browseStatusFilters.appendChild(buildBrowseStatusChip("all", statusLabelText("all")));
        browseStatusFilters.appendChild(buildBrowseStatusChip("ongoing", statusLabelText("ongoing")));
        browseStatusFilters.appendChild(buildBrowseStatusChip("upcoming", statusLabelText("upcoming")));
        browseStatusFilters.appendChild(buildBrowseStatusChip("unknown", statusLabelText("unknown")));
      } else {
        browseStatusFilters.hidden = true;
      }
    }
    // 2026-12-11: 정렬 컨트롤을 현재 상태와 동기화합니다.
    if (browseSortRow) {
      browseSortRow.hidden = false;
    }
    if (browseSortSelect) {
      browseSortSelect.value = state.sort || "schedule";
    }
    if (browseDateFilter) {
      browseDateFilter.value = state.scheduleDate;
    }
    if (browseRegionFilter) {
      browseRegionFilter.value = state.scheduleRegion;
    }
    // 2026-12-19: 극장 조건은 '연극' 화면에서만 보입니다. 다른 분류로 가면 숨기고
    // 조건도 해제합니다(남아 있는 조건이 목록을 잘못 좁히지 않게).
    var theaterLabel = document.getElementById("browse-theater-filter-label");
    var theaterVisible = major.kind === "events" && major.key === "연극" && !state.searchCross;
    if (!theaterVisible && state.scheduleTheater !== "all") {
      state.scheduleTheater = "all";
    }
    if (theaterLabel) {
      theaterLabel.hidden = !theaterVisible;
    }
    if (browseTheaterFilter) {
      if (!theaterVisible) {
        browseTheaterFilter.value = "all";
      } else {
        browseTheaterFilter.value = state.scheduleTheater || "all";
      }
    }
    var list = sortEventsForDisplay(filterEvents());
    var categoryEvents = ALL_EVENTS.filter(function (event) {
      return eventMatchesMajorCategory(event, major.key);
    });
    var expiredCount = categoryEvents.length - categoryEvents.filter(isEventVisible).length;
    var guideOnlyMajor =
      major.kind === "events" && (major.key === "음악방송" || major.key === "기타 행사·방송");
    var guideOnlyCount = guideOnlyMajor
      ? filterGuidesForMajor(guideSourceForMajor(major.key), major.key, normalizeQuery(state.query)).length
      : 0;
    // 2026-12-19: 검색 결과에 방송·방청 안내도 함께 보여 줍니다(행사 목록 위).
    var guideSearchCount =
      typeof renderSearchGuides === "function" ? renderSearchGuides() : 0;
    // 2026-12-19 수정 1: 행사 0건이고 안내만 있으면 결과 내 재검색·상황별 버튼·조건 칸을 숨깁니다.
    var guideOnlySearch =
      list.length === 0 &&
      (normalizeQuery(state.query) !== "" || normalizeQuery(state.refineQuery) !== "") &&
      (guideSearchCount > 0 || (guideOnlyMajor && guideOnlyCount > 0));
    if (browseFilterPanel) {
      browseFilterPanel.hidden = guideOnlySearch;
    }
    if (guideOnlySearch) {
      if (browseRefineBar) {
        browseRefineBar.hidden = true;
      }
      if (browseQuickFilters) {
        browseQuickFilters.hidden = true;
      }
      if (browseAppliedConditions) {
        browseAppliedConditions.hidden = true;
      }
    }
    var queryActive =
      normalizeQuery(state.query) !== "" ||
      normalizeQuery(state.refineQuery) !== "" ||
      state.minor !== "all" ||
      state.genre !== "all" ||
      state.scheduleDate !== "all" ||
      state.scheduleRegion !== "all" ||
      state.scheduleTheater !== "all" ||
      state.quickFilter !== "";

    // 요약 목록: 전체 카드보다 위에 간단한 제목 + 메타 행을 먼저 보여 줍니다.
    // 현재 검색·분류·정렬 결과(list)와 같은 목록을 쓰므로 건수·순서가 일치합니다.
    // 음악방송/기타 행사·방송은 위 방송 안내 영역의 '회차별 모집' 요약이 같은 목록을
    // 이미 보여 주므로 여기서 중복해 그리지 않습니다(그 요약을 재사용·보강).
    var broadcastGuideMajor =
      major.kind === "events" &&
      (major.key === "음악방송" || major.key === "기타 행사·방송");
    if (eventSummaryArea) {
      eventSummaryArea.innerHTML = "";
      if (list.length > 0 && !broadcastGuideMajor) {
        var summaryTitle = "행사 요약";
        eventSummaryArea.appendChild(buildEventSummarySection(list, summaryTitle));
      }
    }

    eventList.innerHTML = "";
    // 2026-11-20: 음악방송/기타 행사·방송도 '날짜별 방청 회차'를 아래에 콤팩트 카드로 그립니다.
    // 요약(위 방송 안내 영역의 '회차별' 요약) 제목을 누르면 이 카드로 정확히 이동합니다(#3 콤팩트 카드).
    // (공식 프로그램 안내는 위 안내 영역의 안내 카드가 담당하므로 여기서 중복해 그리지 않습니다.)
    // 2026-12-14 사용자 요청: 날짜 묶음 제목이 한 줄 전체를 차지해 생기던 오른쪽 빈칸을 없애고,
    // 아래 날짜의 카드가 앞 줄의 빈칸을 채우도록 제목 없이 정렬 순서대로 카드만 그립니다.
    // 날짜는 이미 각 카드의 '일정' 줄에 표시되므로 정보는 그대로 남습니다.
    // 2026-12-19: 카드가 아주 많을 때 화면이 멈추지 않도록 끊어 그리고 '더 보기'로 늘립니다.
    var visibleList = list;
    if (list.length > state.browseLimit) {
      visibleList = list.slice(0, state.browseLimit);
    }
    visibleList.forEach(function (event) {
      eventList.appendChild(buildEventCard(event));
    });
    if (browseMoreBtn) {
      if (list.length > visibleList.length) {
        browseMoreBtn.hidden = false;
        browseMoreBtn.textContent = tr("moreRemaining", { value: list.length - visibleList.length });
        browseMoreBtn.onclick = function () {
          state.browseLimit += moreEventsStep();
          renderList();
        };
      } else {
        browseMoreBtn.hidden = true;
        browseMoreBtn.onclick = null;
      }
    }

    // 0건 원인을 미수집(자료 없음) / 선택 필터 / 만료로 구분합니다.
    emptyMessage.hidden = true;
    expiredMessage.hidden = true;
    upcomingMessage.hidden = true;
    clearEmptyActions();

    if (list.length === 0) {
      // 음악방송/기타 행사·방송은 실제 '회차 모집' 자료가 0건입니다(공식 안내는 위 별도 영역).
      // 어떤 하위분류를 골라도 '없는 전체' 안내를 하지 않고, 회차 모집만 미확인임을 한정해 안내합니다.
      // 2026-12-19: 행사 0건이어도 맞는 방송·방청 안내가 있으면 '결과 없음' 문구를 보여 주지 않습니다.
      var hasMatchingGuides = guideSearchCount > 0 || (guideOnlyMajor && guideOnlyCount > 0);
      var searchActive = normalizeQuery(state.query) !== "" || normalizeQuery(state.refineQuery) !== "";
      if (!hasMatchingGuides) {
        if (guideOnlyMajor) {
          setEmptyMessageText(tr("emptyGuideOnly"));
          emptyMessage.hidden = false;
        } else if (major.kind === "events" && categoryEvents.length === 0) {
          upcomingMessage.textContent = tr("emptyCategory");
          upcomingMessage.hidden = false; // 미수집 대분류(팬미팅)
          setupEmptyActions("category");
        } else if (expiredCount > 0 && !queryActive) {
          expiredMessage.textContent = tr("emptyExpired");
          expiredMessage.hidden = false; // 만료
        } else if (searchActive) {
          setEmptyMessageText(tr("emptyFilter") + " " + tr("emptySearchHelp"));
          emptyMessage.hidden = false;
          setupEmptyActions("search");
        } else if (state.quickFilter === "openSoon" || state.quickFilter === "closingSoon") {
          setEmptyMessageText(tr(state.quickFilter === "openSoon" ? "emptyQuickOpen" : "emptyQuickClosing"));
          emptyMessage.hidden = false;
          setupEmptyActions("filters");
        } else if (major.kind === "events" && state.genre === FANSIGN_GENRE_KEY) {
          // 팬사인회 특수 필터(행사 형식)로 걸린 결과가 없을 때.
          setEmptyMessageText(tr("emptyFanSign"));
          emptyMessage.hidden = false;
          setupEmptyActions("filters");
        } else {
          setEmptyMessageText(tr("emptyFilter"));
          emptyMessage.hidden = false;
          setupEmptyActions("filters");
        }
      }
    }

    if (list.length > 0) {
      resultCount.textContent = countText("eventsCount", list.length);
    } else if (guideOnlyMajor && browseStatusKey() === "all") {
      resultCount.textContent = tr("guidesCount", { value: guideOnlyCount });
    } else {
      resultCount.textContent = countText("eventsCount", list.length);
    }

    if (state.selectedId) {
      var stillVisible = list.some(function (event) {
        return event.id === state.selectedId;
      });
      // 같은 방송의 다른 회차로 화면에서 숨겨진 행사도 찜·상세 주소로 열었을 때는 유지합니다.
      if (!stillVisible && typeof findSavedEventRecord === "function" && findSavedEventRecord(state.selectedId)) {
        stillVisible = true;
      }
      if (!stillVisible) {
        state.selectedId = null;
        renderDetailPlaceholder();
      } else {
        renderDetail(state.selectedId, false);
      }
    }
    // 달력 보기: 같은 필터 결과를 월별로 배치합니다.
    if (browseCalendar) {
      buildScheduleCalendar(browseCalendar, list, tr("homeSectionTitle"));
    }
    applyScheduleView();
  }

  // 12월 7일 공개 카탈로그에서 ID·제목·공연 기간이 일치하고 개별 예매처가 있는 공연.
  // 판매 종료·취소 표기와 공통 예매 페이지는 제외합니다.
  var verifiedBookingByEvent = {
    "naver-play-41049721": "https://nol.yanolja.com/ticket/products/26005602",
    "naver-play-41999459": "https://booking.naver.com/booking/12/bizes/1735006",
    "naver-play-40653803": "https://booking.naver.com/booking/12/bizes/1584675",
    "naver-play-40814759": "https://nol.yanolja.com/ticket/products/26002711",
    "naver-play-40814790": "https://nol.yanolja.com/ticket/products/26003308",
    "naver-play-40929176": "https://booking.naver.com/booking/12/bizes/1613792",
    "naver-play-40968321": "https://nol.yanolja.com/ticket/products/26004699",
    "naver-play-41264705": "https://booking.naver.com/booking/12/bizes/1654357",
    "naver-play-41463979": "https://booking.naver.com/booking/12/bizes/1672539",
    "naver-play-41592973": "https://booking.naver.com/booking/12/bizes/1684434",
    "naver-play-41683442": "https://booking.naver.com/booking/12/bizes/1193914",
    "naver-play-41716467": "https://nol.yanolja.com/ticket/products/26010588",
    "naver-play-41779277": "https://booking.naver.com/booking/12/bizes/1709700",
    "naver-play-41794709": "https://booking.naver.com/booking/12/bizes/1601964",
    "naver-play-41817804": "https://booking.naver.com/booking/12/bizes/1710303",
    "naver-play-41904010": "https://booking.naver.com/booking/12/bizes/1726783",
    "naver-play-41910436": "https://nol.yanolja.com/ticket/products/26012370",
    "naver-play-41919736": "https://nol.yanolja.com/ticket/products/26012468",
    "naver-play-41923415": "https://booking.naver.com/booking/12/bizes/1723915",
    "naver-play-41923420": "https://booking.naver.com/booking/12/bizes/1723928",
    "naver-play-41944248": "https://nol.yanolja.com/ticket/products/26013369",
    "naver-play-41998337": "https://booking.naver.com/booking/12/bizes/1729998",
    "naver-play-42020664": "https://booking.naver.com/booking/12/bizes/1737294",
    "naver-play-42046272": "https://booking.naver.com/booking/12/bizes/1746009",
    "naver-play-42070075": "https://nol.yanolja.com/ticket/products/26013615",
    "naver-play-42070340": "https://booking.naver.com/booking/12/bizes/1739036",
    "naver-play-42070739": "https://booking.naver.com/booking/12/bizes/1739638",
    "naver-play-42127649": "https://nol.yanolja.com/ticket/products/26013760",
    "naver-play-42128206": "https://booking.naver.com/booking/12/bizes/1749512",
    "naver-play-42128229": "https://booking.naver.com/booking/12/bizes/1749474",
    "naver-play-42129037": "https://booking.naver.com/booking/12/bizes/547262",
    "naver-play-42132599": "https://booking.naver.com/booking/12/bizes/1744021",
    "naver-play-42140831": "https://booking.naver.com/booking/12/bizes/1767074",
    "naver-play-42156435": "https://booking.naver.com/booking/12/bizes/1539493",
    "naver-play-42184522": "https://booking.naver.com/booking/12/bizes/1749122",
    "naver-play-42196526": "https://booking.naver.com/booking/12/bizes/1748523",
    "naver-play-42196598": "https://booking.naver.com/booking/12/bizes/948250",
    "naver-play-42201446": "https://booking.naver.com/booking/12/bizes/1752665",
    "naver-play-42219801": "https://booking.naver.com/booking/12/bizes/1659987",
    "naver-play-42223571": "https://booking.naver.com/booking/12/bizes/1756354",
    "naver-play-42225460": "https://booking.naver.com/booking/12/bizes/1755496",
    "naver-play-42231783": "https://booking.naver.com/booking/12/bizes/1754798",
    "naver-play-42238478": "https://booking.naver.com/booking/12/bizes/1280089",
    "naver-play-42245296": "https://booking.naver.com/booking/12/bizes/1761951",
    "naver-play-42245372": "https://nol.yanolja.com/ticket/products/26014766",
    "naver-play-42252612": "https://booking.naver.com/booking/5/bizes/1756034",
    "naver-play-42253521": "https://booking.naver.com/booking/12/bizes/1758113",
    "naver-play-42253659": "https://booking.naver.com/booking/12/bizes/1783965",
    "naver-play-42253826": "https://nol.yanolja.com/ticket/products/26015398",
    "naver-play-42265665": "https://booking.naver.com/booking/12/bizes/724727",
    "naver-play-42276722": "https://nol.yanolja.com/ticket/products/26015035",
    "naver-play-42282342": "https://booking.naver.com/booking/12/bizes/1761244",
    "naver-play-42283262": "https://booking.naver.com/booking/12/bizes/1762642",
    "naver-play-42290181": "https://booking.naver.com/booking/12/bizes/1763011",
    "naver-play-42296251": "https://booking.naver.com/booking/12/bizes/1765998",
    "naver-play-42296466": "https://booking.naver.com/booking/12/bizes/668054",
    "naver-play-42306791": "https://booking.naver.com/booking/12/bizes/1765200",
    "naver-play-42320725": "https://booking.naver.com/booking/12/bizes/1767277",
    "naver-play-42321049": "https://nol.yanolja.com/ticket/products/26015642",
    "naver-play-42327752": "https://booking.naver.com/booking/12/bizes/1763887",
    "naver-play-42329017": "https://booking.naver.com/booking/12/bizes/1767209",
    "naver-play-42335825": "https://nol.yanolja.com/ticket/products/26015816",
    "naver-play-42345233": "https://booking.naver.com/booking/12/bizes/1769329",
    "naver-play-42345727": "https://booking.naver.com/booking/12/bizes/1772806",
    "naver-play-42467541": "https://booking.naver.com/booking/12/bizes/1497455",
    "naver-play-42467637": "https://booking.naver.com/booking/12/bizes/1770336",
    "naver-play-42472384": "https://booking.naver.com/booking/12/bizes/1770503",
    "naver-play-42473574": "https://booking.naver.com/booking/12/bizes/380452",
    "naver-play-42474065": "https://nol.yanolja.com/ticket/products/26015976",
    "naver-play-42474861": "https://booking.naver.com/booking/12/bizes/1768029",
    "naver-play-42474993": "https://booking.naver.com/booking/12/bizes/1770790",
    "naver-play-42475016": "https://booking.naver.com/booking/12/bizes/1772833",
    "naver-play-42492257": "https://nol.yanolja.com/ticket/products/26016173",
    "naver-play-42498682": "https://booking.naver.com/booking/12/bizes/1777760",
    "naver-play-42498950": "https://booking.naver.com/booking/12/bizes/1124917",
    "naver-play-42509900": "https://booking.naver.com/booking/12/bizes/895003",
    "naver-play-42510426": "https://nol.yanolja.com/ticket/products/26016548",
    "naver-play-42516036": "https://booking.naver.com/booking/12/bizes/1786831",
    "naver-play-42736538": "https://nol.yanolja.com/ticket/products/26016276",
    "naver-play-42736991": "https://booking.naver.com/booking/12/bizes/1776933",
    "naver-play-42742286": "https://booking.naver.com/booking/12/bizes/1773705",
    "naver-play-42743836": "https://nol.yanolja.com/ticket/products/26016585",
    "naver-play-42743850": "https://booking.naver.com/booking/5/bizes/1772364",
    "naver-play-42749229": "https://booking.naver.com/booking/12/bizes/1769740",
    "naver-play-42750178": "https://booking.naver.com/booking/12/bizes/1792199",
    "naver-play-42759472": "https://booking.naver.com/booking/12/bizes/1741081",
    "naver-play-42765223": "https://booking.naver.com/booking/12/bizes/1781306",
    "naver-play-42765479": "https://nol.yanolja.com/ticket/products/26016530",
    "naver-play-42765559": "https://booking.naver.com/booking/12/bizes/1781659",
    "naver-play-42766099": "https://booking.naver.com/booking/12/bizes/1781878",
    "naver-play-42772581": "https://booking.naver.com/booking/12/bizes/1783858",
    "naver-play-42772584": "https://booking.naver.com/booking/12/bizes/1783785",
    "naver-play-42772585": "https://booking.naver.com/booking/12/bizes/1783810",
    "naver-play-42772714": "https://booking.naver.com/booking/12/bizes/1783204",
    "naver-play-42772726": "https://nol.yanolja.com/ticket/products/26016708",
    "naver-play-42772970": "https://booking.naver.com/booking/12/bizes/1783615",
    "naver-play-42772973": "https://booking.naver.com/booking/12/bizes/1783585",
    "naver-play-42817918": "https://booking.naver.com/booking/12/bizes/1783906",
    "naver-play-35201399": "https://booking.naver.com/booking/12/bizes/1081759",
    "naver-play-41607648": "https://booking.naver.com/booking/12/bizes/1677218",
    "naver-play-37359884": "https://booking.naver.com/booking/5/bizes/1606804",
    "naver-play-13881110": "https://booking.naver.com/booking/12/bizes/462246",
    "naver-play-34083879": "https://nol.yanolja.com/ticket/products/24007080",
    "naver-play-40256901": "https://booking.naver.com/booking/12/bizes/1528013",
    "naver-play-25744568": "https://nol.yanolja.com/ticket/products/22001159",
    "naver-play-28499111": "https://booking.naver.com/booking/12/bizes/661611",
    "naver-play-36218935": "https://booking.naver.com/booking/12/bizes/482865",
    "naver-play-40814413": "https://nol.yanolja.com/ticket/products/26002527",
    "naver-play-33906780": "https://booking.naver.com/booking/5/bizes/1118945",
    "naver-play-41552982": "https://nol.yanolja.com/ticket/products/26009196",
    "naver-play-9307960": "https://booking.naver.com/booking/12/bizes/208718",
    "naver-play-33718998": "https://nol.yanolja.com/ticket/products/26002626",
    "naver-play-40763318": "https://nol.yanolja.com/ticket/products/26002144",
    "naver-play-6783436": "https://booking.naver.com/booking/12/bizes/162613",
    "naver-play-33678047": "https://nol.yanolja.com/ticket/products/24008626",
    "naver-play-42749228": "https://booking.naver.com/booking/12/bizes/1769981",
    "naver-play-33608358": "https://booking.naver.com/booking/12/bizes/1070158",
    "naver-play-37593515": "https://booking.naver.com/booking/12/bizes/1199351",
    "naver-play-19124302": "https://booking.naver.com/booking/12/bizes/573321",
    "naver-play-3232986": "https://nol.yanolja.com/ticket/products/24006928",
    "naver-play-34356270": "https://booking.naver.com/booking/12/bizes/1197811",
    "naver-play-36621876": "https://booking.naver.com/booking/12/bizes/1295915",
    "naver-play-40929166": "https://booking.naver.com/booking/12/bizes/1617421",
    "naver-play-40200476": "https://booking.naver.com/booking/12/bizes/1528523",
    "naver-play-40445198": "https://nol.yanolja.com/ticket/products/25018150",
    "naver-play-38097837": "https://booking.naver.com/booking/12/bizes/1499564",
    "naver-play-42336083": "https://booking.naver.com/booking/12/bizes/1752702",
    "naver-play-41531622": "https://booking.naver.com/booking/12/bizes/1661745",
    "naver-play-11848541": "https://nol.yanolja.com/ticket/products/21007488",
    "naver-play-4481354": "https://nol.yanolja.com/ticket/products/22007314",
    "naver-play-38081566": "https://booking.naver.com/booking/12/bizes/1503611",
    "naver-play-31721464": "https://nol.yanolja.com/ticket/products/26003518",
    "naver-play-36363155": "https://booking.naver.com/booking/12/bizes/1324314",
    "naver-play-36545077": "https://booking.naver.com/booking/12/bizes/1337519",
    "naver-play-41037568": "https://booking.naver.com/booking/12/bizes/1630241",
    "naver-play-4148153": "https://booking.naver.com/booking/12/bizes/601957",
    "naver-play-31633400": "https://booking.naver.com/booking/12/bizes/923208",
    "naver-play-9315490": "https://booking.naver.com/booking/12/bizes/140612",
    "naver-play-18434562": "https://booking.naver.com/booking/12/bizes/348118",
    "naver-play-41303564": "https://nol.yanolja.com/ticket/products/26007360",
    "naver-play-25568221": "https://booking.naver.com/booking/12/bizes/900890",
    "naver-play-36936500": "https://nol.yanolja.com/ticket/products/25006966",
    "naver-play-41406375": "https://booking.naver.com/booking/12/bizes/1558909",
    "naver-play-42489322": "https://booking.naver.com/booking/5/bizes/1770636",
    "naver-play-42772688": "https://booking.naver.com/booking/5/bizes/1778702",
    "naver-play-41452378": "https://booking.naver.com/booking/12/bizes/218887",
    "naver-play-40351292": "https://booking.naver.com/booking/12/bizes/1242964",
    "naver-play-41452665": "https://booking.naver.com/booking/12/bizes/1669303",
    "naver-play-6070805": "https://nol.yanolja.com/ticket/products/26003529",
    "naver-play-8637355": "https://booking.naver.com/booking/12/bizes/675199",
    "naver-play-9074329": "https://booking.naver.com/booking/12/bizes/196844",
    "naver-play-42930394": "https://booking.naver.com/booking/12/bizes/1784140",
    "naver-play-42297233": "https://booking.naver.com/booking/12/bizes/1763743",
    "naver-play-42314894": "https://booking.naver.com/booking/12/bizes/1774681",
    "naver-play-42345232": "https://booking.naver.com/booking/12/bizes/1769319",
    "naver-play-42930410": "https://booking.naver.com/booking/5/bizes/1769747",
    "naver-play-42930560": "https://booking.naver.com/booking/12/bizes/1793563"
  };

  // ---- Canvas 배너 그림 ----

  function createBannerPainter(canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) {
      return function () {};
    }

    var width = 660;
    var height = 260;
    var paintedStage = "";

    function shape(path, color) {
      ctx.fillStyle = color;
      ctx.fill(new Path2D(path));
    }

    function line(path, color, weight) {
      ctx.strokeStyle = color;
      ctx.lineWidth = weight || 2;
      ctx.stroke(new Path2D(path));
    }

    function oval(x, y, radiusX, radiusY, color, rotation) {
      ctx.beginPath();
      ctx.ellipse(x, y, radiusX, radiusY, rotation || 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    function box(x, y, w, h, radius, color) {
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, w, h, radius);
      } else {
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
      }
      ctx.fillStyle = color;
      ctx.fill();
    }

    function glow(x, y, radius, color) {
      var gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "#00000000");
      return gradient;
    }

    function beam(x, y, landing, spread, color) {
      shape(
        "M" + (x - 4) + " " + y + " L" + (x + 4) + " " + y +
          " L" + (landing + spread) + " 218 L" + (landing - spread) + " 218Z",
        color
      );
      oval(landing, 219, spread, 7, color);
    }

    function audience(start, end, baseline, color) {
      for (var x = start, index = 0; x < end; x += 26, index += 1) {
        var rise = [0, 8, 3, 14, 5, 10][index % 6];
        oval(x, baseline - rise - 14, 7 + (index % 3), 8, color);
        oval(x + 1, baseline - rise + 7, 15 + (index % 4), 17, color);
      }
    }

    function chair(x, y, paint, trim) {
      box(x, y, 37, 51, 7, paint);
      box(x - 5, y + 36, 47, 10, 3, trim);
      line("M" + x + " " + (y + 44) + " l-6 25 m39 -25 6 25", paint, 4);
      line("M" + (x + 10) + " " + (y + 9) + " v22 m8 -22 v22 m8 -22 v22", trim, 2);
    }

    function performer(x, y, scale, costume, accent, turn) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale * (turn || 1), scale);
      oval(5, -52, 10, 12, "#fad0a8", -0.22);
      shape("M-5 -61 Q3 -72 12 -61 L17 -53 7 -56 1 -47Z", "#21182d");
      shape("M-2 -44 Q10 -46 16 -34 L20 -5 Q8 8 -13 -2 L-9 -30Z", costume);
      line("M-4 -36 Q-26 -20 -46 -33 M11 -37 Q27 -53 48 -57", costume, 8);
      oval(-47, -33, 4, 4, "#fad0a8");
      oval(48, -57, 4, 4, "#fad0a8");
      line("M1 -1 Q-5 32 -24 51 M14 -1 Q24 27 39 29", accent, 8);
      line("M-24 51 l-9 2 M39 29 l10 1", "#f7d9cd", 4);
      ctx.restore();
    }

    var scenes = {
      home: {
        sky: "#2b2157", light: "#8264db8a",
        draw: function () {
          shape("M160 198 L253 173 641 173 660 218 660 260 135 260Z", "#211d42");
          line("M257 30 H629 M270 33 l12 13 12 -13 m31 0 12 13 12 -13 m37 0 12 13 12 -13 m42 0 12 13 12 -13 m39 0 12 13 12 -13 m34 0 12 13 12 -13", "#aaa0ec73");
          beam(293, 48, 433, 76, "#b99aff50");
          beam(385, 48, 475, 66, "#8976f467");
          beam(518, 48, 515, 70, "#e5b3fe4a");
          beam(602, 48, 565, 55, "#8796ff5d");
          oval(485, 214, 144, 17, "#ae91ff5d");
          [293, 385, 518, 602].forEach(function (x) { oval(x, 49, 5, 3, "#dfd4ff"); });
          audience(195, 670, 269, "#0b0d20");
        }
      },
      concert: {
        sky: "#124761", light: "#23c8e38c",
        draw: function () {
          beam(294, 17, 449, 63, "#36cee856");
          beam(572, 12, 546, 78, "#93f9f963");
          line("M234 142 H293 l12 -9 13 24 20 -56 18 77 20 -54 16 18 h237", "#7ceed487", 2);
          shape("M394 146 Q383 126 404 117 Q417 110 429 122 L443 111 469 126 Q474 143 498 143 Q517 158 498 181 Q471 212 444 193 Q426 182 422 165 Q403 169 394 146Z", "#4aebdf");
          shape("M459 139 L557 39 570 53 476 155Z", "#81aebb");
          shape("M550 48 l23 -25 21 14 -25 22Z", "#d2f9ed");
          line("M452 153 L582 32 M454 157 L586 35", "#f0fff3", 1.1);
          box(453, 152, 14, 15, 3, "#236675");
          oval(482, 171, 4, 4, "#276f88");
          audience(310, 671, 270, "#071622");
        }
      },
      play: {
        sky: "#5a222e", light: "#d471596e",
        draw: function () {
          beam(496, 20, 496, 86, "#ffce8f50");
          oval(500, 222, 125, 17, "#d1976559");
          shape("M222 0 H375 Q352 105 290 143 L279 257 H204 V0Z M549 0 H660 V257 H606 Q621 175 601 132 Q564 86 549 0Z", "#77283d");
          shape("M226 0 H257 Q243 86 247 143 L222 252 H206 Q229 165 226 0Z M324 0 H363 Q346 93 287 141 L271 254 H252 Q271 165 272 137 Q301 84 324 0Z M608 0 H636 Q638 107 628 143 L648 260 H626 Q608 210 613 151 Q585 88 584 0Z", "#a74656b9");
          line("M216 139 Q260 157 300 138 M598 139 Q626 155 654 139", "#e3a977", 3);
          chair(478, 145, "#cc8a5d", "#edb079");
          line("M305 225 H592", "#db936442");
        }
      },
      musical: {
        sky: "#562352", light: "#ea71bf86",
        draw: function () {
          beam(328, 18, 526, 127, "#d477ee50");
          beam(604, 15, 421, 115, "#ffaaef48");
          oval(490, 217, 157, 23, "#ed78c866");
          performer(421, 151, 0.92, "#f08ebc", "#413051");
          performer(550, 142, 1.05, "#a181d7", "#382746", -1);
          for (var x = 340; x <= 620; x += 35) {
            oval(x, 237, 4, 2, "#ffe0ad");
          }
        }
      },
      festival: {
        sky: "#793c43", light: "#f7905c9c",
        draw: function () {
          oval(536, 112, 67, 67, "#ffbf76");
          shape("M198 202 L291 129 342 168 394 115 472 185 502 151 583 191 660 143 V260 H198Z", "#5a334a");
          shape("M344 216 V141 L454 99 574 140 V219 H555 V145 H361 V216Z", "#271d36");
          shape("M361 148 H554 V215 H361Z", "#c064626a");
          beam(392, 152, 435, 28, "#ffc27462");
          beam(520, 152, 469, 25, "#ff9fa35e");
          line("M278 49 Q423 72 648 36", "#f7b7868f", 2);
          [[324, 55, "#f6a368"], [370, 59, "#e48492"], [418, 59, "#ffd099"], [468, 56, "#f58395"], [522, 52, "#ffd199"], [573, 47, "#e0839e"]].forEach(function (p) {
            shape("M" + p[0] + " " + p[1] + " l18 0 -7 16Z", p[2]);
          });
          audience(251, 674, 261, "#201b2e");
        }
      },
      classical: {
        sky: "#284673", light: "#81a7eb7f",
        draw: function () {
          beam(523, 17, 527, 111, "#b3d3ff4a");
          oval(505, 224, 141, 18, "#91b6e358");
          line("M286 193 Q459 48 651 83 M299 202 Q463 64 654 100", "#c2d7ef37", 1.5);
          shape("M348 175 Q326 165 341 149 Q351 142 354 129 Q344 116 358 106 Q377 102 374 120 Q378 135 387 142 Q408 156 395 174 Q377 198 348 175Z", "#bd8176");
          line("M365 174 L379 72 M372 174 L385 69 M380 90 L390 73 M360 188 v21", "#f4bb9f", 2);
          performer(522, 145, 1.11, "#dcecff", "#9ebce3", -1);
          shape("M505 139 Q528 139 536 146 L569 176 Q526 198 471 178Z", "#cfdef8e3");
          line("M483 178 Q527 190 560 175", "#f1f5ff8c", 2);
        }
      },
      family: {
        sky: "#334c36", light: "#c1a05f8c",
        draw: function () {
          shape("M224 209 V80 Q433 -38 660 64 V209Z", "#263e34");
          shape("M232 71 Q306 77 349 33 Q363 88 431 36 Q468 84 516 39 Q552 76 611 31 L660 43 V0 H232Z", "#7a9249");
          [[322, 80], [411, 60], [509, 76], [601, 62]].forEach(function (p) {
            var x = p[0];
            var y = p[1];
            line("M" + x + " 0 V" + y, "#b4ab6b8c", 1);
            oval(x, y, 11, 15, "#efd78e");
            line("M" + (x - 6) + " " + y + " h12", "#b7915b", 1);
          });
          oval(444, 194, 49, 40, "#cf7b48");
          shape("M406 135 L405 100 432 119 452 109 471 96 473 130 Q485 151 459 169 Q431 173 409 151Z", "#efab60");
          shape("M411 145 Q431 137 445 151 L474 137 Q467 164 447 170 Q425 164 411 145Z", "#ffe2b7");
          oval(427, 139, 2.6, 3, "#372735");
          oval(459, 134, 2.6, 3, "#372735");
          oval(446, 151, 4, 2.5, "#48313b");
          oval(550, 194, 37, 42, "#b8988a");
          oval(534, 115, 9, 30, "#efcdb6", -0.33);
          oval(555, 113, 9, 31, "#efcdb6", 0.44);
          oval(534, 111, 3, 18, "#c67d88", -0.33);
          oval(555, 107, 3, 17, "#c67d88", 0.44);
          oval(549, 150, 27, 27, "#f0d5b8");
          oval(540, 147, 2, 3, "#372735");
          oval(557, 147, 2, 3, "#372735");
          oval(550, 155, 4, 3, "#aa695e");
          shape("M259 207 Q445 217 660 199 V260 H259Z", "#a66c4b");
          line("M272 223 Q420 231 652 213 M277 241 Q489 250 657 229", "#e8a87772", 2);
        }
      },
      exhibition: {
        sky: "#22614f", light: "#7aefc582",
        draw: function () {
          shape("M245 33 L414 61 660 22 V226 L414 183 245 228Z", "#3a7567");
          shape("M245 228 L414 183 660 226 V260 H245Z", "#23483f");
          line("M415 61 V183 M415 183 l-67 77 M415 183 l62 77 M415 183 l180 77", "#a1d9ac6b");
          [[282, 78, 60, 66], [453, 81, 46, 55], [589, 62, 47, 70]].forEach(function (p) {
            var x = p[0];
            var y = p[1];
            var w = p[2];
            var h = p[3];
            box(x, y, w, h, 2, "#b6d5aa");
            box(x + 4, y + 4, w - 8, h - 8, 1, "#436b69");
            oval(x + w * 0.58, y + h * 0.5, w * 0.24, h * 0.27, "#91b88b");
            line("M" + (x + 7) + " " + (y + h - 8) + " l" + (w - 14) + " " + (-(h - 16)), "#dbdcac8f");
          });
          line("M494 15 L499 108 M559 21 L572 130", "#cbefda80");
          shape("M467 112 Q535 78 573 116 L630 142 Q580 177 517 144 Q486 162 454 142Z", "#8df3c694");
          line("M454 142 Q535 154 575 119 L630 142 M467 112 l50 32 56 -28", "#b6fddaaf", 2);
        }
      },
      leisure: {
        sky: "#1d5e72", light: "#4acdd797",
        draw: function () {
          oval(515, 62, 30, 30, "#b3eee0");
          shape("M190 178 L298 115 346 150 410 110 487 155 545 124 660 157 V260 H190Z", "#204657");
          shape("M232 189 Q456 174 660 185 V260 H232Z", "#2d7783");
          [[372, 191, 115], [449, 208, 136], [511, 222, 86], [305, 221, 101], [405, 239, 135]].forEach(function (p) {
            line("M" + p[0] + " " + p[1] + " h" + p[2], "#9be5d97a", 2);
          });
          line("M300 47 Q497 137 660 57", "#a8e3d48c");
          [[360, 72], [415, 88], [473, 99], [531, 98], [594, 86], [642, 68]].forEach(function (p) {
            var x = p[0];
            var y = p[1] + 13;
            oval(x, y, 11, 15, "#7de9dc");
            line("M" + (x - 7) + " " + (p[1] + 11) + " q7 4 14 0", "#397b81", 1.7);
          });
        }
      },
      venue: {
        sky: "#253c70", light: "#7da6ed86",
        draw: function () {
          shape("M210 35 L447 67 650 25 V198 L447 164 210 208Z", "#28305e");
          shape("M459 78 L633 48 V151 L459 158Z", "#687fbc");
          shape("M470 89 L623 64 V140 L470 147Z", "#35467c");
          oval(544, 150, 74, 10, "#f0bda190");
          for (var index = 0; index < 9; index += 1) {
            var x = 237 + index * 21;
            line("M" + x + " " + (45 + index * 3) + " v" + (117 - index * 4), "#788fc66e", 2);
          }
          for (var row = 0; row < 3; row += 1) {
            var y = 188 + row * 26;
            for (var x2 = 253 - row * 11; x2 < 674; x2 += 31 + row * 5) {
              box(x2, y, 25 + row * 4, 17 + row * 3, 5, ["#5378bb", "#3c5e9c", "#29497f"][row]);
              box(x2 + 2, y + 11, 23 + row * 4, 7 + row * 3, 3, "#1b2d56");
            }
          }
        }
      },
      fan: {
        sky: "#67324e", light: "#f28baf8c",
        draw: function () {
          oval(510, 204, 131, 21, "#ed91b86f");
          beam(400, 21, 461, 59, "#ffc2d64a");
          beam(605, 18, 557, 71, "#ffb0bf4e");
          chair(454, 122, "#d78da7", "#f7b9c9");
          chair(534, 122, "#d78da7", "#f7b9c9");
          box(500, 165, 23, 6, 3, "#ffe1bc");
          line("M511 170 v21", "#e4ac9b", 3);
          audience(305, 669, 267, "#271a35");
          [[372, 217], [428, 226], [576, 220], [628, 208]].forEach(function (p) {
            var x = p[0];
            var y = p[1];
            line("M" + x + " " + y + " v23", "#e5a6c088", 2);
            shape("M" + x + " " + (y + 3) + " c-22 -14 -7 -23 0 -13 c8 -10 22 -1 0 13Z", "#ff9fc7");
          });
        }
      },
      broadcast: {
        sky: "#68273f", light: "#ef6d7580",
        draw: function () {
          box(388, 49, 245, 121, 9, "#a14b6173");
          line("M404 66 H618 V151 H404Z M424 73 h177 M427 144 h172", "#ffc3c581", 2);
          shape("M405 151 L520 81 618 149Z", "#e990a05b");
          for (var x = 406; x < 635; x += 23) {
            oval(x, 44, 4, 3, "#ffc4b5");
          }
          shape("M467 130 H557 V183 H467Z M557 141 L592 129 V184 L557 172Z", "#211c39");
          box(479, 140, 39, 23, 3, "#705772");
          box(486, 145, 24, 14, 2, "#d188a4");
          oval(558, 151, 4, 4, "#f3aeb6");
          line("M513 181 L488 238 M513 181 L541 238 M513 181 v61", "#291f39", 6);
          oval(519, 237, 102, 11, "#372841");
        }
      },
      studio: {
        sky: "#294a63", light: "#73b7d987",
        draw: function () {
          shape("M238 45 L391 72 654 37 V178 L391 177 238 194Z", "#3c6278");
          line("M395 72 v106 M437 67 v111 M589 47 v130", "#a8cdde62");
          line("M275 112 H358 l13 -12 9 26 17 -39 18 58 13 -28 16 8 h180", "#8fdfdc80");
          shape("M286 260 L377 188 H607 L660 260Z", "#23354e");
          for (var x = 399; x < 608; x += 24) {
            line("M" + x + " 203 l-17 41", "#637c8f", 1.5);
            box(x - 6, 214 + (x % 6) * 3, 9, 5, 2, "#a2d7d7");
          }
          line("M620 212 L575 108 518 90", "#1e293d", 5);
          ctx.save();
          ctx.translate(501, 91);
          ctx.rotate(-0.38);
          box(-9, -25, 20, 48, 10, "#d6d5ce");
          for (var y = -18; y < 16; y += 5) {
            line("M-5 " + y + " H7", "#738e9b", 1.2);
          }
          line("M-13 -1 v12 q0 18 15 18 t15 -18 v-12", "#a3c1cf", 2.5);
          ctx.restore();
        }
      }
    };

    return function (stage) {
      if (paintedStage === stage) {
        return;
      }
      paintedStage = stage;
      var scene = scenes[stage] || scenes.home;
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      var background = ctx.createLinearGradient(0, 20, width, height);
      background.addColorStop(0, "#15182a");
      background.addColorStop(1, scene.sky);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      oval(502, 109, 230, 195, glow(502, 109, 230, scene.light));
      for (var index = 0; index < 24; index += 1) {
        var x = 290 + (index * 67) % 360;
        var y = 18 + (index * 43) % 202;
        oval(x, y, index % 5 === 0 ? 1.7 : 0.7, index % 5 === 0 ? 1.7 : 0.7, "#efe9ff49");
      }
      scene.draw();
    };
  }

  var BANNER_STAGE_BY_MAJOR = {
    "콘서트": "concert",
    "연극": "play",
    "뮤지컬": "musical",
    "팬미팅": "fan",
    "음악방송": "broadcast",
    "페스티벌": "festival",
    "클래식": "classical",
    "아동·가족": "family",
    "전시": "exhibition",
    "축제·레저": "leisure",
    "공연장": "venue",
    "기타 행사·방송": "studio"
  };

  function bannerStageForState() {
    if (state.view === "home") {
      return "home";
    }
    return BANNER_STAGE_BY_MAJOR[state.major] || "home";
  }

  function paintBannerCanvas(canvas, stage) {
    if (!canvas) {
      return;
    }
    if (!canvas.__guidePainter) {
      canvas.__guidePainter = createBannerPainter(canvas);
    }
    canvas.__guidePainter(stage);
  }

  function initBannerCanvases() {
    paintBannerCanvas(document.getElementById("home-stage-art"), "home");
    paintBannerCanvas(document.getElementById("browse-stage-art"), bannerStageForState());
  }

  function paintBannersForState() {
    if (document.documentElement.dataset.hideBannerImages === "false") {
      refreshStageImage();
      return;
    }
    paintBannerCanvas(document.getElementById("home-stage-art"), "home");
    paintBannerCanvas(document.getElementById("browse-stage-art"), bannerStageForState());
  }

  // ---- 행사 상세 ----
  function renderDetailPlaceholder() {
    if (!detail) {
      return;
    }
    detail.classList.remove("has-fixed-bar");
    detail.innerHTML = "";
    teardownDetailSectionNav();
    detail.appendChild(
      buildTextElement(
        "p",
        "detail-placeholder",
        tr("selectEvent")
      )
    );
    // 2026-12-18 C-1: 상세가 닫히면 탭 제목을 다시 분류/뷰 제목으로 되돌립니다.
    if (typeof applyDocumentTitle === "function") {
      applyDocumentTitle();
    }
  }

  // 2026-12-18 C-3: 상세 구역 이동 탭. 실제로 그려진 구역만 탭으로 둡니다.
  // 스크롤에 따라 현재 구역을 강조하고, 키보드 Tab/Enter로 이동한 뒤 그 구역 제목에 초점을 옮깁니다.
  var DETAIL_SECTION_LABEL_KEYS = {
    info: "detailSectionInfo",
    schedule: "detailSectionSchedule",
    prices: "detailSectionPrices",
    admission: "detailSectionAdmission",
    venue: "detailSectionVenue"
  };
  // 2026-12-18 C-3 수정: 탭은 화면에 실제로 나오는 구역 순서(DOM 순서)대로 만듭니다.
  // 키 순서를 고정하지 않고, 그려진 .detail-block[data-detail-section]를 위에서 아래로 읽습니다.
  var detailSectionObserver = null;
  var detailSectionNav = null;
  var detailSectionEntries = [];

  // 상세를 닫거나 다시 그릴 때 스크롤 감시를 정리합니다(중복 리스너 방지).
  function teardownDetailSectionNav() {
    if (detailSectionObserver) {
      window.removeEventListener("scroll", detailSectionObserver);
      window.removeEventListener("resize", detailSectionObserver);
      detailSectionObserver = null;
    }
    detailSectionNav = null;
    detailSectionEntries = [];
  }

  // 2026-12-22: 탭 띠가 붙는 자리. PC처럼 상단바가 화면에 붙어 있으면 그 바로 아래, 아니면 화면 맨 위입니다.
  // 글씨 크기(body zoom)에 맞도록 실제 화면 값이 아닌 offsetHeight를 씁니다.
  function detailNavTop() {
    return topbar && headerOffset() > 0 ? topbar.offsetHeight : 0;
  }

  // 상단바 높이가 바뀐 때에만 위치를 다시 씁니다.
  function syncDetailNavTop() {
    var value = detailNavTop() + "px";
    if (detailSectionNav && detailSectionNav.style.top !== value) {
      detailSectionNav.style.top = value;
    }
  }

  // 탭 띠 바로 아래(화면 맨 위)에 있는 구역을 현재 구역으로 봅니다.
  // 탭 띠 높이만큼 떨어진 지점보다 위에서 시작한 마지막 구역이 현재 구역입니다.
  function updateActiveDetailSection() {
    if (!detailSectionNav || !detailSectionEntries.length) {
      return;
    }
    syncDetailNavTop();
    var stripBottom = detailSectionNav.getBoundingClientRect().bottom;
    // 탭 띠가 화면 위로 지나간 좁은 화면에서는 화면 맨 위를 기준으로 봅니다.
    // 탭을 눌러 옮기면 제목을 탭 띠에서 8px 아래에 두므로 그만큼 여유를 둡니다.
    var probe = Math.max(stripBottom, 0) + 16;
    var activeKey = detailSectionEntries[0].key;
    detailSectionEntries.forEach(function (item) {
      if (item.node.getBoundingClientRect().top <= probe) {
        activeKey = item.key;
      }
    });
    // 화면 맨 아래까지 내려가 마지막 구역이 안 보이면 마지막 탭을 강조합니다.
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (window.scrollY >= maxScroll - 2) {
      activeKey = detailSectionEntries[detailSectionEntries.length - 1].key;
    }
    var buttons = detailSectionNav.querySelectorAll(".detail-section-tab");
    Array.prototype.forEach.call(buttons, function (btn) {
      var on = btn.getAttribute("data-detail-jump") === activeKey;
      // 2026-12-21: 이미 강조된 탭이면 아무것도 하지 않습니다(스크롤마다 반복 방지).
      if (btn.getAttribute("aria-current") === (on ? "true" : "false")) {
        return;
      }
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-current", on ? "true" : "false");
      // scrollIntoView는 화면 전체까지 끌어당겨 맨 위·맨 아래에서 떨림을 만들었습니다.
      // 탭 띠만 가로로 움직입니다.
      var strip = btn.parentNode;
      if (on && strip && strip.scrollWidth > strip.clientWidth + 1) {
        var stripRect = strip.getBoundingClientRect();
        var btnRect = btn.getBoundingClientRect();
        strip.scrollLeft += btnRect.left + btnRect.width / 2 - (stripRect.left + stripRect.width / 2);
      }
    });
  }

  function buildDetailSectionNav() {
    if (!detail) {
      return;
    }
    var existing = detail.querySelector(".detail-section-nav");
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    teardownDetailSectionNav();
    var sections = Array.prototype.slice.call(detail.querySelectorAll(".detail-block[data-detail-section]"));
    // 구역이 2개 미만이면 이동할 곳이 거의 없으므로 탭을 만들지 않습니다.
    if (sections.length < 2) {
      return;
    }
    var nav = document.createElement("nav");
    nav.className = "detail-section-nav";
    nav.setAttribute("aria-label", tr("detailSectionNavLabel"));
    var scroller = document.createElement("div");
    scroller.className = "detail-section-nav-scroll";
    sections.forEach(function (target, index) {
      var key = target.getAttribute("data-detail-section");
      if (target && !target.id) {
        target.id = "detail-sec-" + (key || index);
      }
      var labelKey = DETAIL_SECTION_LABEL_KEYS[key];
      var label = labelKey ? tr(labelKey) : (target.querySelector(".detail-block-title") || {}).textContent || "";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "detail-section-tab";
      btn.setAttribute("data-detail-jump", key);
      btn.setAttribute("aria-controls", target ? target.id : "");
      btn.textContent = label;
      btn.addEventListener("click", function () {
        jumpToDetailSection(key);
      });
      detailSectionEntries.push({ key: key, node: target, btn: btn });
      scroller.appendChild(btn);
    });
    nav.appendChild(scroller);
    var hero = detail.querySelector(".detail-hero");
    if (hero && hero.parentNode) {
      hero.parentNode.insertBefore(nav, hero.nextSibling);
    } else {
      detail.insertBefore(nav, detail.firstChild);
    }
    detailSectionNav = nav;
    // 스크롤에 따라 지금 화면 맨 위에 있는 구역을 강조합니다.
    detailSectionObserver = function () {
      updateActiveDetailSection();
    };
    window.addEventListener("scroll", detailSectionObserver, { passive: true });
    window.addEventListener("resize", detailSectionObserver);
    updateActiveDetailSection();
  }

  // 2026-12-18 C-4: 공유 버튼 공통 동작. 기기 공유창(navigator.share)을 먼저 쓰고,
  // 지원하지 않으면 링크를 클립보드에 복사하고 안내 문구를 띄웁니다. 로그인·연락처 접근은 하지 않습니다.
  function shareEventLink(event, statusEl) {
    var url = "";
    if (location && location.href && location.hash.indexOf("#/event/") !== -1) {
      url = location.href;
    } else if (event && event.id) {
      url = location.origin + location.pathname + "#/event/" + encodeURIComponent(event.id);
    }
    if (!url && event && event.id) {
      url = location.href.split("#")[0] + "#/event/" + encodeURIComponent(event.id);
    }
    var titleText = displayDetailText(event && event.title) || "";
    var shareData = { title: titleText ? titleText + tr("titleSuffix") : tr("titleHome") + tr("titleSuffix"), url: url };
    function afterCopy(ok) {
      showDetailToast(ok ? tr("shareLinkCopied") : tr("shareLinkCopyFailed"));
      if (statusEl) {
        statusEl.textContent = ok ? tr("shareLinkCopied") : tr("shareLinkCopyFailed");
      }
    }
    function copyLink() {
      copyTextToClipboard(url, afterCopy);
    }
    if (url && typeof navigator.share === "function") {
      navigator.share(shareData).catch(function (err) {
        // 사용자가 공유창을 닫은 경우는 조용히 넘어가고, 그 밖에는 링크 복사로 대체합니다.
        if (err && err.name === "AbortError") {
          return;
        }
        copyLink();
      });
      return;
    }
    copyLink();
  }

  // 2026-12-18 C-4/C-5: 클립보드 복사 공통. 최신 브라우저는 클립보드 API를, 아니면 예전 방식을 씁니다.
  function copyTextToClipboard(text, done) {
    if (!text) {
      done(false);
      return;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        navigator.clipboard.writeText(text).then(function () {
          done(true);
        }).catch(function () {
          fallbackCopy(text, done);
        });
        return;
      } catch (e) {
        // 아래 예전 방식으로 진행합니다.
      }
    }
    fallbackCopy(text, done);
  }

  function fallbackCopy(url, done) {
    var ok = false;
    try {
      var ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "absolute";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand && document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {
      ok = false;
    }
    done(!!ok);
  }

  // 2026-12-18 C-4: 화면 아래 잠깐 뜨는 안내(링크 복사 결과). 같은 요소를 재사용합니다.
  function showDetailToast(message) {
    if (!message) {
      return;
    }
    var box = document.getElementById("detail-toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "detail-toast";
      box.className = "detail-toast";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.classList.add("is-visible");
    if (showDetailToast._timer) {
      clearTimeout(showDetailToast._timer);
    }
    showDetailToast._timer = setTimeout(function () {
      box.classList.remove("is-visible");
    }, 2600);
  }

  // 2026-12-18 C-4: 본문 공유 줄. 하단 고정 바에도 같은 동작 버튼을 둡니다(appendDetailFixedBar).
  function appendDetailShareRow(event) {
    if (!detail || !event) {
      return;
    }
    var row = document.createElement("div");
    row.className = "detail-share-row";
    var status = buildTextElement("p", "detail-share-status", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "detail-share-btn";
    btn.setAttribute("data-detail-share", event.id);
    btn.textContent = tr("shareAction");
    btn.addEventListener("click", function () {
      shareEventLink(event, status);
    });
    row.appendChild(btn);
    row.appendChild(status);
    detail.appendChild(row);
  }

  function jumpToDetailSection(key) {
    if (!detail || !key) {
      return;
    }
    var target = detail.querySelector('.detail-block[data-detail-section="' + key + '"]');
    if (!target) {
      return;
    }
    var heading = target.querySelector(".detail-block-title") || target;
    heading.setAttribute("tabindex", "-1");
    if (typeof focusBelowHeader === "function") {
      // 제목이 상단바와 탭 띠에 가리지 않게 둘의 높이만큼 띄웁니다.
      focusBelowHeader(heading, detailNavTop() + (detailSectionNav ? detailSectionNav.offsetHeight : 0));
    } else {
      heading.focus();
    }
  }

  function section(title, key) {
    var sec = document.createElement("section");
    sec.className = "detail-block";
    if (key) {
      sec.setAttribute("data-detail-section", key);
    }
    sec.appendChild(buildTextElement("h3", "detail-block-title", title));
    return sec;
  }

  // 2026-12-14: 상세 안내의 ISO 날짜를 yyyy.mm.dd로 표시하고,
  // 화면에 반복되던 회차 안내 꼬리말을 제거합니다.
  function displayDetailText(value) {
    return displayTextWithKoreanDates(value);
  }

  // 타임티켓 주소는 다른 예매처가 하나도 없을 때만 예매처로 씁니다.
  function timeticketBookingUrl(event) {
    var source = (event.sources || []).find(function (item) {
      return item && isSafeHttpsUrl(item.url) &&
        /^https:\/\/(?:www\.)?timeticket\.co\.kr\/product\/\d+/i.test(item.url.trim()) &&
        !/판매 종료|판매 취소/.test(item.label);
    });
    return (source && source.url) || "";
  }

  // 개별 판매처가 없으면 해당 공연의 원문 또는 공식 신청 안내로 연결합니다.
  function detailDestination(event) {
    var primary = firstSafeSource(event);
    var seller = (event.sources || []).find(function (source) {
      return source && isSafeHttpsUrl(source.url) &&
        /^https:\/\/(?:nol\.yanolja\.com\/ticket\/products\/|ticket\.yes24\.com\/Perf\/|booking\.naver\.com\/booking\/|ticket\.melon\.com\/|(?:www\.)?ticketlink\.co\.kr\/product\/)/i.test(source.url.trim()) &&
        !/판매 종료|판매 취소/.test(source.label);
    });
    var destinationUrl =
      (seller && seller.url) || verifiedBookingByEvent[event.id] || timeticketBookingUrl(event) || (primary && primary.url);
    return typeof officialApplyUrl === "function" ? officialApplyUrl(destinationUrl) : destinationUrl;
  }

  // 원본 레코드는 그대로 두고 화면에서는 반복되는 수집·검토 문구만 제외합니다.
  function conciseSummary(event) {
    var text = String(event.summary || "").trim();
    if (/취소|연기|변경|환불|중단/.test(text)) return text;
    if (/상세 일정·장소·예매는 추후 공지 예정/.test(text)) {
      return "예매 일정은 추후 공지됩니다.";
    }
    if (/에서 (열리는|공연되는|진행 중인) (오픈런 )?연극입니다\.|기간에 진행하는 .*입니다\./.test(text)) return "";
    if (/^공식 .*확인|^KBS 공식 방청 목록|^멜론티켓 공식 상품에서/.test(text)) return "";
    if (/에서 진행하는 .*입니다\. (회차별 예매 상태|예매 가능 여부)|입니다\. 공식 YES24 개별 상품/.test(text)) return "";
    if (/아직 예매가 시작되지 않은 예정|^팬클럽 선예매 인증은 .*모두 한국 시각입니다\.$/.test(text)) return "";
    return text;
  }

  // 관람 연령 표기 정리(공식 표기를 유지하되 접두·안내 꼬리말만 정돈).
  function cleanAgeLabel(value) {
    var text = String(value || "").trim();
    text = text
      .replace(/^관람\s*연령\s*[:：]?\s*/, "")
      .replace(/^공식\s*회차\s*관람\s*등급\s*[:：]?\s*/, "")
      .replace(/^관람\s*등급\s*[:：]?\s*/, "");
    text = text
      .replace(/으로\s*안내되어\s*있습니다\.?$/, "")
      .replace(/로\s*안내되어\s*있습니다\.?$/, "")
      .replace(/관람가능$/, "관람가");
    text = text
      .replace(/(\d+)\s*세\s*이상/g, "$1세 이상")
      .replace(/(초등학생|중학생|고등학생)\s*이상/g, "$1 이상");
    return text.trim();
  }

  // 행사·조건의 공식 관람 연령을 히어로 핵심 정보에 한 번만 보여 줍니다.
  // 기존 저장 자료에 확인된 관람 연령이 있으면 그 표기를 우선하고, 없을 때만 공통 보강 자료를 사용합니다.
  function eventAgeLabel(event, extra) {
    var direct = String((event && event.ageText) || "").trim();
    if (direct && !/미확인|공식\s*예매처\s*확인|공식\s*원문/.test(direct)) {
      return cleanAgeLabel(direct);
    }
    var conditions = event && Array.isArray(event.conditions) ? event.conditions : [];
    for (var i = 0; i < conditions.length; i += 1) {
      var text = String(conditions[i] || "").trim();
      if (!text) {
        continue;
      }
      var m = text.match(/^(?:공식\s*회차\s*관람\s*등급|관람\s*연령|관람\s*등급)\s*[:：]\s*(.+)$/);
      if (m && !/미확인|공식\s*원문|공식\s*예매처/.test(m[1])) {
        return cleanAgeLabel(m[1]);
      }
      m = text.match(/^관람\s*연령\s+(.+?)으로\s*안내되어\s*있습니다\.?$/);
      if (m) {
        return cleanAgeLabel(m[1]);
      }
      m = text.match(/^(.+?)로\s*안내되어\s*있습니다\.?$/);
      if (m && /관람/.test(m[1])) {
        return cleanAgeLabel(m[1]);
      }
    }
    if (extra && extra.ageText) {
      return cleanAgeLabel(extra.ageText);
    }
    return "";
  }

  // 2026-12-18 C-2: 상세 요약표에 넣을 '가격' 한 줄을 만듭니다.
  // 자료에 확인된 가격만 쓰고, 최저~최고로 묶어 보여 줍니다. 숫자를 만들어 내지 않습니다.
  function detailPriceSummary(extra) {
    if (!extra || !extra.prices || !Array.isArray(extra.prices.items)) {
      return null;
    }
    var items = extra.prices.items.filter(function (item) {
      return item && String(item.price || "").trim() !== "";
    });
    if (!items.length) {
      return null;
    }
    function priceNumber(text) {
      var digits = String(text || "").replace(/[^0-9]/g, "");
      return digits ? parseInt(digits, 10) : null;
    }
    var values = [];
    items.forEach(function (item) {
      var n = priceNumber(item.price);
      if (n !== null) {
        values.push(n);
      }
    });
    var min = values.length ? Math.min.apply(null, values) : null;
    var max = values.length ? Math.max.apply(null, values) : null;
    function formatNumber(n) {
      return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    var currency = "";
    var m = String(items[0].price || "").match(/[^0-9,\s]+/);
    if (m) {
      currency = m[0];
    }
    var rangeText;
    if (min !== null && max !== null && min !== max) {
      rangeText = formatNumber(min) + currency + " ~ " + formatNumber(max) + currency;
    } else if (min !== null) {
      rangeText = formatNumber(min) + currency;
    } else {
      rangeText = String(items[0].price || "").trim();
    }
    return { items: items, rangeText: rangeText, gradeCount: items.length };
  }

  // 2026-12-18 C-2: 요약표의 '가격' 줄. 가격·좌석 구역이 있으면 그 구역으로 이동하는 버튼을 함께 둡니다.
  // 2026-12-18 C-5: 공연장 위치를 외부 지도에서 검색해 새 탭으로 엽니다.
  // 위치 권한을 요청하지 않고, 장소명이 없으면 링크를 만들지 않습니다.
  function mapSearchUrl(provider, place) {
    var q = encodeURIComponent(place);
    if (provider === "naver") {
      return "https://map.naver.com/p/search/" + q;
    }
    if (provider === "kakao") {
      return "https://map.kakao.com/?q=" + q;
    }
    return "";
  }

  // 장소명(placeText에서 뽑은 공연장 이름)으로 지도 링크 묶음을 만듭니다(없으면 null).
  function buildDetailMapRow(place) {
    var name = String(place || "").trim();
    if (!name || name.indexOf("미확인") !== -1) {
      return null;
    }
    var row = document.createElement("div");
    row.className = "detail-map-row";
    var naver = buildSafeExternalLink(tr("mapNaver"), mapSearchUrl("naver", name), "detail-map-link");
    var kakao = buildSafeExternalLink(tr("mapKakao"), mapSearchUrl("kakao", name), "detail-map-link");
    if (naver) {
      row.appendChild(naver);
    }
    if (kakao) {
      row.appendChild(kakao);
    }
    var copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "detail-map-copy";
    copyBtn.textContent = tr("copyAddress");
    copyBtn.addEventListener("click", function () {
      // 2026-12-18 C-5: 클립보드 API를 먼저 쓰고, 없으면 예전 방식으로 복사합니다.
      copyTextToClipboard(name, function (ok) {
        showDetailToast(ok ? tr("addressCopied") : tr("addressCopyFailed"));
      });
    });
    row.appendChild(copyBtn);
    return row;
  }

  function buildDetailPriceFact(summary) {
    var li = document.createElement("li");
    li.className = "detail-price-fact";
    li.appendChild(document.createTextNode(tr("priceLabel") + ": " + summary.rangeText));
    if (summary.gradeCount > 1) {
      var more = document.createElement("button");
      more.type = "button";
      more.className = "detail-price-jump";
      more.setAttribute("data-detail-jump", "prices");
      more.textContent = tr("priceSeeAll");
      more.addEventListener("click", function () {
        jumpToDetailSection("prices");
      });
      li.appendChild(document.createTextNode(" "));
      li.appendChild(more);
    }
    return li;
  }

  function conciseCondition(value) {
    var text = String(value || "").trim();
    if (!text) return "";
    // 관람 연령은 히어로 핵심 정보에서 한 번만 보여 주고, 내부 메모·중복 장소·미확인 문구는 제외합니다.
    if (/^관람|관람가능|관람\s*등급|^전체\s*관람가|^장소·예매 시작·입장 준비물은 확인하지 못/.test(text)) return "";
    if (/^입장 준비물·개인 결과|^입장 신분증·준비물은 확인|^원문에 '자세한 사항|^신청은 KBS 회원/.test(text)) return "";
    if (/^(?:(?:공식 회차 |공식 )?(?:장소|공연장)|확인 기준일|종료일):/.test(text)) return "";
    if (text === "회차·관람 조건은 공식 원문 확인") {
      text = "회차·관람 조건은 공식 원문에서 확인하세요.";
    }
    if (text === "회차별 캐스팅·잔여석·입장 준비물·티켓 수령 조건은 예매처에서 확인하세요.") {
      text = "회차별 캐스팅·잔여석·입장 준비물·티켓 수령 조건은 공식 예매처에서 확인하세요.";
    }
    return text
      .replace(/ 회차별 잔여석은 공식 예매처에서 확인하세요\.$/, "")
      .replace(/^KBS 공통 가이드는 본인·동반자.*$/, "본인과 동반자의 신분증, 방청권과 좌석권을 준비하세요. 동반자와 좌석 조건은 회차마다 다릅니다.")
      .replace("디지털 포토 티켓으로 이용하며 자세한 수령·배송 조건은 공식 원문을 확인하세요.", "디지털 포토 티켓으로 입장합니다.")
      .replace("예매자와 실관람자 정보가 일치해야 하며 신분증 지참 안내가 있습니다.", "예매자와 관람자가 같아야 합니다. 신분증을 지참하세요.")
      .replace(/공식 공지에 온라인 예매처\((.+)\)가 안내되어 있습니다\./, "온라인 예매처: $1")
      .replace(/(?:으)?로 안내되어 있습니다\.$/, "")
      .replace("인증이 필요하다고 안내되어 있습니다.", "인증이 필요합니다.")
      .replace("현장 판매를 진행하지 않는다고 안내되어 있습니다.", "현장 판매는 없습니다.");
  }

  function detailSchedule(event) {
    var rows = event.schedule || [];
    function compareDate(value) {
      return formatKoreanDateTextFull(value, event.startDate)
        .replace(/[ ·]/g, "").replace(/\([월화수목금토일]\)|\(시[간각]미확인\)|한국시각|[()]/g, "");
    }
    var date = compareDate(event.dateText);
    return rows.filter(function (row) {
      if (!row || !row.value) return false;
      if (row.label === "회차별 운영" && /공식 예매처에서 확인$/.test(row.value)) return false;
      if (/^(공연 기간|공연 일시|행사 일정|공연|방청일시|팬미팅|팬콘|팬콘서트|정규 상연 시간)( \(예정\))?$/.test(row.label)) {
        var value = compareDate(row.value);
        var times = value.match(/\d{1,2}:\d{2}/g) || [];
        if (isBroadcastAudienceEvent(event) && row.label === "방청일시") return false;
        if (currentLang() !== "ko" && (times.length || /현지/.test(value))) return true;
        if (date && (date.includes(value) || (times.length && times.every(function (t) { return date.includes(t); }) && /현지/.test(date)))) return false;
      }
      if (/예매 \(예정\)$/.test(row.label)) {
        var kind = row.label.split(" (")[0];
        if (rows.some(function (other) {
          return other !== row && other.label.startsWith(kind) && compareDate(other.value).startsWith(compareDate(row.value));
        })) return false;
      }
      return true;
    });
  }

  function sourceTitle(source) {
    var url = source.url;
    if (/취소|변경|환불/.test(source.label)) return source.label;
    if (/^https:\/\/ticket\.yes24\.com\//i.test(url)) return "YES24 티켓";
    if (/^https:\/\/nol\.yanolja\.com\//i.test(url)) return "NOL 티켓";
    if (/^https:\/\/search\.naver\.com\//i.test(url)) return "네이버 공연 정보";
    if (/^https:\/\/booking\.naver\.com\//i.test(url)) return "네이버 예약";
    if (/^https:\/\/ticket\.melon\.com\//i.test(url)) return "멜론티켓";
    return source.label;
  }

  // 2026-12-15: 상세 보강 자료(event-details.js → event-details-common.js)를 행사 id로 찾습니다.
  // KATSEYE 전용 보강 자료가 있으면 우선하고, 없으면 공식 공연 상세 공통 보강 자료를 사용합니다.
  // 2026-12-18 A-2: 공통 보강 자료(535KB, event-details-common.js)는 상세 화면에서만 쓰므로
  // 첫 상세를 열 때 한 번만 내려받습니다. 목록·검색은 이 자료를 쓰지 않습니다.
  var officialDetailsLoading = null;
  function ensureOfficialDetails(onReady) {
    if (window.GUIDE_EVENT_OFFICIAL_DETAILS && typeof window.GUIDE_EVENT_OFFICIAL_DETAILS === "object") {
      return true;
    }
    if (!officialDetailsLoading) {
      officialDetailsLoading = new Promise(function (resolve) {
        var script = document.createElement("script");
        script.src = "event-details-common.js?v=20261216-official6";
        script.async = false;
        script.onload = resolve;
        script.onerror = resolve; // 못 불러와도 상세는 보강 없이 그립니다.
        document.head.appendChild(script);
      }).then(function () {
        if (typeof onReady === "function") {
          onReady();
        }
      });
    }
    return false;
  }

  function eventDetailExtra(event) {
    if (!event || typeof window === "undefined") {
      return null;
    }
    var table = window.GUIDE_EVENT_DETAILS;
    if (table && typeof table === "object" && table[event.id]) {
      return table[event.id];
    }
    var commonTable = window.GUIDE_EVENT_OFFICIAL_DETAILS;
    return commonTable && typeof commonTable === "object" ? commonTable[event.id] || null : null;
  }

  function detailRowLabel(row) {
    if (!row) {
      return "";
    }
    if (row.labelKey) {
      var translated = tr(row.labelKey);
      if (translated) {
        return translated;
      }
    }
    return row.label || "";
  }

  function buildDetailInfoGrid(rows) {
    var grid = document.createElement("dl");
    grid.className = "detail-info-grid";
    (rows || []).forEach(function (row) {
      if (!row) {
        return;
      }
      var item = document.createElement("div");
      item.className = "detail-info-item";
      item.appendChild(buildTextElement("dt", "detail-info-label", detailRowLabel(row)));
      item.appendChild(buildTextElement("dd", "detail-info-value", displayDetailText(row.value || "")));
      grid.appendChild(item);
    });
    return grid;
  }

  function buildDetailKvTable(rows) {
    var table = document.createElement("table");
    table.className = "schedule-table detail-extra-table";
    var tbody = document.createElement("tbody");
    (rows || []).forEach(function (row) {
      if (!row) {
        return;
      }
      var trNode = document.createElement("tr");
      var th = document.createElement("th");
      th.scope = "row";
      th.textContent = detailRowLabel(row);
      var td = document.createElement("td");
      td.textContent = displayDetailText(row.value || "");
      trNode.appendChild(th);
      trNode.appendChild(td);
      tbody.appendChild(trNode);
    });
    table.appendChild(tbody);
    return table;
  }

  function buildDetailBulletList(items) {
    var ul = document.createElement("ul");
    ul.className = "detail-bullet-list";
    (items || []).forEach(function (text) {
      if (text) {
        ul.appendChild(buildTextElement("li", null, displayDetailText(text)));
      }
    });
    return ul;
  }

  function buildVenueInfoBlock(venue) {
    var sec = section(tr("detailVenue"), "venue");
    var name = venue.name || venue.address || "";
    if (name) {
      sec.appendChild(buildTextElement("p", "detail-venue-name", displayDetailText(name)));
    }
    var dl = document.createElement("dl");
    dl.className = "detail-kv-list";
    function addRow(label, valueNode) {
      if (!valueNode) {
        return;
      }
      var row = document.createElement("div");
      row.className = "detail-kv-row";
      row.appendChild(buildTextElement("dt", "detail-info-label", label));
      var dd = document.createElement("dd");
      dd.className = "detail-info-value";
      if (typeof valueNode === "string") {
        dd.textContent = displayDetailText(valueNode);
      } else {
        dd.appendChild(valueNode);
      }
      row.appendChild(dd);
      dl.appendChild(row);
    }
    if (venue.address) {
      addRow(tr("detailAddress"), venue.address);
    }
    if (venue.phone) {
      addRow(tr("detailPhone"), venue.phone);
    }
    if (venue.websiteUrl) {
      var siteLink = buildSafeExternalLink(venue.websiteLabel || venue.websiteUrl, venue.websiteUrl, "detail-venue-link");
      if (siteLink) {
        addRow(tr("detailWebsite"), siteLink);
      }
    }
    if (dl.childElementCount) {
      sec.appendChild(dl);
    }
    // 2026-12-18 C-5 수정: 지도 링크·주소 복사는 위쪽 '장소' 줄 한 곳에만 둡니다.
    // 여기(공연장 구역)에는 중복으로 넣지 않습니다.
    if (Array.isArray(venue.traffic) && venue.traffic.length) {
      sec.appendChild(buildTextElement("h4", "detail-subtitle", tr("detailTraffic")));
      sec.appendChild(buildDetailBulletList(venue.traffic));
    }
    if (venue.parking) {
      sec.appendChild(buildTextElement("h4", "detail-subtitle", tr("detailParking")));
      sec.appendChild(buildTextElement("p", "detail-note", displayDetailText(venue.parking)));
    }
    // 2026-12-18 C-5 수정: 지도 줄을 옮긴 뒤 이름·주소·전화·홈페이지·교통·주차가 모두 없으면
    // 내용 없는 '공연장' 구역(과 탭)을 만들지 않습니다.
    if (sec.childElementCount <= 1) {
      return null;
    }
    return sec;
  }

  // 공식 예매처·공지에서 확인한 상세 안내를 기존 detail-block 디자인으로 덧붙입니다.
  function renderDetailExtraSections(event, extra) {
    if (!extra) {
      return;
    }
    var overviewTexts = Array.isArray(extra.overview)
      ? extra.overview
      : (extra.overview ? [extra.overview] : []);
    if (overviewTexts.length || (Array.isArray(extra.basics) && extra.basics.length)) {
      var overview = section(tr("detailOverview"), "info");
      overviewTexts.forEach(function (text) {
        if (text) {
          overview.appendChild(buildTextElement("p", "detail-overview-text", displayDetailText(text)));
        }
      });
      if (Array.isArray(extra.basics) && extra.basics.length) {
        overview.appendChild(buildDetailInfoGrid(extra.basics));
      }
      if (overview.childElementCount > 1) {
        detail.appendChild(overview);
      }
    }

    // 2026-12-15 전체 행사 공통 보강: 공식 상세에서 확인한 출연진과 공연 시간.
    var rowOfficial = document.createElement("div");
    rowOfficial.className = "detail-columns detail-columns-extra";
    if (Array.isArray(extra.cast) && extra.cast.length) {
      var castSec = section(tr("cast"));
      var castList = document.createElement("ul");
      castList.className = "detail-cast-list";
      extra.cast.forEach(function (item) {
        if (!item || !item.name) {
          return;
        }
        var castItem = document.createElement("li");
        castItem.className = "detail-cast-item";
        castItem.appendChild(buildTextElement("strong", "detail-cast-name", item.name));
        if (item.role) {
          castItem.appendChild(document.createTextNode(" "));
          castItem.appendChild(buildTextElement("span", "detail-cast-role", item.role));
        }
        castList.appendChild(castItem);
      });
      if (castList.childElementCount) {
        castSec.appendChild(castList);
        rowOfficial.appendChild(castSec);
      }
    }
    if (Array.isArray(extra.performanceTimes) && extra.performanceTimes.length) {
      var timesSec = section(tr("performanceTimes"));
      var timesList = document.createElement("ul");
      timesList.className = "detail-time-list";
      extra.performanceTimes.forEach(function (text) {
        var value = String(text || "").trim();
        if (!value) {
          return;
        }
        var timeItem = buildTextElement("li", /^\*/.test(value) ? "detail-time-note" : null, displayDetailText(value));
        timesList.appendChild(timeItem);
      });
      if (timesList.childElementCount) {
        timesSec.appendChild(timesList);
        rowOfficial.appendChild(timesSec);
      }
    }
    if (rowOfficial.childElementCount === 1) {
      rowOfficial.classList.add("detail-columns-single");
    }
    if (rowOfficial.childElementCount) {
      detail.appendChild(rowOfficial);
    }

    var rowOne = document.createElement("div");
    rowOne.className = "detail-columns detail-columns-extra";
    if (extra.booking) {
      var bookingSec = section(tr("detailBookingInfo"));
      if (Array.isArray(extra.booking.rows) && extra.booking.rows.length) {
        bookingSec.appendChild(buildDetailKvTable(extra.booking.rows));
      }
      if (Array.isArray(extra.booking.presale) && extra.booking.presale.length) {
        bookingSec.appendChild(
          buildTextElement(
            "h4",
            "detail-subtitle",
            tr(extra.booking.presaleTitleKey || "detailPresale")
          )
        );
        bookingSec.appendChild(buildDetailKvTable(extra.booking.presale));
      }
      if (Array.isArray(extra.booking.notes) && extra.booking.notes.length) {
        bookingSec.appendChild(buildDetailBulletList(extra.booking.notes));
      }
      if (bookingSec.childElementCount > 1) {
        rowOne.appendChild(bookingSec);
      }
    }
    if (extra.prices && Array.isArray(extra.prices.items) && extra.prices.items.length) {
      var priceSec = section(tr("detailPrices"), "prices");
      var priceList = document.createElement("ul");
      priceList.className = "detail-price-list";
      extra.prices.items.forEach(function (item) {
        if (!item) {
          return;
        }
        var li = document.createElement("li");
        li.className = "detail-price-item";
        li.appendChild(buildTextElement("span", "detail-price-grade", item.grade || ""));
        li.appendChild(buildTextElement("strong", "detail-price-value", item.price || ""));
        priceList.appendChild(li);
      });
      priceSec.appendChild(priceList);
      if (extra.prices.note) {
        priceSec.appendChild(buildTextElement("p", "detail-note", displayDetailText(extra.prices.note)));
      }
      rowOne.appendChild(priceSec);
    }
    if (rowOne.childElementCount === 1) {
      rowOne.classList.add("detail-columns-single");
    }
    if (rowOne.childElementCount) {
      detail.appendChild(rowOne);
    }

    var rowTwo = document.createElement("div");
    rowTwo.className = "detail-columns detail-columns-extra";
    if (extra.delivery && Array.isArray(extra.delivery.items) && extra.delivery.items.length) {
      var deliverySec = section(tr("detailDelivery"));
      deliverySec.appendChild(buildDetailBulletList(extra.delivery.items));
      rowTwo.appendChild(deliverySec);
    }
    if (extra.refunds) {
      var refundSec = section(tr("detailRefunds"));
      if (extra.refunds.lead) {
        refundSec.appendChild(
          buildTextElement("p", "detail-overview-text", displayDetailText(extra.refunds.lead))
        );
      }
      if (Array.isArray(extra.refunds.items) && extra.refunds.items.length) {
        var refundRows = extra.refunds.items.map(function (item) {
          return { label: item.period || "", value: item.fee || "" };
        });
        refundSec.appendChild(buildDetailKvTable(refundRows));
      }
      if (extra.refunds.note) {
        refundSec.appendChild(
          buildTextElement("p", "detail-note", displayDetailText(extra.refunds.note))
        );
      }
      if (refundSec.childElementCount > 1) {
        rowTwo.appendChild(refundSec);
      }
    }
    if (rowTwo.childElementCount === 1) {
      rowTwo.classList.add("detail-columns-single");
    }
    if (rowTwo.childElementCount) {
      detail.appendChild(rowTwo);
    }

    var rowThree = document.createElement("div");
    rowThree.className = "detail-columns detail-columns-extra";
    if (extra.venue) {
      var venueBlock = buildVenueInfoBlock(extra.venue);
      if (venueBlock) {
        rowThree.appendChild(venueBlock);
      }
    }
    if (Array.isArray(extra.notices) && extra.notices.length) {
      var noticeSec = section(tr("detailNotices"));
      noticeSec.appendChild(buildDetailBulletList(extra.notices));
      rowThree.appendChild(noticeSec);
    }
    if (rowThree.childElementCount === 1) {
      rowThree.classList.add("detail-columns-single");
    }
    if (rowThree.childElementCount) {
      detail.appendChild(rowThree);
    }
  }

  function renderDetail(id, focusTitle) {
    // 2026-11-21: 별칭(병합된 옛 id)으로 호출돼도 대표 이벤트 상세를 그립니다.
    var resolvedId = resolveEventAlias(id);
    var event = null;
    if (typeof findSavedEventRecord === "function") {
      event = findSavedEventRecord(resolvedId);
    }
    if (!event) {
      (typeof ALL_EVENTS_FULL !== "undefined" ? ALL_EVENTS_FULL : ALL_EVENTS).forEach(function (item) {
        if (item.id === resolvedId) {
          event = item;
        }
      });
    }
    if (!event) {
      renderDetailPlaceholder();
      return;
    }

    // 2026-12-18 C-1: 상세를 그릴 때 탭 제목을 '공연명 — EncoreBell'로 맞춥니다.
    if (typeof applyDocumentTitle === "function") {
      applyDocumentTitle();
    }

    detail.classList.remove("has-fixed-bar");
    detail.innerHTML = "";
    // A-2: 공통 보강 자료는 처음 상세를 열 때 내려받습니다. 다 불러오면 한 번 다시 그립니다.
    ensureOfficialDetails(function () {
      if (state.selectedId) {
        renderDetail(state.selectedId, false);
      }
    });
    var detailExtra = eventDetailExtra(event);

    // 2026-12-11 디자인 레퍼런스 반영: 제목·상태·핵심 정보는 왼쪽,
    // 공식 포스터는 오른쪽에 두는 2열 상세 히어로. 좁은 화면은 CSS에서 한 열로 쌓입니다.
    var head = document.createElement("section");
    head.className = "detail-block detail-hero";
    var heroBody = document.createElement("div");
    heroBody.className = "detail-hero-body";
    var destination = detailDestination(event);
    var officialTarget = detailOfficialTarget(event, destination);
    var title = buildTextElement("h3", "detail-block-title detail-hero-title", "");
    var titleText = displayDetailText(event.title);
    var titleLink = buildSafeExternalLink(titleText, destination, "event-title-link");
    if (titleLink) title.appendChild(titleLink);
    else title.textContent = titleText;
    heroBody.appendChild(title);
    var statusBadges = document.createElement("div");
    statusBadges.className = "detail-badges";
    statusBadges.appendChild(
      buildTextElement("span", "detail-status", statusLabelText(eventStatus(event)))
    );
    var detailBookingInfo = bookingStatusInfoFor(event);
    if (detailBookingInfo) {
      var detailBookingBadge = buildBookingStatusBadge(detailBookingInfo, "detail-booking-status");
      if (detailBookingBadge) {
        detailBookingBadge.setAttribute(
          "aria-label",
          tr("bookingStatus") + ": " + bookingStatusText(detailBookingInfo)
        );
        statusBadges.appendChild(detailBookingBadge);
      }
    }
    if (currentLang() === "ko") {
      var detailClassification = classificationLabelFor(event);
      if (detailClassification) {
        statusBadges.appendChild(
          buildTextElement("span", "detail-classification", detailClassification)
        );
      }
    }
    heroBody.appendChild(statusBadges);
    // 2026-12-15: 상세에서도 찜을 켜고 끕니다(이 기기에만 저장, 상태 배지 영역과 분리).
    var detailFavoriteRow = document.createElement("div");
    detailFavoriteRow.className = "detail-favorite-row";
    var detailFavoriteBtn = buildFavoriteButton(event, "detail-favorite-btn");
    if (detailFavoriteBtn) {
      detailFavoriteRow.appendChild(detailFavoriteBtn);
    }
    // 2026-12-19 A: 이미 찜한 행사면 앱에서 알림 시점을 다시 고릅니다.
    if (typeof buildReminderEditSlot === "function") {
      detailFavoriteRow.appendChild(buildReminderEditSlot("event", event));
    }
    // 2026-12-15: 확인된 공식 일정·예매 일정을 기기 달력 파일(.ics)로 내려받습니다.
    // 2026-12-22: '가는 날 고르기'를 뺐습니다. 공연 당일 하루만 넣으므로, 갈 날을 알 수 없는
    // 여러 날 공연에는 달력 저장 버튼을 두지 않습니다(전에 골라 둔 날이 있으면 그대로 씁니다).
    var detailMultiDay =
      isIsoDate(event.startDate) && isIsoDate(event.endDate) && event.endDate > event.startDate;
    var detailVisitPlan = typeof visitPlanFor === "function" ? visitPlanFor(event) : null;
    var detailCalendarStatus = buildTextElement("p", "calendar-status detail-calendar-status", "");
    detailCalendarStatus.setAttribute("role", "status");
    detailCalendarStatus.setAttribute("aria-live", "polite");
    var detailCalendarBtn = buildCalendarButton(
      tr("calendarSave"),
      tr("calendarSaveLabel", { value: titleText }),
      function () {
        if (typeof saveEventToCalendar === "function") {
          saveEventToCalendar(event, detailVisitPlan, detailCalendarStatus);
        } else {
          downloadEventCalendar(event, detailCalendarStatus);
        }
      },
      "detail-calendar-btn"
    );
    if (!detailMultiDay || detailVisitPlan) {
      detailFavoriteRow.appendChild(detailCalendarBtn);
      detailFavoriteRow.appendChild(detailCalendarStatus);
    }
    heroBody.appendChild(detailFavoriteRow);
    var facts = document.createElement("ul");
    facts.className = "fact-list";
    // 팬미팅(명시적 팬사인회 포함)은 배우·가수 등 직업이 섞이므로 '출연자'로 표기합니다.
    // 뮤지컬·연극(performanceType=뮤지컬/연극)은 출연진을 임의로 고르지 않고 작품명을 넣으므로 '작품명'으로 표기합니다.
    // 이때 artist가 작품 제목과 같으면 위 제목과 중복되므로 줄을 만들지 않습니다.
    // 그 밖의 대분류는 기존 라벨을 그대로 둡니다(자료·출처·일정은 바꾸지 않음).
    var isFanMeeting = event.category === "팬미팅" || event.category === FANSIGN_GENRE_KEY;
    var isMusicBroadcast = event.category === "음악방송";
    var isStageWork =
      event.performanceType === "뮤지컬" || event.performanceType === "연극";
    if (event.artist && event.artist !== event.title) {
      // 음악방송은 artist 가 가수가 아니라 프로그램명이므로 '방송 프로그램:'으로 표기합니다.
      // 기타 행사·방송은 artist 가 프로그램/행사 주체이므로 '행사·프로그램:'으로 표기합니다.
      var isOtherEventBroadcast = event.category === "기타 행사·방송";
      var artistLabel = isFanMeeting
        ? tr("performer")
        : (isStageWork
            ? tr("workTitle")
            : (isMusicBroadcast
                ? tr("broadcastProgram")
                : (isOtherEventBroadcast ? tr("hostProgram") : tr("artist"))));
      facts.appendChild(
        buildTextElement("li", null, artistLabel + displayDetailText(event.artist))
      );
    }
    var baseGenre = eventGenre(event);
    var extraGenre = detailExtra && detailExtra.genreText ? detailExtra.genreText : "";
    var detailGenre = extraGenre || baseGenre;
    if (!isFanMeeting && detailGenre) {
      if (!extraGenre && baseGenre === "연극") {
        var detailTheaterGenres = theaterGenresFor(event.id);
        if (detailTheaterGenres.length > 0) {
          // 대분류명('연극')은 '분류' 줄에 이미 있으므로 장르 줄에서는 뺍니다.
          detailGenre = detailTheaterGenres.join(" · ");
        }
      }
      if (detailGenre !== event.performanceType && detailGenre !== event.category && detailGenre !== event.statusLabel) {
        facts.appendChild(buildTextElement("li", null, tr("genre") + ": " + detailGenre));
      }
    }
    // 방송·방청 행사(음악방송/기타 행사·방송)는 방청일과 방송일을 명시적으로 구분해 표시합니다.
    // 이때 일반 '일시' 행은 방청일과 중복되므로 만들지 않습니다(방청일이 그 역할).
    // 방송일이 자료에 저장돼 있지 않으면 추정하지 않고 '방송일 미확인'으로 적습니다.
    if (isBroadcastAudienceEvent(event)) {
      var audienceText = broadcastAudienceDateText(event);
      var airDateText = broadcastAirDateText(event);
      if (currentLang() === "ko") {
        audienceText = formatKoreanDateTextFull(audienceText, event.startDate);
        airDateText = formatKoreanDateTextFull(airDateText, event.startDate);
      }
      facts.appendChild(
        buildTextElement("li", null, tr("audienceDate") + (audienceText || tr("unknown")))
      );
      facts.appendChild(
        buildTextElement("li", null, tr("airDate") + (airDateText || tr("unknown")))
      );
    } else {
      facts.appendChild(
        buildTextElement("li", null, tr("dateTime") + formatLocalizedDateRange(event))
      );
    }
    facts.appendChild(
      buildTextElement("li", null, tr("venue") + ": " + (localizePlaceText(event.placeText) || tr("unknownPlace")))
    );
    // 2026-12-18 C-5: 장소 옆에 외부 지도 검색 링크와 주소 복사를 둡니다(장소명 없으면 만들지 않음).
    var venueMapRow = buildDetailMapRow(eventVenueName(event) || event.placeText);
    if (venueMapRow) {
      facts.appendChild(venueMapRow);
    }
    if (!isBroadcastAudienceEvent(event) && event.endDate && event.endDate !== event.startDate && currentLang() === "ko" &&
        !formatLocalizedDateRange(event).includes(formatLocalizedDate(event.endDate))) {
      facts.appendChild(buildTextElement("li", null, tr("endDate") + formatLocalizedDate(event.endDate)));
    }
    var ageLabelText = eventAgeLabel(event, detailExtra);
    if (ageLabelText) {
      facts.appendChild(buildTextElement("li", null, tr("ageRating") + ageLabelText));
    }
    if (detailExtra && detailExtra.runtime) {
      facts.appendChild(buildTextElement("li", null, tr("runtimeLabel") + detailExtra.runtime));
    }
    // 2026-12-18 C-2: 자료에 가격이 있는 공연만 요약표에 '가격' 한 줄을 둡니다.
    // 가격 숫자를 만들어 내지 않고 공식 예매처·공식 안내에서 확인된 값만 씁니다.
    var priceSummary = detailPriceSummary(detailExtra);
    if (priceSummary) {
      facts.appendChild(buildDetailPriceFact(priceSummary));
    }
    // 2026-12-11: 공식 예매처에서 확인한 관람 평점·리뷰 수와 이 기기의 조회수를 표시합니다.
    var ratingInfo = eventRatingInfo(event.id);
    if (ratingInfo && (ratingInfo.rating != null || ratingInfo.reviewCount != null)) {
      var ratingLi = document.createElement("li");
      var ratingText = "";
      if (ratingInfo.rating != null) {
        ratingText = tr("rating") + ": ★ " + formatRatingValue(ratingInfo.rating) + " / 5";
        if (ratingInfo.reviewCount != null) {
          ratingText += " · " + tr("reviews") + " " + ratingInfo.reviewCount + tr("reviewUnit");
        }
      } else {
        ratingText = tr("reviews") + ": " + ratingInfo.reviewCount + tr("reviewUnit");
      }
      ratingLi.appendChild(document.createTextNode(ratingText));
      if (ratingInfo.source && ratingInfo.sourceUrl) {
        ratingLi.appendChild(document.createTextNode(" · "));
        var ratingSourceLink = buildSafeExternalLink(
          ratingInfo.source,
          ratingInfo.sourceUrl,
          "rating-source-link"
        );
        if (ratingSourceLink) {
          ratingLi.appendChild(ratingSourceLink);
        } else {
          ratingLi.appendChild(document.createTextNode(ratingInfo.source));
        }
      }
      facts.appendChild(ratingLi);
    }
    var viewCount = eventViewCount(event.id);
    if (viewCount > 0) {
      facts.appendChild(buildTextElement("li", null, tr("views") + ": " + viewCount));
    }

    heroBody.appendChild(facts);
    if (isConfirmedOpenRun(event) && !formatLocalizedDateRange(event).includes("오픈런")) {
      facts.appendChild(buildTextElement("li", null, tr("openRun")));
    }
    var summaryText = conciseSummary(event);
    if (summaryText) heroBody.appendChild(buildTextElement("p", "detail-summary", displayDetailText(summaryText)));

    var links = document.createElement("ul");
    links.className = "source-list detail-links";
    links.setAttribute("aria-label", tr("sources"));
    var seen = new Set();
    function addSource(source) {
      if (!source) return;
      var finalUrl =
        typeof officialApplyUrl === "function" ? officialApplyUrl(source.url) : source.url;
      if (!isSafeHttpUrl(finalUrl) || seen.has(finalUrl)) return;
      if (/나무위키|위키백과|활동 분야 참고/.test(source.label)) return;
      var li = document.createElement("li");
      li.appendChild(buildLink(sourceTitle(source), finalUrl));
      links.appendChild(li);
      seen.add(finalUrl);
    }
    if (verifiedBookingByEvent[event.id]) addSource({label: tr("bookingLink"), url: verifiedBookingByEvent[event.id]});
    (event.sources || []).forEach(addSource);
    if (detailExtra && Array.isArray(detailExtra.sources)) {
      detailExtra.sources.forEach(addSource);
    }
    if (links.childElementCount) heroBody.appendChild(links);
    // 2026-12-17 P0: 상세의 공식 링크 근처에 공식 공지에서 확인할 항목을 짧게 안내합니다.
    var officialCheckKey =
      (detailBookingInfo && detailBookingInfo.type === "application") || isBroadcastAudienceEvent(event)
        ? "officialCheckApplication"
        : "officialCheckBooking";
    heroBody.appendChild(
      buildTextElement("p", "detail-official-check", tr(officialCheckKey))
    );

    // 상세 상단에도 시각 요소를 둡니다: 확인된 공식 포스터가 있으면 크게(의미 있는 alt),
    // 없으면 분류 대체 그림 + 사실 그대로의 캡션.
    var detailPoster = buildMediaFigure(event, "event-poster event-poster-detail", true, null, destination);
    var detailWrap = document.createElement("div");
    detailWrap.className = "detail-hero-media";
    detailWrap.appendChild(detailPoster);
    head.appendChild(heroBody);
    head.appendChild(detailWrap);
    detail.appendChild(head);

    // 기본 일시 외에 예매·발표 일정이나 상연 시간이 있을 때만 표를 만듭니다.
    var schedule = section(tr("timetable"), "schedule");
    var table = document.createElement("table");
    table.className = "schedule-table";
    var tbody = document.createElement("tbody");
    detailSchedule(event).forEach(function (row) {
      var tableRow = document.createElement("tr");
      var th = document.createElement("th");
      th.scope = "row";
      th.textContent = row.label === "원문 예매 오픈 안내" ? "2차 예매 시작" : row.label;
      var td = document.createElement("td");
      var value = conciseScheduleValue(row.value);
      if (row.label === "신청 기간" && value === "신청 기간 미확인") value = tr("unknown");
      if (row.label === "행사 일정") {
        value = value.replace(/^(공연\s*일시|운영 시간)\s*/, "");
        value = value.replace(/\. 장소 ([^.]+)\./, function (match, place) {
          return String(event.placeText || "").includes(place) ? "." : match;
        });
      }
      td.textContent = currentLang() === "ko" && (!/예매|티켓|인증/.test(row.label) || /^\d{4}년/.test(value))
        ? formatKoreanDateTextFull(value, event.startDate) : formatKoreanDateText(value);
      tableRow.appendChild(th);
      tableRow.appendChild(td);
      tbody.appendChild(tableRow);
    });
    var extraHasBooking =
      detailExtra && detailExtra.booking && Array.isArray(detailExtra.booking.rows) &&
      detailExtra.booking.rows.length > 0;
    if (tbody.childElementCount && !extraHasBooking) {
      table.appendChild(tbody);
      schedule.appendChild(table);
      detail.appendChild(schedule);
    }

    // 2026-12-15 전체 행사 공통 보강: 저장된 단계 안내가 없으면 공통 예매 준비 순서를 보여 줍니다.
    var stepTexts = Array.isArray(event.steps)
      ? event.steps.filter(function (step) { return String(step || "").trim() !== ""; })
      : [];
    if (!stepTexts.length) {
      stepTexts = [tr("defaultStep1"), tr("defaultStep2"), tr("defaultStep3")];
    }
    if (stepTexts.length) {
      var stepsSection = section(tr("steps"));
      var stepList = document.createElement("ol");
      stepList.className = "step-list detail-step-list";
      stepTexts.forEach(function (step) {
        stepList.appendChild(buildTextElement("li", null, displayDetailText(step)));
      });
      stepsSection.appendChild(stepList);
      if (stepsSection.childElementCount > 1) detail.appendChild(stepsSection);
    }

    var conditions = section(tr("conditions"), "admission");
    var condList = document.createElement("ul");
    condList.className = "condition-list";
    (event.conditions || []).forEach(function (text) {
      var value = conciseCondition(text);
      if (value) condList.appendChild(buildTextElement("li", null, displayDetailText(value)));
    });
    var hasOfficialDetailExtra = !!(
      detailExtra &&
      (detailExtra.runtime || detailExtra.performanceTimes || detailExtra.cast)
    );
    if (!condList.childElementCount && hasOfficialDetailExtra) {
      condList.appendChild(buildTextElement("li", null, tr("genericAdmissionNote")));
    }
    if (condList.childElementCount) conditions.appendChild(condList);
    if (event.limitationNote) {
      conditions.appendChild(
        buildTextElement("p", "limit-note", displayDetailText(event.limitationNote))
      );
    }
    if (event.changeNote) {
      conditions.appendChild(
        buildTextElement("p", "block-note", displayDetailText(event.changeNote))
      );
    }
    if (conditions.childElementCount > 1) detail.appendChild(conditions);

    renderDetailExtraSections(event, detailExtra);

    // 2026-12-22: '예매 내역 확인'·'공식 당첨 결과 확인' 구역은 앱에서 조회되지 않아 뺐습니다(자료의 resultTitle·resultNote는 그대로).

    // 2026-12-18 C-3: 지금까지 그린 구역을 모아 상단 이동 탭을 만듭니다(제목 아래).
    buildDetailSectionNav();

    // 2026-12-18 C-4: 본문에 '공유' 버튼을 둡니다(기기 공유창 우선, 안 되면 링크 복사).
    appendDetailShareRow(event);

    // 2026-12-18 E-2: 본문에 '다녀왔어요' 기록 줄을 둡니다(이 기기 저장).
    appendDetailVisitedRow(event);

    // 2026-12-17 P0: 본문 마지막에도 같은 공식 링크를 다시 제공하고,
    // 모바일에서는 공식 링크 열기 + 찜하기를 화면 아래 고정 바에 둡니다.
    if (officialTarget && officialTarget.url) {
      var endSection = section(tr("detailEndLinks"));
      var endLink = buildSafeExternalLink(
        officialTarget.label,
        officialTarget.url,
        "detail-end-official-link"
      );
      if (endLink) {
        endSection.appendChild(endLink);
        detail.appendChild(endSection);
      }
    }
    appendDetailFixedBar(event, officialTarget);

    if (focusTitle) {
      // 상세로 들어올 때 제목이 고정 헤더에 가리지 않도록 헤더 높이만큼 띄워 초점을 옮깁니다.
      var heading = detail.querySelector(".detail-block-title");
      var focusTarget = heading || detail;
      if (heading) {
        heading.setAttribute("tabindex", "-1");
      }
      focusBelowHeader(focusTarget);
    }
  }

  function selectEvent(id) {
    // 2026-11-21: 별칭(병합된 옛 id)이면 대표 이벤트로 해석해 상세를 엽니다(북마크 호환).
    var routable = findRoutableEvent(id);
    if (!routable) {
      // 유효하지 않거나 표시 기간이 지난 행사는 가짜 상세 없이 무시합니다.
      return;
    }
    state.selectedId = routable.id;
    recordEventView(routable.id);
    // 주소를 상세 해시로 맞춰 뒤로/앞으로·새로고침에서 같은 상세가 복원되게 합니다.
    syncHashFromState(false);
    renderDetail(routable.id, true);
  }

  // ---- 화면 언어(2026-12-13) ----
  // 행사명·장소 같은 고유명과 공식 원문에서 가져온 설명은 확인된 원문을 그대로 둡니다.
  // 메뉴, 검색 안내, 상태·날짜·지역 필터, 목록·달력, 상세 항목 라벨만 번역합니다.
  var LANGUAGE_KEY = "guide-language";
  var LANGUAGE_TAGS = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-Hans" };

  var I18N = {
    ko: {
      navHome: "홈",
      genres: {
        "콘서트": "콘서트", "연극": "연극", "뮤지컬": "뮤지컬", "팬미팅": "팬미팅",
        "음악방송": "방송·방청", "페스티벌": "페스티벌", "클래식": "클래식·무용",
        "아동·가족": "아동·가족", "전시": "전시", "축제·레저": "축제·레저",
        "공연장": "공연장", "기타 행사·방송": "기타 행사·방송"
      },
      regions: {
        "서울": "서울", "경기": "경기", "인천": "인천", "부산": "부산", "대구": "대구",
        "광주": "광주", "대전": "대전", "울산": "울산", "세종": "세종", "강원": "강원",
        "충북": "충북", "충남": "충남", "전북": "전북", "전남": "전남", "경북": "경북",
        "경남": "경남", "제주": "제주", "해외": "해외", "unknown": "지역 미확인"
      },
      text: {
        settings: "안내·설정", navigation: "주요 메뉴", alerts: "알림 설정", updates: "업데이트", guide: "이용 안내",
        dark: "다크", light: "화이트", toDark: "다크 모드로 전환", toLight: "화이트 모드로 전환",
        language: "언어 선택",
        searchPlaceholder: "공연, 출연자, 장소, 날짜", searchSubmit: "찾기", searchHelp: "통합 찾기",
        searchHelpText: "공연명·작품명·출연자·장소·날짜를 찾을 수 있습니다. 날짜는 행사의 시작일과 종료일로 찾습니다(예: 2026-12-05, 12/5, 12월 5일).",
        heroEyebrow: "오늘의 공연과 방청", homeHeading: "공연·행사 일정과 방청 안내",
        browseConcerts: "콘서트 보기", browseVenues: "공연장 찾기",
        heroPanelText: "공식 예매처·방송사·주최 공지에서 확인한 일정과 안내를 봅니다.",
        homeLead1: "객석의 불이 꺼지면 마음이 켜져요",
        homeLead2: "그 설레는 자리까지 함께 갈게요",
        heroLead: {
          "콘서트": "노래 한 곡이 밤하늘보다 넓어지는 시간",
          "연극": "숨소리마저 대사가 되는 무대",
          "뮤지컬": "말로 다 못 한 마음이 노래가 되는 곳",
          "팬미팅": "멀리서 반짝이던 별과 눈을 맞추는 날",
          "음악방송": "화면 너머의 웃음을 바로 곁에서",
          "페스티벌": "바람도 박자를 맞추는 하루",
          "클래식": "선율은 흐르고, 몸짓은 시가 되고",
          "아동·가족": "작은 손을 잡고 떠나는 커다란 이야기",
          "전시": "천천히 걸을수록 깊어지는 풍경",
          "축제·레저": "계절이 가장 환하게 웃는 곳으로",
          "공연장": "오늘의 이야기가 기다리는 문 앞",
          "기타 행사·방송": "이름 붙이기 어려운 즐거움도 여기에"
        },
        upcomingLabel: "다가오는 일정", upcomingTitle: "다음에 볼 행사",
        homeSectionLabel: "공연·팬미팅·방송·방청·기타 행사", homeSectionTitle: "다가오는 행사",
        allEvents: "공연 전체", serviceLabel: "앱 안내", serviceTitle: "서비스 안내",
        servicePush: "알림 설정", serviceUpdates: "업데이트", serviceAbout: "이용 안내",
        servicePushText: "휴대폰 푸시 알림 등록·해제와 상태를 관리합니다.",
        serviceUpdatesText: "최근 업데이트와 자료 상태를 확인합니다.",
        serviceAboutText: "이용 방법과 주의 사항을 안내합니다.",
        period: "기간", allDates: "전체 일정", dateToday: "오늘", weekend: "이번 주말", month: "이번 달",
        region: "지역", allRegions: "전체 지역", statusLabel: "일정 상태",
        theater: "극장", allTheaters: "전체 극장", smallTheater: "소극장",
        active: "진행 중·예정", ongoing: "진행 중", upcoming: "예정", ended: "최근 종료",
        unknown: "미확인", allStatuses: "전체",
        startUnknown: "시작일 미확인",
        sortLabel: "정렬", sortFeatured: "추천순", sortSchedule: "일정순", sortLatest: "최신순", sortRating: "평점순",
        sortReviews: "리뷰 많은 순", sortViews: "조회수 많은 순",
        resetFilters: "초기화",
        listView: "모아보기", calendarView: "달력", viewMode: "일정 보기 방식", listViewAria: "목록으로 보기",
        prevMonth: "이전 달", nextMonth: "다음 달", calendarLabel: "월별 일정 달력",
        unknownDate: "일정 미확인", unknownPlace: "장소 미확인", noDateEvents: "날짜가 확인되지 않은 일정",
        eventsCount: "{value}건", eventsCountOne: "{value}건", guidesCount: "공식 안내 {value}건",
        dayEvents: "{value}건", dayEventsOne: "{value}건", moreEvents: "+{value}건",
        closePanel: "닫기",
        emptyHome: "지금은 표시할 행사가 없습니다.", emptyUnknown: "기간이 확인되지 않은 행사가 없습니다.",
        emptyFilter: "조건에 맞는 행사가 없습니다.",
        emptyFanSign: "등록된 팬사인회가 없습니다.",
        nextSchedule: "다음 일정", ongoingTag: "진행 중",
        tickerPause: "일정 흐름 멈추기", tickerResume: "일정 흐름 다시 시작",
        moreRemaining: "더 보기 ({value}건 남음)",
        emptyExpired: "진행 중이거나 예정된 행사가 없습니다.",
        emptyCategory: "이 분류에는 아직 등록된 행사가 없습니다. 아래에서 다른 일정을 찾아보세요.",
        emptyGuideOnly: "해당하는 방청 회차가 없습니다.",
        resultCount: "{value}건",
        schedule: "일정", venue: "장소", application: "신청", admission: "관람",
        bookingStart: "예매 시작",
        bookingStatus: "예매·접수 상태",
        bookingOpen: "예매 가능", applyOpen: "신청 가능",
        bookingUpcoming: "예매 예정", bookingMoreUpcoming: "추가 예매 예정", applyUpcoming: "신청 예정",
        bookingClosingSoon: "마감 임박", applyClosingSoon: "마감 임박",
        bookingToday: "오늘 마감", applyToday: "오늘 마감",
        bookingClosed: "예매 마감", applyClosed: "신청 마감",
        bookingCheck: "예매 확인 필요", applyCheck: "신청 확인 필요",
        collections: "주요 일정",
        collectionsTitle: "오픈·마감·당첨 발표",
        collectionsFilterLabel: "일정 종류",
        collectionsAll: "전체 일정", collectionsTodayOpen: "오늘 오픈", collectionsWeekOpen: "이번 주 오픈",
        collectionsTodayClose: "오늘 마감", collectionsAnnouncement: "당첨 발표",
        collectionKindOpen: "오픈", collectionKindClose: "마감", collectionKindAnnouncement: "당첨 발표",
        collectionsUpcoming: "다가오는 일정", collectionsPast: "지난 일정",
        collectionsEmptyAll: "표시할 공식 일정이 없습니다.",
        collectionsEmptyTodayOpen: "오늘 공식 오픈 일정이 없습니다.",
        collectionsEmptyWeekOpen: "이번 주 공식 오픈 일정이 없습니다.",
        collectionsEmptyTodayClose: "오늘 공식 마감 일정이 없습니다.",
        collectionsEmptyAnnouncement: "확인된 당첨 발표 일정이 없습니다.",
        collectionsCount: "{value}건", collectionsCountOne: "{value}건",
        collectionsCtaDesc: "예매 오픈 · 신청 마감 · 당첨 발표",
        backToHome: "홈으로",
        openRun: "오픈런",
        openRunNoEnd: "오픈런 (종료일 미정)",
        searchGuidesHeading: "방송·방청 안내 {value}건",
        saved: "내 목록",
        savedTitle: "내 목록",
        savedNote: "찜한 공연과 방청 안내는 이 기기에 저장되며, 알림을 등록하면 그 기기의 알림 발송에만 함께 사용됩니다. 공식 예매·신청과 무관합니다.",
        updateAvailableTitle: "새 버전이 있습니다",
        updateAvailableText: "업데이트를 누르면 새 파일을 내려받아 설치 화면을 엽니다.",
        updateLater: "나중에",
        updateNow: "업데이트",
        updatePreparing: "업데이트를 준비하는 중입니다.",
        updateDownloading: "내려받는 중 {value}%",
        updatePermission: "설치를 허용한 뒤 앱으로 돌아와 주세요.",
        updateInstaller: "설치 화면에서 설치를 눌러 주세요.",
        updateError: "업데이트 파일을 내려받지 못했습니다. 잠시 후 다시 시도해 주세요.",
        savedFavorites: "찜한 공연", savedFavoriteGuides: "찜한 방청 안내", savedRecentEvents: "최근 본 공연", savedRecentSearches: "최근 검색어",
        savedEmptyFavorites: "찜한 공연이 없습니다.",
        savedEmptyFavoriteGuides: "찜한 방청 안내가 없습니다.",
        savedEmptyRecentEvents: "최근 본 공연이 없습니다.",
        savedEmptyRecentSearches: "최근 검색어가 없습니다.",
        backupTitle: "찜과 기록 옮기기",
        backupPrivacyNote: "파일에는 내 메모도 들어 있으니 다른 사람에게 보내지 마세요.",
        backupExportLabel: "내보내기",
        backupSaveFile: "파일로 저장",
        backupCopyText: "글자로 복사",
        backupImportLabel: "가져오기",
        backupChooseFile: "파일 고르기",
        backupPasteLabel: "글자 붙여넣기",
        backupPastePlaceholder: "여기에 붙여넣어 주세요",
        backupImportButton: "가져오기",
        backupCopyManualLabel: "내보낸 글자",
        backupCountFavorites: "찜 {value}개",
        backupCountRecords: "기록 {value}개",
        backupCountInterest: "관심 설정 {value}개",
        backupCountVisitPlans: "가는 날 계획 {value}개",
        backupImported: "{value}를 가져왔어요",
        backupNothingNew: "이미 모두 있어요",
        backupTooLarge: "파일이 너무 커서 가져올 수 없어요.",
        backupInvalidText: "내용을 읽지 못했어요. 파일이 망가졌는지 확인해 주세요.",
        backupWrongFile: "보러갈래에서 내보낸 파일이 아니에요.",
        backupSaveFailed: "저장하지 못했어요. 기기 저장 공간을 확인해 주세요.",
        saveFailedNotice: "저장하지 못했어요. 화면을 닫으면 사라질 수 있으니 저장 공간을 확인해 주세요.",
        backupEmptyText: "붙여넣은 글자가 없어요.",
        backupReadFailed: "파일을 읽지 못했어요.",
        backupFileSaved: "파일로 저장했어요.",
        backupFileFailed: "파일로 저장하지 못했어요. 글자로 복사를 써 보세요.",
        backupCopied: "글자로 복사했어요.",
        backupCopyFailed: "복사가 막혀 있어요. 아래 글자를 길게 눌러 직접 복사해 주세요.",
        favoriteAdd: "☆ 찜하기", favoriteAdded: "★ 찜함",
        favoriteAddLabel: "찜하기: {value}", favoriteRemoveLabel: "찜 해제: {value}",
        favoriteIconAdd: "찜하기", favoriteIconRemove: "찜 해제",
        savedRemove: "삭제", savedRemoveLabel: "삭제: {value}",
        savedClearAll: "전체 삭제", savedClearLabel: "전체 삭제: {value}",
        savedSearchRunLabel: "다시 검색: {value}",
        savedGuideKind: "방청 안내",
        savedCount: "{value}건", savedCountOne: "{value}건",
        calendarSave: "기기 달력에 저장",
        calendarSaveLabel: "기기 달력에 저장: {value}",
        calendarDownloaded: "달력 파일을 내려받았습니다. 기기 달력 앱에서 열어 저장하세요.",
        calendarNoDates: "달력에 저장할 확인된 날짜가 없습니다.",
        calendarFileDesc: "보러갈래에서 저장한 개인 일정입니다. 공식 예매·신청은 공식 출처에서 확인하세요.",
        calendarDoorsDesc: "입장 시각 {value}을(를) 기준으로 입장 3시간 전에 알립니다.",
        calendarShowTimeDesc: "입장 시각이 확인되지 않아 공연 시작 4시간 전에 알립니다.",
        calendarShowTimeListDesc: "공연 시각이 {value}입니다. 가장 이른 시각을 기준으로 공연 시작 4시간 전에 알립니다.",
        calendarManualTimeDesc: "직접 입력한 시각 {value}을(를) 기준으로 공연 시작 4시간 전에 알립니다.",
        calendarTimeUnknownDesc: "시각 미확인. 당일 오전 9시에 알립니다.",
        calendarSkippedMultiDay: "여러 날 하는 공연 {value}건은 넣지 않았습니다.",
        calendarAddedApp: "기기 달력에 저장했습니다.",
        calendarOpenedApp: "기기 달력 앱에서 저장을 마쳐 주세요.",
        calendarFailedApp: "달력 저장을 마치지 못했습니다. 다시 시도해 주세요.",
        calendarNoReminder: "일정은 넣었지만 알림은 달력에서 직접 정해 주세요.",
        calendarPermissionDenied: "달력 권한이 없어 저장하지 못했습니다. 설정에서 달력 접근을 허용해 주세요.",
        reminderSectionTitle: "알림",
        reminderSectionNote: "찜한 공연과 찜한 방청 안내만 알려 드립니다. 설정은 이 기기에만 저장됩니다.",
        reminderMaster: "알림 받기",
        reminderKindNewInfo: "새 소식",
        reminderKindOpenEve: "예매 전날",
        reminderKindOpenSoon: "예매 2시간·10분 전",
        reminderKindShowEve: "공연 전날",
        reminderKindShowDay: "공연 당일",
        reminderUpcoming: "앞으로 올 알림",
        reminderAllOff: "알림이 꺼져 있습니다.",
        reminderEmpty: "다가오는 알림이 없습니다.",
        reminderPermissionDenied: "휴대폰 알림이 허락되지 않았습니다. 휴대폰 설정에서 알림을 허용해 주세요.",
        reminderExactAlarmNote: "정해진 시각에 정확히 알리려면 휴대폰 설정에서 '알람 및 리마인더'를 허용해 주세요.",
        reminderExactAlarmOpen: "알람 및 리마인더 설정 열기",
        remindNewInfoTitle: "새 소식",
        remindNewInfo: "새 소식",
        remindChanged: "변경된 내용",
        remindKindEvent: "공연",
        remindKindGuide: "방청 안내",
        remindOpenEveTitle: "내일 {value} 시작",
        remindOpen2hTitle: "{value} 2시간 전",
        remindOpen10mTitle: "{value} 10분 전",
        remindShowEveTitle: "내일 공연",
        remindShowDayTitle: "오늘 공연",
        remindApply: "신청",
        remindBooking: "예매",
        remindPresale: "선예매",
        savedSchedule: "개인 일정",
        savedEmptySchedule: "등록한 개인 일정이 없습니다.",
        scheduleDateLabel: "날짜", scheduleTimeLabel: "시간 (선택)", scheduleTitleLabel: "일정 이름",
        scheduleTitlePlaceholder: "예: 티켓팅 준비",
        scheduleAdd: "일정 추가",
        scheduleAdded: "일정을 추가했습니다.",
        scheduleMissing: "날짜와 일정 이름을 입력하세요.",
        scheduleTimeUnknown: "시간 미지정",
        detailOverview: "공연 소개", detailBookingInfo: "예매 정보", detailPrices: "가격·좌석",
        detailDelivery: "티켓 수령·결제", detailRefunds: "취소·환불 규정", detailVenue: "장소·오시는 길", detailNotices: "관람 유의사항",
        detailAge: "관람 연령", detailHost: "주최·주관", detailContact: "문의",
        detailProvider: "예매처", detailGeneralSale: "일반 예매 시작", detailDeadline: "예매 마감", detailBookingHours: "예매 가능 시간",
        detailPresale: "선예매 일정", detailPresaleAuth: "EYEKONS 멤버십 사전 인증",
        detailPresaleMember: "EYEKONS 멤버십 선예매", detailPresaleArtist: "KATSEYE.world Artist 선예매",
        detailAddress: "주소", detailPhone: "전화", detailWebsite: "홈페이지", detailTraffic: "오시는 길", detailParking: "주차",
        runtimeLabel: "러닝타임: ", cast: "출연진", performanceTimes: "공연 시간",
        defaultStep1: "공식 예매처에서 관람할 날짜와 회차를 선택합니다.",
        defaultStep2: "회차별 캐스팅과 관람 연령·입장 조건을 확인합니다.",
        defaultStep3: "공식 예매처에서 예매 내역과 티켓 수령 방법을 확인합니다.",
        genericAdmissionNote: "회차별 캐스팅·잔여석·입장 준비물·티켓 수령 조건은 공식 예매처에서 확인하세요.",
        bookingLink: "예매", guideView: "안내 보기", officialSource: "공식 출처", sourceOpen: "공식 출처 새 탭으로 열기: {value}",
        eventSummary: "행사 요약", selectEvent: "행사를 선택하세요.", detailGuide: "행사 안내",
        performer: "출연자: ", workTitle: "작품명: ", artist: "가수: ",
        broadcastProgram: "방송 프로그램: ", hostProgram: "행사·프로그램: ",
        category: "분류: ", genre: "장르", fanField: "직업 분야",
        rating: "평점", reviews: "리뷰", views: "조회", reviewUnit: "개",
        audienceDate: "방청일: ", airDate: "방송일: ", dateTime: "일시: ",
        ageRating: "관람 등급: ", endDate: "종료일: ", openRun: "오픈런",
        openRunChecked: "오픈런 기준일: ", openRunBasis: "오픈런 근거: ",
        posterSource: "포스터 출처", profileSources: "직업 분야 확인 출처(공식 프로필):",
        steps: "해야 할 순서", timetable: "세부 일정", conditions: "관람 안내",
        footerNotice1: "보러갈래(EncoreBell)는 개인이 운영하는 비공식 공연·방청 정보 안내 사이트이며, 각 방송사·예매처·주최사와 관련이 없습니다.",
        footerNotice2: "일정과 신청 조건은 바뀔 수 있으니 반드시 공식 페이지에서 확인해 주세요.",
        footerNotice3: "포스터와 상표의 권리는 각 권리자에게 있습니다.",
        footerContact: "정보 수정·이미지 삭제 요청:",
        footerNoticeLabel: "이용 안내와 문의",
        memory: "개인 준비 메모",
        memoryWarning: "이 칸은 개인 준비 메모입니다. 표시해도 신청·당첨 처리되지 않으며, 새로고침하면 초기화됩니다.",
        sources: "공식 출처", recentEnded: "최근 종료",
        venueTitle: "공연장", venueLead: "실제 행사 자료의 공연장을 지역과 장소로 묶어 보여 줍니다.",
        venueSearchHint: "공연장명이나 지역으로 찾을 수 있습니다.",
        venueCount: "{value}곳", venueCountOne: "{value}곳", venueEventCount: "{value}건", venueEventCountOne: "{value}건", venueEvents: "이곳의 일정", backToVenues: "공연장 목록",
        noVenueEvents: "이 공연장에서 확인된 일정이 없습니다.", noVenues: "조건에 맞는 공연장이 없어요.",
        venueRegionUnknown: "지역 미확인", venueOpen: "일정 보기",
        venueDirectoryTitle: "지역별 공연장",
        pushTitle: "기기 알림",
        pushHelp: "알림을 받을 기기에서 등록하세요.",
        pushSubscribe: "알림 등록",
        pushUnsubscribe: "알림 해제",
        pushTest: "테스트 알림 보내기",
        pushRecheck: "다시 확인",
        pushPermissionNote: "등록할 때 알림 권한을 요청합니다.",
        pushIosNote: "아이폰(iOS/iPadOS 16.4 이상)은 홈 화면에 추가한 웹 앱에서만 알림을 받을 수 있습니다.",
        pushPreparing: "알림 준비 중",
        smsTitle: "문자 알림",
        smsHelp: "입력한 번호는 이 서비스의 문자 알림에만 사용합니다.",
        smsLabel: "휴대폰 번호",
        smsPlaceholder: "01012345678",
        smsHint: "010으로 시작하는 국내 번호를 입력하세요.",
        smsConsent: "문자 수신에 동의합니다.",
        smsSave: "전화번호 저장",
        smsRemove: "등록 해제",
        smsTest: "문자 시험 발송",
        smsNote2: "동의한 경우에만 번호를 저장합니다. 등록을 해제하면 번호와 동의 기록이 삭제됩니다.",
        updatesTitle: "업데이트",
        updateNoData: "업데이트 정보가 없습니다.",
        updateEventChecked: "마지막 확인  {value}",
        aboutTitle: "이 화면에 대한 안내",
        quickFiltersLabel: "상황별 바로가기",
        quickOpenSoon: "오픈 예정",
        quickClosingSoon: "마감 임박",
        conditionStatus: "상태",
        appliedConditions: "적용 조건",
        clearConditionLabel: "{value} 조건 해제",
        clearAllConditions: "모두 지우기",
        emptyQuickOpen: "지금 예매·신청을 앞둔 행사가 없습니다.",
        emptyQuickClosing: "곧 마감되는 행사가 없습니다.",
        refineLabel: "결과 내 재검색",
        refinePlaceholder: "결과 안에서 검색어 더하기",
        refineSubmit: "재검색",
        refineClear: "지우기",
        refineChipPrefix: "재검색",
        searchTermLabel: "검색어",
        searchClear: "검색 지우기",
        viewAllEvents: "전체 보기",
        trySearchExamples: "이런 검색어는 어떠세요?",
        emptySearchHelp: "다른 검색어나 조건으로 다시 찾아보세요.",
        plannerTitle: "내 공연 플래너",
        plannerUpcomingSchedule: "다가오는 개인 일정",
        plannerUpcomingEmpty: "다가오는 개인 일정이 없습니다.",
        plannerSavedDates: "찜한 공연의 오픈·마감 일정",
        plannerSavedDatesEmpty: "오픈·마감 일정이 확인된 찜한 공연이 없습니다.",
        plannerViewAll: "전체 목록 보기",
        calendarSaveAll: "찜한 공연 일정 모두 캘린더에 저장",
        calendarSaveAllLabel: "찜한 공연 일정 모두 저장: {value}건",
        calendarSaveAllNote: "내려받은 파일은 기기 캘린더 앱에서 가져와야 하며, 원본 일정이 바뀌어도 자동으로 바뀌지 않습니다.",
        calendarSaveAllDone: "찜한 공연 {value}건의 일정을 하나의 달력 파일로 내려받았습니다. 기기 캘린더 앱에서 열어 저장하세요.",
        detailQuickActions: "주요 동작",
        openOfficialBooking: "공식 예매처 열기",
        openOfficialGuide: "공식 안내 열기",
        detailEndLinks: "공식 예매·안내",
        // 2026-12-18 C묶음(상세 화면): 가격 요약·구역 이동 탭·공유·지도.
        priceLabel: "가격", priceSeeAll: "가격·좌석 보기",
        detailSectionNavLabel: "상세 구역 이동",
        detailSectionInfo: "공연 정보", detailSectionSchedule: "일정", detailSectionPrices: "가격·좌석",
        detailSectionAdmission: "관람 안내", detailSectionVenue: "공연장",
        shareAction: "공유",
        shareActionLabel: "공유하기",
        shareLinkCopied: "공연 주소를 복사했습니다.",
        shareLinkCopyFailed: "주소를 복사하지 못했습니다. 주소를 길게 눌러 복사하세요.",
        mapNaver: "네이버 지도 보기", mapKakao: "카카오맵 보기",
        copyAddress: "주소 복사", addressCopied: "주소를 복사했습니다.", addressCopyFailed: "주소를 복사하지 못했습니다.",
        settingsTitle: "화면 설정",
        fontSizeLabel: "글씨 크기",
        fontSizeNormal: "보통",
        fontSizeLarge: "크게",
        fontSizeXLarge: "아주 크게",
        motionReduce: "모션 줄이기",
        motionReduceNote: "여기서 켜면 이 앱의 움직임을 줄입니다. 위쪽 '다음 일정' 띠도 멈춥니다.",
        colorBlindNote: "상태는 색뿐 아니라 글자로도 함께 표시합니다.",
        officialCheckBooking: "가격·좌석·취소 마감·본인 확인은 공식 예매처 안내를 확인하세요.",
        officialCheckApplication: "신청 조건·준비물·취소 마감·본인 확인은 공식 안내를 확인하세요.",
        loadErrorTitle: "정보를 불러오지 못했습니다.",
        loadErrorHelp: "잠시 후 다시 시도해 주세요.",
        loadErrorPartial: "일부 정보를 표시하지 못했습니다. 다시 시도해 주세요.",
        retry: "다시 시도",
        loadingSlow: "잠시만 기다려 주세요. 창을 닫지 않아도 됩니다.",
        officialSourcesTitle: "공식 출처 보기",
        homeTopRatedTitle: "관람객 평점 높은 공연",
        homeTopRatedNote: "공식 예매처와 네이버 공연에서 관람객 평점과 리뷰가 확인된 공연을 평점 순서로 보여줍니다.",
        // 2026-12-18 E묶음: 관심 설정·관심 공연 줄·다녀온 공연 기록.
        interestRowTitle: "관심 공연",
        interestReasonRegion: "관심 지역",
        interestEmpty: "관심 조건에 맞는 공연이 아직 없습니다.",
        interestEdit: "관심 설정 바꾸기",
        interestSettingsTitle: "관심 설정",
        interestSettingsNote: "고른 관심 분류·지역은 이 기기에만 저장되며, 홈에서 관심 공연을 골라 보여 드립니다.",
        interestCategoryLabel: "관심 분류",
        interestRegionLabel: "관심 지역",
        interestClearAll: "모두 지우기",
        visitedAdd: "다녀왔어요",
        visitedViewEdit: "다녀온 기록 보기/고치기",
        visitedLead: "관람한 날짜와 별점, 한 줄 메모를 이 기기에만 남깁니다.",
        visitedFormLabel: "다녀온 공연 기록",
        visitedDateLabel: "관람한 날",
        visitedRatingLabel: "내 별점",
        visitedRatingStar: "{value}점",
        visitedNoteLabel: "한 줄 메모",
        visitedNotePlaceholder: "짧은 감상을 남겨 보세요",
        visitedSave: "기록 저장",
        visitedSaved: "이 기기에 기록했습니다.",
        visitedDateMissing: "관람한 날을 선택해 주세요.",
        visitedMyRating: "내 별점",
        visitedMyRatingShort: "내 별점",
        visitedRecordedOn: "{value} 기록",
        visitedEdit: "고치기",
        visitedEditLabel: "다녀온 기록 고치기: {value}",
        visitedDelete: "지우기",
        visitedDeleteConfirm: "이 다녀온 공연 기록을 지울까요?",
        savedVisited: "다녀온 공연",
        savedEmptyVisited: "다녀온 공연 기록이 없습니다.",
        pushNoticeTitle: "알림 받는 내용",
        pushNotice1: "내 목록에 찜한 공연과 방청 안내의 실제 내용이 바뀐 경우에만 알림을 보냅니다.",
        pushNotice2: "확인 시각이나 포스터만 바뀐 경우는 알림을 보내지 않습니다.",
        pushNotice3: "알림을 누르면 바뀐 공연의 안내 화면으로 이동합니다.",
        pushNotice4: "하루 한 번, 바뀐 내용을 모아서 보냅니다.",
        alertPickTitle: "찜했어요. 언제 알려 드릴까요?",
        alertPickClose: "닫기",
        alertPickOpenEve: "예매 시작 전날 · {value}",
        alertPickOpenSoonBoth: "예매 시작 2시간 전과 10분 전 · {value}",
        alertPickOpen2h: "예매 시작 2시간 전 · {value}",
        alertPickOpen10m: "예매 시작 10분 전 · {value}",
        alertPickNoOpenDate: "예매 시작 날짜는 아직 확인하지 못했어요. 확인되면 알림",
        alertPickShowEve: "공연 전날 · {value}",
        alertPickShowDay: "공연 당일 아침 · {value}",
        alertPickNewInfo: "찜한 행사의 정보가 바뀌면 알림 (모든 찜에 적용)",
        alertPickSave: "알림 받기",
        alertPickSaveOnly: "알림 없이 찜만",
        alertPickEdit: "알림 바꾸기",
        alertPickCount: "알림 {value}개",
        recruitGroupOpen: "지금 신청할 수 있어요 {value}건",
        recruitGroupCheck: "모집 확인이 필요해요 {value}건",
        recruitGroupCheckHint: "공식 화면에서 확인하세요",
        recruitGroupEnded: "모집이 끝났어요 {value}건",
        recruitOpenUntil: "신청 가능 · {value}까지",
        recruitSoonFrom: "곧 신청 시작 · {value}부터",
        recruitSoonTag: "곧 신청 시작",
        recruitEndedAt: "이번 모집 끝남 · {value} 마감",
        recruitEndedNoDate: "이번 모집 끝남",
        recruitProgramEnded: "방송 종료",
        recruitCheckStatus: "모집 확인 필요",
        recruitRecheck: "공식 화면에서 다시 확인하세요",
        recruitVerifiedOn: "{value}에 확인한 내용",
        guideApplyGo: "방청 신청하기",
        guideApplyViewPage: "신청 화면 보기",
        guideAttendanceGuide: "방청 안내 보기",
        aboutItems: [
          "모든 시각은 한국 시각으로 표시합니다.",
          "지난 행사는 종료일 다음날부터 목록에서 내려갑니다. 종료 당일은 표시합니다.",
          "종료일이 확인되지 않은 행사는 ‘미확인’을 선택했을 때만 표시합니다.",
          "평점·리뷰 수는 공식 예매처에서 확인된 값만 표시하며, 없으면 비워 둡니다.",
          "조회수는 이 기기에서 상세를 연 횟수로 집계됩니다.",
          "개인 준비 메모는 공식 접수·인증·당첨 결과와 다르며 새로고침하면 초기화됩니다.",
          "자동 신청·개인 당첨 확인·자동 결제는 제공하지 않습니다.",
          "홈 대표 화면의 그림은 이 앱을 위해 만든 일러스트이며 실제 행사 사진이 아닙니다."
        ],
        titleSuffix: " — EncoreBell", titleHome: "홈", titleSearch: "통합 검색",
        titleBrowse: "{value} 찾기", titlePush: "알림 설정", titleUpdates: "업데이트", titleAbout: "이용 안내", titleCollections: "주요 일정", titleSaved: "내 목록"
      }
    },
    en: {
      navHome: "Home",
      genres: {
        "콘서트": "Concerts", "연극": "Plays", "뮤지컬": "Musicals", "팬미팅": "Fan meetings",
        "음악방송": "Broadcast & audience", "페스티벌": "Music festivals", "클래식": "Classical & dance",
        "아동·가족": "Kids & family", "전시": "Exhibitions", "축제·레저": "Festivals & leisure",
        "공연장": "Venues", "기타 행사·방송": "Other events & shows"
      },
      regions: {
        "서울": "Seoul", "경기": "Gyeonggi", "인천": "Incheon", "부산": "Busan", "대구": "Daegu",
        "광주": "Gwangju", "대전": "Daejeon", "울산": "Ulsan", "세종": "Sejong", "강원": "Gangwon",
        "충북": "Chungbuk", "충남": "Chungnam", "전북": "Jeonbuk", "전남": "Jeonnam",
        "경북": "Gyeongbuk", "경남": "Gyeongnam", "제주": "Jeju", "해외": "Overseas",
        "unknown": "Region unconfirmed"
      },
      text: {
        settings: "Help & settings", navigation: "Main menu", alerts: "Notifications", updates: "Update status", guide: "Help",
        dark: "Dark", light: "Light", toDark: "Switch to dark mode", toLight: "Switch to light mode",
        language: "Select language",
        searchPlaceholder: "Event, artist, venue or date", searchSubmit: "Search", searchHelp: "Search all events",
        searchHelpText: "Search by event, work, performer, venue or date. Dates match the event start and end dates (e.g. 2026-12-05, 12/5, December 5).",
        heroEyebrow: "Today's events", homeHeading: "Events & audience guide",
        browseConcerts: "Browse concerts", browseVenues: "Find venues",
        heroPanelText: "Dates and guides confirmed on official booking, broadcaster and organiser notices.",
        homeLead1: "When the house lights dim, hearts light up",
        homeLead2: "We'll walk you to that seat",
        heroLead: {
          "콘서트": "Where one song grows wider than the night sky",
          "연극": "A stage where even a breath is a line",
          "뮤지컬": "Where unspoken feelings turn into song",
          "팬미팅": "The day you meet your star's eyes",
          "음악방송": "The laughter behind the screen, right beside you",
          "페스티벌": "A day when even the wind keeps the beat",
          "클래식": "Melodies flow, and movement becomes poetry",
          "아동·가족": "Big stories, hand in little hand",
          "전시": "A view that deepens the slower you walk",
          "축제·레저": "To where the season smiles brightest",
          "공연장": "At the door where tonight's story waits",
          "기타 행사·방송": "Joys too curious to name live here"
        },
        upcomingLabel: "Coming up", upcomingTitle: "Next events",
        homeSectionLabel: "Concerts, fan meetings, broadcasts & more", homeSectionTitle: "Upcoming events",
        allEvents: "All concerts", serviceLabel: "App guide", serviceTitle: "Service guide",
        servicePush: "Notifications", serviceUpdates: "Update status", serviceAbout: "Help",
        servicePushText: "Manage phone push registration, removal and status.",
        serviceUpdatesText: "Check recent updates and data status.",
        serviceAboutText: "Read how to use the app and what to keep in mind.",
        period: "Date range", allDates: "All dates", dateToday: "Today", weekend: "This weekend", month: "This month",
        region: "Region", allRegions: "All regions", statusLabel: "Event status",
        theater: "Theater", allTheaters: "All theaters", smallTheater: "Small theater",
        active: "Ongoing & upcoming", ongoing: "Ongoing", upcoming: "Upcoming", ended: "Recently ended",
        unknown: "Unconfirmed", allStatuses: "All",
        startUnknown: "Start date unconfirmed",
        sortLabel: "Sort", sortFeatured: "Recommended", sortSchedule: "By date", sortLatest: "Recently updated", sortRating: "Top rated",
        sortReviews: "Most reviewed", sortViews: "Most viewed",
        resetFilters: "Reset",
        listView: "All events", calendarView: "Calendar", viewMode: "Schedule view", listViewAria: "View as list",
        prevMonth: "Previous month", nextMonth: "Next month", calendarLabel: "Monthly event calendar",
        unknownDate: "Date unconfirmed", unknownPlace: "Venue unconfirmed", noDateEvents: "Events without a confirmed date",
        eventsCount: "{value} events", eventsCountOne: "{value} event", guidesCount: "{value} official guides",
        dayEvents: "{value} events", dayEventsOne: "{value} event", moreEvents: "+{value}",
        closePanel: "Close",
        emptyHome: "There are no events to show right now.", emptyUnknown: "No events have an unconfirmed date.",
        emptyFilter: "No events match your filters. Try another search or category.",
        emptyFanSign: "No fan signing events are confirmed. Check the full fan meeting list.",
        nextSchedule: "Next up", ongoingTag: "Ongoing",
        tickerPause: "Pause schedule flow", tickerResume: "Resume schedule flow",
        moreRemaining: "Show more ({value} left)",
        emptyExpired: "No current or upcoming events.",
        emptyCategory: "No events are registered in this category yet. Try another schedule below.",
        emptyGuideOnly: "No matching audience sessions.",
        resultCount: "{value} events",
        schedule: "Dates", venue: "Venue", application: "Application", admission: "Admission",
        bookingStart: "Tickets open",
        bookingStatus: "Booking / application status",
        bookingOpen: "Tickets available", applyOpen: "Applications open",
        bookingUpcoming: "Tickets open soon", bookingMoreUpcoming: "More tickets soon", applyUpcoming: "Applications open soon",
        bookingClosingSoon: "Closing soon", applyClosingSoon: "Closing soon",
        bookingToday: "Closes today", applyToday: "Closes today",
        bookingClosed: "Booking closed", applyClosed: "Applications closed",
        bookingCheck: "Check booking status", applyCheck: "Check application status",
        collections: "Key dates",
        collectionsTitle: "Ticket opens, deadlines & announcements",
        collectionsFilterLabel: "Date type",
        collectionsAll: "All dates", collectionsTodayOpen: "Opens today", collectionsWeekOpen: "Opens this week",
        collectionsTodayClose: "Closes today", collectionsAnnouncement: "Results announced",
        collectionKindOpen: "Opens", collectionKindClose: "Closes", collectionKindAnnouncement: "Announcement",
        collectionsUpcoming: "Upcoming", collectionsPast: "Past",
        collectionsEmptyAll: "No official dates to show.",
        collectionsEmptyTodayOpen: "No official opening dates today.",
        collectionsEmptyWeekOpen: "No official opening dates this week.",
        collectionsEmptyTodayClose: "No official closing dates today.",
        collectionsEmptyAnnouncement: "No confirmed announcement dates.",
        collectionsCount: "{value} items", collectionsCountOne: "{value} item",
        collectionsCtaDesc: "Ticket opens · deadlines · results",
        backToHome: "Back to home",
        openRun: "Open run",
        openRunNoEnd: "Open run (end date not set)",
        searchGuidesHeading: "Broadcast & audience guides: {value}",
        saved: "My list",
        savedTitle: "My list",
        savedNote: "Saved events and broadcast guides are stored on this device and are shared only for notifications on this device when you enable alerts. They are not bookings or applications.",
        updateAvailableTitle: "A new version is available",
        updateAvailableText: "Tap Update to download the new file and open the install screen.",
        updateLater: "Later",
        updateNow: "Update",
        updatePreparing: "Preparing the update.",
        updateDownloading: "Downloading {value}%",
        updatePermission: "Allow installs, then come back to the app.",
        updateInstaller: "Tap Install on the install screen.",
        updateError: "Could not download the update file. Please try again later.",
        savedFavorites: "Saved events", savedFavoriteGuides: "Saved broadcast guides", savedRecentEvents: "Recently viewed", savedRecentSearches: "Recent searches",
        savedEmptyFavorites: "No saved events.",
        savedEmptyFavoriteGuides: "No saved broadcast guides.",
        savedEmptyRecentEvents: "No recently viewed events.",
        savedEmptyRecentSearches: "No recent searches.",
        backupTitle: "Move saved items and records",
        backupPrivacyNote: "The file includes your notes, so please don't send it to anyone else.",
        backupExportLabel: "Export",
        backupSaveFile: "Save as file",
        backupCopyText: "Copy text",
        backupImportLabel: "Import",
        backupChooseFile: "Choose file",
        backupPasteLabel: "Paste text",
        backupPastePlaceholder: "Paste here",
        backupImportButton: "Import",
        backupCopyManualLabel: "Exported text",
        backupCountFavorites: "{value} saved",
        backupCountRecords: "{value} records",
        backupCountInterest: "{value} interest settings",
        backupCountVisitPlans: "{value} visit plans",
        backupImported: "Imported {value}.",
        backupNothingNew: "Everything is already here.",
        backupTooLarge: "The file is too large to import.",
        backupInvalidText: "Couldn't read the contents. Please check the file.",
        backupWrongFile: "This file wasn't exported from EncoreBell.",
        backupSaveFailed: "Couldn't save. Please check your device storage.",
        saveFailedNotice: "Couldn't save. It may disappear if you close this screen, so please check your storage space.",
        backupEmptyText: "There's no text to import.",
        backupReadFailed: "Couldn't read the file.",
        backupFileSaved: "Saved as a file.",
        backupFileFailed: "Couldn't save the file. Try copying the text instead.",
        backupCopied: "Copied the text.",
        backupCopyFailed: "Copy is blocked. Press and hold the text below to copy it yourself.",
        favoriteAdd: "☆ Save", favoriteAdded: "★ Saved",
        favoriteAddLabel: "Save: {value}", favoriteRemoveLabel: "Remove from saved: {value}",
        favoriteIconAdd: "Save", favoriteIconRemove: "Remove from saved",
        savedRemove: "Remove", savedRemoveLabel: "Remove: {value}",
        savedClearAll: "Clear all", savedClearLabel: "Clear all: {value}",
        savedSearchRunLabel: "Search again: {value}",
        savedGuideKind: "Broadcast guide",
        savedCount: "{value} items", savedCountOne: "{value} item",
        calendarSave: "Save to device calendar",
        calendarSaveLabel: "Save to device calendar: {value}",
        calendarDownloaded: "Calendar file downloaded. Open it in your calendar app to add it.",
        calendarNoDates: "No confirmed date is available to save to the calendar.",
        calendarFileDesc: "Personal schedule saved from EncoreBell. Check official sources for booking or applications.",
        calendarDoorsDesc: "Reminder 3 hours before doors open ({value}).",
        calendarShowTimeDesc: "Doors time is not confirmed, so this reminds you 4 hours before the show starts.",
        calendarShowTimeListDesc: "Show times are {value}. This uses the earliest time and reminds you 4 hours before the show starts.",
        calendarManualTimeDesc: "Reminder 4 hours before the show starts, based on the time you entered ({value}).",
        calendarTimeUnknownDesc: "Show time not confirmed. Reminder at 9:00 AM on the day.",
        calendarSkippedMultiDay: "{value} multi-day event(s) were not added.",
        calendarAddedApp: "Saved to your device calendar.",
        calendarOpenedApp: "Please finish saving in your calendar app.",
        calendarFailedApp: "Could not finish saving to the calendar. Please try again.",
        calendarNoReminder: "The event was added, but please set the reminder in your calendar.",
        calendarPermissionDenied: "Calendar access is not allowed, so nothing was saved. Please allow calendar access in settings.",
        reminderSectionTitle: "Reminders",
        reminderSectionNote: "Only saved events and saved audience guides are announced. Settings are stored on this device only.",
        reminderMaster: "Allow reminders",
        reminderKindNewInfo: "New updates",
        reminderKindOpenEve: "Day before booking opens",
        reminderKindOpenSoon: "2 hours / 10 minutes before booking",
        reminderKindShowEve: "Day before the show",
        reminderKindShowDay: "Show day",
        reminderUpcoming: "Upcoming reminders",
        reminderAllOff: "Reminders are off.",
        reminderEmpty: "No upcoming reminders.",
        reminderPermissionDenied: "Phone notifications were not allowed. Please allow them in your phone settings.",
        reminderExactAlarmNote: "To be notified at the exact time, please allow \"Alarms & reminders\" in your phone settings.",
        reminderExactAlarmOpen: "Open Alarms & reminders settings",
        remindNewInfoTitle: "New update",
        remindNewInfo: "New update",
        remindChanged: "Changed content",
        remindKindEvent: "event",
        remindKindGuide: "audience guide",
        remindOpenEveTitle: "{value} opens tomorrow",
        remindOpen2hTitle: "{value} in 2 hours",
        remindOpen10mTitle: "{value} in 10 minutes",
        remindShowEveTitle: "Show tomorrow",
        remindShowDayTitle: "Show today",
        remindApply: "Application",
        remindBooking: "Booking",
        remindPresale: "Presale",
        savedSchedule: "Personal schedule",
        savedEmptySchedule: "No personal schedule items.",
        scheduleDateLabel: "Date", scheduleTimeLabel: "Time (optional)", scheduleTitleLabel: "Title",
        scheduleTitlePlaceholder: "e.g. Ticket booking",
        scheduleAdd: "Add",
        scheduleAdded: "Added to your schedule.",
        scheduleMissing: "Enter a date and title.",
        scheduleTimeUnknown: "Time not set",
        detailOverview: "About this event", detailBookingInfo: "Booking details", detailPrices: "Prices & seats",
        detailDelivery: "Ticket delivery & payment", detailRefunds: "Cancellation & refunds", detailVenue: "Venue & directions", detailNotices: "Before you go",
        detailAge: "Age guidance", detailHost: "Organiser", detailContact: "Contact",
        detailProvider: "Booking site", detailGeneralSale: "General sale opened", detailDeadline: "Booking closes", detailBookingHours: "Booking hours",
        detailPresale: "Presale schedule", detailPresaleAuth: "EYEKONS membership verification",
        detailPresaleMember: "EYEKONS membership presale", detailPresaleArtist: "KATSEYE.world Artist presale",
        detailAddress: "Address", detailPhone: "Phone", detailWebsite: "Website", detailTraffic: "Directions", detailParking: "Parking",
        runtimeLabel: "Running time: ", cast: "Cast", performanceTimes: "Performance times",
        defaultStep1: "Choose a date and session at the official booking page.",
        defaultStep2: "Check the cast, age guidance and admission conditions for your session.",
        defaultStep3: "Check your booking and ticket collection details at the official booking page.",
        genericAdmissionNote: "Check the cast, remaining seats, what to bring and ticket collection conditions for each session at the official booking page.",
        bookingLink: "Tickets", guideView: "View guide", officialSource: "Official source", sourceOpen: "Open official source in a new tab: {value}",
        eventSummary: "Event summary", selectEvent: "Select an event.", detailGuide: "Event guide",
        performer: "Performer: ", workTitle: "Work: ", artist: "Artist: ",
        broadcastProgram: "Program: ", hostProgram: "Event / program: ",
        category: "Category: ", genre: "Genre", fanField: "Profession",
        rating: "Rating", reviews: "Reviews", views: "Views", reviewUnit: "",
        audienceDate: "Audience session: ", airDate: "Broadcast: ", dateTime: "Date & time: ",
        ageRating: "Age guidance: ", endDate: "Ends: ", openRun: "Open run",
        openRunChecked: "Open-run checked: ", openRunBasis: "Open-run basis: ",
        posterSource: "Poster source", profileSources: "Profession sources (official profiles):",
        steps: "What to do", timetable: "Schedule", conditions: "Admission",
        footerNotice1: "EncoreBell is an unofficial, individually run guide to shows and audience applications. It is not affiliated with any broadcaster, ticket seller or organizer.",
        footerNotice2: "Schedules and application terms may change, so please always check the official page.",
        footerNotice3: "Rights to posters and trademarks belong to their respective owners.",
        footerContact: "To request a correction or image removal:",
        footerNoticeLabel: "Notice and contact",
        memory: "Personal preparation notes",
        memoryWarning: "These are personal notes only. They do not submit an application or affect results, and they reset when you reload.",
        sources: "Official sources", recentEnded: "Recently ended",
        venueTitle: "Venues", venueLead: "Real events grouped by venue and region.",
        venueSearchHint: "Search by venue name or region.",
        venueCount: "{value} venues", venueCountOne: "{value} venue", venueEventCount: "{value} events", venueEventCountOne: "{value} event", venueEvents: "Events at this venue", backToVenues: "All venues",
        noVenueEvents: "No events are confirmed at this venue.", noVenues: "No venues match your filters.",
        venueRegionUnknown: "Region unconfirmed", venueOpen: "View events",
        venueDirectoryTitle: "Venues by region",
        pushTitle: "Push notifications",
        pushHelp: "Register on the device that will receive alerts.",
        pushSubscribe: "Enable alerts",
        pushUnsubscribe: "Disable alerts",
        pushTest: "Send test alert",
        pushRecheck: "Check again",
        pushPermissionNote: "Registration requires notification permission.",
        pushIosNote: "On iPhone (iOS/iPadOS 16.4+), notifications work only in a web app added to the Home Screen.",
        pushPreparing: "Preparing notifications",
        smsTitle: "SMS alerts",
        smsHelp: "Your number is used only for SMS alerts.",
        smsLabel: "Mobile number",
        smsPlaceholder: "01012345678",
        smsHint: "Enter a Korean mobile number starting with 010.",
        smsConsent: "I agree to receive SMS alerts.",
        smsSave: "Save phone number",
        smsRemove: "Remove registration",
        smsTest: "Send test SMS",
        smsNote2: "Your number is saved only with your consent. Unregistering deletes both your number and consent record.",
        updatesTitle: "Update status",
        updateNoData: "No update information.",
        updateEventChecked: "Event information checked: {value}",
        aboutTitle: "About this screen",
        quickFiltersLabel: "Quick filters",
        quickOpenSoon: "Opens soon",
        quickClosingSoon: "Closing soon",
        conditionStatus: "Status",
        appliedConditions: "Applied filters",
        clearConditionLabel: "Remove filter: {value}",
        clearAllConditions: "Clear all",
        emptyQuickOpen: "No events with an upcoming ticket or application opening.",
        emptyQuickClosing: "No events closing soon.",
        refineLabel: "Search within results",
        refinePlaceholder: "Add a keyword to narrow results",
        refineSubmit: "Search again",
        refineClear: "Clear",
        refineChipPrefix: "Within results",
        searchTermLabel: "Search term",
        searchClear: "Clear search",
        viewAllEvents: "View all",
        trySearchExamples: "Try searching for",
        emptySearchHelp: "Try another keyword or clear some filters.",
        plannerTitle: "My event planner",
        plannerUpcomingSchedule: "Upcoming personal schedule",
        plannerUpcomingEmpty: "No upcoming personal schedule.",
        plannerSavedDates: "Ticket dates for saved events",
        plannerSavedDatesEmpty: "No confirmed ticket dates for saved events.",
        plannerViewAll: "View full list",
        calendarSaveAll: "Save all saved events to calendar",
        calendarSaveAllLabel: "Save all saved events: {value}",
        calendarSaveAllNote: "Import the downloaded file in your device calendar app. It will not update automatically if the original schedule changes.",
        calendarSaveAllDone: "One calendar file with {value} saved events was downloaded. Open it in your calendar app to add it.",
        detailQuickActions: "Key actions",
        openOfficialBooking: "Open official booking",
        openOfficialGuide: "Open official guide",
        detailEndLinks: "Official booking & info",
        priceLabel: "Price", priceSeeAll: "View prices & seats",
        detailSectionNavLabel: "Jump to detail section",
        detailSectionInfo: "About", detailSectionSchedule: "Schedule", detailSectionPrices: "Prices & seats",
        detailSectionAdmission: "Before you go", detailSectionVenue: "Venue",
        shareAction: "Share",
        shareActionLabel: "Share this event",
        shareLinkCopied: "Event link copied.",
        shareLinkCopyFailed: "Couldn't copy the link. Long-press the address to copy it.",
        mapNaver: "View on Naver Map", mapKakao: "View on KakaoMap",
        copyAddress: "Copy address", addressCopied: "Address copied.", addressCopyFailed: "Couldn't copy the address.",
        settingsTitle: "Display settings",
        fontSizeLabel: "Text size",
        fontSizeNormal: "Normal",
        fontSizeLarge: "Large",
        fontSizeXLarge: "Extra large",
        motionReduce: "Reduce motion",
        motionReduceNote: "Turning this on reduces motion in this app, including the 'Next dates' strip at the top.",
        colorBlindNote: "Statuses are shown with text as well as color.",
        officialCheckBooking: "Check prices, seats, cancellation deadlines and ID requirements on the official booking page.",
        officialCheckApplication: "Check application conditions, what to bring, deadlines and ID requirements in the official notice.",
        loadErrorTitle: "Couldn't load the information.",
        loadErrorHelp: "Please try again in a moment.",
        loadErrorPartial: "Some information couldn't be shown. Please try again.",
        retry: "Try again",
        loadingSlow: "Just a moment, please. You can keep this window open.",
        officialSourcesTitle: "View official sources",
        homeTopRatedTitle: "Top-rated by audiences",
        homeTopRatedNote: "Shows with audience ratings and reviews confirmed on official booking sites and Naver, listed by rating.",
        interestRowTitle: "Shows you follow",
        interestReasonRegion: "Regions you follow",
        interestEmpty: "No shows match your interests yet.",
        interestEdit: "Change interests",
        interestSettingsTitle: "Interests",
        interestSettingsNote: "Your chosen categories and regions are saved on this device only, and used to pick the shows you follow on the home screen.",
        interestCategoryLabel: "Categories",
        interestRegionLabel: "Regions",
        interestClearAll: "Clear all",
        visitedAdd: "I went",
        visitedViewEdit: "View / edit visit record",
        visitedLead: "Save the date you attended, your rating and a one-line note on this device only.",
        visitedFormLabel: "Visit record",
        visitedDateLabel: "Date attended",
        visitedRatingLabel: "My rating",
        visitedRatingStar: "{value} stars",
        visitedNoteLabel: "One-line note",
        visitedNotePlaceholder: "Jot down a short impression",
        visitedSave: "Save record",
        visitedSaved: "Saved on this device.",
        visitedDateMissing: "Please choose the date you attended.",
        visitedMyRating: "My rating",
        visitedMyRatingShort: "My rating",
        visitedRecordedOn: "Recorded {value}",
        visitedEdit: "Edit",
        visitedEditLabel: "Edit visit record: {value}",
        visitedDelete: "Delete",
        visitedDeleteConfirm: "Delete this visit record?",
        savedVisited: "Shows I've seen",
        savedEmptyVisited: "No visit records yet.",
        pushNoticeTitle: "What you'll be notified about",
        pushNotice1: "Alerts are sent only when the content of a saved event or broadcast guide actually changes.",
        pushNotice2: "Changes to the checked time or poster alone do not send an alert.",
        pushNotice3: "Tap an alert to go to the changed event's guide.",
        pushNotice4: "Changed items are grouped into one alert per day.",
        alertPickTitle: "Saved. When should I remind you?",
        alertPickClose: "Close",
        alertPickOpenEve: "Day before booking opens · {value}",
        alertPickOpenSoonBoth: "2 hours and 10 minutes before booking opens · {value}",
        alertPickOpen2h: "2 hours before booking opens · {value}",
        alertPickOpen10m: "10 minutes before booking opens · {value}",
        alertPickNoOpenDate: "Booking start date hasn't been confirmed yet. I'll remind you when it is",
        alertPickShowEve: "Day before the show · {value}",
        alertPickShowDay: "Morning of the show · {value}",
        alertPickNewInfo: "Notify me when saved event information changes (applies to all saved items)",
        alertPickSave: "Get reminders",
        alertPickSaveOnly: "Save without reminders",
        alertPickEdit: "Change reminders",
        alertPickCount: "{value} reminders",
        recruitGroupOpen: "Open for applications · {value}",
        recruitGroupCheck: "Check recruitment status · {value}",
        recruitGroupCheckHint: "Please check the official page",
        recruitGroupEnded: "Recruitment ended · {value}",
        recruitOpenUntil: "Open · until {value}",
        recruitSoonFrom: "Starting soon · from {value}",
        recruitSoonTag: "Starting soon",
        recruitEndedAt: "This round ended · closed {value}",
        recruitEndedNoDate: "This round ended",
        recruitProgramEnded: "Broadcast ended",
        recruitCheckStatus: "Check recruitment status",
        recruitRecheck: "Please check the official page again",
        recruitVerifiedOn: "Checked {value}",
        guideApplyGo: "Apply to attend",
        guideApplyViewPage: "View application page",
        guideAttendanceGuide: "Attendance guide",
        aboutItems: [
          "All times are shown in Korea Standard Time.",
          "Past events leave the list the day after they end; the end date itself is included.",
          "Events without a confirmed end date appear only when you choose Unconfirmed.",
          "Ratings and review counts come only from official booking pages; blanks mean they were not confirmed.",
          "View counts are recorded only on this device when you open a detail.",
          "Personal notes are separate from official applications and results, and reset when you reload.",
          "The app does not apply automatically, check personal results or make payments.",
          "The home illustration is made for this app and is not an actual event photo."
        ],
        titleSuffix: " — EncoreBell", titleHome: "Home", titleSearch: "Search all",
        titleBrowse: "{value}", titlePush: "Notifications", titleUpdates: "Update status", titleAbout: "Help", titleCollections: "Key dates", titleSaved: "My list"
      }
    },
    ja: {
      navHome: "ホーム",
      genres: {
        "콘서트": "コンサート", "연극": "演劇", "뮤지컬": "ミュージカル", "팬미팅": "ファンミーティング",
        "음악방송": "放送・観覧", "페스티벌": "音楽フェス", "클래식": "クラシック・舞踊",
        "아동·가족": "子ども・家族", "전시": "展覧会", "축제·레저": "祭り・レジャー",
        "공연장": "会場", "기타 행사·방송": "その他のイベント・番組"
      },
      regions: {
        "서울": "ソウル", "경기": "京畿", "인천": "仁川", "부산": "釜山", "대구": "大邱",
        "광주": "光州", "대전": "大田", "울산": "蔚山", "세종": "世宗", "강원": "江原",
        "충북": "忠北", "충남": "忠南", "전북": "全北", "전남": "全南", "경북": "慶北",
        "경남": "慶南", "제주": "済州", "해외": "海外", "unknown": "地域未確認"
      },
      text: {
        settings: "ご案内・設定", navigation: "メインメニュー", alerts: "通知設定", updates: "更新状況", guide: "ご利用ガイド",
        dark: "ダーク", light: "ライト", toDark: "ダークモードに切り替え", toLight: "ライトモードに切り替え",
        language: "言語を選択",
        searchPlaceholder: "公演・出演者・会場・日付", searchSubmit: "検索", searchHelp: "総合検索",
        searchHelpText: "公演名・作品名・出演者・会場・日付で検索できます。日付は公演の開始日と終了日で検索します（例：2026-12-05、12/5、12月5日）。",
        heroEyebrow: "今日の公演と観覧", homeHeading: "公演・イベント日程と観覧案内",
        browseConcerts: "コンサートを見る", browseVenues: "会場を探す",
        heroPanelText: "公式予約サイト・放送局・主催者の案内で確認した日程と情報です。",
        homeLead1: "客席の灯りが消えると、心に灯がともる",
        homeLead2: "ときめくその席まで、ご一緒します",
        heroLead: {
          "콘서트": "一曲が夜空より広がる時間",
          "연극": "息づかいさえ台詞になる舞台",
          "뮤지컬": "言葉にできない想いが歌になる場所",
          "팬미팅": "遠くで輝く星と目が合う日",
          "음악방송": "画面の向こうの笑顔を、すぐそばで",
          "페스티벌": "風もリズムを刻む一日",
          "클래식": "旋律は流れ、しぐさは詩になる",
          "아동·가족": "小さな手をつないで出かける大きな物語",
          "전시": "ゆっくり歩くほど深まる風景",
          "축제·레저": "季節がいちばん明るく笑う場所へ",
          "공연장": "今日の物語が待つ扉の前",
          "기타 행사·방송": "名づけにくい楽しさも、ここに"
        },
        upcomingLabel: "今後の予定", upcomingTitle: "次に見るイベント",
        homeSectionLabel: "公演・ファンミーティング・放送・観覧など", homeSectionTitle: "今後のイベント",
        allEvents: "公演一覧", serviceLabel: "アプリ案内", serviceTitle: "サービス案内",
        servicePush: "通知設定", serviceUpdates: "更新状況", serviceAbout: "ご利用ガイド",
        servicePushText: "スマートフォンのプッシュ通知の登録・解除・状態を管理します。",
        serviceUpdatesText: "最近の更新と資料の状態を確認します。",
        serviceAboutText: "使い方と注意事項をご案内します。",
        period: "期間", allDates: "すべての日程", dateToday: "今日", weekend: "今週末", month: "今月",
        region: "地域", allRegions: "すべての地域", statusLabel: "開催状況",
        theater: "劇場", allTheaters: "すべての劇場", smallTheater: "小劇場",
        active: "開催中・予定", ongoing: "開催中", upcoming: "開催予定", ended: "最近終了",
        unknown: "未確認", allStatuses: "すべて",
        startUnknown: "開始日未確認",
        sortLabel: "並び順", sortFeatured: "おすすめ順", sortSchedule: "日程順", sortLatest: "更新順", sortRating: "評価順",
        sortReviews: "レビュー数順", sortViews: "閲覧数順",
        resetFilters: "リセット",
        listView: "一覧", calendarView: "カレンダー", viewMode: "日程の表示方法", listViewAria: "一覧で見る",
        prevMonth: "前の月", nextMonth: "次の月", calendarLabel: "月間イベントカレンダー",
        unknownDate: "日程未確認", unknownPlace: "会場未確認", noDateEvents: "日付が確認されていないイベント",
        eventsCount: "{value}件", eventsCountOne: "{value}件", guidesCount: "公式案内 {value}件",
        dayEvents: "{value}件", dayEventsOne: "{value}件", moreEvents: "+{value}件",
        closePanel: "閉じる",
        emptyHome: "現在表示できるイベントはありません。", emptyUnknown: "日付未確認のイベントはありません。",
        emptyFilter: "条件に合うイベントがありません。検索語や分類を変えてください。",
        emptyFanSign: "確認されたファンサイン会はありません。ファンミーティング一覧をご確認ください。",
        nextSchedule: "次の予定", ongoingTag: "開催中",
        tickerPause: "予定の流れを止める", tickerResume: "予定の流れを再開",
        moreRemaining: "もっと見る（残り{value}件）",
        emptyExpired: "開催中・開催予定のイベントはありません。",
        emptyCategory: "この分類にはまだ登録されたイベントがありません。下から別の日程を探してみてください。",
        emptyGuideOnly: "該当する観覧回はありません。",
        resultCount: "{value}件",
        schedule: "日程", venue: "会場", application: "申込", admission: "観覧",
        bookingStart: "チケット販売開始",
        bookingStatus: "予約・申込状況",
        bookingOpen: "チケット販売中", applyOpen: "申込可能",
        bookingUpcoming: "チケット販売予定", bookingMoreUpcoming: "追加販売予定", applyUpcoming: "申込予定",
        bookingClosingSoon: "まもなく締切", applyClosingSoon: "まもなく締切",
        bookingToday: "本日締切", applyToday: "本日締切",
        bookingClosed: "チケット販売終了", applyClosed: "申込終了",
        bookingCheck: "チケット状況を確認", applyCheck: "申込状況を確認",
        collections: "日程まとめ",
        collectionsTitle: "販売開始・締切・当選発表",
        collectionsFilterLabel: "日程の種類",
        collectionsAll: "すべての日程", collectionsTodayOpen: "本日販売開始", collectionsWeekOpen: "今週販売開始",
        collectionsTodayClose: "本日締切", collectionsAnnouncement: "当選発表",
        collectionKindOpen: "販売開始", collectionKindClose: "締切", collectionKindAnnouncement: "当選発表",
        collectionsUpcoming: "今後の日程", collectionsPast: "過去の日程",
        collectionsEmptyAll: "表示できる公式日程はありません。",
        collectionsEmptyTodayOpen: "本日の公式販売開始日程はありません。",
        collectionsEmptyWeekOpen: "今週の公式販売開始日程はありません。",
        collectionsEmptyTodayClose: "本日の公式締切日程はありません。",
        collectionsEmptyAnnouncement: "確認された当選発表日程はありません。",
        collectionsCount: "{value}件", collectionsCountOne: "{value}件",
        collectionsCtaDesc: "販売開始・申込締切・当選発表",
        backToHome: "ホームへ",
        openRun: "オープンラン",
        openRunNoEnd: "オープンラン（終了日未定）",
        searchGuidesHeading: "放送・観覧案内 {value}件",
        saved: "マイリスト",
        savedTitle: "マイリスト",
        savedNote: "お気に入りのイベントと観覧案内はこの端末に保存され、通知を登録するとこの端末への通知送信にのみ使用されます。公式の予約・申込とは関係ありません。",
        updateAvailableTitle: "新しいバージョンがあります",
        updateAvailableText: "更新を押すと新しいファイルをダウンロードしてインストール画面を開きます。",
        updateLater: "あとで",
        updateNow: "更新",
        updatePreparing: "更新の準備をしています。",
        updateDownloading: "ダウンロード中 {value}%",
        updatePermission: "インストールを許可してからアプリに戻ってください。",
        updateInstaller: "インストール画面で「インストール」を押してください。",
        updateError: "更新ファイルをダウンロードできませんでした。しばらくしてからもう一度お試しください。",
        savedFavorites: "お気に入り", savedFavoriteGuides: "お気に入りの観覧案内", savedRecentEvents: "最近見たイベント", savedRecentSearches: "最近の検索",
        savedEmptyFavorites: "お気に入りはありません。",
        savedEmptyFavoriteGuides: "お気に入りの観覧案内はありません。",
        savedEmptyRecentEvents: "最近見たイベントはありません。",
        savedEmptyRecentSearches: "最近の検索はありません。",
        backupTitle: "お気に入りと記録を移す",
        backupPrivacyNote: "ファイルにはメモも入っているので、他の人に送らないでください。",
        backupExportLabel: "書き出し",
        backupSaveFile: "ファイルに保存",
        backupCopyText: "文字をコピー",
        backupImportLabel: "読み込み",
        backupChooseFile: "ファイルを選ぶ",
        backupPasteLabel: "文字を貼り付け",
        backupPastePlaceholder: "ここに貼り付けてください",
        backupImportButton: "読み込む",
        backupCopyManualLabel: "書き出した文字",
        backupCountFavorites: "お気に入り{value}件",
        backupCountRecords: "記録{value}件",
        backupCountInterest: "関心設定{value}件",
        backupCountVisitPlans: "観覧日計画{value}件",
        backupImported: "{value}を読み込みました",
        backupNothingNew: "すでにすべてあります",
        backupTooLarge: "ファイルが大きすぎて読み込めません。",
        backupInvalidText: "内容を読めませんでした。ファイルが壊れていないか確認してください。",
        backupWrongFile: "EncoreBellから書き出したファイルではありません。",
        backupSaveFailed: "保存できませんでした。端末の空き容量を確認してください。",
        saveFailedNotice: "保存できませんでした。画面を閉じると消える場合がありますので、空き容量を確認してください。",
        backupEmptyText: "貼り付けた文字がありません。",
        backupReadFailed: "ファイルを読めませんでした。",
        backupFileSaved: "ファイルに保存しました。",
        backupFileFailed: "ファイルに保存できませんでした。文字コピーをお試しください。",
        backupCopied: "文字をコピーしました。",
        backupCopyFailed: "コピーできません。下の文字を長押ししてコピーしてください。",
        favoriteAdd: "☆ お気に入り", favoriteAdded: "★ お気に入り済み",
        favoriteAddLabel: "お気に入りに追加：{value}", favoriteRemoveLabel: "お気に入りから削除：{value}",
        favoriteIconAdd: "お気に入りに追加", favoriteIconRemove: "お気に入りから削除",
        savedRemove: "削除", savedRemoveLabel: "削除：{value}",
        savedClearAll: "すべて削除", savedClearLabel: "すべて削除：{value}",
        savedSearchRunLabel: "再検索：{value}",
        savedGuideKind: "観覧案内",
        savedCount: "{value}件", savedCountOne: "{value}件",
        calendarSave: "端末のカレンダーに保存",
        calendarSaveLabel: "端末のカレンダーに保存：{value}",
        calendarDownloaded: "カレンダーファイルをダウンロードしました。カレンダーアプリで開いて保存してください。",
        calendarNoDates: "カレンダーに保存できる確認済みの日付がありません。",
        calendarFileDesc: "EncoreBellから保存した個人予定です。公式の予約・申込は公式ソースで確認してください。",
        calendarDoorsDesc: "入場時刻{value}を基準に、入場3時間前にお知らせします。",
        calendarShowTimeDesc: "入場時刻が確認できないため、公演開始4時間前にお知らせします。",
        calendarShowTimeListDesc: "公演時刻は {value} です。最も早い時刻を基準に公演開始4時間前にお知らせします。",
        calendarManualTimeDesc: "手入力した時刻 {value} を基準に、公演開始4時間前にお知らせします。",
        calendarTimeUnknownDesc: "時刻未確認。当日午前9時にお知らせします。",
        calendarSkippedMultiDay: "複数日公演{value}件は追加しませんでした。",
        calendarAddedApp: "端末のカレンダーに保存しました。",
        calendarOpenedApp: "カレンダーアプリで保存を完了してください。",
        calendarFailedApp: "カレンダーへの保存を完了できませんでした。もう一度お試しください。",
        calendarNoReminder: "予定は追加しましたが、通知はカレンダーで直接設定してください。",
        calendarPermissionDenied: "カレンダーの権限がないため保存できませんでした。設定でカレンダーへのアクセスを許可してください。",
        reminderSectionTitle: "通知",
        reminderSectionNote: "お気に入りの公演と観覧案内のみお知らせします。設定はこの端末にのみ保存されます。",
        reminderMaster: "通知を受け取る",
        reminderKindNewInfo: "新着情報",
        reminderKindOpenEve: "予約開始前日",
        reminderKindOpenSoon: "予約2時間・10分前",
        reminderKindShowEve: "公演前日",
        reminderKindShowDay: "公演当日",
        reminderUpcoming: "今後の通知",
        reminderAllOff: "通知はオフです。",
        reminderEmpty: "今後の通知はありません。",
        reminderPermissionDenied: "スマートフォンの通知が許可されていません。端末の設定で通知を許可してください。",
        reminderExactAlarmNote: "指定した時刻に正確にお知らせするには、端末の設定で「アラームとリマインダー」を許可してください。",
        reminderExactAlarmOpen: "「アラームとリマインダー」設定を開く",
        remindNewInfoTitle: "新着情報",
        remindNewInfo: "新着情報",
        remindChanged: "変更内容",
        remindKindEvent: "公演",
        remindKindGuide: "観覧案内",
        remindOpenEveTitle: "明日{value}開始",
        remindOpen2hTitle: "{value} 2時間前",
        remindOpen10mTitle: "{value} 10分前",
        remindShowEveTitle: "明日の公演",
        remindShowDayTitle: "今日の公演",
        remindApply: "申込",
        remindBooking: "予約",
        remindPresale: "先行予約",
        savedSchedule: "個人予定",
        savedEmptySchedule: "登録した個人予定はありません。",
        scheduleDateLabel: "日付", scheduleTimeLabel: "時刻（任意）", scheduleTitleLabel: "予定名",
        scheduleTitlePlaceholder: "例：チケット予約の準備",
        scheduleAdd: "予定を追加",
        scheduleAdded: "予定を追加しました。",
        scheduleMissing: "日付と予定名を入力してください。",
        scheduleTimeUnknown: "時刻未指定",
        detailOverview: "公演紹介", detailBookingInfo: "予約情報", detailPrices: "料金・座席",
        detailDelivery: "チケット受取・決済", detailRefunds: "キャンセル・払い戻し", detailVenue: "会場・アクセス", detailNotices: "観覧時の注意",
        detailAge: "観覧年齢", detailHost: "主催・主管", detailContact: "お問い合わせ",
        detailProvider: "予約サイト", detailGeneralSale: "一般販売開始", detailDeadline: "予約締切", detailBookingHours: "予約可能時間",
        detailPresale: "先行販売スケジュール", detailPresaleAuth: "EYEKONS メンバーシップ事前認証",
        detailPresaleMember: "EYEKONS メンバーシップ先行販売", detailPresaleArtist: "KATSEYE.world Artist 先行販売",
        detailAddress: "住所", detailPhone: "電話", detailWebsite: "ホームページ", detailTraffic: "アクセス", detailParking: "駐車場",
        runtimeLabel: "上演時間：", cast: "出演", performanceTimes: "公演時間",
        defaultStep1: "公式予約サイトで観覧する日付と回を選びます。",
        defaultStep2: "回ごとの出演者と観覧年齢・入場条件を確認します。",
        defaultStep3: "公式予約サイトで予約内容とチケット受取方法を確認します。",
        genericAdmissionNote: "回ごとの出演者・残席・入場時の持ち物・チケット受取条件は公式予約サイトで確認してください。",
        bookingLink: "チケット", guideView: "案内を見る", officialSource: "公式ソース", sourceOpen: "公式ソースを新しいタブで開く：{value}",
        eventSummary: "イベント概要", selectEvent: "イベントを選択してください。", detailGuide: "イベント案内",
        performer: "出演者：", workTitle: "作品名：", artist: "アーティスト：",
        broadcastProgram: "番組：", hostProgram: "イベント・番組：",
        category: "分類：", genre: "ジャンル", fanField: "職業分野",
        rating: "評価", reviews: "レビュー", views: "閲覧", reviewUnit: "件",
        audienceDate: "観覧日：", airDate: "放送日：", dateTime: "日時：",
        ageRating: "観覧年齢：", endDate: "終了日：", openRun: "ロングラン",
        openRunChecked: "オープンラン基準日：", openRunBasis: "オープンラン根拠：",
        posterSource: "ポスター出典", profileSources: "職業分野の確認出典（公式プロフィール）：",
        steps: "やること", timetable: "詳細日程", conditions: "観覧案内",
        footerNotice1: "EncoreBell は個人が運営する非公式の公演・観覧情報案内サイトで、各放送局・チケット販売元・主催者とは関係ありません。",
        footerNotice2: "日程や申込条件は変わることがあるため、必ず公式ページでご確認ください。",
        footerNotice3: "ポスターと商標の権利は各権利者に帰属します。",
        footerContact: "情報の修正・画像の削除のご依頼:",
        footerNoticeLabel: "ご利用案内とお問い合わせ",
        memory: "個人の準備メモ",
        memoryWarning: "この欄は個人の準備メモです。チェックしても申込・当選処理はされず、再読み込みすると初期化されます。",
        sources: "公式ソース", recentEnded: "最近終了",
        venueTitle: "会場", venueLead: "実際のイベント資料の会場を地域と場所でまとめて表示します。",
        venueSearchHint: "会場名や地域で検索できます。",
        venueCount: "{value}か所", venueCountOne: "{value}か所", venueEventCount: "{value}件", venueEventCountOne: "{value}件", venueEvents: "この会場の日程", backToVenues: "会場一覧",
        noVenueEvents: "この会場で確認された日程はありません。", noVenues: "条件に合う会場がありません。",
        venueRegionUnknown: "地域未確認", venueOpen: "日程を見る",
        venueDirectoryTitle: "地域別会場",
        pushTitle: "プッシュ通知",
        pushHelp: "通知を受け取る端末で登録してください。",
        pushSubscribe: "通知を登録",
        pushUnsubscribe: "通知を解除",
        pushTest: "テスト通知を送信",
        pushRecheck: "再確認",
        pushPermissionNote: "登録時に通知の許可を求めます。",
        pushIosNote: "iPhone（iOS/iPadOS 16.4以上）は、ホーム画面に追加したWebアプリでのみ通知を受け取れます。",
        pushPreparing: "通知の準備中",
        smsTitle: "SMS通知",
        smsHelp: "電話番号はSMS通知にのみ使用します。",
        smsLabel: "携帯電話番号",
        smsPlaceholder: "01012345678",
        smsHint: "010で始まる韓国の携帯電話番号を入力してください。",
        smsConsent: "SMSの受信に同意します。",
        smsSave: "電話番号を保存",
        smsRemove: "登録を解除",
        smsTest: "テストSMSを送信",
        smsNote2: "同意した場合のみ番号を保存します。解除すると番号と同意記録を削除します。",
        updatesTitle: "更新状況",
        updateNoData: "更新情報がありません。",
        updateEventChecked: "イベント情報の確認: {value}",
        aboutTitle: "この画面について",
        quickFiltersLabel: "シーン別ショートカット",
        quickOpenSoon: "受付開始予定",
        quickClosingSoon: "締切間近",
        conditionStatus: "状態",
        appliedConditions: "適用中の条件",
        clearConditionLabel: "{value} の条件を解除",
        clearAllConditions: "すべて解除",
        emptyQuickOpen: "まもなく予約・申込が始まるイベントはありません。",
        emptyQuickClosing: "まもなく締め切られるイベントはありません。",
        refineLabel: "結果内で再検索",
        refinePlaceholder: "結果を絞り込む語句を追加",
        refineSubmit: "再検索",
        refineClear: "クリア",
        refineChipPrefix: "再検索",
        searchTermLabel: "検索語",
        searchClear: "検索をクリア",
        viewAllEvents: "すべて見る",
        trySearchExamples: "こちらの検索語はいかがですか",
        emptySearchHelp: "別の検索語や条件でもう一度お試しください。",
        plannerTitle: "マイ公演プランナー",
        plannerUpcomingSchedule: "今後の個人予定",
        plannerUpcomingEmpty: "今後の個人予定はありません。",
        plannerSavedDates: "お気に入り公演の受付・締切",
        plannerSavedDatesEmpty: "受付・締切が確認されたお気に入り公演はありません。",
        plannerViewAll: "一覧を見る",
        calendarSaveAll: "お気に入り公演をまとめてカレンダーに保存",
        calendarSaveAllLabel: "お気に入り公演をまとめて保存：{value}件",
        calendarSaveAllNote: "ダウンロードしたファイルは端末のカレンダーアプリで読み込んでください。元の日程が変わっても自動では更新されません。",
        calendarSaveAllDone: "お気に入り公演{value}件を1つのカレンダーファイルとして保存しました。カレンダーアプリで開いて追加してください。",
        detailQuickActions: "主な操作",
        openOfficialBooking: "公式予約サイトを開く",
        openOfficialGuide: "公式案内を開く",
        detailEndLinks: "公式予約・案内",
        priceLabel: "料金", priceSeeAll: "料金・座席を見る",
        detailSectionNavLabel: "詳細セクションへ移動",
        detailSectionInfo: "公演情報", detailSectionSchedule: "日程", detailSectionPrices: "料金・座席",
        detailSectionAdmission: "観覧案内", detailSectionVenue: "会場",
        shareAction: "共有",
        shareActionLabel: "この公演を共有",
        shareLinkCopied: "公演のリンクをコピーしました。",
        shareLinkCopyFailed: "リンクをコピーできませんでした。アドレスを長押ししてコピーしてください。",
        mapNaver: "Naver地図で見る", mapKakao: "Kakaoマップで見る",
        copyAddress: "住所をコピー", addressCopied: "住所をコピーしました。", addressCopyFailed: "住所をコピーできませんでした。",
        settingsTitle: "画面設定",
        fontSizeLabel: "文字サイズ",
        fontSizeNormal: "標準",
        fontSizeLarge: "大きめ",
        fontSizeXLarge: "特大",
        motionReduce: "動きを減らす",
        motionReduceNote: "ここでオンにすると、このアプリの動きを減らします。上部の「次の日程」の帯も止まります。",
        colorBlindNote: "状態は色だけでなく文字でも表示します。",
        officialCheckBooking: "価格・座席・キャンセル期限・本人確認は公式予約サイトの案内で確認してください。",
        officialCheckApplication: "申込条件・持ち物・締切・本人確認は公式案内で確認してください。",
        loadErrorTitle: "情報を読み込めませんでした。",
        loadErrorHelp: "しばらくしてからもう一度お試しください。",
        loadErrorPartial: "一部の情報を表示できませんでした。もう一度お試しください。",
        retry: "再試行",
        loadingSlow: "しばらくお待ちください。この画面は閉じなくて大丈夫です。",
        officialSourcesTitle: "公式出典を見る",
        homeTopRatedTitle: "観覧者の評価が高い公演",
        homeTopRatedNote: "公式チケットサイトとNAVER公演で観覧者の評価とレビューが確認された公演を評価順に表示します。",
        interestRowTitle: "気になる公演",
        interestReasonRegion: "関心のある地域",
        interestEmpty: "関心条件に合う公演はまだありません。",
        interestEdit: "関心設定を変更",
        interestSettingsTitle: "関心設定",
        interestSettingsNote: "選んだ関心カテゴリ・地域はこの端末にのみ保存され、ホームで気になる公演を選んで表示します。",
        interestCategoryLabel: "関心カテゴリ",
        interestRegionLabel: "関心のある地域",
        interestClearAll: "すべて消去",
        visitedAdd: "行ってきました",
        visitedViewEdit: "観覧記録を見る・編集",
        visitedLead: "観覧した日付・評価・一行メモをこの端末にのみ残します。",
        visitedFormLabel: "観覧記録",
        visitedDateLabel: "観覧した日",
        visitedRatingLabel: "自分の評価",
        visitedRatingStar: "{value}点",
        visitedNoteLabel: "一行メモ",
        visitedNotePlaceholder: "短い感想を残しましょう",
        visitedSave: "記録を保存",
        visitedSaved: "この端末に記録しました。",
        visitedDateMissing: "観覧した日を選んでください。",
        visitedMyRating: "自分の評価",
        visitedMyRatingShort: "自分の評価",
        visitedRecordedOn: "{value} 記録",
        visitedEdit: "編集",
        visitedEditLabel: "観覧記録を編集: {value}",
        visitedDelete: "削除",
        visitedDeleteConfirm: "この観覧記録を削除しますか?",
        savedVisited: "観覧した公演",
        savedEmptyVisited: "観覧記録がありません。",
        pushNoticeTitle: "通知の内容",
        pushNotice1: "マイリストのお気に入り公演・観覧案内の内容が実際に変わった場合だけ通知します。",
        pushNotice2: "確認時刻やポスターだけが変わった場合は通知しません。",
        pushNotice3: "通知を押すと、変更された公演の案内画面に移動します。",
        pushNotice4: "変更内容は1日1回にまとめて送ります。",
        alertPickTitle: "お気に入りに保存しました。いつお知らせしますか？",
        alertPickClose: "閉じる",
        alertPickOpenEve: "予約開始の前日 · {value}",
        alertPickOpenSoonBoth: "予約開始の2時間前と10分前 · {value}",
        alertPickOpen2h: "予約開始の2時間前 · {value}",
        alertPickOpen10m: "予約開始の10分前 · {value}",
        alertPickNoOpenDate: "予約開始日はまだ確認できていません。確認できたらお知らせします",
        alertPickShowEve: "公演の前日 · {value}",
        alertPickShowDay: "公演当日の朝 · {value}",
        alertPickNewInfo: "お気に入り公演の情報が変わったら通知（すべてのお気に入りに適用）",
        alertPickSave: "通知を受け取る",
        alertPickSaveOnly: "通知なしで保存だけ",
        alertPickEdit: "通知を変更",
        alertPickCount: "通知 {value}件",
        recruitGroupOpen: "今申し込めます {value}件",
        recruitGroupCheck: "募集状況の確認が必要です {value}件",
        recruitGroupCheckHint: "公式ページで確認してください",
        recruitGroupEnded: "募集が終わりました {value}件",
        recruitOpenUntil: "申込可能 · {value}まで",
        recruitSoonFrom: "まもなく受付開始 · {value}から",
        recruitSoonTag: "まもなく受付開始",
        recruitEndedAt: "今回の募集終了 · {value}締切",
        recruitEndedNoDate: "今回の募集終了",
        recruitProgramEnded: "放送終了",
        recruitCheckStatus: "募集状況を確認",
        recruitRecheck: "公式ページでもう一度確認してください",
        recruitVerifiedOn: "{value}に確認した内容",
        guideApplyGo: "観覧を申し込む",
        guideApplyViewPage: "申込ページを見る",
        guideAttendanceGuide: "観覧案内を見る",
        aboutItems: [
          "すべての時刻は韓国時間で表示します。",
          "過去のイベントは終了日の翌日から一覧から外れます。終了当日は表示します。",
          "終了日が確認されていないイベントは「未確認」を選んだときだけ表示します。",
          "評価・レビュー数は公式予約サイトで確認された値のみ表示し、なければ空欄です。",
          "閲覧数はこの端末で詳細を開いた回数です。",
          "個人の準備メモは公式の申込・認証・当選結果とは異なり、再読み込みで初期化されます。",
          "自動申込・個人の当選確認・自動決済は提供しません。",
          "ホームのイラストはこのアプリ用に作成したもので、実際のイベント写真ではありません。"
        ],
        titleSuffix: " — EncoreBell", titleHome: "ホーム", titleSearch: "総合検索",
        titleBrowse: "{value}", titlePush: "通知設定", titleUpdates: "更新状況", titleAbout: "ご利用ガイド", titleCollections: "日程まとめ", titleSaved: "マイリスト"
      }
    },
    zh: {
      navHome: "首页",
      genres: {
        "콘서트": "演唱会", "연극": "话剧", "뮤지컬": "音乐剧", "팬미팅": "粉丝见面会",
        "음악방송": "广播·观演", "페스티벌": "音乐节", "클래식": "古典音乐与舞蹈",
        "아동·가족": "亲子活动", "전시": "展览", "축제·레저": "节庆与休闲",
        "공연장": "演出场馆", "기타 행사·방송": "其他活动与节目"
      },
      regions: {
        "서울": "首尔", "경기": "京畿", "인천": "仁川", "부산": "釜山", "대구": "大邱",
        "광주": "光州", "대전": "大田", "울산": "蔚山", "세종": "世宗", "강원": "江原",
        "충북": "忠北", "충남": "忠南", "전북": "全北", "전남": "全南", "경북": "庆北",
        "경남": "庆南", "제주": "济州", "해외": "海外", "unknown": "地区未确认"
      },
      text: {
        settings: "帮助与设置", navigation: "主菜单", alerts: "通知设置", updates: "更新状态", guide: "使用指南",
        dark: "深色", light: "浅色", toDark: "切换为深色模式", toLight: "切换为浅色模式",
        language: "选择语言",
        searchPlaceholder: "演出、艺人、场馆或日期", searchSubmit: "搜索", searchHelp: "综合搜索",
        searchHelpText: "可按演出名、作品名、出演者、场馆或日期搜索。日期按活动的开始日和结束日匹配（例如：2026-12-05、12/5、12月5日）。",
        heroEyebrow: "今日演出与观众指南", homeHeading: "演出活动日程与录制观众指南",
        browseConcerts: "查看演唱会", browseVenues: "查找场馆",
        heroPanelText: "查看官方票务、电视台和主办方公告确认的日程与指南。",
        homeLead1: "当观众席的灯熄灭，心便亮了起来",
        homeLead2: "陪你走到那个令人心动的座位",
        heroLead: {
          "콘서트": "一首歌比夜空更辽阔的时刻",
          "연극": "连呼吸都成为台词的舞台",
          "뮤지컬": "说不尽的心意化作歌声的地方",
          "팬미팅": "与远方闪耀的星四目相对的日子",
          "음악방송": "屏幕那端的笑声，就在你身旁",
          "페스티벌": "连风也跟着打拍子的一天",
          "클래식": "旋律流淌，舞姿成诗",
          "아동·가족": "牵着小手，走进大大的故事",
          "전시": "走得越慢，风景越深",
          "축제·레저": "去季节笑得最灿烂的地方",
          "공연장": "在等待着今日故事的门前",
          "기타 행사·방송": "难以命名的快乐，也在这里"
        },
        upcomingLabel: "近期日程", upcomingTitle: "接下来观看的活动",
        homeSectionLabel: "演出、粉丝见面会、广播观演等", homeSectionTitle: "近期活动",
        allEvents: "全部演出", serviceLabel: "应用指南", serviceTitle: "服务指南",
        servicePush: "通知设置", serviceUpdates: "更新状态", serviceAbout: "使用指南",
        servicePushText: "管理手机推送通知的注册、解除和状态。",
        serviceUpdatesText: "查看最近的更新和资料状态。",
        serviceAboutText: "查看使用方法和注意事项。",
        period: "日期范围", allDates: "全部日期", dateToday: "今天", weekend: "本周末", month: "本月",
        region: "地区", allRegions: "全部地区", statusLabel: "活动状态",
        theater: "剧场", allTheaters: "全部剧场", smallTheater: "小剧场",
        active: "进行中与即将举行", ongoing: "进行中", upcoming: "即将举行", ended: "最近结束",
        unknown: "未确认", allStatuses: "全部",
        startUnknown: "开始日期未确认",
        sortLabel: "排序", sortFeatured: "推荐", sortSchedule: "按日期", sortLatest: "最近更新", sortRating: "评分最高",
        sortReviews: "评论最多", sortViews: "浏览最多",
        resetFilters: "重置",
        listView: "一览", calendarView: "日历", viewMode: "日程视图", listViewAria: "以列表查看",
        prevMonth: "上个月", nextMonth: "下个月", calendarLabel: "月度活动日历",
        unknownDate: "日期未确认", unknownPlace: "场馆未确认", noDateEvents: "日期未确认的活动",
        eventsCount: "{value}个活动", eventsCountOne: "{value}个活动", guidesCount: "官方指南 {value}条",
        dayEvents: "{value}个活动", dayEventsOne: "{value}个活动", moreEvents: "+{value}个",
        closePanel: "关闭",
        emptyHome: "目前没有可显示的活动。", emptyUnknown: "没有日期未确认的活动。",
        emptyFilter: "没有符合条件的活动。请更换搜索词或分类。",
        emptyFanSign: "没有已确认的粉丝签名会。请查看粉丝见面会完整列表。",
        nextSchedule: "下一日程", ongoingTag: "进行中",
        tickerPause: "暂停日程滚动", tickerResume: "重新开始日程滚动",
        moreRemaining: "查看更多（剩余{value}个）",
        emptyExpired: "暂无进行中或即将开始的活动。",
        emptyCategory: "此分类暂无登记的活动。请在下方查找其他日程。",
        emptyGuideOnly: "暂无符合条件的场次。",
        resultCount: "{value}个活动",
        schedule: "日程", venue: "场馆", application: "申请", admission: "观看",
        bookingStart: "门票开售",
        bookingStatus: "购票/申请状态",
        bookingOpen: "可购票", applyOpen: "可申请",
        bookingUpcoming: "门票开售预告", bookingMoreUpcoming: "新一轮开售预告", applyUpcoming: "申请预告",
        bookingClosingSoon: "即将截止", applyClosingSoon: "即将截止",
        bookingToday: "今日截止", applyToday: "今日截止",
        bookingClosed: "购票截止", applyClosed: "申请截止",
        bookingCheck: "需确认购票状态", applyCheck: "需确认申请状态",
        collections: "日程汇总",
        collectionsTitle: "开售、截止与结果公布",
        collectionsFilterLabel: "日程类型",
        collectionsAll: "全部日程", collectionsTodayOpen: "今日开售", collectionsWeekOpen: "本周开售",
        collectionsTodayClose: "今日截止", collectionsAnnouncement: "结果公布",
        collectionKindOpen: "开售", collectionKindClose: "截止", collectionKindAnnouncement: "结果公布",
        collectionsUpcoming: "即将到来", collectionsPast: "过往日程",
        collectionsEmptyAll: "没有可显示的官方日程。",
        collectionsEmptyTodayOpen: "今天没有官方开售日程。",
        collectionsEmptyWeekOpen: "本周没有官方开售日程。",
        collectionsEmptyTodayClose: "今天没有官方截止日程。",
        collectionsEmptyAnnouncement: "没有已确认的结果公布日程。",
        collectionsCount: "{value}条", collectionsCountOne: "{value}条",
        collectionsCtaDesc: "开售 · 申请截止 · 结果公布",
        backToHome: "返回首页",
        openRun: "常设演出",
        openRunNoEnd: "常设演出（结束日期未定）",
        searchGuidesHeading: "广播·观演指南 {value}条",
        saved: "我的列表",
        savedTitle: "我的列表",
        savedNote: "收藏的活动和观演指南保存在此设备，注册通知后仅用于向该设备发送提醒。与官方购票或申请无关。",
        updateAvailableTitle: "有新版本",
        updateAvailableText: "点击更新即可下载新文件并打开安装界面。",
        updateLater: "稍后",
        updateNow: "更新",
        updatePreparing: "正在准备更新。",
        updateDownloading: "正在下载 {value}%",
        updatePermission: "请允许安装后返回应用。",
        updateInstaller: "请在安装界面点击“安装”。",
        updateError: "未能下载更新文件。请稍后重试。",
        savedFavorites: "收藏的活动", savedFavoriteGuides: "收藏的观演指南", savedRecentEvents: "最近查看", savedRecentSearches: "最近搜索",
        savedEmptyFavorites: "没有收藏的活动。",
        savedEmptyFavoriteGuides: "没有收藏的观演指南。",
        savedEmptyRecentEvents: "没有最近查看的活动。",
        savedEmptyRecentSearches: "没有最近搜索。",
        backupTitle: "搬迁收藏与记录",
        backupPrivacyNote: "文件里也有你的备注，请不要发给别人。",
        backupExportLabel: "导出",
        backupSaveFile: "保存为文件",
        backupCopyText: "复制文字",
        backupImportLabel: "导入",
        backupChooseFile: "选择文件",
        backupPasteLabel: "粘贴文字",
        backupPastePlaceholder: "请在这里粘贴",
        backupImportButton: "导入",
        backupCopyManualLabel: "导出的文字",
        backupCountFavorites: "收藏{value}个",
        backupCountRecords: "记录{value}个",
        backupCountInterest: "关注设置{value}个",
        backupCountVisitPlans: "观演日期计划{value}个",
        backupImported: "已导入{value}。",
        backupNothingNew: "已经全部都有了",
        backupTooLarge: "文件太大，无法导入。",
        backupInvalidText: "读不了内容。请检查文件是否损坏。",
        backupWrongFile: "这不是 EncoreBell 导出的文件。",
        backupSaveFailed: "保存失败。请检查设备存储空间。",
        saveFailedNotice: "保存失败。关闭画面后可能会消失，请检查存储空间。",
        backupEmptyText: "没有粘贴文字。",
        backupReadFailed: "读不了文件。",
        backupFileSaved: "已保存为文件。",
        backupFileFailed: "文件保存失败。请试试复制文字。",
        backupCopied: "已复制文字。",
        backupCopyFailed: "复制被拦截了。请长按下方文字手动复制。",
        favoriteAdd: "☆ 收藏", favoriteAdded: "★ 已收藏",
        favoriteAddLabel: "收藏：{value}", favoriteRemoveLabel: "取消收藏：{value}",
        favoriteIconAdd: "收藏", favoriteIconRemove: "取消收藏",
        savedRemove: "删除", savedRemoveLabel: "删除：{value}",
        savedClearAll: "全部删除", savedClearLabel: "全部删除：{value}",
        savedSearchRunLabel: "再次搜索：{value}",
        savedGuideKind: "观演指南",
        savedCount: "{value}个", savedCountOne: "{value}个",
        calendarSave: "保存到设备日历",
        calendarSaveLabel: "保存到设备日历：{value}",
        calendarDownloaded: "已下载日历文件。请在日历应用中打开并保存。",
        calendarNoDates: "没有可保存到日历的已确认日期。",
        calendarFileDesc: "从 EncoreBell 保存的个人日程。购票或申请请查看官方来源。",
        calendarDoorsDesc: "以入场时间 {value} 为基准，在入场 3 小时前提醒。",
        calendarShowTimeDesc: "入场时间未确认，因此在演出开始 4 小时前提醒。",
        calendarShowTimeListDesc: "演出时间为 {value}。将以最早的时间为准，在演出开始 4 小时前提醒。",
        calendarManualTimeDesc: "以您手动输入的时间 {value} 为准，在演出开始 4 小时前提醒。",
        calendarTimeUnknownDesc: "时间未确认。当天上午 9 点提醒。",
        calendarSkippedMultiDay: "{value} 条多日演出未添加。",
        calendarAddedApp: "已保存到设备日历。",
        calendarOpenedApp: "请在日历应用中完成保存。",
        calendarFailedApp: "未能完成日历保存。请重试。",
        calendarNoReminder: "已添加日程，但请在日历中直接设置提醒。",
        calendarPermissionDenied: "没有日历权限，未能保存。请在设置中允许日历访问。",
        reminderSectionTitle: "提醒",
        reminderSectionNote: "仅会通知收藏的演出和收藏的观演指南。设置仅保存在本设备。",
        reminderMaster: "接收提醒",
        reminderKindNewInfo: "新消息",
        reminderKindOpenEve: "购票前一天",
        reminderKindOpenSoon: "购票 2 小时·10 分钟前",
        reminderKindShowEve: "演出前一天",
        reminderKindShowDay: "演出当天",
        reminderUpcoming: "即将到来的提醒",
        reminderAllOff: "提醒已关闭。",
        reminderEmpty: "没有即将到来的提醒。",
        reminderPermissionDenied: "未允许手机通知。请在手机设置中允许通知。",
        reminderExactAlarmNote: "要在指定时间准确通知，请在手机设置中允许“闹钟和提醒”。",
        reminderExactAlarmOpen: "打开“闹钟和提醒”设置",
        remindNewInfoTitle: "新消息",
        remindNewInfo: "新消息",
        remindChanged: "变更内容",
        remindKindEvent: "演出",
        remindKindGuide: "观演指南",
        remindOpenEveTitle: "明天{value}开始",
        remindOpen2hTitle: "{value} 2 小时前",
        remindOpen10mTitle: "{value} 10 分钟前",
        remindShowEveTitle: "明天的演出",
        remindShowDayTitle: "今天的演出",
        remindApply: "申请",
        remindBooking: "购票",
        remindPresale: "预售",
        savedSchedule: "个人日程",
        savedEmptySchedule: "没有登记的个人日程。",
        scheduleDateLabel: "日期", scheduleTimeLabel: "时间（可选）", scheduleTitleLabel: "日程名称",
        scheduleTitlePlaceholder: "例如：抢票准备",
        scheduleAdd: "添加日程",
        scheduleAdded: "已添加日程。",
        scheduleMissing: "请输入日期和日程名称。",
        scheduleTimeUnknown: "时间未指定",
        detailOverview: "演出介绍", detailBookingInfo: "购票信息", detailPrices: "票价与座位",
        detailDelivery: "取票与支付", detailRefunds: "取消与退款", detailVenue: "场馆与交通", detailNotices: "观演须知",
        detailAge: "观看年龄", detailHost: "主办·承办", detailContact: "咨询",
        detailProvider: "购票渠道", detailGeneralSale: "一般开售时间", detailDeadline: "购票截止", detailBookingHours: "可购票时间",
        detailPresale: "预售日程", detailPresaleAuth: "EYEKONS 会员预先认证",
        detailPresaleMember: "EYEKONS 会员预售", detailPresaleArtist: "KATSEYE.world Artist 预售",
        detailAddress: "地址", detailPhone: "电话", detailWebsite: "官网", detailTraffic: "交通", detailParking: "停车",
        runtimeLabel: "演出时长：", cast: "演员", performanceTimes: "演出时间",
        defaultStep1: "在官方购票渠道选择观演日期和场次。",
        defaultStep2: "确认各场次的演员、观看年龄和入场条件。",
        defaultStep3: "在官方购票渠道确认购票记录和取票方式。",
        genericAdmissionNote: "各场次演员、余票、入场携带物品和取票条件请在官方购票渠道确认。",
        bookingLink: "购票", guideView: "查看指南", officialSource: "官方来源", sourceOpen: "在新标签页打开官方来源：{value}",
        eventSummary: "活动概要", selectEvent: "请选择活动。", detailGuide: "活动指南",
        performer: "出演者：", workTitle: "作品名：", artist: "歌手：",
        broadcastProgram: "节目：", hostProgram: "活动/节目：",
        category: "分类：", genre: "类型", fanField: "职业领域",
        rating: "评分", reviews: "评论", views: "浏览", reviewUnit: "条",
        audienceDate: "录制观众日期：", airDate: "播出日期：", dateTime: "时间：",
        ageRating: "观看年龄：", endDate: "结束日：", openRun: "长期演出",
        openRunChecked: "常设演出基准日：", openRunBasis: "常设演出依据：",
        posterSource: "海报来源", profileSources: "职业领域确认来源（官方简介）：",
        steps: "需要做的事", timetable: "详细日程", conditions: "入场须知",
        footerNotice1: "EncoreBell 是由个人运营的非官方演出·观演信息指南网站，与各电视台、售票平台及主办方无关。",
        footerNotice2: "日程和申请条件可能会变更，请务必在官方页面确认。",
        footerNotice3: "海报和商标的权利归各权利人所有。",
        footerContact: "信息更正·图片删除请求：",
        footerNoticeLabel: "使用说明与联系方式",
        memory: "个人准备备注",
        memoryWarning: "这里是个人准备备注。勾选不会提交申请或影响结果，刷新页面后会重置。",
        sources: "官方来源", recentEnded: "最近结束",
        venueTitle: "演出场馆", venueLead: "按地区和场所汇总实际活动资料中的场馆。",
        venueSearchHint: "可按场馆名或地区搜索。",
        venueCount: "{value}个场馆", venueCountOne: "{value}个场馆", venueEventCount: "{value}个", venueEventCountOne: "{value}个", venueEvents: "该场馆的日程", backToVenues: "场馆列表",
        noVenueEvents: "该场馆没有确认的日程。", noVenues: "没有符合条件的场馆。",
        venueRegionUnknown: "地区未确认", venueOpen: "查看日程",
        venueDirectoryTitle: "各地区场馆",
        pushTitle: "推送通知",
        pushHelp: "请在接收通知的设备上注册。",
        pushSubscribe: "开启通知",
        pushUnsubscribe: "关闭通知",
        pushTest: "发送测试通知",
        pushRecheck: "重新检查",
        pushPermissionNote: "注册时需允许通知。",
        pushIosNote: "iPhone（iOS/iPadOS 16.4 及以上）只能在添加到主屏幕的 Web 应用中接收通知。",
        pushPreparing: "通知准备中",
        smsTitle: "短信通知",
        smsHelp: "手机号仅用于短信通知。",
        smsLabel: "手机号码",
        smsPlaceholder: "01012345678",
        smsHint: "请输入以010开头的韩国手机号码。",
        smsConsent: "我同意接收短信通知。",
        smsSave: "保存电话号码",
        smsRemove: "取消注册",
        smsTest: "发送测试短信",
        smsNote2: "仅在您同意后保存号码。取消注册后将删除号码和同意记录。",
        updatesTitle: "更新状态",
        updateNoData: "没有更新信息。",
        updateEventChecked: "活动信息确认：{value}",
        aboutTitle: "关于此页面",
        quickFiltersLabel: "按场景快捷筛选",
        quickOpenSoon: "即将开放",
        quickClosingSoon: "即将截止",
        conditionStatus: "状态",
        appliedConditions: "已应用条件",
        clearConditionLabel: "取消{value}条件",
        clearAllConditions: "全部清除",
        emptyQuickOpen: "没有即将开售或开始申请的活动。",
        emptyQuickClosing: "没有即将截止的活动。",
        refineLabel: "结果内再搜索",
        refinePlaceholder: "输入关键词进一步筛选",
        refineSubmit: "再搜索",
        refineClear: "清除",
        refineChipPrefix: "结果内",
        searchTermLabel: "搜索词",
        searchClear: "清除搜索",
        viewAllEvents: "查看全部",
        trySearchExamples: "可以试试这些搜索词",
        emptySearchHelp: "请更换搜索词或条件再试。",
        plannerTitle: "我的演出计划",
        plannerUpcomingSchedule: "即将到来的个人日程",
        plannerUpcomingEmpty: "没有即将到来的个人日程。",
        plannerSavedDates: "收藏演出的开放·截止日程",
        plannerSavedDatesEmpty: "没有已确认开放或截止日期的收藏演出。",
        plannerViewAll: "查看完整列表",
        calendarSaveAll: "将所有收藏演出保存到日历",
        calendarSaveAllLabel: "保存全部收藏演出：{value}条",
        calendarSaveAllNote: "下载的文件需在设备日历应用中导入，原日程变化时不会自动更新。",
        calendarSaveAllDone: "已将{value}个收藏演出保存为一个日历文件。请在日历应用中打开并添加。",
        detailQuickActions: "主要操作",
        openOfficialBooking: "打开官方购票",
        openOfficialGuide: "打开官方指南",
        detailEndLinks: "官方购票·指南",
        priceLabel: "票价", priceSeeAll: "查看票价与座位",
        detailSectionNavLabel: "跳转到详情区块",
        detailSectionInfo: "演出信息", detailSectionSchedule: "日程", detailSectionPrices: "票价与座位",
        detailSectionAdmission: "观演须知", detailSectionVenue: "场馆",
        shareAction: "分享",
        shareActionLabel: "分享这个演出",
        shareLinkCopied: "已复制演出链接。",
        shareLinkCopyFailed: "无法复制链接。请长按地址进行复制。",
        mapNaver: "在 Naver 地图查看", mapKakao: "在 KakaoMap 查看",
        copyAddress: "复制地址", addressCopied: "已复制地址。", addressCopyFailed: "无法复制地址。",
        settingsTitle: "显示设置",
        fontSizeLabel: "文字大小",
        fontSizeNormal: "标准",
        fontSizeLarge: "大",
        fontSizeXLarge: "特大",
        motionReduce: "减少动画",
        motionReduceNote: "在这里开启后，本应用会减少动画，顶部的“近期日程”条也会停止。",
        colorBlindNote: "状态不仅用颜色，也用文字显示。",
        officialCheckBooking: "价格、座位、取消截止时间和身份验证请在官方购票页面确认。",
        officialCheckApplication: "申请条件、准备物品、截止时间和身份验证请在官方指南中确认。",
        loadErrorTitle: "无法加载信息。",
        loadErrorHelp: "请稍后重试。",
        loadErrorPartial: "部分信息无法显示。请重试。",
        retry: "重试",
        loadingSlow: "请稍候，无需关闭此窗口。",
        officialSourcesTitle: "查看官方来源",
        homeTopRatedTitle: "观众评分高的演出",
        homeTopRatedNote: "在官方票务网站和Naver演出上已确认观众评分与评价的演出，按评分顺序显示。",
        interestRowTitle: "我关注的演出",
        interestReasonRegion: "关注的地区",
        interestEmpty: "暂无符合关注条件的演出。",
        interestEdit: "修改关注设置",
        interestSettingsTitle: "关注设置",
        interestSettingsNote: "所选的关注分类·地区仅保存在本设备，用于在首页挑选并显示您关注的演出。",
        interestCategoryLabel: "关注分类",
        interestRegionLabel: "关注的地区",
        interestClearAll: "全部清除",
        visitedAdd: "我去过",
        visitedViewEdit: "查看/修改观演记录",
        visitedLead: "观演日期、评分与一行备注只保存在本设备。",
        visitedFormLabel: "观演记录",
        visitedDateLabel: "观演日期",
        visitedRatingLabel: "我的评分",
        visitedRatingStar: "{value}分",
        visitedNoteLabel: "一行备注",
        visitedNotePlaceholder: "写下简短的感想",
        visitedSave: "保存记录",
        visitedSaved: "已保存在本设备。",
        visitedDateMissing: "请选择观演日期。",
        visitedMyRating: "我的评分",
        visitedMyRatingShort: "我的评分",
        visitedRecordedOn: "{value} 记录",
        visitedEdit: "修改",
        visitedEditLabel: "修改观演记录: {value}",
        visitedDelete: "删除",
        visitedDeleteConfirm: "要删除这条观演记录吗？",
        savedVisited: "看过的演出",
        savedEmptyVisited: "暂无观演记录。",
        pushNoticeTitle: "通知内容",
        pushNotice1: "仅当我的列表中收藏的演出或观演指南内容实际发生变化时才发送通知。",
        pushNotice2: "仅确认时间或海报变化时不发送通知。",
        pushNotice3: "点击通知即可前往发生变化演出的指南页面。",
        pushNotice4: "每天一次，将变化内容汇总后发送。",
        alertPickTitle: "已收藏。什么时候提醒你？",
        alertPickClose: "关闭",
        alertPickOpenEve: "预约开始前一天 · {value}",
        alertPickOpenSoonBoth: "预约开始前2小时和10分钟 · {value}",
        alertPickOpen2h: "预约开始前2小时 · {value}",
        alertPickOpen10m: "预约开始前10分钟 · {value}",
        alertPickNoOpenDate: "还没有确认预约开始日期。确认后会提醒你",
        alertPickShowEve: "演出前一天 · {value}",
        alertPickShowDay: "演出当天早上 · {value}",
        alertPickNewInfo: "收藏的演出信息变化时提醒（适用于所有收藏）",
        alertPickSave: "接收提醒",
        alertPickSaveOnly: "只收藏不提醒",
        alertPickEdit: "修改提醒",
        alertPickCount: "{value}个提醒",
        recruitGroupOpen: "现在可以申请 {value}个",
        recruitGroupCheck: "需要确认招募情况 {value}个",
        recruitGroupCheckHint: "请在官方页面确认",
        recruitGroupEnded: "招募已结束 {value}个",
        recruitOpenUntil: "可申请 · 截止 {value}",
        recruitSoonFrom: "即将开始 · {value}起",
        recruitSoonTag: "即将开始",
        recruitEndedAt: "本轮招募结束 · {value}截止",
        recruitEndedNoDate: "本轮招募结束",
        recruitProgramEnded: "节目结束",
        recruitCheckStatus: "需确认招募",
        recruitRecheck: "请在官方页面再次确认",
        recruitVerifiedOn: "{value}确认的内容",
        guideApplyGo: "申请观看录制",
        guideApplyViewPage: "查看申请页面",
        guideAttendanceGuide: "查看观看说明",
        aboutItems: [
          "所有时间均按韩国时间显示。",
          "过去的活动从结束日的次日起从列表移除；结束当天仍会显示。",
          "结束日期未确认的活动只在选择“未确认”时显示。",
          "评分和评论数只显示官方票务页面确认的值，未确认则留空。",
          "浏览数只统计本设备打开详情的次数。",
          "个人准备备注不同于官方申请、认证和结果，刷新页面后会重置。",
          "不提供自动申请、个人结果查询或自动支付。",
          "首页插图为本应用制作，并非真实活动照片。"
        ],
        titleSuffix: " — EncoreBell", titleHome: "首页", titleSearch: "综合搜索",
        titleBrowse: "{value}", titlePush: "通知设置", titleUpdates: "更新状态", titleAbout: "使用指南", titleCollections: "日程汇总", titleSaved: "我的列表"
      }
    }
  };

  function currentLang() {
    return I18N[state.lang] ? state.lang : "ko";
  }

  function tr(key, vars) {
    var dict = I18N[currentLang()] || I18N.ko;
    var table = dict.text || {};
    var value = table[key];
    if (value === undefined && typeof dict[key] === "string") {
      value = dict[key];
    }
    if (value === undefined) {
      value = I18N.ko.text[key];
    }
    if (value === undefined && typeof I18N.ko[key] === "string") {
      value = I18N.ko[key];
    }
    if (value === undefined) {
      return key;
    }
    var out = String(value);
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        out = out.split("{" + name + "}").join(String(vars[name]));
      });
    }
    return out;
  }

  function genreLabel(key) {
    var dict = I18N[currentLang()] || I18N.ko;
    return (dict.genres && dict.genres[key]) || key;
  }

  function regionLabel(key) {
    var dict = I18N[currentLang()] || I18N.ko;
    if (key === "all") {
      return tr("allRegions");
    }
    return (dict.regions && dict.regions[key]) || key;
  }

  function languageTag() {
    return LANGUAGE_TAGS[currentLang()] || "ko-KR";
  }

  // 2026-12-25 사용자 요청: 앱을 새로 열면 항상 한국어로 시작합니다. 고른 언어는 켜 둔 동안만
  // 유지하려고 sessionStorage에 둡니다(전에 localStorage에 저장된 값은 읽지 않습니다).
  function readStoredLanguage() {
    try {
      var v = window.sessionStorage.getItem(LANGUAGE_KEY);
      return I18N[v] ? v : null;
    } catch (e) {
      return null;
    }
  }

  // 2026-12-18 A-2: 화면 번역 사전(i18n-data.js)은 한국어 사용자에게는 내려받지 않습니다.
  // en/ja/zh로 바꾸는 순간 한 번만 동적으로 불러옵니다. 이미 있으면 그대로 씁니다.
  var i18nDataLoading = null;
  function i18nDataReady() {
    return !!(window.GUIDE_I18N_STRINGS && typeof window.GUIDE_I18N_STRINGS === "object");
  }
  function loadI18nData() {
    if (i18nDataReady()) {
      return Promise.resolve();
    }
    if (i18nDataLoading) {
      return i18nDataLoading;
    }
    i18nDataLoading = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      // 2026-12-19: 자료(updates.js)의 ?v= 값을 함께 써서 새 번역이 예전 저장본에 가려지지 않게 합니다.
      var dataScript = document.querySelector('script[src*="updates.js?v="]');
      var dataVersion = dataScript ? String(dataScript.getAttribute("src")).split("?v=")[1] : "";
      script.src = "i18n-data.js?v=" + (dataVersion || "20261219-open1");
      script.async = false;
      script.onload = function () {
        resolve();
      };
      script.onerror = function () {
        i18nDataLoading = null;
        reject(new Error("i18n-data load failed"));
      };
      document.head.appendChild(script);
    });
    return i18nDataLoading;
  }

  // 언어를 바꾸기 전에 번역 사전을 준비합니다(ko는 사전이 필요 없음).
  function ensureLanguageData(lang) {
    if (lang === "ko" || i18nDataReady()) {
      return Promise.resolve();
    }
    return loadI18nData().catch(function () {
      // 사전을 못 불러와도 언어 전환 자체는 진행합니다(번역 없이 원문 유지).
    });
  }

  function storeLanguage(lang) {
    try {
      window.sessionStorage.setItem(LANGUAGE_KEY, lang);
    } catch (e) {
      // 저장 실패는 무시합니다.
    }
  }

  // 단수/복수 문구가 있는 건수 라벨(영어 등). 키+'One'이 없으면 기본 키를 씁니다.
  function countText(key, value) {
    var oneKey = key + "One";
    var useKey = Number(value) === 1 ? oneKey : key;
    var text = tr(useKey, { value: value });
    if (text === useKey) {
      text = tr(key, { value: value });
    }
    return text;
  }

  function statusLabelText(statusKey) {    var map = {
      active: "active",
      ongoing: "ongoing",
      upcoming: "upcoming",
      ended: "ended",
      unknown: "unknown",
      all: "allStatuses"
    };
    return tr(map[statusKey] || "unknown");
  }

  function formatLocalizedDate(iso) {
    if (!isIsoDate(iso)) {
      return "";
    }
    if (currentLang() === "ko") {
      // 2026-12-14 사용자 요청: 날짜는 yyyy.mm.dd 형식으로 표시합니다.
      return iso.replace(/-/g, ".");
    }
    var parts = iso.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    try {
      return new Intl.DateTimeFormat(languageTag(), {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC"
      }).format(date);
    } catch (e) {
      return iso;
    }
  }

  function formatKoreanDateText(value) {
    return String(value || "")
      // 화면에서 반복되던 안내 꼬리말은 표시하지 않습니다.
      .replace(/\s*·\s*회차별 운영일·시각은 공식 예매처 확인/g, "")
      .replace(/\s*·\s*(?:한국 시각,\s*)?세부 회차(?: 시각)?[은는] 공식 (?:원문|안내) 확인/g, "")
      .replace(" — 원문에 날짜만 확인, 시각 미확인", " (시간 미확인)")
      .replace(" · 공식 목록의 방청일시", "")
      .replace(/^(\d{4}-\d{2}-\d{2})\s*~\s*\1(?=\s|$)/, "$1")
      // 저장된 ISO 날짜를 yyyy.mm.dd로 바꿉니다.
      .replace(/(\d{4})-(\d{2})-(\d{2})/g, "$1.$2.$3")
      .replace(/\s+/g, " ")
      .trim();
  }

  function pad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  // 날짜 필드 전용: '2026년 12월 18일(금) 20:00 / 19일(토) 18:00'처럼
  // 연·월이 생략된 이어지는 날짜도 기준 시작일을 이용해 yyyy.mm.dd로 채웁니다.
  // 2026-12-19 수정 1: '18:00 일반예매'의 '00 일'이나 '3일간·일부·일정·일시'처럼
  // 날짜가 아닌 '일'은 바꾸지 않고, 월·일 값은 1~31(월은 1~12)만 날짜로 인정합니다.
  function formatKoreanDateTextFull(value, referenceIso) {
    var text = formatKoreanDateText(value);
    if (!/\d{1,2}\s*일/.test(text)) {
      return text;
    }
    var state = { year: null, month: null, day: null };
    if (isIsoDate(referenceIso)) {
      var ref = referenceIso.split("-");
      state.year = Number(ref[0]);
      state.month = Number(ref[1]);
      state.day = Number(ref[2]);
    }
    var pattern =
      /(?<![\d:])(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?!반|간|부|정|시)|(?<![\d:])(\d{1,2})\s*월\s*(\d{1,2})\s*일(?!반|간|부|정|시)|(?<![\d:])(\d{1,2})\s*일(?!반|간|부|정|시|요|째)/g;
    text = text.replace(
      pattern,
      function (match, y, m, d, m2, d2, d3) {
        var year = state.year;
        var month = state.month;
        var day = state.day;
        if (y != null) {
          year = Number(y);
          month = Number(m);
          day = Number(d);
        } else if (m2 != null) {
          month = Number(m2);
          day = Number(d2);
          if (year == null) {
            return match;
          }
          if (state.month != null && month < state.month) {
            year += 1;
          }
        } else if (d3 != null) {
          day = Number(d3);
          if (year == null || month == null) {
            return match;
          }
          if (state.day != null && day < state.day) {
            month += 1;
            if (month > 12) {
              month = 1;
              year += 1;
            }
          }
        }
        if (year == null || month == null || day == null) {
          return match;
        }
        if (month < 1 || month > 12 || day < 1 || day > 31) {
          return match;
        }
        state.year = year;
        state.month = month;
        state.day = day;
        return String(year) + "." + pad2(month) + "." + pad2(day);
      }
    );
    return text.replace(/\s+/g, " ").trim();
  }

  // 제목·본문에 들어 있는 ISO 날짜도 한국어 화면에서는 yyyy.mm.dd로 보여 줍니다.
  function displayTextWithKoreanDates(value) {
    return currentLang() === "ko" ? formatKoreanDateText(value) : value;
  }

  function formatLocalizedDateRange(event) {
    if (!event) {
      return tr("unknownDate");
    }
    if (currentLang() === "ko") {
      var koreanText = formatKoreanDateTextFull(event.dateText, event.startDate);
      if (koreanText) {
        return koreanText;
      }
      var koreanStart = formatLocalizedDate(event.startDate);
      var koreanEnd = formatLocalizedDate(event.endDate);
      if (koreanStart && koreanEnd && koreanStart !== koreanEnd) {
        return koreanStart + " ~ " + koreanEnd;
      }
      return koreanStart || koreanEnd || tr("unknownDate");
    }
    var start = formatLocalizedDate(event.startDate);
    var end = formatLocalizedDate(event.endDate);
    if (start && end && start !== end) {
      return start + " – " + end;
    }
    return start || end || tr("unknownDate");
  }

  // ISO 시각(예: 2026-11-27T19:05:38+09:00)을 현재 언어의 날짜·시각으로 표시합니다.
  // 값이 없거나 해석할 수 없으면 기존 한국 시각 표기를 그대로 돌려줍니다.
  function formatLocalizedDateTime(value) {
    if (!value) {
      return "";
    }
    var date = new Date(value);
    if (isNaN(date.getTime())) {
      return kstDateTime(value);
    }
    if (currentLang() === "ko") {
      var kst = kstDateTime(value);
      if (kst) {
        var datePart = kst.slice(0, 10).replace(/-/g, ".");
        var timePart = kst.slice(11, 16);
        return timePart ? datePart + " " + timePart : datePart;
      }
    }
    try {
      return new Intl.DateTimeFormat(languageTag(), {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Seoul"
      }).format(date);
    } catch (e) {
      return kstDateTime(value);
    }
  }

  function formatLocalizedMonth(ym) {
    if (!/^\d{4}-\d{2}$/.test(String(ym || ""))) {
      return ym || "";
    }
    if (currentLang() === "ko") {
      return ym.replace("-", ".");
    }
    var parts = ym.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, 1));
    try {
      return new Intl.DateTimeFormat(languageTag(), {
        year: "numeric",
        month: "long",
        timeZone: "UTC"
      }).format(date);
    } catch (e) {
      return ym;
    }
  }

  function shortWeekdayLabels() {
    if (currentLang() === "ko") {
      return ["일", "월", "화", "수", "목", "금", "토"];
    }
    var base = new Date(Date.UTC(2024, 0, 7)); // 2024-01-07 = 일요일
    var out = [];
    for (var i = 0; i < 7; i += 1) {
      try {
        out.push(
          new Intl.DateTimeFormat(languageTag(), { weekday: "short", timeZone: "UTC" }).format(
            new Date(base.getTime() + i * 86400000)
          )
        );
      } catch (e) {
        out.push(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i]);
      }
    }
    return out;
  }

  // 장소 표기("공연장 · 지역")에서 지역 부분만 현재 언어로 바꿉니다. 공연장 고유명은 원문 유지.
  function localizePlaceText(text) {
    var value = String(text || "");
    if (value === "") {
      return value;
    }
    if (currentLang() === "ko") {
      return value;
    }
    var parts = value.split(" · ");
    if (parts.length < 2) {
      return value.split("장소 미확인").join(tr("unknownPlace"));
    }
    var last = parts[parts.length - 1].trim();
    var base = baseRegionKey(last);
    if (REGION_BASE_KEYS.indexOf(parts[0]) !== -1) {
      parts[0] = regionLabel(parts[0]);
    }
    if (base && base !== "unknown") {
      parts[parts.length - 1] = regionLabel(base);
    } else if (last === "장소 미확인") {
      parts[parts.length - 1] = tr("unknownPlace");
    }
    return parts.join(" · ");
  }

  // 분류·공연 종류 같은 짧은 용어만 번역합니다. 자료 고유명은 그대로 둡니다.
  var TERM_I18N = {
    "공연": { en: "Show", ja: "公演", zh: "演出" },
    "팬미팅": { en: "Fan meeting", ja: "ファンミーティング", zh: "粉丝见面会" },
    "음악방송": { en: "Broadcast & audience", ja: "放送・観覧", zh: "广播·观演" },
    "기타 행사·방송": { en: "Other events & shows", ja: "その他のイベント・番組", zh: "其他活动与节目" },
    "전시": { en: "Exhibition", ja: "展覧会", zh: "展览" },
    "축제·레저": { en: "Festival & leisure", ja: "祭り・レジャー", zh: "节庆与休闲" },
    "아동·가족": { en: "Kids & family", ja: "子ども・家族", zh: "亲子活动" },
    "연극": { en: "Play", ja: "演劇", zh: "话剧" },
    "뮤지컬": { en: "Musical", ja: "ミュージカル", zh: "音乐剧" },
    "콘서트": { en: "Concert", ja: "コンサート", zh: "演唱会" },
    "발레": { en: "Ballet", ja: "バレエ", zh: "芭蕾" },
    "무용": { en: "Dance", ja: "舞踊", zh: "舞蹈" },
    "드라마극": { en: "Drama", ja: "ドラマ劇", zh: "剧情剧" },
    "코미디극": { en: "Comedy", ja: "コメディ劇", zh: "喜剧" },
    "로맨스극": { en: "Romance", ja: "ロマンス劇", zh: "爱情剧" },
    "추리스릴러극": { en: "Mystery & thriller", ja: "ミステリー・スリラー", zh: "悬疑惊悚" },
    "공포극": { en: "Horror", ja: "ホラー", zh: "恐怖" },
    "판타지극": { en: "Fantasy", ja: "ファンタジー", zh: "奇幻" },
    "시대/역사극": { en: "Period / history", ja: "時代・歴史劇", zh: "时代/历史剧" },
    "기타·분야 미확인": { en: "Other", ja: "その他", zh: "其他" },
    "기타·장르 미확인": { en: "Other genre", ja: "その他のジャンル", zh: "其他类型" }
  };

  function localizeTerm(text) {
    var value = String(text || "");
    if (currentLang() === "ko" || value === "") {
      return value;
    }
    var row = TERM_I18N[value];
    if (row && row[currentLang()]) {
      return row[currentLang()];
    }
    // '연극 · 드라마극'처럼 가운데점으로 이어진 짧은 값은 각각 번역합니다.
    if (value.indexOf(" · ") !== -1) {
      return value
        .split(" · ")
        .map(function (part) {
          var p = TERM_I18N[part];
          return p && p[currentLang()] ? p[currentLang()] : part;
        })
        .join(" · ");
    }
    return value;
  }

  // 정적 HTML의 data-i18n 표시를 현재 언어로 채웁니다.
  function applyStaticLanguage() {
    document.documentElement.lang = languageTag();
    document.documentElement.setAttribute("data-lang", currentLang());
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (el) {
      var key = el.getAttribute("data-i18n");
      var text = tr(key);
      if (text !== undefined && text !== null) {
        el.textContent = text;
      }
    });
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-i18n-placeholder]"),
      function (el) {
        el.setAttribute("placeholder", tr(el.getAttribute("data-i18n-placeholder")));
      }
    );
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-i18n-aria]"),
      function (el) {
        el.setAttribute("aria-label", tr(el.getAttribute("data-i18n-aria")));
      }
    );
    if (searchInput) {
      searchInput.setAttribute("placeholder", tr("searchPlaceholder"));
    }
    if (languageSelect) {
      languageSelect.value = currentLang();
      languageSelect.setAttribute("aria-label", tr("language"));
    }
    // 상단 메뉴: 순서와 DOM은 그대로 두고 표시 글자만 언어에 맞춥니다.
    if (primaryNav) {
      Array.prototype.forEach.call(
        primaryNav.querySelectorAll(".primary-link[data-nav]"),
        function (link) {
          var key = link.getAttribute("data-nav");
          link.textContent = key === "home" ? tr("navHome") : genreLabel(key);
        }
      );
    }
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-footer-nav]"),
      function (link) {
        var key = link.getAttribute("data-footer-nav");
        link.textContent = key === "home" ? tr("navHome") : genreLabel(key);
      }
    );
    if (mobileCategorySelect) {
      mobileCategorySelect.innerHTML = "";
      var homeOption = document.createElement("option");
      homeOption.value = "home";
      homeOption.textContent = tr("navHome");
      mobileCategorySelect.appendChild(homeOption);
      MAJOR_GROUPS.forEach(function (group) {
        var option = document.createElement("option");
        option.value = group.key;
        option.textContent = genreLabel(group.key);
        mobileCategorySelect.appendChild(option);
      });
      mobileCategorySelect.value =
        state.view === "home" ? "home" : state.major;
    }
    localizeSortSelect(homeSortSelect);
    localizeSortSelect(browseSortSelect);
    localizeRegionSelect(homeRegionFilter);
    localizeRegionSelect(browseRegionFilter);
    if (homeDateFilter) {
      fillDateFilter(homeDateFilter);
      homeDateFilter.value = state.scheduleDate;
    }
    if (browseDateFilter) {
      fillDateFilter(browseDateFilter);
      browseDateFilter.value = state.scheduleDate;
    }
    var aboutList = document.querySelector("#about-view .about-list");
    if (aboutList) {
      aboutList.innerHTML = "";
      (I18N[currentLang()] || I18N.ko).text.aboutItems.forEach(function (line) {
        aboutList.appendChild(buildTextElement("li", null, line));
      });
    }
    var aboutTitle = document.getElementById("about-title");
    if (aboutTitle) {
      setSectionTitleText(aboutTitle, tr("aboutTitle"));
    }
    // 알림 설정·문자 등록·업데이트의 섹션 제목도 같은 언어로 바꿉니다.
    // setSectionTitleText는 applySectionIcons가 붙인 장식 아이콘을 보존합니다.
    [
      ["push-title", "pushTitle"],
      ["sms-title", "smsTitle"],
      ["status-title", "updatesTitle"],
      ["collections-title", "collectionsTitle"],
      ["saved-title", "savedTitle"]
    ].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) {
        setSectionTitleText(el, tr(pair[1]));
      }
    });
    applyDocumentTitle();
  }

  function fillDateFilter(select) {
    if (!select) {
      return;
    }
    var values = ["all", "today", "weekend", "month"];
    var keys = { all: "allDates", today: "dateToday", weekend: "weekend", month: "month" };
    Array.prototype.forEach.call(select.options, function (option) {
      if (values.indexOf(option.value) !== -1) {
        option.textContent = tr(keys[option.value] || "allDates");
      }
    });
  }

  function localizeSortSelect(select) {
    if (!select) {
      return;
    }
    var map = {
      featured: "sortFeatured",
      schedule: "sortSchedule",
      latest: "sortLatest",
      rating: "sortRating",
      reviews: "sortReviews",
      views: "sortViews"
    };
    Array.prototype.forEach.call(select.options, function (option) {
      if (map[option.value]) {
        option.textContent = tr(map[option.value]);
      }
    });
    var label = document.querySelector('label[for="' + select.id + '"]');
    if (label) {
      label.textContent = tr("sortLabel");
    }
  }

  // 지역 필터는 실제 자료에서 확인된 지역 범주만 제공합니다(없는 지역을 만들지 않음).
  function regionFilterKeys() {
    var base = [
      "서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산", "세종",
      "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주", "해외", "unknown"
    ];
    var present = {};
    ALL_EVENTS.forEach(function (event) {
      if (!isEventVisible(event)) {
        return;
      }
      var info = eventRegionInfo(event);
      if (info && info.key) {
        present[info.key] = true;
      }
    });
    return base.filter(function (key) {
      return key === "unknown" || present[key];
    });
  }

  function localizeRegionSelect(select) {
    if (!select) {
      return;
    }
    var current = select.value || "all";
    select.innerHTML = "";
    var allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = tr("allRegions");
    select.appendChild(allOption);
    regionFilterKeys().forEach(function (key) {
      var option = document.createElement("option");
      option.value = key;
      option.textContent = regionLabel(key);
      select.appendChild(option);
    });
    select.value = current;
    if (select.value !== current) {
      select.value = "all";
    }
  }

  function syncMobileCategorySelect() {
    if (!mobileCategorySelect) {
      return;
    }
    mobileCategorySelect.value = state.view === "home" ? "home" : state.major;
  }

  // 상단 메뉴 이동/재클릭과 같은 동작을 언어 변경 뒤에도 유지합니다.
  function applyLanguage(lang, opts) {
    var next = I18N[lang] ? lang : "ko";
    state.lang = next;
    storeLanguage(next);
    applyStaticLanguage();
    // 2026-12-20: 배너 제목·안내 문구도 바꾼 언어로 바로 갱신합니다.
    if (typeof applyTheme === "function") {
      applyTheme();
    }
    buildUtilityButtons();
    buildMajorButtons();
    buildMajorSelect();
    if (typeof applyColorMode === "function") {
      applyColorMode(document.documentElement.getAttribute("data-color-mode") || "light");
    }
    renderTitlesAndAreas();
    renderAllResults();
    renderHome();
    renderVenueArea();
    renderUpdateStatus();
    renderCollections();
    renderSavedView();
    if (state.selectedId) {
      renderDetail(state.selectedId, false);
    } else {
      renderDetailPlaceholder();
    }
    if (typeof localizeContentDom === "function") {
      localizeContentDom();
    }
    // A-2: 내용 번역 사전(i18n-data.js)은 한국어가 아닐 때만 씁니다. 아직 없다면 그때
    // 불러와, 도착하면 내용 번역만 다시 한 번 적용합니다(화면 문구는 위에서 이미 바뀜).
    if (next !== "ko" && typeof ensureLanguageData === "function") {
      var wanted = next;
      ensureLanguageData(next).then(function () {
        if (state.lang === wanted && typeof localizeContentDom === "function") {
          localizeContentDom();
        }
      });
    }
    syncPrimaryNav();
    syncUtilityButtons();
    if (!opts || opts.focus !== false) {
      var active = document.getElementById("language-select");
      if (active && typeof active.focus === "function") {
        active.focus();
      }
    }
  }

  // ---- 일정 탐색: 날짜·지역·달력·공연장 ----

  // 지역 표기에서 필터에 쓸 기본 지역을 찾습니다. 자료에 없는 지역을 만들지 않고,
  // 확인된 표기(예: '경기 고양', '서울 마포')에서 상위 지역만 정합니다.
  var REGION_BASE_KEYS = [
    "서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산", "세종",
    "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"
  ];
  var REGION_CITY_ALIASES = {
    "수원": "경기", "성남": "경기", "고양": "경기", "용인": "경기", "부천": "경기",
    "안양": "경기", "안산": "경기", "화성": "경기", "평택": "경기", "의정부": "경기",
    "남양주": "경기", "김포": "경기", "광명": "경기", "군포": "경기", "하남": "경기",
    "이천": "경기", "오산": "경기", "파주": "경기",
    "창원": "경남", "진주": "경남", "김해": "경남", "양산": "경남", "거제": "경남",
    "통영": "경남",
    "청주": "충북", "충주": "충북", "제천": "충북",
    "천안": "충남", "아산": "충남", "공주": "충남", "서산": "충남",
    "전주": "전북", "익산": "전북", "군산": "전북", "남원": "전북",
    "목포": "전남", "여수": "전남", "순천": "전남", "나주": "전남",
    "포항": "경북", "경주": "경북", "구미": "경북", "안동": "경북", "김천": "경북",
    "춘천": "강원", "원주": "강원", "강릉": "강원", "속초": "강원",
    "서귀포": "제주",
    "마닐라": "해외", "마카오": "해외", "도쿄": "해외", "오사카": "해외",
    "방콕": "해외", "타이베이": "해외", "홍콩": "해외", "싱가포르": "해외",
    "뉴욕": "해외", "로스앤젤레스": "해외", "런던": "해외", "파리": "해외",
    "베이징": "해외", "상하이": "해외", "하노이": "해외", "자카르타": "해외"
  };

  // 2026-12-24: 지역 판정은 이름의 부분 글자 대신 확인된 근거 순서로만 정합니다.
  //  - 긴 공식 이름(서울특별시·경기도·충청남도·전북특별자치도 등)을 먼저 읽고,
  //    행정 접미사 뒤나 글자 경계에서만 지역 이름을 인정합니다.
  //  - '세종문화회관'·'세종대'·'충남대'·'런던스테이지'처럼 지역이 아닌 이름은 걸리지 않습니다.
  var REGION_OVERSEAS_KEY = "해외";
  var REGION_FULL_NAME_PREFIXES = [
    ["서울특별시", "서울"],
    ["부산광역시", "부산"],
    ["대구광역시", "대구"],
    ["인천광역시", "인천"],
    ["광주광역시", "광주"],
    ["대전광역시", "대전"],
    ["울산광역시", "울산"],
    ["세종특별자치시", "세종"],
    ["강원특별자치도", "강원"],
    ["제주특별자치도", "제주"],
    ["전북특별자치도", "전북"],
    ["충청북도", "충북"],
    ["충청남도", "충남"],
    ["전라북도", "전북"],
    ["전라남도", "전남"],
    ["경상북도", "경북"],
    ["경상남도", "경남"],
    ["경기도", "경기"],
    ["강원도", "강원"],
    ["제주도", "제주"],
    ["서울시", "서울"]
  ];
  var REGION_ADMIN_SUFFIXES = [
    "특별자치도",
    "특별자치시",
    "광역시",
    "특별시",
    "도",
    "시",
    "군",
    "구"
  ];

  function regionIsHangul(ch) {
    return /[가-힣]/.test(ch);
  }

  // 지역 이름 뒤에 행정 접미사가 붙었거나 글자 경계이면 그 끝 위치를, 아니면 -1을 돌려줍니다.
  function regionWordEnd(text, endIndex) {
    if (endIndex >= text.length) {
      return endIndex;
    }
    var rest = text.slice(endIndex);
    for (var i = 0; i < REGION_ADMIN_SUFFIXES.length; i += 1) {
      var suffix = REGION_ADMIN_SUFFIXES[i];
      if (rest.indexOf(suffix) === 0) {
        var after = endIndex + suffix.length;
        if (after >= text.length || !regionIsHangul(text.charAt(after))) {
          return after;
        }
      }
    }
    return regionIsHangul(text.charAt(endIndex)) ? -1 : endIndex;
  }

  // '전남광주통합특별시'는 뒤의 시·군·구 이름으로 광주/전남을 나눕니다(공식 주소 기준).
  function combinedRegionKey(text, endIndex) {
    var rest = text.slice(endIndex).trim();
    if (/^(동구|서구|남구|북구|광산구)(?:\s|$)/.test(rest)) {
      return "광주";
    }
    if (/^[가-힣]+(?:시|군)(?:\s|$)/.test(rest)) {
      return "전남";
    }
    return "광주";
  }

  // 글자 맨 앞에서 시작하는 지역 표기만 찾습니다(부분 글자 판정 금지).
  function regionMatchAtStart(text, options) {
    var opts = options || {};
    var t = String(text == null ? "" : text).trim();
    if (t === "") {
      return null;
    }
    var combined = "전남광주통합특별시";
    if (t.indexOf(combined) === 0) {
      var combinedEnd = regionWordEnd(t, combined.length);
      if (combinedEnd >= 0) {
        return { key: combinedRegionKey(t, combinedEnd), end: combinedEnd };
      }
    }
    for (var i = 0; i < REGION_FULL_NAME_PREFIXES.length; i += 1) {
      var prefix = REGION_FULL_NAME_PREFIXES[i][0];
      if (t.indexOf(prefix) === 0) {
        var fullEnd = regionWordEnd(t, prefix.length);
        if (fullEnd >= 0) {
          return { key: REGION_FULL_NAME_PREFIXES[i][1], end: fullEnd };
        }
      }
    }
    for (var j = 0; j < REGION_BASE_KEYS.length; j += 1) {
      var baseKey = REGION_BASE_KEYS[j];
      if (t.indexOf(baseKey) === 0) {
        var baseEnd = regionWordEnd(t, baseKey.length);
        if (baseEnd >= 0) {
          return { key: baseKey, end: baseEnd };
        }
      }
    }
    if (t.indexOf(REGION_OVERSEAS_KEY) === 0) {
      var overseasEnd = regionWordEnd(t, REGION_OVERSEAS_KEY.length);
      if (overseasEnd >= 0) {
        return { key: REGION_OVERSEAS_KEY, end: overseasEnd };
      }
    }
    if (!opts.skipCityAliases) {
      var aliases = Object.keys(REGION_CITY_ALIASES);
      for (var k = 0; k < aliases.length; k += 1) {
        var alias = aliases[k];
        var aliasKey = REGION_CITY_ALIASES[alias];
        if (opts.skipOverseasAliases && aliasKey === REGION_OVERSEAS_KEY) {
          continue;
        }
        if (t.indexOf(alias) === 0) {
          var aliasEnd = regionWordEnd(t, alias.length);
          if (aliasEnd >= 0) {
            return { key: aliasKey, end: aliasEnd };
          }
        }
      }
    }
    return null;
  }

  function baseRegionKey(text) {
    var hit = regionMatchAtStart(text, {});
    return hit ? hit.key : "";
  }

  // 한 칸 전체가 지역 이름만 적힌 표기인지 봅니다(예: '서울', '경기', '서울특별시').
  function isPureRegionCell(text) {
    var t = String(text == null ? "" : text).trim();
    if (t === "") {
      return false;
    }
    var hit = regionMatchAtStart(t, {});
    return !!(hit && hit.end >= t.length);
  }

  // 장소 표기("공연장 · 지역")에서 지역 칸만 읽습니다.
  function regionCellFromPlaceText(placeText) {
    var raw = String(placeText == null ? "" : placeText).trim();
    if (raw === "") {
      return null;
    }
    var parts = raw.split(" · ");
    if (parts.length > 1) {
      for (var i = 0; i < parts.length; i += 1) {
        var cell = parts[i].trim();
        var hit = regionMatchAtStart(cell, {});
        if (hit) {
          return { key: hit.key, text: cell };
        }
      }
      return null;
    }
    // ' · '가 없어도 쉼표 뒤에 지역 이름만 따로 적힌 경우(예: '..., 마카오')는 지역 칸으로 봅니다.
    if (raw.indexOf(", ") !== -1) {
      var commaParts = raw.split(", ");
      var tail = commaParts[commaParts.length - 1].trim();
      if (isPureRegionCell(tail)) {
        var tailHit = regionMatchAtStart(tail, {});
        if (tailHit) {
          return { key: tailHit.key, text: tail };
        }
      }
    }
    return null;
  }

  // 공연장 이름은 ' · ' 앞의 장소 칸입니다. 첫 칸이 지역 이름뿐일 때만 다음 칸을 씁니다.
  function venueNameFromPlaceText(placeText) {
    var raw = String(placeText == null ? "" : placeText);
    if (raw.trim() === "") {
      return "";
    }
    var parts = raw
      .split(" · ")
      .map(function (part) {
        return part.trim();
      })
      .filter(function (part) {
        return part !== "";
      });
    if (parts.length === 0) {
      return "";
    }
    var venue = parts[0];
    if (parts.length > 1 && isPureRegionCell(parts[0])) {
      venue = parts[1];
    }
    if (venue === "장소 미확인" || venue.indexOf("미확인") !== -1) {
      return "";
    }
    return venue;
  }

  // ③ 공식 상세·공통 상세의 공연장 주소 맨 앞 시·도.
  function eventAddressRegionKey(eventId) {
    if (!eventId || typeof window === "undefined" || !window) {
      return "";
    }
    var tables = [window.GUIDE_EVENT_OFFICIAL_DETAILS, window.GUIDE_EVENT_DETAILS];
    for (var i = 0; i < tables.length; i += 1) {
      var table = tables[i];
      if (!table || typeof table !== "object") {
        continue;
      }
      var row = table[eventId];
      var venue = row && row.venue;
      var address = venue && venue.address;
      if (Array.isArray(address)) {
        address = address.join(" ");
      }
      if (!address) {
        continue;
      }
      var hit = regionMatchAtStart(String(address).trim(), {});
      if (hit) {
        return hit.key;
      }
    }
    return "";
  }

  // ① region 값 -> ② 장소 표기의 지역 칸 -> ③ 공식 주소 앞 시·도.
  function eventDirectRegionInfo(event) {
    if (!event) {
      return null;
    }
    var regionText = String(event.region == null ? "" : event.region).trim();
    if (regionText) {
      var regionHit = regionMatchAtStart(regionText, {});
      if (regionHit) {
        return { key: regionHit.key, text: regionText };
      }
    }
    var placeCell = regionCellFromPlaceText(event.placeText);
    if (placeCell) {
      return { key: placeCell.key, text: placeCell.text };
    }
    var addressKey = eventAddressRegionKey(event.id);
    if (addressKey) {
      return { key: addressKey, text: regionLabel(addressKey) };
    }
    return null;
  }

  // ④ 같은 공연장 이름의 다른 행사에서 ①~③으로 확인된 지역(서로 다르면 쓰지 않음).
  var regionVenueIndex = null;
  var regionVenueIndexSource = null;
  var regionVenueIndexLength = -1;

  function regionVenueRegionMap() {
    if (typeof ALL_EVENTS_FULL === "undefined" || !Array.isArray(ALL_EVENTS_FULL)) {
      return null;
    }
    if (
      regionVenueIndex &&
      regionVenueIndexSource === ALL_EVENTS_FULL &&
      regionVenueIndexLength === ALL_EVENTS_FULL.length
    ) {
      return regionVenueIndex;
    }
    var sets = {};
    ALL_EVENTS_FULL.forEach(function (event) {
      if (!event) {
        return;
      }
      var venue = venueNameFromPlaceText(event.placeText);
      if (!venue || venue.indexOf("미확인") !== -1) {
        return;
      }
      var direct = eventDirectRegionInfo(event);
      if (!direct || !direct.key || direct.key === "unknown") {
        return;
      }
      if (!sets[venue]) {
        sets[venue] = {};
      }
      sets[venue][direct.key] = true;
    });
    var map = {};
    Object.keys(sets).forEach(function (venue) {
      var keys = Object.keys(sets[venue]);
      if (keys.length === 1) {
        map[venue] = keys[0];
      }
    });
    regionVenueIndex = map;
    regionVenueIndexSource = ALL_EVENTS_FULL;
    regionVenueIndexLength = ALL_EVENTS_FULL.length;
    return map;
  }

  // ⑤ 제목에 따로 적힌 지역 표시: '[서울]', ' - 대전', 제목 맨 끝 낱말 '대전'.
  function titleRegionKey(title) {
    var text = String(title == null ? "" : title);
    if (text.trim() === "") {
      return "";
    }
    var bracket = /\[([^\]]+)\]/g;
    var match;
    while ((match = bracket.exec(text)) !== null) {
      var bracketHit = regionMatchAtStart(match[1], { skipOverseasAliases: true });
      if (bracketHit) {
        return bracketHit.key;
      }
    }
    var dash = /(?:^|\s)[-–—]\s+([^\s]+)/g;
    while ((match = dash.exec(text)) !== null) {
      var dashToken = match[1].replace(/^[\[(]+|[\]).,。]+$/g, "");
      var dashHit = regionMatchAtStart(dashToken, { skipOverseasAliases: true });
      if (dashHit) {
        return dashHit.key;
      }
    }
    var tokens = text.trim().split(/\s+/);
    var lastToken = tokens.length ? tokens[tokens.length - 1] : "";
    lastToken = lastToken.replace(/^[\[(]+|[\]).,。]+$/g, "");
    // '크리스마스 파리'·'인어 공주'처럼 작품 이름의 끝말일 수 있어 시·도 이름만 인정합니다.
    var endHit = regionMatchAtStart(lastToken, { skipCityAliases: true });
    if (endHit && endHit.end >= lastToken.length) {
      return endHit.key;
    }
    return "";
  }

  // ⑥ 마지막으로 공연장 이름 속 지역 낱말. 외국 도시 이름은 부분 글자로 판정하지 않습니다.
  function venueNameRegionKey(venueName) {
    var text = String(venueName == null ? "" : venueName).trim();
    if (text === "") {
      return "";
    }
    var words = text.split(/[\s,./()[\]{}·:;|&+~'"“”‘’\-–—]+/);
    for (var i = 0; i < words.length; i += 1) {
      var word = words[i];
      if (!word) {
        continue;
      }
      var hit = regionMatchAtStart(word, { skipOverseasAliases: true });
      if (hit && hit.end >= word.length) {
        return hit.key;
      }
    }
    return "";
  }

  // 지역 근거 자료가 모두 준비됐을 때만 행사별 결과를 굳혀 둡니다.
  function regionInfoCacheReady() {
    if (typeof ALL_EVENTS_FULL === "undefined" || !Array.isArray(ALL_EVENTS_FULL)) {
      return false;
    }
    if (typeof window === "undefined" || !window) {
      return false;
    }
    if (typeof window.GUIDE_EVENT_OFFICIAL_DETAILS === "undefined") {
      return false;
    }
    if (typeof window.GUIDE_EVENT_DETAILS === "undefined") {
      return false;
    }
    return true;
  }

  function computeEventRegionInfo(event) {
    var info = {
      key: "unknown",
      text: regionLabel("unknown"),
      venue: venueNameFromPlaceText(event && event.placeText)
    };
    if (!event) {
      return info;
    }
    var direct = eventDirectRegionInfo(event);
    if (direct && direct.key) {
      info.key = direct.key;
      info.text = direct.text || regionLabel(direct.key);
      return info;
    }
    var venue = info.venue;
    if (venue) {
      var venueMap = regionVenueRegionMap();
      if (venueMap && venueMap[venue]) {
        info.key = venueMap[venue];
        info.text = regionLabel(info.key);
        return info;
      }
    }
    var titleKey = titleRegionKey(event.title);
    if (titleKey) {
      info.key = titleKey;
      info.text = regionLabel(titleKey);
      return info;
    }
    var venueKey = venueNameRegionKey(venue);
    if (venueKey) {
      info.key = venueKey;
      info.text = regionLabel(venueKey);
      return info;
    }
    return info;
  }

  // 행사의 지역·장소를 자료 표기에서만 도출합니다(추정 생성 금지).
  // 결과는 행사별로 한 번만 계산해 재사용합니다(자료가 준비되기 전에는 굳혀 두지 않음).
  function eventRegionInfo(event) {
    if (!event) {
      return { key: "unknown", text: regionLabel("unknown"), venue: "" };
    }
    if (event.__guideRegionInfo !== undefined) {
      return event.__guideRegionInfo;
    }
    var info = computeEventRegionInfo(event);
    if (!regionInfoCacheReady()) {
      return info;
    }
    try {
      Object.defineProperty(event, "__guideRegionInfo", {
        value: info,
        enumerable: false,
        configurable: true,
        writable: true
      });
    } catch (e) {
      event.__guideRegionInfo = info;
    }
    return info;
  }

  function eventVenueName(event) {
    return eventRegionInfo(event).venue;
  }

  function dateToUtcMs(iso) {
    if (!isIsoDate(iso)) {
      return null;
    }
    var parts = iso.split("-");
    return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function isoFromUtcMs(ms) {
    var d = new Date(ms);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return (
      String(y) +
      "-" +
      String(m).padStart(2, "0") +
      "-" +
      String(day).padStart(2, "0")
    );
  }

  // '오늘'·'이번 주말'·'이번 달'의 시작·끝(YYYY-MM-DD). 오늘은 한국 날짜 기준입니다.
  // 주제별 묶음에서도 같은 계산을 쓰도록 값과 기준일을 직접 받는 도우미를 둡니다.
  function scheduleDateBoundsFor(value, todayInput) {
    var today = todayInput || todayKstIso();
    var todayMs = dateToUtcMs(today);
    if (todayMs === null) {
      return null;
    }
    if (value === "today") {
      return { start: today, end: today };
    }
    if (value === "weekend") {
      var dow = new Date(todayMs).getUTCDay(); // 0=일, 6=토
      var saturdayOffset;
      if (dow === 0) {
        saturdayOffset = -1;
      } else if (dow === 6) {
        saturdayOffset = 0;
      } else {
        saturdayOffset = 6 - dow;
      }
      var start = todayMs + saturdayOffset * 86400000;
      return { start: isoFromUtcMs(start), end: isoFromUtcMs(start + 86400000) };
    }
    if (value === "month") {
      var parts = today.split("-");
      var year = Number(parts[0]);
      var month = Number(parts[1]);
      var first = Date.UTC(year, month - 1, 1);
      var last = Date.UTC(year, month, 0);
      return { start: isoFromUtcMs(first), end: isoFromUtcMs(last) };
    }
    return null;
  }

  function scheduleDateBounds() {
    return scheduleDateBoundsFor(state.scheduleDate);
  }

  function eventMatchesDateBounds(event, bounds) {
    if (!bounds) {
      return true;
    }
    var start = kstDate(event && event.startDate) || kstDate(event && event.endDate);
    var end = kstDate(event && event.endDate) || start;
    if (!start) {
      return false;
    }
    return start <= bounds.end && end >= bounds.start;
  }

  // 날짜 조건: 확인된 시작·종료일이 선택 범위와 겹치는지 봅니다.
  // 날짜 미확인 행사는 '전체 일정'에서만 통과합니다(임의 날짜를 만들지 않음).
  function eventMatchesScheduleDate(event) {
    return eventMatchesDateBounds(event, scheduleDateBounds());
  }

  function eventMatchesScheduleRegion(event) {
    if (state.scheduleRegion === "all") {
      return true;
    }
    return eventRegionInfo(event).key === state.scheduleRegion;
  }

  // 2026-12-19: 연극 화면 전용 '극장' 조건(전체 극장/소극장).
  //  - 소극장 판정은 두 가지만 씁니다(추정 금지).
  //    ① 장소 이름에 '소극장'이 들어 있는 경우
  //    ② 다른 작업에서 채우는 소극장 명단(window.GUIDE_UPDATES.smallTheaterVenues)에
  //       장소 이름이 있는 경우 (지금은 비어 있어도 이 필터는 정상 동작합니다)
  //  - 장소 이름은 앞뒤 공백과 ' · 서울' 같은 뒤쪽 지역 표기를 떼고 비교합니다.
  function normalizeVenueKey(name) {
    var t = String(name || "");
    var cut = t.indexOf(" · ");
    if (cut !== -1) {
      t = t.slice(0, cut);
    }
    return t.replace(/\s+/g, " ").trim();
  }

  function smallTheaterVenueSet() {
    var set = {};
    try {
      var updates = window.GUIDE_UPDATES;
      var list = updates && updates.smallTheaterVenues;
      if (list && typeof list === "object") {
        Object.keys(list).forEach(function (key) {
          var norm = normalizeVenueKey(key);
          if (norm) {
            set[norm] = true;
          }
        });
      }
    } catch (err) {
      set = {};
    }
    return set;
  }

  function isSmallTheaterEvent(event) {
    var venue = normalizeVenueKey(eventRegionInfo(event).venue);
    if (!venue) {
      return false;
    }
    if (venue.indexOf("소극장") !== -1) {
      return true;
    }
    return smallTheaterVenueSet()[venue] === true;
  }

  function eventMatchesScheduleTheater(event) {
    if (state.scheduleTheater !== "small") {
      return true;
    }
    return isSmallTheaterEvent(event);
  }

  // 공식 일정에서 확인된 오픈·마감·발표 항목만 돌려줍니다(추정 없음).
  function eventCollectionItems(event) {
    if (!event || typeof window.guideScheduleCollectionItems !== "function") {
      return [];
    }
    try {
      return window.guideScheduleCollectionItems(event) || [];
    } catch (err) {
      return [];
    }
  }

  function isoPlusDays(iso, days) {
    var ms = dateToUtcMs(iso);
    if (ms === null) {
      return "";
    }
    return isoFromUtcMs(ms + days * 86400000);
  }

  // 앞으로 다가오는 공식 오픈·마감·발표 일정(오늘 포함).
  function upcomingCollectionItems(event, todayIso) {
    var today = todayIso || todayKstIso();
    if (!today) {
      return [];
    }
    return eventCollectionItems(event)
      .filter(function (item) {
        return item && isIsoDate(item.iso) && item.iso >= today;
      })
      .sort(function (a, b) {
        if (a.iso !== b.iso) {
          return a.iso < b.iso ? -1 : 1;
        }
        var am = a.minutes === null || a.minutes === undefined ? 24 * 60 : a.minutes;
        var bm = b.minutes === null || b.minutes === undefined ? 24 * 60 : b.minutes;
        if (am !== bm) {
          return am - bm;
        }
        var order = { open: 0, close: 1, announcement: 2 };
        return (order[a.kind] === undefined ? 9 : order[a.kind]) - (order[b.kind] === undefined ? 9 : order[b.kind]);
      });
  }

  // '오픈 예정': 공식 예매·신청 오픈일이 오늘 이후로 확인된 항목이 있는 행사만.
  function eventHasUpcomingOpen(event, todayIso) {
    return upcomingCollectionItems(event, todayIso).some(function (item) {
      return item.kind === "open";
    });
  }

  // '마감 임박': 공식 마감일이 오늘부터 7일 안(오늘 포함)으로 확인된 항목만. 추정하지 않습니다.
  var CLOSING_SOON_DAYS = 7;
  function eventHasImminentClose(event, todayIso) {
    var today = todayIso || todayKstIso();
    if (!today) {
      return false;
    }
    var end = isoPlusDays(today, CLOSING_SOON_DAYS);
    return eventCollectionItems(event).some(function (item) {
      return item && item.kind === "close" && isIsoDate(item.iso) && item.iso >= today && item.iso <= end;
    });
  }

  // 상황별 빠른 조건(오픈 예정/마감 임박) 판정. 비어 있으면 모든 행사를 통과시킵니다.
  function quickFilterMatches(event) {
    if (state.quickFilter === "openSoon") {
      return eventHasUpcomingOpen(event);
    }
    if (state.quickFilter === "closingSoon") {
      return eventHasImminentClose(event);
    }
    return true;
  }

  // 홈/분류의 날짜·지역 조건과 종료 행사 제외를 한곳에서 적용합니다.
  // (종료된 행사는 탐색 결과에서 제외하고, 상세 주소는 기존처럼 열 수 있습니다.)
  function eventMatchesScheduleFilters(event) {
    if (!event) {
      return false;
    }
    if (eventStatus(event) === "ended") {
      return false;
    }
    if (!eventMatchesScheduleDate(event)) {
      return false;
    }
    if (!quickFilterMatches(event)) {
      return false;
    }
    if (!eventMatchesScheduleTheater(event)) {
      return false;
    }
    return eventMatchesScheduleRegion(event);
  }

  // 일정 목록의 그룹 제목(진행중/날짜 시작/시작일 미확인)을 현재 언어로 표시합니다.
  function scheduleGroupLabel(group) {
    if (!group) {
      return "";
    }
    if (group.key === "ongoing") {
      return statusLabelText("ongoing");
    }
    if (group.key === "start-unknown") {
      return tr("startUnknown");
    }
    if (group.key.indexOf("start:") === 0) {
      var iso = group.key.slice(6);
      var dateText = formatLocalizedDate(iso);
      if (dateText) {
        return currentLang() === "ko" ? dateText + " 시작" : dateText;
      }
    }
    return group.label;
  }

  function calendarMonthValue() {    if (/^\d{4}-\d{2}$/.test(String(state.calendarMonth || ""))) {
      return state.calendarMonth;
    }
    var today = todayKstIso();
    if (!today) {
      return "";
    }
    return today.slice(0, 7);
  }

  // 달력에서 펼쳐 둔 날짜 선택을 홈/분류 달력 각각에서 지웁니다(필터·월 이동·초기화 때 사용).
  function resetCalendarDaySelections() {
    [homeCalendar, browseCalendar].forEach(function (container) {
      if (container) {
        container.removeAttribute("data-selected-date");
        container.removeAttribute("data-selected-mode");
      }
    });
  }

  function shiftCalendarMonth(delta) {
    var ym = calendarMonthValue();
    if (!ym) {
      return;
    }
    var parts = ym.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1 + delta, 1));
    state.calendarMonth = isoFromUtcMs(date.getTime()).slice(0, 7);
    resetCalendarDaySelections();
    renderHome();
    renderList();
  }

  // 월별 달력: 날짜가 확인된 일정을 시작일(또는 이번 달에 걸친 날짜)에 배치합니다.
  function buildScheduleCalendar(container, events, listTitle) {
    if (!container) {
      return;
    }
    container.innerHTML = "";
    var ym = calendarMonthValue();
    if (!ym) {
      return;
    }
    var year = Number(ym.split("-")[0]);
    var month = Number(ym.split("-")[1]);
    var firstMs = Date.UTC(year, month - 1, 1);
    var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    var firstDow = new Date(firstMs).getUTCDay();

    var head = document.createElement("div");
    head.className = "schedule-calendar-head";
    var prev = document.createElement("button");
    prev.type = "button";
    prev.className = "calendar-nav-btn";
    prev.setAttribute("aria-label", tr("prevMonth"));
    prev.textContent = "‹";
    prev.addEventListener("click", function () {
      shiftCalendarMonth(-1);
    });
    var title = document.createElement("p");
    title.className = "schedule-calendar-title";
    title.textContent = formatLocalizedMonth(ym);
    var next = document.createElement("button");
    next.type = "button";
    next.className = "calendar-nav-btn";
    next.setAttribute("aria-label", tr("nextMonth"));
    next.textContent = "›";
    next.addEventListener("click", function () {
      shiftCalendarMonth(1);
    });
    head.appendChild(prev);
    head.appendChild(title);
    head.appendChild(next);
    container.appendChild(head);

    // 이번 달에 표시할 이벤트를 날짜별로 묶습니다.
    var byDay = {};
    var monthStart = isoFromUtcMs(firstMs);
    var monthEnd = isoFromUtcMs(firstMs + (daysInMonth - 1) * 86400000);
    (events || []).forEach(function (event) {
      var start = kstDate(event && event.startDate);
      var end = kstDate(event && event.endDate) || start;
      if (!start) {
        return;
      }
      var dayIso = "";
      if (start >= monthStart && start <= monthEnd) {
        dayIso = start;
      } else if (end >= monthStart && end <= monthEnd) {
        dayIso = end;
      } else if (start < monthStart && end > monthEnd) {
        dayIso = monthStart;
      }
      if (!dayIso) {
        return;
      }
      if (!byDay[dayIso]) {
        byDay[dayIso] = [];
      }
      byDay[dayIso].push(event);
    });

    var CALENDAR_VISIBLE_EVENTS = 2;
    var panelId = (container.id || "schedule-calendar") + "-day-panel";
    var panelTitleId = panelId + "-title";
    var selectedIso = String(container.getAttribute("data-selected-date") || "");
    if (selectedIso && !(byDay[selectedIso] && byDay[selectedIso].length > 0)) {
      container.removeAttribute("data-selected-date");
      container.removeAttribute("data-selected-mode");
      selectedIso = "";
    }
    var isNarrowCalendar =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 760px)").matches;

    // 날짜를 누르면 그 날짜의 전체 일정을, "+N건"을 누르면 표시되지 않은 남은 N건만 펼칩니다.
    // 같은 날짜·같은 보기를 다시 누르면 접고, 다른 날짜/보기를 누르면 그 내용으로 바꿉니다.
    function toggleCalendarDay(iso, mode) {
      if (!iso) {
        return;
      }
      var picked = byDay[iso] || [];
      if (picked.length === 0) {
        return;
      }
      var wantedMode =
        mode === "more" && picked.length > CALENDAR_VISIBLE_EVENTS ? "more" : "all";
      var wasSelected =
        container.getAttribute("data-selected-date") === iso &&
        String(container.getAttribute("data-selected-mode") || "all") === wantedMode;
      if (wasSelected) {
        container.removeAttribute("data-selected-date");
        container.removeAttribute("data-selected-mode");
      } else {
        container.setAttribute("data-selected-date", iso);
        container.setAttribute("data-selected-mode", wantedMode);
      }
      buildScheduleCalendar(container, events, listTitle);
      var target = null;
      if (!wasSelected) {
        target = container.querySelector(".schedule-calendar-day-panel");
        if (target) {
          if (typeof headerOffset === "function") {
            target.style.scrollMarginTop = (headerOffset() + 8) + "px";
          }
          if (typeof target.focus === "function") {
            try {
              target.focus({ preventScroll: true });
            } catch (err) {
              target.focus();
            }
          }
          if (typeof target.scrollIntoView === "function") {
            target.scrollIntoView({ block: "start" });
          }
        }
        return;
      }
      // 닫을 때는 연 버튼(더보기로 열었으면 더보기, 전체 목록이면 날짜)으로 초점을 돌려줍니다.
      var cells = container.querySelectorAll(".schedule-calendar-cell[data-date]");
      for (var i = 0; i < cells.length; i += 1) {
        if (cells[i].getAttribute("data-date") !== iso) {
          continue;
        }
        target = cells[i].querySelector(
          wantedMode === "more" ? ".schedule-calendar-more" : ".schedule-calendar-day"
        );
        if (target && typeof target.focus === "function") {
          try {
            target.focus({ preventScroll: true });
          } catch (err) {
            target.focus();
          }
        }
        break;
      }
    }

    var table = document.createElement("div");
    table.className = "schedule-calendar-grid";
    table.setAttribute("role", "grid");
    table.setAttribute("aria-label", tr("calendarLabel"));
    shortWeekdayLabels().forEach(function (weekday) {
      var cell = document.createElement("div");
      cell.className = "schedule-calendar-weekday";
      cell.setAttribute("role", "columnheader");
      cell.textContent = weekday;
      table.appendChild(cell);
    });

    // 이번 달 1일의 요일만큼 앞을 비웁니다.
    for (var blank = 0; blank < firstDow; blank += 1) {
      var emptyCell = document.createElement("div");
      emptyCell.className = "schedule-calendar-cell is-empty";
      emptyCell.setAttribute("role", "gridcell");
      table.appendChild(emptyCell);
    }
    for (var day = 1; day <= daysInMonth; day += 1) {
      var iso = isoFromUtcMs(firstMs + (day - 1) * 86400000);
      var dayEvents = byDay[iso] || [];
      var isSelected = selectedIso === iso;
      var cell2 = document.createElement("div");
      cell2.className = "schedule-calendar-cell";
      if (dayEvents.length > 0) {
        cell2.className += " has-events";
      }
      if (isSelected) {
        cell2.className += " is-selected";
      }
      if (iso === todayKstIso()) {
        cell2.className += " is-today";
      }
      cell2.setAttribute("role", "gridcell");
      cell2.setAttribute("data-date", iso);
      if (dayEvents.length > 0) {
        cell2.addEventListener("click", function (ev) {
          var clicked = ev.target;
          var moreButton =
            clicked && typeof clicked.closest === "function"
              ? clicked.closest("button.schedule-calendar-more")
              : null;
          var eventLink =
            clicked && typeof clicked.closest === "function"
              ? clicked.closest("a.schedule-calendar-event")
              : null;
          var dateIso = ev.currentTarget.getAttribute("data-date");
          if (eventLink) {
            // 좁은 화면에서는 일정이 6px 점으로만 보이므로 점을 누르면 그 날짜 전체 목록을 엽니다.
            // 넓은 화면에서는 일정 제목 링크 그대로 새 창에서 상세를 엽니다.
            if (isNarrowCalendar) {
              ev.preventDefault();
              toggleCalendarDay(dateIso, "all");
            }
            return;
          }
          // "+N건"을 누르면 표시되지 않은 남은 N건만, 날짜 칸을 누르면 그 날짜 전체를 펼칩니다.
          toggleCalendarDay(dateIso, moreButton ? "more" : "all");
        });
      }
      var dayNumber = document.createElement("button");
      dayNumber.type = "button";
      dayNumber.className = "schedule-calendar-day";
      dayNumber.textContent = String(day);
      var dayLabel = formatLocalizedDate(iso);
      if (dayEvents.length > 0) {
        dayLabel += " " + countText("dayEvents", dayEvents.length);
      }
      dayNumber.setAttribute("aria-label", dayLabel);
      if (dayEvents.length === 0) {
        dayNumber.disabled = true;
      } else {
        dayNumber.setAttribute("aria-expanded", isSelected ? "true" : "false");
        if (isSelected) {
          dayNumber.setAttribute("aria-controls", panelId);
        }
      }
      cell2.appendChild(dayNumber);
      dayEvents.slice(0, CALENDAR_VISIBLE_EVENTS).forEach(function (event) {
        var link = eventDetailLink(event, "schedule-calendar-event");
        link.title = displayTextWithKoreanDates(event.title) || "";
        link.textContent = displayTextWithKoreanDates(event.title) || "";
        cell2.appendChild(link);
      });
      if (dayEvents.length > CALENDAR_VISIBLE_EVENTS) {
        var more = document.createElement("button");
        more.type = "button";
        more.className = "schedule-calendar-more";
        // 화면 폭과 관계없이 표시하지 못한 남은 건수(+N건)를 보여 줍니다.
        more.textContent = tr("moreEvents", {
          value: dayEvents.length - CALENDAR_VISIBLE_EVENTS
        });
        more.setAttribute("aria-expanded", isSelected ? "true" : "false");
        if (isSelected) {
          more.setAttribute("aria-controls", panelId);
        }
        cell2.appendChild(more);
      }
      table.appendChild(cell2);
    }
    container.appendChild(table);

    // 고른 날짜의 일정: "+N건"으로 열면 그 N건만, 날짜로 열면 그 날짜 전체를 펼칩니다.
    if (selectedIso) {
      var selectedDayEvents = byDay[selectedIso] || [];
      var panelMode =
        container.getAttribute("data-selected-mode") === "more" &&
        selectedDayEvents.length > CALENDAR_VISIBLE_EVENTS
          ? "more"
          : "all";
      var selectedEvents =
        panelMode === "more"
          ? selectedDayEvents.slice(CALENDAR_VISIBLE_EVENTS)
          : selectedDayEvents;
      var panel = document.createElement("section");
      panel.className = "schedule-calendar-day-panel";
      panel.id = panelId;
      panel.setAttribute("role", "region");
      panel.setAttribute("tabindex", "-1");
      panel.setAttribute("aria-labelledby", panelTitleId);

      var panelHead = document.createElement("div");
      panelHead.className = "schedule-calendar-day-head";
      var panelTitle = document.createElement("p");
      panelTitle.className = "schedule-calendar-day-title";
      panelTitle.id = panelTitleId;
      panelTitle.appendChild(
        buildTextElement(
          "span",
          "schedule-calendar-day-title-date",
          formatLocalizedDate(selectedIso)
        )
      );
      panelTitle.appendChild(
        buildTextElement(
          "span",
          "schedule-calendar-day-title-count",
          countText("dayEvents", selectedEvents.length)
        )
      );
      panelHead.appendChild(panelTitle);

      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "schedule-calendar-close";
      closeBtn.textContent = tr("closePanel");
      closeBtn.addEventListener("click", function () {
        toggleCalendarDay(selectedIso, panelMode);
      });
      panelHead.appendChild(closeBtn);
      panel.appendChild(panelHead);

      var dayList = document.createElement("ul");
      dayList.className = "schedule-calendar-day-list";
      selectedEvents.forEach(function (event) {
        var li = document.createElement("li");
        var link = eventDetailLink(event, "schedule-calendar-day-link");
        link.appendChild(
          buildTextElement(
            "span",
            "schedule-calendar-day-link-title",
            displayTextWithKoreanDates(event.title) || ""
          )
        );
        var metaParts = [formatLocalizedDateRange(event)];
        var placeText = localizePlaceText(event.placeText || "");
        if (placeText && placeText !== tr("unknownPlace")) {
          metaParts.push(placeText);
        }
        link.appendChild(
          buildTextElement(
            "span",
            "schedule-calendar-day-link-meta",
            metaParts
              .filter(function (part) {
                return !!part;
              })
              .join(" · ")
          )
        );
        li.appendChild(link);
        dayList.appendChild(li);
      });
      panel.appendChild(dayList);
      container.appendChild(panel);
    }

    // 날짜 미확인 일정: 조건에 포함된 경우에만 별도 목록으로 보여 줍니다.
    var unknown = (events || []).filter(function (event) {
      return !isIsoDate(event.startDate) && !isIsoDate(event.endDate);
    });
    if (unknown.length > 0) {
      var unknownBox = document.createElement("div");
      unknownBox.className = "schedule-calendar-unknown";
      unknownBox.appendChild(
        buildTextElement("p", "schedule-calendar-unknown-title", tr("noDateEvents"))
      );
      var ul = document.createElement("ul");
      unknown.forEach(function (event) {
        var li = document.createElement("li");
        var a = eventDetailLink(event, "");
        a.textContent = displayTextWithKoreanDates(event.title) || "";
        li.appendChild(a);
        ul.appendChild(li);
      });
      unknownBox.appendChild(ul);
      container.appendChild(unknownBox);
    }
    void listTitle;
  }

  // 목록/달력 표시 상태를 HTML 버튼과 영역에 반영합니다.
  function applyScheduleView() {
    var isCalendar = state.scheduleView === "calendar";
    Array.prototype.forEach.call(
      document.querySelectorAll(".view-toggle-btn[data-view-mode]"),
      function (btn) {
        var active = btn.getAttribute("data-view-mode") === state.scheduleView;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      }
    );
    if (homeCalendar) {
      homeCalendar.hidden = !isCalendar;
    }
    if (browseCalendar) {
      browseCalendar.hidden = !isCalendar;
    }
    if (homeEventList) {
      homeEventList.hidden = isCalendar;
    }
    if (eventList) {
      eventList.hidden = isCalendar;
    }
    if (eventSummaryArea) {
      eventSummaryArea.hidden = isCalendar;
    }
    if (isCalendar && homeEventMore) {
      homeEventMore.hidden = true;
    }
    if (isCalendar) {
      if (emptyMessage) {
        emptyMessage.hidden = true;
      }
      if (expiredMessage) {
        expiredMessage.hidden = true;
      }
      if (upcomingMessage) {
        upcomingMessage.hidden = true;
      }
    }
  }

  // 공연장 목록: 실제 행사가 있는 공연장만, 지역 → 장소 이름 순서로 묶습니다.
  function venueGroups() {
    var groups = {};
    ALL_EVENTS.forEach(function (event) {
      if (!isEventVisible(event) || eventStatus(event) === "ended") {
        return;
      }
      var info = eventRegionInfo(event);
      if (!info.venue) {
        return;
      }
      var name = info.venue;
      if (!groups[name]) {
        groups[name] = { name: name, region: info.key, regionText: info.text, events: [] };
      } else if (groups[name].region === "unknown" && info.key !== "unknown") {
        groups[name].region = info.key;
        groups[name].regionText = info.text;
      }
      groups[name].events.push(event);
    });
    var list = Object.keys(groups)
      .map(function (key) {
        return groups[key];
      })
      .filter(function (group) {
        if (state.scheduleRegion !== "all" && group.region !== state.scheduleRegion) {
          return false;
        }
        var q = normalizeQuery(state.query);
        if (q !== "") {
          var haystack = normalizeQuery(
            group.name + " " + group.regionText + " " + regionLabel(group.region)
          );
          if (haystack.indexOf(q) === -1) {
            // 공연장 안의 행사 제목으로도 찾을 수 있게 합니다.
            var byEvent = group.events.some(function (event) {
              return eventMatchesQuery(event, q);
            });
            if (!byEvent) {
              return false;
            }
          }
        }
        group.events = group.events.filter(eventMatchesScheduleFilters);
        return group.events.length > 0;
      });
    list.sort(function (a, b) {
      var ra = a.region === "unknown" ? "zz" : a.region;
      var rb = b.region === "unknown" ? "zz" : b.region;
      if (ra !== rb) {
        return ra < rb ? -1 : 1;
      }
      return a.name.localeCompare(b.name, "ko");
    });
    return list;
  }

  function venueKey(name) {
    return normalizeQuery(name);
  }

  function renderVenueArea() {
    if (!venueArea) {
      return;
    }
    var isVenueView =
      state.view === "browse" && !state.searchCross && isVenueMajorKey(state.major);
    venueArea.hidden = !isVenueView;
    if (!isVenueView) {
      return;
    }
    venueArea.innerHTML = "";
    var head = document.createElement("div");
    head.className = "venue-head";
    head.appendChild(buildTextElement("h2", "venue-title", tr("venueDirectoryTitle")));
    head.appendChild(buildTextElement("p", "venue-hint", tr("venueSearchHint")));
    venueArea.appendChild(head);

    // 선택한 공연장의 일정 보기
    if (state.venueName) {
      var groupEvents = ALL_EVENTS.filter(function (event) {
        return (
          isEventVisible(event) &&
          eventStatus(event) !== "ended" &&
          eventVenueName(event) === state.venueName &&
          eventMatchesScheduleFilters(event)
        );
      });
      if (state.scheduleRegion !== "all") {
        groupEvents = groupEvents.filter(function (event) {
          return eventRegionInfo(event).key === state.scheduleRegion;
        });
      }
      var qv = normalizeQuery(state.query);
      if (qv !== "") {
        groupEvents = groupEvents.filter(function (event) {
          return eventMatchesQuery(event, qv);
        });
      }
      var back = document.createElement("button");
      back.type = "button";
      back.className = "venue-back";
      back.textContent = "‹ " + tr("backToVenues");
      back.addEventListener("click", function () {
        state.venueName = null;
        renderVenueArea();
      });
      venueArea.appendChild(back);
      var groupHead = document.createElement("div");
      groupHead.className = "venue-detail-head";
      groupHead.appendChild(buildTextElement("h3", "venue-name", state.venueName));
      var sample = groupEvents[0]
        ? eventRegionInfo(groupEvents[0])
        : { text: tr("venueRegionUnknown") };
      groupHead.appendChild(buildTextElement("p", "venue-region", sample.text));
      groupHead.appendChild(
        buildTextElement(
          "p",
          "venue-count",
          countText("venueEventCount", groupEvents.length)
        )
      );
      venueArea.appendChild(groupHead);
      // 2026-12-18 C-5: 공연장 화면에서도 같은 지도 검색 링크·주소 복사를 둡니다.
      if (typeof buildDetailMapRow === "function") {
        var venueMapRow = buildDetailMapRow(state.venueName);
        if (venueMapRow) {
          venueMapRow.classList.add("venue-map-row");
          venueArea.appendChild(venueMapRow);
        }
      }
      var list = document.createElement("ul");
      list.className = "venue-event-list";
      if (groupEvents.length === 0) {
        list.appendChild(buildTextElement("li", "venue-empty", tr("noVenueEvents")));
      } else {
        groupEvents
          .sort(function (a, b) {
            var da = kstDate(a.startDate) || "9999-99-99";
            var db = kstDate(b.startDate) || "9999-99-99";
            return da < db ? -1 : da > db ? 1 : 0;
          })
          .forEach(function (event) {
            var li = document.createElement("li");
            var link = eventDetailLink(event, "");
            link.className = "venue-event-link";
            link.appendChild(
              buildTextElement(
                "span",
                "venue-event-title",
                displayTextWithKoreanDates(event.title) || ""
              )
            );
            link.appendChild(
              buildTextElement(
                "span",
                "venue-event-date",
                formatLocalizedDateRange(event)
              )
            );
            li.appendChild(link);
            list.appendChild(li);
          });
      }
      venueArea.appendChild(list);
      return;
    }

    var groups = venueGroups();
    var count = document.createElement("p");
    count.className = "venue-result-count";
    count.textContent = countText("venueCount", groups.length);
    venueArea.appendChild(count);
    if (groups.length === 0) {
      venueArea.appendChild(buildTextElement("p", "venue-empty", tr("noVenues")));
      return;
    }
    var regionOrder = {};
    groups.forEach(function (group) {
      if (!regionOrder[group.region]) {
        regionOrder[group.region] = [];
      }
      regionOrder[group.region].push(group);
    });
    Object.keys(regionOrder).forEach(function (regionKey) {
      var section = document.createElement("section");
      section.className = "venue-group";
      section.appendChild(
        buildTextElement(
          "h3",
          "venue-group-title",
          regionKey === "unknown" ? tr("venueRegionUnknown") : regionLabel(regionKey)
        )
      );
      var grid = document.createElement("div");
      grid.className = "venue-grid";
      regionOrder[regionKey].forEach(function (group) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "venue-card";
        button.setAttribute("data-venue", group.name);
        button.appendChild(buildTextElement("span", "venue-card-name", group.name));
        button.appendChild(
          buildTextElement(
            "span",
            "venue-card-meta",
            group.regionText + " · " + countText("venueEventCount", group.events.length)
          )
        );
        button.addEventListener("click", function () {
          state.venueName = group.name;
          renderVenueArea();
        });
        grid.appendChild(button);
      });
      section.appendChild(grid);
      venueArea.appendChild(section);
    });
  }

  // ---- 주 검색 추천 목록 ----
  // 한 글자부터 소분류/가수·작품/행사명·날짜를 일치 항목으로 제안합니다.
  // 홈(state.view==="home")에서는 분류를 넘어 장르·가수·작품·행사명을 한 번에 찾습니다.
  function isCrossCategorySearch() {
    // 홈 뷰이거나, 홈 통합 검색으로 입력을 시작한 경우(state.searchCross)에 분류를 넘나듭니다.
    return state.view === "home" || state.searchCross === true;
  }

  function buildSuggestions() {
    if (!suggestionList) {
      return;
    }
    // 홈에서는 분류 제한 없이(전체) 찾고, 분류 뷰에서는 현재 대분류 범위에서 찾습니다.
    var cross = isCrossCategorySearch();
    var major = cross ? { key: "all", kind: "events", label: "전체" } : currentMajor();
    var query = normalizeQuery(state.query);
    suggestionList.innerHTML = "";

    // 검색어가 비면 '찾을 항목' 빈 제목만 노출되지 않도록 추천 영역 전체를 숨깁니다.
    // (입력이 있으면 다시 표시하고 추천 목록/빈 결과 동작은 그대로입니다.)
    var suggestionsBox = document.getElementById("suggestions");
    if (query === "") {
      if (suggestionsBox) {
        suggestionsBox.hidden = true;
      }
      suggestionsEmpty.hidden = true;
      return;
    }
    if (suggestionsBox) {
      suggestionsBox.hidden = false;
    }

    var items = [];
    var seen = {};

    function addItem(item) {
      var dedup = item.type + "|" + item.value;
      if (seen[dedup]) {
        return;
      }
      seen[dedup] = true;
      items.push(item);
    }

    // 분류 축 값 매칭. 분류 뷰면 그 대분류가 지원하는 축 값을, 홈이면 대분류 축 전체를 제안합니다.
    // (2026-11-17: '기타 행사·방송' 하위분류도 제안 목록에 포함합니다.)
    var genreMajors = cross
      ? ["콘서트", "연극", "뮤지컬", "페스티벌", "클래식", "팬미팅", "음악방송", "기타 행사·방송"]
      : [major.key];
    var genreQuery = normalizeGenreName(state.query);
    genreMajors.forEach(function (mk) {
      if (!GENRE_BY_MAJOR[mk]) {
        return;
      }
      genreOptionsForMajor(mk).forEach(function (genre) {
        var gName = normalizeGenreName(genre);
        var g = normalizeQuery(genre);
        var aliasHit = genreQuery !== "" && genreQuery === gName;
        if (aliasHit || g.indexOf(query) !== -1) {
          addItem({
            type: "분류",
            // 표시 라벨만 다듬습니다(팬미팅 미확인/기타 → '기타'). 내부 값(value)은 그대로입니다.
            label: displayAxisLabelForMajor(mk, genre),
            value: genre,
            action: "genre",
            // 항상 이 축을 소유한 대분류로 이동합니다(공연 하드코딩 금지).
            // 그래야 '배우' 같은 팬미팅 축 값이 팬미팅 뷰로 열립니다.
            major: mk
          });
        }
      });
      // 참여방식 추천은 제거했습니다(사용자 요청). 프로그램 축·가수/주체 추천만 남습니다.
    });

    // 팬사인회 특수 제안: '행사 형식'이라 팬미팅 대분류의 특수 필터로 이동합니다.
    // (직업 분야 fanFields 값이 아니므로 분류 축 루프와 분리해 별도로 넣습니다.)
    if (genreMajors.indexOf("팬미팅") !== -1) {
      var fsName = normalizeGenreName(FANSIGN_GENRE_KEY);
      var fsQ = normalizeQuery(FANSIGN_GENRE_KEY);
      var fsAliasHit = genreQuery !== "" && genreQuery === fsName;
      if (fsAliasHit || fsQ.indexOf(query) !== -1 || query.indexOf(fsQ) !== -1) {
        addItem({
          type: "분류",
          label: FANSIGN_GENRE_KEY,
          value: FANSIGN_GENRE_KEY,
          action: "genre",
          major: "팬미팅"
        });
      }
    }


    // 소분류 이름(가수·작품·인물) 매칭.
    if (cross || major.kind === "events" || major.key === "all") {
      var artistScope =
        cross || major.key === "all"
          ? ALL_EVENTS
          : ALL_EVENTS.filter(function (event) {
              return (
                eventMatchesMajorCategory(event, major.key) &&
                eventMatchesGenre(event, state.genre)
              );
            });
      var artistSeen = {};
      artistScope.forEach(function (event) {
        if (event && event.artist && !artistSeen[event.artist]) {
          artistSeen[event.artist] = true;
          if (normalizeQuery(event.artist).indexOf(query) !== -1) {
            addItem({
              type: "공연·인물",
              label: event.artist,
              value: event.artist,
              action: "minor-artist",
              major: tabKeyForEvent(event)
            });
          }
        }
      });
    }

    // 음악방송 공식 신청 안내(가이드) 방송명 매칭 (홈/전체/음악방송에서).
    // 가이드는 행사가 아니므로 '행사' 타입이 아니라 별도 타입으로 제안하고,
    // 클릭 시 음악방송 뷰의 해당 가이드 카드로 이동합니다.
    if (cross || major.key === "all" || major.key === "음악방송" || major.kind === "events") {
      var guideScope = major.key === "음악방송" || cross || major.key === "all" ? true : false;
      if (guideScope) {
        broadcastGuides().forEach(function (guide) {
          // 2026-11-20: '공식 종료' 명시 근거가 있는 안내는 추천에서도 제외합니다(추정 금지).
          if (isGuideOfficiallyEnded(guide)) {
            return;
          }
          var nameHit = guideMatchesSearchQuery(guide, query);
          if (nameHit) {
            addItem({
              type: "음악방송",
              label: guide.broadcastName,
              value: guide.id,
              action: "broadcast-guide",
              major: "음악방송",
              guideId: guide.id
            });
          }
        });
      }
    }

    // 신규 방송·기타 행사 안내(discoveryGuides) 매칭 (홈/전체/음악방송/기타 행사·방송에서).
    // 가이드는 행사가 아니므로 클릭 시 해당 대분류 뷰의 안내 카드로 이동합니다.
    if (cross || major.key === "all" || major.key === "음악방송" || major.key === "기타 행사·방송" || major.kind === "events") {
      discoveryGuides().forEach(function (guide) {
        // 2026-11-20: '공식 종료' 명시 근거가 있는 안내는 추천에서도 제외합니다(추정 금지).
        if (isGuideOfficiallyEnded(guide)) {
          return;
        }
        var gMajor = discoveryGuideMajor(guide);
        // 분류 뷰에서는 그 대분류의 안내만, 홈/전체에서는 전부 제안합니다.
        if (!cross && major.key !== "all" && major.key !== gMajor) {
          return;
        }
        if (guideMatchesSearchQuery(guide, query)) {
          var label = displayTextWithKoreanDates(guide.broadcastName || guide.title || "");
          var gType = gMajor === "음악방송" ? "음악방송" : "행사·방송";
          addItem({
            type: gType,
            label: label + (guide.broadcaster ? " (" + guide.broadcaster + ")" : ""),
            value: guide.id,
            action: "broadcast-guide",
            major: gMajor,
            guideId: guide.id
          });
        }
      });
    }

    // 행사명 매칭 (홈/전체/공연 종류에서).
    // 종료된 행사(종료 다음날부터)는 목록과 같이 추천에서도 숨깁니다.
    if (cross || major.key === "all" || major.kind === "events") {
      ALL_EVENTS.forEach(function (event) {
        if (!event) {
          return;
        }
        if (!isEventVisible(event)) {
          return;
        }
        var hit = eventMatchesQuery(event, query);
        if (
          hit &&
          (cross || eventMatchesMajorCategory(event, major.key)) &&
          (cross || eventMatchesGenre(event, state.genre))
        ) {
          addItem({
            type: "행사",
            label: displayTextWithKoreanDates(event.title),
            value: event.id,
            action: "event",
            major: tabKeyForEvent(event)
          });
        }
      });
    }

    // 상한을 두어 화면을 밀지 않도록 합니다.
    var LIMIT = 20;
    var shown = items.slice(0, LIMIT);

    shown.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "suggestion-item";
      var button = document.createElement("button");
      button.type = "button";
      button.className = "suggestion-btn";
      button.appendChild(buildTextElement("span", "suggestion-type", item.type));
      button.appendChild(buildTextElement("span", "suggestion-label", item.label));
      button.addEventListener("click", function () {
        applySuggestion(item);
      });
      li.appendChild(button);
      suggestionList.appendChild(li);
    });

    if (items.length > LIMIT) {
      suggestionsEmpty.hidden = false;
      suggestionsEmpty.textContent =
        "일치 항목이 " + items.length + "건입니다. 앞 " + LIMIT + "건만 보여줍니다. 검색어를 더 입력하세요.";
    } else {
      suggestionsEmpty.hidden = true;
    }
  }

  function applySuggestion(item) {
    if (!item) {
      return;
    }
    if (item.action === "minor-artist") {
      // 가수·주체 추천: 실제 자료의 출처 대분류로 이동해 그 소분류를 선택합니다.
      // 검색어를 비워 소분류 필터가 검색어와 AND로 겹쳐 결과가 숨는 것을 막습니다.
      var artistMajor = item.major || "콘서트";
      goToCategory(artistMajor, "browse");
      if (searchInput) {
        searchInput.value = "";
      }
      state.query = "";
      setMinorToValue(item.value);
      syncHashFromState(false);
    } else if (item.action === "genre") {
      // 장르 추천 클릭: 검색어를 비우고 장르 버튼 선택으로 전환합니다.
      // 검색어가 남아 있으면 장르 필터와 AND로 겹쳐 일치 행사가 숨을 수 있습니다.
      var genreMajor = item.major || "콘서트";
      if (!GENRE_BY_MAJOR[genreMajor]) {
        genreMajor = "콘서트";
      }
      goToCategory(genreMajor, "browse");
      if (searchInput) {
        searchInput.value = "";
      }
      state.query = "";
      setGenre(item.value);
      syncHashFromState(false);
    } else if (item.action === "broadcast-guide") {
      // 방송·행사 안내 추천: 해당 대분류 뷰로 이동해 공식 안내 카드를 보여줍니다.
      // 일반 가이드를 특정 행사 상세 경로로 만들지 않습니다(가이드는 행사가 아님).
      var guideMajor = item.major === "기타 행사·방송" ? "기타 행사·방송" : "음악방송";
      if (searchInput) {
        searchInput.value = "";
      }
      state.query = "";
      goToCategory(guideMajor, "browse");
      state.genre = "all";
      state.minor = "all";
      renderBroadcastGuides();
      scrollToBroadcastGuide(item.guideId);
      syncHashFromState(false);
    } else if (item.action === "event") {
      // 행사 추천: 실제 자료의 출처 대분류로 이동합니다.
      var eventMajor = item.major || state.major;
      goToCategory(eventMajor, "browse");
      // 만료 행사는 목록 필터가 숨기므로, 표시 가능할 때만 상세로 이동합니다.
      var visible = filterEvents().some(function (event) {
        return event.id === item.value;
      });
      if (visible) {
        selectEvent(item.value);
      } else {
        searchInput.value = item.label;
        state.query = item.label;
        renderAllResults();
      }
      syncHashFromState(false);
    }
  }

  // 분류 뷰로 전환합니다(대분류 변경 시 소분류 초기화 규칙은 setMajor와 동일하게 적용).
  // 홈/유틸리티에서 검색·추천으로 분류로 들어올 때 사용합니다.
  function goToCategory(majorKey, view) {
    var key = MAJOR_GROUPS.some(function (g) {
      return g.key === majorKey;
    })
      ? majorKey
      : "콘서트";
    var isReturnToSameMajor = state.view === "browse" && state.major === key;
    state.view = view || "browse";
    state.major = key;
    // 명시적으로 분류를 고르면 통합(cross) 검색을 끄고 해당 분류 범위로 좁힙니다.
    state.searchCross = false;
    if (!isReturnToSameMajor) {
      state.genre = "all";
      state.minor = "all";
      state.selectedId = null;
      state.browseStatus = "all"; // 2026-11-21: 분류를 바꾸면 상태 필터도 초기화.
      state.sort = "schedule"; // 2026-12-11: 분류를 바꾸면 정렬도 기본 일정순으로.
    }
    if (majorSelect) {
      majorSelect.value = key;
    }
    pendingFocus = null;
    buildMajorButtons();
    syncUtilityButtons();
    applyView();
    applyTheme();
    renderTitlesAndAreas();
    renderAllResults();
  }

  // 소분류 버튼 목록에 값이 있으면 활성화하고, 없으면 해당 값이 소분류가 되도록 대분류를 맞춥니다.
  function setMinorToValue(value) {
    var hasButton = minorButtons().some(function (btn) {
      return btn.getAttribute("data-minor") === value;
    });
    if (hasButton) {
      setMinor(value);
    } else {
      // 소분류에 없으면 검색어로 반영합니다.
      searchInput.value = value;
      state.query = value;
      renderAllResults();
    }
  }

  // ---- 전체 결과 렌더 통합 ----
  function renderAllResults() {
    renderTitlesAndAreas();
    renderSelectedFilters();
    renderBroadcastGuides();
    renderList();
    renderSidebarCount();
    buildSuggestions();
  }

  // 사이드바에 현재 선택한 대분류·검색어·필터 기준 결과 건수를 표시합니다.
  // 본문 목록/안내와 같은 계산 결과를 재사용해 숫자가 어긋나지 않게 합니다.
  //  - 행사: filterEvents() 결과 수(진행중·예정 기준, 본문 목록과 동일)
  //  - 안내: guideSourceForMajor + filterGuidesForMajor 결과 수(행사 건수에 합산하지 않음)
  // 표시는 접힘과 무관하게 사이드 요약 아래에 항상 보입니다(새 머리말을 만들지 않습니다).
  function renderSidebarCount() {
    if (!sidebarCount) {
      return;
    }
    // 유틸리티 뷰(알림/업데이트/안내)에서는 세부 필터가 없으므로 숨깁니다.
    if (state.view !== "browse" && state.view !== "home") {
      sidebarCount.textContent = "";
      return;
    }
    var major = currentMajor();
    var parts = [];

    if (isVenueMajorKey(major.key) && !state.searchCross) {
      sidebarCount.textContent = countText("venueCount", venueGroups().length);
      return;
    }
    if (major.kind === "all") {
      parts.push(countText("eventsCount", filterEvents().length));
    } else {
      var eventCount = filterEvents().length;
      parts.push(countText("eventsCount", eventCount));
      // 음악방송/기타 행사·방송은 실제 회차와 별개로 '공식 안내' 건수를 함께 보여줍니다.
      if (major.key === "음악방송" || major.key === "기타 행사·방송") {
        var guideSource = guideSourceForMajor(major.key);
        var guideCount = filterGuidesForMajor(
          guideSource,
          major.key,
          normalizeQuery(state.query)
        ).length;
        parts.push(tr("guidesCount", { value: guideCount }));
      }
    }

    sidebarCount.textContent = parts.join(" · ");
  }

  // 현재 선택한 추천 분류(대분류 + 축 값 + 하위 값)를 칩으로 보여주고 초기화 버튼을 붙입니다.
  // 선택이 없으면 영역을 숨깁니다. 검색 뷰에서만 표시합니다.
  function renderSelectedFilters() {
    if (!selectedFilters || !selectedChips) {
      return;
    }
    selectedChips.innerHTML = "";
    var major = currentMajor();
    var chips = [];
    if (state.view === "browse" && !state.searchCross && major.kind !== "all") {
      var cls = classificationForMajor(major.key);
      if (cls) {
        if (state.genre !== "all") {
          // 팬사인회는 직업 분야가 아니라 행사 종류(형식)이므로 칩 라벨을 달리 씁니다.
          // 미확인/기타 분야는 화면에서 '기타'로만 표시합니다(내부 값은 그대로).
          var genreLabel =
            state.genre === FANSIGN_GENRE_KEY
              ? "행사 종류: " + state.genre
              : cls.title + ": " + displayAxisLabelForMajor(major.key, state.genre);
          chips.push({ kind: "genre", value: state.genre, label: genreLabel, glyph: genreGlyph(state.genre) });
        }
        if (state.minor !== "all") {
          chips.push({ kind: "minor", value: state.minor, label: cls.minorTitle + ": " + state.minor, glyph: SUB_DEFAULT_GLYPH });
        }
      } else if (state.minor !== "all") {
        chips.push({ kind: "minor", value: state.minor, label: state.minor, glyph: SUB_DEFAULT_GLYPH });
      }
    }
    if (chips.length === 0) {
      selectedFilters.hidden = true;
      return;
    }
    selectedFilters.hidden = false;
    chips.forEach(function (chip) {
      var wrap = document.createElement("span");
      wrap.className = "chip chip-selected";
      wrap.setAttribute("role", "listitem");
      wrap.appendChild(buildIconSpan("chip-icon", chip.glyph));
      wrap.appendChild(buildTextElement("span", "chip-text", chip.label));
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "chip-remove";
      remove.setAttribute("data-remove-kind", chip.kind);
      remove.setAttribute("aria-label", chip.label + " 선택 해제");
      remove.textContent = "×";
      remove.addEventListener("click", function () {
        if (chip.kind === "genre") {
          state.genre = "all";
          state.minor = "all";
          pendingFocus = { kind: "genre", value: chip.value };
        } else {
          state.minor = "all";
          pendingFocus = { kind: "minor", value: chip.value };
        }
        buildMajorButtons();
        restoreFocus();
        applyTheme();
        renderAllResults();
      });
      wrap.appendChild(remove);
      selectedChips.appendChild(wrap);
    });
  }

  // ---- 업데이트 상태와 예약 안내 ----
  function renderUpdateStatus() {
    if (!updateStatusBox) {
      return;
    }
    updateStatusBox.innerHTML = "";
    var u =
      typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES
        ? window.GUIDE_UPDATES
        : null;
    if (!u) {
      updateStatusBox.appendChild(
        buildTextElement("p", "status-line", tr("updateNoData"))
      );
      return;
    }
    var eventCheckedAt =
      u.eventsUpdatedAt || (u.coverage && u.coverage.eventCheckedAt) || "";
    if (eventCheckedAt) {
      updateStatusBox.appendChild(
        buildTextElement(
          "p",
          "status-line",
          tr("updateEventChecked", { value: formatLocalizedDateTime(eventCheckedAt) })
        )
      );
    }
  }

  // ---- 해시 라우터 ----
  // 홈/분류/유틸리티 화면을 주소(#/...)로 구분합니다. Worker/API 변경 없이 순수 클라이언트 라우팅입니다.
  // 프로그램적으로 해시를 바꿀 때 hashchange 재진입을 막기 위한 플래그(루프 방지).
  var suppressHash = false;

  // 대분류 key -> 해시 분류 조각 / 해시 분류 조각 -> 대분류 key
  // 2026-11-21: 공연 5개 탭(콘서트/연극/뮤지컬/페스티벌/클래식)은 각자 독립 주소를 가집니다.
  //  - #/events/concert 은 '콘서트' 대분류입니다(기존 링크 호환 = 콘서트 탭).
  //  - '페스티벌'은 #/events/festival 이며, 옛 #/events/music 도 페스티벌로 호환합니다.
  var NAV_HASH_BY_MAJOR = {
    "콘서트": "#/events/concert",
    "연극": "#/events/theater",
    "뮤지컬": "#/events/musical",
    "팬미팅": "#/events/fanmeeting",
    "음악방송": "#/events/broadcast",
    "페스티벌": "#/events/festival",
    "클래식": "#/events/classic",
    "아동·가족": "#/events/family",
    "전시": "#/events/exhibition",
    "축제·레저": "#/events/leisure",
    "공연장": "#/venues",
    "기타 행사·방송": "#/events/other"
  };
  var MAJOR_BY_HASH_SEGMENT = {
    "concert": "콘서트",
    "theater": "연극",
    "musical": "뮤지컬",
    "fanmeeting": "팬미팅",
    "broadcast": "음악방송",
    "festival": "페스티벌",
    // 옛 #/events/music 은 페스티벌로 호환합니다(2026-11-21 후속).
    "music": "페스티벌",
    "classic": "클래식",
    "family": "아동·가족",
    "exhibition": "전시",
    "leisure": "축제·레저",
    "other": "기타 행사·방송"
  };
  var UTILITY_HASH_BY_VIEW = { push: "#/notifications", updates: "#/updates", collections: "#/collections", saved: "#/saved" };

  // state에 맞는 대표 해시 경로를 만듭니다(홈이면 #/home).
  function currentHashPath() {
    if (state.view === "home") {
      return "#/home";
    }
    if (state.view !== "browse" && UTILITY_HASH_BY_VIEW[state.view]) {
      return UTILITY_HASH_BY_VIEW[state.view];
    }
    // 선택한 행사 상세가 열려 있으면 상세 주소를 우선합니다(직접 열기/새로고침 복원, 통합검색보다 우선).
    if (state.view === "browse" && state.selectedId) {
      var selected = findRoutableEvent(state.selectedId);
      if (selected) {
        return "#/event/" + encodeURIComponent(selected.id);
      }
    }
    // 공연장 화면은 장소 목록 주소를 씁니다.
    if (state.view === "browse" && isVenueMajorKey(state.major)) {
      return "#/venues";
    }
    // 홈 통합 검색(cross)은 특정 분류가 아니므로 중립 검색 주소를 씁니다.
    if (state.searchCross) {
      return "#/search";
    }
    return NAV_HASH_BY_MAJOR[state.major] || "#/events/concert";
  }

  // 해시 문자열을 해석해 state를 갱신합니다. 알 수 없는 해시는 안전하게 홈으로 보냅니다.
  // 반환값: 실제로 인식한 해시인지(미인식이면 홈으로 정규화).
  function applyHashToState(rawHash) {
    var h = (rawHash || "").replace(/^#/, "");
    if (h === "" || h === "/" || h === "/home") {
      // 홈 진입 기본값: 전체 일정 + 진행중·예정. 다른 분류에서 홈으로 돌아올 때만 초기화하고,
      // 홈 안에서 목록↔달력 등을 오갈 때는 사용자가 고른 조건을 유지합니다.
      if (state.view !== "home") {
        state.scheduleDate = "all";
        state.scheduleRegion = "all";
        state.scheduleTheater = "all";
        state.quickFilter = "";
        state.refineQuery = "";
        state.homeStatus = "all";
        state.homeSort = HOME_SORT_DEFAULT;
        state.homeLimit = moreEventsStep();
      }
      state.view = "home";
      state.selectedId = null;
      // 빈 해시/루트는 #/home이 아니어도 홈으로 인식하되, 정규화가 필요하면 false를 반환합니다.
      return h === "/home";
    }
    if (h === "/notifications") { state.view = "push"; state.selectedId = null; state.routeDetailId = null; return true; }
    if (h === "/updates") { state.view = "updates"; state.selectedId = null; state.routeDetailId = null; return true; }
    if (h === "/collections") { state.view = "collections"; state.selectedId = null; state.routeDetailId = null; return true; }
    if (h === "/saved") { state.view = "saved"; state.selectedId = null; state.routeDetailId = null; return true; }
    // 공연장: 실제 자료의 공연장을 지역·장소로 묶어 보는 화면입니다.
    if (h === "/venues") {
      state.view = "browse";
      state.major = "공연장";
      state.searchCross = false;
      state.selectedId = null;
      state.routeDetailId = null;
      state.routeListOnly = true;
      return true;
    }
    // 홈 통합 검색(중립) 주소: 분류를 넘나드는 검색 뷰를 복원합니다.
    if (h === "/search") {
      state.view = "browse";
      state.searchCross = true;
      // 목록 주소로 명시 진입하면 이전 상세는 닫습니다(URL과 상세 패널 일치).
      if (state.selectedId) { state.selectedId = null; state.routeListOnly = true; }
      state.routeDetailId = null;
      return true;
    }
    var m = h.match(/^\/events\/([a-z]+)$/);
    if (m && MAJOR_BY_HASH_SEGMENT[m[1]]) {
      state.view = "browse";
      state.major = MAJOR_BY_HASH_SEGMENT[m[1]];
      state.searchCross = false;
      // 분류 목록 주소로 명시 진입하면 이전 상세는 닫습니다.
      if (state.selectedId) { state.selectedId = null; state.routeListOnly = true; }
      state.routeDetailId = null;
      return true;
    }
    // 행사 상세 직접 열기: #/event/<encodeURIComponent(id)>.
    // 유효하고 표시 기간을 통과한 실제 행사 id만 상세를 엽니다. 없으면 가짜 상세 없이 홈으로.
    var d = h.match(/^\/event\/(.+)$/);
    if (d) {
      var decoded = "";
      try {
        decoded = decodeURIComponent(d[1]);
      } catch (err) {
        decoded = "";
      }
      var detailEvent = findRoutableEvent(decoded);
      if (detailEvent) {
        state.view = "browse";
        state.major = tabKeyForEvent(detailEvent);
        state.searchCross = false;
        state.selectedId = detailEvent.id;
        state.routeDetailId = detailEvent.id;
        recordEventView(detailEvent.id);
        return true;
      }
      // 알 수 없는/만료 행사 id → 상세를 만들지 않고 홈으로 복귀(정규화 대상).
      state.view = "home";
      state.routeDetailId = null;
      return false;
    }
    // 알 수 없는 해시: 안전하게 홈으로.
    state.view = "home";
    return false;
  }

  // 해시 상세 라우트로 열 수 있는 행사만 찾습니다(존재 + 표시 기간 통과).
  // 가짜 상세를 만들지 않기 위해 표시 규칙(isEventVisible)을 통과한 행사만 돌려줍니다.
  function findRoutableEvent(id) {
    if (!id) {
      return null;
    }
    // 2026-11-21: 병합된 중복 항목의 옛 주소(별칭)는 대표 이벤트로 라우팅합니다.
    // 예: naver-play-XXXX 가 기존 nol-/yes24- 대표와 병합되면 aliases 에 담기고,
    // 옛 북마크(#/event/naver-play-XXXX)는 대표 이벤트를 엽니다.
    var wanted = resolveEventAlias(id);
    var found = null;
    ALL_EVENTS_FULL.forEach(function (event) {
      if (event.id === wanted) {
        found = event;
      }
    });
    if (found && isIsoDate(found.endDate) && !isEventVisible(found)) {
      return null;
    }
    return found || null;
  }

  // 별칭(aliases) -> 대표 이벤트 id 로 해석합니다. 별칭이 아니면 입력 id 를 그대로 돌려줍니다.
  // 여러 단계 별칭도 따라가되 무한 루프를 방지합니다.
  function resolveEventAlias(id) {
    if (!id) {
      return id;
    }
    var map = {};
    ALL_EVENTS_FULL.forEach(function (event) {
      (event.aliases || []).forEach(function (a) {
        if (a) {
          map[a] = event.id;
        }
      });
    });
    var cur = id;
    var guard = 0;
    while (map[cur] && guard < 8) {
      cur = map[cur];
      guard += 1;
    }
    return cur;
  }

  // state를 해시에 반영합니다(주소창 동기화). 같은 값이면 아무 일도 하지 않아 history가 늘지 않습니다.
  var lastSyncedHash = null;
  // '바로 전 목록 주소'를 기억해 맨 아래 메뉴 등 주소 이동에서 다른 분류로 갔는지 판정합니다.
  // 상세(#/event/...)는 목록 주소가 아니므로 이 값을 덮지 않습니다.
  var lastListRouteHash = null;

  function hashListRoute(hashValue) {
    var h = String(hashValue == null ? "" : hashValue).replace(/^#/, "");
    if (h === "" || h === "/" || h === "/home") {
      return "#/home";
    }
    if (h === "/venues") {
      return "#/venues";
    }
    if (h === "/search") {
      return "#/search";
    }
    var m = h.match(/^\/events\/([a-z]+)$/);
    if (m && MAJOR_BY_HASH_SEGMENT[m[1]]) {
      var majorKey = MAJOR_BY_HASH_SEGMENT[m[1]];
      return NAV_HASH_BY_MAJOR[majorKey] || "#/events/" + m[1];
    }
    return "";
  }

  function syncHashFromState(replace) {
    var target = currentHashPath();
    var targetListRoute = hashListRoute(target);
    if (window.location.hash === target) {
      if (targetListRoute) {
        lastListRouteHash = targetListRoute;
      }
      return;
    }
    suppressHash = true;
    lastSyncedHash = target;
    if (targetListRoute) {
      lastListRouteHash = targetListRoute;
    }
    if (replace && window.history && window.history.replaceState) {
      window.history.replaceState(null, "", target);
    } else {
      window.location.hash = target;
    }
    suppressHash = false;
  }

  // ---- 상단 분류 탭 dropdown (header 하단 overlay) ----
  // 각 분류 탭을 누르면 목록으로 바로 가지 않고 아래 카드가 먼저 열립니다.
  // 홈은 기존 링크 그대로이며, 이 dropdown은 클릭 중심으로 동작합니다(hover만으로 열지 않음).
  // 상단 탭은 이제 popup(dropdown)을 열지 않습니다. 탭을 누르면 그 대분류의
  // "본문(검색뷰) + 사이드바 세부 필터"가 바로 열립니다. (요구: 직접 열기, 드롭다운 금지)
  // 같은 탭을 다시 누르면 그 분류의 전체 목록으로 초기화하고 사이드바를 엽니다.

  // 하위 메뉴/전체 보기 공통: 이전 검색어·선택 잔재 없이 부모 분류 검색뷰로 초기화합니다.
  // 같은 해시여도 항상 실행되며(호출측), 대분류가 같아도 이전 genre/minor/query를 지웁니다.
  function resetNavBrowseState(majorKey, keepConditions) {
    state.view = "browse";
    state.major = majorKey;
    state.searchCross = false;
    state.genre = "all";
    state.minor = "all";
    state.selectedId = null;
    state.query = "";
    state.venueName = null;
    state.browseStatus = "all"; // 2026-11-21: 탭 이동/재클릭 시 상태 필터도 초기화.
    state.sort = "schedule"; // 2026-12-11: 탭 이동/재클릭 시 정렬도 기본 일정순으로.
    state.refineQuery = "";
    // 2026-12-19 추가 지시 3: 대분류를 누르면 그 화면의 조건(기간·지역·극장·상황별·주제)이
    //  모두 풀린 '전체 일정'을 보여 줍니다.
    //  - 다만 펼침 목록에서 '오늘'/지역/하위 분류를 고른 경우처럼 방금 정한 조건은 유지합니다
    //    (keepConditions=true). 이때는 기간·지역·극장·상황별·주제를 그대로 둡니다.
    if (!keepConditions) {
      state.scheduleDate = "all";
      state.scheduleRegion = "all";
      state.scheduleTheater = "all";
      state.quickFilter = "";
      state.calendarMonth = "";
      resetCalendarDaySelections();
    }
    // 2026-12-19: 분류를 옮기면 목록은 처음 개수부터 다시 그립니다.
    state.browseLimit = 24;
    // B-2: 분류 이동·재클릭은 목록 조건을 바꾸므로 저장한 복원값을 지웁니다.
    clearListStateForRestore();
    if (isVenueMajorKey(majorKey) && !keepConditions) {
      state.quickFilter = "";
    }
    if (searchInput) {
      searchInput.value = "";
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    if (majorSelect) {
      majorSelect.value = majorKey;
    }
    pendingFocus = null;
    buildMajorButtons();
    buildMajorSelect();
    syncUtilityButtons();
    applyView();
    applyTheme();
    renderTitlesAndAreas();
    renderAllResults();
    // 이전 상세가 남지 않도록 안내문으로 되돌립니다.
    renderDetailPlaceholder();
    syncPrimaryNav();
  }

  // 맨 아래 메뉴 등 주소로 다른 분류 목록에 들어갈 때 상단 메뉴 resetNavBrowseState와 같은 결과를 냅니다.
  function resetBrowseConditionsForRouteMove() {
    state.genre = "all";
    state.minor = "all";
    state.query = "";
    state.venueName = null;
    state.browseStatus = "all";
    state.sort = "schedule";
    state.refineQuery = "";
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.quickFilter = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    state.browseLimit = 24;
    clearListStateForRestore();
    if (searchInput) {
      searchInput.value = "";
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
  }

  // 대분류를 직접 엽니다(드롭다운 없음). 탭 클릭/같은 탭 재클릭 모두 이 경로를 씁니다.
  //  - 이전 검색어/선택을 지우고 부모 분류 검색뷰로 초기화(같은 분류 재클릭도 전체 목록으로 초기화)
  //  - 사이드바(세부 필터)를 엽니다(모바일 포함)
  //  - 해시를 현재 상태로 맞춥니다.
  //  - 동기 재렌더 뒤 선택된 화면의 맨 위로 되돌립니다(같은 탭 재클릭 포함).
  function applyPrimaryTab(majorKey, keepConditions) {
    resetNavBrowseState(majorKey, keepConditions);
    openSidebar();
    syncHashFromState(false);
    // 분류 탭(다른 분류 이동·같은 탭 재클릭 모두)은 히어로를 지나쳐 스크롤하지 않고
    // 선택된 화면의 맨 위로 돌아갑니다. (요약 클릭·직접 링크·상세·안내 점프는 영향 없음)
    scrollScreenToTop();
  }

  function primaryTabs() {
    return primaryNav ? primaryNav.querySelectorAll(".primary-tab[data-nav]") : [];
  }

  // 2026-11-21: 사이드바 세부 필터(.sidebar-details)는 이제 details/summary가 아니라
  // 항상 보이는 일반 컨테이너입니다(접힘 상태 없음). 그래서 열/닫기 동작이 필요 없습니다.
  // 호출부를 최소 수정으로 유지하기 위해 빈 함수로 둡니다(요소가 없어도 안전).
  function openSidebar() {}

  // 상단 분류 탭: popup 없이 곧바로 해당 대분류 본문 + 사이드바를 엽니다.
  // 같은 탭을 다시 눌러도 전체 목록으로 초기화하고 사이드바를 다시 엽니다.
  function initPrimaryMenus() {
    if (!primaryNav) {
      return;
    }
    Array.prototype.forEach.call(primaryTabs(), function (tab) {
      var key = tab.getAttribute("data-nav");
      // popup(dropdown) 의미를 남기지 않도록 aria-expanded/controls를 정리합니다.
      tab.removeAttribute("aria-expanded");
      tab.removeAttribute("aria-controls");
      tab.addEventListener("click", function (ev) {
        ev.preventDefault();
        applyPrimaryTab(key);
      });
      // <button>은 Enter/Space에서 click이 발생하므로 별도 키 처리는 두지 않습니다(이중 실행 방지).
    });
    // 홈 링크(<a href="#/home">)는 해시 이동 경로를 그대로 두되, 같은 홈을 다시 눌렀을 때
    // (해시가 안 바뀌어 라우터가 안 도는 경우)에도 화면 맨 위로 돌아가게 합니다.
    // 이동 목적지를 바꾸지 않고 포커스도 빼앗지 않습니다.
    Array.prototype.forEach.call(
      primaryNav.querySelectorAll('.primary-link[data-nav="home"]'),
      function (homeLink) {
        homeLink.addEventListener("click", function () {
          scrollScreenToTop();
        });
      }
    );
    closePrimaryMenu();
    // B-6 (2026-12-18): 좁은 화면 가로 탭 줄의 화살표 키 이동을 붙입니다.
    initPrimaryNavArrowKeys();
  }

  // 드롭다운 패널이 남아 있어도 화면에서 숨긴 상태로 유지합니다(더 이상 열지 않음).
  function closePrimaryMenu() {
    if (navDropdown) {
      navDropdown.hidden = true;
    }
  }

  // 상단 가로 메뉴의 active 상태(aria-current)를 현재 뷰/분류에 맞춰 갱신합니다.
  function syncPrimaryNav() {
    if (!primaryNav) {
      return;
    }
    var links = primaryNav.querySelectorAll(".primary-link[data-nav]");
    var activeLink = null;
    Array.prototype.forEach.call(links, function (link) {
      var navKey = link.getAttribute("data-nav");
      var isActive;
      if (navKey === "home") {
        isActive = state.view === "home";
      } else {
        isActive = state.view === "browse" && state.major === navKey;
      }
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "page");
        activeLink = link;
      } else {
        link.removeAttribute("aria-current");
      }
    });
    // B-6 (2026-12-18): 좁은 화면 가로 탭 줄에서 지금 보고 있는 분류가 항상 보이도록
    // 왼쪽으로 매끄럽게 스크롤합니다(세로 스크롤에는 영향 없음).
    if (activeLink && typeof primaryNav.scrollTo === "function" && primaryNav.scrollWidth > primaryNav.clientWidth + 1) {
      var tabLeft = activeLink.offsetLeft;
      var tabRight = tabLeft + activeLink.offsetWidth;
      var viewLeft = primaryNav.scrollLeft;
      var viewRight = viewLeft + primaryNav.clientWidth;
      if (tabLeft < viewLeft + 8 || tabRight > viewRight - 8) {
        var target = Math.max(0, tabLeft - Math.round((primaryNav.clientWidth - activeLink.offsetWidth) / 2));
        try {
          primaryNav.scrollTo({ left: target, behavior: "smooth" });
        } catch (e) {
          primaryNav.scrollLeft = target;
        }
      }
    }
  }

  // B-6 (2026-12-18): 좁은 화면 가로 탭 줄에서 왼쪽/오른쪽 화살표 키로 탭을 옮깁니다.
  //  - 화살표: 이웃 탭으로 초점을 옮기고 그 탭을 바로 엽니다.
  //  - Home/End: 처음/마지막 탭으로 이동합니다.
  //  - Enter/Space는 <button> 기본 동작(click)이 그대로 분류를 엽니다.
  function initPrimaryNavArrowKeys() {
    if (!primaryNav) {
      return;
    }
    primaryNav.addEventListener("keydown", function (ev) {
      var key = ev.key;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") {
        return;
      }
      var tabs = Array.prototype.slice.call(primaryTabs());
      if (!tabs.length) {
        return;
      }
      var current = ev.target && ev.target.closest ? ev.target.closest(".primary-link[data-nav]") : null;
      var index = current ? tabs.indexOf(current) : -1;
      var nextIndex = index;
      if (key === "ArrowLeft") {
        nextIndex = index <= 0 ? 0 : index - 1;
      } else if (key === "ArrowRight") {
        nextIndex = index < 0 ? 0 : Math.min(tabs.length - 1, index + 1);
      } else if (key === "Home") {
        nextIndex = 0;
      } else if (key === "End") {
        nextIndex = tabs.length - 1;
      }
      if (nextIndex < 0 || nextIndex >= tabs.length) {
        return;
      }
      ev.preventDefault();
      var nextTab = tabs[nextIndex];
      nextTab.focus();
      if (typeof nextTab.scrollIntoView === "function") {
        try {
          nextTab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
        } catch (e) {
          nextTab.scrollIntoView(false);
        }
      }
      if (key === "ArrowLeft" || key === "ArrowRight") {
        applyPrimaryTab(nextTab.getAttribute("data-nav"));
      }
    });
  }

  // ---- B-2 (2026-12-18): 목록 → 상세 → 뒤로 가기 시 목록 상태(펼친 개수·스크롤) 복원 ----
  //  상세로 갈 때 그 직전 목록 화면의 상태를 sessionStorage에 저장하고,
  //  뒤로 가기로 같은 목록 주소에 돌아오면 그 값을 되돌립니다.
  //  - 저장 대상: 홈/분류 목록의 '더 보기'로 펼친 개수(homeLimit)와 스크롤 위치, 필터 상태.
  //  - 분류 이동·필터 변경·초기화로 목록이 바뀌면 복원값을 지웁니다(엉뚱한 복원 방지).
  var LIST_STATE_KEY = "guide-list-restore-v1";

  function listRouteKey() {
    if (state.view === "home") {
      return "#/home";
    }
    if (state.view === "browse" && !state.selectedId && !state.routeDetailId) {
      // 상세가 아니라 순수 목록 화면일 때만 목록 키로 봅니다.
      return currentHashPath();
    }
    return "";
  }

  function saveListStateForRestore() {
    var key = listRouteKey();
    if (!key) {
      return;
    }
    var payload = {
      route: key,
      homeLimit: state.homeLimit,
      homeCategory: state.homeCategory,
      homeStatus: state.homeStatus,
      homeSort: state.homeSort,
      scheduleDate: state.scheduleDate,
      scheduleRegion: state.scheduleRegion,
      scheduleTheater: state.scheduleTheater,
      quickFilter: state.quickFilter,
      refineQuery: state.refineQuery,
      query: state.query,
      major: state.major,
      scrollY: typeof window.scrollY === "number" ? window.scrollY : 0
    };
    try {
      window.sessionStorage.setItem(LIST_STATE_KEY, JSON.stringify(payload));
    } catch (err) {
      // 저장이 막힌 환경에서도 화면 동작에는 영향이 없습니다.
    }
  }

  function readListStateForRestore(routeKey) {
    if (!routeKey) {
      return null;
    }
    try {
      var raw = window.sessionStorage.getItem(LIST_STATE_KEY);
      if (!raw) {
        return null;
      }
      var payload = JSON.parse(raw);
      if (payload && payload.route === routeKey) {
        return payload;
      }
    } catch (err) {
      return null;
    }
    return null;
  }

  function clearListStateForRestore() {
    try {
      window.sessionStorage.removeItem(LIST_STATE_KEY);
    } catch (err) {
      // 무시
    }
  }

  // 저장된 목록 상태를 현재 state에 적용하고 스크롤을 되돌립니다.
  function restoreListState(payload) {
    if (!payload) {
      return;
    }
    if (typeof payload.homeLimit === "number" && payload.homeLimit > 0) {
      state.homeLimit = Math.max(payload.homeLimit, typeof moreEventsStep === "function" ? moreEventsStep() : payload.homeLimit);
    }
    if (payload.homeCategory) {
      state.homeCategory = payload.homeCategory;
    }
    if (payload.homeStatus) {
      // 옛 기본값 "active"는 이제 버튼이 없으므로 "전체"로 이어 씁니다.
      state.homeStatus = payload.homeStatus === "active" ? "all" : payload.homeStatus;
    }
    if (payload.homeSort) {
      state.homeSort = payload.homeSort;
    }
    // 2026-12-24: 뒤로 가기에서 지역·기간·극장·상황별 조건과 결과 내 재검색어도 저장 전 값으로 되돌립니다.
    if (typeof payload.scheduleDate === "string" && payload.scheduleDate !== "") {
      state.scheduleDate = payload.scheduleDate;
    }
    if (typeof payload.scheduleRegion === "string" && payload.scheduleRegion !== "") {
      state.scheduleRegion = payload.scheduleRegion;
    }
    if (typeof payload.scheduleTheater === "string") {
      state.scheduleTheater = payload.scheduleTheater;
    }
    if (typeof payload.quickFilter === "string") {
      state.quickFilter = payload.quickFilter;
    }
    if (typeof payload.refineQuery === "string") {
      state.refineQuery = payload.refineQuery;
      if (
        typeof refineSearchInput !== "undefined" &&
        refineSearchInput &&
        (typeof document === "undefined" || document.activeElement !== refineSearchInput)
      ) {
        refineSearchInput.value = payload.refineQuery;
      }
    }
    if (typeof payload.query === "string") {
      state.query = payload.query;
      if (
        typeof searchInput !== "undefined" &&
        searchInput &&
        (typeof document === "undefined" || document.activeElement !== searchInput)
      ) {
        searchInput.value = payload.query;
      }
    }
    if (typeof payload.major === "string" && payload.major) {
      state.major = payload.major;
    }
    // 그리는 함수가 다시 호출되기 전에도 고르는 칸 표시를 되돌린 값과 맞춥니다.
    if (typeof homeDateFilter !== "undefined" && homeDateFilter && typeof state.scheduleDate === "string") {
      homeDateFilter.value = state.scheduleDate;
    }
    if (typeof browseDateFilter !== "undefined" && browseDateFilter && typeof state.scheduleDate === "string") {
      browseDateFilter.value = state.scheduleDate;
    }
    if (typeof homeRegionFilter !== "undefined" && homeRegionFilter && typeof state.scheduleRegion === "string") {
      homeRegionFilter.value = state.scheduleRegion;
    }
    if (typeof browseRegionFilter !== "undefined" && browseRegionFilter && typeof state.scheduleRegion === "string") {
      browseRegionFilter.value = state.scheduleRegion;
    }
    if (typeof browseTheaterFilter !== "undefined" && browseTheaterFilter) {
      browseTheaterFilter.value = state.scheduleTheater === "small" ? "small" : "all";
    }
    // 스크롤은 렌더가 끝난 뒤에 옮깁니다(레이아웃이 잡힌 다음).
    var targetY = typeof payload.scrollY === "number" ? payload.scrollY : 0;
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          if (typeof window.scrollTo === "function") {
            window.scrollTo(0, targetY);
          }
        });
      });
    } else if (typeof window.scrollTo === "function") {
      window.scrollTo(0, targetY);
    }
  }

  // ---- 해시 라우터로 화면 전환 ----
  // 실제 hashchange로 화면이 바뀔 때만(최초 로드 제외) 새 화면이 sticky 헤더 밑에서
  // 의미 있게 시작하도록 최소 스크롤만 합니다. 포커스는 건드리지 않아 검색 캐럿을 보존하고,
  // 스크롤은 해시를 바꾸지 않으므로 라우터 루프가 생기지 않습니다.
  var lastRouteHash = null;
  function routeFromHash() {
    if (suppressHash) {
      return;
    }
    var prevHash = lastRouteHash;
    lastRouteHash = window.location.hash;
    // 프로그램적 동기화(syncHashFromState)로 같은 해시가 되돌아온 경우는
    // state를 다시 해석하지 않습니다(선택/필터 초기화 방지).
    if (lastSyncedHash !== null && window.location.hash === lastSyncedHash) {
      lastSyncedHash = null;
      var syncedListRoute = hashListRoute(window.location.hash);
      if (syncedListRoute) {
        lastListRouteHash = syncedListRoute;
      }
      return;
    }
    lastSyncedHash = null;
    var isFirstRoute = prevHash === null;
    var routeChanged = prevHash !== window.location.hash;
    var prevMajor = state.major;
    var prevView = state.view;
    var incomingListRoute = hashListRoute(window.location.hash);
    var prevListRoute = lastListRouteHash;
    if (prevListRoute === null && prevHash !== null) {
      var prevHashListRoute = hashListRoute(prevHash);
      if (prevHashListRoute) {
        prevListRoute = prevHashListRoute;
      }
    }
    if (!incomingListRoute && prevListRoute) {
      // 상세·유틸리티로 갈 때도 직전 목록 주소는 기억합니다.
      lastListRouteHash = prevListRoute;
    }
    // B-2: 상세(#/event/...)로 이동하기 직전이면, 지금(직전) 목록 화면 상태를 저장합니다.
    // prevHash가 아니라 지금 state가 직전(=아직 새 해시를 해석하기 전) 화면입니다.
    var goingToDetail = /^#\/event\//.test(window.location.hash || "");
    if (!isFirstRoute && goingToDetail) {
      saveListStateForRestore();
    }
    var recognized = applyHashToState(window.location.hash);
    // 미인식 해시는 홈으로 정규화합니다(주소는 유지하되 화면은 홈).
    if (!recognized) {
      syncHashFromState(true);
    }
    // 맨 아래 메뉴 등 주소로 '다른 분류 목록'에 들어오면 이전 분류의 검색어·지역·기간·
    // 극장·상황별 조건을 지웁니다(상단 메뉴 resetNavBrowseState와 같은 결과).
    //  - 상세를 열었다가 같은 목록으로 뒤로 가기(incomingListRoute === prevListRoute),
    //    홈에서 검색해 #/search로 가기, 상단 펼침 목록에서 고른 조건 유지(프로그램 동기화)는 제외합니다.
    //  - 상세가 열릴 때 state.major가 그 행사의 분류로 바뀌므로 '바로 전 분류' 대신
    //    '바로 전 목록 주소'와 비교합니다.
    var returningToSameList = !!(
      incomingListRoute &&
      prevListRoute &&
      incomingListRoute === prevListRoute
    );
    if (
      recognized &&
      incomingListRoute &&
      incomingListRoute !== "#/home" &&
      incomingListRoute !== "#/search" &&
      prevListRoute &&
      incomingListRoute !== prevListRoute &&
      !goingToDetail
    ) {
      resetBrowseConditionsForRouteMove();
    }
    if (incomingListRoute) {
      lastListRouteHash = incomingListRoute;
    }
    // 새 분류로 '진입'할 때(다른 대분류)만 기존 초기화 규칙을 적용합니다.
    // 같은 대분류로 돌아오거나 유틸리티에서 복귀할 때, 같은 목록 주소로 뒤로 올 때는
    // 소분류를 유지합니다.
    // 해시 상세 라우트(#/event/<id>)로 들어온 경우는 그 선택을 덮지 않습니다.
    var clearedDetail = false;
    if (state.view === "browse" && prevMajor !== state.major && !returningToSameList) {
      state.genre = "all";
      state.minor = "all";
      state.venueName = null;
      if (!state.routeDetailId) {
        state.selectedId = null;
        clearedDetail = true;
      }
      // B-2: 주소로 다른 분류에 들어온 경우도 '분류 이동'이므로 저장한 복원값을 지웁니다.
      //  단, 상세(#/event/...)로 들어가는 경우는 목록 복원값을 지우지 않습니다(뒤로 가기 복원용).
      if (!goingToDetail) {
        clearListStateForRestore();
      }
    }
    // B-2: 뒤로 가기로 같은 목록 화면에 돌아오면 펼친 개수·조건·스크롤 위치를
    // 그리기 전에 먼저 되돌립니다(지역·기간 고르는 칸과 목록·건수가 같은 값이 되도록).
    var restoredListState = false;
    if (!goingToDetail && state.view !== "push" && state.view !== "updates" && state.view !== "collections" && state.view !== "saved") {
      var listKey = listRouteKey();
      var savedListState = readListStateForRestore(listKey);
      if (savedListState) {
        restoreListState(savedListState);
        // 한 번 되돌린 값은 지웁니다(이후에 바꾼 검색어·조건을 옛값으로 덮지 않도록).
        clearListStateForRestore();
        restoredListState = true;
      }
    }
    buildMajorButtons();
    if (majorSelect) {
      majorSelect.value = state.major;
    }
    syncUtilityButtons();
    syncPrimaryNav();
    applyView();
    if (state.view === "browse") {
      renderTitlesAndAreas();
      renderAllResults();
    }
    renderHome();
    // 해시 상세 라우트로 들어온 경우, 목록 렌더 뒤에 해당 행사 상세를 실제로 그립니다.
    var openedDetail = false;
    if (state.view === "browse" && state.routeDetailId) {
      renderDetail(state.routeDetailId, true);
      openedDetail = true;
    } else if (state.view === "browse" && (clearedDetail || state.routeListOnly)) {
      // 분류 목록 주소/다른 대분류로 이동해 선택이 해제되면 이전 상세를 남기지 않고 안내문으로 되돌립니다.
      renderDetailPlaceholder();
    }
    // 라우트 전환용 표시는 한 번만 씁니다(같은 대분류 재진입 초기화 규칙과 분리).
    state.routeDetailId = null;
    state.routeListOnly = false;
    // 최초 로드가 아니라 실제 화면 전환일 때만 맨 위로(헤더 밑) 되돌립니다.
    // 상세 해시로 들어온 경우에는 renderDetail이 제목 위치로 초점·스크롤을 옮겼으므로
    // 다시 맨 위로 되돌리지 않습니다(상세가 목록 아래에 있어 화면 밖으로 밀리던 문제).
    // B-2: 뒤로 가기로 목록 상태를 복원한 경우에도 맨 위로 되돌리지 않습니다(저장한 스크롤 유지).
    if (!isFirstRoute && routeChanged && !openedDetail && !restoredListState && typeof window.scrollTo === "function") {
      window.scrollTo(0, 0);
    }
    void prevView;
  }

  // ---- 2026-12-24: 찜·기록 옮기기(내보내기·가져오기) ----

  var BACKUP_APP_ID = "encorebell";
  var BACKUP_TYPE = "backup";
  var BACKUP_VERSION = 1;
  var BACKUP_MAX_BYTES = 2 * 1024 * 1024;
  var BACKUP_MAX_ID_LENGTH = 120;
  var BACKUP_MAX_ITEMS = 2000;
  var BACKUP_MAX_META = 2000;
  var BACKUP_MAX_PLANS = 2000;
  var BACKUP_INTEREST_LIMIT = 100;

  function backupIsBadKey(key) {
    return key === "__proto__" || key === "prototype" || key === "constructor";
  }

  function backupHas(map, key) {
    return !!map && Object.prototype.hasOwnProperty.call(map, key);
  }

  function backupIsPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  // 입력 글자(UTF-8) 크기를 Blob/TextEncoder 없이 셉니다.
  function backupByteLength(text) {
    var value = String(text == null ? "" : text);
    var bytes = 0;
    for (var i = 0; i < value.length; i += 1) {
      var code = value.charCodeAt(i);
      if (code < 0x80) {
        bytes += 1;
      } else if (code < 0x800) {
        bytes += 2;
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < value.length) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    }
    return bytes;
  }

  function backupCleanStringId(value) {
    if (typeof value !== "string") {
      return "";
    }
    var text = value.trim();
    if (!text || text.length > BACKUP_MAX_ID_LENGTH) {
      return "";
    }
    if (/[\u0000-\u001f\u007f]/.test(text)) {
      return "";
    }
    return text;
  }

  function backupCleanClock(value) {
    if (typeof value !== "string" || !/^\d{2}:\d{2}$/.test(value)) {
      return "";
    }
    var hour = Number(value.slice(0, 2));
    var minute = Number(value.slice(3, 5));
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return "";
    }
    return value;
  }

  function backupCanonicalEventId(value) {
    var id = backupCleanStringId(value);
    if (!id) {
      return "";
    }
    try {
      var canon = typeof canonicalSavedEventId === "function" ? canonicalSavedEventId(id) : id;
      return backupCleanStringId(canon) || id;
    } catch (err) {
      return id;
    }
  }

  function backupAllowedInterestKeys(kind) {
    try {
      var list =
        kind === "region"
          ? typeof interestRegionKeys === "function"
            ? interestRegionKeys()
            : []
          : typeof interestCategoryKeys === "function"
          ? interestCategoryKeys()
          : [];
      return Array.isArray(list) ? list.map(String) : [];
    } catch (err) {
      return [];
    }
  }

  function backupSafeMetaFrom(value) {
    var out = {};
    if (!backupIsPlainObject(value)) {
      return out;
    }
    Object.keys(value).forEach(function (rawKey) {
      if (backupIsBadKey(rawKey)) {
        return;
      }
      var key = backupCanonicalEventId(rawKey);
      if (!key || backupIsBadKey(key) || backupHas(out, key)) {
        return;
      }
      if (typeof value[rawKey] !== "string") {
        return;
      }
      var clean = value[rawKey].trim().slice(0, 120);
      if (clean) {
        out[key] = clean;
      }
    });
    return out;
  }

  function backupSanitizeVisitPlans(value) {
    var out = {};
    if (!backupIsPlainObject(value)) {
      return out;
    }
    var keys = Object.keys(value);
    var count = 0;
    for (var i = 0; i < keys.length && count < BACKUP_MAX_PLANS; i += 1) {
      var rawKey = keys[i];
      if (backupIsBadKey(rawKey)) {
        continue;
      }
      var id = backupCleanStringId(rawKey);
      if (!id || backupIsBadKey(id) || backupHas(out, id)) {
        continue;
      }
      var entry = value[rawKey];
      if (!backupIsPlainObject(entry)) {
        continue;
      }
      var date = typeof entry.date === "string" ? entry.date.trim() : "";
      if (!isIsoDate(date)) {
        continue;
      }
      var time = backupCleanClock(entry.time);
      out[id] = { date: date, time: time, manual: entry.manual === true };
      count += 1;
    }
    return out;
  }

  function backupReadCurrentVisitPlans() {
    var raw = null;
    try {
      raw = window.localStorage ? window.localStorage.getItem(VISIT_PLANS_KEY) : null;
    } catch (err) {
      raw = null;
    }
    if (!raw) {
      return {};
    }
    try {
      return backupSanitizeVisitPlans(JSON.parse(raw));
    } catch (err) {
      return {};
    }
  }

  // 들어온 data의 각 항목을 형식·자료형·길이·개수에 맞게 다듬습니다(모르는 항목·위험한 이름은 버림).
  function backupNormalizeData(raw) {
    var out = {
      favorites: [],
      favoriteEventMeta: {},
      favoriteGuides: [],
      personalSchedules: [],
      visitedRecords: [],
      visitPlans: {},
      interestSettings: { categories: [], regions: [] }
    };
    var i;
    var item;
    var id;
    var seen = Object.create(null);

    if (Array.isArray(raw.favorites)) {
      for (i = 0; i < raw.favorites.length && out.favorites.length < BACKUP_MAX_ITEMS; i += 1) {
        id = backupCanonicalEventId(raw.favorites[i]);
        if (!id || backupHas(seen, id)) {
          continue;
        }
        seen[id] = true;
        out.favorites.push(id);
      }
    }

    if (backupIsPlainObject(raw.favoriteEventMeta)) {
      var metaKeys = Object.keys(raw.favoriteEventMeta);
      var metaCount = 0;
      for (i = 0; i < metaKeys.length && metaCount < BACKUP_MAX_META; i += 1) {
        var rawMetaKey = metaKeys[i];
        if (backupIsBadKey(rawMetaKey)) {
          continue;
        }
        var metaId = backupCanonicalEventId(rawMetaKey);
        if (!metaId || backupIsBadKey(metaId) || !backupHas(seen, metaId)) {
          continue;
        }
        var metaValue = raw.favoriteEventMeta[rawMetaKey];
        if (typeof metaValue !== "string") {
          continue;
        }
        var cleanMeta = metaValue.trim().slice(0, 120);
        if (!cleanMeta || backupHas(out.favoriteEventMeta, metaId)) {
          continue;
        }
        out.favoriteEventMeta[metaId] = cleanMeta;
        metaCount += 1;
      }
    }

    if (Array.isArray(raw.favoriteGuides)) {
      seen = Object.create(null);
      for (i = 0; i < raw.favoriteGuides.length && out.favoriteGuides.length < BACKUP_MAX_ITEMS; i += 1) {
        id = backupCleanStringId(raw.favoriteGuides[i]);
        if (!id || backupHas(seen, id)) {
          continue;
        }
        seen[id] = true;
        out.favoriteGuides.push(id);
      }
    }

    if (Array.isArray(raw.personalSchedules)) {
      seen = Object.create(null);
      for (i = 0; i < raw.personalSchedules.length && out.personalSchedules.length < PERSONAL_SCHEDULES_LIMIT; i += 1) {
        item = raw.personalSchedules[i];
        if (!backupIsPlainObject(item)) {
          continue;
        }
        id = backupCleanStringId(item.id);
        var schedDate = typeof item.date === "string" ? item.date.trim() : "";
        var schedTitle = typeof item.title === "string" ? item.title.trim().slice(0, 80) : "";
        if (!id || backupHas(seen, id) || !isIsoDate(schedDate) || !schedTitle) {
          continue;
        }
        seen[id] = true;
        var schedTime = backupCleanClock(item.time);
        out.personalSchedules.push({ id: id, date: schedDate, time: schedTime, title: schedTitle });
      }
    }

    if (Array.isArray(raw.visitedRecords)) {
      seen = Object.create(null);
      for (i = 0; i < raw.visitedRecords.length && out.visitedRecords.length < BACKUP_MAX_ITEMS; i += 1) {
        item = raw.visitedRecords[i];
        if (!backupIsPlainObject(item)) {
          continue;
        }
        id = backupCanonicalEventId(item.id);
        var visitDate = typeof item.date === "string" ? item.date.trim() : "";
        if (!id || backupHas(seen, id) || !isIsoDate(visitDate)) {
          continue;
        }
        var visitRating =
          typeof item.rating === "number" && isFinite(item.rating) && item.rating >= 1 && item.rating <= 5
            ? Math.round(item.rating)
            : 0;
        var visitNote = typeof item.note === "string" ? item.note.trim().slice(0, VISITED_NOTE_LIMIT) : "";
        seen[id] = true;
        out.visitedRecords.push({ id: id, date: visitDate, rating: visitRating, note: visitNote });
      }
    }

    out.visitPlans = backupSanitizeVisitPlans(raw.visitPlans);

    if (backupIsPlainObject(raw.interestSettings)) {
      var validCats = backupAllowedInterestKeys("category");
      var validRegs = backupAllowedInterestKeys("region");
      var catSet = Object.create(null);
      var regSet = Object.create(null);
      validCats.forEach(function (key) {
        catSet[key] = true;
      });
      validRegs.forEach(function (key) {
        regSet[key] = true;
      });
      var cats = Array.isArray(raw.interestSettings.categories) ? raw.interestSettings.categories : [];
      var regs = Array.isArray(raw.interestSettings.regions) ? raw.interestSettings.regions : [];
      var seenCats = Object.create(null);
      var seenRegs = Object.create(null);
      for (i = 0; i < cats.length && out.interestSettings.categories.length < BACKUP_INTEREST_LIMIT; i += 1) {
        if (typeof cats[i] !== "string") {
          continue;
        }
        var catKey = cats[i];
        if (!backupHas(catSet, catKey) || backupHas(seenCats, catKey)) {
          continue;
        }
        seenCats[catKey] = true;
        out.interestSettings.categories.push(catKey);
      }
      for (i = 0; i < regs.length && out.interestSettings.regions.length < BACKUP_INTEREST_LIMIT; i += 1) {
        if (typeof regs[i] !== "string") {
          continue;
        }
        var regKey = regs[i];
        if (!backupHas(regSet, regKey) || backupHas(seenRegs, regKey)) {
          continue;
        }
        seenRegs[regKey] = true;
        out.interestSettings.regions.push(regKey);
      }
    }

    return out;
  }

  function buildBackupPayload() {
    var raw = {
      favorites: typeof favoriteIds === "function" ? favoriteIds() : [],
      favoriteEventMeta: typeof readFavoriteEventMeta === "function" ? readFavoriteEventMeta() : {},
      favoriteGuides: typeof favoriteGuideIds === "function" ? favoriteGuideIds() : [],
      personalSchedules: typeof readPersonalSchedules === "function" ? readPersonalSchedules() : [],
      visitedRecords: typeof readVisitedRecords === "function" ? readVisitedRecords() : [],
      visitPlans: backupReadCurrentVisitPlans(),
      interestSettings:
        typeof readInterestSettings === "function" ? readInterestSettings() : { categories: [], regions: [] }
    };
    return {
      app: BACKUP_APP_ID,
      type: BACKUP_TYPE,
      version: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      data: backupNormalizeData(raw)
    };
  }

  function buildBackupText() {
    return JSON.stringify(buildBackupPayload());
  }

  function parseBackupText(text) {
    if (typeof text !== "string") {
      return { ok: false, code: "invalid" };
    }
    if (backupByteLength(text) > BACKUP_MAX_BYTES) {
      return { ok: false, code: "too_large" };
    }
    var source = text.replace(/^\uFEFF/, "");
    if (source.trim() === "") {
      return { ok: false, code: "empty" };
    }
    var root;
    try {
      root = JSON.parse(source);
    } catch (err) {
      return { ok: false, code: "invalid" };
    }
    if (!backupIsPlainObject(root)) {
      return { ok: false, code: "invalid" };
    }
    if (typeof root.app !== "string" || typeof root.type !== "string") {
      return { ok: false, code: "invalid" };
    }
    if (root.app !== BACKUP_APP_ID || root.type !== BACKUP_TYPE) {
      return { ok: false, code: "wrong_app" };
    }
    if (root.version !== BACKUP_VERSION) {
      return { ok: false, code: "unsupported_version" };
    }
    if (typeof root.createdAt !== "string" || root.createdAt.trim() === "" || root.createdAt.length > 64) {
      return { ok: false, code: "invalid" };
    }
    if (!backupIsPlainObject(root.data)) {
      return { ok: false, code: "invalid" };
    }
    return { ok: true, data: backupNormalizeData(root.data), createdAt: root.createdAt };
  }

  function backupManagedKeys() {
    return [
      FAVORITE_EVENTS_KEY,
      FAVORITE_EVENT_META_KEY,
      FAVORITE_GUIDES_KEY,
      PERSONAL_SCHEDULES_KEY,
      VISITED_RECORDS_KEY,
      VISIT_PLANS_KEY,
      INTEREST_SETTINGS_KEY
    ];
  }

  function backupSnapshotStorage() {
    var snapshot = {};
    var keys = backupManagedKeys();
    for (var i = 0; i < keys.length; i += 1) {
      try {
        snapshot[keys[i]] = window.localStorage.getItem(keys[i]);
      } catch (err) {
        return null;
      }
    }
    return snapshot;
  }

  function backupVerifyStored(key, expected) {
    try {
      var raw = window.localStorage.getItem(key);
      if (typeof raw !== "string") {
        return false;
      }
      var parsed = JSON.parse(raw);
      return JSON.stringify(parsed) === JSON.stringify(expected);
    } catch (err) {
      return false;
    }
  }

  function backupRollbackAndRefresh(snapshot, syncAgain) {
    var keys = Object.keys(snapshot || {});
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      var original = snapshot[key];
      var current = null;
      var readable = true;
      try {
        current = window.localStorage.getItem(key);
      } catch (err) {
        readable = false;
      }
      if (readable && current === original) {
        continue;
      }
      try {
        if (original === null || original === undefined) {
          window.localStorage.removeItem(key);
        } else {
          window.localStorage.setItem(key, original);
        }
      } catch (err) {
        // 되돌리기가 막힌 환경에서도 아래에서 다시 읽어 현재 상태를 맞춥니다.
      }
    }
    if (typeof favoriteIdsCache !== "undefined") {
      favoriteIdsCache = null;
    }
    if (typeof favoriteGuideIdsCache !== "undefined") {
      favoriteGuideIdsCache = null;
    }
    if (typeof visitPlansMemory !== "undefined") {
      visitPlansMemory = null;
    }
    try {
      if (typeof refreshFavoriteIds === "function") {
        refreshFavoriteIds();
      }
    } catch (err) {}
    try {
      if (typeof refreshFavoriteGuideIds === "function") {
        refreshFavoriteGuideIds();
      }
    } catch (err) {}
    try {
      if (typeof readPersonalSchedules === "function") {
        readPersonalSchedules();
      }
    } catch (err) {}
    try {
      if (typeof readVisitedRecords === "function") {
        readVisitedRecords();
      }
    } catch (err) {}
    try {
      if (typeof readInterestSettings === "function") {
        readInterestSettings();
      }
    } catch (err) {}
    try {
      if (typeof updateAllFavoriteButtons === "function") {
        updateAllFavoriteButtons();
      }
    } catch (err) {}
    try {
      if (typeof updateAllGuideFavoriteButtons === "function") {
        updateAllGuideFavoriteButtons();
      }
    } catch (err) {}
    try {
      if (typeof refreshReminderPlan === "function") {
        refreshReminderPlan();
      }
    } catch (err) {}
    try {
      if (typeof syncReminderEditSlots === "function") {
        syncReminderEditSlots();
      }
    } catch (err) {}
    if (syncAgain && typeof notifyFavoriteSync === "function") {
      try {
        notifyFavoriteSync();
      } catch (err) {}
    }
  }

  function importBackupText(text) {
    var parsed = parseBackupText(text);
    if (!parsed.ok) {
      return { ok: false, code: parsed.code };
    }
    var incoming = parsed.data;
    var snapshot = backupSnapshotStorage();
    if (!snapshot) {
      return { ok: false, code: "save_failed" };
    }

    // ---- 찜한 공연 + 부가 정보 ----
    var curFav = [];
    var seenFav = Object.create(null);
    (typeof favoriteIds === "function" ? favoriteIds() : []).forEach(function (rawId) {
      var id = backupCanonicalEventId(rawId);
      if (id && !backupHas(seenFav, id)) {
        seenFav[id] = true;
        curFav.push(id);
      }
    });
    var mergedFav = curFav.slice();
    var addedFav = 0;
    incoming.favorites.forEach(function (rawId) {
      var id = backupCanonicalEventId(rawId);
      if (!id || backupHas(seenFav, id) || mergedFav.length >= BACKUP_MAX_ITEMS) {
        return;
      }
      seenFav[id] = true;
      mergedFav.push(id);
      addedFav += 1;
    });

    var curMeta = backupSafeMetaFrom(typeof readFavoriteEventMeta === "function" ? readFavoriteEventMeta() : {});
    var mergedMeta = {};
    Object.keys(curMeta).forEach(function (id) {
      if (backupHas(seenFav, id) && !backupIsBadKey(id)) {
        mergedMeta[id] = curMeta[id];
      }
    });
    var addedMeta = 0;
    Object.keys(incoming.favoriteEventMeta).forEach(function (id) {
      if (!backupHas(seenFav, id) || backupIsBadKey(id) || backupHas(mergedMeta, id)) {
        return;
      }
      mergedMeta[id] = incoming.favoriteEventMeta[id];
      addedMeta += 1;
    });

    // ---- 찜한 방청 안내 ----
    var curGuides = [];
    var seenGuides = Object.create(null);
    (typeof favoriteGuideIds === "function" ? favoriteGuideIds() : []).forEach(function (rawId) {
      var id = backupCleanStringId(rawId);
      if (id && !backupHas(seenGuides, id)) {
        seenGuides[id] = true;
        curGuides.push(id);
      }
    });
    var mergedGuides = curGuides.slice();
    var addedGuides = 0;
    incoming.favoriteGuides.forEach(function (rawId) {
      var id = backupCleanStringId(rawId);
      if (!id || backupHas(seenGuides, id) || mergedGuides.length >= BACKUP_MAX_ITEMS) {
        return;
      }
      seenGuides[id] = true;
      mergedGuides.push(id);
      addedGuides += 1;
    });

    // ---- 내 일정 ----
    var curSchedules = typeof readPersonalSchedules === "function" ? readPersonalSchedules() : [];
    var mergedSchedules = [];
    var addedSchedules = 0;
    var seenSchedIds = Object.create(null);
    var seenSchedKeys = Object.create(null);
    curSchedules.forEach(function (item) {
      if (!item) {
        return;
      }
      var id = backupCleanStringId(item.id);
      var date = typeof item.date === "string" ? item.date.trim() : "";
      var title = typeof item.title === "string" ? item.title.trim().slice(0, 80) : "";
      if (!id || backupHas(seenSchedIds, id) || !isIsoDate(date) || !title) {
        return;
      }
      var time = typeof item.time === "string" && /^\d{2}:\d{2}$/.test(item.time) ? item.time : "";
      seenSchedIds[id] = true;
      seenSchedKeys[date + "|" + time + "|" + title] = true;
      mergedSchedules.push({ id: id, date: date, time: time, title: title });
    });
    incoming.personalSchedules.forEach(function (item) {
      if (mergedSchedules.length >= PERSONAL_SCHEDULES_LIMIT) {
        return;
      }
      var id = backupCleanStringId(item.id);
      var contentKey = item.date + "|" + (item.time || "") + "|" + item.title;
      if (!id || backupHas(seenSchedIds, id) || backupHas(seenSchedKeys, contentKey)) {
        return;
      }
      seenSchedIds[id] = true;
      seenSchedKeys[contentKey] = true;
      mergedSchedules.push({ id: id, date: item.date, time: item.time || "", title: item.title });
      addedSchedules += 1;
    });

    // ---- 다녀온 기록(같은 공연은 지금 기기 기록을 남김) ----
    var curVisited = typeof readVisitedRecords === "function" ? readVisitedRecords() : [];
    var mergedVisited = [];
    var seenVisited = Object.create(null);
    curVisited.forEach(function (item) {
      if (!item) {
        return;
      }
      var canon = backupCanonicalEventId(item.id);
      var date = typeof item.date === "string" ? item.date.trim() : "";
      if (!canon || backupHas(seenVisited, canon) || !isIsoDate(date)) {
        return;
      }
      var rating =
        typeof item.rating === "number" && isFinite(item.rating) && item.rating >= 1 && item.rating <= 5
          ? Math.round(item.rating)
          : 0;
      var note = typeof item.note === "string" ? item.note.trim().slice(0, VISITED_NOTE_LIMIT) : "";
      var rawId = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, BACKUP_MAX_ID_LENGTH) : canon;
      seenVisited[canon] = true;
      mergedVisited.push({ id: rawId, date: date, rating: rating, note: note });
    });
    var addedVisited = 0;
    incoming.visitedRecords.forEach(function (item) {
      var canon = backupCanonicalEventId(item.id);
      if (!canon || backupHas(seenVisited, canon) || mergedVisited.length >= BACKUP_MAX_ITEMS) {
        return;
      }
      seenVisited[canon] = true;
      mergedVisited.push({ id: canon, date: item.date, rating: item.rating, note: item.note });
      addedVisited += 1;
    });

    // ---- 관심 설정(지금 고른 것에 합침) ----
    var curInterest =
      typeof readInterestSettings === "function"
        ? readInterestSettings()
        : { categories: [], regions: [] };
    var mergedInterest = {
      categories: Array.isArray(curInterest.categories) ? curInterest.categories.slice() : [],
      regions: Array.isArray(curInterest.regions) ? curInterest.regions.slice() : []
    };
    var addedInterest = 0;
    incoming.interestSettings.categories.forEach(function (key) {
      if (mergedInterest.categories.indexOf(key) === -1) {
        mergedInterest.categories.push(key);
        addedInterest += 1;
      }
    });
    incoming.interestSettings.regions.forEach(function (key) {
      if (mergedInterest.regions.indexOf(key) === -1) {
        mergedInterest.regions.push(key);
        addedInterest += 1;
      }
    });

    // ---- 가는 날 계획(있으면 보존, 지금 값 우선) ----
    var curPlans = backupReadCurrentVisitPlans();
    var mergedPlans = {};
    var planCount = 0;
    Object.keys(curPlans).forEach(function (id) {
      if (backupIsBadKey(id) || backupHas(mergedPlans, id)) {
        return;
      }
      mergedPlans[id] = curPlans[id];
      planCount += 1;
    });
    var addedPlans = 0;
    Object.keys(incoming.visitPlans).forEach(function (id) {
      if (backupIsBadKey(id) || backupHas(mergedPlans, id) || planCount >= BACKUP_MAX_PLANS) {
        return;
      }
      mergedPlans[id] = incoming.visitPlans[id];
      planCount += 1;
      addedPlans += 1;
    });

    var favoritesAdded = addedFav + addedGuides;
    var recordsAdded = addedVisited + addedSchedules;
    var totalAdded = favoritesAdded + recordsAdded + addedInterest + addedPlans;
    var added = {
      favorites: favoritesAdded,
      favoriteEvents: addedFav,
      favoriteGuides: addedGuides,
      records: recordsAdded,
      visitedRecords: addedVisited,
      personalSchedules: addedSchedules,
      interestSettings: addedInterest,
      visitPlans: addedPlans
    };

    if (totalAdded === 0 && addedMeta === 0) {
      return { ok: true, total: 0, added: added };
    }

    var written = {};
    // 가져오기 실패는 아래에서 한 번만 알리므로, 그 안의 저장 함수들이 화면 아래 안내를 또 띄우지 않게 합니다.
    if (typeof beginSaveFailureSuppression === "function") {
      beginSaveFailureSuppression();
    }
    try {
      try {
        if (addedFav > 0) {
          var savedFav = saveFavoriteIds(mergedFav);
          written[FAVORITE_EVENTS_KEY] = savedFav || mergedFav;
        }
        if (addedFav > 0 || addedMeta > 0) {
          writeFavoriteEventMeta(mergedMeta);
          written[FAVORITE_EVENT_META_KEY] = mergedMeta;
        }
        if (addedGuides > 0) {
          var savedGuides = saveFavoriteGuideIds(mergedGuides);
          written[FAVORITE_GUIDES_KEY] = savedGuides || mergedGuides;
        }
        if (addedSchedules > 0) {
          var savedSchedules = writePersonalSchedules(mergedSchedules);
          written[PERSONAL_SCHEDULES_KEY] = savedSchedules || mergedSchedules;
        }
        if (addedVisited > 0) {
          var savedVisited = writeVisitedRecords(mergedVisited);
          written[VISITED_RECORDS_KEY] = savedVisited || mergedVisited;
        }
        if (addedInterest > 0) {
          var savedInterest = writeInterestSettings(mergedInterest);
          written[INTEREST_SETTINGS_KEY] = savedInterest || mergedInterest;
        }
        if (addedPlans > 0) {
          window.localStorage.setItem(VISIT_PLANS_KEY, JSON.stringify(mergedPlans));
          written[VISIT_PLANS_KEY] = mergedPlans;
          if (typeof visitPlansMemory !== "undefined") {
            visitPlansMemory = null;
          }
        }
      } catch (err) {
        backupRollbackAndRefresh(snapshot, addedFav > 0 || addedGuides > 0);
        return { ok: false, code: "save_failed" };
      }
    } finally {
      if (typeof endSaveFailureSuppression === "function") {
        endSaveFailureSuppression();
      }
    }

    var writtenKeys = Object.keys(written);
    for (var k = 0; k < writtenKeys.length; k += 1) {
      var checkKey = writtenKeys[k];
      if (!backupVerifyStored(checkKey, written[checkKey])) {
        backupRollbackAndRefresh(snapshot, addedFav > 0 || addedGuides > 0);
        return { ok: false, code: "save_failed" };
      }
    }

    try {
      if (typeof updateAllFavoriteButtons === "function" && (addedFav > 0 || addedMeta > 0)) {
        updateAllFavoriteButtons();
      }
      if (typeof updateAllGuideFavoriteButtons === "function" && addedGuides > 0) {
        updateAllGuideFavoriteButtons();
      }
      if (typeof refreshReminderPlan === "function") {
        refreshReminderPlan();
      }
      if (typeof syncReminderEditSlots === "function") {
        syncReminderEditSlots();
      }
      if (typeof renderHome === "function" && addedInterest > 0) {
        renderHome();
      }
    } catch (err) {
      // 저장은 끝났으므로 화면 갱신 실패로 가져오기를 실패로 바꾸지 않습니다.
    }

    return { ok: true, total: totalAdded, added: added };
  }

  function backupImportResultMessage(result) {
    var added = result && result.added ? result.added : {};
    var parts = [];
    if (added.favorites > 0) {
      parts.push(tr("backupCountFavorites", { value: added.favorites }));
    }
    if (added.records > 0) {
      parts.push(tr("backupCountRecords", { value: added.records }));
    }
    if (added.interestSettings > 0) {
      parts.push(tr("backupCountInterest", { value: added.interestSettings }));
    }
    if (added.visitPlans > 0) {
      parts.push(tr("backupCountVisitPlans", { value: added.visitPlans }));
    }
    if (parts.length === 0) {
      return tr("backupNothingNew");
    }
    var lang = typeof currentLang === "function" ? currentLang() : "ko";
    var separator = lang === "ja" || lang === "zh" ? "、" : ", ";
    return tr("backupImported", { value: parts.join(separator) });
  }

  function backupErrorMessage(code) {
    if (code === "too_large") {
      return tr("backupTooLarge");
    }
    if (code === "empty") {
      return tr("backupEmptyText");
    }
    if (code === "wrong_app" || code === "unsupported_version") {
      return tr("backupWrongFile");
    }
    if (code === "save_failed") {
      return tr("backupSaveFailed");
    }
    if (code === "read_failed") {
      return tr("backupReadFailed");
    }
    return tr("backupInvalidText");
  }

  // 안드로이드·아이폰 앱 화면(WebView)인지: 기존 연결(encorebell-native.js)과 업데이트 연결을 확인합니다.
  function backupIsNativeApp() {
    if (typeof window === "undefined") {
      return false;
    }
    try {
      if (window.EncoreBellReminders && typeof window.EncoreBellReminders === "object") {
        return true;
      }
      if (window.EncoreBellNative) {
        return true;
      }
      if (window.EncoreBellUpdater) {
        return true;
      }
    } catch (err) {
      return false;
    }
    return false;
  }

  function backupFileName() {
    var date = "";
    try {
      date = typeof todayKstIso === "function" ? todayKstIso() : "";
    } catch (err) {
      date = "";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      try {
        date = new Date().toISOString().slice(0, 10);
      } catch (err2) {
        date = "backup";
      }
    }
    return "encorebell-backup-" + date + ".json";
  }

  function backupDownloadText(text, filename) {
    if (
      typeof Blob === "undefined" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function" ||
      typeof document === "undefined"
    ) {
      return false;
    }
    try {
      var blob = new Blob([text], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (typeof URL.revokeObjectURL === "function") {
        window.setTimeout(function () {
          try {
            URL.revokeObjectURL(url);
          } catch (err) {
            // 정리 실패는 무시합니다.
          }
        }, 1000);
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  function backupLegacyCopyText(text) {
    if (
      typeof document === "undefined" ||
      typeof document.createElement !== "function" ||
      typeof document.execCommand !== "function"
    ) {
      return false;
    }
    var area = null;
    try {
      area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "0";
      area.style.left = "0";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.focus();
      area.select();
      return document.execCommand("copy") === true;
    } catch (err) {
      return false;
    } finally {
      try {
        if (area && area.parentNode) {
          area.parentNode.removeChild(area);
        }
      } catch (err2) {
        // 정리 실패는 무시합니다.
      }
    }
  }

  function backupCopyTextToClipboard(text, done) {
    var finished = false;
    function finish(ok) {
      if (finished) {
        return;
      }
      finished = true;
      if (typeof done === "function") {
        done(!!ok);
      }
    }
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        var pending = navigator.clipboard.writeText(text);
        if (pending && typeof pending.then === "function") {
          pending.then(
            function () {
              finish(true);
            },
            function () {
              finish(backupLegacyCopyText(text));
            }
          );
          return;
        }
      }
    } catch (err) {
      // 아래 기존 복사 방식으로 이어서 시도합니다.
    }
    finish(backupLegacyCopyText(text));
  }

  function backupCreateButton(label, action, onClick, extraClass) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "saved-backup-btn" + (extraClass ? " " + extraClass : "");
    btn.setAttribute("data-backup-action", action);
    btn.textContent = label;
    btn.addEventListener("click", function (ev) {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
      }
      onClick(btn, ev);
    });
    return btn;
  }

  function buildBackupSection() {
    var section = document.createElement("section");
    section.className = "saved-group saved-backup-group";
    section.setAttribute("data-saved-group", "backup");
    section.setAttribute("aria-labelledby", "saved-backup-heading");

    var head = document.createElement("div");
    head.className = "saved-group-head";
    var heading = document.createElement("h3");
    heading.className = "saved-group-title";
    heading.id = "saved-backup-heading";
    heading.tabIndex = -1;
    heading.textContent = tr("backupTitle");
    head.appendChild(heading);
    section.appendChild(head);

    section.appendChild(buildTextElement("p", "saved-backup-note", tr("backupPrivacyNote")));

    var statusEl = buildTextElement("p", "saved-backup-status", "");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");
    statusEl.tabIndex = -1;

    function setStatus(text, isError) {
      statusEl.textContent = text || "";
      statusEl.classList.toggle("is-error", !!isError);
    }

    function runBackupImport(text) {
      var result;
      try {
        result = importBackupText(text);
      } catch (err) {
        setStatus(tr("backupSaveFailed"), true);
        return;
      }
      if (!result.ok) {
        setStatus(backupErrorMessage(result.code), true);
        return;
      }
      if (!result.total) {
        setStatus(tr("backupNothingNew"), false);
        return;
      }
      var message = backupImportResultMessage(result);
      if (typeof state !== "undefined" && state && state.view === "saved" && typeof renderSavedView === "function") {
        renderSavedView({ group: "backup", heading: true });
        var freshStatus = savedContent ? savedContent.querySelector(".saved-backup-status") : null;
        if (freshStatus) {
          freshStatus.textContent = message;
          freshStatus.classList.remove("is-error");
        } else {
          setStatus(message, false);
        }
      } else {
        setStatus(message, false);
      }
    }

    // ---- 내보내기 ----
    var manualBox = document.createElement("div");
    manualBox.className = "saved-backup-manual";
    manualBox.hidden = true;
    var manualLabel = document.createElement("label");
    manualLabel.className = "saved-backup-manual-label";
    manualLabel.appendChild(buildTextElement("span", "saved-backup-label", tr("backupCopyManualLabel")));
    var manualArea = document.createElement("textarea");
    manualArea.className = "saved-backup-output";
    manualArea.readOnly = true;
    manualArea.rows = 4;
    manualArea.spellcheck = false;
    manualArea.setAttribute("aria-label", tr("backupCopyManualLabel"));
    manualLabel.appendChild(manualArea);
    manualBox.appendChild(manualLabel);

    var exportBox = document.createElement("div");
    exportBox.className = "saved-backup-block";
    exportBox.appendChild(buildTextElement("p", "saved-backup-label", tr("backupExportLabel")));
    var exportActions = document.createElement("div");
    exportActions.className = "saved-backup-actions";
    if (!backupIsNativeApp()) {
      exportActions.appendChild(
        backupCreateButton(tr("backupSaveFile"), "save-file", function () {
          var text = buildBackupText();
          if (backupDownloadText(text, backupFileName())) {
            setStatus(tr("backupFileSaved"), false);
          } else {
            setStatus(tr("backupFileFailed"), true);
          }
        })
      );
    }
    exportActions.appendChild(
      backupCreateButton(tr("backupCopyText"), "copy-text", function () {
        var text = buildBackupText();
        backupCopyTextToClipboard(text, function (ok) {
          if (ok) {
            manualBox.hidden = true;
            manualArea.value = "";
            setStatus(tr("backupCopied"), false);
            return;
          }
          manualArea.value = text;
          manualBox.hidden = false;
          setStatus(tr("backupCopyFailed"), true);
          try {
            manualArea.focus();
            manualArea.select();
          } catch (err) {
            // 직접 고를 수 있게 글자는 그대로 보여 줍니다.
          }
        });
      })
    );
    exportBox.appendChild(exportActions);
    exportBox.appendChild(manualBox);
    section.appendChild(exportBox);

    // ---- 가져오기 ----
    var fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.className = "saved-backup-file-input";
    fileInput.accept = ".json,application/json,text/plain";
    fileInput.hidden = true;
    fileInput.tabIndex = -1;
    fileInput.setAttribute("aria-hidden", "true");

    function readBackupFile(file) {
      if (!file) {
        return;
      }
      if (typeof file.size === "number" && file.size > BACKUP_MAX_BYTES) {
        setStatus(tr("backupTooLarge"), true);
        return;
      }
      function handleText(value) {
        runBackupImport(typeof value === "string" ? value : "");
      }
      try {
        if (typeof FileReader !== "undefined") {
          var reader = new FileReader();
          reader.onload = function () {
            handleText(reader.result);
          };
          reader.onerror = function () {
            setStatus(tr("backupReadFailed"), true);
          };
          reader.readAsText(file);
          return;
        }
        if (file && typeof file.text === "function") {
          file.text().then(handleText, function () {
            setStatus(tr("backupReadFailed"), true);
          });
          return;
        }
      } catch (err) {
        // 아래 실패 문구로 안내합니다.
      }
      setStatus(tr("backupReadFailed"), true);
    }

    fileInput.addEventListener("change", function () {
      var files = fileInput.files;
      var file = files && files.length ? files[0] : null;
      try {
        if (file) {
          readBackupFile(file);
        }
      } finally {
        fileInput.value = "";
      }
    });

    var importBox = document.createElement("div");
    importBox.className = "saved-backup-block";
    importBox.appendChild(buildTextElement("p", "saved-backup-label", tr("backupImportLabel")));

    var importActions = document.createElement("div");
    importActions.className = "saved-backup-actions";
    importActions.appendChild(
      backupCreateButton(tr("backupChooseFile"), "choose-file", function () {
        try {
          fileInput.click();
        } catch (err) {
          setStatus(tr("backupReadFailed"), true);
        }
      })
    );
    importActions.appendChild(fileInput);
    importBox.appendChild(importActions);

    var pasteLabel = document.createElement("label");
    pasteLabel.className = "saved-backup-paste-label";
    pasteLabel.appendChild(buildTextElement("span", "saved-backup-label", tr("backupPasteLabel")));
    var pasteInput = document.createElement("textarea");
    pasteInput.className = "saved-backup-input";
    pasteInput.rows = 3;
    pasteInput.spellcheck = false;
    pasteInput.autocomplete = "off";
    pasteInput.placeholder = tr("backupPastePlaceholder");
    pasteInput.setAttribute("aria-label", tr("backupPasteLabel"));
    pasteLabel.appendChild(pasteInput);
    importBox.appendChild(pasteLabel);

    var pasteActions = document.createElement("div");
    pasteActions.className = "saved-backup-actions saved-backup-paste-actions";
    pasteActions.appendChild(
      backupCreateButton(tr("backupImportButton"), "import-text", function () {
        var value = String(pasteInput.value || "");
        if (value.trim() === "") {
          setStatus(tr("backupEmptyText"), true);
          try {
            pasteInput.focus();
          } catch (err) {}
          return;
        }
        runBackupImport(value);
      })
    );
    importBox.appendChild(pasteActions);
    section.appendChild(importBox);
    section.appendChild(statusEl);
    return section;
  }

  // 검증기·시험에서 실제 함수를 그대로 부를 수 있게 최소한만 공개합니다(화면에는 그리지 않음).
  if (typeof window !== "undefined") {
    window.guideBuildBackupPayload = buildBackupPayload;
    window.guideExportBackupText = buildBackupText;
    window.guideParseBackupText = parseBackupText;
    window.guideImportBackupText = importBackupText;
    window.guideBackupImportMessage = backupImportResultMessage;
    window.guideBackupErrorMessage = backupErrorMessage;
    window.guideBackupIsNativeApp = backupIsNativeApp;
  }

  // ---- 오픈·마감·당첨 발표 모아보기 ----
  var COLLECTION_TABS = [
    { key: "all", labelKey: "collectionsAll", emptyKey: "collectionsEmptyAll" },
    { key: "today-open", labelKey: "collectionsTodayOpen", emptyKey: "collectionsEmptyTodayOpen" },
    { key: "week-open", labelKey: "collectionsWeekOpen", emptyKey: "collectionsEmptyWeekOpen" },
    { key: "today-close", labelKey: "collectionsTodayClose", emptyKey: "collectionsEmptyTodayClose" },
    { key: "announcement", labelKey: "collectionsAnnouncement", emptyKey: "collectionsEmptyAnnouncement" }
  ];

  function collectionTabConfig(key) {
    for (var i = 0; i < COLLECTION_TABS.length; i += 1) {
      if (COLLECTION_TABS[i].key === key) {
        return COLLECTION_TABS[i];
      }
    }
    return COLLECTION_TABS[0];
  }

  function collectionWeekEndIso(todayIso) {
    if (typeof window.guideCollectionWeekEndIso === "function") {
      return window.guideCollectionWeekEndIso(todayIso);
    }
    return todayIso;
  }

  function collectionAllItems(todayIso) {
    var items = [];
    if (typeof window.guideScheduleCollectionItems !== "function") {
      return items;
    }
    ALL_EVENTS.forEach(function (event) {
      if (!isEventVisible(event)) {
        return;
      }
      window.guideScheduleCollectionItems(event).forEach(function (row) {
        items.push({
          event: event,
          kind: row.kind,
          type: row.type,
          iso: row.iso,
          minutes: row.minutes,
          label: row.label,
          value: row.value
        });
      });
    });
    var kindOrder = { open: 0, close: 1, announcement: 2 };
    items.sort(function (a, b) {
      if (a.iso !== b.iso) {
        return a.iso < b.iso ? -1 : 1;
      }
      var am = a.minutes === null || a.minutes === undefined ? 24 * 60 : a.minutes;
      var bm = b.minutes === null || b.minutes === undefined ? 24 * 60 : b.minutes;
      if (am !== bm) {
        return am - bm;
      }
      var ak = kindOrder[a.kind] === undefined ? 9 : kindOrder[a.kind];
      var bk = kindOrder[b.kind] === undefined ? 9 : kindOrder[b.kind];
      if (ak !== bk) {
        return ak - bk;
      }
      var at = String(a.event && a.event.title ? a.event.title : "");
      var bt = String(b.event && b.event.title ? b.event.title : "");
      if (at !== bt) {
        return at < bt ? -1 : 1;
      }
      return 0;
    });
    void todayIso;
    return items;
  }

  // 2026-12-19: 마감 시각이 이미 지난 항목은 '오늘 마감'이 아니라 '지난 일정'입니다(시각 미확인은 그날 끝까지 유지).
  function isPastCloseItem(item, todayIso) {
    if (!item || item.kind !== "close" || item.iso !== todayIso) {
      return false;
    }
    if (item.minutes === null || item.minutes === undefined) {
      return false;
    }
    var clock = String(window.guideKstClockFromInstant(new Date()) || "").split(":");
    var nowMinutes = Number(clock[0]) * 60 + Number(clock[1]);
    return !isNaN(nowMinutes) && item.minutes < nowMinutes;
  }

  function collectionItemsForTab(items, tabKey, todayIso) {
    if (tabKey === "today-open") {
      return items.filter(function (item) {
        return item.kind === "open" && item.iso === todayIso;
      });
    }
    if (tabKey === "week-open") {
      var weekEnd = collectionWeekEndIso(todayIso);
      return items.filter(function (item) {
        return item.kind === "open" && item.iso >= todayIso && item.iso <= weekEnd;
      });
    }
    if (tabKey === "today-close") {
      return items.filter(function (item) {
        return item.kind === "close" && item.iso === todayIso && !isPastCloseItem(item, todayIso);
      });
    }
    if (tabKey === "announcement") {
      return items.filter(function (item) {
        return item.kind === "announcement";
      });
    }
    return items;
  }

  function collectionKindLabel(kind) {
    if (kind === "open") {
      return tr("collectionKindOpen");
    }
    if (kind === "close") {
      return tr("collectionKindClose");
    }
    return tr("collectionKindAnnouncement");
  }

  function collectionDateText(item) {
    var value = String(item && item.value ? item.value : "");
    var startDate = item && item.event ? item.event.startDate : "";
    if (currentLang() === "ko") {
      return formatKoreanDateTextFull(value, startDate);
    }
    return formatKoreanDateText(value);
  }

  function collectionMetaText(item) {
    var event = item && item.event ? item.event : null;
    if (!event) {
      return "";
    }
    var parts = [];
    var category = localizeTerm(cardCategoryKey(event));
    if (category) {
      parts.push(category);
    }
    var place = localizePlaceText(event.placeText);
    if (place) {
      parts.push(place);
    }
    if (item.label) {
      parts.push(item.label);
    }
    return parts.join(" · ");
  }

  function buildCollectionItem(item) {
    var event = item && item.event ? item.event : null;
    if (!event) {
      return null;
    }
    var li = document.createElement("li");
    li.className = "collection-item collection-item-" + item.kind;
    if (event.id) {
      li.setAttribute("data-event-id", event.id);
    }
    li.setAttribute("data-collection-kind", item.kind);

    var top = document.createElement("div");
    top.className = "collection-item-top";
    top.appendChild(
      buildTextElement("span", "collection-kind collection-kind-" + item.kind, collectionKindLabel(item.kind))
    );
    top.appendChild(buildTextElement("span", "collection-date", collectionDateText(item)));
    li.appendChild(top);

    var title = document.createElement("h3");
    title.className = "collection-title";
    var link = eventDetailLink(event, "collection-title-link");
    link.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
    title.appendChild(link);
    li.appendChild(title);

    var metaText = collectionMetaText(item);
    if (metaText) {
      li.appendChild(buildTextElement("p", "collection-meta", metaText));
    }
    return li;
  }

  function buildCollectionGroup(titleKey, items) {
    var group = document.createDocumentFragment();
    group.appendChild(buildTextElement("h3", "collection-group-title", tr(titleKey)));
    var ul = document.createElement("ul");
    ul.className = "collection-items";
    items.forEach(function (item) {
      var node = buildCollectionItem(item);
      if (node) {
        ul.appendChild(node);
      }
    });
    group.appendChild(ul);
    return group;
  }

  function renderCollectionTabs(activeKey, focusKey) {
    if (!collectionTabs) {
      return;
    }
    collectionTabs.innerHTML = "";
    COLLECTION_TABS.forEach(function (tab) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "home-status-chip collection-chip" + (tab.key === activeKey ? " is-active" : "");
      btn.setAttribute("data-collection-tab", tab.key);
      btn.setAttribute("aria-pressed", tab.key === activeKey ? "true" : "false");
      btn.textContent = tr(tab.labelKey);
      btn.addEventListener("click", function () {
        state.collectionsTab = tab.key;
        renderCollections(tab.key);
      });
      collectionTabs.appendChild(btn);
    });
    if (focusKey && typeof collectionTabs.querySelector === "function") {
      var active = collectionTabs.querySelector('[data-collection-tab="' + focusKey + '"]');
      if (active && typeof active.focus === "function") {
        active.focus();
      }
    }
  }

  function renderCollections(focusKey) {
    if (!collectionsView) {
      return;
    }
    var todayIso = todayKstIso();
    var tabKey = state.collectionsTab || "all";
    var config = collectionTabConfig(tabKey);
    if (config.key !== tabKey) {
      tabKey = config.key;
      state.collectionsTab = tabKey;
    }
    var allItems = collectionAllItems(todayIso);
    var filtered = collectionItemsForTab(allItems, tabKey, todayIso);

    renderCollectionTabs(tabKey, focusKey);

    if (collectionCount) {
      collectionCount.textContent = countText("collectionsCount", filtered.length);
    }
    if (collectionList) {
      collectionList.innerHTML = "";
      if (filtered.length > 0) {
        if (tabKey === "all" || tabKey === "announcement") {
          var upcoming = filtered.filter(function (item) {
            return item.iso >= todayIso && !isPastCloseItem(item, todayIso);
          });
          var past = filtered.filter(function (item) {
            return item.iso < todayIso || isPastCloseItem(item, todayIso);
          });
          if (upcoming.length > 0) {
            collectionList.appendChild(buildCollectionGroup("collectionsUpcoming", upcoming));
          }
          if (past.length > 0) {
            collectionList.appendChild(buildCollectionGroup("collectionsPast", past));
          }
        } else {
          var ul = document.createElement("ul");
          ul.className = "collection-items";
          filtered.forEach(function (item) {
            var node = buildCollectionItem(item);
            if (node) {
              ul.appendChild(node);
            }
          });
          collectionList.appendChild(ul);
        }
      }
    }
    if (collectionEmpty) {
      if (filtered.length === 0) {
        collectionEmpty.textContent = tr(config.emptyKey);
        collectionEmpty.hidden = false;
      } else {
        collectionEmpty.hidden = true;
        collectionEmpty.textContent = "";
      }
    }
  }

  // ---- 홈 뷰 렌더 ----
  // 홈에 표시할 실제 행사(표시 규칙 통과분)를 모읍니다. 없으면 빈 배열(가짜 생성 금지).
  function homeVisibleEvents() {
    return ALL_EVENTS.filter(isEventVisible);
  }

  // 2026-12-18 B-3: '더 보기'를 누를 때 한 번에 붙일 개수.
  //  - 휴대폰(760px 이하) 12건, 넓은 화면 24건. (305건을 38번 눌러야 하던 문제 완화)
  function moreEventsStep() {
    var width = typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 1440;
    return width <= 760 ? 12 : 24;
  }

  // 홈 행사 목록을 상태·분류 필터로 거릅니다. 날짜 오름차순(가까운 일정 우선).
  // 종료된 행사(종료 다음날부터)는 isEventVisible로 이미 제외됩니다(미확인은 기존 정책대로 제외 안 함).
  function homeFilteredEvents() {
    var list = ALL_EVENTS.filter(function (event) {
      // endDate 미확인 행사도 ‘미확인’ 상태로 보여줄 수 있어야 하므로
      // 만료 판정은 종료일이 있는 행사에만 적용합니다.
      if (isIsoDate(event.endDate) && !isEventVisible(event)) {
        return false;
      }
      // 2026-12-13: 날짜·지역 조건과 종료 행사 제외(탐색 결과).
      if (!eventMatchesScheduleFilters(event)) {
        return false;
      }
      if (state.homeCategory !== "all") {
        // 홈 분류 필터: 명시적 '팬사인회'는 팬미팅 범주로 함께 봅니다(중복 없음).
        var eventCategory = event.category;
        if (eventCategory === FANSIGN_GENRE_KEY) {
          eventCategory = "팬미팅";
        }
        if (eventCategory !== state.homeCategory) {
          return false;
        }
      }
      return statusFilterMatches(event, state.homeStatus);
    });
    list.sort(function (a, b) {
      var da = kstDate(a.startDate) || kstDate(a.endDate) || "9999-99-99";
      var db = kstDate(b.startDate) || kstDate(b.endDate) || "9999-99-99";
      if (da === db) {
        return 0;
      }
      return da < db ? -1 : 1;
    });
    // 2026-12-18 B-1: 홈 기본(일정순)은 '곧 시작하는 행사'를 먼저 보여 줍니다.
    //  - 제목이 '다가오는 행사'인데도 2015·2016 오픈런이 맨 앞에 오던 문제를 고칩니다.
    //  - 시작일이 오늘 이후인 행사를 시작일 가까운 순으로 먼저, 이미 진행 중인 장기·오픈런은 그 뒤로.
    //  - 분류 화면의 '일정순'(진행중 맨 앞) 정의는 바꾸지 않습니다(홈에만 적용).
    // 2026-12-11: 홈 정렬 필터가 있으면 그 기준(최신·평점·리뷰·조회수)을 적용합니다.
    // 2026-12-20: 홈 기본은 추천순(featured), '일정순'은 예전 일정순을 그대로 씁니다.
    var homeSort = state.homeSort || HOME_SORT_DEFAULT;
    if (homeSort === HOME_SORT_DEFAULT) {
      return sortEventsForHomeFeatured(list);
    }
    if (homeSort === "schedule") {
      return sortEventsForHomeSchedule(list);
    }
    return sortEventsForDisplay(list, homeSort);
  }

  // 2026-12-20: 새로고침할 때 사용자가 고른 홈 정렬을 이어서 씁니다(같은 탭의 새로고침만).
  // 새 주소 이동·새 방문에서는 기본값(추천순)으로 시작합니다.
  var HOME_SORT_STORAGE_KEY = "guide-home-sort-v1";
  var HOME_SORT_VALUES = ["featured", "schedule", "latest", "rating", "reviews", "views"];
  function restoreHomeSortOnReload() {
    try {
      var entries = window.performance && window.performance.getEntriesByType
        ? window.performance.getEntriesByType("navigation")
        : [];
      var navType = entries && entries[0] ? entries[0].type : "";
      if (navType !== "reload") {
        return;
      }
      var saved = window.sessionStorage.getItem(HOME_SORT_STORAGE_KEY);
      if (saved && HOME_SORT_VALUES.indexOf(saved) !== -1) {
        state.homeSort = saved;
      }
    } catch (err) {
      // 저장을 못 읽는 환경에서는 기본값을 씁니다.
    }
  }
  function storeHomeSortPreference() {
    try {
      window.sessionStorage.setItem(HOME_SORT_STORAGE_KEY, state.homeSort || HOME_SORT_DEFAULT);
    } catch (err) {
      // 저장이 막힌 환경은 넘어갑니다.
    }
  }

  // 홈 '다가오는 행사' 정렬의 공통 비교(원본 배열은 바꾸지 않음).
  //  - groupFor(event, timingGroup)가 묶음 번호를 정하고(작을수록 먼저),
  //    같은 묶음에서는 시작일 가까운(오름차순) 순, 같은 날짜는 확인된 공연 시각 순, 그다음 자료 순서입니다.
  //  - timingGroup: 0 = 오늘 이후 시작(예정/오늘 시작), 1 = 진행 중(이미 시작), 2 = 시작일 미확인.
  function sortEventsForHomeByGroup(events, groupFor) {
    var today = todayKstIso();
    var decorated = (events || []).map(function (event, index) {
      var startIso = kstDate(event && event.startDate);
      var isUpcoming = isIsoDate(startIso) && startIso >= today;
      var isOngoing = isIsoDate(startIso) && startIso < today;
      var timingGroup = isUpcoming ? 0 : isOngoing ? 1 : 2;
      return {
        event: event,
        groupOrder: groupFor ? groupFor(event, timingGroup) : timingGroup,
        startKey: startIso || "9999-99-99",
        time: eventTimeText(event),
        index: index
      };
    });
    decorated.sort(function (a, b) {
      if (a.groupOrder !== b.groupOrder) {
        return a.groupOrder - b.groupOrder;
      }
      if (a.startKey !== b.startKey) {
        return a.startKey < b.startKey ? -1 : 1;
      }
      var at = a.time || "99:99";
      var bt = b.time || "99:99";
      if (at !== bt) {
        return at < bt ? -1 : 1;
      }
      return a.index - b.index;
    });
    return decorated.map(function (item) {
      return item.event;
    });
  }

  // 홈 '다가오는 행사' 전용 일정순 정렬.
  //  - 그룹 순서: ① 오늘 이후 시작(예정/오늘 시작) ② 진행 중(이미 시작된 장기·오픈런) ③ 시작일 미확인
  function sortEventsForHomeSchedule(events) {
    return sortEventsForHomeByGroup(events, null);
  }

  // 2026-12-20 홈 추천순: 콘서트·방청·연극을 먼저 보여 줍니다.
  //  - 방청: 음악방송 대분류이거나, '기타 행사·방송'이면서 제목에 '방청'이 있는 행사.
  function isHomeFeaturedEvent(event) {
    if (!event) {
      return false;
    }
    if (
      eventMatchesMajorCategory(event, "콘서트") ||
      eventMatchesMajorCategory(event, "연극") ||
      eventMatchesMajorCategory(event, "음악방송")
    ) {
      return true;
    }
    if (eventMatchesMajorCategory(event, "기타 행사·방송")) {
      return String(event.title || "").indexOf("방청") !== -1;
    }
    return false;
  }

  // 홈 '다가오는 행사' 추천순 정렬.
  //  - 묶음 순서: ① 예정 콘서트·방청·연극 ② 예정 나머지 ③ 진행 중 콘서트·방청·연극
  //    ④ 진행 중 나머지 ⑤ 시작일 미확인
  function sortEventsForHomeFeatured(events) {
    return sortEventsForHomeByGroup(events, function (event, timingGroup) {
      if (timingGroup === 2) {
        return 4;
      }
      var featured = isHomeFeaturedEvent(event);
      if (timingGroup === 0) {
        return featured ? 0 : 1;
      }
      return featured ? 2 : 3;
    });
  }

  // 홈 행사 3종류+기타 건수(표시 규칙 통과분 기준).
  function homeCategoryCounts() {
    var counts = { "공연": 0, "팬미팅": 0, "음악방송": 0, "기타 행사·방송": 0 };
    homeVisibleEvents().forEach(function (event) {
      if (!event) {
        return;
      }
      var key = event.category;
      // 명시적 '팬사인회'는 팬미팅 범주로 함께 셉니다(중복 계상 없음: 카테고리 하나만 증가).
      if (key === FANSIGN_GENRE_KEY) {
        key = "팬미팅";
      }
      if (counts[key] !== undefined) {
        counts[key] += 1;
      }
    });
    return counts;
  }

  // 홈 히어로 오른쪽 '다가오는 일정' 패널: 표시 규칙을 통과한 '예정' 행사 중
  // 시작일이 가까운 3건만 보여줍니다. 자료를 새로 만들지 않고, 없으면 패널을 숨깁니다.
  function formatHomeAgendaDate(iso) {
    if (!isIsoDate(iso)) {
      return "";
    }
    var parts = iso.split("-");
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var date = new Date(Date.UTC(year, month - 1, day));
    if (currentLang() !== "ko") {
      try {
        return new Intl.DateTimeFormat(languageTag(), {
          month: "short",
          day: "numeric",
          weekday: "short",
          timeZone: "UTC"
        }).format(date);
      } catch (e) {
        return iso;
      }
    }
    var weekdays = ["일", "월", "화", "수", "목", "금", "토"];
    var weekday = weekdays[date.getUTCDay()];
    return parts[0] + "." + parts[1] + "." + parts[2] + " (" + weekday + ")";
  }

  function renderHomeAgenda() {
    var box = document.getElementById("home-banner-agenda");
    var list = document.getElementById("home-agenda-list");
    if (!box || !list) {
      return;
    }
    var upcoming = ALL_EVENTS.filter(function (event) {
      if (!event || !isIsoDate(event.startDate)) {
        return false;
      }
      if (!isEventVisible(event)) {
        return false;
      }
      return eventStatus(event) === "upcoming";
    });
    upcoming.sort(function (a, b) {
      var da = kstDate(a.startDate) || "9999-99-99";
      var db = kstDate(b.startDate) || "9999-99-99";
      if (da === db) {
        return 0;
      }
      return da < db ? -1 : 1;
    });
    var items = upcoming.slice(0, 3);
    list.innerHTML = "";
    if (items.length === 0) {
      box.hidden = true;
      return;
    }
    items.forEach(function (event) {
      var li = document.createElement("li");
      li.className = "home-agenda-item";
      var link = document.createElement("a");
      link.className = "home-agenda-link";
      link.href = findRoutableEvent(event.id)
        ? "#/event/" + encodeURIComponent(event.id)
        : NAV_HASH_BY_MAJOR[tabKeyForEvent(event)] || "#/events/concert";
      link.appendChild(
        buildTextElement("span", "home-agenda-date", formatHomeAgendaDate(event.startDate))
      );
      var copy = document.createElement("span");
      copy.className = "home-agenda-copy";
      copy.appendChild(
        buildTextElement(
          "strong",
          "home-agenda-event",
          displayTextWithKoreanDates(event.title) || "(제목 없음)"
        )
      );
      var meta = localizePlaceText(event.placeText) || localizeTerm(eventGenre(event)) || localizeTerm(event.category) || "";
      if (meta) {
        copy.appendChild(buildTextElement("span", "home-agenda-meta", meta));
      }
      link.appendChild(copy);
      var arrow = document.createElement("span");
      arrow.className = "home-agenda-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      link.appendChild(arrow);
      li.appendChild(link);
      list.appendChild(li);
    });
    box.hidden = false;
  }

  function buildHomeStatusChip(key, label) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "home-status-chip" + (state.homeStatus === key ? " is-active" : "");
    btn.setAttribute("data-status", key);
    btn.setAttribute("aria-pressed", state.homeStatus === key ? "true" : "false");
    btn.textContent = label;
    btn.addEventListener("click", function () {
      state.homeStatus = key;
      state.homeLimit = moreEventsStep();
      renderHome();
    });
    return btn;
  }

  function buildHomeCategoryChip(key, label) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "home-cat-chip" + (state.homeCategory === key ? " is-active" : "");
    btn.setAttribute("data-category", key);
    btn.setAttribute("aria-pressed", state.homeCategory === key ? "true" : "false");
    btn.textContent = label;
    btn.addEventListener("click", function () {
      state.homeCategory = key;
      state.homeLimit = moreEventsStep();
      renderHome();
    });
    return btn;
  }

  // ---- 2026-12-19: 상단 한 줄 공지 띠(가까운 '예정' 행사 최대 5건 왼쪽 흐름) ----
  //  - 고르는 기준·정렬은 이전과 같습니다(표시 규칙 통과 + 상세 라우트 가능, 시작일 가까운 순).
  //  - 제목과 장소가 모두 같은 행사는 가장 가까운 1건만 넣습니다(중복 방지 → 다음 행사로 채움).
  //  - 예정이 5건 미만이면 있는 만큼만. 예정이 0건이면 진행 중(최대 5건)과 '진행 중' 표시.
  //    둘 다 없으면 띠를 숨깁니다. 자료에 없는 문구를 만들지 않습니다.
  var TOP_NOTICE_LIMIT = 5;

  // 흐름 상태는 화면을 다시 그려도 이어지도록 모듈 지역 변수에 보관합니다.
  var topNoticeTickerState = {
    signature: "",       // 현재 띠에 담긴 항목의 지문(내용이 같으면 DOM을 다시 만들지 않음)
    paused: false,       // 사용자가 멈춤 버튼을 눌렀는지
    hovered: false,      // 마우스가 흐르는 칸 위에 있는지(터치 엔터는 무시)
    focused: false,      // 키보드(:focus-visible) 초점이 안쪽 링크에 있는지
    durationMs: 0,       // 한 묶음이 지나가는 데 걸리는 시간
    width: 0,            // 잰 한 묶음 너비
    observer: null,      // 칸 크기 관찰자
    observedSeqs: [],    // 관찰 중인 묶음(다시 그릴 때 새 묶음으로 교체)
    bound: false,        // 이벤트·관찰자를 이미 달았는지(매번 새로 달지 않게)
    reduced: false,      // 움직임 줄이기(기기 설정 또는 사용자 설정)
    wasHidden: true      // 직전 그리기에서 띠가 숨겨져 있었는지(다시 보일 때 초기화)
  };

  // 묶음 끝에도 항목 사이와 같은 구분점·간격을 둬 이음매 간격을 맞춥니다(수정 1-1).
  function buildTopNoticeSep() {
    var sep = document.createElement("span");
    sep.className = "top-notice-sep";
    sep.setAttribute("aria-hidden", "true");
    return sep;
  }

  // 흐르는 칸의 가로 스크롤 위치를 되돌립니다(키보드 초점이 떠난 뒤 빈칸 방지, 수정 1-3).
  function resetTopNoticeScroll() {
    var viewport = document.getElementById("top-notice-viewport");
    if (viewport && viewport.scrollLeft) {
      viewport.scrollLeft = 0;
    }
  }

  // 초점 받은 항목이 칸 안에 보이도록 칸의 scrollLeft를 직접 계산합니다(페이지는 움직이지 않음).
  function revealTopNoticeItem(item) {
    var viewport = document.getElementById("top-notice-viewport");
    if (!viewport || !item || !item.getBoundingClientRect) {
      return;
    }
    var itemRect = item.getBoundingClientRect();
    var viewRect = viewport.getBoundingClientRect();
    if (itemRect.left < viewRect.left) {
      viewport.scrollLeft += itemRect.left - viewRect.left;
    } else if (itemRect.right > viewRect.right) {
      viewport.scrollLeft += itemRect.right - viewRect.right;
    }
  }

  // 키보드(:focus-visible) 초점일 때만 멈춥니다(마우스·손가락 누름 초점은 멈추지 않음. 수정 1-4).
  function isTickerKeyboardFocus(el) {
    if (!el) {
      return false;
    }
    try {
      return el.matches(":focus-visible");
    } catch (err) {
      return false;
    }
  }

  function topNoticeTracks() {
    var track = document.getElementById("top-notice-text");
    if (!track) {
      return null;
    }
    return {
      track: track,
      primary: track.querySelector(".top-notice-seq[data-primary]"),
      duplicate: track.querySelector('.top-notice-seq[aria-hidden="true"]')
    };
  }

  // 움직임 줄이기 여부.
  //  2026-12-19 사용자 요청: '다음 일정' 흐르는 띠는 앱 안에서 사용자가 직접 '움직임 줄이기'를
  //  켰을 때만 멈춥니다. 기기(운영체제) 설정만 켜져 있는 경우에는 휴대폰에서도 계속 흐릅니다.
  //  (전역 prefers-reduced-motion 규칙은 그대로 두고, 띠의 흐름만 이 기준을 씁니다.)
  function topNoticeReduced() {
    if (state && state.reduceMotion) {
      return true;
    }
    return document.documentElement.getAttribute("data-reduce-motion") === "true";
  }

  // 한 묶음 너비를 재어 시간을 정합니다(컴퓨터 초당 약 50px, 좁은 화면 약 40px).
  // 띠가 숨어 너비가 0일 때는 재지 않습니다(보일 때 다시 잽니다).
  function measureTopNoticeTicker() {
    var parts = topNoticeTracks();
    var box = document.getElementById("top-notice");
    var viewport = document.getElementById("top-notice-viewport");
    if (!parts || !parts.primary || !box || box.hidden) {
      return;
    }
    // 한 묶음이 칸보다 좁으면 빈틈이 생기므로, 두 묶음 모두 최소 폭을 칸 너비로 맞춥니다.
    var viewportWidth = viewport && viewport.clientWidth ? viewport.clientWidth : 0;
    if (viewportWidth > 0) {
      var minWidth = viewportWidth + "px";
      [parts.primary, parts.duplicate].forEach(function (seq) {
        if (seq) {
          seq.style.minWidth = minWidth;
        }
      });
    }
    var width = parts.primary.getBoundingClientRect().width;
    if (!width || width < 1) {
      return;
    }
    var speed = window.innerWidth <= 767 ? 40 : 50;
    var durationMs = Math.round((width / speed) * 1000);
    if (durationMs < 4000) {
      durationMs = 4000;
    }
    topNoticeTickerState.width = Math.round(width);
    topNoticeTickerState.durationMs = durationMs;
    parts.track.style.setProperty("--top-notice-duration", durationMs + "ms");
    parts.track.classList.add("is-measured");
  }

  // 멈춤·재생 상태를 화면(클래스)과 버튼에 반영합니다.
  function applyTopNoticeTickerState() {
    var box = document.getElementById("top-notice");
    var parts = topNoticeTracks();
    var toggle = document.getElementById("top-notice-toggle");
    var icon = document.getElementById("top-notice-toggle-icon");
    var label = document.getElementById("top-notice-toggle-label");
    if (!box || !parts || !parts.track) {
      return;
    }
    var reduced = topNoticeTickerState.reduced;
    var stopped = reduced ? true : topNoticeTickerState.paused || topNoticeTickerState.hovered || topNoticeTickerState.focused;
    parts.track.classList.toggle("is-paused", !!stopped);
    // 움직임 줄이기(기기 설정만 켠 경우 포함): 흐르지 않고 옆으로 밀어 봅니다.
    var viewport = document.getElementById("top-notice-viewport");
    if (viewport) {
      viewport.classList.toggle("is-static", !!reduced);
    }
    // 멈춤/재생 버튼: 움직임 줄이기면 숨깁니다.
    if (toggle) {
      toggle.hidden = reduced;
      var showResume = !!topNoticeTickerState.paused;
      if (icon) {
        // 글자 아이콘 대신 CSS로 그리는 도형(.top-notice-toggle-icon)을 씁니다(색 그림 방지).
        icon.setAttribute("data-state", showResume ? "resume" : "pause");
      }
      if (label) {
        label.textContent = showResume ? tr("tickerResume") : tr("tickerPause");
      }
      toggle.setAttribute("aria-label", showResume ? tr("tickerResume") : tr("tickerPause"));
      // aria-pressed 는 쓰지 않습니다(이름이 '멈추기/다시 시작'으로 바뀌어 겹쳐 읽힘).
      toggle.removeAttribute("aria-pressed");
    }
  }

  // 띠 이벤트·관찰자를 한 번만 답니다.
  function bindTopNoticeTicker() {
    if (topNoticeTickerState.bound) {
      return;
    }
    var box = document.getElementById("top-notice");
    var parts = topNoticeTracks();
    if (!box || !parts || !parts.track) {
      return;
    }
    topNoticeTickerState.bound = true;
    var track = parts.track;
    var viewport = document.getElementById("top-notice-viewport");

    // 올림 감지는 흐르는 칸에만, 마우스(pointerType=mouse)일 때만 합니다.
    //  - 휴대폰 터치 뒤 따라오는 가짜 mouseenter/mouseleave 때문에 계속 멈추던 문제를 막습니다.
    if (viewport) {
      viewport.addEventListener("pointerenter", function (ev) {
        if (ev && ev.pointerType && ev.pointerType !== "mouse") {
          return;
        }
        topNoticeTickerState.hovered = true;
        applyTopNoticeTickerState();
      });
      viewport.addEventListener("pointerleave", function (ev) {
        if (ev && ev.pointerType && ev.pointerType !== "mouse") {
          return;
        }
        topNoticeTickerState.hovered = false;
        applyTopNoticeTickerState();
      });
      // 구형 포인터 이벤트만 있는 환경 대비(마우스 올림/벗어남).
      viewport.addEventListener("mouseleave", function () {
        if (topNoticeTickerState.hovered) {
          topNoticeTickerState.hovered = false;
          applyTopNoticeTickerState();
        }
      });
    }
    // 초점: 키보드(:focus-visible) 초점일 때만 멈춥니다.
    track.addEventListener("focusin", function (ev) {
      if (!isTickerKeyboardFocus(ev && ev.target)) {
        return;
      }
      topNoticeTickerState.focused = true;
      applyTopNoticeTickerState();
      revealTopNoticeItem(ev.target.closest(".top-notice-item"));
    });
    track.addEventListener("focusout", function (ev) {
      // 초점이 띠 밖으로 완전히 나갔을 때만 이어서 갑니다.
      if (ev && ev.relatedTarget && track.contains(ev.relatedTarget)) {
        return;
      }
      topNoticeTickerState.focused = false;
      // 초점이 떠나면 칸 스크롤을 처음으로 되돌립니다(오른쪽 빈칸 방지).
      resetTopNoticeScroll();
      applyTopNoticeTickerState();
    });

    var toggle = document.getElementById("top-notice-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        topNoticeTickerState.paused = !topNoticeTickerState.paused;
        applyTopNoticeTickerState();
      });
    }

    // 칸·묶음 크기가 바뀌면(창 크기·글꼴·언어) 시간을 다시 잽니다.
    if (typeof window.ResizeObserver === "function") {
      topNoticeTickerState.observer = new window.ResizeObserver(function () {
        measureTopNoticeTicker();
      });
      observeTopNoticeTargets();
    }
    window.addEventListener("resize", measureTopNoticeTicker);
  }

  // 관찰 대상(칸 + 현재 묶음들)을 관찰합니다. 다시 그리면 새 묶음으로 교체합니다.
  function observeTopNoticeTargets() {
    var observer = topNoticeTickerState.observer;
    if (!observer || typeof observer.observe !== "function") {
      return;
    }
    (topNoticeTickerState.observedSeqs || []).forEach(function (seq) {
      try {
        observer.unobserve(seq);
      } catch (err) {
        /* 이미 사라진 요소는 무시합니다. */
      }
    });
    topNoticeTickerState.observedSeqs = [];
    var viewport = document.getElementById("top-notice-viewport");
    if (viewport) {
      observer.observe(viewport);
    }
    var parts = topNoticeTracks();
    if (parts && parts.primary) {
      observer.observe(parts.primary);
      topNoticeTickerState.observedSeqs.push(parts.primary);
    }
    if (parts && parts.duplicate) {
      observer.observe(parts.duplicate);
      topNoticeTickerState.observedSeqs.push(parts.duplicate);
    }
  }

  // 항목 한 줄: 날짜 + 제목 · 장소 (없는 내용은 만들지 않음).
  function buildTopNoticeItem(event) {
    var link = document.createElement("a");
    link.className = "top-notice-item";
    link.href = "#/event/" + encodeURIComponent(event.id);
    var dateText = formatHomeAgendaDate(event.startDate);
    if (dateText) {
      link.appendChild(buildTextElement("b", "top-notice-item-date", dateText + " "));
    }
    link.appendChild(
      document.createTextNode(displayTextWithKoreanDates(event.title) || "공연 안내")
    );
    var meta = localizePlaceText(event.placeText) || localizeTerm(eventGenre(event)) || localizeTerm(event.category) || "";
    if (meta) {
      link.appendChild(document.createTextNode(" · " + meta));
    }
    return link;
  }

  // 묶음 하나를 만듭니다. 각 항목 뒤에 구분점을 두어, 마지막 항목 뒤에도 항목 사이와
  // 같은 간격이 생기게 합니다(이음매 간격이 항목 사이와 같아짐).
  function buildTopNoticeSequence(items, primary, reduced) {
    var seq = document.createElement("div");
    seq.className = "top-notice-seq";
    if (primary) {
      seq.setAttribute("data-primary", "true");
    } else {
      // 두 번째 묶음: 화면 낭독기에서 숨기고, 링크는 탭 순서에서 뺍니다(마우스 클릭은 정상).
      seq.setAttribute("aria-hidden", "true");
    }
    items.forEach(function (event) {
      var link = buildTopNoticeItem(event);
      if (!primary) {
        link.setAttribute("tabindex", "-1");
      }
      seq.appendChild(link);
      var sep = buildTopNoticeSep();
      if (!primary && reduced) {
        // 움직임 줄이기에서는 두 번째 묶음을 쓰지 않으므로 표시되지 않습니다.
        sep.setAttribute("data-trailing", "true");
      }
      seq.appendChild(sep);
    });
    return seq;
  }

  function renderTopNotice() {
    var box = document.getElementById("top-notice");
    var tag = document.getElementById("top-notice-tag");
    var track = document.getElementById("top-notice-text");
    if (!box || !tag || !track) {
      return;
    }
    var routable = ALL_EVENTS.filter(function (event) {
      if (!event || !event.id || !findRoutableEvent(event.id)) {
        return false;
      }
      // 2026-12-19 사용자 요청(지시 6): 상단 '다음 일정' 띠에는 전시를 넣지 않습니다.
      //  - 전시는 기간이 길어 띠 5칸을 모두 차지할 수 있어, 예정 공연이 우선 보이게 합니다.
      return event.category !== "전시";
    });
    var upcoming = routable.filter(function (event) {
      return eventStatus(event) === "upcoming";
    });
    upcoming.sort(function (a, b) {
      var da = kstDate(a.startDate) || "9999-99-99";
      var db = kstDate(b.startDate) || "9999-99-99";
      if (da === db) {
        return 0;
      }
      return da < db ? -1 : 1;
    });
    var picks = pickDistinctTopNoticeEvents(upcoming, TOP_NOTICE_LIMIT);
    var isUpcoming = picks.length > 0;
    if (picks.length === 0) {
      var ongoing = routable.filter(function (event) {
        return eventStatus(event) === "ongoing";
      });
      ongoing.sort(function (a, b) {
        var da = kstDate(a.endDate) || "9999-99-99";
        var db = kstDate(b.endDate) || "9999-99-99";
        if (da === db) {
          return 0;
        }
        return da < db ? -1 : 1;
      });
      picks = pickDistinctTopNoticeEvents(ongoing, TOP_NOTICE_LIMIT);
    }
    if (picks.length === 0) {
      box.hidden = true;
      track.innerHTML = "";
      topNoticeTickerState.signature = "";
      topNoticeTickerState.wasHidden = true;
      return;
    }

    tag.textContent = isUpcoming ? tr("nextSchedule") : tr("ongoingTag");
    box.setAttribute("data-notice-kind", isUpcoming ? "upcoming" : "ongoing");

    topNoticeTickerState.reduced = topNoticeReduced();

    // 내용이 같으면(항목 id·표시 문구·언어·표시 종류가 같으면) DOM을 다시 만들지 않습니다.
    //  - 다시 그려도 흐름이 처음으로 돌아가지 않게 합니다.
    var signature = (isUpcoming ? "u:" : "o:") + currentLang() + "|" + picks
      .map(function (event) {
        return event.id + "~" + (displayTextWithKoreanDates(event.title) || "") + "~" +
          (localizePlaceText(event.placeText) || "");
      })
      .join("||") + "|r:" + (topNoticeTickerState.reduced ? "1" : "0");

    var structureOk;
    if (topNoticeTickerState.reduced) {
      // 움직임 줄이기에서는 첫 번째 묶음만 있으면 정상입니다(두 번째 묶음 없음).
      structureOk = !!track.querySelector(".top-notice-seq[data-primary]");
    } else {
      structureOk = !!track.querySelector(".top-notice-seq[data-primary]") &&
        !!track.querySelector('.top-notice-seq[aria-hidden="true"]');
    }
    var sameContent = signature === topNoticeTickerState.signature && structureOk;

    if (!sameContent) {
      track.innerHTML = "";
      var primarySeq = buildTopNoticeSequence(picks, true, topNoticeTickerState.reduced);
      track.appendChild(primarySeq);
      if (!topNoticeTickerState.reduced) {
        track.appendChild(buildTopNoticeSequence(picks, false, topNoticeTickerState.reduced));
      }
      topNoticeTickerState.signature = signature;
      // 내용이 바뀌었으면 한 번 잽니다(보이는 상태에서).
      measureTopNoticeTicker();
    }

    // 숨어 있다가 다시 보이면 올림·초점·스크롤을 처음 상태로 되돌립니다(사용자가 버튼으로
    // 멈춘 paused 상태는 유지).
    if (topNoticeTickerState.wasHidden) {
      topNoticeTickerState.hovered = false;
      topNoticeTickerState.focused = false;
      resetTopNoticeScroll();
    }
    topNoticeTickerState.wasHidden = false;

    box.hidden = false;
    bindTopNoticeTicker();
    if (!sameContent) {
      // 내용을 새로 만들었으면 새 묶음을 크기 관찰자에 다시 등록합니다.
      observeTopNoticeTargets();
      measureTopNoticeTicker();
    }
    applyTopNoticeTickerState();
    // 창 크기·글꼴·언어 변경으로 이미 그려 둔 띠를 다시 볼 때도 시간을 잽니다.
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(measureTopNoticeTicker);
    } else {
      measureTopNoticeTicker();
    }
  }

  // 제목과 장소가 모두 같은 행사는 가장 가까운 1건만 남기고 상한까지 채웁니다.
  function pickDistinctTopNoticeEvents(sorted, limit) {
    var seen = {};
    var out = [];
    sorted.some(function (event) {
      var title = displayTextWithKoreanDates(event.title) || "";
      var place = localizePlaceText(event.placeText) || "";
      var key = title + "\u0000" + place;
      if (seen[key]) {
        return false;
      }
      seen[key] = true;
      out.push(event);
      return out.length >= limit;
    });
    return out;
  }

  // 2026-12-19: 홈 '다가오는 행사' 제목 바로 아래의 '주요 일정' 버튼.
  //  - 예전 상단 '주요 일정' 버튼을 홈 안으로 옮겨 한 번에 눌리는 버튼 1개로 둡니다.
  //  - 오늘 오픈·오늘 마감은 기존 주요 일정 화면과 같은 계산(collectionAllItems)을 씁니다.
  function renderHomeCollectionsCta() {
    var slot = document.getElementById("home-collections-cta");
    if (!slot) {
      return;
    }
    slot.innerHTML = "";
    var link = document.createElement("a");
    link.className = "home-collections-cta";
    link.href = "#/collections";
    link.setAttribute("data-collections-cta", "true");

    var icon = document.createElement("span");
    icon.className = "home-collections-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="3" y="5" width="18" height="16" rx="3"/>' +
      '<path d="M8 3v4M16 3v4M3 10h18"/>' +
      '<path d="M8 14h2M12 14h2M16 14h.01M8 17h2M12 17h2"/>' +
      "</svg>";
    link.appendChild(icon);

    var body = document.createElement("span");
    body.className = "home-collections-body";
    body.appendChild(buildTextElement("span", "home-collections-title", tr("collections")));
    body.appendChild(buildTextElement("span", "home-collections-desc", tr("collectionsCtaDesc")));

    var todayIso = todayKstIso();
    var items =
      typeof collectionAllItems === "function" ? collectionAllItems(todayIso) : [];
    var openCount =
      typeof collectionItemsForTab === "function"
        ? collectionItemsForTab(items, "today-open", todayIso).length
        : 0;
    var closeCount =
      typeof collectionItemsForTab === "function"
        ? collectionItemsForTab(items, "today-close", todayIso).length
        : 0;
    if (openCount > 0 || closeCount > 0) {
      var counts = document.createElement("span");
      counts.className = "home-collections-counts";
      if (openCount > 0) {
        counts.appendChild(
          buildTextElement(
            "span",
            "home-collections-count",
            tr("collectionsTodayOpen") + " " + openCount
          )
        );
      }
      if (openCount > 0 && closeCount > 0) {
        counts.appendChild(buildTextElement("span", "home-collections-count-sep", "·"));
      }
      if (closeCount > 0) {
        counts.appendChild(
          buildTextElement(
            "span",
            "home-collections-count",
            tr("collectionsTodayClose") + " " + closeCount
          )
        );
      }
      body.appendChild(counts);
    }
    link.appendChild(body);

    var arrow = document.createElement("span");
    arrow.className = "home-collections-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    link.appendChild(arrow);
    slot.appendChild(link);
  }

  function renderHome() {
    if (!homeView) {
      return;
    }
    storeHomeSortPreference();
    // 0) 히어로 오른쪽 '다가오는 일정' 3건(있을 때만) + 상단 한 줄 공지.
    renderHomeAgenda();
    renderTopNotice();
    renderHomeCollectionsCta();
    renderHomeTopRated();
    var updates =
      typeof window.GUIDE_UPDATES !== "undefined" && window.GUIDE_UPDATES
        ? window.GUIDE_UPDATES
        : null;

    // 1) 공연·팬미팅·음악방송 전체 목록(우선 표시) — 건수·빠른 분류/상태 필터.
    if (homeEventList) {
      homeEventList.innerHTML = "";
      renderQuickFilters("home");
      renderAppliedConditions("home");

      if (homeSortSelect) {
        homeSortSelect.value = state.homeSort || HOME_SORT_DEFAULT;
      }
      if (homeDateFilter) {
        homeDateFilter.value = state.scheduleDate;
      }
      if (homeRegionFilter) {
        homeRegionFilter.value = state.scheduleRegion;
      }

      var counts = homeCategoryCounts();

      // 분류 빠른 필터(건수 포함).
      if (homeCategoryFilters) {
        homeCategoryFilters.innerHTML = "";
        homeCategoryFilters.appendChild(
          buildHomeCategoryChip("all", "전체 " + (counts["공연"] + counts["팬미팅"] + counts["음악방송"] + counts["기타 행사·방송"]))
        );
        homeCategoryFilters.appendChild(buildHomeCategoryChip("공연", "공연 " + counts["공연"]));
        homeCategoryFilters.appendChild(buildHomeCategoryChip("팬미팅", "팬미팅 " + counts["팬미팅"]));
        homeCategoryFilters.appendChild(buildHomeCategoryChip("음악방송", "음악방송 " + counts["음악방송"]));
        homeCategoryFilters.appendChild(buildHomeCategoryChip("기타 행사·방송", "기타 행사·방송 " + counts["기타 행사·방송"]));
      }

      // 상태 필터(기본 = 진행중+예정).
      // 2026-11-20: 종료된 행사를 종료 다음날부터 즉시 숨기므로 '최근 종료' 필터와
      // '종료 후 7일' 안내 문구는 제거했습니다.
      if (homeStatusFilters) {
        homeStatusFilters.innerHTML = "";
        homeStatusFilters.appendChild(buildHomeStatusChip("all", statusLabelText("all")));
        homeStatusFilters.appendChild(buildHomeStatusChip("ongoing", statusLabelText("ongoing")));
        homeStatusFilters.appendChild(buildHomeStatusChip("upcoming", statusLabelText("upcoming")));
        homeStatusFilters.appendChild(buildHomeStatusChip("unknown", statusLabelText("unknown")));
      }

      var events = homeFilteredEvents();
      var homeResultCount = document.getElementById("home-result-count");
      if (homeResultCount) {
        homeResultCount.textContent = countText("eventsCount", events.length);
      }
      var shown = events.slice(0, state.homeLimit);

      // 행사 확인 시각(eventsUpdatedAt).
      var updatedAt = "";
      if (updates && updates.eventsUpdatedAt) {
        updatedAt = kstDateTime(updates.eventsUpdatedAt);
      }
      if (!updatedAt) {
        var cov = updates && updates.coverage ? updates.coverage : null;
        if (cov && cov.eventCheckedAt) {
          updatedAt = kstDateTime(cov.eventCheckedAt);
        }
      }
      if (events.length === 0) {
        if (state.homeCategory === "음악방송") {
          // 음악방송: 실제 방청 모집 원문을 확인하지 못했습니다(0건=미확인).
          // 편성표를 모집으로 만들지 않고, 회차 모집과 방송별 신청 안내를 분리해 보여줍니다.
          homeEventList.appendChild(buildBroadcastHomeBlock());
        } else {
          var msg =
            state.homeStatus === "unknown"
              ? tr("emptyUnknown")
              : state.quickFilter === "openSoon"
                ? tr("emptyQuickOpen")
                : state.quickFilter === "closingSoon"
                  ? tr("emptyQuickClosing")
                  : tr("emptyHome");
          homeEventList.appendChild(buildHomeEmptyState(msg));
        }
      } else {
        // 2026-12-14 사용자 요청: 날짜 묶음 제목을 카드 위에 따로 넣지 않고,
        // 정렬된 카드가 페이지 폭을 빈틈없이 채우도록 이어서 그립니다.
        //  - 표시 한도(더 보기)는 정렬된 순서 기준으로 잘라 적용합니다.
        //  - 날짜는 각 카드의 '일정' 줄에 그대로 표시됩니다.
        // 2026-12-18 E-1: '관심 공연' 줄(설정이 있을 때만)은 '다가오는 행사' 8장 뒤에 넣습니다.
        //   설정이 없으면 줄도 빈 자리도 없습니다.
        // 2026-12-20: '관람객 평점 높은 공연' 줄은 홈 맨 위로 옮겼습니다(renderHomeTopRated).
        var interestRow = typeof buildInterestRow === "function" ? buildInterestRow() : null;
        // 현재 카드 열 수에 맞춰 '카드가 꽉 찬 첫 줄' 뒤에 넣습니다(5열=10장, 4열·2열=8장, 3열=9장).
        // 줄이 덜 찬 자리에서 끼어들어 오른쪽에 빈칸이 생기지 않게 합니다.
        var gridCols = homeGridColumnCount();
        var rowsInsertAfter = Math.max(8, Math.ceil(8 / gridCols) * gridCols);
        shown.forEach(function (event, index) {
          homeEventList.appendChild(buildHomeEventCard(event));
          if (index + 1 === rowsInsertAfter) {
            if (interestRow) {
              homeEventList.appendChild(interestRow);
            }
          }
        });
        // 보여 준 카드가 그 자리보다 적으면 마지막에 붙입니다.
        if (shown.length < rowsInsertAfter) {
          if (interestRow) {
            homeEventList.appendChild(interestRow);
          }
        }
        // 음악방송 분류에서 행사 카드가 있어도 방송별 공식 신청 안내는 함께 보여줍니다.
        if (state.homeCategory === "음악방송") {
          homeEventList.appendChild(buildBroadcastHomeBlock());
        }
      }

      // 더 보기(잘림 방지): 남은 건이 있을 때만 표시.
      if (homeEventMore) {
        if (events.length > shown.length) {
          homeEventMore.hidden = false;
          homeEventMore.textContent = tr("moreRemaining", {
            value: events.length - shown.length
          });
          homeEventMore.onclick = function () {
            state.homeLimit += moreEventsStep();
            renderHome();
          };
        } else {
          homeEventMore.hidden = true;
          homeEventMore.onclick = null;
        }
      }
      // 달력 보기: 같은 필터 결과를 월별로 배치합니다.
      if (homeCalendar) {
        buildScheduleCalendar(homeCalendar, events, tr("homeSectionTitle"));
      }
      applyScheduleView();
    }
  }

  // 홈 카드 격자의 현재 열 수(p1-features.css의 폭 기준과 같게).
  function homeGridColumnCount() {
    var width = typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 1440;
    if (width >= 1200) {
      return 5;
    }
    if (width >= 900) {
      return 4;
    }
    if (width >= 600) {
      return 3;
    }
    return 2;
  }

  // 홈 행사 카드: 목록 카드와 같은 2026-12-13 디자인 부품을 쓰되,
  function buildHomeEventCard(event) {
    var card = document.createElement("article");
    card.className = "card home-card td-card td-card-grid";
    if (event.id) {
      card.setAttribute("data-event-id", event.id);
    }
    card.setAttribute("data-category", cardCategoryKey(event));

    var stripe = document.createElement("span");
    stripe.className = "td-card-stripe";
    stripe.setAttribute("aria-hidden", "true");
    card.appendChild(stripe);

    card.appendChild(buildTicketCardBody(event));
    return card;
  }

  // ---- 2026-12-18 D-4: 관람객 평점 높은 공연(홈 가로 넘김 줄) ----
  //  - 자료(ratings.js)에 평점이 있는 행사 중 '진행 중·예정'(종료되지 않은) 공연만 대상.
  //  - 순서는 목록 정렬의 '평점순'과 같은 보정 점수(리뷰 수 가중 평균)를 그대로 씁니다.
  //  - '판매 순위'·'인기 순위'로 부르지 않습니다(그런 자료가 없음). 확인된 평점·리뷰만 근거로 합니다.
  var HOME_TOP_RATED_LIMIT = 8;

  function homeTopRatedEvents() {
    var candidates = [];
    (ALL_EVENTS || []).forEach(function (event) {
      if (!event || !event.id) {
        return;
      }
      if (isIsoDate(event.endDate) && !isEventVisible(event)) {
        return;
      }
      var status = eventStatus(event);
      if (status !== "ongoing" && status !== "upcoming") {
        return;
      }
      var info = eventRatingInfo(event.id);
      if (!info || info.rating == null) {
        return;
      }
      // 리뷰 수가 확인된 공연만 씁니다. 리뷰 수 없는 5.0(기본 보정만 받은 값)이
      // 오래전 오픈런 행사를 앞세우는 것을 막습니다(실제 관람객 후기 근거가 있는 값만).
      if (info.reviewCount == null || !(Number(info.reviewCount) >= 1)) {
        return;
      }
      candidates.push(event);
    });
    // 순서는 목록 정렬의 '평점순'과 완전히 같은 함수를 씁니다(보정 점수 → 평점 → 리뷰 → 시작일).
    var sorted = sortEventsForDisplay(candidates, "rating");
    return sorted.slice(0, HOME_TOP_RATED_LIMIT);
  }

  // 평점 높은 공연 카드 한 장(포스터 + 제목 + 평점·리뷰). 카드 전체가 상세로 이동하고,
  // 찜 별은 목록 카드와 같은 방식(아이콘 전용)으로 동작합니다.
  function buildHomeTopRatedCard(event) {
    var card = document.createElement("article");
    card.className = "card top-rated-card td-card";
    if (event.id) {
      card.setAttribute("data-event-id", event.id);
    }
    card.setAttribute("data-category", cardCategoryKey(event));

    var posterLink = eventDetailLink(event, "top-rated-poster-link");
    posterLink.setAttribute("aria-label", displayTextWithKoreanDates(event.title));
    var poster = buildCardPoster(event);
    if (poster) {
      posterLink.appendChild(poster);
      setupWidePosterBackdrop(posterLink, poster, "td-card-poster-backdrop");
    } else {
      posterLink.classList.add("is-empty");
    }
    card.appendChild(posterLink);

    var body = document.createElement("div");
    body.className = "top-rated-body";
    var title = buildTextElement("h3", "top-rated-title", "");
    var titleLink = eventDetailLink(event, "event-title-link");
    titleLink.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
    title.appendChild(titleLink);
    body.appendChild(title);
    appendEventMetrics(body, event, "top-rated-metrics", false);

    var side = document.createElement("div");
    side.className = "top-rated-side";
    var favBtn = buildFavoriteButton(event, "card-favorite-btn", true);
    if (favBtn) {
      side.appendChild(favBtn);
    }
    body.appendChild(side);
    card.appendChild(body);
    return card;
  }

  // 홈 맨 위(배너 바로 아래) 자리에 평점 높은 공연 줄을 그립니다(2026-12-20 사용자 요청).
  //  - 아래 목록의 조건(기간·지역·상태)과 상관없이 늘 같은 자리에 둡니다.
  //  - 별을 누르거나 조건을 바꿔 다시 그려도 옆으로 넘긴 위치를 지킵니다.
  function renderHomeTopRated() {
    var slot = document.getElementById("home-top-rated-slot");
    if (!slot) {
      return;
    }
    var oldRow = slot.querySelector(".home-top-rated-row");
    var scrollLeft = oldRow ? oldRow.scrollLeft : 0;
    slot.innerHTML = "";
    var section = buildHomeTopRatedRow();
    slot.hidden = !section;
    if (!section) {
      return;
    }
    slot.appendChild(section);
    if (scrollLeft > 0) {
      section.querySelector(".home-top-rated-row").scrollLeft = scrollLeft;
    }
  }

  // 평점 높은 공연 줄. 자료가 없으면 null.
  function buildHomeTopRatedRow() {
    var events = homeTopRatedEvents();
    if (!events.length) {
      return null;
    }
    var wrap = document.createElement("section");
    wrap.className = "home-top-rated";
    wrap.setAttribute("aria-labelledby", "home-top-rated-title");
    var head = document.createElement("div");
    head.className = "home-top-rated-head";
    var title = buildTextElement("h2", "home-top-rated-title", tr("homeTopRatedTitle"));
    title.id = "home-top-rated-title";
    head.appendChild(title);
    wrap.appendChild(head);
    var scroller = document.createElement("div");
    scroller.className = "home-top-rated-row";
    scroller.setAttribute("role", "list");
    events.forEach(function (event) {
      var item = document.createElement("div");
      item.className = "home-top-rated-item";
      item.setAttribute("role", "listitem");
      item.appendChild(buildHomeTopRatedCard(event));
      scroller.appendChild(item);
    });
    wrap.appendChild(scroller);
    wrap.appendChild(buildTextElement("p", "home-top-rated-note", tr("homeTopRatedNote")));
    return wrap;
  }

  // 홈 음악방송 필터 전용 블록: (A) 회차별 모집(0건=미확인) + (B) 방송별 신청 안내 카드.
  // 가이드는 행사 건수에 합산하지 않습니다. 편성표를 모집으로 표시하지 않습니다.
  function buildBroadcastHomeBlock() {
    var wrap = document.createElement("div");
    wrap.className = "home-broadcast-block";

    var recruitEvents = musicBroadcastEvents().filter(function (event) {
      if (!eventMatchesScheduleFilters(event)) {
        return false;
      }
      return statusFilterMatches(event, state.homeStatus);
    });
    var recruit = document.createElement("p");
    recruit.className = "broadcast-guide-recruit";
    recruit.textContent = recruitEvents.length
      ? "방청 회차 " + recruitEvents.length + "건"
      : "현재 확인된 방청 회차가 없습니다.";
    wrap.appendChild(recruit);

    var box = document.createElement("section");
    box.className = "broadcast-guide";
    var head = document.createElement("div");
    head.className = "broadcast-guide-head";
    head.appendChild(buildTextElement("h3", "broadcast-guide-title", "방송별 신청 안내"));
    box.appendChild(head);

    var guides = broadcastGuides().filter(function (g) {
      return !isGuideOfficiallyEnded(g);
    });
    var cards = document.createElement("div");
    cards.className = "broadcast-guide-cards";
    if (guides.length === 0) {
      cards.appendChild(buildTextElement("p", "home-empty", "등록된 방송별 안내가 없습니다."));
    } else {
      guides.forEach(function (guide) {
        cards.appendChild(buildBroadcastGuideCard(guide));
      });
    }
    box.appendChild(cards);

    var more = document.createElement("p");
    more.className = "home-empty-links";
    var link = document.createElement("a");
    link.href = "#/events/broadcast";
    link.className = "home-empty-link";
    link.textContent = "방송·방청 전체에서 보기";
    more.appendChild(link);
    box.appendChild(more);
    wrap.appendChild(box);
    return wrap;
  }

  // 추천 클릭으로 특정 방송 가이드 카드로 이동(포커스 가능). 없으면 영역 상단으로.
  function scrollToBroadcastGuide(guideId) {
    if (!broadcastGuideArea) {
      return;
    }
    var target = null;
    if (guideId) {
      var cards = broadcastGuideArea.querySelectorAll(".broadcast-guide-card[data-guide-id]");
      Array.prototype.some.call(cards, function (c) {
        if (c.getAttribute("data-guide-id") === guideId) {
          target = c;
          return true;
        }
        return false;
      });
    }
    if (!target) {
      target = broadcastGuideArea;
    }
    if (typeof target.focus === "function") {
      target.setAttribute("tabindex", "-1");
      target.focus();
    }
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "start" });
    }
  }

  // ---- 2026-12-18 E-1/E-2: 관심 설정·다녀온 공연(기기 저장) ----

  // ---------- E-1: 로그인 없는 관심 설정 ----------
  var INTEREST_SETTINGS_KEY = "guide-interest-settings-v1";
  var INTEREST_HOME_LIMIT = 8;
  var VISITED_RECORDS_KEY = "guide-visited-records-v1";
  var VISITED_NOTE_LIMIT = 100;
  var interestMemory = { categories: [], regions: [] };

  // 관심 분류 후보는 앱에 이미 있는 대분류 12개(공연 5탭 + 팬미팅 + 음악방송 + 페스티벌·클래식 등)에서
  // 실제 자료가 있는 것만 씁니다. '공연장'은 행사가 아니라 장소 화면이라 제외합니다.
  function interestCategoryKeys() {
    var order = ["콘서트", "연극", "뮤지컬", "팬미팅", "음악방송", "페스티벌", "클래식",
      "아동·가족", "전시", "축제·레저", "기타 행사·방송"];
    return order.filter(function (key) {
      return NAV_HASH_BY_MAJOR[key] && key !== "공연장";
    });
  }

  // 관심 지역 후보는 일정 필터가 쓰는 지역 목록을 그대로 씁니다(자료에 있는 지역만).
  function interestRegionKeys() {
    return regionFilterKeys().filter(function (key) {
      return key !== "unknown";
    });
  }

  function readInterestSettings() {
    var out = { categories: [], regions: [] };
    try {
      var raw = window.localStorage.getItem(INTEREST_SETTINGS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        var cats = Array.isArray(parsed.categories) ? parsed.categories : [];
        var regs = Array.isArray(parsed.regions) ? parsed.regions : [];
        var validCats = interestCategoryKeys();
        var validRegs = interestRegionKeys();
        out.categories = cats.filter(function (key) {
          return validCats.indexOf(String(key)) !== -1;
        }).map(String);
        out.regions = regs.filter(function (key) {
          return validRegs.indexOf(String(key)) !== -1;
        }).map(String);
      }
    } catch (err) {
      out = { categories: (interestMemory.categories || []).slice(), regions: (interestMemory.regions || []).slice() };
    }
    interestMemory = { categories: out.categories.slice(), regions: out.regions.slice() };
    return out;
  }

  function writeInterestSettings(settings) {
    var validCats = interestCategoryKeys();
    var validRegs = interestRegionKeys();
    var clean = {
      categories: (settings && settings.categories ? settings.categories : []).filter(function (key) {
        return validCats.indexOf(String(key)) !== -1;
      }).map(String),
      regions: (settings && settings.regions ? settings.regions : []).filter(function (key) {
        return validRegs.indexOf(String(key)) !== -1;
      }).map(String)
    };
    interestMemory = { categories: clean.categories.slice(), regions: clean.regions.slice() };
    try {
      window.localStorage.setItem(INTEREST_SETTINGS_KEY, JSON.stringify(clean));
    } catch (err) {
      // 저장이 막힌 환경에서도 현재 화면에는 메모리 값으로 반영하고, 저장되지 못했음을 알립니다.
      if (typeof notifySaveFailure === "function") {
        notifySaveFailure();
      }
    }
    return clean;
  }

  function hasInterestSettings() {
    var s = readInterestSettings();
    return s.categories.length > 0 || s.regions.length > 0;
  }

  function clearInterestSettings() {
    writeInterestSettings({ categories: [], regions: [] });
  }

  function toggleInterestSetting(kind, key) {
    var settings = readInterestSettings();
    var list = kind === "region" ? settings.regions : settings.categories;
    var index = list.indexOf(key);
    if (index === -1) {
      list.push(key);
    } else {
      list.splice(index, 1);
    }
    return writeInterestSettings(settings);
  }

  // 관심 조건(분류·지역)에 맞는 '진행 중·곧 시작' 공연을 시작일 가까운 순으로 돌려줍니다.
  // 이 앱의 분류·지역 표기를 그대로 쓰고, 추정으로 조건을 만들지 않습니다.
  function interestMatchingEvents() {
    var settings = readInterestSettings();
    if (settings.categories.length === 0 && settings.regions.length === 0) {
      return [];
    }
    var catSet = {};
    settings.categories.forEach(function (key) { catSet[key] = true; });
    var regSet = {};
    settings.regions.forEach(function (key) { regSet[key] = true; });
    var out = ALL_EVENTS.filter(function (event) {
      if (!event || !event.id) {
        return false;
      }
      if (isIsoDate(event.endDate) && !isEventVisible(event)) {
        return false;
      }
      var status = eventStatus(event);
      if (status !== "ongoing" && status !== "upcoming") {
        return false;
      }
      if (settings.categories.length > 0) {
        var eventCategory = typeof tabKeyForEvent === "function" ? tabKeyForEvent(event) : event.category;
        var fallbackCategory = event.category === FANSIGN_GENRE_KEY ? "팬미팅" : event.category;
        if (!catSet[eventCategory] && !catSet[fallbackCategory]) {
          return false;
        }
      }
      if (settings.regions.length > 0) {
        var info = eventRegionInfo(event);
        if (!info || !regSet[info.key]) {
          return false;
        }
      }
      return true;
    });
    return sortEventsForHomeSchedule(out);
  }

  // 줄 위에 붙는 이유 한 줄(예: "관심 지역 서울 · 뮤지컬"). 확인된 선택만 나열합니다.
  function interestReasonText() {
    var settings = readInterestSettings();
    var parts = [];
    if (settings.regions.length > 0) {
      parts.push(
        tr("interestReasonRegion") + " " +
        settings.regions.map(function (key) { return regionLabel(key); }).join(" · ")
      );
    }
    if (settings.categories.length > 0) {
      parts.push(
        settings.categories.map(function (key) { return localizeTerm(key); }).join(" · ")
      );
    }
    return parts.join(" · ");
  }

  // 관심 공연 카드 한 장: 목록 카드와 같은 방식(찜 별 아이콘 + 제목 → 상세).
  function buildInterestEventCard(event) {
    var card = document.createElement("article");
    card.className = "card top-rated-card interest-card td-card";
    if (event.id) {
      card.setAttribute("data-event-id", event.id);
    }
    card.setAttribute("data-category", cardCategoryKey(event));

    var posterLink = eventDetailLink(event, "top-rated-poster-link");
    posterLink.setAttribute("aria-label", displayTextWithKoreanDates(event.title));
    var poster = buildCardPoster(event);
    if (poster) {
      posterLink.appendChild(poster);
      setupWidePosterBackdrop(posterLink, poster, "td-card-poster-backdrop");
    } else {
      posterLink.classList.add("is-empty");
    }
    card.appendChild(posterLink);

    var body = document.createElement("div");
    body.className = "top-rated-body";
    var title = buildTextElement("h3", "top-rated-title", "");
    var titleLink = eventDetailLink(event, "event-title-link");
    titleLink.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
    title.appendChild(titleLink);
    body.appendChild(title);
    var meta = formatLocalizedDateRange(event);
    if (meta && meta !== tr("unknownDate")) {
      body.appendChild(buildTextElement("p", "interest-card-meta", meta));
    }
    var side = document.createElement("div");
    side.className = "top-rated-side";
    var favBtn = buildFavoriteButton(event, "card-favorite-btn", true);
    if (favBtn) {
      side.appendChild(favBtn);
    }
    body.appendChild(side);
    card.appendChild(body);
    return card;
  }

  // 홈에 넣는 '관심 공연' 가로 줄. 설정이 없으면 null(빈 자리도 만들지 않음).
  // 조건에 맞는 공연이 0개면 줄 대신 짧은 안내 1줄 + '관심 설정 바꾸기' 버튼을 둡니다.
  function buildInterestRow() {
    if (!hasInterestSettings()) {
      return null;
    }
    var events = interestMatchingEvents();
    var wrap = document.createElement("section");
    wrap.className = "home-interest";
    wrap.setAttribute("aria-labelledby", "home-interest-title");
    var head = document.createElement("div");
    head.className = "home-interest-head";
    var title = buildTextElement("h3", "home-interest-title", tr("interestRowTitle"));
    title.id = "home-interest-title";
    head.appendChild(title);
    var reason = interestReasonText();
    if (reason) {
      head.appendChild(buildTextElement("span", "home-interest-reason", reason));
    }
    wrap.appendChild(head);

    if (events.length === 0) {
      var emptyBox = document.createElement("div");
      emptyBox.className = "home-interest-empty";
      emptyBox.appendChild(buildTextElement("p", "home-interest-empty-text", tr("interestEmpty")));
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "home-interest-edit-btn";
      editBtn.textContent = tr("interestEdit");
      editBtn.addEventListener("click", function () {
        openInterestSettings();
      });
      emptyBox.appendChild(editBtn);
      wrap.appendChild(emptyBox);
      return wrap;
    }

    var scroller = document.createElement("div");
    scroller.className = "home-interest-row";
    scroller.setAttribute("role", "list");
    events.slice(0, INTEREST_HOME_LIMIT).forEach(function (event) {
      var item = document.createElement("div");
      item.className = "home-interest-item";
      item.setAttribute("role", "listitem");
      item.appendChild(buildInterestEventCard(event));
      scroller.appendChild(item);
    });
    wrap.appendChild(scroller);
    return wrap;
  }

  // '관심 설정 바꾸기' 버튼이 부르는 동작: 내 목록으로 이동해 관심 설정 칸으로 초점을 옮깁니다.
  function openInterestSettings() {
    state.view = "saved";
    state.selectedId = null;
    if (typeof syncHashFromState === "function") {
      syncHashFromState(false);
    }
    if (typeof applyView === "function") {
      applyView();
    }
    if (typeof renderSavedView === "function") {
      renderSavedView();
    }
    window.setTimeout(function () {
      var group = savedContent
        ? savedContent.querySelector('[data-saved-group="interest"]')
        : null;
      if (!group) {
        return;
      }
      var heading = group.querySelector(".saved-group-title");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        if (typeof heading.focus === "function") {
          heading.focus();
        }
      }
      if (typeof group.scrollIntoView === "function") {
        group.scrollIntoView({ block: "start" });
      }
    }, 0);
  }

  // 내 목록의 '관심 설정' 칸: 관심 분류·지역을 여러 개 고르고 '모두 지우기'로 비웁니다.
  function buildInterestSettingsSection() {
    var section = document.createElement("section");
    section.className = "saved-group saved-interest-group";
    section.setAttribute("data-saved-group", "interest");
    section.setAttribute("aria-labelledby", "saved-interest-heading");

    var settings = readInterestSettings();
    var hasAny = settings.categories.length > 0 || settings.regions.length > 0;

    var head = document.createElement("div");
    head.className = "saved-group-head";
    var heading = document.createElement("h3");
    heading.className = "saved-group-title";
    heading.id = "saved-interest-heading";
    heading.tabIndex = -1;
    heading.textContent = tr("interestSettingsTitle");
    head.appendChild(heading);
    if (hasAny) {
      var clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "saved-clear-btn";
      clearBtn.setAttribute("data-interest-action", "clear");
      clearBtn.textContent = tr("interestClearAll");
      clearBtn.addEventListener("click", function () {
        clearInterestSettings();
        renderSavedView({ group: "interest", heading: true });
        if (typeof renderHome === "function") {
          renderHome();
        }
      });
      head.appendChild(clearBtn);
    }
    section.appendChild(head);
    section.appendChild(buildTextElement("p", "saved-interest-note", tr("interestSettingsNote")));

    section.appendChild(
      buildInterestChipField("category", tr("interestCategoryLabel"), interestCategoryKeys(), settings.categories,
        function (key) { return localizeTerm(key); })
    );
    section.appendChild(
      buildInterestChipField("region", tr("interestRegionLabel"), interestRegionKeys(), settings.regions,
        function (key) { return regionLabel(key); })
    );
    return section;
  }

  // 관심 분류·지역을 여러 개 고르는 칩 묶음(토글). 선택 즉시 이 기기에 저장하고 홈 줄을 갱신합니다.
  function buildInterestChipField(kind, labelText, keys, selected, labelFn) {
    var field = document.createElement("div");
    field.className = "settings-field interest-field";
    field.appendChild(buildTextElement("p", "settings-field-label", labelText));
    var group = document.createElement("div");
    group.className = "interest-chips";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", labelText);
    keys.forEach(function (key) {
      var active = selected.indexOf(key) !== -1;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "interest-chip" + (active ? " is-active" : "");
      btn.setAttribute("data-interest-kind", kind);
      btn.setAttribute("data-interest-key", key);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.textContent = labelFn(key);
      btn.addEventListener("click", function () {
        var next = toggleInterestSetting(kind, key);
        var nowActive = (kind === "region" ? next.regions : next.categories).indexOf(key) !== -1;
        btn.classList.toggle("is-active", nowActive);
        btn.setAttribute("aria-pressed", nowActive ? "true" : "false");
        renderSavedView({ group: "interest", heading: true });
        if (typeof renderHome === "function") {
          renderHome();
        }
      });
      group.appendChild(btn);
    });
    field.appendChild(group);
    return field;
  }

  // ---------- E-2: 다녀온 공연 기록(기기 저장) ----------

  function readVisitedRecords() {
    var out = [];
    try {
      var raw = window.localStorage.getItem(VISITED_RECORDS_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) {
          if (!item || typeof item !== "object") {
            return;
          }
          var id = String(item.id || "");
          var date = String(item.date || "");
          if (!id || !isIsoDate(date)) {
            return;
          }
          var rating = Number(item.rating);
          out.push({
            id: id,
            date: date,
            rating: rating >= 1 && rating <= 5 ? Math.round(rating) : 0,
            note: String(item.note || "").trim().slice(0, VISITED_NOTE_LIMIT)
          });
        });
      }
    } catch (err) {
      out = [];
    }
    return out;
  }

  function writeVisitedRecords(list) {
    var clean = [];
    (list || []).forEach(function (item) {
      if (!item || !isIsoDate(item.date)) {
        return;
      }
      var id = String(item.id || "");
      if (!id) {
        return;
      }
      var rating = Number(item.rating);
      clean.push({
        id: id,
        date: item.date,
        rating: rating >= 1 && rating <= 5 ? Math.round(rating) : 0,
        note: String(item.note || "").trim().slice(0, VISITED_NOTE_LIMIT)
      });
    });
    try {
      window.localStorage.setItem(VISITED_RECORDS_KEY, JSON.stringify(clean));
    } catch (err) {
      // 저장 실패는 현재 화면 동작을 막지 않고, 기록이 저장되지 못했음을 알립니다.
      if (typeof notifySaveFailure === "function") {
        notifySaveFailure();
      }
    }
    return clean;
  }

  function visitedRecordFor(id) {
    var canon = canonicalSavedEventId(id);
    if (!canon) {
      return null;
    }
    var records = readVisitedRecords();
    for (var i = 0; i < records.length; i += 1) {
      if (canonicalSavedEventId(records[i].id) === canon) {
        return records[i];
      }
    }
    return null;
  }

  // 같은 공연은 한 건만 유지합니다(고치기는 덮어쓰기).
  function saveVisitedRecord(id, date, rating, note) {
    var canon = canonicalSavedEventId(id);
    if (!canon || !isIsoDate(date)) {
      return null;
    }
    var r = Number(rating);
    var record = {
      id: canon,
      date: date,
      rating: r >= 1 && r <= 5 ? Math.round(r) : 0,
      note: String(note || "").trim().slice(0, VISITED_NOTE_LIMIT)
    };
    var list = readVisitedRecords().filter(function (item) {
      return canonicalSavedEventId(item.id) !== canon;
    });
    list.push(record);
    writeVisitedRecords(list);
    return record;
  }

  function removeVisitedRecord(id) {
    var canon = canonicalSavedEventId(id);
    var list = readVisitedRecords().filter(function (item) {
      return canonicalSavedEventId(item.id) !== canon;
    });
    writeVisitedRecords(list);
  }

  // 최근 날짜 순(같은 날짜는 자료 순서 유지 안정 정렬).
  function sortedVisitedRecords() {
    return readVisitedRecords().slice().sort(function (a, b) {
      if (a.date !== b.date) {
        return a.date < b.date ? 1 : -1;
      }
      return 0;
    });
  }

  // '다녀왔어요' 입력 폼: 날짜(기본 오늘 또는 공연 기간 안 날짜)·내 별점(선택)·한 줄 메모(선택, 100자).
  function visitedDefaultDate(event) {
    var today = todayKstIso();
    var start = kstDate(event && event.startDate);
    var end = kstDate(event && event.endDate);
    if (isIsoDate(start) && isIsoDate(end)) {
      if (today < start) {
        return start;
      }
      if (today > end) {
        return end;
      }
      return today;
    }
    if (isIsoDate(start) && today < start) {
      return start;
    }
    if (isIsoDate(end) && today > end) {
      return end;
    }
    return today;
  }

  function buildVisitedForm(event, existing, onDone) {
    var form = document.createElement("form");
    form.className = "visited-form";
    form.noValidate = true;
    form.setAttribute("aria-label", tr("visitedFormLabel"));

    var dateLabel = document.createElement("label");
    dateLabel.className = "visited-field visited-field-date";
    dateLabel.appendChild(buildTextElement("span", "visited-label", tr("visitedDateLabel")));
    var dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.className = "visited-date-input";
    dateInput.value = existing && isIsoDate(existing.date) ? existing.date : visitedDefaultDate(event);
    dateLabel.appendChild(dateInput);
    form.appendChild(dateLabel);

    var ratingLabel = document.createElement("div");
    ratingLabel.className = "visited-field visited-field-rating";
    ratingLabel.appendChild(buildTextElement("span", "visited-label", tr("visitedRatingLabel")));
    var stars = document.createElement("div");
    stars.className = "visited-stars";
    stars.setAttribute("role", "group");
    stars.setAttribute("aria-label", tr("visitedRatingLabel"));
    var ratingValue = existing && existing.rating ? existing.rating : 0;
    var starButtons = [];
    for (var i = 1; i <= 5; i += 1) {
      (function (value) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "visited-star-btn" + (value <= ratingValue ? " is-on" : "");
        btn.setAttribute("data-star", String(value));
        btn.setAttribute("aria-pressed", value <= ratingValue ? "true" : "false");
        btn.setAttribute("aria-label", tr("visitedRatingStar", { value: value }));
        btn.textContent = "★";
        btn.addEventListener("click", function () {
          // 같은 별을 다시 누르면 0(선택 안 함)으로 지웁니다.
          ratingValue = ratingValue === value ? 0 : value;
          starButtons.forEach(function (sb) {
            var on = Number(sb.getAttribute("data-star")) <= ratingValue;
            sb.classList.toggle("is-on", on);
            sb.setAttribute("aria-pressed", on ? "true" : "false");
          });
        });
        starButtons.push(btn);
        stars.appendChild(btn);
      })(i);
    }
    ratingLabel.appendChild(stars);
    form.appendChild(ratingLabel);

    var noteLabel = document.createElement("label");
    noteLabel.className = "visited-field visited-field-note";
    noteLabel.appendChild(buildTextElement("span", "visited-label", tr("visitedNoteLabel")));
    var noteInput = document.createElement("input");
    noteInput.type = "text";
    noteInput.className = "visited-note-input";
    noteInput.maxLength = VISITED_NOTE_LIMIT;
    noteInput.autocomplete = "off";
    noteInput.placeholder = tr("visitedNotePlaceholder");
    noteInput.value = existing && existing.note ? existing.note : "";
    noteLabel.appendChild(noteInput);
    form.appendChild(noteLabel);

    var actions = document.createElement("div");
    actions.className = "visited-form-actions";
    var saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "visited-save-btn";
    saveBtn.textContent = tr("visitedSave");
    actions.appendChild(saveBtn);

    var status = buildTextElement("p", "visited-status", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.tabIndex = -1;

    form.appendChild(actions);
    form.appendChild(status);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var dateValue = String(dateInput.value || "").trim();
      if (!isIsoDate(dateValue)) {
        status.textContent = tr("visitedDateMissing");
        dateInput.focus();
        return;
      }
      saveVisitedRecord(event.id, dateValue, ratingValue, noteInput.value);
      status.textContent = tr("visitedSaved");
      if (typeof onDone === "function") {
        onDone();
      }
    });
    return form;
  }

  // 상세 화면의 '다녀왔어요' 줄.
  //  - 기록이 없으면: '다녀왔어요' 버튼 → 누르면 날짜·내 별점·메모 입력 폼.
  //  - 기록이 있으면: 버튼이 '다녀온 기록 보기/고치기'로 바뀌고 → 누르면 요약 + 고치기/지우기.
  // 휴대폰 하단 고정 바(3개)에는 넣지 않고 본문 찜·공유 근처에 둡니다.
  function appendDetailVisitedRow(event) {
    if (!detail || !event) {
      return;
    }
    var row = document.createElement("div");
    row.className = "detail-visited-row";
    row.setAttribute("data-detail-visited", event.id);

    function renderCollapsed() {
      var fresh = visitedRecordFor(event.id);
      row.innerHTML = "";
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "visited-toggle-btn";
      toggle.setAttribute("data-visited-toggle", event.id);
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = fresh ? tr("visitedViewEdit") : tr("visitedAdd");
      var panel = document.createElement("div");
      panel.className = "visited-panel";
      panel.hidden = true;
      row.appendChild(toggle);
      row.appendChild(panel);
      toggle.addEventListener("click", function () {
        var expanded = toggle.getAttribute("aria-expanded") === "true";
        if (expanded) {
          panel.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
          renderPanel(panel, event, renderCollapsed);
          return;
        }
        panel.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        renderPanel(panel, event, renderCollapsed);
      });
    }

    renderCollapsed();
    detail.appendChild(row);
  }

  // '다녀왔어요' 패널 내용: 기록이 있으면 요약 + 고치기/지우기, 없으면 입력 폼.
  function renderPanel(panel, event, onRefresh) {
    panel.innerHTML = "";
    var fresh = visitedRecordFor(event.id);
    if (!fresh) {
      panel.appendChild(buildTextElement("p", "visited-lead", tr("visitedLead")));
      panel.appendChild(buildVisitedForm(event, null, onRefresh));
      var dateInput = panel.querySelector(".visited-date-input");
      if (dateInput && typeof dateInput.focus === "function") {
        dateInput.focus();
      }
      return;
    }
    var summary = document.createElement("div");
    summary.className = "visited-summary";
    summary.appendChild(
      buildTextElement("p", "visited-summary-when",
        tr("visitedRecordedOn", { value: formatLocalizedDate(fresh.date) }))
    );
    if (fresh.rating) {
      // 내 기록일 뿐입니다. 공연 평점(관람객 평점)과 섞이지 않게 '내 별점'으로 표시합니다.
      var mine = document.createElement("p");
      mine.className = "visited-summary-rating";
      mine.appendChild(buildTextElement("span", "visited-mine-label", tr("visitedMyRating") + " "));
      mine.appendChild(buildTextElement("span", "visited-mine-value", "★ " + fresh.rating + " / 5"));
      summary.appendChild(mine);
    }
    if (fresh.note) {
      summary.appendChild(buildTextElement("p", "visited-summary-note", fresh.note));
    }
    panel.appendChild(summary);

    var actions = document.createElement("div");
    actions.className = "visited-summary-actions";
    var editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "visited-edit-btn";
    editBtn.textContent = tr("visitedEdit");
    editBtn.addEventListener("click", function () {
      panel.innerHTML = "";
      panel.appendChild(buildVisitedForm(event, visitedRecordFor(event.id), onRefresh));
    });
    actions.appendChild(editBtn);
    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "visited-delete-btn";
    delBtn.textContent = tr("visitedDelete");
    delBtn.addEventListener("click", function () {
      // 지우기 전에 한 번 확인합니다.
      if (!window.confirm(tr("visitedDeleteConfirm"))) {
        return;
      }
      removeVisitedRecord(event.id);
      if (onRefresh) {
        onRefresh();
      }
      if (state.view === "saved") {
        renderSavedView();
      }
    });
    actions.appendChild(delBtn);
    panel.appendChild(actions);
  }

  // 내 목록의 '다녀온 공연' 묶음(최근 날짜 순). 각 기록에 고치기·지우기.
  function buildVisitedGroup() {
    var groupKey = "visited";
    var records = sortedVisitedRecords();
    var section = document.createElement("section");
    section.className = "saved-group";
    section.setAttribute("data-saved-group", groupKey);
    section.setAttribute("aria-labelledby", "saved-" + groupKey + "-heading");
    section.appendChild(buildSavedGroupHead(groupKey, "savedVisited", records.length, records.length > 0));
    if (records.length === 0) {
      section.appendChild(buildTextElement("p", "saved-empty", tr("savedEmptyVisited")));
      return section;
    }
    var ul = document.createElement("ul");
    ul.className = "saved-items";
    records.forEach(function (record) {
      var event = findSavedEventRecord(record.id);
      var titleText = event
        ? displayTextWithKoreanDates(event.title) || "(제목 없음)"
        : record.id;
      var li = document.createElement("li");
      li.className = "saved-item saved-visited-item";
      li.setAttribute("data-visited-id", record.id);

      var main = document.createElement("div");
      main.className = "saved-item-main";
      var headRow = document.createElement("div");
      headRow.className = "saved-visited-head";
      headRow.appendChild(buildTextElement("span", "saved-item-title saved-visited-title", titleText));
      if (record.rating) {
        headRow.appendChild(buildTextElement("span", "saved-visited-rating", tr("visitedMyRatingShort") + " ★ " + record.rating));
      }
      main.appendChild(headRow);
      main.appendChild(
        buildTextElement("p", "saved-item-meta", tr("visitedRecordedOn", { value: formatLocalizedDate(record.date) }))
      );
      if (record.note) {
        main.appendChild(buildTextElement("p", "saved-visited-note", record.note));
      }
      li.appendChild(main);

      var actions = document.createElement("div");
      actions.className = "saved-item-actions";
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "saved-visited-edit-btn";
      editBtn.setAttribute("data-saved-action", "edit-visited");
      editBtn.setAttribute("data-saved-id", record.id);
      editBtn.textContent = tr("visitedEdit");
      editBtn.setAttribute("aria-label", tr("visitedEditLabel", { value: titleText }));
      editBtn.addEventListener("click", function () {
        openVisitedEditor(li, record, event);
      });
      actions.appendChild(editBtn);
      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "saved-remove-btn";
      delBtn.setAttribute("data-saved-action", "remove-visited");
      delBtn.setAttribute("data-saved-id", record.id);
      fillRemoveIcon(delBtn);
      delBtn.setAttribute("aria-label", tr("savedRemoveLabel", { value: titleText }));
      delBtn.addEventListener("click", function () {
        var sameButtons = section.querySelectorAll(".saved-remove-btn");
        var currentIndex = Array.prototype.indexOf.call(sameButtons, delBtn);
        if (!window.confirm(tr("visitedDeleteConfirm"))) {
          return;
        }
        removeVisitedRecord(record.id);
        renderSavedView({ group: groupKey, index: currentIndex });
      });
      actions.appendChild(delBtn);
      li.appendChild(actions);
      ul.appendChild(li);
    });
    section.appendChild(ul);
    return section;
  }

  // 내 목록에서 기록을 고칠 때 그 자리에 폼을 끼워 넣습니다.
  function openVisitedEditor(li, record, event) {
    var existing = li.querySelector(".visited-form");
    if (existing) {
      existing.parentNode.removeChild(existing);
      return;
    }
    var form = buildVisitedForm({ id: record.id, startDate: event ? event.startDate : "", endDate: event ? event.endDate : "" },
      record, function () {
        renderSavedView({ group: "visited", heading: true });
      });
    li.appendChild(form);
    var firstInput = form.querySelector(".visited-date-input");
    if (firstInput && typeof firstInput.focus === "function") {
      firstInput.focus();
    }
  }

  // E-1/E-2 초기화: 다른 탭에서 저장값이 바뀌면 이 화면도 맞춥니다.
  function initInterestAndVisited() {
    if (typeof window.addEventListener !== "function") {
      return;
    }
    window.addEventListener("storage", function (ev) {
      var key = ev && ev.key ? ev.key : "";
      if (key === INTEREST_SETTINGS_KEY) {
        if (state.view === "saved") {
          renderSavedView();
        }
        renderHome();
      } else if (key === VISITED_RECORDS_KEY) {
        if (state.view === "saved") {
          renderSavedView();
        }
        if (state.view === "browse" && state.selectedId) {
          renderDetail(state.selectedId, false);
        }
      }
    });
  }

  // 검증기용 읽기 전용 도우미입니다(화면에 아무것도 그리지 않음). 기존 window.guide* 공개 방식과 같습니다.
  // 관심 조건과 카드 분류·지역을 검증 스크립트가 앱과 같은 함수로 대조하기 위해 최소 정보만 돌려줍니다.
  if (typeof window !== "undefined") {
    window.guideInterestEventInfo = function (id) {
      var found = null;
      ALL_EVENTS.forEach(function (item) {
        if (item.id === id) {
          found = item;
        }
      });
      if (!found) {
        return null;
      }
      var info = eventRegionInfo(found);
      return {
        id: found.id,
        category: found.category,
        tabKey: tabKeyForEvent(found),
        region: info ? info.key : "",
        status: eventStatus(found)
      };
    };
    window.guideInterestMatchingIds = function () {
      return interestMatchingEvents().map(function (e) { return e.id; });
    };
    // 진행중·예정 공연의 (분류키|지역) 조합별 개수. 검증기가 실제 자료에 맞는 관심 조합을 고르게 돕습니다.
    window.guideInterestCombos = function () {
      var out = {};
      ALL_EVENTS.forEach(function (e) {
        var status = eventStatus(e);
        if (status !== "ongoing" && status !== "upcoming") {
          return;
        }
        var info = eventRegionInfo(e);
        var cat = tabKeyForEvent(e);
        var key = cat + "|" + (info ? info.key : "");
        out[key] = (out[key] || 0) + 1;
      });
      return out;
    };
  }

  // ---- 2026-12-17 P0 공통 도구 ----

  var FONT_SIZE_KEY = "guide-font-size";
  var REDUCE_MOTION_KEY = "guide-reduce-motion";
  var FONT_SIZE_VALUES = ["normal", "large", "xlarge"];
  var OFFICIAL_SOURCE_GUIDE_LINKS = [
    { label: "NOL 티켓", url: "https://nol.yanolja.com/ticket/" },
    { label: "YES24 티켓", url: "https://ticket.yes24.com/" },
    { label: "KBS 방청 안내", url: "https://fun.kbs.co.kr/" },
    { label: "SBS 프로그램", url: "https://programs.sbs.co.kr/" }
  ];

  // ---- 상황별 바로가기 ----
  var QUICK_FILTER_DEFS = [
    { key: "today", kind: "date", value: "today", labelKey: "dateToday" },
    { key: "weekend", kind: "date", value: "weekend", labelKey: "weekend" },
    { key: "month", kind: "date", value: "month", labelKey: "month" },
    { key: "openSoon", kind: "quick", value: "openSoon", labelKey: "quickOpenSoon" },
    { key: "closingSoon", kind: "quick", value: "closingSoon", labelKey: "quickClosingSoon" }
  ];

  function quickFilterDef(key) {
    for (var i = 0; i < QUICK_FILTER_DEFS.length; i += 1) {
      if (QUICK_FILTER_DEFS[i].key === key) {
        return QUICK_FILTER_DEFS[i];
      }
    }
    return null;
  }

  function quickFilterIsActive(def) {
    if (!def) {
      return false;
    }
    if (def.kind === "date") {
      return state.scheduleDate === def.value;
    }
    return state.quickFilter === def.value;
  }

  function dateFilterLabelText(value) {
    if (value === "today") {
      return tr("dateToday");
    }
    if (value === "weekend") {
      return tr("weekend");
    }
    if (value === "month") {
      return tr("month");
    }
    return tr("allDates");
  }

  function sortLabelText(value) {
    var map = {
      featured: "sortFeatured",
      schedule: "sortSchedule",
      latest: "sortLatest",
      rating: "sortRating",
      reviews: "sortReviews",
      views: "sortViews"
    };
    return tr(map[value] || "sortSchedule");
  }

  function quickFilterLabelText(value) {
    if (value === "openSoon") {
      return tr("quickOpenSoon");
    }
    if (value === "closingSoon") {
      return tr("quickClosingSoon");
    }
    return "";
  }

  function refreshFiltersNow() {
    state.homeLimit = moreEventsStep();
    state.calendarMonth = "";
    resetCalendarDaySelections();
    if (typeof clearListStateForRestore === "function") {
      clearListStateForRestore();
    }
    renderHome();
    renderList();
    if (typeof renderSidebarCount === "function") {
      renderSidebarCount();
    }
    applyScheduleView();
  }

  function focusQuickFilterChip(key) {
    if (!key) {
      return;
    }
    var nodes = document.querySelectorAll(".quick-filter-chip[data-quick-key]");
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      if (node.getAttribute("data-quick-key") === key && !node.closest("[hidden]")) {
        if (typeof node.focus === "function") {
          node.focus();
        }
        return;
      }
    }
  }

  function applyQuickFilter(def) {
    if (!def) {
      return;
    }
    if (def.kind === "date") {
      state.scheduleDate = state.scheduleDate === def.value ? "all" : def.value;
    } else if (state.quickFilter === def.value) {
      state.quickFilter = "";
    } else {
      state.quickFilter = def.value;
    }
    refreshFiltersNow();
    focusQuickFilterChip(def.key);
  }

  // 2026-12-19 사용자 요청: 분류 화면에서 '상황별 바로가기'(#browse-quick-filters)를
  //  방송 안내 영역(#broadcast-guide-area)보다 위로 옮깁니다. 실제 DOM 이동입니다.
  //  - #broadcast-guide-area 는 #events-area 의 첫 자식, #browse-quick-filters 는 원래 목록
  //    안쪽에 있습니다. 서로 다른 부모라면 #events-area 의 방송 안내 앞으로 옮겨 붙입니다.
  //  - 모든 대분류에 같은 위치를 적용합니다.
  //  - 이미 방송 안내 바로 앞에 있으면 아무 일도 하지 않습니다(중복 이동 없음).
  //  - 공연장 화면처럼 바로가기를 숨기는 화면에서는 순서만 맞춰 두고 표시는 기존 규칙대로 숨깁니다.
  function placeBrowseQuickFiltersAboveGuides() {
    var quick = document.getElementById("browse-quick-filters");
    var guides = document.getElementById("broadcast-guide-area");
    if (!quick || !guides) {
      return;
    }
    if (quick.nextElementSibling === guides) {
      return; // 이미 방송 안내 바로 앞
    }
    var parent = guides.parentNode;
    if (parent) {
      parent.insertBefore(quick, guides);
    }
  }

  function renderQuickFilters(scope) {
    var target = scope === "home" ? homeQuickFilters : browseQuickFilters;
    if (!target) {
      return;
    }
    // 2026-12-19 사용자 요청: 분류 화면의 '상황별 바로가기'를 방송 안내 영역
    //  (#broadcast-guide-area) 위로 올립니다. CSS order가 아니라 실제 DOM 위치를 옮겨
    //  화면 낭독기·키보드 순서도 함께 맞춥니다. 모든 대분류에 같은 규칙을 적용합니다.
    if (scope === "browse") {
      placeBrowseQuickFiltersAboveGuides();
    }
    var major = currentMajor();
    var venueView = scope === "browse" && isVenueMajorKey(major.key) && !state.searchCross;
    if (venueView) {
      target.hidden = true;
      target.innerHTML = "";
      return;
    }
    target.hidden = false;
    target.setAttribute("role", "group");
    target.setAttribute("aria-label", tr("quickFiltersLabel"));
    target.innerHTML = "";
    target.appendChild(buildTextElement("span", "quick-filter-label", tr("quickFiltersLabel")));
    var scroller = document.createElement("div");
    scroller.className = "quick-filter-scroll";
    QUICK_FILTER_DEFS.forEach(function (def) {
      var btn = document.createElement("button");
      btn.type = "button";
      var active = quickFilterIsActive(def);
      btn.className = "quick-filter-chip" + (active ? " is-active" : "");
      btn.setAttribute("data-quick-key", def.key);
      btn.setAttribute("data-quick-kind", def.kind);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.textContent = tr(def.labelKey);
      btn.addEventListener("click", function () {
        applyQuickFilter(def);
      });
      scroller.appendChild(btn);
    });
    target.appendChild(scroller);
  }

  // ---- 적용 조건 요약 ----
  function appliedConditionsFor(scope) {
    var items = [];
    if (state.scheduleDate !== "all") {
      items.push({ kind: "date", label: tr("period") + ": " + dateFilterLabelText(state.scheduleDate) });
    }
    if (state.scheduleRegion !== "all") {
      items.push({ kind: "region", label: tr("region") + ": " + regionLabel(state.scheduleRegion) });
    }
    // 2026-12-19: 연극 화면의 극장 조건(소극장)도 같은 조건칩으로 보여 줍니다.
    if (scope !== "home" && state.scheduleTheater === "small") {
      items.push({ kind: "theater", label: tr("theater") + ": " + tr("smallTheater") });
    }
    if (state.quickFilter) {
      items.push({ kind: "quick", label: quickFilterLabelText(state.quickFilter) });
    }
    if (scope === "home") {
      if (state.homeStatus !== "all") {
        items.push({ kind: "status", label: tr("conditionStatus") + ": " + statusLabelText(state.homeStatus) });
      }
      if (state.homeSort && state.homeSort !== HOME_SORT_DEFAULT) {
        items.push({ kind: "sort", label: tr("sortLabel") + ": " + sortLabelText(state.homeSort) });
      }
      if (state.homeCategory && state.homeCategory !== "all") {
        items.push({ kind: "category", label: localizeTerm(state.homeCategory) });
      }
    } else {
      var statusKey = browseStatusKey();
      if (statusKey !== "all") {
        items.push({ kind: "status", label: tr("conditionStatus") + ": " + statusLabelText(statusKey) });
      }
      if (normalizeQuery(state.query) !== "") {
        items.push({ kind: "query", label: tr("searchTermLabel") + ": " + String(state.query).trim() });
      }
      if (normalizeQuery(state.refineQuery) !== "") {
        items.push({ kind: "refine", label: tr("refineChipPrefix") + ": " + String(state.refineQuery).trim() });
      }
      if (state.sort && state.sort !== "schedule") {
        items.push({ kind: "sort", label: tr("sortLabel") + ": " + sortLabelText(state.sort) });
      }
    }
    return items;
  }

  function appliedConditionControlStillThere(scope) {
    var target = scope === "home" ? homeAppliedConditions : browseAppliedConditions;
    if (!target) {
      return null;
    }
    var first = target.querySelector(".applied-chip-remove");
    if (first) {
      return first;
    }
    var clearAll = target.querySelector(".applied-clear-all");
    if (clearAll) {
      return clearAll;
    }
    return null;
  }

  function renderAppliedConditions(scope) {
    var target = scope === "home" ? homeAppliedConditions : browseAppliedConditions;
    if (!target) {
      return;
    }
    var major = currentMajor();
    var venueView = scope === "browse" && isVenueMajorKey(major.key) && !state.searchCross;
    var items = venueView ? [] : appliedConditionsFor(scope);
    target.innerHTML = "";
    if (items.length === 0) {
      target.hidden = true;
      return;
    }
    target.hidden = false;
    target.setAttribute("aria-label", tr("appliedConditions"));
    target.appendChild(buildTextElement("span", "applied-conditions-label", tr("appliedConditions")));
    var scroller = document.createElement("div");
    scroller.className = "applied-conditions-scroll";
    items.forEach(function (item) {
      var chip = document.createElement("span");
      chip.className = "applied-chip";
      chip.appendChild(buildTextElement("span", "applied-chip-text", item.label));
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "applied-chip-remove";
      remove.setAttribute("data-applied-kind", item.kind);
      remove.setAttribute("aria-label", tr("clearConditionLabel", { value: item.label }));
      remove.textContent = "×";
      remove.addEventListener("click", function () {
        removeAppliedCondition(scope, item.kind);
      });
      chip.appendChild(remove);
      scroller.appendChild(chip);
    });
    var clearAll = document.createElement("button");
    clearAll.type = "button";
    clearAll.className = "applied-clear-all";
    clearAll.textContent = tr("clearAllConditions");
    clearAll.addEventListener("click", function () {
      resetAllAppliedConditions(scope);
    });
    scroller.appendChild(clearAll);
    target.appendChild(scroller);
  }

  function clearMainSearchInputs() {
    state.query = "";
    if (searchInput) {
      searchInput.value = "";
    }
  }

  function clearRefineState() {
    state.refineQuery = "";
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
  }

  function removeAppliedCondition(scope, kind) {
    if (kind === "date") {
      state.scheduleDate = "all";
      refreshFiltersNow();
    } else if (kind === "region") {
      state.scheduleRegion = "all";
      refreshFiltersNow();
    } else if (kind === "theater") {
      state.scheduleTheater = "all";
      refreshFiltersNow();
    } else if (kind === "quick") {
      state.quickFilter = "";
      refreshFiltersNow();
    } else if (kind === "category") {
      state.homeCategory = "all";
      state.homeLimit = moreEventsStep();
      renderHome();
    } else if (kind === "status") {
      if (scope === "home") {
        state.homeStatus = "all";
        state.homeLimit = moreEventsStep();
        renderHome();
      } else {
        state.browseStatus = "all";
        state.minor = "all";
        buildMajorButtons();
        renderAllResults();
      }
    } else if (kind === "sort") {
      if (scope === "home") {
        state.homeSort = HOME_SORT_DEFAULT;
        state.homeLimit = moreEventsStep();
        renderHome();
      } else {
        state.sort = "schedule";
        state.selectedId = null;
        renderAllResults();
      }
    } else if (kind === "refine") {
      clearRefineState();
      renderList();
      if (typeof renderSidebarCount === "function") {
        renderSidebarCount();
      }
    } else if (kind === "query") {
      clearMainSearchInputs();
      clearRefineState();
      if (state.searchCross) {
        state.searchCross = false;
        state.view = "home";
        if (typeof syncHashFromState === "function") {
          syncHashFromState(false);
        }
        applyView();
        renderHome();
        return;
      }
      buildMajorButtons();
      renderAllResults();
    }
    if (scope === "browse" && kind !== "query") {
      // 필터 변경 뒤 목록 밖 사이드 건수·적용 조건도 다시 맞춥니다.
      if (typeof renderSidebarCount === "function") {
        renderSidebarCount();
      }
    }
    var control = appliedConditionControlStillThere(scope);
    if (control && typeof control.focus === "function") {
      control.focus();
    }
  }

  function resetAllAppliedConditions(scope) {
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.browseLimit = 24;
    state.quickFilter = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    clearMainSearchInputs();
    clearRefineState();
    if (scope === "home") {
      state.homeStatus = "all";
      state.homeSort = HOME_SORT_DEFAULT;
      state.homeLimit = moreEventsStep();
      renderHome();
      renderList();
      if (typeof renderSidebarCount === "function") {
        renderSidebarCount();
      }
    } else {
      state.browseStatus = "all";
      state.sort = "schedule";
      state.selectedId = null;
      buildMajorButtons();
      renderAllResults();
      renderHome();
    }
    applyScheduleView();
    if (scope === "home" && homeFilterReset) {
      homeFilterReset.focus();
    } else if (scope === "browse" && browseFilterReset) {
      browseFilterReset.focus();
    }
  }

  // ---- 결과 내 재검색 ----
  function syncRefineSearchUI() {
    if (!browseRefineBar) {
      return;
    }
    var major = currentMajor();
    var hasSearch =
      normalizeQuery(state.query) !== "" || normalizeQuery(state.refineQuery) !== "";
    // 검색 결과가 있을 때만 결과 상단에 재검색 입력을 보여 줍니다(일반 분류 탐색은 깔끔하게 유지).
    var visible =
      state.view === "browse" &&
      !(isVenueMajorKey(major.key) && !state.searchCross) &&
      hasSearch;
    browseRefineBar.hidden = !visible;
    if (refineSearchInput) {
      if (document.activeElement !== refineSearchInput && refineSearchInput.value !== state.refineQuery) {
        refineSearchInput.value = state.refineQuery || "";
      }
    }
    if (refineClearBtn) {
      refineClearBtn.hidden = normalizeQuery(state.refineQuery) === "";
    }
  }

  // ---- 빈 결과 다음 행동 ----
  //  #empty-actions 요소는 원래 숨은 #empty-message 안에 있습니다.
  //  0건 분류 안내는 보이는 #upcoming-message(p)에 나오므로, 그 모드에서는
  //  #empty-actions 를 #upcoming-message 바로 뒤(보이는 자리)로 옮겨 버튼이 보이게 합니다.
  function restoreEmptyActionsHome() {
    if (emptyActions && emptyMessage && emptyActions.parentElement !== emptyMessage) {
      emptyMessage.appendChild(emptyActions);
    }
  }

  function clearEmptyActions() {
    if (!emptyActions) {
      return;
    }
    emptyActions.innerHTML = "";
    emptyActions.hidden = true;
    restoreEmptyActionsHome();
  }

  // 0건 분류 안내 바로 아래로 바로가기 버튼 자리를 옮깁니다(안내 문구는 한 번만 보입니다).
  function placeEmptyActionsForCategory() {
    if (!emptyActions || !upcomingMessage || !upcomingMessage.parentElement) {
      return;
    }
    if (emptyActions.parentElement !== upcomingMessage.parentElement ||
        emptyActions.previousElementSibling !== upcomingMessage) {
      upcomingMessage.parentElement.insertBefore(emptyActions, upcomingMessage.nextSibling);
    }
  }

  function exampleTerms() {
    var today = todayKstIso();
    var pool = ALL_EVENTS.filter(function (event) {
      return event && isEventVisible(event) && eventStatus(event) !== "ended";
    });
    function hasHit(term) {
      var q = normalizeQuery(term);
      if (!q) {
        return false;
      }
      return pool.some(function (event) {
        return eventMatchesQuery(event, q);
      });
    }
    var out = [];
    var seen = {};
    function add(label, query) {
      var key = normalizeQuery(query);
      if (!key || seen[key] || !hasHit(query)) {
        return;
      }
      seen[key] = true;
      out.push({ label: label, query: query });
    }
    ["콘서트", "뮤지컬", "연극", "클래식", "팬미팅"].forEach(function (term) {
      if (out.filter(function (item) { return item.kind === "genre"; }).length >= 2) {
        return;
      }
      var key = normalizeQuery(term);
      if (!seen[key] && hasHit(term)) {
        seen[key] = true;
        out.push({ label: localizeTerm(term), query: term, kind: "genre" });
      }
    });
    var regionAdded = 0;
    regionFilterKeys().forEach(function (regionKey) {
      if (regionAdded >= 2 || regionKey === "unknown") {
        return;
      }
      var key = normalizeQuery(regionKey);
      if (!seen[key] && hasHit(regionKey)) {
        seen[key] = true;
        out.push({ label: regionLabel(regionKey), query: regionKey, kind: "region" });
        regionAdded += 1;
      }
    });
    var venueCounts = {};
    pool.forEach(function (event) {
      var name = eventVenueName(event);
      if (!name) {
        return;
      }
      venueCounts[name] = (venueCounts[name] || 0) + 1;
    });
    Object.keys(venueCounts)
      .sort(function (a, b) {
        return venueCounts[b] - venueCounts[a];
      })
      .forEach(function (name) {
        if (out.filter(function (item) { return item.kind === "venue"; }).length >= 2) {
          return;
        }
        add(name, name);
        for (var i = 0; i < out.length; i += 1) {
          if (out[i].query === name) {
            out[i].kind = "venue";
          }
        }
      });
    return out.slice(0, 6);
  }

  function setupEmptyActions(mode) {
    if (!emptyActions) {
      return;
    }
    emptyActions.innerHTML = "";
    emptyActions.hidden = false;
    if (mode === "category") {
      // 자료 0건 분류는 보이는 안내(upcoming-message) 아래에 버튼을 둡니다.
      placeEmptyActionsForCategory();
    } else {
      restoreEmptyActionsHome();
    }
    if (mode === "search") {
      var examples = exampleTerms();
      if (examples.length) {
        emptyActions.appendChild(buildTextElement("p", "empty-actions-title", tr("trySearchExamples")));
        var chips = document.createElement("div");
        chips.className = "empty-examples";
        examples.forEach(function (item) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "empty-example-btn";
          btn.setAttribute("data-search-query", item.query);
          btn.textContent = item.label;
          btn.addEventListener("click", function () {
            runExampleSearch(item.query);
          });
          chips.appendChild(btn);
        });
        emptyActions.appendChild(chips);
      }
    }
    var actions = document.createElement("div");
    actions.className = "empty-action-buttons";
    if (mode === "filters" || mode === "search") {
      var resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "empty-action-btn";
      resetBtn.textContent = tr(mode === "search" ? "searchClear" : "resetFilters");
      resetBtn.addEventListener("click", function () {
        if (mode === "search") {
          clearSearchFromEmpty();
        } else {
          resetBrowseAllForEmpty();
        }
      });
      actions.appendChild(resetBtn);
    }
    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "empty-action-btn empty-action-primary";
    allBtn.textContent = tr("viewAllEvents");
    allBtn.addEventListener("click", function () {
      viewAllFromEmpty();
    });
    actions.appendChild(allBtn);
    emptyActions.appendChild(actions);
  }

  function runExampleSearch(term) {
    var value = String(term || "").trim();
    if (!value) {
      return;
    }
    state.query = value;
    state.refineQuery = "";
    state.view = "browse";
    state.searchCross = true;
    state.genre = "all";
    state.minor = "all";
    state.browseStatus = "all";
    state.sort = "schedule";
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.quickFilter = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    state.selectedId = null;
    recordRecentSearch(value);
    if (searchInput) {
      searchInput.value = value;
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    if (majorSelect) {
      majorSelect.value = state.major;
    }
    buildMajorButtons();
    syncUtilityButtons();
    applyView();
    renderTitlesAndAreas();
    renderAllResults();
    if (typeof syncHashFromState === "function") {
      syncHashFromState(false);
    }
    scrollScreenToTop();
    if (searchInput) {
      try {
        searchInput.focus({ preventScroll: true });
      } catch (err) {
        searchInput.focus();
      }
    }
  }

  function clearSearchFromEmpty() {
    clearMainSearchInputs();
    clearRefineState();
    if (state.searchCross) {
      state.searchCross = false;
      state.view = "home";
      if (typeof syncHashFromState === "function") {
        syncHashFromState(false);
      }
      applyView();
      renderHome();
      return;
    }
    buildMajorButtons();
    renderAllResults();
  }

  function resetBrowseAllForEmpty() {
    state.query = "";
    state.refineQuery = "";
    state.genre = "all";
    state.minor = "all";
    state.browseStatus = "all";
    state.sort = "schedule";
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.quickFilter = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    if (searchInput) {
      searchInput.value = "";
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    buildMajorButtons();
    applyTheme();
    renderAllResults();
  }

  function viewAllFromEmpty() {
    state.query = "";
    state.refineQuery = "";
    state.genre = "all";
    state.minor = "all";
    state.browseStatus = "all";
    state.sort = "schedule";
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.quickFilter = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    state.searchCross = false;
    state.selectedId = null;
    state.view = "home";
    state.homeStatus = "all";
    state.homeSort = HOME_SORT_DEFAULT;
    state.homeCategory = "all";
    state.homeLimit = moreEventsStep();
    if (searchInput) {
      searchInput.value = "";
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    buildMajorButtons();
    syncUtilityButtons();
    applyView();
    renderTitlesAndAreas();
    renderAllResults();
    renderHome();
    if (typeof syncHashFromState === "function") {
      syncHashFromState(false);
    }
    scrollScreenToTop();
  }

  function buildHomeEmptyState(message) {
    var box = document.createElement("div");
    box.className = "home-empty";
    box.appendChild(buildTextElement("p", "home-empty-text", message));
    var filtersActive =
      state.scheduleDate !== "all" ||
      state.scheduleRegion !== "all" ||
      state.quickFilter !== "" ||
      state.homeStatus !== "all" ||
      state.homeSort !== HOME_SORT_DEFAULT ||
      state.homeCategory !== "all";
    if (filtersActive) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "home-empty-reset";
      btn.textContent = tr("resetFilters");
      btn.addEventListener("click", function () {
        resetScheduleFilters("home");
      });
      box.appendChild(btn);
    }
    return box;
  }

  // ---- 읽기 편한 화면 설정(이 기기에 저장) ----
  function storedSetting(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storeSetting(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      // 저장이 막힌 환경에서도 현재 화면에는 반영합니다.
    }
  }

  function updateFontSizeControls() {
    var buttons = document.querySelectorAll("[data-font-size-option]");
    Array.prototype.forEach.call(buttons, function (btn) {
      var active = btn.getAttribute("data-font-size-option") === state.fontSize;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function applyFontSize(size, persist) {
    var next = FONT_SIZE_VALUES.indexOf(size) !== -1 ? size : "normal";
    state.fontSize = next;
    document.documentElement.setAttribute("data-font-size", next);
    if (persist) {
      storeSetting(FONT_SIZE_KEY, next);
    }
    updateFontSizeControls();
  }

  function applyReduceMotion(on, persist) {
    state.reduceMotion = !!on;
    document.documentElement.setAttribute("data-reduce-motion", state.reduceMotion ? "true" : "false");
    if (persist) {
      storeSetting(REDUCE_MOTION_KEY, state.reduceMotion ? "on" : "off");
    }
    var checkbox = document.getElementById("setting-reduce-motion");
    if (checkbox && checkbox.checked !== state.reduceMotion) {
      checkbox.checked = state.reduceMotion;
    }
    // 2026-12-19: 상단 공지 띠가 움직임 줄이기를 바로 반영하게 합니다.
    if (typeof renderTopNotice === "function") {
      renderTopNotice();
    }
  }

  function initReadableSettings() {
    var savedSize = storedSetting(FONT_SIZE_KEY);
    applyFontSize(FONT_SIZE_VALUES.indexOf(savedSize) !== -1 ? savedSize : "normal", false);
    // 2026-12-19 사용자 요청: '움직임 줄이기'는 기본값을 끔으로 둡니다.
    //  - 기기(운영체제)의 선호만으로는 자동으로 켜지 않고, 사용자가 앱에서 직접 켜야 합니다.
    //  - 저장된 값이 있으면 그 값을 그대로 씁니다.
    var savedMotion = storedSetting(REDUCE_MOTION_KEY);
    var reduceOn = savedMotion === "on";
    applyReduceMotion(reduceOn, false);
  }

  function buildSavedSettingsSection() {
    var section = document.createElement("section");
    section.className = "saved-group saved-settings-group";
    section.setAttribute("data-saved-group", "settings");
    section.setAttribute("aria-labelledby", "saved-settings-heading");
    var head = document.createElement("div");
    head.className = "saved-group-head";
    var heading = document.createElement("h3");
    heading.className = "saved-group-title";
    heading.id = "saved-settings-heading";
    heading.tabIndex = -1;
    heading.textContent = tr("settingsTitle");
    head.appendChild(heading);
    section.appendChild(head);

    var fontField = document.createElement("div");
    fontField.className = "settings-field";
    fontField.appendChild(buildTextElement("p", "settings-field-label", tr("fontSizeLabel")));
    var segment = document.createElement("div");
    segment.className = "settings-segment";
    segment.setAttribute("role", "group");
    segment.setAttribute("aria-label", tr("fontSizeLabel"));
    [
      ["normal", "fontSizeNormal"],
      ["large", "fontSizeLarge"],
      ["xlarge", "fontSizeXLarge"]
    ].forEach(function (pair) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "settings-font-btn" + (state.fontSize === pair[0] ? " is-active" : "");
      btn.setAttribute("data-font-size-option", pair[0]);
      btn.setAttribute("aria-pressed", state.fontSize === pair[0] ? "true" : "false");
      btn.textContent = tr(pair[1]);
      btn.addEventListener("click", function () {
        applyFontSize(pair[0], true);
      });
      segment.appendChild(btn);
    });
    fontField.appendChild(segment);
    section.appendChild(fontField);

    var motionLabel = document.createElement("label");
    motionLabel.className = "settings-check";
    var checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = "setting-reduce-motion";
    checkbox.checked = state.reduceMotion;
    checkbox.addEventListener("change", function () {
      applyReduceMotion(checkbox.checked, true);
    });
    motionLabel.appendChild(checkbox);
    motionLabel.appendChild(buildTextElement("span", "settings-check-text", tr("motionReduce")));
    section.appendChild(motionLabel);
    section.appendChild(buildTextElement("p", "settings-note", tr("motionReduceNote")));
    section.appendChild(buildTextElement("p", "settings-note", tr("colorBlindNote")));
    return section;
  }

  // ---- 내 공연 플래너 ----
  function focusSavedGroup(groupKey) {
    var group = savedContent
      ? savedContent.querySelector('[data-saved-group="' + groupKey + '"]')
      : null;
    if (!group) {
      return;
    }
    var heading = group.querySelector(".saved-group-title, .planner-title");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      if (typeof heading.focus === "function") {
        heading.focus();
      }
    }
    if (typeof group.scrollIntoView === "function") {
      group.scrollIntoView({ block: "start" });
    }
  }

  function buildPlannerCard(titleText, groupKey, isEmpty, emptyText, fillList) {
    var card = document.createElement("section");
    card.className = "planner-card";
    var head = document.createElement("div");
    head.className = "planner-card-head";
    head.appendChild(buildTextElement("h4", "planner-card-title", titleText));
    var more = document.createElement("button");
    more.type = "button";
    more.className = "planner-more-btn";
    more.textContent = tr("plannerViewAll");
    more.setAttribute("aria-label", titleText + " " + tr("plannerViewAll"));
    more.addEventListener("click", function () {
      focusSavedGroup(groupKey);
    });
    head.appendChild(more);
    card.appendChild(head);
    if (isEmpty) {
      card.appendChild(buildTextElement("p", "planner-empty", emptyText));
      return card;
    }
    var ul = document.createElement("ul");
    ul.className = "planner-list";
    fillList(ul);
    card.appendChild(ul);
    return card;
  }

  function buildPlannerSection(favoriteEvents, recentEvents, personalSchedules) {
    if (!savedContent) {
      return null;
    }
    var today = todayKstIso();
    var section = document.createElement("section");
    section.className = "planner-section";
    section.setAttribute("aria-labelledby", "planner-title");
    var title = buildTextElement("h3", "planner-title", tr("plannerTitle"));
    title.id = "planner-title";
    title.tabIndex = -1;
    section.appendChild(title);
    var grid = document.createElement("div");
    grid.className = "planner-grid";

    var upcomingSchedule = sortedPersonalSchedules(personalSchedules)
      .filter(function (item) {
        return item && item.date >= today;
      })
      .slice(0, 3);
    grid.appendChild(
      buildPlannerCard(
        tr("plannerUpcomingSchedule"),
        "schedule",
        upcomingSchedule.length === 0,
        tr("plannerUpcomingEmpty"),
        function (ul) {
          upcomingSchedule.forEach(function (item) {
            var li = document.createElement("li");
            li.className = "planner-item";
            li.appendChild(buildTextElement("span", "planner-item-when", savedScheduleWhenText(item)));
            li.appendChild(buildTextElement("span", "planner-item-title", item.title));
            ul.appendChild(li);
          });
        }
      )
    );

    var savedDates = [];
    (favoriteEvents || []).forEach(function (event) {
      upcomingCollectionItems(event, today).forEach(function (item) {
        savedDates.push({ event: event, item: item });
      });
    });
    savedDates.sort(function (a, b) {
      if (a.item.iso !== b.item.iso) {
        return a.item.iso < b.item.iso ? -1 : 1;
      }
      var am = a.item.minutes === null || a.item.minutes === undefined ? 1440 : a.item.minutes;
      var bm = b.item.minutes === null || b.item.minutes === undefined ? 1440 : b.item.minutes;
      return am - bm;
    });
    savedDates = savedDates.slice(0, 3);
    grid.appendChild(
      buildPlannerCard(
        tr("plannerSavedDates"),
        "favorites",
        savedDates.length === 0,
        tr("plannerSavedDatesEmpty"),
        function (ul) {
          savedDates.forEach(function (entry) {
            var li = document.createElement("li");
            li.className = "planner-item";
            li.appendChild(
              buildTextElement(
                "span",
                "planner-item-when",
                formatLocalizedDate(entry.item.iso) + " · " + collectionKindLabel(entry.item.kind)
              )
            );
            var link = eventDetailLink(entry.event, "planner-item-link");
            link.textContent = displayTextWithKoreanDates(entry.event.title) || "(제목 없음)";
            li.appendChild(link);
            ul.appendChild(li);
          });
        }
      )
    );

    var recentFive = (recentEvents || []).slice(0, 5);
    grid.appendChild(
      buildPlannerCard(
        tr("savedRecentEvents"),
        "recent-events",
        recentFive.length === 0,
        tr("savedEmptyRecentEvents"),
        function (ul) {
          recentFive.forEach(function (event) {
            var li = document.createElement("li");
            li.className = "planner-item planner-recent-item";
            var link = eventDetailLink(event, "planner-item-link");
            link.textContent = displayTextWithKoreanDates(event.title) || "(제목 없음)";
            li.appendChild(link);
            var remove = document.createElement("button");
            remove.type = "button";
            remove.className = "planner-recent-remove";
            remove.setAttribute("data-planner-remove-id", event.id);
            remove.textContent = tr("savedRemove");
            remove.setAttribute("aria-label", tr("savedRemoveLabel", { value: link.textContent }));
            remove.addEventListener("click", function () {
              removeRecentEvent(event.id);
              renderSavedView();
              var heading = document.getElementById("planner-title");
              if (heading && typeof heading.focus === "function") {
                heading.focus();
              }
            });
            li.appendChild(remove);
            ul.appendChild(li);
          });
        }
      )
    );
    section.appendChild(grid);
    return section;
  }

  // ---- 찜한 공연 일괄 캘린더 저장(공연 당일 하루만, 여러 날 공연은 제외) ----
  function downloadFavoriteCalendar(events, statusEl) {
    var result =
      typeof favoriteCalendarEntries === "function"
        ? favoriteCalendarEntries(events)
        : { entries: [], skipped: 0 };
    var entries = result.entries;
    var skipped = result.skipped;
    // 앱 연결(addCalendarEvent)이 있으면 한 건씩 앱 달력에 넣습니다.
    var bridge = typeof remindersBridge === "function" ? remindersBridge() : null;
    if (bridge && typeof bridge.addCalendarEvent === "function" && entries.length > 0) {
      // 2026-12-18 B-2(3): 일괄 저장은 달력 권한을 한 번만 요청합니다.
      // 거부하면 달력 앱을 여러 번 열지 않고 안내만 합니다(앱이 addCalendarEvent 에서
      // 권한이 없으면 달력 앱을 열므로, 거부 뒤에는 아예 부르지 않습니다).
      requestCalendarPermission(function (state) {
        if (state !== "granted") {
          if (statusEl) {
            statusEl.textContent = tr("calendarPermissionDenied");
          }
          return;
        }
        var savedCount = 0;
        var noReminderCount = 0;
        var chain = Promise.resolve();
        entries.forEach(function (entry) {
          chain = chain.then(function () {
            var payload =
              typeof calendarEntryPayload === "function"
                ? calendarEntryPayload(entry)
                : null;
            if (!payload) {
              return null;
            }
            return Promise.resolve(bridge.addCalendarEvent(payload)).then(function (r) {
              if (r === "saved") {
                savedCount += 1;
              } else if (r === "no-reminder") {
                noReminderCount += 1;
              }
            }, function () {});
          });
        });
        chain.then(function () {
          if (!statusEl) {
            return;
          }
          if (savedCount > 0) {
            statusEl.textContent =
              tr("calendarSaveAllDone", { value: savedCount }) +
              (skipped ? " " + tr("calendarSkippedMultiDay", { value: skipped }) : "") +
              (noReminderCount ? " " + tr("calendarNoReminder") : "");
          } else if (noReminderCount > 0) {
            statusEl.textContent = tr("calendarNoReminder");
          } else {
            statusEl.textContent = tr("calendarNoDates");
          }
        });
      });
      return true;
    }
    var ics =
      entries.length > 0 && typeof window.guideBuildCalendarIcs === "function"
        ? window.guideBuildCalendarIcs(entries, new Date())
        : "";
    if (!ics) {
      if (statusEl) {
        statusEl.textContent = skipped ? tr("calendarSkippedMultiDay", { value: skipped }) : tr("calendarNoDates");
      }
      return false;
    }
    var count = entries.length;
    var ok = downloadIcsText(ics, safeCalendarFilename("favorites-" + todayKstIso()));
    if (statusEl) {
      statusEl.textContent = ok
        ? tr("calendarSaveAllDone", { value: count }) + (skipped ? " " + tr("calendarSkippedMultiDay", { value: skipped }) : "")
        : tr("calendarNoDates");
    }
    return ok;
  }

  // ---- 상세 하단 고정 바·공식 공지 확인 안내 ----
  function detailOfficialTarget(event, destination) {
    if (!event) {
      return { url: "", isBooking: false, label: "" };
    }
    var seller = (event.sources || []).find(function (source) {
      return (
        source &&
        isSafeHttpsUrl(source.url) &&
        /^https:\/\/(?:nol\.yanolja\.com\/ticket\/products\/|ticket\.yes24\.com\/Perf\/|booking\.naver\.com\/booking\/|ticket\.melon\.com\/|(?:www\.)?ticketlink\.co\.kr\/product\/)/i.test(
          source.url.trim()
        ) &&
        !/판매 종료|판매 취소/.test(source.label)
      );
    });
    var bookingUrl = (seller && seller.url) || verifiedBookingByEvent[event.id] || timeticketBookingUrl(event) || "";
    var url = bookingUrl || destination || "";
    if (typeof officialApplyUrl === "function") {
      url = officialApplyUrl(url);
    }
    if (!isSafeHttpUrl(url)) {
      url = "";
    }
    var isBooking = !!bookingUrl;
    return {
      url: url,
      isBooking: isBooking,
      label: isBooking ? tr("openOfficialBooking") : tr("openOfficialGuide")
    };
  }

  function appendDetailFixedBar(event, target) {
    if (!detail) {
      return;
    }
    var existing = detail.querySelector(".detail-fixed-bar");
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    var bar = document.createElement("div");
    bar.className = "detail-fixed-bar";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", tr("detailQuickActions"));
    if (target && target.url) {
      var link = buildSafeExternalLink(target.label, target.url, "detail-bar-link");
      if (link) {
        bar.appendChild(link);
      }
    }
    var fav = buildFavoriteButton(event, "detail-bar-favorite");
    if (fav) {
      bar.appendChild(fav);
    }
    // 2026-12-18 C-4: 하단 고정 바에도 공유 버튼을 둡니다(본문 공유와 같은 동작).
    // 2026-12-18 C-4 수정: 좁은 화면에서 첫 버튼 글자가 두 줄로 꺾이지 않도록
    // 아이콘 버튼(44×44)으로 두고 이름은 접근성 라벨로 줍니다.
    if (event) {
      var shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "detail-bar-share";
      shareBtn.setAttribute("data-detail-share", event.id);
      shareBtn.setAttribute("aria-label", tr("shareActionLabel"));
      shareBtn.setAttribute("title", tr("shareAction"));
      shareBtn.textContent = "↗";
      shareBtn.addEventListener("click", function () {
        if (typeof shareEventLink === "function") {
          shareEventLink(event, null);
        }
      });
      bar.appendChild(shareBtn);
    }
    if (bar.childElementCount > 0) {
      detail.appendChild(bar);
      detail.classList.add("has-fixed-bar");
    } else {
      detail.classList.remove("has-fixed-bar");
    }
  }

  // 2026-12-19 수정 1: 휴대폰에서 '초기화'를 '모아보기/달력'과 같은 줄 왼쪽으로 옮깁니다.
  //  - 홈·분류 필터 패널 모두 적용. PC에서는 원래 자리(아래 줄 끝)로 되돌립니다.
  function syncFilterResetPlacement() {
    var compact = typeof window !== "undefined" && window.innerWidth <= 760;
    [
      ["home-filter-reset", "home-filter-panel"],
      ["browse-filter-reset", "browse-filter-panel"]
    ].forEach(function (pair) {
      var btn = document.getElementById(pair[0]);
      var panel = document.getElementById(pair[1]);
      if (!btn || !panel) {
        return;
      }
      var top = panel.querySelector(".filter-panel-top");
      var bottom = panel.querySelector(".filter-panel-bottom");
      if (!top || !bottom) {
        return;
      }
      if (compact) {
        var toggle = top.querySelector(".view-toggle");
        if (btn.parentElement !== top) {
          top.insertBefore(btn, toggle || null);
        }
        btn.classList.add("filter-reset-top");
      } else {
        if (btn.parentElement !== bottom) {
          bottom.appendChild(btn);
        }
        btn.classList.remove("filter-reset-top");
      }
    });
  }

  // ---- 초기화: 결과 내 재검색 입력·설정 복원 ----
  function initP0Features() {
    initReadableSettings();
    syncFilterResetPlacement();
    if (refineSearchInput) {
      refineSearchInput.addEventListener("input", function () {
        state.refineQuery = refineSearchInput.value || "";
        renderList();
        if (typeof renderSidebarCount === "function") {
          renderSidebarCount();
        }
      });
    }
    if (refineClearBtn) {
      refineClearBtn.addEventListener("click", function () {
        clearRefineState();
        renderList();
        if (typeof renderSidebarCount === "function") {
          renderSidebarCount();
        }
        if (refineSearchInput) {
          refineSearchInput.focus();
        }
      });
    }
    if (typeof window.addEventListener === "function") {
      window.addEventListener("storage", function (ev) {
        var key = ev && ev.key ? ev.key : "";
        if (key === FONT_SIZE_KEY) {
          var storedSize = storedSetting(FONT_SIZE_KEY);
          applyFontSize(FONT_SIZE_VALUES.indexOf(storedSize) !== -1 ? storedSize : "normal", false);
        } else if (key === REDUCE_MOTION_KEY) {
          var storedMotion = storedSetting(REDUCE_MOTION_KEY);
          var reduced =
            storedMotion === "on" ? true : storedMotion === "off" ? false : devicePrefersReducedMotion();
          applyReduceMotion(reduced, false);
        }
      });
    }
  }



  // ---- 평점·리뷰·조회수 ----
  var EVENT_VIEWS_KEY = "guide-event-views-v1";
  var viewedThisSession = {};
  var eventViewsCache = null;

  function eventRatingsData() {
    if (typeof window === "undefined") {
      return null;
    }
    var data = window.GUIDE_EVENT_RATINGS;
    if (!data || typeof data !== "object" || !data.byEventId) {
      return null;
    }
    return data.byEventId;
  }

  // 행사 id의 평점 자료를 돌려줍니다. 없으면 null(가짜 평점 생성 금지).
  function eventRatingInfo(eventId) {
    if (!eventId) {
      return null;
    }
    var byId = eventRatingsData();
    if (!byId) {
      return null;
    }
    var row = byId[eventId];
    if (!row || typeof row !== "object") {
      return null;
    }
    var rating = row.rating == null ? null : Number(row.rating);
    var reviewCount = row.reviewCount == null ? null : Number(row.reviewCount);
    if (rating != null && (!isFinite(rating) || rating <= 0 || rating > 5)) {
      rating = null;
    }
    if (reviewCount != null && (!isFinite(reviewCount) || reviewCount < 0)) {
      reviewCount = null;
    }
    if (rating == null && reviewCount == null) {
      return null;
    }
    return {
      rating: rating,
      reviewCount: reviewCount == null ? null : Math.round(reviewCount),
      source: row.source || "",
      sourceUrl: row.sourceUrl || "",
      checkedAt: row.checkedAt || ""
    };
  }

  function eventRatingValue(event) {
    var info = eventRatingInfo(event && event.id);
    return info && info.rating != null ? info.rating : null;
  }

  function eventReviewCount(event) {
    var info = eventRatingInfo(event && event.id);
    return info && info.reviewCount != null ? info.reviewCount : null;
  }

  function formatRatingValue(value) {
    var n = Number(value);
    if (!isFinite(n)) {
      return "";
    }
    return n.toFixed(1);
  }

  // 평점순 보정에 쓰는 가중치(리뷰 수가 적을수록 전체 평균 쪽으로 당깁니다).
  var RATING_PRIOR_WEIGHT = 10;
  var ratingPriorMeanCache = null;

  // 전체 평점 평균(C). 유효 평점이 하나도 없으면 0.
  function ratingPriorMean() {
    if (ratingPriorMeanCache != null) {
      return ratingPriorMeanCache;
    }
    var byId = eventRatingsData();
    var sum = 0;
    var count = 0;
    if (byId) {
      Object.keys(byId).forEach(function (id) {
        var info = eventRatingInfo(id);
        if (info && info.rating != null) {
          sum += info.rating;
          count += 1;
        }
      });
    }
    ratingPriorMeanCache = count > 0 ? sum / count : 0;
    return ratingPriorMeanCache;
  }

  // 평점순 1차 비교용 보정 점수(가중 평균). 평점이 없으면 null.
  function eventRatingScore(event) {
    var info = eventRatingInfo(event && event.id);
    if (!info || info.rating == null) {
      return null;
    }
    var r = info.rating;
    var v = info.reviewCount != null ? info.reviewCount : RATING_PRIOR_WEIGHT;
    var base = v + RATING_PRIOR_WEIGHT;
    if (base === 0) {
      return r;
    }
    return (v * r + RATING_PRIOR_WEIGHT * ratingPriorMean()) / base;
  }

  function readEventViews() {
    if (eventViewsCache) {
      return eventViewsCache;
    }
    try {
      var raw = window.localStorage.getItem(EVENT_VIEWS_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      eventViewsCache = parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) {
      eventViewsCache = {};
    }
    return eventViewsCache;
  }

  function eventViewCount(eventId) {
    if (!eventId) {
      return 0;
    }
    var views = readEventViews();
    var n = Number(views[eventId]);
    return isFinite(n) && n > 0 ? Math.round(n) : 0;
  }

  function updateEventViewLabels() {
    var nodes = document.querySelectorAll(".event-views[data-event-id]");
    Array.prototype.forEach.call(nodes, function (node) {
      var id = node.getAttribute("data-event-id");
      var count = eventViewCount(id);
      if (count > 0) {
        node.textContent = "조회 " + count;
        node.hidden = false;
      } else {
        node.textContent = "";
        node.hidden = true;
      }
    });
  }

  // 상세를 열 때 한 번만 조회수를 올립니다(같은 페이지 방문 중 중복 증가 방지).
  function recordEventView(eventId) {
    if (!eventId) {
      updateEventViewLabels();
      return;
    }
    // 2026-12-15: 최근 본 공연(이 기기 저장)은 다시 본 행사도 맨 앞으로 옮깁니다.
    // 조회수는 기존처럼 같은 페이지 방문 중 한 번만 올립니다.
    recordRecentEvent(eventId);
    if (viewedThisSession[eventId]) {
      updateEventViewLabels();
      return;
    }
    viewedThisSession[eventId] = true;
    var views = readEventViews();
    var current = Number(views[eventId]);
    views[eventId] = (isFinite(current) && current > 0 ? current : 0) + 1;
    eventViewsCache = views;
    try {
      window.localStorage.setItem(EVENT_VIEWS_KEY, JSON.stringify(views));
    } catch (err) {
      // 저장 실패는 무시합니다(화면 표시·정렬은 현재 값으로 계속 동작).
    }
    updateEventViewLabels();
  }

  // 카드/요약 행에 평점·리뷰 수·조회수 span을 붙입니다. 표시할 값이 없으면 null.
  //  - includeViews: 카드에서만 이 기기의 조회수를 표시합니다(요약 행은 평점 중심).
  //  - 조회수 span은 data-event-id로 두어 상세 진입 직후 바로 갱신할 수 있습니다.
  function appendEventMetrics(parent, event, className, includeViews) {
    if (!parent || !event) {
      return null;
    }
    var info = eventRatingInfo(event.id);
    var views = includeViews ? eventViewCount(event.id) : 0;
    var hasRating = info && info.rating != null;
    var hasReviews = info && info.reviewCount != null;
    if (!hasRating && !hasReviews && views <= 0) {
      return null;
    }
    var wrap = document.createElement("p");
    wrap.className = className || "card-metrics";
    var parts = [];
    if (hasRating) {
      parts.push(
        buildTextElement(
          "span",
          "event-rating",
          "★ " + formatRatingValue(info.rating)
        )
      );
    }
    if (hasReviews) {
      parts.push(
        buildTextElement("span", "event-reviews", "리뷰 " + info.reviewCount)
      );
    }
    var hiddenViewSpan = null;
    if (includeViews) {
      var viewSpan = document.createElement("span");
      viewSpan.className = "event-views";
      viewSpan.setAttribute("data-event-id", event.id);
      if (views > 0) {
        viewSpan.textContent = "조회 " + views;
        parts.push(viewSpan);
      } else {
        viewSpan.hidden = true;
        hiddenViewSpan = viewSpan;
      }
    }
    parts.forEach(function (part, index) {
      if (index > 0) {
        wrap.appendChild(document.createTextNode(" · "));
      }
      wrap.appendChild(part);
    });
    if (hiddenViewSpan) {
      wrap.appendChild(hiddenViewSpan);
    }
    parent.appendChild(wrap);
    return wrap;
  }

  // 정렬 비교 도우미: null/없음은 항상 뒤로 보냅니다.
  function compareNumberDesc(a, b) {
    var av = a == null || !isFinite(Number(a)) ? -1 : Number(a);
    var bv = b == null || !isFinite(Number(b)) ? -1 : Number(b);
    if (av === bv) {
      return 0;
    }
    return av > bv ? -1 : 1;
  }

  function compareStartAsc(a, b) {
    var av = kstDate(a && a.startDate) || "9999-99-99";
    var bv = kstDate(b && b.startDate) || "9999-99-99";
    if (av === bv) {
      return 0;
    }
    return av < bv ? -1 : 1;
  }

  // 행사가 마지막으로 확인된 시각(밀리초 숫자). 없으면 null.
  //  - verifiedAt → categoryCheckedAt → checkDate 순서로 처음 해석되는 값을 씁니다.
  //  - startDate(공연 시작일)는 '확인 시각'이 아니므로 쓰지 않습니다.
  function eventLatestTime(event) {
    if (!event) {
      return null;
    }
    var candidates = [event.verifiedAt, event.categoryCheckedAt, event.checkDate];
    for (var i = 0; i < candidates.length; i += 1) {
      var value = candidates[i];
      if (value == null || value === "") {
        continue;
      }
      var text = String(value).trim();
      if (!text) {
        continue;
      }
      // 날짜만 있으면 한국 자정으로, 그 밖에는 문자열 그대로 해석합니다.
      var time = /^\d{4}-\d{2}-\d{2}$/.test(text)
        ? Date.parse(text + "T00:00:00+09:00")
        : Date.parse(text);
      if (!isNaN(time)) {
        return time;
      }
    }
    return null;
  }

  // 현재 state.sort 값에 맞춰 행사 목록을 정렬합니다(원본 배열은 바꾸지 않음).
  //  - schedule: 기존 일정 그룹·오름차순(진행중 맨 앞)
  //  - latest: 확인 시각(밀리초) 최신 순
  //  - rating: 리뷰 수 가중 평점 순 → 평점 높은 순 → 리뷰 많은 순 → 일정 빠른 순
  //  - reviews: 리뷰 많은 순 → 평점 높은 순 → 일정 빠른 순
  //  - views: 이 기기 조회수 많은 순 → 평점 높은 순 → 일정 빠른 순
  function sortEventsForDisplay(events, modeOverride) {
    var list = events || [];
    var mode = modeOverride || state.sort || "schedule";
    if (mode === "schedule") {
      return sortEventsBySchedule(list, todayKstIso());
    }
    var decorated = list.map(function (event, index) {
      return { event: event, index: index };
    });
    decorated.sort(function (x, y) {
      var a = x.event;
      var b = y.event;
      var cmp = 0;
      if (mode === "latest") {
        cmp = compareNumberDesc(eventLatestTime(a), eventLatestTime(b));
      } else if (mode === "rating") {
        cmp = compareNumberDesc(eventRatingScore(a), eventRatingScore(b));
      } else if (mode === "reviews") {
        cmp = compareNumberDesc(eventReviewCount(a), eventReviewCount(b));
      } else if (mode === "views") {
        cmp = compareNumberDesc(eventViewCount(a && a.id), eventViewCount(b && b.id));
      }
      if (cmp !== 0) {
        return cmp;
      }
      // 동률이면 평점 → 리뷰 수 → 시작일 → 원래 순서로 안정적으로 정렬합니다.
      cmp = compareNumberDesc(eventRatingValue(a), eventRatingValue(b));
      if (cmp !== 0) {
        return cmp;
      }
      cmp = compareNumberDesc(eventReviewCount(a), eventReviewCount(b));
      if (cmp !== 0) {
        return cmp;
      }
      cmp = compareStartAsc(a, b);
      if (cmp !== 0) {
        return cmp;
      }
      return x.index - y.index;
    });
    return decorated.map(function (item) {
      return item.event;
    });
  }

  // ---- 2026-12-18: 알림 시점·달력 저장·가는 날 ----

  // ---------- 1) 가는 날(이 기기에만 저장) ----------
  var VISIT_PLANS_KEY = "guide-visit-plans-v1";
  var REMINDER_SETTINGS_KEY = "guide-reminder-settings-v1";
  var REMINDER_EVENT_KEY = "guide-reminder-event-v1";
  var visitPlansMemory = null;

  function readVisitPlans() {
    if (visitPlansMemory) {
      return visitPlansMemory;
    }
    var map = {};
    try {
      var raw = window.localStorage ? window.localStorage.getItem(VISIT_PLANS_KEY) : null;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          Object.keys(parsed).forEach(function (id) {
            var entry = parsed[id];
            if (entry && typeof entry === "object" && isIsoDate(entry.date)) {
              map[id] = {
                date: entry.date,
                time: /^\d{2}:\d{2}$/.test(String(entry.time || "")) ? String(entry.time) : "",
                manual: entry.manual === true
              };
            }
          });
        }
      }
    } catch (err) {
      map = {};
    }
    visitPlansMemory = map;
    return map;
  }

  // 그 행사에서 실제로 가는 날(날짜·시각). 날짜는 공연 기간 안, 오늘 이후여야 합니다.
  function visitPlanFor(event) {
    if (!event || !isIsoDate(event.startDate)) {
      return null;
    }
    var plans = readVisitPlans();
    var entry = plans[event.id];
    var start = event.startDate;
    var end = isIsoDate(event.endDate) && event.endDate >= start ? event.endDate : start;
    var today = typeof window.guideTodayKstIso === "function" ? window.guideTodayKstIso() : "";
    if (!entry || !isIsoDate(entry.date)) {
      // 하루짜리 공연은 묻지 않고 그날로 봅니다.
      if (start === end && (!today || start >= today)) {
        return { date: start, time: entry && entry.time ? entry.time : "", manual: !!(entry && entry.manual) };
      }
      return null;
    }
    if (entry.date < start || entry.date > end) {
      return null;
    }
    if (today && entry.date < today) {
      return null;
    }
    return { date: entry.date, time: entry.time || "", manual: entry.manual === true };
  }

  // 공연 시각 후보(자료에서 확인된 것만). 여러 날 공연이면 가는 날의 시각만 씁니다.
  function visitTimeOptions(event, dateIso) {
    if (!event || typeof window.guideEventShowTimeInfo !== "function") {
      return { times: [], doors: "", timeUnknown: true };
    }
    return window.guideEventShowTimeInfo(event, dateIso);
  }

  // 행사 제목(화면 문구 보정이 있으면 적용). 순수 함수에서도 쓸 수 있게 안전하게 처리합니다.
  function reminderEventTitle(event) {
    if (!event) {
      return "";
    }
    if (typeof displayTextWithKoreanDates === "function") {
      return displayTextWithKoreanDates(event.title) || event.id || "";
    }
    return event.title || event.id || "";
  }

  // ---------- 2) 공연 당일 하루만 넣는 달력 일정 ----------
  // 규칙(일정 하나에 알림 하나):
  //  a) 입장 시작 시각이 있으면 입장 3시간 전. DTSTART=공연 시작, 설명에 입장 시각.
  //  b) 입장 시각은 없고 공연 시작 시각만 있으면 공연 시작 4시간 전.
  //  c) 둘 다 없으면 그날 종일 일정, 당일 오전 9시(TRIGGER:PT9H).
  function buildEventDayCalendarEntry(event, plan) {
    if (!event) {
      return null;
    }
    var title = reminderEventTitle(event) || "(제목 없음)";
    var note = tr("calendarFileDesc");
    var sourceUrl = "";
    try {
      sourceUrl = detailDestination(event) || "";
    } catch (err) {
      sourceUrl = "";
    }
    var dateIso = plan && isIsoDate(plan.date) ? plan.date : "";
    if (!dateIso && isIsoDate(event.startDate)) {
      dateIso = event.startDate;
    }
    if (!dateIso) {
      return null;
    }
    var chosenTime = plan && /^\d{2}:\d{2}$/.test(String(plan.time || "")) ? plan.time : "";
    var info = visitTimeOptions(event, dateIso);
    var showTime = chosenTime;
    if (!showTime && info.times.length === 1) {
      showTime = info.times[0];
    }
    // 시각을 고르지 않았고 여러 시각이 있으면 가장 이른 시각을 쓰고, 둘 다 안내합니다.
    var earliestOnly = false;
    if (!showTime && info.times.length > 1) {
      showTime = info.times[0];
      earliestOnly = true;
    }
    var doors = info.doors || "";
    var description = note + (sourceUrl ? "\n" + sourceUrl : "");
    var entry = {
      eventId: event.id !== undefined && event.id !== null ? String(event.id) : "",
      uid: "event-day-" + event.id + "-" + dateIso,
      date: dateIso,
      summary: title,
      location: event.placeText || "",
      url: sourceUrl
    };
    if (showTime) {
      entry.time = showTime;
      entry.durationMinutes = 120;
      if (!chosenTime && doors) {
        // 입장 시각 기준 3시간 전 = 공연 시작 − (공연 시작 − 입장) − 180분.
        var startMin = clockToMinutes(showTime);
        var doorMin = clockToMinutes(doors);
        var beforeStart = startMin - doorMin;
        if (beforeStart < 0) {
          beforeStart += 24 * 60;
        }
        var alarm = beforeStart + 180;
        entry.alarmMinutes = alarm;
        entry.description = tr("calendarDoorsDesc", { value: doors }) + "\n" + description;
      } else if (chosenTime && plan && plan.manual) {
        // 직접 입력한 시각입니다.
        entry.alarmMinutes = 240;
        entry.description = tr("calendarManualTimeDesc", { value: showTime }) + "\n" + description;
      } else if (earliestOnly) {
        // 여러 시각 중 고르지 않아 가장 이른 시각을 기준으로 넣습니다.
        entry.timesText = info.times.join(" / ");
        entry.alarmMinutes = 240;
        entry.description = tr("calendarShowTimeListDesc", { value: info.times.join(" / ") }) + "\n" + description;
      } else {
        entry.alarmMinutes = 240;
        entry.description = tr("calendarShowTimeDesc") + "\n" + description;
      }
    } else {
      entry.time = "";
      entry.alarmAfterOnly = true;
      entry.alarmAfterMinutes = 9 * 60;
      entry.description = tr("calendarTimeUnknownDesc") + "\n" + description;
    }
    return entry;
  }

  function clockToMinutes(clock) {
    if (!/^\d{2}:\d{2}$/.test(String(clock || ""))) {
      return 0;
    }
    return Number(String(clock).slice(0, 2)) * 60 + Number(String(clock).slice(3, 5));
  }

  function eventCalendarEntries(event) {
    if (!event) {
      return [];
    }
    var multiDay =
      isIsoDate(event.startDate) && isIsoDate(event.endDate) && event.endDate > event.startDate;
    var plan = visitPlanFor(event);
    // 여러 날 공연은 가는 날을 정한 뒤에만 저장합니다(기간 전체를 넣지 않음).
    if (multiDay && !plan) {
      return [];
    }
    var entry = buildEventDayCalendarEntry(event, plan);
    return entry ? [entry] : [];
  }

  // 찜한 공연 일괄 달력 저장: 갈 날을 알 수 없는 여러 날 공연은 빼고, 몇 건을 뺐는지 셉니다.
  function favoriteCalendarEntries(events) {
    var entries = [];
    var skipped = 0;
    (Array.isArray(events) ? events : []).forEach(function (event) {
      if (!event) {
        return;
      }
      var plan = visitPlanFor(event);
      var multiDay =
        isIsoDate(event.startDate) &&
        isIsoDate(event.endDate) &&
        event.endDate > event.startDate;
      if (multiDay && !plan) {
        skipped += 1;
        return;
      }
      eventCalendarEntries(event).forEach(function (item) {
        entries.push(item);
      });
    });
    return { entries: entries, skipped: skipped };
  }

  // ---------- 3) 알림 시점 계산(순수 함수, 화면·저장소 접근 없음) ----------
  // 입력:
  //   {
  //     now: Date 또는 ISO(한국 시각 기준 계산),
  //     events: [{ id, title, startDate, endDate, schedule?, doorsOpen?, artist?, ... }],
  //     guides: [{ id, name, broadcaster?, ... }],
  //     favoriteEventIds: [], favoriteGuideIds: [],
  //     visitPlans: { [eventId]: { date, time } },
  //     newChanges: [{ kind: "event"|"guide", id, title, isNew }],  // 서버 규칙과 같은 비교 결과
  //     t: (key, vars) => string   // 문구 번역기(없으면 key 그대로)
  //   }
  // 반환: [{ id, eventId, kind, at: "UTC ISO", atIso, title, body, route }] (시각 순, 최대 100)
  function guideBuildReminderPlan(input, nowInput) {
    var src = input && typeof input === "object" ? input : {};
    var now = nowInput instanceof Date ? nowInput : (nowInput ? new Date(nowInput) : new Date());
    if (isNaN(now.getTime())) {
      return [];
    }
    var nowMs = now.getTime();
    var today = kstIsoFromDateLocal(now);
    var events = Array.isArray(src.events) ? src.events : [];
    var guides = Array.isArray(src.guides) ? src.guides : [];
    var favoriteEventIds = Array.isArray(src.favoriteEventIds) ? src.favoriteEventIds : [];
    var favoriteGuideIds = Array.isArray(src.favoriteGuideIds) ? src.favoriteGuideIds : [];
    var visitPlans = src.visitPlans && typeof src.visitPlans === "object" ? src.visitPlans : {};
    // 순수 함수: 언어 사전을 직접 쓰지 않고, 넘겨받은 번역기(input.t)로만 문구를 만듭니다.
    var t = typeof src.t === "function" ? src.t : function (key) { return key; };
    var out = [];
    var seenIds = {};

    function push(item) {
      if (!item || !item.id || seenIds[item.id]) {
        return;
      }
      if (!(item.at > nowMs - 60000)) {
        // 이미 지난 시각이면 만들지 않습니다(1분 여유).
        return;
      }
      // 2026-12-19 A: 행사별 알림 설정으로 거른 뒤 100개 제한을 적용합니다.
      if (typeof src.allowItem === "function" && !src.allowItem(item)) {
        return;
      }
      seenIds[item.id] = true;
      item.atIso = new Date(item.at).toISOString();
      // 늦은 알림 방지용 시각도 ISO 로 함께 넘깁니다(앱이 숫자/ISO 어느 쪽이든 읽습니다).
      if (item.dropAfter) {
        item.dropAfterIso = new Date(item.dropAfter).toISOString();
      }
      out.push(item);
    }

    // (1) new-info: 새 자료를 확인한 즉시. 지금 시각에 바로 보냅니다.
    (Array.isArray(src.newChanges) ? src.newChanges : []).forEach(function (change) {
      if (!change || !change.id) {
        return;
      }
      var isEvent = change.kind !== "guide";
      var kindWord = isEvent ? "remindKindEvent" : "remindKindGuide";
      var head = change.isNew ? "remindNewInfo" : "remindChanged";
      push({
        id: "new-info:" + (isEvent ? "e" : "g") + ":" + change.id,
        eventId: isEvent ? change.id : "",
        kind: "new-info",
        at: nowMs,
        title: t("remindNewInfoTitle"),
        body: t(head) + " " + t(kindWord) + ": " + (change.title || ""),
        route: isEvent ? "#/event/" + encodeURIComponent(change.id) : "#/saved"
      });
    });

    // (2) 예매·신청 시작 관련(open-eve / open-2h / open-10m) — 찜한 행사만.
    events.forEach(function (event) {
      if (!event || favoriteEventIds.indexOf(event.id) === -1) {
        return;
      }
      var status = String(event.statusLabel || "");
      if (/취소|종료/.test(status) && !/예정|진행|오픈|모집|접수|신청/.test(status)) {
        return;
      }
      if (typeof window.guideScheduleCollectionItems !== "function") {
        return;
      }
      var opens = window.guideScheduleCollectionItems(event).filter(function (row) {
        return row && row.kind === "open" && isIsoDate(row.iso);
      });
      opens.forEach(function (row) {
        var isPresale = /선예매|팬클럽/.test(String(row.label || ""));
        var typeWord = row.type === "application" ? "remindApply" : "remindBooking";
        var kindWord = isPresale ? "remindPresale" : typeWord;
        var title = reminderEventTitle(event);
        var timeText = "";
        var hasClock = row.minutes !== null && row.minutes !== undefined && isFinite(Number(row.minutes));
        if (hasClock) {
          var m = Math.round(Number(row.minutes));
          if (m >= 0 && m < 24 * 60) {
            timeText = minutesToClock(m);
          }
        }
        // 전날 19:00 (시작 날짜가 확인됨)
        push({
          id: "open-eve:" + event.id + ":" + row.iso + ":" + (hasClock ? row.minutes : "d"),
          eventId: event.id,
          kind: "open-eve",
          at: kstLocalMs(dayNumber(row.iso) - 1, 19 * 60, 0),
          title: t("remindOpenEveTitle", { value: t(kindWord) }),
          body: title + (timeText ? " · " + formatReminderWhen(row.iso, Number(row.minutes)) : " · " + formatReminderDay(row.iso)),
          route: "#/event/" + encodeURIComponent(event.id)
        });
        // 시작 시각까지 확인된 경우에만 2시간 전·10분 전
        if (timeText) {
          var startMs = kstLocalMs(dayNumber(row.iso), Number(row.minutes), 0);
          push({
            id: "open-2h:" + event.id + ":" + row.iso + ":" + row.minutes,
            eventId: event.id,
            kind: "open-2h",
            at: startMs - 2 * 3600000,
            // 늦게 울리면 버립니다: 예매·신청 시작이 지난 뒤에는 알릴 값이 없습니다.
            dropAfter: startMs,
            title: t("remindOpen2hTitle", { value: t(kindWord) }),
            body: title + " · " + formatReminderWhen(row.iso, Number(row.minutes)),
            route: "#/event/" + encodeURIComponent(event.id)
          });
          push({
            id: "open-10m:" + event.id + ":" + row.iso + ":" + row.minutes,
            eventId: event.id,
            kind: "open-10m",
            at: startMs - 10 * 60000,
            dropAfter: startMs,
            title: t("remindOpen10mTitle", { value: t(kindWord) }),
            body: title + " · " + formatReminderWhen(row.iso, Number(row.minutes)),
            route: "#/event/" + encodeURIComponent(event.id)
          });
        }
      });
    });

    // 찜한 방청 안내: 안내에 확인된 신청 시작 날짜가 있으면 같은 규칙을 씁니다.
    guides.forEach(function (guide) {
      if (!guide || favoriteGuideIds.indexOf(guide.id) === -1) {
        return;
      }
      var text = [guide.roundStatusNote, guide.status, guide.applyPeriod, guide.periodNote]
        .filter(function (v) {
          return typeof v === "string" && v.trim();
        })
        .join(" ");
      if (!text) {
        return;
      }
      var start = readGuideOpenDate(text, today, guide.verifiedAt);
      if (!start) {
        return;
      }
      var name = guide.broadcastName || guide.broadcastProgram || guide.id;
      var station = guide.broadcaster || guide.broadcasterLabel || "";
      var label = station && String(name).indexOf(station) === -1 ? station + " " + name : name;
      var hasClock = start.minutes !== null && start.minutes !== undefined && isFinite(Number(start.minutes));
      push({
        id: "open-eve:g:" + guide.id + ":" + start.iso,
        eventId: "",
        kind: "open-eve",
        at: kstLocalMs(dayNumber(start.iso) - 1, 19 * 60, 0),
        title: t("remindOpenEveTitle", { value: t("remindApply") }),
        body: label + (hasClock
          ? " · " + formatReminderWhen(start.iso, Number(start.minutes))
          : " · " + formatReminderDay(start.iso)),
        route: "#/saved"
      });
      // 시각이 적혀 있을 때만 2시간 전·10분 전을 더 만듭니다.
      if (hasClock) {
        var gStartMs = kstLocalMs(dayNumber(start.iso), Number(start.minutes), 0);
        push({
          id: "open-2h:g:" + guide.id + ":" + start.iso + ":" + start.minutes,
          eventId: "",
          kind: "open-2h",
          at: gStartMs - 2 * 3600000,
          dropAfter: gStartMs,
          title: t("remindOpen2hTitle", { value: t("remindApply") }),
          body: label + " · " + formatReminderWhen(start.iso, Number(start.minutes)),
          route: "#/saved"
        });
        push({
          id: "open-10m:g:" + guide.id + ":" + start.iso + ":" + start.minutes,
          eventId: "",
          kind: "open-10m",
          at: gStartMs - 10 * 60000,
          dropAfter: gStartMs,
          title: t("remindOpen10mTitle", { value: t("remindApply") }),
          body: label + " · " + formatReminderWhen(start.iso, Number(start.minutes)),
          route: "#/saved"
        });
      }
    });

    // (3) 공연·방청 전날/당일 — 가는 날(또는 하루짜리 공연)이 있는 찜한 행사만.
    events.forEach(function (event) {
      if (!event || favoriteEventIds.indexOf(event.id) === -1) {
        return;
      }
      var status = String(event.statusLabel || "");
      if (/(취소|종료)\s*(?:된|확인)/.test(status) && !/예정|진행/.test(status)) {
        return;
      }
      var plan = visitPlanForFromMap(event, visitPlans, today);
      if (!plan) {
        return;
      }
      var showTime = plan.time || "";
      var info = visitTimeOptions(event, plan.date);
      if (!showTime && info.times.length === 1) {
        showTime = info.times[0];
      }
      // 시각을 고르지 않았고 여러 시각이 있으면 둘 다 적고, 당일 알림은 가장 이른 시각 기준으로 합니다.
      var timeOptions = info.times || [];
      var timesText = timeOptions.length ? timeOptions.join(" / ") : "";
      var title = reminderEventTitle(event);
      var whenText = "";
      if (showTime) {
        whenText = formatReminderWhen(plan.date, clockToMinutes(showTime));
      } else if (timeOptions.length > 1) {
        whenText = formatReminderDay(plan.date) + " " + timesText;
      } else {
        whenText = formatReminderDay(plan.date);
      }
      push({
        id: "show-eve:" + event.id + ":" + plan.date,
        eventId: event.id,
        kind: "show-eve",
        at: kstLocalMs(dayNumber(plan.date) - 1, 19 * 60, 0),
        // 늦게 울리면 버립니다: 공연 당일이 지난 뒤에는 알릴 값이 없습니다.
        dropAfter: kstLocalMs(dayNumber(plan.date) + 1, 0, 0),
        title: t("remindShowEveTitle"),
        body: title + " · " + whenText,
        route: "#/event/" + encodeURIComponent(event.id)
      });
      var showDayMin = 9 * 60;
      // 당일 알림은 가장 이른 시각을 기준으로 합니다(고른 시각이 없으면 첫 시각).
      var earliest = showTime || (timeOptions.length ? timeOptions[0] : "");
      if (earliest && clockToMinutes(earliest) < 11 * 60) {
        showDayMin = 7 * 60;
      }
      push({
        id: "show-day:" + event.id + ":" + plan.date,
        eventId: event.id,
        kind: "show-day",
        at: kstLocalMs(dayNumber(plan.date), showDayMin, 0),
        // 늦게 울리면 버립니다: 공연 당일이 지난 뒤에는 알릴 값이 없습니다.
        dropAfter: kstLocalMs(dayNumber(plan.date) + 1, 0, 0),
        title: t("remindShowDayTitle"),
        body: title + " · " + whenText,
        route: "#/event/" + encodeURIComponent(event.id)
      });
    });

    out.sort(function (a, b) {
      if (a.at !== b.at) {
        return a.at - b.at;
      }
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
    return out.slice(0, 100);
  }

  // 순수 함수용: 저장소를 읽지 않고 넘겨받은 visitPlans 만 씁니다.
  function visitPlanForFromMap(event, visitPlans, todayIso) {
    if (!event || !isIsoDate(event.startDate)) {
      return null;
    }
    var start = event.startDate;
    var end = isIsoDate(event.endDate) && event.endDate >= start ? event.endDate : start;
    var entry = visitPlans ? visitPlans[event.id] : null;
    if (!entry || !isIsoDate(entry.date)) {
      if (start === end && (!todayIso || start >= todayIso)) {
        return { date: start, time: entry && entry.time ? String(entry.time) : "", manual: !!(entry && entry.manual) };
      }
      return null;
    }
    if (entry.date < start || entry.date > end) {
      return null;
    }
    if (todayIso && entry.date < todayIso) {
      return null;
    }
    return {
      date: entry.date,
      time: /^\d{2}:\d{2}$/.test(String(entry.time || "")) ? String(entry.time) : "",
      manual: entry.manual === true
    };
  }

  // 해가 없는 날짜의 해를 기준 시각에 가장 가까운 해로 고릅니다(06-guides.js의 recruitClosestYear와 같은 규칙).
  function readGuideClosestYear(month, day, baseYear, baseMs) {
    var best = null;
    for (var y = baseYear - 1; y <= baseYear + 1; y += 1) {
      var ms = Date.UTC(y, month - 1, day, -9, 0, 0);
      var diff = Math.abs(ms - baseMs);
      if (!best || diff < best.diff) {
        best = { year: y, diff: diff };
      }
    }
    return best ? best.year : baseYear;
  }

  // 안내 글에서 "신청 시작" 날짜를 읽습니다.
  //  - 신청·접수·모집·응모 글자 가까이에 있는 날짜만 씁니다(조회일·녹화일을 신청 시작으로 쓰지 않음).
  //  - 시각이 함께 적혀 있으면 그 시각까지 돌려줍니다(없으면 시각 없음).
  //  - 해가 없는 날짜는 안내의 verifiedAt(없으면 오늘)에 가장 가까운 해로 정합니다.
  function readGuideOpenDate(text, todayIso, verifiedAt) {
    var value = String(text || "");
    if (!/신청|접수|모집|응모/.test(value)) {
      return null;
    }
    var todayDate = todayIso && isIsoDate(String(todayIso)) ? String(todayIso) : kstIsoFromDateLocal(new Date());
    var todayParts = todayDate.split("-");
    var baseMs = Date.UTC(Number(todayParts[0]), Number(todayParts[1]) - 1, Number(todayParts[2]), -9, 0, 0);
    if (typeof verifiedAt === "string" && verifiedAt.trim() !== "") {
      var verifiedMs = Date.parse(verifiedAt);
      if (isFinite(verifiedMs)) {
        baseMs = verifiedMs;
      }
    }
    var baseYear = Number(kstIsoFromDateLocal(new Date(baseMs)).slice(0, 4)) || Number(todayParts[0]);
    var keyRe = /신청|접수|모집|응모/g;
    var best = null;
    var km;
    while ((km = keyRe.exec(value)) !== null) {
      // 신청 글자 바로 뒤 24자 안에서 가장 가까운 날짜를 찾습니다.
      var windowText = value.slice(km.index, km.index + 24);
      var tokens = readGuideDateTokens(windowText, baseYear, true, baseMs);
      if (!tokens.length) {
        continue;
      }
      var token = tokens[0];
      if (!best || token.index < best.index) {
        best = {
          iso: token.iso,
          index: km.index,
          minutes: readGuideClockAfter(value, km.index)
        };
      }
    }
    return best ? { iso: best.iso, minutes: best.minutes } : null;
  }

  // "신청 12.15 09:00"처럼 신청 글자 뒤 가까운 시각(분)을 읽습니다. 없으면 null.
  function readGuideClockAfter(text, fromIndex) {
    var windowText = String(text).slice(fromIndex, fromIndex + 30);
    var m = /(\d{1,2})\s*[:시]\s*(\d{2})?\s*분?/.exec(windowText);
    if (!m) {
      return null;
    }
    var hour = Number(m[1]);
    var minute = m[2] ? Number(m[2]) : 0;
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }
    return hour * 60 + minute;
  }

  function readGuideDateTokens(text, defaultYear, withIndex, baseMs) {
    var out = [];
    var re = /(\d{4})[.\-년]\s*(\d{1,2})[.\-월]\s*(\d{1,2})|(\d{1,2})\s*[./]\s*(\d{1,2})/g;
    var m;
    var hasBase = typeof baseMs === "number" && isFinite(baseMs);
    var baseYear = hasBase ? Number(kstIsoFromDateLocal(new Date(baseMs)).slice(0, 4)) : 0;
    while ((m = re.exec(text)) !== null) {
      var year;
      var month;
      var day;
      if (m[1]) {
        year = Number(m[1]);
        month = Number(m[2]);
        day = Number(m[3]);
      } else {
        month = Number(m[4]);
        day = Number(m[5]);
        // baseMs가 있을 때만 가장 가까운 해를 고릅니다(두 값만 주는 기존 호출은 그대로 둡니다).
        year = hasBase ? readGuideClosestYear(month, day, baseYear, baseMs) : defaultYear || 0;
      }
      if (!year) {
        continue;
      }
      var iso = year + "-" + twoDigit(month) + "-" + twoDigit(day);
      if (isIsoDate(iso) && out.indexOf(iso) === -1) {
        if (withIndex) {
          out.push({ iso: iso, index: m.index });
        } else {
          out.push(iso);
        }
      }
    }
    return out;
  }

  function minutesToClock(m) {
    var mm = Math.max(0, Math.min(23 * 60 + 59, Math.round(m)));
    return twoDigit(Math.floor(mm / 60)) + ":" + twoDigit(mm % 60);
  }

  // 두 자리 숫자(0 채우기). 10-i18n.js 의 pad2 와 같은 일을 하지만,
  // 이 조각만 따로 시험할 수 있게 이름을 달리해 둡니다.
  function twoDigit(value) {
    return value < 10 ? "0" + value : String(value);
  }

  // KST 날짜(일 번호) + 분 → UTC 밀리초.
  function kstLocalMs(dayNum, minutes, seconds) {
    var d = new Date(dayNum * 86400000);
    return Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      Math.floor(minutes / 60) - 9,
      minutes % 60,
      seconds || 0
    );
  }

  function dayNumber(iso) {
    var parts = String(iso).split("-");
    return Math.floor(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) / 86400000);
  }

  // 한국 날짜(YYYY-MM-DD). 공개된 순수 함수를 씁니다.
  function kstIsoFromDateLocal(date) {
    if (typeof window.guideKstIsoFromDate === "function") {
      return window.guideKstIsoFromDate(date);
    }
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(date);
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    return map.year + "-" + map.month + "-" + map.day;
  }

  // 화면에 쓰는 날짜 문구. 한국어는 "12월 20일(일)", 다른 언어는 그 언어 표기를 씁니다.
  function formatReminderDay(iso) {
    if (!isIsoDate(iso)) {
      return String(iso || "");
    }
    var parts = iso.split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    if (typeof currentLang === "function" && currentLang() === "ko") {
      var weekdays = ["일", "월", "화", "수", "목", "금", "토"];
      return Number(parts[1]) + "월 " + Number(parts[2]) + "일(" + weekdays[date.getUTCDay()] + ")";
    }
    try {
      return new Intl.DateTimeFormat(languageTag(), {
        year: "numeric",
        month: "short",
        day: "numeric",
        weekday: "short",
        timeZone: "UTC"
      }).format(date);
    } catch (err) {
      return iso;
    }
  }

  function formatReminderWhen(iso, minutes) {
    return formatReminderDay(iso) + " " + minutesToClock(minutes || 0);
  }

  // ---------- 4) 알림 설정(이 기기에만 저장) ----------
  var REMINDER_KINDS = ["newInfo", "openEve", "openSoon", "showEve", "showDay"];
  function defaultReminderSettings() {
    var out = { enabled: false };
    REMINDER_KINDS.forEach(function (k) {
      out[k] = false;
    });
    return out;
  }

  function readReminderSettings() {
    var base = defaultReminderSettings();
    try {
      var raw = window.localStorage ? window.localStorage.getItem(REMINDER_SETTINGS_KEY) : null;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          base.enabled = parsed.enabled === true;
          REMINDER_KINDS.forEach(function (k) {
            base[k] = parsed[k] === true;
          });
        }
      }
    } catch (err) {
      // 기본값(전부 꺼짐)을 그대로 씁니다.
    }
    return base;
  }

  function writeReminderSettings(settings) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(settings));
      }
    } catch (err) {
      // 저장에 실패해도 화면은 그대로 동작하고, 사용자가 바꾼 설정이 저장되지 못했음을 알립니다.
      if (typeof notifySaveFailure === "function") {
        notifySaveFailure();
      }
    }
  }

  // ---------- 2026-12-19 A: 찜한 대상별 알림 선택(이 기기에만 저장) ----------
  // guide-reminder-event-v1 = { "행사id": {openEve, openSoon, showEve, showDay}, "g:안내id": {...} }
  function normalizeEventReminderEntry(entry) {
    return {
      openEve: !!(entry && entry.openEve === true),
      openSoon: !!(entry && entry.openSoon === true),
      showEve: !!(entry && entry.showEve === true),
      showDay: !!(entry && entry.showDay === true)
    };
  }

  function readReminderEventMap() {
    var map = {};
    try {
      var raw = window.localStorage ? window.localStorage.getItem(REMINDER_EVENT_KEY) : null;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          Object.keys(parsed).forEach(function (key) {
            if (parsed[key] && typeof parsed[key] === "object") {
              map[key] = normalizeEventReminderEntry(parsed[key]);
            }
          });
        }
      }
    } catch (err) {
      map = {};
    }
    return map;
  }

  function writeReminderEventMap(map, notifyFailure) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(REMINDER_EVENT_KEY, JSON.stringify(map || {}));
      }
    } catch (err) {
      // 사용자가 고른 행사별 알림이 저장되지 못하면 알립니다. 찜 해제 정리 같은 자동 저장은 조용히 넘어갑니다.
      if (notifyFailure === true && typeof notifySaveFailure === "function") {
        notifySaveFailure();
      }
    }
  }

  function reminderSettingKey(kind, id) {
    var text = id === null || id === undefined ? "" : String(id);
    if (kind === "guide") {
      return text ? "g:" + text : "";
    }
    if (!text) {
      return "";
    }
    return typeof canonicalSavedEventId === "function" ? canonicalSavedEventId(text) : text;
  }

  function readTargetReminderSetting(kind, id) {
    var key = reminderSettingKey(kind, id);
    if (!key) {
      return null;
    }
    var map = readReminderEventMap();
    return map[key] ? normalizeEventReminderEntry(map[key]) : null;
  }

  function writeTargetReminderSetting(kind, id, values) {
    var key = reminderSettingKey(kind, id);
    if (!key) {
      return;
    }
    var map = readReminderEventMap();
    map[key] = normalizeEventReminderEntry(values);
    writeReminderEventMap(map, true);
  }

  function deleteTargetReminderSetting(kind, id) {
    var key = reminderSettingKey(kind, id);
    if (!key) {
      return;
    }
    var map = readReminderEventMap();
    if (Object.prototype.hasOwnProperty.call(map, key)) {
      delete map[key];
      writeReminderEventMap(map);
    }
  }

  // 찜이 풀린 대상의 행사별 알림 값은 남기지 않습니다.
  function pruneReminderEventSettings() {
    var map = readReminderEventMap();
    var keep = {};
    if (typeof favoriteIds === "function") {
      favoriteIds().forEach(function (id) {
        keep[reminderSettingKey("event", id)] = true;
      });
    }
    if (typeof favoriteGuideIds === "function") {
      favoriteGuideIds().forEach(function (id) {
        keep[reminderSettingKey("guide", id)] = true;
      });
    }
    var changed = false;
    Object.keys(map).forEach(function (key) {
      if (!keep[key]) {
        delete map[key];
        changed = true;
      }
    });
    if (changed) {
      writeReminderEventMap(map);
    }
  }

  function reminderOptionKeyForKind(kind) {
    if (kind === "open-eve") {
      return "openEve";
    }
    if (kind === "open-2h" || kind === "open-10m") {
      return "openSoon";
    }
    if (kind === "show-eve") {
      return "showEve";
    }
    if (kind === "show-day") {
      return "showDay";
    }
    return "";
  }

  function reminderTargetKeyForPlanItem(item) {
    if (!item) {
      return "";
    }
    if (item.eventId) {
      return reminderSettingKey("event", item.eventId);
    }
    var match = /^[^:]+:g:(.+):\d{4}-\d{2}-\d{2}(?::|$)/.exec(String(item.id || ""));
    return match ? "g:" + match[1] : "";
  }

  function isReminderItemAllowed(item, settings, eventMap) {
    if (item.kind === "new-info") {
      return settings.newInfo === true;
    }
    var optionKey = reminderOptionKeyForKind(item.kind);
    if (!optionKey) {
      return true;
    }
    var targetKey = reminderTargetKeyForPlanItem(item);
    var perTarget = targetKey ? eventMap[targetKey] : null;
    if (perTarget) {
      return perTarget[optionKey] === true;
    }
    return settings[optionKey] === true;
  }

  // 찜한 대상에 정해 둔 알림 값(행사별 값이 있으면 그것, 없으면 전체 설정이 켜져 있을 때 전체 값).
  function configuredReminderValues(kind, id) {
    var per = readTargetReminderSetting(kind, id);
    if (per) {
      return per;
    }
    var settings = readReminderSettings();
    if (settings.enabled) {
      return normalizeEventReminderEntry(settings);
    }
    return null;
  }

  // 실제로 울릴 수 있는 칸(선택 항목)만 셉니다. 예: 예매 날짜가 없는 행사의 예매 칸은 세지 않습니다.
  function reminderRingableOptions(kind, id, record) {
    var result = { openEve: false, openSoon: false, showEve: false, showDay: false };
    if (!record) {
      return result;
    }
    var plan = buildPickerPlan(kind, id, record);
    var groups = pickerPlanGroups(plan);
    result.openEve = groups.openEve.length > 0;
    result.openSoon = groups.openSoon.length > 0;
    if (kind === "event") {
      result.showEve = groups.showEve.length > 0;
      result.showDay = groups.showDay.length > 0;
    }
    return result;
  }

  function reminderCountForTarget(kind, id) {
    var values = configuredReminderValues(kind, id);
    if (!values) {
      return 0;
    }
    var record =
      kind === "guide"
        ? typeof findGuideRecord === "function"
          ? findGuideRecord(id)
          : null
        : typeof findSavedEventRecord === "function"
        ? findSavedEventRecord(id)
        : null;
    var ringable = reminderRingableOptions(kind, id, record);
    var count = 0;
    ["openEve", "openSoon", "showEve", "showDay"].forEach(function (key) {
      if (values[key] && ringable[key]) {
        count += 1;
      }
    });
    return count;
  }

  function remindersBridge() {
    return typeof window.EncoreBellReminders === "object" && window.EncoreBellReminders
      ? window.EncoreBellReminders
      : null;
  }

  // 지금 화면 언어 코드(ko/en/ja/zh). 앱이 알림 문구를 이 언어로 만들게 하려고 씁니다.
  function currentLanguageCode() {
    try {
      if (typeof currentLang === "function") {
        var lang = currentLang();
        if (lang === "en" || lang === "ja" || lang === "zh") {
          return lang;
        }
      }
      var stored = window.sessionStorage ? window.sessionStorage.getItem("guide-language") : "";
      if (stored === "en" || stored === "ja" || stored === "zh") {
        return stored;
      }
    } catch (err) {
      // 읽기 실패는 한국어로 둡니다.
    }
    return "ko";
  }

  function remindersAvailable() {
    return !!remindersBridge();
  }

  var reminderPlanCache = [];
  // 잠깐 보여 줄 안내 문구(예: 휴대폰 알림 허락 거부). 다시 그려도 남습니다.
  var reminderNotice = "";

  function allowedKindsForSettings(settings) {
    var map = {};
    if (settings.openEve) {
      map["open-eve"] = true;
    }
    if (settings.openSoon) {
      map["open-2h"] = true;
      map["open-10m"] = true;
    }
    if (settings.showEve) {
      map["show-eve"] = true;
    }
    if (settings.showDay) {
      map["show-day"] = true;
    }
    if (settings.newInfo) {
      map["new-info"] = true;
    }
    return map;
  }

  // ---------- 알림 비교(서버와 같은 기준) ----------
  // 서버(Worker)와 같은 기준으로 "실제로 내용이 바뀐" 찜 대상만 골라냅니다.
  //  - 확인 시각·포스터·조사 메모처럼 사용자에게 안 보이는 값은 비교에서 뺍니다.
  //  - 비교 기준(해시)은 이 기기에만 짧게 저장합니다.
  var NOTIFY_BASELINE_KEY = "guide-reminder-baseline-v1";
  var EVENT_NOTIFY_SKIP = [
    "id", "aliases", "verifiedAt", "checkDate", "categoryCheckedAt", "openRunCheckedAt",
    "sourceNote", "scopeNote", "conditionsNote", "unknownNote", "genreSource",
    "posterUrl", "posterSourceUrl", "posterMediaKind"
  ];
  var GUIDE_NOTIFY_SKIP = [
    "id", "verifiedAt", "categoryCheckedAt", "posterUrl", "posterSourceUrl", "posterMediaKind"
  ];
  var STATION_PREFIXES = [
    "kbs", "mbc", "sbs", "tvn", "tvnstory", "jtbc", "ebs", "mbn", "tvchosun",
    "channela", "arirang", "ariranginternational", "sbsm", "mbcm", "kbsn", "skylife"
  ];

  // 값 하나를 순서에 상관없이 같은 글자로 만듭니다(서버 stableStringify와 같은 규칙).
  function notifyStableStringify(value) {
    if (value === null || typeof value !== "object") {
      return JSON.stringify(value === undefined ? null : value);
    }
    if (Array.isArray(value)) {
      return "[" + value.map(function (v) {
        return v === undefined ? "null" : notifyStableStringify(v);
      }).join(",") + "]";
    }
    var keys = Object.keys(value).sort();
    var parts = [];
    keys.forEach(function (key) {
      if (value[key] === undefined) {
        return;
      }
      parts.push(JSON.stringify(key) + ":" + notifyStableStringify(value[key]));
    });
    return "{" + parts.join(",") + "}";
  }

  // 이름 비교용 정규화(서버 normalizeMatchName과 같은 규칙).
  function normalizeMatchName(value) {
    return String(value || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\u00b7\-_,.!?'"()\[\]{}<>\/\\:;&]+/g, "");
  }

  function addNameVariants(target, value, broadcaster) {
    var raw = normalizeMatchName(value);
    if (!raw) {
      return;
    }
    target[raw] = true;
    var prefixes = [];
    var nb = normalizeMatchName(broadcaster);
    if (nb) {
      prefixes.push(nb);
    }
    STATION_PREFIXES.forEach(function (known) {
      if (prefixes.indexOf(known) === -1) {
        prefixes.push(known);
      }
    });
    prefixes.forEach(function (prefix) {
      if (!prefix) {
        return;
      }
      if (raw.indexOf(prefix) === 0) {
        var rest = raw.slice(prefix.length);
        if (rest.length >= 2) {
          target[rest] = true;
        }
      }
      if (raw.length > prefix.length && raw.slice(raw.length - prefix.length) === prefix) {
        var head = raw.slice(0, raw.length - prefix.length);
        if (head.length >= 2) {
          target[head] = true;
        }
      }
    });
    return target;
  }

  // 짧은 지문(32자). 서버와 달리 암호화 없이 빠르게 만듭니다(같은지 다른지만 보면 됨).
  function notifyDigest(item, skipKeys) {
    var source = {};
    Object.keys(item).sort().forEach(function (key) {
      if (skipKeys.indexOf(key) !== -1 || item[key] === undefined) {
        return;
      }
      source[key] = item[key];
    });
    var text = notifyStableStringify(source);
    var h1 = 0x811c9dc5;
    var h2 = 0x1000193;
    for (var i = 0; i < text.length; i += 1) {
      var c = text.charCodeAt(i);
      h1 = (h1 ^ c) >>> 0;
      h1 = (h1 * 16777619) >>> 0;
      h2 = (h2 + c) >>> 0;
      h2 = (h2 * 2654435761) >>> 0;
    }
    return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
  }

  // 찜한 대상과 자료가 같은지(서버 favoriteMatchesEvent·favoriteMatchesGuide와 같은 규칙).
  function favoriteMatchesEventLocal(fav, event) {
    if (!fav || !event) {
      return false;
    }
    if (fav.eventIds.indexOf(event.id) !== -1) {
      return true;
    }
    var eventNames = {};
    addNameVariants(eventNames, event.artist, event.broadcaster || "");
    addNameVariants(eventNames, event.program, event.broadcaster || "");
    var name;
    if (fav.artistVariants && Object.keys(fav.artistVariants).length) {
      for (name in eventNames) {
        if (fav.artistVariants[name]) {
          return true;
        }
      }
    }
    if (fav.guideVariants && Object.keys(fav.guideVariants).length) {
      for (name in eventNames) {
        if (fav.guideVariants[name]) {
          return true;
        }
      }
      var titleNorm = normalizeMatchName(event.title);
      if (titleNorm) {
        Object.keys(fav.guideVariants).forEach(function (variant) {
          if (variant.length >= 2 && titleNorm.indexOf(variant) !== -1) {
            fav.__eventTitleHit = true;
          }
        });
        if (fav.__eventTitleHit) {
          fav.__eventTitleHit = false;
          return true;
        }
      }
    }
    return false;
  }

  function favoriteMatchesGuideLocal(fav, guide) {
    if (!fav || !guide) {
      return false;
    }
    if (fav.guideIds.indexOf(guide.id) !== -1) {
      return true;
    }
    if (fav.guideVariants && Object.keys(fav.guideVariants).length) {
      var guideNames = {};
      addNameVariants(guideNames, guide.broadcastName || "", guide.broadcaster || "");
      for (var name in guideNames) {
        if (fav.guideVariants[name]) {
          return true;
        }
      }
    }
    return false;
  }

  // 찜 목록에서 비교용 정보(찜한 id·출연자 이름 묶음·안내 이름 묶음)를 만듭니다.
  function buildFavoriteMatchInfo() {
    var eventIds = favoriteIds();
    var artistVariants = {};
    var meta = readFavoriteEventMeta();
    eventIds.forEach(function (id) {
      var ev = findSavedEventRecord(id);
      var artist = ev && typeof ev.artist === "string" ? ev.artist.trim() : "";
      if (!artist && meta[id]) {
        artist = meta[id];
      }
      if (artist) {
        addNameVariants(artistVariants, artist, "");
      }
    });
    var guideIds = favoriteGuideIds();
    var guideVariants = {};
    var guidePayloads = [];
    guideIds.forEach(function (id) {
      var guide = findGuideRecord(id);
      var name = guide ? guideFavoriteName(guide) : "";
      var broadcaster = guide ? String(guide.broadcasterLabel || guide.broadcaster || "") : "";
      if (name) {
        addNameVariants(guideVariants, name, broadcaster);
      }
      guidePayloads.push({ id: id, name: name, broadcaster: broadcaster });
    });
    return {
      eventIds: eventIds,
      artistVariants: artistVariants,
      guideIds: guideIds,
      guideVariants: guideVariants,
      guidePayloads: guidePayloads
    };
  }

  function readReminderBaseline() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(NOTIFY_BASELINE_KEY) : null;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return {
            events: parsed.events && typeof parsed.events === "object" ? parsed.events : {},
            guides: parsed.guides && typeof parsed.guides === "object" ? parsed.guides : {}
          };
        }
      }
    } catch (err) {
      // 저장된 기준이 없으면 처음 보는 것으로 봅니다.
    }
    return null;
  }

  function writeReminderBaseline(baseline) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(
          NOTIFY_BASELINE_KEY,
          JSON.stringify({ version: 1, events: baseline.events || {}, guides: baseline.guides || {} })
        );
      }
    } catch (err) {
      // 저장에 실패해도 나머지 화면은 그대로 동작합니다.
    }
  }

  // 순수 함수: 이전 기준(해시)과 지금 자료를 비교해 "실제로 내용이 바뀐 찜 대상"만 돌려줍니다.
  //  - 처음 보는 자료(기준 없음)는 알리지 않고 기준만 만듭니다.
  //  - 새로 찜한 대상도 처음 볼 때는 알리지 않습니다.
  //  - 확인 시각·포스터만 바뀐 경우는 알리지 않습니다.
  function guideCompareForReminders(prevBaseline, data, favorites) {
    var events = data && Array.isArray(data.events) ? data.events : [];
    var guides = data && Array.isArray(data.guides) ? data.guides : [];
    var fav = favorites && typeof favorites === "object" ? favorites : {
      eventIds: [], artistVariants: {}, guideIds: [], guideVariants: {}, guidePayloads: []
    };
    var prevEvents = prevBaseline && prevBaseline.events ? prevBaseline.events : {};
    var prevGuides = prevBaseline && prevBaseline.guides ? prevBaseline.guides : {};
    var isFirstRun = !prevBaseline;
    var nextEvents = {};
    var nextGuides = {};
    var changes = [];
    var seen = {};
    events.forEach(function (item) {
      if (!item || typeof item.id !== "string" || !item.id || seen["e:" + item.id]) {
        return;
      }
      seen["e:" + item.id] = true;
      var hash = notifyDigest(item, EVENT_NOTIFY_SKIP);
      nextEvents[item.id] = hash;
      if (isFirstRun) {
        return;
      }
      if (prevEvents[item.id] === hash) {
        return;
      }
      // 기준에 없던 자료(새로 생긴 것)도, 새로 찜한 대상도 처음엔 알리지 않습니다.
      // 다만, 기준이 이미 있고(첫 실행이 아님) 찜한 출연자·프로그램과 같은 새 자료면 새 공연으로 알립니다.
      var isNewEvent = !Object.prototype.hasOwnProperty.call(prevEvents, item.id);
      if (!favoriteMatchesEventLocal(fav, item)) {
        return;
      }
      changes.push({
        kind: "event",
        id: item.id,
        title: reminderEventTitle(item),
        isNew: isNewEvent
      });
    });
    guides.forEach(function (item) {
      if (!item || typeof item.id !== "string" || !item.id || seen["g:" + item.id]) {
        return;
      }
      seen["g:" + item.id] = true;
      var hash = notifyDigest(item, GUIDE_NOTIFY_SKIP);
      nextGuides[item.id] = hash;
      if (isFirstRun) {
        return;
      }
      if (prevGuides[item.id] === hash) {
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(prevGuides, item.id)) {
        return;
      }
      if (!favoriteMatchesGuideLocal(fav, item)) {
        return;
      }
      var name = item.broadcastName || item.broadcastProgram || item.id;
      var broadcaster = item.broadcaster || item.broadcasterLabel || "";
      changes.push({
        kind: "guide",
        id: item.id,
        title: broadcaster && String(name).indexOf(broadcaster) === -1 ? broadcaster + " " + name : name,
        isNew: !Object.prototype.hasOwnProperty.call(prevGuides, item.id)
      });
    });
    return { changes: changes, nextBaseline: { events: nextEvents, guides: nextGuides }, firstRun: isFirstRun };
  }

  // 지금 앱 자료로 비교해 "바뀐 것이 있으면" 알림을 만듭니다.
  //  - 보낸 뒤에만 기준을 올려, 같은 변경을 두 번 보내지 않습니다.
  //  - refreshReminderPlan 과 따로, 앱을 열거나 다시 볼 때 실행합니다.
  //  - 휴대폰 앱이 직접 비교·발송하는 경우(handlesNewInfo)에는 화면은 하지 않습니다(두 번 알림 방지).
  function checkReminderNewInfo() {
    if (!remindersAvailable()) {
      return { changes: [], sent: false };
    }
    var bridge = remindersBridge();
    if (bridge && typeof bridge.handlesNewInfo === "function") {
      try {
        if (bridge.handlesNewInfo()) {
          return { changes: [], sent: false };
        }
      } catch (err) {
        // 확인에 실패하면 화면 쪽 비교를 그대로 진행합니다.
      }
    }
    var settings = readReminderSettings();
    var events = Array.isArray(window.GUIDE_UPDATES && window.GUIDE_UPDATES.events)
      ? window.GUIDE_UPDATES.events
      : [];
    var guides = [];
    try {
      if (typeof broadcastGuides === "function") {
        broadcastGuides().forEach(function (g) {
          guides.push(g && g.body ? g.body : g);
        });
      }
      if (typeof discoveryGuides === "function") {
        discoveryGuides().forEach(function (g) {
          guides.push(g && g.body ? g.body : g);
        });
      }
    } catch (err) {
      guides = [];
    }
    var result = guideCompareForReminders(readReminderBaseline(), { events: events, guides: guides }, buildFavoriteMatchInfo());
    var changes = result.changes || [];
    if (result.firstRun) {
      // 첫 실행은 기준만 저장하고 아무 것도 보내지 않습니다.
      writeReminderBaseline(result.nextBaseline);
      return { changes: [], sent: false };
    }
    if (!settings.enabled || !settings.newInfo || !changes.length) {
      // 새 소식 알림을 꺼 두었어도 기준은 올려 둡니다(나중에 켜도 옛 변경이 몰리지 않게).
      writeReminderBaseline(result.nextBaseline);
      return { changes: changes, sent: false };
    }
    var plan = guideBuildReminderPlan(
      {
        events: [],
        guides: [],
        favoriteEventIds: favoriteIds(),
        favoriteGuideIds: favoriteGuideIds(),
        visitPlans: readVisitPlans(),
        newChanges: changes,
        t: tr
      },
      new Date()
    ).filter(function (item) {
      return item.kind === "new-info";
    });
    var bridge = remindersBridge();
    if (bridge && typeof bridge.showNow === "function" && plan.length) {
      try {
        bridge.showNow(plan);
      } catch (err) {
        // 앱 연결 실패는 기준을 올리지 않습니다(다음에 다시 시도).
        return { changes: changes, sent: false };
      }
    } else if (plan.length) {
      // 앱 연결이 없으면 보내지 않고 기준도 올리지 않습니다.
      return { changes: changes, sent: false };
    }
    writeReminderBaseline(result.nextBaseline);
    return { changes: changes, sent: plan.length > 0 };
  }

  // 화면에서 쓰는 알림 목록을 계산해 앱 연결에 넘깁니다.
  function refreshReminderPlan() {
    if (!remindersAvailable()) {
      return;
    }
    var settings = readReminderSettings();
    var plan = [];
    if (settings.enabled) {
      var events = [];
      favoriteIds().forEach(function (id) {
        var ev = findSavedEventRecord(id);
        if (ev) {
          events.push(ev);
        }
      });
      var guideBodies = [];
      favoriteGuideIds().forEach(function (id) {
        var g = findGuideRecord(id);
        if (g) {
          guideBodies.push(g.body || g);
        }
      });
      var eventReminderMap = readReminderEventMap();
      plan = guideBuildReminderPlan(
        {
          events: events,
          guides: guideBodies,
          favoriteEventIds: favoriteIds(),
          favoriteGuideIds: favoriteGuideIds(),
          visitPlans: readVisitPlans(),
          newChanges: [],
          t: tr,
          // 2026-12-19 A: 행사별 값이 있으면 그 값을, 없으면 전체 설정을 씁니다.
          // 100개 제한은 이 거르기를 거친 뒤에 적용됩니다(guideBuildReminderPlan 안 push).
          allowItem: function (item) {
            return isReminderItemAllowed(item, settings, eventReminderMap);
          }
        },
        new Date()
      );
    }
    reminderPlanCache = plan;
    // 앱에 목록을 넘깁니다(앱이 아니면 bridge 가 없어 아무 일도 하지 않습니다).
    var bridge = remindersBridge();
    if (bridge && typeof bridge.replaceAll === "function") {
      try {
        bridge.replaceAll(plan);
      } catch (err) {
        // 앱 연결 실패는 화면 표시에만 영향을 줍니다.
      }
    }
    // 앱이 직접 새 소식을 비교하려면 찜 정보(찜한 id·출연자 이름 묶음)와 알림 설정이 필요합니다.
    if (bridge && typeof bridge.setFavorites === "function") {
      try {
        var favInfo = buildFavoriteMatchInfo();
        var curSettings = readReminderSettings();
        bridge.setFavorites(JSON.stringify({
          eventIds: favInfo.eventIds || [],
          artistVariants: favInfo.artistVariants || {},
          guideIds: favInfo.guideIds || [],
          guideVariants: favInfo.guideVariants || {},
          settings: {
            enabled: curSettings.enabled === true,
            newInfo: curSettings.newInfo === true,
            openEve: curSettings.openEve === true,
            openSoon: curSettings.openSoon === true,
            showEve: curSettings.showEve === true,
            showDay: curSettings.showDay === true,
            // 앱 알림 문구(제목·내용·채널 이름)를 앱 언어에 맞추기 위해 지금 언어를 함께 넘깁니다.
            language: currentLanguageCode()
          }
        }));
      } catch (err) {
        // 찜 정보 전달 실패는 화면 동작에 영향을 주지 않습니다.
      }
    }
    if (state.view === "saved" && typeof renderSavedView === "function") {
      renderSavedView();
    }
  }

  // ---------- 2026-12-19 A: 별을 누르면 알림 시점 고르기(휴대폰 앱에서만) ----------
  var ALERT_PICKER_BACKDROP_ID = "alert-pick-backdrop";
  var alertPickerState = null;

  function reminderInstantParts(item) {
    var ms = item && item.atIso ? Date.parse(item.atIso) : (item && item.at ? Number(item.at) : NaN);
    if (!isFinite(ms)) {
      return { iso: "", minutes: 0, clock: "" };
    }
    var iso = typeof window.guideKstIsoFromInstant === "function" ? window.guideKstIsoFromInstant(ms) : "";
    var clock = typeof window.guideKstClockFromInstant === "function" ? window.guideKstClockFromInstant(ms) : "";
    if (!iso || !clock) {
      var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hour12: false
      }).formatToParts(new Date(ms));
      var map = {};
      parts.forEach(function (p) {
        map[p.type] = p.value;
      });
      iso = map.year + "-" + map.month + "-" + map.day;
      clock = (map.hour === "24" ? "00" : map.hour) + ":" + map.minute;
    }
    return { iso: iso, minutes: clockToMinutes(clock), clock: clock };
  }

  function formatPickerFriendlyTime(minutes, style) {
    var mm = Math.max(0, Math.min(23 * 60 + 59, Math.round(Number(minutes) || 0)));
    if (style === "clock") {
      return minutesToClock(mm);
    }
    var hour = Math.floor(mm / 60);
    var minute = mm % 60;
    var lang = currentLanguageCode();
    var h12 = hour % 12 === 0 ? 12 : hour % 12;
    if (lang === "en") {
      var ap = hour < 12 ? "AM" : "PM";
      return minute ? h12 + ":" + twoDigit(minute) + " " + ap : h12 + " " + ap;
    }
    if (lang === "ja") {
      var jaAp = style === "evening" ? "午後" : (hour < 12 ? "午前" : "午後");
      return jaAp + h12 + "時" + (minute ? minute + "分" : "");
    }
    if (lang === "zh") {
      var zhAp = style === "evening" ? "晚上" : (hour < 12 ? "上午" : "下午");
      return zhAp + h12 + "点" + (minute ? minute + "分" : "");
    }
    if (style === "evening") {
      if (hour >= 18) {
        return "저녁 " + (hour - 12) + "시" + (minute ? " " + minute + "분" : "");
      }
      if (hour < 12) {
        return "오전 " + hour + "시" + (minute ? " " + minute + "분" : "");
      }
      return "오후 " + (hour - 12) + "시" + (minute ? " " + minute + "분" : "");
    }
    if (style === "morning") {
      if (hour < 8) {
        return "아침 " + hour + "시" + (minute ? " " + minute + "분" : "");
      }
      return hour + "시" + (minute ? " " + minute + "분" : "");
    }
    return minutesToClock(mm);
  }

  function pickerPlanGroups(plan) {
    var out = { openEve: [], openSoon: [], showEve: [], showDay: [] };
    (Array.isArray(plan) ? plan : []).forEach(function (item) {
      if (!item) {
        return;
      }
      if (item.kind === "open-eve") {
        out.openEve.push(item);
      } else if (item.kind === "open-2h" || item.kind === "open-10m") {
        out.openSoon.push(item);
      } else if (item.kind === "show-eve") {
        out.showEve.push(item);
      } else if (item.kind === "show-day") {
        out.showDay.push(item);
      }
    });
    ["openEve", "openSoon", "showEve", "showDay"].forEach(function (key) {
      out[key].sort(function (a, b) {
        return Number(a.at || 0) - Number(b.at || 0);
      });
    });
    return out;
  }

  function buildPickerPlan(kind, id, record) {
    var input = {
      events: [],
      guides: [],
      favoriteEventIds: [],
      favoriteGuideIds: [],
      visitPlans: readVisitPlans(),
      newChanges: [],
      t: tr
    };
    if (kind === "guide") {
      input.guides = [record];
      input.favoriteGuideIds = [String(id)];
    } else {
      input.events = [record];
      input.favoriteEventIds = [reminderSettingKey("event", id)];
    }
    return guideBuildReminderPlan(input, new Date());
  }

  function eventOpenRows(event) {
    var rows = [];
    try {
      if (event && typeof window.guideScheduleCollectionItems === "function") {
        rows = window.guideScheduleCollectionItems(event) || [];
      }
    } catch (err) {
      rows = [];
    }
    return rows.filter(function (row) {
      return row && row.kind === "open" && isIsoDate(row.iso);
    });
  }

  // 2026-12-19 수정 1: 예매 상태가 이미 예매 가능·판매 중·매진·마감이거나 공연이 이미 시작했으면
  // '예매 시작 날짜 확인 못함' 칸을 보여 주지 않습니다.
  function eventBookingStateExplicit(event) {
    if (!event) {
      return false;
    }
    var texts = [];
    if (event.statusLabel) {
      texts.push(String(event.statusLabel));
    }
    (Array.isArray(event.schedule) ? event.schedule : []).forEach(function (row) {
      if (!row) {
        return;
      }
      var label = String(row.label || "");
      if (/예매|판매|티켓|접수|신청|상태/.test(label)) {
        texts.push(String(row.value || ""));
      }
    });
    var combined = texts.join(" ");
    if (
      /예매\s*가능|판매\s*중|판매중|매진|예매\s*마감|판매\s*마감|예매\s*종료|판매\s*종료|접수\s*중|접수\s*마감|신청\s*가능|신청\s*마감|모집\s*중|모집\s*마감/.test(
        combined
      )
    ) {
      return true;
    }
    if (typeof window.guideBookingStatusInfo === "function") {
      try {
        var info = window.guideBookingStatusInfo(event, new Date());
        if (
          info &&
          (info.kind === "open" ||
            info.kind === "closing_soon" ||
            info.kind === "closed" ||
            info.kind === "today")
        ) {
          return true;
        }
      } catch (err) {
        // 판정 실패는 아래 날짜 판정으로 이어 갑니다.
      }
    }
    return false;
  }

  function eventStartedForPicker(event, nowDate) {
    if (!event || !isIsoDate(event.startDate)) {
      return false;
    }
    var now = nowDate instanceof Date ? nowDate : new Date();
    var todayIso =
      typeof window.guideTodayKstIso === "function" ? window.guideTodayKstIso() : kstIsoFromDateLocal(now);
    if (event.startDate < todayIso) {
      return true;
    }
    if (event.startDate > todayIso) {
      return false;
    }
    // 오늘 공연: 확인된 가장 이른 공연 시각이 지났으면 이미 시작한 것으로 봅니다.
    var info = visitTimeOptions(event, todayIso);
    var times = info && Array.isArray(info.times) ? info.times.slice().sort() : [];
    if (!times.length) {
      return true;
    }
    var clock =
      typeof window.guideKstClockFromInstant === "function"
        ? window.guideKstClockFromInstant(now.getTime())
        : "";
    if (!/^\d{2}:\d{2}$/.test(clock)) {
      return true;
    }
    return clockToMinutes(times[0]) <= clockToMinutes(clock);
  }

  function pickerAvailability(st) {
    var plan = buildPickerPlan(st.kind, st.id, st.record);
    var items = pickerPlanGroups(plan);
    var avail = {
      items: items,
      noOpenDate: false,
      noOpenDateBlocked: false,
      hasOpenEve: items.openEve.length > 0,
      hasOpenSoon: items.openSoon.length > 0,
      hasShowEve: false,
      hasShowDay: false,
      hasChoice: false
    };
    if (st.kind === "guide") {
      avail.hasChoice = avail.hasOpenEve || avail.hasOpenSoon;
      return avail;
    }
    var event = st.record;
    var noOpenRows = eventOpenRows(event).length === 0;
    var blocked = eventBookingStateExplicit(event) || eventStartedForPicker(event, new Date());
    avail.noOpenDate = noOpenRows && !blocked;
    avail.noOpenDateBlocked = noOpenRows && blocked;
    // 여러 날 공연은 갈 날을 알 수 없어 공연 전날·당일 칸이 나오지 않습니다.
    avail.hasShowEve = items.showEve.length > 0;
    avail.hasShowDay = items.showDay.length > 0;
    avail.hasChoice = !!(
      avail.noOpenDate ||
      avail.hasOpenEve ||
      avail.hasOpenSoon ||
      avail.hasShowEve ||
      avail.hasShowDay
    );
    return avail;
  }

  function initialPickerDraft(kind, id) {
    var saved = readTargetReminderSetting(kind, id);
    var settings = readReminderSettings();
    if (saved) {
      return {
        openEve: saved.openEve,
        openSoon: saved.openSoon,
        showEve: saved.showEve,
        showDay: saved.showDay,
        newInfo: settings.newInfo === true
      };
    }
    if (settings.enabled) {
      return {
        openEve: settings.openEve === true,
        openSoon: settings.openSoon === true,
        showEve: settings.showEve === true,
        showDay: settings.showDay === true,
        newInfo: settings.newInfo === true
      };
    }
    return { openEve: true, openSoon: true, showEve: true, showDay: true, newInfo: true };
  }

  function pickerOpenEveText(item) {
    var p = reminderInstantParts(item);
    return tr("alertPickOpenEve", {
      value: formatReminderDay(p.iso) + " " + formatPickerFriendlyTime(p.minutes, "evening")
    });
  }

  function pickerOpenSoonText(items) {
    var list = (items || []).map(function (item) {
      return { kind: item.kind, part: reminderInstantParts(item) };
    });
    if (!list.length) {
      return "";
    }
    var has2h = list.some(function (x) {
      return x.kind === "open-2h";
    });
    var has10m = list.some(function (x) {
      return x.kind === "open-10m";
    });
    if (has2h && has10m) {
      var sameDay = list.every(function (x) {
        return x.part.iso === list[0].part.iso;
      });
      var value;
      if (sameDay) {
        value =
          formatReminderDay(list[0].part.iso) +
          " " +
          list
            .map(function (x) {
              return minutesToClock(x.part.minutes);
            })
            .join(", ");
      } else {
        value = list
          .map(function (x) {
            return formatReminderDay(x.part.iso) + " " + minutesToClock(x.part.minutes);
          })
          .join(", ");
      }
      return tr("alertPickOpenSoonBoth", { value: value });
    }
    var one = list[0];
    var key = one.kind === "open-2h" ? "alertPickOpen2h" : "alertPickOpen10m";
    return tr(key, {
      value: formatReminderDay(one.part.iso) + " " + minutesToClock(one.part.minutes)
    });
  }

  function pickerShowEveText(item) {
    var p = reminderInstantParts(item);
    return tr("alertPickShowEve", { value: formatPickerFriendlyTime(p.minutes, "evening") });
  }

  function pickerShowDayText(item) {
    var p = reminderInstantParts(item);
    return tr("alertPickShowDay", { value: formatPickerFriendlyTime(p.minutes, "morning") });
  }

  function buildAlertPickRow(key, checked, text, disabled, onChange) {
    var label = document.createElement("label");
    label.className = "alert-pick-row" + (disabled ? " is-disabled" : "");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.className = "alert-pick-check";
    input.id = "alert-pick-opt-" + key;
    input.checked = !!checked;
    if (disabled) {
      input.disabled = true;
    }
    input.addEventListener("change", function () {
      if (onChange) {
        onChange(input.checked);
      }
    });
    label.appendChild(input);
    label.appendChild(buildTextElement("span", "alert-pick-row-text", text));
    return label;
  }

  function applyAlertPickerViewport() {
    var sheet = document.getElementById("alert-pick-sheet");
    if (!sheet) {
      return;
    }
    var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    if (h > 0) {
      // 글씨 크기 설정은 body에 zoom을 적용합니다. 그 배율을 나눠 화면 밖으로 넘치지 않게 합니다.
      var zoom = 1;
      try {
        var z = parseFloat(getComputedStyle(document.body).zoom);
        if (isFinite(z) && z > 0) {
          zoom = z;
        }
      } catch (err) {
        zoom = 1;
      }
      sheet.style.maxHeight = Math.max(180, Math.round(Math.min((h / zoom) * 0.86, 720))) + "px";
    }
  }

  function renderAlertPicker(focusSelector) {
    var st = alertPickerState;
    if (!st) {
      return;
    }
    var oldBackdrop = document.getElementById(ALERT_PICKER_BACKDROP_ID);
    var oldScroll = 0;
    if (oldBackdrop) {
      var oldBody = oldBackdrop.querySelector(".alert-pick-body");
      oldScroll = oldBody ? oldBody.scrollTop : 0;
      oldBackdrop.parentNode.removeChild(oldBackdrop);
    }
    var avail = pickerAvailability(st);
    st.avail = avail;
    var items = avail.items;

    var backdrop = document.createElement("div");
    backdrop.className = "alert-pick-backdrop";
    backdrop.id = ALERT_PICKER_BACKDROP_ID;
    var sheet = document.createElement("div");
    sheet.className = "alert-pick-sheet";
    sheet.id = "alert-pick-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "alert-pick-title");
    sheet.tabIndex = -1;

    var head = document.createElement("div");
    head.className = "alert-pick-head";
    var titles = document.createElement("div");
    titles.className = "alert-pick-titles";
    var title = document.createElement("h2");
    title.className = "alert-pick-title";
    title.id = "alert-pick-title";
    title.textContent = tr("alertPickTitle");
    titles.appendChild(title);
    var nameText =
      st.kind === "guide"
        ? (typeof guideFavoriteFullName === "function" ? guideFavoriteFullName(st.record) : (st.record && st.record.id) || "")
        : reminderEventTitle(st.record);
    var nameEl = document.createElement("p");
    nameEl.className = "alert-pick-name";
    nameEl.textContent = nameText;
    titles.appendChild(nameEl);
    head.appendChild(titles);
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "alert-pick-close";
    closeBtn.setAttribute("aria-label", tr("alertPickClose"));
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", function () {
      closeAlertPicker();
    });
    head.appendChild(closeBtn);
    sheet.appendChild(head);

    var body = document.createElement("div");
    body.className = "alert-pick-body";

    // 예매·신청 시작 알림 칸
    if (st.kind === "guide" || !avail.noOpenDate) {
      if (avail.hasOpenEve) {
        body.appendChild(
          buildAlertPickRow("openEve", st.draft.openEve, pickerOpenEveText(items.openEve[0]), false, function (checked) {
            st.draft.openEve = checked;
          })
        );
      }
      if (avail.hasOpenSoon) {
        body.appendChild(
          buildAlertPickRow("openSoon", st.draft.openSoon, pickerOpenSoonText(items.openSoon), false, function (checked) {
            st.draft.openSoon = checked;
          })
        );
      }
    } else if (st.kind === "event") {
      // 예매 시작 날짜가 없는 행사: 체크 칸 하나(openEve·openSoon 함께 저장)
      var noDateChecked = !!(st.draft.openEve || st.draft.openSoon);
      body.appendChild(
        buildAlertPickRow("noOpenDate", noDateChecked, tr("alertPickNoOpenDate"), false, function (checked) {
          st.draft.openEve = checked;
          st.draft.openSoon = checked;
        })
      );
    }

    // 공연 전날·당일 알림 칸
    if (st.kind === "event") {
      if (avail.hasShowEve) {
        body.appendChild(
          buildAlertPickRow("showEve", st.draft.showEve, pickerShowEveText(items.showEve[0]), false, function (checked) {
            st.draft.showEve = checked;
          })
        );
      }
      if (avail.hasShowDay) {
        body.appendChild(
          buildAlertPickRow("showDay", st.draft.showDay, pickerShowDayText(items.showDay[0]), false, function (checked) {
            st.draft.showDay = checked;
          })
        );
      }
    }

    // 맨 아래 작은 전체 설정(newInfo)
    var newInfoLabel = document.createElement("label");
    newInfoLabel.className = "alert-pick-newinfo";
    var newInfoInput = document.createElement("input");
    newInfoInput.type = "checkbox";
    newInfoInput.className = "alert-pick-check";
    newInfoInput.id = "alert-pick-opt-newInfo";
    newInfoInput.checked = !!st.draft.newInfo;
    newInfoInput.addEventListener("change", function () {
      st.draft.newInfo = newInfoInput.checked;
    });
    newInfoLabel.appendChild(newInfoInput);
    newInfoLabel.appendChild(buildTextElement("span", "alert-pick-newinfo-text", tr("alertPickNewInfo")));
    body.appendChild(newInfoLabel);

    sheet.appendChild(body);

    var status = document.createElement("p");
    status.className = "alert-pick-status";
    status.id = "alert-pick-status";
    status.setAttribute("role", "alert");
    if (st.messageKey) {
      status.textContent = tr(st.messageKey);
    } else {
      status.hidden = true;
    }
    sheet.appendChild(status);

    var actions = document.createElement("div");
    actions.className = "alert-pick-actions";
    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "alert-pick-btn alert-pick-btn-primary";
    saveBtn.textContent = tr("alertPickSave");
    saveBtn.addEventListener("click", function () {
      saveAlertPicker(st, false);
    });
    var onlyBtn = document.createElement("button");
    onlyBtn.type = "button";
    onlyBtn.className = "alert-pick-btn alert-pick-btn-secondary";
    onlyBtn.textContent = tr("alertPickSaveOnly");
    onlyBtn.addEventListener("click", function () {
      saveAlertPicker(st, true);
    });
    actions.appendChild(saveBtn);
    actions.appendChild(onlyBtn);
    sheet.appendChild(actions);

    backdrop.appendChild(sheet);
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) {
        closeAlertPicker();
      }
    });
    document.body.appendChild(backdrop);
    applyAlertPickerViewport();
    var newBody = sheet.querySelector(".alert-pick-body");
    if (newBody && oldScroll) {
      newBody.scrollTop = oldScroll;
    }
    var focusEl = focusSelector
      ? sheet.querySelector(focusSelector)
      : sheet.querySelector(".alert-pick-row input:not([disabled])");
    if (!focusEl) {
      focusEl = closeBtn;
    }
    if (focusEl && typeof focusEl.focus === "function") {
      try {
        focusEl.focus({ preventScroll: true });
      } catch (err) {
        focusEl.focus();
      }
    }
  }

  function showAlertPickerMessage(st, key) {
    if (!st || alertPickerState !== st) {
      return;
    }
    st.messageKey = key;
    var status = document.getElementById("alert-pick-status");
    if (status) {
      status.hidden = false;
      status.textContent = tr(key);
    }
  }

  function closeAlertPicker(options) {
    var st = alertPickerState;
    if (!st) {
      return;
    }
    alertPickerState = null;
    var backdrop = document.getElementById(ALERT_PICKER_BACKDROP_ID);
    if (backdrop && backdrop.parentNode) {
      backdrop.parentNode.removeChild(backdrop);
    }
    document.removeEventListener("keydown", st.onKeydown, true);
    window.removeEventListener("popstate", st.onPopstate);
    if (st.onResize) {
      window.removeEventListener("resize", st.onResize);
    }
    if (st.fontObserver) {
      try {
        st.fontObserver.disconnect();
      } catch (err) {
        // 정리 실패는 무시합니다.
      }
    }
    var trigger = st.trigger;
    if (trigger && typeof trigger.focus === "function" && document.body.contains(trigger)) {
      try {
        trigger.focus({ preventScroll: true });
      } catch (err) {
        trigger.focus();
      }
    }
    if (!(options && options.fromPop) && st.pushedHistory && window.history && typeof window.history.back === "function") {
      try {
        window.history.back();
      } catch (err) {
        // 뒤로 가기 실패는 무시합니다.
      }
    }
  }

  function saveAlertPicker(st, onlyFavorite) {
    if (!st || alertPickerState !== st) {
      return;
    }
    var avail = st.avail || pickerAvailability(st);
    var values = { openEve: false, openSoon: false, showEve: false, showDay: false };
    if (!onlyFavorite) {
      if (st.kind === "guide") {
        values.openEve = avail.hasOpenEve && st.draft.openEve === true;
        values.openSoon = avail.hasOpenSoon && st.draft.openSoon === true;
      } else {
        if (avail.noOpenDate) {
          values.openEve = st.draft.openEve === true || st.draft.openSoon === true;
          values.openSoon = values.openEve;
        } else if (avail.noOpenDateBlocked) {
          // 보이지 않는 칸의 값은 참으로 저장하지 않습니다.
          values.openEve = false;
          values.openSoon = false;
        } else {
          values.openEve = avail.hasOpenEve && st.draft.openEve === true;
          values.openSoon = avail.hasOpenSoon && st.draft.openSoon === true;
        }
        values.showEve = avail.hasShowEve && st.draft.showEve === true;
        values.showDay = avail.hasShowDay && st.draft.showDay === true;
      }
    }
    var settings = readReminderSettings();
    function finishSave(enableMaster) {
      // 전체 설정과 행사별 알림이 한 번에 함께 저장되므로, 둘 다 실패해도 안내는 한 번만 띄웁니다.
      function applyPickerWrites() {
        if (enableMaster) {
          var nextSettings = readReminderSettings();
          // 전체 스위치를 켤 때도 전체 항목(openEve 등)은 그대로 둡니다(다른 찜 알림이 갑자기 켜지지 않게).
          nextSettings.enabled = true;
          nextSettings.newInfo = st.draft.newInfo === true;
          writeReminderSettings(nextSettings);
        } else if (settings.enabled) {
          var cur = readReminderSettings();
          cur.newInfo = st.draft.newInfo === true;
          writeReminderSettings(cur);
        }
        writeTargetReminderSetting(st.kind, st.id, values);
      }
      if (typeof runWithSingleSaveFailureNotice === "function") {
        runWithSingleSaveFailureNotice(applyPickerWrites);
      } else {
        applyPickerWrites();
      }
      if (typeof refreshReminderPlan === "function") {
        refreshReminderPlan();
      }
      if (typeof syncReminderEditSlots === "function") {
        syncReminderEditSlots();
      }
      closeAlertPicker();
    }
    if (!onlyFavorite && !settings.enabled) {
      requestReminderPermission(function (state) {
        if (state === "denied") {
          // 허락이 거부되면 켜지 않고, 기존 거부 안내를 창 안에 보여 줍니다(찜은 유지).
          var deniedSettings = readReminderSettings();
          deniedSettings.enabled = false;
          writeReminderSettings(deniedSettings);
          showAlertPickerMessage(st, "reminderPermissionDenied");
          return;
        }
        finishSave(true);
      });
      return;
    }
    finishSave(false);
  }

  function openAlertPicker(kind, record, trigger) {
    if (!remindersAvailable() || !record || !record.id) {
      return false;
    }
    var key = reminderSettingKey(kind, record.id);
    if (!key) {
      return false;
    }
    if (alertPickerState) {
      closeAlertPicker({ fromPop: true });
    }
    var st = {
      kind: kind,
      id: record.id,
      key: key,
      record: record,
      trigger: trigger || document.activeElement || null,
      draft: initialPickerDraft(kind, record.id),
      messageKey: "",
      pushedHistory: false
    };
    // 고를 행사별 칸이 하나도 없고 전체 새 소식 칸만 남으면 창을 띄우지 않고 찜만 합니다.
    var initialAvail = pickerAvailability(st);
    if (!initialAvail.hasChoice) {
      return false;
    }
    alertPickerState = st;
    st.onPopstate = function () {
      if (alertPickerState === st) {
        closeAlertPicker({ fromPop: true });
      }
    };
    st.onKeydown = function (ev) {
      if (!alertPickerState || alertPickerState !== st) {
        return;
      }
      if (ev.key === "Escape" || ev.key === "Esc") {
        if (typeof ev.preventDefault === "function") {
          ev.preventDefault();
        }
        closeAlertPicker();
        return;
      }
      if (ev.key === "Tab") {
        var sheet = document.getElementById("alert-pick-sheet");
        if (!sheet) {
          return;
        }
        var focusables = Array.prototype.filter.call(
          sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'),
          function (el) {
            var rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          }
        );
        if (!focusables.length) {
          return;
        }
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };
    try {
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState({ guideAlertPicker: true }, "");
        st.pushedHistory = true;
      }
    } catch (err) {
      st.pushedHistory = false;
    }
    st.onResize = function () {
      applyAlertPickerViewport();
    };
    window.addEventListener("popstate", st.onPopstate);
    window.addEventListener("resize", st.onResize);
    if (typeof MutationObserver === "function") {
      try {
        st.fontObserver = new MutationObserver(function () {
          applyAlertPickerViewport();
        });
        st.fontObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-font-size"]
        });
      } catch (err) {
        st.fontObserver = null;
      }
    }
    document.addEventListener("keydown", st.onKeydown, true);
    renderAlertPicker();
    return true;
  }

  function openAlertPickerForEvent(event, trigger) {
    if (!remindersAvailable()) {
      return false;
    }
    return openAlertPicker("event", event, trigger);
  }

  function openAlertPickerForGuide(guide, trigger) {
    if (!remindersAvailable()) {
      return false;
    }
    return openAlertPicker("guide", guide, trigger);
  }

  function reminderEditButtonText(kind, id) {
    var count = reminderCountForTarget(kind, id);
    return tr("alertPickEdit") + (count > 0 ? " · " + tr("alertPickCount", { value: count }) : "");
  }

  function buildReminderEditButton(kind, record) {
    if (!record || !record.id || !remindersAvailable()) {
      return null;
    }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "reminder-edit-btn";
    btn.setAttribute("data-reminder-edit-btn", kind);
    btn.setAttribute("data-reminder-id", String(record.id));
    var text = reminderEditButtonText(kind, record.id);
    btn.textContent = text;
    btn.setAttribute("aria-label", text);
    btn.addEventListener("click", function (ev) {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
      }
      if (ev && typeof ev.stopPropagation === "function") {
        ev.stopPropagation();
      }
      openAlertPicker(kind, record, btn);
    });
    return btn;
  }

  function reminderPickerHasChoice(kind, record) {
    if (!record || !record.id) {
      return false;
    }
    var st = { kind: kind, id: record.id, record: record };
    return !!pickerAvailability(st).hasChoice;
  }

  function fillReminderEditSlot(slot, kind, record) {
    if (!slot) {
      return;
    }
    slot.innerHTML = "";
    if (!record || !remindersAvailable()) {
      return;
    }
    var id = record.id;
    var fav = kind === "guide" ? (typeof isFavoriteGuide === "function" && isFavoriteGuide(id)) : (typeof isFavoriteEvent === "function" && isFavoriteEvent(id));
    if (!fav) {
      return;
    }
    if (!reminderPickerHasChoice(kind, record)) {
      return;
    }
    var btn = buildReminderEditButton(kind, record);
    if (btn) {
      slot.appendChild(btn);
    }
  }

  function buildReminderEditSlot(kind, record) {
    var slot = document.createElement("span");
    slot.className = "reminder-edit-slot";
    slot.setAttribute("data-reminder-edit-slot", kind);
    slot.setAttribute("data-reminder-edit-id", String(record && record.id ? record.id : ""));
    fillReminderEditSlot(slot, kind, record);
    return slot;
  }

  function syncReminderEditSlots() {
    var slots = document.querySelectorAll("[data-reminder-edit-slot]");
    Array.prototype.forEach.call(slots, function (slot) {
      var kind = slot.getAttribute("data-reminder-edit-slot");
      var id = slot.getAttribute("data-reminder-edit-id");
      var record = kind === "guide" ? (typeof findGuideRecord === "function" ? findGuideRecord(id) : null) : (typeof findSavedEventRecord === "function" ? findSavedEventRecord(id) : null);
      fillReminderEditSlot(slot, kind, record);
    });
  }

  // ---------- 6) 내 목록의 '알림' 구역(앱에서만 보임) ----------
  function buildReminderSection() {
    var section = document.createElement("section");
    section.className = "saved-group reminder-section";
    section.setAttribute("data-saved-group", "reminders");
    section.setAttribute("aria-labelledby", "saved-reminders-heading");

    var head = document.createElement("div");
    head.className = "saved-group-head";
    var heading = document.createElement("h3");
    heading.className = "saved-group-title";
    heading.id = "saved-reminders-heading";
    heading.tabIndex = -1;
    heading.textContent = tr("reminderSectionTitle");
    head.appendChild(heading);
    section.appendChild(head);
    section.appendChild(buildTextElement("p", "reminder-section-note", tr("reminderSectionNote")));

    var settings = readReminderSettings();

    section.appendChild(buildReminderToggle(tr("reminderMaster"), "enabled", settings, true));

    var kindsBox = document.createElement("div");
    kindsBox.className = "reminder-kinds";
    var kindRows = [
      ["newInfo", "reminderKindNewInfo"],
      ["openEve", "reminderKindOpenEve"],
      ["openSoon", "reminderKindOpenSoon"],
      ["showEve", "reminderKindShowEve"],
      ["showDay", "reminderKindShowDay"]
    ];
    kindRows.forEach(function (pair) {
      kindsBox.appendChild(buildReminderToggle(tr(pair[1]), pair[0], settings, false));
    });
    section.appendChild(kindsBox);

    var status = buildTextElement("p", "reminder-status", reminderNotice ? tr(reminderNotice) : "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    section.appendChild(status);

    // 정확한 알람을 쓸 수 없을 때: '알람 및 리마인더'를 켜도록 안내합니다.
    var exactPrompt = buildExactAlarmPrompt(settings);
    if (exactPrompt) {
      section.appendChild(exactPrompt);
    }

    section.appendChild(buildTextElement("p", "reminder-list-title", tr("reminderUpcoming")));
    var list = document.createElement("ul");
    list.className = "saved-items reminder-items";
    var upcoming = reminderPlanCache.slice(0, 10);
    if (!settings.enabled) {
      list.appendChild(buildTextElement("li", "saved-empty", tr("reminderAllOff")));
    } else if (!upcoming.length) {
      list.appendChild(buildTextElement("li", "saved-empty", tr("reminderEmpty")));
    } else {
      upcoming.forEach(function (item) {
        var li = document.createElement("li");
        li.className = "saved-item reminder-item";
        var main = document.createElement("div");
        main.className = "saved-item-main";
        main.appendChild(buildTextElement("p", "reminder-item-title", item.title));
        main.appendChild(buildTextElement("p", "saved-item-meta", item.body));
        main.appendChild(buildTextElement("p", "reminder-item-when", formatReminderWhenFromIso(item.atIso)));
        li.appendChild(main);
        list.appendChild(li);
      });
    }
    section.appendChild(list);
    return section;
  }

  function formatReminderWhenFromIso(isoUtc) {
    var d = new Date(isoUtc);
    if (isNaN(d.getTime())) {
      return "";
    }
    var iso = typeof window.guideKstIsoFromInstant === "function"
      ? window.guideKstIsoFromInstant(isoUtc)
      : "";
    if (!iso) {
      var parts2 = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hour12: false
      }).formatToParts(d);
      var map2 = {};
      parts2.forEach(function (p) {
        map2[p.type] = p.value;
      });
      iso = map2.year + "-" + map2.month + "-" + map2.day;
      return formatReminderDay(iso) + " " + map2.hour + ":" + map2.minute;
    }
    var clock = typeof window.guideKstClockFromInstant === "function"
      ? window.guideKstClockFromInstant(isoUtc)
      : "";
    return clock ? formatReminderWhen(iso, clockToMinutes(clock)) : formatReminderDay(iso);
  }

  // 정확한 알람을 쓸 수 없을 때, '알람 및 리마인더'를 켜도록 안내하는 상자.
  // 휴대폰 앱에서만 나타납니다(웹에서는 안내가 필요 없음).
  function buildExactAlarmPrompt(settings) {
    var bridge = remindersBridge();
    if (!bridge || typeof bridge.canScheduleExactAlarms !== "function") {
      return null;
    }
    var exactOk = true;
    try {
      exactOk = bridge.canScheduleExactAlarms() === true;
    } catch (err) {
      exactOk = true;
    }
    if (exactOk || settings.enabled !== true) {
      return null;
    }
    var box = document.createElement("div");
    box.className = "reminder-exact-prompt";
    box.appendChild(buildTextElement("p", "reminder-exact-text", tr("reminderExactAlarmNote")));
    var open = document.createElement("button");
    open.type = "button";
    open.className = "reminder-exact-open";
    open.textContent = tr("reminderExactAlarmOpen");
    open.addEventListener("click", function () {
      try {
        bridge.openExactAlarmSettings();
      } catch (err) {
        // 열 수 없으면 아무 것도 하지 않습니다.
      }
    });
    box.appendChild(open);
    return box;
  }

  function buildReminderToggle(labelText, key, settings, isMaster) {
    var wrap = document.createElement("label");
    wrap.className = "reminder-toggle" + (isMaster ? " reminder-toggle-master" : "");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.className = "reminder-check";
    input.checked = settings[key] === true;
    input.setAttribute("data-reminder-key", key);
    if (isMaster) {
      input.setAttribute("data-reminder-master", "true");
    }
    input.addEventListener("change", function () {
      var current = readReminderSettings();
      current[key] = input.checked;
      if (isMaster) {
        if (input.checked) {
          // 켜면 직전 선택을 되돌립니다(기억이 없으면 다섯 가지를 모두 켭니다).
          var restore = readReminderRestoreKinds();
          REMINDER_KINDS.forEach(function (k) {
            current[k] = restore[k] === true;
          });
          writeReminderSettings(current);
          saveReminderLastSelection(current);
        } else {
          // 끄면 나머지도 끄되, 직전 선택을 기억해 두었다가 다시 켜면 되돌립니다.
          saveReminderLastSelection(current);
          REMINDER_KINDS.forEach(function (k) {
            current[k] = false;
          });
          writeReminderSettings(current);
          reminderNotice = "";
          refreshReminderPlan();
          return;
        }
      } else {
        writeReminderSettings(current);
      }
      if (isMaster && input.checked) {
        requestReminderPermission(function (state) {
          if (state === "denied") {
            // 허락이 거부되면 전체 스위치를 다시 꺼짐으로 돌립니다.
            var after = readReminderSettings();
            after.enabled = false;
            REMINDER_KINDS.forEach(function (k) {
              after[k] = false;
            });
            writeReminderSettings(after);
            reminderNotice = "reminderPermissionDenied";
            refreshReminderPlan();
          } else {
            reminderNotice = "";
            refreshReminderPlan();
          }
        });
      } else {
        reminderNotice = "";
        refreshReminderPlan();
      }
    });
    wrap.appendChild(input);
    wrap.appendChild(buildTextElement("span", "reminder-toggle-label", labelText));
    return wrap;
  }

  // 전체 스위치를 다시 켤 때 되돌릴 직전 선택(이 기기에만 저장).
  var REMINDER_LAST_KEY = "guide-reminder-last-v1";

  function saveReminderLastSelection(settings) {
    try {
      if (!window.localStorage) {
        return;
      }
      var out = {};
      REMINDER_KINDS.forEach(function (k) {
        out[k] = settings[k] === true;
      });
      window.localStorage.setItem(REMINDER_LAST_KEY, JSON.stringify(out));
    } catch (err) {
      // 저장 실패는 무시합니다.
    }
  }

  // 전체 스위치를 켤 때 되돌릴 선택을 읽습니다. 없으면 다섯 가지를 모두 켭니다.
  function readReminderRestoreKinds() {
    var out = {};
    var any = false;
    try {
      var raw = window.localStorage ? window.localStorage.getItem(REMINDER_LAST_KEY) : null;
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          REMINDER_KINDS.forEach(function (k) {
            out[k] = parsed[k] === true;
            if (out[k]) {
              any = true;
            }
          });
        }
      }
    } catch (err) {
      any = false;
    }
    if (!any) {
      REMINDER_KINDS.forEach(function (k) {
        out[k] = true;
      });
    }
    return out;
  }

  function requestReminderPermission(done) {
    var bridge = remindersBridge();
    if (!bridge || typeof bridge.requestPermission !== "function") {
      if (done) {
        done("denied");
      }
      return;
    }
    try {
      var result = bridge.requestPermission();
      if (result && typeof result.then === "function") {
        result.then(function (state) {
          if (done) {
            done(state || "denied");
          }
        }, function () {
          if (done) {
            done("denied");
          }
        });
      } else if (done) {
        done(result || "granted");
      }
    } catch (err) {
      if (done) {
        done("denied");
      }
    }
  }

  // 달력 저장: 앱 연결(addCalendarEvent)이 있으면 그것을, 없으면 .ics 파일을 씁니다.
  function saveEventToCalendar(event, plan, statusEl, done) {
    var bridge = remindersBridge();
    if (bridge && typeof bridge.addCalendarEvent === "function") {
      // 2026-12-18 B-2(3): 저장을 눌렀을 때 달력 권한을 요청합니다. 허락하면 이어서 저장,
      // 거부하면 앱이 달력 앱 새 일정 화면을 엽니다("opened").
      requestCalendarPermission(function () {
        appSaveEventToCalendar(bridge, event, plan, statusEl, done);
      });
      return;
    }
    // 웹: 지금처럼 .ics 파일로 내려받습니다.
    var ok = downloadEventCalendar(event, statusEl);
    if (done) {
      done(ok ? "saved" : "failed");
    }
  }

  // 2026-12-18 B-2(3): 달력 읽기·쓰기 권한이 없으면 한 번 요청하고 결과 뒤에 이어 갑니다.
  // 앱이 없으면 아무 것도 하지 않고 곧바로 이어 갑니다(.ics 경로).
  function requestCalendarPermission(done) {
    var bridge = remindersBridge();
    if (!bridge || typeof bridge.requestCalendarPermission !== "function") {
      if (done) {
        done("granted");
      }
      return;
    }
    var already = false;
    try {
      already = typeof bridge.hasCalendarPermission === "function" && bridge.hasCalendarPermission() === true;
    } catch (err) {
      already = false;
    }
    if (already) {
      if (done) {
        done("granted");
      }
      return;
    }
    try {
      var result = bridge.requestCalendarPermission();
      if (result && typeof result.then === "function") {
        result.then(function (state) {
          if (done) {
            done(state || "denied");
          }
        }, function () {
          if (done) {
            done("denied");
          }
        });
      } else if (done) {
        done(result || "granted");
      }
    } catch (err) {
      if (done) {
        done("denied");
      }
    }
  }

  // 권한을 확인한 뒤 실제로 앱 달력에 넣는 부분(권한이 있으면 저장, 없으면 달력 앱을 엽니다).
  function appSaveEventToCalendar(bridge, event, plan, statusEl, done) {
    var entry = buildEventDayCalendarEntry(event, plan);
    if (!entry) {
      if (statusEl) {
        statusEl.textContent = tr("calendarNoDates");
      }
      if (done) {
        done("failed");
      }
      return;
    }
    var payload = calendarEntryPayload(entry);
    try {
      Promise.resolve(bridge.addCalendarEvent(payload)).then(
        function (result) {
          var state2 = result || "saved";
          applyCalendarResult(statusEl, state2);
          if (done) {
            done(state2);
          }
        },
        function () {
          if (statusEl) {
            statusEl.textContent = tr("calendarFailedApp");
          }
          if (done) {
            done("failed");
          }
        }
      );
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = tr("calendarFailedApp");
      }
      if (done) {
        done("failed");
      }
    }
  }

  // 달력 저장·열기·불가·알림 거부 결과를 화면 문구로 바꿉니다.
  // 2026-12-18 B-2(12): "no-reminder" 는 일정은 넣었지만 오전 9시 알림을 달력이 받지 않은 경우입니다.
  function applyCalendarResult(statusEl, state) {
    if (!statusEl) {
      return;
    }
    if (state === "saved") {
      statusEl.textContent = tr("calendarAddedApp");
    } else if (state === "opened") {
      statusEl.textContent = tr("calendarOpenedApp");
    } else if (state === "no-reminder") {
      statusEl.textContent = tr("calendarNoReminder");
    } else {
      statusEl.textContent = tr("calendarFailedApp");
    }
  }

  // 달력에 넘길 값(일정 하나). 단건·일괄 저장이 같은 값을 쓰도록 한 곳에 둡니다.
  function calendarEntryPayload(entry) {
    var minutesBefore = entry.alarmAfterOnly
      ? -Math.round(Number(entry.alarmAfterMinutes) || 9 * 60)
      : Math.round(Number(entry.alarmMinutes) || 0);
    var payload = {
      // 앱 달력 연결(CalendarBridge)이 행사를 구분하는 값입니다(제목·날짜가 같은 다른 공연과 섞이지 않게).
      eventId: entry.eventId !== undefined && entry.eventId !== null ? String(entry.eventId) : "",
      title: entry.summary,
      description: entry.description || "",
      location: entry.location || "",
      startMs: entry.time
        ? kstLocalMs(dayNumber(entry.date), clockToMinutes(entry.time), 0)
        : kstLocalMs(dayNumber(entry.date), 0, 0),
      endMs: entry.time
        ? kstLocalMs(dayNumber(entry.date), clockToMinutes(entry.time) + (entry.durationMinutes || 120), 0)
        : kstLocalMs(dayNumber(entry.date) + 1, 0, 0),
      allDay: !entry.time,
      reminderMinutesBefore: minutesBefore
    };
    if (entry.alarmAfterOnly) {
      // 종일 일정은 안드로이드 규칙상 UTC 자정에 놓이므로, 알림이 울릴 실제 시각(오전 9시)과
      // 날짜(한국 기준)를 함께 넘겨 앱이 시각 차이를 분으로 계산하게 합니다(시각대 어긋남 방지).
      payload.alarmAtMs = kstLocalMs(dayNumber(entry.date), 0, 0) + 9 * 60 * 60 * 1000;
      payload.allDayDateIso = entry.date;
    }
    return payload;
  }

  // 앱이 열릴 때·찜·가는 날·설정이 바뀔 때 목록을 다시 계산합니다.
  // 화면으로 돌아올 때(visibilitychange)도 다시 계산하되, 1분에 한 번만 합니다.
  function initReminders() {
    if (!remindersAvailable()) {
      return;
    }
    refreshReminderPlan();
    checkReminderNewInfo();
    if (typeof document !== "undefined" && !initReminders.bound) {
      initReminders.bound = true;
      initReminders.lastAt = 0;
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible") {
          return;
        }
        var nowMs = Date.now();
        if (nowMs - (initReminders.lastAt || 0) < 60000) {
          return;
        }
        initReminders.lastAt = nowMs;
        try {
          refreshReminderPlan();
          checkReminderNewInfo();
        } catch (err) {
          // 화면으로 돌아올 때의 갱신 실패는 화면 동작을 막지 않습니다.
        }
      });
    }
  }

  // 검증기·시험에서 순수 함수를 직접 부를 수 있게 공개합니다.
  window.guideCompareForReminders = guideCompareForReminders;
  window.guideBuildReminderPlan = guideBuildReminderPlan;
  window.guideReadGuideOpenDate = readGuideOpenDate;
  window.guideEventCalendarEntries = eventCalendarEntries;
  window.guideFavoriteCalendarEntries = favoriteCalendarEntries;
  window.guideBuildEventDayCalendarEntry = buildEventDayCalendarEntry;
  window.guideReminderPlanPure = guideBuildReminderPlan;
  // 2026-12-18 B-2(3,12): 시험과 일괄 저장이 같은 함수를 쓰도록 공개합니다.
  window.guideRequestCalendarPermission = requestCalendarPermission;
  window.guideCalendarEntryPayload = calendarEntryPayload;
  window.guideSaveEventToCalendar = saveEventToCalendar;
  // 2026-12-19 A: 찜할 때 알림 고르기 시험용 공개 함수
  window.guideOpenAlertPickerForEvent = openAlertPickerForEvent;
  window.guideOpenAlertPickerForGuide = openAlertPickerForGuide;
  window.guideReadReminderEventMap = readReminderEventMap;
  window.guideReadTargetReminderSetting = readTargetReminderSetting;
  window.guideReminderCountForTarget = reminderCountForTarget;
  window.guideCloseAlertPicker = closeAlertPicker;

  // ---- 찜·최근 본 공연·최근 검색어 ----
  var FAVORITE_EVENTS_KEY = "guide-favorite-events-v1";
  var RECENT_EVENTS_KEY = "guide-recent-events-v1";
  var RECENT_SEARCHES_KEY = "guide-recent-searches-v1";
  var RECENT_EVENTS_LIMIT = 20;
  var RECENT_SEARCHES_LIMIT = 10;
  var PERSONAL_SCHEDULES_KEY = "guide-personal-schedules-v1";
  var PERSONAL_SCHEDULES_LIMIT = 50;
  var FAVORITE_GUIDES_KEY = "guide-favorite-guides-v1";
  var FAVORITE_EVENT_META_KEY = "guide-favorite-event-meta-v1";
  // 저장소 접근이 막힌 환경에서도 현재 화면 동작은 유지하도록 메모리 대체 값을 둡니다.
  var savedMemory = { favorites: [], recentEvents: [], recentSearches: [], personalSchedules: [], favoriteGuides: [] };
  var favoriteIdsCache = null;
  var favoriteGuideIdsCache = null;
  var personalScheduleSeq = 0;

  // 2026-12-25: 사용자가 직접 저장한 값이 이 기기에 저장되지 못하면 화면 아래 안내로 알립니다.
  //  - 여러 저장이 한 동작에서 함께 실패해도 안내는 한 번만 보입니다.
  //  - 백업 가져오기는 실패를 스스로 알리므로 그동안은 이 안내를 끕니다.
  //  - 최근 본 공연·최근 검색어·조회 수·알림 비교 기준처럼 저절로 저장되는 값은 부르지 않습니다.
  var saveFailureNoticeSuppressCount = 0;
  var saveFailureNoticeBatchDepth = 0;
  var saveFailureNoticeBatchPending = false;

  function showSaveFailureToast() {
    if (typeof showDetailToast === "function" && typeof tr === "function") {
      showDetailToast(tr("saveFailedNotice"));
    }
  }

  function notifySaveFailure() {
    if (saveFailureNoticeSuppressCount > 0) {
      return;
    }
    if (saveFailureNoticeBatchDepth > 0) {
      saveFailureNoticeBatchPending = true;
      return;
    }
    showSaveFailureToast();
  }

  function beginSaveFailureSuppression() {
    saveFailureNoticeSuppressCount += 1;
  }

  function endSaveFailureSuppression() {
    if (saveFailureNoticeSuppressCount > 0) {
      saveFailureNoticeSuppressCount -= 1;
    }
  }

  function runWithSingleSaveFailureNotice(fn) {
    saveFailureNoticeBatchDepth += 1;
    try {
      return fn();
    } finally {
      saveFailureNoticeBatchDepth -= 1;
      if (saveFailureNoticeBatchDepth === 0 && saveFailureNoticeBatchPending) {
        saveFailureNoticeBatchPending = false;
        if (saveFailureNoticeSuppressCount === 0) {
          showSaveFailureToast();
        }
      }
    }
  }

  function readSavedStringList(key, memKey) {
    var list = [];
    try {
      var raw = window.localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) {
          if (typeof item === "string" && item.trim() !== "") {
            list.push(item.trim());
          }
        });
      }
      savedMemory[memKey] = list.slice();
      return list;
    } catch (err) {
      return (savedMemory[memKey] || []).slice();
    }
  }

  function writeSavedStringList(key, memKey, list) {
    var clean = (list || [])
      .filter(function (item) {
        return typeof item === "string" && item.trim() !== "";
      })
      .map(function (item) {
        return item.trim();
      });
    savedMemory[memKey] = clean.slice();
    try {
      window.localStorage.setItem(key, JSON.stringify(clean));
    } catch (err) {
      // 저장 실패는 현재 화면에 메모리 값으로 계속 반영합니다.
      // 사용자가 직접 저장한 찜(행사·안내)만 안내합니다. 최근 본 공연·최근 검색어는 여기서 알리지 않습니다.
      if (memKey === "favorites" || memKey === "favoriteGuides") {
        notifySaveFailure();
      }
    }
    return clean;
  }

  function canonicalSavedEventId(id) {
    if (!id) {
      return "";
    }
    var text = String(id);
    return typeof resolveEventAlias === "function" ? resolveEventAlias(text) : text;
  }

  function findSavedEventRecord(id) {
    var wanted = canonicalSavedEventId(id);
    if (!wanted) {
      return null;
    }
    var pool = typeof ALL_EVENTS_FULL !== "undefined" ? ALL_EVENTS_FULL : ALL_EVENTS;
    for (var i = 0; i < pool.length; i += 1) {
      if (pool[i] && pool[i].id === wanted) {
        return pool[i];
      }
    }
    return null;
  }

  // 표시 가능한(종료일이 지나지 않은 실제) 행사만 남기고 중복·별칭을 정리합니다.
  function savedVisibleEvents(ids) {
    var out = [];
    var seen = {};
    (ids || []).forEach(function (rawId) {
      var canon = canonicalSavedEventId(rawId);
      if (!canon || seen[canon]) {
        return;
      }
      var event = typeof findRoutableEvent === "function" ? findRoutableEvent(canon) : findSavedEventRecord(canon);
      if (!event) {
        return;
      }
      seen[canon] = true;
      out.push(event);
    });
    return out;
  }

  // ---- 찜(저장) 목록 ----
  function refreshFavoriteIds() {
    var stored = readSavedStringList(FAVORITE_EVENTS_KEY, "favorites");
    var out = [];
    var seen = {};
    stored.forEach(function (rawId) {
      var canon = canonicalSavedEventId(rawId);
      if (canon && !seen[canon]) {
        seen[canon] = true;
        out.push(canon);
      }
    });
    favoriteIdsCache = out;
    return out.slice();
  }

  function favoriteIds() {
    if (!favoriteIdsCache) {
      return refreshFavoriteIds();
    }
    return favoriteIdsCache.slice();
  }

  function notifyFavoriteSync() {
    if (typeof window === "undefined") {
      return;
    }
    var api = window.GuidePushFavorites;
    if (api && typeof api.sync === "function") {
      try {
        api.sync();
      } catch (err) {
        // 알림 서버 동기화 실패는 찜 저장을 막지 않습니다(다음 기회에 다시 동기화합니다).
      }
    }
  }

  function readFavoriteEventMeta() {
    var out = {};
    try {
      var raw = window.localStorage.getItem(FAVORITE_EVENT_META_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        Object.keys(parsed).forEach(function (id) {
          if (typeof parsed[id] === "string" && parsed[id].trim() !== "") {
            out[id] = parsed[id].trim().slice(0, 120);
          }
        });
      }
    } catch (err) {
      out = {};
    }
    return out;
  }

  function writeFavoriteEventMeta(map) {
    try {
      window.localStorage.setItem(FAVORITE_EVENT_META_KEY, JSON.stringify(map || {}));
    } catch (err) {
      // 저장 실패는 무시합니다.
    }
  }

  function pruneFavoriteEventMeta(ids) {
    var keep = {};
    (ids || []).forEach(function (id) {
      keep[String(id)] = true;
    });
    var map = readFavoriteEventMeta();
    var changed = false;
    Object.keys(map).forEach(function (id) {
      if (!keep[id]) {
        delete map[id];
        changed = true;
      }
    });
    if (changed) {
      writeFavoriteEventMeta(map);
    }
  }

  function saveFavoriteIds(list) {
    var clean = writeSavedStringList(FAVORITE_EVENTS_KEY, "favorites", list);
    favoriteIdsCache = clean.slice();
    pruneFavoriteEventMeta(clean);
    notifyFavoriteSync();
    return clean;
  }

  function isFavoriteEvent(id) {
    var canon = canonicalSavedEventId(id);
    if (!canon) {
      return false;
    }
    return favoriteIds().indexOf(canon) !== -1;
  }

  function favoriteButtonLabel(isFav) {
    return isFav ? tr("favoriteAdded") : tr("favoriteAdd");
  }

  // 2026-12-18 B-4: 카드의 찜은 오른쪽 위 작은 별 아이콘 버튼으로 둡니다.
  //  - 별 글리프(★/☆)만 보이고, 읽어 주는 이름은 aria-label(4개 언어)로 유지합니다.
  //  - 누르면 상세로 가지 않고 찜만 바뀌는 동작은 그대로입니다(별도 리스너).
  function favoriteIconText(isFav) {
    return isFav ? "★" : "☆";
  }

  function applyFavoriteButtonState(btn, id, isFavOverride) {
    if (!btn) {
      return;
    }
    var canon = canonicalSavedEventId(id);
    var fav = typeof isFavOverride === "boolean" ? isFavOverride : isFavoriteEvent(canon);
    var event = findSavedEventRecord(canon);
    var title = event ? displayTextWithKoreanDates(event.title) || "(제목 없음)" : "";
    btn.setAttribute("aria-pressed", fav ? "true" : "false");
    btn.classList.toggle("is-favorite", fav);
    if (btn.getAttribute("data-favorite-icon") === "true") {
      // 아이콘 전용: 별만 표시하고 이름은 aria-label 로 읽습니다.
      btn.textContent = favoriteIconText(fav);
      btn.setAttribute(
        "aria-label",
        tr(fav ? "favoriteIconRemove" : "favoriteIconAdd") + (title ? ": " + title : "")
      );
      btn.setAttribute("title", tr(fav ? "favoriteIconRemove" : "favoriteIconAdd"));
    } else {
      btn.textContent = favoriteButtonLabel(fav);
      btn.setAttribute("aria-label", tr(fav ? "favoriteRemoveLabel" : "favoriteAddLabel", { value: title || canon }));
    }
  }

  function buildFavoriteButton(event, extraClass, iconOnly) {
    if (!event || !event.id) {
      return null;
    }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "favorite-btn" + (iconOnly ? " favorite-btn-icon" : "") + (extraClass ? " " + extraClass : "");
    btn.setAttribute("data-favorite-id", event.id);
    if (iconOnly) {
      btn.setAttribute("data-favorite-icon", "true");
      btn.setAttribute("title", tr("favoriteIconAdd"));
    }
    applyFavoriteButtonState(btn, event.id);
    btn.addEventListener("click", function (ev) {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
      }
      if (ev && typeof ev.stopPropagation === "function") {
        ev.stopPropagation();
      }
      var nextFav = toggleFavoriteEvent(event.id);
      if (nextFav && typeof openAlertPickerForEvent === "function") {
        openAlertPickerForEvent(event, btn);
      }
    });
    return btn;
  }

  function updateFavoriteButtons(id) {
    var canon = canonicalSavedEventId(id);
    if (!canon) {
      return;
    }
    var fav = isFavoriteEvent(canon);
    var nodes = document.querySelectorAll(".favorite-btn[data-favorite-id]");
    Array.prototype.forEach.call(nodes, function (btn) {
      if (canonicalSavedEventId(btn.getAttribute("data-favorite-id")) === canon) {
        applyFavoriteButtonState(btn, canon, fav);
      }
    });
  }

  function updateAllFavoriteButtons() {
    refreshFavoriteIds();
    var nodes = document.querySelectorAll(".favorite-btn[data-favorite-id]");
    Array.prototype.forEach.call(nodes, function (btn) {
      applyFavoriteButtonState(btn, btn.getAttribute("data-favorite-id"));
    });
  }

  function toggleFavoriteEvent(id) {
    var canon = canonicalSavedEventId(id);
    if (!canon) {
      return false;
    }
    var list = favoriteIds();
    var index = list.indexOf(canon);
    var nextFav;
    if (index === -1) {
      list.unshift(canon);
      var favoriteEvent = findSavedEventRecord(canon);
      if (favoriteEvent && typeof favoriteEvent.artist === "string" && favoriteEvent.artist.trim()) {
        var meta = readFavoriteEventMeta();
        meta[canon] = favoriteEvent.artist.trim().slice(0, 120);
        writeFavoriteEventMeta(meta);
      }
      nextFav = true;
    } else {
      list.splice(index, 1);
      nextFav = false;
      if (typeof deleteTargetReminderSetting === "function") {
        deleteTargetReminderSetting("event", canon);
      }
    }
    saveFavoriteIds(list);
    updateFavoriteButtons(canon);
    if (typeof refreshReminderPlan === "function") {
      refreshReminderPlan();
    }
    if (typeof syncReminderEditSlots === "function") {
      syncReminderEditSlots();
    }
    return nextFav;
  }

  function removeFavoriteEvent(id) {
    var canon = canonicalSavedEventId(id);
    var list = favoriteIds().filter(function (item) {
      return item !== canon;
    });
    saveFavoriteIds(list);
    if (typeof deleteTargetReminderSetting === "function") {
      deleteTargetReminderSetting("event", canon);
    }
    updateFavoriteButtons(canon);
    if (typeof refreshReminderPlan === "function") {
      refreshReminderPlan();
    }
    if (typeof syncReminderEditSlots === "function") {
      syncReminderEditSlots();
    }
  }

  // ---- 찜한 방청 안내(방송·방청 공식 안내 카드) ----
  function allOfficialGuideRecords() {
    var out = [];
    if (typeof broadcastGuides === "function") {
      out = out.concat(broadcastGuides() || []);
    }
    if (typeof discoveryGuides === "function") {
      out = out.concat(discoveryGuides() || []);
    }
    return out;
  }

  function findGuideRecord(id) {
    var wanted = id ? String(id) : "";
    if (!wanted) {
      return null;
    }
    var guides = allOfficialGuideRecords();
    for (var i = 0; i < guides.length; i += 1) {
      if (guides[i] && String(guides[i].id) === wanted) {
        return guides[i];
      }
    }
    return null;
  }

  function guideFavoriteName(guide) {
    if (!guide) {
      return "";
    }
    return String(guide.broadcastName || guide.title || guide.broadcastProgram || "").trim();
  }

  function guideFavoriteFullName(guide) {
    var name = guideFavoriteName(guide);
    var station = String((guide && (guide.broadcasterLabel || guide.broadcaster)) || "").trim();
    if (station && name && name.indexOf(station) === -1) {
      return station + " " + name;
    }
    return name || station || (guide && guide.id ? String(guide.id) : "");
  }

  function refreshFavoriteGuideIds() {
    var stored = readSavedStringList(FAVORITE_GUIDES_KEY, "favoriteGuides");
    var out = [];
    var seen = {};
    stored.forEach(function (rawId) {
      var id = String(rawId || "").trim();
      if (id && !seen[id]) {
        seen[id] = true;
        out.push(id);
      }
    });
    favoriteGuideIdsCache = out;
    return out.slice();
  }

  function favoriteGuideIds() {
    if (!favoriteGuideIdsCache) {
      return refreshFavoriteGuideIds();
    }
    return favoriteGuideIdsCache.slice();
  }

  function saveFavoriteGuideIds(list) {
    var clean = writeSavedStringList(FAVORITE_GUIDES_KEY, "favoriteGuides", list);
    favoriteGuideIdsCache = clean.slice();
    notifyFavoriteSync();
    return clean;
  }

  function isFavoriteGuide(id) {
    var wanted = id ? String(id) : "";
    if (!wanted) {
      return false;
    }
    return favoriteGuideIds().indexOf(wanted) !== -1;
  }

  function applyGuideFavoriteButtonState(btn, guide, isFavOverride) {
    if (!btn) {
      return;
    }
    var id = guide && guide.id ? String(guide.id) : String(btn.getAttribute("data-guide-favorite-id") || "");
    var fav = typeof isFavOverride === "boolean" ? isFavOverride : isFavoriteGuide(id);
    var name = guide ? guideFavoriteFullName(guide) : id;
    btn.setAttribute("aria-pressed", fav ? "true" : "false");
    btn.classList.toggle("is-favorite", fav);
    btn.textContent = favoriteButtonLabel(fav);
    btn.setAttribute("aria-label", tr(fav ? "favoriteRemoveLabel" : "favoriteAddLabel", { value: name }));
  }

  function buildGuideFavoriteButton(guide, extraClass) {
    if (!guide || !guide.id) {
      return null;
    }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "favorite-btn guide-favorite-btn" + (extraClass ? " " + extraClass : "");
    btn.setAttribute("data-guide-favorite-id", String(guide.id));
    applyGuideFavoriteButtonState(btn, guide);
    btn.addEventListener("click", function (ev) {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
      }
      if (ev && typeof ev.stopPropagation === "function") {
        ev.stopPropagation();
      }
      var nextFav = toggleGuideFavorite(guide.id);
      if (nextFav && typeof openAlertPickerForGuide === "function") {
        openAlertPickerForGuide(guide, btn);
      }
    });
    return btn;
  }

  function updateGuideFavoriteButtons(id) {
    var wanted = id ? String(id) : "";
    if (!wanted) {
      return;
    }
    var fav = isFavoriteGuide(wanted);
    var nodes = document.querySelectorAll(".guide-favorite-btn[data-guide-favorite-id]");
    Array.prototype.forEach.call(nodes, function (btn) {
      if (String(btn.getAttribute("data-guide-favorite-id")) === wanted) {
        applyGuideFavoriteButtonState(btn, findGuideRecord(wanted), fav);
      }
    });
  }

  function updateAllGuideFavoriteButtons() {
    refreshFavoriteGuideIds();
    var nodes = document.querySelectorAll(".guide-favorite-btn[data-guide-favorite-id]");
    Array.prototype.forEach.call(nodes, function (btn) {
      applyGuideFavoriteButtonState(btn, findGuideRecord(btn.getAttribute("data-guide-favorite-id")));
    });
  }

  function toggleGuideFavorite(id) {
    var wanted = id ? String(id) : "";
    if (!wanted) {
      return false;
    }
    var list = favoriteGuideIds();
    var index = list.indexOf(wanted);
    var nextFav;
    if (index === -1) {
      list.unshift(wanted);
      nextFav = true;
    } else {
      list.splice(index, 1);
      nextFav = false;
      if (typeof deleteTargetReminderSetting === "function") {
        deleteTargetReminderSetting("guide", wanted);
      }
    }
    saveFavoriteGuideIds(list);
    updateGuideFavoriteButtons(wanted);
    if (typeof refreshReminderPlan === "function") {
      refreshReminderPlan();
    }
    if (typeof syncReminderEditSlots === "function") {
      syncReminderEditSlots();
    }
    if (state.view === "saved") {
      renderSavedView();
    }
    return nextFav;
  }

  function removeFavoriteGuide(id) {
    var wanted = id ? String(id) : "";
    if (!wanted) {
      return;
    }
    var list = favoriteGuideIds().filter(function (item) {
      return item !== wanted;
    });
    saveFavoriteGuideIds(list);
    if (typeof deleteTargetReminderSetting === "function") {
      deleteTargetReminderSetting("guide", wanted);
    }
    updateGuideFavoriteButtons(wanted);
    if (typeof refreshReminderPlan === "function") {
      refreshReminderPlan();
    }
    if (typeof syncReminderEditSlots === "function") {
      syncReminderEditSlots();
    }
  }

  // 알림 서버가 즐겨찾기한 행사·방청 프로그램을 매칭할 수 있도록 현재 찜 목록을 돌려줍니다.
  function buildFavoriteSyncPayload() {
    refreshFavoriteIds();
    var ids = favoriteIds();
    var meta = readFavoriteEventMeta();
    var metaChanged = false;
    var artists = [];
    var seenArtists = {};
    ids.forEach(function (id) {
      var ev = findSavedEventRecord(id);
      var artist = ev && typeof ev.artist === "string" ? ev.artist.trim() : "";
      if (artist) {
        if (meta[id] !== artist.slice(0, 120)) {
          meta[id] = artist.slice(0, 120);
          metaChanged = true;
        }
      } else if (meta[id]) {
        artist = meta[id];
      }
      if (artist && !seenArtists[artist]) {
        seenArtists[artist] = true;
        artists.push(artist);
      }
    });
    if (metaChanged) {
      writeFavoriteEventMeta(meta);
    }
    var gids = favoriteGuideIds();
    var guidesPayload = gids.map(function (id) {
      var guide = findGuideRecord(id);
      return {
        id: id,
        name: guide ? guideFavoriteName(guide).slice(0, 120) : "",
        program: guide && guide.broadcastProgram ? String(guide.broadcastProgram).slice(0, 120) : "",
        broadcaster: guide ? String(guide.broadcasterLabel || guide.broadcaster || "").slice(0, 80) : ""
      };
    });
    return {
      eventIds: ids.slice(0, 200),
      artists: artists.slice(0, 150),
      guideIds: gids.slice(0, 100),
      guides: guidesPayload.slice(0, 100)
    };
  }

  if (typeof window !== "undefined") {
    window.guideGetFavoriteSyncPayload = buildFavoriteSyncPayload;
  }

  // ---- 최근 본 공연 ----
  function refreshRecentEventIds() {
    var stored = readSavedStringList(RECENT_EVENTS_KEY, "recentEvents");
    var out = [];
    var seen = {};
    stored.forEach(function (rawId) {
      var canon = canonicalSavedEventId(rawId);
      if (canon && !seen[canon] && out.length < RECENT_EVENTS_LIMIT) {
        seen[canon] = true;
        out.push(canon);
      }
    });
    return out;
  }

  function recordRecentEvent(id) {
    var canon = canonicalSavedEventId(id);
    if (!canon) {
      return;
    }
    var list = refreshRecentEventIds().filter(function (item) {
      return item !== canon;
    });
    list.unshift(canon);
    if (list.length > RECENT_EVENTS_LIMIT) {
      list = list.slice(0, RECENT_EVENTS_LIMIT);
    }
    writeSavedStringList(RECENT_EVENTS_KEY, "recentEvents", list);
  }

  function removeRecentEvent(id) {
    var canon = canonicalSavedEventId(id);
    var list = refreshRecentEventIds().filter(function (item) {
      return item !== canon;
    });
    writeSavedStringList(RECENT_EVENTS_KEY, "recentEvents", list);
  }

  // ---- 최근 검색어 ----
  function refreshRecentSearches() {
    var stored = readSavedStringList(RECENT_SEARCHES_KEY, "recentSearches");
    var out = [];
    var seen = {};
    stored.forEach(function (term) {
      var lower = term.toLowerCase();
      if (!seen[lower] && out.length < RECENT_SEARCHES_LIMIT) {
        seen[lower] = true;
        out.push(term);
      }
    });
    return out;
  }

  function recordRecentSearch(value) {
    var term = String(value == null ? "" : value).trim();
    if (!term) {
      return;
    }
    var lower = term.toLowerCase();
    var list = refreshRecentSearches().filter(function (item) {
      return item.toLowerCase() !== lower;
    });
    list.unshift(term);
    if (list.length > RECENT_SEARCHES_LIMIT) {
      list = list.slice(0, RECENT_SEARCHES_LIMIT);
    }
    writeSavedStringList(RECENT_SEARCHES_KEY, "recentSearches", list);
  }

  function removeRecentSearchAt(index) {
    var list = refreshRecentSearches();
    var idx = Number(index);
    if (!isFinite(idx) || idx < 0 || idx >= list.length) {
      return;
    }
    list.splice(idx, 1);
    writeSavedStringList(RECENT_SEARCHES_KEY, "recentSearches", list);
  }

  function runRecentSearch(term) {
    var value = String(term == null ? "" : term).trim();
    if (!value) {
      return;
    }
    state.query = value;
    state.view = "browse";
    state.searchCross = true;
    state.genre = "all";
    state.minor = "all";
    state.browseStatus = "all";
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.quickFilter = "";
    state.refineQuery = "";
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    state.calendarMonth = "";
    resetCalendarDaySelections();
    state.selectedId = null;
    recordRecentSearch(value);
    if (searchInput) {
      searchInput.value = value;
    }
    if (majorSelect) {
      majorSelect.value = state.major;
    }
    pendingFocus = null;
    buildMajorButtons();
    syncUtilityButtons();
    applyView();
    renderTitlesAndAreas();
    renderAllResults();
    syncHashFromState(false);
    scrollScreenToTop();
    // 결과 화면에서 상단 검색 입력으로 초점을 옮깁니다.
    var focusTargets = [
      searchInput,
      browseView
    ];
    for (var i = 0; i < focusTargets.length; i += 1) {
      var target = focusTargets[i];
      if (!target || typeof target.focus !== "function") {
        continue;
      }
      var rect = typeof target.getBoundingClientRect === "function" ? target.getBoundingClientRect() : null;
      if (rect && (rect.width === 0 || rect.height === 0)) {
        continue;
      }
      try {
        target.focus({ preventScroll: true });
      } catch (err) {
        target.focus();
      }
      if (document.activeElement === target) {
        break;
      }
    }
  }

  // ---- 개인 일정(이 기기 저장) ----
  function readPersonalSchedules() {
    var out = [];
    try {
      var raw = window.localStorage.getItem(PERSONAL_SCHEDULES_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) {
          if (!item || typeof item !== "object") {
            return;
          }
          var date = String(item.date || "");
          var time = String(item.time || "");
          var title = String(item.title || "").trim();
          var id = String(item.id || "");
          if (!isIsoDate(date) || !title || !id) {
            return;
          }
          if (time && !/^\d{2}:\d{2}$/.test(time)) {
            time = "";
          }
          out.push({ id: id, date: date, time: time, title: title.slice(0, 80) });
        });
      }
      savedMemory.personalSchedules = out.slice();
      return out;
    } catch (err) {
      return (savedMemory.personalSchedules || []).slice();
    }
  }

  function writePersonalSchedules(list) {
    var clean = [];
    var seen = {};
    (list || []).forEach(function (item) {
      if (!item || !isIsoDate(item.date)) {
        return;
      }
      var title = String(item.title || "").trim();
      var id = String(item.id || "");
      if (!title || !id || seen[id]) {
        return;
      }
      seen[id] = true;
      var time = /^\d{2}:\d{2}$/.test(String(item.time || "")) ? String(item.time) : "";
      clean.push({ id: id, date: item.date, time: time, title: title.slice(0, 80) });
    });
    clean = clean.slice(0, PERSONAL_SCHEDULES_LIMIT);
    savedMemory.personalSchedules = clean.slice();
    try {
      window.localStorage.setItem(PERSONAL_SCHEDULES_KEY, JSON.stringify(clean));
    } catch (err) {
      // 저장 실패는 현재 화면에 메모리 값으로 계속 반영하고, 저장되지 못했음을 알립니다.
      notifySaveFailure();
    }
    return clean;
  }

  function sortedPersonalSchedules(list) {
    return (list || []).slice().sort(function (a, b) {
      if (a.date !== b.date) {
        return a.date < b.date ? -1 : 1;
      }
      var at = a.time || "";
      var bt = b.time || "";
      if (at !== bt) {
        return at < bt ? -1 : 1;
      }
      return 0;
    });
  }

  function addPersonalSchedule(date, time, title) {
    var iso = String(date || "").trim();
    var text = String(title || "").trim();
    if (!isIsoDate(iso) || !text) {
      return null;
    }
    var list = readPersonalSchedules();
    personalScheduleSeq += 1;
    var id =
      "ps-" +
      Date.now().toString(36) +
      "-" +
      personalScheduleSeq +
      "-" +
      Math.floor(Math.random() * 100000).toString(36);
    var item = {
      id: id,
      date: iso,
      time: /^\d{2}:\d{2}$/.test(String(time || "")) ? String(time) : "",
      title: text.slice(0, 80)
    };
    list.push(item);
    writePersonalSchedules(list);
    return item;
  }

  function removePersonalSchedule(id) {
    var list = readPersonalSchedules().filter(function (item) {
      return item.id !== id;
    });
    writePersonalSchedules(list);
  }

  // ---- 기기 달력 저장(.ics) ----
  function safeCalendarFilename(text) {
    var clean = String(text || "event")
      .replace(/[^A-Za-z0-9_.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
    return "encorebell-" + (clean || "event") + ".ics";
  }

  // 2026-12-18 A: eventCalendarEntries 는 14-reminders.js 로 옮겼습니다(공연 당일 하루만 넣는 규칙).

  function personalCalendarEntry(item) {
    var entry = {
      uid: "personal-" + item.id,
      date: item.date,
      time: item.time || "",
      summary: item.title,
      description: tr("calendarFileDesc")
    };
    if (item.time) {
      entry.alarmMinutes = 60;
    }
    return entry;
  }

  function downloadIcsText(ics, filename) {
    if (
      !ics ||
      typeof Blob === "undefined" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      return false;
    }
    try {
      var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (typeof URL.revokeObjectURL === "function") {
        window.setTimeout(function () {
          try {
            URL.revokeObjectURL(url);
          } catch (err) {
            // 정리 실패는 무시합니다.
          }
        }, 1000);
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  function downloadEventCalendar(event, statusEl) {
    var entries = eventCalendarEntries(event);
    var ics =
      entries.length > 0 && typeof window.guideBuildCalendarIcs === "function"
        ? window.guideBuildCalendarIcs(entries, new Date())
        : "";
    if (!ics) {
      if (statusEl) {
        statusEl.textContent = tr("calendarNoDates");
      }
      return false;
    }
    var ok = downloadIcsText(ics, safeCalendarFilename(event && event.id ? event.id : "event"));
    if (ok && statusEl) {
      statusEl.textContent = tr("calendarDownloaded");
    }
    return ok;
  }

  function buildCalendarButton(buttonText, ariaLabel, onClick, extraClass) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "calendar-btn" + (extraClass ? " " + extraClass : "");
    btn.textContent = buttonText || tr("calendarSave");
    btn.setAttribute("aria-label", ariaLabel || buttonText || tr("calendarSave"));
    btn.addEventListener("click", function (ev) {
      if (ev && typeof ev.preventDefault === "function") {
        ev.preventDefault();
      }
      if (ev && typeof ev.stopPropagation === "function") {
        ev.stopPropagation();
      }
      onClick(btn);
    });
    return btn;
  }

  // ---- 내 목록 화면 ----
  function savedEventMetaText(event) {
    if (!event) {
      return "";
    }
    var parts = [];
    var category = localizeTerm(cardCategoryKey(event));
    if (category) {
      parts.push(category);
    }
    var period = formatLocalizedDateRange(event);
    if (period && period !== tr("unknownDate")) {
      parts.push(period);
    }
    var place = localizePlaceText(event.placeText);
    if (place) {
      parts.push(place);
    }
    return parts.join(" · ");
  }

  function buildSavedGroupHead(groupKey, titleKey, count, hasItems) {
    var head = document.createElement("div");
    head.className = "saved-group-head";
    var heading = document.createElement("h3");
    heading.className = "saved-group-title";
    heading.id = "saved-" + groupKey + "-heading";
    heading.tabIndex = -1;
    heading.textContent = tr(titleKey);
    head.appendChild(heading);
    head.appendChild(buildTextElement("span", "saved-count", countText("savedCount", count)));
    if (hasItems) {
      var clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "saved-clear-btn";
      clearBtn.setAttribute("data-saved-action", "clear-" + groupKey);
      clearBtn.textContent = tr("savedClearAll");
      clearBtn.setAttribute("aria-label", tr("savedClearLabel", { value: tr(titleKey) }));
      clearBtn.addEventListener("click", function () {
        clearSavedGroup(groupKey);
        renderSavedView({ group: groupKey, heading: true });
      });
      head.appendChild(clearBtn);
    }
    return head;
  }

  function clearSavedGroup(groupKey) {
    if (groupKey === "favorites") {
      saveFavoriteIds([]);
      if (typeof pruneReminderEventSettings === "function") {
        pruneReminderEventSettings();
      }
      if (typeof refreshReminderPlan === "function") {
        refreshReminderPlan();
      }
      updateAllFavoriteButtons();
      if (typeof syncReminderEditSlots === "function") {
        syncReminderEditSlots();
      }
    } else if (groupKey === "favorite-guides") {
      saveFavoriteGuideIds([]);
      if (typeof pruneReminderEventSettings === "function") {
        pruneReminderEventSettings();
      }
      if (typeof refreshReminderPlan === "function") {
        refreshReminderPlan();
      }
      updateAllGuideFavoriteButtons();
      if (typeof syncReminderEditSlots === "function") {
        syncReminderEditSlots();
      }
    } else if (groupKey === "recent-events") {
      writeSavedStringList(RECENT_EVENTS_KEY, "recentEvents", []);
    } else if (groupKey === "searches") {
      writeSavedStringList(RECENT_SEARCHES_KEY, "recentSearches", []);
    } else if (groupKey === "schedule") {
      writePersonalSchedules([]);
    }
  }

  function buildSavedEventGroup(groupKey, titleKey, emptyKey, events, action) {
    var isFavorite = groupKey === "favorites";
    var section = document.createElement("section");
    section.className = "saved-group";
    section.setAttribute("data-saved-group", groupKey);
    section.setAttribute("aria-labelledby", "saved-" + groupKey + "-heading");
    section.appendChild(buildSavedGroupHead(groupKey, titleKey, events.length, events.length > 0));
    if (isFavorite && events.length > 0) {
      // 2026-12-17 P0: 찜한 공연 일정을 하나의 .ics 파일로 묶어 기기 달력에 저장합니다.
      var calendarAllBox = document.createElement("div");
      calendarAllBox.className = "saved-calendar-all";
      var calendarAllStatus = buildTextElement("p", "calendar-status saved-calendar-all-status", "");
      calendarAllStatus.setAttribute("role", "status");
      calendarAllStatus.setAttribute("aria-live", "polite");
      calendarAllBox.appendChild(
        buildCalendarButton(
          tr("calendarSaveAll"),
          tr("calendarSaveAllLabel", { value: events.length }),
          function () {
            downloadFavoriteCalendar(events, calendarAllStatus);
          },
          "saved-calendar-all-btn"
        )
      );
      calendarAllBox.appendChild(
        buildTextElement("p", "saved-calendar-all-note", tr("calendarSaveAllNote"))
      );
      calendarAllBox.appendChild(calendarAllStatus);
      section.appendChild(calendarAllBox);
    }
    if (events.length === 0) {
      section.appendChild(buildTextElement("p", "saved-empty", tr(emptyKey)));
      return section;
    }
    var ul = document.createElement("ul");
    ul.className = "saved-items";
    events.forEach(function (event) {
      var eventTitle = displayTextWithKoreanDates(event.title) || "(제목 없음)";
      var li = document.createElement("li");
      li.className = "saved-item";
      li.setAttribute("data-event-id", event.id);
      var main = document.createElement("div");
      main.className = "saved-item-main";
      var title = eventDetailLink(event, "saved-item-title");
      title.textContent = eventTitle;
      main.appendChild(title);
      var meta = savedEventMetaText(event);
      if (meta) {
        main.appendChild(buildTextElement("p", "saved-item-meta", meta));
      }
      li.appendChild(main);

      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "saved-remove-btn";
      removeBtn.setAttribute("data-saved-action", action);
      removeBtn.setAttribute("data-saved-id", event.id);
      fillRemoveIcon(removeBtn);
      removeBtn.setAttribute("aria-label", tr("savedRemoveLabel", { value: eventTitle }));
      removeBtn.addEventListener("click", function () {
        var sameButtons = section.querySelectorAll(".saved-remove-btn");
        var currentIndex = Array.prototype.indexOf.call(sameButtons, removeBtn);
        if (isFavorite) {
          removeFavoriteEvent(event.id);
        } else {
          removeRecentEvent(event.id);
        }
        renderSavedView({ group: groupKey, index: currentIndex });
      });
      // 2026-12-19 A: 앱에서만 찜한 행사의 알림을 다시 고릅니다.
      var reminderEditBtn =
        isFavorite && typeof buildReminderEditButton === "function"
          ? buildReminderEditButton("event", event)
          : null;
      if (reminderEditBtn) {
        var savedActions = document.createElement("div");
        savedActions.className = "saved-item-actions";
        savedActions.appendChild(reminderEditBtn);
        savedActions.appendChild(removeBtn);
        li.appendChild(savedActions);
      } else {
        li.appendChild(removeBtn);
      }
      ul.appendChild(li);
    });
    section.appendChild(ul);
    return section;
  }

  // 2026-12-23: 내 목록의 삭제 버튼은 카드 오른쪽 위 휴지통 아이콘으로 보입니다(이름은 aria-label로 읽힘).
  function fillRemoveIcon(button) {
    button.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"' +
      ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
    button.title = tr("savedRemove");
  }

  function buildSavedSearchGroup(terms) {
    var groupKey = "searches";
    var section = document.createElement("section");
    section.className = "saved-group";
    section.setAttribute("data-saved-group", groupKey);
    section.setAttribute("aria-labelledby", "saved-" + groupKey + "-heading");
    section.appendChild(buildSavedGroupHead(groupKey, "savedRecentSearches", terms.length, terms.length > 0));
    if (terms.length === 0) {
      section.appendChild(buildTextElement("p", "saved-empty", tr("savedEmptyRecentSearches")));
      return section;
    }
    var ul = document.createElement("ul");
    ul.className = "saved-items";
    terms.forEach(function (term, index) {
      var li = document.createElement("li");
      li.className = "saved-item saved-search-item";
      var runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "saved-search-term";
      runBtn.setAttribute("data-saved-action", "run-search");
      runBtn.setAttribute("data-saved-query", term);
      runBtn.textContent = term;
      runBtn.setAttribute("aria-label", tr("savedSearchRunLabel", { value: term }));
      runBtn.addEventListener("click", function () {
        runRecentSearch(term);
      });
      li.appendChild(runBtn);

      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "saved-remove-btn";
      removeBtn.setAttribute("data-saved-action", "remove-search");
      removeBtn.setAttribute("data-saved-index", String(index));
      fillRemoveIcon(removeBtn);
      removeBtn.setAttribute("aria-label", tr("savedRemoveLabel", { value: term }));
      removeBtn.addEventListener("click", function () {
        var sameButtons = section.querySelectorAll(".saved-remove-btn");
        var currentIndex = Array.prototype.indexOf.call(sameButtons, removeBtn);
        removeRecentSearchAt(index);
        renderSavedView({ group: groupKey, index: currentIndex });
      });
      li.appendChild(removeBtn);
      ul.appendChild(li);
    });
    section.appendChild(ul);
    return section;
  }

  function savedScheduleWhenText(item) {
    var dateText = formatLocalizedDate(item.date) || item.date;
    var timeText = item.time ? item.time : tr("scheduleTimeUnknown");
    return dateText + " " + timeText;
  }

  function buildSavedScheduleForm() {
    var form = document.createElement("form");
    form.className = "saved-schedule-form";
    form.noValidate = true;
    form.setAttribute("aria-label", tr("savedSchedule"));

    function addField(labelKey, inputType, inputClass) {
      var label = document.createElement("label");
      label.className = "saved-schedule-field saved-schedule-field-" + inputType;
      label.appendChild(buildTextElement("span", "saved-schedule-label", tr(labelKey)));
      var input = document.createElement("input");
      input.type = inputType;
      input.className = "saved-schedule-input " + inputClass;
      if (inputType === "text") {
        input.maxLength = 80;
        input.autocomplete = "off";
        input.placeholder = tr("scheduleTitlePlaceholder");
        input.required = true;
      } else if (inputType === "date") {
        input.required = true;
      }
      label.appendChild(input);
      return label;
    }

    form.appendChild(addField("scheduleDateLabel", "date", "saved-schedule-date"));
    form.appendChild(addField("scheduleTimeLabel", "time", "saved-schedule-time"));
    form.appendChild(addField("scheduleTitleLabel", "text", "saved-schedule-title"));
    var addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.className = "saved-schedule-add";
    addBtn.textContent = tr("scheduleAdd");
    form.appendChild(addBtn);
    var status = buildTextElement("p", "saved-schedule-status", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.tabIndex = -1;
    form.appendChild(status);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var dateInput = form.querySelector(".saved-schedule-date");
      var timeInput = form.querySelector(".saved-schedule-time");
      var titleInput = form.querySelector(".saved-schedule-title");
      var dateValue = dateInput ? String(dateInput.value || "").trim() : "";
      var timeValue = timeInput ? String(timeInput.value || "").trim() : "";
      var titleValue = titleInput ? String(titleInput.value || "").trim() : "";
      if (!isIsoDate(dateValue) || !titleValue) {
        status.textContent = tr("scheduleMissing");
        if (!isIsoDate(dateValue) && dateInput) {
          dateInput.focus();
        } else if (titleInput) {
          titleInput.focus();
        }
        return;
      }
      var added = addPersonalSchedule(dateValue, timeValue, titleValue);
      if (!added) {
        status.textContent = tr("scheduleMissing");
        return;
      }
      renderSavedView({ group: "schedule", statusKey: "scheduleAdded", focusStatus: true });
    });
    return form;
  }

  function buildSavedScheduleGroup(items) {
    var groupKey = "schedule";
    var section = document.createElement("section");
    section.className = "saved-group";
    section.setAttribute("data-saved-group", groupKey);
    section.setAttribute("aria-labelledby", "saved-" + groupKey + "-heading");
    section.appendChild(buildSavedGroupHead(groupKey, "savedSchedule", items.length, items.length > 0));
    section.appendChild(buildSavedScheduleForm());
    if (items.length === 0) {
      section.appendChild(buildTextElement("p", "saved-empty", tr("savedEmptySchedule")));
      return section;
    }
    var ul = document.createElement("ul");
    ul.className = "saved-items";
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "saved-item saved-schedule-item";
      li.setAttribute("data-schedule-id", item.id);
      var main = document.createElement("div");
      main.className = "saved-item-main";
      main.appendChild(buildTextElement("p", "saved-schedule-when", savedScheduleWhenText(item)));
      main.appendChild(buildTextElement("p", "saved-schedule-title", item.title));
      li.appendChild(main);

      var actions = document.createElement("div");
      actions.className = "saved-item-actions";
      actions.appendChild(
        buildCalendarButton(
          tr("calendarSave"),
          tr("calendarSaveLabel", { value: item.title }),
          function () {
            var ics =
              typeof window.guideBuildCalendarIcs === "function"
                ? window.guideBuildCalendarIcs([personalCalendarEntry(item)], new Date())
                : "";
            if (!ics) {
              return;
            }
            var ok = downloadIcsText(ics, safeCalendarFilename("schedule-" + item.date));
            var status = section.querySelector(".saved-schedule-status");
            if (ok && status) {
              status.textContent = tr("calendarDownloaded");
            }
          },
          "saved-calendar-btn"
        )
      );
      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "saved-remove-btn";
      removeBtn.setAttribute("data-saved-action", "remove-schedule");
      removeBtn.setAttribute("data-saved-id", item.id);
      fillRemoveIcon(removeBtn);
      removeBtn.setAttribute("aria-label", tr("savedRemoveLabel", { value: item.title }));
      removeBtn.addEventListener("click", function () {
        var sameButtons = section.querySelectorAll(".saved-remove-btn");
        var currentIndex = Array.prototype.indexOf.call(sameButtons, removeBtn);
        removePersonalSchedule(item.id);
        renderSavedView({ group: groupKey, index: currentIndex });
      });
      actions.appendChild(removeBtn);
      li.appendChild(actions);
      ul.appendChild(li);
    });
    section.appendChild(ul);
    return section;
  }

  function savedVisibleGuides(ids) {
    var out = [];
    var seen = {};
    (ids || []).forEach(function (id) {
      var key = id ? String(id) : "";
      if (!key || seen[key]) {
        return;
      }
      var guide = findGuideRecord(key);
      if (!guide) {
        return;
      }
      seen[key] = true;
      out.push(guide);
    });
    return out;
  }

  function savedGuideMetaText(guide) {
    var parts = [];
    var station = String((guide && (guide.broadcasterLabel || guide.broadcaster)) || "").trim();
    if (station) {
      parts.push(station);
    }
    parts.push(tr("savedGuideKind"));
    return parts.join(" · ");
  }

  function savedGuidePrimaryUrl(guide) {
    if (!guide) {
      return "";
    }
    if (typeof guideActionLinkModels === "function") {
      var models = guideActionLinkModels(guide);
      if (models.length > 0 && models[0].url) {
        return models[0].url;
      }
    }
    if (typeof guide.officialGuideUrl === "string" && guide.officialGuideUrl) {
      return typeof officialApplyUrl === "function" ? officialApplyUrl(guide.officialGuideUrl) : guide.officialGuideUrl;
    }
    if (typeof guide.programPageUrl === "string" && guide.programPageUrl) {
      return guide.programPageUrl;
    }
    if (typeof guide.programHomeUrl === "string" && guide.programHomeUrl) {
      return guide.programHomeUrl;
    }
    if (typeof guide.boardUrl === "string" && guide.boardUrl) {
      return guide.boardUrl;
    }
    return "";
  }

  function buildSavedGuideGroup(guides) {
    var groupKey = "favorite-guides";
    var section = document.createElement("section");
    section.className = "saved-group";
    section.setAttribute("data-saved-group", groupKey);
    section.setAttribute("aria-labelledby", "saved-" + groupKey + "-heading");
    section.appendChild(buildSavedGroupHead(groupKey, "savedFavoriteGuides", guides.length, guides.length > 0));
    if (guides.length === 0) {
      section.appendChild(buildTextElement("p", "saved-empty", tr("savedEmptyFavoriteGuides")));
      return section;
    }
    var ul = document.createElement("ul");
    ul.className = "saved-items";
    guides.forEach(function (guide) {
      var titleText = guideFavoriteFullName(guide) || String(guide.id || "");
      var li = document.createElement("li");
      li.className = "saved-item saved-guide-item";
      li.setAttribute("data-guide-id", String(guide.id));
      var main = document.createElement("div");
      main.className = "saved-item-main";
      main.appendChild(buildTextElement("p", "saved-item-title", titleText));
      main.appendChild(buildTextElement("p", "saved-item-meta", savedGuideMetaText(guide)));
      // 2026-12-19 B: 내 목록의 찜한 안내에는 묶지 않고 상태 표시만 붙입니다.
      if (typeof buildGuideRecruitBadge === "function") {
        var savedStatus = document.createElement("p");
        savedStatus.className = "saved-guide-status";
        savedStatus.appendChild(buildGuideRecruitBadge(guide));
        main.appendChild(savedStatus);
      }
      if (typeof buildReminderEditSlot === "function") {
        var guideEditSlot = buildReminderEditSlot("guide", guide);
        if (guideEditSlot.querySelector(".reminder-edit-btn")) {
          main.appendChild(guideEditSlot);
        }
      }
      var guideUrl = savedGuidePrimaryUrl(guide);
      if (guideUrl) {
        var guideLink = buildSafeExternalLink(tr("guideView"), guideUrl, "saved-guide-link");
        if (guideLink) {
          main.appendChild(guideLink);
        }
      }
      li.appendChild(main);

      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "saved-remove-btn";
      removeBtn.setAttribute("data-saved-action", "remove-guide-favorite");
      removeBtn.setAttribute("data-saved-id", String(guide.id));
      fillRemoveIcon(removeBtn);
      removeBtn.setAttribute("aria-label", tr("savedRemoveLabel", { value: titleText }));
      removeBtn.addEventListener("click", function () {
        var sameButtons = section.querySelectorAll(".saved-remove-btn");
        var currentIndex = Array.prototype.indexOf.call(sameButtons, removeBtn);
        removeFavoriteGuide(guide.id);
        renderSavedView({ group: groupKey, index: currentIndex });
      });
      li.appendChild(removeBtn);
      ul.appendChild(li);
    });
    section.appendChild(ul);
    return section;
  }

  function restoreSavedFocus(focusAfter) {
    if (!focusAfter || !savedContent) {
      return;
    }
    var groupKey = focusAfter.group;
    var group = savedContent.querySelector('[data-saved-group="' + groupKey + '"]');
    if (!group) {
      return;
    }
    if (focusAfter.focusStatus) {
      var statusEl = group.querySelector(".saved-schedule-status");
      if (statusEl) {
        if (focusAfter.statusKey) {
          statusEl.textContent = tr(focusAfter.statusKey);
        }
        statusEl.focus();
        return;
      }
    }
    if (!focusAfter.heading) {
      var removeButtons = group.querySelectorAll(".saved-remove-btn");
      if (removeButtons.length > 0) {
        var idx = Number(focusAfter.index);
        if (!isFinite(idx) || idx < 0) {
          idx = 0;
        }
        if (idx >= removeButtons.length) {
          idx = removeButtons.length - 1;
        }
        removeButtons[idx].focus();
        return;
      }
    }
    var heading = group.querySelector(".saved-group-title");
    if (heading && typeof heading.focus === "function") {
      heading.focus();
    }
  }

  function renderSavedView(focusAfter) {
    if (!savedView || !savedContent) {
      return;
    }
    refreshFavoriteIds();
    refreshFavoriteGuideIds();
    var favoriteEvents = savedVisibleEvents(favoriteIds());
    var favoriteGuides = savedVisibleGuides(favoriteGuideIds());
    var recentEvents = savedVisibleEvents(refreshRecentEventIds());
    var recentSearches = refreshRecentSearches();
    var personalSchedules = sortedPersonalSchedules(readPersonalSchedules());

    savedContent.innerHTML = "";
    // 2026-12-17 P0: 내 공연 플래너 요약(다가오는 개인 일정·찜한 공연의 오픈/마감·최근 본 5개)과 화면 설정.
    var planner = buildPlannerSection(favoriteEvents, recentEvents, personalSchedules);
    if (planner) {
      savedContent.appendChild(planner);
    }
    savedContent.appendChild(buildSavedSettingsSection());
    // 2026-12-18 E-1: 관심 설정(관심 분류·지역, 이 기기 저장).
    savedContent.appendChild(buildInterestSettingsSection());
    savedContent.appendChild(
      buildSavedEventGroup("favorites", "savedFavorites", "savedEmptyFavorites", favoriteEvents, "remove-favorite")
    );
    savedContent.appendChild(buildSavedGuideGroup(favoriteGuides));
    // 2026-12-18 E-2: 다녀온 공연 기록(최근 날짜 순).
    savedContent.appendChild(buildVisitedGroup());
    savedContent.appendChild(
      buildSavedEventGroup("recent-events", "savedRecentEvents", "savedEmptyRecentEvents", recentEvents, "remove-recent")
    );
    savedContent.appendChild(buildSavedSearchGroup(recentSearches));
    savedContent.appendChild(buildSavedScheduleGroup(personalSchedules));
    // 2026-12-18 A: 알림 구역은 휴대폰 앱에서만 보입니다(window.EncoreBellReminders).
    if (typeof remindersAvailable === "function" && remindersAvailable()) {
      savedContent.appendChild(buildReminderSection());
    }
    // 2026-12-24: 내 목록 맨 아래에 찜·기록 옮기기(내보내기·가져오기) 구역을 둡니다.
    if (typeof buildBackupSection === "function") {
      savedContent.appendChild(buildBackupSection());
    }
    if (focusAfter) {
      restoreSavedFocus(focusAfter);
    }
  }

  // 다른 탭에서 찜·최근 기록을 바꾸면 이 탭의 표시·목록도 맞춥니다.
  if (typeof window.addEventListener === "function") {
    window.addEventListener("storage", function (ev) {
      var key = ev && ev.key ? ev.key : "";
      if (key === FAVORITE_EVENTS_KEY) {
        favoriteIdsCache = null;
        updateAllFavoriteButtons();
        if (state.view === "saved") {
          renderSavedView();
        }
      } else if (key === FAVORITE_GUIDES_KEY) {
        favoriteGuideIdsCache = null;
        updateAllGuideFavoriteButtons();
        if (state.view === "saved") {
          renderSavedView();
        }
      } else if (key === RECENT_EVENTS_KEY || key === RECENT_SEARCHES_KEY || key === PERSONAL_SCHEDULES_KEY) {
        if (state.view === "saved") {
          renderSavedView();
        }
      } else if (key === VISIT_PLANS_KEY || key === REMINDER_SETTINGS_KEY || key === REMINDER_EVENT_KEY) {
        visitPlansMemory = null;
        if (typeof refreshReminderPlan === "function") {
          refreshReminderPlan();
        }
        if (typeof syncReminderEditSlots === "function") {
          syncReminderEditSlots();
        }
      }
    });
  }

  // 14-stage.js — 상단 메뉴 아이템 · 선택 · 배너 사진(2026-12-14)
  // 외부 함수(tr, genreOptionsForMajor, displayAxisLabelForMajor, applyPrimaryTab, setGenre,
  // scheduleFilterChanged, bannerStageForState, REGION_BASE_KEYS, FANSIGN_GENRE_KEY)는 기존 구현을 그대로 씁니다.

  // 2026-12-19 추가 지시 1: 펼침 목록 맨 위의 '○○ 전체' 항목만 없앱니다.
  //  - 하위 분류(장르)가 있는 대분류는 하위 분류만 보여 줍니다.
  //  - 하위 분류가 없는 대분류는 기존의 날짜 바로가기(오늘/이번 주말/이번 달)를 그대로 둡니다.
  //  - 홈은 기존의 대분류 바로가기 목록을 그대로 둡니다.
  //  - 정말 보여 줄 항목이 하나도 없을 때만 빈 상자가 뜨지 않게 열지 않습니다.
  var STAGE_MENU_TOP = ["콘서트", "팬미팅", "음악방송", "기타 행사·방송"];
  var STAGE_DATE_ITEMS = [
    { labelKey: "allDates", value: "all" },
    { labelKey: "weekend", value: "weekend" },
    { labelKey: "month", value: "month" }
  ];

  function stageMenuItems(key) {
    if (key === "home") {
      return STAGE_MENU_TOP.map(function (major) {
        return { label: genreLabel(major), kind: "major", value: major };
      });
    }
    if (key === "공연장") {
      var items = [{ label: regionLabel("all"), kind: "region", value: "all" }];
      regionFilterKeys().filter(function (key) { return REGION_BASE_KEYS.indexOf(key) !== -1; }).forEach(function (regionKey) {
        items.push({ label: regionLabel(regionKey), kind: "region", value: regionKey });
      });
      return items;
    }
    var genres = typeof genreOptionsForMajor === "function" ? genreOptionsForMajor(key) : null;
    if (genres && genres.length) {
      var list = Array.prototype.slice.call(genres);
      if (key === "팬미팅" && list.length) {
        list.splice(list.length - 1, 0, FANSIGN_GENRE_KEY);
      }
      return list.map(function (value) {
        return { label: displayAxisLabelForMajor(key, value), kind: "genre", value: value };
      });
    }
    return STAGE_DATE_ITEMS.map(function (entry) {
      return { label: tr(entry.labelKey), kind: "date", value: entry.value };
    });
  }

  function selectStageItem(key, item) {
    if (!item) {
      return;
    }
    var kind = item.kind;
    if (kind === "date" || kind === "region") {
      if (kind === "date") {
        state.scheduleDate = item.value;
      } else {
        state.scheduleRegion = item.value;
      }
      state.calendarMonth = "";
      // 펼침 목록에서 고른 기간·지역은 방금 정한 조건이므로 초기화가 덮어쓰지 않게 합니다.
      applyPrimaryTab(key, true);
      if (typeof scheduleFilterChanged === "function") {
        scheduleFilterChanged();
      }
      return;
    }
    if (kind === "major") {
      applyPrimaryTab(item.value);
      return;
    }
    if (kind === "genre") {
      // 하위 분류를 고르기 전에 조건을 모두 풀고, 이어서 고른 하위 분류만 적용합니다.
      applyPrimaryTab(key);
      if (typeof setGenre === "function") {
        setGenre(item.value);
      }
    }
  }

  // 배너 사진: 꾸밈용 picture.stage-photo. 화면 낭독기에서는 감춥니다(alt="").
  // 2026-12-18 A-6: 첫 화면 큰 그림은 먼저 읽도록 fetchpriority="high"를 줍니다.
  function buildStagePhoto(id) {
    var picture = document.createElement("picture");
    picture.className = "stage-photo";
    picture.setAttribute("aria-hidden", "true");

    var mobile = document.createElement("source");
    mobile.setAttribute("media", "(max-width: 640px)");
    mobile.setAttribute("srcset", "assets/stage/mobile/" + id + ".webp");
    mobile.setAttribute("type", "image/webp");
    picture.appendChild(mobile);

    var img = document.createElement("img");
    picture.appendChild(img);
    img.setAttribute("src", "assets/stage/pc/" + id + ".webp");
    img.setAttribute("alt", "");
    img.setAttribute("width", "2380");
    img.setAttribute("height", "520");
    img.setAttribute("decoding", "async");
    img.setAttribute("fetchpriority", "high");
    img.setAttribute("draggable", "false");
    return picture;
  }

  function refreshStageImage() {
    var html = document.documentElement;
    if (html.getAttribute("data-hide-banner-images") === "true") {
      return;
    }
    if (state.view !== "home" && state.view !== "browse") {
      return;
    }
    var host = document.querySelector(
      state.view === "home" ? ".home-banner" : ".hero.hero-compact"
    );
    if (!host) {
      return;
    }
    var id = bannerStageForState();
    if (!id) {
      return;
    }
    var current = host.querySelector(":scope > picture.stage-photo");
    if (current && current.getAttribute("data-stage-id") === id) {
      return;
    }
    var next = buildStagePhoto(id);
    next.setAttribute("data-stage-id", id);
    if (current) {
      host.replaceChild(next, current);
    } else {
      host.insertBefore(next, host.firstChild);
    }
  }

  // 14-stage.js — 상단 메뉴 호버 드롭다운(2026-12-14)
  // initPrimaryMenus() 뒤에 실행합니다. 기존 탭 클릭 동작(applyPrimaryTab)은 그대로 둡니다.

  var STAGE_FLY_LEAVE_MS = 190;
  var STAGE_FLY_BRIDGE_PX = 6;

  function stageFlyElement() {
    var fly = document.getElementById("stage-fly");
    if (!fly) {
      fly = document.createElement("div");
      fly.id = "stage-fly";
      fly.className = "stage-fly";
      fly.setAttribute("role", "menu");
      fly.hidden = true;
      document.body.appendChild(fly);
    }
    if (fly.parentNode !== document.body) {
      document.body.appendChild(fly);
    }
    return fly;
  }

  function styleFlyPanel(fly) {
    var css = fly.firstElementChild;
    if (!css) {
      css = document.createElement("div");
      css.className = "stage-fly-css";
      fly.appendChild(css);
    }
    return css;
  }

  function initStageMenu() {
    var nav = primaryNav || document.getElementById("primary-nav");
    if (!nav) {
      return;
    }
    var triggers = Array.prototype.slice.call(nav.querySelectorAll(".primary-link[data-nav]"));
    if (!triggers.length) {
      return;
    }

    var fly = stageFlyElement();
    var panel = styleFlyPanel(fly);
    var openTrigger = null;
    var leaveTimer = 0;
    var activeLeaf = null;
    function triggerKey(trigger) {
      return trigger ? trigger.getAttribute("data-nav") : "";
    }

    function clearLeave() {
      if (leaveTimer) {
        window.clearTimeout(leaveTimer);
        leaveTimer = 0;
      }
    }

    function scheduleClose() {
      clearLeave();
      leaveTimer = window.setTimeout(function () {
        leaveTimer = 0;
        closeFly();
      }, STAGE_FLY_LEAVE_MS);
    }

    function setExpanded(trigger, on) {
      if (!trigger) {
        return;
      }
      if (on) {
        trigger.setAttribute("aria-expanded", "true");
        trigger.setAttribute("aria-controls", "stage-fly");
      } else {
        trigger.setAttribute("aria-expanded", "false");
        trigger.removeAttribute("aria-controls");
      }
    }

    function closeFly(returnFocus) {
      clearLeave();
      if (openTrigger) {
        setExpanded(openTrigger, false);
      }
      if (!fly.hidden) {
        fly.hidden = true;
        fly.style.top = "";
        fly.style.left = "";
        fly.style.width = "";
      }
      panel.innerHTML = "";
      activeLeaf = null;
      if (returnFocus && openTrigger) {
        try {
          openTrigger.focus({ preventScroll: true });
        } catch (err) {
          openTrigger.focus();
        }
      }
      openTrigger = null;
    }

    function positionFly() {
      if (fly.hidden || !openTrigger) {
        return;
      }
      var rect = openTrigger.getBoundingClientRect();
      var vw = document.documentElement.clientWidth || window.innerWidth || 0;
      var below = window.innerHeight - rect.bottom - 16;
      var above = rect.top - 16;
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
        closeFly(false);
        return;
      }
      var up = below < Math.min(240, panel.scrollHeight) && above > below;
      panel.style.maxHeight = Math.min(480, up ? above : below) + "px";
      fly.classList.toggle("opens-up", up);
      fly.style.left = "0px";
      fly.style.top = "0px";
      fly.style.width = "auto";
      var panelWidth = fly.offsetWidth || 0;
      var left = Math.round(rect.left);
      if (left + panelWidth > vw - 8) {
        left = Math.max(8, vw - 8 - panelWidth);
      }
      if (left < 8) {
        left = 8;
      }
      fly.style.left = left + "px";
      fly.style.top = Math.round(up ? rect.top - fly.offsetHeight - STAGE_FLY_BRIDGE_PX : rect.bottom + STAGE_FLY_BRIDGE_PX) + "px";
    }

    function leafButtons() {
      return Array.prototype.slice.call(panel.querySelectorAll("button.stage-fly-item"));
    }

    function focusLeaf(index) {
      var list = leafButtons();
      if (!list.length) {
        return;
      }
      var bounded = (index + list.length) % list.length;
      activeLeaf = list[bounded];
      activeLeaf.focus();
    }

    function buildMenu(key) {
      panel.innerHTML = "";
      panel.setAttribute("data-stage-key", key);

      // 2026-12-19 추가 지시 1: 펼침 목록 맨 위의 '○○ 전체'(영어 All ○○ 포함) 항목을 없앱니다.
      //  하위 분류만 남기고, 상위 대분류 자체는 트리거 버튼을 눌러 전체 일정을 봅니다.
      var label = "";
      if (openTrigger) {
        label = openTrigger.textContent.replace(/\s+/g, " ").trim();
      }
      fly.setAttribute("aria-label", label);

      var items = stageMenuItems(key);
      if (!items.length) {
        return;
      }
      var list = document.createElement("div");
      list.className = "stage-fly-list";
      list.setAttribute("data-stage-layout", key === "공연장" ? "region-3" : "column");
      panel.appendChild(list);

      items.forEach(function (item) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "stage-fly-item";
        button.setAttribute("role", "menuitem");
        button.setAttribute("data-stage-kind", item.kind);
        button.setAttribute("data-stage-value", item.value == null ? "" : String(item.value));
        button.textContent = item.label;
        button.addEventListener("click", function (ev) {
          ev.preventDefault();
          closeFly(true);
          selectStageItem(key, item);
        });
        list.appendChild(button);
      });
    }

    function openFly(trigger) {
      if (!trigger) {
        return;
      }
      // 2026-12-19 추가 지시 1: 하위 분류가 없는 대분류(와 홈)는 빈 상자가 뜨지 않게
      //  펼침 목록을 아예 열지 않습니다.
      if (!stageMenuItems(triggerKey(trigger)).length) {
        closeFly(false);
        return;
      }
      clearLeave();
      if (openTrigger && openTrigger !== trigger) {
        setExpanded(openTrigger, false);
        panel.innerHTML = "";
      }
      openTrigger = trigger;
      panel.scrollTop = 0;
      buildMenu(triggerKey(trigger));
      fly.hidden = false;
      setExpanded(trigger, true);
      positionFly();
    }

    function moveLeaf(delta) {
      var list = leafButtons();
      if (!list.length) {
        return;
      }
      var from = list.indexOf(document.activeElement);
      focusLeaf(from < 0 ? (delta > 0 ? 0 : list.length - 1) : from + delta);
    }

    // 2026-12-19 사용자 요청(5번): 휴대폰(터치·767px 이하)에서 대분류를 누르면
    //  펼침 목록을 거치지 않고 그 대분류의 전체 일정으로 곧바로 이동합니다.
    //  컴퓨터(마우스)에서는 기존 hover 펼침 목록 동작을 그대로 둡니다.
    function useDirectNavigation(pointerType) {
      if (pointerType === "touch" || pointerType === "pen") {
        return true;
      }
      return window.innerWidth < 768;
    }

    triggers.forEach(function (trigger) {
      // 하위 분류가 없는 대분류(와 홈)에는 펼침 목록 표시(aria)를 붙이지 않습니다.
      var hasMenu = stageMenuItems(triggerKey(trigger)).length > 0;
      if (hasMenu) {
        if (!trigger.hasAttribute("aria-haspopup")) {
          trigger.setAttribute("aria-haspopup", "true");
        }
        if (!trigger.hasAttribute("aria-expanded")) {
          trigger.setAttribute("aria-expanded", "false");
        }
      } else {
        trigger.removeAttribute("aria-haspopup");
        trigger.removeAttribute("aria-expanded");
        trigger.removeAttribute("aria-controls");
      }

      trigger.addEventListener("pointerenter", function (ev) {
        if (ev.pointerType !== "mouse") {
          return;
        }
        openFly(trigger);
      });

      trigger.addEventListener("pointerleave", function (ev) {
        if (ev.pointerType === "touch") {
          return;
        }
        scheduleClose();
      });

      trigger.addEventListener("keydown", function (ev) {
        if (ev.key === "Tab" && !ev.shiftKey && openTrigger === trigger) {
          ev.preventDefault();
          focusLeaf(0);
          return;
        }
        if (ev.key === "ArrowDown") {
          ev.preventDefault();
          openFly(trigger);
          focusLeaf(0);
          return;
        }
        if (ev.key === "ArrowUp") {
          ev.preventDefault();
          openFly(trigger);
          focusLeaf(-1);
          return;
        }
        if (ev.key === "Escape" && openTrigger === trigger) {
          ev.preventDefault();
          closeFly(true);
        }
      });

      var pointerType;
      trigger.addEventListener("pointerdown", function (ev) { pointerType = ev.pointerType; });
      trigger.addEventListener("click", function (ev) {
        // 휴대폰/터치: 펼침 목록 없이 그 대분류의 전체 일정으로 곧바로 이동합니다.
        if (ev.detail && useDirectNavigation(pointerType)) {
          closeFly(false);
          return;
        }
        // 컴퓨터 마우스: 펼침 목록이 열려 있으면 닫기만 하고(다른 곳 클릭),
        // 이어지는 기본 클릭 동작(applyPrimaryTab = 전체 일정 초기화)은 그대로 둡니다.
        closeFly(false);
      }, true);
    });

    fly.addEventListener("pointerenter", function () {
      clearLeave();
    });

    fly.addEventListener("pointerleave", function (ev) {
      if (ev.pointerType === "touch") {
        return;
      }
      scheduleClose();
    });

    fly.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        moveLeaf(1);
        return;
      }
      if (ev.key === "ArrowUp") {
        ev.preventDefault();
        moveLeaf(-1);
        return;
      }
      if (ev.key === "Home") {
        ev.preventDefault();
        focusLeaf(0);
        return;
      }
      if (ev.key === "End") {
        ev.preventDefault();
        focusLeaf(-1);
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeFly(true);
        return;
      }
      var i = triggers.indexOf(openTrigger);
      if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
        ev.preventDefault();
        var offset = ev.key === "ArrowRight" ? 1 : -1;
        openFly(triggers[(i + offset + triggers.length) % triggers.length]);
        focusLeaf(0);
      }
      if (ev.key === "Tab") {
        ev.preventDefault();
        var next = (!ev.shiftKey && triggers[i + 1]) || openTrigger;
        closeFly(false);
        next.focus();
      }
    });

    document.addEventListener("focusin", function (ev) {
      if (!fly.hidden && !fly.contains(ev.target) && openTrigger !== ev.target) closeFly(false);
    });
    document.addEventListener(
      "pointerdown",
      function (ev) {
        if (fly.hidden) {
          return;
        }
        var target = ev.target;
        if (fly.contains(target) || (openTrigger && openTrigger.contains(target))) {
          return;
        }
        closeFly(false);
      },
      true
    );

    document.addEventListener(
      "keydown",
      function (ev) {
        if (ev.key === "Escape" && !fly.hidden) {
          ev.preventDefault();
          closeFly(fly.contains(document.activeElement));
        }
      },
      true
    );

    window.addEventListener(
      "scroll",
      function () {
        if (!fly.hidden) {
          positionFly();
        }
      },
      { passive: true, capture: true }
    );

    window.addEventListener("resize", function () {
      if (fly.hidden) {
        return;
      }
      if (window.innerWidth < 760) {
        closeFly(false);
        return;
      }
      positionFly();
    });

    window.addEventListener("hashchange", function () { closeFly(false); });
  }

  // ---- 이벤트 연결 ----
  // 2026-12-18 A-4: 빠른 연속 입력(타이핑)에서 무거운 목록·추천 그리기를 한 번으로 묶습니다.
  // 첫 입력은 곧바로 한 번 그리고, 곧바로 이어지는 추가 입력만 약 120ms 뒤로 미룹니다.
  // 이렇게 하면 한 글자만 넣고 바로 결과를 보는 경우에도 화면이 즉시 갱신됩니다.
  var searchDebounceTimer = 0;
  var SEARCH_DEBOUNCE_MS = 120;
  var searchRenderCooldown = false;
  function runSearchRender() {
    renderAllResults();
  }
  function flushSearchRender() {
    if (searchDebounceTimer) {
      window.clearTimeout(searchDebounceTimer);
      searchDebounceTimer = 0;
    }
    searchRenderCooldown = false;
    if (state.view === "browse") {
      runSearchRender();
    }
  }
  function scheduleSearchRender() {
    if (state.view !== "browse") {
      return;
    }
    if (searchRenderCooldown && searchDebounceTimer) {
      // 이미 미뤄 둔 그리기가 있으면 그때 한 번만 다시 그립니다(묶기).
      return;
    }
    if (!searchRenderCooldown) {
      // 버스트의 첫 입력은 즉시 그립니다.
      searchRenderCooldown = true;
      runSearchRender();
      window.setTimeout(function () {
        searchRenderCooldown = false;
      }, SEARCH_DEBOUNCE_MS);
      return;
    }
    searchDebounceTimer = window.setTimeout(function () {
      searchDebounceTimer = 0;
      if (state.view === "browse") {
        runSearchRender();
      }
    }, SEARCH_DEBOUNCE_MS);
  }

  // 상단 찾기 입력 연결.
  //  - 분류 화면: 글자를 쓰는 동안 바로 좁혀집니다(한글 조합 중에는 결과를 다시 그리지 않음).
  //  - 홈·알림 설정·내 목록 등: 글자를 쓰는 동안 화면을 바꾸지 않고, 찾기/Enter 제출 때만 결과로 갑니다.
  var searchComposing = false;
  function handleSearchInput() {
    if (!searchInput) {
      return;
    }
    if (searchComposing) {
      return;
    }
    if (state.view !== "browse") {
      // 홈·유틸리티 화면에서는 입력 중 화면이나 검색어 상태를 바꾸지 않습니다.
      return;
    }
    state.query = searchInput.value;
    // 주 검색어를 바꾸면 결과 내 재검색어는 초기화합니다(검색어와 재검색어를 섞지 않음).
    if (state.refineQuery !== "") {
      state.refineQuery = "";
      if (refineSearchInput) {
        refineSearchInput.value = "";
      }
    }
    if (state.query === "") {
      // 통합 검색을 비우면 홈으로 돌아갑니다(중립 상태).
      var wasCross = state.searchCross;
      state.searchCross = false;
      if (wasCross && state.view === "browse") {
        state.view = "home";
      }
      syncHashFromState(false);
      applyView();
    }
    scheduleSearchRender();
  }
  if (searchInput) {
    searchInput.addEventListener("compositionstart", function () {
      searchComposing = true;
    });
    searchInput.addEventListener("compositionend", function () {
      searchComposing = false;
      handleSearchInput();
    });
    searchInput.addEventListener("input", function (ev) {
      if (ev && ev.isComposing) {
        return;
      }
      handleSearchInput();
    });
    // 입력창을 벗어나거나 곧바로 찾기를 누르면 기다리지 않고 한 번에 그립니다.
    searchInput.addEventListener("blur", flushSearchRender);
    searchInput.addEventListener("search", flushSearchRender);
    searchInput.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        flushSearchRender();
      }
    });
  }

  // 통합 검색 form 제출: 입력한 검색어로 결과를 보여줍니다.
  if (topSearchForm) {
    topSearchForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var value = searchInput ? searchInput.value : state.query;
      state.query = value;
      // 홈뿐 아니라 알림·업데이트·내 목록 등에서도 검색하면 결과 화면으로 돌아갑니다.
      // (분류 화면에서는 기존처럼 현재 분류 안에서 검색합니다.)
      if (state.view !== "browse") {
        state.view = "browse";
        state.searchCross = true;
        // 모든 분류에서 찾으므로, 앞서 다른 분류에서 골라 둔 하위 분류·상태·극장 조건은 풉니다.
        state.genre = "all";
        state.minor = "all";
        state.browseStatus = "all";
        state.scheduleTheater = "all";
        buildMajorButtons();
        syncHashFromState(false);
        applyView();
      }
      // 2026-12-15: 제출한 검색어를 이 기기의 최근 검색어에 저장합니다(공백 제외).
      recordRecentSearch(value);
      state.refineQuery = "";
      if (refineSearchInput) {
        refineSearchInput.value = "";
      }
      renderAllResults();
      var finderSection = document.getElementById("finder-title");
      if (finderSection) {
        finderSection.scrollIntoView({ block: "start" });
      }
    });
  }

  if (majorSelect) {
    majorSelect.addEventListener("change", function () {
      setMajor(majorSelect.value);
    });
  }

  // 2026-12-11: 행사 목록 정렬(최신순·평점순·리뷰 많은 순·조회수 많은 순).
  if (browseSortSelect) {
    browseSortSelect.addEventListener("change", function () {
      state.sort = browseSortSelect.value || "schedule";
      state.selectedId = null;
      renderAllResults();
      scrollScreenToTop();
    });
  }
  if (homeSortSelect) {
    homeSortSelect.addEventListener("change", function () {
      state.homeSort = homeSortSelect.value || HOME_SORT_DEFAULT;
      state.homeLimit = moreEventsStep();
      renderHome();
      scrollScreenToTop();
    });
  }

  // 2026-12-13: 날짜·지역·목록/달력 필터(홈과 분류 화면이 같은 상태를 공유).
  function scheduleFilterChanged() {
    state.calendarMonth = "";
    resetCalendarDaySelections();
    // 2026-12-19: 기간·지역·극장 조건이 바뀌면 분류 목록은 처음 개수부터 다시 그립니다.
    state.browseLimit = 24;
    // B-2: 기간·지역 필터 변경은 목록 조건을 바꾸므로 저장한 복원값을 지웁니다.
    if (typeof clearListStateForRestore === "function") {
      clearListStateForRestore();
    }
    renderHome();
    renderList();
    renderVenueArea();
    if (typeof renderSidebarCount === "function") {
      renderSidebarCount();
    }
    applyScheduleView();
  }
  [homeDateFilter, browseDateFilter].forEach(function (select) {
    if (!select) {
      return;
    }
    select.addEventListener("change", function () {
      state.scheduleDate = select.value || "all";
      scheduleFilterChanged();
    });
  });
  [homeRegionFilter, browseRegionFilter].forEach(function (select) {
    if (!select) {
      return;
    }
    select.addEventListener("change", function () {
      state.scheduleRegion = select.value || "all";
      scheduleFilterChanged();
    });
  });
  // 2026-12-19: 연극 화면 전용 극장 조건(전체 극장/소극장).
  if (browseTheaterFilter) {
    browseTheaterFilter.addEventListener("change", function () {
      state.scheduleTheater = browseTheaterFilter.value === "small" ? "small" : "all";
      scheduleFilterChanged();
    });
  }

  // 2026-12-14: 필터 카드의 초기화. 기간·지역·상태·정렬만 기본값으로 되돌립니다.
  function resetScheduleFilters(scope) {
    state.scheduleDate = "all";
    state.scheduleRegion = "all";
    state.scheduleTheater = "all";
    state.browseLimit = 24;
    state.quickFilter = "";
    state.refineQuery = "";
    state.calendarMonth = "";
    resetCalendarDaySelections();
    // B-2: 필터를 바꾸면 목록 조건이 달라지므로 저장한 복원값을 지웁니다.
    if (typeof clearListStateForRestore === "function") {
      clearListStateForRestore();
    }
    if (refineSearchInput) {
      refineSearchInput.value = "";
    }
    if (scope === "home") {
      state.homeStatus = "all";
      state.homeSort = HOME_SORT_DEFAULT;
      state.homeLimit = moreEventsStep();
      renderHome();
    } else {
      state.browseStatus = "all";
      state.sort = "schedule";
      renderAllResults();
    }
    applyScheduleView();
  }
  if (homeFilterReset) {
    homeFilterReset.addEventListener("click", function () {
      resetScheduleFilters("home");
    });
  }
  if (browseFilterReset) {
    browseFilterReset.addEventListener("click", function () {
      resetScheduleFilters("browse");
    });
  }
  Array.prototype.forEach.call(
    document.querySelectorAll(".view-toggle-btn[data-view-mode]"),
    function (btn) {
      btn.addEventListener("click", function () {
        state.scheduleView = btn.getAttribute("data-view-mode") === "calendar" ? "calendar" : "list";
        renderHome();
        renderList();
        renderVenueArea();
        applyScheduleView();
      });
    }
  );
  if (languageSelect) {
    languageSelect.addEventListener("change", function () {
      var value = languageSelect.value;
      // A-2: 화면 문구(메뉴·필터·라벨)는 app.js 안의 사전으로 곧바로 바꿉니다.
      // 내용 번역(i18n-data.js)은 한국어가 아닌 언어일 때 그때 불러와 적용합니다.
      applyLanguage(value, { focus: false });
      scrollScreenToTop();
    });
  }
  if (mobileCategorySelect) {
    mobileCategorySelect.addEventListener("change", function () {
      var value = mobileCategorySelect.value;
      if (value === "home") {
        applyHashToState("#/home");
        state.selectedId = null;
        applyView();
        syncHashFromState(false);
        renderHome();
        scrollScreenToTop();
        return;
      }
      applyPrimaryTab(value);
      mobileCategorySelect.value = value;
    });
  }

  // 선택한 분류 초기화: 축 값·하위 값·참여방식을 모두 해제하고 목록을 다시 그립니다.
  if (selectedReset) {
    selectedReset.addEventListener("click", function () {
      state.genre = "all";
      state.minor = "all";
      buildMajorButtons();
      applyTheme();
      renderAllResults();
    });
  }

  // 해시 라우팅: 뒤로/앞으로/직접 접속/새로고침 모두 처리합니다(리스너 1개).
  window.addEventListener("hashchange", routeFromHash);

  // sticky 헤더에 본문 시작이 가리지 않도록 대상 위에 헤더 높이만큼 여백을 둡니다.
  // 헤더 높이는 실제 렌더 값(getBoundingClientRect)을 쓰고, 못 읽으면 0으로 둡니다.
  // 2026-12-17: 모바일에서는 헤더가 본문과 함께 스크롤되어 화면에 붙어 있지 않으므로
  // (position: static) 이때는 여백을 두지 않습니다. 붙어 있는 헤더(sticky/fixed)만 높이를 셉니다.
  function headerOffset() {
    if (topbar && typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
      var position = window.getComputedStyle(topbar).position;
      if (position !== "sticky" && position !== "fixed") {
        return 0;
      }
    }
    if (topbar && typeof topbar.getBoundingClientRect === "function") {
      var rect = topbar.getBoundingClientRect();
      if (rect && rect.height > 0) {
        return Math.round(rect.height);
      }
    }
    return 0;
  }

  // 대상 요소로 초점을 옮기되, sticky 헤더에 가리지 않게 스크롤합니다.
  // focus는 preventScroll로 두고 scrollIntoView(block:"start") + scroll-margin-top으로 맞춥니다.
  // customOffset을 넘기면 헤더 높이 대신 그 값을 씁니다(상세 구역 이동).
  function focusBelowHeader(target, customOffset) {
    if (!target) {
      return;
    }
    var offset = typeof customOffset === "number" ? customOffset : headerOffset();
    if (typeof target.style !== "undefined") {
      target.style.scrollMarginTop = (offset + 8) + "px";
    }
    if (typeof target.focus === "function") {
      try {
        target.focus({ preventScroll: true });
      } catch (err) {
        target.focus();
      }
    }
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "start" });
    }
  }

  // 화면 맨 위로 되돌립니다(현재 선택된 화면 기준). 이미 지원되는 window.scrollTo만 사용하고
  // 포커스를 빼앗지 않으며 해시·필터·자료를 바꾸지 않습니다. 동기 재렌더 뒤 호출합니다.
  function scrollScreenToTop() {
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo(0, 0);
    }
  }

  // 건너뛰기 링크: 기본 해시 이동(href로 main 앵커 지정, 라우터가 미인식 해시를 홈 처리)을 막고,
  // 현재 뷰에 맞는 본문 랜드마크로 초점을 옮깁니다.
  // 홈이면 #home-view(role=main), 그 외에는 숨김 없는 실제 <main id="main">.
  if (skipLink) {
    skipLink.addEventListener("click", function (ev) {
      ev.preventDefault();
      focusBelowHeader(state.view === "home" ? homeView : mainContent);
    });
  }

  // ---- 2026-11-21: 분류 사이드바는 항상 펼쳐진 일반 컨테이너(.sidebar-details div)입니다.
  // 이전에는 <details>를 모바일에서 접고 PC에서 펼치는 초기화가 있었지만,
  // 접기/펼치기 토글이 제거되어 이 초기화가 필요 없습니다(모바일 포함 항상 표시). ----

  // ---- 최초 렌더 ----
  // 앱을 새로 열면 한국어로 시작합니다(켜 둔 동안 고른 언어는 새로고침해도 유지). 정적 문구·메뉴·필터 라벨을 채운 뒤
  // 나머지 화면을 같은 언어로 그립니다.
  state.lang = readStoredLanguage() || "ko";
  applyStaticLanguage();
  applySectionIcons(); // 주요 섹션 제목에 장식 아이콘을 한 번만 붙입니다.
  buildMajorSelect();
  buildUtilityButtons();
  initColorMode(); // 색 모드(다크/화이트) 저장값 복원 + 버튼 연결(분류 테마와 무관).
  initP0Features(); // 2026-12-17 P0: 글씨 크기·모션 설정 복원, 결과 내 재검색 입력 연결.
  initInterestAndVisited(); // 2026-12-18 E: 관심 설정·다녀온 공연 기록의 다른 탭 변경 반영.
  initReminders(); // 2026-12-18 A: 휴대폰 앱 알림 목록 계산(window.EncoreBellReminders 가 있을 때만).
  initPrimaryMenus();
  initStageMenu();
  // 2026-12-19: 창 너비가 바뀌면 상단 버튼의 실제 DOM 순서(Tab 순서)도 다시 맞춥니다.
  if (typeof window.addEventListener === "function") {
    window.addEventListener("resize", function () {
      if (typeof syncTopbarOrder === "function") {
        syncTopbarOrder();
      }
      if (typeof syncFilterResetPlacement === "function") {
        syncFilterResetPlacement();
      }
    });
  }
  // 2026-12-20: 새로고침이면 사용자가 고른 홈 정렬을 되살립니다(새 방문은 기본 추천순).
  if (typeof restoreHomeSortOnReload === "function") {
    restoreHomeSortOnReload();
  }
  // 최초 해시(직접 접속/새로고침)를 해석해 시작 화면을 정합니다. 해시가 없으면 홈입니다.
  (function initFromHash() {
    var recognized = applyHashToState(window.location.hash);
    if (!recognized) {
      syncHashFromState(true); // 알 수 없는/빈 해시 → #/home 으로 정규화
    }
    // 최초 화면의 해시를 기록해 두어, 이후 첫 hashchange가 '최초 로드'로 오인되지 않게 합니다.
    lastRouteHash = window.location.hash;
    if (majorSelect) {
      majorSelect.value = state.major;
    }
  })();
  // 대분류 버튼/하위 패널은 해시 해석 뒤에 그립니다.
  // 그래야 직접 접속·새로고침으로 #/events/fanmeeting 같은 경로를 열었을 때
  // 선택된 대분류(팬미팅)의 패널이 그 버튼 바로 아래에 펼쳐집니다.
  buildMajorButtons();
  // 최초 로드도 hashchange 경로와 똑같이 한 번 최종 동기화합니다.
  // initFromHash가 state.major/view를 바꿨는데 applyView를 부르지 않아
  // hero 큰 그림·캡션·뷰 표시·상단 활성 표시가 초기값(공연)에 머물던 문제를 고칩니다.
  // (hashchange 경로에는 이미 applyView가 있고, 최초 로드 경로에만 빠져 있었습니다.)
  applyView();
  renderTitlesAndAreas();
  renderList();
  // 최초 로드에서도 사이드바 '총 N개' 건수를 채웁니다.
  renderSidebarCount();
  buildSuggestions();
  renderUpdateStatus();
  renderHome();
  // 직접 접속/새로고침으로 #/event/<id> 상세를 연 경우, 목록 렌더 뒤 상세를 복원합니다.
  // 최초 로드에서도 제목으로 초점·스크롤을 옮겨 상세가 목록 아래에 묻히지 않게 합니다.
  if (state.view === "browse" && state.routeDetailId) {
    renderDetail(state.routeDetailId, true);
  }
  state.routeDetailId = null;
  syncPrimaryNav();
  syncUtilityButtons();

  // ---- 2026-12-12: 첫 화면 스켈레톤 해제 ----
  // 최초 렌더가 끝났으므로 자리 표시를 걷고 실제 화면을 보여 줍니다.
  document.documentElement.classList.remove("app-loading");
  var appSkeleton = document.getElementById("app-skeleton");
  if (appSkeleton) {
    appSkeleton.hidden = true;
  }

  // ---- 전체 화면 문구 번역(자료 포함) ----
  var CONTENT_I18N_ATTRS = ["aria-label", "placeholder", "title", "alt"];
  var CONTENT_I18N_SKIP = {
    script: 1,
    style: 1,
    noscript: 1,
    template: 1,
    code: 1,
    pre: 1
  };
  var contentTextRecords = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  var contentAttrRecords = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  var contentTitleRecord = null;
  var contentObserver = null;
  var contentApplying = false;
  var contentI18nStarted = false;
  var contentPhraseIndexCache = {};
  var contentPatternCache = null;

  function contentLang() {
    return currentLang();
  }

  function contentHasHangul(value) {
    return /[\uac00-\ud7a3]/.test(String(value || ""));
  }

  function contentDictionary() {
    if (typeof window === "undefined") {
      return {};
    }
    var data = window.GUIDE_I18N_STRINGS;
    return data && typeof data === "object" ? data : {};
  }

  // 사전을 첫 글자별로 묶어 둡니다(긴 문구부터 검사해 부분 치환 오류를 줄임).
  function contentPhraseIndex(lang) {
    if (contentPhraseIndexCache[lang]) {
      return contentPhraseIndexCache[lang];
    }
    var dict = contentDictionary();
    if (!Object.keys(dict).length) {
      return {};
    }
    var index = {};
    Object.keys(dict).forEach(function (key) {
      if (!key || key.length < 2 || !contentHasHangul(key)) {
        return;
      }
      var row = dict[key];
      if (!row || typeof row[lang] !== "string" || !row[lang]) {
        return;
      }
      var first = key.charAt(0);
      if (!index[first]) {
        index[first] = [];
      }
      index[first].push({ key: key, value: row[lang] });
    });
    Object.keys(index).forEach(function (first) {
      index[first].sort(function (a, b) {
        return b.key.length - a.key.length;
      });
    });
    contentPhraseIndexCache[lang] = index;
    return index;
  }

  // 구분자(가운데점·줄표·콜론·쉼표 등)로 이어진 복합 문구를 조각별로 번역합니다.
  function contentSplitTranslate(text, lang, depth) {
    if (depth > 4) {
      return null;
    }
    var tokens = text.split(/(\s+[·—–]\s+|:\s+|：\s*|,\s+|\s+~\s+)/);
    if (tokens.length < 3) {
      return null;
    }
    var changed = false;
    var allOk = true;
    var out = [];
    for (var i = 0; i < tokens.length; i += 1) {
      var part = tokens[i];
      if (!part) {
        continue;
      }
      if (/^(\s+[·—–]\s+|:\s+|：\s*|,\s+|\s+~\s+)$/.test(part)) {
        out.push(part);
        continue;
      }
      if (!contentHasHangul(part)) {
        out.push(part);
        continue;
      }
      var piece = contentTranslateCore(part.replace(/\s+/g, " "), lang, depth + 1);
      if (piece && !contentHasHangul(piece)) {
        out.push(piece);
        changed = true;
      } else {
        allOk = false;
        out.push(part);
      }
    }
    if (!changed) {
      return null;
    }
    var joined = out.join("");
    if (!allOk && contentHasHangul(joined)) {
      return null;
    }
    return joined;
  }

  function contentCapitalizeFirst(text) {
    return String(text || "").replace(/^([a-z])/, function (m) {
      return m.toUpperCase();
    });
  }

  function contentWeekdayText(char, lang) {
    var map = {
      "일": ["Sun", "日", "周日"],
      "월": ["Mon", "月", "周一"],
      "화": ["Tue", "火", "周二"],
      "수": ["Wed", "水", "周三"],
      "목": ["Thu", "木", "周四"],
      "금": ["Fri", "金", "周五"],
      "토": ["Sat", "土", "周六"]
    };
    var row = map[char];
    if (!row) {
      return "";
    }
    return lang === "en" ? row[0] : lang === "ja" ? row[1] : row[2];
  }

  function contentMonthText(month, lang) {
    var en = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var m = Number(month);
    if (!(m >= 1 && m <= 12)) {
      return String(month);
    }
    return lang === "en" ? en[m - 1] : String(m);
  }

  function contentFormatDateParts(year, month, day, weekdayChar, lang) {
    var y = Number(year);
    var m = Number(month);
    var d = Number(day);
    var pad = function (n) {
      return n < 10 ? "0" + n : String(n);
    };
    var weekday = weekdayChar ? contentWeekdayText(weekdayChar, lang) : "";
    if (lang === "en") {
      var base = contentMonthText(m, "en") + " " + d + ", " + y;
      if (weekday) {
        base += " (" + weekday + ")";
      }
      return base;
    }
    if (lang === "ja") {
      return y + "年" + m + "月" + d + "日" + (weekday ? "（" + weekday + "）" : "");
    }
    return y + "年" + m + "月" + d + "日" + (weekday ? "（" + weekday + "）" : "");
  }

  // 날짜·요일·시각 같은 반복 패턴은 사전에 없어도 현재 언어 표기로 바꿉니다.
  function contentApplyPatterns(text, lang) {
    if (!contentPatternCache) {
      contentPatternCache = {};
    }
    var out = text;
    // 2026년 12월 16일(수)
    // 2026-12-19 수정 1: 월·일 값이 1~31(월 1~12)을 벗어나면 날짜로 바꾸지 않습니다.
    out = out.replace(
      /(?<![\d:])(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?!반|간|부|정|시)(?:\s*\(([일월화수목금토])\))?/g,
      function (m, y, mo, d, wd) {
        if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) {
          return m;
        }
        return contentFormatDateParts(y, mo, d, wd || "", lang);
      }
    );
    // 12월 16일(수) (연도 생략)
    out = out.replace(
      /(?<![\d:])(\d{1,2})\s*월\s*(\d{1,2})\s*일(?!반|간|부|정|시)(?:\s*\(([일월화수목금토])\))?/g,
      function (m, mo, d, wd) {
        var mnum = Number(mo);
        var dnum = Number(d);
        if (mnum < 1 || mnum > 12 || dnum < 1 || dnum > 31) {
          return m;
        }
        var weekday = wd ? contentWeekdayText(wd, lang) : "";
        if (lang === "en") {
          return contentMonthText(mnum, "en") + " " + dnum + (weekday ? " (" + weekday + ")" : "");
        }
        return mnum + "月" + dnum + "日" + (weekday ? "（" + weekday + "）" : "");
      }
    );
    // (수) 처럼 남은 요일 괄호
    out = out.replace(/\(([일월화수목금토])\)/g, function (m, wd) {
      var w = contentWeekdayText(wd, lang);
      if (!w) {
        return m;
      }
      return lang === "en" ? "(" + w + ")" : "（" + w + "）";
    });
    // 오후 3시 30분 / 오전 10시
    out = out.replace(/(오전|오후)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/g, function (m, ap, h, mi) {
      var hour = Number(h);
      var min = mi ? Number(mi) : 0;
      var pad2 = function (n) {
        return n < 10 ? "0" + n : String(n);
      };
      if (lang === "en") {
        return hour + ":" + pad2(min) + (ap === "오전" ? " AM" : " PM");
      }
      if (lang === "ja") {
        return (ap === "오전" ? "午前" : "午後") + hour + "時" + (mi ? min + "分" : "");
      }
      return (ap === "오전" ? "上午" : "下午") + hour + "点" + (mi ? min + "分" : "");
    });
    // 7시 30분
    out = out.replace(/(?<!\d)(\d{1,2})\s*시\s*(\d{1,2})\s*분/g, function (m, h, mi) {
      var hour = Number(h);
      var min = Number(mi);
      var pad2 = function (n) {
        return n < 10 ? "0" + n : String(n);
      };
      if (lang === "en") {
        return hour + ":" + pad2(min);
      }
      if (lang === "ja") {
        return hour + "時" + min + "分";
      }
      return hour + "点" + min + "分";
    });
    // 19시 (분 없음)
    out = out.replace(/(?<!\d)(\d{1,2})\s*시(?![가-힣])/g, function (m, h) {
      if (lang === "en") {
        return Number(h) + ":00";
      }
      if (lang === "ja") {
        return Number(h) + "時";
      }
      return Number(h) + "点";
    });
    // 12건 / 2매 / 3명 / 5분 / 15세 / 2곳 / 3회차
    out = out.replace(/(\d[\d,]*)\s*건/g, function (m, n) {
      return lang === "en" ? n : lang === "ja" ? n + "件" : n + "个";
    });
    out = out.replace(/(\d[\d,]*)\s*매/g, function (m, n) {
      return lang === "en" ? n + " tickets" : lang === "ja" ? n + "枚" : n + "张";
    });
    out = out.replace(/(\d[\d,]*)\s*명/g, function (m, n) {
      return lang === "en" ? n + " people" : lang === "ja" ? n + "名" : n + "人";
    });
    out = out.replace(/(\d[\d,]*)\s*분/g, function (m, n) {
      return lang === "en" ? n + " min" : lang === "ja" ? n + "分" : n + "分钟";
    });
    out = out.replace(/(\d[\d,]*)\s*세\b/g, function (m, n) {
      return lang === "en" ? "age " + n : lang === "ja" ? n + "歳" : n + "岁";
    });
    out = out.replace(/(\d[\d,]*)\s*곳/g, function (m, n) {
      return lang === "en" ? n + " places" : lang === "ja" ? n + "か所" : n + "处";
    });
    out = out.replace(/(\d[\d,]*)\s*회차/g, function (m, n) {
      return lang === "en" ? "session " + n : lang === "ja" ? "第" + n + "回" : "第" + n + "场";
    });
    // 24개월 / 6개월 (개 뒤에 월이 오면 '개'보다 먼저 처리해야 함)
    out = out.replace(/(\d[\d,]*)\s*개월/g, function (m, n) {
      return lang === "en" ? n + " months" : lang === "ja" ? n + "か月" : n + "个月";
    });
    out = out.replace(/(\d[\d,]*)\s*개/g, function (m, n) {
      return lang === "en" ? n : lang === "ja" ? n + "個" : n + "个";
    });
    // 리뷰/조회 같은 짧은 지표 문구
    out = out.replace(/^리뷰\s+(\d[\d,]*)$/, function (m, n) {
      return lang === "en" ? n + " reviews" : lang === "ja" ? "レビュー " + n : "评论 " + n;
    });
    out = out.replace(/^조회\s+(\d[\d,]*)$/, function (m, n) {
      return lang === "en" ? n + " views" : lang === "ja" ? "閲覧 " + n : "浏览 " + n;
    });
    out = out.replace(/^찜\s+(\d[\d,]*)$/, function (m, n) {
      return lang === "en" ? n + " saved" : lang === "ja" ? "お気に入り " + n : "收藏 " + n;
    });
    return out;
  }

  // 사전에 있는 긴 문구를 문장 안에서 찾아 바꿉니다(마지막 보완 단계).
  function contentReplacePhrases(text, lang) {
    var index = contentPhraseIndex(lang);
    var out = "";
    var i = 0;
    var changed = false;
    while (i < text.length) {
      var ch = text.charAt(i);
      var candidates = index[ch];
      var matched = null;
      if (candidates) {
        for (var k = 0; k < candidates.length; k += 1) {
          var item = candidates[k];
          if (text.substr(i, item.key.length) === item.key) {
            matched = item;
            break;
          }
        }
      }
      if (matched) {
        out += matched.value;
        var trail = matched.key.match(/\s+$/);
        if (trail && !/\s$/.test(matched.value)) {
          out += trail[0];
        }
        i += matched.key.length;
        changed = true;
      } else {
        out += ch;
        i += 1;
      }
    }
    if (!changed) {
      return null;
    }
    return out;
  }

  function contentSplitSpaces(text, lang, depth) {
    if ((depth || 0) >= 3 || !/\s/.test(text)) {
      return null;
    }
    var tokens = text.split(/(\s+)/);
    var spaceOut = [];
    var spaceOk = true;
    var spaceChanged = false;
    for (var ti = 0; ti < tokens.length; ti += 1) {
      var token = tokens[ti];
      if (!token) {
        continue;
      }
      if (/^\s+$/.test(token) || !contentHasHangul(token)) {
        spaceOut.push(token);
        continue;
      }
      var tokenOut = contentTranslateCore(token, lang, (depth || 0) + 1);
      if (tokenOut && !contentHasHangul(tokenOut)) {
        spaceOut.push(tokenOut);
        spaceChanged = true;
      } else {
        spaceOk = false;
        spaceOut.push(token);
      }
    }
    if (spaceOk && spaceChanged) {
      return spaceOut.join("");
    }
    return null;
  }

  function contentTranslateCore(core, lang, depth) {
    if (!core || !contentHasHangul(core)) {
      return core;
    }
    if (lang === "ko") {
      return core;
    }
    var normalized = core.replace(/\s+/g, " ").trim();
    if (!normalized) {
      return core;
    }
    var dict = contentDictionary();
    var row = dict[core] || dict[normalized];
    if (row && typeof row[lang] === "string" && row[lang]) {
      return row[lang];
    }
    // 날짜·시각 패턴 적용
    var patterned = contentApplyPatterns(normalized, lang);
    if (patterned !== normalized && !contentHasHangul(patterned)) {
      return patterned;
    }
    // 구분자 조각별 번역
    var split = contentSplitTranslate(normalized, lang, depth || 0);
    if (split && !contentHasHangul(split)) {
      return split;
    }
    // 패턴 일부 적용 후 남은 한글만 구분자/공백 조각·문구 치환으로 재시도
    if (patterned !== normalized) {
      var splitPat = contentSplitTranslate(patterned, lang, depth || 0);
      if (splitPat && !contentHasHangul(splitPat)) {
        return splitPat;
      }
      var spacePat = contentSplitSpaces(patterned, lang, depth || 0);
      if (spacePat && !contentHasHangul(spacePat)) {
        return spacePat;
      }
      var phrasedPat = contentReplacePhrases(patterned, lang);
      if (phrasedPat && !contentHasHangul(phrasedPat)) {
        if (lang === "en") {
          phrasedPat = contentCapitalizeFirst(phrasedPat);
        }
        return phrasedPat;
      }
    }
    // 공백으로 나뉜 짧은 라벨+숫자 조합("공연 275", "리뷰 12" 등)
    var spaced = contentSplitSpaces(normalized, lang, depth || 0);
    if (spaced && !contentHasHangul(spaced)) {
      return spaced;
    }
    // 마지막 보완: 사전 문구 부분 치환
    var phrased = contentReplacePhrases(normalized, lang);
    if (phrased && !contentHasHangul(phrased)) {
      if (lang === "en") {
        phrased = contentCapitalizeFirst(phrased);
      }
      return phrased;
    }
    if (split && split !== normalized) {
      return split;
    }
    if (spacePat && spacePat !== normalized) {
      return spacePat;
    }
    if (phrasedPat && phrasedPat !== normalized) {
      return phrasedPat;
    }
    if (spacePat && !contentHasHangul(spacePat)) {
      return spacePat;
    }
    if (phrased) {
      return phrased;
    }
    if (patterned !== normalized) {
      return patterned;
    }
    return null;
  }

  // 공백(줄바꿈/들여쓰기)은 보존하고 보이는 문구만 번역합니다.
  function translateContentString(raw) {
    var value = String(raw === undefined || raw === null ? "" : raw);
    if (!value || !contentHasHangul(value)) {
      return value;
    }
    var lang = contentLang();
    if (lang === "ko") {
      return value;
    }
    var match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!match) {
      return value;
    }
    var lead = match[1] || "";
    var core = match[2] || "";
    var tail = match[3] || "";
    if (!core) {
      return value;
    }
    var translated = contentTranslateCore(core, lang, 0);
    if (translated === null || translated === undefined || translated === core) {
      return value;
    }
    return lead + translated + tail;
  }

  function localizeContentTextNode(node) {
    if (!node || node.nodeType !== 3) {
      return;
    }
    var value = node.nodeValue || "";
    var rec = contentTextRecords ? contentTextRecords.get(node) : null;
    var source = rec && rec.out === value ? rec.orig : value;
    if (contentLang() === "ko") {
      if (rec && value === rec.out && value !== rec.orig) {
        node.nodeValue = rec.orig;
      }
      if (rec && contentTextRecords) {
        contentTextRecords.delete(node);
      }
      return;
    }
    if (!source || !contentHasHangul(source)) {
      return;
    }
    var translated = translateContentString(source);
    if (translated && translated !== source) {
      if (contentTextRecords) {
        contentTextRecords.set(node, { orig: source, out: translated });
      }
      if (node.nodeValue !== translated) {
        node.nodeValue = translated;
      }
    }
  }

  function localizeContentAttr(el, attr) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute || !el.hasAttribute(attr)) {
      return;
    }
    var value = el.getAttribute(attr) || "";
    var records = contentAttrRecords ? contentAttrRecords.get(el) : null;
    var rec = records && records[attr] ? records[attr] : null;
    var source = rec && rec.out === value ? rec.orig : value;
    if (contentLang() === "ko") {
      if (rec && value === rec.out && value !== rec.orig) {
        el.setAttribute(attr, rec.orig);
      }
      if (records && records[attr] && contentAttrRecords) {
        delete records[attr];
        contentAttrRecords.set(el, records);
      }
      return;
    }
    if (!source || !contentHasHangul(source)) {
      return;
    }
    var translated = translateContentString(source);
    if (translated && translated !== source) {
      if (contentAttrRecords) {
        records = records || {};
        records[attr] = { orig: source, out: translated };
        contentAttrRecords.set(el, records);
      }
      if (value !== translated) {
        el.setAttribute(attr, translated);
      }
    }
  }

  function localizeContentElementAttrs(el) {
    if (!el || el.nodeType !== 1) {
      return;
    }
    CONTENT_I18N_ATTRS.forEach(function (attr) {
      if (el.hasAttribute && el.hasAttribute(attr)) {
        localizeContentAttr(el, attr);
      }
    });
  }

  function contentIsSkippedElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    var tag = String(el.nodeName || "").toLowerCase();
    if (CONTENT_I18N_SKIP[tag]) {
      return true;
    }
    return false;
  }

  function localizeContentNodeTree(root) {
    if (!root) {
      return;
    }
    if (root.nodeType === 3) {
      localizeContentTextNode(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
      return;
    }
    if (root.nodeType === 1) {
      if (contentIsSkippedElement(root)) {
        return;
      }
      localizeContentElementAttrs(root);
    }
    var doc = root.ownerDocument || document;
    if (!doc || typeof doc.createTreeWalker !== "function") {
      return;
    }
    var walker = doc.createTreeWalker(root, 5 /* SHOW_ELEMENT | SHOW_TEXT */, {
      acceptNode: function (node) {
        if (node.nodeType === 1 && contentIsSkippedElement(node)) {
          return 2; // FILTER_REJECT
        }
        return 1; // FILTER_ACCEPT
      }
    });
    var node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) {
        localizeContentTextNode(node);
      } else if (node.nodeType === 1) {
        localizeContentElementAttrs(node);
      }
      node = walker.nextNode();
    }
  }

  function localizeContentDocumentTitle() {
    var current = String(document.title || "");
    var rec = contentTitleRecord;
    var source = rec && rec.out === current ? rec.orig : current;
    if (contentLang() === "ko") {
      if (rec && current === rec.out && current !== rec.orig) {
        document.title = rec.orig;
      }
      contentTitleRecord = null;
      return;
    }
    if (!source || !contentHasHangul(source)) {
      return;
    }
    var translated = translateContentString(source);
    if (translated && translated !== source) {
      contentTitleRecord = { orig: source, out: translated };
      if (document.title !== translated) {
        document.title = translated;
      }
    }
  }

  // 전체 DOM(현재 보이는/숨긴 화면 포함)을 한 번 번역합니다. 언어 전환·렌더 뒤에도 호출됩니다.
  function localizeContentDom(root) {
    if (typeof document === "undefined") {
      return;
    }
    if (contentApplying) {
      return;
    }
    contentApplying = true;
    try {
      var target = root || document.body;
      if (target) {
        localizeContentNodeTree(target);
      }
      localizeContentDocumentTitle();
    } finally {
      contentApplying = false;
    }
  }

  function setupContentObserver() {
    if (contentObserver || typeof MutationObserver === "undefined" || !document.body) {
      return;
    }
    contentObserver = new MutationObserver(function (mutations) {
      if (contentApplying) {
        return;
      }
      contentApplying = true;
      try {
        mutations.forEach(function (mutation) {
          if (mutation.type === "childList") {
            Array.prototype.forEach.call(mutation.addedNodes, function (node) {
              localizeContentNodeTree(node);
            });
          } else if (mutation.type === "characterData") {
            localizeContentTextNode(mutation.target);
          } else if (mutation.type === "attributes") {
            localizeContentAttr(mutation.target, mutation.attributeName);
          }
        });
        localizeContentDocumentTitle();
      } finally {
        contentApplying = false;
      }
    });
    contentObserver.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: CONTENT_I18N_ATTRS
    });
  }

  function initContentLocalization() {
    if (contentI18nStarted) {
      return;
    }
    contentI18nStarted = true;
    setupContentObserver();
    localizeContentDom();
  }

  initContentLocalization();

  // ---- 2026-12-17 앱 파일 자동 업데이트 안내 ----
  var APP_UPDATE_MANIFEST_URL = "https://jover4201-moonki.github.io/encorebell/app-update.json";
  var APP_UPDATE_URL_PREFIX = "https://jover4201-moonki.github.io/encorebell/";
  var APP_UPDATE_DISMISS_KEY = "guide-update-dismissed";
  var APP_UPDATE_DISMISS_MS = 12 * 60 * 60 * 1000;
  var appUpdateInfo = null;
  var appUpdateModal = null;
  var appUpdateBusy = false;
  var appUpdateLastFocus = null;

  function getAppUpdateNative() {
    var native = typeof window !== "undefined" ? window.EncoreBellUpdater : null;
    if (!native || typeof native.getVersionCode !== "function" || typeof native.downloadAndInstall !== "function") {
      return null;
    }
    return native;
  }

  function getAppNativeVersionCode() {
    var native = getAppUpdateNative();
    if (!native) {
      return 0;
    }
    try {
      var code = parseInt(native.getVersionCode(), 10);
      return isFinite(code) ? code : 0;
    } catch (err) {
      return 0;
    }
  }

  function appUpdateWasDismissed(versionCode) {
    try {
      var raw = localStorage.getItem(APP_UPDATE_DISMISS_KEY);
      if (!raw) {
        return false;
      }
      var data = JSON.parse(raw);
      if (!data || Number(data.versionCode) !== Number(versionCode)) {
        return false;
      }
      var at = Number(data.at) || 0;
      return Date.now() - at < APP_UPDATE_DISMISS_MS;
    } catch (err) {
      return false;
    }
  }

  function rememberAppUpdateDismissed(versionCode) {
    try {
      localStorage.setItem(
        APP_UPDATE_DISMISS_KEY,
        JSON.stringify({ versionCode: Number(versionCode), at: Date.now() })
      );
    } catch (err) {
      // 저장할 수 없으면 다음 실행에서 다시 안내합니다.
    }
  }

  function isValidAppUpdateManifest(data) {
    if (!data || typeof data !== "object") {
      return false;
    }
    var versionCode = parseInt(data.versionCode, 10);
    var url = typeof data.apkUrl === "string" ? data.apkUrl.trim() : "";
    var sha = typeof data.sha256 === "string" ? data.sha256.trim().toLowerCase() : "";
    if (!isFinite(versionCode) || versionCode <= 0) {
      return false;
    }
    if (url.indexOf(APP_UPDATE_URL_PREFIX) !== 0 || !/\.apk$/i.test(url)) {
      return false;
    }
    if (!/^[0-9a-f]{64}$/.test(sha)) {
      return false;
    }
    return true;
  }

  function setAppUpdateStatus(text, isError) {
    if (!appUpdateModal) {
      return;
    }
    var status = appUpdateModal.querySelector(".app-update-status");
    if (!status) {
      return;
    }
    status.textContent = text || "";
    status.classList.toggle("is-error", !!isError);
  }

  function setAppUpdateBusy(busy) {
    appUpdateBusy = !!busy;
    if (!appUpdateModal) {
      return;
    }
    var button = appUpdateModal.querySelector(".app-update-now");
    if (button) {
      button.disabled = appUpdateBusy;
    }
    var later = appUpdateModal.querySelector(".app-update-later");
    if (later) {
      later.disabled = appUpdateBusy;
    }
  }

  function closeAppUpdateModal() {
    if (!appUpdateModal) {
      return;
    }
    appUpdateModal.hidden = true;
    appUpdateModal.setAttribute("aria-hidden", "true");
    if (appUpdateLastFocus && typeof appUpdateLastFocus.focus === "function") {
      try {
        appUpdateLastFocus.focus();
      } catch (err) {
        // 초점 복원 실패는 무시합니다.
      }
    }
    appUpdateLastFocus = null;
  }

  function ensureAppUpdateModal() {
    if (appUpdateModal) {
      return appUpdateModal;
    }
    var backdrop = document.createElement("div");
    backdrop.className = "app-update-backdrop";
    backdrop.id = "app-update-backdrop";
    backdrop.hidden = true;
    backdrop.setAttribute("aria-hidden", "true");

    var modal = document.createElement("section");
    modal.className = "app-update-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "app-update-title");
    modal.setAttribute("aria-describedby", "app-update-text");

    var title = document.createElement("h2");
    title.className = "app-update-title";
    title.id = "app-update-title";

    var text = document.createElement("p");
    text.className = "app-update-text";
    text.id = "app-update-text";

    var status = document.createElement("p");
    status.className = "app-update-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    var actions = document.createElement("div");
    actions.className = "app-update-actions";

    var later = document.createElement("button");
    later.type = "button";
    later.className = "app-update-later";
    later.addEventListener("click", function () {
      if (appUpdateBusy) {
        return;
      }
      if (appUpdateInfo) {
        rememberAppUpdateDismissed(appUpdateInfo.versionCode);
      }
      closeAppUpdateModal();
    });

    var now = document.createElement("button");
    now.type = "button";
    now.className = "app-update-now";
    now.addEventListener("click", function () {
      startAppUpdateDownload();
    });

    actions.appendChild(later);
    actions.appendChild(now);
    modal.appendChild(title);
    modal.appendChild(text);
    modal.appendChild(status);
    modal.appendChild(actions);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    document.addEventListener("keydown", function (ev) {
      if (!appUpdateModal || appUpdateModal.hidden) {
        return;
      }
      if (ev.key === "Escape" && !appUpdateBusy) {
        if (appUpdateInfo) {
          rememberAppUpdateDismissed(appUpdateInfo.versionCode);
        }
        closeAppUpdateModal();
      }
    });

    appUpdateModal = backdrop;
    return appUpdateModal;
  }

  function showAppUpdateModal(info) {
    var modal = ensureAppUpdateModal();
    appUpdateInfo = info;
    modal.querySelector(".app-update-title").textContent = tr("updateAvailableTitle");
    modal.querySelector(".app-update-text").textContent = tr("updateAvailableText");
    modal.querySelector(".app-update-later").textContent = tr("updateLater");
    modal.querySelector(".app-update-now").textContent = tr("updateNow");
    setAppUpdateStatus("", false);
    setAppUpdateBusy(false);
    appUpdateLastFocus = document.activeElement || null;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    var now = modal.querySelector(".app-update-now");
    if (now && typeof now.focus === "function") {
      try {
        now.focus();
      } catch (err) {
        // 초점 이동 실패는 무시합니다.
      }
    }
  }

  function startAppUpdateDownload() {
    if (appUpdateBusy || !appUpdateInfo) {
      return;
    }
    var native = getAppUpdateNative();
    if (!native) {
      return;
    }
    var accepted = false;
    try {
      accepted = native.downloadAndInstall(appUpdateInfo.apkUrl, appUpdateInfo.sha256);
    } catch (err) {
      accepted = false;
    }
    if (!accepted) {
      setAppUpdateStatus(tr("updateError"), true);
      return;
    }
    setAppUpdateBusy(true);
    setAppUpdateStatus(tr("updatePreparing"), false);
  }

  window.__encorebellUpdateEvent = function (payload) {
    var data = payload;
    if (typeof payload === "string") {
      try {
        data = JSON.parse(payload);
      } catch (err) {
        return;
      }
    }
    if (!data || !data.status) {
      return;
    }
    if (data.status === "downloading") {
      setAppUpdateBusy(true);
      var percent = parseInt(data.percent, 10);
      if (!isFinite(percent)) {
        percent = 0;
      }
      if (percent < 0) percent = 0;
      if (percent > 100) percent = 100;
      setAppUpdateStatus(tr("updateDownloading", { value: percent }), false);
    } else if (data.status === "permission") {
      setAppUpdateBusy(false);
      setAppUpdateStatus(tr("updatePermission"), false);
    } else if (data.status === "installer") {
      setAppUpdateBusy(false);
      setAppUpdateStatus(tr("updateInstaller"), false);
    } else if (data.status === "error") {
      setAppUpdateBusy(false);
      setAppUpdateStatus(tr("updateError"), true);
    }
  };

  function checkForAppUpdate() {
    if (!getAppUpdateNative()) {
      return;
    }
    if (typeof fetch !== "function") {
      return;
    }
    fetch(APP_UPDATE_MANIFEST_URL + "?t=" + Date.now())
      .then(function (response) {
        if (!response || !response.ok) {
          throw new Error("update manifest status");
        }
        return response.json();
      })
      .then(function (data) {
        if (!isValidAppUpdateManifest(data)) {
          return;
        }
        var versionCode = parseInt(data.versionCode, 10);
        if (versionCode <= getAppNativeVersionCode()) {
          return;
        }
        if (appUpdateWasDismissed(versionCode)) {
          return;
        }
        showAppUpdateModal({
          versionCode: versionCode,
          versionName: typeof data.versionName === "string" ? data.versionName : "",
          apkUrl: String(data.apkUrl).trim(),
          sha256: String(data.sha256).trim().toLowerCase()
        });
      })
      .catch(function () {
        // 네트워크가 없거나 확인에 실패하면 조용히 지나갑니다(다음 실행에서 다시 확인).
      });
  }

  // 안드로이드 앱에서만 시작 후 잠시 뒤에 새 버전을 확인합니다.
  if (getAppUpdateNative()) {
    window.setTimeout(checkForAppUpdate, 1200);
  }
})();
