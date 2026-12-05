/**
 * COCINA DE IRINA — Lógica interactiva, i18n, favoritos, constructor y envío de pedidos
 */
(function () {
  "use strict";

  const CFG = window.SITE_CONFIG;
  const DATA = window.SITE_DATA;
  const I18N = window.TRANSLATIONS;

  const STORAGE_KEYS = {
    lang: "cocinaIrina_lang",
    favs: "cocinaIrina_favorites",
    orders: "cocinaIrina_orders",
    reviews: "cocinaIrina_pendingReviews"
  };

  let currentLang = localStorage.getItem(STORAGE_KEYS.lang) || "es";
  if (!I18N[currentLang]) currentLang = "es";

  let favorites = loadJson(STORAGE_KEYS.favs, []);
  let uploadedCustomPhoto = null; // { name, dataUrl }
  let uploadedCustomRawFile = null;
  let uploadedReviewPhoto = null; // { name, dataUrl }
  let uploadedReviewRawFile = null;
  let selectedReviewRating = 5;
  let activePreorderDish = null;

  // --- Helpers ---
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignorar si cuota de localStorage llena
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function t(path) {
    const parts = path.split(".");
    let cur = I18N[currentLang];
    for (const p of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
        cur = cur[p];
      } else {
        return path;
      }
    }
    return cur;
  }

  function formatEuro(val) {
    return val.toFixed(2).replace(".", ",") + " €";
  }

  function buildWhatsAppUrl(message) {
    const cleanPhone = (CFG.whatsappPhone || "").replace(/\D/g, "");
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  function getTomorrowIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }

  function getTodayIso() {
    return new Date().toISOString().split("T")[0];
  }

  function getMaxDateIso() {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    return d.toISOString().split("T")[0];
  }

  // Comprimir imagen en el navegador para vista previa y envío ligero a Google Sheets/Drive
  function compressImageFile(file, maxDim = 900) {
    return new Promise((resolve) => {
      if (!file || !file.type.startsWith("image/")) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          resolve({ name: file.name, dataUrl });
        };
        img.onerror = () => resolve(null);
        img.src = ev.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  // --- Translations Engine ---
  function applyTranslations() {
    document.documentElement.lang = currentLang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (typeof val === "string") {
        el.textContent = val;
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const val = t(key);
      if (typeof val === "string") {
        el.setAttribute("placeholder", val);
      }
    });

    // Actualizar select de presupuesto
    const budgetSelect = document.getElementById("customBudget");
    if (budgetSelect) {
      const prevIdx = budgetSelect.selectedIndex >= 0 ? budgetSelect.selectedIndex : 0;
      const opts = t("builder.budgetOptions");
      if (Array.isArray(opts)) {
        budgetSelect.innerHTML = opts
          .map((label, idx) => `<option value="${escapeHtml(label)}"${idx === prevIdx ? " selected" : ""}>${escapeHtml(label)}</option>`)
          .join("");
      }
    }

    // Marcar botón de idioma activo
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
    });

    renderPopularMini();
    renderMenuCards();
    renderSeasonalCards();
    renderReviews();
    updateBuilderSummary();
    updateContactLinks();
    updateFavBadge();
  }

  // --- Contact Links Setup ---
  function updateContactLinks() {
    const waGreet =
      currentLang === "uk"
        ? "Привіт, Ірино! Хочу дізнатися про домашні страви у Валенсії."
        : currentLang === "en"
        ? "Hi Irina! I'd like to ask about homemade dishes in Valencia."
        : "Hola Irina, me gustaría hacer una consulta sobre tus platos caseros en Valencia.";

    const waHref = buildWhatsAppUrl(waGreet);
    const waCard = document.getElementById("contactWhatsAppLink");
    const waDisplay = document.getElementById("contactWhatsAppDisplay");
    const stickyWa = document.getElementById("mobileStickyWa");
    if (waCard) waCard.href = waHref;
    if (waDisplay) waDisplay.textContent = CFG.whatsappDisplay;
    if (stickyWa) stickyWa.href = waHref;

    const tgCard = document.getElementById("contactTelegramLink");
    const tgDisplay = document.getElementById("contactTelegramDisplay");
    if (tgCard) tgCard.href = `https://t.me/${CFG.telegramUsername}`;
    if (tgDisplay) tgDisplay.textContent = `@${CFG.telegramUsername}`;

    const ig = document.getElementById("socialIgLink");
    const tt = document.getElementById("socialTtLink");
    const fb = document.getElementById("socialFbLink");
    if (ig) ig.href = CFG.socials.instagram;
    if (tt) tt.href = CFG.socials.tiktok;
    if (fb) fb.href = CFG.socials.facebook;
  }

  // --- Popular Mini Strip ---
  function renderPopularMini() {
    const grid = document.getElementById("popularMiniGrid");
    if (!grid) return;

    const popular = DATA.dishes.filter((d) => d.popular);
    grid.innerHTML = popular
      .map((dish) => {
        const info = t(`dishes.${dish.i18nKey}`);
        return `
          <a href="#menu" class="mini-dish-card">
            <img src="${escapeHtml(dish.image)}" alt="${escapeHtml(info.name)}" loading="lazy" />
            <div>
              <h3>${escapeHtml(info.name)}</h3>
              <div class="mini-price-row">
                <span class="price-old">${formatEuro(dish.oldPrice)}</span>
                <strong style="color: var(--red);">${formatEuro(dish.price)}</strong>
              </div>
            </div>
          </a>
        `;
      })
      .join("");
  }

  // --- Main Menu Cards ---
  function renderMenuCards() {
    const grid = document.getElementById("dishGrid");
    if (!grid) return;

    grid.innerHTML = DATA.dishes
      .map((dish) => {
        const info = t(`dishes.${dish.i18nKey}`);
        const isFav = favorites.includes(dish.id);
        const isCustom = dish.category === "custom";
        const availText = dish.available === "today" ? t("menu.availableToday") : t("menu.availablePreorder");
        const availCls = dish.available === "today" ? "avail-today" : "avail-preorder";

        const allergensHtml = dish.allergens
          .map((a) => `<span class="allergen-pill">${escapeHtml(t(`allergens.${a}`))}</span>`)
          .join("");

        const galleryHtml =
          dish.gallery && dish.gallery.length > 1
            ? `<div class="dish-gallery-thumbs">
                ${dish.gallery
                  .map(
                    (imgFile) =>
                      `<button type="button" class="gallery-dot-thumb" data-swap-dish="${dish.id}" data-img="${escapeHtml(imgFile)}" aria-label="Ver foto">
                        <img src="${escapeHtml(imgFile)}" alt="" />
                      </button>`
                  )
                  .join("")}
              </div>`
            : "";

        const priceBlockHtml = isCustom
          ? `<div class="price-block"><span class="price-custom-text">${escapeHtml(t("menu.priceFrom"))}</span></div>`
          : `<div class="price-block">
               <span class="price-old">${formatEuro(dish.oldPrice)}</span>
               <span class="price-now">${formatEuro(dish.price)}</span>
             </div>`;

        const waMsg = `Hola Irina! Quiero pedir: ${info.name} (${dish.weight} - ${dish.price ? formatEuro(dish.price) : "A medida"}).`;

        const actionButtonsHtml = isCustom
          ? `<a href="#custom-dish" class="btn btn-primary btn-sm">${escapeHtml(t("menu.customizeBtn"))}</a>`
          : `<button type="button" class="btn btn-outline btn-sm" data-preorder-dish="${dish.id}">${escapeHtml(t("menu.preorderBtn"))}</button>
             <a href="${buildWhatsAppUrl(waMsg)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">${escapeHtml(t("menu.orderWhatsApp"))}</a>`;

        return `
          <article class="dish-card" data-dish-id="${dish.id}">
            <div class="dish-media">
              <img src="${escapeHtml(dish.image)}" alt="${escapeHtml(info.name)}" class="dish-img" data-lightbox-src="${escapeHtml(dish.image)}" data-lightbox-cap="${escapeHtml(info.name)}" />
              <div class="dish-top-badges">
                <span class="discount-pill ${isCustom ? "pill-custom" : ""}">${escapeHtml(dish.discountBadge)}</span>
                <button type="button" class="fav-card-btn ${isFav ? "is-fav" : ""}" data-toggle-fav="${dish.id}" aria-label="${escapeHtml(isFav ? t("menu.inFav") : t("menu.addFav"))}" title="${escapeHtml(isFav ? t("menu.inFav") : t("menu.addFav"))}">
                  ${isFav ? "♥" : "♡"}
                </button>
              </div>
              ${galleryHtml}
            </div>
            <div class="dish-body">
              <div class="dish-status-row">
                <span class="avail-tag ${availCls}">${escapeHtml(availText)}</span>
                <span class="portion-tag">${escapeHtml(t("menu.portionLabel"))} ${escapeHtml(dish.weight)}</span>
              </div>
              <h3 class="dish-title">${escapeHtml(info.name)}</h3>
              <p class="dish-desc">${escapeHtml(info.desc)}</p>
              <div class="dish-ingredients-box">
                <strong>${escapeHtml(t("menu.ingredientsLabel"))}</strong>
                <span>${escapeHtml(info.ingredients)}</span>
              </div>
              <div class="dish-allergens-row">
                <span class="allergen-label">${escapeHtml(t("menu.allergensLabel"))}</span>
                ${allergensHtml}
              </div>
              <div class="dish-footer">
                ${priceBlockHtml}
                <div class="dish-actions">
                  ${actionButtonsHtml}
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // --- Seasonal Cards ---
  function renderSeasonalCards() {
    const grid = document.getElementById("seasonalGrid");
    if (!grid) return;

    grid.innerHTML = DATA.seasonal
      .map((item) => {
        const info = t(`seasonal.${item.i18nKey}`);
        const seasonTag = t(`seasonal.${item.seasonTagKey}`);
        const isFav = favorites.includes(item.id);
        const waMsg = `Hola Irina! Me interesa la propuesta de temporada: ${info.name} (${item.weight} - ${formatEuro(item.price)}).`;

        return `
          <article class="seasonal-card">
            <div class="dish-media">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(info.name)}" data-lightbox-src="${escapeHtml(item.image)}" data-lightbox-cap="${escapeHtml(info.name)}" />
              <div class="dish-top-badges">
                <span class="discount-pill">${escapeHtml(item.discountBadge)}</span>
                <button type="button" class="fav-card-btn ${isFav ? "is-fav" : ""}" data-toggle-fav="${item.id}" aria-label="Favorito">
                  ${isFav ? "♥" : "♡"}
                </button>
              </div>
            </div>
            <div class="seasonal-body">
              <span class="season-chip">${escapeHtml(seasonTag)}</span>
              <h3>${escapeHtml(info.name)}</h3>
              <p class="dish-desc">${escapeHtml(info.desc)}</p>
              <div class="dish-ingredients-box">
                <strong>${escapeHtml(t("menu.ingredientsLabel"))}</strong>
                <span>${escapeHtml(info.ingredients)}</span>
              </div>
              <p class="portion-tag" style="margin: 0 0 0.75rem;">${escapeHtml(t("menu.portionLabel"))} ${escapeHtml(item.weight)}</p>
              <div class="dish-footer">
                <div class="price-block">
                  <span class="price-old">${formatEuro(item.oldPrice)}</span>
                  <span class="price-now">${formatEuro(item.price)}</span>
                </div>
                <div class="dish-actions">
                  <button type="button" class="btn btn-outline btn-sm" data-preorder-dish="${item.id}">${escapeHtml(t("menu.preorderBtn"))}</button>
                  <a href="${buildWhatsAppUrl(waMsg)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">WhatsApp</a>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // --- Reviews Carousel ---
  function renderReviews() {
    const track = document.getElementById("reviewsTrack");
    if (!track) return;

    const userReviews = loadJson(STORAGE_KEYS.reviews, []);
    const allReviews = [...userReviews, ...DATA.reviews];

    track.innerHTML = allReviews
      .map((rev) => {
        const textContent = rev.i18nKey ? t(`reviews.${rev.i18nKey}`).text : rev.text;
        const rating = Number(rev.rating) || 5;
        const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
        const imgSrc = rev.photo || rev.photoBase64 || "";
        const dateStr = rev.date || (rev.createdAt ? rev.createdAt.slice(0, 10) : "");
        const photoHtml = imgSrc
          ? `<div class="review-photo-wrap">
               <img src="${escapeHtml(imgSrc)}" alt="Pedido real de ${escapeHtml(rev.name)}" loading="lazy" data-lightbox-src="${escapeHtml(imgSrc)}" data-lightbox-cap="${escapeHtml(rev.name)} · ${escapeHtml(rev.neighborhood || "Valencia")}" />
               <span class="consent-badge">✓ ${escapeHtml(t("reviews.consentBadge"))}</span>
             </div>`
          : "";

        return `
          <article class="review-card">
            <div class="review-top">
              <div>
                <div class="review-author">${escapeHtml(rev.name)}</div>
                <div class="review-meta">${escapeHtml(rev.neighborhood || "Valencia")} · ${escapeHtml(dateStr)}</div>
              </div>
              <div class="stars" aria-label="${rating} de 5">${stars}</div>
            </div>
            <p class="review-text">“${escapeHtml(textContent)}”</p>
            ${photoHtml}
          </article>
        `;
      })
      .join("");
  }

  // --- Favorites System (localStorage) ---
  function findDishById(id) {
    const inMain = DATA.dishes.find((d) => d.id === id);
    if (inMain) {
      const info = t(`dishes.${inMain.i18nKey}`);
      return { ...inMain, displayName: info.name };
    }
    const inSeasonal = DATA.seasonal.find((d) => d.id === id);
    if (inSeasonal) {
      const info = t(`seasonal.${inSeasonal.i18nKey}`);
      return { ...inSeasonal, displayName: info.name };
    }
    return null;
  }

  function toggleFavorite(dishId) {
    const idx = favorites.indexOf(dishId);
    if (idx >= 0) {
      favorites.splice(idx, 1);
    } else {
      favorites.push(dishId);
    }
    saveJson(STORAGE_KEYS.favs, favorites);
    updateFavBadge();
    renderMenuCards();
    renderSeasonalCards();
    renderFavoritesModal();
  }

  function updateFavBadge() {
    const badge = document.getElementById("favCountBadge");
    if (badge) badge.textContent = String(favorites.length);
  }

  function renderFavoritesModal() {
    const body = document.getElementById("favoritesBody");
    if (!body) return;

    if (favorites.length === 0) {
      body.innerHTML = `<p style="color: var(--ink-muted); margin: 0;">${escapeHtml(t("favorites.empty"))}</p>`;
      return;
    }

    const items = favorites.map((id) => findDishById(id)).filter(Boolean);
    const listHtml = items
      .map(
        (item) => `
        <div class="fav-item-row">
          <div class="fav-item-left">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.displayName)}" />
            <div>
              <strong>${escapeHtml(item.displayName)}</strong>
              <div style="font-size: 0.85rem; color: var(--red); font-weight: 700;">
                ${item.price ? formatEuro(item.price) : escapeHtml(t("menu.priceFrom"))}
              </div>
            </div>
          </div>
          <button type="button" class="btn-link-danger" data-toggle-fav="${escapeHtml(item.id)}">${escapeHtml(t("favorites.remove"))}</button>
        </div>`
      )
      .join("");

    const names = items.map((i) => `• ${i.displayName}`).join("\n");
    const waUrl = buildWhatsAppUrl(`Hola Irina! Me gustaría pedir mis platos favoritos:\n${names}`);

    body.innerHTML = `
      <div>${listHtml}</div>
      <div style="margin-top: 1.25rem;">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-block">${escapeHtml(t("favorites.orderAllWA"))}</a>
      </div>
    `;
  }

  // --- Interactive Custom Dish Builder ---
  function getBuilderState() {
    const getSingle = (group) => {
      const btn = document.querySelector(`.option-pills[data-group="${group}"] .pill-choice.active`);
      return btn ? btn.dataset.value : "";
    };
    const getMulti = (group) => {
      return Array.from(document.querySelectorAll(`.option-pills[data-group="${group}"] .pill-choice.active`)).map(
        (b) => b.dataset.value
      );
    };

    const baseKey = getSingle("dishBase");
    const prepKey = getSingle("prepMethod");
    const servKey = getSingle("servings");
    const addonKeys = getMulti("addons");

    return {
      baseKey,
      baseLabel: baseKey ? t(`builder.q1_opts.${baseKey}`) : "-",
      prepKey,
      prepLabel: prepKey ? t(`builder.q2_opts.${prepKey}`) : "-",
      servKey,
      servLabel: servKey ? t(`builder.q3_opts.${servKey}`) : "-",
      addonKeys,
      addonsLabel: addonKeys.map((k) => t(`builder.q4_opts.${k}`)).join(", ") || "-",
      wishes: (document.getElementById("customWishes")?.value || "").trim(),
      allergies: (document.getElementById("customAllergies")?.value || "").trim(),
      date: document.getElementById("customDate")?.value || "",
      time: document.getElementById("customTime")?.value || "",
      budget: document.getElementById("customBudget")?.value || "",
      photoName: uploadedCustomPhoto ? uploadedCustomPhoto.name : ""
    };
  }

  function updateBuilderSummary() {
    const box = document.getElementById("builderLiveSummary");
    if (!box) return;
    const s = getBuilderState();

    box.innerHTML = `
      <div class="summary-row"><span>${escapeHtml(t("builder.q1"))}</span><strong>${escapeHtml(s.baseLabel)}</strong></div>
      <div class="summary-row"><span>${escapeHtml(t("builder.q2"))}</span><strong>${escapeHtml(s.prepLabel)}</strong></div>
      <div class="summary-row"><span>${escapeHtml(t("builder.q3"))}</span><strong>${escapeHtml(s.servLabel)}</strong></div>
      <div class="summary-row"><span>+</span><strong>${escapeHtml(s.addonsLabel)}</strong></div>
      <div class="summary-row"><span>${escapeHtml(t("builder.dateLabel"))}</span><strong>${escapeHtml(s.date || "-")} · ${escapeHtml(s.time)}</strong></div>
      <div class="summary-row"><span>${escapeHtml(t("builder.budgetLabel"))}</span><strong>${escapeHtml(s.budget || "-")}</strong></div>
      ${s.allergies ? `<div class="summary-row"><span>Allergies</span><strong style="color:var(--red);">${escapeHtml(s.allergies)}</strong></div>` : ""}
      ${s.photoName ? `<div class="summary-row"><span>Photo</span><strong>📎 ${escapeHtml(s.photoName)}</strong></div>` : ""}
    `;
  }

  function setupBuilderControls() {
    // Fechas disponibles para pre-pedido (mañana por defecto)
    const customDate = document.getElementById("customDate");
    const poDate = document.getElementById("poDate");
    [customDate, poDate].forEach((input) => {
      if (input) {
        input.min = getTodayIso();
        input.max = getMaxDateIso();
        input.value = getTomorrowIso();
      }
    });

    // Botones de opciones del constructor
    document.querySelectorAll(".option-pills").forEach((groupEl) => {
      const isMulti = groupEl.classList.contains("multi");
      groupEl.addEventListener("click", (e) => {
        const btn = e.target.closest(".pill-choice");
        if (!btn) return;
        if (isMulti) {
          btn.classList.toggle("active");
        } else {
          groupEl.querySelectorAll(".pill-choice").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
        }
        updateBuilderSummary();
      });
    });

    ["customWishes", "customAllergies", "customDate", "customTime", "customBudget"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", updateBuilderSummary);
        el.addEventListener("change", updateBuilderSummary);
      }
    });

    // Subida de foto de referencia
    const photoInput = document.getElementById("customPhotoInput");
    const photoTrigger = document.getElementById("customPhotoTrigger");
    const photoPreviewWrap = document.getElementById("customPhotoPreviewWrap");
    const photoPreviewImg = document.getElementById("customPhotoPreviewImg");
    const photoFileName = document.getElementById("customPhotoFileName");
    const photoClear = document.getElementById("customPhotoClear");

    if (photoTrigger && photoInput) {
      photoTrigger.addEventListener("click", () => photoInput.click());
      photoInput.addEventListener("change", async () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;
        uploadedCustomRawFile = file;
        const compressed = await compressImageFile(file);
        if (compressed) {
          uploadedCustomPhoto = compressed;
          photoPreviewImg.src = compressed.dataUrl;
          photoFileName.textContent = compressed.name;
          photoPreviewWrap.hidden = false;
          updateBuilderSummary();
        }
      });
    }

    if (photoClear) {
      photoClear.addEventListener("click", () => {
        uploadedCustomPhoto = null;
        uploadedCustomRawFile = null;
        if (photoInput) photoInput.value = "";
        if (photoPreviewWrap) photoPreviewWrap.hidden = true;
        updateBuilderSummary();
      });
    }

    // Envío del formulario Custom Dish
    const form = document.getElementById("customDishForm");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const errEl = document.getElementById("builderErrorMsg");
        errEl.hidden = true;

        const name = document.getElementById("clientName").value.trim();
        const phone = document.getElementById("clientPhone").value.trim();
        const consent = document.getElementById("clientConsent").checked;

        if (!name || !phone || !consent) {
          errEl.textContent = t("builder.errorRequired");
          errEl.hidden = false;
          return;
        }

        const submitBtn = document.getElementById("builderSubmitBtn");
        submitBtn.disabled = true;
        submitBtn.textContent = t("builder.submitting");

        const s = getBuilderState();
        const channel = document.querySelector('input[name="contactChannel"]:checked')?.value || "WhatsApp";
        const deliveryMode = document.querySelector('input[name="deliveryMode"]:checked')?.value || "delivery";
        const postal = document.getElementById("clientPostal").value.trim();

        const payload = {
          type: "custom_dish",
          createdAt: new Date().toISOString(),
          language: currentLang,
          clientName: name,
          clientPhone: phone,
          contactChannel: channel,
          deliveryMode,
          postalCode: postal,
          dishBase: s.baseLabel,
          prepMethod: s.prepLabel,
          servings: s.servLabel,
          addons: s.addonsLabel,
          wishes: s.wishes,
          allergies: s.allergies,
          preferredDate: s.date,
          preferredTime: s.time,
          budget: s.budget,
          photoName: uploadedCustomPhoto ? uploadedCustomPhoto.name : "",
          photoBase64: uploadedCustomPhoto ? uploadedCustomPhoto.dataUrl : "",
          consent: true
        };

        await dispatchOrderPayload(payload, uploadedCustomRawFile);

        // Guardar enlace de WhatsApp por si el cliente también desea enviar el resumen directo
        const waSummary =
          `¡Hola Irina! Acabo de enviar mi pedido Custom Dish:\n` +
          `• Nombre: ${name}\n` +
          `• Base: ${s.baseLabel} (${s.prepLabel})\n` +
          `• Personas: ${s.servLabel}\n` +
          `• Extras: ${s.addonsLabel}\n` +
          `• Fecha/Hora: ${s.date} (${s.time})\n` +
          (s.allergies ? `• Alergias: ${s.allergies}\n` : "") +
          (s.wishes ? `• Deseos: ${s.wishes}\n` : "") +
          `• CP/Entrega: ${deliveryMode === "pickup" ? "Recogida" : postal || "Valencia"}`;

        document.getElementById("thankYouWhatsAppLink").href = buildWhatsAppUrl(waSummary);

        document.getElementById("builderFormWrapper").hidden = true;
        document.getElementById("builderThankYou").hidden = false;

        submitBtn.disabled = false;
        submitBtn.textContent = t("builder.submitBtn");
      });
    }

    const backBtn = document.getElementById("thankYouBackBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        document.getElementById("builderThankYou").hidden = true;
        document.getElementById("builderFormWrapper").hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  // --- Envío en tiempo real al Email (FormSubmit) + Google Sheets + respaldo local ---
  async function dispatchOrderPayload(payload, rawFile = null) {
    // 1. Guardar copia local para el panel de Irina
    const orders = loadJson(STORAGE_KEYS.orders, []);
    orders.unshift(payload);
    saveJson(STORAGE_KEYS.orders, orders.slice(0, 50));

    const tasks = [];

    // 2. Envío directo e inmediato al correo electrónico de Irina (FormSubmit AJAX)
    if (CFG.notificationEmail && CFG.notificationEmail.includes("@")) {
      const formData = new FormData();
      const subjectMap = {
        custom_dish: `Nuevo Custom Dish de ${payload.clientName || "Cliente"} · Cocina de Irina`,
        menu_preorder: `Nueva reserva de ${payload.dishName || "Plato"} · Cocina de Irina`,
        pending_review: `Nueva reseña de ${payload.name || "Cliente"} · Cocina de Irina`
      };
      formData.append("_subject", subjectMap[payload.type] || "Nueva solicitud · Cocina de Irina");
      formData.append("_template", "table");
      formData.append("_captcha", "false");

      formData.append("Tipo", payload.type || "");
      formData.append("Fecha_Envio", payload.createdAt || new Date().toISOString());
      formData.append("Idioma", payload.language || currentLang);

      if (payload.clientName || payload.name) formData.append("Nombre", payload.clientName || payload.name);
      if (payload.clientPhone) formData.append("Telefono", payload.clientPhone);
      if (payload.contactChannel) formData.append("Canal_Preferido", payload.contactChannel);
      if (payload.deliveryMode) formData.append("Modalidad", payload.deliveryMode);
      if (payload.postalCode) formData.append("Codigo_Postal", payload.postalCode);
      if (payload.dishName) formData.append("Plato", payload.dishName);
      if (payload.price) formData.append("Precio", payload.price);
      if (payload.dishBase) formData.append("Base_Plato", payload.dishBase);
      if (payload.prepMethod) formData.append("Preparacion", payload.prepMethod);
      if (payload.servings) formData.append("Personas", payload.servings);
      if (payload.addons) formData.append("Extras", payload.addons);
      if (payload.preferredDate) formData.append("Fecha_Deseada", payload.preferredDate);
      if (payload.preferredTime) formData.append("Hora_Deseada", payload.preferredTime);
      if (payload.budget) formData.append("Presupuesto", payload.budget);
      if (payload.allergies) formData.append("Alergias", payload.allergies);
      if (payload.wishes) formData.append("Deseos_Notas", payload.wishes);
      if (payload.neighborhood) formData.append("Zona", payload.neighborhood);
      if (payload.rating) formData.append("Valoracion", `${payload.rating}/5`);
      if (payload.text) formData.append("Opinion", payload.text);
      formData.append("Consentimiento", payload.consent ? "SI" : "NO");

      if (rawFile) {
        formData.append("attachment", rawFile, rawFile.name);
      }

      tasks.push(
        fetch(`https://formsubmit.co/ajax/${encodeURIComponent(CFG.notificationEmail)}`, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formData
        }).catch((err) => console.warn("Email delivery warning:", err))
      );
    }

    // 3. Enviar también a Google Apps Script si la URL está configurada en js/config.js
    if (CFG.googleScriptUrl && CFG.googleScriptUrl.startsWith("http")) {
      tasks.push(
        fetch(CFG.googleScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        }).catch((err) => console.warn("Google Script webhook fallback:", err))
      );
    }

    await Promise.all(tasks);
  }

  // --- Postal Code Checker ---
  function setupPostalChecker() {
    const form = document.getElementById("postalCheckerForm");
    const input = document.getElementById("postalCodeInput");
    const result = document.getElementById("postalCheckerResult");
    if (!form || !input || !result) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const cp = input.value.trim();
      result.hidden = false;
      result.className = "postal-result";

      if (!/^\d{5}$/.test(cp)) {
        result.classList.add("warn");
        result.textContent = t("delivery.cpInvalid");
        return;
      }

      if (!cp.startsWith("46")) {
        result.classList.add("warn");
        result.textContent = t("delivery.cpOutside").replace("{cp}", cp);
        return;
      }

      const prefix3 = cp.slice(0, 3);
      if (prefix3 === "460") {
        result.classList.add("ok");
        result.textContent = t("delivery.cpValidCapital").replace("{cp}", cp);
      } else if (["461", "462", "469"].includes(prefix3)) {
        result.classList.add("ok");
        result.textContent = t("delivery.cpValidMetro").replace("{cp}", cp);
      } else {
        result.classList.add("ok");
        result.textContent = t("delivery.cpValidProv").replace("{cp}", cp);
      }
    });
  }

  // --- Pre-order Modal for Menu / Seasonal Dishes ---
  function openPreorderModal(dishId) {
    const dish = findDishById(dishId);
    if (!dish) return;
    activePreorderDish = dish;

    const banner = document.getElementById("preorderDishBanner");
    banner.innerHTML = `
      <img src="${escapeHtml(dish.image)}" alt="${escapeHtml(dish.displayName)}" />
      <div>
        <strong>${escapeHtml(dish.displayName)}</strong>
        <div style="font-size:0.85rem; color: var(--red); font-weight:700;">
          ${dish.weight} · ${dish.price ? formatEuro(dish.price) : ""}
        </div>
      </div>
    `;

    const waMsg = `Hola Irina! Quiero reservar: ${dish.displayName} (${dish.weight}).`;
    document.getElementById("poDirectWaLink").href = buildWhatsAppUrl(waMsg);
    document.getElementById("poErrorMsg").hidden = true;
    document.getElementById("preorderModal").hidden = false;
  }

  function setupPreorderForm() {
    const form = document.getElementById("preorderForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("poErrorMsg");
      errEl.hidden = true;

      const date = document.getElementById("poDate").value;
      const time = document.getElementById("poTime").value;
      const name = document.getElementById("poName").value.trim();
      const phone = document.getElementById("poPhone").value.trim();
      const notes = document.getElementById("poNotes").value.trim();
      const consent = document.getElementById("poConsent").checked;

      if (!name || !phone || !date || !consent) {
        errEl.textContent = t("builder.errorRequired");
        errEl.hidden = false;
        return;
      }

      const payload = {
        type: "menu_preorder",
        createdAt: new Date().toISOString(),
        language: currentLang,
        dishName: activePreorderDish ? activePreorderDish.displayName : "Plato del menú",
        price: activePreorderDish && activePreorderDish.price ? formatEuro(activePreorderDish.price) : "",
        preferredDate: date,
        preferredTime: time,
        clientName: name,
        clientPhone: phone,
        wishes: notes,
        consent: true
      };

      await dispatchOrderPayload(payload);
      document.getElementById("preorderModal").hidden = true;

      // Mostrar pantalla de ¡Muchas gracias! en la sección de pedidos
      const waSummary = `¡Hola Irina! Reservé ${payload.dishName} para el ${date} (${time}). Mi nombre es ${name}.`;
      document.getElementById("thankYouWhatsAppLink").href = buildWhatsAppUrl(waSummary);
      document.getElementById("builderFormWrapper").hidden = true;
      document.getElementById("builderThankYou").hidden = false;
      document.getElementById("custom-dish").scrollIntoView({ behavior: "smooth" });
      form.reset();
      document.getElementById("poDate").value = getTomorrowIso();
    });
  }

  // --- Review Modal (moderation & consent required) ---
  function setupReviewModal() {
    const openBtn = document.getElementById("openReviewModalBtn");
    const picker = document.getElementById("revStarPicker");
    const photoInput = document.getElementById("revPhoto");
    const form = document.getElementById("reviewForm");

    if (openBtn) {
      openBtn.addEventListener("click", () => {
        document.getElementById("revErrorMsg").hidden = true;
        document.getElementById("revSuccessMsg").hidden = true;
        document.getElementById("reviewModal").hidden = false;
      });
    }

    if (picker) {
      picker.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-star]");
        if (!btn) return;
        selectedReviewRating = Number(btn.dataset.star);
        picker.querySelectorAll("button").forEach((b) => {
          b.classList.toggle("active", Number(b.dataset.star) <= selectedReviewRating);
        });
      });
    }

    if (photoInput) {
      photoInput.addEventListener("change", async () => {
        const file = photoInput.files && photoInput.files[0];
        if (file) {
          uploadedReviewRawFile = file;
          uploadedReviewPhoto = await compressImageFile(file, 700);
        } else {
          uploadedReviewRawFile = null;
          uploadedReviewPhoto = null;
        }
      });
    }

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const errEl = document.getElementById("revErrorMsg");
        const okEl = document.getElementById("revSuccessMsg");
        errEl.hidden = true;
        okEl.hidden = true;

        const name = document.getElementById("revName").value.trim();
        const zone = document.getElementById("revZone").value.trim();
        const text = document.getElementById("revText").value.trim();
        const consent = document.getElementById("revConsent").checked;

        if (!name || !text || !consent) {
          errEl.textContent = t("builder.errorRequired");
          errEl.hidden = false;
          return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        const reviewPayload = {
          id: `user-rev-${Date.now()}`,
          type: "pending_review",
          createdAt: new Date().toISOString(),
          date: getTodayIso(),
          name,
          neighborhood: zone || "Valencia",
          rating: selectedReviewRating,
          text,
          photoName: uploadedReviewPhoto ? uploadedReviewPhoto.name : "",
          photoBase64: uploadedReviewPhoto ? uploadedReviewPhoto.dataUrl : "",
          consent: true,
          status: "published"
        };

        const savedReviews = loadJson(STORAGE_KEYS.reviews, []);
        savedReviews.unshift(reviewPayload);
        saveJson(STORAGE_KEYS.reviews, savedReviews.slice(0, 30));

        // Mostrar inmediatamente en el carrusel de reseñas de la página
        renderReviews();
        const track = document.getElementById("reviewsTrack");
        if (track) track.scrollTo({ left: 0, behavior: "smooth" });

        await dispatchOrderPayload(reviewPayload, uploadedReviewRawFile);

        okEl.textContent = t("reviews.revThanks");
        okEl.hidden = false;
        form.reset();
        uploadedReviewPhoto = null;
        uploadedReviewRawFile = null;
        selectedReviewRating = 5;
        if (picker) {
          picker.querySelectorAll("button").forEach((b) => b.classList.add("active"));
        }
        if (submitBtn) submitBtn.disabled = false;

        setTimeout(() => {
          document.getElementById("reviewModal").hidden = true;
        }, 1200);
      });
    }
  }

  // --- Irina's Local Orders & Reviews Panel ---
  function setupAdminPanel() {
    const btn = document.getElementById("openAdminPanelBtn");
    if (!btn) return;

    btn.addEventListener("click", () => {
      const entered = window.prompt(t("admin.pinPrompt"));
      if (entered === null) return;
      if (entered !== CFG.adminPin) {
        window.alert(t("admin.wrongPin"));
        return;
      }
      renderAdminBody();
      document.getElementById("adminModal").hidden = false;
    });
  }

  function renderAdminBody() {
    const body = document.getElementById("adminBody");
    if (!body) return;

    const orders = loadJson(STORAGE_KEYS.orders, []);
    const pendingReviews = loadJson(STORAGE_KEYS.reviews, []);

    const ordersHtml =
      orders.length === 0
        ? `<p style="color:var(--ink-muted);">${escapeHtml(t("admin.empty"))}</p>`
        : orders
            .map(
              (o) => `
          <div class="admin-entry">
            <strong>${escapeHtml(o.type)}</strong> · ${escapeHtml(o.createdAt.slice(0, 16).replace("T", " "))}<br/>
            <span>👤 ${escapeHtml(o.clientName || o.name)} · 📞 ${escapeHtml(o.clientPhone || "")}</span><br/>
            ${o.dishName ? `<span>🍽️ ${escapeHtml(o.dishName)}</span><br/>` : ""}
            ${o.dishBase ? `<span>🍽️ ${escapeHtml(o.dishBase)} (${escapeHtml(o.prepMethod)}, ${escapeHtml(o.servings)}) · ${escapeHtml(o.addons)}</span><br/>` : ""}
            ${o.preferredDate ? `<span>📅 ${escapeHtml(o.preferredDate)} ${escapeHtml(o.preferredTime || "")}</span><br/>` : ""}
            ${o.wishes ? `<span>📝 ${escapeHtml(o.wishes)}</span><br/>` : ""}
            ${o.allergies ? `<span style="color:var(--red);">⚠️ ${escapeHtml(o.allergies)}</span><br/>` : ""}
          </div>`
            )
            .join("");

    const revHtml =
      pendingReviews.length === 0
        ? ""
        : `<h4>${escapeHtml(t("admin.reviewsTab"))} (${pendingReviews.length})</h4>` +
          pendingReviews
            .map(
              (r, idx) => `
            <div class="admin-entry" style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem;">
              <div>
                <strong>${escapeHtml(r.name)}</strong> (${escapeHtml(r.neighborhood)}) · ${"★".repeat(r.rating)}<br/>
                <p style="margin:0.3rem 0;">${escapeHtml(r.text)}</p>
              </div>
              <button type="button" class="btn-link-danger" data-delete-review="${idx}">${escapeHtml(t("favorites.remove"))}</button>
            </div>`
            )
            .join("");

    body.innerHTML = `
      <p class="field-hint" style="margin-bottom:1rem;">${escapeHtml(t("admin.sheetHint"))}</p>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
        <h4 style="margin:0;">${escapeHtml(t("admin.ordersTab"))} (${orders.length})</h4>
        <button type="button" class="btn btn-outline btn-sm" id="exportCsvBtn">${escapeHtml(t("admin.exportCsv"))}</button>
      </div>
      <div class="admin-list">${ordersHtml}</div>
      ${revHtml}
    `;

    body.querySelectorAll("[data-delete-review]").forEach((delBtn) => {
      delBtn.addEventListener("click", () => {
        const idx = Number(delBtn.dataset.deleteReview);
        const list = loadJson(STORAGE_KEYS.reviews, []);
        list.splice(idx, 1);
        saveJson(STORAGE_KEYS.reviews, list);
        renderReviews();
        renderAdminBody();
      });
    });

    const csvBtn = document.getElementById("exportCsvBtn");
    if (csvBtn) {
      csvBtn.addEventListener("click", () => exportOrdersCsv(orders));
    }
  }

  function exportOrdersCsv(orders) {
    const headers = ["Fecha", "Tipo", "Nombre", "Telefono", "Plato/Base", "Preparacion", "Personas", "Extras", "FechaDeseada", "Hora", "Alergias", "Deseos"];
    const rows = orders.map((o) => [
      o.createdAt,
      o.type,
      o.clientName || o.name || "",
      o.clientPhone || "",
      o.dishName || o.dishBase || "",
      o.prepMethod || "",
      o.servings || "",
      o.addons || "",
      o.preferredDate || "",
      o.preferredTime || "",
      o.allergies || "",
      o.wishes || ""
    ]);
    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pedidos-cocina-irina-${getTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // --- Global Event Delegation ---
  function setupGlobalEvents() {
    // Cambio de idioma
    document.addEventListener("click", (e) => {
      const langBtn = e.target.closest(".lang-btn");
      if (langBtn) {
        currentLang = langBtn.dataset.lang;
        localStorage.setItem(STORAGE_KEYS.lang, currentLang);
        applyTranslations();
        return;
      }

      // Favoritos toggle
      const favBtn = e.target.closest("[data-toggle-fav]");
      if (favBtn) {
        toggleFavorite(favBtn.dataset.toggleFav);
        return;
      }

      // Cambiar foto en galería de tarjeta
      const swapBtn = e.target.closest("[data-swap-dish]");
      if (swapBtn) {
        const card = swapBtn.closest(".dish-card");
        const mainImg = card && card.querySelector(".dish-img");
        if (mainImg) {
          mainImg.src = swapBtn.dataset.img;
          mainImg.setAttribute("data-lightbox-src", swapBtn.dataset.img);
        }
        return;
      }

      // Abrir modal de reserva
      const poBtn = e.target.closest("[data-preorder-dish]");
      if (poBtn) {
        openPreorderModal(poBtn.dataset.preorderDish);
        return;
      }

      // Abrir Lightbox
      const lbEl = e.target.closest("[data-lightbox-src]");
      if (lbEl) {
        const lbImg = document.getElementById("lightboxImg");
        const lbCap = document.getElementById("lightboxCaption");
        lbImg.src = lbEl.getAttribute("data-lightbox-src");
        lbCap.textContent = lbEl.getAttribute("data-lightbox-cap") || "";
        document.getElementById("lightboxModal").hidden = false;
        return;
      }

      // Cerrar cualquier modal
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        const modal = document.getElementById(closeBtn.dataset.closeModal);
        if (modal) modal.hidden = true;
        return;
      }

      if (e.target.classList.contains("modal-backdrop")) {
        e.target.hidden = true;
      }
    });

    // Botón Favoritos en header
    const openFavBtn = document.getElementById("openFavoritesBtn");
    if (openFavBtn) {
      openFavBtn.addEventListener("click", () => {
        renderFavoritesModal();
        document.getElementById("favoritesModal").hidden = false;
      });
    }

    // Menú móvil
    const mobileToggle = document.getElementById("mobileMenuToggle");
    const mobileDrawer = document.getElementById("mobileNavDrawer");
    if (mobileToggle && mobileDrawer) {
      mobileToggle.addEventListener("click", () => {
        const isHidden = mobileDrawer.hidden;
        mobileDrawer.hidden = !isHidden;
        mobileToggle.setAttribute("aria-expanded", String(isHidden));
      });
      mobileDrawer.addEventListener("click", (e) => {
        if (e.target.tagName === "A") {
          mobileDrawer.hidden = true;
          mobileToggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Flechas del carrusel de reseñas
    const track = document.getElementById("reviewsTrack");
    const prevBtn = document.getElementById("revPrevBtn");
    const nextBtn = document.getElementById("revNextBtn");
    if (track && prevBtn && nextBtn) {
      prevBtn.addEventListener("click", () => track.scrollBy({ left: -370, behavior: "smooth" }));
      nextBtn.addEventListener("click", () => track.scrollBy({ left: 370, behavior: "smooth" }));
    }

    // Cerrar modales con Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop").forEach((m) => (m.hidden = true));
      }
    });
  }

  // --- Init ---
  document.addEventListener("DOMContentLoaded", () => {
    setupGlobalEvents();
    setupBuilderControls();
    setupPostalChecker();
    setupPreorderForm();
    setupReviewModal();
    setupAdminPanel();
    applyTranslations();
  });
})();
