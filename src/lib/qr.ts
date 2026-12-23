import QRCode from 'qrcode'

export async function qrSvgMarkup(text: string, size = 196): Promise<string> {
  return QRCode.toString(text, {
    type: 'svg',
    width: size,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#141413',
      light: '#ffffff',
    },
  })
}
