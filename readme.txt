================================================================================
README.txt — ПОЛНОЕ РУКОВОДСТВО ПО ПРОЕКТУ «labus»
================================================================================
Последнее обновление: 2024-12-05  
Версия: v2024.12  
Язык: Русский  
Аудитория: любой разработчик/админ, который первый раз видит этот код
--------------------------------------------------------------------------------

1. 30-СЕКУНДНОЕ ОПИСАНИЕ
-----------------------
labus — это полный цикл цифрового меню: клиент просматривает блюда, добавляет в
корзину, оплачивает (в будущем), официант получает заказ на панели, владелец
смотрит аналитику. PWA-приложение: ставится на телефон, работает офлайн.

2. ЧТО ЗА ЧТО ОТВЕЧАЕТ
----------------------
index.php          Landing + PWA-приглашение
menu.php           Публичное меню (3 варианта отображения)
cart.php           Корзина и оформление заказа
auth.php           Регистрация / вход / восстановление пароля
account.php        Личный кабинет клиента
employee.php       Панель официанта / админа заказов
owner.php          Аналитика владельца (продажи, прибыль, KPI)
admin-menu.php     CRUD-блюд, дизайн, загрузка CSV, файловый менеджер
offline.html       Страница при отсутствии интернета (sw.js выдаёт её)
sw.js              Service Worker: кэш, офлайн, авто-обновление версии

3. БЫСТРЫЙ СТАРТ НОВИЧКА
------------------------
1. Поставьте PHP ≥ 8.2, MySQL ≥ 8.0, nginx.
2. `git clone <repo>` → папка `labus` = DOCUMENT_ROOT.
3. `cp config.php.example config.php` и внесите:
      DB_HOST, DB_NAME, DB_USER, DB_PASS
   Telegram-бот токен и SMTP-пароль (если нужны уведомления).
4. Импортируйте SQL-файл из архива `database/schema.sql`.
5. `chown -R www-data:www-data data/tmp` (сессии).
6. Откройте https://ваш_домен — должно открыться меню.

4. ДЕРЕВО ФАЙЛОВ (как на скриншотах)
-----------------------------------
labus/
├── api/
│   ├── report.php         # GET /api/report?report=sales&period=day
│   └── version.php        # JSON {"version":"2024.12.01"}
├── css/                   # все стили (account, menu, owner, etc.)
├── data/
│   ├── cache/             # кеш-файлы
│   ├── logs/              # nginx/php ошибки
│   └── tmp/               # PHP session.save_path
├── fonts/                 # .woff/.woff2 шрифты
├── icons/                 # PWA-иконки (128-512 px)
├── images/
│   ├── Coctal/            # картинки коктейлей
│   ├── Pizza/             # картинки пиццы
│   ├── Sets/              # сеты
│   ├── Snaks/             # закуски
│   └── screenshot*.webp   # скриншоты для PWA
├── js/
│   ├── app.js             # главный бандл
│   ├── cart.js            # корзина + localStorage
│   ├── file-manager.js    # админ-загрузка файлов
│   ├── owner.js           # графики на странице owner
│   ├── pwa-install.js     # кнопка «установить приложение»
│   ├── qr-scanner.js      # сканер QR-столов
│   ├── security.js        # клиентские HMAC/CSRF
│   └── ws-orders.js       # SSE-обновления заказов
├── phpmailer/             # библиотека PHPMailer
├── *.php                  # все роуты (auth, employee, etc.)
├── sw.js                  # Service Worker
├── manifest.json          # PWA-манифест
├── offline.html           # офлайн-страница
└── version.json           # версия для cache-busting

5. КОНФИГУРАЦИОННЫЕ ФАЙЛЫ
------------------------
config.php (не в git) содержит:
  DB_HOST, DB_NAME, DB_USER, DB_PASS,
  TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID,
  SMTP_USER, SMTP_PASS, SMTP_FROM.

php.ini (production) уже лежит в корне и задаёт:
  session.cookie_lifetime = 31536000 (1 год),
  opcache.enable = 1,
  memory_limit = 256M.

