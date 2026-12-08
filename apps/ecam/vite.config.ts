import { mdx } from '@learning/mdx/vite'
import solidPlugin from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { routePathFromFile } from 'filesystem-routing'
import { fileRoutes } from 'filesystem-routing/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    mdx(),
    solidPlugin({
      diagnostics: true,
      env: './env.ts',
      extensions: ['.mdx'],
      start: {
        middleware: 'src/middleware.ts',
      },
      serverFunctions: {
        filter: {
          include: [
            'src/**/*.ts',
            'src/**/*.tsx',
            '../../packages/**/*.ts',
            '../../packages/**/*.tsx',
          ],
          exclude: ['**/node_modules/**'],
        },
      },
    }),
    fileRoutes({
      types: true,
      extensions: ['mdx', 'tsx', 'ts'],
      // A file with an extra dot in its name, or starting with _ besides _layout, is imported by a page, not one.
      // The dots of a catch-all, `[...id]`, don't count.
      toPath: (file) => {
        if (file.replaceAll('[...', '[').includes('.') || /\/_(?!layout$)[^/]*$/.test(file))
          return undefined
        return routePathFromFile(file).replace(/\/_layout$/, '')
      },
    }),
    tailwindcss(),
  ],
  server: {
    port: 3000,
    // VS Code forwards ports over IPv4, but "localhost" alone binds only [::1] here.
    host: true,
  },
  build: {
    target: 'esnext',
  },
})
