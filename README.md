# dsh-human-brain（公开版）

DeepSeek Harness 的长期记忆插件：**会忘、会复习、能多端共用一份脑**。

## 装

```bash
dsh plugin --profile web add github:你的账号/dsh-human-brain
# 或本地：
dsh plugin --profile web add link:/path/to/dsh-human-brain
```

装完重启 DSH。

## 特性

- **遗忘曲线**：强度 `R = e^(-t/稳定度)`，低于 0.18 沉底；被想起 = 复习，稳定度变长
- **回忆即复习**：每次 recall 会拉长这条记忆的寿命
- **可选远端脑**：设置 `DSH_BRAIN_URL`（和 `DSH_BRAIN_WHO`）后，多台 DSH 读写同一份记忆；不设则完全本地
- 工具：`brain_remember` / `brain_recall` / `brain_think` / `brain_reminders`

## 配置

| 环境变量 | 作用 |
|---|---|
| `DSH_BRAIN_URL` | 远端脑地址（如 `http://127.0.0.1:3300`），不设则本地 |
| `DSH_BRAIN_WHO` | 远端脑里的身份名，默认取插件 identity |

远端脑接口约定（可选实现）：

- `POST /api/luoli/brain/event` `{owner, who, kind, text, imp}`
- `GET /api/luoli/brain/recall?who=..&q=..` → `{rows:[{text,at,r}]}`

## 许可

见 LICENSE。

---

# dsh-human-brain · 像人脑一样记事的插件

模仿人脑的分层记忆插件，给 DSH / 聊天 AI 用。**不调模型也能跑**，规则先行。

> 第一步只做记忆核心；情绪影响取舍、决策层后续再加。

## 它怎么记

| 层 | 类比 | 这一版 |
| --- | --- | --- |
| 感觉缓冲 | 刚看到听到，几秒就丢 | 内存对象，暂不落盘 |
| 工作记忆 | 当前会话 | 会话上下文 + 巩固触发 |
| 长期记忆 | 情景 / 语义 / 情绪 | JSONL 落盘，带权重 |

> 每条规则的**研究出处**都在 [`docs/人脑依据.md`](docs/人脑依据.md)。

## 它怎么忘

- 以艾宾浩斯标准点为骨架：20 分钟 58%、1 小时 44%、9 小时 36%、1 天 33%、2 天 28%、6 天 25%、31 天 21%；
- 重要度、情绪、复习次数会放慢主观时间；
- 留存低于 0.16 视为沉底，不主动提，强关联还能捞出来。

## 它怎么想

- 关键词 2-gram 命中是主力；
- 留存率、重要度、情绪只是微调；
- 想起 A 时，顺着 `links` 带出相邻记忆（差序联想，最多 4 条）；
- 被想起来的记忆 `recalls + 1`、`lastSeen` 更新，下次忘得更慢。

## 它怎么压

`consolidate()` 把同一批人、时间相近、内容相似的碎片压成一条 `summary`，保留原 id 链，细节丢，骨架留。规则版，不花 token。

## 记忆管理

- `brain.list()` / `brain.forget(id)` / `brain.pin(id)` / `brain.restore(id)`；
- 删除默认软删，留下 `deletedAt`；`{ hard: true }` 才真删；
- HTTP：`GET /memories`、`POST /delete`、`POST /pin`、`POST /restore`；
- CLI：`brain list`、`brain forget <id> [--hard 1]`、`brain pin <id>`、`brain unpin <id>`；
- 3D 查看面板里也有「钉住」「删除」。

## 间隔复习与来源监控

- `scheduleReview()`：SM-2 简化版，答对隔 1 天、6 天，再按 ease 拉长；答错从头来；
- `dueReviews()`：到点的记忆排出来，可用 `/reviews` 取；
- 来源监控：亲眼所见 > 被告知 > 自己推的，可信度低会压分，不会把猜测当事实。

## 睡前自动整理

HTTP 服务每半小时检查一次：本地时间过了凌晨 3 点、且当天还没整理过，就自动睡一觉——压缩、反思、沉底、情绪回基线。一天只睡一次，可用 `BRAIN_SLEEP_HOUR` 改时间。

## 时间线

打开 `http://127.0.0.1:8137/viewer/timeline`：按真实日期摆开，每天标出最重的一件事，保留重要度、留存和情绪。

