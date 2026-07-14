export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat'

const DEEPSEEK_BASE_URL = 'https://api.deepseek.com'

export interface BanterSideInput {
  id: string
  name: string
  title: string
  weaponName: string
  weaponType: string
  weaponTypeLabel: string
  manualName: string
  /** 是否本命兵器 */
  native: boolean
  blurb: string
}

export interface BanterLine {
  side: 'ally' | 'enemy'
  speaker: string
  text: string
}

export interface BanterScript {
  lines: BanterLine[]
  source: 'deepseek' | 'fallback'
  model?: string
}

interface DeepSeekChatResponse {
  choices?: Array<{ message?: { content?: string } }>
  error?: { message?: string }
}

export function extractJsonObject(text: string): string | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null
  return text.slice(start, end + 1)
}

function buildPrompt(ally: BanterSideInput, enemy: BanterSideInput): string {
  return `你是仙侠对战话本执笔。根据双方人物性情、手持兵器与所用兵诀，写开战前的短对话。

规则：
- 共 4 句，双方交替发言，从 ally 先开口
- 每句 12～22 字，口语化、有锋芒，勿写成旁白
- 要体现：人物性格、兵器特点、是否本命/借兵、兵诀气氛
- 可略带戏谑或杀意，忌现代网络用语与长篇抒情
- 只输出一行 JSON，不要 markdown：
{"lines":[{"side":"ally","speaker":"名","text":"…"},{"side":"enemy","speaker":"名","text":"…"},{"side":"ally","speaker":"名","text":"…"},{"side":"enemy","speaker":"名","text":"…"}]}

本方（ally）：
姓名 ${ally.name}（${ally.title}）
兵器 ${ally.weaponName}（${ally.weaponTypeLabel}，${ally.native ? '本命' : '借兵制定'}）
兵诀 《${ally.manualName}》
性情摘录：${ally.blurb.slice(0, 80)}

对方（enemy）：
姓名 ${enemy.name}（${enemy.title}）
兵器 ${enemy.weaponName}（${enemy.weaponTypeLabel}，本命）
兵诀 《${enemy.manualName}》
性情摘录：${enemy.blurb.slice(0, 80)}`
}

function clampText(text: string, max = 28): string {
  const t = text.replace(/\s+/g, '').trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

export function parseBanterPayload(
  content: string,
  allyName: string,
  enemyName: string,
): BanterLine[] | null {
  const jsonText = extractJsonObject(content.trim())
  if (!jsonText) return null
  try {
    const parsed = JSON.parse(jsonText) as { lines?: unknown }
    if (!Array.isArray(parsed.lines) || parsed.lines.length < 2) return null
    const lines: BanterLine[] = []
    for (const raw of parsed.lines.slice(0, 5)) {
      if (!raw || typeof raw !== 'object') continue
      const row = raw as { side?: string; speaker?: string; text?: string }
      const side = row.side === 'enemy' ? 'enemy' : row.side === 'ally' ? 'ally' : null
      const text = typeof row.text === 'string' ? clampText(row.text) : ''
      if (!side || !text) continue
      lines.push({
        side,
        speaker: (row.speaker?.trim() || (side === 'ally' ? allyName : enemyName)).slice(0, 8),
        text,
      })
    }
    return lines.length >= 2 ? lines : null
  } catch {
    return null
  }
}

/** 无 API / 失败时的本地话本 */
export function pickFallbackBanter(
  ally: BanterSideInput,
  enemy: BanterSideInput,
): BanterScript {
  const borrowNote = ally.native
    ? `《${ally.manualName}》在握，今日一战。`
    : `借得${ally.weaponName}，启《${ally.manualName}》，便够与你照个面。`
  const weaponTaunt =
    ally.weaponType === enemy.weaponType
      ? `${enemy.weaponTypeLabel}对${ally.weaponTypeLabel}，看谁更敢近身。`
      : `你的${enemy.weaponName}再狠，也未必压得住这${ally.weaponTypeLabel}势。`

  const pools: BanterLine[][] = [
    [
      { side: 'ally', speaker: ally.name, text: borrowNote },
      {
        side: 'enemy',
        speaker: enemy.name,
        text: `${ally.name}？带着${ally.weaponName}也敢拦路。`,
      },
      { side: 'ally', speaker: ally.name, text: weaponTaunt },
      {
        side: 'enemy',
        speaker: enemy.name,
        text: `《${enemy.manualName}》已启——少废话，上阵。`,
      },
    ],
    [
      {
        side: 'ally',
        speaker: ally.name,
        text: `${enemy.name}，今日借兵一试锋芒。`,
      },
      {
        side: 'enemy',
        speaker: enemy.name,
        text: `本命${enemy.weaponName}在此，借的也能破。`,
      },
      {
        side: 'ally',
        speaker: ally.name,
        text: `《${ally.manualName}》第一式，你接不接？`,
      },
      {
        side: 'enemy',
        speaker: enemy.name,
        text: `接得住你，便留下你这口${ally.weaponTypeLabel}气。`,
      },
    ],
  ]

  const pick = pools[Math.floor(Math.random() * pools.length)] ?? pools[0]
  return { lines: pick, source: 'fallback' }
}

export async function callDeepSeekBanter(
  ally: BanterSideInput,
  enemy: BanterSideInput,
  apiKey: string,
  model: string,
): Promise<BanterScript> {
  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content:
            '你只输出合法 JSON。lines 为 4 句对话数组，side 只能是 ally 或 enemy，text 每句不超过二十二个汉字。',
        },
        { role: 'user', content: buildPrompt(ally, enemy) },
      ],
      temperature: 0.9,
      max_tokens: 420,
      stream: false,
    }),
  })

  const data = (await response.json()) as DeepSeekChatResponse
  if (!response.ok) {
    throw new Error(data.error?.message ?? `DeepSeek API error (${response.status})`)
  }

  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('DeepSeek returned empty content')

  const lines = parseBanterPayload(content, ally.name, enemy.name)
  if (!lines) throw new Error('DeepSeek banter was not valid JSON')

  return { lines, source: 'deepseek', model }
}

export async function generateBattleBanter(
  ally: BanterSideInput,
  enemy: BanterSideInput,
): Promise<BanterScript> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim()
  const model = process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_DEEPSEEK_MODEL
  const forceFallback = process.env.BANTER_TEST_FALLBACK === '1'

  if (!apiKey || forceFallback) {
    return pickFallbackBanter(ally, enemy)
  }

  try {
    return await callDeepSeekBanter(ally, enemy, apiKey, model)
  } catch (err) {
    console.warn('[banter] DeepSeek failed, using fallback:', err)
    return pickFallbackBanter(ally, enemy)
  }
}
