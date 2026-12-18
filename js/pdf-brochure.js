// Kanonický 5stránkový generátor white-label PDF brožur (styl Zeekr, A4 595.28 x 841.89 pt).
// 100% klientská generace (pdf-lib + fontkit + IBM Plex Sans s kompletní českou diakritikou).
// Nikdy nevkládá branding Casa Buena ani telefon dovozce.

(function () {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const M = 40; // vnější okraj přesně dle layout.json

  const C = {
    obsidian: null,
    cream: null,
    copper: null,
    ink: null,
    inkMuted: null,
    white: null,
    lightMuted: null,
    lineLight: null,
    lineDark: null,
    panelDark: null,
    cardCream: null
  };

  let fontCache = null;

  function initColors(rgb) {
    C.obsidian = rgb(14 / 255, 15 / 255, 18 / 255);     // #0E0F12
    C.panelDark = rgb(24 / 255, 26 / 255, 31 / 255);    // #181A1F
    C.cream = rgb(245 / 255, 242 / 255, 235 / 255);     // #F5F2EB
    C.cardCream = rgb(236 / 255, 232 / 255, 222 / 255); // #ECE8DE
    C.copper = rgb(184 / 255, 115 / 255, 51 / 255);     // #B87333
    C.ink = rgb(20 / 255, 21 / 255, 24 / 255);          // #141518
    C.inkMuted = rgb(94 / 255, 92 / 255, 86 / 255);     // #5E5C56
    C.white = rgb(248 / 255, 246 / 255, 240 / 255);     // #F8F6F0
    C.lightMuted = rgb(166 / 255, 163 / 255, 156 / 255);// #A6A39C
    C.lineLight = rgb(214 / 255, 209 / 255, 198 / 255); // #D6D1C6
    C.lineDark = rgb(44 / 255, 47 / 255, 54 / 255);     // #2C2F36
  }

  async function loadFontBytes() {
    if (fontCache) return fontCache;
    const [reg, med, bold] = await Promise.all([
      fetch("assets/fonts/IBMPlexSans-Regular.ttf").then((r) => r.arrayBuffer()),
      fetch("assets/fonts/IBMPlexSans-Medium.ttf").then((r) => r.arrayBuffer()),
      fetch("assets/fonts/IBMPlexSans-Bold.ttf").then((r) => r.arrayBuffer())
    ]);
    fontCache = { reg, med, bold };
    return fontCache;
  }

  // Ořízne obrázek přesně na cílový poměr stran (center-crop, bez deformace) ve vysokém rozlišení.
  async function loadCroppedJpeg(url, targetW, targetH) {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Nepodařilo se načíst obrázek: " + url));
      el.src = url;
    });

    const scale = 2.1; // ~150+ DPI pro tiskový A4 výstup při rozumné velikosti PDF
    const cw = Math.round(targetW * scale);
    const ch = Math.round(targetH * scale);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");

    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = cw / ch;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    return blob.arrayBuffer();
  }

  function wrapLines(text, font, size, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function formatMoney(num, currency) {
    const n = Math.round(Number(num));
    if (!Number.isFinite(n) || n <= 0) return "";
    const formatted = n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return currency === "EUR" ? `${formatted} €` : `${formatted} Kč`;
  }

  function buildPriceDisplay(opts) {
    const mode = opts.priceMode || "on_request";
    const cur = opts.currency || "CZK";
    const netStr = formatMoney(opts.priceNet, cur);
    const grossStr = formatMoney(opts.priceGross, cur);

    if (mode === "net" && netStr) {
      return {
        primaryLabel: "CENA BEZ DPH",
        primaryValue: netStr,
        secondaryLabel: grossStr ? "CENA S DPH (21 %)" : "",
        secondaryValue: grossStr || "",
        modeLabel: "Cena bez DPH",
        rows: [
          { label: "Cena bez DPH", value: netStr, note: "Pro plátce DPH / vývoz v rámci EU" },
          ...(grossStr ? [{ label: "Orientační cena s DPH (21 %)", value: grossStr, note: "Včetně 21 % DPH" }] : [])
        ]
      };
    }
    if (mode === "gross" && grossStr) {
      return {
        primaryLabel: "CENA S DPH",
        primaryValue: grossStr,
        secondaryLabel: netStr ? "CENA BEZ DPH" : "",
        secondaryValue: netStr || "",
        modeLabel: "Cena včetně DPH",
        rows: [
          { label: "Cena včetně DPH (21 %)", value: grossStr, note: "Konečná cena s DPH" },
          ...(netStr ? [{ label: "Základ bez DPH", value: netStr, note: "Možnost odpočtu DPH" }] : [])
        ]
      };
    }
    if (mode === "both" && (netStr || grossStr)) {
      return {
        primaryLabel: "CENA BEZ DPH",
        primaryValue: netStr || "—",
        secondaryLabel: "CENA S DPH (21 %)",
        secondaryValue: grossStr || "—",
        modeLabel: "Cena bez DPH / s DPH",
        rows: [
          ...(netStr ? [{ label: "Cena bez DPH", value: netStr, note: "Možnost odpočtu DPH" }] : []),
          ...(grossStr ? [{ label: "Cena s DPH (21 %)", value: grossStr, note: "Konečná cena s DPH" }] : [])
        ]
      };
    }
    return {
      primaryLabel: "CENA",
      primaryValue: "Cena na vyžádání",
      secondaryLabel: "",
      secondaryValue: "",
      modeLabel: "Individuální kalkulace",
      rows: [
        { label: "Prodejní cena", value: "Cena na vyžádání", note: "Individuální nabídka dle specifikace a registrace" }
      ]
    };
  }

  function drawHeaderBar(page, brand, sectionLabel, fonts) {
    const barH = 44;
    page.drawRectangle({ x: 0, y: PAGE_H - barH, width: PAGE_W, height: barH, color: C.obsidian });
    page.drawText(brand.toUpperCase(), {
      x: M,
      y: PAGE_H - 27,
      size: 10.5,
      font: fonts.bold,
      color: C.white
    });
    const labelUp = sectionLabel.toUpperCase();
    const lw = fonts.med.widthOfTextAtSize(labelUp, 8);
    page.drawText(labelUp, {
      x: PAGE_W - M - lw,
      y: PAGE_H - 26,
      size: 8,
      font: fonts.med,
      color: C.copper
    });
  }

  function drawBulletGroup(page, title, items, x, topY, maxW, fonts, maxItems) {
    let y = topY;
    page.drawText(title.toUpperCase(), { x, y, size: 8, font: fonts.bold, color: C.copper });
    y -= 6;
    page.drawLine({ start: { x, y }, end: { x: x + maxW, y }, thickness: 0.6, color: C.lineLight });
    y -= 13;

    const list = items.slice(0, maxItems || items.length);
    for (const item of list) {
      page.drawCircle({ x: x + 2.5, y: y + 2.8, size: 1.4, color: C.copper });
      const lines = wrapLines(item, fonts.reg, 8.15, maxW - 10);
      for (const ln of lines.slice(0, 2)) {
        page.drawText(ln, { x: x + 10, y, size: 8.15, font: fonts.reg, color: C.ink });
        y -= 10.4;
      }
      y -= 1.6;
    }
    return y;
  }

  function drawSpecTable(page, title, rows, x, topY, w, fonts) {
    let y = topY;
    page.drawText(title.toUpperCase(), { x, y, size: 8, font: fonts.bold, color: C.copper });
    y -= 6;
    page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.7, color: C.ink });
    y -= 13;

    for (const [k, v] of rows) {
      const isHighlight = k.includes("0–100") || k.includes("Celkový");
      const valFont = isHighlight ? fonts.bold : fonts.med;
      const valColor = k.includes("0–100") ? C.copper : C.ink;
      page.drawText(k, { x, y, size: 8.4, font: fonts.reg, color: C.inkMuted });
      const vw = valFont.widthOfTextAtSize(v, 8.6);
      page.drawText(v, { x: x + w - vw, y, size: 8.6, font: valFont, color: valColor });
      y -= 5;
      page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.45, color: C.lineLight });
      y -= 12.2;
    }
    return y;
  }

  async function drawPhotoFrame(pdfDoc, page, url, x, y, w, h) {
    const bytes = await loadCroppedJpeg(url, w, h);
    const jpg = await pdfDoc.embedJpg(bytes);
    page.drawImage(jpg, { x, y, width: w, height: h });
  }

  async function generateBrochurePDF(vehicle, options = {}) {
    const { PDFDocument, rgb } = window.PDFLib;
    initColors(rgb);

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(window.fontkit);
    pdfDoc.setTitle(`${vehicle.title} — Klientská prezentace`);
    pdfDoc.setAuthor("");
    pdfDoc.setCreator("");
    pdfDoc.setProducer("");

    const fb = await loadFontBytes();
    const fonts = {
      reg: await pdfDoc.embedFont(fb.reg),
      med: await pdfDoc.embedFont(fb.med),
      bold: await pdfDoc.embedFont(fb.bold)
    };

    const price = buildPriceDisplay(options);

    // =========================================================================
    // STRANA 1 — OBÁLKA (přesná proporce Zeekr: hlavička, hero foto, obsidian)
    // =========================================================================
    const p1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p1.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.obsidian });
    drawHeaderBar(p1, vehicle.brand, vehicle.category, fonts);

    // Hero fotografie přes celou šířku (y: 400..797.89)
    await drawPhotoFrame(pdfDoc, p1, vehicle.photos.hero, 0, 400, PAGE_W, 397.89);

    // Měděný podtitulek a velký název modelu
    p1.drawText(vehicle.strapline.toUpperCase(), { x: M, y: 368, size: 8.5, font: fonts.bold, color: C.copper });
    let titleSize = 36;
    while (fonts.bold.widthOfTextAtSize(vehicle.title, titleSize) > PAGE_W - 2 * M && titleSize > 24) {
      titleSize -= 1;
    }
    p1.drawText(vehicle.title, { x: M, y: 326, size: titleSize, font: fonts.bold, color: C.white });

    // Krátký 3řádkový popis
    const sumLines = wrapLines(vehicle.summary, fonts.reg, 9.6, PAGE_W - 2 * M).slice(0, 3);
    let sy = 300;
    for (const ln of sumLines) {
      p1.drawText(ln, { x: M, y: sy, size: 9.6, font: fonts.reg, color: C.lightMuted });
      sy -= 14;
    }

    // 4 klíčové metriky (včetně povinného 0–100 km/h na pozici #2!)
    const colW = (PAGE_W - 2 * M) / 4;
    const metricY = 224;
    vehicle.metrics.forEach((m, idx) => {
      const mx = M + idx * colW;
      const isAccel = m.label.includes("0–100");
      p1.drawText(m.value, {
        x: mx,
        y: metricY,
        size: 20,
        font: fonts.bold,
        color: isAccel ? C.copper : C.white
      });
      p1.drawText(m.label, {
        x: mx,
        y: metricY - 15,
        size: 7.8,
        font: fonts.reg,
        color: C.lightMuted
      });
    });

    // Dělící linka nad cenovým a stavovým panelem
    p1.drawLine({ start: { x: M, y: 184 }, end: { x: PAGE_W - M, y: 184 }, thickness: 0.7, color: C.lineDark });

    // Levý blok: dynamická CENA (bez DPH / s DPH / Cena na vyžádání)
    p1.drawText(price.primaryLabel, { x: M, y: 162, size: 7.5, font: fonts.bold, color: C.copper });
    p1.drawText(price.primaryValue, { x: M, y: 138, size: 20, font: fonts.bold, color: C.white });
    if (price.secondaryLabel && price.secondaryValue) {
      p1.drawText(`${price.secondaryLabel}: ${price.secondaryValue}`, {
        x: M,
        y: 118,
        size: 9,
        font: fonts.med,
        color: C.lightMuted
      });
    } else {
      p1.drawText(price.modeLabel, { x: M, y: 118, size: 8.5, font: fonts.reg, color: C.lightMuted });
    }

    // Pravý blok: 2 ověřená fakta o voze / dostupnosti
    const rx = PAGE_W / 2 + 16;
    p1.drawText("STAV A SPECIFIKACE", { x: rx, y: 162, size: 7.5, font: fonts.bold, color: C.copper });
    let ry = 142;
    for (const f of vehicle.factsRight) {
      p1.drawText(f.label, { x: rx, y: ry, size: 8.5, font: fonts.reg, color: C.lightMuted });
      const fw = fonts.med.widthOfTextAtSize(f.value, 9);
      p1.drawText(f.value, { x: PAGE_W - M - fw, y: ry, size: 9, font: fonts.med, color: C.white });
      ry -= 19;
    }

    // Spodní tenká identifikační patička (100 % white-label)
    p1.drawLine({ start: { x: M, y: 54 }, end: { x: PAGE_W - M, y: 54 }, thickness: 0.5, color: C.lineDark });
    p1.drawText(vehicle.footerIdentity, { x: M, y: 36, size: 7.5, font: fonts.reg, color: C.lightMuted });

    // =========================================================================
    // STRANA 2 — DESIGN A KOMFORT (text nahoře, 2×2 fotky interiéru dole)
    // =========================================================================
    const p2 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p2.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p2, vehicle.brand, "DESIGN A KOMFORT", fonts);

    const halfW = (PAGE_W - 2 * M - 24) / 2;
    const rightX = M + halfW + 24;

    const afterExt = drawBulletGroup(p2, "Exteriér", vehicle.exterior, M, 776, halfW, fonts, 6);
    drawBulletGroup(p2, "Kabina", vehicle.cabin, M, Math.min(afterExt - 8, 646), halfW, fonts, 6);
    drawBulletGroup(p2, "Sedadla a prostor", vehicle.seating, rightX, 776, halfW, fonts, 8);

    // 4 foto rámečky 2×2 s garantovaným vzdušným odstupem pod textem
    await Promise.all([
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d1, 40, 266, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d2, 302.64, 266, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d3, 40, 48, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d4, 302.64, 48, 252.64, 204)
    ]);

    // =========================================================================
    // STRANA 3 — TECHNOLOGIE (text nahoře, 2 + 3 fotky kokpitu/tech dole)
    // =========================================================================
    const p3 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p3.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p3, vehicle.brand, "TECHNOLOGIE", fonts);

    const afterDisp = drawBulletGroup(p3, "Displeje a audio", vehicle.displays, M, 776, halfW, fonts, 7);
    drawBulletGroup(p3, "Podvozek a jízda", vehicle.chassis, M, Math.min(afterDisp - 8, 632), halfW, fonts, 5);
    drawBulletGroup(p3, "Asistenční systémy a nabíjení", vehicle.adas, rightX, 776, halfW, fonts, 6);

    // 5 foto rámečků (2 široké + 3 menší s garantovaným odstupem pod textem)
    await Promise.all([
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t1, 40, 256, 252.64, 222),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t2, 302.64, 256, 252.64, 222),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t3, 40, 48, 165.09, 196),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t4, 215.09, 48, 165.09, 196),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t5, 390.18, 48, 165.09, 196)
    ]);

    // =========================================================================
    // STRANA 4 — TECHNICKÉ ÚDAJE (velká zadní/boční fotka + 2sloupcové tabulky)
    // =========================================================================
    const p4 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p4.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p4, vehicle.brand, "TECHNICKÉ ÚDAJE", fonts);

    await drawPhotoFrame(pdfDoc, p4, vehicle.photos.rear, M, 430, PAGE_W - 2 * M, 342);

    const afterPwr = drawSpecTable(p4, "Pohon a dynamika", vehicle.specsPowertrain, M, 402, halfW, fonts);
    drawSpecTable(p4, "Baterie a dojezd", vehicle.specsBattery, M, afterPwr - 10, halfW, fonts);

    const afterDim = drawSpecTable(p4, "Rozměry a hmotnost", vehicle.specsDimensions, rightX, 402, halfW, fonts);
    drawSpecTable(p4, "Podvozek a výbava", vehicle.specsChassis, rightX, afterDim - 10, halfW, fonts);

    // Metodická poznámka dole
    const noteLines = wrapLines(vehicle.specNote, fonts.reg, 7.4, PAGE_W - 2 * M).slice(0, 3);
    let ny = 58;
    for (const ln of noteLines) {
      p4.drawText(ln, { x: M, y: ny, size: 7.4, font: fonts.reg, color: C.inkMuted });
      ny -= 10.5;
    }

    // =========================================================================
    // STRANA 5 — CENA A PŘEDÁNÍ (hero foto, tabulka ceny, 5 kroků, white-label)
    // =========================================================================
    const p5 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p5.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p5, vehicle.brand, "CENA A PŘEDÁNÍ", fonts);

    await drawPhotoFrame(pdfDoc, p5, vehicle.photos.purchase || vehicle.photos.hero, M, 476, PAGE_W - 2 * M, 296);

    // Tabulka CENA (přesně podle zadaných hodnot bez DPH / s DPH / na vyžádání)
    let py = 446;
    p5.drawText("CENA VOZIDLA", { x: M, y: py, size: 8.5, font: fonts.bold, color: C.copper });
    py -= 8;
    p5.drawLine({ start: { x: M, y: py }, end: { x: PAGE_W - M, y: py }, thickness: 0.8, color: C.ink });
    py -= 20;

    for (const row of price.rows) {
      p5.drawText(row.label, { x: M, y: py, size: 10, font: fonts.med, color: C.ink });
      const vw = fonts.bold.widthOfTextAtSize(row.value, 14);
      p5.drawText(row.value, { x: PAGE_W - M - vw, y: py - 1, size: 14, font: fonts.bold, color: C.ink });
      if (row.note) {
        p5.drawText(row.note, { x: M, y: py - 13, size: 8, font: fonts.reg, color: C.inkMuted });
      }
      py -= 24;
      p5.drawLine({ start: { x: M, y: py }, end: { x: PAGE_W - M, y: py }, thickness: 0.5, color: C.lineLight });
      py -= 16;
    }

    // Komerční a dodací informace (100% white-label)
    py -= 4;
    const paragraphs = [
      ["Dostupnost: ", vehicle.deliveryNote],
      ["Dokumentace a schválení: ", "Součástí dodání je kompletní čínská výrobní dokumentace (CCC / osvědčení o výrobě), celní odbavení a podklady pro individuální schválení a registraci v ČR či jiném státě EU."],
      ["Podmínky: ", "Konkrétní termín předání, platební harmonogram a případná úprava jazykového rozhraní vozu se potvrzují individuálně při rezervaci vybraného VIN."]
    ];
    for (const [prefix, body] of paragraphs) {
      const full = prefix + body;
      const lines = wrapLines(full, fonts.reg, 8.7, PAGE_W - 2 * M).slice(0, 3);
      lines.forEach((ln, idx) => {
        if (idx === 0 && ln.startsWith(prefix)) {
          const pw = fonts.bold.widthOfTextAtSize(prefix, 8.7);
          p5.drawText(prefix, { x: M, y: py, size: 8.7, font: fonts.bold, color: C.ink });
          p5.drawText(ln.slice(prefix.length), { x: M + pw, y: py, size: 8.7, font: fonts.reg, color: C.inkMuted });
        } else {
          p5.drawText(ln, { x: M, y: py, size: 8.7, font: fonts.reg, color: C.inkMuted });
        }
        py -= 12;
      });
      py -= 5;
    }

    // 5 kroků postupu (01–05 přesně dle vzoru Zeekr)
    const stepTop = Math.min(py - 8, 214);
    p5.drawText("POSTUP POŘÍZENÍ", { x: M, y: stepTop, size: 8, font: fonts.bold, color: C.copper });
    p5.drawLine({ start: { x: M, y: stepTop - 6 }, end: { x: PAGE_W - M, y: stepTop - 6 }, thickness: 0.6, color: C.lineLight });

    const steps = [
      ["01", "Poptávka", "Vyžádejte si detailní fotky, videa a podklady ke konkrétnímu VIN."],
      ["02", "Prohlídka", "Osobní prohlídka vozu nebo detailní video prohlídka předem."],
      ["03", "Rezervace", "Potvrzení specifikace, termínu a podpis rezervační smlouvy."],
      ["04", "Schválení", "Proclení, technická dokumentace a registrace pro provoz v EU."],
      ["05", "Předání", "Převzetí vozu s kompletní dokumentací a zaškolením."]
    ];
    const sw = (PAGE_W - 2 * M - 40) / 5;
    steps.forEach(([num, head, desc], i) => {
      const sx = M + i * (sw + 10);
      const sy0 = stepTop - 22;
      p5.drawText(num, { x: sx, y: sy0, size: 8, font: fonts.bold, color: C.copper });
      p5.drawText(head, { x: sx, y: sy0 - 13, size: 9, font: fonts.bold, color: C.ink });
      let dy = sy0 - 26;
      for (const ln of wrapLines(desc, fonts.reg, 7.6, sw).slice(0, 4)) {
        p5.drawText(ln, { x: sx, y: dy, size: 7.6, font: fonts.reg, color: C.inkMuted });
        dy -= 10;
      }
    });

    // Spodní obsidian lišta — 100 % WHITE-LABEL (volitelně zobrazí vlastní kontakt zprostředkovatele, pokud ho zadal)
    p5.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 68, color: C.obsidian });
    const cName = (options.contactName || "").trim();
    const cPhone = (options.contactPhone || "").trim();
    const cEmail = (options.contactEmail || "").trim();
    const hasCustomContact = Boolean(cName || cPhone || cEmail);

    if (hasCustomContact) {
      p5.drawText("KONTAKT PRO REZERVACI A PROHLÍDKU", { x: M, y: 45, size: 7.5, font: fonts.bold, color: C.copper });
      const parts = [cName, cPhone, cEmail].filter(Boolean);
      p5.drawText(parts.join("   |   "), { x: M, y: 24, size: 11.5, font: fonts.med, color: C.white });
    } else {
      p5.drawText(vehicle.title.toUpperCase(), { x: M, y: 44, size: 8.5, font: fonts.bold, color: C.copper });
      p5.drawText("Individuální prezentace vozidla  ·  Detailní podklady a prohlídka na vyžádání", {
        x: M,
        y: 25,
        size: 9.5,
        font: fonts.reg,
        color: C.white
      });
    }

    return pdfDoc.save();
  }

  window.BrochurePDF = { generate: generateBrochurePDF, formatMoney };
})();
