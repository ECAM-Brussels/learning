declare module '*.svg' {
  const src: string
  export default src
}

declare module '*.png' {
  const src: string
  export default src
}

/** A narrated video's script (`packages/video`): the addresses of the video and its captions. */
declare module '*.video' {
  const video: { src: string; captions: string }
  export default video
}
