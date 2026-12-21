export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(agency\)/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  const rows = a.length + 1
  const cols = b.length + 1
  const matrix: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(0))

  for (let i = 0; i < rows; i += 1) matrix[i][0] = i
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      )
    }
  }

  return matrix[a.length][b.length]
}

export function namesLikelySame(left: string, right: string): boolean {
  const a = normalizeName(left)
  const b = normalizeName(right)
  if (!a || !b) return false
  if (a === b) return true
  if (levenshtein(a, b) <= 2) return true

  const aParts = a.split(' ')
  const bParts = b.split(' ')
  if (aParts.length >= 2 && bParts.length >= 2) {
    const aFirst = aParts[0]
    const bFirst = bParts[0]
    const aLast = aParts[aParts.length - 1]
    const bLast = bParts[bParts.length - 1]
    if (levenshtein(aLast, bLast) <= 1 && levenshtein(aFirst, bFirst) <= 2) {
      return true
    }
  }

  return false
}

export function pickDisplayName(names: string[]): string {
  const counts = new Map<string, number>()
  for (const name of names) {
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }

  return [...counts.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]
    return a[0].localeCompare(b[0])
  })[0][0]
}
