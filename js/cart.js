window.isLoggedIn =
  document.getElementById("body")?.getAttribute("data-is-logged-in") === "true";
// Инициализация корзины
if (!window.cart) {
  window.cart = {
    items: (() => {
      try {
        const raw = localStorage.getItem("cart");
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    })(),
    products: (() => {
      try {
        const raw = localStorage.getItem("products");
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    })(),

    addProduct: function (
      id,
      name,
      price,
      image,
      calories,
      protein,
      fat,
      carbs
    ) {
      // Обновляем продукт, даже если он уже существует
      this.products[id] = {
        id,
        name,
        price,
        image,
        calories,
        protein,
        fat,
        carbs,
      };
      localStorage.setItem("products", JSON.stringify(this.products));
    },

    addItem: function (id) {
      if (this.items[id]) {
        this.items[id]++;
      } else {
        this.items[id] = 1;
      }
      this.save();
      updateOrderSummary();
    },

    removeItem: function (id) {
      let isRemoved = false;
      if (this.items[id]) {
        this.items[id]--;
        if (this.items[id] <= 0) {
          delete this.items[id];
          isRemoved = true;
        }
      }
      this.save();
      updateOrderSummary();
      return isRemoved;
    },

    getItemCount: function (id) {
      return this.items[id] || 0;
    },

    getTotalCount: function () {
      return Object.values(this.items).reduce((a, b) => a + b, 0);
    },

    getTotalSum: function () {
      return Object.entries(this.items).reduce((sum, [id, quantity]) => {
        const product = this.products[id];
        return sum + (product ? product.price * quantity : 0);
      }, 0);
    },

    save: function () {
      localStorage.setItem("cart", JSON.stringify(this.items));
      updateCartCounter();
    },
  };
}

// Добавьте эту функцию если её нет
cart.addProduct = function (
  id,
  name,
  price,
  image,
  calories,
  protein,
  fat,
  carbs
) {
  this.products[id] = {
    id,
    name,
    price,
    image,
    calories: calories || 0,
    protein: protein || 0,
    fat: fat || 0,
    carbs: carbs || 0,
  };
  localStorage.setItem("products", JSON.stringify(this.products));
};

// Обновление счетчика в иконке корзины
function updateCartCounter() {
  const totalCount = cart.getTotalCount();
  const counterElement = document.getElementById("cart-total-count");
  const link = counterElement?.closest("a");

  if (counterElement) {
    counterElement.setAttribute("data-value", totalCount);
  }
  if (link) {
    link.classList.toggle("has-items", totalCount > 0);
  }
}

// Обновление суммы заказа в кнопке
function updateOrderSummary() {
  const total = cart.getTotalSum();

  const orderSummaryBtn = document.querySelector(
    ".order-summary-btn .order-total"
  );
  if (orderSummaryBtn) {
    orderSummaryBtn.textContent = `${total} ₽`;
  }

  const cartTotalElement = document.getElementById("cart-total");
  if (cartTotalElement) {
    cartTotalElement.textContent = `Итого: ${total} ₽`;
  }
}

// Функция для отображения товаров в корзине
function renderCartItems(cartItems, products) {
  const cartItemsContainer = document.getElementById("cart-items-container");
  const checkoutBtn = document.getElementById("checkout-btn");
  const nutritionContainer = document.getElementById("nutrition-summary");

  if (!cartItemsContainer || !checkoutBtn) return;

  // Сохраняем ссылки на существующие элементы для оптимизации
  const existingItems = {};
  Array.from(cartItemsContainer.children).forEach((item) => {
    const productId = item.getAttribute("data-product-id");
    if (productId) existingItems[productId] = item;
  });

  let hasItems = false;
  let totalCalories = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  // Обновляем или создаем элементы
  for (const productId in cartItems) {
    if (!cartItems.hasOwnProperty(productId)) continue;

    const product = products[productId];
    if (!product) continue;

    hasItems = true;
    const quantity = cartItems[productId];

    // Суммируем пищевую ценность
    totalCalories += (product.calories || 0) * quantity;
    totalProtein += (product.protein || 0) * quantity;
    totalFat += (product.fat || 0) * quantity;
    totalCarbs += (product.carbs || 0) * quantity;

    // Проверяем существование элемента
    let cartItem = existingItems[productId];

    if (cartItem) {
      // Обновляем только необходимое
      const quantityElement = cartItem.querySelector(
        ".cart-item-quantity span"
      );
      if (quantityElement) quantityElement.textContent = quantity;
    } else {
      // Создаем новый элемент
      cartItem = document.createElement("div");
      cartItem.className = "cart-item";
      cartItem.setAttribute("data-product-id", productId);
      cartItem.innerHTML = `
    <div class="cart-item-info">
        <img src="${product.image || "placeholder.jpg"}" 
             loading="lazy" 
             draggable="false" 
             oncontextmenu="return false"
             alt="${product.name}" 
             class="cart-item-image">
        <div>
            <div class="cart-item-title">${product.name}</div>
            <div class="cart-item-price">${product.price} ₽</div>
        </div>
    </div>
    <div class="cart-item-quantity">
        <button class="quantity-btn" data-action="decrease" data-product-id="${productId}">-</button>
        <span>${quantity}</span>
        <button class="quantity-btn" data-action="increase" data-product-id="${productId}">+</button>
    </div>
`;
      cartItemsContainer.appendChild(cartItem);
    }
  }

  // Удаляем отсутствующие товары
  for (const productId in existingItems) {
    if (!cartItems[productId]) {
      existingItems[productId].remove();
    }
  }

  // Обновляем сводку
  if (nutritionContainer) {
    nutritionContainer.innerHTML = hasItems
      ? `
            <div class="nutrition-item">Калории: ${Math.round(
              totalCalories
            )} ккал</div>
            <div class="nutrition-item">Белки: ${Math.round(
              totalProtein
            )} г</div>
            <div class="nutrition-item">Жиры: ${Math.round(totalFat)} г</div>
            <div class="nutrition-item">Углеводы: ${Math.round(
              totalCarbs
            )} г</div>
        `
      : "";
  }

  if (!hasItems) {
    // Проверяем, не отображается ли уже сообщение о пустой корзине
    const emptyCartElement = cartItemsContainer.querySelector(".empty-cart");
    if (!emptyCartElement) {
      cartItemsContainer.innerHTML = `
            <div class="empty-cart">
                <p>Ваша корзина пуста</p>
            </div>
        `;
    }
    checkoutBtn.disabled = true;
    if (nutritionContainer) nutritionContainer.innerHTML = "";
  } else {
    // Удаляем сообщение о пустой корзине, если оно есть
    const emptyCartElement = cartItemsContainer.querySelector(".empty-cart");
    if (emptyCartElement) {
      emptyCartElement.remove();
    }
    checkoutBtn.disabled = false;

    // Показываем блок с пищевой ценностью
    if (document.getElementById('nutrition-summary')) updateNutritionSummary();
  }

  updateOrderSummary();
}

// Функция для изменения количества товара
function changeCartQuantity(productId, delta, event = null) {
  if (event) event.stopPropagation();

  const scrollPosition = window.scrollY;
  const wasEmpty = Object.keys(cart.items).length === 0;

  if (delta > 0) {
    cart.addItem(productId);
  } else {
    cart.removeItem(productId);
  }

  const isEmptyNow = Object.keys(cart.items).length === 0;

  // Если корзина стала пустой или перестала быть пустой - полный ререндер
  if (wasEmpty !== isEmptyNow) {
    renderCartItems(cart.items, cart.products);
  } else {
    // Иначе - частичное обновление
    updateCartItemUI(productId);
    if (document.getElementById('nutrition-summary')) updateNutritionSummary();
  }

  updateOrderSummary();
  updateAllCartButtons();
  window.scrollTo(0, scrollPosition);
}

function updateCartItemUI(productId) {
  const cartItem = document.querySelector(
    `.cart-item[data-product-id="${productId}"]`
  );
  if (!cartItem) return;

  const quantity = cart.getItemCount(productId);
  const quantityElement = cartItem.querySelector(".cart-item-quantity span");

  if (quantity > 0) {
    if (quantityElement) quantityElement.textContent = quantity;
  } else {
    cartItem.remove();
  }
}

function updateNutritionSummary() {
  const nutritionContainer = document.getElementById("nutrition-summary");
  if (!nutritionContainer) return;

  let totalCalories = 0;
  let totalProtein = 0;
  let totalFat = 0;
  let totalCarbs = 0;

  // Пересчитываем все значения
  for (const productId in cart.items) {
    const product = cart.products[productId];
    if (!product) continue;

    const quantity = cart.items[productId];
    totalCalories += (product.calories || 0) * quantity;
    totalProtein += (product.protein || 0) * quantity;
    totalFat += (product.fat || 0) * quantity;
    totalCarbs += (product.carbs || 0) * quantity;
  }

  // Обновляем UI
  nutritionContainer.innerHTML =
    Object.keys(cart.items).length > 0
      ? `
        <div class="nutrition-item">Калории: ${Math.round(
          totalCalories
        )} ккал</div>
        <div class="nutrition-item">Белки: ${Math.round(totalProtein)} г</div>
        <div class="nutrition-item">Жиры: ${Math.round(totalFat)} г</div>
        <div class="nutrition-item">Углеводы: ${Math.round(totalCarbs)} г</div>
    `
      : "";
}

// Функция для очистки корзины
function clearCart() {
  if (confirm("Вы действительно хотите очистить корзину?")) {
    cart.items = {};
    cart.products = {};
    localStorage.removeItem("cart");
    localStorage.removeItem("products");
    renderCartItems({}, {});
    updateCartCounter();
    updateOrderSummary();
    updateAllCartButtons();
  }
}

// Функция для изменения количества на странице меню
function changeMenuQuantity(event, delta, csrfToken = null) {
  event.stopPropagation();

  const counterElement = event.target.closest(".buy-counter");
  if (!counterElement) return;

  const valueElement = counterElement.querySelector(".counter-value");
  const buyElement = counterElement.closest(".buy");
  const productId = buyElement.getAttribute("data-product-id");

  // Проверка CSRF (если токен передан)
  if (csrfToken && !validateCSRF(csrfToken)) {
    return;
  }

  if (delta > 0) {
    cart.addItem(productId);
    // Обновляем только текущую кнопку
    buyElement.classList.add("buy-active");
    if (valueElement) valueElement.textContent = cart.getItemCount(productId);
  } else {
    const isRemoved = cart.removeItem(productId);
    if (isRemoved) {
      // Полное удаление товара
      const textElement = buyElement.querySelector(".buy-text");
      if (textElement) textElement.style.display = "inline";
      if (counterElement) counterElement.style.display = "none";
      buyElement.classList.remove("buy-active");
    } else if (valueElement) {
      // Только уменьшение количества
      valueElement.textContent = cart.getItemCount(productId);
    }
  }

  updateOrderSummary();
}

// Функция для переключения кнопки "Добавить" / счетчик
async function toggleCart(element, signedData = null) {
  try {
    const productId = element.getAttribute("data-product-id");
    const productName = element.getAttribute("data-product-name");
    const productPrice = parseFloat(element.getAttribute("data-product-price"));
    const productImage = element.getAttribute("data-product-image");
    const calories = parseInt(element.getAttribute("data-calories")) || 0;
    const protein = parseInt(element.getAttribute("data-protein")) || 0;
    const fat = parseInt(element.getAttribute("data-fat")) || 0;
    const carbs = parseInt(element.getAttribute("data-carbs")) || 0;

    // Если есть подписанные данные, проверяем их
    if (signedData && typeof window.verifyData === "function") {
      const verified = await verifyData(signedData, "cart-secret-key");
      if (!verified) {
        return;
      }

      // Используем проверенные данные (добавляем параметры пищевой ценности)
      cart.addProduct(
        verified.id || productId,
        verified.name || productName,
        verified.price || productPrice,
        verified.image || productImage,
        verified.calories || calories,
        verified.protein || protein,
        verified.fat || fat,
        verified.carbs || carbs
      );
    } else {
      // Fallback - используем данные из атрибутов
      cart.addProduct(
        productId,
        productName,
        productPrice,
        productImage,
        calories,
        protein,
        fat,
        carbs
      );
    }

    const textElement = element.querySelector(".buy-text");
    const counterElement = element.querySelector(".buy-counter");

    if (cart.getItemCount(productId) === 0) {
      cart.addItem(productId);
      if (textElement) textElement.style.display = "none";
      if (counterElement) counterElement.style.display = "flex";
      element.classList.add("buy-active");
    }
  } catch (error) {
  }
}

// Функция для обновления всех кнопок корзины
function updateAllCartButtons() {
  document.querySelectorAll(".buy").forEach((button) => {
    const productId = button.getAttribute("data-product-id");
    const count = cart.getItemCount(productId);

    const textElement = button.querySelector(".buy-text");
    const counterElement = button.querySelector(".buy-counter");
    const valueElement = counterElement?.querySelector(".counter-value");

    if (count > 0) {
      if (textElement) {
        textElement.classList.add("hidden");
      }
      if (counterElement) {
        counterElement.classList.add("active");
        counterElement.classList.remove("hidden");
      }
      if (valueElement) valueElement.textContent = count;
      button.classList.add("buy-active");
    } else {
      if (textElement) {
        textElement.classList.remove("hidden");
      }
      if (counterElement) {
        counterElement.classList.remove("active");
        counterElement.classList.add("hidden");
      }
      button.classList.remove("buy-active");
    }
  });
}

// Функция для оформления заказа
async function setupCheckoutButton() {
  // === ДОБАВЛЕНО: проверка авторизации ===
  if (!window.isLoggedIn) {
    showOrderMessage(
      'Чтобы сделать заказ,<br> <a href="https://menu.pub.labus.pro/auth.php?mode=register" style="color: #d40000; font-weight: 500;">зарегистрируйтесь</a> <br> или <a href="https://menu.pub.labus.pro/auth.php" style="color: #d40000; font-weight: 500;">авторизируйтесь</a>',
      "error"
    );
    return;
  }
  // === Конец добавления ===

  const csrfToken =
    document.querySelector('meta[name="csrf-token"]')?.content || "";
  if (!csrfToken) {
    showOrderMessage(
      "❌ Ошибка безопасности. Перезагрузите страницу.",
      "error"
    );
    return;
  }
  const checkoutBtn = document.getElementById("checkout-btn");
  if (!checkoutBtn) return;

  // Проверяем, есть ли товары в корзине
  if (Object.keys(cart.items).length === 0) {
    showOrderMessage("❌ Корзина пуста!", "error");
    return;
  }

  // В /js/cart.js, в функции setupCheckoutButton:
  const deliveryType = localStorage.getItem("deliveryType");
  const deliveryDetails = localStorage.getItem("deliveryDetails") || "";

  if (!deliveryType) {
    showOrderMessage("❌ Выберите способ получения заказа", "error");
    return;
  }

  if (deliveryType === "delivery" && !deliveryDetails.trim()) {
    showOrderMessage("❌ Введите адрес доставки", "error");
    return;
  }

  if (deliveryType === "table" && !deliveryDetails.trim()) {
    showOrderMessage("❌ Отсканируйте QR-код стола", "error");
    return;
  }

  // Подтверждение заказа
  if (!confirm("Подтвердить оформление заказа?")) return;

  // Сохраняем оригинальный текст кнопки
  const originalBtnText = checkoutBtn.innerHTML;
  checkoutBtn.innerHTML =
    '<i class="fas fa-spinner fa-spin"></i> Оформление...';
  checkoutBtn.disabled = true;

  try {
    // Формируем данные заказа
    const orderItems = [];
    let total = 0;

    for (const productId in cart.items) {
      if (cart.products[productId]) {
        const product = cart.products[productId];
        const quantity = cart.items[productId];
        const itemTotal = product.price * quantity;
        total += itemTotal;

        orderItems.push({
          id: productId,
          name: product.name,
          price: product.price,
          quantity: quantity,
          image: product.image,
        });
      }
    }

    // Получаем CSRF токен
    const csrfToken =
      document.querySelector('meta[name="csrf-token"]')?.content ||
      window.csrfToken ||
      "<?= $_SESSION['csrf_token'] ?? '' ?>";

    // Отправляем заказ на сервер с типом доставки
    const response = await fetch("create_new_order.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        items: orderItems,
        total: total,
        delivery_type: deliveryType,
        delivery_details: localStorage.getItem("deliveryDetails") || "",
        csrf_token: csrfToken,
      }),
    });

    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      const text = await response.text();
      throw new Error(`Ожидался JSON, но получен: ${text.slice(0, 50)}...`);
    }

    const data = await response.json();

    if (data.success) {
      // Полностью очищаем корзину
      cart.items = {};
      cart.products = {};
      localStorage.removeItem("cart");
      localStorage.removeItem("products");
      localStorage.removeItem("deliveryType");
      localStorage.removeItem("deliveryDetails");

      // Обновляем UI
      renderCartItems({}, {});
      updateCartCounter();
      updateOrderSummary();

      showOrderMessage(
        `✅ Заказ #${data.orderId} успешно оформлен!`,
        "success"
      );

      // Перенаправляем на страницу заказов через 3 секунды
      setTimeout(() => {
        window.location.href = "customer_orders.php";
      }, 1000);
    } else {
      throw new Error(data.error || "Ошибка оформления заказа");
    }
  } catch (error) {
    showOrderMessage(
      `❌ ${
        error.message ||
        "Ошибка оформления заказа. Пожалуйста, попробуйте позже."
      }`,
      "error"
    );
  } finally {
    // Восстанавливаем кнопку в исходное состояние
    checkoutBtn.innerHTML = originalBtnText;
    checkoutBtn.disabled = false;
  }
}

