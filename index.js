// DSH Host 插件：把 human-brain 挂到 DSH Web 服务的 /x-human-brain 下。
import os from 'node:os';
import path from 'node:path';
import { createBrain } from './src/brain.js';
import { identity, person } from './src/persona.js';
import { createCore } from './src/core.js';
import { createHandler } from './src/http-handler.js';

export const inject = ['webServer', 'tools'];
export const name = 'human-brain';


/** 远端模式：不落本地盘，所有读写都去手机那份大脑 */
function makeRemote({ base, key }) {
  const H = { 'content-type': 'application/json', 'x-hb-key': key || '' };
  const call = async (path, init = {}) => {
    const r = await fetch(base.replace(/\/+$/, '') + path, { ...init, headers: { ...H, ...(init.headers || {}) } });
    const t = await r.text();
    let j = {}; try { j = JSON.parse(t); } catch { j = { raw: t }; }
    if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
    return j;
  };
  return {
    remember: async (m) => { const j = await call('/remember', { method: 'POST', body: JSON.stringify(m) }); return j.memory || j; },
    recall: async (q) => { const j = await call('/recall?q=' + encodeURIComponent(q)); return j.rows || []; },
    learn: async (m) => { const j = await call('/learn', { method: 'POST', body: JSON.stringify(m) }); return j.memory || j; },
    reminders: async () => { const j = await call('/reminders'); return j.rows || []; },
    think: (q) => call('/think?q=' + encodeURIComponent(q))
  };
}

