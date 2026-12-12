import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const nomeValido = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/u;
export const TIPOS = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function armazenamentoFotosEmDisco(pasta) {
  await mkdir(pasta, { recursive: true, mode: 0o750 });

  return {
    async salvar(buffer, extensao) {
      if (!TIPOS[extensao]) throw new Error('Extensão não suportada.');
      const nome = `${randomUUID()}.${extensao}`;
      await writeFile(join(pasta, nome), buffer, { mode: 0o640, flag: 'wx' });
      return nome;
    },

    async remover(nome) {
      if (!nomeValido.test(nome)) return;
      await unlink(join(pasta, nome)).catch(() => {});
    },

    async ler(nome) {
      if (typeof nome !== 'string' || !nomeValido.test(nome)) return null;
      try {
        const conteudo = await readFile(join(pasta, nome));
        return { conteudo, tipo: TIPOS[nome.split('.').pop()] };
      } catch {
        return null;
      }
    },
  };
}
