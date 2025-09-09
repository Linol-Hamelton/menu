// admin-file-manager.js
document.addEventListener('DOMContentLoaded', () => {
    initializeFileManager();
    initializeDesignManager();
});

// window.__STYLE_NONCE__ = '<?= $cspNonce ?>';

// ===== Управление файлами =====
let currentFolder = '';
let currentPath   = '';
let pathHistory   = [];

function initializeFileManager() {
    // кнопки «открыть нужный раздел»
    document.getElementById('browseImages')?.addEventListener('click', () => browseFiles('images'));
    document.getElementById('browseFonts')?.addEventListener('click', () => browseFiles('fonts'));
    document.getElementById('browseIcons')?.addEventListener('click', () => browseFiles('icons'));

    // кнопки действий
    document.getElementById('uploadFileBtn')?.addEventListener('click', uploadFile);
    document.getElementById('createFolderBtn')?.addEventListener('click', createFolder);
    document.getElementById('goBackBtn')?.addEventListener('click', goBack);
}

/* ------------------------------------------
   Навигация по папкам
------------------------------------------ */
function browseFiles(folder, subfolder = '') {
    currentFolder = folder;
    currentPath   = subfolder;
    pathHistory   = [];

    renderCurrentPath();
    document.getElementById('fileBrowser').style.display = 'block';
    loadFiles(folder, subfolder);
}

function renderCurrentPath() {
    const label = currentFolder + (currentPath ? '/' + currentPath : '');
    document.getElementById('currentFolder').textContent = label;
    
    // Управляем видимостью через класс вместо inline-style
    const backBtn = document.getElementById('goBackBtn');
    if (pathHistory.length) {
        backBtn.classList.add('visible');
    } else {
        backBtn.classList.remove('visible');
    }
}

function loadFiles(folder, subfolder = '') {
    let url = `file-manager.php?action=list&folder=${encodeURIComponent(folder)}`;
    if (subfolder) url += `&subfolder=${encodeURIComponent(subfolder)}`;

    fetch(url)
        .then(r => r.json())
        .then(data => {
            const list = document.getElementById('fileList');
            list.innerHTML = '';

            if (!data.items || data.items.length === 0) {
                list.innerHTML = '<div class="file-item empty">Папка пуста</div>';
                return;
            }

            data.items.forEach(item => {
                const row = document.createElement('div');
                row.className = 'file-item ' + item.type;

                if (item.type === 'folder') {
                    row.innerHTML = `
                        <span class="file-icon">📁</span>
                        <span class="file-name">${item.name}/</span>
                        <div class="file-actions">
                            <button class="file-open-btn" data-path="${item.path}">Открыть</button>
                            <button class="file-delete-btn" data-path="${item.path}" data-type="folder">Удалить</button>
                        </div>`;
                } else {
                    row.innerHTML = `
                        <span class="file-icon">📄</span>
                        <span class="file-name">${item.name}</span>
                        <div class="file-actions">
                            <button class="file-delete-btn" data-path="${item.path}" data-type="file">Удалить</button>
                        </div>`;
                }
                list.appendChild(row);
            });

            // вешаем обработчики
            list.querySelectorAll('.file-open-btn').forEach(btn =>
                btn.addEventListener('click', () => {
                    pathHistory.push(currentPath);
                    currentPath = btn.dataset.path;
                    renderCurrentPath();
                    loadFiles(currentFolder, currentPath);
                })
            );

            list.querySelectorAll('.file-delete-btn').forEach(btn =>
                btn.addEventListener('click', () => deleteItem(currentFolder, btn.dataset.path, btn.dataset.type))
            );
        })
        .catch(err => {
            console.error(err);
            document.getElementById('fileList').innerHTML = '<div class="file-item error">Ошибка загрузки</div>';
        });
}

/* ------------------------------------------
   Действия: назад / создать папку / удалить
------------------------------------------ */
function goBack() {
    if (!pathHistory.length) return;
    currentPath = pathHistory.pop();
    renderCurrentPath();
    loadFiles(currentFolder, currentPath);
}

