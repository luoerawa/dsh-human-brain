# 变更

## 0.1.4（2026-11-22）

- **程序性记忆（会做的事）单独分层**：`brain.learn()` 写入 `layer='procedural'`、`kind='skill'`；这类记忆衰减很慢（一年后 ≥0.85），问「怎么做/会不会」时优先被取到；`brain.skills()` 列出她会的事，HTTP 加了 `/learn`、`/skills`，插件加了 `brain_learn` 工具。依据：Squire 2004（程序性记忆不依赖海马）。
- 测试：新增 `procedural`（3），全套 108 个用例通过。


## 0.1.3（2026-11-22）

- **来源监控落到数据上**：`newMemory()` 之前根本没把 `source`/`credibility` 写进对象（析构了），0.1.3 起真的保存。依据：Johnson, Hashtroudi & Lindsay 1993。
- **情绪唤醒 → 细节易损**：`|emotion| ≥ 0.7` 自动标 `detailLossy`，回答时降置信并明说「细节记不准」。依据：McGaugh 2004 / Christianson 1992。
- **反复追问 → 自己开始不确定**：同一记忆被问 ≥3 次标 `uncertain` + 原因；`deliberate()` 对 `uncertain`/`detailLossy` 的记忆降 0.12/条置信度。依据：Loftus & Palmer 1974。
- 测试：新增 `source-uncertain`（5），全套 105 个用例通过。


## 0.1.2（2026-11-22）

- **FSRS 式可提取性**：新增 `stability` / `difficulty` 两个状态量；`retention()` 对已长稳定度的记忆走 `R=(1+F·t/S)^(-D)`，旧记忆仍走艾宾浩斯表。复习（`reinforce`）与睡眠重放（`replay`）都会长稳定度，且**相对增益递减**。依据：Wozniak & Gorzelanczyk 1994 / FSRS（见 docs/人脑依据.md 五）。
- **睡眠重放排序**：优先级加入「两天内新事」加成，并改成贪心挑选（跟已选越像越靠后），避免同话题刷满。依据：Wilson & McNaughton 1994；Rasch & Born 2013。
- 测试：新增 `fsrs`（5）与 `replay-diversity`（3），全套 100 个用例通过。


## 0.1.1（2026-11-22）

按认知科学依据修的两处（依据见 `docs/人脑依据.md`）：

- **遗忘曲线补长期尾部**：艾宾浩斯只测到 31 天，原来 31 天后走平在 0.21；现在按幂律继续缓降（`K_TAIL=0.12`，地板 0.03）。依据：Ebbinghaus 1885 / Murre & Dros 2015。
- **提取引发遗忘（RIF）**：想起 A 会抑制同话题落选的 B（`inhibited` 计数 + `inhibitedAt`），抑制随时间每小时消退一档，`pinned` 不受抑制。依据：Anderson, Bjork & Bjork 1994。
- 测试：新增 `decay-tail` / `rif` 两组；修掉一个**只在夜里跑才会失败**的提醒用例（改用固定白天时刻）。


## 0.1.0

- 分层记忆：感觉缓冲 / 工作记忆 / 长期记忆
- 艾宾浩斯遗忘曲线，重要度、情绪、复习放慢遗忘
- 回忆强化、差序联想、主动遗忘、检索干扰
- 反思、模型摘要巩固、睡眠回放、情绪脱钩
- 叙事自我、关系锚点、社交猜测、冲突修正
- 时间线、关系图、3D 脑形视图、记忆管理
- 命令行、HTTP 服务、DSH bundle、导出/导入

## 0.2.0

**多主体记忆：一条记忆知道「关于谁、谁讲的、谁能看」。**

- 新增 `src/multi.js`：人物实体（别名合并）、可见性（白名单/公开）、事实有效期、关系履历
- 记忆结构增加 `about / by / audience / validFrom / validTo / place`（向后兼容）
- `brain.recall` 支持 `viewer` / `about` 过滤
- 新增 `brain.viewOf(人)`、`brain.knowsAbout(主体, 问的人)`
- 工具参数：`brain_remember` 增加 `about/audience/by`；`brain_recall` 增加 `viewer/about/knowsAbout`
- 测试：新增 multi / multi-brain 两组，全套 118 条通过
