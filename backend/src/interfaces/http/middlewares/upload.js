import multer from 'multer';
import { TAMANHO_MAXIMO_FOTO } from '../../../domain/foto.js';

export const uploadFoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANHO_MAXIMO_FOTO, files: 1, fields: 10, fieldSize: 2048, parts: 12, headerPairs: 50 },
}).single('foto');
