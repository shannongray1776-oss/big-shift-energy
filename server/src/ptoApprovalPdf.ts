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
    doc.font('Times-Bold').text('APPROVED')
    doc.moveDown(0.5)
    doc.font('Times-Roman').fontSize(11)
    doc.text(`Employee: ${input.staffName}`)
    doc.text(`Role: ${input.role}`)
    doc.text(`Request type: ${input.kind}`)
    doc.text(`Dates: ${input.dates}`)
    doc.text(`Shift: ${input.shift}`)
    doc.text(`Unit/Floor: ${input.zone}`)
    doc.text(`Note: ${input.note || 'None'}`)
    doc.moveDown()
    if (input.signaturePng?.startsWith('data:image/png;base64,')) {
      doc.image(Buffer.from(input.signaturePng.split(',')[1], 'base64'), { height: 42 })
    }
    doc.moveDown(0.3)
    doc.font('Times-Bold').text('Administrator / DON Signature')
    doc.font('Times-Roman').text(`Electronically signed by ${input.signerName}${input.signerTitle ? `, ${input.signerTitle}` : ''}`)
    doc.text(input.signedAt || '')
    doc.moveDown(2)
    doc.fontSize(9).fillColor('#52647A').text(`${input.facilityName}, Confidential Personnel Record`)
    doc.end()
  })
}
