// 人与 OC：记忆不是悬空的，它总关于某个人——自己、爹地、鱼、或者别的 OC。
// 心理学里的“自我参照效应”和“朋友参照效应”：跟自己、跟亲近的人有关的事，
// 记得更牢。这里把它落成一个编码加成，不玄学。

export function person({ id, name, kind = 'oc', aliases = [], traits = [], style = '', closeness = 0.5, trust = 0.5 }) {
  return {
    id: id || name,
    name,
    kind,                       // self | human | oc
    aliases: [...new Set([name, ...aliases].filter(Boolean))],
    traits: [...new Set(traits)],
    style,                      // 她/他说话的样子，给提示词用
    closeness: clamp01(closeness),
    trust: clamp01(trust),
    lastSeen: 0
  };
}

export function identity({ selfName = '我', persons = [] } = {}) {
  const list = persons.map((p) => person(p));
  const self = list.find((p) => p.kind === 'self') || person({ name: selfName, kind: 'self', closeness: 1, trust: 1 });
  return { self, persons: list.filter((p) => p.id !== self.id) };
}

export function mentions(text, p) {
  if (!p) return 0;
  const s = String(text || '');
  let n = 0;
  for (const a of p.aliases) {
    if (!a) continue;
    const hits = s.split(a).length - 1;
    n += hits;
  }
  return n;
}

// 自我/朋友参照：提到自己或亲近的人，这条记忆更容易被编码得深。
// 返回 0~0.25 的重要度加成。
export function referenceBoost(text, id, { closeThreshold = 0.6 } = {}) {
  let boost = 0;
  if (mentions(text, id.self) > 0) boost += 0.2;
  for (const p of id.persons) {
    if (p.closeness < closeThreshold) continue;
    if (mentions(text, p) > 0) boost += 0.12 * p.closeness;
  }
  return Math.min(0.25, boost);
}

// 一条记忆该挂在谁身上
export function peopleIn(text, id) {
  const out = [];
  if (mentions(text, id.self) > 0) out.push(id.self.id);
  for (const p of id.persons) if (mentions(text, p) > 0) out.push(p.id);
  return [...new Set(out)];
}

function clamp01(v) { return Math.min(1, Math.max(0, Number(v) || 0)); }
