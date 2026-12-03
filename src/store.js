import fs from 'node:fs';
import path from 'node:path';

// 记忆分三层：sensory / working / longterm。
// 这一版先只把 longterm 落盘，另外两层由运行时内存对象持有。
export const LAYERS = ['sensory', 'working', 'longterm'];

export function createStore(file) {
  const dir = path.dirname(file);
  const load = () => {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const rows = raw.split('\n').filter(Boolean).map((l) => JSON.parse(l));
      return Array.isArray(rows) ? rows : [];
    } catch { return []; }
  };
  const append = (memory) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(file, JSON.stringify(memory) + '\n');
    return memory;
  };
  const rewrite = (rows) => {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
    fs.renameSync(tmp, file);
  };
  return { file, load, append, rewrite };
}

let seq = 0;
export function newMemory({ text, kind = 'event', layer = 'longterm', importance = 0.5, emotion = 0, people = [], tags = [], pinned = false, createdAt = Date.now(), source = 'told', credibility = 0.7,
  // 多主体：关于谁 / 谁讲的 / 谁能看 / 事实有效期
  about = [], by = '', audience = 'all', validFrom = null, validTo = null, place = '' }) {
  return {
    id: 'm_' + Date.now().toString(36) + '_' + (seq++).toString(36),
    text: String(text || '').trim(),
    kind, layer: layer || 'longterm',
    importance: clamp(importance),
    emotion: clamp(Math.abs(emotion)) * Math.sign(emotion || 1),
    people: Array.isArray(people) ? [...new Set(people)] : [],
    tags: Array.isArray(tags) ? [...new Set(tags)] : [],
    pinned: Boolean(pinned),
    // 情绪唤醒高 → gist 记得住、细节容易丢（McGaugh 2004；Christianson 1992）
    detailLossy: Math.abs(Number(emotion) || 0) >= 0.7,
    createdAt, lastSeen: createdAt, recalls: 0,
    links: [],
    // 来源监控（Johnson et al. 1993）：从哪知道的，可信到什么程度
    source, credibility: clamp(credibility),
    about: Array.isArray(about) ? [...new Set(about.filter(Boolean))] : (about ? [about] : []),
    by: String(by || ''),
    audience: audience === 'all' || audience == null ? 'all' : (Array.isArray(audience) ? [...new Set(audience)] : [audience]),
    validFrom: validFrom == null ? createdAt : validFrom,
    validTo: validTo == null ? null : validTo,
    place: String(place || '')
  };
}
function clamp(v) { return Math.min(1, Math.max(0, Number(v) || 0)); }
