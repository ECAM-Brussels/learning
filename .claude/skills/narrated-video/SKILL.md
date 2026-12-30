---
name: narrated-video
description: Create or change a narrated video on the learning platform, a `.video.ts` script beside a page rendered with Manim, or the `@learning/video` package and its renderer. Use whenever a request asks for a video, an animation with narration or captions ("vidéo", "narration", "sous-titres"), or touches `packages/video`.
---

# Narrated videos

A narrated video is a TypeScript script beside its page, `_difference-of-squares.video.ts`,
whose default export is `video(title, (v) => …)` from `@learning/video` (`content/doc/pages/videos.mdx` documents it):
`v.say` is a sentence, and an action placed in it, `${v.highlight('x^2')}`, happens at the word that follows.
Compute a figure's points from its data, `const [a, b] = [2, 3]`, rather than write them out,
and keep elements in constants named for what they are.
The page imports it without `.ts` and shows it with `<Video video={squares} />`.
`build.ts` builds the script into a plan, checked as it is built, and the renderer (`packages/video/renderer`, Python and Manim) only plays it:
a new action is built, checked and tested in `build.ts`, and drawn in `scene.py`;
a figure several videos could use (`v.measure`) is a method there rather than a helper in a script.
A video is named after a hash of its plan, voice, quality and renderer,
so that changing any of them renders it again under another name.
The Vite plugin runs a script in Node, so that the browser gets only the video's addresses;
in development it renders the video as soon as a page imports it, with the local Piper voice, into `.cache/videos`,
and serves it under `/videos/`.
This needs the dev container's LaTeX, cairo and pango, and the renderer's own environment, `VIDEO_VENV`, never SymAPI's.
A build lists its videos in `dist/server/videos.json`;
the deployment renders those its `videos` volume hasn't yet, with the renderer's image (`packages/video/renderer/Dockerfile`),
before it replaces the site, and `server.ts` serves them.
The narration is written as it is said (« x carré », not `x^2`), and shows as captions,
where `build.ts` puts French typography's no-break spaces before `:`, `?`, `!` and `;`: write plain spaces.
A word a voice misreads is respelled in what it says only, never in the captions:
in `pronunciation.ts` when the mistake is general (« a plus b » said « plusse »),
or in the script, `${v.said("f'(x)", 'f prime de x')}`, for one sentence.

`content/doc/pages/videos.mdx` documents scripts for teachers: update it with any change to what a script can do.
