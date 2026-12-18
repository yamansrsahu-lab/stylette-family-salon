'use strict';
/*
 * Server-side rendered pages (also used by scripts/export.js for the static preview).
 * mode 'server' -> clean URLs (/services/...), mode 'static' -> flat .html files.
 */
const S = require('./shared');
const CREDITS = require('./credits');
const { esc, img } = S;

const HERO_IMG = 'photo-1626383137804-ff908d2753a2';
const ALT_IMG = 'photo-1600948836101-f9ffda59d250';

// ---------------- routing helpers ----------------
function makeLinks(mode) {
  const st = mode === 'static';
  const p = (server, file) => (st ? file : server);
  return {
    home: p('/', 'index.html'),
    services: p('/services', 'services.html'),
    offers: p('/offers', 'offers.html'),
    book: p('/book', 'book.html'),
    contact: p('/contact', 'contact.html'),
    admin: p('/admin', 'admin.html'),
    cat: (slug) => p('/services/' + slug, slug + '.html'),
    asset: (f) => (st ? 'assets/' + f : '/assets/' + f)
  };
}

const PATHS = {
  home: '/', services: '/services', offers: '/offers', book: '/book', contact: '/contact'
};

// ---------------- icons ----------------
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.5 7.6 3.6 4.5 6.9 4.5c2 0 3.4 1.1 5.1 3 1.7-1.9 3.1-3 5.1-3 3.3 0 5.4 3.1 4.2 6.3C19.5 15.4 12 20 12 20z"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  chat: '<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.2A8.5 8.5 0 1 1 20.5 11.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
  phone: '<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 12l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowUR: '<path d="M7 17 17 7M8 7h9v9"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 5"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 17M8 16.5 20 7"/>',
  sparkle: '<path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
};
function icon(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
}

// ---------------- small parts ----------------
function ph(ctx, text) {
  return ctx.placeholders ? ' <span class="ph">' + esc(text) + '</span>' : '';
}

function waHref(settings, text) {
  return S.waLink(settings.whatsapp, text || 'Hi Stylette Family Salon, I would like to book an appointment.');
}

function jsonLd(obj) {
  return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
}

function salonSchema(ctx) {
  const st = ctx.data.settings;
  const site = ctx.siteUrl;
  const services = S.activeServices(ctx.data.services);
  const o = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    '@id': site + '/#salon',
    name: st.name,
    url: site + '/',
    telephone: st.phoneTel,
    image: img(HERO_IMG, 1200),
    priceRange: '₹₹',
    address: {
      '@type': 'PostalAddress',
      streetAddress: st.streetAddress,
      addressLocality: st.locality,
      addressRegion: st.region,
      postalCode: st.postalCode,
      addressCountry: 'IN'
    },
    hasMap: S.reviewLink(st),
    areaServed: (st.nearby || '').split(',').map((x) => x.trim()).filter(Boolean).concat(['Raipur']),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Salon services',
      itemListElement: services.map((s) => {
        const offer = { '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, description: s.description } };
        if (S.formatPrice(s.price)) { offer.price = String(s.price); offer.priceCurrency = 'INR'; }
        return offer;
      })
    }
  };
  const same = [st.instagram, st.facebook].filter(Boolean);
  if (same.length) o.sameAs = same;
  if (st.openingHoursSpec && st.openingHoursSpec.length) {
    o.openingHoursSpecification = st.openingHoursSpec.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.days, opens: h.opens, closes: h.closes }));
  }
  return o;
}

function breadcrumbs(ctx, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: ctx.siteUrl + it[1] }))
  };
}

function faqSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  };
}

function homeFaqs(st) {
  const addr = st.streetAddress + ', ' + st.locality + ' ' + st.postalCode;
  return [
    { q: 'Where is Stylette Family Salon in Raipur?', a: 'Stylette Family Salon is at ' + addr + ', on the ground floor of Chandra Square near Reliance Smart.' },
    { q: 'How do I book an appointment?', a: 'Pick a service, a day and a time on the booking form on this website. The salon confirms your slot on WhatsApp. You can also call ' + st.phone + '.' },
    { q: 'Is Stylette a salon for the whole family?', a: 'Yes. Stylette is a family salon with hair, skin and makeup services for women, plus haircuts and grooming for men and kids.' },
    { q: 'What does bridal makeup cost at Stylette?', a: 'Bridal makeup prices depend on the look and the services you add, such as a trial or pre-bridal care. Send your wedding date on WhatsApp and the salon will share current packages.' },
    { q: 'What are the salon timings?', a: st.hours ? 'Stylette is open ' + st.hours + '.' : 'Please call ' + st.phone + ' or message on WhatsApp to check today\'s timings.' }
  ];
}

// ---------------- layout ----------------
function head(ctx, meta) {
  const L = ctx.links;
  const canonical = ctx.siteUrl + (meta.path || '/');
  const ogImage = img(meta.image || HERO_IMG, 1200, 630);
  return '<!DOCTYPE html>\n<html lang="en-IN">\n<head>\n' +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
    '<title>' + esc(meta.title) + '</title>\n' +
    '<meta name="description" content="' + esc(meta.description) + '">\n' +
    (meta.noindex ? '<meta name="robots" content="noindex,nofollow">\n' : '<meta name="robots" content="index,follow,max-image-preview:large">\n<link rel="canonical" href="' + esc(canonical) + '">\n') +
    '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Stylette Family Salon">\n' +
    '<meta property="og:title" content="' + esc(meta.ogTitle || meta.title) + '">\n<meta property="og:description" content="' + esc(meta.description) + '">\n' +
    '<meta property="og:url" content="' + esc(canonical) + '">\n<meta property="og:image" content="' + esc(ogImage) + '">\n<meta property="og:locale" content="en_IN">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="geo.region" content="IN-CT">\n<meta name="geo.placename" content="Mowa, Raipur">\n' +
    '<meta name="theme-color" content="#e9e1d6">\n' +
    '<link rel="icon" href="' + L.asset('favicon.svg') + '" type="image/svg+xml">\n' +
    '<link rel="preconnect" href="https://images.unsplash.com">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,500&family=Manrope:wght@400;500;600;700&display=swap">\n' +
    (meta.preload ? '<link rel="preload" as="image" href="' + esc(meta.preload) + '" fetchpriority="high">\n' : '') +
    '<link rel="stylesheet" href="' + L.asset(meta.css || 'style.css') + '">\n' +
    (meta.schema || []).map(jsonLd).join('\n') +
    '\n</head>\n';
}

