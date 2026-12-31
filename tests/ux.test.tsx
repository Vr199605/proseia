/** Um teste por item da rodada de UX de 31/12/2026. */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from '../src/App'
import { CHEERS, REACT } from '../src/i18n/cheers'
import { defaults, save, type Saved, type Settings } from '../src/storage/db'

async function open(route: string, data: Partial<Saved> = {}, settings: Partial<Settings> = {}) {
  window.location.hash = route
  await save({ ...defaults(), ...data, settings: { ...defaults().settings, ui: 'pt', course: 'en', ...settings } })
  return render(<App />)
}
beforeEach(() => { history.replaceState(null, ''); document.title = '' })

describe('item 1: feedback no idioma da interface', () => {
  it('erro na lição de inglês com interface em português', async () => {
    await open('licao-en-a1-u1-l1')
    await userEvent.click(await screen.findByRole('radio', { name: 'Goodbye!' }))
    await userEvent.click(screen.getByRole('button', { name: 'Conferir' }))
    expect(screen.getByText('Quase lá')).toBeTruthy()
    expect(screen.queryByText('A bit tangled')).toBeNull()
  })
  it('só existem títulos nos três idiomas de interface', () => {
    expect(Object.keys(CHEERS).sort()).toEqual(['en', 'es', 'pt'])
    expect(REACT.pt.retry).toBe('De novo, sem pressa')
  })
})

describe('itens 10 e 13', () => {
  it('voltar dos termos não trava quando o scrollTo devolve uma Promise (Chrome novo)', async () => {
    const original = window.scrollTo
    window.scrollTo = (() => Promise.resolve()) as unknown as typeof window.scrollTo
    await open('termos', {}, { course: null })
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('heading', { name: 'O que você quer aprender?' })).toBeTruthy()
    window.scrollTo = original
  })
  it('título da aba por tela', async () => {
    await open('gramatica')
    await screen.findByRole('heading', { name: 'Guia de gramática' })
    expect(document.title).toBe('Proseia — Gramática')
  })
})
