(function () {
  const VAT = 1.21;
  const grid = document.getElementById("vehicle-grid");
  const filters = document.getElementById("filters");
  const countAll = document.getElementById("count-all");

  const modal = document.getElementById("pdf-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalCarSummary = document.getElementById("modal-car-summary");
  const modalClose = document.getElementById("modal-close");
  const modalCancel = document.getElementById("modal-cancel");
  const modalForm = document.getElementById("pdf-form");
  const modalSubmit = document.getElementById("modal-submit");
  const modalStatus = document.getElementById("modal-status");
  const priceInputsWrap = document.getElementById("price-inputs-wrap");
  const inputNet = document.getElementById("input-net");
  const inputGross = document.getElementById("input-gross");
  const inputCName = document.getElementById("input-cname");
  const inputCPhone = document.getElementById("input-cphone");
  const inputCEmail = document.getElementById("input-cemail");
  const previewStrip = document.getElementById("price-preview");

  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCap = document.getElementById("lb-cap");
  const lbCount = document.getElementById("lb-count");
  let lbItems = [];
  let lbIndex = 0;

  let activeVehicle = null;
  let activeCurrency = "CZK";
  let activeFilter = "all";

  const PHOTO_LABELS = {
    hero: "Exteriér — přední pohled",
    purchase: "Exteriér — provedení Black Obsidian / matná PPF",
    rear: "Exteriér — zadní / boční pohled",
    d1: "Přední sedadla a kabina",
    d2: "Zadní sedadla",
    d3: "Středová konzole a detaily",
    d4: "Přehled kabiny",
    t1: "Palubní deska a kokpit",
    t2: "Infotainment a displeje",
    t3: "Volant a přístrojový štít",
    t4: "Zadní ovládání / detail",
    t5: "Audio a výplň dveří"
  };

  function parseAmount(raw) {
    const digits = String(raw || "").replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatInput(num) {
    if (!num) return "";
    return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function getPriceMode() {
    const checked = modalForm.querySelector('input[name="priceMode"]:checked');
    return checked ? checked.value : "net";
  }

  function updatePreview() {
    const mode = getPriceMode();
    priceInputsWrap.hidden = mode === "on_request";

    const net = parseAmount(inputNet.value);
    const gross = parseAmount(inputGross.value);
    const fmt = (n) => window.BrochurePDF.formatMoney(n, activeCurrency);

    let line = "Do PDF se propíše: <b>Cena na vyžádání</b> (100 % white-label)";
    if (mode === "net") {
      line = net
        ? `Do PDF se propíše: <b>${fmt(net)} bez DPH</b>` + (gross ? ` (orientačně ${fmt(gross)} s DPH)` : "")
        : "Zadejte cenu bez DPH — jinak se do PDF propíše <b>Cena na vyžádání</b>.";
    } else if (mode === "gross") {
      line = gross
        ? `Do PDF se propíše: <b>${fmt(gross)} s DPH</b>` + (net ? ` (základ ${fmt(net)} bez DPH)` : "")
        : "Zadejte cenu s DPH — jinak se do PDF propíše <b>Cena na vyžádání</b>.";
    } else if (mode === "both") {
      line = (net || gross)
        ? `Do PDF se propíše: <b>${fmt(net || Math.round(gross / VAT))} bez DPH</b> &nbsp;/&nbsp; <b>${fmt(gross || Math.round(net * VAT))} s DPH</b>`
        : "Zadejte cenu bez DPH nebo s DPH — druhá se doplní automaticky.";
    }
    previewStrip.innerHTML = line;
  }

  function openLightbox(vehicle, startRole) {
    const keys = Object.keys(vehicle.photos);
    lbItems = keys.map((k) => ({
      src: vehicle.photos[k],
      cap: `${vehicle.title} — ${PHOTO_LABELS[k] || k}`
    }));
    lbIndex = Math.max(0, keys.indexOf(startRole));
    renderLightbox();
    lb.showModal();
  }

  function renderLightbox() {
    const item = lbItems[lbIndex];
    if (!item) return;
    lbImg.src = item.src;
    lbImg.alt = item.cap;
    lbCap.textContent = item.cap;
    lbCount.textContent = `${lbIndex + 1} / ${lbItems.length}`;
  }

  document.getElementById("lb-prev").addEventListener("click", () => {
    lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length;
    renderLightbox();
  });
  document.getElementById("lb-next").addEventListener("click", () => {
    lbIndex = (lbIndex + 1) % lbItems.length;
    renderLightbox();
  });
  document.getElementById("lb-close").addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length; renderLightbox(); }
    if (e.key === "ArrowRight") { lbIndex = (lbIndex + 1) % lbItems.length; renderLightbox(); }
  });

  function openPdfModal(vehicle) {
    activeVehicle = vehicle;
    modalTitle.textContent = vehicle.title;
    modalCarSummary.innerHTML = `
      <img src="${vehicle.photos.hero}" alt="${vehicle.title}">
      <div>
        <b>${vehicle.title}</b>
        <span>${vehicle.metrics.map((m) => `<strong>${m.value}</strong> ${m.label}`).join(" · ")}</span>
      </div>
    `;
    modalStatus.textContent = "";
    modalSubmit.disabled = false;
    modalSubmit.textContent = "Stáhnout 5stránkové PDF";
    updatePreview();
    modal.showModal();
  }

  function renderCards() {
    const list = window.VEHICLES.filter((v) => {
      if (activeFilter === "all") return true;
      if (activeFilter === "instock" || activeFilter === "transit") return v.availabilityGroup === activeFilter;
      return v.powertrainTag === activeFilter;
    });

    grid.innerHTML = "";
    for (const v of list) {
      const card = document.createElement("article");
      card.className = "card";

      const specRows = [
        ...v.specsPowertrain,
        ...v.specsBattery.slice(0, 3),
        ...v.specsDimensions.slice(0, 4)
      ]
        .map(([k, val]) => `<tr><td>${k}</td><td>${val}</td></tr>`)
        .join("");

      const thumbRoles = v.photos.purchase
        ? ["purchase", "rear", "d1", "d2", "t1"]
        : ["rear", "d1", "d2", "t1", "t2"];
      const thumbsHtml = thumbRoles
        .map((r) => `<button type="button" class="thumb" data-role="${r}" aria-label="${PHOTO_LABELS[r]}"><img src="${v.photos[r]}" loading="lazy" alt="${v.title} — ${PHOTO_LABELS[r]}"></button>`)
        .join("");

      const metricsHtml = v.metrics
        .map((m) => `<div class="metric ${m.label.includes("0–100") ? "is-accel" : ""}"><b>${m.value}</b><span>${m.label}</span></div>`)
        .join("");

      const showcaseBtn = v.showcaseUrl
        ? `<a class="btn btn-ghost btn-link" href="${v.showcaseUrl}" target="_blank" rel="noopener">Webová prezentace ↗</a>`
        : "";

      card.innerHTML = `
        <div class="card-hero" data-role="hero" title="Zvětšit fotografie">
          <img src="${v.photos.hero}" loading="lazy" alt="${v.title}">
          <div class="card-badges">
            <span class="badge ${v.availabilityGroup === "instock" ? "badge-stock" : ""}">${v.availabilityBadge}</span>
            <span class="badge">${v.powertrainTag}</span>
          </div>
        </div>
        <div class="card-body">
          <p class="card-cat">${v.category}</p>
          <h2 class="card-title">${v.title}</h2>
          <p class="card-desc">${v.summary}</p>
          <div class="metrics">${metricsHtml}</div>
          <div class="thumbs">${thumbsHtml}</div>
          <details class="spec-more">
            <summary>Technické údaje a dostupnost</summary>
            <table class="spec-table"><tbody>
              <tr><td>Dostupnost</td><td>${v.availabilityText}</td></tr>
              ${specRows}
            </tbody></table>
          </details>
          <div class="card-actions">
            <button type="button" class="btn btn-primary" data-generate>Vygenerovat PDF brožuru (5 stran)</button>
            ${showcaseBtn}
          </div>
        </div>
      `;

      card.querySelector("[data-generate]").addEventListener("click", () => openPdfModal(v));
      card.querySelectorAll("[data-role]").forEach((el) => {
        el.addEventListener("click", () => openLightbox(v, el.dataset.role));
      });
      grid.appendChild(card);
    }
  }

  // Filters
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    filters.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c === btn));
    renderCards();
  });

  // Modal price interactions
  modalForm.querySelectorAll('input[name="priceMode"]').forEach((r) => {
    r.addEventListener("change", updatePreview);
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCurrency = btn.dataset.currency;
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      const unit = activeCurrency === "EUR" ? "€" : "Kč";
      document.querySelectorAll(".unit-label").forEach((u) => { u.textContent = unit; });
      inputNet.placeholder = activeCurrency === "EUR" ? "např. 59 000" : "např. 1 490 000";
      inputGross.placeholder = activeCurrency === "EUR" ? "např. 71 390" : "např. 1 802 900";
      updatePreview();
    });
  });

  inputNet.addEventListener("input", () => {
    const n = parseAmount(inputNet.value);
    inputNet.value = formatInput(n);
    inputGross.value = n ? formatInput(Math.round(n * VAT)) : "";
    updatePreview();
  });

  inputGross.addEventListener("input", () => {
    const g = parseAmount(inputGross.value);
    inputGross.value = formatInput(g);
    inputNet.value = g ? formatInput(Math.round(g / VAT)) : "";
    updatePreview();
  });

  modalClose.addEventListener("click", () => modal.close());
  modalCancel.addEventListener("click", () => modal.close());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });

  modalForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeVehicle) return;
    modalSubmit.disabled = true;
    modalSubmit.textContent = "Generuji 5 stran PDF…";
    modalStatus.textContent = "Skládám fotografie a českou typografii…";
    try {
      const pdfBytes = await window.BrochurePDF.generate(activeVehicle, {
        priceMode: getPriceMode(),
        currency: activeCurrency,
        priceNet: parseAmount(inputNet.value),
        priceGross: parseAmount(inputGross.value),
        contactName: inputCName.value,
        contactPhone: inputCPhone.value,
        contactEmail: inputCEmail.value
      });
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeVehicle.id}-brozura.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      modalStatus.textContent = `Hotovo — soubor ${activeVehicle.id}-brozura.pdf byl stažen.`;
    } catch (err) {
      console.error(err);
      modalStatus.textContent = "Chyba při generování PDF: " + (err.message || err);
    } finally {
      modalSubmit.disabled = false;
      modalSubmit.textContent = "Stáhnout 5stránkové PDF";
    }
  });

  countAll.textContent = `(${window.VEHICLES.length})`;
  renderCards();
})();
