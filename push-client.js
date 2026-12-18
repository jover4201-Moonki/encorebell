// 공연·방청 준비 안내 — 휴대폰 푸시 준비 클라이언트
// 일반 script로 로드합니다(app.js 뒤). 모듈 import를 쓰지 않습니다.
//
// 지켜야 할 원칙(요구사항):
//  - HTTPS와 localhost에서만 ServiceWorker/PushManager API를 사용합니다.
//  - Notification.requestPermission() 은 버튼 클릭에서만 호출합니다(자동 요청 금지).
//  - 흐름: 지원 확인 → 서버 공개키 조회 → SW 등록 → pushManager.subscribe → 서버 저장.
//  - 이미 등록된 경우 조회, 해제 버튼은 unsubscribe + 서버 삭제.
//  - 실제 테스트 발송은 /api/push/test 로 본인 구독에만 요청합니다.
//    성공 응답은 "서버 전송 접수, 휴대폰 수신 확인 필요"로 표시합니다.
//  - backend 미실행 / HTTPS 미연결이면 가짜 등록 성공을 표시하지 않고 명확한 미연결로 표시합니다.
//  - API가 없는 단순 정적 Python 서버에서는 가짜 등록 성공을 하지 않습니다.
//  - 사용자·서버 문자열은 textContent 로만 넣습니다(innerHTML 삽입 금지).

