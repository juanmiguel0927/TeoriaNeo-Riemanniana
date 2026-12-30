// --- ANÁLISIS GUIADO (CON ZOOM), ANÁLISIS LIBRE Y MODO QUIZ (TEÓRICO + AUDITIVO) ---

let isInAnalysisMode = false;
let currentAnalysis = null;
let currentAnalysisStep = 0;

let isQuizMode = false;
let quizType = 'theory';        // 'theory' | 'ear'
let quizDifficulty = 'basic';   // 'basic' (L,P,R) | 'advanced' (L,P,R,N,S,H)
let quizScore = 0;
let quizStreak = 0;
let quizBestStreak = parseInt(localStorage.getItem('nr_quiz_best_streak') || '0', 10) || 0;
let quizTargetAnswer = null;
let quizStartMidi = null;
let quizTargetMidi = null;
let quizAnswered = false;

let currentZoomScale = 1;

// --- ZOOM DE PARTITURA ---
function openScoreZoom(imageUrl, title) {
    const modal = getElement('scoreZoomModal');
    const img = getElement('scoreZoomImg');
    const titleEl = getElement('scoreZoomTitle');
    if (!modal || !img) return;

    currentZoomScale = 1;
    img.src = imageUrl;
    img.style.transform = 'scale(1)';
    if (titleEl) titleEl.textContent = title || 'Partitura';
    modal.classList.add('show');
}

function setScoreZoom(scale) {
    currentZoomScale = Math.max(1, Math.min(2.5, scale));
    const img = getElement('scoreZoomImg');
    if (img) img.style.transform = `scale(${currentZoomScale})`;
}

function closeScoreZoom() {
    const modal = getElement('scoreZoomModal');
    if (modal) modal.classList.remove('show');
}

// --- GESTIÓN DE ANÁLISIS GUIADO ---
function exitAnalysis() {
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    isInAnalysisMode = false;
    currentAnalysis = null;
    if (typeof focusTonnetzPathOnly !== 'undefined') {
        focusTonnetzPathOnly = false;
        const focusToggle = getElement('tonnetzFocusToggle');
        if (focusToggle) focusToggle.checked = false;
    }

    const sel = getElement("analysisSelect");
    if (sel) sel.value = "";

    safeClassListAdd("analysisControls", "hidden");
    safeClassListRemove("startChordContainer", "hidden");
    safeClassListRemove("operationsBox", "hidden");
    safeClassListRemove("freeAnalysisContainer", "hidden");

    history = [];
    currentHistoryIndex = -1;
    updateHistoryLog();
    if (typeof drawFullTonnetz === 'function' && currentTriad) {
        drawFullTonnetz();
        highlightTonnetzTriad(currentTriad, previousTriad);
    }
}

function startAnalysis(key) {
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    if (!analysisData[key]) return;

    isInAnalysisMode = true;
    currentAnalysis = analysisData[key];
    currentAnalysisStep = 0;

    // Activar vista enfocada en el Tonnetz ("solo la parte que se usa", estilo libro)
    if (typeof focusTonnetzPathOnly !== 'undefined') {
        focusTonnetzPathOnly = true;
        const focusToggle = getElement('tonnetzFocusToggle');
        if (focusToggle) focusToggle.checked = true;
    }

    const t = getElement("analysisTitle");
    if (t) t.textContent = currentAnalysis.name;

    const cit = getElement("analysisCitation");
    if (cit) cit.innerHTML = currentAnalysis.citation || "";

    const cont = getElement("analysisScoreContainer");
    if (cont) {
        if (currentAnalysis.imageUrl) {
            cont.innerHTML = `
                <div class="relative w-full flex flex-col items-center">
                    <img id="analysisScoreImage" src="${currentAnalysis.imageUrl}" alt="Partitura ${currentAnalysis.name}" class="w-full h-auto shadow-sm object-contain max-h-[55vh] cursor-zoom-in rounded" onerror="this.style.display='none'; this.parentElement.innerHTML='<p class=\\'text-gray-400 italic p-4\\'>Imagen no disponible.</p>'">
                    <span class="mt-1 text-[11px] text-gray-500">🔍 Toca la partitura para ampliar</span>
                </div>`;
            cont.classList.remove('hidden');
            const imgEl = getElement("analysisScoreImage");
            if (imgEl) {
                imgEl.addEventListener('click', () => openScoreZoom(currentAnalysis.imageUrl, currentAnalysis.name));
            }
        } else {
            cont.innerHTML = `
                <div class="w-full flex flex-col items-center py-1">
                    <div id="analysisLiveStaff" class="w-full overflow-x-auto custom-scrollbar flex justify-center"></div>
                </div>`;
            cont.classList.remove('hidden');
        }
    }

    safeClassListRemove("analysisControls", "hidden");
    safeClassListAdd("startChordContainer", "hidden");
    safeClassListAdd("operationsBox", "hidden");
    safeClassListAdd("freeAnalysisContainer", "hidden");

    loadAnalysisStep(0);
}

