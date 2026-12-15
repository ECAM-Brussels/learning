"""The Manim scene that plays a video's plan: the narration sets the pace, and the actions follow it."""

from typing import Any

import numpy as np
from manim import (
    BLUE,
    DOWN,
    GREEN,
    GREY,
    LEFT,
    ORANGE,
    PURPLE,
    RED,
    RIGHT,
    TEAL,
    UP,
    WHITE,
    YELLOW,
    Animation,
    Circumscribe,
    Create,
    FadeIn,
    FadeOut,
    Line,
    MathTex,
    Mobject,
    Polygon,
    Scene,
    SurroundingRectangle,
    Tex,
    TexTemplate,
    TransformMatchingShapes,
    VGroup,
    Write,
    config,
)

from .voices import Voice, duration, speech_end

# A title may hold accents: T1 fonts draw them rather than compose them.
TEXT = TexTemplate(
    preamble=r"\usepackage[T1]{fontenc}\usepackage{lmodern}\usepackage{amsmath}"
)
COLORS = {
    "blue": BLUE,
    "green": GREEN,
    "red": RED,
    "yellow": YELLOW,
    "orange": ORANGE,
    "purple": PURPLE,
    "teal": TEAL,
    "grey": GREY,
}
# With a figure, it takes the left half of the screen, and formulas the right half;
# a figure much wider than tall, such as two figures side by side, takes the width, above the formulas.
FIGURE_CENTER = 3.4 * LEFT + 0.35 * DOWN
FIGURE_SIZE = (6.2, 6.0)
WIDE_FIGURE_CENTER = 0.3 * UP
WIDE_FIGURE_SIZE = (13.0, 4.7)
WIDE = 1.6
FORMULA_TOP = 1.2 * UP
NOTES_TOP = 0.4 * DOWN
# After a sentence, before what follows.
PAUSE = 0.25


