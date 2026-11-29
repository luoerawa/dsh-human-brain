# 发布清单

- [x] `npm test` 全过（80 个，含 20 轮长程测试）
- [x] `npm pack --dry-run` 含 src / bin / viewer / locale / icon / 补丁
- [x] LICENSE（MIT）、README、CONTRIBUTING、CHANGELOG
- [x] DSH bundle 元数据与 `/x-human-brain` 路由
- [x] 3D 脑、关系图、时间线
- [x] 导出/导入
- [ ] 推 GitHub（需要账号或 token）
- [ ] DSH `install_bundle`（需要安装权限）

## 推 GitHub

```bash
git remote add origin git@github.com:<你的账号>/human-brain.git
git branch -M main
git push -u origin main
```

## 发布 npm（可选）

```bash
npm publish --access public
```
