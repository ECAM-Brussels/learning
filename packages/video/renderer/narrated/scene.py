"""The Manim scene that plays a video's plan: the narration sets the pace, and the actions follow it."""

from typing import Any

from manim import (
    BLUE,
    DOWN,
    GREEN,
    UP,
    YELLOW,
    Circumscribe,
    Create,
    FadeIn,
    FadeOut,
    MathTex,
    Mobject,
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
FORMULA_POSITION = 1.2 * UP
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
        self.captions: list[tuple[float, float, str]] = []
        super().__init__(**kwargs)

    def construct(self) -> None:
        if title := self.plan.get("title"):
            self.play(FadeIn(Tex(title, tex_template=TEXT, font_size=40).to_edge(UP)))
        for step in self.plan["steps"]:
            if step["kind"] == "say":
                self.say(step)
            else:
                self.act(step)
        self.wait(1)

    def say(self, step: dict[str, Any]) -> None:
        text = step["text"]
        speech = self.voice.speak(text)
        start = self.renderer.time
        self.add_sound(str(speech))
        self.captions.append((start, start + speech_end(speech), text))
        for cue in step["cues"]:
            delay = self.voice.time_until(text, cue["at"]) - (
                self.renderer.time - start
            )
            if delay > 0:
                self.wait(delay)
            self.act(cue["action"])
        rest = duration(speech) - (self.renderer.time - start)
        self.wait(max(rest, 0) + PAUSE)

    def place(self, formula: MathTex) -> MathTex:
        formula.move_to(FORMULA_POSITION)
        if formula.width > config.frame_width - 1:
            formula.scale_to_fit_width(config.frame_width - 1)
        return formula

    def remove_boxes(self) -> list[FadeOut]:
        boxes, self.boxes = self.boxes, []
        return [FadeOut(box) for box in boxes]

    def act(self, action: dict[str, Any]) -> None:
        kind = action["kind"]
        if kind == "write":
            formula = self.place(
                MathTex(
                    action["tex"], substrings_to_isolate=action["isolate"], font_size=72
                )
            )
            self.play(Write(formula), *self.remove_boxes())
            self.formula = formula
        elif kind == "transform":
            assert self.formula
            formula = self.place(
                MathTex(
                    action["tex"], substrings_to_isolate=action["isolate"], font_size=72
                )
            )
            self.play(
                TransformMatchingShapes(self.formula, formula), *self.remove_boxes()
            )
            self.formula = formula
        elif kind == "highlight":
            assert self.formula
            part = self.formula.get_part_by_tex(action["tex"])
            assert part, (
                f"{action['tex']} was not isolated in {self.formula.tex_string}"
            )
            self.play(part.animate.set_color(YELLOW), Circumscribe(part, color=YELLOW))
        elif kind == "note":
            note = MathTex(action["tex"], font_size=44)
            framed = VGroup(note, SurroundingRectangle(note, color=BLUE, buff=0.25))
            if self.notes:
                framed.next_to(self.notes, DOWN, buff=0.4)
            else:
                framed.move_to(NOTES_TOP + framed.height / 2 * DOWN)
            self.notes.add(framed)
            self.play(FadeIn(framed, shift=0.3 * UP))
        elif kind == "box":
            assert self.formula
            box = SurroundingRectangle(self.formula, color=GREEN, buff=0.25)
            self.boxes.append(box)
            self.play(Create(box))
        elif kind == "clear":
            shown = [
                FadeOut(mobject) for mobject in (self.formula, self.notes) if mobject
            ]
            if fades := shown + self.remove_boxes():
                self.play(*fades)
            self.formula, self.notes = None, VGroup()
        elif kind == "wait":
            self.wait(action["seconds"])
        else:
            raise ValueError(f"unknown action {kind!r}")
