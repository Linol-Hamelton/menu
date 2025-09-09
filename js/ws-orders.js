/* ws-orders.js — лёгкий polling для employee.php и customer_orders.php */
(function () {
  let lastUpdate = 0;
  let abortCtrl = null;

  // проверяем, где мы
  const isEmployee = document.body.classList.contains("employee-page");
  const isCustomer = document.body.classList.contains("customer_orders-page");
  const isOwner = document.body.classList.contains("admin-form-container");
  const cartCounter = document.getElementById("cart-total-count");

  async function poll() {
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();

    try {
      const res = await fetch("/ws-poll.php?t=" + lastUpdate, {
        signal: abortCtrl.signal,
      });
      if (!res.ok) throw new Error("http " + res.status);
      const data = await res.json();

      if (data.timestamp > lastUpdate) {
        lastUpdate = data.timestamp;

        // 1. Корзина (всегда обновляем счётчик)
        if (cartCounter && data.cartTotal !== undefined) {
          cartCounter.textContent = data.cartTotal;
        }

        // 2. Заказы обновились
        if (data.orderUpdated) {
          // Для сотрудников/админов обновляем всё
          if (isEmployee || isOwner) {
            refreshEmployeeOrders();
          }
          // Для клиентов обновляем только если изменились их заказы
          else if (isCustomer) {
            // Проверяем, есть ли среди изменённых заказов те, которые принадлежат текущему пользователю
            const userOrderElements = document.querySelectorAll(".order-item");
            let shouldRefresh = false;

            userOrderElements.forEach((el) => {
              const orderId = parseInt(el.dataset.orderId);
              if (
                data.changedOrderIds &&
                data.changedOrderIds.includes(orderId)
              ) {
                shouldRefresh = true;
              }
            });

            if (shouldRefresh || (data.changedOrderIds && data.changedOrderIds.length === 0)) {
              refreshCustomerOrders();
            }
          }
        }
      }
    } catch (_) {
      /* silent fail */
    } finally {
      setTimeout(poll, 15000); // следующий цикл
    }
  }

  /* ---------- Функции перерисовки ---------- */
  function refreshEmployeeOrders() {
    fetch(location.href)
      .then((r) => r.text())
      .then((html) => {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");

        // Обновляем все вкладки с заказами
        const newOrdersList = doc.querySelector(".orders-list");
        const oldOrdersList = document.querySelector(".orders-list");

        if (newOrdersList && oldOrdersList) {
          // Сохраняем активную вкладку
          const activeTab =
            document.querySelector(".tab-btn.active")?.dataset.tab;

          // Полностью заменяем контейнер с заказами
          oldOrdersList.outerHTML = newOrdersList.outerHTML;

          // Восстанавливаем активную вкладку
          if (activeTab) {
            const tabBtn = document.querySelector(
              `.tab-btn[data-tab="${activeTab}"]`
            );
            const tabContent = document.getElementById(activeTab);

            if (tabBtn) tabBtn.classList.add("active");
            if (tabContent) tabContent.classList.add("active");
          }
        }

        reattachEventListeners();
      });
  }

function refreshCustomerOrders() {
    fetch(location.href)
        .then((r) => r.text())
        .then((html) => {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, "text/html");

            // Обновляем весь блок account-sections
            const newAccountSections = doc.querySelector(".account-sections");
            const oldAccountSections = document.querySelector(".account-sections");
            
            if (newAccountSections && oldAccountSections) {
                // Сохраняем активную вкладку
                const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
                
                // Полностью заменяем контейнер
                oldAccountSections.outerHTML = newAccountSections.outerHTML;
                
                // Восстанавливаем активную вкладку с безопасной проверкой
                if (activeTab) {
                    const tabBtn = document.querySelector(`.tab-btn[data-tab="${activeTab}"]`);
                    const tabContent = document.getElementById(activeTab);
                    
                    if (tabBtn) tabBtn.classList.add('active');
                    if (tabContent) tabContent.classList.add('active');
                }
            }

            reattachEventListeners();
        });
}

function handleStatusChange(action, orderId, currentStatus) {
    console.log(`Status change requested: ${action} for order ${orderId}, current status: ${currentStatus}`);
    
    // Здесь можно добавить логику обработки изменения статуса, если нужно
    // В текущей реализации эта функция служит только для предотвращения ошибок
}

  function refreshOwnerReports() {
    fetch(location.href)
      .then((r) => r.text())
      .then((html) => {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        const newEl = doc.querySelector(".orders-list");
        const oldEl = document.querySelector(".orders-list");
        if (newEl && oldEl) oldEl.outerHTML = newEl.outerHTML;
        reattachEventListeners();
      });
  }

  // Функция для перепривязки обработчиков событий после обновления DOM
  function reattachEventListeners() {
    // Перепривязка обработчиков для кнопок статусов (employee)
document.querySelectorAll(".status-btn, .status-btn-r").forEach((btn) => {
  // Удаляем старые обработчики перед добавлением новых
  btn.replaceWith(btn.cloneNode(true));
  
  const newBtn = document.querySelector(`[data-order-id="${btn.dataset.orderId}"]`);
  newBtn.addEventListener("click", function () {
    const action = this.dataset.action;
    const orderId = this.dataset.orderId;
    const currentStatus = this.dataset.currentStatus;

    handleStatusChange(action, orderId, currentStatus);
  });
});

    // Перепривязка обработчиков для повторения заказов (customer)
    document.querySelectorAll(".repeat-order-form").forEach((form) => {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        const orderId = this.dataset.orderId;

        // Ваша существующая логика повторения заказа
        repeatOrder(orderId);
      });
    });

    // Перепривязка обработчиков для сворачивания/разворачивания заказов
    document.querySelectorAll("[data-toggle-order]").forEach((header) => {
      header.addEventListener("click", function () {
        this.parentElement.classList.toggle("expanded");
      });
    });
  }
  

  /* ---------- Старт ---------- */
  window.addEventListener("load", function () {
    poll();
    // Изначальная привязка обработчиков
    reattachEventListeners();
  });
})();