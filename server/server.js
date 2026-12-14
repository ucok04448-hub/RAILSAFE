/**
 * RAILSAFE-EH IoT Backend Server (Node.js - Zero External Dependencies)
 * Jalankan: node server/server.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://marsupial-bunkhouse-smell.ngrok-free.dev/index.html').replace(/\/+$/, '');
const PUBLIC_ORIGIN = new URL(PUBLIC_URL).origin;
const DASHBOARD_DIR = path.join(__dirname, '..', 'dashboard');
const DATA_FILE = path.join(__dirname, 'telemetry_data.json');

const state = {
  nodes: {
    'CH-01': { id: 'CH-01', loc: 'KM 185+000 - KM 190+000', pitch: 0.12, roll: -0.08, delta: 0.14, vcap: 4.45, status: 'NORMAL', txCount: 1, savedCount: 14, lastTxTime: '-' },
    'CH-02': { id: 'CH-02', loc: 'KM 191+500 - KM 195+800', pitch: 0.18, roll: 0.09, delta: 0.2, vcap: 4.62, status: 'NORMAL', txCount: 1, savedCount: 18, lastTxTime: '-' },
    'CH-03': { id: 'CH-03', loc: 'KM 197+000 - KM 201+500', pitch: -0.15, roll: 0.11, delta: 0.19, vcap: 4.3, status: 'NORMAL', txCount: 1, savedCount: 11, lastTxTime: '-' },
    'CH-04': { id: 'CH-04', loc: 'KM 221+000 - KM 226+500', pitch: 0.09, roll: 0.14, delta: 0.17, vcap: 4.51, status: 'NORMAL', txCount: 1, savedCount: 16, lastTxTime: '-' },
    'CH-05': { id: 'CH-05', loc: 'KM 236+000 - KM 241+800', pitch: -0.1, roll: -0.12, delta: 0.16, vcap: 4.18, status: 'NORMAL', txCount: 1, savedCount: 10, lastTxTime: '-' },
  },
  logs: [],
};

if (fs.existsSync(DATA_FILE)) {
  try {
    const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (saved.nodes) Object.assign(state.nodes, saved.nodes);
    if (Array.isArray(saved.logs)) state.logs = saved.logs;
  } catch (_) { }
}

const sseClients = new Set();

function broadcast(pkt) {
  const msg = `data: ${JSON.stringify(pkt)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch (_) {
      sseClients.delete(res);
    }
  }
}

// Heartbeat agar koneksi SSE tidak terputus oleh proxy/ngrok saat idle
setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch (_) {
      sseClients.delete(res);
    }
  }
}, 25000).unref();

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, ngrok-skip-browser-warning');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (reqPath === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ ok: true, publicUrl: PUBLIC_URL }));
  }

  if (reqPath === '/api/state' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(state));
  }

  if (reqPath === '/api/logs/clear' && req.method === 'POST') {
    state.logs = [];
    fs.writeFile(DATA_FILE, JSON.stringify(state, null, 2), () => { });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (reqPath === '/api/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(': connected\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (reqPath === '/api/telemetry' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const pkt = JSON.parse(body || '{}');
        const id = pkt.id || 'RAIL-NODE-01';
        const pitch = Number(pkt.pitch || 0);
        const roll = Number(pkt.roll || 0);
        const delta = Number(pkt.delta ?? Math.sqrt(pitch * pitch + roll * roll).toFixed(2));
        const vcap = Number(pkt.vcap || 4.0);
        const status = pkt.status || (delta >= 5 ? 'BAHAYA' : delta >= 2 ? 'WASPADA' : 'NORMAL');
        const time = new Date().toLocaleTimeString('id-ID');
        const prev = state.nodes[id] || {};

        state.nodes[id] = {
          id,
          loc: pkt.loc || prev.loc || 'Sektor Rel',
          pitch,
          roll,
          delta,
          vcap,
          status,
          txCount: typeof pkt.tx_count === 'number' ? pkt.tx_count : (prev.txCount || 0) + 1,
          savedCount: typeof pkt.saved_count === 'number' ? pkt.saved_count : (prev.savedCount || 0),
          lastTxTime: time,
        };

        const logEntry = {
          time,
          id,
          loc: state.nodes[id].loc,
          pitch: pitch.toFixed(2),
          roll: roll.toFixed(2),
          delta: delta.toFixed(2),
          vcap: vcap.toFixed(2),
          status,
          reason: pkt.reason || 'TILT_CHANGE',
        };
        state.logs.unshift(logEntry);
        if (state.logs.length > 80) state.logs.pop();

        fs.writeFile(DATA_FILE, JSON.stringify(state, null, 2), () => { });
        broadcast({ ...pkt, ...state.nodes[id], time, reason: logEntry.reason });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const fullPath = path.normalize(path.join(DASHBOARD_DIR, rel));
  if (!fullPath.startsWith(DASHBOARD_DIR) || !fs.existsSync(fullPath)) {
    res.writeHead(404);
    return res.end('Not Found');
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`RAILSAFE-EH Server running locally at http://localhost:${PORT}/`);
  console.log(`Public URL (ngrok): ${PUBLIC_URL}`);
  console.log(`IoT Endpoint (POST): ${PUBLIC_ORIGIN}/api/telemetry`);
});
