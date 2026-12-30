// --- VISUALIZACIONES SVG INTERACTIVAS (PIANO, CÍRCULO HEXATÓNICO / WEITZMANN, TONNETZ CON RASTRO) ---

let showTonnetzTrail = true;
let focusTonnetzPathOnly = false;
let previewRouteTriads = null; // Array de Triad para previsualizar la ruta más corta en el Tonnetz

function computeTonnetzTriangleChain(triadSequence) {
    const chain = [];
    let prevTri = null;
    (triadSequence || []).forEach(tr => {
        if (!tr) return;
        const found = findNearestTonnetzTriangle(tr, prevTri);
        if (found) {
            chain.push({ triad: tr, tri: found });
            prevTri = found;
        }
    });
    return chain;
}

function findNearestTonnetzTriangle(triad, refPoint) {
    if (!triad) return null;
    const key = triad.pitchClasses.join(",");
    const matches = tonnetzTrianglesData.filter(t => t.type === triad.type && t.pcs.join(",") === key);
    if (matches.length === 0) return null;

    const targetX = refPoint ? refPoint.cx : 320;
    const targetY = refPoint ? refPoint.cy : 185;

    let best = matches[0];
    let minDist = Infinity;
    matches.forEach(m => {
        const d = Math.hypot(m.cx - targetX, m.cy - targetY);
        if (d < minDist) {
            minDist = d;
            best = m;
        }
    });
    return best;
}

