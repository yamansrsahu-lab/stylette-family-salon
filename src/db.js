'use strict';
/*
 * Tiny JSON-file data store with atomic writes and a write queue.
 * Good for a single salon (hundreds of bookings a month). Swap for SQLite/Postgres
 * later by keeping the same method names.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { seedData } = require('./seed');

class Store {
  constructor(file) {
    this.file = file;
    this.data = null;
    this.queue = Promise.resolve();
  }

  load() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    if (fs.existsSync(this.file)) {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } else {
      this.data = seedData();
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    }
    return this;
  }

  // Serialises writes so two requests never interleave a partial file.
  save() {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.queue = this.queue.then(async () => {
      const tmp = this.file + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
      await fs.promises.writeFile(tmp, snapshot);
      await fs.promises.rename(tmp, this.file);
    });
    return this.queue;
  }

  get settings() { return this.data.settings; }
  get services() { return this.data.services; }
  get offers() { return this.data.offers; }
  get bookings() { return this.data.bookings; }

  publicData() {
    return { settings: this.publicSettings(), services: this.services, offers: this.offers };
  }

  publicSettings() {
    const s = Object.assign({}, this.data.settings);
    delete s.templates;
    return s;
  }
}

function newId(prefix) {
  return (prefix || 'id') + '-' + crypto.randomBytes(5).toString('hex');
}

module.exports = { Store, newId };
