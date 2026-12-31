import type { UiLang } from './strings'

/** Os títulos de feedback vêm sempre no idioma da interface. A língua aprendida aparece na resposta em destaque. */
export const CHEERS: Record<UiLang, [string, string, string]> = {
  en: ['That’s it!', 'Spot on!', 'Well done!'],
  es: ['¡Eso es!', '¡Exacto!', '¡Muy bien!'],
  pt: ['Isso mesmo!', 'Desenrolou!', 'Certinho!'],
}

/** As outras reações (erro, avisos e telas de conclusão), no mesmo idioma. */
export const REACT = {
  en: { wrong: 'A bit tangled', accent: 'Good, but watch the accent', apostrophe: 'Good, but the apostrophe is missing', retry: 'Once more, no rush', pairWrong: 'Those two do not match', lessonDone: 'Lesson finished', unitDone: 'Unit finished', perfect: 'No mistakes in this lesson.', reviewDone: 'Review finished', passed: 'You passed!', failed: 'Not this time' },
  es: { wrong: 'Se enredó un poco', accent: 'Vale, pero ojo con la tilde', apostrophe: 'Vale, pero falta el apóstrofo', retry: 'Otra vez, sin prisa', pairWrong: 'Esos dos no van juntos', lessonDone: 'Lección terminada', unitDone: 'Unidad terminada', perfect: 'Ningún error en esta lección.', reviewDone: 'Repaso terminado', passed: '¡Has aprobado!', failed: 'Esta vez no' },
  pt: { wrong: 'Quase lá', accent: 'Valeu, mas olhe o acento', apostrophe: 'Valeu, mas falta o apóstrofo', retry: 'De novo, sem pressa', pairWrong: 'Esses dois não combinam', lessonDone: 'Lição concluída', unitDone: 'Unidade concluída', perfect: 'Nenhum erro nesta lição.', reviewDone: 'Revisão concluída', passed: 'Você passou!', failed: 'Ainda não foi desta vez' },
} satisfies Record<UiLang, Record<string, string>>
