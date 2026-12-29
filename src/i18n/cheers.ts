import type { Lang } from '../content/schema'

/** O elogio de quem acerta vem na língua que a pessoa está aprendendo, não na da interface. */
export const CHEERS: Record<Lang, [string, string, string]> = {
  en: ['That’s it!', 'Spot on!', 'Well done!'],
  es: ['¡Eso es!', '¡Exacto!', '¡Muy bien!'],
  it: ['Esatto!', 'Giusto!', 'Molto bene!'],
  fr: ['C’est ça !', 'Exactement !', 'Très bien !'],
  pt: ['Isso mesmo!', 'Desenrolou!', 'Certinho!'],
}

/** As outras reações (erro, avisos e telas de conclusão), também na língua do curso. */
export const REACT = {
  en: { wrong: 'A bit tangled', accent: 'Good, but watch the accent', apostrophe: 'Good, but the apostrophe is missing', retry: 'Once more, no rush', pairWrong: 'Those two do not match', lessonDone: 'Lesson finished', unitDone: 'Unit finished', perfect: 'No mistakes in this lesson.', reviewDone: 'Review finished', passed: 'You passed!', failed: 'Not this time' },
  es: { wrong: 'Se enredó un poco', accent: 'Vale, pero ojo con la tilde', apostrophe: 'Vale, pero falta el apóstrofo', retry: 'Otra vez, sin prisa', pairWrong: 'Esos dos no van juntos', lessonDone: 'Lección terminada', unitDone: 'Unidad terminada', perfect: 'Ningún error en esta lección.', reviewDone: 'Repaso terminado', passed: '¡Has aprobado!', failed: 'Esta vez no' },
  it: { wrong: 'Un piccolo intoppo', accent: 'Bene, ma attenzione all’accento', apostrophe: 'Bene, ma manca l’apostrofo', retry: 'Di nuovo, con calma', pairWrong: 'Questi due non vanno insieme', lessonDone: 'Lezione completata', unitDone: 'Unità completata', perfect: 'Nessun errore in questa lezione.', reviewDone: 'Ripasso completato', passed: 'Esame superato!', failed: 'Questa volta no' },
  fr: { wrong: 'Pas tout à fait', accent: 'Bien, mais attention à l’accent', apostrophe: 'Bien, mais il manque l’apostrophe', retry: 'Encore une fois, sans se presser', pairWrong: 'Ces deux-là ne vont pas ensemble', lessonDone: 'Leçon terminée', unitDone: 'Unité terminée', perfect: 'Aucune erreur dans cette leçon.', reviewDone: 'Révision terminée', passed: 'Examen réussi !', failed: 'Pas cette fois' },
  pt: { wrong: 'Enrolou um pouco', accent: 'Valeu, mas olhe o acento', apostrophe: 'Valeu, mas falta o apóstrofo', retry: 'De novo, sem pressa', pairWrong: 'Esses dois não combinam', lessonDone: 'Lição concluída', unitDone: 'Unidade concluída', perfect: 'Nenhum erro nesta lição.', reviewDone: 'Revisão concluída', passed: 'Você passou!', failed: 'Ainda não foi desta vez' },
} satisfies Record<Lang, Record<string, string>>