function config(ctx, extra) {
  const st = ctx.data.settings;
  const cfg = Object.assign({
    mode: ctx.mode === 'static' ? 'demo' : 'server',
    api: '/api',
    whatsapp: st.whatsapp || '',
    placeholders: !!ctx.placeholders,
    links: { book: ctx.links.book, home: ctx.links.home }
  }, extra || {});
  if (ctx.mode === 'static') cfg.localImages = 'images/';
  if (ctx.mode === 'static') cfg.seed = { settings: st, services: ctx.data.services, offers: ctx.data.offers };
  return '<script id="st-config" type="application/json">' + JSON.stringify(cfg).replace(/</g, '\\u003c') + '</script>';
}

function navItems(ctx) {
  const L = ctx.links;
  const bridal = S.CATEGORIES.find((c) => c.key === 'bridal');
  return [
    ['home', 'Home', L.home],
    ['services', 'Services', L.services],
    ['bridal', 'Bridal', L.cat(bridal.slug)],
    ['offers', 'Offers', L.offers],
    ['contact', 'Contact', L.contact]
  ];
}

function topbar(ctx, active) {
  const L = ctx.links;
  const st = ctx.data.settings;
  return '<header class="topbar">' +
    '<a class="brand" href="' + L.home + '" aria-label="Stylette Family Salon, home">' +
    '<span class="mono" aria-hidden="true">S<em>t</em></span><span class="brand-name">Stylette<small>Family Salon</small></span></a>' +
    '<nav class="pill-nav" id="site-nav" aria-label="Main">' +
    navItems(ctx).map((n) => '<a href="' + n[2] + '"' + (n[0] === active ? ' class="active" aria-current="page"' : '') + '>' + n[1] + '</a>').join('') +
    '<a class="nav-book" href="' + L.book + '">Book Appointment</a>' +
    '</nav>' +
    '<div class="top-actions">' +
    '<a class="circle-btn" href="tel:' + esc(st.phoneTel) + '" aria-label="Call ' + esc(st.phone) + '">' + icon('phone') + '</a>' +
    '<a class="cta-pill" href="' + L.book + '"><span>Book Appointment</span><span class="cta-dot">' + icon('arrow') + '</span></a>' +
    '<button class="circle-btn menu-btn" type="button" aria-controls="site-nav" aria-expanded="false" aria-label="Open menu">' + icon('menu', 'i-open') + icon('close', 'i-close') + '</button>' +
    '</div></header>';
}

function rail(ctx, active) {
  const L = ctx.links;
  const st = ctx.data.settings;
  const bridal = S.CATEGORIES.find((c) => c.key === 'bridal');
  const items = [
    ['home', 'Home', L.home, 'home'],
    ['services', 'All services', L.services, 'grid'],
    ['bridal', 'Bridal makeup', L.cat(bridal.slug), 'heart'],
    ['offers', 'Offers', L.offers, 'tag'],
    ['contact', 'Visit us', L.contact, 'pin']
  ];
  return '<aside class="rail" aria-label="Quick links">' +
    '<div class="rail-icons">' + items.map((i) => '<a href="' + i[2] + '" class="rail-link' + (i[0] === active ? ' active' : '') + '" aria-label="' + i[1] + '" data-tip="' + i[1] + '">' + icon(i[3]) + '</a>').join('') + '</div>' +
    '<img class="rail-thumb" src="' + esc(img(ALT_IMG, 120, 120)) + '" width="60" height="60" alt="" loading="lazy">' +
    '<a class="rail-wa" href="' + esc(waHref(st)) + '" target="_blank" rel="noopener"><span class="rail-wa-ic">' + icon('chat') + '</span><span>Chat on WhatsApp</span></a>' +
    '</aside>';
}

