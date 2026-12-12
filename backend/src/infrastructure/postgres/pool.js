import pg from 'pg';

export function criarPool(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000,
  });
  pool.on('error', (erro) => console.error('Erro no pool do PostgreSQL:', erro.message));
  return pool;
}

export async function emTransacao(pool, fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}

export const VIOLACAO_UNICA = '23505';
export const TAMANHO_PAGINA = 20;
export const deslocamento = (pagina) => (pagina - 1) * TAMANHO_PAGINA;
