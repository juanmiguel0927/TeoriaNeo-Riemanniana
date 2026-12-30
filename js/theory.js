// --- MOTOR DE TEORÍA NEO-RIEMANNIANA ---

const noteToPitchClass = {
    "C": 0, "C♯": 1, "D♭": 1, "D": 2, "D♯": 3, "E♭": 3, "E": 4,
    "F": 5, "F♯": 6, "G♭": 6, "G": 7, "G♯": 8, "A♭": 8, "A": 9,
    "A♯": 10, "B♭": 10, "B": 11, "E♯": 5, "B♯": 0, "C♭": 11,
    "F♭": 4, "Gx": 9, "Ax": 11
};

const canonicalSpelling = {
    sharp: { 0: "C", 1: "C♯", 2: "D", 3: "D♯", 4: "E", 5: "F", 6: "F♯", 7: "G", 8: "G♯", 9: "A", 10: "A♯", 11: "B" },
    flat:  { 0: "C", 1: "D♭", 2: "D", 3: "E♭", 4: "E", 5: "F", 6: "G♭", 7: "G", 8: "A♭", 9: "A", 10: "B♭", 11: "B" }
};

const allPossibleRootNames = ["C", "C♯", "D♭", "D", "D♯", "E♭", "E", "F", "F♯", "G♭", "G", "G♯", "A♭", "A", "A♯", "B♭", "B"];

const rootNamesByPreference = {
    sharp: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],
    flat:  ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"]
};

let enharmonicPreference = 'sharp';
let allTriads = [];
let hexatonicCycles = [];
let weitzmannCycles = [];
let tonnetzNodesData = [];
let tonnetzTrianglesData = [];

