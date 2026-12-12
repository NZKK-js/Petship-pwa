import argon2 from 'argon2';

export function servicoSenhasArgon2({ memoryCost = 19_456, timeCost = 2 } = {}) {
  const opcoes = { type: argon2.argon2id, memoryCost, timeCost, parallelism: 1 };
  return {
    gerarHash: (senha) => argon2.hash(senha, opcoes),
    async verificar(hash, senha) {
      try {
        return await argon2.verify(hash, senha);
      } catch {
        return false;
      }
    },
  };
}
