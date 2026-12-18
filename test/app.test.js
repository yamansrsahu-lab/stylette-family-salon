'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildApp } = require('../server');
const S = require('../src/shared');

function makeApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stylette-'));
  return buildApp({ logger: false, env: { DATA_DIR: dir, ADMIN_PASSWORD: 'test-password-123', SESSION_SECRET: 'x'.repeat(40), SITE_URL: 'https://salon.test' } });
}
const future = S.addDays(S.todayIST(), 3);
const H = { 'x-requested-with': 'stylette' };

test('public pages render with SEO tags', async () => {
  const app = makeApp();
  for (const url of ['/', '/services', '/offers', '/book', '/contact'].concat(S.CATEGORIES.map((c) => '/services/' + c.slug))) {
    const r = await app.inject(url);
    assert.equal(r.statusCode, 200, url);
    assert.match(r.body, /<title>[^<]+<\/title>/);
    assert.match(r.body, /rel="canonical" href="https:\/\/salon\.test/);
    assert.match(r.body, /"@type":"HairSalon"/);
    assert.equal((r.body.match(/<h1/g) || []).length, 1, 'one h1 on ' + url);
    assert.ok(r.headers['content-security-policy']);
  }
  const sm = await app.inject('/sitemap.xml');
  assert.match(sm.body, /bridal-makeup-raipur/);
  assert.equal((await app.inject('/services/nope')).statusCode, 404);
  await app.close();
});

test('booking flow: validation, create, admin status update with WhatsApp link', async () => {
  const app = makeApp();
  let r = await app.inject({ method: 'POST', url: '/api/bookings', payload: { name: 'A', phone: '123' } });
  assert.equal(r.statusCode, 400);
  assert.ok(r.json().errors.phone);

  r = await app.inject({ method: 'POST', url: '/api/bookings', payload: { name: 'Test Customer', phone: '98765 43210', serviceId: 'haircut', date: future, time: S.TIME_SLOTS[0], notes: 'short hair' } });
  assert.equal(r.statusCode, 201);
  const j = r.json();
  assert.match(j.booking.ref, /^ST-[A-Z0-9]{6}$/);
  assert.match(j.whatsappUrl, /^https:\/\/wa\.me\/\?text=/);
  assert.ok(decodeURIComponent(j.whatsappUrl).includes(j.booking.ref));

  // admin needs login
  assert.equal((await app.inject('/api/admin/data')).statusCode, 401);
  r = await app.inject({ method: 'POST', url: '/api/admin/login', payload: { password: 'wrong' } });
  assert.equal(r.statusCode, 401);
  r = await app.inject({ method: 'POST', url: '/api/admin/login', payload: { password: 'test-password-123' } });
  assert.equal(r.statusCode, 200);
  const cookie = r.headers['set-cookie'].split(';')[0];
  assert.match(r.headers['set-cookie'], /HttpOnly; SameSite=Strict/);

  r = await app.inject({ url: '/api/admin/data', headers: { cookie } });
  const bk = r.json().data.bookings[0];
  assert.equal(bk.phone, '919876543210');

  // CSRF header required for writes
  r = await app.inject({ method: 'PATCH', url: '/api/admin/bookings/' + bk.id, headers: { cookie }, payload: { status: 'confirmed' } });
  assert.equal(r.statusCode, 403);
  r = await app.inject({ method: 'PATCH', url: '/api/admin/bookings/' + bk.id, headers: Object.assign({ cookie }, H), payload: { status: 'confirmed' } });
  assert.equal(r.statusCode, 200);
  assert.equal(r.json().booking.status, 'confirmed');
  assert.match(r.json().whatsappUrl, /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.ok(decodeURIComponent(r.json().whatsappUrl).includes('is confirmed'));

  const csv = await app.inject({ url: '/api/admin/bookings.csv', headers: { cookie } });
  assert.match(csv.body, /Test Customer/);
  await app.close();
});

test('no-JS booking form posts and shows booking number', async () => {
  const app = makeApp();
  const body = new URLSearchParams({ name: 'Form User', phone: '9123456780', serviceId: 'facial', date: future, time: S.TIME_SLOTS[2] }).toString();
  const r = await app.inject({ method: 'POST', url: '/book', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: body });
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /ST-[A-Z0-9]{6}/);
  await app.close();
});

test('admin can manage service cards, offers and settings; public pages reflect it', async () => {
  const app = makeApp();
  const login = await app.inject({ method: 'POST', url: '/api/admin/login', payload: { password: 'test-password-123' } });
  const headers = Object.assign({ cookie: login.headers['set-cookie'].split(';')[0] }, H);

  let r = await app.inject({ method: 'PUT', url: '/api/admin/services/haircut', headers, payload: { category: 'hair', name: 'Haircut and styling', description: 'Cut', price: 299, priceFrom: true, active: true, image: 'photo-1700760934268-8aa0ef52ce0a' } });
  assert.equal(r.statusCode, 200);
  r = await app.inject({ method: 'POST', url: '/api/admin/services', headers, payload: { category: 'men', name: 'Head massage', price: '', active: true } });
  assert.equal(r.statusCode, 200);
  r = await app.inject({ method: 'POST', url: '/api/admin/services', headers, payload: { category: 'men', name: 'Bad', price: 'abc' } });
  assert.equal(r.statusCode, 400);
  r = await app.inject({ method: 'POST', url: '/api/admin/offers', headers, payload: { title: 'Diwali glow offer', description: '20% off facials', active: true, validTill: S.addDays(S.todayIST(), 10) } });
  assert.equal(r.statusCode, 200);
  r = await app.inject({ method: 'PUT', url: '/api/admin/settings', headers, payload: { whatsapp: '9876543210', hours: 'Mon to Sun, 10 AM to 8 PM' } });
  assert.equal(r.json().settings.whatsapp, '919876543210');
  r = await app.inject({ method: 'PUT', url: '/api/admin/settings', headers, payload: { instagram: 'javascript:alert(1)' } });
  assert.equal(r.statusCode, 400);

  const home = await app.inject('/');
  assert.match(home.body, /From ₹299/);
  assert.match(home.body, /Diwali glow offer/);
  assert.match(home.body, /wa\.me\/919876543210/);
  assert.match(home.body, /Mon to Sun, 10 AM to 8 PM/);
  assert.match(home.body, /"price":"299","priceCurrency":"INR"/);

  // upload rejects non-images
  r = await app.inject({ method: 'POST', url: '/api/admin/upload', headers, payload: { dataUrl: 'data:image/png;base64,' + Buffer.from('hello').toString('base64') } });
  assert.equal(r.statusCode, 400);
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  r = await app.inject({ method: 'POST', url: '/api/admin/upload', headers, payload: { dataUrl: 'data:image/png;base64,' + png.toString('base64') } });
  assert.equal(r.statusCode, 200);
  assert.match(r.json().url, /^\/uploads\/[a-f0-9]{16}\.png$/);
  await app.close();
});

test('escapes user input in admin-visible and public output', async () => {
  const app = makeApp();
  const r = await app.inject({ method: 'POST', url: '/book', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: new URLSearchParams({ name: '<script>x</script>', phone: '9123456780', serviceId: 'facial', date: future, time: S.TIME_SLOTS[1] }).toString() });
  assert.ok(!r.body.includes('<script>x</script>'));
  await app.close();
});