function footer(ctx) {
  const L = ctx.links;
  const st = ctx.data.settings;
  const year = new Date().getFullYear();
  const used = new Set(collectImages(ctx));
  const credits = CREDITS.filter((c) => used.has(c[0]));
  return '<footer class="site-footer">' +
    '<div class="foot-grid">' +
    '<div><a class="brand brand-foot" href="' + L.home + '"><span class="mono" aria-hidden="true">S<em>t</em></span><span class="brand-name">Stylette<small>Family Salon</small></span></a>' +
    '<p>Family salon and beauty parlour in Mowa, Raipur. Hair, skin, makeup and grooming for women, men and kids.</p>' +
    '<p class="muted">Serving ' + esc(st.nearby) + ' and nearby areas of Raipur.</p></div>' +
    '<div><h2 class="foot-h">Services</h2><ul>' + S.CATEGORIES.map((c) => '<li><a href="' + L.cat(c.slug) + '">' + esc(c.label) + '</a></li>').join('') + '</ul></div>' +
    '<div><h2 class="foot-h">Visit</h2><address>' + esc(st.streetAddress) + ',<br>' + esc(st.locality) + ', ' + esc(st.region) + ' ' + esc(st.postalCode) + '</address>' +
    '<p><a href="tel:' + esc(st.phoneTel) + '">' + esc(st.phone) + '</a></p>' +
    '<p>' + (st.hours ? esc(st.hours) : 'Timings: call to check' + ph(ctx, 'timings to confirm')) + '</p></div>' +
    '<div><h2 class="foot-h">Quick links</h2><ul><li><a href="' + L.book + '">Book appointment</a></li><li><a href="' + L.offers + '">Offers</a></li><li><a href="' + L.contact + '">Contact and directions</a></li><li><a href="' + esc(S.reviewLink(st)) + '" target="_blank" rel="noopener">Google reviews</a></li></ul></div>' +
    '</div>' +
    '<div class="foot-bottom"><span>© ' + year + ' Stylette Family Salon, Mowa, Raipur</span>' +
    (credits.length && ctx.mode !== 'static' ? '<details class="credits"><summary>Photo credits</summary><p>Stock photos from Unsplash: ' + credits.map((c) => '<a href="https://unsplash.com/@' + esc(c[2]) + '?utm_source=stylette&amp;utm_medium=referral" target="_blank" rel="noopener">' + esc(c[1]) + '</a>').filter((v, i, a) => a.indexOf(v) === i).join(', ') + '.</p></details>' : '') +
    '</div></footer>' +
    '<nav class="mobile-bar" aria-label="Quick actions">' +
    '<a href="tel:' + esc(st.phoneTel) + '">' + icon('phone') + '<span>Call</span></a>' +
    '<a href="' + esc(waHref(st)) + '" target="_blank" rel="noopener">' + icon('chat') + '<span>WhatsApp</span></a>' +
    '<a class="mb-book" href="' + L.book + '">' + icon('calendar') + '<span>Book</span></a>' +
    '</nav>';
}

function collectImages(ctx) {
  return [HERO_IMG, ALT_IMG].concat(ctx.data.services.map((s) => s.image), ctx.data.offers.map((o) => o.image), S.CATEGORIES.map((c) => c.image));
}

function scripts(ctx, list) {
  return list.map((f) => '<script src="' + ctx.links.asset(f) + '" defer></script>').join('\n');
}

function previewBanner(ctx) {
  if (!ctx.placeholders) return '';
  return '<div class="preview-note" role="note">Preview for review. Items marked <span class="ph">like this</span> are placeholders until the salon confirms them.' +
    (ctx.mode === 'static' ? ' Bookings here are saved only in this browser (demo). <a href="' + ctx.links.admin + '">Open demo admin</a>' : '') + '</div>';
}

function page(ctx, meta, body, opts) {
  opts = opts || {};
  return head(ctx, meta) + '<body class="' + (opts.bodyClass || '') + '">\n<a class="skip" href="#main">Skip to content</a>\n' +
    previewBanner(ctx) + body + footer(ctx) + config(ctx, opts.config) + '\n' +
    scripts(ctx, opts.scripts || ['shared.js', 'api.js', 'app.js']) + '\n</body>\n</html>\n';
}

// ---------------- sections ----------------
function heroHome(ctx) {
  const L = ctx.links;
  const st = ctx.data.settings;
  const featured = S.activeServices(ctx.data.services).filter((s) => s.featured).slice(0, 6);
  const catOf = (s) => S.CATEGORIES.find((c) => c.key === s.category) || S.CATEGORIES[0];
  const total = String(featured.length).padStart(2, '0');

  return '<div class="frame hero" id="top">' +
    '<img class="hero-bg" src="' + esc(img(HERO_IMG, 1600)) + '" srcset="' + esc(img(HERO_IMG, 800)) + ' 800w, ' + esc(img(HERO_IMG, 1600)) + ' 1600w, ' + esc(img(HERO_IMG, 2200)) + ' 2200w" sizes="100vw" width="1600" height="1067" alt="Inside a modern hair salon with styling chairs and mirrors" fetchpriority="high">' +
    '<div class="hero-shade" aria-hidden="true"></div>' +
    topbar(ctx, 'home') + rail(ctx, 'home') +
    '<main id="main" class="hero-main">' +
    '<div class="hero-copy">' +
    '<h1><span class="kicker reveal">Family salon in Mowa, Raipur <i></i> Hair <i></i> Skin <i></i> Bridal</span>' +
    '<span class="display reveal">Style That<br>Feels Like <em>You</em></span></h1>' +
    '<p class="lead reveal">Haircuts, colour, facials, grooming and bridal makeup for the whole family, at Chandra Square near Reliance Smart, Mowa.</p>' +
    '<div class="hero-actions reveal"><a class="btn-dark" href="' + L.book + '">Book Appointment ' + icon('arrow') + '</a>' +
    '<a class="btn-ghost" href="' + esc(waHref(st)) + '" target="_blank" rel="noopener"><span class="ring">' + icon('chat') + '</span>Chat on WhatsApp</a></div>' +
    '</div>' +
    '<ul class="tagline reveal" aria-label="What we do"><li>Hair</li><li>Skin</li><li>Bridal</li><li>Grooming</li></ul>' +
    '<div class="hero-cards">' +
    // featured carousel
    '<section class="glass card-feature reveal" aria-roledescription="carousel" aria-label="Featured services" data-carousel>' +
    '<div class="feat-slides">' + featured.map((s, i) =>
      '<div class="feat-slide' + (i === 0 ? ' is-active' : '') + '" data-i="' + i + '"' + (i === 0 ? '' : ' aria-hidden="true"') + '>' +
      '<div class="feat-img"><img src="' + esc(img(s.image, 360, 400)) + '" width="180" height="200" alt="' + esc(s.imageAlt || s.name) + '" loading="' + (i === 0 ? 'eager' : 'lazy') + '"><span class="feat-label">Featured service</span></div>' +
      '<div class="feat-text"><div class="feat-head"><h2>' + esc(s.name) + '</h2><span class="feat-count"><b>' + String(i + 1).padStart(2, '0') + '</b> / ' + total + '</span></div>' +
      '<p>' + esc(s.description) + '</p><a class="link-arrow" href="' + L.cat(catOf(s).slug) + '">View service ' + icon('arrow') + '</a></div></div>').join('') +
    '</div>' +
    '<div class="feat-nav"><div class="dashes" aria-hidden="true">' + featured.map((s, i) => '<span' + (i === 0 ? ' class="on"' : '') + '></span>').join('') + '</div>' +
    '<button class="round" type="button" data-prev aria-label="Previous service">' + icon('arrowL') + '</button><button class="round dark" type="button" data-next aria-label="Next service">' + icon('arrow') + '</button></div>' +
    '</section>' +
    // stats
    '<section class="glass card-stats reveal" aria-label="Salon at a glance">' +
    '<div class="stat">' + icon('star') + '<strong><span data-count="' + esc(st.rating) + '" data-dec="1">' + esc(st.rating) + '</span></strong><span>Google rating' + ph(ctx, 'verify') + '</span></div>' +
    '<div class="stat">' + icon('users') + '<strong><span data-count="' + esc(st.reviewCount) + '">' + esc(st.reviewCount) + '</span>+</strong><span>Google reviews</span></div>' +
    '<div class="stat">' + icon('pin') + '<strong>Mowa</strong><span>Near Reliance Smart</span></div>' +
    '</section>' +
    // dark CTA
    '<a class="card-cta reveal" href="' + L.book + '">' +
    '<span class="cta-top"><img src="' + esc(img('photo-1610173827043-9db50e0d8ef9', 120, 120)) + '" width="56" height="56" alt="" loading="lazy"><span class="cta-round">' + icon('arrowUR') + '</span></span>' +
    '<strong>Book Your Chair Today</strong><span>Pick a service and a time. The salon confirms on WhatsApp.</span><span class="cta-line"><i></i></span></a>' +
    '</div>' +
    '</main></div>';
}

