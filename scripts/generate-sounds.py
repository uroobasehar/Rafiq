#!/usr/bin/env python3
"""Synthesises the app's original notification sounds (no third-party recordings).
Bell timbres use inharmonic partials with exponential decay. Output: 22.05 kHz mono 16-bit WAV,
each under 30 s so they work as iOS notification sounds too.
Run: python3 scripts/generate-sounds.py"""
import os
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sounds')
os.makedirs(OUT, exist_ok=True)
SR = 22050


def bell(freq, dur, amp=0.5, decay=1.6, partials=((1, 1), (2.0, 0.5), (2.76, 0.35), (5.4, 0.18), (8.93, 0.08))):
    t = np.arange(int(dur * SR)) / SR
    sig = np.zeros_like(t)
    for ratio, a in partials:
        sig += a * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t * decay * (1 + ratio * 0.35))
    attack = np.minimum(1, t / 0.008)
    return amp * sig * attack


def soft_tone(freq, dur, amp=0.4, decay=1.0):
    t = np.arange(int(dur * SR)) / SR
    env = np.minimum(1, t / 0.06) * np.exp(-t * decay)
    vib = 1 + 0.002 * np.sin(2 * np.pi * 5 * t)
    return amp * env * (np.sin(2 * np.pi * freq * vib * t) + 0.25 * np.sin(4 * np.pi * freq * t) + 0.1 * np.sin(6 * np.pi * freq * t))


def place(track, sig, at):
    i = int(at * SR)
    end = min(len(track), i + len(sig))
    track[i:end] += sig[: end - i]


def reverb(sig, delays=(0.037, 0.053, 0.071, 0.097), gain=0.28):
    out = sig.copy()
    for d in delays:
        n = int(d * SR)
        out[n:] += gain * sig[:-n]
        gain *= 0.8
    return out


def save(name, sig):
    sig = reverb(sig)
    sig = sig / (np.max(np.abs(sig)) + 1e-9) * 0.85
    fade = int(0.25 * SR)
    sig[-fade:] *= np.linspace(1, 0, fade)
    pcm = (sig * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f'{name}: {len(sig) / SR:.1f}s')


# D Hijaz-flavoured motif (D, Eb, F#, G, A) — evokes a call without imitating a voice.
D4, Eb4, Fs4, G4, A4, D5 = 293.66, 311.13, 369.99, 392.0, 440.0, 587.33


def emerald():
    total = 14.0
    tr = np.zeros(int(total * SR))
    seq = [(D4, 0.0), (Fs4, 0.6), (G4, 1.2), (A4, 1.8), (G4, 2.6), (Fs4, 3.1), (Eb4, 3.6), (D4, 4.2)]
    for rep in range(2):
        base = rep * 5.4
        for f, at in seq:
            place(tr, bell(f, 4.0, 0.5, 1.2), base + at)
    place(tr, bell(D5, 5.0, 0.45, 0.8), 10.8)
    place(tr, bell(D4, 5.0, 0.35, 0.8), 10.8)
    return tr


def soft_bells():
    total = 10.0
    tr = np.zeros(int(total * SR))
    chord = [D4, Fs4, A4, D5]
    for rep in range(3):
        for i, f in enumerate(chord):
            place(tr, bell(f, 3.5, 0.4, 1.5), rep * 2.6 + i * 0.22)
    return tr


def dawn():
    total = 12.0
    tr = np.zeros(int(total * SR))
    notes = [(D4, 0), (A4, 1.4), (G4, 2.8), (Fs4, 4.0), (G4, 5.2), (A4, 6.4), (D5, 7.6)]
    for f, at in notes:
        place(tr, soft_tone(f, 3.5, 0.45, 0.9), at)
    return tr


def crystal():
    total = 6.0
    tr = np.zeros(int(total * SR))
    for i, f in enumerate([D5, A4 * 2, D5 * 1.5, D5 * 2]):
        place(tr, bell(f, 3.0, 0.35, 2.2, ((1, 1), (2.4, 0.3), (4.1, 0.12))), i * 0.35)
    return tr


def reminder():
    total = 2.2
    tr = np.zeros(int(total * SR))
    place(tr, bell(A4 * 2, 1.8, 0.45, 2.5), 0.0)
    place(tr, bell(D5 * 1.5, 1.8, 0.45, 2.5), 0.28)
    return tr


if __name__ == '__main__':
    save('adhan_emerald.wav', emerald())
    save('adhan_soft_bells.wav', soft_bells())
    save('adhan_dawn.wav', dawn())
    save('adhan_crystal.wav', crystal())
    save('reminder_chime.wav', reminder())
