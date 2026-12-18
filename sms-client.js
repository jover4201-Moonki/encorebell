// 공연·방청 준비 안내 — 문자(SMS) 수신 번호 등록 클라이언트
// 일반 script로 로드합니다(push-client.js 뒤). 모듈 import를 쓰지 않습니다.
//
// 지켜야 할 원칙(요구사항):
//  - 전화번호는 이 화면에서 사용자가 직접 입력합니다(채팅/외부 전달 아님).
//  - 서버 조회 응답은 마스킹 번호/등록여부/준비여부만 사용하고, 전체 번호를 화면에 다시 쓰지 않습니다.
//  - 실제 검증 전에는 '인증됨'으로 표시하지 않습니다(verified 는 항상 false 로 다룸).
//  - 서버 설정(활성화 값·키·발신번호)이 준비되지 않으면 시험 발송 버튼을 비활성(준비 중)으로 둡니다.
//  - 실제 문자 발송은 서버가 설정 완비일 때만 수행하며, 이 클라이언트는 가짜 성공을 표시하지 않습니다.
//  - 지금은 어떤 문자도 발송하지 않습니다(서버 설정이 없으므로 버튼 비활성).
//  - 사용자·서버 문자열은 textContent 로만 넣습니다(innerHTML 삽입 금지).
//  - 등록/해제는 같은 Origin 의 /api/sms/subscription (POST/DELETE) 만 호출합니다.

