/* =====================================================================
   WearAll.id — Store Config, Product Catalog & Helpers
   ===================================================================== */
(function (global) {
  'use strict';

  const STORE_CONFIG = {
    brandName: 'WearAll.id',
    /* Isi nomor WhatsApp admin format internasional tanpa '+' (contoh: '6281234567890').
       Jika masih kosong, checkout tetap membuka WhatsApp dengan ringkasan siap kirim & tombol salin. */
    whatsappNumber: '',
    setDiscount: 120000,
    bagStorageKey: 'wearall_bag_v1'
  };

  const PRODUCTS = [
    /* ---- BAJU (4) ---- */
    {
      id: 'baju-linen',
      category: 'baju',
      eyebrow: '100% Linen Alami',
      name: 'Kemeja Linen Relaxed',
      shortDesc: 'Sejuk di kulit dengan kerah santai dan kancing kerang.',
      spec: 'Ditenun dari serat linen 165gsm yang bernapas cepat. Potongan relaxed fit yang tetap rapi dipakai dimasukkan maupun dikeluarkan.',
      price: 429000,
      img: './images/baju-kemeja-linen.jpg',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Putih Gading', hex: '#f2efe9' },
        { name: 'Abu Batu', hex: '#c8c6c0' }
      ]
    },
    {
      id: 'baju-kaos',
      category: 'baju',
      eyebrow: '260gsm Katun Combed',
      name: 'Kaos Heavyweight Boxy',
      shortDesc: 'Tebal, tidak menerawang, kerah rib padat anti melar.',
      spec: 'Katun combed 260gsm dengan struktur jatuhan boxy yang bersih di bahu. Cocok dipakai tunggal atau sebagai lapisan dalam.',
      price: 229000,
      img: './images/baju-kaos-heavyweight.jpg',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Hitam Arang', hex: '#232325' },
        { name: 'Putih Tulang', hex: '#f5f4f0' }
      ]
    },
    {
      id: 'baju-overshirt',
      category: 'baju',
      eyebrow: 'Katun Twill 310gsm',
      name: 'Overshirt Katun Twill',
      shortDesc: 'Dua saku dada datar, fleksibel jadi kemeja atau luaran.',
      spec: 'Twill katun padat dengan finishing matte dan kancing senada. Ringan dibawa bepergian namun memberi struktur tegas di bahu.',
      price: 549000,
      img: './images/baju-overshirt-twill.jpg',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Olive Tua', hex: '#4f5848' },
        { name: 'Hitam Pekat', hex: '#1d1d1f' }
      ]
    },
    {
      id: 'baju-polo',
      category: 'baju',
      eyebrow: 'Rajut Halus Fine-Knit',
      name: 'Polo Rajut Kerah Terbuka',
      shortDesc: 'Tekstur rajut vertikal lembut dengan kerah tanpa kancing.',
      spec: 'Campuran katun-viscose rajut halus yang ringan dan dingin di iklim tropis. Memberi kesan rapi tanpa terasa kaku.',
      price: 389000,
      img: './images/baju-polo-knit.jpg',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Krem Pasir', hex: '#d8ccb9' },
        { name: 'Espresso', hex: '#3c342e' }
      ]
    },

    /* ---- CELANA (4) ---- */
    {
      id: 'celana-pleated',
      category: 'celana',
      eyebrow: 'Wool-Blend Ringan',
      name: 'Celana Pleated Wide-Leg',
      shortDesc: 'Lipit ganda di depan dengan jatuhan lurus yang tegas.',
      spec: 'Bahan wool-blend ringan anti kusut dengan lipit ganda dan garis setrika permanen. Nyaman duduk lama di kantor maupun perjalanan.',
      price: 549000,
      img: './images/celana-pleated-wide.jpg',
      sizes: ['28', '30', '32', '34'],
      colors: [
        { name: 'Abu Arang', hex: '#3b3c40' },
        { name: 'Hitam', hex: '#1b1b1d' }
      ]
    },
    {
      id: 'celana-chino',
      category: 'celana',
      eyebrow: 'Stretch Cotton Twill',
      name: 'Celana Chino Tapered',
      shortDesc: 'Meruncing rapi di pergelangan, lentur 2% elastane.',
      spec: 'Chino katun twill dengan sedikit elastisitas agar bebas melangkah. Jahitan kelim tersembunyi untuk tampilan minimalis.',
      price: 459000,
      img: './images/celana-chino-tapered.jpg',
      sizes: ['28', '30', '32', '34'],
      colors: [
        { name: 'Khaki Batu', hex: '#bfb49f' },
        { name: 'Navy Gelap', hex: '#242d3c' }
      ]
    },
    {
      id: 'celana-denim',
      category: 'celana',
      eyebrow: '13oz Selvedge Denim',
      name: 'Celana Denim Straight',
      shortDesc: 'Indigo pekat tanpa efek sobek, potongan lurus klasik.',
      spec: 'Denim selvedge 13oz yang mempertahankan bentuknya dan memudar alami mengikuti pemakaian. Jahitan kontras halus.',
      price: 629000,
      img: './images/celana-denim-straight.jpg',
      sizes: ['28', '30', '32', '34'],
      colors: [
        { name: 'Indigo Gelap', hex: '#232c3d' }
      ]
    },
    {
      id: 'celana-linen',
      category: 'celana',
      eyebrow: 'Linen Blend Drawstring',
      name: 'Celana Linen Relaxed',
      shortDesc: 'Pinggang tali tersembunyi, adem dipakai sepanjang hari.',
      spec: 'Potongan santai dengan tali serut di bagian dalam pinggang sehingga tetap terlihat rapi saat dipadukan dengan kemeja.',
      price: 449000,
      img: './images/celana-linen-relaxed.jpg',
      sizes: ['28', '30', '32', '34'],
      colors: [
        { name: 'Hitam Pekat', hex: '#1e1e20' },
        { name: 'Pasir Muda', hex: '#d3cabd' }
      ]
    }
  ];

  const SETS = [
    { topId: 'baju-linen', bottomId: 'celana-pleated', label: 'Set Kerja Santai' },
    { topId: 'baju-overshirt', bottomId: 'celana-chino', label: 'Set Akhir Pekan' },
    { topId: 'baju-kaos', bottomId: 'celana-linen', label: 'Set Monokrom' }
  ];

  function rupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  function byId(id) {
    return PRODUCTS.find((p) => p.id === id);
  }

  /**
   * Menerima nomor Indonesia dengan awalan 0, 62, atau +62 (termasuk spasi/tanda hubung).
   * Mengembalikan { valid, digits: '62...', display: '+62...' }.
   */
  function normalizeIndoPhone(raw) {
    const cleaned = String(raw || '').trim().replace(/[\s\-().]+/g, '');
    if (!/^(?:0|\+?62)[1-9][0-9]{7,12}$/.test(cleaned)) {
      return { valid: false, digits: '', display: '' };
    }
    let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
    if (digits.startsWith('0')) {
      digits = '62' + digits.slice(1);
    }
    return { valid: true, digits, display: '+' + digits };
  }

  global.WearAll = Object.assign(global.WearAll || {}, {
    STORE_CONFIG,
    PRODUCTS,
    SETS,
    rupiah,
    byId,
    normalizeIndoPhone
  });
})(window);
