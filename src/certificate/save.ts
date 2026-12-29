interface Downloads { save(file: { filename: string; data: Blob }): Promise<unknown> }
type Host = { claude?: { use?(name: 'downloads'): Promise<Downloads | null> } }

/** Entrega o arquivo. Devolve false se a pessoa desistiu de salvar. */
export async function saveFile(filename: string, data: Blob): Promise<boolean> {
  // Aberto como artefato do Claude, a página não pode baixar sozinha: quem salva é o visualizador.
  const host = (window as Host).claude
  if (host?.use) {
    const downloads = await host.use('downloads')
    if (!downloads) throw new Error('downloads indisponível')
    try {
      await downloads.save({ filename, data })
      return true
    } catch (e) {
      if ((e as { code?: string }).code === 'declined') return false
      throw e
    }
  }
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