6. СЕССИИ И БЕЗОПАСНОСТЬ
-----------------------
- session_init.php стартует сессию со строгим режимом,
  SameSite=Strict, HttpOnly, Secure, 1-годичная кука,
  регенерация ID каждый час.
- Все POST-запросы проверяют `$_SESSION['csrf_token']`.
- CSP 3-го уровня: nonce для скриптов и стилей, блокировка inline.

7. РОЛИ И ДОСТУП
----------------
Гость                  → только просмотр меню
Авторизованный клиент  → account.php, история заказов
Сотрудник/админ        → employee.php (изменение статусов)
Владелец               → owner.php + admin-menu.php (всё)

Файл require_auth.php принимает глобальную переменную
$required_role = 'owner|admin|employee' и делает редирект при несоответствии.

8. ДАННЫЕ (БАЗА MYSQL)
----------------------
Таблицы:
  users           id, email, password_hash, name, phone, role, is_active, menu_view
  menu_items      id, name, description, composition, price, image, calories, ...
  orders          id, user_id, items(JSON), total, status, delivery_type, created_at
  auth_tokens     selector, hashed_validator, expires_at (remember-me)
  order_status_history  id, order_id, status, changed_by, changed_at

9. ЖИЗНЕННЫЙ ЦИКЛ ЗАКАЗА
-----------------------
Приём → готовим → доставляем → завершён  
Переходы делаются кнопкой «На кухню», «В доставку», «Принято».
Каждый переход пишется в order_status_history.

10. КЭШ, ОФФЛАЙН, АВТО-ОБНОВЛЕНИЯ
---------------------------------
- sw.js кэширует статику на 1 год, HTML — no-store.  
- При публикации новой версии достаточно изменить version.json,
  sw.js выдаст клиентам новый кэш.  
- offline.html показывается если пропал интернет.

11. МЕТОДЫ БАЗЫ ДАННЫХ
---------------------------------