function showOrderMessage(message, type) {
  let orderMessage = document.getElementById("orderMessage");
  if (!orderMessage) {
    orderMessage = document.createElement("div");
    orderMessage.id = "orderMessage";
    orderMessage.className = "order-message";
    document.querySelector(".container-cart")?.appendChild(orderMessage);
  }

  orderMessage.style.display = "block";
  orderMessage.className = "order-message " + type;
  orderMessage.innerHTML = message;
}

// Инициализация при загрузке
document.addEventListener("DOMContentLoaded", function () {
  renderCartItems(cart.items, cart.products);
  updateCartCounter();
  updateOrderSummary();
  updateAllCartButtons();
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".quantity-btn[data-action]");
  if (!btn) return;

  e.stopPropagation();
  const productId = btn.dataset.productId;
  const delta = btn.dataset.action === "increase" ? 1 : -1;

  changeCartQuantity(productId, delta);
});

// ==================== ДОСТАВКА И МОДАЛЬНОЕ ОКНО ====================
document.addEventListener("DOMContentLoaded", function () {

  // Элементы модального окна
  const modal = document.getElementById("deliveryModal");
  const confirmBtn = document.getElementById("confirmDeliveryBtn");
  const cancelBtn = document.getElementById("cancelDeliveryBtn");
  const checkoutBtn = document.getElementById("checkout-btn");
  const addressBlock = document.getElementById("deliveryAddressBlock");
  const qrBlock = document.getElementById("tableQrBlock");
  const addressInput = document.getElementById("deliveryAddress");
  const tableInput = document.getElementById("tableNumber");
  const qrResult = document.getElementById("qrResult");
  const scanQrBtn = document.getElementById("scanQrBtn");
  const deliveryOptions = document.querySelectorAll(".delivery-option");

  let deliveryType = null;
  let qrScanner = null;

  // Показать/скрыть модальное окно
  function showModal() {
    if (modal) {
      modal.style.display = "flex";
      document.body.style.overflow = "hidden";
      // Скрываем все дополнительные блоки при открытии
      if (addressBlock) addressBlock.classList.add("hidden");
      if (qrBlock) qrBlock.classList.add("hidden");
      stopQrScanner();
    }
  }

  function hideModal() {
    if (modal) {
      modal.style.display = "none";
      document.body.style.overflow = "";
      stopQrScanner();
    }
  }

  function stopQrScanner() {
    if (qrScanner) {
      // Безопасная остановка сканера
      qrScanner
        .stop()
        .then(() => {
          qrScanner = null;
          if (scanQrBtn) scanQrBtn.textContent = "📷 Сканировать";
        })
        .catch((error) => {
          qrScanner = null;
          if (scanQrBtn) scanQrBtn.textContent = "📷 Сканировать";
        });
    }
  }

  // Обработчик выбора типа доставки
  function handleDeliveryOptionClick(e) {
    const option = e.currentTarget;
    const type = option.dataset.type;

    deliveryOptions.forEach((opt) => opt.classList.remove("active"));
    option.classList.add("active");
    deliveryType = type;

    if (addressBlock) addressBlock.classList.add("hidden");
    if (qrBlock) qrBlock.classList.add("hidden");

if (type === "delivery" && addressBlock) {
  addressBlock.classList.remove("hidden");
  // Задержка для гарантии что блок стал видимым
  setTimeout(function () {
    if (typeof window.initAddressAutocomplete === "function") {
      window.initAddressAutocomplete();
    }
  }, 100);
} else if (type === "table" && qrBlock) {
      qrBlock.classList.remove("hidden");
      // Предварительная проверка камеры
      checkCameraAvailability().then((result) => {
        if (!result.available) {
          showOrderMessage(`⚠️ ${result.reason}`, "warning");
        }
      });
    }

    if (confirmBtn) confirmBtn.disabled = false;

    if (type !== "table") {
      stopQrScanner();
    }
  }

  // Назначаем обработчики на кнопки доставки
  deliveryOptions.forEach((option) => {
    option.addEventListener("click", handleDeliveryOptionClick);
  });

  // В cart.js обновите обработчик scanQrBtn
  if (scanQrBtn) {
    scanQrBtn.addEventListener("click", async function () {

      // ДОБАВЬТЕ ЭТУ ПРОВЕРКУ
      if (typeof QRScannerManager === "undefined") {
        showOrderMessage("❌ Библиотека сканера не загружена", "error");
        return;
      }

      // Проверяем что менеджер существует и сканирует
      if (window.qrScannerManager && window.qrScannerManager.isScanning) {
        try {
          await window.qrScannerManager.stopScanning();
          scanQrBtn.textContent = "📷 Сканировать";
          return;
        } catch (error) {
        }
      }
      try {
        // Проверяем поддержку камеры
        const cameraSupport = await checkCameraAvailability();
        if (!cameraSupport.available) {
          showOrderMessage(`❌ ${cameraSupport.reason}`, "error");
          return;
        }

        // Явно запрашиваем разрешение
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
          },
        });

        // Немедленно освобождаем поток
        stream.getTracks().forEach((track) => track.stop());

        // Создаем менеджер если не существует
        if (!window.qrScannerManager) {
          window.qrScannerManager = new QRScannerManager();
        }

        await window.qrScannerManager.startScanning(
          "qr-scanner-container",
          (decodedText) => {
            if (tableInput) tableInput.value = decodedText;
            if (qrResult) qrResult.textContent = `Стол №${decodedText}`;

            // Безопасная остановка сканера
            if (window.qrScannerManager) {
              window.qrScannerManager.stopScanning().catch(() => {});
            }
            scanQrBtn.textContent = "📷 Сканировать";
          }
        );

        scanQrBtn.textContent = "⏹️ Остановить";
      } catch (error) {

        // ФИКС: Безопасная обработка ошибок
        const errorMsg = error?.message || "UNKNOWN_ERROR";
        let userMessage = `❌ Ошибка сканирования: ${errorMsg}`;

        switch (errorMsg) {
          case "PERMISSION_DENIED":
            userMessage = `❌ Разрешение на камеру не предоставлено<br>
                    <div class="camera-instructions">
                    <ol>
                        <li>Нажмите на значок камеры 📷 в адресной строке</li>
                        <li>Выберите "Разрешить" для доступа к камере</li>
                        <li>Нажмите "Сканировать" снова</li>
                    </ol>
                    </div>`;
            break;

          case "CAMERA_NOT_FOUND":
            userMessage = `❌ Камера не найдена<br>
                    <div class="camera-instructions">
                    <p>На этом устройстве не обнаружена камера.</p>
                    <p>Используйте мобильное устройство для сканирования QR-кода.</p>
                    </div>`;
            break;

          case "QR_CODE_NOT_FOUND":
            userMessage = `❌ QR-код не распознан<br>
                    <div class="camera-instructions">
                    <p>Попробуйте:</p>
                    <ol>
                        <li>Убедитесь, что QR-код хорошо освещен</li>
                        <li>Поднесите камеру ближе к коду</li>
                        <li>Держите телефон неподвижно</li>
                    </ol>
                    </div>`;
            break;

          case "CAMERA_NOT_SUPPORTED":
            userMessage = `❌ Камера не поддерживается<br>
                    <div class="camera-instructions">
                    <p>Ваш браузер или устройство не поддерживает доступ к камере.</p>
                    </div>`;
            break;

          case "CONFIG_ERROR":
            userMessage = `❌ Ошибка конфигурации камеры<br>
                    <div class="camera-instructions">
                    <p>Попробуйте обновить страницу и повторить попытку.</p>
                    </div>`;
            break;

          default:
            userMessage = `❌ Ошибка сканирования: ${errorMsg}`;
        }

        showOrderMessage(userMessage, "error");
        scanQrBtn.textContent = "📷 Сканировать";

        // Безопасная остановка сканера при ошибке
        if (window.qrScannerManager) {
          window.qrScannerManager.stopScanning().catch(() => {});
        }
      }
    });
  }

  // Добавьте эту функцию в cart.js если её нет
  async function checkCameraAvailability() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return {
          available: false,
          reason: "Ваш браузер не поддерживает доступ к камере",
        };
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(
        (device) => device.kind === "videoinput"
      );

      if (videoDevices.length === 0) {
        return {
          available: false,
          reason: "Камера не обнаружена на этом устройстве",
        };
      }

      return {
        available: true,
        devices: videoDevices,
      };
    } catch (error) {
      return {
        available: false,
        reason: "Ошибка при проверке камеры: " + error.message,
      };
    }
  }

  // Проверяем камеру при загрузке страницы
  document.addEventListener("DOMContentLoaded", async function () {
    const cameraCheck = await checkCameraAvailability();
    if (!cameraCheck.available) {
      console.warn("Camera not available:", cameraCheck.reason);
    }
  });

  // Оформление заказа
  function proceedToCheckout() {
    if (!deliveryType) {
      showOrderMessage("❌ Выберите тип получения заказа", "error");
      return;
    }

    let details = "";
    if (deliveryType === "delivery") {
      details = addressInput ? addressInput.value.trim() : "";
      if (!details) {
        showOrderMessage("❌ Введите адрес доставки", "error");
        return;
      }
    } else if (deliveryType === "table") {
      details = tableInput ? tableInput.value.trim() : "";
      if (!details) {
        showOrderMessage("❌ Отсканируйте QR-код стола", "error");
        return;
      }
    } else {
      // Для других типов (bar, takeaway)
      details = deliveryType;
    }

    localStorage.setItem("deliveryType", deliveryType);
    localStorage.setItem("deliveryDetails", details);
    hideModal();

    // Останавливаем сканер перед переходом
    stopQrScanner();

    setupCheckoutButton();
  }

  // Обработчики кнопок
  if (confirmBtn) {
    confirmBtn.addEventListener("click", proceedToCheckout);
  }

  if (cancelBtn) {
    cancelBtn.addEventListener("click", hideModal);
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", function (e) {
      e.preventDefault();

      if (cart.getTotalCount() === 0) {
        showOrderMessage("❌ Корзина пуста!", "error");
        return;
      }

      // Сброс предыдущего выбора
      deliveryType = null;
      deliveryOptions.forEach((b) => b.classList.remove("active"));
      if (addressInput) addressInput.value = "";
      if (tableInput) tableInput.value = "";
      if (qrResult) qrResult.textContent = "";
      if (addressBlock) addressBlock.classList.add("hidden");
      if (qrBlock) qrBlock.classList.add("hidden");
      if (confirmBtn) confirmBtn.disabled = true;
      stopQrScanner();

      showModal();
    });
  }