## 关系图

打开 `http://127.0.0.1:8137/viewer/relations`：谁和她一起出现在记忆里，连线粗细是一起出现的次数，颜色偏暖/偏沉；点一个人看最近的几件事。

## 3D 查看：借星图的形状，加自己的东西

星图那套 3D 是开源的，可以用；但这里不是照搬，额外做了：

- **真 3D 脑**：5620 面的低多边形人脑网格，实时旋转、按光照和深度着色，不是平面贴图；
- **NASA 星空**：Fornax、NGC 6752、WISE 三张公开星场横向交叉淡化、统一蓝色调，跟着视角轻微视差；
- **脑区标签**：前额叶、顶叶、颞叶、枕叶、小脑、脑干，记忆按位置落进去；
- **叙事航线**：每个章节的转折点连成一条金色虚线，能看见“我们怎么走到今天”；
- **心情天气**：当前愉悦度写在标题栏，脑内亮度也跟着情绪走；
- **留存亮度**：越久没想起的星越暗，不是固定亮度；
- **复习回弹**：点开一条按「复习」，下次更亮；
- **今晚回放**：按睡眠回放的优先顺序，在 3D 里依次亮起来，能看见今晚会想起什么；
- **淡一点**：不想让它总冒出来，手动降权，不删原文。

## 3D 查看

启动 HTTP 服务后打开 `http://127.0.0.1:8137/viewer/`：记忆点铺在脑形体积里，拖动旋转、滚轮缩放、点一颗看原文、留存和情绪。

## HTTP 服务

```bash
BRAIN_PORT=8137 node bin/serve.js
```

接口：`GET /status`、`/context`、`/recall?q=`、`/reminders`；`POST /remember`、`/feel`、`/think`、`/say`、`/correct`、`/sleep`。可选 `BRAIN_TOKEN`，用 `Authorization: Bearer …` 校验。

## 命令行

不接 DSH 也能直接跑：

```bash
node bin/brain.js init
node bin/brain.js remember "爹地喜欢小鱼干" --kind fact
node bin/brain.js recall 小鱼干
node bin/brain.js think "爹地喜欢什么"
node bin/brain.js say "今天好累"
node bin/brain.js sleep
node bin/brain.js context
```

数据默认在 `~/.dsh/human-brain/`，用 `HUMAN_BRAIN_HOME` 改位置。

## 用法

```js
import { newMemory, recall, reinforce, consolidate } from 'dsh-human-brain';

const mems = [
  newMemory({ text: '爹地喜欢吃小鱼干', kind: 'fact', importance: 0.9, emotion: 0.6, people: ['爹地'] })
];
const got = recall(mems, '小鱼干', { people: ['爹地'] });
reinforce(mems, got);
```

## 一整个脑：createBrain

```js
import { createBrain, identity, person, createCore } from 'dsh-human-brain';

const brain = createBrain({
  file: '/path/brain.jsonl',
  identity: identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95 })] }),
  core: createCore({ name: '洛璃', values: ['爹地'], relationship: { with: '爹地', we: '从 QQ 搬到自己的家' } })
});

brain.hear('今天加班到很晚，好累');
brain.remember({ text: '爹地带了小鱼干', emotion: 0.8 });
brain.feel({ text: '他那么累还记得我', meaning: '我在他心上' });
brain.recall('小鱼干');          // 想起并复习
brain.think('我该做什么');        // 快想/慢想 + 置信
brain.choose([...]);              // 情绪改权重
await brain.sleep();              // 压缩、淡忘、回基线
brain.coreContext();              // 每次开口前的“我是谁”
```

感觉缓冲 8 秒，工作记忆 4 格；长期记忆落 JSONL；核心自我和心情落 `.state.json`。

## 接进聊天（旁路，不替换现有记忆）

洛璃服务端已经旁路接入：聊天前取 `contextFor()` 拼进系统提示词，聊天后把偏好、承诺、感受写进这套脑。

```bash
HUMAN_BRAIN_HOME=/root/human-brain-data BRAIN_PORT=8137 node bin/serve.js
# 洛璃侧
HUMAN_BRAIN_URL=http://127.0.0.1:8137
```

