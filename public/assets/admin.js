/* Stylette admin panel: bookings, service/price cards, offers, settings. */
(function () {
  'use strict';
  var S = window.StyletteShared;
  var API = window.StyletteAPI;
  var cfg = window.StyletteConfig || {};
  var app = document.getElementById('admin-app');
  var state = { tab: 'bookings', data: null, cloud: false, filter: { status: 'active', q: '', when: 'all' } };
  var esc = S.esc;

  function icon(p) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  var I = {
    cal: icon('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    grid: icon('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
    tag: icon('<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    gear: icon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    chat: icon('<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.2A8.5 8.5 0 1 1 20.5 11.6z"/>'),
    phone: icon('<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 12l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    out: icon('<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>'),
    ext: icon('<path d="M7 17 17 7M8 7h9v9"/>'),
    trash: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    edit: icon('<path d="M4 20h4L19 9l-4-4L4 16z"/>')
  };

  // ---------- helpers ----------
  function toast(html, ms) {
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = html;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    var close = function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); };
    t.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
    setTimeout(close, ms || 4000);
  }
  function askConfirm(msg, yes) {
    return new Promise(function (resolve) {
      var d = document.createElement('dialog');
      d.className = 'dlg dlg-sm';
      d.innerHTML = '<form method="dialog" class="dlg-form"><h2>Are you sure?</h2><p>' + esc(msg) + '</p><footer><button class="btn-outline" value="no">Cancel</button><button class="btn-dark danger-btn" value="yes">' + esc(yes || 'Delete') + '</button></footer></form>';
      document.body.appendChild(d);
      d.addEventListener('close', function () { resolve(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
    });
  }
  function err(r) { toast('<span>' + esc(r.error || 'Something went wrong.') + '</span>', 5000); }
  function siteLink() { return cfg.site || '/'; }
  function catName(k) { var c = S.CATEGORIES.find(function (x) { return x.key === k; }); return c ? c.name : k; }

  // ---------- boot ----------
  function boot() {
    API.adminData().then(function (r) {
      if (r.ok) { state.data = r.data; state.cloud = !!r.cloudWhatsApp; renderShell(); }
      else renderLogin();
    });
  }

  function renderLogin(msg) {
    app.innerHTML = '<div class="login"><form class="login-card glass" id="login-form">' +
      '<a class="brand" href="' + esc(siteLink()) + '"><span class="mono">S<em>t</em></span><span class="brand-name">Stylette<small>Admin</small></span></a>' +
      '<h1>Welcome back</h1><p class="muted">Manage bookings, service cards and offers.</p>' +
      '<label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required>' +
      (API.mode === 'demo' ? '<p class="hint">Preview mode: the password is <b>' + esc(API.demoPassword) + '</b>. Changes stay in this browser only.</p>' : '') +
      '<p class="form-err" role="alert">' + esc(msg || '') + '</p>' +
      '<button class="btn-dark" type="submit">Log in</button></form></div>';
    var f = document.getElementById('login-form');
    f.elements.password.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      API.login(f.elements.password.value).then(function (r) { if (r.ok) boot(); else renderLogin(r.error); });
    });
  }

  function renderShell() {
    var tabs = [['bookings', 'Bookings', I.cal], ['services', 'Service cards', I.grid], ['offers', 'Offers', I.tag], ['settings', 'Settings', I.gear]];
    var newCount = state.data.bookings.filter(function (b) { return b.status === 'pending'; }).length;
    app.innerHTML = '<div class="shell">' +
      '<aside class="side glass"><a class="brand" href="' + esc(siteLink()) + '"><span class="mono">S<em>t</em></span><span class="brand-name">Stylette<small>Admin</small></span></a>' +
      '<nav class="side-nav">' + tabs.map(function (t) {
        return '<button type="button" data-tab="' + t[0] + '" class="' + (state.tab === t[0] ? 'on' : '') + '">' + t[2] + '<span>' + t[1] + '</span>' + (t[0] === 'bookings' && newCount ? '<b class="count">' + newCount + '</b>' : '') + '</button>';
      }).join('') + '</nav>' +
      '<div class="side-foot"><a href="' + esc(siteLink()) + '" target="_blank" rel="noopener">' + I.ext + '<span>View site</span></a><button type="button" data-logout>' + I.out + '<span>Log out</span></button></div></aside>' +
      '<main class="main" id="main">' + (API.mode === 'demo' ? '<div class="demo-note">Preview mode: data is saved in this browser only. On the real server it is saved for the salon. <button type="button" data-reset>Reset demo data</button></div>' : '') +
      '<div id="view"></div></main></div>' +
      '<dialog id="dlg" class="dlg"></dialog>';
    document.title = (newCount ? '(' + newCount + ') ' : '') + 'Admin | Stylette';
    renderView();
  }

  function renderView() {
    var v = document.getElementById('view');
    if (state.tab === 'bookings') v.innerHTML = viewBookings();
    else if (state.tab === 'services') v.innerHTML = viewServices();
    else if (state.tab === 'offers') v.innerHTML = viewOffers();
    else v.innerHTML = viewSettings();
  }

  // ---------- bookings ----------
  function filteredBookings() {
    var f = state.filter; var today = S.todayIST(); var q = f.q.trim().toLowerCase();
    return state.data.bookings.filter(function (b) {
      if (f.status === 'active' && (b.status === 'completed' || b.status === 'cancelled')) return false;
      if (f.status !== 'active' && f.status !== 'all' && b.status !== f.status) return false;
      if (f.when === 'today' && b.date !== today) return false;
      if (f.when === 'upcoming' && b.date < today) return false;
      if (f.when === 'past' && b.date >= today) return false;
      if (q && (b.name + ' ' + b.phone + ' ' + b.ref + ' ' + b.serviceName).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : (a.date < b.date ? -1 : 1); });
  }

  function viewBookings() {
    var all = state.data.bookings; var today = S.todayIST();
    var stats = [
      ['New', all.filter(function (b) { return b.status === 'pending'; }).length, 'amber'],
      ['Today', all.filter(function (b) { return b.date === today && b.status !== 'cancelled'; }).length, 'dark'],
      ['Upcoming', all.filter(function (b) { return b.date >= today && (b.status === 'pending' || b.status === 'confirmed'); }).length, 'green'],
      ['All time', all.length, 'plain']
    ];
    var list = filteredBookings();
    var f = state.filter;
    return '<header class="view-head"><div><span class="kicker">Bookings</span><h1>Appointments</h1></div>' +
      '<div class="head-actions">' + (API.csvUrl ? '<a class="btn-outline" href="' + esc(API.csvUrl()) + '">Export CSV</a>' : '') + '<button class="btn-outline" type="button" data-refresh>Refresh</button></div></header>' +
      '<div class="stat-row">' + stats.map(function (s) { return '<div class="stat-card glass tone-' + s[2] + '"><strong>' + s[1] + '</strong><span>' + s[0] + '</span></div>'; }).join('') + '</div>' +
      (state.cloud ? '' : '<p class="info">WhatsApp updates open WhatsApp with the message ready to send. To send them automatically, add the WhatsApp Cloud API keys on the server (see README).</p>') +
      '<div class="filters glass"><input type="search" placeholder="Search name, phone, ref" value="' + esc(f.q) + '" data-f="q" aria-label="Search bookings">' +
      '<select data-f="status" aria-label="Status"><option value="active">Open (new + confirmed)</option><option value="all">All statuses</option>' + Object.keys(S.STATUSES).map(function (k) { return '<option value="' + k + '">' + S.STATUSES[k].label + '</option>'; }).join('') + '</select>' +
      '<select data-f="when" aria-label="Date"><option value="all">Any date</option><option value="today">Today</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></div>' +
      '<div class="bk-list">' + (list.length ? list.map(bookingCard).join('') : '<div class="empty glass">No bookings here yet. New website bookings show up here automatically.</div>') + '</div>';
  }

  function bookingCard(b) {
    var st = S.STATUSES[b.status] || S.STATUSES.pending;
    return '<article class="bk glass" data-id="' + esc(b.id) + '">' +
      '<div class="bk-main"><div class="bk-top"><span class="pill tone-' + st.tone + '">' + st.label + '</span><span class="ref">' + esc(b.ref) + '</span></div>' +
      '<h3>' + esc(b.name) + '</h3>' +
      '<p class="bk-svc">' + esc(b.serviceName) + '</p>' +
      '<p class="bk-when">' + I.cal + esc(S.formatDate(b.date)) + ' · ' + esc(b.time) + '</p>' +
      '<p class="bk-phone"><a href="tel:+' + esc(b.phone) + '">' + I.phone + esc(S.prettyPhone(b.phone)) + '</a></p>' +
      (b.notes ? '<p class="bk-notes">“' + esc(b.notes) + '”</p>' : '') + '</div>' +
      '<div class="bk-side">' +
      '<label>Status<select data-act="status">' + Object.keys(S.STATUSES).map(function (k) { return '<option value="' + k + '"' + (k === b.status ? ' selected' : '') + '>' + S.STATUSES[k].label + '</option>'; }).join('') + '</select></label>' +
      '<a class="btn-wa" href="' + esc(S.waLink(b.phone, S.statusMessage(b, state.data.settings))) + '" target="_blank" rel="noopener">' + I.chat + 'WhatsApp update</a>' +
      '<label>Note (only you see this)<input data-act="note" value="' + esc(b.adminNote || '') + '" maxlength="500" placeholder="e.g. asked for Priya"></label>' +
      '<button class="link-danger" type="button" data-act="delete">' + I.trash + 'Delete</button>' +
      '</div></article>';
  }

  // ---------- services ----------
  function viewServices() {
    return '<header class="view-head"><div><span class="kicker">Service cards</span><h1>Services &amp; prices</h1></div>' +
      '<div class="head-actions"><button class="btn-dark" type="button" data-new="services">' + I.plus + 'Add service</button></div></header>' +
      '<p class="info">These cards show on the website with their price. Leave the price empty to show “Ask for price”. Featured cards also show in the home page slider.</p>' +
      S.CATEGORIES.map(function (c) {
        var list = state.data.services.filter(function (s) { return s.category === c.key; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
        return '<section class="group"><h2>' + esc(c.name) + ' <small>' + list.length + '</small></h2><div class="item-list">' +
          (list.length ? list.map(function (s) {
            return '<div class="item glass' + (s.active ? '' : ' off') + '" data-kind="services" data-id="' + esc(s.id) + '">' +
              '<img src="' + esc(S.img(s.image, 160, 160)) + '" alt="" width="64" height="64" loading="lazy">' +
              '<div class="item-txt"><strong>' + esc(s.name) + '</strong><span>' + esc(S.priceLabel(s)) + (s.duration ? ' · ' + esc(s.duration) : '') + '</span></div>' +
              '<label class="tgl" title="Show on website"><input type="checkbox" data-toggle="active"' + (s.active ? ' checked' : '') + '><span>Live</span></label>' +
              '<label class="tgl" title="Show in home slider"><input type="checkbox" data-toggle="featured"' + (s.featured ? ' checked' : '') + '><span>Featured</span></label>' +
              '<button type="button" class="icon-btn" data-edit aria-label="Edit ' + esc(s.name) + '">' + I.edit + '</button>' +
              '<button type="button" class="icon-btn danger" data-del aria-label="Delete ' + esc(s.name) + '">' + I.trash + '</button></div>';
          }).join('') : '<p class="muted">No services in this category.</p>') + '</div></section>';
      }).join('');
  }

  // ---------- offers ----------
  function viewOffers() {
    var list = state.data.offers.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    var today = S.todayIST();
    return '<header class="view-head"><div><span class="kicker">Offers</span><h1>Offers</h1></div>' +
      '<div class="head-actions"><button class="btn-dark" type="button" data-new="offers">' + I.plus + 'Add offer</button></div></header>' +
      '<p class="info">Live offers show on the home page and the Offers page. Offers past their end date hide by themselves.</p>' +
      '<div class="item-list">' + (list.length ? list.map(function (o) {
        var expired = o.validTill && o.validTill < today;
        return '<div class="item glass' + (o.active && !expired ? '' : ' off') + '" data-kind="offers" data-id="' + esc(o.id) + '">' +
          (o.image ? '<img src="' + esc(S.img(o.image, 160, 160)) + '" alt="" width="64" height="64" loading="lazy">' : '<span class="noimg"></span>') +
          '<div class="item-txt"><strong>' + esc(o.title) + (o.sample ? ' <span class="pill tone-amber">Sample</span>' : '') + '</strong><span>' + (o.validTill ? (expired ? 'Ended ' : 'Till ') + esc(S.formatDate(o.validTill)) : 'No end date') + '</span></div>' +
          '<label class="tgl"><input type="checkbox" data-toggle="active"' + (o.active ? ' checked' : '') + '><span>Live</span></label>' +
          '<button type="button" class="icon-btn" data-edit aria-label="Edit offer">' + I.edit + '</button>' +
          '<button type="button" class="icon-btn danger" data-del aria-label="Delete offer">' + I.trash + '</button></div>';
      }).join('') : '<div class="empty glass">No offers yet.</div>') + '</div>';
  }

  // ---------- edit dialog ----------
  function openEditor(kind, item) {
    var isNew = !item; item = item || (kind === 'services' ? { category: 'hair', active: true, priceFrom: true, featured: false, order: 0, price: null } : { active: true, order: 0 });
    var dlg = document.getElementById('dlg');
    var f;
    if (kind === 'services') {
      f = '<label>Category<select name="category">' + S.CATEGORIES.map(function (c) { return '<option value="' + c.key + '"' + (c.key === item.category ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<label>Service name<input name="name" required maxlength="80" value="' + esc(item.name || '') + '"></label>' +
        '<label class="full">Short description<textarea name="description" rows="3" maxlength="300">' + esc(item.description || '') + '</textarea></label>' +
        '<label>Price in ₹ (empty = Ask for price)<input name="price" type="number" min="0" step="1" inputmode="numeric" value="' + (item.price === null || item.price === undefined ? '' : esc(item.price)) + '"></label>' +
        '<label>Duration (optional)<input name="duration" maxlength="40" placeholder="e.g. 45 min" value="' + esc(item.duration || '') + '"></label>' +
        '<label class="check"><input type="checkbox" name="priceFrom"' + (item.priceFrom ? ' checked' : '') + '>Show as “From ₹…”</label>' +
        '<label class="check"><input type="checkbox" name="featured"' + (item.featured ? ' checked' : '') + '>Featured on home page</label>' +
        '<label class="check"><input type="checkbox" name="active"' + (item.active ? ' checked' : '') + '>Live on website</label>' +
        '<label>Order (smaller shows first)<input name="order" type="number" value="' + esc(item.order || 0) + '"></label>';
    } else {
      f = '<label>Offer title<input name="title" required maxlength="80" value="' + esc(item.title || '') + '"></label>' +
        '<label>Small label (optional)<input name="tag" maxlength="30" placeholder="e.g. Festive offer" value="' + esc(item.tag || '') + '"></label>' +
        '<label class="full">Details<textarea name="description" rows="3" maxlength="300">' + esc(item.description || '') + '</textarea></label>' +
        '<label>Valid till (optional)<input name="validTill" type="date" value="' + esc(item.validTill || '') + '"></label>' +
        '<label>Order<input name="order" type="number" value="' + esc(item.order || 0) + '"></label>' +
        '<label class="check"><input type="checkbox" name="active"' + (item.active ? ' checked' : '') + '>Live on website</label>';
    }
    dlg.innerHTML = '<form method="dialog" class="dlg-form" id="edit-form"><header><h2>' + (isNew ? 'Add ' : 'Edit ') + (kind === 'services' ? 'service' : 'offer') + '</h2><button type="button" class="icon-btn" data-close-dlg aria-label="Close">✕</button></header>' +
      '<div class="dlg-grid">' + f +
      '<div class="full photo-row"><img id="ph-prev" src="' + esc(item.image ? S.img(item.image, 300, 200) : '') + '" alt=""' + (item.image ? '' : ' hidden') + '>' +
      '<div><label>Photo<input type="file" accept="image/jpeg,image/png,image/webp" id="ph-file"></label><small class="muted">Use the salon\'s own photo where possible. JPG, PNG or WebP.</small></div></div>' +
      '<input type="hidden" name="image" value="' + esc(item.image || '') + '"></div>' +
      '<p class="form-err" role="alert"></p>' +
      '<footer><button type="button" class="btn-outline" data-close-dlg>Cancel</button><button class="btn-dark" type="submit">Save</button></footer></form>';
    dlg.showModal();
    var form = document.getElementById('edit-form');
    form.addEventListener('click', function (e) { if (e.target.closest('[data-close-dlg]')) dlg.close(); });
    document.getElementById('ph-file').addEventListener('change', function (e) {
      var file = e.target.files[0]; if (!file) return;
      resizeImage(file, 1400).then(function (dataUrl) { return API.upload(dataUrl); }).then(function (r) {
        if (!r.ok) { form.querySelector('.form-err').textContent = r.error; return; }
        form.elements.image.value = r.url; var p = document.getElementById('ph-prev'); p.src = S.img(r.url, 300, 200); p.hidden = false;
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var out = { id: item.id };
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        out[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      });
      if (kind === 'services') { out.price = out.price === '' ? null : Number(out.price); out.imageAlt = out.name; }
      out.order = Number(out.order) || 0;
      if (isNew) delete out.id;
      var merged = Object.assign({}, item, out);
      API.saveItem(kind, merged).then(function (r) {
        if (!r.ok) { form.querySelector('.form-err').textContent = r.error || 'Could not save.'; return; }
        dlg.close(); toast('Saved. The website shows it now.'); reload();
      });
    });
  }

  // Shrink big phone photos before upload.
  function resizeImage(file, max) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var im = new Image();
        im.onload = function () {
          var scale = Math.min(1, max / Math.max(im.width, im.height));
          var c = document.createElement('canvas'); c.width = Math.round(im.width * scale); c.height = Math.round(im.height * scale);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', API.mode === 'demo' ? 0.7 : 0.85));
        };
        im.onerror = reject; im.src = r.result;
      };
      r.onerror = reject; r.readAsDataURL(file);
    });
  }

  // ---------- settings ----------
  function viewSettings() {
    var s = state.data.settings; var t = s.templates || S.DEFAULT_TEMPLATES;
    var tpl = [['salonNew', 'Customer → salon (new booking)'], ['pending', 'Status: New'], ['confirmed', 'Status: Confirmed'], ['completed', 'Status: Completed (asks for a review)'], ['cancelled', 'Status: Cancelled']];
    return '<header class="view-head"><div><span class="kicker">Settings</span><h1>Salon details</h1></div></header>' +
      '<form id="settings-form" class="glass settings">' +
      '<h2>WhatsApp</h2><div class="grid2">' +
      '<label>Salon WhatsApp number (with 91)<input name="whatsapp" inputmode="numeric" placeholder="e.g. 9198XXXXXXXX" value="' + esc(s.whatsapp || '') + '"><small>New bookings are sent to this number. Leave empty and customers pick the chat themselves.</small></label>' +
      '<div class="note-box">' + (state.cloud ? 'Automatic WhatsApp (Cloud API) is ON.' : 'Automatic WhatsApp (Cloud API) is OFF. Buttons open WhatsApp with the message ready.') + '</div></div>' +
      '<h2>Contact and timings</h2><div class="grid2">' +
      '<label>Phone (as shown)<input name="phone" value="' + esc(s.phone || '') + '"></label>' +
      '<label>Phone for call button<input name="phoneTel" value="' + esc(s.phoneTel || '') + '"></label>' +
      '<label class="full">Timings<input name="hours" placeholder="e.g. Mon to Sun, 10 AM to 8:30 PM" value="' + esc(s.hours || '') + '"></label>' +
      '<label class="full">Nearby areas<input name="nearby" value="' + esc(s.nearby || '') + '"></label>' +
      '<label>Instagram link<input name="instagram" placeholder="https://instagram.com/..." value="' + esc(s.instagram || '') + '"></label>' +
      '<label>Facebook link<input name="facebook" placeholder="https://facebook.com/..." value="' + esc(s.facebook || '') + '"></label>' +
      '<label>Google rating<input name="rating" type="number" step="0.1" min="0" max="5" value="' + esc(s.rating) + '"></label>' +
      '<label>Google review count<input name="reviewCount" type="number" min="0" value="' + esc(s.reviewCount) + '"></label></div>' +
      '<h2>WhatsApp messages</h2><p class="muted small">You can use {name}, {ref}, {service}, {date}, {time}, {phone} and {reviewLink}.</p>' +
      tpl.map(function (x) { return '<label class="full">' + x[1] + '<textarea rows="3" data-tpl="' + x[0] + '">' + esc(t[x[0]] || '') + '</textarea></label>'; }).join('') +
      '<p class="form-err" role="alert"></p><div class="form-actions"><button class="btn-dark" type="submit">Save settings</button></div></form>';
  }

  // ---------- data reload ----------
  function reload() {
    return API.adminData().then(function (r) {
      if (!r.ok) { if (r.status === 401) return renderLogin('Session ended. Please log in again.'); return err(r); }
      state.data = r.data; state.cloud = !!r.cloudWhatsApp;
      var newCount = state.data.bookings.filter(function (b) { return b.status === 'pending'; }).length;
      var c = app.querySelector('[data-tab="bookings"] .count');
      if (newCount && !c) { var btn = app.querySelector('[data-tab="bookings"]'); btn && btn.insertAdjacentHTML('beforeend', '<b class="count">' + newCount + '</b>'); }
      else if (c) { if (newCount) c.textContent = newCount; else c.remove(); }
      document.title = (newCount ? '(' + newCount + ') ' : '') + 'Admin | Stylette';
      renderView();
    });
  }

  // ---------- events ----------
  app.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-tab]'))) { state.tab = t.getAttribute('data-tab'); renderShell(); return; }
    if (e.target.closest('[data-logout]')) { API.logout().then(function () { renderLogin(); }); return; }
    if (e.target.closest('[data-refresh]')) { reload().then(function () { toast('Up to date.'); }); return; }
    if (e.target.closest('[data-reset]')) { askConfirm('Reset all demo data in this browser?', 'Reset').then(function (y) { if (y) { API.reset(); reload(); } }); return; }
    if ((t = e.target.closest('[data-new]'))) { openEditor(t.getAttribute('data-new')); return; }
    var row = e.target.closest('.item');
    if (row && e.target.closest('[data-edit]')) {
      var kind = row.getAttribute('data-kind'); var it = state.data[kind].find(function (x) { return x.id === row.getAttribute('data-id'); });
      openEditor(kind, it); return;
    }
    if (row && e.target.closest('[data-del]')) {
      askConfirm('Delete this from the website? This cannot be undone.').then(function (y) {
        if (y) API.deleteItem(row.getAttribute('data-kind'), row.getAttribute('data-id')).then(function (r) { if (r.ok) { toast('Deleted.'); reload(); } else err(r); });
      });
      return;
    }
    var card = e.target.closest('.bk');
    if (card && e.target.closest('[data-act="delete"]')) {
      askConfirm('Delete this booking? This cannot be undone.').then(function (y) {
        if (y) API.deleteBooking(card.getAttribute('data-id')).then(function (r) { if (r.ok) { toast('Booking deleted.'); reload(); } else err(r); });
      });
    }
  });

  app.addEventListener('change', function (e) {
    var el = e.target;
    if (el.matches('[data-f]')) { state.filter[el.getAttribute('data-f')] = el.value; renderView(); return; }
    if (el.matches('[data-toggle]')) {
      var row = el.closest('.item'); var kind = row.getAttribute('data-kind');
      var it = state.data[kind].find(function (x) { return x.id === row.getAttribute('data-id'); });
      var patch = Object.assign({}, it); patch[el.getAttribute('data-toggle')] = el.checked;
      API.saveItem(kind, patch).then(function (r) { if (r.ok) { toast('Saved.'); reload(); } else { err(r); reload(); } });
      return;
    }
    var card = el.closest('.bk');
    if (card && el.matches('[data-act="status"]')) {
      API.updateBooking(card.getAttribute('data-id'), { status: el.value }).then(function (r) {
        if (!r.ok) return err(r);
        var auto = r.cloud && r.cloud.sent;
        toast('<span>Status set to <b>' + esc(S.STATUSES[r.booking.status].label) + '</b>.' + (auto ? ' WhatsApp sent to the customer.' : '') + '</span>' +
          (auto ? '' : '<a class="btn-wa" href="' + esc(r.whatsappUrl) + '" target="_blank" rel="noopener" data-close>' + I.chat + 'Send update on WhatsApp</a>'), 12000);
        reload();
      });
    }
    if (card && el.matches('[data-act="note"]')) {
      API.updateBooking(card.getAttribute('data-id'), { adminNote: el.value }).then(function (r) { if (r.ok) toast('Note saved.'); else err(r); });
    }
  });

  app.addEventListener('input', function (e) {
    if (e.target.matches('[data-f="q"]')) {
      state.filter.q = e.target.value;
      clearTimeout(app._qt);
      app._qt = setTimeout(function () { var pos = e.target.selectionStart; renderView(); var s = app.querySelector('[data-f="q"]'); s.focus(); s.setSelectionRange(pos, pos); }, 250);
    }
  });

  app.addEventListener('submit', function (e) {
    if (e.target.id !== 'settings-form') return;
    e.preventDefault();
    var f = e.target; var out = { templates: {} };
    Array.prototype.forEach.call(f.elements, function (el) {
      if (el.getAttribute('data-tpl')) out.templates[el.getAttribute('data-tpl')] = el.value;
      else if (el.name) out[el.name] = el.value;
    });
    API.saveSettings(out).then(function (r) {
      if (!r.ok) { f.querySelector('.form-err').textContent = r.error || 'Could not save.'; return; }
      toast('Settings saved.'); reload();
    });
  });

  // Check for new bookings every 30 seconds while the bookings tab is open.
  setInterval(function () {
    if (state.data && state.tab === 'bookings' && document.visibilityState === 'visible' && !document.querySelector('dialog[open]') && !app.contains(document.activeElement && document.activeElement.matches('input,textarea,select') ? document.activeElement : null)) {
      var before = state.data.bookings.length;
      reload().then(function () { if (state.data && state.data.bookings.length > before) toast('New booking received.'); });
    }
  }, 30000);

  boot();
})();
