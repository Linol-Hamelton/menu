/* ---------- Переключение деталей заказа ---------- */
document.addEventListener("DOMContentLoaded", function () {
  // Обработчик для переключения деталей заказа
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-toggle-order]")) {
      const header = e.target.closest("[data-toggle-order]");
      toggleOrderDetails(header);
    }
  });
});

function toggleOrderDetails(headerEl) {
  const item = headerEl.closest(".order-item");
  const details = item.querySelector(".order-items");
  const icon =
    headerEl.querySelector(".order-toggle-icon") ||
    headerEl.querySelector(".employee-toggle-icon");

  const open = headerEl.classList.toggle("active");
  details.style.display = open ? "block" : "none";

  if (icon) {
    icon.classList.toggle("fa-chevron-down", !open);
    icon.classList.toggle("fa-chevron-up", open);
  }
}

// Управление вкладками
document.addEventListener("DOMContentLoaded", function () {
  const tabButtons = document.querySelectorAll(".tab-btn");

  tabButtons.forEach((button) => {
    button.addEventListener("click", function () {
      // Удаляем активный класс у всех кнопок
      tabButtons.forEach((btn) => btn.classList.remove("active"));

      // Добавляем активный класс текущей кнопке
      this.classList.add("active");

      // Получаем ID вкладки
      const tabId = this.dataset.tab;

      // Скрываем все вкладки
      document.querySelectorAll(".tab-content").forEach((content) => {
        content.classList.remove("active");
      });

      // Показываем выбранную вкладку
      document.getElementById(tabId)?.classList?.add("active");
    });
  });
});

// Инициализация при загрузке страницы
document.addEventListener("DOMContentLoaded", function () {
  initOrderTabs();

  // Восстанавливаем активную вкладку из cookie
  const activeTab = getCookie("activeOrderTab") || "all";
  const tabButton = document.querySelector(`.tab-btn[data-tab="${activeTab}"]`);
  if (tabButton) {
    tabButton.click();
  }
});

// Управление вкладками заказов
function initOrderTabs() {
  const tabButtons = document.querySelectorAll(".tab-btn");

  tabButtons.forEach((button) => {
    button.addEventListener("click", function () {
      // Удаляем активный класс у всех кнопок
      tabButtons.forEach((btn) => btn.classList.remove("active"));

      // Добавляем активный класс текущей кнопке
      this.classList.add("active");

      // Получаем ID вкладки
      const tabId = this.dataset.tab;

      // Сохраняем активную вкладку в cookie
      document.cookie = `activeOrderTab=${tabId}; path=/; max-age=31536000`;

      // Скрываем все вкладки
      document.querySelectorAll(".tab-content").forEach((content) => {
        content.classList.remove("active");
      });

      // Показываем выбранную вкладку
      document.getElementById(tabId)?.classList?.add("active");
    });
  });
}

document.addEventListener("click", function (e) {
  const btn = e.target.closest(".status-btn, .status-btn-r");
  if (!btn) return;

  e.preventDefault();

  const action = btn.dataset.action;
  const orderId = btn.dataset.orderId;
  const currentStatus = btn.dataset.currentStatus;

  if (action === "update_status") {
    handleEmployeeStatusUpdate(orderId, currentStatus, btn);
  } else if (action === "reject") {
    handleEmployeeReject(orderId, btn);
  }
});

// Функции для страницы сотрудника
const EmployeeTabManager = {
  save(tab) {
    localStorage.setItem("activeOrderTab", tab);
    document.cookie = `activeOrderTab=${tab}; path=/; max-age=31536000`;
  },
  load() {
    return localStorage.getItem("activeOrderTab") || "Приём";
  },
  switch(tabId) {
    document
      .querySelectorAll(".tab-btn")
      .forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    document
      .querySelectorAll(".tab-content")
      .forEach((c) => c.classList.toggle("active", c.id === tabId));
    this.save(tabId);
  },
  init() {
    const active = this.load();
    this.switch(active);
  },
};

