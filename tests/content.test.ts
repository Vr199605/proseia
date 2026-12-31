import { summary } from '../src/exercises/summary'
import { gradeText } from '../src/engine/text'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveExplanations } from '../src/content'
import { bankSchema, unitSchema, type Exercise } from '../src/content/schema'
import { expand } from '../src/engine/patterns'
import { countWords, gradeExercise } from '../src/engine/grade'

const root = join(process.cwd(), 'content')
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.includes('unidade-'))

/** O curso de português é conferido duas vezes: com as explicações em inglês e em espanhol. */
const variants = (list: string[]) => list.flatMap((f) => (f.startsWith('pt') ? (['en', 'es'] as const) : (['pt'] as const)).map((native) => ({ file: f, native })))
const read = (file: string, native: 'pt' | 'en' | 'es') => resolveExplanations(JSON.parse(readFileSync(join(root, file), 'utf8')), native)

describe.each(variants(files))('conteúdo $file ($native)', ({ file, native }) => {
  const parsed = unitSchema.safeParse(read(file, native))

  it('segue o formato e não tem exercício impossível', () => {
    expect(parsed.error?.issues.map((i) => i.message) ?? []).toEqual([])
  })
  it('aceita toda resposta cadastrada e reconhece toda armadilha', () => {
    if (!parsed.success) throw new Error('conteúdo inválido')
    for (const ex of parsed.data.lessons.flatMap((l) => l.exercises)) {
      const grade = (text: string) => gradeExercise(ex, { kind: 'text', text }, parsed.data.lang, native)
      if ('accepted' in ex) {
        for (const a of ex.accepted.flatMap(expand)) expect(a, `${ex.id}: espaço antes do apóstrofo`).not.toMatch(/\s['’]\w/)
        for (const a of ex.accepted.flatMap(expand)) expect(grade(a).correct, `${ex.id}: ${a}`).toBe(true)
        for (const t of ex.traps) for (const m of expand(t.match)) expect(grade(m).note, `${ex.id}: ${m}`).toBe(t.note)
      }
      if (ex.type === 'write') expect(countWords(ex.model), `${ex.id}: modelo menor que o mínimo`).toBeGreaterThanOrEqual(ex.minWords)
      if (ex.type === 'speak') expect(gradeExercise(ex, { kind: 'speech', transcript: ex.text }, parsed.data.lang, native).correct).toBe(true)
    }
  })
  it('cada lição mistura pelo menos 8 tipos de exercício', () => {
    if (!parsed.success) throw new Error('conteúdo inválido')
    for (const l of parsed.data.lessons) expect(new Set(l.exercises.map((e) => e.type)).size).toBeGreaterThanOrEqual(8)
  })
})

describe('validação do formato', () => {
  const load = () => JSON.parse(readFileSync(join(root, 'en/a1/unidade-1.json'), 'utf8'))
  const breakIt = (type: Exercise['type'], change: (ex: any) => void) => {
    const u = load()
    change(u.lessons.flatMap((l: any) => l.exercises).find((e: any) => e.type === type))
    return unitSchema.safeParse(u).success
  }
  it('recusa peças que não montam a frase', () => expect(breakIt('build', (e) => { e.tokens = ['My', 'is'] })).toBe(false))
  it('recusa lacuna sem opção certa', () => expect(breakIt('gap', (e) => { e.options = ['x', 'y'] })).toBe(false))
  it('recusa opção repetida', () => expect(breakIt('choice', (e) => { e.wrong[0].text = e.answer })).toBe(false))
  it('recusa armadilha que já é resposta certa', () => expect(breakIt('translate', (e) => { e.traps = [{ match: e.accepted[0], note: 'x' }] })).toBe(false))
  it('recusa erro sem explicação', () => expect(breakIt('fix', (e) => { delete e.why })).toBe(false))
  it('recusa lição com menos de 12 exercícios', () => {
    const u = load(); u.lessons[0].exercises.pop()
    expect(unitSchema.safeParse(u).success).toBe(false)
  })
})

it('no curso de português, usa a explicação no idioma escolhido', () => {
  const raw = { rule: { en: 'Use "a"', es: 'Usa "a"' }, list: [{ en: 'x', es: 'y' }], n: 1 }
  expect(resolveExplanations(raw, 'es')).toEqual({ rule: 'Usa "a"', list: ['y'], n: 1 })
})

describe.each(variants(readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.includes('prova-'))))('banco $file ($native)', ({ file, native }) => {
  const parsed = bankSchema.safeParse(read(file, native))
  const unit = unitSchema.parse(read(file.replace('prova-', 'unidade-'), native))
  it('segue o formato e tem o mínimo por habilidade', () => expect(parsed.error?.issues.map((i) => i.message) ?? []).toEqual([]))
  it('aceita as respostas, reconhece as armadilhas e não repete exercício de lição', () => {
    if (!parsed.success) throw new Error('banco inválido')
    const key = (e: Exercise) => JSON.stringify('accepted' in e ? [e.type, e.accepted, 'sentence' in e ? e.sentence : ''] : e.type === 'speak' ? e.text : [e.type, 'text' in e ? e.text : 'audio' in e ? e.audio : 'question' in e ? e.question : 'lines' in e ? e.lines : e.id])
    const taught = new Set(unit.lessons.flatMap((l) => l.exercises).map(key))
    for (const ex of parsed.data.questions) {
      expect(taught.has(key(ex)), ex.id).toBe(false)
      if (!('accepted' in ex)) continue
      const grade = (text: string) => gradeExercise(ex, { kind: 'text', text }, parsed.data.lang, native)
      for (const a of ex.accepted.flatMap(expand)) expect(grade(a).correct, `${ex.id}: ${a}`).toBe(true)
      for (const t of ex.traps) for (const m of expand(t.match)) expect(grade(m).note, `${ex.id}: ${m}`).toBe(t.note)
    }
  }, 20_000)
})

describe('ditado', () => {
  it('a frase falada é sempre aceita como resposta, e nenhuma resposta guarda o separador de autoria', () => {
    const problems: string[] = []
    for (const [path, raw] of Object.entries(import.meta.glob<string>('/content/*/*/*.json', { eager: true, query: '?raw', import: 'default' }))) {
      if (raw.includes('@@')) problems.push(`${path}: contém @@`)
      const data = JSON.parse(raw)
      for (const ex of data.questions ?? data.lessons.flatMap((l: { exercises: unknown[] }) => l.exercises)) {
        if (ex.type === 'dictation' && gradeText(ex.audio, ex.accepted, data.lang).status === 'wrong') problems.push(ex.id)
      }
    }
    expect(problems).toEqual([])
  })
})

describe('lacuna com elisão', () => {
  it('não deixa espaço depois do apóstrofo na frase corrigida', () => {
    const unit = unitSchema.parse(read('fr/a1/unidade-4.json', 'pt'))
    const ex = unit.lessons.flatMap((l) => l.exercises).find((e) => e.type === 'gap' && e.accepted[0] === "s'")!
    expect(summary(ex).text).toBe("Il s'habille à sept heures.")
  })
})

// Quem estuda em espanhol não pode receber significado nem resposta só em inglês (aconteceu no B2).
describe('curso de português: tudo que se lê em outro idioma existe em inglês e espanhol', () => {
  const both = (v: unknown) => !!v && typeof v === 'object' && !!(v as { en?: string }).en && !!(v as { es?: string }).es
  const pt = Object.entries(import.meta.glob<string>('/content/pt/*/*.json', { eager: true, query: '?raw', import: 'default' }))
  it.each(pt)('%s', (path, raw) => {
    const d = JSON.parse(raw) as { vocabulary?: { term: string; native: unknown }[]; lessons?: { exercises: Record<string, unknown>[] }[]; questions?: Record<string, unknown>[] }
    const missing: string[] = []
    for (const v of d.vocabulary ?? []) if (!both(v.native)) missing.push(v.term)
    for (const e of [...(d.lessons ?? []).flatMap((l) => l.exercises), ...(d.questions ?? [])]) {
      if (e.native !== undefined && !both(e.native)) missing.push(`${e.id} native`)
      if (e.type === 'translate' && e.to === 'native' && !(e.accepted as unknown[]).every(both)) missing.push(`${e.id} accepted`)
      // No A1 há pares de português com português (eu/sou, tô/estou).
      if (e.type === 'match' && !path.includes('/a1/') && !(e.pairs as { b: unknown }[]).every((p) => both(p.b))) missing.push(`${e.id} pairs`)
    }
    expect(missing).toEqual([])
  })
})
