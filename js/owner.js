document.addEventListener("DOMContentLoaded", function() {
    initOwnerTabs();
    initReportFilters();
    initCharts();
});

function initOwnerTabs() {
    const tabButtons = document.querySelectorAll(".menu-tabs-container .tab-btn");
    
    tabButtons.forEach(button => {
        button.addEventListener("click", function(e) {
            e.preventDefault();
            
            // Убираем активный класс у всех кнопок
            tabButtons.forEach(btn => btn.classList.remove("active"));
            
            // Добавляем активный класс текущей кнопке
            this.classList.add("active");
            
            // Переходим по ссылке
            window.location.href = this.href;
        });
    });
}

function initReportFilters() {
    const periodSelect = document.querySelector("select[name='period']");
    if (periodSelect) {
        periodSelect.addEventListener("change", function() {
            this.form.submit();
        });
    }
}

function initCharts() {
    const chartsContainer = document.getElementById('chartsContainer');
    
    if (!chartsContainer || !window.chartData || window.chartData.length === 0) {
        if (chartsContainer) {
            chartsContainer.innerHTML = '<p>Нет данных для построения графиков</p>';
        }
        return;
    }

    // Очищаем контейнер
    chartsContainer.innerHTML = '';

    // Создаем графики для каждого набора данных
    window.chartData.forEach((chart, chartIndex) => {
        const chartContainer = document.createElement('div');
        chartContainer.className = 'chart-container';
        
        const chartTitle = document.createElement('h3');
        chartTitle.className = 'chart-title';
        chartTitle.textContent = chart.title;
        
        const chartBars = document.createElement('div');
        chartBars.className = 'chart-bars';
        
        // Находим максимальное значение для масштабирования
        const numericValues = chart.values.map(v => {
            const num = typeof v === 'string' ? parseFloat(v) : v;
            return typeof num === 'number' && !isNaN(num) ? num : 0;
        });
        
        const maxValue = Math.max(...numericValues.filter(v => v > 0), 1);
        
        // Создаем столбцы
        chart.values.forEach((value, index) => {
            const numericValue = typeof value === 'string' ? parseFloat(value) : value;
            const displayValue = typeof numericValue === 'number' && !isNaN(numericValue) ? numericValue : 0;
            
            const percentage = maxValue > 0 ? (displayValue / maxValue) * 100 : 5;
            const label = chart.labels[index] || (index + 1);
            
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            bar.dataset.value = displayValue;
            bar.dataset.label = label;
            
            // Устанавливаем высоту и цвет через JavaScript
            bar.style.height = Math.max(percentage, 20) + '%';
            bar.style.backgroundColor = chart.color || getDefaultColor(chartIndex);
            
            const valueSpan = document.createElement('span');
            valueSpan.className = 'chart-bar-value';
            valueSpan.textContent = formatValue(displayValue);
            
            const labelSpan = document.createElement('span');
            labelSpan.className = 'chart-bar-label';
            labelSpan.textContent = formatLabel(label);
            
            bar.appendChild(valueSpan);
            bar.appendChild(labelSpan);
            chartBars.appendChild(bar);
        });
        
        chartContainer.appendChild(chartTitle);
        chartContainer.appendChild(chartBars);
        chartsContainer.appendChild(chartContainer);
    });

    // Добавляем обработчики событий для столбцов
    const chartBars = document.querySelectorAll('.chart-bar');
    
    chartBars.forEach(bar => {
        bar.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-8px) scale(1.08)';
            this.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.25)';
            this.style.zIndex = '10';
        });
        
        bar.addEventListener('mouseleave', function() {
            this.style.transform = '';
            this.style.boxShadow = '';
            this.style.zIndex = '';
        });
        
        // Анимация появления столбцов
        setTimeout(() => {
            bar.style.opacity = '1';
            bar.style.transform = 'translateY(0)';
        }, 100);
    });
}

// Вспомогательные функции
function getDefaultColor(index) {
    const defaultColors = [
        '#cd1719', '#121212', '#2c83c2', '#4CAF50', '#ff9321', 
        '#712121', '#db3a34', '#000000', '#555555', '#f9f9f9'
    ];
    return defaultColors[index % defaultColors.length];
}

function formatValue(value) {
    if (typeof value !== 'number') return String(value);
    
    if (value === Math.floor(value)) {
        return value.toString();
    } else {
        return value.toFixed(2);
    }
}

function formatLabel(label) {
    const str = String(label);
    return str.length > 12 ? str.substring(0, 10) + '...' : str;
}

// Функция для обновления отчетов
function refreshReport() {
    const currentUrl = new URL(window.location.href);
    const reportType = currentUrl.searchParams.get('report') || 'sales';
    const period = currentUrl.searchParams.get('period') || 'day';
    
    fetch(`/api/report?report=${reportType}&period=${period}`)
        .then(response => response.json())
        .then(data => {
            updateReportTable(data);
        })
        .catch(error => {
            console.error('Error refreshing report:', error);
        });
}

function updateReportTable(data) {
    // Здесь будет логика обновления таблицы с данными
}

// Авто-обновление отчетов каждые 5 минут (опционально)
// setInterval(refreshReport, 300000);