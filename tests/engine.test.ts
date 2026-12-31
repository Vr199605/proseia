import { describe, expect, it } from 'vitest'
import type { Exercise, Lang, Unit } from '../src/content/schema'
import { expand } from '../src/engine/patterns'
import { diffWords, gradeText, similarity } from '../src/engine/text'
import { gradeExercise } from '../src/engine/grade'
import { advance, isDone, isRetrying, resultOf, startSession } from '../src/engine/session'
import { computeStreak, localDay } from '../src/engine/streak'
import { isLessonOpen, nextLessonIndex, recordLesson } from '../src/engine/progress'
import { shuffle } from '../src/engine/shuffle'

const st = (input: string, accepted: string | string[], lang: Lang = 'en') =>
  gradeText(input, Array.isArray(accepted) ? accepted : [accepted], lang).status

describe('correção de texto', () => {
  it('expande variações', () => {
    expect(expand('{I am|I\'m} from {Brazil|Rio}')).toHaveLength(4)
    expect(expand('{Eu |}sou a Ana')).toEqual(['Eu sou a Ana', 'sou a Ana'])
  })
  it('ignora maiúsculas, pontuação e espaços extras', () => {
    expect(st('  i AM   from brazil!! ', 'I am from Brazil.')).toBe('correct')
  })
  it('aceita qualquer uma das respostas', () => {
    expect(st('My name is Bo', ["I'm Bo", 'My name is Bo'])).toBe('correct')
  })
  it('aceita contrações equivalentes, inclusive com apóstrofo curvo', () => {
    expect(st('I’m Ana', 'I am Ana')).toBe('correct')
    expect(st('He is not Tom', "He isn't Tom")).toBe('correct')
    expect(st("He's not Tom", "He isn't Tom")).toBe('correct')
    expect(st("I can't", 'I cannot')).toBe('correct')
    expect(st("What's your name", 'What is your name?')).toBe('correct')
  })
  it('não confunde posse com contração', () => {
    expect(st('Ana is book', "Ana's book")).toBe('wrong')
  })
  it('aceita sem apóstrofo com aviso, menos quando vira outra palavra', () => {
    expect(st('Im Ana', "I'm Ana")).toBe('apostrophe')
    expect(st('were friends', "we're friends")).toBe('wrong')
    expect(st('its good', "it's good")).toBe('wrong')
    expect(st('Your my friend', "You're my friend")).toBe('wrong')
  })
  it('erro só de acento passa com aviso', () => {
    expect(st('voce mora aqui', 'você mora aqui', 'pt')).toBe('accent')
    expect(st('Ate amanha', 'Até amanhã', 'pt')).toBe('accent')
    expect(st('Je suis francais', 'Je suis français', 'fr')).toBe('accent')
  })
  it('acento que muda o sentido é erro', () => {
    expect(st('ela e médica', 'ela é médica', 'pt')).toBe('wrong')
    expect(st('ele esta aqui', 'ele está aqui', 'pt')).toBe('wrong')
    expect(st('tengo un ano', 'tengo un año', 'es')).toBe('wrong')
    expect(st('ou es-tu', 'où es-tu', 'fr')).toBe('wrong')
    expect(st('lui e alto', 'lui è alto', 'it')).toBe('wrong')
  })
  it('aceita contrações da fala brasileira', () => {
    expect(st('Tô em casa', 'Estou em casa', 'pt')).toBe('correct')
    expect(st('Cê vai pra praia?', 'Você vai para praia?', 'pt')).toBe('correct')
  })
  it('francês e italiano sem apóstrofo passam com aviso, menos quando viram outra palavra', () => {
    expect(st('je mappelle Paul', "Je m'appelle Paul", 'fr')).toBe('apostrophe')
    expect(st('je m appelle Paul', "Je m'appelle Paul", 'fr')).toBe('apostrophe')
    expect(st('la vu', "l'a vu", 'fr')).toBe('wrong')
    expect(st('ce una casa', "c'è una casa", 'it')).toBe('wrong')
  })
  it('espanhol: pergunta sem acento passa com aviso, e ¿ é opcional', () => {
    expect(st('como te llamas', '¿Cómo te llamas?', 'es')).toBe('accent')
    expect(st('el es Raúl', 'Él es Raúl', 'es')).toBe('wrong')
  })
  it('resposta vazia é errada', () => expect(st('  ...', 'hi')).toBe('wrong'))
  it('mostra a resposta certa mais próxima e as palavras que faltaram', () => {
    expect(gradeText('My name Paulo', ["I'm Paulo", 'My name is Paulo'], 'en').best).toBe('My name is Paulo')
    expect(diffWords('My name Paulo', 'My name is Paulo.').filter((w) => w.missed).map((w) => w.word)).toEqual(['is'])
  })
  it('fala: tolera pequenos desvios e números em algarismos', () => {
    expect(similarity('nice to meet you', 'Nice to meet you.', 'en')).toBe(1)
    expect(similarity('555 one 23', 'five five five one two three', 'en')).toBe(1)
    expect(similarity('good bye', 'Nice to meet you.', 'en')).toBe(0)
  })
})

