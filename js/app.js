const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// Регистрируем Service Worker только если браузер его поддерживает
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js');
  });
}

document.addEventListener('DOMContentLoaded', function() {
    // ... другой код инициализации ...
    
    // Инициализация управления дизайном, если мы на странице админки
    if (document.getElementById('saveFontsBtn')) {
        initializeDesignManager();
    }
});

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initFormValidation();
  initReservationForm();

  setupTabs(".account-tabs-container");
  setupMenuTabs();
  setupMenuCategoryFilter();

  // Инициализация счетчиков корзины
  initCartCounters();

  // Клик по картинке товара → открыть модальное окно
  document.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal-trigger")) {
      showCompositionModal(e.target);
    }
  });

  // Обработчики для корзины
  setupCartHandlers();
});

function initCartCounters() {    
    document.querySelectorAll('.buy').forEach((buyElement) => {
        const productId = buyElement.getAttribute('data-product-id');
        const count = cart.getItemCount(productId);
        
        const textElement = buyElement.querySelector('.buy-text');
        const counterElement = buyElement.querySelector('.buy-counter');
        const valueElement = counterElement?.querySelector('.counter-value');
        
        // ОБНОВЛЯЕМ ЗНАЧЕНИЕ СЧЕТЧИКА
        if (valueElement) {
            valueElement.textContent = count;
        }
        
        if (count > 0) {
            if (textElement) {
                textElement.classList.add('hidden');
            }
            if (counterElement) {
                counterElement.classList.remove('hidden');
                counterElement.classList.add('active');
            }
            buyElement.classList.add('buy-active');
        } else {
            if (textElement) {
                textElement.classList.remove('hidden');
            }
            if (counterElement) {
                counterElement.classList.add('hidden');
                counterElement.classList.remove('active');
            }
            buyElement.classList.remove('buy-active');
        }
    });
}

function setupCartHandlers() {
  document.addEventListener("click", async (e) => {
    // Обработка счетчиков
    const btn = e.target.closest(".counter-plus, .counter-minus");
    if (btn) {
      e.stopPropagation();
      await handleCounterClick(btn);
      return;
    }

    // Обработка добавления в корзину (клик на "+")
    const buyText = e.target.closest(".buy-text");
    if (buyText) {
      e.preventDefault();
      const buyElement = buyText.closest(".buy");
      if (buyElement) {
        await addToCart(buyElement);
      }
      return;
    }

    // Обработка клика по всей кнопке "buy"
    const buyBtn = e.target.closest(".buy");
    if (buyBtn && !e.target.closest(".buy-counter")) {
      e.preventDefault();
      await addToCart(buyBtn);
    }
  });
}


async function handleCounterClick(btn) {
    const product = btn.closest('.buy');
    const id = product.dataset.productId;
    const delta = btn.classList.contains('counter-plus') ? 1 : -1;

    if (delta > 0) {
        // При увеличении количества также обновляем данные продукта
        const productName = product.getAttribute('data-product-name');
        const productPrice = parseFloat(product.getAttribute('data-product-price'));
        const productImage = product.getAttribute('data-product-image');
        const productCalories = parseInt(product.getAttribute('data-calories')) || 0;
        const productProtein = parseInt(product.getAttribute('data-protein')) || 0;
        const productFat = parseInt(product.getAttribute('data-fat')) || 0;
        const productCarbs = parseInt(product.getAttribute('data-carbs')) || 0;

        cart.addProduct(
            id,
            productName,
            productPrice,
            productImage,
            productCalories,
            productProtein,
            productFat,
            productCarbs
        );
        cart.addItem(id);
    } else {
        cart.removeItem(id);
    }

    const count = cart.getItemCount(id);
    const valueEl = product.querySelector('.counter-value');
    const textEl = product.querySelector('.buy-text');
    const cntEl = product.querySelector('.buy-counter');

    // ОБНОВЛЯЕМ ЗНАЧЕНИЕ СЧЕТЧИКА
    if (valueEl) {
        valueEl.textContent = count;
        console.log('Counter value updated to:', count);
    }

    // Управление отображением через классы
    if (count === 0) {
        if (textEl) {
            textEl.classList.remove('hidden');
        }
        if (cntEl) {
            cntEl.classList.remove('active');
            cntEl.classList.add('hidden');
        }
        product.classList.remove('buy-active');
    } else {
        if (textEl) {
            textEl.classList.add('hidden');
        }
        if (cntEl) {
            cntEl.classList.add('active');
            cntEl.classList.remove('hidden');
        }
        product.classList.add('buy-active');
    }

    updateCartCounter();
    updateOrderSummary();
}

