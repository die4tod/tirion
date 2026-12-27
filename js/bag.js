/* =====================================================================
   WearAll.id — Persistent Shopping Bag & WhatsApp Checkout
   ===================================================================== */
(function (global) {
  'use strict';

  const WA = global.WearAll || {};
  const { STORE_CONFIG, byId, rupiah, normalizeIndoPhone } = WA;
  const SET_DISCOUNT = STORE_CONFIG.setDiscount;
  const STORAGE_KEY = STORE_CONFIG.bagStorageKey;

  const bag = [];
  let activeOrderText = '';

  const bagScrim = document.getElementById('bagScrim');
  const bagBody = document.getElementById('bagBody');
  const bagFoot = document.getElementById('bagFoot');
  const bagCount = document.getElementById('bagCount');
  const bagSub = document.getElementById('bagSub');
  const bagDiscRow = document.getElementById('bagDiscRow');
  const bagDisc = document.getElementById('bagDisc');
  const bagTotal = document.getElementById('bagTotal');
  const checkoutToggleBtn = document.getElementById('checkoutToggleBtn');
  const checkoutForm = document.getElementById('checkoutForm');
  const orderSummary = document.getElementById('orderSummary');
  const orderCodeBadge = document.getElementById('orderCodeBadge');
  const orderNotice = document.getElementById('orderNotice');
  const waSendLink = document.getElementById('waSendLink');
  const copyOrderBtn = document.getElementById('copyOrderBtn');
  const editOrderBtn = document.getElementById('editOrderBtn');
  const clearAfterOrderBtn = document.getElementById('clearAfterOrderBtn');

  function saveBag() {
    try {
      const payload = bag.map((it) => ({
        id: it.product.id,
        size: it.size,
        color: it.color,
        qty: it.qty
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) { /* ignore storage quota / private mode errors */ }
  }

  function loadBag() {
    bag.length = 0;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      parsed.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const product = byId(entry.id);
        if (!product) return;
        const size = product.sizes.includes(entry.size) ? entry.size : product.sizes[0];
        const colorObj = product.colors.find((c) => c.name === entry.color) || product.colors[0];
        const qty = Math.min(99, Math.max(1, Math.floor(Number(entry.qty) || 1)));
        const key = `${product.id}|${size}|${colorObj.name}`;
        const existing = bag.find((it) => it.key === key);
        if (existing) {
          existing.qty = Math.min(99, existing.qty + qty);
        } else {
          bag.push({ key, product, size, color: colorObj.name, qty });
        }
      });
    } catch (e) { /* ignore corrupted storage */ }
  }

  function hideOrderSummary() {
    activeOrderText = '';
    if (orderSummary) orderSummary.hidden = true;
  }

  function calcTotals() {
    const subtotal = bag.reduce((acc, it) => acc + it.product.price * it.qty, 0);
    const topCount = bag.filter((i) => i.product.category === 'baju').reduce((a, i) => a + i.qty, 0);
    const botCount = bag.filter((i) => i.product.category === 'celana').reduce((a, i) => a + i.qty, 0);
    const setPairs = Math.min(topCount, botCount);
    const discount = setPairs * SET_DISCOUNT;
    return { subtotal, topCount, botCount, setPairs, discount, total: subtotal - discount };
  }

  function renderBag() {
    const totalQty = bag.reduce((acc, it) => acc + it.qty, 0);
    if (bagCount) {
      bagCount.textContent = String(totalQty);
      bagCount.classList.toggle('has-items', totalQty > 0);
    }
    if (!bagBody || !bagFoot) return;

    if (bag.length === 0) {
      bagBody.innerHTML = `
        <div class="bag-empty">
          <p>Tas belanja masih kosong.</p>
          <button type="button" class="btn btn-primary" data-close-bag>Pilih Baju atau Celana</button>
        </div>`;
      bagFoot.hidden = true;
      hideOrderSummary();
      if (checkoutForm) checkoutForm.hidden = true;
      if (checkoutToggleBtn) checkoutToggleBtn.hidden = false;
      return;
    }

    bagBody.innerHTML = bag
      .map(
        (it) => `
      <div class="bag-item">
        <img src="${it.product.img}" alt="${it.product.name}" width="72" height="90">
        <div>
          <h3>${it.product.name}</h3>
          <p class="meta">${it.color} · Ukuran ${it.size}</p>
          <div class="bag-item-foot">
            <div class="qty" aria-label="Jumlah">
              <button type="button" data-qty-delta="-1" data-bag-key="${it.key}" aria-label="Kurangi">−</button>
              <span>${it.qty}</span>
              <button type="button" data-qty-delta="1" data-bag-key="${it.key}" aria-label="Tambah">+</button>
            </div>
            <span class="num" style="font-weight:600;font-size:14px">${rupiah(it.product.price * it.qty)}</span>
          </div>
          <button type="button" class="bag-remove" data-bag-remove="${it.key}">Hapus</button>
        </div>
      </div>`
      )
      .join('');

    const { subtotal, discount, total } = calcTotals();
    bagSub.textContent = rupiah(subtotal);
    if (discount > 0) {
      bagDiscRow.hidden = false;
      bagDisc.textContent = `-${rupiah(discount)}`;
    } else {
      bagDiscRow.hidden = true;
    }
    bagTotal.textContent = rupiah(total);
    bagFoot.hidden = false;
  }

  function addToBag(product, size, color) {
    if (!product) return;
    const key = `${product.id}|${size}|${color}`;
    const existing = bag.find((item) => item.key === key);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + 1);
    } else {
      bag.push({ key, product, size, color, qty: 1 });
    }
    hideOrderSummary();
    if (checkoutForm && checkoutToggleBtn) {
      checkoutToggleBtn.hidden = !checkoutForm.hidden;
    }
    saveBag();
    renderBag();
  }

  function updateBagQty(key, delta) {
    const idx = bag.findIndex((i) => i.key === key);
    if (idx === -1) return;
    bag[idx].qty += delta;
    if (bag[idx].qty <= 0) bag.splice(idx, 1);
    else if (bag[idx].qty > 99) bag[idx].qty = 99;
    hideOrderSummary();
    if (checkoutForm && checkoutToggleBtn && bag.length > 0 && checkoutForm.hidden) {
      checkoutToggleBtn.hidden = false;
    }
    saveBag();
    renderBag();
  }

  function removeFromBag(key) {
    const idx = bag.findIndex((i) => i.key === key);
    if (idx === -1) return;
    bag.splice(idx, 1);
    hideOrderSummary();
    if (checkoutForm && checkoutToggleBtn && bag.length > 0 && checkoutForm.hidden) {
      checkoutToggleBtn.hidden = false;
    }
    saveBag();
    renderBag();
  }

  function clearBag() {
    bag.length = 0;
    hideOrderSummary();
    saveBag();
    if (checkoutForm) checkoutForm.reset();
    renderBag();
  }

  function buildOrderMessage(orderCode, customer) {
    const { subtotal, setPairs, discount, total } = calcTotals();
    const lines = [
      `Halo ${STORE_CONFIG.brandName}, saya ingin memesan:`,
      `Kode Pesanan: ${orderCode}`,
      '',
      'Daftar Pesanan:'
    ];
    bag.forEach((it, idx) => {
      lines.push(
        `${idx + 1}. ${it.product.name} (${it.color}, Ukuran ${it.size}) x${it.qty} — ${rupiah(it.product.price * it.qty)}`
      );
    });
    lines.push('');
    lines.push(`Subtotal: ${rupiah(subtotal)}`);
    if (discount > 0) {
      lines.push(`Potongan Set (${setPairs}x): -${rupiah(discount)}`);
    }
    lines.push(`Total: ${rupiah(total)}`);
    lines.push('');
    lines.push(`Nama: ${customer.name}`);
    lines.push(`WhatsApp: ${customer.phoneDisplay}`);
    lines.push(`Alamat: ${customer.address}`);
    lines.push('');
    lines.push('Mohon konfirmasi ketersediaan stok dan ongkos kirim. Terima kasih.');
    return lines.join('\n');
  }

  function getStoreWhatsAppDigits() {
    const raw = String(STORE_CONFIG.whatsappNumber || '').replace(/\D/g, '');
    if (!raw) return '';
    return raw.startsWith('0') ? '62' + raw.slice(1) : raw;
  }

  function buildWhatsAppUrl(message) {
    const digits = getStoreWhatsAppDigits();
    const encoded = encodeURIComponent(message);
    return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function bindBagCheckout() {
    if (checkoutToggleBtn && checkoutForm) {
      checkoutToggleBtn.addEventListener('click', () => {
        hideOrderSummary();
        checkoutToggleBtn.hidden = true;
        checkoutForm.hidden = false;
        const nameInput = document.getElementById('custName');
        if (nameInput) nameInput.focus();
      });

      /* Validate ONLY after submit */
      checkoutForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (bag.length === 0) return;
        const nameEl = document.getElementById('custName');
        const phoneEl = document.getElementById('custPhone');
        const addrEl = document.getElementById('custAddr');
        const phoneParsed = normalizeIndoPhone(phoneEl.value);

        const checks = [
          { el: nameEl, err: document.getElementById('errName'), ok: nameEl.value.trim().length >= 2 },
          { el: phoneEl, err: document.getElementById('errPhone'), ok: phoneParsed.valid },
          { el: addrEl, err: document.getElementById('errAddr'), ok: addrEl.value.trim().length >= 8 }
        ];

        let firstBad = null;
        checks.forEach(({ el, err, ok }) => {
          el.setAttribute('aria-invalid', ok ? 'false' : 'true');
          err.hidden = ok;
          if (!ok && !firstBad) firstBad = el;
        });
        if (firstBad) {
          firstBad.focus();
          return;
        }

        const orderCode = 'WA-' + String(Math.floor(100000 + Math.random() * 900000));
        activeOrderText = buildOrderMessage(orderCode, {
          name: nameEl.value.trim(),
          phoneDisplay: phoneParsed.display,
          address: addrEl.value.trim()
        });

        const hasStoreNumber = Boolean(getStoreWhatsAppDigits());
        if (orderCodeBadge) orderCodeBadge.textContent = orderCode;
        if (waSendLink) waSendLink.href = buildWhatsAppUrl(activeOrderText);
        if (orderNotice) {
          orderNotice.textContent = hasStoreNumber
            ? 'Ketuk tombol di bawah untuk membuka WhatsApp dan mengirim pesanan ke admin. Isi tas tetap disimpan sampai Anda mengosongkannya.'
            : 'Nomor WhatsApp admin belum diatur di js/data.js. Anda tetap dapat membuka WhatsApp untuk memilih kontak atau menyalin detail pesanan. Isi tas tidak dihapus otomatis.';
        }

        checkoutForm.hidden = true;
        if (checkoutToggleBtn) checkoutToggleBtn.hidden = true;
        if (orderSummary) orderSummary.hidden = false;
        if (WA.showToast) WA.showToast(`Ringkasan ${orderCode} siap dikirim via WhatsApp`);
      });
    }

    if (copyOrderBtn) {
      copyOrderBtn.addEventListener('click', () => {
        if (!activeOrderText) return;
        copyTextToClipboard(activeOrderText)
          .then(() => {
            if (WA.showToast) WA.showToast('Detail pesanan disalin ke clipboard');
          })
          .catch(() => {
            if (WA.showToast) WA.showToast('Gagal menyalin otomatis, gunakan tombol Buka WhatsApp');
          });
      });
    }

    if (editOrderBtn) {
      editOrderBtn.addEventListener('click', () => {
        hideOrderSummary();
        if (checkoutForm) checkoutForm.hidden = false;
        if (checkoutToggleBtn) checkoutToggleBtn.hidden = true;
      });
    }

    if (clearAfterOrderBtn) {
      clearAfterOrderBtn.addEventListener('click', () => {
        clearBag();
        if (WA.closeBag) WA.closeBag();
        if (WA.showToast) WA.showToast('Tas belanja dikosongkan');
      });
    }
  }

  function initBag() {
    loadBag();
    bindBagCheckout();
    renderBag();
  }

  global.WearAll = Object.assign(global.WearAll || {}, {
    bag,
    initBag,
    renderBag,
    addToBag,
    updateBagQty,
    removeFromBag,
    clearBag,
    bagScrim
  });
})(window);