function createFolder() {
    const name = prompt('Введите название папки:')?.trim();
    if (!name) return;

    if (!/^[a-zA-Z0-9_\- ]+$/.test(name)) {
        alert('Название может содержать только буквы, цифры, пробел, дефис или подчёркивание.');
        return;
    }

    const csrf = document.querySelector('input[name="csrf_token"]')?.value || '';

    fetch('file-manager.php?action=create_folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: currentFolder, subfolder: currentPath, name, csrf_token: csrf })
    })
        .then(r => r.json())
        .then(res => {
            if (res.success) {
                loadFiles(currentFolder, currentPath);
            } else {
                alert('Ошибка: ' + res.error);
            }
        })
        .catch(() => alert('Ошибка создания папки'));
}

function deleteItem(folder, path, type) {
    const what = type === 'folder' ? 'папку' : 'файл';
    if (!confirm(`Удалить ${what} «${path}»?`)) return;

    const csrf = document.querySelector('input[name="csrf_token"]')?.value || '';

    fetch('file-manager.php?action=delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder, path, type, csrf_token: csrf })
    })
        .then(r => r.json())
        .then(res => {
            if (res.success) {
                loadFiles(currentFolder, currentPath);
            } else {
                alert('Ошибка удаления: ' + res.error);
            }
        })
        .catch(() => alert('Ошибка удаления'));
}

/* ------------------------------------------
   Загрузка файлов
------------------------------------------ */
function uploadFile() {
    const input = document.getElementById('fileUpload');
    const files = input.files;
    
    if (!files || files.length === 0) {
        return alert('Выберите файлы для загрузки');
    }

    // Показываем прогресс-бар
    const progressContainer = document.querySelector('.upload-progress');
    const progressBar = document.querySelector('.progress');
    const progressText = document.querySelector('.progress-text');
    const uploadBtn = document.getElementById('uploadFileBtn');
    
    progressContainer.style.display = 'block';
    progressBar.style.width = '0%';
    progressText.textContent = '0%';
    uploadBtn.classList.add('uploading');
    uploadBtn.disabled = true;

    let uploadCount = 0;
    let successCount = 0;
    let errorCount = 0;

    // Функция для обновления прогресса
    function updateProgress() {
        const percentComplete = (uploadCount / files.length) * 100;
        progressBar.style.width = percentComplete + '%';
        progressText.textContent = Math.round(percentComplete) + '%';
    }

    // Функция для обработки одного файла
    function uploadSingleFile(file) {
        const data = new FormData();
        data.append('file', file);
        data.append('folder', currentFolder);
        data.append('subfolder', currentPath);
        data.append('csrf_token', document.querySelector('input[name="csrf_token"]')?.value || '');

        return fetch('file-manager.php?action=upload', { method: 'POST', body: data })
            .then(r => r.json())
            .then(res => {
                uploadCount++;
                updateProgress();
                
                if (res.success) {
                    successCount++;
                } else {
                    errorCount++;
                    console.error('Ошибка загрузки файла:', file.name, res.error);
                }

                // Обновляем статус
                if (uploadCount === files.length) {
                    // Все файлы обработаны
                    if (errorCount === 0) {
                        alert(`Успешно загружено ${successCount} файлов!`);
                    } else {
                        alert(`Загружено ${successCount} из ${files.length} файлов. Ошибок: ${errorCount}`);
                    }
                    
                    // Сбрасываем инпут и скрываем прогресс
                    resetUploadUI();
                }
            })
            .catch(err => {
                uploadCount++;
                errorCount++;
                updateProgress();
                console.error('Ошибка загрузки файла:', file.name, err);
                
                if (uploadCount === files.length) {
                    alert(`Загружено ${successCount} из ${files.length} файлов. Ошибок: ${errorCount}`);
                    resetUploadUI();
                }
            });
    }

    // Функция для сброса UI после загрузки
    function resetUploadUI() {
        input.value = '';
        progressContainer.style.display = 'none';
        uploadBtn.classList.remove('uploading');
        uploadBtn.disabled = false;
        loadFiles(currentFolder, currentPath);
    }

    // Запускаем загрузку всех файлов
    Array.from(files).forEach(file => {
        uploadSingleFile(file);
    });
}