function innerHero(ctx, active, o) {
  return '<div class="frame hero hero-inner">' +
    '<img class="hero-bg" src="' + esc(img(o.image, 1600, 900)) + '" srcset="' + esc(img(o.image, 800, 600)) + ' 800w, ' + esc(img(o.image, 1600, 900)) + ' 1600w" sizes="100vw" width="1600" height="900" alt="' + esc(o.imageAlt || '') + '" fetchpriority="high">' +
    '<div class="hero-shade" aria-hidden="true"></div>' +
    topbar(ctx, active) +
    '<div class="inner-copy">' +
    (o.crumbs ? '<nav class="crumbs reveal" aria-label="Breadcrumb">' + o.crumbs.map((c, i) => (i < o.crumbs.length - 1 ? '<a href="' + c[1] + '">' + esc(c[0]) + '</a><span aria-hidden="true">/</span>' : '<span aria-current="page">' + esc(c[0]) + '</span>')).join('') + '</nav>' : '') +
    '<h1 class="display reveal">' + o.h1 + '</h1>' +
    (o.lead ? '<p class="lead reveal">' + esc(o.lead) + '</p>' : '') +
    (o.actions ? '<div class="hero-actions reveal">' + o.actions + '</div>' : '') +
    '</div></div>';
}

function sectionHead(kicker, title, sub, id) {
  return '<div class="sec-head reveal"><span class="kicker">' + esc(kicker) + '</span><h2' + (id ? ' id="' + id + '"' : '') + '>' + title + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>';
}

function offersSection(ctx, opts) {
  opts = opts || {};
  const offers = S.activeOffers(ctx.data.offers);
  const list = offers.length
    ? offers.map((o) => S.offerCard(o, { placeholders: ctx.placeholders, bookHref: ctx.links.book })).join('')
    : '<p class="empty">No offers running right now. Ask on WhatsApp about this month\'s deals.</p>';
  return '<section class="section" aria-labelledby="offers-h">' +
    sectionHead('Offers', opts.title || 'This month at <em>Stylette</em>', 'Current offers from the salon. Mention the offer when you book.', 'offers-h') +
    '<div class="offer-row" data-offers>' + list + '</div></section>';
}

function servicesSection(ctx) {
  const L = ctx.links;
  const services = S.activeServices(ctx.data.services);
  return '<section class="section" id="services" aria-labelledby="svc-h">' +
    sectionHead('Services', 'Salon services in <em>Mowa, Raipur</em>', 'Pick a category to see what the salon does. Tap Book on any card to choose your time.', 'svc-h') +
    '<div class="tabs reveal" role="tablist" aria-label="Service categories"><button role="tab" class="tab on" aria-selected="true" data-tab="all">All</button>' +
    S.CATEGORIES.map((c) => '<button role="tab" class="tab" aria-selected="false" data-tab="' + c.key + '">' + esc(c.name) + '</button>').join('') + '</div>' +
    '<div class="svc-grid" data-services>' + services.map((s) => S.serviceCard(s, { placeholders: ctx.placeholders, bookHref: L.book })).join('') + '</div>' +
    '<div class="center reveal"><a class="btn-outline" href="' + L.services + '">See all services and prices ' + icon('arrow') + '</a></div></section>';
}

