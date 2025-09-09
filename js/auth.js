// js/auth.js
document.addEventListener('DOMContentLoaded', function() {
    // Загрузка CSS после загрузки страницы
    const faStylesPreload = document.getElementById('fa-styles-preload');
    if (faStylesPreload) {
        faStylesPreload.onload = function() {
            this.onload = null;
            this.rel = 'stylesheet';
        };
        
        // Fallback
        setTimeout(function() {
            if (faStylesPreload && faStylesPreload.rel === 'preload') {
                faStylesPreload.rel = 'stylesheet';
            }
        }, 3000);
    }

    // Клиентская валидация формы
    function validateForm() {
        const password = document.querySelector('input[name="password"]');
        const confirm = document.querySelector('input[name="password_confirm"]');
        
        if (password && password.value.length < 8) {
            alert('Пароль должен содержать минимум 8 символов');
            return false;
        }
        
        if (password && confirm && password.value !== confirm.value) {
            alert('Пароли не совпадают');
            return false;
        }
        
        return true;
    }

    // Показать/скрыть пароль
    document.querySelectorAll('.show-password-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const formGroup = this.closest('.form-group');
            const passwordInput = formGroup.querySelector('.password-input');
            if (passwordInput) {
                passwordInput.type = this.checked ? 'text' : 'password';
            }
        });
    });

    // Валидация формы регистрации
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            if (!validateForm()) {
                e.preventDefault();
            }
        });
    }
});