import { bankObject, LANGS, LEVELS, unitObject, type Exercise, type Lang, type Level, type Unit } from './schema'

export interface UnitRef { lang: Lang; level: Level; number: number; path: string }
export type ExplainLang = 'pt' | 'en' | 'es'
/** O curso de português explica no idioma que o aluno escolheu. Os outros, em português. */
export const explainLang = (course: Lang, chosen: 'en' | 'es'): ExplainLang => (course === 'pt' ? chosen : 'pt')

const files = import.meta.glob<unknown>('/content/*/*/unidade-*.json', { import: 'default' })
const bankFiles = import.meta.glob<unknown>('/content/*/*/prova-*.json', { import: 'default' })

/** O catálogo nasce dos arquivos: um curso só aparece no app se tiver conteúdo. */
export const catalog: UnitRef[] = Object.keys(files)
  .flatMap((path) => {
    const m = /\/content\/(\w+)\/(\w+)\/unidade-(\d+)\.json$/.exec(path)
    const lang = LANGS.find((l) => l === m?.[1])
    const level = LEVELS.find((l) => l === m?.[2])
    return m && lang && level ? [{ lang, level, number: Number(m[3]), path }] : []
  })
  .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.number - b.number)

export const courses: Lang[] = LANGS.filter((l) => catalog.some((u) => u.lang === l))

/**
 * O curso de português explica em inglês ou espanhol. Nele, um texto explicativo pode ser
 * { "en": "...", "es": "..." }, e aqui fica só o idioma escolhido, antes da validação.
 */
export function resolveExplanations(node: unknown, lang: ExplainLang): unknown {
  if (Array.isArray(node)) return node.map((n) => resolveExplanations(n, lang))
  if (node === null || typeof node !== 'object') return node
  const entries = Object.entries(node)
  const localized = entries.length > 0 && entries.every(([k]) => ['pt', 'en', 'es'].includes(k))
  if (localized) return (node as Record<string, unknown>)[lang] ?? entries[0]![1]
  return Object.fromEntries(entries.map(([k, v]) => [k, resolveExplanations(v, lang)]))
}

/** Quantas lições cada curso tem, sem precisar carregar o conteúdo. */
export const lessonTotal = (lang: Lang) => catalog.filter((u) => u.lang === lang).length * 6

export interface Course { units: Unit[]; banks: Record<string, Exercise[]> }

export async function loadCourse(lang: Lang, explain: ExplainLang): Promise<Course> {
  const refs = catalog.filter((u) => u.lang === lang)
  const banks: Course['banks'] = {}
  const units = await Promise.all(refs.map(async (ref) => {
    const loadBank = bankFiles[ref.path.replace('unidade-', 'prova-')]
    const [unit, bank] = await Promise.all([files[ref.path]!(), loadBank?.()])
    const parsed = unitObject.parse(resolveExplanations(unit, explain))
    if (bank) banks[parsed.id] = bankObject.parse(resolveExplanations(bank, explain)).questions
    return parsed
  }))
  return { units, banks }
}

/** Os níveis que o curso já tem e quantas unidades, para a capa não prometer o que falta. */
export function coverage(lang: Lang) {
  const refs = catalog.filter((u) => u.lang === lang)
  return { first: refs[0]!.level, last: refs[refs.length - 1]!.level, units: refs.length }
}