function bridalSection(ctx) {
  const L = ctx.links;
  const bridal = S.CATEGORIES.find((c) => c.key === 'bridal');
  const steps = [
    ['Trial and look planning', 'Talk through your outfit, jewellery and the look you want, then try it before the day.'],
    ['Pre-bridal care', 'Facials, hair spa, waxing and mani-pedi spread over the weeks before the wedding.'],
    ['Wedding-day makeup', 'Bridal makeup and hair styling, timed around your functions.'],
    ['Family and party looks', 'Party makeup and hair for the bride\'s family and friends.']
  ];
  return '<section class="section split" aria-labelledby="bridal-h">' +
    '<div class="split-media reveal"><img loading="lazy" src="' + esc(img('photo-1610173827043-9db50e0d8ef9', 900, 1100)) + '" width="900" height="1100" alt="Bride in a red outfit with gold jewellery">' +
    '<div class="glass float-note"><span class="kicker">Wedding season</span><strong>Ask about bridal dates</strong><a class="link-arrow" href="' + L.cat(bridal.slug) + '">Bridal packages ' + icon('arrow') + '</a></div></div>' +
    '<div class="split-copy">' + sectionHead('Bridal', 'Bridal and party makeup <em>in Raipur</em>', 'From your engagement to the wedding day, plan your look with Stylette. Prices depend on the look and the services you add, so the salon shares packages on WhatsApp.', 'bridal-h') +
    '<ol class="steps">' + steps.map((s, i) => '<li class="reveal"><span class="step-n">0' + (i + 1) + '</span><div><h3>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p></div></li>').join('') + '</ol>' +
    '<div class="reveal"><a class="btn-dark" href="' + L.book + '?service=bridal-makeup">Book a bridal trial ' + icon('arrow') + '</a></div></div></section>';
}

function gallerySection(ctx) {
  const pics = [
    ['photo-1600948836101-f9ffda59d250', 'Salon styling stations with round mirrors'],
    ['photo-1700760934268-8aa0ef52ce0a', 'Stylist giving a haircut'],
    ['photo-1600685890506-593fdf55949b', 'Bride in traditional red attire'],
    ['photo-1570172619644-dfd03ed5d881', 'Facial treatment'],
    ['photo-1503951914875-452162b0f3f1', 'Men\'s grooming'],
    ['photo-1632345031435-8727f6897d53', 'Manicure at the salon']
  ];
  return '<section class="section" aria-labelledby="gal-h">' +
    sectionHead('Gallery', 'A look <em>inside</em>', ctx.placeholders ? 'Stock photos for now. The salon\'s own work goes here.' : '', 'gal-h') +
    '<div class="gallery">' + pics.map((p, i) => '<figure class="g' + i + ' reveal"><img loading="lazy" src="' + esc(img(p[0], 700, 700)) + '" width="700" height="700" alt="' + esc(p[1]) + '"></figure>').join('') + '</div></section>';
}

function reviewsSection(ctx) {
  const st = ctx.data.settings;
  return '<section class="section" aria-labelledby="rev-h"><div class="reviews glass reveal">' +
    '<div class="rev-score"><strong data-count="' + esc(st.rating) + '" data-dec="1">' + esc(st.rating) + '</strong><span class="stars" aria-label="' + esc(st.rating) + ' out of 5">' + icon('star') + icon('star') + icon('star') + icon('star') + icon('star') + '</span><span>from ' + esc(st.reviewCount) + ' Google reviews' + ph(ctx, 'verify before launch') + '</span></div>' +
    '<div class="rev-copy"><span class="kicker">Reviews</span><h2 id="rev-h">Loved by families in <em>Mowa</em></h2><p>Read what customers say on Google, and leave a review after your visit. It helps other families find a salon they can trust.</p>' +
    '<div class="hero-actions"><a class="btn-dark" href="' + esc(S.reviewLink(st)) + '" target="_blank" rel="noopener">Read reviews on Google ' + icon('arrowUR') + '</a></div></div>' +
    '</div></section>';
}

function bookingForm(ctx, preselect) {
  const services = S.activeServices(ctx.data.services);
  const today = S.todayIST();
  const action = ctx.mode === 'static' ? '#' : '/book';
  return '<form class="book-form" method="post" action="' + action + '" data-booking novalidate>' +
    '<div class="field"><label for="bf-name">Your name</label><input id="bf-name" name="name" autocomplete="name" required maxlength="60" placeholder="e.g. Priya Sharma"><small class="err" data-err="name"></small></div>' +
    '<div class="field"><label for="bf-phone">Mobile number (WhatsApp)</label><input id="bf-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" required maxlength="14" placeholder="10-digit mobile"><small class="err" data-err="phone"></small></div>' +
    '<div class="field"><label for="bf-service">Service</label><select id="bf-service" name="serviceId" required><option value="">Choose a service</option>' +
    S.CATEGORIES.map((c) => {
      const list = services.filter((s) => s.category === c.key);
      return list.length ? '<optgroup label="' + esc(c.name) + '">' + list.map((s) => '<option value="' + esc(s.id) + '"' + (s.id === preselect ? ' selected' : '') + '>' + esc(s.name) + ' · ' + esc(S.priceLabel(s)) + '</option>').join('') + '</optgroup>' : '';
    }).join('') + '</select><small class="err" data-err="serviceId"></small></div>' +
    '<div class="field"><label for="bf-date">Day</label><input id="bf-date" name="date" type="date" required min="' + today + '" max="' + S.addDays(today, 90) + '"><small class="err" data-err="date"></small></div>' +
    '<fieldset class="field chips"><legend>Preferred time</legend>' + S.TIME_SLOTS.map((t, i) => '<label class="chip"><input type="radio" name="time" value="' + esc(t) + '"' + (i === 0 ? ' required' : '') + '><span>' + esc(t) + '</span></label>').join('') + '<small class="err" data-err="time"></small></fieldset>' +
    '<div class="field full"><label for="bf-notes">Anything we should know? <span class="muted">(optional)</span></label><textarea id="bf-notes" name="notes" rows="3" maxlength="300" placeholder="e.g. hair length, wedding date, number of people"></textarea></div>' +
    '<div class="hp" aria-hidden="true"><label>Company <input name="company" tabindex="-1" autocomplete="off"></label></div>' +
    '<div class="field full form-foot"><button class="btn-dark" type="submit">Book &amp; get WhatsApp confirmation ' + icon('arrow') + '</button>' +
    '<p class="muted small">The salon confirms your slot on WhatsApp. We use your number only for this booking.</p><small class="err" data-err="form"></small></div>' +
    '</form>' +
    '<div class="book-result glass" hidden aria-live="polite" tabindex="-1"></div>';
}