(function () {
  "use strict";

  var state = {
    swRegistration: null,
    publicKey: null,
    measured: false,
    supported: false,
    secure: false,
    serverAvailable: false,
    staticPublic: false
  };

  // 상태 라벨(화면에 실제 갱신 표시). 초기값은 HTML의 '준비 중' 그대로입니다.
  var STATE_LABELS = {
    unsupported: "이 브라우저에서 지원 안 함",
    insecure: "알림 사용 불가",
    permissionBlocked: "알림 권한 차단됨",
    permissionDefault: "알림 권한 대기",
    unregistered: "미등록",
    registering: "등록 중",
    confirmed: "등록 확인",
    registerFailed: "등록 실패",
    confirmFailed: "확인 실패 (미등록)",
    unregistering: "해제 중",
    unregistered_done: "등록 해제됨",
    unregisterFailed: "해제 실패",
    serverUnreachable: "알림 서비스 연결 안 됨",
    staticPublic: "공개 주소에서는 알림 미지원",
    unknown: "상태 미확인"
  };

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

  // 진행 중인 조작(등록/해제/시험/재확인)을 표시해 중복 조작을 막습니다.
  var busy = false;
  var favoritesSyncTimer = null;
  var favoritesSyncInFlight = false;
  var favoritesSyncQueued = false;

  var ACTION_BUTTONS = ["push-subscribe", "push-unsubscribe", "push-test", "push-recheck"];

  function setBusy(value) {
    busy = !!value;
    for (var i = 0; i < ACTION_BUTTONS.length; i += 1) {
      setDisabled(ACTION_BUTTONS[i], busy);
    }
  }

  // 오류는 원문(message/stack/URL/endpoint/키/쿠키) 대신 '단계 + HTTP 코드 + 안전한 오류 이름'만 노출합니다.
  function safeErrorName(err) {
    var name = err && err.name ? String(err.name) : "";
    var safeNames = [
      "SecurityError",
      "NotAllowedError",
      "AbortError",
      "NotSupportedError",
      "InvalidStateError"
    ];
    if (safeNames.indexOf(name) !== -1) {
      return name;
    }
    return "원인 미확인";
  }

  // 안내 문구에 붙일 안전한 오류 표기.
  //  - 허용된 오류 이름은 "(SecurityError)" 처럼 덧붙입니다.
  //  - 원인이 확인되지 않은 경우에도 **사용자에게 '원인 미확인' 안내가 남도록** 반드시 표기합니다.
  //    (원문 message/stack/URL/endpoint/키는 절대 넣지 않습니다.)
  function errorNameSuffix(name) {
    if (name && name !== "원인 미확인") {
      return " (" + name + ")";
    }
    return " (원인 미확인)";
  }

  function permissionLabel(permission) {
    if (permission === "granted") return "허용";
    if (permission === "denied") return "차단";
    if (permission === "default") return "기본(미응답)";
    return "알 수 없음";
  }

  // 상태 진단: 권한/ServiceWorker/Push 지원 여부, HTTPS 만 표시합니다(비밀·식별 정보 없음).
  function renderDiagnostics() {
    if (!getEl("push-diag")) {
      return;
    }
    var parts = [
      "진단: 알림 권한 " + permissionLabel(getNotificationPermission()),
      "ServiceWorker " + (hasServiceWorker() ? "지원" : "미지원"),
      "Push " + (hasPushManager() ? "지원" : "미지원"),
      "보안(HTTPS) " + (isSecureContext() ? "예" : "아니오")
    ];
    setText("push-diag", parts.join(" · "));
  }

  function setPushState(stateKey) {
    var label = STATE_LABELS[stateKey];
    if (label) {
      setText("push-state", label);
    }
    renderDiagnostics();
  }

  function hasServiceWorker() {
    return typeof navigator !== "undefined" && "serviceWorker" in navigator;
  }

  function hasPushManager() {
    return typeof window !== "undefined" && "PushManager" in window;
  }

  function getNotificationPermission() {
    if (typeof window === "undefined" || typeof window.Notification === "undefined") {
      return "unsupported";
    }
    return window.Notification.permission;
  }

  // 마지막 조작 결과를 기억해 재조회(refreshStatus)가 덮지 않게 합니다.
  var lastActionLocked = false;

  function reportStatus(stateKey, message) {
    setPushState(stateKey);
    setText("push-status", message);
  }

  function lockStatus(stateKey, message) {
    lastActionLocked = true;
    reportStatus(stateKey, message);
  }

  // 서버 상태 재조회가 잠긴 상태를 덮지 않을 때만 상태 라벨을 훔쳐보기 갱신합니다.
  function adoptServerState(subscribed) {
    if (lastActionLocked) {
      return;
    }
    if (subscribed) {
      reportStatus(
        "confirmed",
        "이 기기에 알림이 등록되어 있습니다."
      );
    } else {
      if (state.secure && state.supported && getNotificationPermission() === "denied") {
        reportStatus(
          "permissionBlocked",
          "알림 권한이 차단되어 있어 등록할 수 없습니다. 브라우저 주소창의 자물쇠/알림 설정에서 이 사이트 알림을 ‘허용’으로 바꾼 뒤 다시 눌러 주세요."
        );
      } else {
        reportStatus(
          "unregistered",
          "아직 등록되지 않았습니다. 위 버튼으로 이 기기를 등록할 수 있습니다."
        );
      }
    }
  }

  // GitHub Pages 같은 정적 공개 호스팅에서는 서버 알림 API가 없으므로 호출하지 않습니다.
  function isStaticPublicHosting() {
    var loc = window.location || {};
    return /\.github\.io$/i.test(loc.hostname || "") || /^\/(boreogallae|encorebell)\//i.test(loc.pathname || "");
  }

  // 2026-12-18 A-5: 알림 API 가 없는 정적 파일 서버(예: python -m http.server)에서는
  // 서버 상태 조회를 아예 하지 않아 404 오류가 콘솔에 남지 않게 합니다.
  // 별도 API 파일 대신, 이미 있는 정적 파일(manifest)의 응답 헤더만 확인합니다(오류 없음).
  // SSH 로컬 미리보기·파일로 열기에서도 안전합니다.
  var staticServerProbe = null;
  function probeStaticFileServer() {
    if (staticServerProbe) {
      return staticServerProbe;
    }
    staticServerProbe = fetch("manifest.webmanifest", {
      method: "HEAD",
      credentials: "same-origin",
      cache: "no-store"
    })
      .then(function (res) {
        var server = (res.headers.get("Server") || "") + "";
        return /SimpleHTTP|Python\/|Simple\s*HTTP/i.test(server);
      })
      .catch(function () {
        // 응답 헤더를 볼 수 없으면(파일로 열기 등) 정적 서버로 봅니다.
        return true;
      });
    return staticServerProbe;
  }

  // 정적 파일 서버 판단을 서로 공유합니다(A-5). sms-client 도 이 값을 함께 씁니다.
  window.GuideStaticHost = {
    probe: function () {
      return probeStaticFileServer();
    }
  };

  function staticPublicMessage() {
    return "이 공개 주소에서는 휴대폰 알림 등록을 지원하지 않습니다.";
  }

  // 현재 페이지가 보안 컨텍스트(HTTPS 또는 localhost)인지 판단합니다.
  function isSecureContext() {
    if (window.isSecureContext) {
      return true;
    }
    var host = window.location.hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  }

  function pushSupported() {
    return (
      isSecureContext() &&
      typeof window.Notification !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    );
  }

  // 서버 공개키 조회. 실패하면 null을 돌려주고 미연결로 표시합니다.
  function fetchPublicKey() {
    return fetch("/api/push/public-key", {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    })
      .then(function (res) {
        if (!res.ok) {
          throw new Error("public-key " + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        if (data && data.ok && typeof data.publicKey === "string") {
          state.publicKey = data.publicKey;
          state.serverAvailable = true;
          return data.publicKey;
        }
        throw new Error("invalid public key response");
      });
  }

  // ServiceWorker 등록 자체만 수행합니다(활성화 대기는 호출부에서).
  //  - 등록에 실패하면 캐시하지 않습니다(다음 재시도 가능).
  function ensureRegistration() {
    if (state.swRegistration) {
      return Promise.resolve(state.swRegistration);
    }
    return navigator.serviceWorker.register("push-sw.js", { scope: "./" }).then(function (registration) {
      state.swRegistration = registration;
      return registration;
    });
  }

  // 등록의 active 워커가 준비될 때까지 기다립니다(MDN: pushManager.subscribe 는 active 이후에만 호출).
  //  - active 가 이미 있으면 즉시 재사용합니다.
  //  - 없으면 navigator.serviceWorker.ready 또는 statechange 로 대기하되, 제한 시간(12초)을 둡니다.
  //  - '무기한 등록 중'을 만들지 않습니다. ready 는 거부되지 않으므로 타임아웃 경합으로 중단합니다.
  function awaitActivation(registration) {
    if (registration && registration.active) {
      return Promise.resolve(registration);
    }
    var TIMEOUT_MS = 12000;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = null;
      var worker = registration && (registration.installing || registration.waiting);

      function cleanup() {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        if (worker && worker.removeEventListener) {
          worker.removeEventListener("statechange", onStateChange);
        }
      }

      function done() {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve(registration);
      }

      function fail() {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        var err = new Error("service worker activation timeout");
        err.name = "AbortError";
        reject(err);
      }

      function onStateChange() {
        var w = registration && (registration.active || registration.waiting || registration.installing);
        if ((w && w.state === "activated") || (registration && registration.active)) {
          done();
        }
      }

      timer = setTimeout(fail, TIMEOUT_MS);
      if (worker && worker.addEventListener) {
        worker.addEventListener("statechange", onStateChange);
      }
      // ready 는 active 가 생기면 resolve 되며 거부되지 않습니다(타임아웃과 경합).
      if (navigator.serviceWorker && navigator.serviceWorker.ready && typeof navigator.serviceWorker.ready.then === "function") {
        navigator.serviceWorker.ready.then(function () {
          if (registration && registration.active) {
            done();
          }
        });
      }
      // 이미 active 인 경우(경합) 즉시 완료.
      if (registration && registration.active) {
        done();
      }
    });
  }

  // 활성 워커가 준비된 registration 을 돌려줍니다(등록 클릭 흐름에서만 사용).
  //  - 등록/활성화 대기 실패 시 캐시를 비워 다음 재시도가 막히지 않게 합니다.
  function registerServiceWorker() {
    return ensureRegistration()
      .then(awaitActivation)
      .catch(function (err) {
        state.swRegistration = null;
        throw err;
      });
  }

  // VAPID 공개키(base64url)를 Uint8Array로 변환합니다.
  //  - window.atob 을 우선 사용하되, 없으면 전역 atob 로 대체합니다.
  function urlBase64ToUint8Array(base64String) {
    var padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    var decode = (typeof window !== "undefined" && window.atob) || (typeof atob !== "undefined" ? atob : null);
    if (!decode) {
      throw new Error("base64 decoder unavailable");
    }
    var raw = decode(base64);
    var output = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i += 1) {
      output[i] = raw.charCodeAt(i);
    }
    return output;
  }

  function existingSubscription() {
    return ensureRegistration().then(function (registration) {
      return registration.pushManager.getSubscription();
    });
  }

  function sendSubscriptionToServer(subscription) {
    var json = subscription.toJSON ? subscription.toJSON() : subscription;
    return fetch("/api/push/subscribe", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: json })
    }).then(function (res) {
      return res.json().then(function (data) {
        return { status: res.status, data: data };
      });
    });
  }

  function collectFavoritesPayload() {
    if (typeof window.guideGetFavoriteSyncPayload !== "function") {
      return null;
    }
    try {
      var payload = window.guideGetFavoriteSyncPayload();
      return payload && typeof payload === "object" ? payload : null;
    } catch (err) {
      return null;
    }
  }

  // 찜한 행사·방청 안내 목록을 알림 서버에 동기화합니다(등록된 기기에서만 저장됨).
  // 실패해도 찜 기능은 막지 않고, 다음 찜 변경·페이지 열기 때 다시 시도합니다.
  function syncFavoritesNow() {
    if (state.staticPublic || !state.secure) {
      return Promise.resolve(false);
    }
    if (favoritesSyncInFlight) {
      favoritesSyncQueued = true;
      return Promise.resolve(false);
    }
    var payload = collectFavoritesPayload();
    if (!payload) {
      return Promise.resolve(false);
    }
    favoritesSyncInFlight = true;
    return fetch("/api/push/favorites", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            return { status: res.status, data: data };
          });
      })
      .then(function (result) {
        return !!(result.status >= 200 && result.status < 300 && result.data && result.data.ok);
      })
      .catch(function () {
        return false;
      })
      .then(function (ok) {
        favoritesSyncInFlight = false;
        if (favoritesSyncQueued) {
          favoritesSyncQueued = false;
          syncFavoritesNow();
        }
        return ok;
      });
  }

  function scheduleFavoritesSync() {
    if (state.staticPublic || !state.secure) {
      return;
    }
    if (favoritesSyncTimer !== null) {
      clearTimeout(favoritesSyncTimer);
    }
    favoritesSyncTimer = setTimeout(function () {
      favoritesSyncTimer = null;
      syncFavoritesNow();
    }, 350);
  }

  function subscribe(button) {
    if (busy) {
      return;
    }
    if (state.staticPublic) {
      reportStatus("staticPublic", staticPublicMessage());
      return;
    }
    if (!state.secure) {
      lockStatus(
        "insecure",
        "지금은 알림을 등록할 수 없습니다. 보안 연결이 된 주소에서 다시 시도해 주세요."
      );
      return;
    }
    if (!state.supported) {
      lockStatus(
        "unsupported",
        "이 브라우저에서는 휴대폰 알림 기능을 사용할 수 없습니다. 안드로이드 Chrome 등 지원 브라우저에서 열어 주세요."
      );
      return;
    }
    setBusy(true);
    setPushState("registering");
    setText("push-status", "휴대폰 푸시 등록을 시도하는 중입니다.");

    var step = "권한 요청";
    // 권한 요청은 이 클릭 안에서만 일어납니다.
    window.Notification.requestPermission()
      .then(function (permission) {
        if (permission !== "granted") {
          lockStatus(
            "permissionBlocked",
            "알림 권한이 허용되지 않아 등록하지 않았습니다(현재 권한: " +
              permissionLabel(permission) +
              "). 브라우저 주소창의 알림 설정에서 이 사이트 알림을 ‘허용’으로 바꾼 뒤 다시 눌러 주세요."
          );
          return null;
        }
        step = "서버 공개키 조회";
        return fetchPublicKey()
          .then(function (publicKey) {
            step = "알림 서비스 등록";
            return registerServiceWorker().then(function (registration) {
              step = "푸시 구독 생성";
              return registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey)
              });
            });
          })
          .then(function (subscription) {
            step = "서버 저장";
            return sendSubscriptionToServer(subscription);
          });
      })
      .then(function (result) {
        if (!result) {
          return null;
        }
        if (!(result.status >= 200 && result.status < 300 && result.data && result.data.ok)) {
          var reason = "";
          if (result.status === 401 || result.status === 403) {
            reason = "이 화면은 본인 전용이라 이 기기 등록이 거절되었습니다. 본인 확인 후 다시 시도해 주세요.";
          } else {
            reason = "알림 등록을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.";
          }
          lockStatus("registerFailed", "등록 실패 — " + reason);
          return null;
        }
        // 서버 POST 성공 뒤 서버 GET 으로 저장을 확인해야 '등록 확인'을 표시합니다.
        step = "서버 저장 확인";
        return fetch("/api/push/status", {
          method: "GET",
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        })
          .then(function (res) {
            if (!res.ok) {
              throw new Error("status " + res.status);
            }
            return res.json();
          })
          .then(function (data) {
            if (data && data.subscribed) {
              lockStatus(
                "confirmed",
                "이 기기에 알림을 등록했습니다."
              );
              syncFavoritesNow();
            } else {
              lockStatus(
                "confirmFailed",
                "등록을 확인하지 못했습니다. ‘다시 확인’을 눌러 주세요."
              );
            }
          });
      })
      .catch(function () {
        lockStatus("registerFailed", "등록에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      })
      .then(function () {
        setBusy(false);
      });
  }

  function unsubscribe(button) {
    if (busy) {
      return;
    }
    if (state.staticPublic) {
      reportStatus("staticPublic", staticPublicMessage());
      return;
    }
    setBusy(true);
    setPushState("unregistering");
    setText("push-status", "휴대폰 푸시 등록을 해제하는 중입니다.");
    existingSubscription()
      .then(function (subscription) {
        var localDone = subscription ? subscription.unsubscribe() : Promise.resolve(true);
        return localDone.then(function () {
          return fetch("/api/push/unsubscribe", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({})
          });
        });
      })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            return { status: res.status, data: data };
          });
      })
      .then(function (result) {
        if (result.status >= 200 && result.status < 300 && result.data && result.data.ok) {
          lockStatus("unregistered_done", "이 기기의 푸시 등록을 해제했습니다.");
        } else {
          lockStatus(
            "unregisterFailed",
            "등록을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요."
          );
        }
      })
      .catch(function (err) {
        lockStatus(
          "unregisterFailed",
          "등록을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
      })
      .then(function () {
        setBusy(false);
      });
  }

  function testSend(button) {
    if (busy) {
      return;
    }
    if (state.staticPublic) {
      reportStatus("staticPublic", staticPublicMessage());
      return;
    }
    setBusy(true);
    setText("push-status", "테스트 알림을 보내는 중입니다.");
    fetch("/api/push/test", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            return { status: res.status, data: data };
          });
      })
      .then(function (result) {
        if (result.status >= 200 && result.status < 300 && result.data && result.data.ok) {
          // 서버가 전송을 접수한 것까지만 보장합니다. 휴대폰 수신은 사용자가 직접 확인해야 합니다.
          lockStatus(
            "confirmed",
            "테스트 알림을 보냈습니다. 휴대폰에 도착했는지 확인해 주세요."
          );
        } else {
          lockStatus("unknown", "테스트 알림을 보내지 못했습니다. 이 기기 등록 상태를 확인해 주세요.");

        }
      })
      .catch(function () {
        lockStatus(
          "unknown",
          "테스트 알림을 보내지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
      })
      .then(function () {
        setBusy(false);
      });
  }

  // 읽기 전용 상태 재확인: SW 새 등록/permission 요청/실 발송을 하지 않습니다.
  function recheck() {
    if (busy) {
      return;
    }
    if (state.staticPublic) {
      reportStatus("staticPublic", staticPublicMessage());
      return;
    }
    setBusy(true);
    lastActionLocked = false;
    setText("push-status", "알림 상태를 다시 확인하는 중입니다.");
    probeStaticFileServer().then(function (isStatic) {
      if (isStatic) {
        state.serverAvailable = false;
        reportStatus("serverUnreachable", "잠시 후 다시 확인해 주세요.");
        setBusy(false);
        return;
      }
      refreshStatus().then(function () {
        setBusy(false);
      });
    });
  }

  // 서버에 이 기기 구독이 있는지 조회해 상태 문구를 갱신합니다.
  //  - 마지막 조작(성공/실패) 안내가 있으면 덮지 않습니다.
  function refreshStatus() {
    return fetch("/api/push/status", {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    })
      .then(function (res) {
        if (!res.ok) {
          throw new Error("status " + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        state.serverAvailable = true;
        // 서버 조회는 시작 시 잠금을 풀어 두었으므로, 여기서는 최신 서버 상태를 반영합니다.
        var subscribed = !!(data && data.subscribed);
        adoptServerState(subscribed);
        if (subscribed) {
          syncFavoritesNow();
        }
      })
      .catch(function () {
        if (!lastActionLocked) {
          reportStatus(
            "serverUnreachable",
            "잠시 후 다시 확인해 주세요."
          );
        }
      });
  }

  function renderEnvironmentNote() {
    var note = getEl("push-env-note");
    if (!note) {
      return;
    }
    if (state.staticPublic) {
      note.textContent = staticPublicMessage();
      return;
    }
    if (!state.secure) {
      note.textContent =
        "지금은 알림을 등록할 수 없습니다. 보안 연결이 된 주소에서 다시 시도해 주세요.";
      return;
    }
    if (!state.supported) {
      note.textContent =
        "이 브라우저에서는 휴대폰 알림을 사용할 수 없습니다.";
      return;
    }
    note.textContent =
      "알림을 등록할 수 있습니다.";
  }

  function detectEnvironment() {
    state.secure = isSecureContext();
    state.supported = pushSupported();
    state.staticPublic = isStaticPublicHosting();
    renderEnvironmentNote();
    if (getEl("push-recheck")) {
      document.body.className = document.body.className.replace(/\bpush-js\b/g, "").trim();
      document.body.className = (document.body.className + " push-js").trim();
    }

    if (state.staticPublic) {
      reportStatus("staticPublic", staticPublicMessage());
      setDisabled("push-subscribe", true);
      setDisabled("push-unsubscribe", true);
      setDisabled("push-test", true);
      setDisabled("push-recheck", true);
      return;
    }
    if (!state.secure) {
      reportStatus(
        "insecure",
        "지금은 알림을 등록할 수 없습니다. 보안 연결이 된 주소에서 다시 시도해 주세요."
      );
      setDisabled("push-subscribe", true);
      return;
    }
    if (!state.supported) {
      reportStatus("unsupported", "이 브라우저에서는 휴대폰 알림을 사용할 수 없습니다.");
      setDisabled("push-subscribe", true);
      return;
    }
    // 보안 컨텍스트이면 서버에 상태를 물어봅니다(권한 요청/새 구독 생성 없음).
    // 2026-12-18 A-5: 알림 API 가 없는 정적 파일 서버면 조회하지 않고 연결 안 됨으로 표시합니다.
    probeStaticFileServer().then(function (isStatic) {
      if (isStatic) {
        state.serverAvailable = false;
        if (!lastActionLocked) {
          reportStatus("serverUnreachable", "잠시 후 다시 확인해 주세요.");
        }
        return;
      }
      refreshStatus();
    });
  }

  function init() {
    var subscribe_ = getEl("push-subscribe");
    var unsubscribe_ = getEl("push-unsubscribe");
    var testButton = getEl("push-test");
    var recheckButton = getEl("push-recheck");

    if (subscribe_) {
      subscribe_.addEventListener("click", function () {
        subscribe(subscribe_);
      });
    }
    if (unsubscribe_) {
      unsubscribe_.addEventListener("click", function () {
        unsubscribe(unsubscribe_);
      });
    }
    if (testButton) {
      testButton.addEventListener("click", function () {
        testSend(testButton);
      });
    }
    if (recheckButton) {
      recheckButton.addEventListener("click", function () {
        recheck();
      });
    }
    detectEnvironment();
  }

  if (typeof window !== "undefined") {
    window.GuidePushFavorites = {
      sync: scheduleFavoritesSync,
      syncNow: syncFavoritesNow
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
