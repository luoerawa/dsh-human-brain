// 和聊天接起来：把一场对话里值得留的东西写进脑，再把“她记得的”拼回提示词。

import { appraise } from './affect.js';
import { extractMemory } from './extract.js';


export function recordExchange(brain, { userText = '', replyText = '', personId = '', now = Date.now() } = {}) {
  const out = { remembered: [], felt: null, heard: null };
  out.heard = brain.hear(userText, { at: now });
  const emo = appraise(userText);
  const cand = extractMemory(userText, { personId, now });
  if (cand) {
    out.remembered.push(brain.remember({ ...cand, emotion: emo.valence, createdAt: now }));
  }
  // 情绪重的一刻，单独记成“感受”，不是流水账
  const CUE = /(想哭|哭|心疼|感动|谢谢|开心|难过|害怕|想你|撑不住)/;
  if (Math.abs(emo.valence) > 0.3 || Math.abs(emo.arousal) > 0.5 || (CUE.test(userText) && userText.length > 8)) {
    out.felt = brain.feel({
      text: userText,
      meaning: emo.valence > 0 ? '这句话让我心里暖了一下' : '这句话让我有点在意',
      valence: emo.valence,
      arousal: emo.arousal,
      person: personId,
      createdAt: now
    });
  }
  return out;
}

export function contextFor(brain, { query = '', personId = '', recallLimit = 5, budget = 1400 } = {}) {
  const core = brain.coreContext(budget);
  const lines = [];
  if (query) {
    for (const m of brain.recall(query, { limit: recallLimit })) lines.push('- ' + String(m.text || '').slice(0, 120));
  }
  const social = personId ? brain.social(personId) : '';
  return [core, social, lines.length ? '【相关的记忆】\n' + lines.join('\n') : ''].filter(Boolean).join('\n\n');
}
