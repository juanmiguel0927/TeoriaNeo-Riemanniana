// --- APLICACIÓN PRINCIPAL, ESTADO, PERSISTENCIA Y EVENTOS UI ---

let currentTriad;
let previousTriad = null;
let history = [];
let currentHistoryIndex = -1;
let currentVisualizationMode = 'lp';
let visualRotationRoot = null;

function getElement(id) {
    return document.getElementById(id);
}

function safeClassListRemove(id, cls) {
    const el = getElement(id);
    if (el) el.classList.remove(cls);
}

function safeClassListAdd(id, cls) {
    const el = getElement(id);
    if (el) el.classList.add(cls);
}

// --- PERSISTENCIA EN LOCALSTORAGE ---
function savePreference(key, value) {
    try {
        localStorage.setItem(key, String(value));
    } catch (e) {
        // Ignorar si almacenamiento está restringido
    }
}

function loadPreferences() {
    try {
        const savedTheme = localStorage.getItem('nr_theme');
        if (savedTheme === 'dark') {
            document.documentElement.classList.remove('light');
            document.documentElement.classList.add('dark');
            const btn = getElement('themeToggleBtn');
            if (btn) btn.textContent = '🌙';
        }

        const savedEnh = localStorage.getItem('nr_enharmonic');
        if (savedEnh === 'flat' || savedEnh === 'sharp') {
            enharmonicPreference = savedEnh;
            const enhToggle = getElement('enharmonicToggle');
            if (enhToggle) enhToggle.checked = (savedEnh === 'flat');
        }

        const savedVol = localStorage.getItem('nr_volume');
        if (savedVol !== null) {
            const vol = parseFloat(savedVol);
            const volSlider = getElement('volumeSlider');
            if (volSlider && !isNaN(vol)) {
                volSlider.value = vol;
                Tone.Destination.volume.value = vol <= -30 ? -Infinity : vol;
            }
        }

        const savedTimbre = localStorage.getItem('nr_timbre');
        if (savedTimbre && TIMBRE_PRESETS[savedTimbre]) {
            setSynthTimbre(savedTimbre);
            const timbreSel = getElement('timbreSelect');
            if (timbreSel) timbreSel.value = savedTimbre;
        }

        const savedArp = localStorage.getItem('nr_arpeggio_ms');
        if (savedArp !== null) {
            const ms = parseInt(savedArp, 10);
            if (!isNaN(ms)) {
                setArpeggioSpeed(ms);
                const arpSlider = getElement('arpeggioSpeedSlider');
                if (arpSlider) arpSlider.value = ms;
            }
        }

        const savedTrail = localStorage.getItem('nr_trail');
        if (savedTrail !== null) {
            showTonnetzTrail = savedTrail === 'true';
            const trailToggle = getElement('tonnetzTrailToggle');
            if (trailToggle) trailToggle.checked = showTonnetzTrail;
        }
    } catch (e) {
        // Ignorar si almacenamiento está restringido
    }
}

function setStartChord(name, preserve) {
    if (!preserve) exitAnalysis();
    const newStart = getPreferredSpelling(getTriadByName(name) || allTriads[0]);
    visualRotationRoot = newStart;
    currentTriad = newStart;

    const sel = getElement("startChord");
    if (sel && newStart) sel.value = newStart.name;

    if (!preserve) {
        history = [];
        currentHistoryIndex = -1;
        previousTriad = null;
        updateVoicing(currentTriad.getNotes().map(n => Tone.Frequency(n.replace('♯', '#').replace('♭', 'b') + "4").toMidi()));
    }

    updateUI();
    if (!preserve) displayOperationExplanation('');
}

// Saltar directamente a una tríada desde el Tonnetz o el Círculo
function jumpToTriad(targetTriad) {
    if (!targetTriad || isInAnalysisMode || isQuizMode) return;
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();

    const dest = getPreferredSpelling(targetTriad);
    if (!dest) return;

    startAudioContext();

    if (currentTriad && currentTriad.hasSamePitchClasses(dest) && currentTriad.type === dest.type) {
        playVoicing(lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi()));
        return;
    }

    const op = findBestOperation(currentTriad, dest);
    const fM = lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi());
    const tM = getSmartVoicing(fM, dest);
    const prev = currentTriad;

    previousTriad = prev;
    currentTriad = dest;
    addHistoryEntry(op, prev, dest, fM, tM);
    updateVoicing(tM);
    updateUI();
    displayOperationExplanation(op, prev, dest, fM, tM);
    playProgression(fM, tM);
}