function renderTonnetzTrail(svg, triadSequence, isPreview = false, opLabels = null) {
    if (!svg || !triadSequence || triadSequence.length < 2) return;
    const svgNS = "http://www.w3.org/2000/svg";

    // Definir flecha en <defs>
    let defs = svg.querySelector("defs");
    if (!defs) {
        defs = document.createElementNS(svgNS, "defs");
        svg.insertBefore(defs, svg.firstChild);
    }

    const markerId = isPreview ? "routeArrowPreview" : "trailArrow";
    if (!defs.querySelector(`#${markerId}`)) {
        const marker = document.createElementNS(svgNS, "marker");
        marker.setAttribute("id", markerId);
        marker.setAttribute("markerWidth", "7");
        marker.setAttribute("markerHeight", "7");
        marker.setAttribute("refX", "5.5");
        marker.setAttribute("refY", "3.5");
        marker.setAttribute("orient", "auto");
        const arrow = document.createElementNS(svgNS, "polygon");
        arrow.setAttribute("points", "0 0, 7 3.5, 0 7");
        arrow.setAttribute("fill", isPreview ? "#22d3ee" : "#f59e0b");
        marker.appendChild(arrow);
        defs.appendChild(marker);
    }

    const pathTriangles = computeTonnetzTriangleChain(triadSequence);
    if (pathTriangles.length < 2) return;

    // Iluminar los triángulos visitados del rastro
    pathTriangles.forEach((item, idx) => {
        const key = item.tri.pcs.join(",");
        const poly = svg.querySelector(`.tonnetz-triangle[data-pcs="${key}"][data-type="${item.tri.type}"][data-cx="${Math.round(item.tri.cx)}"][data-cy="${Math.round(item.tri.cy)}"]`);
        if (poly) {
            poly.classList.add(isPreview ? "tri-route-preview" : "tri-trail");
            if (!isPreview) {
                const opacity = 0.28 + (idx / Math.max(1, pathTriangles.length - 1)) * 0.52;
                poly.style.fillOpacity = opacity.toFixed(2);
            }
        }
    });

    // Capa del trazado de líneas, etiquetas de operación y nodos numerados
    const trailGroup = document.createElementNS(svgNS, "g");
    trailGroup.setAttribute("class", isPreview ? "tonnetz-route-layer" : "tonnetz-trail-layer");

    for (let i = 0; i < pathTriangles.length - 1; i++) {
        const a = pathTriangles[i].tri;
        const b = pathTriangles[i + 1].tri;
        const x1 = a.cx + 40, y1 = a.cy + 40;
        const x2 = b.cx + 40, y2 = b.cy + 40;

        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy) || 1;
        const trimStart = Math.min(8, dist * 0.2);
        const trimEnd = Math.min(11, dist * 0.25);

        const seg = document.createElementNS(svgNS, "line");
        seg.setAttribute("x1", x1 + (dx / dist) * trimStart);
        seg.setAttribute("y1", y1 + (dy / dist) * trimStart);
        seg.setAttribute("x2", x2 - (dx / dist) * trimEnd);
        seg.setAttribute("y2", y2 - (dy / dist) * trimEnd);
        seg.setAttribute("class", isPreview ? "tonnetz-route-line" : "tonnetz-trail-line");
        seg.setAttribute("marker-end", `url(#${markerId})`);
        trailGroup.appendChild(seg);

        // Etiqueta de operación (L, P, R, N, S, H) en el punto medio del segmento
        const opText = (opLabels && opLabels[i]) ? opLabels[i] : null;
        if (opText && dist > 26) {
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2 - 7;
            const bg = document.createElementNS(svgNS, "rect");
            bg.setAttribute("x", mx - 10);
            bg.setAttribute("y", my - 6.5);
            bg.setAttribute("width", 20);
            bg.setAttribute("height", 13);
            bg.setAttribute("rx", 6);
            bg.setAttribute("class", "tonnetz-op-badge-bg");
            trailGroup.appendChild(bg);

            const lbl = document.createElementNS(svgNS, "text");
            lbl.setAttribute("x", mx);
            lbl.setAttribute("y", my + 2.8);
            lbl.setAttribute("text-anchor", "middle");
            lbl.setAttribute("class", "tonnetz-op-badge-text");
            lbl.textContent = opText;
            trailGroup.appendChild(lbl);
        }
    }

    // Puntos numerados del recorrido
    pathTriangles.forEach((item, idx) => {
        const cx = item.tri.cx + 40;
        const cy = item.tri.cy + 40;

        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("cx", cx);
        dot.setAttribute("cy", cy);
        dot.setAttribute("r", idx === pathTriangles.length - 1 ? 8 : 6.5);
        dot.setAttribute("class", isPreview ? "tonnetz-route-dot" : "tonnetz-trail-dot");
        trailGroup.appendChild(dot);

        const num = document.createElementNS(svgNS, "text");
        num.setAttribute("x", cx);
        num.setAttribute("y", cy + 3);
        num.setAttribute("text-anchor", "middle");
        num.setAttribute("class", "tonnetz-trail-num");
        num.textContent = idx + 1;
        trailGroup.appendChild(num);
    });

    svg.appendChild(trailGroup);
}

function renderKeyboard() {
    const container = getElement("pianoContainer");
    if (!container) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("viewBox", "0 0 352 80");

    const whiteKeyWidth = 16;
    const blackKeyWidth = 10;
    const blackKeyHeight = 50;
    const whiteKeyHeight = 80;
    const startMidi = 48; // C3

    let x = 0;
    const whiteKeys = [];
    const blackKeys = [];

    for (let m = startMidi; m <= 84; m++) {
        const pc = m % 12;
        const isBlack = [1, 3, 6, 8, 10].includes(pc);
        const r = document.createElementNS(svgNS, "rect");
        r.dataset.midi = m;

        const title = document.createElementNS(svgNS, "title");
        title.textContent = getNoteNameFromMidi(m);
        r.appendChild(title);

        r.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            playSingleNote(m);
        });

        if (!isBlack) {
            r.setAttribute("x", x);
            r.setAttribute("y", 0);
            r.setAttribute("width", whiteKeyWidth);
            r.setAttribute("height", whiteKeyHeight);
            r.setAttribute("class", "piano-key white");
            whiteKeys.push(r);
            x += whiteKeyWidth;
        } else {
            r.setAttribute("x", x - (blackKeyWidth / 2));
            r.setAttribute("y", 0);
            r.setAttribute("width", blackKeyWidth);
            r.setAttribute("height", blackKeyHeight);
            r.setAttribute("class", "piano-key black");
            blackKeys.push(r);
        }
    }

    whiteKeys.forEach(k => svg.appendChild(k));
    blackKeys.forEach(k => svg.appendChild(k));
    container.innerHTML = "";
    container.appendChild(svg);
}

