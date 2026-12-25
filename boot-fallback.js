// 2026-12-17 P0: 로딩이 길어지거나 자료를 불러오지 못했을 때를 앱 초기화와 별개로 안내합니다.
// - 긴 로딩: "잠시만 기다려 주세요. 창을 닫지 않아도 됩니다."
// - 실패: 원인 안내 + 다시 시도 + 공식 출처 링크
// - 실행 중 오류: 화면을 막지 않는 안내 막대(한 번만)
(function () {
  "use strict";

  var TEXT = {
    ko: {
      slow: "잠시만 기다려 주세요. 창을 닫지 않아도 됩니다.",
      error: "행사 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      partial: "일부 정보를 표시하지 못했습니다. 다시 시도해 주세요.",
      retry: "다시 시도",
      sources: "공식 출처 보기"
    },
    en: {
      slow: "Just a moment, please. You can keep this window open.",
      error: "Couldn't load the event information. Please try again in a moment.",
      partial: "Some information couldn't be shown. Please try again.",
      retry: "Try again",
      sources: "View official sources"
    },
    ja: {
      slow: "しばらくお待ちください。この画面は閉じなくて大丈夫です。",
      error: "イベント情報を読み込めませんでした。しばらくしてからもう一度お試しください。",
      partial: "一部の情報を表示できませんでした。もう一度お試しください。",
      retry: "再試行",
      sources: "公式出典を見る"
    },
    zh: {
      slow: "请稍候，无需关闭此窗口。",
      error: "无法加载活动信息。请稍后重试。",
      partial: "部分信息无法显示。请重试。",
      retry: "重试",
      sources: "查看官方来源"
    }
  };

  var SOURCES = [
    ["NOL 티켓", "https://nol.yanolja.com/ticket/"],
    ["YES24 티켓", "https://ticket.yes24.com/"],
    ["KBS 방청 안내", "https://fun.kbs.co.kr/"],
    ["SBS 프로그램", "https://programs.sbs.co.kr/"]
  ];

  function currentLang() {
    try {
      var stored = window.sessionStorage.getItem("guide-language");
      return stored && TEXT[stored] ? stored : "ko";
    } catch (err) {
      return "ko";
    }
  }

  function t(key) {
    var dict = TEXT[currentLang()] || TEXT.ko;
    return dict[key] || TEXT.ko[key] || "";
  }

  function localizeSkeleton() {
    var nodes = document.querySelectorAll("#app-skeleton [data-boot-text]");
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute("data-boot-text");
      if (key === "retry" || key === "sources") {
        node.textContent = t(key);
      } else if (key === "slow" || key === "error") {
        node.textContent = t(key);
      }
    });
  }

  function bindRetry() {
    var buttons = document.querySelectorAll(".sk-retry, .app-error-retry");
    Array.prototype.forEach.call(buttons, function (btn) {
      if (btn.__encorebellRetryBound) {
        return;
      }
      btn.__encorebellRetryBound = true;
      btn.addEventListener("click", function () {
        try {
          window.location.reload();
        } catch (err) {
          window.location.href = window.location.href;
        }
      });
    });
  }

  function showLoadFailure() {
    var skeleton = document.getElementById("app-skeleton");
    if (!skeleton) {
      return;
    }
    skeleton.hidden = false;
    skeleton.classList.add("is-error");
    document.documentElement.classList.add("app-loading");
  }

  var bannerShown = false;
  function showRuntimeBanner() {
    if (bannerShown || !document.body || document.documentElement.classList.contains("app-loading")) {
      return;
    }
    bannerShown = true;
    var banner = document.createElement("div");
    banner.className = "app-error-banner";
    banner.id = "app-error-banner";
    banner.setAttribute("role", "alert");
    var text = document.createElement("p");
    text.className = "app-error-banner-text";
    text.textContent = t("partial");
    banner.appendChild(text);
    var retry = document.createElement("button");
    retry.type = "button";
    retry.className = "app-error-retry";
    retry.textContent = t("retry");
    banner.appendChild(retry);
    var details = document.createElement("details");
    details.className = "app-error-sources";
    var summary = document.createElement("summary");
    summary.textContent = t("sources");
    details.appendChild(summary);
    var ul = document.createElement("ul");
    SOURCES.forEach(function (pair) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = pair[1];
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = pair[0];
      li.appendChild(a);
      ul.appendChild(li);
    });
    details.appendChild(ul);
    banner.appendChild(details);
    document.body.insertBefore(banner, document.body.firstChild);
    bindRetry();
  }

  function isFatalTarget(target) {
    if (!target || target === window) {
      return true;
    }
    var tag = target.tagName ? String(target.tagName).toUpperCase() : "";
    return tag === "SCRIPT" || tag === "LINK";
  }

  function onError(ev) {
    if (ev && ev.target && ev.target !== window && !isFatalTarget(ev.target)) {
      return;
    }
    if (document.documentElement.classList.contains("app-loading")) {
      showLoadFailure();
    } else {
      showRuntimeBanner();
    }
  }

  function onRejection() {
    if (document.documentElement.classList.contains("app-loading")) {
      showLoadFailure();
    } else {
      showRuntimeBanner();
    }
  }

  function init() {
    localizeSkeleton();
    bindRetry();
    // events.js 등 자료 스크립트가 이 스크립트보다 먼저 실패하면 error 이벤트를 놓칠 수 있으므로
    // 첫 진입 시 자료 존재 여부를 한 번 확인합니다(가짜 자료를 만들지 않고 실패 안내만 표시).
    if (
      document.documentElement.classList.contains("app-loading") &&
      typeof window.EVENTS === "undefined"
    ) {
      showLoadFailure();
    }
    window.setTimeout(function () {
      var skeleton = document.getElementById("app-skeleton");
      if (skeleton && document.documentElement.classList.contains("app-loading")) {
        skeleton.classList.add("is-slow");
      }
    }, 1200);
    window.setTimeout(function () {
      var skeleton = document.getElementById("app-skeleton");
      if (skeleton && document.documentElement.classList.contains("app-loading")) {
        skeleton.classList.add("is-timeout");
      }
    }, 15000);
  }

  window.addEventListener("error", onError, true);
  window.addEventListener("unhandledrejection", onRejection);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
