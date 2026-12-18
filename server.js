'use strict';
/*
 * Stylette Family Salon: server.
 * Public pages are rendered on the server (good for SEO), bookings and admin use a small JSON API.
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Fastify = require('fastify');
const S = require('./src/shared');
const V = require('./src/views');
const { Store, newId } = require('./src/db');
const { createAuth } = require('./src/auth');
const { createWhatsApp } = require('./src/whatsapp');

function loadEnvFile() {
  const f = path.join(__dirname, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function buildApp(opts) {
  opts = opts || {};
  const env = Object.assign({}, process.env, opts.env || {});
  const app = Fastify({
    logger: opts.logger === false ? false : { level: env.LOG_LEVEL || 'info', redact: ['req.headers.cookie', 'req.headers.authorization'] },
    trustProxy: true,
    bodyLimit: 6 * 1024 * 1024
  });

  const dataDir = env.DATA_DIR || path.join(__dirname, 'data');
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const store = new Store(path.join(dataDir, 'db.json')).load();
  const auth = createAuth(env, app.log);
  const wa = createWhatsApp(env, app.log);
  const siteUrl = String(env.SITE_URL || 'http://localhost:' + (env.PORT || 3000)).replace(/\/+$/, '');
  const placeholders = env.SHOW_PLACEHOLDERS !== '0';
  const links = V.makeLinks('server');

  app.decorate('store', store);

  app.register(require('@fastify/formbody'));
  app.register(require('@fastify/static'), { root: path.join(__dirname, 'webroot', 'assets'), prefix: '/assets/', maxAge: '7d' });
  app.register(require('@fastify/static'), { root: uploadsDir, prefix: '/uploads/', decorateReply: false, maxAge: '30d' });

  // ---------- security headers ----------
  const CSP = [
    "default-src 'self'",
    "img-src 'self' data: blob: https://images.unsplash.com",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "script-src 'self'",
    "connect-src 'self'",
    'frame-src https://www.google.com',
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'"
  ].join('; ');
  app.addHook('onSend', async (req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (String(reply.getHeader('content-type') || '').startsWith('text/html')) reply.header('Content-Security-Policy', CSP);
    if (env.NODE_ENV === 'production') reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    return payload;
  });

  // ---------- simple in-memory rate limiter ----------
  const hits = new Map();
  function limited(key, max, windowMs) {
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
    return arr.length > max;
  }

  // ---------- page rendering ----------
  const ctx = (req) => ({ mode: 'server', links, siteUrl, placeholders, data: store.data, query: req.query || {} });
  const html = (reply, body, code) => reply.code(code || 200).type('text/html; charset=utf-8').header('Cache-Control', 'no-cache').send(body);

  app.get('/', (req, reply) => html(reply, V.homePage(ctx(req))));
  app.get('/services', (req, reply) => html(reply, V.servicesPage(ctx(req))));
  app.get('/services/:slug', (req, reply) => {
    const cat = S.CATEGORIES.find((c) => c.slug === req.params.slug);
    if (!cat) return html(reply, V.notFoundPage(ctx(req)), 404);
    return html(reply, V.categoryPage(ctx(req), cat));
  });
  app.get('/offers', (req, reply) => html(reply, V.offersPage(ctx(req))));
  app.get('/book', (req, reply) => html(reply, V.bookPage(ctx(req))));
  app.get('/contact', (req, reply) => html(reply, V.contactPage(ctx(req))));
  app.get('/admin', (req, reply) => html(reply, V.adminPage(ctx(req))));
  app.get('/sitemap.xml', (req, reply) => reply.type('application/xml').send(V.sitemap(ctx(req))));
  app.get('/robots.txt', (req, reply) => reply.type('text/plain').send(V.robots(ctx(req))));
  app.get('/healthz', () => ({ ok: true }));
  app.get('/assets/shared.js', (req, reply) => reply.type('application/javascript').header('Cache-Control', 'public, max-age=3600').send(fs.readFileSync(path.join(__dirname, 'src', 'shared.js'))));

  // ---------- bookings ----------
  async function createBooking(req, input) {
    if (limited('book:' + req.ip, 8, 3600 * 1000)) return { status: 429, errors: { form: 'Too many bookings from this device. Please call the salon.' } };
    const v = S.validateBooking(input, store.services);
    if (!v.ok) return { status: 400, errors: v.errors };
    const b = Object.assign({ id: newId('bk'), ref: S.makeRef(), status: 'pending', createdAt: new Date().toISOString(), source: 'website', adminNote: '' }, v.value);
    b.history = [{ at: b.createdAt, status: 'pending', by: 'customer' }];
    store.bookings.unshift(b);
    await store.save();
    req.log.info({ ref: b.ref }, 'booking created');
    if (wa.enabled) {
      wa.notifySalon(S.salonMessage(b, store.settings)).then(async (r) => {
        b.history.push({ at: new Date().toISOString(), event: 'whatsapp-salon', ok: r.sent, info: r.reason || r.id || '' });
        await store.save();
      });
    }
    return { status: 201, booking: b };
  }

  function publicBooking(b) {
    return { ref: b.ref, name: b.name, serviceName: b.serviceName, date: b.date, time: b.time, status: b.status };
  }

  app.post('/api/bookings', async (req, reply) => {
    const r = await createBooking(req, req.body || {});
    if (r.errors) return reply.code(r.status).send({ ok: false, errors: r.errors });
    return reply.code(201).send({ ok: true, booking: publicBooking(r.booking), whatsappUrl: S.waLink(store.settings.whatsapp, S.salonMessage(r.booking, store.settings)) });
  });

  // No-JavaScript fallback for the booking form.
  app.post('/book', async (req, reply) => {
    const r = await createBooking(req, req.body || {});
    return html(reply, V.thanksPage(ctx(req), r.booking, r.errors), r.errors ? r.status : 200);
  });

  app.get('/api/public', () => store.publicData());

  // ---------- admin ----------
  app.post('/api/admin/login', async (req, reply) => {
    if (limited('login:' + req.ip, 8, 15 * 60 * 1000)) return reply.code(429).send({ ok: false, error: 'Too many attempts. Try again in 15 minutes.' });
    if (!auth.enabled()) return reply.code(503).send({ ok: false, error: 'Admin password is not set on the server (ADMIN_PASSWORD).' });
    const pw = req.body && req.body.password;
    if (!auth.check(pw)) return reply.code(401).send({ ok: false, error: 'Wrong password.' });
    auth.login(reply);
    return { ok: true };
  });

  app.post('/api/admin/logout', async (req, reply) => { auth.logout(reply); return { ok: true }; });

  app.register(async (admin) => {
    admin.addHook('preHandler', async (req, reply) => {
      if (!auth.session(req)) return reply.code(401).send({ ok: false, error: 'Please log in.' });
      if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'stylette') return reply.code(403).send({ ok: false, error: 'Bad request.' });
    });

    admin.get('/me', async () => ({ ok: true, cloudWhatsApp: wa.enabled, autoCustomer: wa.autoCustomer }));
    admin.get('/data', async () => ({ ok: true, data: store.data, cloudWhatsApp: wa.enabled }));

    admin.patch('/bookings/:id', async (req, reply) => {
      const b = store.bookings.find((x) => x.id === req.params.id);
      if (!b) return reply.code(404).send({ ok: false, error: 'Booking not found.' });
      const body = req.body || {};
      const changes = {};
      if (body.status !== undefined) {
        if (!S.STATUSES[body.status]) return reply.code(400).send({ ok: false, error: 'Unknown status.' });
        if (body.status !== b.status) { b.status = body.status; changes.status = body.status; }
      }
      if (body.date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) { b.date = body.date; changes.date = body.date; }
      if (body.time !== undefined && S.TIME_SLOTS.concat([b.time]).includes(body.time)) { b.time = body.time; changes.time = body.time; }
      if (body.adminNote !== undefined) b.adminNote = String(body.adminNote).slice(0, 500);
      if (Object.keys(changes).length) b.history.push(Object.assign({ at: new Date().toISOString(), by: 'admin' }, changes));
      let cloud = null;
      if (changes.status && wa.autoCustomer) {
        cloud = await wa.notifyCustomer(b.phone, S.statusMessage(b, store.settings));
        b.history.push({ at: new Date().toISOString(), event: 'whatsapp-customer', ok: cloud.sent, info: cloud.reason || cloud.id || '' });
      }
      await store.save();
      return { ok: true, booking: b, whatsappUrl: S.waLink(b.phone, S.statusMessage(b, store.settings)), cloud };
    });

    admin.delete('/bookings/:id', async (req, reply) => {
      const i = store.bookings.findIndex((x) => x.id === req.params.id);
      if (i < 0) return reply.code(404).send({ ok: false, error: 'Booking not found.' });
      store.bookings.splice(i, 1);
      await store.save();
      return { ok: true };
    });

    admin.get('/bookings.csv', async (req, reply) => {
      const cols = ['ref', 'status', 'name', 'phone', 'serviceName', 'date', 'time', 'notes', 'adminNote', 'createdAt'];
      const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"';
      const csv = [cols.join(',')].concat(store.bookings.map((b) => cols.map((c) => q(b[c])).join(','))).join('\r\n');
      return reply.type('text/csv; charset=utf-8').header('Content-Disposition', 'attachment; filename="stylette-bookings.csv"').send('\ufeff' + csv);
    });

    // services (the price "cards") and offers share one CRUD helper
    function crud(name, sanitize) {
      admin.post('/' + name, async (req, reply) => {
        const v = sanitize(req.body || {}, null);
        if (v.error) return reply.code(400).send({ ok: false, error: v.error });
        v.item.id = newId(name === 'services' ? 'svc' : 'of');
        store.data[name].push(v.item);
        await store.save();
        return { ok: true, item: v.item };
      });
      admin.put('/' + name + '/:id', async (req, reply) => {
        const cur = store.data[name].find((x) => x.id === req.params.id);
        if (!cur) return reply.code(404).send({ ok: false, error: 'Not found.' });
        const v = sanitize(req.body || {}, cur);
        if (v.error) return reply.code(400).send({ ok: false, error: v.error });
        Object.assign(cur, v.item, { id: cur.id });
        await store.save();
        return { ok: true, item: cur };
      });
      admin.delete('/' + name + '/:id', async (req, reply) => {
        const i = store.data[name].findIndex((x) => x.id === req.params.id);
        if (i < 0) return reply.code(404).send({ ok: false, error: 'Not found.' });
        store.data[name].splice(i, 1);
        await store.save();
        return { ok: true };
      });
    }

    crud('services', sanitizeService);
    crud('offers', sanitizeOffer);

    admin.put('/settings', async (req, reply) => {
      const v = sanitizeSettings(req.body || {}, store.settings);
      if (v.error) return reply.code(400).send({ ok: false, error: v.error });
      Object.assign(store.settings, v.item);
      await store.save();
      return { ok: true, settings: store.settings };
    });

    // Photo upload as a data URL (JPEG/PNG/WebP up to 4 MB). Saved under /uploads.
    admin.post('/upload', async (req, reply) => {
      const m = String((req.body && req.body.dataUrl) || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return reply.code(400).send({ ok: false, error: 'Please upload a JPG, PNG or WebP photo.' });
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 4 * 1024 * 1024) return reply.code(400).send({ ok: false, error: 'Photo is larger than 4 MB.' });
      const magic = buf.subarray(0, 12).toString('hex');
      const okMagic = (m[1] === 'jpeg' && magic.startsWith('ffd8ff')) || (m[1] === 'png' && magic.startsWith('89504e47')) || (m[1] === 'webp' && magic.startsWith('52494646') && magic.slice(16, 24) === '57454250');
      if (!okMagic) return reply.code(400).send({ ok: false, error: 'That file does not look like a photo.' });
      const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
      await fs.promises.writeFile(path.join(uploadsDir, name), buf);
      return { ok: true, url: '/uploads/' + name };
    });
  }, { prefix: '/api/admin' });

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/')) return reply.code(404).send({ ok: false, error: 'Not found.' });
    return html(reply, V.notFoundPage(ctx(req)), 404);
  });

  app.setErrorHandler((err, req, reply) => {
    req.log.error({ err }, 'request failed');
    const code = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    if (req.url.startsWith('/api/')) return reply.code(code).send({ ok: false, error: code === 500 ? 'Something went wrong.' : err.message });
    return reply.code(code).type('text/plain').send(code === 500 ? 'Something went wrong.' : err.message);
  });

  app.addHook('onClose', async () => { await store.queue; });
  return app;
}

// ---------- input sanitizers ----------
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const IMG_RE = /^(photo-[\w-]{6,80}|\/uploads\/[a-f0-9]{16}\.(jpg|png|webp)|https:\/\/[^\s"'<>]{5,500}|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/;
function cleanImage(v, fallback) {
  const s = str(v, 6 * 1024 * 1024);
  if (!s) return fallback || '';
  return IMG_RE.test(s) && !s.startsWith('data:') ? s : null;
}
function cleanPrice(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return isFinite(n) && n >= 0 && n < 1e7 ? Math.round(n) : undefined;
}
function sanitizeService(b, cur) {
  const item = {
    category: str(b.category, 20), name: str(b.name, 80), description: str(b.description, 300),
    price: cleanPrice(b.price), priceFrom: b.priceFrom !== false && b.priceFrom !== 'false',
    duration: str(b.duration, 40), featured: !!b.featured && b.featured !== 'false', active: b.active !== false && b.active !== 'false',
    order: Number(b.order) || 0, image: cleanImage(b.image, cur && cur.image), imageAlt: str(b.imageAlt || b.name, 120)
  };
  if (!S.CATEGORIES.some((c) => c.key === item.category)) return { error: 'Pick a category.' };
  if (item.name.length < 2) return { error: 'Service name is needed.' };
  if (item.price === undefined) return { error: 'Price must be a number in rupees, or empty for "Ask for price".' };
  if (item.image === null) return { error: 'Photo must be an uploaded photo or an https link.' };
  return { item };
}
function sanitizeOffer(b, cur) {
  const item = {
    title: str(b.title, 80), tag: str(b.tag, 30), description: str(b.description, 300),
    validTill: /^\d{4}-\d{2}-\d{2}$/.test(String(b.validTill || '')) ? b.validTill : '',
    active: b.active !== false && b.active !== 'false', sample: false, order: Number(b.order) || 0,
    image: cleanImage(b.image, cur && cur.image)
  };
  if (item.title.length < 2) return { error: 'Offer title is needed.' };
  if (item.image === null) return { error: 'Photo must be an uploaded photo or an https link.' };
  return { item };
}
function sanitizeSettings(b, cur) {
  const item = {};
  const text = { phone: 30, hours: 120, nearby: 200, instagram: 200, facebook: 200, streetAddress: 200, locality: 80, postalCode: 10, mapsQuery: 200 };
  for (const k of Object.keys(text)) if (b[k] !== undefined) item[k] = str(b[k], text[k]);
  if (b.whatsapp !== undefined) {
    const d = S.digits(b.whatsapp);
    if (d && !/^\d{10,15}$/.test(d)) return { error: 'WhatsApp number should be digits with country code, e.g. 919876543210.' };
    item.whatsapp = d.length === 10 ? '91' + d : d;
  }
  if (b.phoneTel !== undefined) item.phoneTel = str(b.phoneTel, 20).replace(/[^\d+]/g, '');
  if (b.rating !== undefined) { const r = Number(b.rating); if (!(r >= 0 && r <= 5)) return { error: 'Rating must be between 0 and 5.' }; item.rating = r; }
  if (b.reviewCount !== undefined) { const r = parseInt(b.reviewCount, 10); if (!(r >= 0)) return { error: 'Review count must be a number.' }; item.reviewCount = r; }
  for (const k of ['instagram', 'facebook']) if (item[k] && !/^https:\/\//.test(item[k])) return { error: 'Social links must start with https://' };
  if (b.templates && typeof b.templates === 'object') {
    item.templates = Object.assign({}, cur.templates);
    for (const k of Object.keys(S.DEFAULT_TEMPLATES)) if (b.templates[k] !== undefined) item.templates[k] = str(b.templates[k], 1000) || S.DEFAULT_TEMPLATES[k];
  }
  return { item };
}

if (require.main === module) {
  loadEnvFile();
  const app = buildApp();
  const port = Number(process.env.PORT || 3000);
  app.listen({ port, host: process.env.HOST || '0.0.0.0' }).catch((e) => { app.log.error(e); process.exit(1); });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, async () => { app.log.info(sig + ' received, closing'); await app.close(); process.exit(0); });
  }
}

module.exports = { buildApp };
