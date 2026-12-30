// --- SOPORTE PARA TECLADO MIDI FÍSICO (WEB MIDI API) ---

let midiAccess = null;
let isMidiConnected = false;
const activeMidiNotes = new Set();
let midiChordTimer = null;

function setMidiStatusUI(connected, label) {
    const btn = getElement('midiConnectBtn');
    if (!btn) return;
    if (connected) {
        btn.classList.add('border-green-500', 'text-green-600', 'dark:text-green-400');
        btn.classList.remove('border-borderBase');
        btn.innerHTML = `🎹 ${label || 'MIDI Activo'}`;
    } else {
        btn.classList.remove('border-green-500', 'text-green-600', 'dark:text-green-400');
        btn.classList.add('border-borderBase');
        btn.innerHTML = `🎹 ${label || 'MIDI'}`;
    }
}

function detectTriadFromMidiNotes(notesSet) {
    const pcs = [...new Set([...notesSet].map(m => normalizePitch(m)))].sort((a, b) => a - b);
    if (pcs.length !== 3) return null;

    const maj = findTriadByPitchClasses(pcs, 'major');
    if (maj) return getPreferredSpelling(maj);

    const min = findTriadByPitchClasses(pcs, 'minor');
    if (min) return getPreferredSpelling(min);

    return null;
}

function handleMidiMessage(event) {
    if (window.isIntroActive) return;
    const [status, note, velocity] = event.data;
    const command = status & 0xF0;

    if (command === 0x90 && velocity > 0) {
        // Note On
        activeMidiNotes.add(note);
        startAudioContext();
        if (!isMuted) {
            const noteName = Tone.Frequency(note, "midi").toNote();
            synth.triggerAttack(noteName);
        }
        highlightKeys([...activeMidiNotes]);

        clearTimeout(midiChordTimer);
        midiChordTimer = setTimeout(() => {
            const detected = detectTriadFromMidiNotes(activeMidiNotes);
            if (detected) {
                const sortedMidi = [...activeMidiNotes].sort((a, b) => a - b).slice(0, 3);
                if (typeof jumpToTriad === 'function') {
                    jumpToTriad(detected);
                }
                if (sortedMidi.length === 3) {
                    updateVoicing(sortedMidi);
                }
            }
        }, 160);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        // Note Off
        activeMidiNotes.delete(note);
        if (!isMuted) {
            const noteName = Tone.Frequency(note, "midi").toNote();
            synth.triggerRelease(noteName);
        }
        if (activeMidiNotes.size > 0) {
            highlightKeys([...activeMidiNotes]);
        } else if (lastPlayedVoicing.length > 0) {
            highlightKeys(lastPlayedVoicing.map(n => Tone.Frequency(n).toMidi()));
        }
    }
}

function bindMidiInputs() {
    if (!midiAccess) return;
    let count = 0;
    let firstName = '';

    for (const input of midiAccess.inputs.values()) {
        input.onmidimessage = handleMidiMessage;
        if (!firstName && input.name) firstName = input.name;
        count++;
    }

    isMidiConnected = count > 0;
    if (count > 0) {
        const shortName = firstName.length > 12 ? firstName.slice(0, 12) + '…' : firstName;
        setMidiStatusUI(true, shortName || `MIDI (${count})`);
    } else {
        setMidiStatusUI(false, 'Sin MIDI');
    }
}

async function connectMidiKeyboard() {
    if (!navigator.requestMIDIAccess) {
        setMidiStatusUI(false, 'MIDI no disp.');
        return;
    }

    try {
        midiAccess = await navigator.requestMIDIAccess();
        midiAccess.onstatechange = () => bindMidiInputs();
        bindMidiInputs();
    } catch (err) {
        setMidiStatusUI(false, 'MIDI denegado');
    }
}