(function () {
  "use strict";

  function getEl(id) {
    return document.getElementById(id);
  }

  function setText(id, text) {
    var el = getEl(id);
    if (el) {
      el.textContent = text;
    }
  }

  function setDisabled(id, disabled) {
    var el = getEl(id);
    if (el) {
      el.disabled = !!disabled;
    }
  }

  // GitHub Pages 같은 정적 공개 호스팅에서는 서버 문자 API가 없으므로 호출하지 않습니다.
  function isStaticPublicHosting() {
    var loc = window.location || {};
    return /\.github\.io$/i.test(loc.hostname || "") || /^\/(boreogallae|encorebell)\//i.test(loc.pathname || "");
  }

  function staticPublicMessage() {
    return "이 공개 주소에서는 문자 알림을 지원하지 않습니다.";
  }

  // 서버 준비 여부에 따라 시험 발송 버튼을 켜고 끕니다(준비 전에는 항상 비활성).
  function setTestEnabled(enabled) {
    setDisabled("sms-test", !enabled);
  }

  function fetchJson(path, options) {
    var opts = options || {};
    var headers = { Accept: "application/json" };
    if (opts.body) {
      headers["Content-Type"] = "application/json";
    }
    return fetch(path, {
      method: opts.method || "GET",
      credentials: "same-origin",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          return { status: res.status, data: data };
        });
    });
  }

  function renderStatus(data) {
    if (!data || typeof data !== "object") {
      setText("sms-status", "문자 서비스를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      setTestEnabled(false);
      setText("sms-meta", "");
      return;
    }

    // 준비 여부(ready)에 따라 시험 버튼을 결정합니다. ready 가 아니면 항상 비활성.
    setTestEnabled(!!data.ready && !!data.registered);

    // 마스킹 번호 + 동의 시각 + 준비 상태를 분리 표기합니다.
    var metaParts = [];
    if (data.registered && data.maskedPhone) {
      metaParts.push("등록된 번호: " + data.maskedPhone);
    } else {
      metaParts.push("등록된 번호 없음");
    }
    if (data.registered && data.consentAt) {
      metaParts.push("수신 동의: " + formatConsent(data.consentAt));
    }
    setText("sms-meta", metaParts.join(" · "));
    setText("sms-status", data.ready ? "" : "현재 문자 발송을 이용할 수 없습니다.");
  }

  function formatConsent(value) {
    if (!value) return "";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    try {
      return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
    } catch (err) {
      return String(value);
    }
  }

  function refresh() {
    return fetchJson("/api/sms/subscription")
      .then(function (result) {
        if (result && result.status >= 200 && result.status < 300 && result.data && result.data.ok) {
          renderStatus(result.data);
        } else if (result && result.status === 401) {
          setText("sms-status", "이 화면은 본인 전용이며 본인 확인이 필요합니다.");
          setTestEnabled(false);
        } else if (result && result.status === 503) {
          setText("sms-status", "문자 기능을 현재 사용할 수 없습니다.");
          setTestEnabled(false);
        } else {
          setText(
            "sms-status",
            "현재 문자 발송을 이용할 수 없습니다."
          );
          setTestEnabled(false);
        }
      })
      .catch(function () {
        setText(
          "sms-status",
          "현재 문자 발송을 이용할 수 없습니다."
        );
        setTestEnabled(false);
      });
  }

  function save(button) {
    if (isStaticPublicHosting()) {
      setText("sms-status", staticPublicMessage());
      return;
    }
    var phoneEl = getEl("sms-phone");
    var consentEl = getEl("sms-consent");
    var phone = phoneEl ? phoneEl.value : "";
    var consent = !!(consentEl && consentEl.checked);

    if (!consent) {
      setText("sms-status", "문자 수신에 동의해 주세요.");
      return;
    }
    if (!phone || !phone.replace(/[^0-9]/g, "")) {
      setText("sms-status", "휴대폰 번호를 입력해 주세요.");
      return;
    }

    button.disabled = true;
    setText("sms-status", "전화번호를 저장하는 중입니다.");
    fetchJson("/api/sms/subscription", { method: "POST", body: { phone: phone, consent: true } })
      .then(function (result) {
        if (result.status >= 200 && result.status < 300 && result.data && result.data.ok) {
          renderStatus(result.data);
        } else if (result.data && result.data.reason === "invalid_phone") {
          setText("sms-status", "한국 휴대폰(010) 번호만 등록할 수 있습니다. 번호를 확인해 주세요.");
        } else if (result.data && result.data.reason === "consent_required") {
          setText("sms-status", "수신 동의가 필요합니다.");
        } else if (result.status === 401) {
          setText("sms-status", "본인 확인이 필요해 저장하지 못했습니다.");
        } else if (result.status === 503) {
          setText("sms-status", "문자 기능을 현재 사용할 수 없습니다.");
        } else {
          setText("sms-status", "전화번호를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
      })
      .catch(function () {
        setText("sms-status", "전화번호를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      })
      .then(function () {
        button.disabled = false;
        if (phoneEl) phoneEl.value = "";
      });
  }

  function remove(button) {
    if (isStaticPublicHosting()) {
      setText("sms-status", staticPublicMessage());
      return;
    }
    button.disabled = true;
    setText("sms-status", "등록을 해제하는 중입니다.");
    fetchJson("/api/sms/subscription", { method: "DELETE" })
      .then(function (result) {
        if (result.status >= 200 && result.status < 300 && result.data && result.data.ok) {
          setText("sms-status", "등록한 전화번호와 수신 동의를 삭제했습니다. 이제 문자를 받지 않습니다.");
          var consentEl = getEl("sms-consent");
          if (consentEl) consentEl.checked = false;
        } else if (result.status === 401) {
          setText("sms-status", "본인 확인이 필요해 해제하지 못했습니다.");
        } else if (result.status === 503) {
          setText("sms-status", "문자 기능을 현재 사용할 수 없습니다.");
        } else {
          setText("sms-status", "등록을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
      })
      .catch(function () {
        setText("sms-status", "등록을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      })
      .then(function () {
        button.disabled = false;
        refresh();
      });
  }

  function testSend(button) {
    if (isStaticPublicHosting()) {
      setText("sms-status", staticPublicMessage());
      return;
    }
    button.disabled = true;
    setText("sms-status", "문자 시험 발송을 준비하는 중입니다.");
    fetchJson("/api/sms/test", { method: "POST", body: {} })
      .then(function (result) {
        var data = result.data || {};
        if (result.status >= 200 && result.status < 300 && data.ok) {
          // provider 접수까지만입니다. 실제 수신은 사용자가 직접 확인해야 하며 verified 로 표시하지 않습니다.
          setText(
            "sms-status",
            "문자 시험 발송을 요청했습니다. 휴대폰에서 수신을 확인해 주세요."
          );
        } else if (data.code === "sms_not_configured" || result.status === 503) {
          setText(
            "sms-status",
            "문자 발송은 아직 준비 중입니다. 전화번호 저장은 가능합니다."
          );
        } else if (data.code === "no_subscription" || result.status === 404) {
          setText("sms-status", "등록된 번호가 없어 시험 발송을 하지 않았습니다. 먼저 번호를 저장해 주세요.");
        } else if (data.code === "cooldown" || result.status === 429) {
          setText("sms-status", "시험 발송은 60초에 한 번만 가능합니다. 잠시 후 다시 시도해 주세요.");
        } else {
          setText(
            "sms-status",
            (data.message ? data.message + " " : "") +
              "문자 서비스가 발송을 접수하지 못했습니다(가짜 성공 표시 안 함)."
          );
        }
      })
      .catch(function () {
        setText("sms-status", "현재 문자 발송을 이용할 수 없습니다.");
      })
      .then(function () {
        button.disabled = false;
        refresh();
      });
  }

  function init() {
    var saveBtn = getEl("sms-save");
    var removeBtn = getEl("sms-remove");
    var testBtn = getEl("sms-test");

    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        save(saveBtn);
      });
    }
    if (removeBtn) {
      removeBtn.addEventListener("click", function () {
        remove(removeBtn);
      });
    }
    if (testBtn) {
      testBtn.addEventListener("click", function () {
        testSend(testBtn);
      });
    }

    if (isStaticPublicHosting()) {
      setText("sms-status", staticPublicMessage());
      setTestEnabled(false);
      setDisabled("sms-save", true);
      setDisabled("sms-remove", true);
      return;
    }

    // 보안 컨텍스트가 아니면 서버 조회 없이 준비 중으로 표시합니다.
    var secure =
      window.isSecureContext ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!secure) {
      setText("sms-status", "지금은 문자 기능을 사용할 수 없습니다. 보안 연결이 된 주소에서 다시 시도해 주세요.");
      setTestEnabled(false);
      return;
    }
    setTestEnabled(false);
    // 2026-12-18 A-5: 문자 API가 없는 정적 파일 서버면 조회하지 않아 404 오류가 남지 않습니다.
    var staticProbe =
      window.GuideStaticHost && typeof window.GuideStaticHost.probe === "function"
        ? window.GuideStaticHost.probe()
        : Promise.resolve(false);
    staticProbe.then(function (isStatic) {
      if (isStatic) {
        setText("sms-status", "현재 문자 발송을 이용할 수 없습니다.");
        setTestEnabled(false);
        return;
      }
      refresh();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
