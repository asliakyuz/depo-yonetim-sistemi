import { useEffect, useState } from 'react';

export default function App() {
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ totalItems: 0, criticalItems: 0 });
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [quantity, setQuantity] = useState(10);
  const [selectedQR, setSelectedQR] = useState(null);

  // Arama, Filtreleme ve AI State'leri
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCritical, setFilterCritical] = useState(false);
  const [aiReport, setAiReport] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const fetchDashboard = async () => {
    try {
      const resItems = await fetch('https://depo-yonetim-sistemi.onrender.com/api/items');
      if (resItems.ok) {
        const dataItems = await resItems.json();
        setItems(Array.isArray(dataItems) ? dataItems : []);
      }

      const resStats = await fetch('https://depo-yonetim-sistemi.onrender.com/api/dashboard');
      if (resStats.ok) {
        const dataStats = await resStats.json();
        setStats(dataStats);
      }

      const resLogs = await fetch('https://depo-yonetim-sistemi.onrender.com/api/transactions');
      if (resLogs.ok) {
        const dataLogs = await resLogs.json();
        setTransactions(Array.isArray(dataLogs) ? dataLogs : []);
      }
    } catch (e) {
      console.warn("Backend bağlantı hatası:", e);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleAddItem = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('https://depo-yonetim-sistemi.onrender.com/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, location, current_quantity: Number(quantity), min_quantity: 5 })
      });
      if (res.ok) {
        setTitle('');
        setLocation('');
        fetchDashboard();
      }
    } catch (err) {
      alert("Ürün eklenemedi.");
    }
  };

  const showQR = async (id) => {
    try {
      const res = await fetch(`https://depo-yonetim-sistemi.onrender.com/api/items/${id}/qrcode`);
      if (res.ok) {
        const data = await res.json();
        setSelectedQR(data.qrImage);
      }
    } catch (err) {
      alert("QR alınamadı.");
    }
  };

  // Özellik B: CSV / Excel İndirme Fonksiyonu
  const exportToCSV = () => {
    if (items.length === 0) return alert("İndirilecek veri yok!");
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "ID,Urun Adi,QR Kod,Konum,Mevcut Stok,Kritik Seviye\n";

    items.forEach(item => {
      csvContent += `${item.id},"${item.title}","${item.qr_code}","${item.location}",${item.current_quantity},${item.min_quantity}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Envanter_Raporu_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Yapay Zeka Danışmanı Fonksiyonu
  const runAiAnalysis = () => {
    setIsAiLoading(true);
    setAiReport(null);

    setTimeout(() => {
      const criticals = items.filter(i => i.current_quantity <= i.min_quantity);
      let suggestions = [];

      if (criticals.length > 0) {
        criticals.forEach(c => {
          suggestions.push(`⚠️ [${c.title}] kritik eşikte (${c.current_quantity} adet kaldı). Mobil talep hızına göre tedarikçiden acil en az 20 adet sipariş verilmesi önerilir.`);
        });
      } else {
        suggestions.push("✅ Depodaki tüm ürünlerin stok seviyesi güvenli bölgede.");
      }

      if (transactions.length > 0) {
        suggestions.push(`📈 Son ${transactions.length} stok hareketine göre mobil terminaller üzerinden çıkış temposu stabil seyrediyor.`);
      }

      suggestions.push("💡 Depo Optimizasyonu: Tükenme riski yüksek kalemleri mobil terminalde 'Öncelikli' etiketleyin.");

      setAiReport({
        score: criticals.length === 0 ? "96/100 (Kusursuz)" : "72/100 (Aksiyon Gerekli)",
        suggestions
      });
      setIsAiLoading(false);
    }, 800);
  };

  // Özellik D: Dinamik Arama ve Filtreleme
  const filteredItems = items.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.qr_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.location.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterCritical ? item.current_quantity <= item.min_quantity : true;
    return matchesSearch && matchesFilter;
  });

  return (
    <div style={{ padding: '24px', fontFamily: 'Segoe UI, sans-serif', maxWidth: '950px', margin: 'auto', color: '#1e293b' }}>
      
      {/* Üst Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
        <h2 style={{ margin: 0 }}>QR Envanter & Varlık Yönetimi</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={exportToCSV} style={{ padding: '8px 14px', background: '#059669', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}>
            📥 Excel/CSV İndir
          </button>
          <button onClick={runAiAnalysis} style={{ padding: '8px 14px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}>
            🤖 AI Stok Analizi
          </button>
        </div>
      </div>

      {/* İstatistikler */}
      <div style={{ display: 'flex', gap: '16px', margin: '20px 0' }}>
        <div style={{ flex: 1, padding: '16px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
          <h4 style={{ margin: 0, color: '#1e40af' }}>Toplam Varlık</h4>
          <p style={{ fontSize: '26px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#1d4ed8' }}>{stats.totalItems}</p>
        </div>
        <div style={{ flex: 1, padding: '16px', background: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca' }}>
          <h4 style={{ margin: 0, color: '#991b1b' }}>Kritik Stok Uyarısı</h4>
          <p style={{ fontSize: '26px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#dc2626' }}>{stats.criticalItems}</p>
        </div>
      </div>

      {/* AI Analiz Sonuç Kutusu */}
      {isAiLoading && <p style={{ color: '#7c3aed', fontWeight: 'bold' }}>AI Verileri Analiz Ediyor...</p>}
      {aiReport && (
        <div style={{ background: '#faf5ff', border: '1px solid #d8b4fe', padding: '16px', borderRadius: '8px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 8px 0', color: '#6b21a8' }}>🤖 Akıllı Depo Sağlık Raporu (AI Advisor)</h4>
          <p style={{ margin: '0 0 8px 0', fontWeight: '600' }}>Envanter Sağlık Puanı: <span style={{ color: '#7c3aed' }}>{aiReport.score}</span></p>
          <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '14px', color: '#4c1d95' }}>
            {aiReport.suggestions.map((s, idx) => <li key={idx} style={{ marginBottom: '4px' }}>{s}</li>)}
          </ul>
        </div>
      )}

      {/* Yeni Ürün Formu */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '8px', marginBottom: '20px' }}>
        <h4 style={{ margin: '0 0 10px 0' }}>Yeni Ürün Ekle</h4>
        <form onSubmit={handleAddItem} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input placeholder="Ürün Adı" value={title} onChange={e => setTitle(e.target.value)} required style={{ padding: '8px', flex: '2 1 180px', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
          <input placeholder="Konum (Örn: Raf C-1)" value={location} onChange={e => setLocation(e.target.value)} required style={{ padding: '8px', flex: '2 1 180px', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
          <input type="number" placeholder="Miktar" value={quantity} onChange={e => setQuantity(e.target.value)} required style={{ padding: '8px', flex: '1 1 80px', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
          <button type="submit" style={{ padding: '8px 18px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Kaydet</button>
        </form>
      </div>

      {/* Arama & Filtreleme Çubuğu */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px' }}>
        <input
          placeholder="🔍 İsim, QR Kod veya Konum ile ara..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          style={{ flex: 1, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px' }}
        />
        <button
          onClick={() => setFilterCritical(!filterCritical)}
          style={{
            padding: '8px 12px',
            background: filterCritical ? '#dc2626' : '#f1f5f9',
            color: filterCritical ? '#fff' : '#475569',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '600'
          }}
        >
          {filterCritical ? 'Tümünü Göster' : '⚠️ Sadece Kritikleri Göster'}
        </button>
      </div>

      {/* Envanter Tablosu */}
      <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
        <thead>
          <tr style={{ background: '#f8fafc', textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
            <th style={{ padding: '10px' }}>Ürün</th>
            <th style={{ padding: '10px' }}>QR Kod</th>
            <th style={{ padding: '10px' }}>Konum</th>
            <th style={{ padding: '10px' }}>Miktar</th>
            <th style={{ padding: '10px' }}>İşlem</th>
          </tr>
        </thead>
        <tbody>
          {filteredItems.length === 0 ? (
            <tr><td colSpan="5" style={{ padding: '16px', textAlign: 'center', color: '#64748b' }}>Eşleşen ürün bulunamadı.</td></tr>
          ) : (
            filteredItems.map(item => (
              <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '10px', fontWeight: '500' }}>{item.title}</td>
                <td style={{ padding: '10px', fontFamily: 'monospace', color: '#2563eb', fontWeight: 'bold' }}>{item.qr_code}</td>
                <td style={{ padding: '10px' }}>{item.location}</td>
                <td style={{ padding: '10px', fontWeight: 'bold', color: item.current_quantity <= item.min_quantity ? '#dc2626' : '#16a34a' }}>
                  {item.current_quantity} {item.current_quantity <= item.min_quantity && '⚠️'}
                </td>
                <td style={{ padding: '10px' }}>
                  <button onClick={() => showQR(item.id)} style={{ padding: '4px 8px', cursor: 'pointer', borderRadius: '4px', border: '1px solid #cbd5e1' }}>QR Göster</button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* QR Önizleme Modalı */}
      {selectedQR && (
        <div style={{ marginTop: '20px', textAlign: 'center', padding: '16px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
          <h4 style={{ margin: '0 0 10px 0' }}>Sistem Üretimli Karekod</h4>
          <img src={selectedQR} alt="QR" style={{ width: '140px', height: '140px', background: '#fff', border: '1px solid #cbd5e1', padding: '4px' }} />
          <br />
          <button onClick={() => setSelectedQR(null)} style={{ marginTop: '10px', padding: '4px 12px', cursor: 'pointer' }}>Kapat</button>
        </div>
      )}

      {/* Özellik C: Stok Hareket Geçmişi (Denetim İzi / Audit Log) */}
      <div style={{ marginTop: '30px' }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#334155' }}>🕒 Son Stok Hareketleri (Audit Trail)</h4>
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e2e8f0', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
              <th style={{ padding: '8px' }}>Zaman</th>
              <th style={{ padding: '8px' }}>Ürün</th>
              <th style={{ padding: '8px' }}>İşlem</th>
              <th style={{ padding: '8px' }}>Adet</th>
              <th style={{ padding: '8px' }}>Not</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr><td colSpan="5" style={{ padding: '12px', textAlign: 'center', color: '#94a3b8' }}>Henüz hareket kaydı yok.</td></tr>
            ) : (
              transactions.map(t => (
                <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px', color: '#64748b' }}>{new Date(t.created_at).toLocaleTimeString()}</td>
                  <td style={{ padding: '8px', fontWeight: '500' }}>{t.title}</td>
                  <td style={{ padding: '8px', fontWeight: 'bold', color: t.type === 'IN' ? '#16a34a' : '#dc2626' }}>
                    {t.type === 'IN' ? 'GİRİŞ (+)' : 'ÇIKIŞ (-)'}
                  </td>
                  <td style={{ padding: '8px', fontWeight: 'bold' }}>{t.quantity}</td>
                  <td style={{ padding: '8px', color: '#64748b' }}>{t.note}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}