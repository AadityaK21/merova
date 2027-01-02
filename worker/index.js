// Cloudflare runs this for the addresses in run_worker_first in wrangler.jsonc. Everything else is served straight from dist/.
import foundry from '../api/foundry.js';

// _headers only covers files, so answers made here carry their own
const SAFE = { 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
const safe = r => { const out = new Response(r.body, r); for (const k in SAFE) out.headers.set(k, SAFE[k]); return out; };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/foundry') return safe(await foundry.fetch(request));
    const file = await env.ASSETS.fetch(request);
    return file.status === 404 && url.pathname.startsWith('/work/') ? safe(new Response(null, { status: 307, headers: { Location: '/#work' } })) : file; // pages of the old site
  },
};