class Narrated(Scene):
    def __init__(self, plan: dict[str, Any], voice: Voice, **kwargs: Any):
        self.plan = plan
        self.voice = voice
        self.formula: MathTex | None = None
        self.notes = VGroup()
        self.boxes: list[Mobject] = []
        self.figure: dict[str, Mobject] = {}
        self.captions: list[tuple[float, float, str]] = []
        self.unit = 1.0
        self.origin = np.zeros(3)
        self.center = FIGURE_CENTER
        self.wide = False
        self.formula_top = FORMULA_TOP
        self.formula_width = config.frame_width - 1
        if extent := plan.get("figure"):
            x0, y0, x1, y1 = extent
            width, height = max(x1 - x0, 1e-6), max(y1 - y0, 1e-6)
            self.origin = np.array([(x0 + x1) / 2, (y0 + y1) / 2, 0])
            self.wide = width / height > WIDE
            if self.wide:
                self.unit = min(
                    WIDE_FIGURE_SIZE[0] / width, WIDE_FIGURE_SIZE[1] / height
                )
                self.center = WIDE_FIGURE_CENTER
                self.formula_top = 3.1 * DOWN
            else:
                self.unit = min(FIGURE_SIZE[0] / width, FIGURE_SIZE[1] / height)
                self.center = FIGURE_CENTER
                self.formula_top = FORMULA_TOP + 3.6 * RIGHT
                self.formula_width = config.frame_width / 2 - 0.8
        super().__init__(**kwargs)

    def construct(self) -> None:
        if title := self.plan.get("title"):
            self.play(FadeIn(Tex(title, tex_template=TEXT, font_size=40).to_edge(UP)))
        for step in self.plan["steps"]:
            if step["kind"] == "say":
                self.say(step)
            elif step["kind"] == "wait":
                self.wait(step["seconds"])
            elif animations := self.act(step):
                self.play(*animations)
        self.wait(1)

    def say(self, step: dict[str, Any]) -> None:
        # The captions show the text, and the voice says the speech, respelled where it would misread it.
        speech = step["speech"]
        audio = self.voice.speak(speech)
        start = self.renderer.time
        self.add_sound(str(audio))
        self.captions.append((start, start + speech_end(audio), step["text"]))
        for cue in step["cues"]:
            delay = self.voice.time_until(speech, cue["at"]) - (
                self.renderer.time - start
            )
            if delay > 0:
                self.wait(delay)
            if animations := [a for action in cue["actions"] for a in self.act(action)]:
                self.play(*animations)
        rest = duration(audio) - (self.renderer.time - start)
        self.wait(max(rest, 0) + PAUSE)

    def locate(self, point: list[float]) -> np.ndarray:
        """Where a point of the figure's plane is on screen."""
        return self.center + self.unit * (np.array([*point, 0]) - self.origin)

    def place(self, formula: MathTex) -> MathTex:
        formula.move_to(self.formula_top)
        if formula.width > self.formula_width:
            formula.scale_to_fit_width(self.formula_width)
        return formula

    def remove_boxes(self) -> list[Animation]:
        boxes, self.boxes = self.boxes, []
        return [FadeOut(box) for box in boxes]

    def act(self, action: dict[str, Any]) -> list[Animation]:
        """Updates what the screen shows, and gives the animations that show it."""
        kind = action["kind"]
        if kind in ("write", "transform"):
            formula = self.place(
                MathTex(
                    action["tex"], substrings_to_isolate=action["isolate"], font_size=72
                )
            )
            shown = (
                Write(formula)
                if kind == "write" or not self.formula
                else TransformMatchingShapes(self.formula, formula)
            )
            self.formula = formula
            return [shown, *self.remove_boxes()]
        if kind == "highlight":
            assert self.formula
            part = self.formula.get_part_by_tex(action["tex"])
            assert part, (
                f"{action['tex']} was not isolated in {self.formula.tex_string}"
            )
            return [part.animate.set_color(YELLOW), Circumscribe(part, color=YELLOW)]
        if kind == "note":
            note = MathTex(action["tex"], font_size=44)
            framed = VGroup(note, SurroundingRectangle(note, color=BLUE, buff=0.25))
            if self.wide:
                # Below a wide figure, beside the formula rather than under it.
                if self.notes:
                    framed.next_to(self.notes, RIGHT, buff=0.4)
                else:
                    framed.to_corner(DOWN + LEFT)
            elif self.notes:
                framed.next_to(self.notes, DOWN, buff=0.4)
            else:
                top = self.formula_top * np.array([1, 0, 0]) + NOTES_TOP
                framed.move_to(top + framed.height / 2 * DOWN)
            self.notes.add(framed)
            return [FadeIn(framed, shift=0.3 * UP)]
        if kind == "box":
            assert self.formula
            box = SurroundingRectangle(self.formula, color=GREEN, buff=0.25)
            self.boxes.append(box)
            return [Create(box)]
        if kind == "polygon":
            filled = "color" in action
            shape = Polygon(
                *[self.locate(point) for point in action["points"]],
                color=COLORS[action["color"]] if filled else WHITE,
                fill_opacity=0.6 if filled else 0,
                stroke_width=3,
            )
            self.figure[action["name"]] = shape
            return [FadeIn(shape) if filled else Create(shape)]
        if kind == "label":
            label = MathTex(action["tex"], font_size=44).move_to(
                self.locate(action["at"])
            )
            self.figure[action["name"]] = label
            return [Write(label)]
        if kind == "move":
            shift = self.unit * np.array([*action["by"], 0])
            return [self.figure[action["name"]].animate.shift(shift)]
        if kind == "segment":
            color = COLORS[action["color"]] if "color" in action else WHITE
            line = Line(
                *[self.locate(point) for point in action["points"]],
                color=color,
                stroke_width=3,
            )
            self.figure[action["name"]] = line
            return [Create(line)]
        if kind == "copy":
            # Each copy starts on its original, then slides to its place.
            shift = self.unit * np.array([*action["by"], 0])
            copies = []
            for name in action["names"]:
                copy = self.figure[name].copy()
                self.add(copy)
                self.figure[f"{name}'"] = copy
                copies.append(copy.animate.shift(shift))
            return copies
        if kind == "remove":
            return [FadeOut(self.figure.pop(name)) for name in action["names"]]
        if kind == "clear":
            shown = [m for m in (self.formula, self.notes) if m] + list(
                self.figure.values()
            )
            self.formula, self.notes, self.figure = None, VGroup(), {}
            return [*[FadeOut(mobject) for mobject in shown], *self.remove_boxes()]
        raise ValueError(f"unknown action {kind!r}")
