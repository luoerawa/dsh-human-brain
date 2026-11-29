// 把记忆摊成 3D 脑形点云，给查看器用。位置确定性生成，刷新不会乱跳。

import { retention } from './decay.js';
import { buildNarrative } from './narrative.js';

// 简易脑形：左右半球 + 小脑 + 脑干
function inside(x, y, z) {
  for (const sx of [-0.3, 0.3]) {
    const dx = (x - sx) / 0.52, dy = y / 0.56, dz = (z - 0.12) / 0.5;
    if (dx * dx + dy * dy + dz * dz <= 1) return true;
  }
  const cx = x / 0.36, cy = (y + 0.48) / 0.24, cz = (z + 0.3) / 0.22;
  if (cx * cx + cy * cy + cz * cz <= 1) return true;
  const bx = x / 0.11, by = (y + 0.35) / 0.12, bz = (z + 0.52) / 0.3;
  return bx * bx + by * by + bz * bz <= 1;
}
function boundary(dx, dy, dz) {
  let lo = 0, hi = 1.5;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (inside(dx * mid, dy * mid, dz * mid)) lo = mid; else hi = mid;
  }
  return lo;
}
function hash(n) { let x = 0; for (const c of String(n)) x = (x * 31 + c.charCodeAt(0)) % 100000; return x; }
function rand(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

const REGIONS = [
  { name: '前额叶', x: 0, y: -0.34, z: 0.36 },
  { name: '顶叶', x: 0, y: 0.34, z: 0.46 },
  { name: '左颞叶', x: -0.5, y: 0.02, z: 0.08 },
  { name: '右颞叶', x: 0.5, y: 0.02, z: 0.08 },
  { name: '枕叶', x: 0, y: 0.55, z: -0.32 },
  { name: '小脑', x: 0, y: -0.48, z: -0.34 },
  { name: '脑干', x: 0, y: -0.38, z: -0.62 }
];

export function brainGraph(memories = [], { now = Date.now(), includeSunk = false, mood = null } = {}) {
  const rows = memories.filter((m) => (includeSunk || !m.sunk) && m.text);
  const nodes = [];
  for (const m of rows) {
    const seed = hash(m.id || m.text);
    const u = rand(seed + 1) * 2 - 1, v = rand(seed + 2) * 2 - 1;
    const w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    let dx = u, dy = v, dz = w;
    const norm = Math.hypot(dx, dy, dz) || 1;
    dx /= norm; dy /= norm; dz /= norm;
    const R = boundary(dx, dy, dz);
    const depth = 0.35 + 0.6 * rand(seed + 3);
    const r = R * depth;
    const imp = Number(m.importance) || 0.5;
    nodes.push({
      id: m.id, text: String(m.text).slice(0, 200), kind: m.kind || 'event',
      x: round(dx * r), y: round(dy * r), z: round(dz * r),
      importance: round(imp), emotion: round(Number(m.emotion) || 0),
      retention: round(retention(m, now)), pinned: Boolean(m.pinned)
    });
  }
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const links = [];
  const seen = new Set();
  const byPeople = new Map();
  for (const m of rows) {
    for (const p of m.people || []) {
      if (!byPeople.has(p)) byPeople.set(p, []);
      byPeople.get(p).push(m.id);
    }
  }
  for (const ids of byPeople.values()) {
    for (let i = 1; i < ids.length; i++) addLink(ids[i - 1], ids[i]);
  }
  for (const m of rows) {
    for (const id of m.links || []) addLink(m.id, id);
  }
  function addLink(a, b) {
    if (!index.has(a) || !index.has(b)) return;
    const k = a < b ? a + '|' + b : b + '|' + a;
    if (seen.has(k)) return;
    seen.add(k);
    links.push({ source: a, target: b, sim: 0.7 });
  }
  // 软上限：太多线会糊
  // 叙事航线：每个章节的转折点连成一条金线
  let arc = [];
  try {
    const story = buildNarrative(memories, { now });
    arc = (story.chapters || [])
      .map((c) => c.turningPoint)
      .filter((id) => index.has(id))
      .map((id) => {
        const n = nodes[index.get(id)];
        return { id, x: n.x, y: n.y, z: n.z, title: String(n.text).slice(0, 18) };
      });
  } catch {}
  return {
    nodes, links: links.slice(0, 1200),
    regions: REGIONS,
    arc,
    mood: mood ? { valence: round(mood.valence), arousal: round(mood.arousal), energy: round(mood.energy) } : null,
    center: '洛璃',
    stats: { total: nodes.length, links: Math.min(links.length, 1200) }
  };
}
function round(v) { return Math.round(v * 10000) / 10000; }
