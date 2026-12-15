"""The voices that read a video's narration.

A voice turns a sentence into a WAV file and tells when it reaches a word of it,
so that an action can start on that word.
Each synthesised sentence is cached by its voice and text: rendering again pays only for what changed.
"""

import hashlib
import os
import re
import wave
from pathlib import Path
from typing import Protocol

import numpy as np

# Quieter than this, in 16-bit samples, a sample is silence.
SILENCE = 300


class Voice(Protocol):
    def speak(self, text: str) -> Path: ...

    def time_until(self, text: str, offset: int) -> float:
        """When the voice reaches the character `offset` of `text`, in seconds."""
        ...


def duration(path: Path) -> float:
    with wave.open(str(path)) as audio:
        return audio.getnframes() / audio.getframerate()


def speech_end(path: Path) -> float:
    """When the last word ends, before the silence that a voice adds after it."""
    with wave.open(str(path)) as audio:
        rate = audio.getframerate()
        samples = np.frombuffer(audio.readframes(audio.getnframes()), dtype=np.int16)
    loud = np.flatnonzero(np.abs(samples) > SILENCE)
    return (loud[-1] + 1) / rate if loud.size else 0.0


class Piper:
    """A local voice: free and quick, to write and check videos."""

    def __init__(self, model: str, cache: Path):
        from piper_tts import PiperVoice
        from piper_tts.download_voices import download_voice

        voices = cache / "voices"
        if not (voices / f"{model}.onnx").exists():
            voices.mkdir(parents=True, exist_ok=True)
            download_voice(model, voices)
        self.voice = PiperVoice.load(voices / f"{model}.onnx")
        self.speech = cache / "speech" / f"piper-{model}"
        self.speech.mkdir(parents=True, exist_ok=True)

    def speak(self, text: str) -> Path:
        path = self.speech / f"{hashlib.sha256(text.encode()).hexdigest()[:16]}.wav"
        if not path.exists():
            partial = path.with_suffix(f".{os.getpid()}.part")
            with wave.open(str(partial), "wb") as audio:
                self.voice.synthesize_wav(text, audio)
            partial.replace(path)
        return path

    def time_until(self, text: str, offset: int) -> float:
        # Piper gives no word timings: the time the voice takes to say what comes before.
        before = text[:offset].strip()
        return speech_end(self.speak(before)) if before else 0.0


def load_voice(name: str, cache: Path) -> Voice:
    """A voice from its name, `<service>:<voice>`, such as `piper:fr_FR-siwis-medium`."""
    service, _, voice = name.partition(":")
    # The voice names its files in the cache.
    if not re.fullmatch(r"[\w-]+", voice, re.ASCII):
        raise ValueError(f"{voice!r} isn't a voice's name")
    if service == "piper":
        return Piper(voice, cache)
    raise ValueError(f"unknown voice service {service!r} in {name!r}")
