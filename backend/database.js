const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'inventory.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Veritabanına bağlanılamadı:', err.message);
  } else {
    console.log('SQLite veritabanı aktif.');
  }
});

db.serialize(() => {
  // 1. Tabloları oluştur
  db.run(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      qr_code TEXT UNIQUE NOT NULL,
      location TEXT NOT NULL,
      current_quantity INTEGER NOT NULL,
      min_quantity INTEGER NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS stock_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(item_id) REFERENCES items(id)
    )
  `);

  // 2. Tablo boşsa örnek 5 ürünü sırayla ve güvenle yükle
  db.get('SELECT COUNT(*) as count FROM items', (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Örnek kozmetik & giyim ürünleri yükleniyor...');
      
      const seedItems = [
        { title: 'Dior Sauvage Parfüm 100ml', code: 'ITEM-DIO01', loc: 'Depo A / Raf 1', qty: 120, min: 30 },
        { title: 'L\'Oreal Hyaluron Serum 50ml', code: 'ITEM-LOR02', loc: 'Depo A / Raf 2', qty: 450, min: 50 },
        { title: 'Oversize Pamuklu Hoodie (Siyah)', code: 'ITEM-HOD03', loc: 'Depo B / Raf 1', qty: 85, min: 20 },
        { title: 'Maybelline Sky High Maskara', code: 'ITEM-MAY04', loc: 'Depo C / Raf 3', qty: 35, min: 50 }, // Kritik Stok
        { title: 'Slim Fit Kumaş Pantolon', code: 'ITEM-PNT05', loc: 'Depo B / Raf 4', qty: 210, min: 40 }
      ];

      seedItems.forEach(item => {
        db.run(
          'INSERT INTO items (title, qr_code, location, current_quantity, min_quantity) VALUES (?, ?, ?, ?, ?)',
          [item.title, item.code, item.loc, item.qty, item.min],
          function (insertErr) {
            if (!insertErr) {
              db.run(
                'INSERT INTO stock_transactions (item_id, type, quantity, note) VALUES (?, "IN", ?, "Sistem İlk Kurulum Girişi")',
                [this.lastID, item.qty]
              );
            }
          }
        );
      });

      console.log('5 Kozmetik & Giyim ürünü başarıyla yüklendi.');
    }
  });
});

module.exports = db;