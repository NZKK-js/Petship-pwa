import QRCode from 'qrcode';

export function geradorQr() {
  return {
    png: (texto) => QRCode.toBuffer(texto, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 512 }),
  };
}
