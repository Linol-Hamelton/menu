// qr-scanner.js
class QRScannerManager {
    constructor() {
        this.scanner = null;
        this.isScanning = false;
        this.scanAttempts = 0;
        this.maxScanAttempts = 50;
    }

    async startScanning(containerId, onSuccess) {
        if (this.isScanning) {
            await this.stopScanning();
            return;
        }

        if (typeof Html5Qrcode === "undefined") {
            throw new Error("QR Scanner library not loaded");
        }

        try {
            this.scanner = new Html5Qrcode(containerId);
            this.scanAttempts = 0;
            
            const config = {
                fps: 15,
                qrbox: { 
                    width: 250, 
                    height: 250 
                },
                aspectRatio: 1.0,
                disableFlip: false
            };

            // ФИКС: Правильный формат конфигурации камеры
            const cameraConfig = { facingMode: "environment" };

            await this.scanner.start(
                cameraConfig, // Только facingMode
                config,
                (decodedText) => {
                    this.scanAttempts = 0;
                    onSuccess(decodedText);
                },
                (errorMessage) => {
                    this.scanAttempts++;
                    
                    // ФИКС: Безопасная проверка errorMessage
                    if (errorMessage && typeof errorMessage === 'string') {
                        if (errorMessage.includes('No QR code found') || 
                            errorMessage.includes('NotFoundException')) {
                            
                            if (this.scanAttempts % 10 === 0) {
                            }
                            
                            if (this.scanAttempts > this.maxScanAttempts) {
                                this.stopScanning();
                                throw new Error('QR_CODE_NOT_FOUND');
                            }
                            return;
                        }
                        
                        // Логируем другие ошибки
                        if (!errorMessage.includes('No MultiFormat Readers')) {
                            console.warn('Scan error:', errorMessage);
                        }
                    } else {
                        console.warn('Unknown scan error:', errorMessage);
                    }
                }
            );

            this.isScanning = true;
            return true;
            
        } catch (error) {
            
            // ФИКС: Безопасная обработка ошибок
            let errorType = 'UNKNOWN_ERROR';
            
            if (error && typeof error === 'object') {
                const errorMsg = error.message || '';
                const errorName = error.name || '';
                
                if (errorMsg.includes('not found') || 
                    errorMsg.includes('NotFoundError') ||
                    errorName.includes('NotFound')) {
                    errorType = 'CAMERA_NOT_FOUND';
                } else if (errorMsg.includes('Permission') || 
                          errorMsg.includes('NotAllowed') ||
                          errorName.includes('NotAllowed')) {
                    errorType = 'PERMISSION_DENIED';
                } else if (errorMsg.includes('cameraIdOrConfig')) {
                    errorType = 'CONFIG_ERROR';
                }
            }
            
            throw new Error(errorType);
        }
    }

    async stopScanning() {
        if (this.scanner && this.isScanning) {
            try {
                await this.scanner.stop();
            } catch (error) {
                // Игнорируем ошибки "уже остановлен"
                const errorMsg = error?.message || '';
                if (!errorMsg.includes('already stopped') &&
                    !errorMsg.includes('not running')) {
                    console.warn("Scanner stop error:", error);
                }
            }
            this.scanner = null;
            this.isScanning = false;
            this.scanAttempts = 0;
        }
    }

    async checkCameraSupport() {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                return { supported: false, reason: 'Браузер не поддерживает камеру' };
            }
            
            const devices = await navigator.mediaDevices.enumerateDevices();
            const cameras = devices.filter(device => device.kind === 'videoinput');
            
            return { 
                supported: cameras.length > 0,
                cameras: cameras.length,
                hasBackCamera: cameras.some(cam => 
                    cam.label.toLowerCase().includes('back') || 
                    cam.label.toLowerCase().includes('rear')
                )
            };
        } catch (error) {
            return { supported: false, reason: error.message };
        }
    }

    destroy() {
        this.stopScanning();
    }
}

// Глобальный экземпляр с проверкой
if (typeof window !== 'undefined') {
    // Сначала объявляем класс глобально
    window.QRScannerManager = QRScannerManager;
    
    // Затем создаем экземпляр
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        window.qrScannerManager = new QRScannerManager();
    } else {
        console.warn('Camera API not supported in this browser');
        window.qrScannerManager = {
            startScanning: () => Promise.reject(new Error('CAMERA_NOT_SUPPORTED')),
            stopScanning: () => {},
            checkCameraSupport: () => Promise.resolve({ supported: false, reason: 'Not supported' })
        };
    }
}