import { DadosInvalidos } from './erros.js';

export const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

export function extensaoDaFoto(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    throw new DadosInvalidos('Arquivo de imagem inválido.', { foto: 'formato' });
  }
  if (buffer.length > TAMANHO_MAXIMO_FOTO) {
    throw new DadosInvalidos('A foto deve ter até 5 MB.', { foto: 'tamanho' });
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new DadosInvalidos('Envie uma foto JPEG, PNG ou WebP.', { foto: 'formato' });
}

export function urlDaFoto(nome) {
  return nome ? `/api/fotos/${nome}` : null;
}
