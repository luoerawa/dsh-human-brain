// 多主体记忆：一条记忆要知道「关于谁、谁讲的、谁能看、什么时候有效」。
// 默认隔离——不是同一个人的，不串。

/** 人物实体层：id 稳定，名字和别名都指向同一个 id */
export function createPeople(seed = []) {
  const byId = new Map();
  const alias = new Map();
  const norm = (s) => String(s || '').trim().toLowerCase();

  const put = (p) => {
    byId.set(p.id, p);
    for (const a of [p.name, ...(p.aliases || [])].filter(Boolean)) alias.set(norm(a), p.id);
    return p;
  };

  const api = {
    add({ id, name, aliases = [], kind = 'human', note = '' }) {
      const pid = id || 'p_' + norm(name).replace(/\s+/g, '_');
      const exist = byId.get(pid);
      if (exist) {
        exist.aliases = [...new Set([...(exist.aliases || []), ...aliases])];
        return put(exist);
      }
      return put({ id: pid, name, aliases: [...new Set(aliases)], kind, note });
    },
    /** 把一个名字/别名解析成 id；解析不到就返回 null（不瞎建实体） */
    resolve(name) { return alias.get(norm(name)) || null; },
    id(name) { return alias.get(norm(name)) || (byId.has(name) ? name : null); },
    get(idOrName) {
      const id = api.id(idOrName);
      return id ? byId.get(id) : null;
    },
    list() { return [...byId.values()]; },
    /** 合并两个实体：b 的所有别名并到 a，返回 a。用于「爹地 / 洛尔 / 哥」这种同一人 */
    merge(aId, bId) {
      const a = byId.get(aId); const b = byId.get(bId);
      if (!a || !b || a === b) return a || null;
      a.aliases = [...new Set([...(a.aliases || []), b.name, ...(b.aliases || [])])];
      byId.delete(bId);
      put(a);
      return a;
    },
    rename(id, name) {
      const p = byId.get(id);
      if (!p) return null;
      p.aliases = [...new Set([...(p.aliases || []), p.name])];
      p.name = name;
      return put(p);
    }
  };
  for (const p of seed) api.add(p);
  return api;
}

export function normalizeAudience(audience) {
  if (audience === 'all' || audience == null || audience === '') return 'all';
  if (Array.isArray(audience)) return [...new Set(audience.filter(Boolean))];
  return [audience];
}

/** 谁能看：'all' 人人可看；数组就是白名单 */
export function canSee(mem, viewer) {
  const a = mem.audience == null ? 'all' : mem.audience;
  if (a === 'all') return true;
  if (!viewer) return false;
  return a.includes(viewer);
}

/** 这条记忆在 now 这一刻是否成立（事实有效期） */
export function validAt(mem, now = Date.now()) {
  const from = mem.validFrom == null ? -Infinity : mem.validFrom;
  const to = mem.validTo == null ? Infinity : mem.validTo;
  return now >= from && now <= to;
}

/** 视角一：这个人的记忆（关于他的，且他有权看） */
export function recallFor(memories, personId, { now = Date.now(), includeShared = true } = {}) {
  return memories.filter((m) => {
    if (!m || m.deletedAt) return false;
    if (!validAt(m, now)) return false;
    const about = m.about || [];
    const mine = about.includes(personId);
    const shared = includeShared && (m.audience === 'all' || (Array.isArray(m.audience) && m.audience.includes(personId)));
    return mine || shared;
  });
}

/** 视角二：B 能知道 A 的什么事（只出 A 的、且 B 有权限的） */
export function recallAbout(memories, subjectId, askerId, { now = Date.now() } = {}) {
  return memories.filter((m) => {
    if (!m || m.deletedAt) return false;
    if (!validAt(m, now)) return false;
    const about = m.about || [];
    if (!about.includes(subjectId)) return false;
    return canSee(m, askerId);
  });
}

/** 视角三：关系履历。events: [{a,b,type,at,note}]，回答「某时刻他们是什么关系」 */
export function relationAt(events, aId, bId, at = Date.now()) {
  const rows = (events || [])
    .filter((e) => (e.a === aId && e.b === bId) || (e.a === bId && e.b === aId))
    .sort((x, y) => x.at - y.at);
  let cur = null;
  for (const e of rows) if (e.at <= at) cur = e;
  return cur;
}

/** 关系变化：按时间列出，便于追溯 */
export function relationHistory(events, aId, bId) {
  return (events || [])
    .filter((e) => (e.a === aId && e.b === bId) || (e.a === bId && e.b === aId))
    .sort((x, y) => x.at - y.at);
}
