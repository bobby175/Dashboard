/* Catalyst Web v3.4.0 — Katalog Akun & Kripto (sama persis dengan aplikasi Android). */
"use strict";

(function () {
  const ACCOUNT_GROUP_META = {
    EWALLET: { title: "E-Wallet", tabLabel: "E-Wallet" },
    DIGITAL_BANK: { title: "Bank Digital", tabLabel: "Bank Digital" },
    BANK: { title: "Bank Konvensional", tabLabel: "Bank" },
    OTHER: { title: "Tunai & Lainnya", tabLabel: "Tunai" },
  };

  const ACCOUNT_CATALOG = [
    // ================= E-WALLET (15) =================
    { name: "DANA", group: "EWALLET", catLabel: "E-Wallet", logoKey: "dana", logoText: "DANA", tint: "#118EEA", bg: "#DBEAFE", emoji: "📱", aliases: ["id.dana", "dana id", "dompet dana"] },
    { name: "GoPay", group: "EWALLET", catLabel: "E-Wallet", logoKey: "gopay", logoText: "GP", tint: "#0099C6", bg: "#CFFAFE", emoji: "📱", aliases: ["go-pay", "gojek", "com.gojek.app", "gopay tabungan"] },
    { name: "OVO", group: "EWALLET", catLabel: "E-Wallet", logoKey: "ovo", logoText: "OVO", tint: "#4C3494", bg: "#EDE9FE", emoji: "📱", aliases: ["ovo cash", "ovo.id", "ovocash"] },
    { name: "ShopeePay", group: "EWALLET", catLabel: "E-Wallet", logoKey: "shopeepay", logoText: "SP", tint: "#EE4D2D", bg: "#FFEDD5", emoji: "📱", aliases: ["shopee pay", "com.shopee", "airpay", "spay"] },
    { name: "LinkAja", group: "EWALLET", catLabel: "E-Wallet", logoKey: "linkaja", logoText: "Link", tint: "#E11D48", bg: "#FFE4E6", emoji: "📱", aliases: ["link aja", "linkaja!", "finarya"] },
    { name: "i.Saku", group: "EWALLET", catLabel: "E-Wallet", logoKey: "isaku", logoText: "iS", tint: "#0284C7", bg: "#E0F2FE", emoji: "📱", aliases: ["isaku", "i saku", "indomaret"] },
    { name: "Sakuku", group: "EWALLET", catLabel: "E-Wallet", logoKey: "sakuku", logoText: "SKK", tint: "#0284C7", bg: "#E0F2FE", emoji: "📱", aliases: ["sakuku bca"] },
    { name: "AstraPay", group: "EWALLET", catLabel: "E-Wallet", logoKey: "astrapay", logoText: "AP", tint: "#1E3A8A", bg: "#DBEAFE", emoji: "📱", aliases: ["astra pay"] },
    { name: "MotionPay", group: "EWALLET", catLabel: "E-Wallet", logoKey: "motionpay", logoText: "MP", tint: "#BE123C", bg: "#FFE4E6", emoji: "📱", aliases: ["motion pay", "mnc pay"] },
    { name: "DOKU", group: "EWALLET", catLabel: "E-Wallet", logoKey: "doku", logoText: "DK", tint: "#DC2626", bg: "#FEE2E2", emoji: "📱", aliases: ["doku wallet"] },
    { name: "PayPal", group: "EWALLET", catLabel: "E-Wallet", logoKey: "paypal", logoText: "PP", tint: "#003087", bg: "#DBEAFE", emoji: "🌐", aliases: ["pay pal"] },
    { name: "e-Money Mandiri", group: "EWALLET", catLabel: "E-Wallet", logoKey: "emoney", logoText: "eM", tint: "#003D79", bg: "#E0F2FE", emoji: "💳", aliases: ["emoney", "e money", "mandiri e-money"] },
    { name: "Flazz BCA", group: "EWALLET", catLabel: "E-Wallet", logoKey: "flazz", logoText: "Flz", tint: "#0057A8", bg: "#DBEAFE", emoji: "💳", aliases: ["flazz"] },
    { name: "Brizzi", group: "EWALLET", catLabel: "E-Wallet", logoKey: "brizzi", logoText: "BRZ", tint: "#00529B", bg: "#DBEAFE", emoji: "💳", aliases: ["brizzi bri"] },
    { name: "TapCash BNI", group: "EWALLET", catLabel: "E-Wallet", logoKey: "tapcash", logoText: "Tap", tint: "#005E6A", bg: "#CCFBF1", emoji: "💳", aliases: ["tapcash", "tap cash"] },

    // ================= BANK DIGITAL (15) =================
    { name: "Krom Bank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "krom", logoText: "K", tint: "#5B21B6", bg: "#EDE9FE", emoji: "🏦", aliases: ["krom", "krom bank indonesia", "bank krom"] },
    { name: "Bank Jago", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "jago", logoText: "Jago", tint: "#D97706", bg: "#FEF3C7", emoji: "🏦", aliases: ["jago", "bank jago syariah", "jago syariah", "artos"] },
    { name: "SeaBank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "seabank", logoText: "Sea", tint: "#EA580C", bg: "#FFEDD5", emoji: "🏦", aliases: ["sea bank", "seabank indonesia", "bank kesejahteraan ekonomi"] },
    { name: "Blu by BCA", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "blu", logoText: "blu", tint: "#0284C7", bg: "#E0F2FE", emoji: "🏦", aliases: ["blu", "bca digital", "blubca", "blu by bca digital"] },
    { name: "Jenius", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "jenius", logoText: "J", tint: "#0284C7", bg: "#E0F2FE", emoji: "🏦", aliases: ["jenius btpn", "btpn jenius", "smbc jenius"] },
    { name: "Bank Neo (BNC)", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "neobank", logoText: "neo", tint: "#CA8A04", bg: "#FEF9C3", emoji: "🏦", aliases: ["neobank", "neo bank", "bnc", "bank neo commerce", "neo+"] },
    { name: "Allo Bank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "allo", logoText: "allo", tint: "#7C3AED", bg: "#F3E8FF", emoji: "🏦", aliases: ["allobank", "allo", "allo bank indonesia"] },
    { name: "Superbank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "superbank", logoText: "SB", tint: "#4D7C0F", bg: "#ECFCCB", emoji: "🏦", aliases: ["super bank", "superbank indonesia"] },
    { name: "Bank Saqu", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "saqu", logoText: "Saqu", tint: "#EA580C", bg: "#FFEDD5", emoji: "🏦", aliases: ["saqu", "bank jasa jakarta", "bjj"] },
    { name: "LINE Bank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "linebank", logoText: "LINE", tint: "#16A34A", bg: "#DCFCE7", emoji: "🏦", aliases: ["line bank hana", "hana line"] },
    { name: "Bank Raya", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "raya", logoText: "Raya", tint: "#1D4ED8", bg: "#DBEAFE", emoji: "🏦", aliases: ["raya", "bri agro"] },
    { name: "Aladin Bank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "aladin", logoText: "AL", tint: "#0F766E", bg: "#CCFBF1", emoji: "🏦", aliases: ["aladin", "bank aladin syariah"] },
    { name: "Hibank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "hibank", logoText: "hi!", tint: "#0E7490", bg: "#CFFAFE", emoji: "🏦", aliases: ["hi bank", "hibank indonesia"] },
    { name: "Amar Bank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "amar", logoText: "Amar", tint: "#1D4ED8", bg: "#DBEAFE", emoji: "🏦", aliases: ["tunaiku", "bank amar"] },
    { name: "MotionBank", group: "DIGITAL_BANK", catLabel: "Bank Digital", logoKey: "motionbank", logoText: "MB", tint: "#BE123C", bg: "#FFE4E6", emoji: "🏦", aliases: ["motion bank", "mnc bank"] },

    // ================= BANK KONVENSIONAL (24) =================
    { name: "BCA", group: "BANK", catLabel: "Bank", logoKey: "bca", logoText: "BCA", tint: "#0060AF", bg: "#DBEAFE", emoji: "🏦", aliases: ["mybca", "klikbca", "bank central asia"] },
    { name: "Mandiri", group: "BANK", catLabel: "Bank", logoKey: "mandiri", logoText: "mdr", tint: "#003D79", bg: "#E0F2FE", emoji: "🏦", aliases: ["bank mandiri", "livin", "livin by mandiri", "kopra"] },
    { name: "BRI", group: "BANK", catLabel: "Bank", logoKey: "bri", logoText: "BRI", tint: "#00529B", bg: "#DBEAFE", emoji: "🏦", aliases: ["bank bri", "brimo", "id.co.bri", "britama", "simpedes"] },
    { name: "BNI", group: "BANK", catLabel: "Bank", logoKey: "bni", logoText: "BNI", tint: "#005E6A", bg: "#CCFBF1", emoji: "🏦", aliases: ["bank bni", "wondr", "com.bni", "id.bni"] },
    { name: "BSI", group: "BANK", catLabel: "Bank", logoKey: "bsi", logoText: "BSI", tint: "#00A39D", bg: "#CCFBF1", emoji: "🏦", aliases: ["bank syariah indonesia", "byond", "bsi mobile"] },
    { name: "CIMB Niaga", group: "BANK", catLabel: "Bank", logoKey: "cimb", logoText: "CIMB", tint: "#991B1B", bg: "#FEE2E2", emoji: "🏦", aliases: ["cimb", "octo", "octo mobile", "niaga"] },
    { name: "Danamon", group: "BANK", catLabel: "Bank", logoKey: "danamon", logoText: "DNM", tint: "#EA580C", bg: "#FFEDD5", emoji: "🏦", aliases: ["bank danamon", "d-bank", "dbank"] },
    { name: "Permata", group: "BANK", catLabel: "Bank", logoKey: "permata", logoText: "P", tint: "#15803D", bg: "#DCFCE7", emoji: "🏦", aliases: ["permata bank", "bank permata", "permatame", "permata mobile"] },
    { name: "BTN", group: "BANK", catLabel: "Bank", logoKey: "btn", logoText: "BTN", tint: "#1D4ED8", bg: "#DBEAFE", emoji: "🏦", aliases: ["bank btn", "balé by btn", "bale btn"] },
    { name: "OCBC", group: "BANK", catLabel: "Bank", logoKey: "ocbc", logoText: "OCBC", tint: "#DC2626", bg: "#FEE2E2", emoji: "🏦", aliases: ["ocbc nisp", "nyala", "one mobile"] },
    { name: "Maybank", group: "BANK", catLabel: "Bank", logoKey: "maybank", logoText: "MBB", tint: "#CA8A04", bg: "#FEF9C3", emoji: "🏦", aliases: ["m2u", "maybank2u"] },
    { name: "Panin Bank", group: "BANK", catLabel: "Bank", logoKey: "panin", logoText: "PNB", tint: "#0369A1", bg: "#E0F2FE", emoji: "🏦", aliases: ["panin"] },
    { name: "Bank Mega", group: "BANK", catLabel: "Bank", logoKey: "mega", logoText: "Mega", tint: "#B45309", bg: "#FEF3C7", emoji: "🏦", aliases: ["m-smile", "mega syariah"] },
    { name: "KB Bank", group: "BANK", catLabel: "Bank", logoKey: "kbbank", logoText: "KB", tint: "#CA8A04", bg: "#FEF3C7", emoji: "🏦", aliases: ["kb bukopin", "bukopin", "wokee"] },
    { name: "Bank Sinarmas", group: "BANK", catLabel: "Bank", logoKey: "sinarmas", logoText: "SM", tint: "#B91C1C", bg: "#FEE2E2", emoji: "🏦", aliases: ["sinarmas", "simobiplus"] },
    { name: "Bank Muamalat", group: "BANK", catLabel: "Bank", logoKey: "muamalat", logoText: "MDN", tint: "#6D28D9", bg: "#EDE9FE", emoji: "🏦", aliases: ["muamalat", "muamalat din"] },
    { name: "BJB", group: "BANK", catLabel: "Bank", logoKey: "bjb", logoText: "bjb", tint: "#0369A1", bg: "#E0F2FE", emoji: "🏦", aliases: ["bank bjb", "bjb digi"] },
    { name: "Bank DKI", group: "BANK", catLabel: "Bank", logoKey: "bankdki", logoText: "DKI", tint: "#DC2626", bg: "#FEE2E2", emoji: "🏦", aliases: ["jakone", "jakone mobile"] },
    { name: "Bank Jatim", group: "BANK", catLabel: "Bank", logoKey: "bankjatim", logoText: "JTM", tint: "#BE123C", bg: "#FFE4E6", emoji: "🏦", aliases: ["jconnect", "jatim"] },
    { name: "Bank Jateng", group: "BANK", catLabel: "Bank", logoKey: "bankjateng", logoText: "JTG", tint: "#1E40AF", bg: "#DBEAFE", emoji: "🏦", aliases: ["bima", "jateng"] },
    { name: "DBS / digibank", group: "BANK", catLabel: "Bank", logoKey: "dbs", logoText: "DBS", tint: "#DC2626", bg: "#FEE2E2", emoji: "🏦", aliases: ["dbs", "digibank"] },
    { name: "UOB", group: "BANK", catLabel: "Bank", logoKey: "uob", logoText: "UOB", tint: "#1E3A8A", bg: "#DBEAFE", emoji: "🏦", aliases: ["uob tmrw", "tmrw", "tmrw / uob"] },
    { name: "HSBC", group: "BANK", catLabel: "Bank", logoKey: "hsbc", logoText: "HSBC", tint: "#DC2626", bg: "#FEE2E2", emoji: "🏦", aliases: ["hsbc indonesia"] },
    { name: "BCA Syariah", group: "BANK", catLabel: "Bank", logoKey: "bcasyariah", logoText: "BCAs", tint: "#007A6E", bg: "#CCFBF1", emoji: "🏦", aliases: ["bsya", "bca syariah mobile"] },

    // ================= TUNAI & LAINNYA (5) =================
    { name: "Tunai", group: "OTHER", catLabel: "Tunai", logoKey: "tunai", logoText: "Tunai", tint: "#15803D", bg: "#DCFCE7", emoji: "💵", aliases: ["cash", "uang tunai", "dompet tunai"] },
    { name: "Kartu Kredit", group: "OTHER", catLabel: "Kartu", logoKey: "kartu_kredit", logoText: "CC", tint: "#BE123C", bg: "#FFE4E6", emoji: "💳", aliases: ["credit card", "cc", "visa", "mastercard"] },
    { name: "PayLater", group: "OTHER", catLabel: "PayLater", logoKey: "paylater", logoText: "PL", tint: "#7C3AED", bg: "#EDE9FE", emoji: "🛍️", aliases: ["spaylater", "gopaylater", "kredivo", "akulaku"] },
    { name: "Tabungan", group: "OTHER", catLabel: "Tabungan", logoKey: "tabungan", logoText: "Tab", tint: "#0F766E", bg: "#CCFBF1", emoji: "💰", aliases: ["celengan", "deposito", "rdn"] },
    { name: "Lainnya", group: "OTHER", catLabel: "Lainnya", logoKey: "lainnya", logoText: "Lain", tint: "#475569", bg: "#E2E8F0", emoji: "👛", aliases: [] },
  ];

  const POPULAR_CRYPTO_CATALOG = [
    { coinId: "bitcoin", symbol: "BTC", name: "Bitcoin", indodaxPair: "btc_idr", accent: "#F7931A" },
    { coinId: "ethereum", symbol: "ETH", name: "Ethereum", indodaxPair: "eth_idr", accent: "#627EEA" },
    { coinId: "tether", symbol: "USDT", name: "Tether", indodaxPair: "usdt_idr", accent: "#26A17B" },
    { coinId: "usd-coin", symbol: "USDC", name: "USD Coin", indodaxPair: "usdc_idr", accent: "#2775CA" },
    { coinId: "binancecoin", symbol: "BNB", name: "BNB", indodaxPair: "bnb_idr", accent: "#F3BA2F" },
    { coinId: "ripple", symbol: "XRP", name: "XRP", indodaxPair: "xrp_idr", accent: "#2563EB" },
    { coinId: "solana", symbol: "SOL", name: "Solana", indodaxPair: "sol_idr", accent: "#9945FF" },
    { coinId: "tron", symbol: "TRX", name: "TRON", indodaxPair: "trx_idr", accent: "#EB0029" },
    { coinId: "hyperliquid", symbol: "HYPE", name: "Hyperliquid", indodaxPair: "hype_idr", accent: "#0EA5E9" },
    { coinId: "dogecoin", symbol: "DOGE", name: "Dogecoin", indodaxPair: "doge_idr", accent: "#C2A633" },
    { coinId: "cardano", symbol: "ADA", name: "Cardano", indodaxPair: "ada_idr", accent: "#0033AD" },
    { coinId: "chainlink", symbol: "LINK", name: "Chainlink", indodaxPair: "link_idr", accent: "#2A5ADA" },
    { coinId: "stellar", symbol: "XLM", name: "Stellar", indodaxPair: "xlm_idr", accent: "#0284C7" },
    { coinId: "near", symbol: "NEAR", name: "NEAR Protocol", indodaxPair: "near_idr", accent: "#059669" },
    { coinId: "bitcoin-cash", symbol: "BCH", name: "Bitcoin Cash", indodaxPair: "bch_idr", accent: "#0AC18E" },
    { coinId: "litecoin", symbol: "LTC", name: "Litecoin", indodaxPair: "ltc_idr", accent: "#345D9D" },
    { coinId: "avalanche-2", symbol: "AVAX", name: "Avalanche", indodaxPair: "avax_idr", accent: "#E84142" },
    { coinId: "sui", symbol: "SUI", name: "Sui", indodaxPair: "sui_idr", accent: "#4DA2FF" },
    { coinId: "the-open-network", symbol: "TON", name: "Toncoin", indodaxPair: "ton_idr", accent: "#0098EA" },
    { coinId: "hedera-hashgraph", symbol: "HBAR", name: "Hedera", indodaxPair: "hbar_idr", accent: "#4F46E5" },
    { coinId: "uniswap", symbol: "UNI", name: "Uniswap", indodaxPair: "uni_idr", accent: "#FF007A" },
    { coinId: "shiba-inu", symbol: "SHIB", name: "Shiba Inu", indodaxPair: "shib_idr", accent: "#E11D48" },
    { coinId: "bittensor", symbol: "TAO", name: "Bittensor", indodaxPair: "tao_idr", accent: "#334155" },
    { coinId: "pepe", symbol: "PEPE", name: "Pepe", indodaxPair: "pepe_idr", accent: "#16A34A" },
    { coinId: "aave", symbol: "AAVE", name: "Aave", indodaxPair: "aave_idr", accent: "#B6509E" },
    { coinId: "ondo-finance", symbol: "ONDO", name: "Ondo", indodaxPair: "ondo_idr", accent: "#1D4ED8" },
    { coinId: "polkadot", symbol: "DOT", name: "Polkadot", indodaxPair: "dot_idr", accent: "#E6007A" },
    { coinId: "internet-computer", symbol: "ICP", name: "Internet Computer", indodaxPair: "icp_idr", accent: "#29ABE2" },
    { coinId: "arbitrum", symbol: "ARB", name: "Arbitrum", indodaxPair: "arb_idr", accent: "#28A0F0" },
    { coinId: "polygon-ecosystem-token", symbol: "POL", name: "Polygon (POL)", indodaxPair: "pol_idr", accent: "#8247E5" },
    { coinId: "render-token", symbol: "RENDER", name: "Render", indodaxPair: "render_idr", accent: "#EC4899" },
    { coinId: "cosmos", symbol: "ATOM", name: "Cosmos", indodaxPair: "atom_idr", accent: "#6F7390" },
    { coinId: "aptos", symbol: "APT", name: "Aptos", indodaxPair: "apt_idr", accent: "#0D9488" },
    { coinId: "optimism", symbol: "OP", name: "Optimism", indodaxPair: "op_idr", accent: "#FF0420" },
  ];

  const NON_IMAGE_KEYS = new Set(["tunai", "kartu_kredit", "paylater", "tabungan", "lainnya", "custom"]);

  const DEFAULT_ORDER = ["Tunai", "DANA", "GoPay", "OVO", "ShopeePay", "BCA", "Mandiri", "BRI", "BNI", "Kartu Kredit", "Lainnya"];
  const STARTER_ACCOUNTS = ["Tunai"];

  function escapeAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function findAccount(name) {
    const raw = String(name || "").trim();
    if (!raw) return ACCOUNT_CATALOG[ACCOUNT_CATALOG.length - 1];
    const lower = raw.toLowerCase();
    if (lower.startsWith("tabungan ")) {
      return {
        name: raw,
        group: "OTHER",
        catLabel: "Tabungan",
        logoKey: "tabungan",
        logoText: "Tab",
        tint: "#C9367A",
        bg: "#FFE3F0",
        emoji: "💰",
        svg: "i-jar",
        aliases: [],
      };
    }
    const exact = ACCOUNT_CATALOG.find((a) => a.name.toLowerCase() === lower);
    if (exact) return exact;
    const aliasHit = ACCOUNT_CATALOG.find((a) =>
      (a.aliases || []).some((al) => al.toLowerCase() === lower)
    );
    if (aliasHit) return aliasHit;
    const partial = ACCOUNT_CATALOG.find((a) =>
      lower.includes(a.name.toLowerCase()) ||
      (a.aliases || []).some((al) => al.length >= 3 && lower.includes(al.toLowerCase()))
    );
    if (partial) return partial;
    const words = raw.split(/\s+/).filter(Boolean);
    const initials = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : raw.slice(0, 2).toUpperCase();
    return {
      name: raw,
      group: "OTHER",
      catLabel: "Dompet",
      logoKey: "custom",
      logoText: initials || "💳",
      tint: "#7E22CE",
      bg: "#F3E8FF",
      emoji: "💳",
      aliases: [],
    };
  }

  function matchWallet(text) {
    const clean = String(text || "").trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();
    // Urutkan agar nama/alias panjang diperiksa lebih dulu (mis. "BCA Syariah" sebelum "BCA")
    const candidates = [];
    ACCOUNT_CATALOG.forEach((a) => {
      if (a.name === "Lainnya" || a.name === "Tabungan") return;
      candidates.push({ term: a.name.toLowerCase(), canonical: a.name });
      (a.aliases || []).forEach((al) => {
        if (al.length >= 3) candidates.push({ term: al.toLowerCase(), canonical: a.name });
      });
    });
    candidates.sort((x, y) => y.term.length - x.term.length);
    for (const c of candidates) {
      const escaped = c.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = c.term.length <= 4
        ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "iu")
        : new RegExp(escaped, "iu");
      if (re.test(lower)) return c.canonical;
    }
    return null;
  }

  // Warna latar asli hasil sampling PNG account_logos agar background kartu dompet menyatu mulus dengan logo bank
  const LOGO_CARD_THEMES = {
    krom: { mode: "solid-dark", start: "#6339CB", end: "#4F28B3" },
    dana: { mode: "solid-dark", start: "#389FEC", end: "#258CE2" },
    jago: { mode: "solid-light", start: "#FEC553", end: "#FDAC01" },
    bca: { mode: "solid-dark", start: "#126DB3", end: "#1367AF" },
    flazz: { mode: "solid-dark", start: "#126DB3", end: "#1367AF" },
    bri: { mode: "solid-dark", start: "#0059C9", end: "#004BB0" },
    brizzi: { mode: "solid-dark", start: "#0059C9", end: "#004BB0" },
    gopay: { mode: "solid-dark", start: "#01AED6", end: "#0098BE" },
    ovo: { mode: "solid-dark", start: "#7343FB", end: "#5A29DC" },
    bni: { mode: "solid-light", start: "#DFEF59", end: "#D3E444" },
    tapcash: { mode: "solid-light", start: "#DFEF59", end: "#D3E444" },
    mandiri: { mode: "solid-light", start: "#FCC547", end: "#E5A520" },
    emoney: { mode: "solid-light", start: "#FCC547", end: "#E5A520" },
    cimb: { mode: "solid-dark", start: "#C30109", end: "#AE0103" },
    linkaja: { mode: "solid-dark", start: "#ED1B24", end: "#CC141C" },
    maybank: { mode: "solid-light", start: "#FFC500", end: "#EBB200" },
    bcasyariah: { mode: "solid-dark", start: "#00AAFF", end: "#008EE0" },
    saqu: { mode: "solid-dark", start: "#1641BD", end: "#1641BB" },
    uob: { mode: "solid-dark", start: "#3782D5", end: "#005DB5" },
    hibank: { mode: "solid-dark", start: "#C95A28", end: "#A8471C" },
    allo: { mode: "solid-dark", start: "#333333", end: "#1F1F1F" },
    muamalat: { mode: "solid-dark", start: "#A86DDD", end: "#823DBD" },
    sinarmas: { mode: "solid-dark", start: "#DF3126", end: "#A41810" },
    bankjatim: { mode: "solid-dark", start: "#003E2F", end: "#01684F" },
    sakuku: { mode: "solid-dark", start: "#869AAE", end: "#4D6D82" },
    neobank: { mode: "solid-light", start: "#FFD401", end: "#F0BE00" },
    panin: { mode: "solid-dark", start: "#FF0D16", end: "#CC0A12" },
    permata: { mode: "solid-dark", start: "#0065FF", end: "#0052CC" },
  };

  function cardTheme(name) {
    const s = findAccount(name);
    const key = String(s.logoKey || "").toLowerCase();
    if (LOGO_CARD_THEMES[key]) return LOGO_CARD_THEMES[key];
    const brandColor = s.tint || "#6366F1";
    return { mode: "soft", start: brandColor, end: brandColor };
  }

  function logoHtml(name, sizePx = 36, opts = {}) {
    const seamless = !!(opts && opts.seamless);
    const s = findAccount(name);
    const radius = Math.max(8, Math.round(sizePx * 0.28));
    if (s.svg === "i-jar") {
      const bg = seamless ? "transparent" : s.bg;
      return `<span class="acct-logo-wrap${seamless ? " is-seamless" : ""}" style="width:${sizePx}px;height:${sizePx}px;border-radius:${radius}px;background:${bg};color:${s.tint}" aria-hidden="true"><svg class="art" style="width:${Math.round(sizePx * 0.6)}px;height:${Math.round(sizePx * 0.6)}px"><use href="#i-jar"/></svg></span>`;
    }
    if (s.logoKey && !NON_IMAGE_KEYS.has(s.logoKey)) {
      const fs = Math.max(10, Math.round(sizePx * 0.3));
      const pad = seamless ? 0 : Math.max(3, Math.round(sizePx * 0.1));
      const fallback = escapeAttr(s.logoText || s.emoji || "🏦");
      const cls = seamless ? "acct-logo-wrap is-seamless" : "acct-logo-wrap is-brand";
      return `<span class="${cls}" style="width:${sizePx}px;height:${sizePx}px;border-radius:${radius}px;padding:${pad}px;color:${s.tint};font-size:${fs}px" aria-hidden="true"><img src="account_logos/${escapeAttr(s.logoKey)}.png" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${fallback}'))" /></span>`;
    }
    const emoSize = Math.max(14, Math.round(sizePx * (seamless ? 0.58 : 0.5)));
    const bg = seamless ? "transparent" : s.bg;
    return `<span class="acct-logo-wrap${seamless ? " is-seamless" : ""}" style="width:${sizePx}px;height:${sizePx}px;border-radius:${radius}px;background:${bg};color:${s.tint};font-size:${emoSize}px" aria-hidden="true">${escapeAttr(s.emoji || s.logoText || "💳")}</span>`;
  }

  const NON_CRYPTO_CATEGORIES = [
    { id: "all", prefix: "", label: "Semua", defaultUnit: "unit" },
    { id: "gold", prefix: "gold", label: "Emas & Perak", defaultUnit: "gr" },
    { id: "idx", prefix: "idx", label: "Saham IDX", defaultUnit: "lbr" },
    { id: "us", prefix: "us", label: "Saham AS", defaultUnit: "lbr" },
    { id: "mf", prefix: "mf", label: "Reksa Dana", defaultUnit: "unit" },
    { id: "bond", prefix: "bond", label: "Obligasi/SBN", defaultUnit: "unit" },
    { id: "custom", prefix: "nc", label: "Lainnya", defaultUnit: "unit" },
  ];

  const POPULAR_NON_CRYPTO_CATALOG = [
    // Emas & Logam Mulia (live via CoinGecko PAXG / KAG dibagi 31.1034768 gr)
    { coinId: "gold:xau_gram", symbol: "EMAS", name: "Emas Dunia (per gram)", category: "gold", unit: "gr", coingeckoMetalId: "pax-gold", metalSpread: 1.0, accent: "#D97706" },
    { coinId: "gold:antam", symbol: "ANTAM", name: "Emas Antam LM (estimasi/gr)", category: "gold", unit: "gr", coingeckoMetalId: "pax-gold", metalSpread: 1.035, accent: "#B45309" },
    { coinId: "gold:xag_gram", symbol: "PERAK", name: "Perak Dunia (per gram)", category: "gold", unit: "gr", coingeckoMetalId: "kinesis-silver", metalSpread: 1.0, accent: "#64748B" },
    // Saham IDX (live via /api/market -> Yahoo Finance v8)
    { coinId: "idx:ihsg", symbol: "IHSG", name: "Indeks Harga Saham Gabungan", category: "idx", unit: "poin", yahooTicker: "^JKSE", accent: "#0F766E" },
    { coinId: "idx:bbca", symbol: "BBCA", name: "Bank Central Asia", category: "idx", unit: "lbr", yahooTicker: "BBCA.JK", accent: "#0060AF" },
    { coinId: "idx:bbri", symbol: "BBRI", name: "Bank Rakyat Indonesia", category: "idx", unit: "lbr", yahooTicker: "BBRI.JK", accent: "#00529B" },
    { coinId: "idx:bmri", symbol: "BMRI", name: "Bank Mandiri", category: "idx", unit: "lbr", yahooTicker: "BMRI.JK", accent: "#003D79" },
    { coinId: "idx:bbni", symbol: "BBNI", name: "Bank Negara Indonesia", category: "idx", unit: "lbr", yahooTicker: "BBNI.JK", accent: "#005E6A" },
    { coinId: "idx:tlkm", symbol: "TLKM", name: "Telkom Indonesia", category: "idx", unit: "lbr", yahooTicker: "TLKM.JK", accent: "#DC2626" },
    { coinId: "idx:asii", symbol: "ASII", name: "Astra International", category: "idx", unit: "lbr", yahooTicker: "ASII.JK", accent: "#1D4ED8" },
    { coinId: "idx:antm", symbol: "ANTM", name: "Aneka Tambang", category: "idx", unit: "lbr", yahooTicker: "ANTM.JK", accent: "#B45309" },
    { coinId: "idx:icbp", symbol: "ICBP", name: "Indofood CBP", category: "idx", unit: "lbr", yahooTicker: "ICBP.JK", accent: "#2563EB" },
    { coinId: "idx:goto", symbol: "GOTO", name: "GoTo Gojek Tokopedia", category: "idx", unit: "lbr", yahooTicker: "GOTO.JK", accent: "#16A34A" },
    { coinId: "idx:bren", symbol: "BREN", name: "Barito Renewables", category: "idx", unit: "lbr", yahooTicker: "BREN.JK", accent: "#059669" },
    { coinId: "idx:unvr", symbol: "UNVR", name: "Unilever Indonesia", category: "idx", unit: "lbr", yahooTicker: "UNVR.JK", accent: "#0284C7" },
    { coinId: "idx:adro", symbol: "ADRO", name: "Alamtri Resources", category: "idx", unit: "lbr", yahooTicker: "ADRO.JK", accent: "#334155" },
    // Saham AS & ETF Global
    { coinId: "us:aapl", symbol: "AAPL", name: "Apple Inc.", category: "us", unit: "lbr", yahooTicker: "AAPL", accent: "#334155" },
    { coinId: "us:nvda", symbol: "NVDA", name: "NVIDIA Corp.", category: "us", unit: "lbr", yahooTicker: "NVDA", accent: "#16A34A" },
    { coinId: "us:msft", symbol: "MSFT", name: "Microsoft Corp.", category: "us", unit: "lbr", yahooTicker: "MSFT", accent: "#0284C7" },
    { coinId: "us:googl", symbol: "GOOGL", name: "Alphabet (Google)", category: "us", unit: "lbr", yahooTicker: "GOOGL", accent: "#2563EB" },
    { coinId: "us:tsla", symbol: "TSLA", name: "Tesla Inc.", category: "us", unit: "lbr", yahooTicker: "TSLA", accent: "#DC2626" },
    { coinId: "us:spy", symbol: "SPY", name: "S&P 500 ETF", category: "us", unit: "unit", yahooTicker: "SPY", accent: "#4F46E5" },
    { coinId: "us:qqq", symbol: "QQQ", name: "Nasdaq 100 ETF", category: "us", unit: "unit", yahooTicker: "QQQ", accent: "#7C3AED" },
    // Reksa Dana & Obligasi / SBN
    { coinId: "mf:rdpu", symbol: "RDPU", name: "Reksa Dana Pasar Uang", category: "mf", unit: "unit", accent: "#0D9488" },
    { coinId: "mf:rdpt", symbol: "RDPT", name: "Reksa Dana Pendapatan Tetap", category: "mf", unit: "unit", accent: "#0284C7" },
    { coinId: "mf:rds", symbol: "RDS", name: "Reksa Dana Saham", category: "mf", unit: "unit", accent: "#7C3AED" },
    { coinId: "mf:rdc", symbol: "RDC", name: "Reksa Dana Campuran", category: "mf", unit: "unit", accent: "#EA580C" },
    { coinId: "bond:sbn", symbol: "SBN", name: "SBN Ritel (ORI/SR/SBR/ST)", category: "bond", unit: "unit", accent: "#059669" },
    { coinId: "bond:fr", symbol: "FR", name: "Obligasi Negara FR", category: "bond", unit: "unit", accent: "#1E40AF" },
  ];

  function isNonCryptoId(coinId) {
    const id = String(coinId || "").trim().toLowerCase();
    return /^(gold|idx|us|mf|bond|nc):/.test(id);
  }

  function nonCryptoCategoryOf(coinId) {
    const id = String(coinId || "").trim().toLowerCase();
    if (id.startsWith("gold:")) return "gold";
    if (id.startsWith("idx:")) return "idx";
    if (id.startsWith("us:")) return "us";
    if (id.startsWith("mf:")) return "mf";
    if (id.startsWith("bond:")) return "bond";
    return "custom";
  }

  function findNonCryptoMeta(coinId, symbol = "") {
    const id = String(coinId || "").trim().toLowerCase();
    const sym = String(symbol || "").trim().toUpperCase();
    const hit = POPULAR_NON_CRYPTO_CATALOG.find((c) => c.coinId === id);
    if (hit) return hit;
    if (id.startsWith("idx:") && id.length > 4) {
      const tk = id.slice(4).toUpperCase();
      return { coinId: id, symbol: sym || tk, name: sym || tk, category: "idx", unit: "lbr", yahooTicker: tk.startsWith("^") ? tk : `${tk}.JK`, accent: "#0F766E" };
    }
    if (id.startsWith("us:") && id.length > 3) {
      const tk = id.slice(3).toUpperCase();
      return { coinId: id, symbol: sym || tk, name: sym || tk, category: "us", unit: "lbr", yahooTicker: tk, accent: "#2563EB" };
    }
    return POPULAR_NON_CRYPTO_CATALOG.find((c) => sym && c.symbol === sym) || null;
  }

  function unitOfAsset(coinId, fallbackSymbol = "") {
    if (!isNonCryptoId(coinId)) return fallbackSymbol || "koin";
    const m = findNonCryptoMeta(coinId, fallbackSymbol);
    if (m && m.unit) return m.unit;
    const cat = NON_CRYPTO_CATEGORIES.find((c) => c.id === nonCryptoCategoryOf(coinId));
    return (cat && cat.defaultUnit) || "unit";
  }

  function findCryptoMeta(coinId, symbol = "") {
    if (isNonCryptoId(coinId)) return findNonCryptoMeta(coinId, symbol);
    const id = String(coinId || "").trim().toLowerCase();
    const sym = String(symbol || "").trim().toUpperCase();
    return POPULAR_CRYPTO_CATALOG.find((c) => c.coinId === id)
      || POPULAR_CRYPTO_CATALOG.find((c) => sym && c.symbol === sym)
      || null;
  }

  window.CatalystCatalog = {
    ACCOUNT_GROUP_META,
    ACCOUNT_CATALOG,
    POPULAR_CRYPTO_CATALOG,
    NON_CRYPTO_CATEGORIES,
    POPULAR_NON_CRYPTO_CATALOG,
    DEFAULT_ORDER,
    STARTER_ACCOUNTS,
    findAccount,
    matchWallet,
    cardTheme,
    logoHtml,
    findCryptoMeta,
    isNonCryptoId,
    nonCryptoCategoryOf,
    findNonCryptoMeta,
    unitOfAsset,
  };
})();
