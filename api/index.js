'use strict';
/*
 * Vercel serverless entry point (diagnostic build v7).
 */
const os = require('os');
const path = require('path');

const VERSION = 'v8-diag node=' + process.version + ' platform=' + process.platform;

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
  if (req.url === '/__version') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(VERSION + (initError ? '\nINIT_ERROR:\n' + ((initError && initError.stack) || String(initError)) : '\ninit: ok') +
      (lastError ? '\n\nLAST_ERROR:\n' + ((lastError && lastError.stack) || String(lastError)) : '\nlast_error: none'));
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
