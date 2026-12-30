// --- EXPLORADOR DE TÉTRADAS (ACORDES DE SÉPTIMA PARSIMONIOSOS — CHILDS / DOUTHETT & STEINBACH) ---

const SEVENTH_TYPES = {
    dom7:  { label: '7',    name: 'Dominante 7',    intervals: [0, 4, 7, 10] },
    half7: { label: 'ø7',   name: 'Semidisminuido', intervals: [0, 3, 6, 10] },
    min7:  { label: 'm7',   name: 'Menor 7',        intervals: [0, 3, 7, 10] },
    maj7:  { label: 'Maj7', name: 'Mayor 7',        intervals: [0, 4, 7, 11] },
    dim7:  { label: '°7',   name: 'Disminuido 7',   intervals: [0, 3, 6, 9]  }
};

let currentSeventh = { rootPc: 0, type: 'dom7' };
let currentSeventhMidi = [60, 64, 67, 70]; // C4, E4, G4, Bb4 (mantiene inversiones al enlazar)
let previousSeventhMidi = null;
let previousSeventhName = '';

function getSeventhPcs(rootPc, type) {
    const def = SEVENTH_TYPES[type] || SEVENTH_TYPES.dom7;
    return def.intervals.map(iv => normalizePitch(rootPc + iv)).sort((a, b) => a - b);
}

function getSeventhName(rootPc, type) {
    const rootName = canonicalSpelling[enharmonicPreference][normalizePitch(rootPc)];
    const def = SEVENTH_TYPES[type] || SEVENTH_TYPES.dom7;
    return `${rootName}${def.label}`;
}

function getRootPositionSeventhMidi(rootPc, type) {
    const def = SEVENTH_TYPES[type] || SEVENTH_TYPES.dom7;
    // Centrar en octava cómoda del pentagrama (C4–B4)
    const base = (normalizePitch(rootPc) >= 9) ? 57 + (normalizePitch(rootPc) - 9) : 60 + normalizePitch(rootPc);
    return def.intervals.map(iv => base + iv);
}

// Conducción de voces estrictamente parsimoniosa (mantiene notas comunes en su misma altura MIDI aunque el acorde quede invertido)
function getSmartSeventhVoicing(fromMidi, targetPcs) {
    if (!Array.isArray(fromMidi) || fromMidi.length !== 4) {
        return getRootPositionSeventhMidi(currentSeventh.rootPc, currentSeventh.type);
    }

    const newVoicing = new Array(4).fill(null);
    const availablePcs = [...targetPcs];

    // 1. Mantener todas las notas comunes en exactamente la misma altura MIDI
    for (let i = 0; i < 4; i++) {
        const pc = normalizePitch(fromMidi[i]);
        const idx = availablePcs.indexOf(pc);
        if (idx > -1) {
            newVoicing[i] = fromMidi[i];
            availablePcs.splice(idx, 1);
        }
    }

    // 2. Mover cada voz restante a la altura MIDI más cercana (mínima distancia en semitonos)
    for (let i = 0; i < 4; i++) {
        if (newVoicing[i] === null) {
            const startNote = fromMidi[i];
            let bestMidi = startNote;
            let minDist = Infinity;
            let chosenIdx = 0;

            for (let j = 0; j < availablePcs.length; j++) {
                const targetPc = availablePcs[j];
                const octBase = Math.floor(startNote / 12) * 12;
                const candidates = [octBase + targetPc, octBase + targetPc + 12, octBase + targetPc - 12];
                for (const cand of candidates) {
                    const dist = Math.abs(cand - startNote);
                    if (dist < minDist) {
                        minDist = dist;
                        bestMidi = cand;
                        chosenIdx = j;
                    }
                }
            }

            newVoicing[i] = bestMidi;
            availablePcs.splice(chosenIdx, 1);
        }
    }

    return newVoicing;
}

function resetSeventhRootVoicing() {
    previousSeventhMidi = null;
    previousSeventhName = '';
    currentSeventhMidi = getRootPositionSeventhMidi(currentSeventh.rootPc, currentSeventh.type);
}

