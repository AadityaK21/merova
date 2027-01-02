// POST /api/foundry with an access code; a valid one gets the Foundry prompt back as plain text.
// This repository is public, so neither the prompt nor the codes are in it. Both come from private settings at the host, made by scripts/codes.mjs.
import { timingSafeEqual } from 'node:crypto';
import { fingerprint } from './_codes.js';

// Cloudflare takes at most 5 KB per setting, so a long one is cut up: NAME, NAME_2, NAME_3 and so on
const setting = name => { let all = '', part; for (let i = 1; (part = process.env[i > 1 ? `${name}_${i}` : name]); i++) all += part; return all; };
const answer = (status, text, more) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', ...more } });

export default {
  async fetch(request) {
    if (request.method !== 'POST') return answer(405, 'Open merova.app/foundry and enter an access code there.', { Allow: 'POST' });
    if (Number(request.headers.get('content-length')) > 500) return answer(413, 'That is too long to be an access code.');
    const prompt = Buffer.from(setting('FOUNDRY_PROMPT_BASE64'), 'base64').toString('utf8'), codes = setting('FOUNDRY_CODES').split(/[\s,]+/).filter(c => /^[0-9a-f]{64}$/.test(c)).map(c => Buffer.from(c, 'hex'));
    if (!prompt || !codes.length) { console.error('Foundry is closed: FOUNDRY_PROMPT_BASE64 or FOUNDRY_CODES is not set.'); return answer(503, "Codes can't be checked right now. Please try again later."); }
    const body = await request.text(); if (body.length > 500) return answer(413, 'That is too long to be an access code.');
    const given = fingerprint(new URLSearchParams(body).get('code') || ''); let valid = false;
    for (const c of codes) if (timingSafeEqual(c, given)) valid = true; // always looks at every code, so the time taken gives nothing away
    return valid ? answer(200, prompt) : answer(403, "That code doesn't work. Go back, check it and try again.");
  },
};
