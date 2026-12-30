// --- INSTALADOR PWA MINIMALISTA (ANDROID / IPHONE / DESKTOP) ---
(function () {
    let deferredPrompt = null;
    const DISMISS_KEY = 'nr_pwa_install_dismissed';

    function isStandaloneMode() {
        return window.matchMedia('(display-mode: standalone)').matches ||
               window.navigator.standalone === true;
    }

    function isIOSDevice() {
        return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    }

    function hideInstallBanner(saveDismiss = false) {
        const banner = document.getElementById('pwaInstallBanner');
        if (banner) banner.classList.add('hidden');
        if (saveDismiss) {
            try { localStorage.setItem(DISMISS_KEY, 'true'); } catch (e) {}
        }
    }

    function showInstallBanner() {
        if (isStandaloneMode()) return;
        try {
            if (localStorage.getItem(DISMISS_KEY) === 'true') return;
        } catch (e) {}

        // Esperar a que termine la intro no omitible
        if (window.isIntroActive) {
            setTimeout(showInstallBanner, 600);
            return;
        }

        const banner = document.getElementById('pwaInstallBanner');
        if (banner) banner.classList.remove('hidden');
    }

    // Android / Chrome / Edge
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        showInstallBanner();
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        hideInstallBanner(true);
    });

    window.addEventListener('DOMContentLoaded', () => {
        const installBtn = document.getElementById('pwaInstallYesBtn');
        const dismissBtn = document.getElementById('pwaInstallNoBtn');
        const iosHint = document.getElementById('pwaIosHint');

        if (dismissBtn) {
            dismissBtn.addEventListener('click', () => hideInstallBanner(true));
        }

        if (installBtn) {
            installBtn.addEventListener('click', async () => {
                if (deferredPrompt) {
                    deferredPrompt.prompt();
                    try {
                        await deferredPrompt.userChoice;
                    } catch (e) {}
                    deferredPrompt = null;
                    hideInstallBanner(false);
                } else if (isIOSDevice() && iosHint) {
                    iosHint.classList.toggle('hidden');
                } else if (iosHint) {
                    iosHint.textContent = 'Menú del navegador → "Instalar aplicación" o "Añadir a inicio".';
                    iosHint.classList.remove('hidden');
                }
            });
        }

        // En iOS (Safari no dispara beforeinstallprompt) mostrar tras la intro
        if (isIOSDevice() && !isStandaloneMode()) {
            setTimeout(showInstallBanner, 5900);
        }
    });
})();
