export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

export function countWords(text: string): number {
  const stripped = text.replace(/\[PAGE \d+\]/g, ' ')
  return stripped.split(/\s+/).filter(Boolean).length
}