function highlightKeys(midiNotes) {
    document.querySelectorAll(".piano-key").forEach(k => k.classList.remove("active"));
    midiNotes.forEach(m => {
        const k = document.querySelector(`.piano-key[data-midi="${m}"]`);
        if (k) k.classList.add("active");
    });
}

function updateCircleVisualization(act, prev) {
    const svg = document.querySelector("#hexatonicCircle svg");
    if (!svg) return;
    svg.innerHTML = "";

    const cycle = (currentVisualizationMode === 'rn' ? weitzmannCycles : hexatonicCycles).find(c =>
        c.members.some(m => m.hasSamePitchClasses(act) && m.type === act.type)
    );

    const titleEl = document.getElementById("circleTitle");
    if (titleEl) {
        titleEl.textContent = currentVisualizationMode === 'rn' ? "Región de Weitzmann" : "Círculo Hexatónico";
    }

    if (!cycle) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const cx = 150, cy = 150, r = 120;
    const labelsGroup = document.createElementNS(svgNS, "g");

    let rotationIndex = 0;
    const targetRoot = visualRotationRoot || act;
    if (targetRoot) {
        const foundIdx = cycle.members.findIndex(m => m.hasSamePitchClasses(targetRoot) && m.type === targetRoot.type);
        if (foundIdx !== -1) rotationIndex = foundIdx;
    }

    const rotationOffset = -(rotationIndex * 60);

    // Línea de Polo Hexatónico
    if (act) {
        const poleLine = document.createElementNS(svgNS, "line");
        const actIdx = cycle.members.findIndex(m => m.hasSamePitchClasses(act) && m.type === act.type);
        if (actIdx !== -1) {
            const ang = (actIdx * 60 + rotationOffset - 90) * Math.PI / 180;
            const x1 = cx + (r - 35) * Math.cos(ang);
            const y1 = cy + (r - 35) * Math.sin(ang);
            const x2 = cx + (r - 35) * Math.cos(ang + Math.PI);
            const y2 = cy + (r - 35) * Math.sin(ang + Math.PI);

            poleLine.setAttribute("x1", x1);
            poleLine.setAttribute("y1", y1);
            poleLine.setAttribute("x2", x2);
            poleLine.setAttribute("y2", y2);
            poleLine.setAttribute("class", "pole-line");
            svg.appendChild(poleLine);
        }
    }

    cycle.members.forEach((m, i) => {
        const ang = (i * 60 + rotationOffset - 90) * Math.PI / 180;
        const x = cx + r * Math.cos(ang);
        const y = cy + r * Math.sin(ang);
        const isActive = (act && m.hasSamePitchClasses(act) && m.type === act.type);
        const prefTriad = getPreferredSpelling(m);

        const nextIdx = (i + 1) % 6;
        const nextAng = (nextIdx * 60 + rotationOffset - 90) * Math.PI / 180;
        const nextX = cx + r * Math.cos(nextAng);
        const nextY = cy + r * Math.sin(nextAng);

        const dx = nextX - x;
        const dy = nextY - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const offsetX = (dx / dist) * 35;
        const offsetY = (dy / dist) * 35;

        const path = document.createElementNS(svgNS, "line");
        path.setAttribute("x1", x + offsetX);
        path.setAttribute("y1", y + offsetY);
        path.setAttribute("x2", nextX - offsetX);
        path.setAttribute("y2", nextY - offsetY);
        path.setAttribute("class", "line-connection");
        svg.appendChild(path);

        // Nodo interactivo del acorde
        const g = document.createElementNS(svgNS, "g");
        g.setAttribute("class", "circle-node-group");
        g.addEventListener("click", () => {
            if (typeof jumpToTriad === 'function') jumpToTriad(prefTriad);
        });

        const title = document.createElementNS(svgNS, "title");
        title.textContent = `Ir a ${prefTriad.name}`;
        g.appendChild(title);

        const rect = document.createElementNS(svgNS, "rect");
        rect.setAttribute("x", x - 30);
        rect.setAttribute("y", y - 15);
        rect.setAttribute("width", 60);
        rect.setAttribute("height", 30);
        rect.setAttribute("rx", 6);
        rect.setAttribute("class", isActive ? "node-base node-active" : "node-base");

        const txt = document.createElementNS(svgNS, "text");
        txt.setAttribute("x", x);
        txt.setAttribute("y", y + 4);
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("class", isActive ? "node-text node-active-text" : "node-text");
        txt.textContent = prefTriad.name.replace(" Mayor", "").replace(" menor", "m");

        g.appendChild(rect);
        g.appendChild(txt);
        svg.appendChild(g);

        let opLabel = "";
        if (currentVisualizationMode === 'lp') opLabel = (i % 2 === 0) ? "L" : "P";
        else if (currentVisualizationMode === 'rn') opLabel = (i % 2 === 0) ? "R" : "N";

        if (opLabel) {
            const midX = (x + nextX) / 2;
            const midY = (y + nextY) / 2;

            const labelBg = document.createElementNS(svgNS, "circle");
            labelBg.setAttribute("cx", midX);
            labelBg.setAttribute("cy", midY);
            labelBg.setAttribute("r", 8);
            labelBg.setAttribute("class", "op-label-bg");

            const labelTxt = document.createElementNS(svgNS, "text");
            labelTxt.setAttribute("x", midX);
            labelTxt.setAttribute("y", midY + 1);
            labelTxt.setAttribute("class", "op-label-text");
            labelTxt.textContent = opLabel;

            labelsGroup.appendChild(labelBg);
            labelsGroup.appendChild(labelTxt);
        }
    });

    svg.appendChild(labelsGroup);
}