function bookingSection(ctx, preselect, opts) {
  opts = opts || {};
  const st = ctx.data.settings;
  return '<section class="section" id="book" aria-labelledby="book-h"><div class="book-wrap">' +
    '<div class="book-side reveal">' +
    '<span class="kicker">Book online</span><h2 id="book-h">' + (opts.title || 'Book your <em>visit</em>') + '</h2>' +
    '<p>Choose a service and a time that suits you. You get a booking number straight away, and the salon confirms on WhatsApp.</p>' +
    '<ul class="ticks"><li>' + icon('calendar') + 'Book up to 90 days ahead</li><li>' + icon('chat') + 'Updates on WhatsApp</li><li>' + icon('phone') + 'Or call <a href="tel:' + esc(st.phoneTel) + '">' + esc(st.phone) + '</a></li></ul>' +
    '</div><div class="book-card glass reveal">' + bookingForm(ctx, preselect) + '</div></div></section>';
}

function faqSection(faqs, title) {
  return '<section class="section narrow" aria-labelledby="faq-h">' + sectionHead('Questions', title || 'Good to <em>know</em>', '', 'faq-h') +
    '<div class="faq">' + faqs.map((f) => '<details class="reveal"><summary>' + esc(f.q) + '<span aria-hidden="true">+</span></summary><p>' + esc(f.a) + '</p></details>').join('') + '</div></section>';
}

function visitSection(ctx) {
  const st = ctx.data.settings;
  const q = encodeURIComponent(st.mapsQuery);
  return '<section class="section" id="visit" aria-labelledby="visit-h"><div class="visit glass reveal">' +
    '<div class="visit-copy"><span class="kicker">Visit</span><h2 id="visit-h">Find us in <em>Mowa</em></h2>' +
    '<dl class="visit-list">' +
    '<div>' + icon('pin') + '<dt>Address</dt><dd>' + esc(st.streetAddress) + ', ' + esc(st.locality) + ', ' + esc(st.region) + ' ' + esc(st.postalCode) + '</dd></div>' +
    '<div>' + icon('phone') + '<dt>Phone</dt><dd><a href="tel:' + esc(st.phoneTel) + '">' + esc(st.phone) + '</a></dd></div>' +
    '<div>' + icon('clock') + '<dt>Timings</dt><dd>' + (st.hours ? esc(st.hours) : 'Call or WhatsApp to check' + ph(ctx, 'timings to confirm')) + '</dd></div>' +
    '<div>' + icon('sparkle') + '<dt>Nearby</dt><dd>' + esc(st.nearby) + '</dd></div>' +
    '</dl><div class="hero-actions"><a class="btn-dark" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + q + '" target="_blank" rel="noopener">Get directions ' + icon('arrowUR') + '</a>' +
    '<a class="btn-ghost" href="' + esc(waHref(st)) + '" target="_blank" rel="noopener"><span class="ring">' + icon('chat') + '</span>WhatsApp</a></div></div>' +
    (ctx.mode === 'static'
      ? '<div class="map"><a class="map-load" href="' + esc(S.reviewLink(st)) + '" target="_blank" rel="noopener">' + icon('pin') + '<span>Open in Google Maps</span></a></div>'
      : '<div class="map" data-map="https://www.google.com/maps?q=' + q + '&amp;output=embed"><button type="button" class="map-load">' + icon('pin') + '<span>Show map</span></button></div>') +
    '</div></section>';
}

function categoryLinks(ctx, exclude) {
  return '<div class="cat-links">' + S.CATEGORIES.filter((c) => c.key !== exclude).map((c) =>
    '<a class="cat-link glass reveal" href="' + ctx.links.cat(c.slug) + '"><img loading="lazy" src="' + esc(img(c.image, 200, 200)) + '" width="72" height="72" alt=""><span><strong>' + esc(c.label) + '</strong><small>' + esc(S.activeServices(ctx.data.services, c.key).length) + ' services</small></span>' + icon('arrow') + '</a>').join('') + '</div>';
}

// ---------------- pages ----------------
function homePage(ctx) {
  const st = ctx.data.settings;
  const faqs = homeFaqs(st);
  const meta = {
    path: '/',
    title: 'Stylette Family Salon | Salon & Beauty Parlour in Mowa, Raipur',
    ogTitle: 'Stylette Family Salon, Mowa, Raipur',
    description: 'Family salon in Mowa, Raipur: haircuts, hair colour, hair spa, facials, waxing, men\'s grooming and bridal makeup. Chandra Square, near Reliance Smart. Book online.',
    preload: img(HERO_IMG, 1600),
    schema: [salonSchema(ctx), faqSchema(faqs)]
  };
  const body = heroHome(ctx) +
    '<div class="page">' + offersSection(ctx) + servicesSection(ctx) + bridalSection(ctx) + gallerySection(ctx) + reviewsSection(ctx) +
    bookingSection(ctx, ctx.query && ctx.query.service) + faqSection(faqs) + visitSection(ctx) + '</div>';
  return page(ctx, meta, body, { bodyClass: 'home' });
}