document.addEventListener("click", function (e) {
  if (e.target.closest('.delivery-option[data-type="delivery"]')) {
    // Небольшая задержка чтобы убедиться что блок адреса стал видимым
    setTimeout(function() {
      if (typeof window.initAddressAutocomplete === "function") {
        window.initAddressAutocomplete();
      }
    }, 100);
  }
});

  // Обработчик для кнопки "Очистить"
  const clearCartBtn = document.getElementById("clear-cart-btn");
  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", function (e) {
      e.preventDefault();
      clearCart();
    });
  }

  // ==================== НАШ АВТОДОПОЛНИТЕЛЬ АДРЕСОВ ====================
window.initAddressAutocomplete = function() {
    
    const addressInput = document.getElementById('deliveryAddress');
    if (!addressInput) {
        return;
    }
    
    // Если уже инициализирован - выходим
    if (addressInput.classList.contains('address-autocomplete-initialized')) {
        return;
    }
    
    // Создаем контейнер для подсказок
    const suggestionsContainer = document.createElement('div');
    suggestionsContainer.className = 'address-suggestions';
    suggestionsContainer.style.cssText = `
        position: absolute;
        background: white;
        border: 1px solid #ddd;
        border-radius: 4px;
        max-height: 200px;
        overflow-y: auto;
        z-index: 10000;
        display: none;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    `;
    
    addressInput.parentNode.appendChild(suggestionsContainer);
    
    // Обработчики событий
    addressInput.addEventListener('input', function(e) {
        const value = e.target.value.trim();
        
        if (value.length < 2) {
            suggestionsContainer.style.display = 'none';
            return;
        }
        
        // Получаем подсказки из нашего массива улиц
        const suggestions = window.mahachkalaStreets.filter(street => 
            street.toLowerCase().includes(value.toLowerCase())
        ).slice(0, 8); // Ограничиваем 8 подсказками
        
        showSuggestions(suggestions);
    });
    
    addressInput.addEventListener('blur', function() {
        setTimeout(() => {
            suggestionsContainer.style.display = 'none';
        }, 200);
    });
    
    addressInput.addEventListener('focus', function(e) {
        const value = e.target.value.trim();
        if (value.length >= 2) {
            const suggestions = window.mahachkalaStreets.filter(street => 
                street.toLowerCase().includes(value.toLowerCase())
            ).slice(0, 8);
            showSuggestions(suggestions);
        }
    });
    
    function showSuggestions(suggestions) {
        if (suggestions.length === 0) {
            suggestionsContainer.style.display = 'none';
            return;
        }
        
        suggestionsContainer.innerHTML = '';
        
        suggestions.forEach(street => {
            const div = document.createElement('div');
            div.textContent = street;
            div.style.cssText = 'padding: 10px; cursor: pointer; border-bottom: 1px solid #f0f0f0; transition: background-color 0.2s;';
            div.addEventListener('mouseover', () => div.style.background = '#f8f9fa');
            div.addEventListener('mouseout', () => div.style.background = 'white');
            div.addEventListener('click', () => {
                addressInput.value = street;
                suggestionsContainer.style.display = 'none';
            });
            
            suggestionsContainer.appendChild(div);
        });
        
        suggestionsContainer.style.display = 'block';
        
        // Позиционируем под инпутом
        const rect = addressInput.getBoundingClientRect();
        suggestionsContainer.style.top = (rect.bottom + window.scrollY) + 'px';
        suggestionsContainer.style.left = rect.left + 'px';
        suggestionsContainer.style.width = rect.width + 'px';
    }
    
    // Помечаем как инициализированный
    addressInput.classList.add('address-autocomplete-initialized');
};

}); // ← ЭТО ЗАКРЫВАЕТ ОСНОВНОЙ document.addEventListener("DOMContentLoaded"

