// github-pages/daily.mjs
import { readFile, writeFile, rename } from "node:fs/promises";
import { gzipSync } from "node:zlib";

// github-pages/crypto.mjs
var enc = new TextEncoder();
var toBytes = (s) => enc.encode(s);
var rawKey = (raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
var rand = (n) => crypto.getRandomValues(new Uint8Array(n));
function concat(...parts) {
  let body = new Uint8Array(parts.reduce((n, b) => n + b.byteLength, 0)), start = 0;
  for (const part of parts) {
    body.set(new Uint8Array(part), start);
    start += part.byteLength;
  }
  return body;
}
async function seal(key2, scope, plain) {
  const iv = rand(12);
  const data2 = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: toBytes("Bussola/v2/" + scope) }, key2, plain);
  return concat(iv, data2);
}
async function openBox(key2, scope, body) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: body.slice(0, 12), additionalData: toBytes("Bussola/v2/" + scope) }, key2, body.slice(12)));
}
async function unpack(body) {
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}

// web/catalog.js
var funds = [
  ["ISAC", 251850, "Mercato mondiale", "Globale", "IE00B6R52259"],
  ["CSSPX", 253743, "Stati Uniti", "Stati Uniti", "IE00B5BMR087"],
  ["SMEA", 251861, "Europa", "Europa", "IE00B4K48X80"],
  ["ICHN", 308751, "Cina", "Cina", "IE00BJ5JPG56"],
  ["EIMI", 264659, "Mercati emergenti", "Emergenti", "IE00BKM4GZ66"],
  ["IUIT", 280510, "Tecnologia", "Tecnologia", "IE00B3WJKG14"],
  ["SGLN", 258441, "Oro", "Oro", "IE00B4ND3602"],
  ["SWDA", 251882, "Paesi sviluppati", "Globale", "IE00B4L5Y983"],
  ["CSNDX", 253741, "Nasdaq 100", "Stati Uniti", "IE00B53SZB19"],
  ["SEMA", 251858, "Azioni emergenti", "Emergenti", "IE00B4L5YC18"],
  ["RBOT", 284219, "Robotica e automazione", "Tecnologia", "IE00BYZK4552"],
  ["SEME", 319084, "Semiconduttori", "Tecnologia", "IE000I8KRLL9"],
  ["H2OA", 320493, "Acqua", "Acqua", "IE000CFH1JX2"],
  ["INRA", 326325, "Energie rinnovabili", "Energia", "IE000U58J0M1"],
  ["LOCK", 297843, "Cybersecurity", "Tecnologia", "IE00BG0J4C88"]
].map(([id, fund, area, sector, isin]) => ({ id, fund, area, sector, isin, type: id === "SGLN" ? "ETC" : "ETF" }));
var stocks = [
  ["MSFT", "Microsoft", "Tecnologia", "US5949181045", "software e servizi cloud", "il rinnovo dei contratti cloud", "i costi dei centri dati"],
  ["AAPL", "Apple", "Tecnologia", "US0378331005", "dispositivi e servizi digitali", "la crescita dei servizi", "la dipendenza dalle vendite di iPhone"],
  ["GOOGL", "Alphabet A", "Comunicazione", "US02079K3059", "ricerca online, pubblicit\xE0 e cloud", "la domanda pubblicitaria", "la concorrenza nella ricerca online"],
  ["AMZN", "Amazon", "Consumi", "US0231351067", "commercio elettronico e infrastrutture cloud", "la crescita di AWS", "i costi della logistica"],
  ["NVDA", "NVIDIA", "Semiconduttori", "US67066G1040", "chip per il calcolo accelerato", "gli ordini di chip per i data center", "le restrizioni alle esportazioni"],
  ["JNJ", "Johnson & Johnson", "Salute", "US4781601046", "farmaci e dispositivi medici", "le approvazioni dei nuovi farmaci", "le scadenze dei brevetti"],
  ["PG", "Procter & Gamble", "Beni essenziali", "US7427181091", "prodotti per la casa e la persona", "la fedelt\xE0 ai marchi", "il rincaro delle materie prime"],
  ["KO", "Coca-Cola", "Beni essenziali", "US1912161007", "bevande e concentrati", "la rete di distribuzione", "il calo dei volumi venduti"],
  ["PEP", "PepsiCo", "Beni essenziali", "US7134481081", "bevande e alimenti confezionati", "la distribuzione internazionale", "il rincaro degli ingredienti"],
  ["META", "Meta Platforms", "Comunicazione", "US30303M1027", "piattaforme digitali e pubblicit\xE0", "la domanda degli inserzionisti", "gli investimenti elevati in infrastrutture"],
  ["V", "Visa", "Pagamenti", "US92826C8394", "reti di pagamento", "il passaggio ai pagamenti digitali", "i limiti alle commissioni"],
  ["AVGO", "Broadcom", "Semiconduttori", "US11135F1012", "chip per reti e software per imprese", "gli ordini di chip personalizzati", "la dipendenza da pochi clienti"],
  ["IBM", "IBM", "Tecnologia", "US4592001014", "software aziendale e consulenza", "i contratti pluriennali", "il rallentamento della spesa informatica"],
  ["ORCL", "Oracle", "Tecnologia", "US68389X1054", "banche dati e servizi cloud", "i ricavi da abbonamenti", "il debito per finanziare nuovi impianti"],
  ["COST", "Costco", "Beni essenziali", "US22160K1051", "distribuzione al dettaglio", "il rinnovo degli abbonamenti", "la pressione sui margini"],
  ["AMD", "AMD", "Semiconduttori", "US0079031078", "processori e acceleratori di calcolo", "la domanda di server", "i cicli di scorte dei chip"],
  ["XOM", "Exxon Mobil", "Energia", "US30231G1022", "produzione e raffinazione di petrolio e gas", "la redditivit\xE0 dei nuovi impianti", "le oscillazioni del prezzo del greggio"]
].map(([id, name, sector, isin, product, driver, threat]) => ({ id, name, sector, isin, product, driver, threat, type: "Azione", currency: "USD" }));
var catalog = [...funds, ...stocks];
var markets = funds.slice(0, 7).map((f) => f.id);
var byId = Object.fromEntries(catalog.map((f) => [f.id, f]));
var urls = {
  flussi: "https://data-api.ecb.europa.eu/service/data/IVF/M.U2.N.10+20+TE.L30..0....?format=csvdata&lastNObservations=1",
  tasso: "https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?lastNObservations=35&format=csvdata",
  prezzi: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?lang=en&geo=EA&coicop18=TOTAL&unit=RCH_A&lastTimePeriod=3",
  sec: "https://raw.githubusercontent.com/JANalytics/us-stock-universe/main/us_listed_companies.csv"
};
var sourceURL = (a) => a.fund ? "https://www.blackrock.com/varnish-api/uk-retail01-product-data/product-data/api/v1/get-fund-document?appType=PRODUCT_PAGE&appSubType=ISHARES&targetSite=ishares-it&locale=it_IT&portfolioId=" + a.fund + "&component=fundDownloadV2&userType=individual" : "https://getmarkethistory.com/api/v1/bars/stocks/us/" + a.id + "/1d";