/* ------------------------------------------
   Утилиты
------------------------------------------ */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ===== Управление дизайном (шрифты и цвета) =====
function initializeDesignManager() {
    // Инициализируем управление названием проекта
    initializeProjectNameManager();
    
    // Проверяем, есть ли на странице элементы управления дизайном
    const hasDesignControls = document.querySelector('.font-controls') || 
                             document.querySelector('.color-controls');
    
    // Загружаем шрифты и настройки ТОЛЬКО если на странице есть элементы дизайна
    if (hasDesignControls) {
        loadFonts();
        
        document.querySelectorAll('.font-override-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', function() {
                const targetId = this.id.replace('Override', '');
                const selector = document.getElementById(targetId);
                selector.disabled = !this.checked;
            });
        });

        document.querySelectorAll('input[type="color"]').forEach(input => {
            input.addEventListener('change', function() {
                const valueDisplay = this.nextElementSibling;
                if (valueDisplay && valueDisplay.classList.contains('color-value')) {
                    valueDisplay.textContent = this.value;
                }
            });
        });

        document.getElementById('saveFontsBtn')?.addEventListener('click', saveFonts);
        document.getElementById('saveColorsBtn')?.addEventListener('click', saveColors);
        document.getElementById('resetDesignBtn')?.addEventListener('click', resetDesign);

        loadSavedDesign();
    }
}

// ===== Управление шрифтами =====
async function loadFonts() {
    try {
        const response = await fetch('file-manager.php?action=get_fonts');
        const data = await response.json();
        
        if (data.fonts) {
            populateFontSelectors(data.fonts);
            applySavedFontSettings();
        }
    } catch (error) {
        console.error('Ошибка загрузки шрифтов:', error);
        populateFontSelectors({});
    }
}

function populateFontSelectors(fonts) {
    console.log('Заполнение селектов шрифтами:', fonts);
    
    const selectors = [
        { id: 'fontLogo', default: 'Magistral' },
        { id: 'fontText', default: 'Euclid Circular A' },
        { id: 'fontHeading', default: 'TT Firs Neue' }
    ];
    
    selectors.forEach(selector => {
        const selectElement = document.getElementById(selector.id);
        if (!selectElement) return;
        
        // Сохраняем option по умолчанию
        const defaultOption = selectElement.options[0];
        const defaultValue = defaultOption ? defaultOption.value : `'${selector.default}', ${selector.default.includes('Magistral') ? 'serif' : 'sans-serif'}`;
        const defaultText = defaultOption ? defaultOption.textContent : `${selector.default} (по умолчанию)`;
        
        // Очищаем и восстанавливаем default
        selectElement.innerHTML = '';
        const newDefaultOption = document.createElement('option');
        newDefaultOption.value = defaultValue;
        newDefaultOption.textContent = defaultText;
        selectElement.appendChild(newDefaultOption);
        
        // Добавляем все шрифты из папки fonts
        Object.entries(fonts).forEach(([fontName, fontFile]) => {
            if (fontName === selector.default) return;
            
            const option = document.createElement('option');
            option.value = `'${fontName}', ${fontName.includes('Magistral') ? 'serif' : 'sans-serif'}`;
            option.textContent = fontName;
            option.dataset.file = fontFile;
            selectElement.appendChild(option);
        });
        
        selectElement.value = newDefaultOption.value;
    });
}

