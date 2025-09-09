<?php
// Начало сессии с безопасными настройками
require_once __DIR__ . '/session_init.php';

// Генерируем nonce для CSP
$styleNonce = base64_encode(random_bytes(16));
$scriptNonce = $_SESSION['csp_nonce']['script'] ?? '';
?>
<!DOCTYPE html>
<html lang="ru">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?= $_SESSION['csrf_token'] ?? '' ?>">
    <meta http-equiv="Permissions-Policy" content="camera=(self 'https://menu.pub.labus.pro'), microphone=()">
    <meta http-equiv="Content-Security-Policy" content="media-src 'self' blob:;">
    <title>labus | labus</title>
</head>

<body id="body" data-is-logged-in="<?= isset($_SESSION['user_id']) ? 'true' : 'false' ?>">>
    <?php
    // Вставка JavaScript для повторения заказа
    if (isset($_SESSION['repeat_order_js'])) {
        echo $_SESSION['repeat_order_js'];
        unset($_SESSION['repeat_order_js']);
    }
    ?>
    <?php require_once __DIR__ . '/header.php'; ?>
    <section id="menu" class="section menu">
        <div class="container-cart">
            <div class="section-header-menu">
                <h2>Заказ</h2>
                <a href="menu.php" class="back-to-menu-btn">В меню</a>
            </div>
            <div id="cart-items-container" class="cart-items-container">
                <div class="empty-cart">
                    <p>Ваша корзина пуста</p>
                </div>
            </div>

            <div class="clear-cart-container">
                <button id="clear-cart-btn" class="checkout-btn">Очистить</button>
                <button id="checkout-btn" class="checkout-btn" disabled>Заказать</button>
            </div>
            <div id="cart-total" class="cart-total">
                Итого: 0 ₽
            </div>
            <div class="cart-summary-container">
                <div id="nutrition-summary" class="nutrition-summary"></div>
            </div>
            <div id="orderMessage" class="hidden"></div>
        </div>
    </section>

    <!-- Модальное окно выбора типа доставки (измененная версия) -->
    <div id="deliveryModal" class="delivery">
        <div class="delivery-content">
            <h3>Выберите тип получения заказа</h3>
            <div class="delivery-options">
                <div class="delivery-option" data-type="bar">На бар</div>
                <div class="delivery-option" data-type="table">За стол</div>
                <div class="delivery-option" data-type="takeaway">На вынос</div>
                <div class="delivery-option" data-type="delivery">Доставка</div>
            </div>

            <!-- Блок для адреса доставки -->
            <div id="deliveryAddressBlock" class="delivery-extra-block hidden">
                <label>Укажите адрес:</label>
                <input type="text" id="deliveryAddress" placeholder="Введите адрес доставки" autocomplete="address-line1">
            </div>

            <!-- Блок для сканирования QR-кода -->
            <div id="tableQrBlock" class="delivery-extra-block hidden">
                <label>Отсканируйте QR-код стола:</label>
                <div id="qr-scanner-container" class="qr-scanner-container"></div>
                <button type="button" id="scanQrBtn" class="scan-btn">📷 Сканировать</button>
                <input type="hidden" id="tableNumber">
                <div id="qrResult" class="qr-result"></div>
            </div>

            <div class="delivery-modal-buttons">
                <button id="confirmDeliveryBtn" class="checkout-btn" disabled>Подтвердить</button>
                <button id="cancelDeliveryBtn" class="checkout-btn cancel-btn">Отмена</button>
            </div>
        </div>
    </div>

    <link rel="stylesheet" href="/css/fa-styles.css?v=<?= htmlspecialchars($_SESSION['app_version'] ?? '1.0.0') ?>">
    <script src="/js/jquery.min.js?v=<?= htmlspecialchars($_SESSION['app_version'] ?? '1.0.0') ?>" defer nonce="<?= $scriptNonce ?>"></script>
    <script src="/js/mahachkala-streets.js" defer></script>
    <script src="/js/html5-qrcode.min.js" defer nonce="<?= $scriptNonce ?>"></script>
    <script src="/js/qr-scanner.js" defer nonce="<?= $scriptNonce ?>"></script>
    <script src="/js/security.js?v=<?= htmlspecialchars($_SESSION['app_version'] ?? '1.0.0') ?>" defer nonce="<?= $scriptNonce ?>"></script>
    <script src="/js/cart.js?v=<?= htmlspecialchars($_SESSION['app_version'] ?? '1.0.0') ?>" defer nonce="<?= $scriptNonce ?>"></script>
    <script src="/js/app.js?v=<?= htmlspecialchars($_SESSION['app_version'] ?? '1.0.0') ?>" defer nonce="<?= $scriptNonce ?>"></script>
</body>

</html>