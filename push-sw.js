// 공연·방청 준비 안내 — Service Worker (푸시 수신 준비)
// 범위: 푸시 이벤트 수신과 알림 클릭 시 앱 루트 열기만 담당합니다.
// 실제 서버 발송은 아직 활성화되지 않았습니다.

self.addEventListener("install", function () {
  // 새 워커를 바로 활성화합니다.
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

// 푸시 수신: 제목·요약을 안전하게 표시하고, 클릭 시 고정 앱 루트를 엽니다.
self.addEventListener("push", function (event) {
  var payload = { title: "공연·방청 준비 안내", summary: "새 알림이 도착했습니다.", url: "/" };
  if (event.data) {
    try {
      var parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload.title = typeof parsed.title === "string" ? parsed.title : payload.title;
        // 서버는 body 키로 요약을 보내고, 예전 호환을 위해 summary 키도 함께 읽습니다.
        if (typeof parsed.summary === "string" && parsed.summary) {
          payload.summary = parsed.summary;
        } else if (typeof parsed.body === "string" && parsed.body) {
          payload.summary = parsed.body;
        }
        // 외부 url을 그대로 쓰지 않습니다. 같은 origin의 안전 경로만 반영합니다.
        if (typeof parsed.url === "string" && parsed.url.indexOf("/") === 0 && parsed.url.indexOf("//") !== 0) {
          payload.url = parsed.url;
        }
      }
    } catch (err) {
      if (event.data) {
        try {
          payload.summary = event.data.text();
        } catch (innerErr) {
          // 무시: 기본 문구를 씁니다.
        }
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.summary,
      icon: "push-icon.svg",
      badge: "push-icon.svg",
      data: { url: payload.url }
    })
  );
});

// 알림 클릭: 고정 앱 루트(같은 origin)를 엽니다.
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = "/";
  if (event.notification.data && typeof event.notification.data.url === "string") {
    target = event.notification.data.url;
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i += 1) {
        var client = clientList[i];
        if ("focus" in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(target);
      }
      return undefined;
    })
  );
});