function updateUI() {
    if (!currentTriad) return;
    currentTriad = getPreferredSpelling(currentTriad);
    const notes = currentTriad.getNotes();

    const nm = getElement("currentChordName");
    if (nm) nm.textContent = currentTriad.name;

    const cn = getElement("currentChordNotes");
    if (cn) cn.innerHTML = notes.join(" - ");

    updateHistoryLog();
    updateSetRelationshipsDisplay();
    updateCircleVisualization(currentTriad, previousTriad);
    drawFullTonnetz();
    highlightTonnetzTriad(currentTriad, previousTriad);
    const currMidi = lastPlayedVoicing.map(n => Tone.Frequency(n).toMidi());
    highlightKeys(currMidi);

    if (typeof renderLiveStaff === 'function') {
        const prevMidi = (currentHistoryIndex >= 0 && history[currentHistoryIndex])
            ? history[currentHistoryIndex].fromMidi
            : null;
        renderLiveStaff(
            'liveStaffContainer',
            currMidi,
            prevMidi,
            currentTriad.name,
            previousTriad ? previousTriad.name : ''
        );
    }
}

function updateHistoryLog() {
    const log = getElement("historyLog");
    if (!log) return;
    log.innerHTML = "";

    const hasHistory = history.length > 0;
    ['playHistoryBtn', 'exportMidiBtn', 'exportTextBtn'].forEach(id => {
        const btn = getElement(id);
        if (btn) btn.disabled = !hasHistory;
    });

    if (!hasHistory) {
        log.innerHTML = '<div class="h-full flex flex-col items-center justify-center text-textMuted opacity-50 p-6"><span class="text-2xl mb-2">📜</span><p class="text-xs italic">El historial aparecerá aquí</p></div>';
        return;
    }

    [...history].reverse().forEach((h, i) => {
        const realIdx = history.length - 1 - i;
        const div = document.createElement("div");
        div.className = `history-item border-b border-borderBase p-2 flex justify-between items-center cursor-pointer hover:bg-bgBody ${realIdx === currentHistoryIndex ? 'bg-blue-50 dark:bg-blue-900/50 border-l-4 border-l-primary' : ''}`;
        const fT = getPreferredSpelling(getTriadByName(h.from));
        const tT = getPreferredSpelling(getTriadByName(h.to));

        div.innerHTML = `<span class="text-textMain text-sm"><span class="text-[10px] text-textMuted mr-1.5">#${realIdx + 1}</span>${fT ? fT.name : h.from} <span class="text-accent font-bold">→</span> ${tT ? tT.name : h.to}</span> <span class="text-xs bg-bgPanel border border-borderBase px-2 py-0.5 rounded font-bold">${h.operation}</span>`;
        div.onclick = () => {
            if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
            if (isInAnalysisMode) {
                loadAnalysisStep(realIdx + 1);
            } else {
                currentHistoryIndex = realIdx;
                previousTriad = getTriadByName(h.from);
                currentTriad = getTriadByName(h.to);
                const tMidi = h.toMidi;
                const fMidi = h.fromMidi;
                updateVoicing(tMidi);
                updateUI();
                displayOperationExplanation(h.operation, previousTriad, currentTriad, fMidi, tMidi);
                playProgression(fMidi, tMidi);
            }
        };
        log.appendChild(div);
    });
}

function displayOperationExplanation(op, from, to, fMidi, tMidi) {
    const opDefinitions = {
        "L": "Sensible (Leading-Tone)",
        "P": "Paralela (Parallel)",
        "R": "Relativa (Relative)",
        "N": "Vecina (Neighbor)",
        "H": "Polo Hexatónico",
        "S": "Slide (Deslizamiento)"
    };
    const opName = opDefinitions[op] || op;
    let html = op
        ? `<strong class="text-accent block mb-2 text-center text-xs border-b border-borderBase pb-1">Operación: ${opName}</strong>`
        : "Selecciona una transformación o toca un triángulo en el Tonnetz.";

    if (from && to && fMidi && tMidi) {
        html += `<div class="mt-1 text-[10px] text-textMuted"><span class="block mb-1 font-normal text-center">(Clic en fila para escuchar conducción de voz)</span><div class="flex flex-col gap-1 mt-1 bg-bgPanel p-1 rounded border border-borderBase">`;
        const currentColors = ['#ef4444', '#16a34a', '#2563eb'];

        for (let i = 0; i < fMidi.length; i++) {
            const fm = fMidi[i];
            const tm = tMidi[i];
            const isCommon = (fm % 12) === (tm % 12);
            const noteNameFrom = getNoteNameFromMidi(fm);
            const noteNameTo = getNoteNameFromMidi(tm);
            const voiceColor = currentColors[i % currentColors.length];

            html += `
                <div class="voice-row flex justify-between p-0.5 cursor-pointer transition-colors" style="color:${voiceColor}" onclick="window.playVoiceLeading(${fm}, ${tm})" title="Reproducir: ${noteNameFrom} -> ${noteNameTo}">
                    <span class="${isCommon ? 'common-tone' : ''} w-1/3 text-right">${noteNameFrom}</span>
                    <span class="text-textMuted w-1/6 text-center">→</span>
                    <span class="${isCommon ? 'common-tone' : ''} w-1/3 text-left">${noteNameTo}</span>
                    <span class="w-1/6 text-[9px] text-textMuted text-right flex items-center justify-end">${isCommon ? '🤝' : '🔊'}</span>
                </div>`;
        }
        html += `</div></div>`;
    }

    const opEl = getElement('operationExplanation');
    if (opEl) opEl.innerHTML = html;
}

