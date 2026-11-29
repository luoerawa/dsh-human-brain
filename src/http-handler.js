// 把脑接成 HTTP handler，既给独立 server 用，也给 DSH 插件的 webServer 挂载用。
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { brainGraph } from './graph.js';

const VIEWER = fileURLToPath(new URL('../viewer/index.html', import.meta.url));
const RELATIONS = fileURLToPath(new URL('../viewer/relations.html', import.meta.url));
const TIMELINE = fileURLToPath(new URL('../viewer/timeline.html', import.meta.url));

function readAll(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createHandler({ brain, token = '' } = {}) {
  return async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const send = (code, obj) => {
      res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(obj));
    };
    try {
      if (token && req.headers.authorization !== `Bearer ${token}`) return send(401, { error: 'unauthorized' });
      if (req.method === 'GET' && url.pathname.endsWith('/status')) return send(200, { ...brain.status(), settings: brain.settings });
      if (req.method === 'GET' && url.pathname.endsWith('/config')) return send(200, brain.settings);
      if (req.method === 'GET' && url.pathname.endsWith('/reviews')) return send(200, { rows: brain.dueReviews() });
      if (req.method === 'GET' && url.pathname.endsWith('/replay-plan')) {
        const { selectReplay } = await import('./replay.js');
        return send(200, { rows: selectReplay(brain.memories, { now: Date.now() }).map((x) => ({ id: x.m.id, text: x.m.text.slice(0, 80), priority: Number(x.priority.toFixed(2)) })) });
      }
      if (req.method === 'GET' && url.pathname.endsWith('/export')) return send(200, brain.export());
      if (req.method === 'GET' && url.pathname.endsWith('/context')) {
        const q = url.searchParams.get('q') || '';
        const pid = url.searchParams.get('personId') || '';
        if (q || pid) {
          const { contextFor } = await import('./bridge.js');
          return send(200, { context: contextFor(brain, { query: q, personId: pid }) });
        }
        return send(200, { context: brain.coreContext() });
      }
      if (req.method === 'GET' && url.pathname.endsWith('/recall')) return send(200, { rows: brain.recall(url.searchParams.get('q') || '') });
      if (req.method === 'POST' && url.pathname.endsWith('/learn')) {
        const body = JSON.parse(await readAll(req) || '{}');
        return send(200, { memory: brain.learn(body) });
      }
      if (req.method === 'GET' && url.pathname.endsWith('/skills')) return send(200, { rows: brain.skills() });
      if (req.method === 'GET' && url.pathname.endsWith('/reminders')) return send(200, { rows: brain.reminders() });
      if (req.method === 'GET' && url.pathname.endsWith('/memories')) {
        return send(200, { rows: brain.list({ query: url.searchParams.get('q') || '', kind: url.searchParams.get('kind') || '', limit: Number(url.searchParams.get('limit')) || 50, includeSunk: url.searchParams.get('sunk') === '1' }) });
      }
      if (req.method === 'GET' && url.pathname.endsWith('/graph')) return send(200, brainGraph(brain.memories, { mood: brain.mood }));
      if (req.method === 'GET' && (url.pathname.endsWith('/viewer/relations') || url.pathname.endsWith('/viewer/relations/'))) {
        try {
          const html = fs.readFileSync(RELATIONS);
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          return res.end(html);
        } catch { return send(404, { error: 'relations viewer missing' }); }
      }
      if (req.method === 'GET' && (url.pathname.endsWith('/viewer/timeline') || url.pathname.endsWith('/viewer/timeline/'))) {
        try {
          const html = fs.readFileSync(TIMELINE);
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          return res.end(html);
        } catch { return send(404, { error: 'timeline viewer missing' }); }
      }
      if (req.method === 'GET' && url.pathname.endsWith('/timeline')) {
        const { buildTimeline } = await import('./timeline.js');
        return send(200, buildTimeline(brain.memories));
      }
      if (req.method === 'GET' && url.pathname.endsWith('/relations')) {
        const { relationGraph } = await import('./relations.js');
        return send(200, relationGraph(brain.memories, { identity: brain.identity }));
      }
      if (req.method === 'GET' && (url.pathname.endsWith('/viewer') || url.pathname.endsWith('/viewer/'))) {
        try {
          const html = fs.readFileSync(VIEWER);
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          return res.end(html);
        } catch { return send(404, { error: 'viewer missing' }); }
      }
      if (req.method === 'POST') {
        const body = await readJson(req);
        if (url.pathname.endsWith('/remember')) return send(200, { memory: brain.remember(body) });
        if (url.pathname.endsWith('/feel')) return send(200, { memory: brain.feel(body) });
        if (url.pathname.endsWith('/think')) return send(200, brain.think(String(body.q || body.text || '')));
        if (url.pathname.endsWith('/say')) {
          const { turn } = await import('./loop.js');
          return send(200, turn(brain, String(body.text || ''), { personId: body.personId || '' }));
        }
        if (url.pathname.endsWith('/delete')) return send(200, brain.forget(String(body.id || ''), { hard: Boolean(body.hard) }));
        if (url.pathname.endsWith('/pin')) return send(200, brain.pin(String(body.id || ''), body.pinned !== false));
        if (url.pathname.endsWith('/restore')) return send(200, brain.restore(String(body.id || '')));
        if (url.pathname.endsWith('/correct')) return send(200, brain.correct(String(body.id || ''), body.text || '', { challenger: body.challenger || '' }));
        if (url.pathname.endsWith('/sleep')) return send(200, await brain.sleep({ model: false }));
        if (url.pathname.endsWith('/config')) return send(200, brain.setSettings(body));
        if (url.pathname.endsWith('/review')) return send(200, brain.review(String(body.id || ''), body.quality ?? 4));
        if (url.pathname.endsWith('/fade')) return send(200, brain.fade(String(body.id || '')));
        if (url.pathname.endsWith('/rehearse')) return send(200, brain.rehearse(String(body.id || '')));
        if (url.pathname.endsWith('/import')) return send(200, brain.import(body.data || body, { merge: body.merge !== false }));
        if (url.pathname.endsWith('/exchange')) {
          const { recordExchange } = await import('./bridge.js');
          const out = recordExchange(brain, { userText: body.userText || '', replyText: body.replyText || '', personId: body.personId || '' });
          return send(200, { remembered: out.remembered.length, felt: Boolean(out.felt) });
        }
        return send(404, { error: 'not found' });
      }
      return send(404, { error: 'not found' });
    } catch (e) {
      return send(400, { error: String(e?.message || e) });
    }
  };
}

export function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) { reject(new Error('body too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}
