// --- GRABADOR DE PARTITURAS CON FUENTE MUSICAL SMuFL (BRAVURA, 100% OFFLINE) ---

const SMUFL = {
    gClef: '\uE050',
    fClef: '\uE062',
    noteWhole: '\uE0A2',
    noteHalf: '\uE0A3',
    noteBlack: '\uE0A4',
    sharp: '\uE262',
    flat: '\uE260',
    natural: '\uE261'
};

const DIATONIC_MAP = {
    sharp: [
        { step: 0, acc: '' },          // C
        { step: 0, acc: SMUFL.sharp }, // C#
        { step: 1, acc: '' },          // D
        { step: 1, acc: SMUFL.sharp }, // D#
        { step: 2, acc: '' },          // E
        { step: 3, acc: '' },          // F
        { step: 3, acc: SMUFL.sharp }, // F#
        { step: 4, acc: '' },          // G
        { step: 4, acc: SMUFL.sharp }, // G#
        { step: 5, acc: '' },          // A
        { step: 5, acc: SMUFL.sharp }, // A#
        { step: 6, acc: '' }           // B
    ],
    flat: [
        { step: 0, acc: '' },         // C
        { step: 1, acc: SMUFL.flat }, // Db
        { step: 1, acc: '' },         // D
        { step: 2, acc: SMUFL.flat }, // Eb
        { step: 2, acc: '' },         // E
        { step: 3, acc: '' },         // F
        { step: 4, acc: SMUFL.flat }, // Gb
        { step: 4, acc: '' },         // G
        { step: 5, acc: SMUFL.flat }, // Ab
        { step: 5, acc: '' },         // A
        { step: 6, acc: SMUFL.flat }, // Bb
        { step: 6, acc: '' }          // B
    ]
};

function midiToStaffInfo(midi, forcedPref = null) {
    const pc = normalizePitch(midi);
    const octave = Math.floor(midi / 12) - 1;
    const pref = forcedPref || (enharmonicPreference === 'flat' ? 'flat' : 'sharp');
    const info = DIATONIC_MAP[pref][pc];
    const diatonicIndex = octave * 7 + info.step;
    return { midi, diatonicIndex, acc: info.acc };
}

function getTriadSpellingPref(triad) {
    if (!triad) return enharmonicPreference === 'flat' ? 'flat' : 'sharp';
    if (triad.root.includes('♭') || ['F', 'B♭', 'E♭', 'A♭', 'D♭', 'G♭'].includes(triad.root)) return 'flat';
    if (triad.root.includes('♯')) return 'sharp';
    if (triad.type === 'minor' && ['D', 'G', 'C', 'F'].includes(triad.root)) return 'flat';
    return 'sharp';
}

function drawLedgerLines(svg, svgNS, x, diatonicIndex, minLineIdx, maxLineIdx, getY, cssClass) {
    if (diatonicIndex <= minLineIdx - 2) {
        for (let step = minLineIdx - 2; step >= diatonicIndex; step -= 2) {
            const ly = getY(step);
            const ledger = document.createElementNS(svgNS, "line");
            ledger.setAttribute("x1", x - 11);
            ledger.setAttribute("x2", x + 11);
            ledger.setAttribute("y1", ly);
            ledger.setAttribute("y2", ly);
            ledger.setAttribute("class", cssClass);
            svg.appendChild(ledger);
        }
    } else if (diatonicIndex >= maxLineIdx + 2) {
        for (let step = maxLineIdx + 2; step <= diatonicIndex; step += 2) {
            const ly = getY(step);
            const ledger = document.createElementNS(svgNS, "line");
            ledger.setAttribute("x1", x - 11);
            ledger.setAttribute("x2", x + 11);
            ledger.setAttribute("y1", ly);
            ledger.setAttribute("y2", ly);
            ledger.setAttribute("class", cssClass);
            svg.appendChild(ledger);
        }
    }
}

