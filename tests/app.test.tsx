import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import raw from '../content/en/a1/unidade-1.json'
import { App } from '../src/App'
import { ExerciseView } from '../src/exercises'
import type { Exercise } from '../src/content/schema'
import { gradeExercise, type Answer } from '../src/engine/grade'
import { dictionaries } from '../src/i18n/strings'
import { defaults, loadAll, save } from '../src/storage/db'
import { StoreProvider } from '../src/store'

const lesson1 = raw.lessons[0]!
beforeEach(async () => {
  window.location.hash = ''
  await save({ ...defaults(), settings: { ...defaults().settings, ui: 'pt' } })
})

describe('app', () => {
  it('da tela inicial à trilha, com só a primeira lição aberta', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /^inglês/i }))
    await userEvent.click(await screen.findByRole('button', { name: /Do zero/ }))
    const first = await screen.findByRole<HTMLButtonElement>('button', { name: /^Lição 1Oi, prazer!/ })
    expect(first.disabled).toBe(false)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Eu sou, você é/ }).disabled).toBe(true)
  })

  it('link direto para lição fechada mostra a trilha', async () => {
    await save({ settings: { ...defaults().settings, ui: 'pt', course: 'en' } })
    window.location.hash = 'licao-en-a1-u1-l4'
    render(<App />)
    expect(await screen.findByRole('heading', { name: new RegExp(raw.title) })).toBeTruthy()
  })

  it('sem voz nem microfone, esconde esses exercícios e mostra o motivo do erro', async () => {
    await save({ settings: { ...defaults().settings, ui: 'pt', course: 'en' } })
    window.location.hash = 'licao-en-a1-u1-l1'
    render(<App />)
    // O jsdom não tem fala nem reconhecimento: saem 1 de ouvir, 1 ditado e 1 de falar.
    expect(await screen.findByText('1/9')).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Goodbye!' }))
    await userEvent.click(screen.getByRole('button', { name: 'Conferir' }))
    expect(screen.getByRole('heading', { name: 'Por que errei?' })).toBeTruthy()
    expect(screen.getByText(lesson1.exercises[0]!.wrong![0]!.note!)).toBeTruthy()
    expect(screen.getByText(lesson1.exercises[0]!.why.example.target)).toBeTruthy()
  })

  it('guarda a lição em andamento e apaga tudo quando o aluno confirma', async () => {
    await save({ settings: { ...defaults().settings, ui: 'pt', course: 'en' }, progress: { x: { best: 90, times: 1, lastAt: '' } }, days: ['2026-12-28'] })
    window.location.hash = 'ajustes'
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar meu progresso' }))
    await userEvent.click(screen.getByRole('button', { name: 'Apagar tudo' }))
    await waitFor(async () => expect((await loadAll()).data).toMatchObject({ progress: {}, days: [], active: {} }))
  })
})

it('troca de curso: cada um guarda sua própria lição, e o português explica no idioma escolhido', async () => {
  const session = { queue: raw.lessons[0]!.exercises.map((e) => e.id), position: 4, first: {}, retryFrom: 12 }
  // Formato antigo, com uma lição só: precisa ser aproveitado.
  await save({ settings: { ...defaults().settings, ui: 'pt', course: 'en' }, active: { lessonId: raw.lessons[0]!.id, seed: 's', session } as never })
  window.location.hash = 'trilha'
  render(<App />)
  expect(await screen.findByText('Continuar, 5 de 12')).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: /Trocar de curso/ }))
  await userEvent.click(await screen.findByRole('button', { name: /português do Brasil/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Español' }))
  expect(await screen.findByText(/Saludar, decir tu nombre/)).toBeTruthy()
  expect(screen.queryByText('Continuar, 5 de 12')).toBeNull()
  await userEvent.click(screen.getByRole('link', { name: /Trocar de curso/ }))
  await userEvent.click(await screen.findByRole('button', { name: /^inglês/i }))
  expect(await screen.findByText('Continuar, 5 de 12')).toBeTruthy()
})

it('escrita livre (B1 em diante): conta palavras, mostra modelo e checklist', async () => {
  const ex: Exercise = { id: 'w', type: 'write', skill: 'writing', why: { rule: 'r', example: { target: 't', native: 'n' } }, task: 'Conte sua semana', minWords: 3, model: 'I worked a lot.', checklist: ['Usei o passado', 'Revisei os verbos'] }
  const props = { ex, lang: 'en', seed: 's', onSubmit: vi.fn(), onAudioFail: vi.fn() } as const
  let value: Answer | null = null
  const ui = (locked: boolean) => <StoreProvider fallback={null}><ExerciseView {...props} value={value} locked={locked} onChange={(a) => { value = a }} /></StoreProvider>
  const view = render(ui(false))
  const box = await screen.findByRole('textbox')
  await userEvent.click(box); await userEvent.paste('I ran home')
  expect(gradeExercise(ex, value!, 'en').correct).toBe(true)
  view.rerender(ui(true))
  expect(screen.getByText('3 de 3 palavras')).toBeTruthy()
  expect(within(screen.getByRole('group', { name: 'Confira no seu texto' })).getAllByRole('checkbox')).toHaveLength(2)
  expect(screen.getByText('I worked a lot.')).toBeTruthy()
})

it('as três interfaces têm as mesmas variáveis em cada texto', () => {
  const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
  for (const k of Object.keys(dictionaries.pt) as (keyof typeof dictionaries.pt)[]) {
    expect(vars(dictionaries.en[k]), k).toBe(vars(dictionaries.pt[k]))
    expect(vars(dictionaries.es[k]), k).toBe(vars(dictionaries.pt[k]))
  }
})