const why = { rule: 'r', example: { target: 't', native: 'n' } }
describe("'s em inglês", () => {
  it("vale por has antes de been, got e had, e por is no resto", () => {
    expect(st("He's been here", 'He has been here')).toBe('correct')
    expect(st("She's never had a dog", 'She has never had a dog')).toBe('correct')
    expect(st("He's tired", 'He is tired')).toBe('correct')
    expect(st("He's tired", 'He has tired')).not.toBe('correct')
  })
})

it("em inglês, 'd vale por had antes de particípio e por would no resto", () => {
  expect(st("She'd already left", 'She had already left')).toBe('correct')
  expect(st("I'd never seen snow", 'I had never seen snow')).toBe('correct')
  expect(st("You'd better go", 'You had better go')).toBe('correct')
  expect(st("I'd buy a boat", 'I would buy a boat')).toBe('correct')
  expect(st("I'd have gone", 'I would have gone')).toBe('correct')
  expect(st("I'd buy a boat", 'I had buy a boat')).not.toBe('correct')
  expect(st("You should've called", 'You should have called')).toBe('correct')
  expect(st("I wouldn't've gone", 'I would not have gone')).toBe('correct')
  expect(st('You should of called', 'You should have called')).toBe('wrong')
  expect(st('We cancelled it', 'We canceled it')).toBe('correct')
})

describe('correção por tipo', () => {
  it('explica o engano específico da opção escolhida', () => {
    const ex: Exercise = { id: 'x', type: 'choice', skill: 'grammar', why, question: 'q', answer: 'am', wrong: [{ text: 'is', note: 'is é para he' }] }
    expect(gradeExercise(ex, { kind: 'text', text: 'is' }, 'en')).toMatchObject({ correct: false, note: 'is é para he', solution: 'am' })
    expect(gradeExercise(ex, { kind: 'text', text: 'am' }, 'en').correct).toBe(true)
  })
  it('escrita livre confere o mínimo de palavras e mostra o modelo', () => {
    const ex: Exercise = { id: 'w', type: 'write', skill: 'writing', why, task: 't', minWords: 3, model: 'My model text', checklist: ['a', 'b'] }
    expect(gradeExercise(ex, { kind: 'write', text: 'one two', checked: 0 }, 'en').correct).toBe(false)
    expect(gradeExercise(ex, { kind: 'write', text: 'one two three', checked: 1 }, 'en')).toMatchObject({ correct: true, solution: 'My model text' })
  })
})

describe('sessão e nota', () => {
  const exs = ['a', 'b', 'c', 'd'].map((id) => ({ id }) as Exercise)
  it('errar não bloqueia: o exercício volta uma vez no fim', () => {
    let s = startSession(exs)
    s = advance(s, 'correct'); s = advance(s, 'wrong'); s = advance(s, 'correct'); s = advance(s, 'correct')
    expect(isDone(s)).toBe(false)
    expect(isRetrying(s)).toBe(true)
    expect(s.queue[s.position]).toBe('b')
    s = advance(s, 'wrong')
    expect(isDone(s)).toBe(true)
    expect(resultOf(s)).toMatchObject({ correct: 3, graded: 4, score: 75, missed: ['b'] })
  })
  it('errar tudo também conclui a lição', () => {
    let s = startSession(exs)
    for (let i = 0; i < 8; i++) s = advance(s, 'wrong')
    expect(isDone(s)).toBe(true)
    expect(resultOf(s).score).toBe(0)
  })
  it('exercício pulado não tira pontos', () => {
    let s = startSession(exs)
    s = advance(s, 'skipped'); s = advance(s, 'correct'); s = advance(s, 'correct'); s = advance(s, 'correct')
    expect(isDone(s)).toBe(true)
    expect(resultOf(s)).toMatchObject({ score: 100, graded: 3, skipped: 1 })
  })
  it('tudo pulado fica sem nota', () => {
    let s = startSession(exs)
    for (let i = 0; i < 4; i++) s = advance(s, 'skipped')
    expect(resultOf(s).score).toBeNull()
  })
})

