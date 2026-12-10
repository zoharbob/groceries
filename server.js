// Tiny shopping-list server. No dependencies: just run `node server.js`.
// The list is stored in groceries.json next to this file.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'groceries.json');
const INDEX = path.join(__dirname, 'public', 'index.html');

// When set (e.g. 2026-12-10T18:30:00+02:00), the list stops accepting changes at that moment.
const CLOSES_AT = process.env.CLOSES_AT ? new Date(process.env.CLOSES_AT) : null;
if (CLOSES_AT && Number.isNaN(CLOSES_AT.getTime())) {
  console.error(`CLOSES_AT is not a valid date: ${process.env.CLOSES_AT}`);
  process.exit(1);
}
const isClosed = () => Boolean(CLOSES_AT) && Date.now() >= CLOSES_AT.getTime();

function load() {
  try {
    const items = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    // Normalize older entries: numeric quantity, no leftover fields.
    // `missing: true` (set by hand in the JSON) is kept and shows a warning icon.
    return Array.isArray(items)
      ? items.map((i) => ({
          id: i.id, name: i.name, quantity: toQuantity(i.quantity),
          ...(i.missing === true ? { missing: true } : {}),
        }))
      : [];
  } catch {
    return [];
  }
}

// Quantity is a whole number from 1 to 999; anything else becomes 1.
function toQuantity(value) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 999) : 1;
}

function save(items) {
  // Write to a temp file then rename, so a crash never leaves half-written JSON.
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2) + '\n');
  fs.renameSync(tmp, DATA_FILE);
}

function clean(input, existing = {}) {
  const item = { ...existing };
  if (input.name !== undefined) item.name = String(input.name).trim().slice(0, 100);
  if (input.quantity !== undefined) item.quantity = toQuantity(input.quantity);
  return item;
}

// One line per change, e.g.
// 2026-12-10 10:45:00 [ADDED]     "Milk" × 2
// 2026-12-10 10:46:00 [MODIFIED]  "Milk" × 2 -> "Oat milk" × 3
// 2026-12-10 10:47:00 [REMOVED]   "Oat milk" × 3
// Times are shown in Israel time by default; set LOG_TIMEZONE to change it.
const LOG_TIMEZONE = process.env.LOG_TIMEZONE || 'Asia/Jerusalem';
const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: LOG_TIMEZONE,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23',
});
function logChange(action, ...parts) {
  console.log(`${timeFormat.format(new Date())} [${action}]`.padEnd(30), parts.join(' -> '));
}
const describe = (item) => `${JSON.stringify(item.name)} × ${item.quantity}`;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e5) req.destroy();
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const match = url.pathname.match(/^\/api\/items(?:\/([\w-]+))?$/);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(INDEX).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/api/status') {
    return send(res, 200, {
      closesAt: CLOSES_AT ? CLOSES_AT.toISOString() : null,
      closed: isClosed(),
      now: new Date().toISOString(),
    });
  }
  if (!match) return send(res, 404, { error: 'Not found' });

  const id = match[1];
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    try { body = await readBody(req); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
  }

  const items = load();

  if (!id && req.method === 'GET') return send(res, 200, items);

  if (isClosed()) return send(res, 403, { error: 'The list is closed' });

  // Replace the whole list, e.g. to paste in a hand-edited JSON file.
  // Body: an array of { id?, name, quantity?, missing? }. Missing ids are generated.
  if (!id && req.method === 'PUT') {
    if (!Array.isArray(body)) return send(res, 400, { error: 'Body must be a JSON array' });
    const next = [];
    for (const input of body) {
      if (!input || typeof input !== 'object') return send(res, 400, { error: 'Each item must be an object' });
      const item = clean(input, {
        id: typeof input.id === 'string' && /^[\w-]+$/.test(input.id) ? input.id : crypto.randomUUID(),
        name: '', quantity: 1,
      });
      if (!item.name) return send(res, 400, { error: 'Every item needs a name' });
      if (input.missing === true) item.missing = true;
      next.push(item);
    }
    logChange('REPLACED', `${items.length} items`, `${next.length} items`);
    save(next);
    return send(res, 200, next);
  }

  if (!id && req.method === 'POST') {
    const item = clean(body, { id: crypto.randomUUID(), name: '', quantity: 1 });
    if (!item.name) return send(res, 400, { error: 'Name is required' });
    items.push(item);
    logChange('ADDED', describe(item));
    save(items);
    return send(res, 201, item);
  }

  const index = items.findIndex((i) => i.id === id);
  if (index === -1) return send(res, 404, { error: 'Item not found' });

  if (req.method === 'PUT') {
    const item = clean(body, items[index]);
    if (!item.name) return send(res, 400, { error: 'Name is required' });
    const before = items[index];
    items[index] = item;
    if (describe(before) !== describe(item)) logChange('MODIFIED', describe(before), describe(item));
    save(items);
    return send(res, 200, item);
  }

  if (req.method === 'DELETE') {
    const [removed] = items.splice(index, 1);
    logChange('REMOVED', describe(removed));
    save(items);
    return send(res, 204);
  }

  send(res, 405, { error: 'Method not allowed' });
});

server.listen(PORT, () => {
  console.log(`Shopping list running at http://localhost:${PORT}`);
  console.log(`Saving to ${DATA_FILE}`);
  console.log(CLOSES_AT ? `List closes at ${timeFormat.format(CLOSES_AT)}` : 'List never closes');
  console.log(`Change log times are in ${LOG_TIMEZONE}`);
});