function loadAnalysisStep(idx) {
    if (!currentAnalysis || idx < 0 || idx >= currentAnalysis.steps.length) return;
    currentAnalysisStep = idx;

    const step = currentAnalysis.steps[idx];
    const newTriad = getPreferredSpelling(getTriadByName(step.chord));
    const prevStep = (idx > 0) ? currentAnalysis.steps[idx - 1] : null;
    const oldTriad = prevStep ? getPreferredSpelling(getTriadByName(prevStep.chord)) : null;

    previousTriad = oldTriad;
    currentTriad = newTriad;

    startAudioContext();

    let fMidi, tMidi;
    if (oldTriad) {
        fMidi = lastPlayedVoicing.map(n => Tone.Frequency(n).toMidi());
        tMidi = getSmartVoicing(fMidi, newTriad);
        updateVoicing(tMidi);
        playProgression(fMidi, tMidi);
    } else {
        tMidi = newTriad.getNotes().map(n => Tone.Frequency(n.replace('♯', '#').replace('♭', 'b') + "4").toMidi());
        fMidi = tMidi;
        updateVoicing(tMidi);
        playVoicing(tMidi);
    }

    updateUI();
    displayOperationExplanation(step.op || "Inicio", oldTriad, newTriad, fMidi, tMidi);

    if (!currentAnalysis.imageUrl && typeof renderAnalysisFullScore === 'function') {
        renderAnalysisFullScore('analysisLiveStaff', currentAnalysis, idx);
    }

    const analysisExp = getElement("analysisExplanation");
    if (analysisExp) {
        const badge = step.op ? `<span class="inline-block px-2 py-0.5 mr-2 rounded bg-primary text-primaryText text-xs font-bold">${step.op}</span>` : '';
        analysisExp.innerHTML = `
            <div class="flex items-center justify-between mb-1">
                <span class="text-xs font-bold uppercase text-textMuted">Paso ${idx + 1} de ${currentAnalysis.steps.length}</span>
                <span class="text-xs font-bold text-accent">${newTriad.name}</span>
            </div>
            <p class="text-sm text-textMain">${badge}${step.text}</p>`;
    }

    if (idx > 0) {
        addHistoryEntry(step.op || "Siguiente", oldTriad, newTriad, fMidi, tMidi);
    } else {
        history = [];
        currentHistoryIndex = -1;
        updateHistoryLog();
    }

    const prevBtn = getElement("prevStepBtn");
    if (prevBtn) prevBtn.disabled = (idx === 0);

    const nextBtn = getElement("nextStepBtn");
    if (nextBtn) nextBtn.disabled = (idx === currentAnalysis.steps.length - 1);
}

// --- ANÁLISIS LIBRE ---
function runFreeAnalysis() {
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    startAudioContext();
    const txt = getElement("freeAnalysisInput").value;
    const names = txt.replace(/min/gi, 'm').split(/[\s,-]+/).filter(s => s);

    if (names.length < 2) {
        getElement("freeAnalysisError").textContent = "Ingresa al menos 2 acordes.";
        return;
    }

    const t1 = getTriadByName(names[0]);
    if (!t1) {
        getElement("freeAnalysisError").textContent = `Acorde inicial "${names[0]}" no reconocido.`;
        return;
    }

    getElement("freeAnalysisError").textContent = "";
    exitAnalysis();
    history = [];
    currentHistoryIndex = -1;

    currentTriad = t1;
    updateVoicing(t1.getNotes().map(n => Tone.Frequency(n.replace('♯', '#').replace('♭', 'b') + "4").toMidi()));
    updateUI();

    let curr = t1;
    let cmidi = lastPlayedVoicing.map(x => Tone.Frequency(x).toMidi());
    let hasError = false;

    for (let i = 1; i < names.length; i++) {
        const next = getTriadByName(names[i]);
        if (!next) {
            getElement("freeAnalysisError").textContent = `Acorde "${names[i]}" no reconocido.`;
            hasError = true;
            break;
        }
        const op = findBestOperation(curr, next);
        const tMidi = getSmartVoicing(cmidi, next);
        addHistoryEntry(op, curr, next, cmidi, tMidi);
        curr = next;
        cmidi = tMidi;
    }

    if (!hasError) {
        currentTriad = curr;
        updateVoicing(cmidi);
        updateUI();
    }
}

// --- MODO QUIZ (TEÓRICO Y AUDITIVO PURO, DIFICULTAD Y PUNTUACIÓN) ---
function updateQuizScoreboard() {
    const scoreEl = getElement("quizScoreVal");
    const streakEl = getElement("quizStreakVal");
    const bestEl = getElement("quizBestStreakVal");
    if (scoreEl) scoreEl.textContent = quizScore;
    if (streakEl) streakEl.textContent = quizStreak;
    if (bestEl) bestEl.textContent = quizBestStreak;
}

function startQuiz() {
    if (typeof stopHistoryPlayback === 'function') stopHistoryPlayback();
    isQuizMode = true;
    quizScore = 0;
    quizStreak = 0;
    updateQuizScoreboard();
    document.getElementById("quizContainer").classList.remove("hidden");
    document.getElementById("startQuizBtn").classList.add("hidden");
    generateQuizQuestion();
}

