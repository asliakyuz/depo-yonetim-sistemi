const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const crypto = require('crypto');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// 1. Dashboard İstatistikleri
app.get('/api/dashboard', (req, res) => {
  const sqlTotal = 'SELECT COUNT(*) as totalItems FROM items';
  const sqlCritical = 'SELECT COUNT(*) as criticalItems FROM items WHERE current_quantity <= min_quantity';

  db.get(sqlTotal, [], (err, rowTotal) => {
    if (err) return res.status(500).json({ error: err.message });
    db.get(sqlCritical, [], (err, rowCritical) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({
        totalItems: rowTotal ? rowTotal.totalItems : 0,
        criticalItems: rowCritical ? rowCritical.criticalItems : 0
      });
    });
  });
});

// 2. Tüm Ürünleri Listele
app.get('/api/items', (req, res) => {
  const sql = 'SELECT * FROM items ORDER BY id DESC';
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// 3. Yeni Ürün Ekle
app.post('/api/items', (req, res) => {
  const { title, location, current_quantity, min_quantity, is_critical } = req.body;
  if (!title || !title.trim() || !location || !location.trim()) {
    return res.status(400).json({ error: 'Ürün adı ve konum zorunludur.' });
  }

  const qr_code = 'ITEM-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const quantityNumber = Math.max(0, parseInt(current_quantity, 10) || 0);
  const effectiveMin = is_critical ? (quantityNumber + 5) : (parseInt(min_quantity, 10) || 50);

  const sql = `
    INSERT INTO items (title, qr_code, location, current_quantity, min_quantity)
    VALUES (?, ?, ?, ?, ?)
  `;
  const params = [title.trim(), qr_code, location.trim(), quantityNumber, effectiveMin];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    const newItemId = this.lastID;

    const logSql = `
      INSERT INTO stock_transactions (item_id, type, quantity, note)
      VALUES (?, 'IN', ?, 'Sisteme İlk Kayıt Girişi')
    `;
    db.run(logSql, [newItemId, quantityNumber], () => {
      res.status(201).json({
        id: newItemId,
        title: title.trim(),
        qr_code,
        location: location.trim(),
        current_quantity: quantityNumber,
        min_quantity: effectiveMin
      });
    });
  });
});

// 4. QR Kod Görseli Üret
app.get('/api/items/:id/qrcode', (req, res) => {
  const { id } = req.params;
  db.get('SELECT qr_code, title FROM items WHERE id = ?', [id], async (err, item) => {
    if (err || !item) return res.status(404).json({ error: 'Ürün bulunamadı' });

    try {
      const qrImage = await QRCode.toDataURL(item.qr_code);
      res.json({ qr_code: item.qr_code, title: item.title, qrImage });
    } catch (qrErr) {
      res.status(500).json({ error: 'QR kod üretilemedi' });
    }
  });
});

// 5. Mobil QR Okuma
app.get('/api/items/scan/:code', (req, res) => {
  const { code } = req.params;
  const sql = 'SELECT * FROM items WHERE qr_code = ?';
  db.get(sql, [code.trim().toUpperCase()], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Bu QR koda ait ürün bulunamadı' });
    res.json(row);
  });
});

// 6. Hızlı Stok Düşüşü / Girişi
app.post('/api/stock/transaction', (req, res) => {
  const { item_id, type, quantity, note } = req.body;
  const changeQty = parseInt(quantity, 10);

  if (isNaN(changeQty) || changeQty <= 0) {
    return res.status(400).json({ error: 'Geçerli bir miktar girin.' });
  }

  db.get('SELECT current_quantity FROM items WHERE id = ?', [item_id], (err, item) => {
    if (err || !item) return res.status(404).json({ error: 'Ürün bulunamadı' });

    let newQty = item.current_quantity;
    if (type === 'IN') {
      newQty += changeQty;
    } else {
      if (item.current_quantity < changeQty) {
        return res.status(400).json({ error: 'Yetersiz stok!' });
      }
      newQty -= changeQty;
    }

    db.run('UPDATE items SET current_quantity = ? WHERE id = ?', [newQty, item_id], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: updateErr.message });

      const logSql = `
        INSERT INTO stock_transactions (item_id, type, quantity, note)
        VALUES (?, ?, ?, ?)
      `;
      db.run(logSql, [item_id, type, changeQty, note || 'Mobil Terminal Stok Çıkışı'], () => {
        res.json({ message: 'İşlem tamamlandı', newQuantity: newQty });
      });
    });
  });
});

// 7. Tek Noktadan Düzenleme & Detaylı Geçmiş Kaydı
app.put('/api/items/:id/update-all', (req, res) => {
  const { id } = req.params;
  const { location, current_quantity, note } = req.body;
  const targetQty = parseInt(current_quantity, 10);

  db.get('SELECT * FROM items WHERE id = ?', [id], (err, oldItem) => {
    if (err || !oldItem) return res.status(404).json({ error: 'Ürün bulunamadı' });

    const newLocation = location ? location.trim() : oldItem.location;
    const newQty = isNaN(targetQty) || targetQty < 0 ? oldItem.current_quantity : targetQty;
    const diff = newQty - oldItem.current_quantity;
    const type = diff >= 0 ? 'IN' : 'OUT';

    const updateSql = 'UPDATE items SET location = ?, current_quantity = ? WHERE id = ?';
    db.run(updateSql, [newLocation, newQty, id], function (updateErr) {
      if (updateErr) return res.status(500).json({ error: updateErr.message });

      let logDetails = [];
      if (oldItem.location !== newLocation) {
        logDetails.push(`Konum Değişimi: [${oldItem.location} ➔ ${newLocation}]`);
      }
      if (diff !== 0) {
        logDetails.push(`Stok Sayımı: [Eski: ${oldItem.current_quantity} ➔ Yeni: ${newQty}]`);
      }
      if (logDetails.length === 0) {
        logDetails.push('Kayıt Bilgileri Güncellendi');
      }

      const finalLogText = `${note ? note + ' | ' : ''}${logDetails.join(' | ')}`;

      const logSql = `
        INSERT INTO stock_transactions (item_id, type, quantity, note)
        VALUES (?, ?, ?, ?)
      `;
      db.run(logSql, [id, type, Math.abs(diff), finalLogText], (logErr) => {
        if (logErr) console.error('Log yazılamadı:', logErr.message);

        res.json({
          message: 'Başarıyla güncellendi',
          item: {
            ...oldItem,
            location: newLocation,
            current_quantity: newQty
          }
        });
      });
    });
  });
});

// 8. Ürün Silme
app.delete('/api/items/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM stock_transactions WHERE item_id = ?', [id], () => {
    db.run('DELETE FROM items WHERE id = ?', [id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Ürün bulunamadı' });
      res.json({ message: 'Ürün silindi' });
    });
  });
});

// 9. Tek Ürünün Son 5 Hareketi
app.get('/api/items/:id/transactions', (req, res) => {
  const { id } = req.params;
  const sql = 'SELECT * FROM stock_transactions WHERE item_id = ? ORDER BY id DESC LIMIT 5';
  db.all(sql, [id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// 10. Genel Audit Log
app.get('/api/transactions', (req, res) => {
  const sql = `
    SELECT st.id, st.type, st.quantity, st.note, st.created_at, i.title, i.qr_code
    FROM stock_transactions st
    LEFT JOIN items i ON st.item_id = i.id
    ORDER BY st.id DESC LIMIT 40
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend sunucusu aktif: http://localhost:${PORT}`);
});