/* Data layer: talks to the server API, or (static preview) keeps data in this browser. */
(function () {
  'use strict';
  var S = window.StyletteShared;
  var cfgEl = document.getElementById('st-config');
  var cfg = cfgEl ? JSON.parse(cfgEl.textContent) : { mode: 'server', api: '/api' };
  window.StyletteConfig = cfg;
  if (cfg.localImages) S.localImg = function (id) { return cfg.localImages + id + '.svg'; };

  // ---------- server mode ----------
  function req(method, url, body) {
    var opts = { method: method, headers: { 'X-Requested-With': 'stylette' }, credentials: 'same-origin' };
    if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return fetch(cfg.api + url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok && j.ok === undefined) j.ok = false;
        j.status = r.status;
        return j;
      });
    }).catch(function () { return { ok: false, error: 'Network problem. Please check your connection and try again.', errors: { form: 'Network problem. Please try again.' } }; });
  }

  var server = {
    mode: 'server',
    createBooking: function (input) { return req('POST', '/bookings', input); },
    login: function (pw) { return req('POST', '/admin/login', { password: pw }); },
    logout: function () { return req('POST', '/admin/logout', {}); },
    me: function () { return req('GET', '/admin/me'); },
    adminData: function () { return req('GET', '/admin/data'); },
    updateBooking: function (id, patch) { return req('PATCH', '/admin/bookings/' + encodeURIComponent(id), patch); },
    deleteBooking: function (id) { return req('DELETE', '/admin/bookings/' + encodeURIComponent(id)); },
    saveItem: function (kind, item) {
      return item.id ? req('PUT', '/admin/' + kind + '/' + encodeURIComponent(item.id), item) : req('POST', '/admin/' + kind, item);
    },
    deleteItem: function (kind, id) { return req('DELETE', '/admin/' + kind + '/' + encodeURIComponent(id)); },
    saveSettings: function (s) { return req('PUT', '/admin/settings', s); },
    upload: function (dataUrl) { return req('POST', '/admin/upload', { dataUrl: dataUrl }); },
    csvUrl: function () { return cfg.api + '/admin/bookings.csv'; }
  };

  // ---------- demo mode (static preview) ----------
  var KEY = 'stylette-demo-v1';
  var memory = null;
  var canStore = (function () { try { localStorage.setItem(KEY + '-t', '1'); localStorage.removeItem(KEY + '-t'); return true; } catch (e) { return false; } })();
  function load() {
    if (memory) return memory;
    var d = null;
    if (canStore) { try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; } }
    if (!d && cfg.seed) d = { settings: cfg.seed.settings, services: cfg.seed.services, offers: cfg.seed.offers, bookings: [] };
    memory = d;
    return d;
  }
  function save(d) { memory = d; if (canStore) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage full */ } } }
  function ok(x) { return Promise.resolve(Object.assign({ ok: true }, x || {})); }
  function fail(msg) { return Promise.resolve({ ok: false, error: msg }); }
  function uid(p) { return p + '-' + Math.random().toString(16).slice(2, 12); }
  var loggedIn = false;
  try { loggedIn = sessionStorage.getItem(KEY + '-admin') === '1'; } catch (e) { /* ignore */ }

  var demo = {
    mode: 'demo',
    demoPassword: 'demo1234',
    data: load,
    createBooking: function (input) {
      var d = load();
      var v = S.validateBooking(input, d.services);
      if (!v.ok) return Promise.resolve({ ok: false, errors: v.errors });
      var b = Object.assign({ id: uid('bk'), ref: S.makeRef(), status: 'pending', createdAt: new Date().toISOString(), source: 'website', adminNote: '' }, v.value);
      b.history = [{ at: b.createdAt, status: 'pending', by: 'customer' }];
      d.bookings.unshift(b); save(d);
      return ok({ booking: b, whatsappUrl: S.waLink(d.settings.whatsapp, S.salonMessage(b, d.settings)) });
    },
    login: function (pw) {
      if (pw !== demo.demoPassword) return fail('Wrong password. In this preview the password is ' + demo.demoPassword + '.');
      loggedIn = true; try { sessionStorage.setItem(KEY + '-admin', '1'); } catch (e) { /* ignore */ }
      return ok();
    },
    logout: function () { loggedIn = false; try { sessionStorage.removeItem(KEY + '-admin'); } catch (e) { /* ignore */ } return ok(); },
    me: function () { return loggedIn ? ok({ cloudWhatsApp: false }) : Promise.resolve({ ok: false, status: 401 }); },
    adminData: function () { return loggedIn ? ok({ data: load(), cloudWhatsApp: false }) : Promise.resolve({ ok: false, status: 401 }); },
    updateBooking: function (id, patch) {
      var d = load(); var b = d.bookings.find(function (x) { return x.id === id; });
      if (!b) return fail('Booking not found.');
      var ch = {};
      if (patch.status && patch.status !== b.status) { b.status = patch.status; ch.status = patch.status; }
      if (patch.date) { b.date = patch.date; ch.date = patch.date; }
      if (patch.time) { b.time = patch.time; ch.time = patch.time; }
      if (patch.adminNote !== undefined) b.adminNote = String(patch.adminNote).slice(0, 500);
      if (Object.keys(ch).length) b.history.push(Object.assign({ at: new Date().toISOString(), by: 'admin' }, ch));
      save(d);
      return ok({ booking: b, whatsappUrl: S.waLink(b.phone, S.statusMessage(b, d.settings)) });
    },
    deleteBooking: function (id) { var d = load(); d.bookings = d.bookings.filter(function (x) { return x.id !== id; }); save(d); return ok(); },
    saveItem: function (kind, item) {
      var d = load();
      if (kind === 'services' && (!item.name || String(item.name).trim().length < 2)) return fail('Service name is needed.');
      if (kind === 'offers' && (!item.title || String(item.title).trim().length < 2)) return fail('Offer title is needed.');
      if (kind === 'services') item.price = item.price === '' || item.price === null || item.price === undefined ? null : Math.max(0, Math.round(Number(item.price) || 0));
      if (kind === 'offers') item.sample = false;
      if (item.id) {
        var cur = d[kind].find(function (x) { return x.id === item.id; });
        if (!cur) return fail('Not found.');
        Object.assign(cur, item); save(d); return ok({ item: cur });
      }
      item.id = uid(kind === 'services' ? 'svc' : 'of');
      d[kind].push(item); save(d); return ok({ item: item });
    },
    deleteItem: function (kind, id) { var d = load(); d[kind] = d[kind].filter(function (x) { return x.id !== id; }); save(d); return ok(); },
    saveSettings: function (s) {
      var d = load();
      if (s.whatsapp !== undefined) { var w = S.digits(s.whatsapp); s.whatsapp = w.length === 10 ? '91' + w : w; }
      if (s.templates) s.templates = Object.assign({}, d.settings.templates, s.templates);
      Object.assign(d.settings, s); save(d); return ok({ settings: d.settings });
    },
    upload: function (dataUrl) {
      if (dataUrl.length > 1.5 * 1024 * 1024) return fail('In this preview, photos must be under 1 MB.');
      return ok({ url: dataUrl });
    },
    csvUrl: null,
    reset: function () { memory = null; if (canStore) localStorage.removeItem(KEY); }
  };

  window.StyletteAPI = cfg.mode === 'demo' ? demo : server;
})();