Полная документация методов класса Database
(файл db.php) — актуально на 03.09.2025
📌 Общая информация
Класс: Database (Singleton)
Файл: db.php
Подключение: require_once __DIR__ . '/db.php'; $db = Database::getInstance();
Тип СУБД: MySQL (PDO)
Кодировка: utf8mb4, timezone +03:00
🔑 Ключевые методы
static getInstance(): Database
Возвращает единственный экземпляр класса.
🥗 Меню
Table
Copy
Метод	Параметры	Возвращает	Описание
getMenuItems(?string $category = null): array	категория или null	[...]	Только активные (available = 1) товары, отсортировано по категории и имени.
getProductById(int $id): ?array	ID товара	null или ассоц. массив	Полные данные товара.
getUniqueCategories(): array	—	[['category' => '...'], ...]	Уникальные категории активного меню.
addMenuItem(...): bool	11 параметров (name, description, composition, price, image, calories, protein, fat, carbs, category, available)	true/false	Добавляет новый товар.
updateMenuItems(...): bool	12 параметров (id + 11 полей)	true/false	Обновляет существующий товар.
bulkUpdateMenu(resource $csvHandle, string $delimiter = ';'): bool	CSV-файл и разделитель	true/false	Массовое обновление/добавление через CSV (UTF-8).
👤 Пользователи и сессии
Table
Copy
Метод	Параметры	Возвращает	Описание
`createUser(string email,stringhash, string name,?stringphone, string $token): int	false`	email, password_hash, имя, телефон, verification_token	ID нового пользователя	Роль = customer, активен после подтверждения.
getUserByEmail(string $email): ?array	email	null или массив	Без пароля.
getUserById(int $id): ?array	ID	null или массив	Без пароля, поля: id, email, name, phone, is_active, role, menu_view.
updateUser(int $id, string $name, ?string $phone): bool	ID, имя, телефон	true/false	Обновление профиля.
updatePassword(int $id, string $newHash): bool	ID, новый hash	true/false	Смена пароля.
updateMenuView(int $userId, string $view): bool	ID, 'default'	'alt'	'info'	Сохранить предпочтение вида меню.
verifyUser(string $token): string	verification_token	'success'	'invalid_token'	'already_verified'	Подтверждение email.
🔐 Remember-me токены
Table
Copy
Метод	Параметры	Возвращает	Описание
saveRememberToken(int $userId, string $selector, string $hashedValidator, int $expires): bool	—	true/false	Сохраняет токен в auth_tokens.
getRememberToken(string $selector): ?array	selector	массив или null	Возвращает token-запись.
updateRememberToken(string $selector, string $hashedValidator): bool	selector, new hash	true/false	Ротация токена.
deleteRememberToken(string $selector): bool	selector	true/false	Удаляет токен.
deleteExpiredTokens(): bool	—	true/false	Чистит просроченные.
🛒 Заказы
Table
Copy
Метод	Параметры	Возвращает	Описание
`createOrder(int userId,arrayitems, float total,stringdeliveryType = 'bar', string $deliveryDetail = ''): int	false`	массив товаров, итого, тип доставки, детали	ID нового заказа	status = 'Приём'.
getOrderById(int $orderId): ?array	ID заказа	массив или null	Данные + декодированные items.
getAllOrders(): array	—	[...]	Все заказы с именами пользователей.
getUserOrders(int $userId): array	ID пользователя	[...]	Заказы пользователя.
getUniqueOrderStatuses(): array	—	[['status' => '...'], ...]	Статусы в правильном порядке.
getOrderStatus(int $orderId): ?string	ID заказа	строка-статус или null	Быстрая проверка.
updateOrderStatus(int $orderId, string $newStatus, ?int $userId = null): bool	ID, новый статус, кто изменил	true/false	Атомарно + запись в историю.
getOrderUpdatesSince(int $timestamp): array	UNIX-time	[{id, status, updated_at}]	Для SSE / polling.
📊 Отчёты владельца
Table
Copy
Метод	Параметры	Возвращает	Описание
getSalesReport(string $period = 'day'): array	'day'	'week'	'month'	'year'	Выручка/кол-во заказов/средний чек за период.
getProfitReport(string $period): array	см. выше	Прибыль, расходы, рентабельность.
getEfficiencyReport(string $period): array	—	Время обработки по типам доставки.
getTopCustomers(string $period, int $limit = 20): array	—	Топ клиентов/заказы.
getTopDishes(string $period, int $limit = 20): array	—	Топ блюд по прибыли.
getEmployeeStats(string $period, int $limit = 20): array	—	Статистика по сотрудникам.
getHourlyLoad(string $period): array	—	Загруженность по часам.
🛠 Утилиты
Table
Copy
Метод	Параметры	Возвращает	Описание
scalar(string $sql, array $params = [])	SQL, placeholders	значение или null	Быстрый SELECT COUNT(*), MAX() и т.д.
getConnection(): PDO	—	объект PDO	Для кастомных запросов.
close(): void	—	—	Закрывает соединение и сбрасывает singleton.
🧪 Пример использования
php
Copy
$db = Database::getInstance();

// 1. Получить меню категории
$items = $db->getMenuItems('Закуски');

// 2. Создать заказ
$orderId = $db->createOrder(
    $_SESSION['user_id'],
    [['id' => 5, 'quantity' => 2]],
    600,
    'delivery',
    'ул. Ленина, 10'
);

// 3. Вывести отчёт
$report = $db->getSalesReport('week');
📁 Файлы, затрагивающие класс
db.php — сам класс
session_init.php — register_shutdown_function() + Database::getInstance()
Все контроллеры: menu.php, cart.php, admin-menu.php, employee.php, owner.php, account.php, auth.php, verify.php, password-reset.php, update_order_status.php, API-файлы в /api/
🛡️ Безопасность
Все запросы через подготовленные выражения (prepareCached).
PDO::ERRMODE_EXCEPTION включён.
Транзакции в updateOrderStatus() и createOrder().