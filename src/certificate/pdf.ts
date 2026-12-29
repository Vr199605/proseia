import type { jsPDF } from 'jspdf'
import atkinsonUrl from './fonts/atkinson.ttf?url'
import caprasimoUrl from './fonts/caprasimo.ttf?url'

export interface CertificateText {
  title: string
  presentedTo: string
  name: string
  body: string
  scores: { label: string; value: string }[]
  date: string
  disclaimer: string
}

const INK = '#231a3d'
const MANGA = '#ffc933'

async function base64(url: string): Promise<string> {
  // Na página única a fonte já vem embutida em base64.
  const inline = /^data:[^,]*;base64,(.*)$/s.exec(url)
  if (inline) return inline[1]!
  const res = await fetch(url)
  if (!res.ok) throw new Error(`fonte: ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(s)
}

/** Desenha o SVG do mascote como imagem. Se o navegador não conseguir, o certificado sai sem ele. */
async function mascot(svg: string): Promise<string | null> {
  try {
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 1150; c.height = 800
    const g = c.getContext('2d')!
    g.fillStyle = MANGA
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/png')
  } catch {
    return null
  }
}

/** Reduz o corpo da letra até o texto caber na largura. */
function fit(doc: jsPDF, text: string, size: number, width: number) {
  doc.setFontSize(size)
  while (size > 12 && doc.getTextWidth(text) > width) doc.setFontSize(--size)
}

export async function buildCertificate(t: CertificateText, tito: string | null): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const [atkinson, caprasimo, image] = await Promise.all([base64(atkinsonUrl), base64(caprasimoUrl), tito ? mascot(tito) : null])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: `${t.title}: ${t.name}`, creator: 'Proseia' })
  for (const [file, data, name] of [['a.ttf', atkinson, 'Atkinson'], ['c.ttf', caprasimo, 'Caprasimo']] as const) {
    doc.addFileToVFS(file, data)
    doc.addFont(file, name, 'normal')
  }
  const print = (s: string, x: number, y: number, size: number, font = 'Atkinson') => { doc.setFont(font); doc.setFontSize(size); doc.text(s, x, y) }

  // Faixa de papel amarelo com o Tito, como a capa de um folheto.
  doc.setFillColor(MANGA); doc.rect(0, 0, 88, 210, 'F')
  doc.setTextColor(INK)
  print('Proseia', 14, 32, 40, 'Caprasimo')
  if (image) doc.addImage(image, 'PNG', 8, 132, 72, 50)

  const x = 104, w = 177
  doc.setFont('Caprasimo'); fit(doc, t.title, 30, w); doc.text(t.title, x, 40)
  print(t.presentedTo, x, 58, 13)
  // A letra de título só tem o latim ocidental. Nomes como "Łukasz" usam a do texto.
  doc.setFont(/^[\u0020-\u00ff]*$/.test(t.name) ? 'Caprasimo' : 'Atkinson'); fit(doc, t.name, 34, w); doc.text(t.name, x, 74)
  doc.setDrawColor('#a9793f'); doc.setLineWidth(0.9); doc.line(x, 79, x + w, 79)
  doc.setFont('Atkinson'); doc.setFontSize(14)
  doc.text(doc.splitTextToSize(t.body, w) as string[], x, 91, { lineHeightFactor: 1.4 })

  const col = w / t.scores.length
  t.scores.forEach((s, i) => {
    doc.setFont('Caprasimo'); fit(doc, s.value, 22, col - 3); doc.text(s.value, x + i * col, 126)
    doc.setFont('Atkinson'); fit(doc, s.label, 11, col - 3); doc.text(s.label, x + i * col, 133)
  })
  print(t.date, x, 156, 13)
  doc.setFontSize(11)
  doc.text(doc.splitTextToSize(t.disclaimer, w) as string[], x, 178, { lineHeightFactor: 1.35 })
  return doc.output('blob')
}
