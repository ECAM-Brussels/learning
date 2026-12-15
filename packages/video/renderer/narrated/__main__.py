"""Renders videos to `<folder>/<id>.mp4` and their captions to `<id>.vtt`, but those the folder has.

    VIDEO_FOLDER=<folder> python -m narrated

reads on stdin a JSON list of videos, `{"id", "plan", "voice", "quality"}`,
as `packages/video` writes them: the voice is `piper:fr_FR-siwis-medium`, the quality Manim's (low, medium, high).
Voices and synthesised sentences are kept in `<folder>/cache`, or VIDEO_CACHE.
"""

import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

from manim import tempconfig

from .scene import Narrated
from .voices import Voice, load_voice


def timestamp(seconds: float) -> str:
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(int(minutes), 60)
    return f"{hours:02}:{minutes:02}:{seconds:06.3f}"


def publish(source: Path, target: Path) -> None:
    """Copies a file where it's served all at once, never half-written."""
    partial = target.with_name(f"{target.name}.{os.getpid()}.part")
    shutil.copyfile(source, partial)
    partial.replace(target)


def render(plan: dict, voice: Voice, quality: str, output: Path) -> None:
    with tempfile.TemporaryDirectory() as media:
        settings = {
            "quality": f"{quality}_quality",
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


# Ids become file names: nothing else may reach the folder.
video_id = re.compile(r"[0-9a-f]{16}")


def main() -> None:
    folder = Path(os.environ.get("VIDEO_FOLDER", "/videos"))
    folder.mkdir(parents=True, exist_ok=True)
    cache = Path(os.environ.get("VIDEO_CACHE", folder / "cache"))
    videos = json.load(sys.stdin)
    for video in videos:
        if not video_id.fullmatch(video["id"]):
            raise ValueError(f"{video['id']!r} isn't a video's id")
    missing = [
        video for video in videos if not (folder / f"{video['id']}.mp4").exists()
    ]
    print(f"{len(videos)} videos, {len(missing)} to render", flush=True)
    voices: dict[str, Voice] = {}
    for index, video in enumerate(missing, 1):
        print(f"Rendering {video['id']} ({index}/{len(missing)})", flush=True)
        name = video["voice"]
        voice = voices[name] = voices.get(name) or load_voice(name, cache)
        render(video["plan"], voice, video["quality"], folder / video["id"])


if __name__ == "__main__":
    main()
