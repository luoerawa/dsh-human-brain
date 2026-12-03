// 一整个“脑”：感觉、注意、记忆、情绪、思考、睡眠巩固，共用一个实例。
// 不追求生理真实，追求行为上像：会忘、会累、会不确定、睡一觉会整理。

import fs from 'node:fs';
import { createStore } from './store.js';
import { encode } from './encode.js';
import { recall, reinforce } from './recall.js';
import { consolidate } from './consolidate.js';
import { consolidateWithModel } from './consolidate-llm.js';
import { DEFAULT_MOOD, appraise, decayMood, applyEvent, choose } from './affect.js';
import { identity as makeIdentity } from './persona.js';
import { createCore, coreDigest, feel } from './core.js';
import { promise as makePromise, due, complete } from './prospective.js';
import { workspace, deliberate } from './think.js';
import { salience, reconsolidate } from './attention.js';
import { reflectWithModel } from './reflect.js';
import { adaptiveForget, interfere } from './forget.js';
import { buildNarrative, narrativeCard } from './narrative.js';
import { replay, linkReplayed } from './replay.js';
import { socialCard } from './social.js';
import { resolveConflict } from './conflict.js';
import { decoupleEmotion } from './emotion-sleep.js';
import { scheduleReview, dueReviews } from './review.js';
import { planReminders, fireDue } from './scheduler.js';
import { say, consistencyCheck, voicePlan } from './speak.js';
import { listMemories, deleteMemory, setPinned, restoreMemory } from './manage.js';
import { exportBrain, importBrain } from './portable.js';
import { retention } from './decay.js';
import { recallFor, recallAbout, validAt, relationAt as relAt, relationHistory as relHist } from './multi.js';

