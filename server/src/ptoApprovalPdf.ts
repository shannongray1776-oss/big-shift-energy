import PDFDocument from 'pdfkit'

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
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margins: { top: 48, bottom: 36, left: 48, right: 48 } })
    const chunks: Buffer[] = []
    doc.on('data', (chunk) => chunks.push(chunk as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.fillColor('#07294A').font('Times-Bold').fontSize(18).text(input.facilityName || 'Facility')
    doc.moveDown(0.4)
    doc.fontSize(14).text('Paid Time Off / Time-Off Request Approval', { align: 'center' })
    doc.font('Times-Roman').fontSize(10).text(`Request ID: ${input.requestId}`, { align: 'right' })
    doc.moveDown()
    doc.font('Times-Bold').fontSize(11)
    const stampWidth = doc.widthOfString('APPROVED') + 22
    doc.lineWidth(2).rect(48, doc.y, stampWidth, 18).stroke('#067647')
    doc.fillColor('#067647').text('APPROVED', 48, doc.y + 4, { width: stampWidth, align: 'center', characterSpacing: 1.1 })
    doc.fillColor('#07294A').lineWidth(1)
    doc.moveDown(0.8)
    doc.font('Times-Roman').fontSize(11)
    doc.text(`Employee: ${input.staffName}`)
    doc.text(`Role: ${input.role}`)
    doc.text(`Request type: ${input.kind}`)
    doc.text(`Dates: ${input.dates}`)
    doc.text(`Shift: ${input.shift}`)
    doc.text(`Unit/Floor: ${input.zone}`)
    doc.text(`Note: ${input.note || 'None'}`)
    doc.moveDown()
    const lineY = doc.y + 36
    if (input.signaturePng?.startsWith('data:image/png;base64,')) {
      doc.image(Buffer.from(input.signaturePng.split(',')[1], 'base64'), 48, lineY - 34, { height: 32 })
    }
    if (input.signedAt) doc.font('Times-Roman').fontSize(9).text(input.signedAt, 320, lineY - 14, { width: 220 })
    doc.moveTo(48, lineY).lineTo(290, lineY).stroke('#07294A')
    doc.moveTo(320, lineY).lineTo(520, lineY).stroke('#07294A')
    doc.font('Times-Bold').fontSize(9).fillColor('#07294A')
      .text('Administrator / DON Signature', 48, lineY + 4)
      .text('Date', 320, lineY + 4)
    doc.font('Times-Roman').fontSize(9).fillColor('#52647A')
      .text(`Electronically signed by ${input.signerName}${input.signerTitle ? `, ${input.signerTitle}` : ''}`, 48, lineY + 16)
    doc.moveDown(2)
    doc.fontSize(9).fillColor('#52647A').text(`${input.facilityName}, Confidential Personnel Record`)
    doc.end()
  })
}