// Datos de Análisis Guiado (partituras locales + repertorio clásico neo-riemanniano)
const analysisData = {
    'liszt': {
        name: "Liszt - Consolación IV",
        imageUrl: "Liszt.png",
        citation: "Calabrese, A. (2025). <em>Armonía de los Siglos XIX al XXI: Claves para navegar el espacio cromático</em>. Ombú Ediciones Musicales.",
        steps: [
            { chord: 'B♭ menor', op: null, text: "Inicio en Si♭ menor." },
            { chord: 'D♭ Mayor', op: 'R', text: "Operación R: Relativa Mayor (mantiene D♭ y F)." },
            { chord: 'D♭ menor', op: 'P', text: "Operación P: Paralela Menor (desciende la tercera un semitono)." },
            { chord: 'E Mayor', op: 'R', text: "Operación R: Relativa Mayor (enarmónica de F♭ Mayor)." },
            { chord: 'E menor', op: 'P', text: "Operación P: Paralela Menor (alternancia R–P de terceras menores)." },
            { chord: 'G menor', op: null, text: "Salto cromático hacia Sol menor cerrando la secuencia." }
        ]
    },
    'schubert': {
        name: "Schubert - D.946 Nº2",
        imageUrl: "Schubert.png",
        citation: "Calabrese, A. (2025). <em>Armonía de los Siglos XIX al XXI: Claves para navegar el espacio cromático</em>. Ombú Ediciones Musicales.",
        steps: [
            { chord: 'D menor', op: null, text: "Inicio en Re menor." },
            { chord: 'A Mayor', op: 'N', text: "Operación N: Vecina (conduce a la dominante Mayor)." },
            { chord: 'F menor', op: 'H', text: "Operación H: Polo Hexatónico (sin notas comunes, desplazamiento de semitono en todas las voces)." },
            { chord: 'C Mayor', op: 'N', text: "Operación N: Vecina hacia Do Mayor." },
            { chord: 'A♭ menor', op: 'H', text: "Operación H: Polo Hexatónico, completando el viaje por el espacio cromático." }
        ]
    },
    'beethoven': {
        name: "Beethoven - Sinfonía Nº9 (II. Scherzo, cc. 143–176)",
        imageUrl: null,
        citation: "Cohn, R. (2012). <em>Audacious Euphony: Chromaticism and the Triad's Second Nature</em>. Oxford University Press, Cap. 5, págs. 88–90 (Web score 5.9).",
        steps: [
            { chord: 'C Mayor', op: null, text: "c. 143 — Inicio de la célebre cadena de terceras descendentes en el desarrollo del Scherzo." },
            { chord: 'A menor', op: 'R', text: "Operación R: Desciende por tercera menor manteniendo C y E." },
            { chord: 'F Mayor', op: 'L', text: "Operación L: Desciende por tercera mayor manteniendo A y C." },
            { chord: 'D menor', op: 'R', text: "Operación R: Continúa la alternancia R–L a lo largo del Tonnetz." },
            { chord: 'B♭ Mayor', op: 'L', text: "Operación L: Nueva caída de tercera mayor hacia Si♭ Mayor." },
            { chord: 'G menor', op: 'R', text: "Operación R: Sol menor, mostrando la parsimonia del ciclo R–L." },
            { chord: 'E♭ Mayor', op: 'L', text: "Operación L: Mi♭ Mayor, navegando el espacio cromático sin cadencias funcionales V–I." }
        ]
    },
    'wagner': {
        name: "Wagner - Tarnhelm y Parsifal (Polos Hexatónicos)",
        imageUrl: null,
        citation: "Cohn, R. (2012). <em>Audacious Euphony</em>, Cap. 2, pág. 23 (Fig. 2.4, Tarnhelm), pág. 31 (Fig. 2.13) y Cap. 7, págs. 142–146 (<em>Hexatonic Poles in Parsifal</em>).",
        steps: [
            { chord: 'G♯ menor', op: null, text: "Das Rheingold (Escena 3) — Acorde inicial del motivo misterioso del Tarnhelm." },
            { chord: 'E menor', op: 'LP', text: "Transformación LP: Desplazamiento cromático que evoca magia y ocultamiento (Fig. 2.4)." },
            { chord: 'E Mayor', op: 'P', text: "Operación P: Iluminación modal hacia Mi Mayor dentro del mismo ciclo hexatónico." },
            { chord: 'C menor', op: 'H', text: "Operación H: Polo Hexatónico opuesto (Parsifal, págs. 31 y 146 — ninguna nota común)." },
            { chord: 'C Mayor', op: 'P', text: "Operación P: Retorno a la tríada mayor paralela." },
            { chord: 'A♭ menor', op: 'L', text: "Operación L: Cierra el ciclo hexatónico regresando enarmónicamente a Sol♯ menor." }
        ]
    },
    'brahms': {
        name: "Brahms - Concierto Doble Op. 102 (I. Allegro, cc. 270–279)",
        imageUrl: null,
        citation: "Cohn, R. (2012). <em>Audacious Euphony</em>, Cap. 1, pág. 9; Cohn, R. (1996). <em>Music Analysis</em>, 15(1), págs. 13–15.",
        steps: [
            { chord: 'A♭ Mayor', op: null, text: "c. 270 — Inicio en La♭ Mayor (tema lírico de carácter expansivo)." },
            { chord: 'C menor', op: 'L', text: "Operación L: Intercambio de sensible hacia Do menor." },
            { chord: 'C Mayor', op: 'P', text: "Operación P: Paralela Mayor iluminando el registro." },
            { chord: 'E menor', op: 'L', text: "Operación L: Avance por el ciclo hexatónico hacia Mi menor." },
            { chord: 'E Mayor', op: 'P', text: "Operación P: Mi Mayor (enarmónico de F♭), tercera mayor sobre C." },
            { chord: 'A♭ Mayor', op: 'PL', text: "c. 279 — Regreso simétrico a La♭ Mayor dividiendo la octava en 3 terceras mayores iguales." }
        ]
    },
    'cinema': {
        name: "Música de Cine - Progresión Mágica y Épica (S y H)",
        imageUrl: null,
        citation: "Lehman, F. (2018). <em>Hollywood Harmony: Musical Wonder and the Sound of Cinema</em>. Oxford University Press, págs. xiii–xiv y Cap. 3, págs. 85–126 (Tabla 3.1).",
        steps: [
            { chord: 'C Mayor', op: null, text: "Tónica estable de partida (Do Mayor)." },
            { chord: 'C♯ menor', op: 'S', text: "Operación S (Slide): Comparte únicamente la tercera (Mi), generando misterio inmediato." },
            { chord: 'E Mayor', op: 'R', text: "Operación R: Apertura luminosa hacia la relativa Mayor." },
            { chord: 'C menor', op: 'H', text: "Operación H (Polo Hexatónico): Contraste dramático sin notas comunes (efecto sci-fi / fantasía)." },
            { chord: 'A♭ Mayor', op: 'L', text: "Operación L: Expansión épica hacia La♭ Mayor." },
            { chord: 'C Mayor', op: 'PL', text: "Regreso triunfal a Do Mayor completando el triángulo hexatónico." }
        ]
    }
};

