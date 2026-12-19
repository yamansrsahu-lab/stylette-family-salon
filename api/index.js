'use strict';
/*
 * Vercel serverless entry point.
 *
 * vercel.json routes every request (including the bare root "/") to this
 * function, which hands it to the Fastify app built in ../server.js.
 * server.js's app.listen() is never called here (require.main !== module).
 *
 * DEMO ONLY: Vercel has no persistent disk. This app stores bookings, admin
 * edits and uploaded photos under DATA_DIR, which defaults to the OS temp dir
 * here and is wiped on every cold start. Data does NOT persist on Vercel. For a
 * real deployment that keeps bookings, use a host with a persistent disk (see
 * README: Render / Railway / a VPS).
 */
const os = require('os');
const path = require('path');

const VERSION = 'v16 node=' + process.version;

if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = path.join(os.tmpdir(), 'stylette-data');
}

let lastError = null;
process.on('uncaughtException', (e) => { lastError = e; });
process.on('unhandledRejection', (e) => { lastError = e; });

let app = null;
let ready = Promise.resolve();
let initError = null;

try {
  const { buildApp } = require('../server.js');
  app = buildApp({ logger: false });
  ready = app.ready();
  ready.catch((e) => { initError = initError || e; });
} catch (e) {
  initError = e;
}

function fail(res, label, err) {
  if (res.headersSent) return;
  res.statusCode = 500;
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  res.end(label + '\n\n' + ((err && err.stack) || String(err)));
}

module.exports = async (req, res) => {
  if (req.url === '/__version') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(VERSION + (initError ? '\nINIT_ERROR: ' + ((initError && initError.message) || initError) : '\ninit: ok'));
    return;
  }

  try {
    await ready;
  } catch (e) {
    initError = initError || e;
  }
  if (initError) return fail(res, 'INIT ERROR', initError);

  await new Promise((resolve) => {
    let settled = false;
    const finish = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(); } };
    const timer = setTimeout(() => {
      fail(res, 'TIMEOUT: response did not finish in 9s (url=' + req.url + ')', lastError || new Error('no finish/close event'));
      finish();
    }, 9000);
    res.on('finish', finish);
    res.on('close', finish);
    res.on('error', (e) => { lastError = e; fail(res, 'RESPONSE ERROR', e); finish(); });
    try {
      app.server.emit('request', req, res);
    } catch (e) {
      lastError = e;
      fail(res, 'EMIT ERROR', e);
      finish();
    }
  });
};
