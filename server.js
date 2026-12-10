// Tiny shopping-list server. No dependencies: just run `node server.js`.
// The list is stored in groceries.json next to this file.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'groceries.json');
const INDEX = path.join(__dirname, 'public', 'index.html');

function load() {
  try {
    const items = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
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
  if (input.quantity !== undefined) item.quantity = String(input.quantity).trim().slice(0, 30);
  if (input.bought !== undefined) item.bought = Boolean(input.bought);
  return item;
}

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
  if (!match) return send(res, 404, { error: 'Not found' });

  const id = match[1];
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    try { body = await readBody(req); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
  }

  const items = load();

  if (!id && req.method === 'GET') return send(res, 200, items);

  if (!id && req.method === 'POST') {
    const item = clean(body, { id: crypto.randomUUID(), name: '', quantity: '', bought: false });
    if (!item.name) return send(res, 400, { error: 'Name is required' });
    items.push(item);
    save(items);
    return send(res, 201, item);
  }

  if (!id && req.method === 'DELETE') {
    // Clear all bought items.
    const remaining = items.filter((i) => !i.bought);
    save(remaining);
    return send(res, 200, remaining);
  }

  const index = items.findIndex((i) => i.id === id);
  if (index === -1) return send(res, 404, { error: 'Item not found' });

  if (req.method === 'PUT') {
    const item = clean(body, items[index]);
    if (!item.name) return send(res, 400, { error: 'Name is required' });
    items[index] = item;
    save(items);
    return send(res, 200, item);
  }

  if (req.method === 'DELETE') {
    items.splice(index, 1);
    save(items);
    return send(res, 204);
  }

  send(res, 405, { error: 'Method not allowed' });
});

server.listen(PORT, () => {
  console.log(`Shopping list running at http://localhost:${PORT}`);
  console.log(`Saving to ${DATA_FILE}`);
});
