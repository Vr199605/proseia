import { openDB, type IDBPDatabase } from 'idb'
import type { Answer } from '../engine/grade'
import type { Attempt, ExamRecord } from '../engine/exam'
import type { Cards } from '../engine/review'
import type { Progress } from '../engine/progress'
import type { Session } from '../engine/session'
import type { Lang } from '../content/schema'
import type { UiLang } from '../i18n/strings'

export interface Settings { ui: UiLang; course: Lang | null; theme: 'system' | 'light' | 'dark'; audio: boolean; mic: boolean; explain: 'en' | 'es'; voices: Partial<Record<Lang, string>>; warned: string[] }
/** Resposta da questão atual ainda sem "Continuar": conferida, ou pares com erro pelo meio. */
export interface Pending { answer: Answer; checked: boolean }
export interface ActiveLesson { lessonId: string; seed: string; session: Session; pending?: Pending }
export interface Saved { settings: Settings; progress: Progress; days: string[]; active: Partial<Record<Lang, ActiveLesson>>; cards: Cards; attempts: Record<string, Attempt>; exams: ExamRecord[]; certName: string; placed: Partial<Record<Lang, number>> }

export function defaults(): Saved {
  const nav = navigator.language.slice(0, 2)
  return { settings: { ui: nav === 'en' || nav === 'es' ? nav : 'pt', course: null, theme: 'system', audio: true, mic: true, explain: nav === 'es' ? 'es' : 'en', voices: {}, warned: [] }, progress: {}, days: [], active: {}, cards: {}, attempts: {}, exams: [], certName: '', placed: {} }
}

const STORE = 'kv'
let opening: Promise<IDBPDatabase | null> | undefined
/** null quando o navegador não deixa gravar (aba anônima, bloqueio). O app segue em memória. */
function db() {
  opening ??= new Promise<IDBPDatabase | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), 3000)
    Promise.resolve()
      .then(() => openDB('proseia', 1, { upgrade: (d) => void d.createObjectStore(STORE) }))
      .then((d) => { clearTimeout(timer); resolve(d) }, () => { clearTimeout(timer); resolve(null) })
  })
  return opening
}

export async function loadAll(): Promise<{ data: Saved; persistent: boolean }> {
  const base = defaults()
  try {
    const d = await db()
    if (!d) return { data: base, persistent: false }
    const keys = Object.keys(base) as (keyof Saved)[]
    const values = await Promise.all(keys.map((k) => d.get(STORE, k)))
    // Quem vem de uma versão anterior não tem as chaves novas: elas começam com o valor padrão.
    const found = Object.fromEntries(keys.flatMap((k, i) => (values[i] === undefined ? [] : [[k, values[i]]]))) as Partial<Saved>
    // Até a Fase 3A havia uma única lição em andamento, e só de inglês.
    const old = found.active as unknown as ActiveLesson | Saved['active'] | null | undefined
    if (old && 'lessonId' in old) found.active = { en: old as ActiveLesson }
    else if (old === null) found.active = {}
    return { data: { ...base, ...found, settings: { ...base.settings, ...found.settings } }, persistent: true }
  } catch {
    return { data: base, persistent: false }
  }
}

/** Grava tudo junto ou nada. Devolve false se não conseguiu. */
export async function save(patch: Partial<Saved>): Promise<boolean> {
  try {
    const d = await db()
    if (!d) return false
    const tx = d.transaction(STORE, 'readwrite')
    await Promise.all([...Object.entries(patch).map(([k, v]) => tx.store.put(v, k)), tx.done])
    return true
  } catch {
    return false
  }
}