/* === «Повторить заказ» (работает только там, где подключён cart.js) === */
document.addEventListener('click', e => {
  // Пропускаем все клики, кроме тех, что по кнопке "Повторить"
  const btn = e.target.closest('.checkout-btn');
  if (!btn) return;
  
  // Проверяем, что это именно кнопка "Повторить" (по тексту или иконке)
  const btnText = btn.textContent.trim();
  const hasRepeatIcon = btn.querySelector('.fa-redo');
  
  if (!btnText.includes('Повторить') && !hasRepeatIcon) {
    return;
  }
  
  e.preventDefault();
  e.stopPropagation();
  
  // Ищем форму разными способами
  let form = btn.closest('.repeat-order-form');
  if (!form) form = btn.closest('form');
  if (!form) form = btn.closest('.order-actions')?.querySelector('form');
  
  if (!form) return;
  
  // Получаем orderId из dataset формы или из data-атрибута кнопки
  const orderId = form.dataset.orderId || btn.dataset.orderId;
  if (!orderId) return;
  
  // Используем confirm из account.js (более простое сообщение)
  if (!confirm('Добавить все товары из заказа ' + orderId + ' в корзину?')) return;

  // Показываем индикатор загрузки
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Загрузка...';
  btn.disabled = true;

  // Создаем FormData вручную, так как форма может быть не найдена
  const fd = new FormData();
  fd.append('action', 'repeat_order');
  fd.append('order_id', orderId);
  fd.append('csrf_token', document.querySelector('input[name="csrf_token"]')?.value || '');
  
  fetch('customer_orders.php', {
    method: 'POST',
    body: fd,
    headers: {
      'X-Requested-With': 'XMLHttpRequest'
    }
  })
  .then(response => {
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return response.json();
    } else {
      return response.text().then(text => {
        throw new Error('Сервер вернул не JSON ответ');
      });
    }
  })
  .then(data => {
    if (data.success) {
      // 1. Очищаем корзину
      cart.items = {};
      cart.products = {};

      // 2. Заполняем новыми данными
      for (const productId in data.products) {
        const product = data.products[productId];
        cart.addProduct(
          product.id,
          product.name,
          product.price,
          product.image,
          product.calories,
          product.protein,
          product.fat,
          product.carbs
        );
        cart.items[productId] = data.cart[productId];
      }

      // 3. Сохраняем в localStorage
      localStorage.setItem('cart', JSON.stringify(cart.items));
      localStorage.setItem('products', JSON.stringify(cart.products));

      // 4. Обновляем UI
      renderCartItems(cart.items, cart.products);
      updateAllCartButtons();
      updateCartCounter();
      updateOrderSummary();

      // Используем showNotification из account.js вместо showOrderMessage
      if (typeof showNotification !== 'undefined') {
        showNotification('Заказ добавлен в корзину', 'success');
      } else {
        alert('Заказ добавлен в корзину');
      }
      
      // Переадресация на страницу корзины через 1 секунду
      setTimeout(() => {
        window.location.href = 'cart.php';
      }, 1000);
    } else {
      throw new Error(data.error || 'Не удалось повторить заказ');
    }
  })
  .catch(error => {
    if (typeof showNotification !== 'undefined') {
      showNotification(error.message || 'Ошибка при повторении заказа', 'error');
    } else {
      alert('Ошибка: ' + error.message);
    }
  })
  .finally(() => {
    // Восстанавливаем кнопку
    btn.innerHTML = originalText;
    btn.disabled = false;
  });
});