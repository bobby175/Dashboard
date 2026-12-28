/* Catalyst Private Banking PDF & Multi-Sheet Excel (.xlsx) Export Engine (v3.9.7)
 * 100% seragam dengan Android StatsExporter (Opsi 1: Private Banking / Editorial Statement).
 */
(function (global) {
  "use strict";

  const PALETTES = {
    berry:    { primary: [201, 54, 122], secondary: [111, 91, 234], soft: [253, 242, 248], softInk: [131, 24, 67] },
    ocean:    { primary: [2, 132, 199],  secondary: [79, 70, 229],  soft: [240, 249, 255], softInk: [12, 74, 110] },
    emerald:  { primary: [5, 150, 105],  secondary: [8, 145, 178],  soft: [236, 253, 245], softInk: [6, 78, 59] },
    sunset:   { primary: [234, 88, 12],  secondary: [225, 29, 72],  soft: [255, 247, 237], softInk: [124, 45, 18] },
    royal:    { primary: [79, 70, 229],  secondary: [147, 51, 234], soft: [238, 242, 255], softInk: [49, 46, 129] },
    obsidian: { primary: [30, 41, 59],   secondary: [180, 83, 9],   soft: [248, 250, 252], softInk: [15, 23, 42] },
    neko:     { primary: [219, 39, 119], secondary: [234, 88, 12],  soft: [255, 247, 237], softInk: [131, 24, 67] },
    shiba:    { primary: [217, 119, 6],  secondary: [225, 29, 72],  soft: [254, 249, 195], softInk: [120, 53, 15] },
    sakura:   { primary: [219, 39, 119], secondary: [147, 51, 234], soft: [253, 242, 248], softInk: [131, 24, 67] },
    astronaut:{ primary: [67, 56, 202],  secondary: [8, 145, 178],  soft: [238, 242, 255], softInk: [30, 27, 75] },
    aquarium: { primary: [2, 132, 199],  secondary: [13, 148, 136], soft: [240, 249, 255], softInk: [12, 74, 110] },
  };

  const DONUT_COLORS = [
    [225, 29, 72],
    [245, 158, 11],
    [2, 132, 199],
    [139, 92, 246],
    [16, 185, 129],
    [100, 116, 139],
  ];

  const MONO_COLORS = [
    [15, 23, 42],
    [51, 65, 85],
    [100, 116, 139],
    [148, 163, 184],
    [203, 213, 225],
    [226, 232, 240],
  ];

  function resolvePalette(paletteId, inkSaver) {
    const ink = [15, 23, 42];
    const muted = [100, 116, 139];
    const border = [226, 232, 240];
    const tableHeadBg = [241, 245, 249];
    if (inkSaver) {
      return {
        primary: [15, 23, 42],
        secondary: [71, 85, 105],
        soft: [248, 250, 252],
        softInk: [15, 23, 42],
        ink, muted, border: [203, 213, 225], tableHeadBg,
        green: [15, 23, 42],
        red: [71, 85, 105],
        donutColors: MONO_COLORS,
      };
    }
    const base = PALETTES[String(paletteId || "berry").toLowerCase()] || PALETTES.berry;
    return {
      ...base,
      ink, muted, border, tableHeadBg,
      green: [5, 150, 105],
      red: [225, 29, 72],
      donutColors: DONUT_COLORS,
    };
  }

  function fmtRp(val) {
    const n = Number(val || 0);
    const sign = n < 0 ? "-" : "";
    const abs = Math.round(Math.abs(n)).toLocaleString("id-ID");
    return `Rp ${sign}${abs}`;
  }

  function fmtSignedRp(val) {
    const n = Number(val || 0);
    const sign = n > 0 ? "+" : n < 0 ? "-" : "";
    const abs = Math.round(Math.abs(n)).toLocaleString("id-ID");
    return `${sign}Rp ${abs}`;
  }

  function docNumber(prefix, ym) {
    const clean = String(ym || "").replace(/\D/g, "") || new Date().toISOString().slice(0, 7).replace("-", "");
    return `CAT-${prefix}-${clean}`;
  }

  function printedLabel() {
    const d = new Date();
    const datePart = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
    const timePart = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false });
    return `${datePart} · ${timePart}`;
  }

  function ellipsize(str, max) {
    const s = String(str ?? "").trim();
    return s.length <= max ? s : s.slice(0, Math.max(1, max - 1)) + "...";
  }

  function setFill(doc, rgb) { doc.setFillColor(rgb[0], rgb[1], rgb[2]); }
  function setDraw(doc, rgb) { doc.setDrawColor(rgb[0], rgb[1], rgb[2]); }
  function setText(doc, rgb) { doc.setTextColor(rgb[0], rgb[1], rgb[2]); }

  function createPdfContext(pal, docNo) {
    const lib = global.jspdf;
    if (!lib || !lib.jsPDF) return null;
    const doc = new lib.jsPDF({ unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const m = 13.5;
    const cw = pw - m * 2;
    const bottomLimit = ph - 16;

    const drawTopBar = () => {
      // Smooth 2-tone top accent bar (1.8 mm)
      setFill(doc, pal.primary);
      doc.rect(0, 0, pw * 0.62, 1.8, "F");
      setFill(doc, pal.secondary);
      doc.rect(pw * 0.62, 0, pw * 0.38, 1.8, "F");
    };

    const ctx = {
      doc, pal, docNo, printedAt: printedLabel(),
      pw, ph, m, cw, bottomLimit, y: 10,
      drawTopBar,
      nextPage(onNewHeader) {
        doc.addPage();
        drawTopBar();
        ctx.y = 11;
        if (onNewHeader) onNewHeader();
      },
      ensure(needed, onNewHeader) {
        if (ctx.y + needed > bottomLimit) ctx.nextPage(onNewHeader);
      },
      stampFooters() {
        const total = doc.getNumberOfPages();
        for (let p = 1; p <= total; p++) {
          doc.setPage(p);
          setDraw(doc, pal.border);
          doc.setLineWidth(0.25);
          doc.line(m, ph - 11.5, pw - m, ph - 11.5);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.5);
          setText(doc, pal.muted);
          doc.text(`Catalyst Finance  ·  ${docNo}`, m, ph - 6.5);
          doc.text(`Dicetak ${ctx.printedAt}`, pw / 2, ph - 6.5, { align: "center" });
          doc.setFont("helvetica", "bold");
          setText(doc, pal.ink);
          doc.text(`Halaman ${p} dari ${total}`, pw - m, ph - 6.5, { align: "right" });
        }
      },
    };
    drawTopBar();
    return ctx;
  }

  function drawBankingHeader(ctx, brandTag, title, subtitle, metaLines) {
    const { doc, pal, m, pw } = ctx;
    const top = ctx.y;

    // Logo badge "C"
    setFill(doc, pal.primary);
    doc.roundedRect(m, top, 7, 7, 1.8, 1.8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text("C", m + 3.5, top + 5.1, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    setText(doc, pal.primary);
    doc.text(brandTag, m + 9.5, top + 4.9);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(17.5);
    setText(doc, pal.ink);
    doc.text(title, m, top + 14.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    setText(doc, pal.muted);
    doc.text(subtitle, m, top + 20);

    // Metadata box kanan
    const boxW = 64;
    const boxH = Math.max(17, metaLines.length * 4.8 + 5);
    const boxX = pw - m - boxW;
    doc.setFillColor(248, 250, 252);
    setDraw(doc, pal.border);
    doc.setLineWidth(0.28);
    doc.roundedRect(boxX, top, boxW, boxH, 2.5, 2.5, "FD");

    let my = top + 5.5;
    metaLines.forEach(([k, v]) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      setText(doc, pal.muted);
      doc.text(String(k), boxX + 3.5, my);
      doc.setFont("helvetica", "bold");
      setText(doc, pal.ink);
      doc.text(ellipsize(v, 22), boxX + boxW - 3.5, my, { align: "right" });
      my += 4.8;
    });

    const bottom = Math.max(top + 23.5, top + boxH + 2.5);
    setDraw(doc, pal.border);
    doc.setLineWidth(0.35);
    doc.line(m, bottom, pw - m, bottom);
    ctx.y = bottom + 5;
  }

  function drawKpiStrip(ctx, cells) {
    const { doc, pal, m, cw } = ctx;
    const h = 20;
    const colW = cw / Math.max(1, cells.length);
    const top = ctx.y;

    doc.setFillColor(255, 255, 255);
    setDraw(doc, pal.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, top, cw, h, 2.8, 2.8, "FD");

    cells.forEach((cell, idx) => {
      const left = m + idx * colW;
      if (cell.tinted) {
        setFill(doc, pal.soft);
        doc.rect(left + 0.3, top + 0.3, colW - 0.6, h - 0.6, "F");
      }
      if (idx > 0) {
        setDraw(doc, pal.border);
        doc.setLineWidth(0.25);
        doc.line(left, top, left, top + h);
      }
      doc.setFont("helvetica", cell.tinted ? "bold" : "normal");
      doc.setFontSize(7.5);
      setText(doc, cell.tinted ? pal.softInk : pal.muted);
      doc.text(cell.label, left + 3.5, top + 5.6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(String(cell.value).length > 14 ? 9.5 : 10.8);
      setText(doc, cell.color || pal.ink);
      doc.text(String(cell.value), left + 3.5, top + 12.2);

      if (cell.sub) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        setText(doc, pal.muted);
        doc.text(ellipsize(cell.sub, 22), left + 3.5, top + 16.8);
      }
    });

    // Re-stroke clean rounded outline on top
    setDraw(doc, pal.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, top, cw, h, 2.8, 2.8, "S");
    ctx.y = top + h + 5;
  }

  function drawSummaryOnlyNotice(ctx, title, subtitle) {
    const { doc, pal, m, cw, pw } = ctx;
    ctx.ensure(20);
    const top = ctx.y + 1;
    doc.setFillColor(248, 250, 252);
    setDraw(doc, pal.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, top, cw, 17, 2.8, 2.8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    setText(doc, pal.ink);
    doc.text(title, pw / 2, top + 7.2, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setText(doc, pal.muted);
    doc.text(subtitle, pw / 2, top + 12.5, { align: "center" });
    ctx.y = top + 21;
  }

  // ---------------- 1. PERSONAL MONTHLY PDF ----------------

  function downloadPersonalPdf(data, opts) {
    const pal = resolvePalette(opts.paletteId, !!opts.inkSaver);
    const dNo = docNumber("FIN", data.ym);
    const ctx = createPdfContext(pal, dNo);
    if (!ctx) return false;
    const { doc, m, pw, cw } = ctx;

    const net = Number(data.income || 0) - Number(data.expense || 0);
    const savingsPct = data.income > 0 ? (net / data.income) * 100 : 0;
    const avgDaily = data.avgDaily || 0;

    drawBankingHeader(
      ctx,
      "CATALYST",
      "Laporan Keuangan Bulanan",
      `${data.monthLabel}  ·  Rekening & Arus Kas Terpadu`,
      [
        ["Periode", data.monthLabel],
        ["No. Dokumen", dNo],
        ["Total Transaksi", `${data.rows.length} catatan`],
      ]
    );

    drawKpiStrip(ctx, [
      { label: "Total Aset", value: fmtRp(data.balance), sub: `Surplus ${fmtSignedRp(net)}`, color: pal.ink },
      { label: "Total Pemasukan", value: fmtRp(data.income), sub: "Arus kas masuk", color: pal.green },
      { label: "Total Pengeluaran", value: fmtRp(data.expense), sub: avgDaily > 0 ? `Avg ${fmtRp(avgDaily)}/hr` : "Arus kas keluar", color: pal.red },
      { label: "Rasio Tabungan", value: `${savingsPct.toFixed(1)}%`, sub: savingsPct >= 20 ? "Sehat (>= 20%)" : "Di bawah 20%", color: pal.primary, tinted: true },
    ]);

    // 2-Column Analytics: Top 5 Categories + Wallet Balances
    const cats = (data.categoryExpense || []).slice(0, 5);
    const wallets = (data.accountBalances || []).slice(0, 4);
    const deltaMap = Object.fromEntries(data.accountDelta || []);
    if (cats.length || wallets.length) {
      const gap = 4.5;
      const boxW = (cw - gap) / 2;
      const boxH = 48;
      ctx.ensure(boxH + 5);
      const top = ctx.y;

      // Left: Categories
      doc.setFillColor(255, 255, 255);
      setDraw(doc, pal.border);
      doc.setLineWidth(0.28);
      doc.roundedRect(m, top, boxW, boxH, 2.8, 2.8, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      setText(doc, pal.muted);
      doc.text("KOMPOSISI PENGELUARAN", m + 4, top + 6);
      doc.setFont("helvetica", "normal");
      doc.text("Top 5 Kategori", m + boxW - 4, top + 6, { align: "right" });

      if (!cats.length) {
        doc.setFontSize(8.5);
        doc.text("Belum ada pengeluaran bulan ini.", m + 4, top + 24);
      } else {
        const totalExp = Math.max(1, Number(data.expense || 0));
        let cy = top + 13;
        cats.forEach(([name, amt], idx) => {
          const pct = Math.round((Number(amt || 0) / totalExp) * 100);
          const col = pal.donutColors[idx % pal.donutColors.length];
          setFill(doc, col);
          doc.circle(m + 5.5, cy - 1, 1.1, "F");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          setText(doc, pal.ink);
          doc.text(ellipsize(name, 22), m + 8.5, cy);
          doc.setFont("helvetica", "bold");
          doc.text(`${fmtRp(amt)} (${pct}%)`, m + boxW - 4, cy, { align: "right" });

          // Clean thin progress bar
          setFill(doc, pal.tableHeadBg);
          doc.roundedRect(m + 4, cy + 1.4, boxW - 8, 1.6, 0.8, 0.8, "F");
          const fw = Math.max(1.5, ((boxW - 8) * Math.min(100, pct)) / 100);
          setFill(doc, col);
          doc.roundedRect(m + 4, cy + 1.4, fw, 1.6, 0.8, 0.8, "F");
          cy += 6.9;
        });
      }

      // Right: Wallets
      const rx = m + boxW + gap;
      doc.setFillColor(255, 255, 255);
      setDraw(doc, pal.border);
      doc.roundedRect(rx, top, boxW, boxH, 2.8, 2.8, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      setText(doc, pal.muted);
      doc.text("RINGKASAN SALDO DOMPET", rx + 4, top + 6);
      doc.setFont("helvetica", "normal");
      doc.text(`${(data.accountBalances || []).length} Akun`, rx + boxW - 4, top + 6, { align: "right" });

      if (!wallets.length) {
        doc.setFontSize(8.5);
        doc.text("Belum ada saldo dompet.", rx + 4, top + 24);
      } else {
        let wy = top + 13.5;
        wallets.forEach(([name, bal], idx) => {
          const delta = Number(deltaMap[name] || 0);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          setText(doc, pal.ink);
          doc.text(ellipsize(name, 20), rx + 4, wy);
          doc.text(fmtRp(bal), rx + boxW - 4, wy, { align: "right" });

          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.2);
          setText(doc, delta >= 0 ? pal.green : pal.red);
          doc.text(`Mutasi bln ini: ${fmtSignedRp(delta)}`, rx + 4, wy + 3.6);
          if (idx < wallets.length - 1) {
            setDraw(doc, pal.border);
            doc.setLineWidth(0.2);
            doc.line(rx + 4, wy + 5.5, rx + boxW - 4, wy + 5.5);
          }
          wy += 8.6;
        });
      }

      ctx.y = top + boxH + 5.5;
    }

    if (opts.summaryOnly) {
      drawSummaryOnlyNotice(
        ctx,
        "Mode Ringkasan Eksekutif 1 Halaman",
        `Daftar rincian ${data.rows.length} transaksi disembunyikan agar laporan ringkas dalam 1 halaman A4.`
      );
    } else {
      const colTgl = m + 2;
      const colMerch = m + 26;
      const colKat = m + 96;
      const colDompet = m + 127;
      const colAmt = pw - m - 2;

      const drawHead = (cont) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        setText(doc, pal.muted);
        doc.text(cont ? "RINCIAN MUTASI TRANSAKSI (LANJUTAN)" : `RINCIAN MUTASI TRANSAKSI (${data.rows.length})`, m, ctx.y + 3);
        ctx.y += 5.5;

        setFill(doc, pal.tableHeadBg);
        doc.rect(m, ctx.y, cw, 7, "F");
        setDraw(doc, pal.border);
        doc.setLineWidth(0.28);
        doc.line(m, ctx.y, pw - m, ctx.y);
        doc.line(m, ctx.y + 7, pw - m, ctx.y + 7);

        const ty = ctx.y + 4.7;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        setText(doc, pal.muted);
        doc.text("Tanggal", colTgl, ty);
        doc.text("Merchant & Catatan", colMerch, ty);
        doc.text("Kategori", colKat, ty);
        doc.text("Dompet", colDompet, ty);
        doc.text("Nominal", colAmt, ty, { align: "right" });
        ctx.y += 7.5;
      };

      ctx.ensure(20);
      drawHead(false);

      if (!data.rows.length) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        setText(doc, pal.muted);
        doc.text("Belum ada transaksi tercatat pada periode ini.", m + 2, ctx.y + 6);
      } else {
        const rowH = 9.2;
        data.rows.forEach((t) => {
          ctx.ensure(rowH, () => drawHead(true));
          const top = ctx.y;
          const isInc = String(t.tipe || "").toLowerCase() === "pemasukan";
          const isExp = String(t.tipe || "").toLowerCase() === "pengeluaran";
          const sign = isInc ? "+ " : isExp ? "- " : "";

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          setText(doc, pal.ink);
          doc.text(String(t.tanggal || "").slice(5).replace("-", "/"), colTgl, top + 3.9);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7);
          setText(doc, pal.muted);
          doc.text(String(t.jam || "-").slice(0, 5), colTgl, top + 7.3);

          const primary = t.merchant || t.kategori || "-";
          const sub = t.deskripsi || t.tipe || "";
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          setText(doc, pal.ink);
          doc.text(ellipsize(primary, 32), colMerch, top + 3.9);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7);
          setText(doc, pal.muted);
          doc.text(ellipsize(sub, 36), colMerch, top + 7.3);

          // Soft category pill
          const catLabel = ellipsize(t.kategori || "Lainnya", 13);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.2);
          const pwPill = Math.min(28, doc.getTextWidth(catLabel) + 4.4);
          setFill(doc, pal.soft);
          doc.roundedRect(colKat, top + 1.8, pwPill, 5, 1.3, 1.3, "F");
          setText(doc, pal.softInk);
          doc.text(catLabel, colKat + 2.2, top + 5.1);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.8);
          setText(doc, pal.muted);
          doc.text(ellipsize(t.akun || "-", 14), colDompet, top + 5.1);

          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.2);
          setText(doc, isInc ? pal.green : isExp ? pal.red : pal.muted);
          doc.text(`${sign}${fmtRp(t.jumlah || 0)}`, colAmt, top + 5.1, { align: "right" });

          setDraw(doc, pal.border);
          doc.setLineWidth(0.18);
          doc.line(m, top + rowH, pw - m, top + rowH);
          ctx.y = top + rowH;
        });
      }
    }

    ctx.stampFooters();
    doc.save(`catalyst-laporan-${data.ym}.pdf`);
    return true;
  }

  // ---------------- 2. BUSINESS P&L PDF ----------------

  function downloadBusinessPdf(sum, bizTypeMetaFn, opts) {
    const pal = resolvePalette(opts.paletteId, !!opts.inkSaver);
    const dNo = docNumber("BIZ", sum.ym);
    const ctx = createPdfContext(pal, dNo);
    if (!ctx) return false;
    const { doc, m, pw, cw } = ctx;

    drawBankingHeader(
      ctx,
      "CATALYST · MODE BISNIS",
      "Laporan Laba Rugi & Arus Kas",
      `Periode ${sum.monthLabel}  ·  Margin Laba ${Number(sum.marginPct || 0).toFixed(1)}%`,
      [
        ["Periode", sum.monthLabel],
        ["No. Dokumen", dNo],
        ["Margin Laba", `${Number(sum.marginPct || 0).toFixed(1)}%`],
      ]
    );

    // I. Profit & Loss Card
    const pnlRows = [
      { lbl: "Pendapatan / Omzet Penjualan", val: fmtRp(sum.omzet), col: pal.green, bold: true },
      { lbl: "    (-) Harga Pokok Penjualan (HPP / Bahan Baku)", val: `(${fmtRp(sum.hpp)})`, col: pal.red },
      { lbl: "= Laba Kotor (Gross Profit)", val: fmtRp(sum.labaKotor), col: pal.ink, bold: true, gross: true },
      { lbl: "    (-) Biaya Operasional Usaha", val: `(${fmtRp(sum.biayaOperasional)})`, col: pal.red },
      { lbl: `= LABA BERSIH (MARGIN ${Number(sum.marginPct || 0).toFixed(1)}%)`, val: fmtRp(sum.labaBersih), col: sum.labaBersih >= 0 ? pal.green : pal.red, bold: true, net: true },
    ];
    const headH = 7.8;
    const rH = 7.8;
    const totalH = headH + pnlRows.length * rH + 1;
    ctx.ensure(totalH + 6);
    const pnlTop = ctx.y;

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(m, pnlTop, cw, totalH, 2.8, 2.8, "F");
    setFill(doc, pal.tableHeadBg);
    doc.rect(m, pnlTop, cw, headH, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    setText(doc, pal.muted);
    doc.text("I. LAPORAN LABA RUGI (PROFIT & LOSS)", m + 4, pnlTop + 5.2);

    let py = pnlTop + headH;
    pnlRows.forEach((row) => {
      if (row.gross) {
        doc.setFillColor(248, 250, 252);
        doc.rect(m, py, cw, rH, "F");
      } else if (row.net) {
        setFill(doc, pal.soft);
        doc.rect(m, py, cw, rH + 1, "F");
      }
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(row.net ? 8.8 : 8.3);
      setText(doc, row.net ? pal.softInk : pal.ink);
      doc.text(row.lbl, m + 4, py + 5.3);
      doc.setFont("helvetica", "bold");
      setText(doc, row.col);
      doc.text(row.val, pw - m - 4, py + 5.3, { align: "right" });
      if (!row.net) {
        setDraw(doc, pal.border);
        doc.setLineWidth(0.2);
        doc.line(m, py + rH, pw - m, py + rH);
      }
      py += rH;
    });
    setDraw(doc, pal.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, pnlTop, cw, totalH, 2.8, 2.8, "S");
    ctx.y = pnlTop + totalH + 5;

    drawKpiStrip(ctx, [
      { label: "(+) Modal Masuk", value: fmtRp(sum.modalMasuk), sub: "Setoran modal", color: pal.ink },
      { label: "(-) Tarik Prive", value: fmtRp(sum.tarikPrive), sub: "Penarikan owner", color: pal.muted },
      { label: "Arus Kas Bulan Ini", value: fmtSignedRp(sum.arusKasBulanIni), sub: "Net cashflow", color: sum.arusKasBulanIni >= 0 ? pal.green : pal.red },
      { label: "Saldo Kas Usaha", value: fmtRp(sum.totalSaldoKas), sub: `${(sum.cashBalances || []).length} akun kas`, color: pal.primary, tinted: true },
    ]);

    const items = (sum.monthItems || []).slice().sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
    if (opts.summaryOnly) {
      drawSummaryOnlyNotice(ctx, "Mode Ringkasan Laba Rugi 1 Halaman", `Daftar ${items.length} transaksi bisnis disembunyikan untuk presentasi ringkas.`);
    } else {
      const colTgl = m + 2;
      const colJenis = m + 24;
      const colKet = m + 50;
      const colKas = m + 124;
      const colAmt = pw - m - 2;

      const drawHead = (cont) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        setText(doc, pal.muted);
        doc.text(cont ? "II. JURNAL TRANSAKSI BISNIS (LANJUTAN)" : `II. JURNAL TRANSAKSI BISNIS (${items.length})`, m, ctx.y + 3);
        ctx.y += 5.5;
        setFill(doc, pal.tableHeadBg);
        doc.rect(m, ctx.y, cw, 7, "F");
        setDraw(doc, pal.border);
        doc.setLineWidth(0.28);
        doc.line(m, ctx.y, pw - m, ctx.y);
        doc.line(m, ctx.y + 7, pw - m, ctx.y + 7);
        const ty = ctx.y + 4.7;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        setText(doc, pal.muted);
        doc.text("Tanggal", colTgl, ty);
        doc.text("Jenis", colJenis, ty);
        doc.text("Keterangan & Pihak", colKet, ty);
        doc.text("Akun Kas", colKas, ty);
        doc.text("Jumlah", colAmt, ty, { align: "right" });
        ctx.y += 7.5;
      };

      ctx.ensure(20);
      drawHead(false);
      if (!items.length) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        setText(doc, pal.muted);
        doc.text("Belum ada transaksi bisnis pada bulan ini.", m + 2, ctx.y + 6);
      } else {
        const rowH = 8.2;
        items.forEach((t) => {
          ctx.ensure(rowH, () => drawHead(true));
          const top = ctx.y;
          const meta = bizTypeMetaFn(t.jenis);
          const sign = meta.sign > 0 ? "+ " : "- ";
          const note = [t.kategori, t.deskripsi || t.pihak].filter(Boolean).join(" · ") || "-";
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.8);
          setText(doc, pal.ink);
          doc.text(String(t.tanggal || "").slice(5).replace("-", "/"), colTgl, top + 5);
          doc.text(ellipsize(meta.shortLabel, 12), colJenis, top + 5);
          doc.setFont("helvetica", "normal");
          setText(doc, pal.muted);
          doc.text(ellipsize(note, 36), colKet, top + 5);
          doc.text(ellipsize(t.akunKas || "-", 14), colKas, top + 5);
          doc.setFont("helvetica", "bold");
          setText(doc, meta.sign > 0 ? pal.green : pal.red);
          doc.text(`${sign}${fmtRp(t.jumlah || 0)}`, colAmt, top + 5, { align: "right" });
          setDraw(doc, pal.border);
          doc.setLineWidth(0.18);
          doc.line(m, top + rowH, pw - m, top + rowH);
          ctx.y = top + rowH;
        });
      }
    }

    ctx.stampFooters();
    doc.save(`catalyst-bisnis-${sum.ym}.pdf`);
    return true;
  }

  // ---------------- 3. RECEPTION ENVELOPES / GIFTS PDF ----------------

  function downloadReceptionPdf(payload, opts) {
    const pal = resolvePalette(opts.paletteId, !!opts.inkSaver);
    const isGift = !!payload.isGift;
    const dNo = docNumber(isGift ? "KDO" : "RSP", "");
    const ctx = createPdfContext(pal, dNo);
    if (!ctx) return false;
    const { doc, m, pw, cw } = ctx;

    const rows = payload.rows || [];
    const total = rows.reduce((a, x) => a + Number(x.amount || 0), 0);
    const replied = rows.filter((x) => (isGift ? x.isReply : x.replied)).length;
    const avg = rows.length ? total / rows.length : 0;
    const pct = rows.length ? (replied * 100) / rows.length : 0;

    drawBankingHeader(
      ctx,
      "CATALYST · BUKU TAMU",
      isGift ? "Rekap Kasih Kado & Kondangan" : "Rekap Amplop Masuk Resepsi",
      isGift ? "Catatan pemberian amplop & kado keluar" : "Buku tamu & status balas kondangan siap cetak",
      [
        ["Dokumen", dNo],
        ["Jumlah Data", `${rows.length} catatan`],
        ["Total", fmtRp(total)],
      ]
    );

    drawKpiStrip(ctx, [
      { label: isGift ? "Total Acara" : "Jumlah Pemberi", value: `${rows.length} ${isGift ? "Acara" : "Tamu"}`, sub: "Tercatat", color: pal.ink },
      { label: isGift ? "Balas Amplop" : "Progress Balas", value: `${replied} Sudah`, sub: `${pct.toFixed(1)}%`, color: pal.green },
      { label: "Rata-rata Nominal", value: fmtRp(avg), sub: "Per catatan", color: pal.ink },
      { label: isGift ? "Total Diberikan" : "Total Terkumpul", value: fmtRp(total), sub: "Grand total", color: pal.primary, tinted: true },
    ]);

    if (opts.summaryOnly) {
      drawSummaryOnlyNotice(ctx, "Mode Ringkasan 1 Halaman", `Daftar ${rows.length} nama tamu disembunyikan sesuai pilihan cetak ringkas.`);
    } else {
      const colNo = m + 2;
      const colNama = m + 11;
      const colAlamat = m + 68;
      const colStatus = m + 125;
      const colAmt = pw - m - 2;

      const drawHead = (cont) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        setText(doc, pal.muted);
        doc.text(cont ? "DAFTAR TAMU (LANJUTAN)" : `DAFTAR TAMU (${rows.length})`, m, ctx.y + 3);
        ctx.y += 5.5;
        setFill(doc, pal.tableHeadBg);
        doc.rect(m, ctx.y, cw, 7, "F");
        setDraw(doc, pal.border);
        doc.setLineWidth(0.28);
        doc.line(m, ctx.y, pw - m, ctx.y);
        doc.line(m, ctx.y + 7, pw - m, ctx.y + 7);
        const ty = ctx.y + 4.7;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        setText(doc, pal.muted);
        doc.text("No", colNo, ty);
        doc.text("Nama", colNama, ty);
        doc.text("Alamat / Keterangan", colAlamat, ty);
        doc.text("Status", colStatus, ty);
        doc.text(isGift ? "Nominal / Kado" : "Nominal", colAmt, ty, { align: "right" });
        ctx.y += 7.5;
      };

      ctx.ensure(20);
      drawHead(false);

      const rowH = 7.8;
      rows.forEach((r, idx) => {
        ctx.ensure(rowH, () => drawHead(true));
        const top = ctx.y;
        const done = isGift ? !!r.isReply : !!r.replied;
        const name = isGift ? r.recipientName : r.personName;
        const sub = isGift ? [r.address, r.eventName].filter(Boolean).join(" · ") || "-" : (r.address || "-");
        const valTxt = isGift && Number(r.amount || 0) <= 0 ? (r.giftDetail || "Kado") : fmtRp(r.amount || 0);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        setText(doc, pal.muted);
        doc.text(String(idx + 1), colNo, top + 5);
        doc.setFont("helvetica", "bold");
        setText(doc, pal.ink);
        doc.text(ellipsize(name || "-", 26), colNama, top + 5);
        doc.setFont("helvetica", "normal");
        setText(doc, pal.muted);
        doc.text(ellipsize(sub, 28), colAlamat, top + 5);

        const stTxt = done ? (isGift ? "[v] Balas" : "[v] Sudah") : (isGift ? "[ ] Baru" : "[ ] Belum");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.2);
        const bw = doc.getTextWidth(stTxt) + 4;
        setFill(doc, done && !opts.inkSaver ? [236, 253, 245] : pal.tableHeadBg);
        doc.roundedRect(colStatus, top + 1.4, bw, 4.8, 1.2, 1.2, "F");
        setText(doc, done ? pal.green : pal.muted);
        doc.text(stTxt, colStatus + 2, top + 4.6);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        setText(doc, pal.ink);
        doc.text(ellipsize(valTxt, 22), colAmt, top + 5, { align: "right" });

        setDraw(doc, pal.border);
        doc.setLineWidth(0.18);
        doc.line(m, top + rowH, pw - m, top + rowH);
        ctx.y = top + rowH;
      });

      // Grand Total
      ctx.ensure(10);
      setFill(doc, pal.tableHeadBg);
      doc.rect(m, ctx.y, cw, 8.5, "F");
      setDraw(doc, pal.ink);
      doc.setLineWidth(0.35);
      doc.line(m, ctx.y, pw - m, ctx.y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      setText(doc, pal.ink);
      doc.text(`GRAND TOTAL (${rows.length} catatan)`, colStatus - 4, ctx.y + 5.6, { align: "right" });
      setText(doc, pal.primary);
      doc.setFontSize(9);
      doc.text(fmtRp(total), colAmt, ctx.y + 5.6, { align: "right" });
    }

    ctx.stampFooters();
    doc.save(isGift ? "catalyst-kasih-kado.pdf" : "catalyst-amplop-resepsi.pdf");
    return true;
  }

  // ---------------- MULTI-SHEET EXCEL (.xlsx) ----------------

  function downloadMultiSheetXlsx(filename, sheets) {
    const XLSX = global.XLSX;
    if (!XLSX || !XLSX.utils) return false;
    const wb = XLSX.utils.book_new();
    sheets.forEach((s) => {
      const ws = XLSX.utils.aoa_to_sheet(s.rows || []);
      // Hitung lebar kolom otomatis agar rapi saat dibuka di Excel/Sheets
      const widths = [];
      (s.rows || []).forEach((row) => {
        row.forEach((cell, cIdx) => {
          const len = String(cell ?? "").length + 3;
          if (!widths[cIdx] || len > widths[cIdx]) widths[cIdx] = Math.min(44, Math.max(10, len));
        });
      });
      if (widths.length) ws["!cols"] = widths.map((wch) => ({ wch }));
      const safeName = String(s.name || "Sheet").replace(/[\[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Sheet";
      XLSX.utils.book_append_sheet(wb, ws, safeName);
    });
    XLSX.writeFile(wb, filename);
    return true;
  }

  global.CatalystExport = {
    resolvePalette,
    downloadPersonalPdf,
    downloadBusinessPdf,
    downloadReceptionPdf,
    downloadMultiSheetXlsx,
  };
})(window);