function addHistoryEntry(op, from, to, fMidi, tMidi) {
    if (currentHistoryIndex < history.length - 1) {
        history = history.slice(0, currentHistoryIndex + 1);
    }
    history.push({ operation: op, from: from.name, to: to.name, fromMidi: fMidi, toMidi: tMidi });
    currentHistoryIndex = history.length - 1;
    updateHistoryLog();
}

function updateSetRelationshipsDisplay() {
    const hex = getHexatonicCycleForTriad(currentTriad);
    const wei = getWeitzmannRegionForTriad(currentTriad);

    const hexName = hex ? hex.name : "-";
    const weiName = wei ? wei.name : "-";

    const hexEl = getElement("currentHexatonicCycle");
    if (hexEl) hexEl.textContent = hexName;

    const weiEl = getElement("currentWeitzmannRegion");
    if (weiEl) weiEl.textContent = weiName;

    const heroHex = getElement("heroCycleBadge");
    if (heroHex) heroHex.textContent = hexName;

    const heroWei = getElement("heroRegionBadge");
    if (heroWei) heroWei.textContent = weiName;
}

// --- NAVEGACIÓN MÓVIL (BOTTOM NAV + SEGMENTED CONTROL) ---
function switchMobileTab(tabName) {
    document.querySelectorAll('.bottom-nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.navTarget === tabName);
    });
    document.querySelectorAll('[data-mobile-tab]').forEach(sec => {
        sec.classList.toggle('mobile-active', sec.dataset.mobileTab === tabName);
    });
    if (window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function switchMobileMapSubTab(which) {
    const tonnetzBtn = getElement('subTabTonnetzBtn');
    const circleBtn = getElement('subTabCircleBtn');
    const tonnetzPane = getElement('tonnetzCardPane');
    const circlePane = getElement('circleCardPane');
    if (!tonnetzPane || !circlePane) return;

    const showTonnetz = which === 'tonnetz';
    if (tonnetzBtn) tonnetzBtn.classList.toggle('active', showTonnetz);
    if (circleBtn) circleBtn.classList.toggle('active', !showTonnetz);
    tonnetzPane.classList.toggle('mobile-subpane-hidden', !showTonnetz);
    circlePane.classList.toggle('mobile-subpane-hidden', showTonnetz);
}

function populateStartChordSelect() {
    const sel = document.getElementById("startChord");
    const routeSel = document.getElementById("routeTargetSelect");
    if (sel) sel.innerHTML = '';
    if (routeSel) routeSel.innerHTML = '';

    const added = new Set();

    rootNamesByPreference[enharmonicPreference].forEach(r => {
        ["major", "minor"].forEach(t => {
            const tr = allTriads.find(x => x.root === r && x.type === t);
            if (tr && !added.has(tr.name)) {
                if (sel) {
                    const o = document.createElement("option");
                    o.value = tr.name;
                    o.textContent = tr.name;
                    sel.appendChild(o);
                }
                if (routeSel) {
                    const o2 = document.createElement("option");
                    o2.value = tr.name;
                    o2.textContent = tr.name;
                    routeSel.appendChild(o2);
                }
                added.add(tr.name);
            }
        });
    });

    if (sel && currentTriad) sel.value = getPreferredSpelling(currentTriad).name;
    if (routeSel && routeSel.options.length > 0 && !routeSel.value) {
        routeSel.value = getPreferredSpelling(getTriadByName('F♯ menor') || allTriads[0]).name;
    }
}

// --- BUSCADOR VISUAL DE RUTA MÁS CORTA ---
let currentFoundRoute = null;

function clearRoutePreview() {
    currentFoundRoute = null;
    previewRouteTriads = null;
    const box = getElement('routeResultBox');
    if (box) box.classList.add('hidden');
    drawFullTonnetz();
    highlightTonnetzTriad(currentTriad, previousTriad);
}

function findShortestRouteUI() {
    const targetName = getElement('routeTargetSelect')?.value;
    const targetTriad = getPreferredSpelling(getTriadByName(targetName));
    if (!currentTriad || !targetTriad) return;

    const steps = findDetailedOperationPath(currentTriad, targetTriad, true);
    const box = getElement('routeResultBox');
    const summaryEl = getElement('routeSummaryText');
    const applyBtn = getElement('applyRouteBtn');

    if (!steps || steps.length === 0) {
        currentFoundRoute = null;
        previewRouteTriads = null;
        if (box) box.classList.remove('hidden');
        if (summaryEl) summaryEl.innerHTML = `<span class="text-textMuted">Ya te encuentras en <strong>${targetTriad.name}</strong>.</span>`;
        if (applyBtn) applyBtn.classList.add('hidden');
        drawFullTonnetz();
        highlightTonnetzTriad(currentTriad, previousTriad);
        return;
    }

    currentFoundRoute = steps;
    previewRouteTriads = [currentTriad, ...steps.map(s => s.to)];

    const opsSeq = steps.map(s => s.op).join(' → ');
    const chordsSeq = previewRouteTriads.map(t => t.name.replace(' Mayor', '').replace(' menor', 'm')).join(' → ');

    if (box) box.classList.remove('hidden');
    if (summaryEl) {
        summaryEl.innerHTML = `
            <div class="text-xs"><strong class="text-accent">Secuencia (${steps.length} ${steps.length === 1 ? 'paso' : 'pasos'}):</strong> <span class="font-mono font-bold">${opsSeq}</span></div>
            <div class="text-[11px] text-textMuted mt-0.5">${chordsSeq}</div>`;
    }
    if (applyBtn) applyBtn.classList.remove('hidden');

    drawFullTonnetz();
    highlightTonnetzTriad(currentTriad, previousTriad);
}

function applyFoundRoute() {
    if (!currentFoundRoute || currentFoundRoute.length === 0) return;
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    exitAnalysis();

    let cmidi = lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi());
    let curr = currentTriad;

    currentFoundRoute.forEach(step => {
        const nextMidi = getSmartVoicing(cmidi, step.to);
        addHistoryEntry(step.op, curr, step.to, cmidi, nextMidi);
        curr = step.to;
        cmidi = nextMidi;
    });

    previousTriad = currentFoundRoute[currentFoundRoute.length - 1].from;
    currentTriad = curr;
    updateVoicing(cmidi);
    clearRoutePreview();
    updateUI();
    if (window.innerWidth < 1024) {
        switchMobileTab('tonnetz');
        switchMobileMapSubTab('tonnetz');
    }
    toggleHistoryPlayback();
}

