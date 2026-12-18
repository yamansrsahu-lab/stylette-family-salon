'use strict';
/*
 * Vercel serverless entry point (diagnostic build).
 */
const os = require('os');
const path = require('path');

const VERSION = 'v6-diag';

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
  // Capture any route error and return its stack instead of crashing.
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
  if (req.url === '/__realhome') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    try {
      await ready;
      const r = await app.inject({ method: 'GET', url: '/', headers: { host: req.headers.host || 'x' } });
      res.end('INJECT / -> HTTP ' + r.statusCode + ' len=' + (r.rawPayload ? r.rawPayload.length : 0) + '\n\n' +
        (r.statusCode >= 400 ? String(r.payload).slice(0, 3000) : 'OK (route works in-process)'));
    } catch (e) {
      res.end('INJECT THREW:\n' + ((e && e.stack) || String(e)));
    }
    return;
  }
  if (req.url === '/__home') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    try {
      const V = require('../src/views');
      const { seedData } = require('../src/seed');
      const data = seedData();
      const ctx = { mode: 'server', links: V.makeLinks('server'), siteUrl: 'http://x', placeholders: true, data, query: {} };
      const out = V.homePage(ctx);
      res.end('HOME OK len=' + out.length);
    } catch (e) {
      res.end('HOME THREW:\n' + ((e && e.stack) || String(e)));
    }
    return;
  }
  if (req.url === '/__version') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(
      VERSION +
      (initError ? '\nINIT_ERROR:\n' + ((initError && initError.stack) || String(initError)) : '\ninit: ok') +
      (lastError ? '\n\nLAST_ERROR:\n' + ((lastError && lastError.stack) || String(lastError)) : '\nlast_error: none')
    );
    return;
  }
  try {
    if (initError) throw initError;
    await ready;
    app.server.emit('request', req, res);
  } catch (e) {
    lastError = e;
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('HANDLER ERROR\n\n' + ((e && e.stack) || String(e)));
  }
};