function populateFontSelectors(fonts) {
    console.log('Заполнение селектов шрифтами:', fonts);
    
    const selectors = [
        { id: 'fontLogo', default: 'Magistral' },
        { id: 'fontText', default: 'Euclid Circular A' },
        { id: 'fontHeading', default: 'TT Firs Neue' }
    ];
    
    selectors.forEach(selector => {
        const selectElement = document.getElementById(selector.id);
        if (!selectElement) {
            console.log('Селект не найден:', selector.id, '- пропускаем (элемент может быть на другой странице)');
            return; // Просто пропускаем, если элемент не существует
        }
        
        // Сохраняем первый option (по умолчанию)
        const defaultOption = selectElement.options[0];
        const defaultValue = defaultOption ? defaultOption.value : `'${selector.default}', ${selector.default.includes('Magistral') ? 'serif' : 'sans-serif'}`;
        const defaultText = defaultOption ? defaultOption.textContent : `${selector.default} (по умолчанию)`;
        
        // Очищаем все options
        selectElement.innerHTML = '';
        
        // Восстанавливаем option по умолчанию
        const newDefaultOption = document.createElement('option');
        newDefaultOption.value = defaultValue;
        newDefaultOption.textContent = defaultText;
        if (defaultOption && defaultOption.dataset.file) {
            newDefaultOption.dataset.file = defaultOption.dataset.file;
        }
        selectElement.appendChild(newDefaultOption);
        
        // Добавляем шрифты из папки fonts
        Object.entries(fonts).forEach(([fontName, fontFile]) => {
            // Пропускаем, если это шрифт по умолчанию (уже добавлен)
            if (fontName === selector.default) return;
            
            const option = document.createElement('option');
            option.value = `'${fontName}', ${fontName.includes('Magistral') ? 'serif' : 'sans-serif'}`;
            option.textContent = fontName;
            option.dataset.file = fontFile;
            selectElement.appendChild(option);
        });
        
        console.log(`Добавлено ${Object.keys(fonts).length} шрифтов в ${selector.id}`);
        
        // Устанавливаем значение по умолчанию
        selectElement.value = newDefaultOption.value;
    });
}

function applySavedFontSettings() {
    const savedFonts = localStorage.getItem('fontSettings');
    if (savedFonts) {
        const fontSettings = JSON.parse(savedFonts);
        
        // Проверяем существование элементов перед работой с ними
        if (fontSettings.logo && document.getElementById('fontLogoOverride') && document.getElementById('fontLogo')) {
            document.getElementById('fontLogoOverride').checked = true;
            document.getElementById('fontLogo').disabled = false;
            document.getElementById('fontLogo').value = fontSettings.logo;
        }
        
        if (fontSettings.text && document.getElementById('fontTextOverride') && document.getElementById('fontText')) {
            document.getElementById('fontTextOverride').checked = true;
            document.getElementById('fontText').disabled = false;
            document.getElementById('fontText').value = fontSettings.text;
        }
        
        if (fontSettings.heading && document.getElementById('fontHeadingOverride') && document.getElementById('fontHeading')) {
            document.getElementById('fontHeadingOverride').checked = true;
            document.getElementById('fontHeading').disabled = false;
            document.getElementById('fontHeading').value = fontSettings.heading;
        }
        
        applyFontSettings(fontSettings);
    }
}

function saveFonts() {
    // Проверяем существование элементов перед работой с ними
    const logoCheckbox = document.getElementById('fontLogoOverride');
    const logoSelect = document.getElementById('fontLogo');
    const textCheckbox = document.getElementById('fontTextOverride');
    const textSelect = document.getElementById('fontText');
    const headingCheckbox = document.getElementById('fontHeadingOverride');
    const headingSelect = document.getElementById('fontHeading');
    
    if (!logoCheckbox || !textCheckbox || !headingCheckbox) {
        console.log('Элементы управления шрифтами не найдены - пропускаем сохранение');
        return;
    }
    
    const fontSettings = {
        logo: logoCheckbox.checked && logoSelect ? logoSelect.value : null,
        text: textCheckbox.checked && textSelect ? textSelect.value : null,
        heading: headingCheckbox.checked && headingSelect ? headingSelect.value : null
    };

    localStorage.setItem('fontSettings', JSON.stringify(fontSettings));
    applyFontSettings(fontSettings);
    alert('Настройки шрифтов сохранены!');
}

function saveColors() {
    const colorSettings = {};
    
    document.querySelectorAll('input[type="color"]').forEach(input => {
        const varName = input.dataset.var;
        colorSettings[varName] = input.value;
    });
    
    localStorage.setItem('colorSettings', JSON.stringify(colorSettings));
    applyColorSettings(colorSettings);
    alert('Настройки цветов сохранены!');
}

function applyFontSettings(settings) {
    // Динамически загружаем выбранные шрифты
    if (settings.logo) {
        loadFontFace(settings.logo);
        document.documentElement.style.setProperty('--font-logo', settings.logo);
    }
    if (settings.text) {
        loadFontFace(settings.text);
        document.documentElement.style.setProperty('--font-text', settings.text);
    }
    if (settings.heading) {
        loadFontFace(settings.heading);
        document.documentElement.style.setProperty('--font-heading', settings.heading);
    }
}

