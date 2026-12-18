/* Public site interactions: animations, carousel, tabs, booking form. */
(function () {
  'use strict';
  var S = window.StyletteShared;
  var API = window.StyletteAPI;
  var cfg = window.StyletteConfig || {};
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }

  // ---------- demo preview: show offers/services edited in the demo admin ----------
  if (API.mode === 'demo' && API.data) {
    var d = API.data();
    $$('[data-offers]').forEach(function (box) {
      var list = S.activeOffers(d.offers);
      box.innerHTML = list.length ? list.map(function (o) { return S.offerCard(o, { placeholders: cfg.placeholders, bookHref: cfg.links.book }); }).join('')
        : '<p class="empty">No offers running right now. Ask on WhatsApp about this month\'s deals.</p>';
    });
    $$('[data-services]').forEach(function (box) {
      var cat = box.getAttribute('data-services') || '';
      var href = $('#book') ? '#book' : cfg.links.book;
      box.innerHTML = S.activeServices(d.services, cat).map(function (s) { return S.serviceCard(s, { placeholders: cfg.placeholders, bookHref: href }); }).join('');
    });
    $$('select[name="serviceId"]').forEach(function (sel) {
      var cur = sel.value;
      sel.innerHTML = '<option value="">Choose a service</option>' + S.CATEGORIES.map(function (c) {
        var l = S.activeServices(d.services, c.key);
        return l.length ? '<optgroup label="' + S.esc(c.name) + '">' + l.map(function (s) { return '<option value="' + S.esc(s.id) + '">' + S.esc(s.name) + ' · ' + S.esc(S.priceLabel(s)) + '</option>'; }).join('') + '</optgroup>' : '';
      }).join('');
      sel.value = cur;
    });
    if (d.settings.whatsapp) cfg.whatsapp = d.settings.whatsapp;
  }

  // ---------- reveal on scroll ----------
  var reveals = $$('.reveal');
  reveals.forEach(function (el, i) {
    var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    el.style.setProperty('--d', Math.min(sib, 6) * 0.07 + 's');
  });
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  // ---------- mobile menu ----------
  var menuBtn = $('.menu-btn');
  if (menuBtn) {
    var frame = menuBtn.closest('.frame');
    menuBtn.addEventListener('click', function () {
      var open = frame.classList.toggle('nav-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && frame.classList.contains('nav-open')) { frame.classList.remove('nav-open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
    });
  }

  // ---------- hero parallax ----------
  var heroBg = $('.hero-bg');
  if (heroBg && !reduce) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        var y = Math.min(window.scrollY, 900);
        heroBg.style.translate = '0 ' + (y * 0.18).toFixed(1) + 'px';
        ticking = false;
      });
    }, { passive: true });
  }

  // ---------- featured carousel ----------
  $$('[data-carousel]').forEach(function (car) {
    var slides = $$('.feat-slide', car);
    var dashes = $$('.dashes span', car);
    if (slides.length < 2) { $$('.round', car).forEach(function (b) { b.hidden = true; }); return; }
    var i = 0, timer = null;
    function go(n) {
      slides[i].classList.remove('is-active'); slides[i].setAttribute('aria-hidden', 'true'); dashes[i] && dashes[i].classList.remove('on');
      i = (n + slides.length) % slides.length;
      slides[i].classList.add('is-active'); slides[i].removeAttribute('aria-hidden'); dashes[i] && dashes[i].classList.add('on');
    }
    function play() { if (!reduce) { stop(); timer = setInterval(function () { go(i + 1); }, 5200); } }
    function stop() { if (timer) clearInterval(timer); timer = null; }
    $('[data-next]', car).addEventListener('click', function () { go(i + 1); play(); });
    $('[data-prev]', car).addEventListener('click', function () { go(i - 1); play(); });
    car.addEventListener('mouseenter', stop); car.addEventListener('mouseleave', play);
    car.addEventListener('focusin', stop); car.addEventListener('focusout', play);
    var x0 = null;
    car.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    car.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); play(); }
    });
    play();
  });

  // ---------- count up ----------
  var counters = $$('[data-count]');
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count')); var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
    if (!isFinite(target) || reduce) return;
    var t0 = null, dur = 1400;
    function step(t) {
      if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur); var e = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * e).toFixed(dec); if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); } }); }, { threshold: 0.6 });
    counters.forEach(function (c) { co.observe(c); });
  }

  // ---------- service tabs ----------
  $$('.tabs').forEach(function (tabs) {
    var grid = tabs.parentElement.querySelector('.svc-grid');
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      $$('.tab', tabs).forEach(function (t) { t.classList.toggle('on', t === b); t.setAttribute('aria-selected', t === b ? 'true' : 'false'); });
      var cat = b.getAttribute('data-tab');
      $$('.svc', grid).forEach(function (card) {
        var show = cat === 'all' || card.getAttribute('data-cat') === cat;
        card.classList.toggle('hide', !show);
        if (show) { card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
      });
    });
  });

  // ---------- booking: preselect service ----------
  var form = $('[data-booking]');
  function preselect(id) {
    if (!form || !id) return;
    var sel = form.querySelector('[name="serviceId"]');
    if (sel && sel.querySelector('option[value="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]')) sel.value = id;
  }
  var qs = new URLSearchParams(location.search);
  if (qs.get('service')) preselect(qs.get('service'));
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-book]');
    if (!a || !form) return;
    e.preventDefault();
    preselect(a.getAttribute('data-book'));
    var target = $('#book');
    if (target) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () { var n = form.querySelector('[name="name"]'); n && n.focus({ preventScroll: true }); }, reduce ? 0 : 600);
  });

  // ---------- booking: submit ----------
  if (form) {
    var dateEl = form.querySelector('[name="date"]');
    if (dateEl) { var t = S.todayIST(); dateEl.min = t; dateEl.max = S.addDays(t, 90); }
    var result = form.parentElement.querySelector('.book-result');

    function showErrors(errors) {
      $$('.err', form).forEach(function (e) { e.textContent = ''; });
      $$('.field', form).forEach(function (f) { f.classList.remove('invalid'); });
      var first = null;
      Object.keys(errors || {}).forEach(function (k) {
        var slot = form.querySelector('[data-err="' + k + '"]');
        if (slot) { slot.textContent = errors[k]; var f = slot.closest('.field'); f && f.classList.add('invalid'); if (!first) first = f; }
      });
      if (first) { var inp = first.querySelector('input,select,textarea'); inp && inp.focus(); }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var input = {};
      fd.forEach(function (v, k) { input[k] = v; });
      if (API.mode === 'demo') {
        var local = S.validateBooking(input, API.data().services);
        if (!local.ok) return showErrors(local.errors);
      } else {
        // light client checks; server validates fully
        var errs = {};
        if (String(input.name || '').trim().length < 2) errs.name = 'Please enter your name.';
        if (!S.normalisePhone(input.phone)) errs.phone = 'Please enter a 10-digit mobile number.';
        if (!input.serviceId) errs.serviceId = 'Please pick a service.';
        if (!input.date) errs.date = 'Please pick a date.';
        if (!input.time) errs.time = 'Please pick a time.';
        if (Object.keys(errs).length) return showErrors(errs);
      }
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      API.createBooking(input).then(function (r) {
        btn.disabled = false;
        if (!r.ok) return showErrors(r.errors || { form: r.error || 'Could not book. Please try again or call the salon.' });
        showErrors({});
        var b = r.booking;
        result.innerHTML = '<span class="kicker">Booking received</span>' +
          '<h3>Thank you, ' + S.esc(b.name) + '</h3>' +
          '<p>Your booking number</p><span class="ref">' + S.esc(b.ref) + '</span>' +
          '<p>' + S.esc(b.serviceName) + ' on ' + S.esc(S.formatDate(b.date)) + ', ' + S.esc(b.time) + '.</p>' +
          '<p>Send these details to the salon on WhatsApp so they can confirm faster.</p>' +
          '<a class="btn-dark" href="' + S.esc(r.whatsappUrl) + '" target="_blank" rel="noopener">Send on WhatsApp</a>' +
          '<button type="button" class="link-arrow again">Make another booking →</button>';
        form.hidden = true; result.hidden = false; result.focus();
        result.querySelector('.again').addEventListener('click', function () { form.reset(); form.hidden = false; result.hidden = true; });
      });
    });
  }

  // ---------- map (loads only when asked, keeps the page fast) ----------
  $$('.map[data-map]').forEach(function (m) {
    var btn = m.querySelector('.map-load');
    function load() {
      var f = document.createElement('iframe');
      f.src = m.getAttribute('data-map'); f.title = 'Map to Stylette Family Salon'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
      m.appendChild(f); btn && btn.remove();
    }
    btn && btn.addEventListener('click', load);
  });
})();
