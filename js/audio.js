// --- MOTOR DE AUDIO (TONE.JS), TIMBRES, REPRODUCCIÓN DE HISTORIAL Y EXPORTACIÓN MIDI ---

let isToneStarted = false;
let isMuted = false;
let lastPlayedVoicing = [];
let currentTimbre = 'piano';
let arpeggioSpeedMs = 150;
let isPlayingHistory = false;
let historyPlaybackTimers = [];
let historyBpm = 90;
let historyLoopEnabled = false;
let historyPlayAsArpeggio = false;

function setHistoryBpm(bpm) {
    historyBpm = Math.max(50, Math.min(180, parseInt(bpm, 10) || 90));
    const lbl = getElement('historyBpmVal');
    if (lbl) lbl.textContent = `${historyBpm} BPM`;
}

const TIMBRE_PRESETS = {
    piano: {
        label: 'Piano Eléctrico',
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.02, decay: 0.15, sustain: 0.35, release: 1.1 },
        volume: 0
    },
    pad: {
        label: 'Órgano / Pad',
        oscillator: { type: 'sine' },
        envelope: { attack: 0.18, decay: 0.2, sustain: 0.7, release: 1.6 },
        volume: 2
    },
    strings: {
        label: 'Cuerdas Synth',
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.24, decay: 0.2, sustain: 0.65, release: 1.5 },
        volume: -8
    },
    harpsichord: {
        label: 'Clavecín',
        oscillator: { type: 'square' },
        envelope: { attack: 0.005, decay: 0.25, sustain: 0.08, release: 0.35 },
        volume: -10
    }
};

const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: TIMBRE_PRESETS.piano.oscillator,
    envelope: TIMBRE_PRESETS.piano.envelope,
    maxPolyphony: 8
}).toDestination();

const arpeggioSynth = new Tone.Synth({
    oscillator: TIMBRE_PRESETS.piano.oscillator,
    envelope: TIMBRE_PRESETS.piano.envelope
}).toDestination();

// Control de Volumen Inicial
Tone.Destination.volume.value = -10;

function setSynthTimbre(presetKey) {
    const preset = TIMBRE_PRESETS[presetKey] || TIMBRE_PRESETS.piano;
    currentTimbre = presetKey in TIMBRE_PRESETS ? presetKey : 'piano';
    synth.set({
        oscillator: preset.oscillator,
        envelope: preset.envelope,
        volume: preset.volume
    });
    arpeggioSynth.set({
        oscillator: preset.oscillator,
        envelope: preset.envelope,
        volume: preset.volume
    });
}

function setArpeggioSpeed(ms) {
    arpeggioSpeedMs = Math.max(60, Math.min(350, parseInt(ms, 10) || 150));
}

async function startAudioContext() {
    if (!isToneStarted) {
        await Tone.start();
        isToneStarted = true;
    }
}

function updateVoicing(m) {
    lastPlayedVoicing = m.map(x => Tone.Frequency(x, "midi").toNote());
}

function getSmartVoicing(fromMidi, toTriad) {
    const targetPcs = toTriad.pitchClasses;
    const newVoicing = new Array(fromMidi.length).fill(null);
    const availableTargetPcs = [...targetPcs];

    for (let i = 0; i < fromMidi.length; i++) {
        const currentPc = fromMidi[i] % 12;
        if (availableTargetPcs.includes(currentPc)) {
            newVoicing[i] = fromMidi[i];
            const idx = availableTargetPcs.indexOf(currentPc);
            if (idx > -1) availableTargetPcs.splice(idx, 1);
        }
    }

    for (let i = 0; i < newVoicing.length; i++) {
        if (newVoicing[i] === null) {
            const startNote = fromMidi[i];
            let bestMidi = -1;
            let minDist = Infinity;

            for (let j = 0; j < availableTargetPcs.length; j++) {
                const targetPc = availableTargetPcs[j];
                const currentOctaveBase = Math.floor(startNote / 12) * 12;
                const candidates = [
                    currentOctaveBase + targetPc,
                    currentOctaveBase + targetPc + 12,
                    currentOctaveBase + targetPc - 12
                ];

                for (const cand of candidates) {
                    const dist = Math.abs(cand - startNote);
                    if (dist < minDist) {
                        minDist = dist;
                        bestMidi = cand;
                    }
                }
            }

            newVoicing[i] = bestMidi;
            const usedPc = bestMidi % 12;
            const idx = availableTargetPcs.indexOf(usedPc);
            if (idx > -1) availableTargetPcs.splice(idx, 1);
        }
    }

    return newVoicing;
}

