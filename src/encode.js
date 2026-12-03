import { newMemory } from './store.js';
import { referenceBoost, peopleIn } from './persona.js';

// 编码：写进长期记忆之前，按“跟谁有关”加一点深度。
// 自我/亲近的人 → 记得更牢；这跟自我参照效应、朋友参照效应一致。
export function encode({ text, kind = 'event', layer = 'longterm', identity, importance = 0.5, emotion = 0, people = [], tags = [], pinned = false, createdAt = Date.now(), source = 'told', credibility = 0.7, about = [], by = '', audience = 'all', validFrom = null, validTo = null, place = '' }) {
  const mem = newMemory({ text, kind, layer, importance, emotion, people, tags, pinned, createdAt, source, credibility, about, by, audience, validFrom, validTo, place });
  if (identity) {
    const boost = referenceBoost(text, identity);
    mem.importance = Math.min(1, mem.importance + boost);
    mem.people = [...new Set([...(mem.people || []), ...peopleIn(text, identity)])];
    if (boost > 0) mem.tags = [...new Set([...(mem.tags || []), 'self-reference'])];
  }
  return mem;
}