function normalizePitch(pc) {
    return (pc % 12 + 12) % 12;
}

function getNoteNameFromMidi(midi, pref = enharmonicPreference) {
    return canonicalSpelling[pref][normalizePitch(midi)] + (Math.floor(midi / 12) - 1);
}

// Construcción del Tonnetz 6x7 con inclinación (shear) y triángulos interactivos
function buildTonnetzNodes() {
    tonnetzNodesData = [];
    tonnetzTrianglesData = [];
    const rows = 6;
    const cols = 7;
    const startPC = 7;
    const spacingX = 70;
    const spacingY = 60;
    const offsetX = 35;

    const grid = [];

    for (let r = 0; r < rows; r++) {
        grid[r] = [];
        for (let c = 0; c < cols; c++) {
            const pc = (startPC + (r * 4) + (c * 7)) % 12;
            const label = canonicalSpelling[enharmonicPreference][pc];
            const x = (c * spacingX) + (r * offsetX);
            const y = r * spacingY;
            const node = { r, c, pc, note: label, x, y };
            tonnetzNodesData.push(node);
            grid[r][c] = node;
        }
    }

    // Construir triángulos Mayores y Menores del Tonnetz
    for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
            const nTL = grid[r][c];
            const nTR = grid[r][c + 1];
            const nBL = grid[r + 1][c];
            const nBR = grid[r + 1][c + 1];

            // Triángulo Mayor: { (r,c), (r,c+1), (r+1,c) } -> [pc, pc+7, pc+4]
            tonnetzTrianglesData.push({
                type: 'major',
                rootPc: nTL.pc,
                pcs: [nTL.pc, nTR.pc, nBL.pc].sort((a, b) => a - b),
                points: [nTL, nTR, nBL],
                cx: (nTL.x + nTR.x + nBL.x) / 3,
                cy: (nTL.y + nTR.y + nBL.y) / 3
            });

            // Triángulo Menor: { (r+1,c), (r+1,c+1), (r,c+1) } -> [pc+4, pc+11, pc+7]
            tonnetzTrianglesData.push({
                type: 'minor',
                rootPc: nBL.pc,
                pcs: [nBL.pc, nBR.pc, nTR.pc].sort((a, b) => a - b),
                points: [nBL, nBR, nTR],
                cx: (nBL.x + nBR.x + nTR.x) / 3,
                cy: (nBL.y + nBR.y + nTR.y) / 3
            });
        }
    }
}

class Triad {
    constructor(root, type) {
        this.root = root;
        this.type = type;
        this.pitchClasses = this.calcPC();
        this.name = `${root} ${type === 'major' ? 'Mayor' : 'menor'}`;
    }

    calcPC() {
        const r = noteToPitchClass[this.root];
        return (this.type === 'major'
            ? [r, normalizePitch(r + 4), normalizePitch(r + 7)]
            : [r, normalizePitch(r + 3), normalizePitch(r + 7)]
        ).sort((a, b) => a - b);
    }

