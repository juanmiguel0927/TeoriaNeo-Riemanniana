// --- CONTROLADOR DE INTRO (NO OMITIBLE, 5 SEGUNDOS) ---
(function () {
    const INTRO_DURATION_MS = 5000;
    const FADE_DURATION_MS = 700;

    window.isIntroActive = true;

    function blockInteraction(e) {
        if (!window.isIntroActive) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
    }

    const blockedEvents = ['keydown', 'keyup', 'keypress', 'click', 'mousedown', 'touchstart', 'contextmenu', 'wheel'];

    blockedEvents.forEach(evt => {
        window.addEventListener(evt, blockInteraction, { capture: true, passive: false });
    });

    function initIntro() {
        const overlay = document.getElementById('introOverlay');
        if (!overlay) {
            window.isIntroActive = false;
            return;
        }

        document.body.classList.add('intro-active');

        setTimeout(() => {
            overlay.classList.add('intro-fade-out');

            setTimeout(() => {
                window.isIntroActive = false;
                document.body.classList.remove('intro-active');

                blockedEvents.forEach(evt => {
                    window.removeEventListener(evt, blockInteraction, { capture: true });
                });

                overlay.remove();
            }, FADE_DURATION_MS);
        }, INTRO_DURATION_MS);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initIntro);
    } else {
        initIntro();
    }
})();
