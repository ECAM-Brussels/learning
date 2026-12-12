// `server-only` and `client-only`, for Bun, which runs the tests and scripts: an empty module, as the side allowed sees it.
// In the site's build, `@solidjs/vite-plugin` claims these imports and fails on a module brought to the other side.
export {}
