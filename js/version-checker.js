class VersionChecker {
  constructor() {
    this.currentVersion = localStorage.getItem("app_version") || "1.0.0";
    this.lastCheck = parseInt(localStorage.getItem("last_version_check") || 0);
    this.checkInterval = 3600000; // 1 час в миллисекундах
    this.isUpdating = false;
    this.serviceWorkerSupported = "serviceWorker" in navigator;
  }

  async checkVersion() {
      if (this.isUpdating) return false;

      const now = Date.now();
      if (now - this.lastCheck < this.checkInterval) {
          return false;
      }

      try {
          // Убрали no-cache заголовки, используем нормальное кэширование
          const response = await fetch("/version.json?t=" + now);

          if (!response.ok) throw new Error("Version check failed");

          const data = await response.json();
          const serverVersion = data.version;

          if (this.compareVersions(serverVersion, this.currentVersion) > 0) {
              this.showUpdatePrompt(serverVersion, data.changelog, data.critical || false);
              return true;
          }

          localStorage.setItem("last_version_check", now.toString());
          return false;
      } catch (error) {
          console.warn("Version check error:", error);
          return false;
      }
  }

  compareVersions(v1, v2) {
    const parts1 = v1.split(".").map(Number);
    const parts2 = v2.split(".").map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const part1 = parts1[i] || 0;
      const part2 = parts2[i] || 0;
      if (part1 !== part2) {
        return part1 > part2 ? 1 : -1;
      }
    }
    return 0;
  }

  showUpdatePrompt(newVersion, changelog, isCritical = false) {
    // Создаем модальное окно
    const modal = document.createElement("div");
    modal.className = "version-update-modal";
    
    // Для критических обновлений убираем кнопку "позже"
    const laterButtonHtml = isCritical
      ? ""
      : '<button class="btn-update-later">Напомнить позже</button>';

    modal.innerHTML = `
            <div class="version-update-content">
                <h3 class="${isCritical ? 'critical-update' : 'regular-update'}">
                    ${isCritical ? "🚨 КРИТИЧЕСКОЕ ОБНОВЛЕНИЕ" : "🔄 Доступно обновление"}
                </h3>
                <p>Текущая версия: <strong>${this.currentVersion}</strong></p>
                <p>Новая версия: <strong>${newVersion}</strong></p>
                
                ${
                  changelog
                    ? `
                <div class="changelog">
                    <strong>Что нового:</strong>
                    <div>${changelog}</div>
                </div>`
                    : ""
                }
                
                <div class="version-buttons">
                    <button class="btn-update-now ${isCritical ? 'critical-btn' : ''}">Обновить сейчас</button>
                    ${laterButtonHtml}
                </div>
            </div>
        `;

    document.body.insertAdjacentElement('afterbegin', modal);

    // Обработчики кнопок
    modal.querySelector(".btn-update-now").addEventListener("click", () => {
      this.performUpdate();
      modal.remove();
    });

    if (!isCritical) {
      modal.querySelector(".btn-update-later").addEventListener("click", () => {
        localStorage.setItem(
          "last_version_check",
          (Date.now() - this.checkInterval + 900000).toString()
        );
        modal.remove();
      });
    }

    // Для критических обновлений делаем модальное окно не закрываемым
    if (isCritical) {
      modal.style.pointerEvents = "all";
      modal.addEventListener("click", (e) => e.stopPropagation());
    }
  }

  async performUpdate() {
    this.isUpdating = true;

    try {
      this.showUpdateInProgress();

      // Вызываем серверную очистку кэша
      await fetch("/clear-cache.php?t=" + Date.now(), {
        cache: "no-store",
      });

      // 1. Удаляем Service Worker
      await this.unregisterServiceWorker();

      // 2. Очищаем ВСЕ кэши
      await this.clearAllCaches();

      // 3. Обновляем версию с принудительным обновлением кэша
      const versionResponse = await fetch("/version.json?t=" + Date.now(), {
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
        cache: "no-store",
      });

      if (versionResponse.ok) {
        const data = await versionResponse.json();
        localStorage.setItem("app_version", data.version);
      }

      localStorage.setItem("last_version_check", Date.now().toString());

      // 4. Ждем и перезагружаем
      setTimeout(() => {
        // Принудительная перезагрузка с очисткой кэша
        window.location.href =
          window.location.origin + "?force_reload=" + Date.now();
      }, 2000);
    } catch (error) {
      console.error("Update error:", error);
      this.isUpdating = false;

      // Показываем ошибку пользователю
      this.showUpdateError();
    }
  }

  async unregisterServiceWorker() {
    if (!this.serviceWorkerSupported) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.unregister();
        console.log("Service Worker unregistered");
      }
    } catch (error) {
      console.warn("Service Worker unregister error:", error);
    }
  }

  async updateServiceWorker() {
    if (!this.serviceWorkerSupported) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        // Отправляем сообщение для обновления
        if (registration.active) {
          registration.active.postMessage({ type: "SKIP_WAITING" });
        }

        // Ждем обновления
        await registration.update();
        console.log("Service Worker updated");
      }
    } catch (error) {
      console.warn("Service Worker update error:", error);
    }
  }

  async clearAllCaches() {
    // Очищаем кэш сервис-воркера
    if ("caches" in window) {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames.map((cacheName) => caches.delete(cacheName))
        );
        console.log("All caches cleared");
      } catch (error) {
        console.warn("Cache clearing error:", error);
      }
    }

    // Отправляем сообщение Service Worker для очистки кэша
    if (this.serviceWorkerSupported) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && registration.active) {
          registration.active.postMessage({ type: "CLEAR_CACHE" });
        }
      } catch (error) {
        console.warn("Message to SW error:", error);
      }
    }

    // Очищаем localStorage
    const keepKeys = [
      "user_data",
      "auth_token",
      "settings",
      "app_version",
      "last_version_check",
    ];
    const allKeys = Object.keys(localStorage);
    allKeys.forEach((key) => {
      if (!keepKeys.includes(key)) {
        localStorage.removeItem(key);
      }
    });

    // Очищаем sessionStorage
    sessionStorage.clear();

    // Принудительно очищаем кэш браузера
    await this.clearBrowserCache();
  }

  async clearBrowserCache() {
    // Принудительно обновляем основные ресурсы
    const resources = [
      "/",
      "/index.html",
      "/css/fa-styles.css",
      "/css/account-styles.css",
      "/css/fa-purged.css",
      "/js/app.js",
      "/js/cart.js",
      "/js/security.js",
      "/js/account.js",
      "/js/ws-orders.js",
      "/js/version-checker.js",
    ];

    // Создаем iframe для принудительного обновления кэша браузера
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    document.body.appendChild(iframe);

    // Загружаем каждый ресурс с уникальным параметром
    resources.forEach((resource) => {
      iframe.src = resource + "?cache_bust=" + Date.now() + Math.random();
    });

    // Удаляем iframe через секунду
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1000);
  }

  showUpdateInProgress() {
    const progress = document.createElement("div");
    progress.className = "update-progress";

    progress.innerHTML = `
            <div class="progress-content">
                <div class="spinner"></div>
                <p>Обновление приложения...</p>
                <p>Пожалуйста, подождите</p>
            </div>
        `;

    document.body.appendChild(progress);
  }

  showUpdateError() {
    const errorDiv = document.createElement("div");
    errorDiv.className = "update-error";

    errorDiv.innerHTML = `
            <h3>❌ Ошибка обновления</h3>
            <p>Не удалось выполнить обновление. Пожалуйста, попробуйте перезагрузить страницу вручную.</p>
            <button onclick="window.location.reload(true)">Перезагрузить</button>
        `;

    document.body.appendChild(errorDiv);
  }

  // Инициализация при загрузке
  init() {
    // Проверяем версию при загрузке
this.checkVersion();

    // Также проверяем при фокусе на вкладке
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.checkVersion();
      }
    });

    // Проверяем при восстановлении соединения
    window.addEventListener("online", () => {
      this.checkVersion();
    });

    // Периодическая проверка (каждые 2 часа)
    setInterval(() => {
      this.checkVersion();
    }, 7200000);
  }
}

// Инициализация
if (typeof window !== "undefined") {
  window.versionChecker = new VersionChecker();
  document.addEventListener("DOMContentLoaded", () => {
    window.versionChecker.init();
  });
}