export function apply(ctx, config = {}) {
  const home = config.home || process.env.HUMAN_BRAIN_HOME || path.join(os.homedir(), '.dsh', 'human-brain');
  const file = path.join(home, 'brain.jsonl');
  const id = identity({
    selfName: config.selfName || '她',
    persons: (config.persons || [{ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }]).map((p) => person(p))
  });
  const core = createCore({
    name: config.selfName || '她',
    values: config.values || [],
    boundaries: config.boundaries || [],
    voice: config.voice || '短句，口语',
    attachment: config.attachment || '',
    relationship: config.relationship || {}
  });
  const remote = (config.remote && config.remote.base) ? makeRemote(config.remote) : null;
  let brain = remote ? remote : createBrain({ file, identity: id, core });
  const handler = remote ? null : createHandler({ brain, token: config.token || process.env.BRAIN_TOKEN || '' });
  if (handler) ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: '/x-human-brain', handler }),
    'human-brain: /x-human-brain 路由'
  );

  // ── 可选：把记忆接到一台远端 DSH 服务上（同一份脑，多端共用）──
  // 只在设置了 DSH_BRAIN_URL 时启用；默认完全本地，不依赖网络。
  if (!remote && process.env.DSH_BRAIN_URL) {
    const BASE = process.env.DSH_BRAIN_URL.replace(/\/+$/, '');
    const ME = process.env.DSH_BRAIN_WHO || id || 'owner';
    const call = async (path, init) => {
      const r = await fetch(BASE + path, { ...init, headers: { 'content-type': 'application/json', ...(init && init.headers) } });
      const t = await r.text();
      if (!r.ok) throw new Error(t.slice(0, 80));
      return JSON.parse(t);
    };
    const local = brain;
    brain = new Proxy(local, {
      get(t, k) {
        if (k === 'remember') {
          return async (input) => {
            try {
              const text = String((input && input.text) || '');
              if (text.length < 3) return local.remember(input);
              await call('/api/luoli/brain/event', { method: 'POST', body: JSON.stringify({ owner: ME, who: ME, kind: (input && input.kind) || 'event', text, tags: ((input && input.tags) || []), imp: Number(input && input.importance) || 0.5 }) });
              return { text };
            } catch { return local.remember(input); }
          };
        }
        if (k === 'recall') {
          return async (q, opts = {}) => {
            try {
              const j = await call('/api/luoli/brain/recall?who=' + encodeURIComponent(ME) + '&q=' + encodeURIComponent(String(q || '')));
              const rows = j.rows || [];
              return rows.slice(0, Number(opts.limit) || 6).map((n) => ({ text: n.text, at: n.at, r: n.r }));
            } catch { return local.recall(q, opts); }
          };
        }
        if (k === 'think') {
          return async (q) => {
            const rows = await brain.recall(q, { limit: 5 });
            return { confidence: rows.length ? 0.6 : 0.1, feeling: rows.length ? '这边记着。' : '想不起来。', evidence: rows };
          };
        }
        return t[k];
      }
    });
  }

  // 给 Agent 的工具：记、想、回忆、提醒
  const toolDefs = [
    {
      name: 'brain_remember',
      description: '把一件值得记住的事写进长期记忆。重要的事、承诺、关于对方偏好的事用它。',
      parameters: { type: 'object', additionalProperties: false, properties: {
        text: { type: 'string', description: '要记住的原话或一句话' },
        kind: { type: 'string', enum: ['event', 'fact', 'promise', 'feeling'], description: '记忆类型' },
        importance: { type: 'number', description: '重要度 0~1，省略用默认' },
        about: { type: 'string', description: '这条记忆关于谁（人物名或 id），省略就是不知道' },
        audience: { type: 'string', description: '谁能看：all＝都可以；或写人名，多个用逗号。默认 all' },
        by: { type: 'string', description: '谁讲的（人物名），省略就当是自己看到的' }
      }, required: ['text'] },
      output: { schema: { type: 'object', additionalProperties: true }, render: (a, v) => [{ type: 'text', text: '记住：' + (v.memory?.text || '') }] },
      execute: async (args) => {
        const about = String(args.about || '').trim();
        const aud = String(args.audience || 'all').trim();
        const audience = (!aud || aud === 'all') ? 'all' : aud.split(/[,，、\s]+/).filter(Boolean);
        return { memory: await brain.remember({
          text: String(args.text || ''),
          kind: args.kind || 'event',
          importance: Number(args.importance) || 0.6,
          about: about ? [about] : [],
          by: String(args.by || ''),
          audience
        }) };
      }
    },
    {
      name: 'brain_learn',
      description: '把一件「她会做的事」记成程序性记忆（技能）：会弹口琴、会做蛋炒饭、会走某条路。这种记忆不会像聊天细节那样掉，问“怎么做”时优先想起。',
      parameters: { type: 'object', additionalProperties: false, properties: {
        text: { type: 'string', description: '一句话，比如「会吹口琴」' },
        importance: { type: 'number', description: '重要度 0~1，省略 0.6' }
      }, required: ['text'] },
      output: { schema: { type: 'object', additionalProperties: true }, render: (a, v) => [{ type: 'text', text: '学会了：' + (v.memory?.text || '') }] },
      execute: async (args) => ({ memory: await brain.learn({ text: String(args.text || ''), importance: Number(args.importance) || 0.6 }) })
    },
    {
      name: 'brain_recall',
      description: '按关键词从长期记忆里回想；会带出相关联的旧事，并顺手复习。',
      parameters: { type: 'object', additionalProperties: false, properties: {
        query: { type: 'string', description: '关键词或一句话' },
        limit: { type: 'number', description: '最多几条' },
        viewer: { type: 'string', description: '按谁的眼睛看：只出这个人有权限的记忆' },
        about: { type: 'string', description: '只看关于这个人的' },
        knowsAbout: { type: 'string', description: '查「谁知道这个人什么事」，格式「A|<谁问的>」，例如「爹地|洛璃」' }
      }, required: ['query'] },
      output: { schema: { type: 'object', additionalProperties: true }, render: (a, v) => [{ type: 'text', text: (v.rows || []).map((m) => '- ' + m.text).join('\n') || '没想起来。' }] },
      execute: async (args) => {
        const ka = String(args.knowsAbout || '');
        if (ka.includes('|')) {
          const [subject, asker] = ka.split('|').map((x) => x.trim());
          const rows = brain.knowsAbout(subject, asker, {}).slice(0, Number(args.limit) || 8);
          return { rows, mode: 'knowsAbout', subject, asker };
        }
        return { rows: await brain.recall(String(args.query || ''), {
          limit: Number(args.limit) || 5,
          viewer: String(args.viewer || '') || undefined,
          about: String(args.about || '') || undefined
        }) };
      }
    },
    {
      name: 'brain_think',
      description: '基于记忆判断自己知不知道；不确定会明说，不硬编。',
      parameters: { type: 'object', additionalProperties: false, properties: { question: { type: 'string', description: '要判断的问题' } }, required: ['question'] },
      output: { schema: { type: 'object', additionalProperties: true }, render: (a, v) => [{ type: 'text', text: '把握 ' + Math.round((v.confidence || 0) * 100) + '% · ' + (v.feeling || '') }] },
      execute: async (args) => brain.think(String(args.question || ''))
    },
    {
      name: 'brain_reminders',
      description: '看看有没有到点或快到的承诺。',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
      output: { schema: { type: 'object', additionalProperties: true }, render: (a, v) => [{ type: 'text', text: (v.rows || []).map((r) => '- ' + r.text).join('\n') || '没有要提醒的。' }] },
      execute: async () => ({ rows: await brain.reminders() })
    }
  ];
  try {
    for (const def of toolDefs) {
      ctx.effect(() => ctx.tools.register(def), 'human-brain: ' + def.name);
    }
  } catch (e) { try { console.log('[human-brain] tools 注册失败：' + e.message); } catch {} }

  try { console.log('[human-brain] mounted at /x-human-brain'); } catch {}
  return brain;
}
