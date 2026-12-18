'use strict';
/*
 * Vercel serverless entry point.
 *
 * Vercel runs this app as a serverless function, not a long-running server, so
 * server.js's app.listen() is never called here (require.main !== module).
 * We build the Fastify app once and let it handle each request.
 *
 * IMPORTANT (demo only): Vercel's filesystem is read-only except the OS temp
 * dir, and temp storage is wiped between cold starts and not shared across
 * instances. This app stores bookings, admin edits and uploaded photos under
 * DATA_DIR, so on Vercel that data does NOT persist. For a real deployment that
 * keeps bookings, use a host with a persistent disk (Render, Railway, a VPS).
 */
const os = require('os');
const path = require('path');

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
  // Prevent an unhandled rejection; remember the error to report it instead.
  ready.catch((e) => { initError = e; });
} catch (e) {
  initError = e;
}

module.exports = async (req, res) => {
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
