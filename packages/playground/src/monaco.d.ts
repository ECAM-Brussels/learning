// Monaco's settings for MDX, which it loads once it meets the language: the playground waits for them to replace them.
declare module 'monaco-editor/languages/definitions/mdx/mdx'

// The types the editor checks a page against, which `types.vite.ts` reads from the repository.
declare module 'virtual:playground-types' {
  const types: import('../types.vite').PlaygroundTypes
  export default types
}

// TypeScript's lib files by name, which `types.vite.ts` reads from the TypeScript that builds the site.
declare module 'virtual:typescript-lib' {
  const lib: Record<string, string>
  export default lib
}
