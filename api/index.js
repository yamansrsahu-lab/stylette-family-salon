'use strict';
/*
 * Vercel serverless entry point.
 *
 * vercel.json rewrites every request (including the bare root "/") to this
 * function, which hands it to the Fastify app built in ../server.js.
 *
 * Vercel runtime notes:
 *  - The filesystem is read-only except for /tmp, so the JSON data store lives
 *    under os.tmpdir() unless DATA_DIR is set explicitly.
 *  - The app is built once per cold start and reused across invocations.
 *  - Cold-start failures are captured (not left as unhandled rejections, which
 *    would crash the whole invocation as FUNCTION_INVOCATION_FAILED) and are
 *    surfaced to the response so the real cause is visible.
 */
const os = require('os');
const path = require('path');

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
  // Attach the catch synchronously so a rejection never goes unhandled.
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