function playSingleNote(midi) {
    if (isMuted) return;
    startAudioContext();
    const note = Tone.Frequency(midi, "midi").toNote();
    arpeggioSynth.triggerAttackRelease(note, "4n");
    highlightKeys([midi]);
    setTimeout(() => {
        if (lastPlayedVoicing.length > 0) {
            highlightKeys(lastPlayedVoicing.map(n => Tone.Frequency(n).toMidi()));
        }
    }, 350);
}

function playProgression(fromMidi, toMidi) {
    if (isMuted) return;
    startAudioContext();
    const now = Tone.now();
    const notes1 = fromMidi.map(m => Tone.Frequency(m, "midi").toNote());
    highlightKeys(fromMidi);
    synth.triggerAttackRelease(notes1, "2n", now);

    const notes2 = toMidi.map(m => Tone.Frequency(m, "midi").toNote());
    setTimeout(() => highlightKeys(toMidi), 900);
    synth.triggerAttackRelease(notes2, "1n", now + 0.9);
}

function playVoicing(m) {
    if (isMuted) return;
    startAudioContext();
    updateVoicing(m);
    synth.triggerAttackRelease(lastPlayedVoicing, "1s");
    highlightKeys(m);
}

function playArpeggio(m) {
    if (isMuted) return;
    startAudioContext();
    highlightKeys(m);
    const stepSec = arpeggioSpeedMs / 1000;
    [...m]
        .sort((a, b) => a - b)
        .map(x => Tone.Frequency(x, "midi").toNote())
        .forEach((n, i) => arpeggioSynth.triggerAttackRelease(n, "8n", Tone.now() + i * stepSec));
}

function playVoiceLeading(midiFrom, midiTo) {
    if (isMuted) return;
    startAudioContext();
    const n1 = Tone.Frequency(midiFrom, "midi").toNote();
    const n2 = Tone.Frequency(midiTo, "midi").toNote();
    const now = Tone.now();

    highlightKeys([midiFrom]);
    arpeggioSynth.triggerAttackRelease(n1, "8n", now);
    setTimeout(() => highlightKeys([midiTo]), 300);
    arpeggioSynth.triggerAttackRelease(n2, "4n", now + 0.3);
}

// --- REPRODUCCIÓN COMPLETA DEL HISTORIAL ---
function stopHistoryPlayback() {
    historyPlaybackTimers.forEach(t => clearTimeout(t));
    historyPlaybackTimers = [];
    isPlayingHistory = false;
    const btn = getElement('playHistoryBtn');
    if (btn) btn.innerHTML = '▶ Reproducir';
}

function runHistorySequencePass() {
    if (!isPlayingHistory || !history || history.length === 0) return;

    // 2 tiempos por acorde según BPM
    const stepDurationMs = Math.round((60 / historyBpm) * 2000);

    const firstEntry = history[0];
    const startTriad = getTriadByName(firstEntry.from);

    const sequence = [
        { triad: startTriad, prev: null, midi: firstEntry.fromMidi, idx: -1, op: null }
    ];
    history.forEach((h, idx) => {
        sequence.push({
            triad: getTriadByName(h.to),
            prev: getTriadByName(h.from),
            midi: h.toMidi,
            fromMidi: h.fromMidi,
            idx,
            op: h.operation
        });
    });

    sequence.forEach((step, i) => {
        const timer = setTimeout(() => {
            if (!isPlayingHistory) return;
            previousTriad = step.prev;
            currentTriad = step.triad;
            currentHistoryIndex = step.idx;
            updateVoicing(step.midi);
            updateUI();

            if (step.op) {
                displayOperationExplanation(step.op, step.prev, step.triad, step.fromMidi, step.midi);
            } else {
                displayOperationExplanation('');
            }

            if (!isMuted) {
                if (historyPlayAsArpeggio) {
                    playArpeggio(step.midi);
                } else {
                    const notes = step.midi.map(m => Tone.Frequency(m, "midi").toNote());
                    synth.triggerAttackRelease(notes, "2n");
                }
            }
            highlightKeys(step.midi);

            if (i === sequence.length - 1) {
                const endTimer = setTimeout(() => {
                    if (!isPlayingHistory) return;
                    if (historyLoopEnabled) {
                        runHistorySequencePass();
                    } else {
                        stopHistoryPlayback();
                    }
                }, stepDurationMs);
                historyPlaybackTimers.push(endTimer);
            }
        }, i * stepDurationMs);
        historyPlaybackTimers.push(timer);
    });
}