const EmployeeAPI = {
  async update(orderId, action) {
    const csrfToken = document.querySelector('input[name="csrf_token"]')?.value;
    if (!csrfToken) throw new Error("CSRF token not found");

    try {
      const response = await fetch("update_order_status.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          csrf_token: csrfToken,
          order_id: orderId,
          action: action,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      if (!data.success) throw new Error(data.error || "Unknown error");
      return data;
    } catch (error) {
      console.error("API Error:", error);
      throw error;
    }
  },
};

function getEmployeeButtonText(status) {
  const texts = {
    Приём: "На кухню",
    готовим: "В доставку",
    доставляем: "Принято",
    завершён: "Завершено",
    отказ: "Отказано",
  };
  return texts[status] || status;
}

async function handleEmployeeStatusUpdate(orderId, currentStatus, btn) {
  if (!confirm("Изменить статус заказа?")) return;

  const item = btn.closest(".order-item");
  const form = btn.closest(".update-order-form");

  btn.disabled = true;
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

  try {
    const response = await EmployeeAPI.update(orderId, "update_status");

    // Сохраняем позицию скролла и активную вкладку перед обновлением
    const scrollPosition = window.scrollY;
    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;

    // Вместо сложных манипуляций с DOM - перезагружаем весь список
    await refreshEmployeeOrders();

    // Восстанавливаем позицию скролла и активную вкладку
    if (activeTab) {
      const tabBtn = document.querySelector(`.tab-btn[data-tab="${activeTab}"]`);
      const tabContent = document.getElementById(activeTab);
      
      if (tabBtn) tabBtn.classList.add('active');
      if (tabContent) tabContent.classList.add('active');
    }
    
    setTimeout(() => {
      window.scrollTo(0, scrollPosition);
    }, 100);

    showNotification("Статус обновлён", "success");
  } catch (err) {
    showNotification(`Ошибка: ${err.message}`, "error");
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

async function handleEmployeeReject(orderId, btn) {
  if (!confirm("Отказать в заказе?")) return;

  const item = btn.closest(".order-item");
  btn.disabled = true;
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

  try {
    await EmployeeAPI.update(orderId, "reject");

    // Сохраняем позицию скролла и активную вкладку перед обновлением
    const scrollPosition = window.scrollY;
    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;

    // Вместо сложных манипуляций с DOM - перезагружаем весь список
    await refreshEmployeeOrders();

    // Восстанавливаем позицию скролла и активную вкладку
    if (activeTab) {
      const tabBtn = document.querySelector(`.tab-btn[data-tab="${activeTab}"]`);
      const tabContent = document.getElementById(activeTab);
      
      if (tabBtn) tabBtn.classList.add('active');
      if (tabContent) tabContent.classList.add('active');
    }
    
    setTimeout(() => {
      window.scrollTo(0, scrollPosition);
    }, 100);

    showNotification("Заказ отклонён", "success");
  } catch (err) {
    showNotification(err.message, "error");
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// Новая функция для обновления списка заказов
async function refreshEmployeeOrders() {
  return new Promise((resolve) => {
    fetch(location.href)
      .then((r) => r.text())
      .then((html) => {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        
        // Находим контейнер с заказами
        const newAccountSections = doc.querySelector(".account-sections");
        const oldAccountSections = document.querySelector(".account-sections");
        
        if (newAccountSections && oldAccountSections) {
          // Заменяем весь блок с заказами
          oldAccountSections.outerHTML = newAccountSections.outerHTML;
        }
        
        // Перепривязываем обработчики
        reattachEventListeners();
        resolve();
      })
      .catch((error) => {
        console.error("Error refreshing orders:", error);
        resolve();
      });
  });
}

// Функция для перепривязки обработчиков событий после обновления DOM
function reattachEventListeners() {
  // Перепривязка обработчиков для кнопок статусов
  document.querySelectorAll('.status-btn, .status-btn-r').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      
      const action = this.dataset.action;
      const orderId = this.dataset.orderId;
      const currentStatus = this.dataset.currentStatus;

      if (action === "update_status") {
        handleEmployeeStatusUpdate(orderId, currentStatus, this);
      } else if (action === "reject") {
        handleEmployeeReject(orderId, this);
      }
    });
  });

  // Перепривязка обработчиков для сворачивания/разворачивания заказов
  document.querySelectorAll('[data-toggle-order]').forEach(header => {
    header.addEventListener('click', function() {
      toggleOrderDetails(this);
    });
  });

  // Перепривязка обработчиков вкладок
  const tabButtons = document.querySelectorAll(".tab-btn");
  tabButtons.forEach((button) => {
    button.addEventListener("click", function() {
      // Удаляем активный класс у всех кнопок
      tabButtons.forEach((btn) => btn.classList.remove("active"));

      // Добавляем активный класс текущей кнопке
      this.classList.add("active");

      // Получаем ID вкладки
      const tabId = this.dataset.tab;

      // Сохраняем активную вкладку в cookie
      document.cookie = `activeOrderTab=${tabId}; path=/; max-age=31536000`;

      // Скрываем все вкладки
      document.querySelectorAll(".tab-content").forEach((content) => {
        content.classList.remove("active");
      });

      // Показываем выбранную вкладку
      const tabContent = document.getElementById(tabId);
      if (tabContent) {
        tabContent.classList.add("active");
      }
    });
  });
}

// Инициализация страницы сотрудника
function initEmployeePage() {
  if (!document.querySelector(".employee-page")) return;

  EmployeeTabManager.init();

  document.querySelectorAll(".update-order-form").forEach((f) => {
    f.addEventListener("submit", handleEmployeeStatusUpdate);
  });

  document.querySelectorAll(".status-btn-r").forEach((b) => {
    b.addEventListener("click", handleEmployeeReject);
  });

  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.addEventListener("click", () => EmployeeTabManager.switch(b.dataset.tab));
  });
}

// Добавляем инициализацию при загрузке
document.addEventListener("DOMContentLoaded", function () {
  initEmployeePage();
});

/* ---------- Уведомления ---------- */
function showNotification(message, type = "info") {
  // Создаем элемент уведомления
  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.textContent = message;
  notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 4px;
        color: white;
        z-index: 10000;
        opacity: 0;
        transform: translateX(100%);
        transition: opacity 0.3s, transform 0.3s;
    `;

  // Стили в зависимости от типа
  const styles = {
    success: "background-color: #4CAF50;",
    error: "background-color: #f44336;",
    info: "background-color: #2196F3;",
    warning: "background-color: #ff9800;",
  };

  notification.style.cssText += styles[type] || styles.info;

  // Добавляем в DOM
  document.body.appendChild(notification);

  // Показываем с анимацией
  setTimeout(() => {
    notification.style.opacity = "1";
    notification.style.transform = "translateX(0)";
  }, 10);

  // Убираем через 3 секунды
  setTimeout(() => {
    notification.style.opacity = "0";
    notification.style.transform = "translateX(100%)";
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }, 3000);
}