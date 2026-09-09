import { useEffect, useState } from 'react';

const MAX_SHELF_CAPACITY = 10000;
const DEPOT_LIST = ['Depo A', 'Depo B', 'Depo C', 'Depo D', 'Depo E', 'IT Odası'];
const SHELF_LIST = ['Raf 1', 'Raf 2', 'Raf 3', 'Raf 4'];

export default function App() {
  const [activeTab, setActiveTab] = useState('inventory');
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ totalItems: 0, criticalItems: 0 });

  // Yeni Ürün Form State'leri
  const [title, setTitle] = useState('');
  const [selectedDepot, setSelectedDepot] = useState('Depo A');
  const [selectedShelf, setSelectedShelf] = useState('Raf 1');
  const [quantity, setQuantity] = useState(100);
  const [isCriticalCheck, setIsCriticalCheck] = useState(false);
  const [selectedQR, setSelectedQR] = useState(null);

  // Düzenleme Modalı State'leri
  const [editingItem, setEditingItem] = useState(null);
  const [editDepot, setEditDepot] = useState('Depo A');
  const [editShelf, setEditShelf] = useState('Raf 1');
  const [editQty, setEditQty] = useState('100');

  // Arama, Filtreleme ve Sıralama
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCritical, setFilterCritical] = useState(false);
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('NEWEST');

  // AI Danışmanı State'leri
  const [aiReport, setAiReport] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const fetchDashboard = async () => {
    try {
      const resItems = await fetch('https://depo-yonetim-sistemi.onrender.com/api/items');
      if (resItems.ok) setItems(await resItems.json());

      const resStats = await fetch('https://depo-yonetim-sistemi.onrender.com/api/dashboard');
      if (resStats.ok) setStats(await resStats.json());

      const resLogs = await fetch('https://depo-yonetim-sistemi.onrender.com/api/transactions');
      if (resLogs.ok) setTransactions(await resLogs.json());
    } catch (e) {
      console.warn("Backend bağlantı kontrolü:", e);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleAddItem = async (e) => {
    e.preventDefault();
    const finalLocation = `${selectedDepot} / ${selectedShelf}`;

    try {
      const res = await fetch('https://depo-yonetim-sistemi.onrender.com/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          location: finalLocation,
          current_quantity: Number(quantity),
          min_quantity: 50,
          is_critical: isCriticalCheck
        })
      });
      if (res.ok) {
        setTitle('');
        setQuantity(100);
        setIsCriticalCheck(false);
        fetchDashboard();
      } else {
        alert("Ürün eklenemedi.");
      }
    } catch (err) {
      alert("Backend bağlantı hatası.");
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
      alert("QR kod alınamadı.");
    }
  };

  // Düzenleme Modalını Aç
  const openEditModal = (item) => {
    setEditingItem(item);
    const locParts = item.location.split('/');
    setEditDepot(locParts[0] ? locParts[0].trim() : 'Depo A');
    setEditShelf(locParts[1] ? locParts[1].trim() : 'Raf 1');
    setEditQty(String(item.current_quantity));
  };

  // Düzenlemeyi Backend'e Kaydet
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
      const res = await fetch(`https://depo-yonetim-sistemi.onrender.com/api/items/${editingItem.id}/update-all`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({
          location: `${editDepot} / ${editShelf}`,
          current_quantity: parseInt(editQty, 10) || 0,
          note: 'Web Paneli Düzenleme'
        })
      });

      if (res.ok) {
        setEditingItem(null);
        fetchDashboard();
      } else {
        const errData = await res.json();
        alert(`Güncelleme kaydedilemedi: ${errData.error || 'Hata oluştu'}`);
      }
    } catch (err) {
      alert("Sunucuya ulaşılamadı. Backend terminalini kontrol edin.");
    }
  };

  const exportToCSV = () => {
    if (items.length === 0) return alert("İndirilecek kayıt yok!");
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "ID,Urun Adi,QR Kod,Konum,Mevcut Stok,Kritik Esik\n";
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

 // Toplu QR Etiketi Yazdırma (Gerçek Karekod Görselli)
  const printQRLabels = () => {
    if (items.length === 0) return alert("Basılacak ürün bulunamadı!");

    const printWindow = window.open('', '_blank');
    let html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Toplu QR Barkod Etiket Tabakası</title>
          <style>
            body { 
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
              padding: 20px; 
              background: #fff;
            }
            .grid { 
              display: grid; 
              grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); 
              gap: 16px; 
            }
            .label-card { 
              border: 1.5px dashed #4f46e5; 
              border-radius: 8px; 
              padding: 12px; 
              text-align: center; 
              background: #faf5ff;
              page-break-inside: avoid;
            }
            .title { 
              font-size: 13px; 
              font-weight: bold; 
              color: #1e1b4b; 
              margin-bottom: 6px; 
              white-space: nowrap; 
              overflow: hidden; 
              text-overflow: ellipsis; 
            }
            .qr-img { 
              width: 110px; 
              height: 110px; 
              background: #fff; 
              border: 1px solid #e2e8f0; 
              padding: 4px; 
              border-radius: 6px; 
              margin: 4px auto; 
            }
            .code { 
              font-family: monospace; 
              font-size: 11px; 
              font-weight: bold; 
              color: #4f46e5; 
              margin-top: 4px; 
            }
            .info { 
              font-size: 10px; 
              color: #64748b; 
              margin-top: 2px; 
            }
            @media print {
              body { padding: 0; }
              .label-card { border-color: #333; background: #fff; }
            }
          </style>
        </head>
        <body>
          <h2 style="text-align: center; color: #1e1b4b; margin-bottom: 20px;">
            Depo & Envanter Barkod Etiket Sayfası
          </h2>
          <div class="grid">
    `;

    items.forEach(item => {
      // Doğrudan ürünün qr_code değerinden anlık karekod görseli üretilir
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(item.qr_code)}`;
      
      html += `
        <div class="label-card">
          <div class="title">${item.title}</div>
          <img class="qr-img" src="${qrUrl}" alt="QR" />
          <div class="code">${item.qr_code}</div>
          <div class="info">${item.location}</div>
          <div class="info">Mevcut: <b>${item.current_quantity} Adet</b></div>
        </div>
      `;
    });

    html += `
          </div>
          <script>
            // Görsellerin yüklenmesini bekleyip öyle yazdır
            window.onload = function() { 
              setTimeout(function() {
                window.print(); 
              }, 600);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const runAiAnalysis = () => {
    setIsAiLoading(true);
    setTimeout(() => {
      const criticals = items.filter(i => i.current_quantity <= i.min_quantity);
      const totalStock = items.reduce((acc, curr) => acc + curr.current_quantity, 0);

      const locationMap = {};
      items.forEach(i => {
        const depot = i.location.split('/')[0].trim();
        locationMap[depot] = (locationMap[depot] || 0) + 1;
      });

      let risks = [];
      let logistics = [];
      let recommendations = [];

      if (criticals.length > 0) {
        criticals.forEach(c => {
          risks.push(`[${c.title}] kritik seviyede (${c.current_quantity} adet). Emniyet stoğu (${c.min_quantity}) altına düşüldü.`);
        });
      } else {
        risks.push("Depo genelinde kritik tükenme riski taşıyan ürün bulunmamaktadır.");
      }

      const topDepot = Object.keys(locationMap).reduce((a, b) => locationMap[a] > locationMap[b] ? a : b, 'Depo A');
      logistics.push(`En yüksek stok yoğunluğu [${topDepot}] alanında (${locationMap[topDepot] || 0} farklı kalem kayıtlı).`);
      logistics.push(`Maksimum 10.000 kapasiteli raflarda genel doluluk dengeli dağılmıştır.`);

      if (criticals.length > 0) {
        recommendations.push(`Kritik ${criticals.length} kalem için acil satınalma siparişi açılmalıdır.`);
      }
      recommendations.push(`Mobil terminal çıkış frekansı yüksek ürünlerin A-Raf gruplarında tutulması tavsiye edilir.`);

      const score = items.length === 0 ? 100 : Math.max(35, Math.round(100 - (criticals.length / items.length) * 60));

      setAiReport({
        score: `${score}/100`,
        status: score > 75 ? 'Optimal ve Dengeli' : 'Acil İkmal Gerekli',
        totalStock,
        risks,
        logistics,
        recommendations
      });
      setIsAiLoading(false);
    }, 600);
  };

  const filteredItems = items
    .filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            item.qr_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            item.location.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCritical = filterCritical ? item.current_quantity <= item.min_quantity : true;
      const matchesLocation = locationFilter === 'ALL' ? true : item.location.includes(locationFilter);
      return matchesSearch && matchesCritical && matchesLocation;
    })
    .sort((a, b) => {
      if (sortBy === 'QTY_ASC') return a.current_quantity - b.current_quantity;
      if (sortBy === 'QTY_DESC') return b.current_quantity - a.current_quantity;
      if (sortBy === 'TITLE') return a.title.localeCompare(b.title);
      return b.id - a.id;
    });

  const depotDetailedStats = DEPOT_LIST.map(depotName => {
    const depotItems = items.filter(i => i.location.includes(depotName));
    const totalQty = depotItems.reduce((acc, curr) => acc + curr.current_quantity, 0);
    const criticalCount = depotItems.filter(i => i.current_quantity <= i.min_quantity).length;
    
    const occupiedShelves = [1, 2, 3, 4].filter(shelf =>
      depotItems.some(i => i.location.toLowerCase().includes(`raf ${shelf}`))
    ).length;

    const totalDepotCapacity = 4 * MAX_SHELF_CAPACITY;
    const occupancyPercent = Math.min(100, Math.round((totalQty / totalDepotCapacity) * 100));

    return {
      name: depotName,
      varietyCount: depotItems.length,
      totalQty,
      criticalCount,
      occupiedShelves,
      emptyShelves: 4 - occupiedShelves,
      occupancyPercent
    };
  });

  const criticalItemsList = items.filter(i => i.current_quantity <= i.min_quantity);

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)', padding: '28px 16px', fontFamily: 'Segoe UI, sans-serif', color: '#1e293b' }}>
      <div style={{ maxWidth: '1120px', margin: 'auto' }}>
        
        {/* KRİTİK UYARI BANDI */}
        {criticalItemsList.length > 0 && (
          <div style={{ background: '#fef2f2', border: '1px solid #f87171', padding: '12px 18px', borderRadius: '10px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 2px 4px rgba(220, 38, 38, 0.08)' }}>
            <div>
              <span style={{ fontWeight: 'bold', color: '#991b1b' }}>🚨 DİKKAT: {criticalItemsList.length} Kalem Ürün Kritik Eşikte!</span>
              <span style={{ color: '#b91c1c', fontSize: '13px', marginLeft: '10px' }}>
                ({criticalItemsList.map(c => c.title).slice(0, 3).join(', ')}{criticalItemsList.length > 3 ? '...' : ''})
              </span>
            </div>
            <button
              onClick={() => { setActiveTab('inventory'); setFilterCritical(true); }}
              style={{ padding: '6px 14px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}
            >
              Hemen İncele
            </button>
          </div>
        )}

        {/* ÜST PANEL */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '26px', color: '#1e1b4b', fontWeight: '800', letterSpacing: '-0.5px' }}>
              Depo & QR Envanter Yönetimi
            </h2>
            <p style={{ margin: '4px 0 0 0', color: '#6366f1', fontSize: '14px', fontWeight: '600' }}>
              Kurumsal Depo Krokisi, Mobil Terminal ve Akıllı Karar Destek
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={printQRLabels} style={{ padding: '9px 15px', background: '#4f46e5', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 2px 4px rgba(79, 70, 229, 0.2)' }}>
              🏷️ Toplu Etiket Yazdır
            </button>
            <button onClick={exportToCSV} style={{ padding: '9px 15px', background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)' }}>
              📥 Excel / CSV İndir
            </button>
          </div>
        </div>

        {/* ÖZET KARTLAR */}
        <div style={{ display: 'flex', gap: '16px', marginBottom: '22px' }}>
          <div style={{ flex: 1, padding: '16px 20px', background: '#fff', borderRadius: '12px', border: '1px solid #e0e7ff', boxShadow: '0 4px 6px -1px rgba(79, 70, 229, 0.05)' }}>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', textTransform: 'uppercase' }}>Toplam Varlık Kalemi</span>
            <p style={{ fontSize: '28px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#312e81' }}>{stats.totalItems}</p>
          </div>
          <div style={{ flex: 1, padding: '16px 20px', background: '#fff', borderRadius: '12px', border: '1px solid #fee2e2', boxShadow: '0 4px 6px -1px rgba(220, 38, 38, 0.05)' }}>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#dc2626', textTransform: 'uppercase' }}>Kritik Stok Uyarısı</span>
            <p style={{ fontSize: '28px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#991b1b' }}>{stats.criticalItems}</p>
          </div>
        </div>

        {/* SEKME GEÇİŞLERİ */}
        <div style={{ display: 'flex', gap: '6px', borderBottom: '2px solid #e2e8f0', marginBottom: '22px', flexWrap: 'wrap' }}>
          <button onClick={() => setActiveTab('inventory')} style={{ padding: '11px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: activeTab === 'inventory' ? '#4f46e5' : '#64748b', borderBottom: activeTab === 'inventory' ? '3px solid #4f46e5' : '3px solid transparent' }}>
            📦 Envanter Listesi & Kayıt
          </button>
          <button onClick={() => setActiveTab('map')} style={{ padding: '11px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: activeTab === 'map' ? '#0284c7' : '#64748b', borderBottom: activeTab === 'map' ? '3px solid #0284c7' : '3px solid transparent' }}>
            🗺️ 2D Depo Krokisi (Harita)
          </button>
          <button onClick={() => setActiveTab('analytics')} style={{ padding: '11px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: activeTab === 'analytics' ? '#d97706' : '#64748b', borderBottom: activeTab === 'analytics' ? '3px solid #d97706' : '3px solid transparent' }}>
            📊 Depo Doluluk Analitiği
          </button>
          <button onClick={() => { setActiveTab('ai'); if (!aiReport) runAiAnalysis(); }} style={{ padding: '11px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: activeTab === 'ai' ? '#7c3aed' : '#64748b', borderBottom: activeTab === 'ai' ? '3px solid #7c3aed' : '3px solid transparent' }}>
            🤖 AI Depo Danışmanı
          </button>
          <button onClick={() => { setActiveTab('logs'); fetchDashboard(); }} style={{ padding: '11px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: activeTab === 'logs' ? '#0f766e' : '#64748b', borderBottom: activeTab === 'logs' ? '3px solid #0f766e' : '3px solid transparent' }}>
            🕒 Hareket Geçmişi (Audit Trail)
          </button>
        </div>

        {/* ================= SEKME 1: ENVANTER ================= */}
        {activeTab === 'inventory' && (
          <div>
            <div style={{ background: '#fff', border: '1px solid #e0e7ff', padding: '20px', borderRadius: '12px', marginBottom: '22px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)' }}>
              <h4 style={{ margin: '0 0 14px 0', color: '#1e1b4b' }}>➕ Yeni Ürün / Demirbaş Tanımla</h4>
              <form onSubmit={handleAddItem}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                  <input placeholder="Ürün Adı" value={title} onChange={e => setTitle(e.target.value)} required style={{ padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
                  
                  <select value={selectedDepot} onChange={e => setSelectedDepot(e.target.value)} style={{ padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff' }}>
                    {DEPOT_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>

                  <select value={selectedShelf} onChange={e => setSelectedShelf(e.target.value)} style={{ padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff' }}>
                    {SHELF_LIST.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>

                  <input type="number" placeholder="Miktar" value={quantity} onChange={e => setQuantity(e.target.value)} required style={{ padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />

                  <button type="submit" style={{ padding: '10px 20px', background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                    Sisteme Kaydet
                  </button>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#dc2626', fontWeight: 'bold', cursor: 'pointer' }}>
                  <input type="checkbox" checked={isCriticalCheck} onChange={e => setIsCriticalCheck(e.target.checked)} style={{ width: '16px', height: '16px' }} />
                  ⚠️ Doğrudan 'Kritik Stok' Olarak Kaydet (Acil İkmal)
                </label>
              </form>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '14px' }}>
              <input placeholder="🔍 İsim, QR kod veya raf ara..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ flex: '2 1 200px', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />

              <select value={locationFilter} onChange={e => setLocationFilter(e.target.value)} style={{ padding: '9px 10px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff' }}>
                <option value="ALL">📍 Tüm Depolar</option>
                {DEPOT_LIST.map(d => <option key={d} value={d}>{d}</option>)}
              </select>

              <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ padding: '9px 10px', border: '1px solid #cbd5e1', borderRadius: '8px', background: '#fff' }}>
                <option value="NEWEST">⏳ En Yeni Eklenen</option>
                <option value="QTY_ASC">📉 Stok: Azdan Çoğa</option>
                <option value="QTY_DESC">📈 Stok: Çoktan Aza</option>
                <option value="TITLE">🔤 İsim (A-Z)</option>
              </select>

              <button onClick={() => setFilterCritical(!filterCritical)} style={{ padding: '9px 14px', background: filterCritical ? '#dc2626' : '#fff', color: filterCritical ? '#fff' : '#475569', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                {filterCritical ? 'Tümünü Göster' : '⚠️ Sadece Kritikler'}
              </button>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e0e7ff', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
              <thead>
                <tr style={{ background: '#f8fafc', textAlign: 'left', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '12px' }}>Ürün Adı</th>
                  <th style={{ padding: '12px' }}>QR Kodu</th>
                  <th style={{ padding: '12px' }}>Konum & Raf</th>
                  <th style={{ padding: '12px' }}>Miktar</th>
                  <th style={{ padding: '12px' }}>Durum</th>
                  <th style={{ padding: '12px' }}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr><td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Kayıt bulunamadı.</td></tr>
                ) : (
                  filteredItems.map(item => {
                    const isCritical = item.current_quantity <= item.min_quantity;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9', background: isCritical ? '#fef2f2' : 'transparent', color: isCritical ? '#991b1b' : '#1e293b' }}>
                        <td style={{ padding: '12px', fontWeight: '600' }}>{item.title}</td>
                        <td style={{ padding: '12px', fontFamily: 'monospace', color: '#4f46e5', fontWeight: 'bold' }}>{item.qr_code}</td>
                        <td style={{ padding: '12px' }}>{item.location}</td>
                        <td style={{ padding: '12px', fontWeight: 'bold', fontSize: '15px' }}>{item.current_quantity}</td>
                        <td style={{ padding: '12px' }}>
                          {isCritical ? (
                            <span style={{ fontSize: '11px', background: '#fee2e2', color: '#dc2626', padding: '4px 8px', borderRadius: '4px', fontWeight: 'bold' }}>KRİTİK</span>
                          ) : (
                            <span style={{ fontSize: '11px', background: '#dcfce7', color: '#16a34a', padding: '4px 8px', borderRadius: '4px', fontWeight: 'bold' }}>GÜVENLİ</span>
                          )}
                        </td>
                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button onClick={() => showQR(item.id)} style={{ padding: '6px 12px', cursor: 'pointer', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontWeight: '600', color: '#4f46e5' }}>
                              QR Gör
                            </button>
                            <button onClick={() => openEditModal(item)} style={{ padding: '6px 12px', cursor: 'pointer', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: '600', color: '#0f172a' }}>
                              ⚙️ Düzenle
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* QR Önizleme Modalı */}
            {selectedQR && (
              <div style={{ marginTop: '20px', textAlign: 'center', padding: '20px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#1e1b4b' }}>Sistem Üretimli QR Etiketi</h4>
                <img src={selectedQR} alt="QR" style={{ width: '150px', height: '150px', background: '#fff', border: '1px solid #e2e8f0', padding: '6px', borderRadius: '8px' }} />
                <br />
                <button onClick={() => setSelectedQR(null)} style={{ marginTop: '14px', padding: '6px 18px', cursor: 'pointer', background: '#475569', color: '#fff', border: 'none', borderRadius: '6px' }}>Kapat</button>
              </div>
            )}

            {/* NİZAMİ ÜRÜN DÜZENLEME MODALI */}
            {editingItem && (
              <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999 }}>
                <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', width: '90%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
                  <h3 style={{ margin: '0 0 6px 0', color: '#1e1b4b' }}>⚙️ Ürün Bilgilerini Düzenle</h3>
                  <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>{editingItem.title} ({editingItem.qr_code})</p>

                  <form onSubmit={handleSaveEdit}>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#475569', marginBottom: '4px' }}>Hedef Depo:</label>
                    <select value={editDepot} onChange={e => setEditDepot(e.target.value)} style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', marginBottom: '12px', background: '#fff' }}>
                      {DEPOT_LIST.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>

                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#475569', marginBottom: '4px' }}>Hedef Raf:</label>
                    <select value={editShelf} onChange={e => setEditShelf(e.target.value)} style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', marginBottom: '12px', background: '#fff' }}>
                      {SHELF_LIST.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#475569', marginBottom: '4px' }}>Güncel Stok Adedi (Fiili Sayım):</label>
                    <input type="number" value={editQty} onChange={e => setEditQty(e.target.value)} required style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', marginBottom: '16px' }} />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" onClick={() => setEditingItem(null)} style={{ padding: '8px 16px', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>
                        İptal
                      </button>
                      <button type="submit" style={{ padding: '8px 20px', background: '#4f46e5', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                        💾 Değişiklikleri Kaydet
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
        )}

        {/* ================= SEKME 2: 2D DEPO KROKİSİ ================= */}
        {activeTab === 'map' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, color: '#312e81' }}>🗺️ İnteraktif Depo 2D Yerleşim Krokisi</h3>
              <div style={{ display: 'flex', gap: '10px', fontSize: '11px', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 2 }} /> Boş</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, background: '#dcfce7', border: '1px solid #86efac', borderRadius: 2 }} /> Dengeli (1-39%)</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, background: '#fef9c3', border: '1px solid #fde047', borderRadius: 2 }} /> Orta (40-79%)</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 2 }} /> Kritik/Dolu (80%+)</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '18px' }}>
              {DEPOT_LIST.map(zone => {
                const zoneItems = items.filter(i => i.location.includes(zone));

                return (
                  <div key={zone} style={{ background: '#fff', border: '1px solid #e0e7ff', borderRadius: '12px', padding: '16px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px', marginBottom: '12px' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '15px', color: '#1e1b4b' }}>{zone}</span>
                      <span style={{ fontSize: '11px', background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: '4px', fontWeight: '700' }}>
                        {zoneItems.length} Kalem
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                      {[1, 2, 3, 4].map(shelf => {
                        const shelfName = `Raf ${shelf}`;
                        const productOnShelf = zoneItems.find(i => i.location.toLowerCase().includes(shelfName.toLowerCase()));
                        const qty = productOnShelf ? productOnShelf.current_quantity : 0;
                        const occupancyRate = Math.min(100, Math.round((qty / MAX_SHELF_CAPACITY) * 100));
                        const isCritical = productOnShelf && productOnShelf.current_quantity <= productOnShelf.min_quantity;

                        let bgColor = '#f8fafc';
                        let borderColor = '#e2e8f0';
                        let badgeColor = '#64748b';

                        if (productOnShelf) {
                          if (isCritical || occupancyRate >= 80) {
                            bgColor = '#fee2e2';
                            borderColor = '#f87171';
                            badgeColor = '#dc2626';
                          } else if (occupancyRate >= 40) {
                            bgColor = '#fef9c3';
                            borderColor = '#facc15';
                            badgeColor = '#ca8a04';
                          } else {
                            bgColor = '#f0fdf4';
                            borderColor = '#86efac';
                            badgeColor = '#16a34a';
                          }
                        }

                        return (
                          <div
                            key={shelf}
                            style={{
                              padding: '10px',
                              borderRadius: '8px',
                              background: bgColor,
                              border: `1px solid ${borderColor}`,
                              minHeight: '80px',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#334155' }}>{shelfName}</span>
                              <span style={{ fontSize: '10px', fontWeight: 'bold', color: badgeColor }}>
                                %{occupancyRate} (Maks: 10.000)
                              </span>
                            </div>

                            {productOnShelf ? (
                              <div style={{ marginTop: '6px' }}>
                                <div style={{ fontSize: '12px', fontWeight: '600', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {productOnShelf.title}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                                  <span style={{ fontSize: '11px', fontWeight: 'bold', color: isCritical ? '#dc2626' : '#15803d' }}>
                                    Adet: {qty}
                                  </span>
                                  {isCritical && <span style={{ fontSize: '9px', background: '#dc2626', color: '#fff', padding: '1px 4px', borderRadius: '3px', fontWeight: 'bold' }}>KRİTİK</span>}
                                </div>
                              </div>
                            ) : (
                              <div style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', margin: 'auto 0' }}>Boş Alan</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= SEKME 3: DEPO DOLULUK ANALİTİĞİ ================= */}
        {activeTab === 'analytics' && (
          <div style={{ background: '#fff', border: '1px solid #e0e7ff', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
            <h3 style={{ margin: '0 0 6px 0', color: '#312e81' }}>📊 Depo Bazlı Kapasite, Hacim ve Doluluk Analitiği</h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#64748b' }}>6 Depolama Alanı ve Raf Başına 10.000 Birim Kapasite Matrisi</p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
              {depotDetailedStats.map(d => (
                <div key={d.name} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '15px', color: '#0f172a' }}>{d.name}</span>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: d.occupancyPercent >= 80 ? '#dc2626' : d.occupancyPercent >= 40 ? '#d97706' : '#16a34a' }}>
                      %{d.occupancyPercent} Doluluk
                    </span>
                  </div>

                  <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
                    <div style={{ width: `${d.occupancyPercent}%`, height: '100%', background: d.occupancyPercent >= 80 ? '#dc2626' : d.occupancyPercent >= 40 ? '#f59e0b' : '#4f46e5' }} />
                  </div>

                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: '1.8' }}>
                    <div>📦 Toplam Stok: <b>{d.totalQty} Adet</b> (Kapasite: 40.000)</div>
                    <div>🏷️ Kayıtlı Ürün Çeşidi: <b>{d.varietyCount} Kalem</b></div>
                    <div>📍 Dolu / Boş Raf: <b>{d.occupiedShelves} Dolu / {d.emptyShelves} Boş</b></div>
                    <div>⚠️ Kritik Ürün Sayısı: <b style={{ color: d.criticalCount > 0 ? '#dc2626' : '#16a34a' }}>{d.criticalCount}</b></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= SEKME 4: AI DANIŞMANI ================= */}
        {activeTab === 'ai' && (
          <div style={{ background: '#fff', border: '1px solid #e9d5ff', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(124, 58, 237, 0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#581c87' }}>🤖 Akıllı Depo & Talep Tahmin Danışmanı (AI Advisor)</h3>
                <p style={{ margin: '4px 0 0 0', color: '#7e22ce', fontSize: '13px' }}>Envanter yoğunluğu, tükenme oranları ve raf yerleşim analitiği</p>
              </div>
              <button onClick={runAiAnalysis} style={{ padding: '9px 18px', background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                🔄 Analizi Yenile
              </button>
            </div>

            {isAiLoading ? (
              <p style={{ color: '#7c3aed', fontWeight: 'bold' }}>Analiz motoru çalışıyor...</p>
            ) : aiReport ? (
              <div>
                <div style={{ display: 'flex', gap: '14px', marginBottom: '18px' }}>
                  <div style={{ flex: 1, background: '#faf5ff', padding: '14px', borderRadius: '10px', border: '1px solid #e9d5ff' }}>
                    <span style={{ fontSize: '11px', color: '#6b21a8', fontWeight: 'bold' }}>DEPO SAĞLIK PUANI</span>
                    <p style={{ fontSize: '24px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#7c3aed' }}>{aiReport.score}</p>
                  </div>
                  <div style={{ flex: 1, background: '#faf5ff', padding: '14px', borderRadius: '10px', border: '1px solid #e9d5ff' }}>
                    <span style={{ fontSize: '11px', color: '#6b21a8', fontWeight: 'bold' }}>DURUM DEĞERLENDİRMESİ</span>
                    <p style={{ fontSize: '18px', fontWeight: 'bold', margin: '6px 0 0 0', color: '#9333ea' }}>{aiReport.status}</p>
                  </div>
                  <div style={{ flex: 1, background: '#faf5ff', padding: '14px', borderRadius: '10px', border: '1px solid #e9d5ff' }}>
                    <span style={{ fontSize: '11px', color: '#6b21a8', fontWeight: 'bold' }}>TOPLAM SAYILAN ADET</span>
                    <p style={{ fontSize: '24px', fontWeight: 'bold', margin: '4px 0 0 0', color: '#059669' }}>{aiReport.totalStock}</p>
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', color: '#dc2626' }}>🚨 Stok Tükenme Riski:</h4>
                  <ul style={{ margin: 0, paddingLeft: '20px', color: '#475569', fontSize: '13px' }}>
                    {aiReport.risks.map((r, i) => <li key={i} style={{ marginBottom: '4px' }}>{r}</li>)}
                  </ul>
                </div>

                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', color: '#2563eb' }}>📊 Lojistik & Raf Dağılımı:</h4>
                  <ul style={{ margin: 0, paddingLeft: '20px', color: '#475569', fontSize: '13px' }}>
                    {aiReport.logistics.map((l, i) => <li key={i} style={{ marginBottom: '4px' }}>{l}</li>)}
                  </ul>
                </div>

                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <h4 style={{ margin: '0 0 6px 0', color: '#7c3aed' }}>💡 Akıllı Aksiyon Tavsiyeleri:</h4>
                  <ul style={{ margin: 0, paddingLeft: '20px', color: '#475569', fontSize: '13px' }}>
                    {aiReport.recommendations.map((rec, i) => <li key={i} style={{ marginBottom: '4px' }}>{rec}</li>)}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ================= SEKME 5: HAREKET GEÇMİŞİ ================= */}
        {activeTab === 'logs' && (
          <div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', color: '#0f766e' }}>🕒 Kronolojik Stok Hareketleri (Audit Trail)</h3>
            <p style={{ margin: '0 0 16px 0', color: '#64748b', fontSize: '13px' }}>Yeni eklemeler, mobil ve web tabanlı raf transferleri, sayım eşitlemeleri ve stok düşüşleri:</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', fontSize: '13px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
              <thead>
                <tr style={{ background: '#f0fdfa', textAlign: 'left', borderBottom: '2px solid #ccfbf1' }}>
                  <th style={{ padding: '12px' }}>Zaman</th>
                  <th style={{ padding: '12px' }}>Ürün Adı</th>
                  <th style={{ padding: '12px' }}>Barkod / QR</th>
                  <th style={{ padding: '12px' }}>İşlem Türü</th>
                  <th style={{ padding: '12px' }}>Miktar</th>
                  <th style={{ padding: '12px' }}>İşlem Notu / Kaynak</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr><td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>Henüz kayıtlı bir stok hareketi bulunmuyor.</td></tr>
                ) : (
                  transactions.map(t => (
                    <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px', color: '#64748b' }}>{new Date(t.created_at).toLocaleTimeString()}</td>
                      <td style={{ padding: '12px', fontWeight: '600' }}>{t.title}</td>
                      <td style={{ padding: '12px', fontFamily: 'monospace', color: '#0f766e' }}>{t.qr_code}</td>
                      <td style={{ padding: '12px', fontWeight: 'bold', color: t.type === 'IN' ? '#16a34a' : '#dc2626' }}>
                        {t.type === 'IN' ? '▲ GİRİŞ / DÜZENLEME' : '▼ ÇIKIŞ / DÜŞÜŞ'}
                      </td>
                      <td style={{ padding: '12px', fontWeight: 'bold' }}>{t.quantity}</td>
                      <td style={{ padding: '12px', color: '#64748b' }}>{t.note || 'İşlem yapıldı'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}