function loadFontFace(fontValue) {
    const fontName = fontValue.split("'")[1];
    const selectElement = document.querySelector(`select option[value="${CSS.escape(fontValue)}"]`);
    
    if (selectElement && selectElement.dataset.file && !loadFonts.has(fontName)) {
        const fontFile = selectElement.dataset.file;
        
        // Создаем link элемент для безопасной загрузки
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `dynamic-fonts.php?font=${encodeURIComponent(fontName)}&file=${encodeURIComponent(fontFile)}`;
        link.setAttribute('nonce', '<?= $styleNonce ?>');
        
        document.head.appendChild(link);
        loadFonts.add(fontName);
    }
}

function applyFontSettings(settings) {
    // Применяем только через CSS переменные, без динамической загрузки
    if (settings.logo) {
        document.documentElement.style.setProperty('--font-logo', settings.logo);
    }
    if (settings.text) {
        document.documentElement.style.setProperty('--font-text', settings.text);
    }
    if (settings.heading) {
        document.documentElement.style.setProperty('--font-heading', settings.heading);
    }
}

function applyColorSettings(settings) {
    for (const [varName, value] of Object.entries(settings)) {
        document.documentElement.style.setProperty('--' + varName, value);
    }
}

function loadSavedDesign() {
    // Загрузка шрифтов
    const savedFonts = localStorage.getItem('fontSettings');
    if (savedFonts) {
        const fontSettings = JSON.parse(savedFonts);
        
        if (fontSettings.logo) {
            document.getElementById('fontLogoOverride').checked = true;
            document.getElementById('fontLogo').disabled = false;
            document.getElementById('fontLogo').value = fontSettings.logo;
        }
        
        if (fontSettings.text) {
            document.getElementById('fontTextOverride').checked = true;
            document.getElementById('fontText').disabled = false;
            document.getElementById('fontText').value = fontSettings.text;
        }
        
        if (fontSettings.heading) {
            document.getElementById('fontHeadingOverride').checked = true;
            document.getElementById('fontHeading').disabled = false;
            document.getElementById('fontHeading').value = fontSettings.heading;
        }
        
        applyFontSettings(fontSettings);
    }
    
    // Загрузка цветов
    const savedColors = localStorage.getItem('colorSettings');
    if (savedColors) {
        const colorSettings = JSON.parse(savedColors);
        
        for (const [varName, value] of Object.entries(colorSettings)) {
            const inputId = 'color' + ucfirst(varName.replace(/-/g, ''));
            const input = document.getElementById(inputId);
            if (input) {
                input.value = value;
                const valueDisplay = input.nextElementSibling;
                if (valueDisplay && valueDisplay.classList.contains('color-value')) {
                    valueDisplay.textContent = value;
                }
            }
        }
        
        applyColorSettings(colorSettings);
    }
}

function resetDesign() {
    if (confirm('Сбросить все настройки дизайна к значениям по умолчанию?')) {
        // Сброс шрифтов
        document.querySelectorAll('.font-override-checkbox').forEach(checkbox => {
            checkbox.checked = false;
        });
        document.querySelectorAll('.font-selector').forEach(select => {
            select.disabled = true;
            select.selectedIndex = 0;
        });
        
        // Сброс цветов
        document.querySelectorAll('input[type="color"]').forEach(input => {
            const varName = input.dataset.var;
            const defaultValue = getDefaultColorValue(varName);
            input.value = defaultValue;
            
            const valueDisplay = input.nextElementSibling;
            if (valueDisplay && valueDisplay.classList.contains('color-value')) {
                valueDisplay.textContent = defaultValue;
            }
        });
        
        // Удаление из localStorage
        localStorage.removeItem('fontSettings');
        localStorage.removeItem('colorSettings');
        
        // Применение стандартных значений
        document.documentElement.style = '';
        
        alert('Настройки сброшены к значениям по умолчанию!');
    }
}