// --- 1. PENTAGRAMA EN VIVO (PANEL DE ACORDE PRINCIPAL, CLAVE DE SOL SMuFL) ---
function renderLiveStaff(containerId, toMidi, fromMidi = null, toLabel = '', fromLabel = '') {
    const container = getElement(containerId);
    if (!container || !toMidi || toMidi.length === 0) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const width = 330;
    const height = 110;
    const lineSpacing = 10;
    const bottomLineY = 74; // E4 (diatonicIndex = 30)
    const stepY = lineSpacing / 2;
    const getY = (dIdx) => bottomLineY - (dIdx - 30) * stepY;

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("class", "cursor-pointer select-none");

    // 5 líneas del pentagrama
    for (let i = 0; i < 5; i++) {
        const y = bottomLineY - i * lineSpacing;
        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", 10);
        line.setAttribute("x2", width - 10);
        line.setAttribute("y1", y);
        line.setAttribute("y2", y);
        line.setAttribute("class", "staff-line");
        svg.appendChild(line);
    }

    // Clave de Sol SMuFL (Bravura) sobre la 2.ª línea (G4)
    const clef = document.createElementNS(svgNS, "text");
    clef.setAttribute("x", 18);
    clef.setAttribute("y", bottomLineY - lineSpacing);
    clef.setAttribute("class", "smufl-glyph staff-clef");
    clef.textContent = SMUFL.gClef;
    svg.appendChild(clef);

    const hasPrev = Array.isArray(fromMidi) && fromMidi.length === toMidi.length;
    const xPrev = 122;
    const xCurr = hasPrev ? 244 : 182;

    function drawChord(midiArr, cx, isPrimary, label) {
        const notes = midiArr.map(m => midiToStaffInfo(m));
        const sorted = [...notes].sort((a, b) => a.diatonicIndex - b.diatonicIndex);

        const offsets = new Map();
        for (let i = 0; i < sorted.length; i++) {
            const curr = sorted[i];
            const prev = sorted[i - 1];
            const needsShift = prev && (curr.diatonicIndex - prev.diatonicIndex === 1) && !offsets.get(prev.midi);
            offsets.set(curr.midi, needsShift ? 13 : 0);
        }

        const coords = [];
        let accCol = 0;

        notes.forEach((n) => {
            const y = getY(n.diatonicIndex);
            const nx = cx + (offsets.get(n.midi) || 0);
            coords.push({ x: nx, y, midi: n.midi });

            drawLedgerLines(svg, svgNS, nx, n.diatonicIndex, 30, 38, getY, "staff-ledger");

            if (n.acc) {
                const accText = document.createElementNS(svgNS, "text");
                accText.setAttribute("x", cx - 15 - (accCol % 2) * 10);
                accText.setAttribute("y", y);
                accText.setAttribute("class", isPrimary ? "smufl-glyph staff-acc-active" : "smufl-glyph staff-acc");
                accText.textContent = n.acc;
                svg.appendChild(accText);
                accCol++;
            }

            const head = document.createElementNS(svgNS, "text");
            head.setAttribute("x", nx - 6.5);
            head.setAttribute("y", y);
            head.setAttribute("class", isPrimary ? "smufl-glyph staff-note-active" : "smufl-glyph staff-note-prev");
            head.textContent = SMUFL.noteWhole;
            svg.appendChild(head);
        });

        if (label) {
            const lbl = document.createElementNS(svgNS, "text");
            lbl.setAttribute("x", cx);
            lbl.setAttribute("y", height - 6);
            lbl.setAttribute("text-anchor", "middle");
            lbl.setAttribute("class", isPrimary ? "staff-label-active" : "staff-label");
            lbl.textContent = label.replace(" Mayor", "").replace(" menor", "m");
            svg.appendChild(lbl);
        }

        return coords;
    }

    const prevCoords = hasPrev ? drawChord(fromMidi, xPrev, false, fromLabel) : null;
    const currCoords = drawChord(toMidi, xCurr, true, toLabel);

    if (hasPrev && prevCoords) {
        const voiceColors = ['#ef4444', '#22c55e', '#3b82f6', '#a855f7'];
        for (let i = 0; i < prevCoords.length; i++) {
            const p = prevCoords[i];
            const c = currCoords[i];
            const isCommon = (p.midi % 12) === (c.midi % 12);

            const vl = document.createElementNS(svgNS, "line");
            vl.setAttribute("x1", p.x + 12);
            vl.setAttribute("y1", p.y);
            vl.setAttribute("x2", c.x - 22);
            vl.setAttribute("y2", c.y);
            vl.setAttribute("stroke", isCommon ? '#22c55e' : voiceColors[i % voiceColors.length]);
            vl.setAttribute("stroke-width", isCommon ? "1.4" : "1.8");
            vl.setAttribute("stroke-opacity", "0.75");
            if (isCommon) vl.setAttribute("stroke-dasharray", "3,3");
            svg.appendChild(vl);
        }
    }

    svg.addEventListener("click", () => {
        if (hasPrev) playProgression(fromMidi, toMidi);
        else playVoicing(toMidi);
    });

    container.innerHTML = "";
    container.appendChild(svg);
}

