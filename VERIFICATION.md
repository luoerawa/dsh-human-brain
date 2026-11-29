# 验收记录

日期：2026-11-17

## 测试

```bash
node --test
# tests 80 / pass 80 / fail 0
```

含 20 轮长程对话：`test/longrun.test.js`（中途睡眠、重启会话、记忆与人格检查）。

## 运行

- HTTP：`http://127.0.0.1:8137/status` → 200
- 3D 脑：`/viewer/` → 200
- 关系图：`/viewer/relations` → 200
- 时间线：`/viewer/timeline` → 200
- 数据：`/graph`、`/relations`、`/timeline`、`/export` → 200
- 洛璃代理：`/api/luoli/hbview`、`/api/luoli/hb/status` → 200

## 交付

- 80 个测试、20 轮长程
- 命令行、HTTP 服务、DSH bundle（4 个工具）
- 记忆管理、导出/导入、自动睡眠
- 3D / 关系图 / 时间线
- MIT、README、CONTRIBUTING、CHANGELOG、RELEASE

## 已知边界

- 推 GitHub 需要账号或 token；
- DSH `install_bundle` 需要安装权限；
- 3D 页面没有在真实浏览器里做逐像素验收，只验证了路由和脚本语法。