// Вспомогательная функция для преобразования строки
function ucfirst(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Функция для получения значений цветов по умолчанию
function getDefaultColorValue(varName) {
    const defaultColors = {
        'primary-color': '#cd1719',
        'secondary-color': '#121212',
        'primary-dark': '#000000',
        'accent-color': '#db3a34',
        'text-color': '#333333',
        'acception': '#2c83c2',
        'light-text': '#555555',
        'bg-light': '#f9f9f9',
        'white': '#ffffff',
        'agree': '#4CAF50',
        'procces': '#ff9321',
        'brown': '#712121'
    };
    
    return defaultColors[varName] || '#000000';
}

// ===== Управление названием проекта =====
function initializeProjectNameManager() {
    const projectNameInput = document.getElementById('projectName');
    const saveButton = document.getElementById('saveProjectNameBtn');
    
    // Проверяем, находимся ли мы на странице админ-меню (где есть этот блок)
    if (projectNameInput && saveButton) {
        // Загружаем сохраненное название только если элементы существуют
        loadProjectName();
        
        // Обработчик кнопки сохранения
        saveButton.addEventListener('click', saveProjectName);
    }
    
    // Применяем сохраненное название на всех страницах (кроме админ-меню)
    const savedName = localStorage.getItem('projectName');
    if (savedName && !document.getElementById('projectName')) {
        applyProjectName(savedName);
    }
}

function loadProjectName() {
    const savedName = localStorage.getItem('projectName');
    const projectNameInput = document.getElementById('projectName');
    
    if (projectNameInput && savedName) {
        projectNameInput.value = savedName;
        // НЕ применяем название автоматически на странице админ-меню
        // applyProjectName(projectNameInput.value);
    }
}

function saveProjectName() {
    const projectNameInput = document.getElementById('projectName');
    if (!projectNameInput) return;
    
    const name = projectNameInput.value.trim();
    if (name) {
        // Сохраняем в localStorage
        localStorage.setItem('projectName', name);
        
        // Отправляем на сервер
        fetch('save-project-name.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: 'name=' + encodeURIComponent(name)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Применяем название на текущей странице
                applyProjectName(name);
                alert('Название проекта сохранено!');
            } else {
                alert('Ошибка сохранения: ' + (data.error || 'Unknown error'));
            }
        })
        .catch(error => {
            console.error('Error:', error);
            // Все равно применяем локально, даже если сервер не ответил
            applyProjectName(name);
            alert('Название применено локально (ошибка сети)');
        });
    } else {
        alert('Введите название проекта');
    }
}

function applyProjectName(name) {
    // 1. Меняем title страницы
    const currentTitle = document.title;
    if (currentTitle.includes('|')) {
        document.title = name + currentTitle.substring(currentTitle.indexOf('|'));
    } else {
        document.title = name;
    }
    
    // 2. Меняем текст в логотипе (если он текстовый)
    const logoElement = document.querySelector('.logo a');
    if (logoElement && !logoElement.querySelector('img')) {
        logoElement.textContent = name;
    }
    
    // 3. Меняем текст в элементах с data-project-name атрибутом
    document.querySelectorAll('[data-project-name]').forEach(element => {
        element.textContent = name;
    });
    
    // 4. Добавляем data-attribute для поиска других мест
    document.documentElement.setAttribute('data-project-name', name);
    
    // 5. Ищем и заменяем в текстовых узлах (осторожно)
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
    );
    
    let node;
    while (node = walker.nextNode()) {
        if (node.nodeValue.includes('labus')) {
            node.nodeValue = node.nodeValue.replace(/labus/g, name);
        }
        if (node.nodeValue.includes('labus')) {
            node.nodeValue = node.nodeValue.replace(/labus/g, name);
        }
    }
}

function updateAllProjectNameReferences(name) {
    // Обновляем элементы с data-атрибутами
    document.querySelectorAll('[data-project-name]').forEach(el => {
        el.textContent = name;
    });
    
    // Обновляем элементы с классом project-name
    document.querySelectorAll('.project-name').forEach(el => {
        el.textContent = name;
    });
    
    // Ищем и заменяем в текстовых узлах (осторожно - может заменить нежелательный текст)
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null,
        false
    );
    
    let node;
    while (node = walker.nextNode()) {
        if (node.nodeValue.includes('labus')) {
            node.nodeValue = node.nodeValue.replace(/labus/g, name);
        }
    }
}

