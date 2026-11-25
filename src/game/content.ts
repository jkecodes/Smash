import { useLangStore, type Lang } from './i18n'
import { TEMPLATES_TSV } from './content/templates'
import { NAMES_TSV } from './content/names'
import { GUIDES_TSV } from './content/guides'
import { QUOTES_TSV } from './content/quotes'
import { STAGES_TSV } from './content/stages'
import { UI_EXTRA_TSV } from './content/uiExtra'

/**
 * 招式名稱、角色教學文字的多語翻譯表（每行：中文原文 ||| 日文 ||| 英文）。
 * 原作本來就是該語言的招式名（例如日文歌名、英文招式名）直接留空，會沿用原文。
 */
type Entry = { ja: string; en: string }
function parse(tsv: string, into: Map<string, Entry>) {
  for (const line of tsv.split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [zh, ja = '', en = ''] = line.split('|||').map((x) => x.trim())
    if (zh) into.set(zh, { ja, en })
  }
}
const TEXT = new Map<string, Entry>()
parse(TEMPLATES_TSV, TEXT)
parse(NAMES_TSV, TEXT)
parse(QUOTES_TSV, TEXT)
parse(STAGES_TSV, TEXT)
parse(UI_EXTRA_TSV, TEXT)
const GUIDE = new Map<string, Entry>() // 鍵：角色代號:欄位（trait / summary / step0… / combo）
parse(GUIDES_TSV, GUIDE)

const cur = () => useLangStore.getState().lang

/** 把中文原文翻成目前語言（查不到就回原文）。可用 {n} 之類的變數。 */
export function tc(zh: string, vars?: Record<string, string | number>, lang: Lang = cur()): string {
  let out = zh
  if (lang !== 'zh') {
    const e = TEXT.get(zh)
    const v = e ? (lang === 'ja' ? e.ja : e.en) : ''
    if (v) out = v
  }
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v))
  return out
}

/** 取得台詞多語對照條目（供引用原作日文原句與翻譯） */
export function quoteEntry(zh: string): { ja: string; en: string } | undefined {
  return TEXT.get(zh)
}

/** 角色教學文字：依「角色代號:欄位」查翻譯，查不到用原文 */
export function guideTc(charId: string, field: string, zh: string, lang: Lang = cur()): string {
  if (lang === 'zh') return zh
  const e = GUIDE.get(`${charId}:${field}`)
  const v = e ? (lang === 'ja' ? e.ja : e.en) : ''
  return v || zh
}

/** 標點：各語言的逗號與句號 */
export const punct = (lang: Lang = cur()) => lang === 'en' ? { comma: ', ', stop: '.', sp: ' ' } : lang === 'ja' ? { comma: '、', stop: '。', sp: '' } : { comma: '，', stop: '。', sp: '' }
