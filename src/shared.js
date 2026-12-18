/*
 * Shared code used by the server (Node) and the browser (public site + admin).
 * Keep it dependency-free. Loaded in the browser as /assets/shared.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StyletteShared = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Optional hook: the static preview swaps stock photo ids for local files.
  const self = { localImg: null };

  const CATEGORIES = [
    {
      key: 'hair',
      name: 'Hair',
      slug: 'hair-salon-mowa-raipur',
      label: 'Hair salon',
      title: 'Hair Salon in Mowa, Raipur: Haircut, Colour, Hair Spa | Stylette',
      h1: 'Hair salon in Mowa, Raipur',
      description: 'Haircuts, hair colour, hair spa and smoothening at Stylette Family Salon, Chandra Square, near Reliance Smart, Mowa, Raipur. Book online and get your confirmation on WhatsApp.',
      intro: 'Looking for a hair salon in Mowa, Raipur? Stylette Family Salon at Chandra Square, near Reliance Smart, Dubey Colony, does haircuts, hair colour, hair spa and smoothening for women, men and kids. Pick a service, choose a day, and the salon confirms your slot on WhatsApp.',
      image: 'photo-1700760934268-8aa0ef52ce0a'
    },
    {
      key: 'skin',
      name: 'Skin & Beauty',
      slug: 'beauty-parlour-mowa-raipur',
      label: 'Beauty parlour',
      title: 'Beauty Parlour in Mowa, Raipur: Facial, Waxing, Threading | Stylette',
      h1: 'Beauty parlour in Mowa, Raipur',
      description: 'Facials, cleanups, waxing and threading at Stylette Family Salon, a beauty parlour in Mowa, Raipur near Reliance Smart, Dubey Colony. Book your slot online.',
      intro: 'Stylette is a beauty parlour in Mowa, Raipur for everyday skin care: facials, cleanups, waxing and threading. The salon is on the ground floor of Chandra Square, near Reliance Smart in Dubey Colony, so it is easy to drop in from Vidhan Sabha Road, Avanti Vihar and nearby areas.',
      image: 'photo-1570172619644-dfd03ed5d881'
    },
    {
      key: 'bridal',
      name: 'Bridal & Makeup',
      slug: 'bridal-makeup-raipur',
      label: 'Bridal makeup',
      title: 'Bridal Makeup in Raipur: Bridal, Party & Pre-Bridal | Stylette Mowa',
      h1: 'Bridal makeup in Raipur',
      description: 'Bridal makeup, party makeup and pre-bridal care at Stylette Family Salon, Mowa, Raipur. Ask for bridal package prices and book your trial online or on WhatsApp.',
      intro: 'Planning your wedding look? Stylette Family Salon in Mowa, Raipur does bridal makeup, party makeup for the family, and pre-bridal care in the weeks before the big day. Share your dates and outfit, and the salon will send package details and confirm your trial on WhatsApp.',
      image: 'photo-1610173827043-9db50e0d8ef9'
    },
    {
      key: 'men',
      name: "Men's Grooming",
      slug: 'mens-salon-mowa-raipur',
      label: "Men's salon",
      title: "Men's Salon in Mowa, Raipur: Haircut & Beard | Stylette",
      h1: "Men's salon in Mowa, Raipur",
      description: "Men's haircuts, beard trims and grooming at Stylette Family Salon, Mowa, Raipur. A family salon near Reliance Smart, Dubey Colony. Book online.",
      intro: "Stylette is a family salon, so men can get a haircut or beard trim in the same visit as the rest of the family. Book a time online and skip the wait at Chandra Square, near Reliance Smart, Mowa.",
      image: 'photo-1503951914875-452162b0f3f1'
    },
    {
      key: 'nails',
      name: 'Hands & Feet',
      slug: 'manicure-pedicure-mowa-raipur',
      label: 'Manicure & pedicure',
      title: 'Manicure & Pedicure in Mowa, Raipur | Stylette Family Salon',
      h1: 'Manicure and pedicure in Mowa, Raipur',
      description: 'Manicure and pedicure at Stylette Family Salon, Chandra Square, Mowa, Raipur. Book online and get your confirmation on WhatsApp.',
      intro: 'Add a manicure or pedicure to your salon visit, or book one on its own. Stylette Family Salon is at Chandra Square, near Reliance Smart, Mowa, Raipur.',
      image: 'photo-1632345031435-8727f6897d53'
    }
  ];

  const TIME_SLOTS = ['Morning (before 12 PM)', 'Afternoon (12 to 4 PM)', 'Evening (after 4 PM)'];

  const STATUSES = {
    pending: { label: 'New', tone: 'amber' },
    confirmed: { label: 'Confirmed', tone: 'green' },
    completed: { label: 'Completed', tone: 'blue' },
    cancelled: { label: 'Cancelled', tone: 'red' }
  };

  const DEFAULT_TEMPLATES = {
    salonNew: 'Hi Stylette Family Salon, I just booked on your website.\nBooking ref: {ref}\nName: {name}\nService: {service}\nDate: {date}\nTime: {time}{notesLine}',
    pending: 'Hi {name}, we have received your booking {ref} for {service} on {date} ({time}). We will confirm your slot shortly. - Stylette Family Salon, Mowa',
    confirmed: 'Hi {name}, your booking {ref} for {service} on {date} ({time}) is confirmed. See you at Shop 5, Chandra Square, near Reliance Smart, Mowa, Raipur. - Stylette Family Salon',
    completed: 'Hi {name}, thank you for visiting Stylette Family Salon today. If you liked our service, a Google review helps us a lot: {reviewLink}',
    cancelled: 'Hi {name}, your booking {ref} for {service} on {date} has been cancelled. Reply here to pick a new time. - Stylette Family Salon'
  };

  // ---------- helpers ----------
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function img(id, w, h) {
    if (!id) return '';
    if (self.localImg && /^photo-/.test(id)) return self.localImg(id, w, h);
    if (/^(https?:)?\//.test(id) || id.startsWith('assets/') || id.startsWith('data:image/')) return id; // own uploaded photo
    let u = 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&q=72&w=' + (w || 800);
    if (h) u += '&h=' + h;
    return u;
  }

  function formatPrice(p) {
    if (p === null || p === undefined || p === '') return '';
    const n = Number(p);
    if (!isFinite(n)) return '';
    return '₹' + n.toLocaleString('en-IN');
  }

  function priceLabel(s) {
    const f = formatPrice(s.price);
    if (!f) return 'Ask for price';
    return (s.priceFrom ? 'From ' : '') + f;
  }

  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  // Normalises an Indian mobile number to 91XXXXXXXXXX, or '' when invalid.
  function normalisePhone(v) {
    let d = digits(v);
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    if (!/^[6-9]\d{9}$/.test(d)) return '';
    return '91' + d;
  }

  function prettyPhone(v) {
    const n = normalisePhone(v);
    if (!n) return String(v || '');
    const d = n.slice(2);
    return '+91 ' + d.slice(0, 5) + ' ' + d.slice(5);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const p = String(iso).split('-').map(Number);
    if (p.length !== 3) return iso;
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  // Today's date in India (YYYY-MM-DD), regardless of server time zone.
  function todayIST(now) {
    const t = new Date((now || Date.now()) + 5.5 * 3600 * 1000);
    return t.toISOString().slice(0, 10);
  }

  function addDays(iso, n) {
    const p = iso.split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.toISOString().slice(0, 10);
  }

  function fill(tpl, data) {
    return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (data[k] !== undefined ? data[k] : m));
  }

  function bookingVars(b, settings) {
    return {
      ref: b.ref,
      name: b.name,
      service: b.serviceName,
      date: formatDate(b.date),
      time: b.time,
      phone: prettyPhone(b.phone),
      notesLine: b.notes ? '\nNotes: ' + b.notes : '',
      reviewLink: reviewLink(settings)
    };
  }

  function reviewLink(settings) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((settings && settings.mapsQuery) || 'Stylette Family Salon Mowa Raipur');
  }

  // wa.me click-to-chat link. With no number, WhatsApp lets the user pick the chat.
  function waLink(number, text) {
    const n = digits(number);
    return 'https://wa.me/' + (n || '') + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  function salonMessage(b, settings) {
    const t = (settings && settings.templates && settings.templates.salonNew) || DEFAULT_TEMPLATES.salonNew;
    return fill(t, bookingVars(b, settings));
  }

  function statusMessage(b, settings, status) {
    const key = status || b.status;
    const t = (settings && settings.templates && settings.templates[key]) || DEFAULT_TEMPLATES[key] || '';
    return fill(t, bookingVars(b, settings));
  }

  // ---------- validation (same rules on server and in the browser demo) ----------
  function validateBooking(input, services, now) {
    const errors = {};
    const name = String(input.name || '').trim().replace(/\s+/g, ' ');
    const phone = normalisePhone(input.phone);
    const service = (services || []).find((s) => s.id === input.serviceId && s.active);
    const date = String(input.date || '');
    const time = String(input.time || '');
    const notes = String(input.notes || '').trim().slice(0, 300);
    const today = todayIST(now);

    if (name.length < 2 || name.length > 60) errors.name = 'Please enter your name.';
    if (!phone) errors.phone = 'Please enter a 10-digit mobile number.';
    if (!service) errors.serviceId = 'Please pick a service.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > addDays(today, 90)) errors.date = 'Please pick a date within the next 90 days.';
    if (TIME_SLOTS.indexOf(time) === -1) errors.time = 'Please pick a time.';
    if (input.company) errors.form = 'Could not send. Please try again.'; // honeypot

    return {
      ok: Object.keys(errors).length === 0,
      errors,
      value: { name, phone, serviceId: service && service.id, serviceName: service && service.name, date, time, notes }
    };
  }

  function makeRef() {
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    const buf = new Uint8Array(6);
    (typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : require('crypto').webcrypto).getRandomValues(buf);
    for (let i = 0; i < 6; i++) s += a[buf[i] % a.length];
    return 'ST-' + s;
  }

  // ---------- card templates (server render + browser re-render) ----------
  function serviceCard(s, opts) {
    opts = opts || {};
    const base = opts.bookHref || '#book';
    const q = 'service=' + encodeURIComponent(s.id);
    const bookHref = base.charAt(0) === '#' ? '?' + q + base : base + (base.indexOf('?') > -1 ? '&' : '?') + q;
    const ph = opts.placeholders && (s.price === null || s.price === undefined || s.price === '') ? '<span class="ph" title="Price to confirm with the salon">price to confirm</span>' : '';
    return '<article class="svc reveal" data-cat="' + esc(s.category) + '">' +
      '<div class="svc-img"><img loading="lazy" decoding="async" width="600" height="420" src="' + esc(img(s.image, 600, 420)) + '" alt="' + esc(s.imageAlt || s.name) + '"></div>' +
      '<div class="svc-body"><h3>' + esc(s.name) + '</h3>' +
      '<p>' + esc(s.description) + '</p>' +
      '<div class="svc-foot"><span class="price">' + esc(priceLabel(s)) + (s.duration ? ' <small>· ' + esc(s.duration) + '</small>' : '') + '</span>' + ph +
      '<a class="btn-mini" href="' + esc(bookHref) + '" data-book="' + esc(s.id) + '" aria-label="Book ' + esc(s.name) + '">Book <span aria-hidden="true">→</span></a></div></div></article>';
  }

  function offerCard(o, opts) {
    opts = opts || {};
    const valid = o.validTill ? '<span class="offer-valid">Valid till ' + esc(formatDate(o.validTill)) + '</span>' : '';
    const badge = o.sample && opts.placeholders ? '<span class="ph">sample offer, replace in admin</span>' : '';
    return '<article class="offer reveal">' +
      (o.image ? '<img loading="lazy" decoding="async" width="480" height="320" src="' + esc(img(o.image, 480, 320)) + '" alt="">' : '') +
      '<div class="offer-body">' + (o.tag ? '<span class="offer-tag">' + esc(o.tag) + '</span>' : '') +
      '<h3>' + esc(o.title) + '</h3><p>' + esc(o.description) + '</p>' +
      '<div class="offer-foot">' + valid + badge + '<a class="btn-mini" href="' + esc(opts.bookHref || '#book') + '">Claim <span aria-hidden="true">→</span></a></div></div></article>';
  }

  function activeOffers(offers, now) {
    const today = todayIST(now);
    return (offers || []).filter((o) => o.active && (!o.validTill || o.validTill >= today)).sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  function activeServices(services, cat) {
    return (services || []).filter((s) => s.active && (!cat || s.category === cat)).sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  return Object.assign(self, {
    CATEGORIES, TIME_SLOTS, STATUSES, DEFAULT_TEMPLATES,
    esc, img, formatPrice, priceLabel, digits, normalisePhone, prettyPhone, formatDate, todayIST, addDays,
    fill, waLink, salonMessage, statusMessage, reviewLink, validateBooking, makeRef,
    serviceCard, offerCard, activeOffers, activeServices
  });
});
