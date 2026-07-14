import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  bindPlayerEmail,
  getCatalog,
  getPlayerEmail,
  getPlayerState,
  listBattleRecords,
  loginOrCreateByEmail,
  playerExists,
  recordBattle,
  resetPlayer,
  savePlayerState,
  type BattleRecordInput,
  type GameSavePayload,
} from '../db/gameRepository.js'
import {
  generateBattleBanter,
  type BanterSideInput,
} from '../deepseekBanter.js'
import { parseRequestUrl, readJson, sendJson } from './http.js'

/** 与前端 BAG_UNLOCK_PLAYER_LEVEL 保持一致：未满此级不收纳、不升级仙兵 */
const BAG_UNLOCK_PLAYER_LEVEL = 3

function matchPlayerRoute(pathname: string): { playerId: string; action: string | null } | null {
  const match = pathname.match(/^\/api\/players\/([^/]+)(?:\/([^/]+))?$/)
  if (!match) return null
  return { playerId: match[1], action: match[2] ?? null }
}

export function createApiMiddleware() {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const parsed = parseRequestUrl(req)
    if (!parsed?.pathname.startsWith('/api/')) {
      next()
      return
    }

    try {
      if (req.method === 'GET' && parsed.pathname === '/api/catalog') {
        sendJson(res, 200, getCatalog())
        return
      }

      if (req.method === 'POST' && parsed.pathname === '/api/auth/login') {
        const body = await readJson<{ email?: string; bindPlayerId?: string }>(req)
        if (!body.email?.trim()) {
          sendJson(res, 400, { error: '请输入邮箱' })
          return
        }

        // 旧匿名档绑定邮箱
        if (body.bindPlayerId && playerExists(body.bindPlayerId)) {
          try {
            const email = bindPlayerEmail(body.bindPlayerId, body.email)
            sendJson(res, 200, {
              playerId: body.bindPlayerId,
              email,
              save: getPlayerState(body.bindPlayerId),
              created: false,
            })
            return
          } catch (err) {
            sendJson(res, 409, {
              error: err instanceof Error ? err.message : '绑定失败',
            })
            return
          }
        }

        try {
          const result = loginOrCreateByEmail(body.email)
          sendJson(res, result.created ? 201 : 200, result)
        } catch (err) {
          sendJson(res, 400, {
            error: err instanceof Error ? err.message : '登录失败',
          })
        }
        return
      }

      if (req.method === 'POST' && parsed.pathname === '/api/battle/banter') {
        const body = await readJson<{ ally?: BanterSideInput; enemy?: BanterSideInput }>(req)
        if (!body.ally?.name || !body.enemy?.name) {
          sendJson(res, 400, { error: '缺少双方对阵信息' })
          return
        }
        const script = await generateBattleBanter(body.ally, body.enemy)
        sendJson(res, 200, script)
        return
      }

      const playerRoute = matchPlayerRoute(parsed.pathname)
      if (playerRoute) {
        const { playerId, action } = playerRoute

        if (!playerExists(playerId)) {
          sendJson(res, 404, { error: '玩家不存在' })
          return
        }

        if (req.method === 'GET' && action === null) {
          sendJson(res, 200, {
            playerId,
            email: getPlayerEmail(playerId),
            save: getPlayerState(playerId),
          })
          return
        }

        if (req.method === 'PUT' && action === null) {
          const body = await readJson<{ save: GameSavePayload; battle?: BattleRecordInput }>(req)
          if (!body.save) {
            sendJson(res, 400, { error: '缺少 save 字段' })
            return
          }
          const save = savePlayerState(playerId, body.save)
          if (body.battle) {
            // 未满三级不可收纳/升级仙兵：战报中的仙兵经验强制为 0
            const weaponExpGain =
              save.player.level < BAG_UNLOCK_PLAYER_LEVEL
                ? 0
                : Math.max(0, body.battle.weaponExpGain)
            recordBattle(playerId, { ...body.battle, weaponExpGain })
          }
          sendJson(res, 200, { playerId, save })
          return
        }

        if (req.method === 'POST' && action === 'reset') {
          const save = resetPlayer(playerId)
          sendJson(res, 200, { playerId, save })
          return
        }

        if (req.method === 'GET' && action === 'battles') {
          const limit = Number(parsed.searchParams.get('limit') ?? 20)
          sendJson(res, 200, { playerId, battles: listBattleRecords(playerId, limit) })
          return
        }
      }

      sendJson(res, 404, { error: 'Not Found' })
    } catch (error) {
      console.error('[immortal-arms-api]', error)
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : 'Internal Server Error',
      })
    }
  }
}
