const SIG_EOCD = 0x06054b50
const SIG_CENTRAL = 0x02014b50

function readU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
}

function findEocd(bytes: Uint8Array): number {
  const min = Math.max(0, bytes.length - 22 - 0xffff)
  for (let index = bytes.length - 22; index >= min; index -= 1) {
    if (readU32(bytes, index) === SIG_EOCD) return index
  }
  throw new Error('That file is not a readable .xlsx workbook.')
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(data)
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

async function unzip(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const eocd = findEocd(bytes)
  const count = readU16(bytes, eocd + 10)
  let cursor = readU32(bytes, eocd + 16)
  const files = new Map<string, Uint8Array>()

  for (let index = 0; index < count; index += 1) {
    if (readU32(bytes, cursor) !== SIG_CENTRAL) break
    const method = readU16(bytes, cursor + 10)
    const compSize = readU32(bytes, cursor + 20)
    const nameLength = readU16(bytes, cursor + 28)
    const extraLength = readU16(bytes, cursor + 30)
    const commentLength = readU16(bytes, cursor + 32)
    const localOffset = readU32(bytes, cursor + 42)
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength))
    const localNameLength = readU16(bytes, localOffset + 26)
    const localExtraLength = readU16(bytes, localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    const compressed = bytes.subarray(dataStart, dataStart + compSize)
    const normalized = name.replace(/\\/g, '/').replace(/^\//, '')
    if (!normalized.endsWith('/')) {
      if (method === 0) files.set(normalized, compressed)
      else if (method === 8) files.set(normalized, await inflateRaw(compressed))
    }
    cursor += 46 + nameLength + extraLength + commentLength
  }

  return files
}

function decodeXml(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function textFromXml(fragment: string): string {
  const parts = [...fragment.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((match) => decodeXml(match[1]))
  return parts.join('')
}

function columnIndex(cellRef: string): number {
  const letters = cellRef.replace(/[^A-Z]/gi, '').toUpperCase()
  let index = 0
  for (const char of letters) index = index * 26 + (char.charCodeAt(0) - 64)
  return Math.max(0, index - 1)
}

function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((match) => textFromXml(match[1]))
}

function sheetRows(xml: string, strings: string[]): string[][] {
  const matrix: string[][] = []
  for (const rowMatch of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowNumber = Number(rowMatch[1].match(/\br="(\d+)"/)?.[1] ?? matrix.length + 1)
    const row: string[] = []
    for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1]
      const inner = cellMatch[2] ?? ''
      const ref = attrs.match(/\br="([A-Z]+\d+)"/i)?.[1] ?? ''
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] ?? ''
      const column = ref ? columnIndex(ref) : row.length
      let value = ''
      if (type === 's') {
        const index = Number(inner.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? '')
        value = strings[index] ?? ''
      } else if (type === 'inlineStr') {
        value = textFromXml(inner)
      } else {
        value = decodeXml(inner.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? '')
      }
      row[column] = value
    }
    matrix[rowNumber - 1] = row
  }

  const width = matrix.reduce((max, row) => Math.max(max, row?.length ?? 0), 0)
  return matrix
    .map((row) => Array.from({ length: width }, (_, index) => row?.[index] ?? ''))
    .filter((row) => row.some((cell) => cell.trim()))
}

function worksheetPath(files: Map<string, Uint8Array>): string {
  const rels = files.get('xl/_rels/workbook.xml.rels')
  if (!rels) return 'xl/worksheets/sheet1.xml'
  const xml = new TextDecoder().decode(rels)
  const target = [...xml.matchAll(/<Relationship\b([^>]*?)\/>/g)]
    .map((match) => match[1])
    .find((attrs) => /worksheet/i.test(attrs))
    ?.match(/\bTarget="([^"]+)"/)?.[1]
  if (!target) return 'xl/worksheets/sheet1.xml'
  const cleaned = target.replace(/\\/g, '/').replace(/^\//, '')
  return cleaned.startsWith('xl/') ? cleaned : `xl/${cleaned.replace(/^\.\.\//, '')}`
}

export async function xlsxToRows(buffer: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(new Uint8Array(buffer))
  const sheet = files.get(worksheetPath(files))
  if (!sheet) throw new Error('That workbook has no readable worksheet.')
  const stringsFile = files.get('xl/sharedStrings.xml')
  const strings = stringsFile ? sharedStrings(new TextDecoder().decode(stringsFile)) : []
  return sheetRows(new TextDecoder().decode(sheet), strings)
}
