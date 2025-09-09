// pwa-install.js
class PWAInstall {
    constructor() {
        this.deferredPrompt = null;
        this.isInstalled = localStorage.getItem('pwa_installed') === 'true';
        this.init();
    }

    init() {
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            this.showInstallButton();
        });

        window.addEventListener('appinstalled', () => {
            this.isInstalled = true;
            localStorage.setItem('pwa_installed', 'true');
            this.hideInstallButton();
        });

        // Проверяем, установлено ли уже приложение
        if (window.matchMedia('(display-mode: standalone)').matches) {
            this.isInstalled = true;
            localStorage.setItem('pwa_installed', 'true');
        }
    }

    showInstallButton() {
        if (this.isInstalled) return;

        const existingButton = document.getElementById('pwa-install-button');
        if (existingButton) return;

        const button = document.createElement('button');
        button.id = 'pwa-install-button';
        button.innerHTML = '📱 Установить приложение';
        button.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            padding: 12px 20px;
            background: linear-gradient(45deg, #ec1414ff, #b30000ff);
            color: white;
            border: none;
            border-radius: 25px;
            cursor: pointer;
            font-size: 14px;
            font-weight: bold;
            box-shadow: 0 4px 15px rgba(255, 0, 0, 0.3);
            z-index: 1000;
            transition: all 0.3s ease;
        `;

        button.onmouseover = () => {
            button.style.transform = 'translateY(-2px)';
            button.style.boxShadow = '0 6px 20px rgba(0,123,255,0.4)';
        };

        button.onmouseout = () => {
            button.style.transform = 'translateY(0)';
            button.style.boxShadow = '0 4px 15px rgba(0,123,255,0.3)';
        };

        button.onclick = () => this.installPWA();

        document.body.appendChild(button);

        // Автоматически скрыть через 10 секунд
        setTimeout(() => this.hideInstallButton(), 10000);
    }

    hideInstallButton() {
        const button = document.getElementById('pwa-install-button');
        if (button) {
            button.style.opacity = '0';
            button.style.transform = 'translateY(20px)';
            setTimeout(() => button.remove(), 300);
        }
    }

    async installPWA() {
        if (!this.deferredPrompt) return;

        this.deferredPrompt.prompt();
        const { outcome } = await this.deferredPrompt.userChoice;
        
        if (outcome === 'accepted') {
            console.log('Пользователь принял предложение установки');
            this.isInstalled = true;
            localStorage.setItem('pwa_installed', 'true');
        }
        
        this.deferredPrompt = null;
        this.hideInstallButton();
    }
}

// Инициализация
if (typeof window !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        window.pwaInstaller = new PWAInstall();
        
        // Показывать кнопку установки только на мобильных устройствах
        if (/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
            setTimeout(() => window.pwaInstaller.showInstallButton(), 3000);
        }
    });
}