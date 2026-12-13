import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DadosInvalidos, Proibido } from '../../src/domain/erros.js';
import { extensaoDaFoto } from '../../src/domain/foto.js';
import { coordenadas, raioKm } from '../../src/domain/localizacao.js';
import { dadosLeitura, dadosPet, visaoPublica } from '../../src/domain/pet.js';
import { dadosInscricao } from '../../src/domain/push.js';
import { dadosCadastro } from '../../src/domain/usuario.js';
import { pagina } from '../../src/domain/validacao.js';

const tutor = { id: 'u1', tipo: 'tutor' };
const ong = { id: 'u2', tipo: 'ong' };

describe('usuário', () => {
  test('normaliza e-mail e aceita tipo tutor por padrão', () => {
    const d = dadosCadastro({ nome: ' Ana ', email: 'ANA@Exemplo.com', senha: 'frase longa' });
    assert.deepEqual(d, { nome: 'Ana', email: 'ana@exemplo.com', senha: 'frase longa', tipo: 'tutor' });
  });

  test('recusa campos extras (mass assignment), tipo inventado e senha curta', () => {
    const base = { nome: 'Ana', email: 'a@b.com', senha: '12345678' };
    assert.throws(() => dadosCadastro({ ...base, id: 'x' }), DadosInvalidos);
    assert.throws(() => dadosCadastro({ ...base, tipo: 'admin' }), DadosInvalidos);
    assert.throws(() => dadosCadastro({ ...base, senha: '1234567' }), DadosInvalidos);
    assert.throws(() => dadosCadastro({ ...base, senha: 'x'.repeat(129) }), DadosInvalidos);
    assert.throws(() => dadosCadastro({ ...base, email: 'a@b.com\r\nBcc: x@y.com' }), DadosInvalidos);
  });
});

describe('pet', () => {
  test('só ONG coloca animal para adoção', () => {
    assert.throws(() => dadosPet({ nome: 'Rex', especie: 'cao', disponivelAdocao: true }, tutor), Proibido);
    assert.equal(dadosPet({ nome: 'Rex', especie: 'cao', disponivelAdocao: 'true' }, ong).disponivelAdocao, true);
  });

  test('responsável nunca vem do corpo', () => {
    assert.throws(() => dadosPet({ nome: 'Rex', especie: 'cao', responsavelId: 'u9' }, tutor), DadosInvalidos);
  });

  test('recusa caracteres de controle e tipos errados', () => {
    assert.throws(() => dadosPet({ nome: 'Rex\u0000', especie: 'cao' }, tutor), DadosInvalidos);
    assert.throws(() => dadosPet({ nome: ['Rex'], especie: 'cao' }, tutor), DadosInvalidos);
    assert.throws(() => dadosPet({ nome: 'Rex', especie: 'dragao' }, tutor), DadosInvalidos);
  });

  test('guarda HTML como texto puro (o escape é feito na saída, pelo Angular)', () => {
    assert.equal(dadosPet({ nome: '<b>Rex</b>', especie: 'cao' }, tutor).nome, '<b>Rex</b>');
  });

  test('visão pública não expõe responsável nem nome do arquivo', () => {
    const v = visaoPublica({ id: 'p', responsavelId: 'u1', nome: 'Rex', especie: 'cao', porte: null, foto: 'a.png' }, null);
    assert.deepEqual(Object.keys(v).sort(), ['alertaDescricao', 'especie', 'fotoUrl', 'nome', 'perdido', 'porte']);
  });
});

describe('localização', () => {
  test('arredonda para 3 casas (~110 m)', () => {
    assert.deepEqual(coordenadas(-19.7512345, '-47.93199', { obrigatorio: true }), { lat: -19.751, lng: -47.932 });
  });

  test('exige o par e o intervalo válido', () => {
    assert.throws(() => coordenadas(10, undefined, { obrigatorio: false }), DadosInvalidos);
    assert.throws(() => coordenadas(91, 0, { obrigatorio: true }), DadosInvalidos);
    assert.throws(() => coordenadas('1e3', 0, { obrigatorio: true }), DadosInvalidos);
    assert.throws(() => coordenadas(true, 0, { obrigatorio: true }), DadosInvalidos);
    assert.deepEqual(dadosLeitura({}), { lat: null, lng: null, mensagem: null, contato: null });
  });

  test('limita raio e paginação (evita consultas caras)', () => {
    assert.throws(() => raioKm('500'), DadosInvalidos);
    assert.throws(() => pagina('1001'), DadosInvalidos);
    assert.throws(() => pagina('-1'), DadosInvalidos);
    assert.equal(pagina(undefined), 1);
  });
});

describe('push (SSRF)', () => {
  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };

  test('aceita os serviços de push dos navegadores', () => {
    for (const endpoint of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) {
      assert.equal(dadosInscricao({ endpoint, keys }).endpoint, endpoint);
    }
  });

  test('recusa endereços internos, http, portas e hosts parecidos', () => {
    for (const endpoint of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://127.0.0.1/x',
      'https://169.254.169.254/latest/meta-data',
      'https://localhost:3000/api',
      'https://fcm.googleapis.com.evil.com/x',
      'https://evilfcm.googleapis.com.attacker.net/x',
      'https://fcm.googleapis.com:8443/x',
      'https://user:pw@fcm.googleapis.com/x',
      'file:///etc/passwd',
    ]) {
      assert.throws(() => dadosInscricao({ endpoint, keys }), DadosInvalidos, endpoint);
    }
  });
});

describe('foto', () => {
  test('identifica o tipo pelos bytes, não pela extensão', () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(8)]);
    assert.equal(extensaoDaFoto(png), 'png');
    assert.equal(extensaoDaFoto(jpg), 'jpg');
    assert.equal(extensaoDaFoto(webp), 'webp');
  });

  test('recusa SVG, HTML e executáveis disfarçados', () => {
    for (const conteudo of ['<svg onload="alert(1)"></svg>', '<html><script>x</script>', 'MZ\u0090\u0000 executável']) {
      assert.throws(() => extensaoDaFoto(Buffer.from(conteudo.padEnd(32))), DadosInvalidos);
    }
  });
});