function drawFullTonnetz() {
    const div = getElement("tonnetzVisualization");
    if (!div) return;
    div.innerHTML = "";

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");

    // Determinar si estamos en modo "Solo Recorrido" (estilo diagrama de libro)
    let focusTriangles = null;
    let focusNodeKeys = null;
    let focusSeq = null;
    let focusOps = null;

    if (focusTonnetzPathOnly) {
        if (typeof isInAnalysisMode !== 'undefined' && isInAnalysisMode && typeof currentAnalysis !== 'undefined' && currentAnalysis) {
            focusSeq = currentAnalysis.steps.map(s => getTriadByName(s.chord)).filter(Boolean);
            focusOps = currentAnalysis.steps.slice(1).map(s => s.op || '');
        } else if (typeof history !== 'undefined' && history.length > 0) {
            focusSeq = [getTriadByName(history[0].from), ...history.map(h => getTriadByName(h.to))].filter(Boolean);
            focusOps = history.map(h => h.operation || '');
        } else if (typeof currentTriad !== 'undefined' && currentTriad) {
            focusSeq = [currentTriad];
            focusOps = [];
        }

        if (focusSeq && focusSeq.length > 0) {
            const chain = computeTonnetzTriangleChain(focusSeq);
            if (chain.length > 0) {
                focusTriangles = new Set(chain.map(c => `${c.tri.type}_${Math.round(c.tri.cx)}_${Math.round(c.tri.cy)}`));
                focusNodeKeys = new Set();
                chain.forEach(c => {
                    c.tri.points.forEach(p => focusNodeKeys.add(`${p.r}_${p.c}`));
                });
            }
        }
    }

    const visibleTriangles = focusTriangles
        ? tonnetzTrianglesData.filter(t => focusTriangles.has(`${t.type}_${Math.round(t.cx)}_${Math.round(t.cy)}`))
        : tonnetzTrianglesData;

    const visibleNodes = focusNodeKeys
        ? tonnetzNodesData.filter(n => focusNodeKeys.has(`${n.r}_${n.c}`))
        : tonnetzNodesData;

    // 1. Triángulos interactivos (Mayores y Menores)
    const trianglesGroup = document.createElementNS(svgNS, "g");
    visibleTriangles.forEach(tri => {
        const pts = tri.points.map(p => `${p.x + 40},${p.y + 40}`).join(" ");
        const poly = document.createElementNS(svgNS, "polygon");
        poly.setAttribute("points", pts);
        poly.setAttribute("class", `tonnetz-triangle ${tri.type}`);
        poly.dataset.pcs = tri.pcs.join(",");
        poly.dataset.type = tri.type;
        poly.dataset.cx = Math.round(tri.cx);
        poly.dataset.cy = Math.round(tri.cy);

        const targetTriad = getPreferredSpelling(findTriadByPitchClasses(tri.pcs, tri.type));
        const shortLabel = targetTriad
            ? targetTriad.name.replace(" Mayor", "").replace(" menor", "m")
            : "";

        const title = document.createElementNS(svgNS, "title");
        title.textContent = targetTriad ? `${targetTriad.name} (clic para seleccionar)` : "";
        poly.appendChild(title);

        poly.addEventListener("click", () => {
            if (targetTriad && typeof jumpToTriad === 'function') {
                jumpToTriad(targetTriad);
            }
        });

        trianglesGroup.appendChild(poly);

        if (shortLabel) {
            const lbl = document.createElementNS(svgNS, "text");
            lbl.setAttribute("x", tri.cx + 40);
            lbl.setAttribute("y", tri.cy + 40);
            lbl.setAttribute("class", "tonnetz-tri-label");
            lbl.textContent = shortLabel;
            trianglesGroup.appendChild(lbl);
        }
    });
    svg.appendChild(trianglesGroup);

    // 2. Líneas de la red (solo entre nodos visibles)
    for (let i = 0; i < visibleNodes.length; i++) {
        const n = visibleNodes[i];
        for (let j = i + 1; j < visibleNodes.length; j++) {
            const n2 = visibleNodes[j];
            const dx = Math.abs(n.x - n2.x);
            const dy = Math.abs(n.y - n2.y);
            const isHoriz = (Math.abs(dx - 70) < 1 && Math.abs(dy) < 1);
            const isVert = (Math.abs(dx - 35) < 1 && Math.abs(dy - 60) < 1);

            if (isHoriz || isVert) {
                const l = document.createElementNS(svgNS, "line");
                l.setAttribute("x1", n.x + 40);
                l.setAttribute("y1", n.y + 40);
                l.setAttribute("x2", n2.x + 40);
                l.setAttribute("y2", n2.y + 40);
                l.setAttribute("class", "line-connection");
                svg.appendChild(l);
            }
        }
    }

    // 3. Nodos de notas (clic destaca y suena)
    visibleNodes.forEach(n => {
        const g = document.createElementNS(svgNS, "g");
        g.setAttribute("transform", `translate(${n.x + 40},${n.y + 40})`);
        g.dataset.pc = n.pc;
        g.classList.add("tonnetz-node-group");

        const c = document.createElementNS(svgNS, "circle");
        c.setAttribute("r", 14);
        c.setAttribute("class", "tonnetz-node-circle node-base");

        const t = document.createElementNS(svgNS, "text");
        t.textContent = n.note;
        t.setAttribute("text-anchor", "middle");
        t.setAttribute("y", 4);
        t.setAttribute("class", "tonnetz-node-text node-text");

        g.appendChild(c);
        g.appendChild(t);
        svg.appendChild(g);

        g.onclick = () => {
            highlightTonnetzByNote(n.pc);
            playSingleNote(60 + n.pc);
        };
    });

    // Auto-zoom del viewBox cuando está en modo "Solo Recorrido"
    if (focusTriangles && visibleNodes.length > 0) {
        const xs = visibleNodes.map(n => n.x + 40);
        const ys = visibleNodes.map(n => n.y + 40);
        const pad = 55;
        const minX = Math.min(...xs) - pad;
        const minY = Math.min(...ys) - pad;
        const w = Math.max(220, (Math.max(...xs) - Math.min(...xs)) + pad * 2);
        const h = Math.max(180, (Math.max(...ys) - Math.min(...ys)) + pad * 2);
        svg.setAttribute("viewBox", `${minX} ${minY} ${w} ${h}`);
    } else {
        svg.setAttribute("viewBox", "-15 -10 680 410");
    }

    div.appendChild(svg);

    // Dibujar rastro de transformaciones si está activo
    if (showTonnetzTrail && typeof history !== 'undefined' && history.length > 0) {
        const seq = [getTriadByName(history[0].from), ...history.map(h => getTriadByName(h.to))].filter(Boolean);
        const ops = history.map(h => h.operation || '');
        renderTonnetzTrail(svg, seq, false, ops);
    }

    // Dibujar previsualización de ruta más corta si existe
    if (previewRouteTriads && previewRouteTriads.length >= 2) {
        renderTonnetzTrail(svg, previewRouteTriads, true);
    }
}