function toggleTheme() {
    const html = document.documentElement;
    if (html.classList.contains('dark')) {
        html.classList.remove('dark');
        html.classList.add('light');
        document.getElementById('themeToggleBtn').textContent = '🌞';
        savePreference('nr_theme', 'light');
    } else {
        html.classList.remove('light');
        html.classList.add('dark');
        document.getElementById('themeToggleBtn').textContent = '🌙';
        savePreference('nr_theme', 'dark');
    }
    updateUI();
}

function handleOperation(op) {
    if (isInAnalysisMode) return;
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    startAudioContext();

    const n = applyOpByName(currentTriad, op);
    if (n) {
        const fM = lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi());
        const tM = getSmartVoicing(fM, n);
        const p = currentTriad;
        previousTriad = p;
        currentTriad = n;

        addHistoryEntry(op, p, n, fM, tM);
        updateVoicing(tM);
        updateUI();
        displayOperationExplanation(op, p, n, fM, tM);
        playProgression(fM, tM);
    }
}

// --- BIBLIOTECA DE PROGRESIONES PERSONALES Y ENLACES COMPARTIBLES ---
const SAVED_PROG_KEY = 'nr_saved_progressions';

function getSavedProgressions() {
    try {
        return JSON.parse(localStorage.getItem(SAVED_PROG_KEY) || '[]');
    } catch (e) {
        return [];
    }
}