async function addToCart(element) {
    try {
        const productId = element.getAttribute('data-product-id');
        
        // Получаем все данные о продукте
        const productName = element.getAttribute('data-product-name');
        const productPrice = parseFloat(element.getAttribute('data-product-price'));
        const productImage = element.getAttribute('data-product-image');
        const productCalories = parseInt(element.getAttribute('data-calories')) || 0;
        const productProtein = parseInt(element.getAttribute('data-protein')) || 0;
        const productFat = parseInt(element.getAttribute('data-fat')) || 0;
        const productCarbs = parseInt(element.getAttribute('data-carbs')) || 0;

        // Сохраняем информацию о продукте
        cart.addProduct(
            productId,
            productName,
            productPrice,
            productImage,
            productCalories,
            productProtein,
            productFat,
            productCarbs
        );

        // Добавляем товар в корзину
        cart.addItem(productId);

        // Обновляем отображение счетчика через классы
        const textEl = element.querySelector('.buy-text');
        const counterEl = element.querySelector('.buy-counter');
        const valueEl = counterEl?.querySelector('.counter-value');

        // Управление отображением через классы
        if (textEl) {
            textEl.classList.add('hidden');
        }
        if (counterEl) {
            counterEl.classList.add('active');
            counterEl.classList.remove('hidden');
        }
        if (valueEl) valueEl.textContent = cart.getItemCount(productId);
        element.classList.add('buy-active');

        // Обновляем общие счетчики
        updateCartCounter();
        updateOrderSummary();
        
        console.log('Product added to cart:', productName);
        
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

function validateCSRF(token) {
  return token && token.length === 64;
}

/* ---------- Мобильное меню ---------- */
function initMobileMenu() {
  const btn = $(".mobile-menu-btn");
  const nav = $(".nav");
  if (!btn || !nav) return;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    nav.classList.toggle("active");
    btn.classList.toggle("active");
  });

  document.addEventListener("click", (e) => {
    if (
      nav.classList.contains("active") &&
      !nav.contains(e.target) &&
      !btn.contains(e.target)
    ) {
      nav.classList.remove("active");
      btn.classList.remove("active");
    }
  });

  nav.addEventListener("click", (e) => e.stopPropagation());
}

/* ---------- Валидация форм ---------- */
function initFormValidation() {
  $$("form").forEach((form) => {
    form.addEventListener("submit", (e) => {
      form.querySelectorAll('input[type="password"]').forEach((input) => {
        if (input.value.length < 8 && input.name !== "current_password") {
          e.preventDefault();
          alert("Пароль должен содержать минимум 8 символов");
        }
      });
    });
  });
}

/* ---------- Обработка формы бронирования ---------- */
function initReservationForm() {
  const form = $("#reservationForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#formMessage");
    if (msg) {
      msg.className = "message";
      msg.style.display = "block";
      msg.textContent = "Отправка данных...";
    }

    const data = {
      name: form.name.value,
      phone: form.phone.value,
      date: form.date.value,
      time: form.time.value,
      guests: form.guests.value,
      timestamp: new Date().toISOString(),
    };

    const text = `Новая бронь:\nИмя: ${data.name}\nТелефон: ${data.phone}\nДата: ${data.date}\nВремя: ${data.time}\nГостей: ${data.guests}`;

    const payload = window.Security?.signData
      ? {
          signedData: await window.Security.signData(
            data,
            "reservation-secret-key"
          ),
          text,
          type: "reservation",
          isSigned: true,
        }
      : { text, type: "reservation" };

    try {
      const res = await fetch("send_message.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.ok) {
        msg.textContent = "Ваша заявка принята! Мы скоро свяжемся с вами.";
        msg.className = "message success";
        form.reset();
      } else throw new Error(json.error);
    } catch (err) {
      msg.textContent = "Произошла ошибка. Попробуйте позже или позвоните нам.";
      msg.className = "message error";
    }
  });
}

