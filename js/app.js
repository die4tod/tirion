/* =====================================================================
   WearAll.id — Storefront UI, Set Builder, Modals & Navigation
   ===================================================================== */
(function (global) {
  'use strict';

  const WA = global.WearAll || {};
  const {
    STORE_CONFIG,
    PRODUCTS,
    SETS,
    rupiah,
    byId,
    addToBag,
    updateBagQty,
    removeFromBag,
    renderBag,
    initBag,
    bagScrim
  } = WA;

  /* ---- State ---- */
  let activeFilter = 'all';
  let activeSort = 'featured';
  let activeSetIdx = 0;
  let currentQv = null;
  let qvSelectedSize = '';
  let qvSelectedColor = '';
  let qvAddLocked = false;
  let setAddLocked = false;
  let lastTriggerEl = null;

  /* Per-set chosen color & size (user can customize both Baju & Celana before adding) */
  const setSelections = SETS.map((s) => {
    const top = byId(s.topId);
    const bot = byId(s.bottomId);
    return {
      topColor: top ? top.colors[0].name : '',
      topSize: top ? (top.sizes[1] || top.sizes[0]) : '',
      botColor: bot ? bot.colors[0].name : '',
      botSize: bot ? (bot.sizes[1] || bot.sizes[0]) : ''
    };
  });

  /* ---- Toast ---- */
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  WA.showToast = showToast;

  /* ---- Card Template ---- */
  function renderCard(p, delayIdx) {
    const swatches = p.colors
      .map((c) => `<span class="swatch-dot" style="background:${c.hex}" title="${c.name}"></span>`)
      .join('');
    const delay = delayIdx ? ` style="transition-delay:${Math.min(delayIdx, 3) * 60}ms"` : '';
    return `
      <article class="card pcard rv in"${delay}>
        <div class="media">
          <button type="button" class="media-trigger" data-quickview="${p.id}" aria-label="Lihat detail ${p.name}">
            <img src="${p.img}" alt="${p.name} — ${p.colors[0].name}" width="600" height="800" loading="lazy" decoding="async">
          </button>
        </div>
        <div class="pcard-body">
          <p class="pcard-eyebrow">${p.eyebrow}</p>
          <h3 class="pcard-title">${p.name}</h3>
          <p class="pcard-desc">${p.shortDesc}</p>
          <div class="pcard-swatches" aria-label="Pilihan warna">
            ${swatches}
            <span class="swatch-label">${p.colors[0].name}</span>
          </div>
          <div class="pcard-foot">
            <span class="pcard-price num">${rupiah(p.price)}</span>
            <button type="button" class="btn btn-primary" data-quickview="${p.id}">Pilih Ukuran</button>
          </div>
        </div>
      </article>
    `;
  }

  /* ---- Populate Sections ---- */
  const bajuGrid = document.getElementById('bajuGrid');
  const celanaGrid = document.getElementById('celanaGrid');
  const catalogGrid = document.getElementById('catalogGrid');

  if (bajuGrid) {
    bajuGrid.innerHTML = PRODUCTS.filter((p) => p.category === 'baju')
      .map((p, i) => renderCard(p, i))
      .join('');
  }
  if (celanaGrid) {
    celanaGrid.innerHTML = PRODUCTS.filter((p) => p.category === 'celana')
      .map((p, i) => renderCard(p, i))
      .join('');
  }

  function renderCatalog() {
    if (!catalogGrid) return;
    let list = PRODUCTS.filter((p) => activeFilter === 'all' || p.category === activeFilter);
    if (activeSort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (activeSort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    catalogGrid.innerHTML = list.map((p) => renderCard(p, 0)).join('');
  }
  renderCatalog();

  /* ---- Render Set Builder (with interactive color & size pickers) ---- */
  const setStage = document.getElementById('setStage');
  const setPriceNow = document.getElementById('setPriceNow');
  const setPriceOld = document.getElementById('setPriceOld');

  function renderSet() {
    const s = SETS[activeSetIdx];
    const sel = setSelections[activeSetIdx];
    const top = byId(s.topId);
    const bot = byId(s.bottomId);
    if (!top || !bot || !setStage || !sel) return;
    const sum = top.price + bot.price;

    const entries = [
      { role: 'top', label: 'BAJU', item: top, color: sel.topColor, size: sel.topSize },
      { role: 'bot', label: 'CELANA', item: bot, color: sel.botColor, size: sel.botSize }
    ];

    setStage.innerHTML = entries
      .map(({ role, label, item, color, size }) => {
        const colorPills = item.colors
          .map(
            (c) => `
          <button type="button" class="set-chip set-color-chip" role="radio"
            aria-checked="${c.name === color}" data-set-role="${role}" data-set-color="${c.name}">
            <i style="background:${c.hex}"></i><span>${c.name}</span>
          </button>`
          )
          .join('');
        const sizePills = item.sizes
          .map(
            (sz) => `
          <button type="button" class="set-chip set-size-chip" role="radio"
            aria-checked="${sz === size}" data-set-role="${role}" data-set-size="${sz}">${sz}</button>`
          )
          .join('');
        return `
      <div class="set-item">
        <img src="${item.img}" alt="${item.name}" width="108" height="132" loading="lazy" decoding="async">
        <div class="set-item-info">
          <small>${label} · ${item.eyebrow}</small>
          <strong>${item.name}</strong>
          <b class="num">${rupiah(item.price)}</b>
          <div class="set-pick-group">
            <span class="set-pick-lbl">Warna</span>
            <div class="set-pick-row" role="radiogroup" aria-label="Pilih warna ${item.name}">${colorPills}</div>
          </div>
          <div class="set-pick-group">
            <span class="set-pick-lbl">Ukuran</span>
            <div class="set-pick-row" role="radiogroup" aria-label="Pilih ukuran ${item.name}">${sizePills}</div>
          </div>
        </div>
      </div>`;
      })
      .join('');

    if (setPriceNow) setPriceNow.textContent = rupiah(sum - STORE_CONFIG.setDiscount);
    if (setPriceOld) setPriceOld.textContent = rupiah(sum);
  }
  renderSet();

  /* ---- Overlay History Stack (supports phone Back button + smooth slide-down) ---- */
  const overlayStack = [];
  let ignoreNextPop = false;

  WA.hasOpenOverlay = () => overlayStack.length > 0;

  function pushOverlayHistory(id) {
    if (!overlayStack.includes(id)) {
      overlayStack.push(id);
      try {
        history.pushState({ wearallOverlay: id, depth: overlayStack.length }, '');
      } catch (e) { /* ignore restricted history contexts */ }
    }
  }

  function popOverlayHistory(id, fromPopstate) {
    const idx = overlayStack.lastIndexOf(id);
    if (idx === -1) return;
    overlayStack.splice(idx, 1);
    if (!fromPopstate) {
      ignoreNextPop = true;
      try {
        history.back();
      } catch (e) {
        ignoreNextPop = false;
      }
      setTimeout(() => { ignoreNextPop = false; }, 120);
    }
  }

  function unlockScrollIfClear() {
    const anyModal = document.querySelectorAll('.scrim.open, .drawer-scrim.open').length > 0;
    const anyMenu = document.documentElement.dataset.menuOpen === 'true';
    if (!anyModal && !anyMenu) {
      document.body.style.overflow = '';
      document.documentElement.style.overscrollBehaviorY = '';
    }
  }

  function lockScroll() {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehaviorY = 'none';
  }

  /* ---- Quick-View Modal ---- */
  const qvScrim = document.getElementById('qvScrim');
  const qvImg = document.getElementById('qvImg');
  const qvEyebrow = document.getElementById('qvEyebrow');
  const qvTitle = document.getElementById('qvTitle');
  const qvPrice = document.getElementById('qvPrice');
  const qvSpec = document.getElementById('qvSpec');
  const qvColorName = document.getElementById('qvColorName');
  const qvColors = document.getElementById('qvColors');
  const qvSizes = document.getElementById('qvSizes');
  const qvSizeLabel = document.getElementById('qvSizeLabel');
  const qvAddBtn = document.getElementById('qvAddBtn');

  function resetModalSheetState(scrim) {
    const modal = scrim.querySelector('.modal');
    const bg = scrim.querySelector('.scrim-bg');
    const scroller = scrim.querySelector('.modal-scroll');
    if (modal) {
      modal.classList.remove('is-dragging', 'is-full');
      modal.style.transform = '';
      modal.style.height = '';
      modal.style.borderRadius = '';
    }
    if (bg) {
      bg.classList.remove('is-dragging');
      bg.style.opacity = '';
    }
    if (scroller) scroller.scrollTop = 0;
  }

  function openQuickView(productId, triggerEl) {
    const p = byId(productId);
    if (!p || !qvScrim) return;
    currentQv = p;
    qvAddLocked = false;
    if (qvAddBtn) qvAddBtn.disabled = false;
    lastTriggerEl = triggerEl || document.activeElement;
    qvSelectedColor = p.colors[0].name;
    qvSelectedSize = p.sizes[1] || p.sizes[0];

    qvImg.src = p.img;
    qvImg.alt = `${p.name} — ${qvSelectedColor}`;
    qvEyebrow.textContent = `${p.category === 'baju' ? 'Baju' : 'Celana'} · ${p.eyebrow}`;
    qvTitle.textContent = p.name;
    qvPrice.textContent = rupiah(p.price);
    qvSpec.textContent = p.spec;
    qvSizeLabel.textContent = p.category === 'baju' ? 'Ukuran Baju' : 'Ukuran Celana';
    qvColorName.textContent = qvSelectedColor;

    qvColors.innerHTML = p.colors
      .map(
        (c) => `
      <button type="button" class="color-pill" role="radio"
        aria-checked="${c.name === qvSelectedColor}" data-pick-color="${c.name}">
        <i style="background:${c.hex}"></i><span>${c.name}</span>
      </button>`
      )
      .join('');

    qvSizes.innerHTML = p.sizes
      .map(
        (sz) => `
      <button type="button" class="size-pill" role="radio"
        aria-checked="${sz === qvSelectedSize}" data-pick-size="${sz}">${sz}</button>`
      )
      .join('');

    resetModalSheetState(qvScrim);
    qvScrim.hidden = false;
    void qvScrim.offsetHeight;
    qvScrim.classList.add('open');
    lockScroll();
    pushOverlayHistory('qvScrim');
    const closeBtn = qvScrim.querySelector('.modal-close');
    if (closeBtn && getComputedStyle(closeBtn).display !== 'none') {
      closeBtn.focus({ preventScroll: true });
    }
  }

  function openSimpleModal(scrimId, triggerEl) {
    const scrim = document.getElementById(scrimId);
    if (!scrim) return;
    if (overlayStack.length === 0) lastTriggerEl = triggerEl || document.activeElement;
    resetModalSheetState(scrim);
    scrim.hidden = false;
    void scrim.offsetHeight;
    scrim.classList.add('open');
    lockScroll();
    pushOverlayHistory(scrimId);
    const closeBtn = scrim.querySelector('.modal-close');
    if (closeBtn && getComputedStyle(closeBtn).display !== 'none') {
      closeBtn.focus({ preventScroll: true });
    }
  }

  function closeModal(scrimId, fromPopstate) {
    const el = document.getElementById(scrimId);
    if (!el || el.hidden || !el.classList.contains('open')) return;
    const modal = el.querySelector('.modal');
    const bg = el.querySelector('.scrim-bg');
    if (modal) modal.classList.remove('is-dragging');
    if (bg) bg.classList.remove('is-dragging');

    if (modal && (modal.style.transform || modal.style.height)) {
      void modal.offsetHeight;
      modal.style.transform = '';
      modal.style.height = '';
      modal.style.borderRadius = '';
    }
    if (bg && bg.style.opacity !== '') {
      bg.style.opacity = '';
    }
    el.classList.remove('open');

    setTimeout(() => {
      if (!el.classList.contains('open')) {
        el.hidden = true;
        if (modal) modal.classList.remove('is-full');
        if (scrimId === 'qvScrim') {
          currentQv = null;
          qvAddLocked = false;
          if (qvAddBtn) qvAddBtn.disabled = false;
        }
        popOverlayHistory(scrimId, fromPopstate);
        unlockScrollIfClear();
        if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && overlayStack.length === 0) {
          lastTriggerEl.focus({ preventScroll: true });
        }
      }
    }, 290);
  }

  /* ---- Bag Drawer Open/Close ---- */
  function openBag(triggerEl) {
    if (!bagScrim) return;
    lastTriggerEl = triggerEl || document.activeElement;
    renderBag();
    bagScrim.hidden = false;
    void bagScrim.offsetHeight;
    bagScrim.classList.add('open');
    lockScroll();
    pushOverlayHistory('bagScrim');
    const closeBtn = bagScrim.querySelector('[data-close-bag]');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeBag(fromPopstate) {
    if (!bagScrim || bagScrim.hidden || !bagScrim.classList.contains('open')) return;
    bagScrim.classList.remove('open');
    setTimeout(() => {
      if (!bagScrim.classList.contains('open')) {
        bagScrim.hidden = true;
        popOverlayHistory('bagScrim', fromPopstate);
        unlockScrollIfClear();
        if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && overlayStack.length === 0) {
          lastTriggerEl.focus({ preventScroll: true });
        }
      }
    }, 300);
  }
  WA.openBag = openBag;
  WA.closeBag = closeBag;

  /* ---- Expandable Bottom Sheet (Swipe Up -> Fullscreen, 2-Stage Swipe Down -> Collapse/Close) ---- */
  document.querySelectorAll('.modal[data-sheet]').forEach((modal) => {
    const scrimId = modal.getAttribute('data-sheet');
    const scrim = document.getElementById(scrimId);
    const bg = scrim ? scrim.querySelector('.scrim-bg') : null;
    const sheetBar = modal.querySelector('.sheet-bar');
    const scroller = modal.querySelector('.modal-scroll') || modal;
    let startY = 0;
    let startX = 0;
    let startTime = 0;
    let dy = 0;
    let baseH = 0;
    let fullH = 0;
    let inHandle = false;
    let wasFull = false;
    let mode = '';
    let tracking = false;
    let dragging = false;
    let rafId = 0;

    function paintDrag() {
      rafId = 0;
      if (!dragging) return;
      if (mode === 'expand') {
        const up = Math.max(0, -dy);
        const h = Math.min(fullH, baseH + up);
        const span = Math.max(1, fullH - baseH);
        const prog = Math.min(1, (h - baseH) / span);
        modal.style.height = `${Math.round(h)}px`;
        modal.style.borderRadius = `${Math.round(28 * (1 - prog))}px ${Math.round(28 * (1 - prog))}px 0 0`;
        return;
      }
      if (mode === 'down') {
        const down = Math.max(0, dy);
        if (wasFull) {
          const shrinkCap = Math.max(40, fullH * 0.14);
          if (down <= shrinkCap) {
            const prog = down / shrinkCap;
            modal.style.height = `${Math.round(fullH - down)}px`;
            modal.style.borderRadius = `${Math.round(28 * prog)}px ${Math.round(28 * prog)}px 0 0`;
            modal.style.transform = 'translate3d(0,0,0)';
            if (bg) bg.style.opacity = '1';
          } else {
            const extra = down - shrinkCap;
            modal.style.height = `${Math.round(fullH - shrinkCap)}px`;
            modal.style.borderRadius = '28px 28px 0 0';
            modal.style.transform = `translate3d(0,${Math.round(extra)}px,0)`;
            if (bg) bg.style.opacity = Math.max(0.15, 1 - extra / 340).toFixed(3);
          }
        } else {
          modal.style.transform = `translate3d(0,${Math.round(down)}px,0)`;
          if (bg) {
            const op = Math.max(0.15, 1 - down / 340);
            bg.style.opacity = op.toFixed(3);
          }
        }
      }
    }

    if (sheetBar) {
      sheetBar.addEventListener('click', (e) => {
        if (window.innerWidth > 734) return;
        if (e.target instanceof Element && e.target.closest('button')) return;
        modal.classList.toggle('is-full');
      });
    }

    modal.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || window.innerWidth > 734) return;
      const el = e.target instanceof Element ? e.target : null;
      inHandle = Boolean(el && el.closest('.sheet-bar') && !el.closest('button'));
      if (!inHandle && scroller.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      startTime = performance.now();
      baseH = modal.getBoundingClientRect().height;
      fullH = window.innerHeight;
      wasFull = modal.classList.contains('is-full');
      dy = 0;
      mode = '';
      tracking = true;
      dragging = false;
    }, { passive: true });

    modal.addEventListener('touchmove', (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const curY = e.touches[0].clientY - startY;
      const curX = e.touches[0].clientX - startX;
      if (!dragging) {
        if (Math.abs(curY) < 6) return;
        if (Math.abs(curX) > Math.abs(curY)) { tracking = false; return; }
        if (curY < 0) {
          if (inHandle && !wasFull) {
            mode = 'expand';
          } else {
            tracking = false;
            return;
          }
        } else {
          if (!inHandle && scroller.scrollTop > 0) { tracking = false; return; }
          mode = 'down';
        }
        dragging = true;
        modal.classList.add('is-dragging');
        if (bg) bg.classList.add('is-dragging');
      }
      if (dragging) {
        dy = curY;
        if (!rafId) rafId = requestAnimationFrame(paintDrag);
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });

    function finishDrag() {
      if (!tracking) return;
      tracking = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!dragging) return;
      dragging = false;
      const elapsed = performance.now() - startTime;
      modal.classList.remove('is-dragging');
      if (bg) bg.classList.remove('is-dragging');

      if (mode === 'expand') {
        const up = Math.max(0, -dy);
        const shouldExpand = up > 36 || (up > 16 && elapsed < 260);
        void modal.offsetHeight;
        modal.style.height = '';
        modal.style.borderRadius = '';
        modal.classList.toggle('is-full', shouldExpand);
      } else if (mode === 'down') {
        const down = Math.max(0, dy);
        if (wasFull) {
          const shouldClose = down > 200 || (down > 115 && elapsed < 230);
          const shouldCollapse = down > 45 || (down > 22 && elapsed < 260);
          if (shouldClose) {
            closeModal(scrimId);
          } else {
            void modal.offsetHeight;
            modal.style.height = '';
            modal.style.borderRadius = '';
            modal.style.transform = '';
            if (bg) bg.style.opacity = '';
            if (shouldCollapse) modal.classList.remove('is-full');
          }
        } else {
          const shouldClose = down > 85 || (down > 40 && elapsed < 260);
          if (shouldClose) {
            closeModal(scrimId);
          } else {
            void modal.offsetHeight;
            modal.style.transform = '';
            if (bg) bg.style.opacity = '';
          }
        }
      }
      dy = 0;
      mode = '';
    }

    modal.addEventListener('touchend', finishDrag, { passive: true });
    modal.addEventListener('touchcancel', finishDrag, { passive: true });
  });

  /* ---- Mobile Menu ---- */
  const burgerBtn = document.getElementById('burgerBtn');
  function setMenu(open, fromPopstate, skipHistoryBack) {
    const wasOpen = document.documentElement.dataset.menuOpen === 'true';
    document.documentElement.dataset.menuOpen = open ? 'true' : 'false';
    if (burgerBtn) burgerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && !wasOpen) {
      lockScroll();
      pushOverlayHistory('mobileNav');
    } else if (!open && wasOpen) {
      if (skipHistoryBack) {
        const idx = overlayStack.lastIndexOf('mobileNav');
        if (idx !== -1) overlayStack.splice(idx, 1);
      } else {
        popOverlayHistory('mobileNav', fromPopstate);
      }
      unlockScrollIfClear();
    }
  }

  /* ---- Browser / Phone Back Button Listener ---- */
  window.addEventListener('popstate', () => {
    if (ignoreNextPop) {
      ignoreNextPop = false;
      return;
    }
    const top = overlayStack[overlayStack.length - 1];
    if (!top) return;
    if (top === 'sgScrim' || top === 'qvScrim' || top === 'careScrim') closeModal(top, true);
    else if (top === 'bagScrim') closeBag(true);
    else if (top === 'mobileNav') setMenu(false, true);
  });

  if (burgerBtn) {
    burgerBtn.addEventListener('click', () => {
      const open = burgerBtn.getAttribute('aria-expanded') !== 'true';
      setMenu(open);
    });
  }

  /* ---- Delegated Click Events (SVG-safe: instanceof Element) ---- */
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const qvBtn = t.closest('[data-quickview]');
    if (qvBtn) {
      openQuickView(qvBtn.getAttribute('data-quickview'), qvBtn);
      return;
    }

    const colorBtn = t.closest('[data-pick-color]');
    if (colorBtn && qvColors) {
      qvSelectedColor = colorBtn.getAttribute('data-pick-color');
      qvColors.querySelectorAll('[data-pick-color]').forEach((b) => {
        b.setAttribute('aria-checked', b === colorBtn ? 'true' : 'false');
      });
      if (qvColorName) qvColorName.textContent = qvSelectedColor;
      return;
    }

    const sizeBtn = t.closest('[data-pick-size]');
    if (sizeBtn && qvSizes) {
      qvSelectedSize = sizeBtn.getAttribute('data-pick-size');
      qvSizes.querySelectorAll('[data-pick-size]').forEach((b) => {
        b.setAttribute('aria-checked', b === sizeBtn ? 'true' : 'false');
      });
      return;
    }

    /* Padu Padan Set inline color & size pickers */
    const setColorBtn = t.closest('[data-set-color]');
    if (setColorBtn && setStage) {
      const role = setColorBtn.getAttribute('data-set-role');
      const color = setColorBtn.getAttribute('data-set-color');
      const sel = setSelections[activeSetIdx];
      if (sel && role) {
        if (role === 'top') sel.topColor = color;
        else sel.botColor = color;
        setStage.querySelectorAll(`[data-set-role="${role}"][data-set-color]`).forEach((b) => {
          b.setAttribute('aria-checked', b === setColorBtn ? 'true' : 'false');
        });
      }
      return;
    }

    const setSizeBtn = t.closest('[data-set-size]');
    if (setSizeBtn && setStage) {
      const role = setSizeBtn.getAttribute('data-set-role');
      const size = setSizeBtn.getAttribute('data-set-size');
      const sel = setSelections[activeSetIdx];
      if (sel && role) {
        if (role === 'top') sel.topSize = size;
        else sel.botSize = size;
        setStage.querySelectorAll(`[data-set-role="${role}"][data-set-size]`).forEach((b) => {
          b.setAttribute('aria-checked', b === setSizeBtn ? 'true' : 'false');
        });
      }
      return;
    }

    const closeModalBtn = t.closest('[data-close-modal]');
    if (closeModalBtn) {
      closeModal(closeModalBtn.getAttribute('data-close-modal'));
      return;
    }

    if (t.classList.contains('scrim')) {
      closeModal(t.id);
      return;
    }

    if (t.closest('[data-close-bag]') || t === bagScrim) {
      closeBag();
      return;
    }

    const setTab = t.closest('[data-set-idx]');
    if (setTab) {
      activeSetIdx = Number(setTab.getAttribute('data-set-idx'));
      document.querySelectorAll('[data-set-idx]').forEach((b) => {
        b.setAttribute('aria-selected', b === setTab ? 'true' : 'false');
      });
      renderSet();
      return;
    }

    const filterBtn = t.closest('[data-filter]');
    if (filterBtn) {
      activeFilter = filterBtn.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', b === filterBtn ? 'true' : 'false');
      });
      renderCatalog();
      return;
    }

    const jumpFilter = t.closest('[data-jump-filter]');
    if (jumpFilter) {
      activeFilter = jumpFilter.getAttribute('data-jump-filter');
      document.querySelectorAll('[data-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', b.getAttribute('data-filter') === activeFilter ? 'true' : 'false');
      });
      renderCatalog();
      return;
    }

    const qtyBtn = t.closest('[data-qty-delta]');
    if (qtyBtn) {
      updateBagQty(qtyBtn.getAttribute('data-bag-key'), Number(qtyBtn.getAttribute('data-qty-delta')));
      return;
    }

    const remBtn = t.closest('[data-bag-remove]');
    if (remBtn) {
      removeFromBag(remBtn.getAttribute('data-bag-remove'));
      return;
    }

    const mobileLink = t.closest('#mobileNav a');
    if (mobileLink) {
      const href = mobileLink.getAttribute('href') || '';
      if (href.startsWith('#') && href.length > 1) {
        e.preventDefault();
        const targetEl = document.getElementById(href.slice(1));
        setMenu(false, false, true);
        try {
          history.replaceState(null, '', href);
        } catch (err) { /* ignore restricted history contexts */ }
        if (targetEl) {
          requestAnimationFrame(() => {
            const navEl = document.querySelector('.gnav');
            const navH = navEl ? navEl.getBoundingClientRect().height : 48;
            const top = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - navH - 4);
            window.scrollTo({ top, behavior: 'smooth' });
          });
        }
      } else {
        setMenu(false);
      }
      return;
    }
  });

  /* ---- Direct Control Bindings ---- */
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      activeSort = sortSelect.value;
      renderCatalog();
    });
  }

  /* Anti-double-tap guard on Quick-View 'Tambah ke Tas' */
  if (qvAddBtn) {
    qvAddBtn.addEventListener('click', () => {
      if (!currentQv || qvAddLocked || !qvScrim || !qvScrim.classList.contains('open')) return;
      qvAddLocked = true;
      qvAddBtn.disabled = true;
      const item = currentQv;
      const size = qvSelectedSize;
      const color = qvSelectedColor;
      currentQv = null;
      addToBag(item, size, color);
      closeModal('qvScrim');
      showToast(`${item.name} (${size}) ditambahkan ke tas`);
    });
  }

  /* Anti-double-tap guard + custom color/size support on 'Tambah Set ke Tas' */
  const addSetBtn = document.getElementById('addSetBtn');
  if (addSetBtn) {
    addSetBtn.addEventListener('click', () => {
      if (setAddLocked) return;
      const s = SETS[activeSetIdx];
      const sel = setSelections[activeSetIdx];
      const top = byId(s.topId);
      const bot = byId(s.bottomId);
      if (!top || !bot || !sel) return;
      setAddLocked = true;
      addSetBtn.disabled = true;
      addToBag(top, sel.topSize, sel.topColor);
      addToBag(bot, sel.botSize, sel.botColor);
      showToast(`${s.label} (${sel.topSize} & ${sel.botSize}) ditambahkan — hemat ${rupiah(STORE_CONFIG.setDiscount)}`);
      openBag(addSetBtn);
      setTimeout(() => {
        setAddLocked = false;
        addSetBtn.disabled = false;
      }, 500);
    });
  }

  ['openBagBtn', 'openBagFoot'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => openBag(el));
  });

  ['openSizeGuideNav', 'openSizeGuideFoot', 'qvSizeGuideBtn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => openSimpleModal('sgScrim', el));
  });

  const careBtn = document.getElementById('openCareGuideFoot');
  if (careBtn) {
    careBtn.addEventListener('click', () => openSimpleModal('careScrim', careBtn));
  }

  /* ---- Keyboard Esc Handling ---- */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const careScrim = document.getElementById('careScrim');
    const sgScrim = document.getElementById('sgScrim');
    if (careScrim && !careScrim.hidden) closeModal('careScrim');
    else if (sgScrim && !sgScrim.hidden) closeModal('sgScrim');
    else if (qvScrim && !qvScrim.hidden) closeModal('qvScrim');
    else if (bagScrim && !bagScrim.hidden) closeBag();
    else if (document.documentElement.dataset.menuOpen === 'true') setMenu(false);
  });

  /* ---- Scroll Reveal (runs once; instant under prefers-reduced-motion) ---- */
  const rvEls = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    rvEls.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );
    rvEls.forEach((el) => io.observe(el));
  }

  /* ---- Hydrate persisted shopping bag on load ---- */
  initBag();
})(window);