// --- 2. PARTITURA EDITORIAL COMPLETA (GRAND STAFF SMuFL) PARA ANÁLISIS GUIADO ---
function renderAnalysisFullScore(containerId, analysis, activeStepIdx = 0) {
    const container = getElement(containerId);
    if (!container || !analysis || !analysis.steps || analysis.steps.length === 0) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const steps = analysis.steps;

    // Precomputar voicings parsimoniosos y bajos para cada paso
    const computed = [];
    let prevMidi = null;
    steps.forEach((step, i) => {
        const tr = getTriadByName(step.chord);
        if (!tr) return;
        const pref = getTriadSpellingPref(tr);
        let trebleMidi;
        if (!prevMidi) {
            trebleMidi = tr.getNotes().map(n => Tone.Frequency(n.replace('♯', '#').replace('♭', 'b') + "4").toMidi());
        } else {
            trebleMidi = getSmartVoicing(prevMidi, tr);
        }
        prevMidi = trebleMidi;

        // Nota del bajo en Clave de Fa (octava 2–3, MIDI 43..55)
        const rootPc = noteToPitchClass[tr.root];
        const bassMidi = (rootPc >= 7) ? 36 + rootPc : 48 + rootPc;

        computed.push({ step, triad: tr, pref, trebleMidi, bassMidi, idx: i });
    });

    if (computed.length === 0) return;

    const staffSpace = 10;
    const stepY = staffSpace / 2;
    const leftMargin = 72;
    const measureW = 122;
    const rightMargin = 24;
    const totalW = leftMargin + computed.length * measureW + rightMargin;
    const totalH = 228;

    const trebleTopY = 58;
    const trebleBottomY = trebleTopY + 4 * staffSpace; // 98 (E4 = diatonicIndex 30)
    const bassTopY = trebleBottomY + 44;               // 142 (A3 = diatonicIndex 26)
    const bassBottomY = bassTopY + 4 * staffSpace;     // 182 (G2 = diatonicIndex 18)

    const getTrebleY = (dIdx) => trebleBottomY - (dIdx - 30) * stepY;
    const getBassY = (dIdx) => bassBottomY - (dIdx - 18) * stepY;

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("viewBox", `0 0 ${totalW} ${totalH}`);
    svg.setAttribute("class", "score-sheet-svg select-none");

    // Fondo editorial de partitura
    const paper = document.createElementNS(svgNS, "rect");
    paper.setAttribute("x", 0);
    paper.setAttribute("y", 0);
    paper.setAttribute("width", totalW);
    paper.setAttribute("height", totalH);
    paper.setAttribute("rx", 8);
    paper.setAttribute("class", "score-paper");
    svg.appendChild(paper);

    // Resaltado interactivo por compás (detrás de las líneas)
    computed.forEach((item, i) => {
        const mx = leftMargin + i * measureW;
        const isActive = i === activeStepIdx;
        const bg = document.createElementNS(svgNS, "rect");
        bg.setAttribute("x", mx);
        bg.setAttribute("y", 16);
        bg.setAttribute("width", measureW);
        bg.setAttribute("height", totalH - 28);
        bg.setAttribute("rx", 6);
        bg.setAttribute("class", isActive ? "score-measure-bg active" : "score-measure-bg");
        bg.addEventListener("click", () => {
            if (typeof loadAnalysisStep === 'function') loadAnalysisStep(i);
        });
        svg.appendChild(bg);
    });

    // Llave curva de sistema (Grand Staff Brace) y línea vertical izquierda
    const bracePath = document.createElementNS(svgNS, "path");
    const midY = (trebleTopY + bassBottomY) / 2;
    bracePath.setAttribute(
        "d",
        `M 24 ${trebleTopY} C 12 ${trebleTopY + 18}, 22 ${midY - 12}, 10 ${midY} C 22 ${midY + 12}, 12 ${bassBottomY - 18}, 24 ${bassBottomY}`
    );
    bracePath.setAttribute("class", "score-brace");
    svg.appendChild(bracePath);

    const leftBar = document.createElementNS(svgNS, "line");
    leftBar.setAttribute("x1", 26);
    leftBar.setAttribute("x2", 26);
    leftBar.setAttribute("y1", trebleTopY);
    leftBar.setAttribute("y2", bassBottomY);
    leftBar.setAttribute("class", "score-barline");
    svg.appendChild(leftBar);

    // Líneas de Clave de Sol y Clave de Fa
    const staffEndX = totalW - rightMargin;
    for (let i = 0; i < 5; i++) {
        const ty = trebleTopY + i * staffSpace;
        const l1 = document.createElementNS(svgNS, "line");
        l1.setAttribute("x1", 26);
        l1.setAttribute("x2", staffEndX);
        l1.setAttribute("y1", ty);
        l1.setAttribute("y2", ty);
        l1.setAttribute("class", "score-staff-line");
        svg.appendChild(l1);

        const by = bassTopY + i * staffSpace;
        const l2 = document.createElementNS(svgNS, "line");
        l2.setAttribute("x1", 26);
        l2.setAttribute("x2", staffEndX);
        l2.setAttribute("y1", by);
        l2.setAttribute("y2", by);
        l2.setAttribute("class", "score-staff-line");
        svg.appendChild(l2);
    }

    // Claves SMuFL (Bravura)
    const gClef = document.createElementNS(svgNS, "text");
    gClef.setAttribute("x", 33);
    gClef.setAttribute("y", trebleBottomY - staffSpace); // línea G4
    gClef.setAttribute("class", "smufl-glyph score-ink");
    gClef.textContent = SMUFL.gClef;
    svg.appendChild(gClef);

    const fClef = document.createElementNS(svgNS, "text");
    fClef.setAttribute("x", 34);
    fClef.setAttribute("y", bassBottomY - 3 * staffSpace); // línea F3
    fClef.setAttribute("class", "smufl-glyph score-ink");
    fClef.textContent = SMUFL.fClef;
    svg.appendChild(fClef);

    // Dibujar compases, notas SMuFL, arcos de transformación y etiquetas
    let prevTrebleCoords = null;

    computed.forEach((item, i) => {
        const mx = leftMargin + i * measureW;
        const cx = mx + measureW / 2;
        const isActive = i === activeStepIdx;

        // Barras divisorias de compás
        if (i > 0) {
            const bar = document.createElementNS(svgNS, "line");
            bar.setAttribute("x1", mx);
            bar.setAttribute("x2", mx);
            bar.setAttribute("y1", trebleTopY);
            bar.setAttribute("y2", bassBottomY);
            bar.setAttribute("class", "score-barline");
            svg.appendChild(bar);
        }

        // Doble barra final
        if (i === computed.length - 1) {
            const thinBar = document.createElementNS(svgNS, "line");
            thinBar.setAttribute("x1", staffEndX - 5);
            thinBar.setAttribute("x2", staffEndX - 5);
            thinBar.setAttribute("y1", trebleTopY);
            thinBar.setAttribute("y2", bassBottomY);
            thinBar.setAttribute("class", "score-barline");
            svg.appendChild(thinBar);

            const thickBar = document.createElementNS(svgNS, "line");
            thickBar.setAttribute("x1", staffEndX);
            thickBar.setAttribute("x2", staffEndX);
            thickBar.setAttribute("y1", trebleTopY);
            thickBar.setAttribute("y2", bassBottomY);
            thickBar.setAttribute("class", "score-barline-final");
            svg.appendChild(thickBar);
        }

        // Arco y etiqueta de operación Neo-Riemanniana (estilo Cohn)
        if (i > 0 && item.step.op) {
            const prevCx = leftMargin + (i - 1) * measureW + measureW / 2;
            const arc = document.createElementNS(svgNS, "path");
            arc.setAttribute("d", `M ${prevCx + 6} 34 Q ${mx} 14, ${cx - 6} 34`);
            arc.setAttribute("class", isActive ? "score-op-arc active" : "score-op-arc");
            svg.appendChild(arc);

            const pill = document.createElementNS(svgNS, "rect");
            pill.setAttribute("x", mx - 15);
            pill.setAttribute("y", 14);
            pill.setAttribute("width", 30);
            pill.setAttribute("height", 16);
            pill.setAttribute("rx", 8);
            pill.setAttribute("class", isActive ? "score-op-pill active" : "score-op-pill");
            svg.appendChild(pill);

            const opTxt = document.createElementNS(svgNS, "text");
            opTxt.setAttribute("x", mx);
            opTxt.setAttribute("y", 25);
            opTxt.setAttribute("text-anchor", "middle");
            opTxt.setAttribute("class", isActive ? "score-op-text active" : "score-op-text");
            opTxt.textContent = item.step.op;
            svg.appendChild(opTxt);
        }

        // Acorde en Clave de Sol (3 voces parsimoniosas)
        const trebleNotes = item.trebleMidi.map(m => midiToStaffInfo(m, item.pref));
        const sortedT = [...trebleNotes].sort((a, b) => a.diatonicIndex - b.diatonicIndex);
        const offsets = new Map();
        for (let k = 0; k < sortedT.length; k++) {
            const curr = sortedT[k];
            const prev = sortedT[k - 1];
            const shift = prev && (curr.diatonicIndex - prev.diatonicIndex === 1) && !offsets.get(prev.midi);
            offsets.set(curr.midi, shift ? 13 : 0);
        }

        const currTrebleCoords = [];
        let accCount = 0;

        trebleNotes.forEach((n) => {
            const y = getTrebleY(n.diatonicIndex);
            const nx = cx + (offsets.get(n.midi) || 0);
            currTrebleCoords.push({ x: nx, y, midi: n.midi });

            drawLedgerLines(svg, svgNS, nx, n.diatonicIndex, 30, 38, getTrebleY, "score-ledger");

            if (n.acc) {
                const acc = document.createElementNS(svgNS, "text");
                acc.setAttribute("x", cx - 16 - (accCount % 2) * 10);
                acc.setAttribute("y", y);
                acc.setAttribute("class", isActive ? "smufl-glyph score-note-active" : "smufl-glyph score-ink");
                acc.textContent = n.acc;
                svg.appendChild(acc);
                accCount++;
            }

            const nh = document.createElementNS(svgNS, "text");
            nh.setAttribute("x", nx - 6.5);
            nh.setAttribute("y", y);
            nh.setAttribute("class", isActive ? "smufl-glyph score-note-active" : "smufl-glyph score-ink");
            nh.textContent = SMUFL.noteWhole;
            svg.appendChild(nh);
        });

        // Líneas sutiles de conducción de voces entre compases
        if (prevTrebleCoords && prevTrebleCoords.length === currTrebleCoords.length) {
            for (let v = 0; v < currTrebleCoords.length; v++) {
                const p = prevTrebleCoords[v];
                const c = currTrebleCoords[v];
                const isCommon = (p.midi % 12) === (c.midi % 12);
                const vl = document.createElementNS(svgNS, "line");
                vl.setAttribute("x1", p.x + 12);
                vl.setAttribute("y1", p.y);
                vl.setAttribute("x2", c.x - 18);
                vl.setAttribute("y2", c.y);
                vl.setAttribute("stroke", isCommon ? "#16a34a" : "#94a3b8");
                vl.setAttribute("stroke-width", isCommon ? "1.3" : "0.9");
                vl.setAttribute("stroke-opacity", isActive ? "0.85" : "0.35");
                if (isCommon) vl.setAttribute("stroke-dasharray", "3,3");
                svg.appendChild(vl);
            }
        }
        prevTrebleCoords = currTrebleCoords;

        // Fundamental en Clave de Fa
        const bassInfo = midiToStaffInfo(item.bassMidi, item.pref);
        const by = getBassY(bassInfo.diatonicIndex);
        drawLedgerLines(svg, svgNS, cx, bassInfo.diatonicIndex, 18, 26, getBassY, "score-ledger");

        if (bassInfo.acc) {
            const bAcc = document.createElementNS(svgNS, "text");
            bAcc.setAttribute("x", cx - 16);
            bAcc.setAttribute("y", by);
            bAcc.setAttribute("class", isActive ? "smufl-glyph score-note-active" : "smufl-glyph score-ink");
            bAcc.textContent = bassInfo.acc;
            svg.appendChild(bAcc);
        }

        const bNote = document.createElementNS(svgNS, "text");
        bNote.setAttribute("x", cx - 6.5);
        bNote.setAttribute("y", by);
        bNote.setAttribute("class", isActive ? "smufl-glyph score-note-active" : "smufl-glyph score-ink");
        bNote.textContent = SMUFL.noteWhole;
        svg.appendChild(bNote);

        // Cifrado del acorde debajo del sistema
        const chordLbl = document.createElementNS(svgNS, "text");
        chordLbl.setAttribute("x", cx);
        chordLbl.setAttribute("y", bassBottomY + 28);
        chordLbl.setAttribute("text-anchor", "middle");
        chordLbl.setAttribute("class", isActive ? "score-chord-label active" : "score-chord-label");
        chordLbl.textContent = item.triad.name.replace(" Mayor", "").replace(" menor", "m");
        svg.appendChild(chordLbl);
    });

    container.innerHTML = "";
    container.appendChild(svg);
}