    getNotes() {
        const r = noteToPitchClass[this.root];
        const t = (this.type === 'major') ? normalizePitch(r + 4) : normalizePitch(r + 3);
        const f = normalizePitch(r + 7);
        const s = (pc) => canonicalSpelling[enharmonicPreference][pc];
        return [this.root, s(t), s(f)];
    }

    hasSamePitchClasses(o) {
        return this.pitchClasses.every((p, i) => p === o.pitchClasses[i]);
    }
}

function generateAllTriads() {
    allTriads = [];
    const added = new Set();
    allPossibleRootNames.forEach(r => {
        ["major", "minor"].forEach(t => {
            const tr = new Triad(r, t);
            if (!added.has(tr.name)) {
                allTriads.push(tr);
                added.add(tr.name);
            }
        });
    });
}

function getTriadByName(n) {
    if (!n) return null;
    let nm = n.trim().replace(/b/g, '♭').replace(/#/g, '♯');
    const type = (nm.toLowerCase().includes("m") && !nm.includes("Mayor")) ? "minor" : "major";
    nm = nm.replace(/menor|major|mayor|m/gi, '').trim();
    const r = nm.charAt(0).toUpperCase() + nm.slice(1);
    return allTriads.find(t => t.name === `${r} ${type === 'major' ? 'Mayor' : 'menor'}`);
}

function getPreferredSpelling(t) {
    if (!t) return null;
    const r = noteToPitchClass[t.root];
    const pr = canonicalSpelling[enharmonicPreference][r];
    return allTriads.find(x => x.root === pr && x.type === t.type) || t;
}

function findTriadByPitchClasses(pcs, type) {
    const s = [...pcs].sort((a, b) => a - b);
    return allTriads.find(t => t.type === type && t.pitchClasses.every((p, i) => p === s[i])) || null;
}

// --- OPERACIONES NEO-RIEMANNIANAS ---
function opL(t) {
    const r = noteToPitchClass[t.root];
    return t.type === 'major'
        ? findTriadByPitchClasses([normalizePitch(r + 4), normalizePitch(r + 7), normalizePitch(r - 1)], 'minor')
        : findTriadByPitchClasses([normalizePitch(r + 7 + 1), r, normalizePitch(r + 3)], 'major');
}

function opP(t) {
    const r = noteToPitchClass[t.root];
    return t.type === 'major'
        ? findTriadByPitchClasses([r, normalizePitch(r + 3), normalizePitch(r + 7)], 'minor')
        : findTriadByPitchClasses([r, normalizePitch(r + 4), normalizePitch(r + 7)], 'major');
}

function opR(t) {
    const r = noteToPitchClass[t.root];
    return t.type === 'major'
        ? findTriadByPitchClasses([normalizePitch(r - 3), r, normalizePitch(r + 4)], 'minor')
        : findTriadByPitchClasses([normalizePitch(r + 3), normalizePitch(r + 7), normalizePitch(r + 10)], 'major');
}

function opN(t) {
    const r = noteToPitchClass[t.root];
    return t.type === 'major'
        ? findTriadByPitchClasses([normalizePitch(r + 5), normalizePitch(r + 8), r], 'minor')
        : findTriadByPitchClasses([normalizePitch(r + 7), normalizePitch(r - 1), normalizePitch(r + 2)], 'major');
}

function opH(t) {
    const p = opP(t);
    if (!p) return null;
    const l = opL(p);
    if (!l) return null;
    return opP(l);
}

function opS(t) {
    const r = opR(t);
    if (!r) return null;
    const n = opN(r);
    if (!n) return null;
    return opR(n);
}

function findOperationPath(startTriad, targetTriad) {
    const queue = [{ triad: startTriad, path: [] }];
    const visited = new Set([startTriad.name]);

    while (queue.length > 0) {
        const { triad, path } = queue.shift();
        if (triad.hasSamePitchClasses(targetTriad) && triad.type === targetTriad.type) {
            return path.join("");
        }
        if (path.length >= 4) continue;

        const ops = [['L', opL], ['P', opP], ['R', opR]];
        for (const [name, func] of ops) {
            const nextT = func(triad);
            if (nextT && !visited.has(nextT.name)) {
                visited.add(nextT.name);
                queue.push({ triad: nextT, path: [...path, name] });
            }
        }
    }
    return null;
}

function findDetailedOperationPath(startTriad, targetTriad, includeCompound = true) {
    if (!startTriad || !targetTriad) return null;
    if (startTriad.hasSamePitchClasses(targetTriad) && startTriad.type === targetTriad.type) {
        return [];
    }

    const ops = includeCompound
        ? [['L', opL], ['P', opP], ['R', opR], ['N', opN], ['S', opS], ['H', opH]]
        : [['L', opL], ['P', opP], ['R', opR]];

    const startKey = `${startTriad.pitchClasses.join(',')}_${startTriad.type}`;
    const queue = [{ triad: startTriad, steps: [] }];
    const visited = new Set([startKey]);

    while (queue.length > 0) {
        const { triad, steps } = queue.shift();
        if (steps.length >= 6) continue;

        for (const [opName, fn] of ops) {
            const nextT = getPreferredSpelling(fn(triad));
            if (!nextT) continue;
            const key = `${nextT.pitchClasses.join(',')}_${nextT.type}`;
            const nextSteps = [...steps, { op: opName, from: triad, to: nextT }];

            if (nextT.hasSamePitchClasses(targetTriad) && nextT.type === targetTriad.type) {
                return nextSteps;
            }
            if (!visited.has(key)) {
                visited.add(key);
                queue.push({ triad: nextT, steps: nextSteps });
            }
        }
    }
    return null;
}

function findBestOperation(a, b) {
    if (!a || !b) return '';
    if (a.hasSamePitchClasses(b) && a.type === b.type) return '=';
    if (opP(a) && opP(a).hasSamePitchClasses(b)) return 'P';
    if (opL(a) && opL(a).hasSamePitchClasses(b)) return 'L';
    if (opR(a) && opR(a).hasSamePitchClasses(b)) return 'R';
    if (opN(a) && opN(a).hasSamePitchClasses(b)) return 'N';
    if (opS(a) && opS(a).hasSamePitchClasses(b)) return 'S';
    if (opH(a) && opH(a).hasSamePitchClasses(b)) return 'H';
    const path = findOperationPath(a, b);
    return path || '??';
}

// --- CICLOS HEXATÓNICOS Y REGIONES DE WEITZMANN ---
function genCycles() {
    const start = canonicalSpelling[enharmonicPreference];
    hexatonicCycles = [];
    weitzmannCycles = [];

    [0, 1, 2, 3].forEach(i => {
        let c = [];
        let curr = getTriadByName(`${start[i]} Mayor`);
        for (let k = 0; k < 6; k++) {
            if (curr) c.push(curr);
            curr = (k % 2 === 0) ? opL(curr) : opP(curr);
        }
        hexatonicCycles.push({ name: `Ciclo ${i + 1}`, members: c.filter(Boolean) });

        c = [];
        curr = getTriadByName(`${start[i]} Mayor`);
        for (let k = 0; k < 6; k++) {
            if (curr) c.push(curr);
            curr = (k % 2 === 0) ? opR(curr) : opN(curr);
        }
        weitzmannCycles.push({ name: `Región ${i + 1}`, members: c.filter(Boolean) });
    });
}

function getHexatonicCycleForTriad(triad) {
    if (!triad) return null;
    return hexatonicCycles.find(cycle =>
        cycle.members.some(member => member.hasSamePitchClasses(triad) && member.type === triad.type)
    );
}

function getWeitzmannRegionForTriad(triad) {
    if (!triad) return null;
    return weitzmannCycles.find(cycle =>
        cycle.members.some(member => member.hasSamePitchClasses(triad) && member.type === triad.type)
    );
}

buildTonnetzNodes();
