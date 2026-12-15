"""Renders a video's plan, read as JSON on stdin, to `<output>.mp4` and its captions to `<output>.vtt`.

    python -m narrated <output>

VIDEO_VOICE names the voice (`piper:fr_FR-siwis-medium`), VIDEO_QUALITY Manim's (low, medium, high),
and VIDEO_CACHE the folder of voices and synthesised sentences.
"""

import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

from manim import tempconfig

from .scene import Narrated
from .voices import load_voice


def timestamp(seconds: float) -> str:
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(int(minutes), 60)
    return f"{hours:02}:{minutes:02}:{seconds:06.3f}"


def publish(source: Path, target: Path) -> None:
    """Copies a file where it's served all at once, never half-written."""
    partial = target.with_name(f"{target.name}.{os.getpid()}.part")
    shutil.copyfile(source, partial)
    partial.replace(target)


def main() -> None:
    output = Path(sys.argv[1])
    plan = json.load(sys.stdin)
    cache = Path(os.environ.get("VIDEO_CACHE", output.parent / "cache"))
    voice = load_voice(os.environ.get("VIDEO_VOICE", "piper:fr_FR-siwis-medium"), cache)
    with tempfile.TemporaryDirectory() as media:
        settings = {
            "quality": f"{os.environ.get('VIDEO_QUALITY', 'medium')}_quality",
            "media_dir": media,
            "output_file": "video",
            "disable_caching": True,
            "progress_bar": "none",
            "verbosity": "WARNING",
        }
        with tempconfig(settings):
            scene = Narrated(plan, voice)
            scene.render()
            movie = Path(scene.renderer.file_writer.movie_file_path)
        captions = Path(media) / "video.vtt"
        cues = "\n\n".join(
            f"{timestamp(start)} --> {timestamp(end)}\n{text}"
            for start, end, text in scene.captions
        )
        captions.write_text(f"WEBVTT\n\n{cues}\n")
        publish(captions, output.with_name(f"{output.name}.vtt"))
        # Last: the video's presence says that both are ready.
        publish(movie, output.with_name(f"{output.name}.mp4"))


if __name__ == "__main__":
    main()