function highlightTonnetzTriad(triad, prev) {
    document.querySelectorAll(".tonnetz-node-group circle").forEach(c => c.setAttribute("class", "tonnetz-node-circle node-base"));
    document.querySelectorAll(".tonnetz-node-group text").forEach(t => t.setAttribute("class", "tonnetz-node-text node-text"));
    document.querySelectorAll(".tonnetz-triangle").forEach(p => {
        p.classList.remove("tri-active", "tri-ghost");
    });

    if (prev) {
        const prevKey = prev.pitchClasses.join(",");
        document.querySelectorAll(`.tonnetz-triangle[data-pcs="${prevKey}"][data-type="${prev.type}"]`).forEach(p => {
            p.classList.add("tri-ghost");
        });
        prev.pitchClasses.forEach(pc => {
            const nodes = document.querySelectorAll(`.tonnetz-node-group[data-pc="${pc}"] circle`);
            nodes.forEach(c => c.classList.add("node-ghost"));
        });
    }

    if (triad) {
        const actKey = triad.pitchClasses.join(",");
        document.querySelectorAll(`.tonnetz-triangle[data-pcs="${actKey}"][data-type="${triad.type}"]`).forEach(p => {
            p.classList.add("tri-active");
        });
        triad.pitchClasses.forEach(pc => {
            const nodes = document.querySelectorAll(`.tonnetz-node-group[data-pc="${pc}"]`);
            nodes.forEach(g => {
                const circle = g.querySelector("circle");
                const text = g.querySelector("text");
                if (circle) circle.classList.add("node-active");
                if (text) text.classList.add("node-active-text");
            });
        });
    }
}

function highlightTonnetzByNote(pc) {
    const groups = document.querySelectorAll(".tonnetz-node-group");
    groups.forEach(g => {
        const c = g.querySelector("circle");
        const t = g.querySelector("text");
        if (parseInt(g.dataset.pc) === pc) {
            if (c) c.classList.add("node-active");
            if (t) t.classList.add("node-active-text");
        } else {
            if (c) c.setAttribute("class", "tonnetz-node-circle node-base");
            if (t) t.setAttribute("class", "tonnetz-node-text node-text");
        }
    });
}