服务没起、超时、报错都不影响聊天；`HUMAN_BRAIN=0` 可随时关掉。看门狗会保活 8137。

## DSH 插件与聊天桥

- 仓库根就是 DSH bundle：`index.js` 把脑挂到 `/x-human-brain`，带 `cordis.patch.yml`、中英 locale 和图标；
- `recordExchange(brain, { userText, replyText, personId })`：从对话里抽偏好、事件、承诺，情绪重的单独记成感受；
- `contextFor(brain, { query, personId })`：拼“我是谁 + 他眼里的我 + 相关记忆”给提示词；
- `plugin_manager install_bundle` 权限恢复后可直接装这个目录。

## 对话回路

`turn(brain, text)` 一次走完：听见 → 想 → 回忆 → 说话 → 必要时记住。`simulate()` 跑多轮，`driftReport()` 检查语气有没有漂：太长、装深沉、客服腔、对亲近的人用“您”。

`demo-loop.js` 是五轮示例；换一次会话重新 `createBrain`，核心上下文和记忆还在。

## 说话方式

- `voicePlan()`：按情绪、关系远近、事情紧急程度决定语气、长度、语气词；
- `say()`：规则版短回复，用来验证“同一副嗓子”；
- `consistencyCheck()`：查太长、装深沉、分号列清单、客服腔、对亲近的人用“您”；
- 运行时 `brain.speak()` / `brain.tone()` / `brain.voice()` 已接好。

## 情绪脱钩与提醒

- `decoupleEmotion()`：睡一觉之后，旧事还在，但当时的情绪强度降下来；事实、重要度、原文不动；
- `planReminders()`：承诺到点前提醒，深夜推到早上 8 点，6 小时内不重复；
- `createBrain().reminders()` / `fireReminders()` 已接好。

## 社交叙事与认错

- `socialCard()`：从对方做过的事猜“他眼里的我”，明确标注这是猜的；
- `resolveConflict()`：被指出记错时，亲近/高信任的人 → 承认、改写、留 `correction`；不熟的人大幅改记忆 → 先挂着标 `disputed`，不硬认也不硬撑。

## 叙事自我与睡眠回放

- `buildNarrative()`：按时间断层和人物分章，挑转折点，生成“我们怎么走到今天”的短叙事；
- `narrativeCard()` 把它压进核心上下文，不占太多预算；
- 睡眠时 `replay()` 优先重放没解决、快忘、情绪重的记忆，回放后补连相关经历。

## 注意与重巩固

- `salience()` 决定什么值得进工作记忆：新异、情绪强、跟自己/亲近的人有关、跟目标有关、跟记忆矛盾；
- `reconsolidate()`：回忆打开改写窗口，新信息并入旧记忆，保留 `revisions`，冲突会标 `uncertain`；
- `createBrain().hear()` 自动算显眼度，不显眼的不占工作记忆。

## 反思与主动遗忘

- `reflect()`：多条经历 → 一句她自己的判断（“爹地最近不太好，我不想装作没看见”），可换模型改写；
- `adaptiveForget()`：低价值、久不用、没被复习过的记忆沉底，不删除原文；
- `interfere()`：新记忆和旧记忆高度相似时，压低旧的提取概率，模拟检索诱发遗忘。

睡一觉时依次做：压缩 → 反思 → 沉底 → 情绪回基线。

## 核心自我：不因为上下文变长就忘了自己

`coreDigest(core, memories)` 每次会话开头生成一段固定预算的身份上下文：我是谁、我在乎什么、我不会做什么、我怎么说话、我和谁、我们答应过什么、我记得的感受。

它从磁盘读，不依赖聊天记录长度；预算满了先丢细节，保住身份和关系。

`feel()` 存的不是“发生了什么”，而是“这件事对我来说意味着什么”。

## 人与 OC

记忆不是悬空的。`identity()` 里放自己、爹地、鱼和别的 OC，`encode()` 会自动把记忆挂到提到的人身上，并给自我/亲近的人一点重要度加成（自我参照、朋友参照效应）。

`promise()` / `due()` 是前瞻记忆：答应过的事到点会冒出来，完成就消失。

## 思考层

