'use strict';
/*
 * Vercel serverless entry point.
 *
 * vercel.json rewrites every request (including the bare root "/") to this
 * function, which hands it to the Fastify app built in ../server.js.
 *
 * Notes for the Vercel runtime:
 *  - The function filesystem is read-only except for /tmp, so the JSON data
 *    store lives under os.tmpdir() unless DATA_DIR is set explicitly.
 *  - The app is built once per cold start and reused across invocations.
 *  - We resolve the handler only after the response has finished so Vercel
 *    does not tear the invocation down mid-response.
 */
const os = require('os');
const path = require('path');
const { buildApp } = require('../server.js');

if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = path.join(os.tmpdir(), 'stylette-data');
}

const app = buildApp({ logger: false });
const ready = app.ready();

module.exports = async (req, res) => {
  try {
    await ready;
    await new Promise((resolve, reject) => {
      res.on('finish', resolve);
      res.on('close', resolve);
      res.on('error', reject);
      app.server.emit('request', req, res);
    });
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Something went wrong.');
    }
  }
};
