// burntout.app: the site's own files come from the Worker's static assets (see wrangler.jsonc).
// This code runs only when no asset matches the address:
//   - "/" and folder addresses get their index.html (html_handling is "none" so every .html address stays as it was on GitHub Pages);
//   - the two files over Cloudflare's 25 MiB asset limit come from the R2 bucket burntout-files, with byte ranges so video can seek;
//   - so does the circuits' music, /music/<course>/<code>.webm (listed in cardio/course-music.js), kept out of the repo;
//   - /api/ is the server (worker/api.js): accounts, sign-in, the coach board's locked copy, and the move from github.io.

import {api, nightly} from './api.js';

const BIG = {
  '/media/proworkouts-trailer.mp4': 'video/mp4',
  '/voice/model.tar.gz': 'application/gzip'
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return api(req, env, ctx);
    const type = BIG[url.pathname];
    if (type) return big(req, env, url.pathname.slice(1), type);
    if (/^\/music\/[a-z]+\/[0-9a-z]+\.webm$/.test(url.pathname)) return big(req, env, url.pathname.slice(1), 'audio/webm');
    if (url.pathname.endsWith('/')) {
      const idx = new URL(url.pathname + 'index.html', url);
      const res = await env.ASSETS.fetch(new Request(idx, req));
      if (res.status !== 404) return res;
    }
    return env.ASSETS.fetch(req);
  },
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(nightly(env));
  }
};

async function big(req, env, key, type) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', {status: 405, headers: {allow: 'GET, HEAD'}});
  }
  let obj;
  try {
    obj = req.method === 'HEAD'
      ? await env.FILES.head(key)
      : await env.FILES.get(key, {range: req.headers, onlyIf: req.headers});
  } catch (e) {
    return new Response('Range not satisfiable', {status: 416});
  }
  if (!obj) return new Response('Not found', {status: 404});

  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('content-type', type);
  h.set('etag', obj.httpEtag);
  h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=86400');

  if (req.method === 'HEAD') {
    h.set('content-length', String(obj.size));
    return new Response(null, {status: 200, headers: h});
  }
  // a failed If-None-Match / If-Match comes back as an object with no body
  if (!('body' in obj) || !obj.body) {
    return new Response(null, {status: req.headers.has('if-none-match') ? 304 : 412, headers: h});
  }
  const r = req.headers.has('range') ? obj.range : null;
  if (r) {
    const start = 'suffix' in r && r.suffix !== undefined ? obj.size - r.suffix : (r.offset || 0);
    const len = r.length !== undefined ? r.length : obj.size - start;
    h.set('content-range', `bytes ${start}-${start + len - 1}/${obj.size}`);
    h.set('content-length', String(len));
    return new Response(obj.body, {status: 206, headers: h});
  }
  h.set('content-length', String(obj.size));
  return new Response(obj.body, {status: 200, headers: h});
}
