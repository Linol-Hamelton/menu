function isCryptoAvailable() {
    return typeof window !== 'undefined' && 
           window.crypto && 
           window.crypto.subtle &&
           typeof window.TextEncoder !== 'undefined';
}

async function hmac(key, data) {
    try {
        const encoder = new TextEncoder();
        const keyData = encoder.encode(key);
        const message = typeof data === 'string' ? data : JSON.stringify(data);

        const cryptoKey = await crypto.subtle.importKey(
            'raw',
            keyData,
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );

        const signature = await crypto.subtle.sign(
            'HMAC',
            cryptoKey,
            encoder.encode(message)
        );

        return arrayBufferToHex(signature);
    } catch (error) {
        throw new Error('SIGNATURE_FAILED');
    }
}

function encodeUnicode(str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, 
        (match, p1) => String.fromCharCode('0x' + p1)));
}

function decodeUnicode(str) {
    return decodeURIComponent(atob(str).split('').map(
        c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
}

async function signData(data, secretKey) {
    if (!data || !secretKey) {
        throw new Error('INVALID_INPUT');
    }

    try {
        const dataStr = JSON.stringify(data);
        const signature = await hmac(secretKey, dataStr);
        const encodedData = encodeUnicode(dataStr);
        return `${encodedData}.${signature}`;
    } catch (error) {
        throw new Error('SIGNATURE_FAILED');
    }
}

// Complete corrected verifiedData function
async function verifiedData(signedData, secretKey) {
    if (!signedData || !secretKey) {
        return null;
    }

    const parts = signedData.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return null;
    }

    const [encodedData, receivedSignature] = parts;

    try {
        const jsonData = decodeUnicode(encodedData);
        const signature = await hmac(secretKey, jsonData);

        if (receivedSignature !== signature) {
            return null;
        }

        return JSON.parse(jsonData);
    } catch (error) {
        return null;
    }
}

function arrayBufferToHex(buffer) {
    try {
        const bytes = new Uint8Array(buffer);
        return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
        throw new Error('ENCODING_FAILED');
    }
}

// Универсальный экспорт
if (typeof window !== 'undefined') {
    window.Security = window.Security || {};
    window.Security.signData = signData;
    window.Security.verifiedData = verifiedData;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        signData,
        verifiedData
    };
}  