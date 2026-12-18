'use strict';
/*
 * Starting data. Everything here is editable in the admin panel.
 * Facts and where they came from:
 *  - Name, address, phone: the salon's Google listing (via Yaman's lead sheet, Dec 2026).
 *  - Rating 4.8 and 648 reviews: Yaman's lead sheet (Google). Re-check before launch.
 *  - Service list: from the earlier preview; the salon must confirm which services it offers.
 *  - Prices, durations, opening hours, WhatsApp number, offers: NOT known. Left empty / marked sample.
 *  - Photos: free Unsplash stock (see CREDITS in README). Replace with the salon's own photos.
 */
const { DEFAULT_TEMPLATES } = require('./shared');

function seedData() {
  const s = (id, category, name, description, image, extra) => Object.assign({
    id, category, name, description, image, imageAlt: name,
    price: null, priceFrom: true, duration: '', featured: false, active: true, order: 0
  }, extra || {});

  const services = [
    s('haircut', 'hair', 'Haircut and styling', 'A cut that suits your face and hair type, finished with a wash and blow-dry or simple styling.', 'photo-1700760934268-8aa0ef52ce0a', { featured: true, order: 1 }),
    s('hair-colour', 'hair', 'Hair colour', 'Root touch-up, global colour or highlights. Talk through the shade with your stylist before you start.', 'photo-1560869713-7d0a29430803', { featured: true, order: 2 }),
    s('hair-spa', 'hair', 'Hair spa', 'A deep-conditioning treatment with a head massage for dry, frizzy or tired hair.', 'photo-1629397685944-7073f5589754', { order: 3 }),
    s('smoothening', 'hair', 'Smoothening and keratin', 'Treatments that reduce frizz and make hair easier to manage day to day.', 'photo-1560869713-bf165a9cfac1', { order: 4 }),
    s('kids-haircut', 'hair', 'Kids haircut', 'Quick, gentle haircuts for children, so the whole family can come together.', 'photo-1647140655214-e4a2d914971f', { order: 5 }),
    s('facial', 'skin', 'Facial', 'Cleansing, exfoliation, massage and a mask, chosen for your skin type.', 'photo-1570172619644-dfd03ed5d881', { featured: true, order: 1 }),
    s('cleanup', 'skin', 'Cleanup', 'A shorter skin refresh to clear dullness before an event or as regular care.', 'photo-1616394584738-fc6e612e71b9', { order: 2 }),
    s('waxing', 'skin', 'Waxing', 'Arms, legs, underarms or full body waxing.', 'photo-1761718209835-c8586b7dcac0', { order: 3 }),
    s('threading', 'skin', 'Threading', 'Eyebrow, upper lip and face threading.', 'photo-1731514771613-991a02407132', { order: 4 }),
    s('bridal-makeup', 'bridal', 'Bridal makeup', 'Wedding-day makeup and hair styling, planned around your outfit and jewellery after a trial.', 'photo-1610173827043-9db50e0d8ef9', { featured: true, order: 1 }),
    s('party-makeup', 'bridal', 'Party makeup', 'Makeup and hair for engagements, receptions, sangeet and family functions.', 'photo-1600685890506-593fdf55949b', { featured: true, order: 2 }),
    s('pre-bridal', 'bridal', 'Pre-bridal care', 'Facials, hair spa, waxing and mani-pedi spread over the weeks before the wedding.', 'photo-1684868268327-7e5590bcfbd6', { order: 3 }),
    s('mens-haircut', 'men', "Men's haircut", 'Classic and modern cuts, with a wash on request.', 'photo-1503951914875-452162b0f3f1', { featured: true, order: 1 }),
    s('beard', 'men', 'Beard trim and shave', 'Beard shaping, trim or a clean shave.', 'photo-1599351431202-1e0f0137899a', { order: 2 }),
    s('manicure', 'nails', 'Manicure', 'Nail shaping, cuticle care, hand massage and polish.', 'photo-1632345031435-8727f6897d53', { order: 1 }),
    s('pedicure', 'nails', 'Pedicure', 'Soak, scrub, nail care and a foot massage.', 'photo-1610992015762-45dca7fa3a85', { order: 2 })
  ];

  const offers = [
    { id: 'offer-prebridal', title: 'Pre-bridal package', tag: 'Wedding season', description: 'Book your pre-bridal care and bridal makeup together. Ask on WhatsApp for this season\'s package.', validTill: '', active: true, sample: true, image: 'photo-1600685890506-593fdf55949b', order: 1 },
    { id: 'offer-family', title: 'Family day at the salon', tag: 'For families', description: 'Bring the family together for haircuts in one visit. Ask the salon for the current family offer.', validTill: '', active: true, sample: true, image: 'photo-1647140655214-e4a2d914971f', order: 2 },
    { id: 'offer-spa', title: 'Hair spa week', tag: 'Hair care', description: 'A hair spa offer for dry winter hair. Details and dates to be set by the salon.', validTill: '', active: true, sample: true, image: 'photo-1629397685944-7073f5589754', order: 3 }
  ];

  const settings = {
    name: 'Stylette Family Salon',
    phone: '062325 13631',
    phoneTel: '+916232513631',
    whatsapp: '', // salon's WhatsApp number, digits with country code, e.g. 916232513631 (confirm first)
    streetAddress: 'Shop 5, Ground Floor, Chandra Square, near Reliance Smart, Dubey Colony',
    locality: 'Mowa, Raipur',
    region: 'Chhattisgarh',
    postalCode: '492014',
    mapsQuery: 'Stylette Family Salon, Chandra Square, Mowa, Raipur',
    hours: '', // e.g. "Mon to Sun, 10 AM to 8:30 PM" (to confirm)
    openingHoursSpec: [], // schema.org, e.g. [{days:["Mo","Tu"],opens:"10:00",closes:"20:30"}]
    rating: 4.8,
    reviewCount: 648,
    instagram: '',
    facebook: '',
    nearby: 'Dubey Colony, Vidhan Sabha Road, Avanti Vihar, Shankar Nagar',
    templates: Object.assign({}, DEFAULT_TEMPLATES)
  };

  return { version: 1, settings, services, offers, bookings: [] };
}

module.exports = { seedData };
