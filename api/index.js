'use strict';
/*
 * Vercel serverless entry point (diagnostic build v7).
 */
const os = require('os');
const path = require('path');

const VERSION = 'v13-diag node=' + process.version + ' platform=' + process.platform;

if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = path.join(os.tmpdir(), 'stylette-data');
}

let lastError = null;
process.on('uncaughtException', (e) => { lastError = e; });
process.on('unhandledRejection', (e) => { lastError = e; });

let app;
let ready;
let initError;

try {
  const { buildApp } = require('../server.js');
  app = buildApp({ logger: false });
  app.setErrorHandler((err, req, reply) => {
    lastError = err;
    reply.code(500).type('text/plain; charset=utf-8').send('ROUTE ERROR\n\n' + ((err && err.stack) || String(err)));
  });
  ready = app.ready();
  ready.catch((e) => { initError = e; });
} catch (e) {
  initError = e;
}

module.exports = async (req, res) => {
  // Probe: send N bytes of pure ASCII (no Fastify) to test a size threshold.
  if (req.url.indexOf('/__ascii') === 0) {
    const n = Number((req.url.split('?n=')[1] || '52000')) || 52000;
    const buf = Buffer.alloc(n, 120); // 'x'
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.setHeader('content-length', String(buf.length));
    res.end(buf);
    return;
  }
  // Probe: send first N chars of home as text/html (to find what breaks Vercel's HTML path).
  if (req.url.indexOf('/__htmlprefix') === 0) {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    try {
      await ready;
      const V = require('../src/views');
      const siteUrl = String(process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const ctx = { mode: 'server', links: V.makeLinks('server'), siteUrl, placeholders: process.env.SHOW_PLACEHOLDERS !== '0', data: app.store.data, query: {} };
      const s = V.homePage(ctx);
      const n = Number((req.url.split('?n=')[1] || '52542')) || 52542;
      const buf = Buffer.from(s.slice(0, n), 'utf8');
      res.setHeader('content-length', String(buf.length));
      res.end(buf);
    } catch (e) { try { res.end('<!--err ' + ((e && e.message) || e) + '-->'); } catch (_) {} }
    return;
  }
  // Probe: scan the home HTML for control chars, surrogates and non-ASCII code points.
  if (req.url === '/__homescan' || req.url.indexOf('/__homeprefix') === 0) {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    try {
      await ready;
      const V = require('../src/views');
      const siteUrl = String(process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const ctx = { mode: 'server', links: V.makeLinks('server'), siteUrl, placeholders: process.env.SHOW_PLACEHOLDERS !== '0', data: app.store.data, query: {} };
      const s = V.homePage(ctx);
      if (req.url.indexOf('/__homeprefix') === 0) {
        const n = Number((req.url.split('?n=')[1] || '20000')) || 20000;
        const buf = Buffer.from(s.slice(0, n), 'utf8');
        res.setHeader('content-length', String(buf.length));
        res.end(buf);
        return;
      }
      const weird = [];
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c < 32 && c !== 9 && c !== 10 && c !== 13) weird.push(i + ':ctrl:' + c);
        else if (c >= 0xD800 && c <= 0xDBFF) { const n2 = s.charCodeAt(i + 1); if (!(n2 >= 0xDC00 && n2 <= 0xDFFF)) weird.push(i + ':LONE_HI:' + c.toString(16)); }
        else if (c >= 0xDC00 && c <= 0xDFFF) { const p = s.charCodeAt(i - 1); if (!(p >= 0xD800 && p <= 0xDBFF)) weird.push(i + ':LONE_LO:' + c.toString(16)); }
      }
      const nonascii = {};
      for (const ch of s) { const c = ch.codePointAt(0); if (c > 127) nonascii[c] = (nonascii[c] || 0) + 1; }
      res.end('len=' + s.length + '\nbyteLen=' + Buffer.byteLength(s, 'utf8') + '\nweird(' + weird.length + ')=' + JSON.stringify(weird.slice(0, 80)) + '\nnonasciiCodepoints=' + JSON.stringify(nonascii));
    } catch (e) {
      res.end('SCAN ERROR\n' + ((e && e.stack) || String(e)));
    }
    return;
  }
  if (req.url === '/__version') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(VERSION + (initError ? '\nINIT_ERROR:\n' + ((initError && initError.stack) || String(initError)) : '\ninit: ok') +
      (lastError ? '\n\nLAST_ERROR:\n' + ((lastError && lastError.stack) || String(lastError)) : '\nlast_error: none'));
    return;
  }

  // DIAGNOSTIC: tiny HTML at the bare root, to test whether the root path itself
  // is the problem (vs. the home content). Everything else is unchanged.
  if (req.url === '/' || req.url.indexOf('/?') === 0) {
    const tiny = Buffer.from('<!doctype html><html><head><meta charset="utf-8"><title>root ok</title></head><body>ROOT OK ' + VERSION + '</body></html>', 'utf8');
    res.statusCode = 200;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader('content-length', String(tiny.length));
    res.end(tiny);
    return;
  }

  // DIAGNOSTIC: serve home directly (bypassing Fastify's send) to test whether
  // the crash is in Fastify's response path for the large home payload.
  if ((req.method === 'GET' || req.method === 'HEAD') && (req.url === '/__directhome')) {
    try {
      await ready;
      const V = require('../src/views');
      const siteUrl = String(process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const ctx = { mode: 'server', links: V.makeLinks('server'), siteUrl, placeholders: process.env.SHOW_PLACEHOLDERS !== '0', data: app.store.data, query: {} };
      const buf = Buffer.from(V.homePage(ctx), 'utf8');
      res.statusCode = 200;
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.setHeader('content-length', String(buf.length));
      res.setHeader('cache-control', 'no-cache');
      res.end(buf);
    } catch (e) {
      lastError = e;
      try { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end('DIRECT HOME ERROR\n\n' + ((e && e.stack) || String(e))); } } catch (_) {}
    }
    return;
  }

  try {
    if (initError) throw initError;
    await ready;
    await new Promise((resolve) => {
      let settled = false;
      const finish = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(); } };
      const timer = setTimeout(() => {
        try {
          if (!res.headersSent) { res.statusCode = 504; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end('TIMEOUT: response did not finish in 8s (url=' + req.url + ')'); }
        } catch (_) {}
        finish();
      }, 8000);
      res.on('finish', finish);
      res.on('close', finish);
      res.on('error', (e) => {
        lastError = e;
        try { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end('RES ERROR\n\n' + ((e && e.stack) || String(e))); } } catch (_) {}
        finish();
      });
      try {
        app.server.emit('request', req, res);
      } catch (e) {
        lastError = e;
        try { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end('EMIT SYNC ERROR\n\n' + ((e && e.stack) || String(e))); } } catch (_) {}
        finish();
      }
    });
  } catch (e) {
    lastError = e;
    try { if (!res.headersSent) { res.statusCode = 500; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end('HANDLER ERROR\n\n' + ((e && e.stack) || String(e))); } } catch (_) {}
  }
};