function stopQuiz() {
    isQuizMode = false;
    document.getElementById("quizContainer").classList.add("hidden");
    document.getElementById("startQuizBtn").classList.remove("hidden");
}

function applyOpByName(triad, op) {
    if (op === 'L') return opL(triad);
    if (op === 'P') return opP(triad);
    if (op === 'R') return opR(triad);
    if (op === 'N') return opN(triad);
    if (op === 'S') return opS(triad);
    if (op === 'H') return opH(triad);
    return null;
}

function replayQuizAudio() {
    if (quizStartMidi && quizTargetMidi) {
        playProgression(quizStartMidi, quizTargetMidi);
    }
}

function generateQuizQuestion() {
    quizAnswered = false;
    const opsPool = quizDifficulty === 'basic' ? ["L", "P", "R"] : ["L", "P", "R", "N", "S", "H"];

    // Usar triadas según la preferencia enarmónica actual
    const validRoots = rootNamesByPreference[enharmonicPreference];
    const poolTriads = allTriads.filter(t => validRoots.includes(t.root));
    const startTriad = poolTriads[Math.floor(Math.random() * poolTriads.length)] || allTriads[0];
    const targetOp = opsPool[Math.floor(Math.random() * opsPool.length)];
    const correctTriad = getPreferredSpelling(applyOpByName(startTriad, targetOp));

    quizStartMidi = startTriad.getNotes().map(n => Tone.Frequency(n.replace('♯', '#').replace('♭', 'b') + "4").toMidi());
    quizTargetMidi = getSmartVoicing(quizStartMidi, correctTriad);

    const replayBtn = getElement("quizReplayAudioBtn");
    const optsContainer = getElement("quizOptions");
    const feedbackEl = getElement("quizFeedback");
    optsContainer.innerHTML = "";
    feedbackEl.textContent = "";

    setStartChord(startTriad.name, true);
    updateVoicing(quizStartMidi);

    if (quizType === 'ear') {
        // MODO AUDITIVO PURO: escuchar progresión y adivinar la operación
        quizTargetAnswer = targetOp;
        if (replayBtn) replayBtn.classList.remove("hidden");

        document.getElementById("quizQuestion").innerHTML =
            `🎧 Escucha la transformación desde <span class="font-bold text-accent">${startTriad.name}</span>. ¿Qué operación sonó?`;

        const opLabels = {
            L: 'L (Sensible)',
            P: 'P (Paralela)',
            R: 'R (Relativa)',
            N: 'N (Vecina)',
            S: 'S (Slide)',
            H: 'H (Polo Hex.)'
        };

        opsPool.forEach(op => {
            const btn = document.createElement("button");
            btn.className = "quiz-btn p-2 rounded text-xs font-bold transition-colors";
            btn.textContent = opLabels[op] || op;
            btn.onclick = () => checkQuizAnswer(btn, op, correctTriad);
            optsContainer.appendChild(btn);
        });

        setTimeout(() => replayQuizAudio(), 200);
    } else {
        // MODO TEÓRICO: calcular el acorde resultante
        quizTargetAnswer = correctTriad.name;
        if (replayBtn) replayBtn.classList.add("hidden");

        const options = [correctTriad];
        while (options.length < 4) {
            const randomT = getPreferredSpelling(poolTriads[Math.floor(Math.random() * poolTriads.length)]);
            if (randomT && !options.some(t => t.name === randomT.name)) {
                options.push(randomT);
            }
        }
        for (let i = options.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [options[i], options[j]] = [options[j], options[i]];
        }

        document.getElementById("quizQuestion").innerHTML =
            `Aplica <span class="text-accent font-bold">${targetOp}</span> a <span class="font-bold">${startTriad.name}</span>`;

        options.forEach(opt => {
            const btn = document.createElement("button");
            btn.className = "quiz-btn p-2 rounded text-sm transition-colors";
            btn.textContent = opt.name;
            btn.onclick = () => checkQuizAnswer(btn, opt.name, correctTriad);
            optsContainer.appendChild(btn);
        });
    }
}

function checkQuizAnswer(btnElement, selectedValue, correctTriad) {
    if (quizAnswered) return;

    if (selectedValue === quizTargetAnswer) {
        quizAnswered = true;
        quizScore += (quizDifficulty === 'advanced' ? 20 : 10);
        quizStreak += 1;
        if (quizStreak > quizBestStreak) {
            quizBestStreak = quizStreak;
            localStorage.setItem('nr_quiz_best_streak', String(quizBestStreak));
        }
        updateQuizScoreboard();

        btnElement.classList.add("correct");
        document.getElementById("quizFeedback").innerHTML =
            `<span class="text-green-500 font-bold">¡Correcto! (${correctTriad.name})</span>`;

        if (quizType === 'theory') {
            playProgression(quizStartMidi, quizTargetMidi);
        }
        setTimeout(() => {
            if (isQuizMode) generateQuizQuestion();
        }, 1400);
    } else {
        quizStreak = 0;
        updateQuizScoreboard();
        btnElement.classList.add("wrong");
        document.getElementById("quizFeedback").innerHTML =
            `<span class="text-red-500 font-bold">Incorrecto. Intenta de nuevo.</span>`;
    }
}
