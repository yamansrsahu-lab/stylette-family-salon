'use strict';
/*
 * Vercel serverless entry point.
 *
 * Vercel runs this app as a serverless function, not a long-running server, so
 * server.js's app.listen() is never called here (require.main !== module).
 * We just build the Fastify app once and let it handle each request.
 *
 * IMPORTANT (demo only): Vercel's filesystem is read-only except the OS temp
 * dir, and temp storage is wiped between cold starts and not shared across
 * instances. This app stores bookings, admin edits and uploaded photos under
 * DATA_DIR, so on Vercel that data does NOT persist. For a real deployment that
 * keeps bookings, use a host with a persistent disk (Render, Railway, a VPS) as
 * described in the README.
 */
const os = require('os');
const path = require('path');

if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = path.join(os.tmpdir(), 'stylette-data');
}

const { buildApp } = require('../server.js');

const app = buildApp({ logger: false });
const ready = app.ready();

module.exports = async (req, res) => {
  await ready;
  app.server.emit('request', req, res);
};
