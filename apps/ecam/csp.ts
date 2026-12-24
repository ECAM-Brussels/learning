// What the browser may load and where pages may send data, whatever their code asks:
// a script that reached a page could otherwise send what it reads there to any site.
// Scripts may be inline, as Solid's hydration is, and evaluated, as students' code and Compute Engine's are.
// An exercise's JavaScript runs in a frame that takes the page's policy.
const policy = {
  'default-src': ["'self'"],
  // Pyodide comes from jsDelivr, and the npm packages of JavaScript exercises from esm.sh.
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    'blob:',
    'https://cdn.jsdelivr.net',
    'https://esm.sh',
  ],
  'worker-src': ["'self'", 'blob:'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'font-src': ["'self'", 'data:'],
  'img-src': ["'self'", 'data:', 'blob:'],
  'media-src': ["'self'", 'blob:'],
  'connect-src': ["'self'", 'data:', 'blob:', 'https://cdn.jsdelivr.net', 'https://esm.sh'],
  // `Youtube` and `Geogebra` (packages/components).
  'frame-src': [
    "'self'",
    'https://www.youtube.com',
    'https://youtube.com',
    'https://www.youtube-nocookie.com',
    'https://www.geogebra.org',
  ],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'self'"],
}

const header = (directives: typeof policy) =>
  Object.entries(directives)
    .map(([directive, sources]) => [directive, ...sources].join(' '))
    .join('; ')

const securityHeaders = {
  'Content-Security-Policy': header(policy),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

/**
 * The page where the playground runs a visitor's page (`packages/playground/AGENTS.md`).
 * `sandbox` gives it an opaque origin, even opened on its own:
 * its code can't read the site's cookies, storage or pages, and its requests to the site carry no session.
 */
export const PLAYGROUND_FRAME = '/playground/frame'

const frameHeaders = {
  ...securityHeaders,
  'Content-Security-Policy': `${header(policy)}; sandbox allow-scripts allow-forms`,
}

/** The headers of a response, by its path: the playground's frame runs sandboxed. */
export const findSecurityHeaders = (path: string) =>
  path === PLAYGROUND_FRAME ? frameHeaders : securityHeaders

/**
 * The development server's headers, which let VS Code's preview of a page (`packages/vscode`)
 * show it in a frame of its webview, inside VS Code's window: the site's own pages stay out of others'.
 */
export function findDevelopmentHeaders(path: string) {
  const headers = findSecurityHeaders(path)
  return {
    ...headers,
    'Content-Security-Policy': headers['Content-Security-Policy'].replace(
      "frame-ancestors 'self'",
      "frame-ancestors 'self' vscode-webview: vscode-file:",
    ),
  }
}

/**
 * Sent with the site's files, its scripts, styles and fonts, which hold no one's data:
 * the playground's frame loads them, and the browser counts its opaque origin as another site's.
 */
export const publicFileHeaders = { 'Access-Control-Allow-Origin': '*' }
