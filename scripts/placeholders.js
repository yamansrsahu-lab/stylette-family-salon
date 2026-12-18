'use strict';
/*
 * The claude.ai preview cannot load remote photos, so the static export draws warm
 * illustrated placeholders in their place. The real server uses the Unsplash photos
 * (or the salon's own uploads).
 */
const PAL = [
  ['#e9dccb', '#c9a888', '#8b5a35'],
  ['#efe3d4', '#d4b593', '#7a4e2e'],
  ['#e4d6c4', '#b9977a', '#5f4330'],
  ['#f0e6da', '#cdb08f', '#946240']
];
const ICON = {
  hair: '<circle cx="-40" cy="-40" r="26"/><circle cx="-40" cy="44" r="26"/><path d="M-18-26 70 40M-18 30 70-36"/>',
  skin: '<circle cx="0" cy="-6" r="62"/><path d="M-24-20h0M24-20h0M-22 22q22 18 44 0"/>',
  bridal: '<path d="M0 60s-80-46-80-96c0-28 22-44 44-44 18 0 30 12 36 24 6-12 18-24 36-24 22 0 44 16 44 44C80 14 0 60 0 60z"/>',
  men: '<path d="M-60-40q60-50 120 0M-60-40v20q0 70 60 86 60-16 60-86v-20"/><path d="M-30 30q30 18 60 0"/>',
  nails: '<path d="M-50 70V-20q0-30 20-30t20 30v90M10 70V-40q0-30 20-30t20 30v110"/>',
  salon: '<rect x="-60" y="-80" width="120" height="160" rx="60"/><path d="M-80 80h160"/>'
};

function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

function card(id, label, kind) {
  const p = PAL[hash(id) % PAL.length];
  const h = hash(id + 'x');
  const dots = Array.from({ length: 7 }, (_, i) => {
    const x = (h >> i) % 800, y = (h >> (i + 3)) % 600, r = 30 + ((h >> (i + 5)) % 90);
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" opacity="' + (0.08 + (i % 3) * 0.05) + '"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/></linearGradient>' +
    '<radialGradient id="l" cx=".7" cy=".25" r=".7"><stop offset="0" stop-color="#fff8ec" stop-opacity=".9"/><stop offset="1" stop-color="#fff8ec" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="800" height="600" fill="url(#g)"/><rect width="800" height="600" fill="url(#l)"/>' + dots +
    '<g transform="translate(400 280)" fill="none" stroke="' + p[2] + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".55">' + (ICON[kind] || ICON.salon) + '</g>' +
    '<text x="400" y="470" text-anchor="middle" font-family="Georgia, serif" font-size="40" fill="' + p[2] + '" opacity=".85">' + esc(label) + '</text>' +
    '<text x="400" y="515" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" letter-spacing="3" fill="' + p[2] + '" opacity=".6">SALON PHOTO GOES HERE</text></svg>';
}

function hero() {
  const mirror = (x) => '<g transform="translate(' + x + ' 0)">' +
    '<rect x="-95" y="250" width="190" height="330" rx="95" fill="url(#glass)" stroke="#c9a37b" stroke-width="6"/>' +
    '<rect x="-95" y="250" width="190" height="330" rx="95" fill="url(#glow)"/>' +
    '<rect x="-150" y="600" width="300" height="16" rx="8" fill="#b89470"/>' +
    '<path d="M-70 760q0-110 70-110t70 110z" fill="#4a3a2e"/><rect x="-80" y="752" width="160" height="40" rx="18" fill="#3a2d24"/>' +
    '<rect x="-6" y="790" width="12" height="80" fill="#2e241d"/><ellipse cx="0" cy="875" rx="70" ry="10" fill="#2e241d" opacity=".6"/></g>';
  const lamp = (x) => '<g transform="translate(' + x + ' 0)"><path d="M0 0v120" stroke="#6b5442" stroke-width="3"/><path d="M-40 160q40-60 80 0z" fill="#d8b48a"/><circle cx="0" cy="170" r="70" fill="url(#bulb)"/></g>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3eadf"/><stop offset=".6" stop-color="#e2cfb8"/><stop offset="1" stop-color="#c9ad8d"/></linearGradient>' +
    '<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdb293"/><stop offset="1" stop-color="#a88a6b"/></linearGradient>' +
    '<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf6ee"/><stop offset="1" stop-color="#d9c3a8"/></linearGradient>' +
    '<radialGradient id="glow" cx=".35" cy=".3" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="bulb"><stop offset="0" stop-color="#fff3dc" stop-opacity=".9"/><stop offset="1" stop-color="#fff3dc" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sun" cx=".75" cy=".2" r=".6"><stop offset="0" stop-color="#fff7e8" stop-opacity=".95"/><stop offset="1" stop-color="#fff7e8" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="1600" height="1000" fill="url(#wall)"/><rect width="1600" height="1000" fill="url(#sun)"/>' +
    '<rect y="860" width="1600" height="140" fill="url(#floor)"/>' +
    '<g opacity=".25" stroke="#a8865f" stroke-width="2">' + Array.from({ length: 14 }, (_, i) => '<path d="M' + (620 + i * 70) + ' 0v860"/>').join('') + '</g>' +
    lamp(860) + lamp(1160) + lamp(1460) + mirror(860) + mirror(1160) + mirror(1460) +
    '<g transform="translate(1560 860)"><path d="M0 0c-30-80-10-160 20-220M0 0c10-90 50-150 90-180M0 0c-60-60-90-120-90-190" stroke="#6f7a52" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="-40" y="-10" width="80" height="70" rx="12" fill="#b88d63"/></g>' +
    '</svg>';
}

module.exports = { card, hero };