function syncSeventhToMainDisplay(moveLabel = '') {
    const currName = getSeventhName(currentSeventh.rootPc, currentSeventh.type);
    const noteNames = [...currentSeventhMidi]
        .sort((a, b) => a - b)
        .map(m => getNoteNameFromMidi(m));

    const nm = getElement('currentChordName');
    if (nm) nm.textContent = currName;

    const cn = getElement('currentChordNotes');
    if (cn) cn.textContent = noteNames.join(' - ');

    highlightKeys(currentSeventhMidi);

    // Mostrar la conducción en el pentagrama SMuFL exactamente igual que en el Ciclo Hexatónico
    if (typeof renderLiveStaff === 'function') {
        renderLiveStaff(
            'liveStaffContainer',
            currentSeventhMidi,
            previousSeventhMidi,
            currName,
            previousSeventhName
        );
    }

    // Mostrar conducción voz por voz en el panel de explicación
    if (previousSeventhMidi && typeof displayOperationExplanation === 'function') {
        const fakeFrom = { name: previousSeventhName };
        const fakeTo = { name: currName };
        displayOperationExplanation(
            moveLabel ? `Tétrada (${moveLabel})` : 'Enlace 7ª',
            fakeFrom,
            fakeTo,
            previousSeventhMidi,
            currentSeventhMidi
        );
    }
}

function playCurrentSeventh(playTransition = false) {
    startAudioContext();
    if (!isMuted) {
        if (playTransition && previousSeventhMidi) {
            playProgression(previousSeventhMidi, currentSeventhMidi);
        } else {
            const notes = currentSeventhMidi.map(m => Tone.Frequency(m, "midi").toNote());
            synth.triggerAttackRelease(notes, "1n");
            highlightKeys(currentSeventhMidi);
        }
    }
}

// Encuentra vecinos parsimoniosos reales (3 notas comunes + 1 voz moviéndose exactamente 1 semitono)
function findParsimoniousSeventhNeighbors(rootPc, type) {
    const basePcs = getSeventhPcs(rootPc, type);
    const baseKey = basePcs.join(',');
    const neighbors = [];
    const seen = new Set([baseKey]);

    const types = Object.keys(SEVENTH_TYPES);
    for (let r = 0; r < 12; r++) {
        for (const t of types) {
            const pcs = getSeventhPcs(r, t);
            const key = pcs.join(',');
            if (seen.has(key)) continue;

            const diffFrom = basePcs.filter(p => !pcs.includes(p));
            const diffTo = pcs.filter(p => !basePcs.includes(p));

            if (diffFrom.length === 1 && diffTo.length === 1) {
                const upDist = normalizePitch(diffTo[0] - diffFrom[0]);
                const downDist = normalizePitch(diffFrom[0] - diffTo[0]);
                if (upDist === 1 || downDist === 1) {
                    seen.add(key);
                    const spell = canonicalSpelling[enharmonicPreference];
                    const dir = upDist === 1 ? '+1st' : '−1st';
                    neighbors.push({
                        rootPc: r,
                        type: t,
                        pcs,
                        name: getSeventhName(r, t),
                        move: `${spell[diffFrom[0]]}→${spell[diffTo[0]]} (${dir})`
                    });
                }
            }
        }
    }
    return neighbors;
}

function renderSeventhsExplorer() {
    const nameEl = getElement('seventhCurrentName');
    const notesEl = getElement('seventhCurrentNotes');
    const gridEl = getElement('seventhNeighborsGrid');
    if (!nameEl || !gridEl) return;

    const currName = getSeventhName(currentSeventh.rootPc, currentSeventh.type);
    nameEl.textContent = currName;

    // Mostrar las notas reales del voicing actual (incluyendo su inversión)
    const voicingLabels = [...currentSeventhMidi]
        .sort((a, b) => a - b)
        .map(m => getNoteNameFromMidi(m));
    if (notesEl) notesEl.textContent = voicingLabels.join(' – ');

    const neighbors = findParsimoniousSeventhNeighbors(currentSeventh.rootPc, currentSeventh.type);
    gridEl.innerHTML = '';

    neighbors.forEach(nb => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'p-2 rounded-xl bg-bgPanel border border-borderBase hover:border-primary text-left transition-all active:scale-95 flex flex-col';
        btn.innerHTML = `<span class="text-xs font-extrabold text-primary">${nb.name}</span><span class="text-[10px] text-textMuted">${nb.move}</span>`;
        btn.onclick = () => {
            const prevMidi = [...currentSeventhMidi];
            const prevName = getSeventhName(currentSeventh.rootPc, currentSeventh.type);
            const nextMidi = getSmartSeventhVoicing(prevMidi, nb.pcs);

            previousSeventhMidi = prevMidi;
            previousSeventhName = prevName;
            currentSeventh = { rootPc: nb.rootPc, type: nb.type };
            currentSeventhMidi = nextMidi;

            const rSel = getElement('seventhRootSelect');
            const tSel = getElement('seventhTypeSelect');
            if (rSel) rSel.value = String(nb.rootPc);
            if (tSel) tSel.value = nb.type;

            renderSeventhsExplorer();
            syncSeventhToMainDisplay(nb.move);
            playCurrentSeventh(true);
        };
        gridEl.appendChild(btn);
    });
}
