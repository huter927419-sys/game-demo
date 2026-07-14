# 仙兵仙将 · Immortal Arms

Demo V1 — 气运 → 仙兵 → 仙将 → 自动演武

```bash
npm install
npm run dev
```

## 数据存储

玩家进度、仙兵成长、每日会话、战斗记录保存在 **SQLite**（`data/immortal-arms.sqlite`）。

图录数据（5 仙将 / 25 仙兵 / 40 招式）在首次启动时自动 seed 入库。

```bash
cp .env.example .env.local   # 可选
npm run dev                  # 前端 + 内嵌 API
# 或单独启动 API：
npm run start:api
```

### API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/catalog` | 仙将 / 仙兵 / 招式图录 |
| POST | `/api/players` | 创建玩家 |
| GET | `/api/players/:id` | 读取存档 |
| PUT | `/api/players/:id` | 保存存档（可附 battle 战报） |
| POST | `/api/players/:id/reset` | 重置 |
| GET | `/api/players/:id/battles` | 战斗历史 |

浏览器仅缓存 `playerId`（localStorage），完整数据在服务端数据库。

## V1 已实现

- 玩家成长（气血 / 攻击 / 防御 / 灵力 / 气运）
- 25 把仙兵目录 + 5 位仙将倍率
- 五类武器 × 8 招式固定倍率
- 每日流程：气运 → 仙兵 → 仙将 → 8~12 回合自动战斗
- 战斗页：海报 + 横向招式时间轴 + 加速/跳过
- 本地存档（localStorage）

## 待接资源

按 PRD 第三章接入 `char-*` / `weapon-*` / `skill-*` / `bg-*` 图片后，替换占位样式即可。
