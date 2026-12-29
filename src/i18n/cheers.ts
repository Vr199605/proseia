import type { Lang } from '../content/schema'

/** O elogio de quem acerta vem na língua que a pessoa está aprendendo, não na da interface. */
export const CHEERS: Record<Lang, [string, string, string]> = {
  en: ['That’s it!', 'Spot on!', 'Well done!'],
  es: ['¡Eso es!', '¡Exacto!', '¡Muy bien!'],
  it: ['Esatto!', 'Giusto!', 'Molto bene!'],
  fr: ['C’est ça !', 'Exactement !', 'Très bien !'],
  pt: ['Isso mesmo!', 'Desenrolou!', 'Certinho!'],
}
