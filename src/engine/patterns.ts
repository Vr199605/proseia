/**
 * Expande um padrão em todas as respostas possíveis.
 * "{I am|I'm} from {Brazil|Brasil}" → 4 frases. Opção vazia é permitida: "{Eu |}sou a Ana".
 */
export function expand(pattern: string): string[] {
  const m = /\{([^{}]*)\}/.exec(pattern)
  if (!m) return [pattern.replace(/\s+/g, ' ').trim()]
  const before = pattern.slice(0, m.index)
  const after = pattern.slice(m.index + m[0].length)
  return m[1]!.split('|').flatMap((opt) => expand(before + opt + after))
}
