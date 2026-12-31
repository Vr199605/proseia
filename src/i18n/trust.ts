import type { UiLang } from './strings'

export const ISSUES = 'https://github.com/Vr199605/proseia/issues'

interface Trust { title: string; faq: [string, string][]; contactTitle: string; contact: string; contactLink: string; privacy: string; terms: string; hosting: string; termsList: string[] }

/** Só afirma o que o app faz hoje: sem promessas, números de alunos ou depoimentos. */
export const TRUST: Record<UiLang, Trust> = {
  pt: {
    title: 'Grátis pra sempre? Como se sustenta?',
    faq: [
      ['Quanto custa?', 'Hoje tudo é grátis. Não há plano pago, anúncio nem venda de dados.'],
      ['Como se sustenta?', 'É um projeto pessoal de Victor Ricardo. O app não tem contas nem banco de dados de alunos, o que mantém a estrutura simples.'],
      ['Preciso de cadastro?', 'Não. O progresso fica só neste aparelho, então não passa para outro celular.'],
      ['O certificado é oficial?', 'Não. Ele é interno da Proseia e não substitui exames reconhecidos.'],
    ],
    contactTitle: 'Contato', contact: 'Achou um erro ou tem uma sugestão? Escreva na página do projeto (precisa de conta no GitHub).', contactLink: 'Abrir a página do projeto',
    privacy: 'Privacidade', terms: 'Termos de uso',
    hosting: 'O site é hospedado na Vercel, que, como qualquer hospedagem, recebe os dados técnicos do acesso.',
    termsList: ['A Proseia é um app gratuito para estudo pessoal.', 'O conteúdo pode ter erros. Avise pela página do projeto.', 'O certificado é interno e não é uma certificação oficial de proficiência.', 'O progresso fica no seu aparelho e se perde se você apagar os dados do navegador.'],
  },
  en: {
    title: 'Free forever? How is it kept running?',
    faq: [
      ['What does it cost?', 'Today everything is free. There is no paid plan, no ads and no sale of data.'],
      ['How is it kept running?', 'It is a personal project by Victor Ricardo. The app has no accounts and no student database, which keeps it simple.'],
      ['Do I need to sign up?', 'No. Your progress stays on this device only, so it does not move to another phone.'],
      ['Is the certificate official?', 'No. It is internal to Proseia and does not replace recognised exams.'],
    ],
    contactTitle: 'Contact', contact: 'Found a mistake or have a suggestion? Write on the project page (a GitHub account is needed).', contactLink: 'Open the project page',
    privacy: 'Privacy', terms: 'Terms of use',
    hosting: 'The site is hosted on Vercel which, like any host, receives the technical data of your visit.',
    termsList: ['Proseia is a free app for personal study.', 'The content may contain mistakes. Report them on the project page.', 'The certificate is internal and is not an official proficiency certification.', 'Your progress stays on your device and is lost if you clear your browser data.'],
  },
  es: {
    title: '¿Gratis para siempre? ¿Cómo se sostiene?',
    faq: [
      ['¿Cuánto cuesta?', 'Hoy todo es gratis. No hay plan de pago, anuncios ni venta de datos.'],
      ['¿Cómo se sostiene?', 'Es un proyecto personal de Victor Ricardo. La app no tiene cuentas ni base de datos de alumnos, lo que mantiene la estructura simple.'],
      ['¿Necesito registrarme?', 'No. Tu progreso queda solo en este dispositivo, así que no pasa a otro teléfono.'],
      ['¿El certificado es oficial?', 'No. Es interno de Proseia y no sustituye exámenes reconocidos.'],
    ],
    contactTitle: 'Contacto', contact: '¿Encontraste un error o tienes una sugerencia? Escribe en la página del proyecto (hace falta cuenta de GitHub).', contactLink: 'Abrir la página del proyecto',
    privacy: 'Privacidad', terms: 'Términos de uso',
    hosting: 'El sitio está alojado en Vercel que, como cualquier alojamiento, recibe los datos técnicos de la visita.',
    termsList: ['Proseia es una app gratuita para el estudio personal.', 'El contenido puede tener errores. Avisa en la página del proyecto.', 'El certificado es interno y no es una certificación oficial de dominio.', 'Tu progreso queda en tu dispositivo y se pierde si borras los datos del navegador.'],
  },
}
