const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "finance.json");
const ENV_FILE = path.join(ROOT, ".env");
if (fs.existsSync(ENV_FILE)) {
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const index = line.indexOf("=");
    if (index < 1) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && process.env[key] === undefined) process.env[key] = value;
  }
}
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 1024 * 1024;
const SECRETS = {
  generic: process.env.COMMERCE_WEBHOOK_SECRET || "",
  woocommerce: process.env.COMMERCE_WOOCOMMERCE_SECRET || "",
  shopify: process.env.COMMERCE_SHOPIFY_SECRET || "",
  stripe: process.env.COMMERCE_STRIPE_WEBHOOK_SECRET || ""
};

function daysAgo(days, hour = 12) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function demoTransactions() {
  const items = [
    ["income", 1450, "Ventes boutique", "Papeterie", "Ventes", 150],
    ["expense", 520, "Achat de marchandises", "Papeterie", "Achats", 145],
    ["income", 2380, "Ventes en ligne", "Informatique", "Ventes", 118],
    ["expense", 740, "Achat de matériel", "Informatique", "Achats", 112],
    ["income", 890, "Ventes accessoires", "Maison & déco", "Ventes", 78],
    ["expense", 250, "Publicité locale", "Maison & déco", "Marketing", 72],
    ["income", 1720, "Ventes boutique", "Papeterie", "Ventes", 35],
    ["expense", 630, "Réassort fournisseur", "Papeterie", "Achats", 30],
    ["income", 2950, "Commandes web", "Informatique", "Ventes", 18],
    ["expense", 910, "Achat de stock", "Informatique", "Achats", 15],
    ["income", 1120, "Ventes accessoires", "Maison & déco", "Ventes", 8],
    ["expense", 315, "Campagne publicitaire", "Maison & déco", "Marketing", 6],
    ["income", 1860, "Ventes boutique", "Papeterie", "Ventes", 2],
    ["expense", 690, "Réassort fournisseur", "Papeterie", "Achats", 1],
    ["expense", 115, "Frais bancaires", "Frais généraux", "Frais", 1]
  ];
  return items.map((x, i) => ({
    id: crypto.randomUUID(), type: x[0], amount: x[1], description: x[2],
    domain: x[3], category: x[4], source: "Données de démonstration",
    occurredAt: daysAgo(x[5], 9 + (i % 7)), externalId: null
  }));
}

function ensureStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    const initial = { startingBalance: 3500, transactions: demoTransactions(), updatedAt: new Date().toISOString() };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
  }
  const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  return {
    startingBalance: Number.isFinite(Number(parsed.startingBalance)) ? Number(parsed.startingBalance) : 3500,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    updatedAt: parsed.updatedAt || new Date().toISOString()
  };
}

let store = ensureStore();
const subscribers = new Set();

