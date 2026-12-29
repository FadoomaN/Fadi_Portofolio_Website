/**
 * Only scripts that this server put in the page may run, and scripts those load.
 * `blob:` workers and images leave room for canvas and WebGL work.
 */
export function contentSecurityPolicy(nonce: string, supabaseUrl: string, isDevelopment = false) {
  const supabase = new URL(supabaseUrl);
  const directives = {
    'default-src': ["'self'"],
    // Browsers that know 'strict-dynamic' ignore the listed addresses; older ones use them.
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      'https://challenges.cloudflare.com',
      ...(isDevelopment ? ["'unsafe-eval'"] : []),
    ],
    // Formatted text and the image position editor use style attributes, which cannot carry a nonce.
    'style-src': ["'self'", "'unsafe-inline'"],
    // Editors accept images from any https address.
    'img-src': ["'self'", 'data:', 'blob:', 'https:', supabase.origin],
    'media-src': ["'self'", 'blob:', 'https:', supabase.origin],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", supabase.origin, ...(isDevelopment ? ['ws:'] : [])],
    'worker-src': ["'self'", 'blob:'],
    'frame-src': ['https://challenges.cloudflare.com'],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
}