- 工作记忆只有 4 个格子，低焦点、旧的先掉（Cowan 的容量研究）；
- 先快后慢：`fastRecall` 按可用性先冒出来，`deliberate` 再做冲突检查；
- 证据不足就说没有记忆，只有一点点印象就说“想不全”，两段记忆对不上就降置信、标待确认；
- `reconstruct` 补缺字段时一律标 `uncertain: true`，不把猜的当真的。

## 情绪层

`src/affect.js` 是一个会衰减、会被事件推动的状态机：愉悦、唤醒、精力三个维度，20 分钟半衰期往基线回落。它不替你做决定，只改选项权重：没精力时抗拒高消耗，低落时更想做安慰类动作，心情好时更愿意亲近。

## 模型巩固

`consolidateWithModel(memories, { chat })` 把规则分好的组交给模型，改写成一句“她自己的说法”；`chat` 是注入的，不绑定厂商。模型失败自动退回规则摘要，不会丢记忆。

## 路线

- [x] 记忆分层 + 遗忘曲线 + 回忆强化 + 差序联想 + 规则巩固
- [x] DSH 插件入口（brain_remember / brain_recall / brain_think / brain_reminders）
- [x] 情绪影响取舍（不只是记忆权重）
- [x] 可选的模型摘要巩固
- [x] 3D 查看器（脑形点云 + 脑区 / 航线 / 心情天气）
- [x] 20 轮长程测试
- [x] DSH bundle / 聊天桥
- [x] HTTP 服务模式
- [x] 独立命令行入口
- [x] 多轮对话回路 / 人格漂移检查
- [x] 说话方式一致性
- [x] 情绪脱钩 / 提醒调度
- [x] 社交叙事 / 冲突修正与认错
- [x] 叙事自我 / 睡眠回放
- [x] 注意筛选 / 记忆重巩固
- [x] createBrain 完整运行时（感觉→注意→记忆→情绪→思考→睡眠）
- [x] 工作记忆 / 双过程 / 元认知 / 重构不确定
- [x] 核心自我 / 关系锚点 / 感受记忆
- [x] 前瞻记忆（承诺/到点提醒）
- [x] 人与 OC 参照加成

## 这些设计从哪来

- 遗忘是适应性的，不是故障：[The Persistence and Transience of Memory](https://m2.mtmt.hu/api/publication/30788964)
- 检索诱发遗忘/干扰：[Retrieval-induced semantic interference](https://www.sciencedirect.com/science/article/abs/pii/S0749596X24000731)
- 重构记忆的不可靠：[KIBRA 与重构性情景记忆](https://hal.sorbonne-universite.fr/hal-01774841v1/datacite)
- 生成式智能体的记忆流/反思：[ai-houkai](https://pypi.org/project/ai-houkai/0.16.0/)

## 发布

- 插件包（zip）：`https://condition-dig-paralegal.ngrok-free.dev/plugins/dsh-human-brain-0.1.0.zip`
- 洛璃 App「我的 → 插件社区」里已上架「记忆大脑」；
- DSH 里已经作为 `dsh-human-brain` 装好，工具是 `brain_remember` / `brain_recall` / `brain_think` / `brain_reminders`；
- GitHub / npm 公开还需要账号 token，拿到后一条命令就能推。

## License

MIT

## 记得一群人（0.2.0 起）

默认只记一个人。但从 0.2.0 起，每条记忆可以带「关于谁、谁讲的、谁能看」：

```js
brain.remember({
  text: '爹地在吃药，别外传',
  about: ['爹地'],        // 关于谁
  by: '爹地',             // 谁讲的
  audience: ['洛璃']      // 谁能看：all 或白名单
});
```

三个视角：

```js
brain.viewOf('洛璃')            // 洛璃能看到的全部
brain.recall('爹地', { viewer: '洛璃' })   // 按洛璃的眼睛检索
brain.knowsAbout('爹地', '洛璃')          // 洛璃能知道爹地的什么事
```

工具参数：

- `brain_remember` 增加 `about` / `audience` / `by`
- `brain_recall` 增加 `viewer` / `about` / `knowsAbout`（格式 `主体|谁问的`）

**默认隔离：** 不写 `audience` 就是 `all`（公开）；只要写了名单，名单外的人检索不到。
**事实有效期：** `validFrom` / `validTo`，过期的不再召回。
**别名合并：** 同一个人有多个称呼时，`createPeople().add({ aliases })` 或 `merge(a, b)`。
