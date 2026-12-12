import { createHash, randomBytes } from 'node:crypto';

export function servicoTokens() {
  return {
    gerar: () => randomBytes(32).toString('base64url'),
    hash: (token) => createHash('sha256').update(token, 'utf8').digest(),
  };
}
