function decodePdfLiteral(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\(\d{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)))
}

function extractOperators(source: string): string[] {
  const chunks: string[] = []
  for (const match of source.matchAll(/\((?:\\.|[^\\)])*\)\s*Tj/g)) {
    chunks.push(decodePdfLiteral(match[0].replace(/\)\s*Tj$/, '').slice(1)))
  }
  for (const match of source.matchAll(/\[(.*?)\]\s*TJ/gs)) {
    const inner = [...match[1].matchAll(/\((?:\\.|[^\\)])*\)/g)].map((item) => decodePdfLiteral(item[0].slice(1, -1)))
    if (inner.length > 0) chunks.push(inner.join(''))
  }
  return chunks
}

async function inflatePdf(data: Uint8Array): Promise<Uint8Array | null> {
  try {
    const copy = new Uint8Array(data)
    const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    try {
      const copy = new Uint8Array(data)
      const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    } catch {
      return null
    }
  }
}

function latin1(bytes: Uint8Array): string {
  let text = ''
  for (let index = 0; index < bytes.length; index += 1) text += String.fromCharCode(bytes[index])
  return text
}

export interface PdfSummary {
  pageCount: number
  text: string
  lines: string[]
  staffHints: string[]
}

export async function summarizePdf(buffer: ArrayBuffer): Promise<PdfSummary> {
  const bytes = new Uint8Array(buffer)
  const raw = latin1(bytes)
  const pageCount = Math.max(1, (raw.match(/\/Type\s*\/Page\b/g) ?? []).length)
  const texts: string[] = extractOperators(raw)

  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  for (const match of raw.matchAll(streamPattern)) {
    const start = match.index ?? 0
    const header = raw.slice(Math.max(0, start - 180), start)
    const payload = match[1]
    const encoded = new Uint8Array(payload.length)
    for (let index = 0; index < payload.length; index += 1) encoded[index] = payload.charCodeAt(index) & 0xff
    const inflated = /\/FlateDecode/.test(header) ? await inflatePdf(encoded) : encoded
    if (!inflated) continue
    texts.push(...extractOperators(latin1(inflated)))
  }

  const lines = texts
    .join('\n')
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  const staffHints = [
    ...new Set(
      lines.filter((line) => /\b(RN|LPN|CNA|LVN)\b/i.test(line) || /\b(7A|3P|11P|House|Floor)\b/i.test(line)),
    ),
  ].slice(0, 12)

  return {
    pageCount,
    text: lines.join('\n'),
    lines: lines.slice(0, 40),
    staffHints,
  }
}