function saveStore() {
  store.updatedAt = new Date().toISOString();
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

function broadcast(event, data) {
  const payload = "event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n";
  for (const client of subscribers) {
    try { client.write(payload); } catch { subscribers.delete(client); }
  }
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Le corps de la requête est trop volumineux."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function parseJson(raw) {
  try { return JSON.parse(raw.toString("utf8")); }
  catch { throw Object.assign(new Error("JSON invalide."), { status: 400 }); }
}

async function readBody(req) {
  return parseJson(await readRawBody(req));
}

function constantTimeEqual(a, b) {
  const first = Buffer.from(String(a || ""));
  const second = Buffer.from(String(b || ""));
  return first.length === second.length && first.length > 0 && crypto.timingSafeEqual(first, second);
}

function verifyBase64Hmac(raw, secret, supplied) {
  if (!secret || !supplied) return false;
  const expected = crypto.createHmac("sha256", secret).update(raw).digest();
  let actual;
  try { actual = Buffer.from(String(supplied), "base64"); } catch { return false; }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function verifyStripeSignature(raw, header, secret) {
  if (!secret || !header) return false;
  const parts = String(header).split(",").map(x => x.trim());
  const timestamp = parts.find(x => x.startsWith("t="))?.slice(2);
  const signatures = parts.filter(x => x.startsWith("v1=")).map(x => x.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (age > 300) return false;
  const signedPayload = Buffer.concat([Buffer.from(timestamp + "."), raw]);
  const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
  return signatures.some(signature => constantTimeEqual(signature, expected));
}

function normalizeTransaction(input, defaults = {}) {
  const rawType = String(input.type || input.direction || "").toLowerCase();
  const type = ["income", "recette", "sale", "payment", "credit"].includes(rawType) ? "income"
    : ["expense", "depense", "dépense", "purchase", "debit", "cost", "refund"].includes(rawType) ? "expense" : null;
  const amount = Number(input.amount ?? input.value);
  const description = String(input.description || input.label || input.name || "").trim();
  const occurredAt = input.occurredAt || input.date || new Date().toISOString();
  const parsedDate = new Date(occurredAt);
  if (!type) throw Object.assign(new Error("type doit être income/recette ou expense/dépense."), { status: 422 });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) throw Object.assign(new Error("amount doit être un nombre positif en euros."), { status: 422 });
  if (!description || description.length > 180) throw Object.assign(new Error("description est obligatoire (180 caractères maximum)."), { status: 422 });
  if (Number.isNaN(parsedDate.getTime())) throw Object.assign(new Error("occurredAt/date doit être une date valide."), { status: 422 });
  return {
    id: crypto.randomUUID(), type, amount: Math.round(amount * 100) / 100, description,
    domain: String(input.domain || input.sector || defaults.domain || "Non classé").trim().slice(0, 80),
    category: String(input.category || defaults.category || "Autre").trim().slice(0, 80),
    source: String(input.source || defaults.source || "Saisie manuelle").trim().slice(0, 100),
    occurredAt: parsedDate.toISOString(),
    externalId: input.externalId ? String(input.externalId).slice(0, 180) : null
  };
}

function addTransaction(tx) {
  if (tx.externalId) {
    const existing = store.transactions.find(x => x.externalId === tx.externalId);
    if (existing) return { transaction: existing, duplicate: true };
  }
  store.transactions.unshift(tx);
  saveStore();
  broadcast("transaction", { transaction: tx, updatedAt: store.updatedAt });
  return { transaction: tx, duplicate: false };
}

function base64SecretAuthorized(req) {
  const header = req.headers.authorization || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : (req.headers["x-webhook-secret"] || "");
  return constantTimeEqual(supplied, SECRETS.generic);
}

function assertEuro(currency) {
  if (String(currency || "").toUpperCase() !== "EUR") {
    throw Object.assign(new Error("Cette intégration ne comptabilise que les paiements en EUR. Devise reçue : " + String(currency || "inconnue")), { status: 422 });
  }
}

function addNative(input, defaults) {
  const tx = normalizeTransaction(input, defaults);
  return addTransaction(tx);
}

function processWooCommerce(order, headers) {
  const status = String(order.status || "").toLowerCase();
  const results = [];
  if (["processing", "completed"].includes(status)) {
    assertEuro(order.currency);
    const orderId = order.id || headers["x-wc-webhook-delivery-id"];
    if (!orderId) throw Object.assign(new Error("Commande WooCommerce sans identifiant."), { status: 422 });
    results.push(addNative({
      type: "income", amount: order.total, description: "Commande WooCommerce " + (order.number || "#" + orderId),
      domain: "E-commerce", category: "Ventes web", occurredAt: order.date_paid || order.date_created_gmt || order.date_created,
      externalId: "woocommerce-order-" + orderId
    }, { source: "WooCommerce" }));
  }
  for (const refund of (Array.isArray(order.refunds) ? order.refunds : [])) {
    const refundAmount = Math.abs(Number(refund.total));
    if (refund.id && refundAmount > 0) {
      assertEuro(order.currency);
      results.push(addNative({
        type: "expense", amount: refundAmount, description: "Remboursement WooCommerce #" + refund.id,
        domain: "E-commerce", category: "Remboursements", occurredAt: refund.date_created || order.date_modified,
        externalId: "woocommerce-refund-" + refund.id
      }, { source: "WooCommerce" }));
    }
  }
  return results;
}

function processShopify(payload, topic, headers) {
  const results = [];
  if (topic === "orders/paid") {
    if (String(payload.financial_status || "").toLowerCase() !== "paid") return results;
    assertEuro(payload.currency || payload.presentment_currency);
    if (!payload.id) throw Object.assign(new Error("Commande Shopify sans identifiant."), { status: 422 });
    const amount = payload.current_total_price ?? payload.total_price;
    results.push(addNative({
      type: "income", amount, description: "Commande Shopify " + (payload.name || "#" + payload.id),
      domain: "E-commerce", category: "Ventes web", occurredAt: payload.processed_at || payload.created_at,
      externalId: "shopify-order-" + payload.id
    }, { source: "Shopify" }));
  } else if (topic === "refunds/create") {
    const transactions = Array.isArray(payload.transactions) ? payload.transactions : [];
    for (const refund of transactions.filter(t => t.kind === "refund" && t.status === "success")) {
      assertEuro(refund.currency || payload.currency);
      results.push(addNative({
        type: "expense", amount: refund.amount, description: "Remboursement Shopify #" + (payload.id || refund.id),
        domain: "E-commerce", category: "Remboursements", occurredAt: refund.processed_at || payload.created_at,
        externalId: "shopify-refund-" + (refund.id || payload.id)
      }, { source: "Shopify" }));
    }
  }
  return results;
}

function processStripe(event) {
  const object = event.data && event.data.object;
  if (!object) throw Object.assign(new Error("Évènement Stripe sans objet data.object."), { status: 422 });
  if (event.type === "payment_intent.succeeded") {
    assertEuro(object.currency);
    const cents = object.amount_received || object.amount;
    return [addNative({
      type: "income", amount: Number(cents) / 100,
      description: object.description || "Paiement Stripe " + object.id,
      domain: object.metadata?.domain || "E-commerce", category: object.metadata?.category || "Paiements",
      occurredAt: new Date((event.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      externalId: "stripe-payment-" + object.id
    }, { source: "Stripe" })];
  }
  if (event.type === "checkout.session.completed" && object.payment_status === "paid") {
    assertEuro(object.currency);
    const paymentId = object.payment_intent || object.id;
    return [addNative({
      type: "income", amount: Number(object.amount_total) / 100,
      description: object.description || "Commande Stripe " + (object.id || ""),
      domain: object.metadata?.domain || "E-commerce", category: object.metadata?.category || "Paiements",
      occurredAt: new Date((event.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      externalId: "stripe-payment-" + paymentId
    }, { source: "Stripe" })];
  }
  if (event.type === "refund.created") {
    assertEuro(object.currency);
    return [addNative({
      type: "expense", amount: Number(object.amount) / 100,
      description: "Remboursement Stripe " + object.id,
      domain: "E-commerce", category: "Remboursements",
      occurredAt: new Date((event.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      externalId: "stripe-refund-" + object.id
    }, { source: "Stripe" })];
  }
  return [];
}

const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".ico": "image/x-icon"
};

async function handle(req, res) {
  const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true, service: "Commerce Suivi", realtime: true,
      webhookConfigured: Boolean(SECRETS.generic),
      integrations: {
        woocommerce: Boolean(SECRETS.woocommerce),
        shopify: Boolean(SECRETS.shopify),
        stripe: Boolean(SECRETS.stripe),
        prestashop: Boolean(SECRETS.generic)
      },
      transactions: store.transactions.length, updatedAt: store.updatedAt
    });
  }
  if (req.method === "GET" && pathname === "/api/transactions") {
    return sendJson(res, 200, { startingBalance: store.startingBalance, transactions: store.transactions, updatedAt: store.updatedAt });
  }
  if (req.method === "POST" && pathname === "/api/settings") {
    const body = await readBody(req);
    const balance = Number(body.startingBalance);
    if (!Number.isFinite(balance) || Math.abs(balance) > 1000000000) return sendJson(res, 422, { error: "startingBalance doit être un nombre valide en euros." });
    store.startingBalance = Math.round(balance * 100) / 100;
    saveStore();
    broadcast("settings", { startingBalance: store.startingBalance, updatedAt: store.updatedAt });
    return sendJson(res, 200, { startingBalance: store.startingBalance });
  }
  if (req.method === "GET" && pathname === "/api/events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
    res.write("event: connected\ndata: " + JSON.stringify({ connected: true, updatedAt: store.updatedAt }) + "\n\n");
    subscribers.add(res);
    const heartbeat = setInterval(() => { try { res.write(": keepalive\n\n"); } catch { clearInterval(heartbeat); subscribers.delete(res); } }, 25000);
    req.on("close", () => { clearInterval(heartbeat); subscribers.delete(res); });
    return;
  }
  if (req.method === "POST" && pathname === "/api/transactions") {
    const body = await readBody(req);
    const tx = normalizeTransaction(body, { source: "Saisie depuis Commerce Suivi" });
    const result = addTransaction(tx);
    return sendJson(res, result.duplicate ? 200 : 201, result);
  }
  if (req.method === "DELETE" && pathname.startsWith("/api/transactions/")) {
    const id = pathname.split("/").pop();
    const before = store.transactions.length;
    store.transactions = store.transactions.filter(x => x.id !== id);
    if (store.transactions.length === before) return sendJson(res, 404, { error: "Opération introuvable." });
    saveStore();
    broadcast("transaction-deleted", { id: id, updatedAt: store.updatedAt });
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname.startsWith("/api/webhook/")) {
    const raw = await readRawBody(req);
    let results = [];
    if (pathname === "/api/webhook/financial") {
      if (!base64SecretAuthorized(req)) return sendJson(res, 401, { error: "Secret webhook absent ou incorrect." });
      if (!SECRETS.generic) return sendJson(res, 503, { error: "Webhook générique désactivé : configurez COMMERCE_WEBHOOK_SECRET." });
      const body = parseJson(raw);
      const list = Array.isArray(body) ? body : Array.isArray(body.transactions) ? body.transactions : [body.data || body];
      results = list.map(input => addNative(input, { source: body.source || "Site connecté" }));
    } else if (pathname === "/api/webhook/woocommerce") {
      if (!verifyBase64Hmac(raw, SECRETS.woocommerce, req.headers["x-wc-webhook-signature"])) return sendJson(res, SECRETS.woocommerce ? 401 : 503, { error: "Signature WooCommerce invalide ou secret COMMERCE_WOOCOMMERCE_SECRET non configuré." });
      const order = parseJson(raw);
      results = processWooCommerce(order, req.headers);
    } else if (pathname === "/api/webhook/shopify") {
      if (!verifyBase64Hmac(raw, SECRETS.shopify, req.headers["x-shopify-hmac-sha256"])) return sendJson(res, SECRETS.shopify ? 401 : 503, { error: "Signature Shopify invalide ou secret COMMERCE_SHOPIFY_SECRET non configuré." });
      const payload = parseJson(raw);
      results = processShopify(payload, String(req.headers["x-shopify-topic"] || "").toLowerCase(), req.headers);
    } else if (pathname === "/api/webhook/stripe") {
      if (!verifyStripeSignature(raw, req.headers["stripe-signature"], SECRETS.stripe)) return sendJson(res, SECRETS.stripe ? 401 : 503, { error: "Signature Stripe invalide ou secret COMMERCE_STRIPE_WEBHOOK_SECRET non configuré." });
      const event = parseJson(raw);
      const allowed = ["payment_intent.succeeded", "checkout.session.completed", "refund.created"];
      if (!allowed.includes(event.type)) return sendJson(res, 202, { received: true, ignored: true, reason: "Type d’évènement non comptabilisé." });
      results = processStripe(event);
    } else {
      return sendJson(res, 404, { error: "Connecteur inconnu." });
    }
    const created = results.filter(x => !x.duplicate).length;
    return sendJson(res, 202, { received: results.length, created, duplicates: results.length - created });
  }

  if (pathname.startsWith("/api/")) return sendJson(res, 404, { error: "Route API introuvable." });
  const requested = pathname === "/" ? "/index.html" : pathname;
  const file = path.resolve(ROOT, "." + requested);
  const relative = path.relative(ROOT, file).split(path.sep).join("/");
  const publicFiles = new Set(["index.html", "styles.css", "app.js"]);
  if (!publicFiles.has(relative)) return sendJson(res, 403, { error: "Accès refusé." });
  fs.readFile(file, (err, content) => {
    if (err) return sendJson(res, 404, { error: "Fichier introuvable." });
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "X-Content-Type-Options": "nosniff" });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(error => {
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.message || "Erreur serveur." });
    else res.end();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Commerce Suivi prêt : http://localhost:" + (server.address().port));
  console.log("Connecteurs configurés : " + Object.entries(SECRETS).filter(([, value]) => Boolean(value)).map(([key]) => key).join(", "));
});
