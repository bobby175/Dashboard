// Vercel Serverless proxy untuk harga pasar & grafik Non-Crypto (Saham IDX, IHSG, Saham AS, ETF)
// Sumber: Yahoo Finance v8 public chart API (100% gratis, tanpa API key) dengan cache edge 60 detik.

const SAFE_TICKER_RE = /^[A-Za-z0-9.^=-]{1,20}$/;
const YAHOO_HEADERS = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
};

async function fetchYahooChart(symbol, range = "5d", interval = "1d") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}`;
  const resp = await fetch(url, { headers: YAHOO_HEADERS });
  if (!resp.ok) return null;
  const data = await resp.json();
  return data && data.chart && Array.isArray(data.chart.result) ? data.chart.result[0] : null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  try {
    const chartSymbol = String(req.query.chart || "").trim();
    if (chartSymbol) {
      if (!SAFE_TICKER_RE.test(chartSymbol)) {
        res.status(400).json({ ok: false, error: "Invalid ticker symbol" });
        return;
      }
      const days = Number(req.query.days) || 7;
      let range = "5d";
      let interval = "60m";
      if (days <= 1) { range = "1d"; interval = "15m"; }
      else if (days <= 7) { range = "5d"; interval = "60m"; }
      else if (days <= 30) { range = "1mo"; interval = "1d"; }
      else if (days <= 90) { range = "3mo"; interval = "1d"; }
      else { range = "1y"; interval = "1wk"; }

      const result = await fetchYahooChart(chartSymbol, range, interval);
      if (!result) {
        res.status(200).json({ ok: false, points: [] });
        return;
      }
      const currency = String((result.meta && result.meta.currency) || "IDR").toUpperCase();
      const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
      const closes = (result.indicators && result.indicators.quote && result.indicators.quote[0] && result.indicators.quote[0].close) || [];
      const n = Math.min(timestamps.length, closes.length);
      const rawPoints = [];
      for (let i = 0; i < n; i++) {
        const c = Number(closes[i]);
        if (Number.isFinite(c) && c > 0) {
          rawPoints.push({ ts: Number(timestamps[i]) * 1000, price: c });
        }
      }
      const points = rawPoints.length <= 96
        ? rawPoints
        : Array.from({ length: 96 }, (_, idx) => rawPoints[Math.round((idx * (rawPoints.length - 1)) / 95)]);
      res.status(200).json({ ok: true, currency, points });
      return;
    }

    const rawSymbols = String(req.query.symbols || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => SAFE_TICKER_RE.test(s))
      .slice(0, 20);

    if (!rawSymbols.length) {
      res.status(400).json({ ok: false, error: "Missing symbols parameter" });
      return;
    }

    // Ambil juga kurs USD/IDR dari Yahoo Finance (IDR=X) untuk konversi saham AS
    const withFx = rawSymbols.includes("IDR=X") ? rawSymbols : [...rawSymbols, "IDR=X"];
    const entries = await Promise.all(
      withFx.map(async (sym) => {
        try {
          const result = await fetchYahooChart(sym, "5d", "1d");
          if (!result || !result.meta) return [sym, null];
          const m = result.meta;
          const price = Number(m.regularMarketPrice) || 0;
          if (!(price > 0)) return [sym, null];
          const prev = Number(m.previousClose || m.chartPreviousClose || price) || price;
          const high = Number(m.regularMarketDayHigh) || price;
          const low = Number(m.regularMarketDayLow) || price;
          const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0;
          return [sym, {
            price,
            prevClose: prev,
            changePct,
            high,
            low,
            currency: String(m.currency || "IDR").toUpperCase(),
          }];
        } catch (e) {
          return [sym, null];
        }
      })
    );

    const quotes = {};
    let usdToIdr = 16000;
    for (const [sym, q] of entries) {
      if (!q) continue;
      if (sym === "IDR=X") {
        if (q.price > 10000 && q.price < 30000) usdToIdr = q.price;
      } else {
        quotes[sym] = q;
      }
    }

    res.status(200).json({ ok: true, usdToIdr, quotes });
  } catch (err) {
    res.status(500).json({ ok: false, error: err && err.message ? err.message : "Market proxy error" });
  }
};
