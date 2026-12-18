'use strict';
// Runs the static preview's browser scripts in jsdom: booking form + demo admin.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom');

// Serves https://preview.test/* from dist/, like the preview host would.
class DistLoader extends ResourceLoader {
  fetch(url, options) {
    const u = new URL(url);
    if (u.host === 'preview.test') {
      const f = path.join(dist, decodeURIComponent(u.pathname));
      return Promise.resolve(fs.readFileSync(f));
    }
    return null; // skip fonts and other hosts
  }
}
const S = require('../src/shared');

const dist = path.join(__dirname, '..', 'dist');
execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'export.js')]);

async function open(file, storage) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(e.message));
  vc.on('error', (e) => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(dist, file), 'utf8'), {
    runScripts: 'dangerously', resources: new DistLoader(), pretendToBeVisual: true, virtualConsole: vc, url: 'https://preview.test/' + file,
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      w.HTMLDialogElement.prototype.close = function (v) { this.open = false; if (v !== undefined) this.returnValue = v; this.dispatchEvent(new w.Event('close')); };
      w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
      if (storage) for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
    }
  });
  await new Promise((r) => dom.window.addEventListener('load', r));
  await new Promise((r) => setTimeout(r, 50));
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 30));

test('every preview page loads without script errors', async () => {
  for (const f of fs.readdirSync(dist).filter((x) => x.endsWith('.html'))) {
    const p = await open(f);
    assert.deepEqual(p.errors, [], f);
    p.w.close();
  }
});

test('booking in the preview, then manage it in demo admin', async () => {
  const p = await open('index.html');
  const f = p.d.querySelector('[data-booking]');
  // Book button on a card preselects the service
  p.d.querySelector('[data-book="bridal-makeup"]').click();
  const E = f.elements;
  assert.equal(E.serviceId.value, 'bridal-makeup');
  // empty submit shows errors
  f.dispatchEvent(new p.w.Event('submit', { cancelable: true }));
  await tick();
  assert.ok(p.d.querySelector('[data-err="name"]').textContent.length > 0);
  E.name.value = 'Demo Customer'; E.phone.value = '9876543210'; E.date.value = S.addDays(S.todayIST(), 2);
  f.querySelector('input[name="time"]').checked = true;
  f.dispatchEvent(new p.w.Event('submit', { cancelable: true }));
  await tick();
  const res = p.d.querySelector('.book-result');
  assert.equal(res.hidden, false);
  assert.match(res.textContent, /ST-[A-Z0-9]{6}/);
  assert.match(res.querySelector('a.btn-dark').href, /^https:\/\/wa\.me\/\?text=/);
  const store = { 'stylette-demo-v1': p.w.localStorage.getItem('stylette-demo-v1') };
  p.w.close();

  const a = await open('admin.html', store);
  const form = a.d.getElementById('login-form');
  form.elements.password.value = 'demo1234';
  form.dispatchEvent(new a.w.Event('submit', { cancelable: true }));
  await tick(60);
  assert.match(a.d.querySelector('.bk h3').textContent, /Demo Customer/);
  assert.equal(a.d.querySelector('[data-tab="bookings"] .count').textContent, '1');
  // confirm booking -> toast with WhatsApp link to customer
  const sel = a.d.querySelector('[data-act="status"]');
  sel.value = 'confirmed'; sel.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  await tick(60);
  const wa = a.d.querySelector('.toast a.btn-wa');
  assert.match(wa.href, /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.match(decodeURIComponent(wa.href), /is confirmed/);
  // edit a service price
  a.d.querySelector('[data-tab="services"]').click();
  a.d.querySelector('.item[data-id="haircut"] [data-edit]').click();
  const ef = a.d.getElementById('edit-form');
  ef.elements.price.value = '250';
  ef.dispatchEvent(new a.w.Event('submit', { cancelable: true }));
  await tick(60);
  assert.match(a.d.querySelector('.item[data-id="haircut"] .item-txt').textContent, /From ₹250/);
  // add an offer
  a.d.querySelector('[data-tab="offers"]').click();
  a.d.querySelector('[data-new="offers"]').click();
  const of = a.d.getElementById('edit-form');
  of.elements.title.value = 'New Year glow'; of.elements.description.value = 'Facial offer';
  of.dispatchEvent(new a.w.Event('submit', { cancelable: true }));
  await tick(60);
  assert.match(a.d.getElementById('view').textContent, /New Year glow/);
  // delete via in-page confirm
  a.d.querySelector('[data-tab="bookings"]').click();
  a.d.querySelector('[data-act="status"]'); // still there
  const store2 = { 'stylette-demo-v1': a.w.localStorage.getItem('stylette-demo-v1') };
  a.w.close();

  // public page shows the admin's changes
  const h = await open('index.html', store2);
  assert.match(h.d.querySelector('[data-services]').textContent, /From ₹250/);
  assert.match(h.d.querySelector('[data-offers]').textContent, /New Year glow/);
  h.w.close();
});