/* ---------- Универсальные табы ---------- */
function setupTabs(containerSelector) {
  const container = $(containerSelector);
  if (!container) return;

  const tabBtns = container.querySelectorAll(".tab-btn");
  const tabPanes = container.querySelectorAll(".tab-pane");

  if (!tabBtns.length || !tabPanes.length) return;

  function activateTab(tabId, save = false) {
    tabBtns.forEach((b) =>
      b.classList.toggle("active", b.dataset.tab === tabId)
    );
    tabPanes.forEach((p) => p.classList.toggle("active", p.id === tabId));
    if (save) {
      localStorage.setItem("activeTab", tabId);
      document.cookie = `activeTab=${tabId}; path=/; max-age=31536000`;
    }
  }

  tabBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      activateTab(btn.dataset.tab, true);
    })
  );

  const saved =
    localStorage.getItem("activeTab") ||
    Array.from(tabBtns).find((b) => b.classList.contains("active"))?.dataset
      .tab;
  if (saved) activateTab(saved, false);
}

/* ---------- Специфические табы меню ---------- */
function setupMenuTabs() {
  const tabBtns = $$(".menu-tabs-container .tab-btn");
  const tabPanes = $$(".menu-content .tab-pane");
  if (!tabBtns.length || !tabPanes.length) return;

  function activate(tabId, save = true) {
    tabBtns.forEach((b) =>
      b.classList.toggle("active", b.dataset.tab === tabId)
    );
    tabPanes.forEach((p) => p.classList.toggle("active", p.id === tabId));
    if (save) {
      localStorage.setItem("activeMenuCategory", tabId);
      document.cookie = `activeMenuCategory=${tabId}; path=/; max-age=31536000`;
    }
  }

  tabBtns.forEach((btn) =>
    btn.addEventListener("click", () => activate(btn.dataset.tab))
  );

  const url = new URLSearchParams(location.search);
  const saved =
    url.get("tab") ||
    localStorage.getItem("activeMenuCategory") ||
    tabBtns[0]?.dataset.tab;
  if (saved) activate(saved, false);
}

/* ---------- Фильтрация по категориям (таблицы) ---------- */
function setupMenuCategoryFilter() {
  const tabBtns = $$(".menu-tabs-container .tab-btn");
  const rows = $$(".tab-row[data-category]");
  if (!tabBtns.length || !rows.length) return;

  tabBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      const cat = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      rows.forEach(
        (r) => (r.style.display = r.dataset.category === cat ? "" : "none")
      );
    })
  );

  const first = tabBtns[0]?.dataset.tab;
  if (first)
    rows.forEach(
      (r) => (r.style.display = r.dataset.category === first ? "" : "none")
    );
}

// Вспомогательная функция для получения cookie
function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
}

/* ---------- Модальное окно состава ---------- */
function showCompositionModal(element) {
  const composition = element.getAttribute("data-composition") || "—";
  const calories = element.getAttribute("data-calories");
  const protein = element.getAttribute("data-protein");
  const fat = element.getAttribute("data-fat");
  const carbs = element.getAttribute("data-carbs");
  const name = element.getAttribute("data-name");
  const image = element.getAttribute("data-image");
  const description = element.getAttribute("data-description");

  document.getElementById("modalTitle").textContent = name;
  document.getElementById("modalImage").src = image;
  document.getElementById("modalDescription").textContent = description;
  document.getElementById("modalComposition").textContent = composition;
  document.getElementById("modalCalories").textContent = calories;
  document.getElementById("modalProtein").textContent = protein;
  document.getElementById("modalFat").textContent = fat;
  document.getElementById("modalCarbs").textContent = carbs;

  document.getElementById("compositionModal").style.display = "flex";
}

function closeCompositionModal() {
  document.getElementById("compositionModal").style.display = "none";
}

// Закрытие модального окна
window.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("compositionModal");
  const closeBtn = document.getElementById("closeModalBtn");

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeCompositionModal();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", closeCompositionModal);
  }
});

// Убедитесь, что функция toggleCounter существует для обратной совместимости
function toggleCounter(productId, show) {
  const buyEl = $(`.buy[data-product-id="${productId}"]`);
  const textEl = buyEl?.querySelector(".buy-text");
  const cntEl = buyEl?.querySelector(".buy-counter");

  if (!buyEl || !textEl || !cntEl) return;

  textEl.classList.toggle("hidden", show);
  cntEl.classList.toggle("hidden", !show);
}

const noContextElements = document.querySelectorAll('.no-context');
noContextElements.forEach(el => {
    el.addEventListener('contextmenu', function(e) {
        e.preventDefault();
    });
});
