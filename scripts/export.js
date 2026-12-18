'use strict';
/*
 * Builds a static preview into dist/ (no server needed). Bookings and the admin panel
 * work in "demo mode", saving data in the visitor's browser only.
 * Usage: node scripts/export.js [siteUrl]
 */
const fs = require('fs');
const path = require('path');
const S = require('../src/shared');
const V = require('../src/views');
const { seedData } = require('../src/seed');
const PH = require('./placeholders');
const CREDITS = require('../src/credits');

const out = path.join(__dirname, '..', 'dist');
const siteUrl = (process.argv[2] || process.env.SITE_URL || 'https://www.example.com').replace(/\/+$/, '');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });

// Local illustrated placeholders for every stock photo id (remote photos are blocked in the preview host).
fs.mkdirSync(path.join(out, 'images'), { recursive: true });
S.localImg = (id) => 'images/' + id + '.svg';
const data = seedData();
const labels = {};
for (const c of S.CATEGORIES) labels[c.image] = labels[c.image] || [c.label, c.key];
for (const sv of data.services) labels[sv.image] = [sv.name, sv.category];
for (const o of data.offers) if (o.image && !labels[o.image]) labels[o.image] = [o.title, 'salon'];
for (const [id] of CREDITS) if (!labels[id]) labels[id] = ['Stylette Family Salon', 'salon'];
for (const [id, [label, kind]] of Object.entries(labels)) {
  fs.writeFileSync(path.join(out, 'images', id + '.svg'), id === 'photo-1626383137804-ff908d2753a2' ? PH.hero() : PH.card(id, label, kind));
}

const ctx = { mode: 'static', links: V.makeLinks('static'), siteUrl, placeholders: true, data, query: {} };
const pages = {
  'index.html': V.homePage(ctx),
  'services.html': V.servicesPage(ctx),
  'offers.html': V.offersPage(ctx),
  'book.html': V.bookPage(ctx),
  'contact.html': V.contactPage(ctx),
  'admin.html': V.adminPage(ctx)
};
for (const c of S.CATEGORIES) pages[c.slug + '.html'] = V.categoryPage(ctx, c);
// claude.ai preview extras: a search description, and putting typed form values back after a republish.
const SEARCH = '<meta name="claude:search" content="Preview of a website for a family hair and beauty salon, with a soft glass look in warm beige tones, a large serif headline, service and price cards, offers, bridal makeup, an online booking form with WhatsApp confirmation, and a demo admin panel. Also called a salon landing page or beauty parlour website with booking.">';
const HOT = '<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener(\'DOMContentLoaded\',r)).then(()=>document.querySelectorAll(\'input,textarea,select\').forEach(e=>{if(e.id&&(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test([\'\',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,\'\'].join().replace(/[A-Z]+/g,c=>\' \'+c))))was[e.id]=v(e)}));let n=0;for(const x of[\'keydown\',\'pointerdown\'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener(\'input\',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of[\'input\',\'change\'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>';
for (const [f, html0] of Object.entries(pages)) {
  let html = html0.replace(/(<title>[^<]*<\/title>)/, '$1\n' + SEARCH).replace('<link rel="preconnect" href="https://images.unsplash.com">\n', '');
  if (html.includes('data-booking')) html = html.replace('</body>', HOT + '\n</body>');
  fs.writeFileSync(path.join(out, f), html);
}

const assets = path.join(__dirname, '..', 'webroot', 'assets');
for (const f of fs.readdirSync(assets)) fs.copyFileSync(path.join(assets, f), path.join(out, 'assets', f));
fs.copyFileSync(path.join(__dirname, '..', 'src', 'shared.js'), path.join(out, 'assets', 'shared.js'));
fs.writeFileSync(path.join(out, 'sitemap.xml'), V.sitemap(ctx));
fs.writeFileSync(path.join(out, 'robots.txt'), V.robots(ctx));
console.log('Static preview written to ' + out + ' (' + Object.keys(pages).length + ' pages)');