function populateSavedProgressionsSelect() {
    const sel = getElement('savedProgressionsSelect');
    if (!sel) return;
    const list = getSavedProgressions();
    sel.innerHTML = '<option value="">📂 Mis Progresiones...</option>';
    list.forEach((item, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = `${item.name} (${item.chords.length} ac.)`;
        sel.appendChild(opt);
    });
}

function getCurrentChordSequenceNames() {
    if (!history || history.length === 0) return currentTriad ? [currentTriad.name] : [];
    return [history[0].from, ...history.map(h => h.to)];
}

function loadChordSequenceFromArray(chordNames) {
    if (!Array.isArray(chordNames) || chordNames.length < 2) return;
    const input = getElement('freeAnalysisInput');
    if (input) {
        input.value = chordNames.map(c => c.replace(' Mayor', '').replace(' menor', 'm')).join(' ');
        runFreeAnalysis();
    }
}

function saveCurrentProgression() {
    const chords = getCurrentChordSequenceNames();
    if (chords.length < 2) return;
    const name = prompt('Nombre para esta progresión:', `Progresión ${getSavedProgressions().length + 1}`);
    if (!name || !name.trim()) return;
    const list = getSavedProgressions();
    list.push({ name: name.trim(), chords });
    try { localStorage.setItem(SAVED_PROG_KEY, JSON.stringify(list)); } catch (e) {}
    populateSavedProgressionsSelect();
}

function shareCurrentProgression() {
    const chords = getCurrentChordSequenceNames();
    if (chords.length === 0) return;
    const compact = chords.map(c => c.replace(' Mayor', '').replace(' menor', 'm').replace(/♯/g, '#').replace(/♭/g, 'b')).join(',');
    const url = `${location.origin}${location.pathname}?chords=${encodeURIComponent(compact)}`;
    const btn = getElement('shareProgressionBtn');
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
            if (btn) {
                const orig = btn.textContent;
                btn.textContent = '✓ Copiado';
                setTimeout(() => { btn.textContent = orig; }, 1600);
            }
        }).catch(() => prompt('Copia este enlace:', url));
    } else {
        prompt('Copia este enlace:', url);
    }
}

function populateSeventhRootSelect() {
    const sel = getElement('seventhRootSelect');
    if (!sel) return;
    sel.innerHTML = '';
    for (let pc = 0; pc < 12; pc++) {
        const opt = document.createElement('option');
        opt.value = String(pc);
        opt.textContent = canonicalSpelling[enharmonicPreference][pc];
        sel.appendChild(opt);
    }
    if (typeof currentSeventh !== 'undefined') sel.value = String(currentSeventh.rootPc);
}