// worker/providers.js
var iso = (d) => d.split("/").reverse().join("-");
var clean = (s) => s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
function it(s) {
  if (!s || !/\d/.test(s)) return null;
  let v = Number(s.replace(/[^0-9,-]/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : null;
}
function sheet(xml, n, limit) {
  const block = xml.split('ss:Name="' + n + '">')[1]?.split("</ss:Worksheet>")[0] || "";
  return block.split("<ss:Row>", limit ? limit + 1 : void 0).slice(1).map((row) => [...row.split("</ss:Row>")[0].matchAll(/<ss:Data[^>]*>(.*?)<\/ss:Data>/gs)].map((x) => clean(x[1])));
}
function normalize(bars, old2 = []) {
  const m = /* @__PURE__ */ new Map();
  for (const [d, c, v] of [...old2, ...bars]) {
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !Number.isFinite(c) || c <= 0 || !Number.isFinite(Date.parse(d)) || Date.parse(d) > Date.now()) continue;
    m.set(d, v == null ? [d, c] : [d, c, v]);
  }
  let out = Array.from(m.values()).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (out.length < 35) throw Error("Serie incompleta");
  let start = 0;
  for (let i = 1; i < out.length; i++) {
    const ratio = out[i][1] / out[i - 1][1];
    if (ratio > 1.55 || ratio < 0.58 || Date.parse(out[i][0]) - Date.parse(out[i - 1][0]) > 864e5 * 15) start = i;
  }
  if (out.length - start < 35) throw Error("Discontinuit\xE0 recente");
  return { bars: out.slice(start), cut: !!start };
}
function fundData(id, xml) {
  const base = byId[id];
  const facts = Object.fromEntries([...sheet(xml, "Key Facts"), ...sheet(xml, "Portfolio Characteristics")]);
  if (facts.ISIN !== base.isin || !["USD", "EUR"].includes(facts["Valuta della serie"] || facts["Valuta di base"])) throw Error("Classe non verificata");
  const history = normalize(sheet(xml, "Historical NAVs").filter(([d]) => d?.includes("/")).map(([d, c]) => [iso(d), it(c)]));
  const exp = sheet(xml, "Exposure Breakdowns"), ret = sheet(xml, "Performance Returns");
  function parts(k) {
    const i = exp.findIndex((r) => r[0] === k);
    if (i < 0) return [];
    return exp.slice(i + 3, i + 7).filter((r) => it(r[1]) != null).map(([name, value]) => [name === "IT" ? "Tecnologia" : name, it(value)]);
  }
  let holdings = sheet(xml, "Holdings", 22).filter((r) => r[3] === "Azionario" && it(r[5]) != null).slice(0, 10).map((r) => [r[1], it(r[5])]);
  const p = ret.findIndex((row) => row[0] === "Annualizzati");
  let track = null, tdDate = null;
  if (p >= 0 && ret[p + 2]?.[0] === "1 anno" && ret[p + 4]?.[0]?.includes("Benchmark")) {
    let one = it(ret[p + 3][1]), ref = it(ret[p + 4][1]);
    if (one != null && ref != null) {
      track = one - ref;
      tdDate = ret[p + 1][1];
    }
  }
  let listing = facts["Ticker Bloomberg"] || "";
  return {
    ...base,
    ...history,
    name: sheet(xml, "Fund Header", 1)[0][0],
    currency: facts["Valuta della serie"] || facts["Valuta di base"],
    ucits: facts.OICVM === "Si",
    listing,
    nav: it(facts["Asset netti"]),
    ter: it(facts["Total Expense Ratio"]),
    launch: facts["Data di lancio"],
    distribution: facts["Utilizzo dei rendimenti"],
    replication: facts["Struttura del prodotto"],
    index: facts["Indice benchmark"],
    count: it(facts["Numero di partecipazioni"]),
    pe: it(facts["Rapporto P/E"]),
    holdings,
    geo: parts("Geography/Locations"),
    sectors: parts("Sector"),
    track,
    tdDate,
    top: holdings.length === 10 ? holdings.reduce((a, b) => a + b[1], 0) : null
  };
}
function stockData(id, text, old2) {
  const bars = text.trim().split("\n").map((l) => JSON.parse(l)).filter((b) => b.symbol === id && !b.is_gap && b.volume > 0).map((b) => [b.timestamp.slice(0, 10), b.close, b.volume]);
  if (!bars.length) throw Error("Prezzo non verificato");
  return { ...byId[id], ...normalize(bars, old2?.bars) };
}
var csv = (line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((t) => t[1] ?? t[2]);
function filings(raw) {
  const lines = raw.trim().split(/\r?\n/), keys = csv(lines.shift()), result = {};
  for (const l of lines) {
    const id = l.split(",", 1)[0];
    if (!stocks.some((x) => x.id === id)) continue;
    const values = csv(l), k = (name) => values[keys.indexOf(name)], n = (name) => k(name) && Number.isFinite(+k(name)) ? +k(name) : null;
    if (!k("CIK") || !k("Revenue Period End")) continue;
    const annual = (tag) => k(tag + " Period End") === k("Revenue Period End") ? n(tag) : null;
    const revenue = n("Revenue"), income = annual("NetIncome"), prev = n("NetIncome FY-1"), ocf = annual("OCF"), capex = annual("CapEx"), equity = n("Shareholders Equity ($M)"), debt = n("Total Debt ($M)"), cash = n("Cash & Investments ($M)"), ebit = annual("OperatingIncome");
    const capital = equity != null && debt != null && cash != null ? (equity + debt - cash) * 1e6 : null;
    result[id] = {
      cik: k("CIK"),
      fy: k("Revenue Period End"),
      filed: k("Latest Annual Report"),
      balances: k("Assets As Of"),
      eps: annual("EPSDiluted"),
      shares: n("Shares Outstanding (M)"),
      revenue,
      income,
      growth: prev > 0 && income != null ? income / prev - 1 : null,
      margin: revenue > 0 && income != null ? income / revenue : null,
      fcf: ocf != null && capex != null ? ocf - capex : null,
      roe: equity > 0 && income != null ? income / (equity * 1e6) : null,
      roic: capital > 0 && ebit != null ? ebit * 0.79 / capital : null,
      debt,
      leverage: equity > 0 && debt != null ? debt / equity : null,
      div: n("Dividends"),
      divDate: k("Dividends Period End")
    };
  }
  if (!Object.keys(result).length) throw Error("Bilanci mancanti");
  return result;
}
function macro(id, raw) {
  if (id === "prezzi") {
    const j = JSON.parse(raw), dates = Object.entries(j.dimension.time.category.index).sort((a, b) => a[1] - b[1]);
    const list = dates.map(([date, i]) => ({ date, value: j.value[i] })).filter((x) => Number.isFinite(x.value));
    if (!list.length) throw Error("Inflazione non disponibile");
    return list.at(-1);
  }
  const rows = raw.trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  if (id === "flussi") {
    const out = {};
    for (const a of rows) if (a[0].startsWith("IVF.") && a[13] && Number.isFinite(+a[13])) out[a[4]] = { date: a[12], value: +a[13] / 1e3, provisional: a[14] === "P" };
    if (!out.TE) throw Error("Flussi mancanti");
    return out;
  }
  let last = rows.at(-1);
  if (!last?.[0].startsWith("FM.") || !last[9] || !Number.isFinite(+last[9])) throw Error("Tasso non disponibile");
  return { date: last[8], value: +last[9] };
}
function parse(id, raw, old2) {
  if (id === "sec") return filings(raw);
  if (Object.hasOwn(urls, id)) return macro(id, raw);
  if (!Object.hasOwn(byId, id)) throw Error("Fonte sconosciuta");
  return byId[id].fund ? fundData(id, raw) : stockData(id, raw, old2);
}
async function collect(id, old2, extended = false) {
  let url = urls[id] || sourceURL(byId[id]);
  if (extended && byId[id]?.type === "Azione") {
    const now = Date.now(), date = (t) => new Date(t).toISOString().slice(0, 10);
    url += "?start=" + date(now - 727 * 864e5) + "&end=" + date(now);
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(35e3), redirect: "follow" });
  if (!res.ok) throw Error("Fonte HTTP " + res.status);
  return parse(id, await res.text(), old2);
}

// github-pages/daily.mjs
var path = "site/mercati.bin";
var key = await rawKey(Buffer.from(process.env.MARKET_ARCHIVE_KEY || "", "base64"));
delete process.env.MARKET_ARCHIVE_KEY;
var old = await unpack(await openBox(key, "mercati", await readFile(path)));
var data = { ...old.data };
var failed = [];
var entries = [...catalog.map((a) => a.id), ...Object.keys(urls)];
var ok = 0;
async function update(id) {
  try {
    const fresh = await collect(id, data[id]);
    if (data[id]?.bars && (!fresh.bars?.length || fresh.bars.at(-1)[0] < data[id].bars.at(-1)[0])) throw Error("Serie arretrata");
    if (id === "sec" && Object.keys(fresh).length < 8) throw Error("Bilanci insufficienti");
    data[id] = { ...fresh, stamp: Date.now() };
    ok++;
  } catch {
    failed.push(id);
  }
}
var delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function group(ids, ms) {
  for (const id of ids) {
    await update(id);
    await delay(ms);
  }
}
await Promise.all([group(catalog.filter((x) => x.fund).map((x) => x.id), 2400), group(catalog.filter((x) => !x.fund).map((x) => x.id), 2600), group(Object.keys(urls), 1500)]);
console.log("Aggiornamenti completati", ok, "su", entries.length);
if (failed.length) console.warn("Fonti non raggiunte, conservate le osservazioni precedenti", failed.join(", "));
if (!ok) throw Error("Nessuna fonte disponibile");
var payload = await seal(key, "mercati", gzipSync(JSON.stringify({ data, due: [], failed })));
await writeFile(path + ".tmp", payload);
await rename(path + ".tmp", path);
