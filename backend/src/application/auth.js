import { randomBytes } from 'node:crypto';
import { Conflito, NaoAutenticado } from '../domain/erros.js';
import { dadosCadastro, dadosLogin } from '../domain/usuario.js';

export const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60 * 1000;
const FALHA_LOGIN = 'E-mail ou senha inválidos.';

const publico = ({ id, nome, email, tipo }) => ({ id, nome, email, tipo });

export function casosDeUsoAuth({ usuarios, sessoes, senhas, tokens, agora = () => new Date() }) {
  let hashFicticio;
  const obterHashFicticio = async () => (hashFicticio ??= await senhas.gerarHash(randomBytes(24).toString('hex')));

  async function abrirSessao(usuario) {
    const token = tokens.gerar();
    const expiraEm = new Date(agora().getTime() + DURACAO_SESSAO_MS);
    await sessoes.criar({ hash: tokens.hash(token), usuarioId: usuario.id, expiraEm });
    return { usuario: publico(usuario), token, expiraEm };
  }

  return {
    async registrar(input) {
      const { senha, ...dados } = dadosCadastro(input);
      if (await usuarios.buscarPorEmail(dados.email)) throw new Conflito('E-mail já cadastrado.');
      const usuario = await usuarios.criar({ ...dados, senhaHash: await senhas.gerarHash(senha) });
      if (!usuario) throw new Conflito('E-mail já cadastrado.');
      return abrirSessao(usuario);
    },

    async entrar(input) {
      const { email, senha } = dadosLogin(input);
      const usuario = await usuarios.buscarPorEmail(email);
      if (!usuario) {
        await senhas.verificar(await obterHashFicticio(), senha);
        throw new NaoAutenticado(FALHA_LOGIN);
      }
      if (!(await senhas.verificar(usuario.senhaHash, senha))) throw new NaoAutenticado(FALHA_LOGIN);
      return abrirSessao(usuario);
    },

    async sair(token) {
      if (token) await sessoes.remover(tokens.hash(token));
    },

    async usuarioDaSessao(token) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
      const usuario = await sessoes.buscarUsuario(tokens.hash(token));
      return usuario ? publico(usuario) : null;
    },
  };
}
