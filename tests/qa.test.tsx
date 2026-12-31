import { guardDoubleActions } from '../src/guard'
/** Um teste por bug encontrado na rodada de QA, mais os cenários que já passavam. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import raw from '../content/en/a1/unidade-1.json'
import { App } from '../src/App'
import { loadCourse } from '../src/content'
import { finishExam, type Attempt, type Exam } from '../src/engine/exam'
import { countWords, type Answer } from '../src/engine/grade'
import { gradeText } from '../src/engine/text'
import { localDay } from '../src/engine/streak'
import { ExerciseView } from '../src/exercises'
import { defaults, loadAll, save, type Saved, type Settings } from '../src/storage/db'
import { StoreProvider } from '../src/store'
import type { Exercise } from '../src/content/schema'

const offline = vi.hoisted(() => new Set<string>())
vi.mock('../src/content', async (original) => {
  const real = await original<typeof import('../src/content')>()
  return { ...real, loadCourse: (...a: Parameters<typeof real.loadCourse>) => (offline.has(a[0]) ? Promise.reject(new Error('sem internet')) : real.loadCourse(...a)) }
})

const lesson = raw.lessons[0]!
const ids = lesson.exercises.map((e) => e.id)
const at = (type: string) => ids.indexOf(lesson.exercises.find((e) => e.type === type)!.id)
const running = (position: number) => ({ en: { lessonId: lesson.id, seed: 's', session: { queue: ids, position, first: {}, retryFrom: 12 } } })
async function seed(route: string, data: Partial<Saved> = {}, settings: Partial<Settings> = {}) {
  window.location.hash = route
  await save({ ...defaults(), ...data, settings: { ...defaults().settings, ui: 'pt', course: 'en', ...settings } })
}
const done = Object.fromEntries(['en', 'pt'].flatMap((l) => [1, 2, 3, 4, 5, 6].map((i) => [`${l}-a1-u1-l${i}`, { best: 90, times: 1, lastAt: '' }])))

beforeEach(() => { offline.clear(); history.replaceState(null, '') })
afterEach(() => vi.useRealTimers())

describe('bug 1: toque duplo', () => {
  const answerWrong = async () => {
    await seed('licao-en-a1-u1-l1')
    render(<App />)
    await userEvent.click(await screen.findByRole('radio', { name: 'Goodbye!' }))
    fireEvent.click(screen.getByRole('button', { name: 'Conferir' }), { detail: 1, clientX: 180, clientY: 500 })
  }
  it('o segundo clique do duplo clique não pula a explicação', async () => {
    await answerWrong()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }), { detail: 2, clientX: 182, clientY: 501 })
    expect(screen.getByRole('heading', { name: 'Por que errei?' })).toBeTruthy()
  })
  it('dois toques seguidos no mesmo lugar contam como um só (celular manda detail 1)', async () => {
    await answerWrong()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }), { detail: 1, clientX: 182, clientY: 501 })
    expect(screen.getByRole('heading', { name: 'Por que errei?' })).toBeTruthy()
  })
  it('um toque normal depois continua funcionando', async () => {
    await answerWrong()
    await new Promise((r) => setTimeout(r, 450))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }), { detail: 1, clientX: 182, clientY: 501 })
    expect(screen.queryByRole('heading', { name: 'Por que errei?' })).toBeNull()
  })
  it('no banco de palavras, outra palavra tocada logo em seguida no mesmo ponto vale', () => {
    const off = guardDoubleActions()
    const hits: string[] = []
    const [um, dois, fora] = ['um', 'dois', 'fora'].map((w) => {
      const b = document.body.appendChild(document.createElement('button'))
      if (w !== 'fora') b.setAttribute('data-word', '')
      b.addEventListener('click', () => hits.push(w))
      return b
    })
    const at = { detail: 1, clientX: 40, clientY: 40 }
    fireEvent.click(um!, at); fireEvent.click(um!, at); fireEvent.click(dois!, at); fireEvent.click(fora!, at)
    expect(hits).toEqual(['um', 'dois'])
    off(); um!.remove(); dois!.remove(); fora!.remove()
  })
  it('Enter segurado não repete a ação', async () => {
    await answerWrong()
    expect(fireEvent.keyDown(screen.getByRole('button', { name: 'Continuar' }), { key: 'Enter', repeat: true })).toBe(false)
  })
})

describe('bug 2: recarregar depois de ver a correção', () => {
  it('volta na correção, sem deixar responder de novo', async () => {
    await seed('licao-en-a1-u1-l1')
    const first = render(<App />)
    await userEvent.click(await screen.findByRole('radio', { name: 'Goodbye!' }))
    await userEvent.click(screen.getByRole('button', { name: 'Conferir' }))
    await waitFor(async () => expect((await loadAll()).data.active.en).toBeTruthy())
    first.unmount()
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Por que errei?' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Conferir' })).toBeNull()
  })
  it('nos pares, o erro cometido continua contando', async () => {
    const i = at('match')
    const pairs = (lesson.exercises[i] as unknown as { pairs: { a: string; b: string }[] }).pairs
    await seed('licao-en-a1-u1-l1', { active: running(i) as Saved['active'] }, { audio: false })
    const first = render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: pairs[0]!.a }))
    await userEvent.click(screen.getByRole('button', { name: pairs[1]!.b }))
    await new Promise((r) => setTimeout(r, 30))
    first.unmount()
    render(<App />)
    await screen.findByRole('button', { name: pairs[0]!.a })
    for (const p of pairs) { await userEvent.click(screen.getByRole('button', { name: p.a })); await userEvent.click(screen.getByRole('button', { name: p.b })) }
    expect(screen.getByRole('heading', { name: 'Por que errei?' })).toBeTruthy()
  })
})

it('bug 3: trocar o idioma das explicações no meio da prova não transforma acerto em erro', async () => {
  const en = await loadCourse('pt', 'en')
  const q = en.banks['pt-a1-u1']!.find((e) => e.type === 'reading') as Extract<Exercise, { type: 'reading' }>
  const attempt: Attempt = { examId: 'pt-a1-u1-prova', startedAt: new Date().toISOString(), seed: 's', questions: [q.id], bonus: [], answers: { [q.id]: { kind: 'text', text: q.answer } }, position: 0, noListening: false, native: 'en' }
  await seed('prova-pt-a1-u1-prova', { progress: done, attempts: { [attempt.examId]: attempt } }, { course: 'pt', explain: 'es' })
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Continuar a prova' }))
  expect(await screen.findByRole('radio', { name: q.answer })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Revisar e entregar' }))
  await userEvent.click(screen.getByRole('button', { name: 'Entregar a prova' }))
  await waitFor(async () => expect((await loadAll()).data.exams[0]?.correct).toBe(1))
})

it('bug 5: a virada do dia atualiza a tela aberta', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(new Date(2026, 11, 30, 23, 59, 30))
  await seed('trilha', { days: ['2026-12-30'], cards: { [ids[0]!]: { ease: 2.5, interval: 1, reps: 0, due: '2026-12-31', lapses: 1 } } })
  render(<App />)
  await screen.findByRole('link', { name: 'Caderno' })
  vi.advanceTimersByTime(60_000)
  expect(await screen.findByRole('link', { name: /Caderno.*1/ })).toBeTruthy()
})

it('bug 6: prova entregue sozinha pelo tempo conta no dia em que o tempo acabou', async () => {
  const started = new Date(2026, 11, 20, 10, 0)
  const attempt: Attempt = { examId: 'en-a1-prova', startedAt: started.toISOString(), seed: 's', questions: [], bonus: [], answers: {}, position: 0, noListening: false }
  await seed('prova-en-a1-prova', { attempts: { 'en-a1-prova': attempt } })
  render(<App />)
  await waitFor(async () => expect((await loadAll()).data.exams).toHaveLength(1))
  expect((await loadAll()).data.days).toEqual([localDay(started)])
})

describe('bug 7: resposta só com pontuação é resposta vazia', () => {
  it('não libera o Conferir, e o ¿ digitado não some', async () => {
    await seed('licao-en-a1-u1-l1', { active: running(at('translate')) as Saved['active'] })
    render(<App />)
    const box = await screen.findByRole<HTMLTextAreaElement>('textbox')
    await userEvent.type(box, '¿?!...')
    expect(box.value).toBe('¿?!...')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Conferir' }).disabled).toBe(true)
  })
  it('pontuação solta não conta como palavra na escrita livre', () => {
    expect(countWords('. . . - ! ?')).toBe(0)
    expect(countWords("I'm here , at 10 .")).toBe(4)
  })
})

it('bug 8: sem internet, o curso que não carregou não prende o aluno', async () => {
  offline.add('es')
  await seed('trilha', {}, { course: 'es' })
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Escolher outro curso' }))
  await userEvent.click(await screen.findByRole('button', { name: /^inglês/i }))
  expect(await screen.findByRole('heading', { name: 'Por onde você quer começar?' })).toBeTruthy()
})

it('bug 9: recarregar na tela de resultado mantém o resultado', async () => {
  await seed('licao-en-a1-u1-l1', { active: running(11) as Saved['active'] }, { audio: false, mic: false })
  const first = render(<App />)
  const box = await screen.findByRole('textbox')
  await userEvent.type(box, 'x{Enter}')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  // O erro volta uma vez no fim.
  await userEvent.type(await screen.findByRole('textbox'), 'x{Enter}')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  expect(await screen.findByRole('heading', { name: 'Lesson finished' })).toBeTruthy()
  first.unmount()
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Lesson finished' })).toBeTruthy()
})

it('bug 10: nome com acento decomposto é aceito no certificado', async () => {
  const skill = { correct: 9, total: 10 }
  await seed('resultado-0', { certName: 'Jose\u0301 Conceic\u0327a\u0303o', exams: [{ id: 'r', examId: 'en-a1-prova', kind: 'level', lang: 'en', level: 'a1', finishedAt: new Date().toISOString(), passed: true, correct: 36, total: 40, bonus: 0, bySkill: { reading: skill, listening: skill, grammar: skill, writing: skill }, questions: [], wrong: [] }] })
  render(<App />)
  expect((await screen.findByRole<HTMLButtonElement>('button', { name: /Baixar em PDF/i })).disabled).toBe(false)
})

it('bug 11: falha de áudio de uma questão que já saiu não aparece na seguinte', async () => {
  await seed('trilha')
  const fail = vi.fn()
  const ex = lesson.exercises.find((e) => e.type === 'dictation') as unknown as Exercise
  const ui = (show: boolean) => <StoreProvider fallback={<p>carregando</p>}>{show ? <ExerciseView ex={ex} lang="en" seed="s" locked={false} value={null} onChange={() => {}} onSubmit={() => {}} onAudioFail={fail} /> : <p>saiu</p>}</StoreProvider>
  const r = render(ui(false))
  await screen.findByText('saiu')
  r.rerender(ui(true))
  r.rerender(ui(false))
  await new Promise((done) => setTimeout(done, 20))
  expect(fail).not.toHaveBeenCalled()
})

describe('cenários que já passavam', () => {
  const q = (i: number, skill: Exercise['skill']): Exercise => ({ id: `${skill}${i}`, type: 'choice', skill, why: { rule: 'r', example: { target: 't', native: 'n' } }, question: 'q', answer: 'a', wrong: [{ text: 'b', note: 'n' }] })
  const run = (kind: 'unit' | 'level', rights: Record<string, [number, number]>) => {
    const bank = Object.entries(rights).flatMap(([s, [, n]]) => Array.from({ length: n }, (_, i) => q(i, s as Exercise['skill'])))
    const exam: Exam = { id: 'x', kind, lang: 'en', level: 'a1', bank }
    const answers: Record<string, Answer> = {}
    for (const [s, [ok, n]] of Object.entries(rights)) for (let i = 0; i < n; i++) answers[`${s}${i}`] = { kind: 'text', text: i < ok ? 'a' : 'b' }
    const now = new Date()
    return finishExam(exam, { examId: 'x', startedAt: now.toISOString(), seed: 's', questions: bank.map((b) => b.id), bonus: [], answers, position: 0, noListening: false }, now).passed
  }
  it('nota de nível: 75% exatos e 60% exatos aprovam; um acerto a menos reprova', () => {
    expect(run('level', { reading: [6, 10], listening: [10, 10], grammar: [10, 12], writing: [4, 8] })).toBe(false) // escrita em 50%
    expect(run('level', { reading: [6, 10], listening: [10, 10], grammar: [9, 12], writing: [5, 8] })).toBe(true) // 30/40, leitura em 60%
    expect(run('level', { reading: [6, 10], listening: [9, 10], grammar: [9, 12], writing: [5, 8] })).toBe(false) // 29/40
    expect(run('level', { reading: [5, 10], listening: [10, 10], grammar: [10, 12], writing: [5, 8] })).toBe(false) // leitura em 50%
  })
  it('nota de unidade: com 15 questões, 11 aprovam e 10 reprovam', () => {
    expect(run('unit', { reading: [4, 4], listening: [3, 3], grammar: [4, 5], writing: [0, 3] })).toBe(true)
    expect(run('unit', { reading: [4, 4], listening: [3, 3], grammar: [3, 5], writing: [0, 3] })).toBe(false)
  })
  it('acentos: falta vira ressalva, mudança de sentido vira erro, forma decomposta vale', () => {
    expect(gradeText('Como estas', ['¿Cómo estás?'], 'es').status).toBe('accent')
    expect(gradeText('Tengo veinte anos', ['Tengo veinte años'], 'es').status).toBe('wrong')
    expect(gradeText('Co\u0301mo esta\u0301s', ['¿Cómo estás?'], 'es').status).toBe('correct')
    expect(gradeText('ca va tres bien', ['Ça va très bien'], 'fr').status).toBe('accent')
    expect(gradeText('I’m fine', ["I'm fine"], 'en').status).toBe('correct')
  })
  it('trocar o idioma da interface mantém a lição no mesmo ponto', async () => {
    await seed('licao-en-a1-u1-l1', { active: running(3) as Saved['active'] }, { ui: 'es' })
    render(<App />)
    expect(await screen.findByText('4/12')).toBeTruthy()
  })
  it('resposta vazia: sem resposta, não há o que conferir', async () => {
    await seed('licao-en-a1-u1-l1')
    render(<App />)
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Conferir' })).disabled).toBe(true)
  })
})
