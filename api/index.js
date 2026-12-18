'use strict';
/*
 * Vercel serverless entry point.
 *
 * Vercel runs this app as a serverless function, not a long-running server, so
 * server.js's app.listen() is never called here (require.main !== module).
 *
 * IMPORTANT (demo only): Vercel's filesystem is read-only except the OS temp
 * dir, and temp storage is wiped between cold starts. This app stores bookings,
 * admin edits and uploaded photos under DATA_DIR, so on Vercel that data does
 * NOT persist. For a real deployment use a host with a persistent disk.
 */
const os = require('os');
const path = require('path');

const VERSION = 'v3-diag';

if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = path.join(os.tmpdir(), 'stylette-data');
}

let app;
let ready;
let initError;

try {
  const { buildApp } = require('../server.js');
  app = buildApp({ logger: false });
  ready = app.ready();
  ready.catch((e) => { initError = e; });
} catch (e) {
  initError = e;
}

module.exports = async (req, res) => {
  // Marker route: proves which build is live, independent of the Fastify app.
  if (req.url === '/__version') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(VERSION + (initError ? '\nINIT_ERROR:\n' + ((initError && initError.stack) || String(initError)) : '\ninit: ok'));
    return;
  }
  try {
    if (initError) throw initError;
    await ready;
    app.server.emit('request', req, res);
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('APP ERROR\n\n' + ((e && e.stack) || String(e)));
  }
};