function servicesPage(ctx) {
  const L = ctx.links;
  const meta = {
    path: '/services',
    title: 'Salon Services & Prices in Mowa, Raipur | Stylette Family Salon',
    description: 'All services at Stylette Family Salon, Mowa, Raipur: hair, skin, bridal makeup, men\'s grooming, manicure and pedicure. See prices and book online.',
    image: ALT_IMG,
    schema: [salonSchema(ctx), breadcrumbs(ctx, [['Home', '/'], ['Services', '/services']])]
  };
  const body = innerHero(ctx, 'services', {
    image: ALT_IMG, imageAlt: 'Salon chairs with round mirrors',
    crumbs: [['Home', L.home], ['Services', L.services]],
    h1: 'Salon services <em>and prices</em>',
    lead: 'Everything Stylette Family Salon does in Mowa, Raipur, in one place. Prices marked "Ask for price" depend on hair length or the look you want.'
  }) + '<main id="main" class="page">' +
    S.CATEGORIES.map((c) => {
      const list = S.activeServices(ctx.data.services, c.key);
      if (!list.length) return '';
      return '<section class="section" aria-labelledby="c-' + c.key + '">' +
        '<div class="sec-head row reveal"><div><span class="kicker">' + esc(c.label) + '</span><h2 id="c-' + c.key + '">' + esc(c.name) + '</h2></div><a class="link-arrow" href="' + L.cat(c.slug) + '">' + esc(c.label) + ' in Mowa ' + icon('arrow') + '</a></div>' +
        '<div class="svc-grid" data-services="' + c.key + '">' + list.map((s) => S.serviceCard(s, { placeholders: ctx.placeholders, bookHref: L.book })).join('') + '</div></section>';
    }).join('') + bookingSection(ctx) + '</main>';
  return page(ctx, meta, body);
}

function categoryPage(ctx, cat) {
  const L = ctx.links;
  const st = ctx.data.settings;
  const list = S.activeServices(ctx.data.services, cat.key);
  const faqs = [
    { q: 'Where can I get ' + cat.label.toLowerCase() + ' services in Mowa, Raipur?', a: 'At Stylette Family Salon, ' + st.streetAddress + ', ' + st.locality + '. Book online or call ' + st.phone + '.' },
    { q: 'How much does it cost?', a: list.some((s) => S.formatPrice(s.price)) ? 'Prices are listed on each service above. The final price can change with hair length or add-ons; the salon confirms it before starting.' : 'Prices depend on hair length or the look you want. Send a WhatsApp message or call and the salon will share current rates.' },
    { q: 'How do I book?', a: 'Use the booking form on this page. You get a booking number right away, and the salon confirms your time on WhatsApp.' }
  ];
  const meta = {
    path: '/services/' + cat.slug,
    title: cat.title,
    description: cat.description,
    image: cat.image,
    preload: img(cat.image, 1600, 900),
    schema: [salonSchema(ctx), breadcrumbs(ctx, [['Home', '/'], ['Services', '/services'], [cat.label, '/services/' + cat.slug]]), faqSchema(faqs), {
      '@context': 'https://schema.org', '@type': 'ItemList', name: cat.label + ' services at Stylette Family Salon',
      itemListElement: list.map((s, i) => {
        const item = { '@type': 'Service', name: s.name, description: s.description, provider: { '@id': ctx.siteUrl + '/#salon' }, areaServed: 'Raipur' };
        if (S.formatPrice(s.price)) item.offers = { '@type': 'Offer', price: String(s.price), priceCurrency: 'INR' };
        return { '@type': 'ListItem', position: i + 1, item };
      })
    }]
  };
  const body = innerHero(ctx, cat.key === 'bridal' ? 'bridal' : 'services', {
    image: cat.image, imageAlt: cat.label,
    crumbs: [['Home', L.home], ['Services', L.services], [cat.label, L.cat(cat.slug)]],
    h1: esc(cat.h1).replace(/(in .*)$/i, '<em>$1</em>'),
    lead: cat.intro,
    actions: '<a class="btn-dark" href="#book">Book now ' + icon('arrow') + '</a><a class="btn-ghost" href="' + esc(waHref(st, 'Hi Stylette, I have a question about ' + cat.label.toLowerCase() + '.')) + '" target="_blank" rel="noopener"><span class="ring">' + icon('chat') + '</span>Ask on WhatsApp</a>'
  }) + '<main id="main" class="page">' +
    '<section class="section" aria-labelledby="list-h">' + sectionHead(cat.name, esc(cat.label) + ' <em>services</em>', '', 'list-h') +
    '<div class="svc-grid" data-services="' + cat.key + '">' + list.map((s) => S.serviceCard(s, { placeholders: ctx.placeholders, bookHref: '#book' })).join('') + '</div></section>' +
    (cat.key === 'bridal' ? bridalSection(ctx) : '') +
    bookingSection(ctx, (ctx.query && ctx.query.service) || (list[0] && list[0].id), { title: 'Book ' + esc(cat.label.toLowerCase()) + ' <em>in Mowa</em>' }) +
    faqSection(faqs, 'Questions about <em>' + esc(cat.label.toLowerCase()) + '</em>') +
    '<section class="section" aria-labelledby="more-h">' + sectionHead('More', 'Other <em>services</em>', '', 'more-h') + categoryLinks(ctx, cat.key) + '</section>' +
    '</main>';
  return page(ctx, meta, body);
}

function offersPage(ctx) {
  const L = ctx.links;
  const meta = {
    path: '/offers', title: 'Salon Offers in Mowa, Raipur | Stylette Family Salon',
    description: 'Current offers at Stylette Family Salon, Mowa, Raipur: hair, skin, bridal and family deals. Book online or on WhatsApp.',
    image: 'photo-1600685890506-593fdf55949b',
    schema: [salonSchema(ctx), breadcrumbs(ctx, [['Home', '/'], ['Offers', '/offers']])]
  };
  const body = innerHero(ctx, 'offers', {
    image: 'photo-1629397685944-7073f5589754', imageAlt: 'Stylist curling hair',
    crumbs: [['Home', L.home], ['Offers', L.offers]],
    h1: 'Offers <em>this month</em>',
    lead: 'Deals from Stylette Family Salon. Mention the offer when you book, and the salon applies it at your visit.'
  }) + '<main id="main" class="page">' + offersSection(ctx, { title: 'Current <em>offers</em>' }) + bookingSection(ctx) + '</main>';
  return page(ctx, meta, body);
}