function toggleHistoryPlayback() {
    if (isPlayingHistory) {
        stopHistoryPlayback();
        return;
    }
    if (!history || history.length === 0) return;

    startAudioContext();
    isPlayingHistory = true;
    const btn = getElement('playHistoryBtn');
    if (btn) btn.innerHTML = '⏹ Detener';

    runHistorySequencePass();
}

// --- EXPORTACIÓN A MIDI (.mid) Y TEXTO (.txt) ---
function writeVarLen(value) {
    let buffer = value & 0x7F;
    const bytes = [];
    while ((value >>= 7) > 0) {
        buffer <<= 8;
        buffer |= ((value & 0x7F) | 0x80);
    }
    while (true) {
        bytes.push(buffer & 0xFF);
        if (buffer & 0x80) buffer >>= 8;
        else break;
    }
    return bytes;
}

function exportHistoryToMidi() {
    if (!history || history.length === 0) return;

    const chords = [history[0].fromMidi, ...history.map(h => h.toMidi)];
    const ticksPerQuarter = 480;
    const chordDurationTicks = ticksPerQuarter * 2; // Blanca (2 tiempos)

    const trackBytes = [];
    // Tempo: 100 BPM = 600,000 microsegundos/negra (0x0927C0)
    trackBytes.push(0x00, 0xFF, 0x51, 0x03, 0x09, 0x27, 0xC0);
    // Program Change: Acoustic Grand Piano (0)
    trackBytes.push(0x00, 0xC0, 0x00);

    chords.forEach(midiNotes => {
        // Note On para cada voz
        midiNotes.forEach((note, idx) => {
            trackBytes.push(0x00, 0x90, Math.max(0, Math.min(127, Math.round(note))), 88);
        });
        // Note Off tras la duración del acorde
        midiNotes.forEach((note, idx) => {
            const delta = idx === 0 ? writeVarLen(chordDurationTicks) : [0x00];
            trackBytes.push(...delta, 0x80, Math.max(0, Math.min(127, Math.round(note))), 0x40);
        });
    });

    // End of Track
    trackBytes.push(0x00, 0xFF, 0x2F, 0x00);

    const trackLen = trackBytes.length;
    const header = [
        // MThd
        0x4D, 0x54, 0x68, 0x64,
        0x00, 0x00, 0x00, 0x06,
        0x00, 0x00, // Format 0
        0x00, 0x01, // 1 track
        (ticksPerQuarter >> 8) & 0xFF, ticksPerQuarter & 0xFF,
        // MTrk
        0x4D, 0x54, 0x72, 0x6B,
        (trackLen >> 24) & 0xFF, (trackLen >> 16) & 0xFF, (trackLen >> 8) & 0xFF, trackLen & 0xFF
    ];

    const midiData = new Uint8Array([...header, ...trackBytes]);
    const blob = new Blob([midiData], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'progresion-neo-riemanniana.mid';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportHistoryToText() {
    if (!history || history.length === 0) return;
    const lines = [
        'Explorador Neo-Riemanniano — Progresión de Acordes',
        '==================================================',
        ''
    ];
    history.forEach((h, i) => {
        const fromNotes = h.fromMidi.map(m => getNoteNameFromMidi(m)).join('-');
        const toNotes = h.toMidi.map(m => getNoteNameFromMidi(m)).join('-');
        lines.push(`${i + 1}. ${h.from} (${fromNotes})  --[${h.operation}]-->  ${h.to} (${toNotes})`);
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'progresion-neo-riemanniana.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