// --- INICIALIZACIÓN ---
window.addEventListener('DOMContentLoaded', () => {
    window.playVoiceLeading = playVoiceLeading;
    window.jumpToTriad = jumpToTriad;

    loadPreferences();
    buildTonnetzNodes();
    generateAllTriads();
    genCycles();
    populateStartChordSelect();
    setStartChord("C Mayor");
    renderKeyboard();
    updateQuizScoreboard();

    // Controles globales
    getElement("startChord").onchange = (e) => setStartChord(e.target.value);
    getElement("resetButton").onclick = () => {
        if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
        setStartChord("C Mayor");
        const sel = getElement("startChord");
        if (sel) sel.value = "C Mayor";
    };
    getElement("enharmonicToggle").onchange = (e) => {
        enharmonicPreference = e.target.checked ? 'flat' : 'sharp';
        savePreference('nr_enharmonic', enharmonicPreference);
        buildTonnetzNodes();
        generateAllTriads();
        genCycles();
        populateStartChordSelect();
        renderKeyboard();
        setStartChord(currentTriad.name, true);
    };
    document.getElementById("themeToggleBtn").onclick = toggleTheme;

    // Audio: Volumen, Timbre y Velocidad de Arpegio
    const volSlider = getElement("volumeSlider");
    if (volSlider) {
        volSlider.oninput = (e) => {
            const val = parseFloat(e.target.value);
            savePreference('nr_volume', val);
            if (val <= -30) Tone.Destination.volume.rampTo(-Infinity, 0.1);
            else Tone.Destination.volume.rampTo(val, 0.1);
        };
    }

    const timbreSelect = getElement("timbreSelect");
    if (timbreSelect) {
        timbreSelect.onchange = (e) => {
            setSynthTimbre(e.target.value);
            savePreference('nr_timbre', e.target.value);
            startAudioContext();
            playVoicing(lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi()));
        };
    }

    const arpSlider = getElement("arpeggioSpeedSlider");
    if (arpSlider) {
        arpSlider.oninput = (e) => {
            setArpeggioSpeed(e.target.value);
            savePreference('nr_arpeggio_ms', e.target.value);
        };
    }

    // Botones de operaciones
    document.querySelectorAll('button[data-op]').forEach(b => {
        b.onclick = (e) => {
            const op = e.currentTarget.dataset.op;
            if (isQuizMode) return;
            handleOperation(op);
        };
    });

    // Quiz
    document.getElementById("startQuizBtn").onclick = startQuiz;
    document.getElementById("stopQuizBtn").onclick = stopQuiz;

    const quizModeSel = getElement("quizModeSelect");
    if (quizModeSel) {
        quizModeSel.onchange = (e) => {
            quizType = e.target.value;
            if (isQuizMode) generateQuizQuestion();
        };
    }

    const quizDiffSel = getElement("quizDifficultySelect");
    if (quizDiffSel) {
        quizDiffSel.onchange = (e) => {
            quizDifficulty = e.target.value;
            if (isQuizMode) generateQuizQuestion();
        };
    }

    const replayBtn = getElement("quizReplayAudioBtn");
    if (replayBtn) replayBtn.onclick = replayQuizAudio;

    // Análisis guiado y libre
    getElement("analysisSelect").onchange = (e) => {
        if (e.target.value) startAnalysis(e.target.value);
        else exitAnalysis();
    };
    getElement("exitAnalysisBtn").onclick = exitAnalysis;
    getElement("nextStepBtn").onclick = () => loadAnalysisStep(currentAnalysisStep + 1);
    getElement("prevStepBtn").onclick = () => loadAnalysisStep(currentAnalysisStep - 1);
    getElement("freeAnalysisButton").onclick = runFreeAnalysis;

    // Historial: Reproducir, Exportar MIDI y TXT
    const playHistBtn = getElement("playHistoryBtn");
    if (playHistBtn) playHistBtn.onclick = toggleHistoryPlayback;

    const exportMidiBtn = getElement("exportMidiBtn");
    if (exportMidiBtn) exportMidiBtn.onclick = exportHistoryToMidi;

    const exportTextBtn = getElement("exportTextBtn");
    if (exportTextBtn) exportTextBtn.onclick = exportHistoryToText;

    // Audio y vista
    getElement("playChordButton").onclick = () => {
        startAudioContext();
        playVoicing(lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi()));
    };
    getElement("playArpeggioButton").onclick = () => {
        startAudioContext();
        playArpeggio(lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi()));
    };
    getElement("muteButton").onclick = () => {
        isMuted = !isMuted;
        getElement("muteButton").textContent = isMuted ? "🔇" : "🔊";
    };
    getElement("vizToggle").onchange = (e) => {
        currentVisualizationMode = e.target.checked ? 'rn' : 'lp';
        updateCircleVisualization(currentTriad, previousTriad);
    };

    // Toggle Rastro en Tonnetz
    const trailToggle = getElement("tonnetzTrailToggle");
    if (trailToggle) {
        trailToggle.checked = showTonnetzTrail;
        trailToggle.onchange = (e) => {
            showTonnetzTrail = e.target.checked;
            savePreference('nr_trail', showTonnetzTrail);
            drawFullTonnetz();
            highlightTonnetzTriad(currentTriad, previousTriad);
        };
    }

    // Toggle "Solo Recorrido" en Tonnetz (estilo diagramas de libro)
    const focusToggle = getElement("tonnetzFocusToggle");
    if (focusToggle) {
        focusToggle.checked = focusTonnetzPathOnly;
        focusToggle.onchange = (e) => {
            focusTonnetzPathOnly = e.target.checked;
            drawFullTonnetz();
            highlightTonnetzTriad(currentTriad, previousTriad);
        };
    }

    // Buscador de Ruta Más Corta
    const findRouteBtn = getElement("findRouteBtn");
    if (findRouteBtn) findRouteBtn.onclick = findShortestRouteUI;

    const applyRouteBtn = getElement("applyRouteBtn");
    if (applyRouteBtn) applyRouteBtn.onclick = applyFoundRoute;

    const clearRouteBtn = getElement("clearRouteBtn");
    if (clearRouteBtn) clearRouteBtn.onclick = clearRoutePreview;

    // Web MIDI
    const midiBtn = getElement("midiConnectBtn");
    if (midiBtn && typeof connectMidiKeyboard === 'function') {
        midiBtn.onclick = connectMidiKeyboard;
    }

    // Bottom Navigation Bar (móvil/tablet < 1024px)
    document.querySelectorAll('.bottom-nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchMobileTab(btn.dataset.navTarget);
        });
    });

    // Segmented Control (Tonnetz | Círculo en móvil)
    const subTonnetz = getElement('subTabTonnetzBtn');
    const subCircle = getElement('subTabCircleBtn');
    if (subTonnetz) subTonnetz.onclick = () => switchMobileMapSubTab('tonnetz');
    if (subCircle) subCircle.onclick = () => switchMobileMapSubTab('circle');

    // Zoom, Reset y Pantalla Completa en Tonnetz
    const zIn = getElement('tonnetzZoomInBtn');
    const zOut = getElement('tonnetzZoomOutBtn');
    const zReset = getElement('tonnetzZoomResetBtn');
    const zFull = getElement('tonnetzFullscreenBtn');
    if (zIn) zIn.onclick = () => zoomTonnetz(1.22);
    if (zOut) zOut.onclick = () => zoomTonnetz(0.82);
    if (zReset) zReset.onclick = () => resetTonnetzZoom();
    if (zFull) zFull.onclick = () => toggleTonnetzFullscreen();

    // Cube Dance: salto rápido entre los 4 sistemas hexatónicos
    document.querySelectorAll('[data-cube-cycle]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.cubeCycle, 10);
            if (hexatonicCycles[idx] && hexatonicCycles[idx].members[0]) {
                jumpToTriad(hexatonicCycles[idx].members[0]);
            }
        });
    });

    // Tempo (BPM), Loop y Arpegio en Historial
    const bpmSlider = getElement('historyBpmSlider');
    if (bpmSlider) bpmSlider.oninput = (e) => setHistoryBpm(e.target.value);

    const loopToggle = getElement('historyLoopToggle');
    if (loopToggle) loopToggle.onchange = (e) => { historyLoopEnabled = e.target.checked; };

    const histArpToggle = getElement('historyArpToggle');
    if (histArpToggle) histArpToggle.onchange = (e) => { historyPlayAsArpeggio = e.target.checked; };

    // Biblioteca de Progresiones y Compartir URL
    populateSavedProgressionsSelect();
    const saveProgBtn = getElement('saveProgressionBtn');
    if (saveProgBtn) saveProgBtn.onclick = saveCurrentProgression;

    const savedSel = getElement('savedProgressionsSelect');
    if (savedSel) {
        savedSel.onchange = (e) => {
            const idx = parseInt(e.target.value, 10);
            const list = getSavedProgressions();
            if (!isNaN(idx) && list[idx]) loadChordSequenceFromArray(list[idx].chords);
        };
    }

    const delProgBtn = getElement('deleteProgressionBtn');
    if (delProgBtn) {
        delProgBtn.onclick = () => {
            const sel = getElement('savedProgressionsSelect');
            const idx = sel ? parseInt(sel.value, 10) : NaN;
            if (isNaN(idx)) return;
            const list = getSavedProgressions();
            list.splice(idx, 1);
            try { localStorage.setItem(SAVED_PROG_KEY, JSON.stringify(list)); } catch (e) {}
            populateSavedProgressionsSelect();
        };
    }

    const shareBtn = getElement('shareProgressionBtn');
    if (shareBtn) shareBtn.onclick = shareCurrentProgression;

    // Explorador de Tétradas (7ª)
    populateSeventhRootSelect();
    if (typeof renderSeventhsExplorer === 'function') renderSeventhsExplorer();

    const toggle7Btn = getElement('toggleSeventhsBtn');
    const panel7 = getElement('seventhsPanel');
    const chev7 = getElement('seventhsChevron');
    if (toggle7Btn && panel7) {
        toggle7Btn.onclick = () => {
            const isHidden = panel7.classList.toggle('hidden');
            if (chev7) chev7.textContent = isHidden ? '▾' : '▴';
        };
    }
    const root7Sel = getElement('seventhRootSelect');
    const type7Sel = getElement('seventhTypeSelect');
    const play7Btn = getElement('playSeventhBtn');
    if (root7Sel) root7Sel.onchange = (e) => {
        currentSeventh.rootPc = parseInt(e.target.value, 10);
        resetSeventhRootVoicing();
        renderSeventhsExplorer();
        syncSeventhToMainDisplay();
        playCurrentSeventh(false);
    };
    if (type7Sel) type7Sel.onchange = (e) => {
        currentSeventh.type = e.target.value;
        resetSeventhRootVoicing();
        renderSeventhsExplorer();
        syncSeventhToMainDisplay();
        playCurrentSeventh(false);
    };
    if (play7Btn) play7Btn.onclick = () => {
        syncSeventhToMainDisplay();
        playCurrentSeventh(false);
    };

    // Cargar progresión desde enlace compartible (?chords=C,Em,E,Cm)
    try {
        const params = new URLSearchParams(window.location.search);
        const sharedChords = params.get('chords');
        if (sharedChords) {
            const arr = sharedChords.split(',').map(s => s.trim()).filter(Boolean);
            if (arr.length >= 2) loadChordSequenceFromArray(arr);
        }
    } catch (e) {}

    // Registro de Service Worker (PWA Offline en HTTP/HTTPS)
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }

    // Modal de Zoom de Partitura
    const zoomInBtn = getElement("scoreZoomIn");
    const zoomOutBtn = getElement("scoreZoomOut");
    const zoomResetBtn = getElement("scoreZoomReset");
    const closeZoomBtn = getElement("closeScoreZoomBtn");
    const zoomModal = getElement("scoreZoomModal");

    if (zoomInBtn) zoomInBtn.onclick = () => setScoreZoom(currentZoomScale + 0.35);
    if (zoomOutBtn) zoomOutBtn.onclick = () => setScoreZoom(currentZoomScale - 0.35);
    if (zoomResetBtn) zoomResetBtn.onclick = () => setScoreZoom(1);
    if (closeZoomBtn) closeZoomBtn.onclick = closeScoreZoom;
    if (zoomModal) {
        zoomModal.addEventListener('click', (e) => {
            if (e.target === zoomModal) closeScoreZoom();
        });
    }

    // Modal de ayuda y pestañas
    const modal = getElement("glossaryModal");
    const headerCloseBtn = getElement("headerCloseBtn");

    getElement("glossaryButton").onclick = () => { if (modal) modal.classList.add("show"); };
    getElement("closeGlossaryButton").onclick = () => { if (modal) modal.classList.remove("show"); };
    if (headerCloseBtn) headerCloseBtn.onclick = () => { if (modal) modal.classList.remove("show"); };
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove("show");
        });
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const tabBtn = e.currentTarget;
            const tabName = tabBtn.getAttribute('data-tab');
            if (!tabName) return;

            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            tabBtn.classList.add('active');

            document.querySelectorAll('.tab-pane').forEach(p => {
                p.classList.add('hidden');
                p.classList.remove('active');
            });

            const targetId = 'tab' + tabName.charAt(0).toUpperCase() + tabName.slice(1);
            const targetEl = document.getElementById(targetId);
            if (targetEl) {
                targetEl.classList.remove('hidden');
                targetEl.classList.add('active');
            }
        });
    });

    // Atajos de teclado (bloqueados mientras el intro está activo)
    document.addEventListener('keydown', (e) => {
        if (window.isIntroActive) return;
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

        const key = e.key.toLowerCase();

        if (key === 'e') document.getElementById('enharmonicToggle').click();
        if (key === 'v') {
            const vizToggle = document.getElementById('vizToggle');
            if (vizToggle) {
                vizToggle.checked = !vizToggle.checked;
                vizToggle.dispatchEvent(new Event('change'));
            }
        }
        if (key === 'd') toggleTheme();

        if (['l', 'p', 'r', 'n', 's', 'h'].includes(key)) {
            if (isQuizMode) return;
            const btn = document.querySelector(`button[data-op="${key.toUpperCase()}"]`);
            if (btn) {
                btn.classList.add('ring-4', 'ring-blue-300');
                setTimeout(() => btn.classList.remove('ring-4', 'ring-blue-300'), 150);
            }
            handleOperation(key.toUpperCase());
        }

        if (key === ' ' || key === 'spacebar') {
            e.preventDefault();
            document.getElementById('playChordButton').click();
        }
        if (key === 'a') document.getElementById('playArpeggioButton').click();
        if (key === 'm') document.getElementById('muteButton').click();

        if (key === 'escape') {
            const scoreModal = getElement("scoreZoomModal");
            if (scoreModal && scoreModal.classList.contains('show')) {
                closeScoreZoom();
                return;
            }
            const glossaryModal = getElement("glossaryModal");
            if (glossaryModal && glossaryModal.classList.contains('show')) {
                glossaryModal.classList.remove("show");
                return;
            }
            if (isInAnalysisMode) document.getElementById('exitAnalysisBtn').click();
        }

        if (isInAnalysisMode) {
            if (key === 'arrowright') document.getElementById('nextStepBtn').click();
            if (key === 'arrowleft') document.getElementById('prevStepBtn').click();
        } else if (key === 'backspace' || key === 'delete') {
            document.getElementById('resetButton').click();
        }
    });
});