export function createBrain({ file, identity, core, chat, now = Date.now() } = {}) {
  const store = createStore(file);
  const stateFile = file + '.state.json';
  const relFile = file + '.relations.json';
  const loadRel = () => { try { return JSON.parse(fs.readFileSync(relFile, 'utf8')); } catch { return []; } };
  const saveRel = (rows) => { try { fs.writeFileSync(relFile, JSON.stringify(rows, null, 1)); } catch {} };
  let relations = loadRel();
  let state = loadState();
  let memories = store.load();
  const id = identity || makeIdentity({ selfName: '我', persons: [] });
  const selfCore = core || createCore({ name: id.self.name });
  const mood = state.mood || { ...DEFAULT_MOOD };
  const ws = workspace({ capacity: 4 });
  let sensory = [];
  let lastDreamAt = state.lastDreamAt || 0;
  let settings = state.settings || { autoSleep: true, sleepHour: 3 };
  let story = state.narrative || null;

  function loadState() {
    try { return JSON.parse(fs.readFileSync(file + '.state.json', 'utf8')) || {}; } catch { return {}; }
  }
  function saveState() {
    try {
      fs.mkdirSync(requireDir(file), { recursive: true });
      fs.writeFileSync(stateFile, JSON.stringify({ mood, lastDreamAt, narrative: story, settings, updatedAt: Date.now() }));
    } catch {}
  }

  const brain = {
    identity: id,
    core: selfCore,
    get mood() { return mood; },
    get memories() { return memories; },

    // 听到/看到：先进入感觉缓冲，几秒内不处理就丢；注意到的才进工作记忆
    hear(text, { focus = null, at = Date.now() } = {}) {
      const sal = salience(text, { identity: id, recent: sensory.map((x) => x.text), memories });
      const f = focus === null ? sal.focus : focus;
      const item = { text: String(text || ''), at, emotion: appraise(text), salience: sal };
      sensory.push(item);
      sensory = sensory.filter((x) => at - x.at < 8000).slice(-8);
      if (f > 0.15) ws.add(item, { focus: f, at });
      Object.assign(mood, applyEvent(mood, text));
      return item;
    },

    // 记住：带自我/亲近参照加成
    remember(input) {
      const m = encode({ ...input, identity: id });
      memories.push(m);
      store.append(m);
      interfere(memories, m);
      store.rewrite(memories);
      return m;
    },

    // 学会一件事：程序性记忆（会做的事），不按情景记忆那样掉
    learn(input = {}) {
      const m = encode({
        ...input,
        kind: input.kind || 'skill',
        layer: 'procedural',
        importance: Math.max(0.6, Number(input.importance) || 0.6)
      });
      m.stability = Math.max(90, Number(input.stability) || 90);
      memories.push(m);
      store.append(m);
      store.rewrite(memories);
      return m;
    },

    // 她会的那些事
    skills({ limit = 50 } = {}) {
      return memories.filter((m) => m.layer === 'procedural').slice(-limit)
        .map((m) => ({ id: m.id, text: m.text, since: m.createdAt, stability: m.stability }));
    },

    // 感受：存“意味着什么”，不是流水账
    feel(input) {
      const m = feel({ ...input, person: input.person || (id.persons[0] && id.persons[0].id) || '' });
      memories.push(m);
      store.append(m);
      return m;
    },

    // 说话：同一副嗓子，按情绪和关系换语气
    speak(intent = 'reply', { personId = '', detail = '' } = {}) {
      const p = id.persons.find((x) => x.id === personId || x.name === personId) || id.persons[0] || null;
      return say(intent, { detail, mood, person: p });
    },
    tone(text, { personId = '' } = {}) {
      const p = id.persons.find((x) => x.id === personId || x.name === personId) || null;
      return consistencyCheck(text, { person: p });
    },
    voice({ personId = '', urgency = 0.3, intent = 'reply' } = {}) {
      const p = id.persons.find((x) => x.id === personId || x.name === personId) || null;
      return voicePlan({ mood, person: p, urgency, intent });
    },

    // 提醒：挑不吵人的时间，不重复
    reminders(now = Date.now()) { return planReminders(memories, { now }); },
    fireReminders(now = Date.now()) {
      const out = fireDue(this.reminders(now), memories, { now });
      if (out.length) store.rewrite(memories);
      return out;
    },

    // 淡化：不想让它总冒出来时，手动降权，不删
    fade(id, now = Date.now()) {
      const m = memories.find((x) => x.id === id);
      if (!m) return { ok: false, error: '没有这条记忆' };
      m.importance = Math.max(0.05, (m.importance || 0.5) - 0.15);
      m.fadedAt = now;
      m.lastSeen = m.lastSeen || now;
      store.rewrite(memories);
      return { ok: true, id, importance: Number(m.importance.toFixed(2)) };
    },

    // 设置：自动整理时间、开关
    get settings() { return { ...settings }; },
    setSettings(patch = {}) {
      if (patch.sleepHour !== undefined) settings.sleepHour = Math.max(0, Math.min(23, Number(patch.sleepHour) || 0));
      if (patch.autoSleep !== undefined) settings.autoSleep = Boolean(patch.autoSleep);
      saveState();
      return { ...settings };
    },
    // 清空：真删，先备份到 .bak 再清
    clear(now = Date.now()) {
      try {
        if (fs.existsSync(file)) {
          const bak = file + '.bak-' + now;
          fs.copyFileSync(file, bak);
        }
      } catch {}
      memories.length = 0;
      store.rewrite(memories);
      story = null;
      saveState();
      return { ok: true };
    },

    // 间隔复习：按 SM-2 排下一次
    review(id, quality = 4, now = Date.now()) {
      const m = memories.find((x) => x.id === id);
      if (!m) return { ok: false, error: '没有这条记忆' };
      const st = scheduleReview(m, quality, now);
      store.rewrite(memories);
      return { ok: true, id, ...st };
    },
    dueReviews(now = Date.now()) { return dueReviews(memories, { now }); },

    // 复习：手动让一条记忆回弹
    rehearse(id, now = Date.now()) {
      const m = memories.find((x) => x.id === id);
      if (!m) return { ok: false, error: '没有这条记忆' };
      m.recalls = (m.recalls || 0) + 1;
      m.lastSeen = now;
      m.importance = Math.min(1, (m.importance || 0.5) + 0.02);
      store.rewrite(memories);
      return { ok: true, id, recalls: m.recalls, retention: Number(retention(m, now).toFixed(2)) };
    },

    // 导出/导入：记忆能带走
    export() { return exportBrain(this); },
    import(data, opts = {}) { const r = importBrain(this, data, opts); store.rewrite(memories); return r; },

    // 记忆管理：看、删、钉、恢复
    list(opts = {}) { return listMemories(memories, opts); },
    forget(id, { hard = false } = {}) { const r = deleteMemory(memories, id, { hard }); store.rewrite(memories); return r; },
    pin(id, pinned = true) { const r = setPinned(memories, id, pinned); store.rewrite(memories); return r; },
    restore(id) { const r = restoreMemory(memories, id); store.rewrite(memories); return r; },

    // 别人眼里的我：只是猜，不是事实
    social(personId) { return socialCard(personId, memories); },

    // 被指出记错：信任够就承认并修正，不够就挂着
    correct(memoryId, correction, { challenger = '' } = {}) {
      const memory = memories.find((m) => m.id === memoryId);
      if (!memory) return { accepted: false, reply: '我找不到那条记忆。', memory: null };
      const out = resolveConflict(memory, correction, { challenger, identity: id });
      store.rewrite(memories);
      return out;
    },

    // 重巩固：想起来的时候，新信息可以改写旧记忆，但留痕
    reconsolidate(memory, addition, opts = {}) {
      const out = reconsolidate(memory, addition, opts);
      store.rewrite(memories);
      return out;
    },

    // 想起：回忆即复习
    recall(query, opts = {}) {
      const now = opts.now || Date.now();
      // 视角：viewer 给了就只看他能看的；about 给了就只看关于这个人的
      let pool = memories;
      if (opts.viewer) pool = pool.filter((m) => (m.audience == null || m.audience === 'all' || (Array.isArray(m.audience) && m.audience.includes(opts.viewer))));
      if (opts.about) pool = pool.filter((m) => (m.about || []).includes(opts.about));
      pool = pool.filter((m) => validAt(m, now));
      const got = recall(pool, query, { now, limit: opts.limit || 8, people: opts.people || id.persons.map((p) => p.id) });
      reinforce(memories, got, opts.now || Date.now());
      store.rewrite(memories);
      return got;
    },

    /** 记一条关系（谁和谁、什么关系、什么时候） */
    relate({ a, b, type, at = Date.now(), note = '' }) {
      if (!a || !b || !type) return null;
      const row = { a, b, type, at, note };
      relations.push(row); saveRel(relations);
      return row;
    },
    /** 某时刻他们是什么关系 */
    relationAt(a, b, at = Date.now()) { return relAt(relations, a, b, at); },
    /** 关系变化履历 */
    relationHistory(a, b) { return relHist(relations, a, b); },

    /** B 能知道 A 的什么（只出 A 的、且 B 有权限的） */
    knowsAbout(subjectId, askerId, { now = Date.now() } = {}) { return recallAbout(memories, subjectId, askerId, { now }); },
    /** 这个人的可见集合（不检索，只过滤） */
    viewOf(personId, { now = Date.now() } = {}) { return recallFor(memories, personId, { now }); },

    // 想：先快后慢，状态不好更保守
    think(question) {
      return deliberate({ question, memories, mood, workspace: ws });
    },

    // 选：情绪只改权重，不替你做决定
    choose(options) { return choose(options, mood); },

    // 承诺
    promise({ text, dueAt, person = '' }) {
      const m = makePromise({ text, dueAt, person });
      memories.push(m); store.append(m); return m;
    },
    due(now = Date.now()) { return due(memories, now); },
    done(memory) { complete(memory); store.rewrite(memories); return memory; },

    // 睡眠：压缩、淡忘、回基线。模型可用就模型摘要，不可用就规则。
    async sleep({ now: at = Date.now(), model = true } = {}) {
      const summaries = model && typeof chat === 'function'
        ? await consolidateWithModel(memories, { chat, now: at })
        : consolidate(memories, { now: at });
      const ids = new Set();
      for (const s of summaries) {
        memories.push(s); store.append(s);
        for (const idn of s.links || []) ids.add(idn);
      }
      for (const m of memories) if (ids.has(m.id)) m.consolidatedAt = at;
      // 睡眠回放：先强化没解决、快忘、情绪重的，再补连
      const rep = replay(memories, { now: at });
      linkReplayed(memories, rep.selected);
      // 反思：从多条经历里抽一句她自己的判断
      let insights = [];
      try {
        insights = await reflectWithModel(memories, { now: at, chat: typeof chat === 'function' ? chat : undefined });
        for (const ins of insights) { memories.push(ins); store.append(ins); }
      } catch {}
      // 主动遗忘：给重要的东西腾地方，但只沉底不删
      const forgotten = adaptiveForget(memories, { now: at });
      // 情绪脱钩：事还在，但不再被当时的情绪拽住
      const sobered = decoupleEmotion(memories, { now: at });
      // 情绪回到基线；精力睡回来
      Object.assign(mood, decayMood(mood, 8 * 60));
      mood.energy = Math.min(1, mood.energy + 0.3);
      lastDreamAt = at;
      story = buildNarrative(memories, { now: at });
      saveState();
      store.rewrite(memories);
      return { summaries, insights, replayed: rep.selected.length, forgotten: forgotten.length, sobered: sobered.length, mood: { ...mood } };
    },

    // 每次开口前读的身份上下文
    coreContext(budget = 1400) {
      const base = coreDigest(selfCore, memories, { budget });
      const card = story ? narrativeCard(story) : '';
      return card ? base + '\n\n' + card : base;
    },
    narrative() { return story || buildNarrative(memories); },

    // 状态：多少记忆、多少沉底、还剩多少精力
    status(now = Date.now()) {
      const sunk = memories.filter((m) => retention(m, now) < 0.16).length;
      return {
        memories: memories.length,
        sunk,
        mood: { ...mood },
        lastDreamAt,
        working: ws.contents().length,
        sensory: sensory.length
      };
    },

    saveMood() { saveState(); }
  };
  return brain;
}

function requireDir(file) {
  const p = String(file || '');
  const i = p.lastIndexOf('/');
  return i > 0 ? p.slice(0, i) : '.';
}
