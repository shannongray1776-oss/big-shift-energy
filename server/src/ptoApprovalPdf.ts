import PDFDocument from 'pdfkit'

function clip(value: string, max: number) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`
}

export function renderSignedPtoPdf(input: {
  facilityName: string
  requestId: string
  staffName: string
  role: string
  kind: string
  dates: string
  shift: string
  zone: string
  note: string
  signerName: string
  signerTitle: string
  signedAt: string
  signaturePng?: string
  amendmentLine?: string
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margins: { top: 36, bottom: 28, left: 42, right: 42 } })
    const chunks: Buffer[] = []
    doc.on('data', (chunk) => chunks.push(chunk as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.addPage = (() => doc) as typeof doc.addPage
    doc.fillColor('#07294A').font('Times-Bold').fontSize(14).text(clip(input.facilityName || 'Facility', 64), { lineBreak: false })
    doc.moveDown(0.3)
    doc.fontSize(12).text('Paid Time Off / Time-Off Request Approval', { align: 'center' })
    doc.font('Times-Roman').fontSize(9).text(`Request ID: ${clip(input.requestId, 32)}`, { align: 'right' })
    doc.moveDown(0.4)
    doc.font('Times-Bold').fontSize(10)
    const stampWidth = doc.widthOfString('APPROVED') + 18
    const stampY = doc.y
    doc.lineWidth(1.5).rect(42, stampY, stampWidth, 16).stroke('#067647')
    doc.fillColor('#067647').text('APPROVED', 42, stampY + 3, { width: stampWidth, align: 'center', characterSpacing: 1, lineBreak: false })
    doc.fillColor('#07294A').lineWidth(1)
    doc.y = stampY + 24
    doc.font('Times-Roman').fontSize(10)
    doc.text(`Employee: ${clip(input.staffName, 70)}`)
    doc.text(`Role: ${clip(input.role, 40)}`)
    doc.text(`Request type: ${clip(input.kind, 40)}`)
    doc.text(`Dates: ${clip(input.dates, 90)}`)
    doc.text(`Shift: ${clip(input.shift, 40)}`)
    doc.text(`Unit/Floor: ${clip(input.zone, 40)}`)
    doc.text(`Note: ${clip(input.note || 'None', 180)}`, { width: 520, height: 28, ellipsis: true })
    if (input.amendmentLine) {
      doc.font('Times-Roman').fontSize(8).fillColor('#52647A')
        .text(clip(input.amendmentLine, 140), { width: 520, lineBreak: false })
      doc.fillColor('#07294A').fontSize(10)
    }
    const lineY = Math.min(doc.y + 32, 680)
    if (input.signaturePng?.startsWith('data:image/png;base64,')) {
      try {
        doc.image(Buffer.from(input.signaturePng.split(',')[1], 'base64'), 42, lineY - 26, { height: 24 })
      } catch {
        // Keep the signature line if the image cannot be drawn.
      }
    }
    if (input.signedAt) doc.font('Times-Roman').fontSize(8).text(clip(input.signedAt, 42), 320, lineY - 12, { width: 220, lineBreak: false })
    doc.moveTo(42, lineY).lineTo(290, lineY).stroke('#07294A')
    doc.moveTo(320, lineY).lineTo(520, lineY).stroke('#07294A')
    doc.font('Times-Bold').fontSize(8).fillColor('#07294A')
      .text('Administrator / DON Signature', 42, lineY + 4, { lineBreak: false })
      .text('Date', 320, lineY + 4, { lineBreak: false })
    doc.font('Times-Roman').fontSize(8).fillColor('#52647A')
      .text(`Electronically signed by ${clip(input.signerName, 40)}${input.signerTitle ? `, ${clip(input.signerTitle, 36)}` : ''}`, 42, lineY + 16, { width: 280, lineBreak: false })
    doc.fontSize(8).fillColor('#52647A').text(`${clip(input.facilityName, 54)}, Confidential Personnel Record`, 42, 748, { lineBreak: false })
    doc.end()
  })
}
