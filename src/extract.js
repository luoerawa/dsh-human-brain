// 事实抽取：先分清“这是陈述、提问、玩笑还是设想”，再决定记不记。
// 目的是少把反问、段子、假设记成事实。

const QUESTION = /[?？]|(吗|呢|什么|怎么|为什么|哪|谁|多少|是不是|有没有)\s*$/;
const JOKE = /(哈哈|嘿嘿|笑死|开玩笑|逗你|狗头|doge|草|乐死|绷不住)/i;
const HYPOTHETICAL = /(如果|假如|要是|万一|梦到|梦见|幻想|想象|假设)/;
const PROMISE = /(答应|说好|约好|保证|一定|下次带|改天带)/;
const FACT = /(我叫|我喜欢|我讨厌|我不吃|我习惯|我住在|我养了|喜欢|讨厌|爱吃|不吃|习惯|住在|养了|是|有)/;
const EVENT = /(今天|昨天|刚才|明天|周末|上次|那天|刚刚|现在)/;
const FUTURE = /(明天|周末|下次|改天|以后|将来)/;

export function classifyUtterance(text) {
  const t = String(text || '').trim();
  if (!t) return { kind: 'empty', remember: false, confidence: 0, reason: '空的' };
  if (QUESTION.test(t)) return { kind: 'question', remember: false, confidence: 0.1, reason: '问句' };
  if (JOKE.test(t)) return { kind: 'joke', remember: false, confidence: 0.2, reason: '像玩笑/玩梗' };
  if (HYPOTHETICAL.test(t) && !PROMISE.test(t)) return { kind: 'hypothetical', remember: false, confidence: 0.2, reason: '假设或梦' };
  if (PROMISE.test(t) && FUTURE.test(t)) return { kind: 'promise', remember: true, confidence: 0.8, reason: '未来的约定' };
  if (FACT.test(t) && !FUTURE.test(t)) return { kind: 'fact', remember: true, confidence: 0.7, reason: '偏好/身份/状态' };
  if (EVENT.test(t) && !FUTURE.test(t)) return { kind: 'event', remember: true, confidence: 0.6, reason: '发生的事' };
  return { kind: 'chitchat', remember: false, confidence: 0.2, reason: '闲聊' };
}

export function extractMemory(text, { personId = '', now = Date.now() } = {}) {
  const c = classifyUtterance(text);
  if (!c.remember) return null;
  return {
    text: String(text).trim(),
    kind: c.kind,
    importance: c.kind === 'promise' ? 0.85 : c.kind === 'fact' ? 0.7 : 0.55,
    people: personId ? [personId] : [],
    reason: c.reason,
    confidence: c.confidence
  };
}