function bookPage(ctx) {
  const L = ctx.links;
  const meta = {
    path: '/book', title: 'Book a Salon Appointment in Mowa, Raipur | Stylette',
    description: 'Book your haircut, facial, bridal makeup or grooming appointment at Stylette Family Salon, Mowa, Raipur. Confirmation on WhatsApp.',
    schema: [salonSchema(ctx), breadcrumbs(ctx, [['Home', '/'], ['Book', '/book']])]
  };
  const body = innerHero(ctx, '', {
    image: 'photo-1560869713-7d0a29430803', imageAlt: 'Stylist styling long hair',
    crumbs: [['Home', L.home], ['Book appointment', L.book]],
    h1: 'Book an <em>appointment</em>',
    lead: 'Takes under a minute. You get a booking number now, and the salon confirms on WhatsApp.'
  }) + '<main id="main" class="page">' + bookingSection(ctx, ctx.query && ctx.query.service, { title: 'Your <em>details</em>' }) + '</main>';
  return page(ctx, meta, body);
}

function contactPage(ctx) {
  const L = ctx.links;
  const meta = {
    path: '/contact', title: 'Contact & Directions | Stylette Family Salon, Mowa, Raipur',
    description: 'Stylette Family Salon address: Shop 5, Ground Floor, Chandra Square, near Reliance Smart, Dubey Colony, Mowa, Raipur 492014. Call 062325 13631.',
    schema: [salonSchema(ctx), breadcrumbs(ctx, [['Home', '/'], ['Contact', '/contact']])]
  };
  const body = innerHero(ctx, 'contact', {
    image: ALT_IMG, imageAlt: 'Salon chairs with round mirrors',
    crumbs: [['Home', L.home], ['Contact', L.contact]],
    h1: 'Visit Stylette <em>in Mowa</em>',
    lead: 'Ground floor of Chandra Square, near Reliance Smart, Dubey Colony. Call, WhatsApp or book online.'
  }) + '<main id="main" class="page">' + visitSection(ctx) + faqSection(homeFaqs(ctx.data.settings)) + '</main>';
  return page(ctx, meta, body);
}

function thanksPage(ctx, booking, errors) {
  const st = ctx.data.settings;
  const L = ctx.links;
  const meta = { path: '/book', title: booking ? 'Booking received | Stylette' : 'Please check your booking | Stylette', description: 'Booking at Stylette Family Salon.', noindex: true };
  let inner;
  if (booking) {
    inner = '<div class="book-result glass static-result"><span class="kicker">Booking received</span><h2>Thank you, ' + esc(booking.name) + '</h2>' +
      '<p>Your booking number is <strong>' + esc(booking.ref) + '</strong>. ' + esc(booking.serviceName) + ' on ' + esc(S.formatDate(booking.date)) + ', ' + esc(booking.time) + '.</p>' +
      '<p>Send these details to the salon on WhatsApp so they can confirm faster:</p>' +
      '<a class="btn-dark" href="' + esc(S.waLink(st.whatsapp, S.salonMessage(booking, st))) + '" target="_blank" rel="noopener">Send on WhatsApp ' + icon('chat') + '</a>' +
      '<p><a class="link-arrow" href="' + L.home + '">Back to home ' + icon('arrow') + '</a></p></div>';
  } else {
    inner = '<div class="book-result glass static-result"><span class="kicker">Almost there</span><h2>Please check these details</h2><ul>' +
      Object.values(errors || {}).map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul><a class="btn-dark" href="' + L.book + '">Go back to the form ' + icon('arrow') + '</a></div>';
  }
  const body = innerHero(ctx, '', { image: 'photo-1560869713-7d0a29430803', imageAlt: '', h1: booking ? 'See you <em>soon</em>' : 'One more <em>step</em>' }) +
    '<main id="main" class="page"><section class="section narrow">' + inner + '</section></main>';
  return page(ctx, meta, body);
}

function notFoundPage(ctx) {
  const meta = { path: '/404', title: 'Page not found | Stylette Family Salon', description: 'Page not found.', noindex: true };
  const body = innerHero(ctx, '', { image: ALT_IMG, imageAlt: '', h1: 'Page not <em>found</em>', lead: 'The page you were looking for has moved.', actions: '<a class="btn-dark" href="' + ctx.links.home + '">Go to home ' + icon('arrow') + '</a>' }) + '<main id="main"></main>';
  return page(ctx, meta, body);
}

function adminPage(ctx) {
  const L = ctx.links;
  const meta = { path: '/admin', title: 'Admin | Stylette Family Salon', description: 'Stylette admin panel', noindex: true, css: 'admin.css' };
  return head(ctx, meta) + '<body class="admin">' +
    '<div id="admin-app" class="admin-app"><p class="admin-loading">Loading…</p></div>' +
    config(ctx, { site: L.home }) + '\n' + scripts(ctx, ['shared.js', 'api.js', 'admin.js']) + '\n</body>\n</html>\n';
}

function sitemap(ctx) {
  const urls = ['/', '/services', '/offers', '/book', '/contact'].concat(S.CATEGORIES.map((c) => '/services/' + c.slug));
  const today = S.todayIST();
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => '  <url><loc>' + esc(ctx.siteUrl + u) + '</loc><lastmod>' + today + '</lastmod><changefreq>' + (u === '/' || u === '/offers' ? 'weekly' : 'monthly') + '</changefreq><priority>' + (u === '/' ? '1.0' : u.startsWith('/services/') ? '0.8' : '0.6') + '</priority></url>').join('\n') +
    '\n</urlset>\n';
}

function robots(ctx) {
  return 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ' + ctx.siteUrl + '/sitemap.xml\n';
}

module.exports = {
  makeLinks, PATHS,
  homePage, servicesPage, categoryPage, offersPage, bookPage, contactPage, thanksPage, notFoundPage, adminPage, sitemap, robots
};