it('escrita livre não entra na nota nem volta no fim', () => {
  let s = startSession([{ id: 'a' }, { id: 'b' }] as Exercise[])
  s = advance(advance(s, 'ungraded'), 'correct')
  expect(isDone(s)).toBe(true)
  expect(resultOf(s)).toMatchObject({ correct: 1, graded: 1, skipped: 0, score: 100 })
})

describe('ofensiva com 2 folgas por semana', () => {
  // 2026-12-28 é segunda-feira.
  it('conta dias seguidos', () => expect(computeStreak(['2026-12-28', '2026-12-29', '2026-12-30'], '2026-12-30')).toEqual({ days: 3, studiedToday: true, daysOffLeft: 2 }))
  it('hoje sem estudo ainda não gasta folga', () => expect(computeStreak(['2026-12-28'], '2026-12-29')).toEqual({ days: 1, studiedToday: false, daysOffLeft: 2 }))
  it('duas folgas na semana mantêm a sequência', () => expect(computeStreak(['2026-12-28', '2026-12-31'], '2026-12-31')).toEqual({ days: 2, studiedToday: true, daysOffLeft: 0 }))
  it('a terceira falta na mesma semana zera', () => expect(computeStreak(['2026-12-28'], '2027-01-01').days).toBe(0))
  it('as folgas voltam na segunda-feira', () => {
    // Estuda até sexta, folga sábado e domingo, folga segunda e terça, estuda na quarta.
    expect(computeStreak(['2026-12-25', '2026-12-30'], '2026-12-30').days).toBe(2)
  })
  it('recomeça do 1 depois de zerar', () => expect(computeStreak(['2026-12-21', '2026-12-26'], '2026-12-26')).toEqual({ days: 1, studiedToday: true, daysOffLeft: 2 }))
  it('sem estudo e com data futura no aparelho', () => {
    expect(computeStreak([], '2026-12-28').days).toBe(0)
    expect(computeStreak(['2027-05-01'], '2026-12-28').days).toBe(0)
  })
  it('usa o dia local, não o UTC', () => expect(localDay(new Date(2026, 11, 28, 23, 30))).toBe('2026-12-28'))
})

describe('desbloqueio e progresso', () => {
  const unit = { lessons: ['a', 'b', 'c'].map((id) => ({ id })) } as unknown as Unit
  it('concluir libera a próxima, mesmo com nota zero', () => {
    expect(isLessonOpen(unit, 0, {})).toBe(true)
    expect(isLessonOpen(unit, 1, {})).toBe(false)
    const p = recordLesson({}, 'a', 0, 'x')
    expect(isLessonOpen(unit, 1, p)).toBe(true)
    expect(isLessonOpen(unit, 2, p)).toBe(false)
    expect(nextLessonIndex(unit, p)).toBe(1)
  })
  it('guarda a melhor nota', () => {
    let p = recordLesson({}, 'a', 80, 'x')
    p = recordLesson(p, 'a', 50, 'y')
    p = recordLesson(p, 'a', null, 'z')
    expect(p['a']).toEqual({ best: 80, times: 3, lastAt: 'z' })
  })
})

it('embaralha de forma estável, sem perder itens', () => {
  const a = shuffle([1, 2, 3, 4, 5], 'k')
  expect(a).toEqual(shuffle([1, 2, 3, 4, 5], 'k'))
  expect([...a].sort()).toEqual([1, 2, 3, 4, 5])
})

describe('pretérito espanhol', () => {
  it('não aceita o presente no lugar do pretérito', () => {
    expect(gradeText('Ayer compro pan', ['Ayer compré pan'], 'es').status).toBe('wrong')
    expect(gradeText('Ella llego tarde', ['Ella llegó tarde'], 'es').status).toBe('wrong')
    expect(gradeText('El avion salió', ['El avión salió'], 'es').status).toBe('accent')
  })
})

describe('subjuntivo espanhol', () => {
  it('não perdoa o acento que troca o tempo verbal', () => {
    expect(gradeText('me dijo que esperará', ['me dijo que esperara'], 'es').status).toBe('wrong')
    expect(gradeText('quiero que este aquí', ['quiero que esté aquí'], 'es').status).toBe('wrong')
  })
})

describe('porquês, vêm e forró: a grafia muda o sentido', () => {
  it.each([
    ['Quero saber o porque', 'Quero saber o porquê'],
    ['Saiu sem dizer por que', 'Saiu sem dizer por quê'],
    ['Saiu sem dizer porque', 'Saiu sem dizer por quê'],
    ['Ninguém sabe porque foi', 'Ninguém sabe por que foi'],
    ['Elas vem do sul', 'Elas vêm do sul'],
    ['Teve forro', 'Teve forró'],
  ])('%s não vale por %s', (dado, certo) => expect(gradeText(dado, [certo], 'pt').status).toBe('wrong'))
})
