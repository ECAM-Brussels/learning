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

export const securityHeaders = {
  'Content-Security-Policy': Object.entries(policy)
    .map(([directive, sources]) => [directive, ...sources].join(' '))
    .join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}
