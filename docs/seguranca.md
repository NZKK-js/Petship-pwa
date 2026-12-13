# Petship · Segurança e testes

Última execução: 09/12/2026. Saída completa em [`resultados-testes.txt`](resultados-testes.txt).

| Suíte | Ferramenta | Resultado |
| --- | --- | --- |
| Unitários (domínio + casos de uso, sem banco) | `node --test` | **21/21** |
| Segurança HTTP contra a API real + PostgreSQL | `node --test` + `fetch` | **78/78** |
| SQL injection: bateria própria (775 requisições maliciosas) | `node --test` | **19/19** |
| SQL injection: varredura automática, 11 endpoints e 60 parâmetros | **sqlmap 1.10** `--level=5 --risk=3` | **0 vulneráveis** |
| SQL injection: prova pelo log do PostgreSQL (148.773 comandos) | `log_statement = all` | **0 payloads no texto do SQL** |
| Ponta a ponta no navegador (build de produção com Service Worker) | Playwright + Chromium | **22/22** |
| Dependências do backend e do frontend | `npm audit` | **0 vulnerabilidades** |

**Os testes pegam falhas de verdade?** Como checagem, dois controles foram desligados de propósito: o filtro de dono do
pet e a verificação de origem (CSRF). Com eles desligados, **3 testes falharam**. Depois de restaurar o código, voltaram a
passar.

## SQL injection em detalhe

Foram três verificações independentes:

1. **Bateria própria** (`backend/test/security/sql-injection.test.js`): 775 requisições com 26 payloads em 7 categorias
   (bypass de login, UNION, stacked queries, time-based, error-based, out-of-band e codificação/aspas). Foram enviadas
   ao login, ao cadastro, a 18 entradas de rota e query string, a todos os campos de texto gravados (segunda ordem), ao
   cookie e ao `X-Forwarded-For`. Os critérios de aprovação:
   - nunca 500 e nunca login aceito;
   - nenhuma resposta acima de 2,5 s (prova de que o `pg_sleep` não rodou);
   - pares verdadeiro/falso (blind) com resposta idêntica;
   - texto gravado devolvido exatamente igual;
   - tabelas e papéis intactos no fim.
2. **sqlmap 1.10.12** (`e2e/sqlmap.sh`) com `--level=5 --risk=3 --technique=BEUST --dbms=PostgreSQL` em 11 endpoints e
   60 parâmetros: corpo JSON, query, rota, cookie de sessão, `User-Agent`, `Referer` e `Host`. O resultado foi "all
   tested parameters do not appear to be injectable" nos 11, com zero respostas 500 e zero erros internos na API.
   O rate limit foi aumentado só nessa instância. Com o limite padrão, o sqlmap é cortado com 429 em poucos segundos,
   o que já é uma defesa.
3. **Log do PostgreSQL** (`e2e/analisar_log_postgres.py`) com `log_statement = 'all'` durante o sqlmap: 148.773
   comandos executados e **nenhum** payload (`PG_SLEEP`, `UNION SELECT`, `CHR(`, `CASE WHEN`...) no texto do SQL.
   Eles aparecem só na linha `parameters: $1 = ...`, ou seja, como dados. Também houve **0 erros de sintaxe SQL**
   no banco.

**Por que é seguro: duas camadas.** A primeira é a validação no domínio. UUID, e-mail, número e lista fechada barram a
maioria dos payloads antes do banco (por isso tantas respostas 400). A segunda é o que chega ao banco: o texto livre,
como nome, descrição e mensagem, vai sempre como parâmetro `$n` do driver `pg`, nunca concatenado no SQL.

Arquivos: `docs/sql-injection/` (saída de cada ferramenta e `evidencias.html`) e capturas 12 a 16 em `docs/capturas/`.

## Modelo de ameaças (resumo)

| Ativo | Quem ataca | O que pode dar errado |
| --- | --- | --- |
| Dados do tutor (e-mail, onde o pet some) | Quem escaneia o QR, golpista do "falso resgate" | Vazamento de contato ou endereço pela página pública |
| Pets e coleiras de outras contas | Usuário logado curioso | IDOR: trocar o ID na URL e ler ou alterar o pet alheio |
| Contas | Robô de força bruta | Adivinhar senhas, criar contas em massa |
| Servidor | Qualquer visitante | SQL injection, upload de arquivo malicioso, SSRF pelo Web Push, negação de serviço |
| Navegador do tutor | Site malicioso, conteúdo injetado | CSRF, XSS, roubo do cookie de sessão |

## Controles por categoria (OWASP Top 10:2021)

| OWASP | Controle no Petship | Onde | Testes |
| --- | --- | --- | --- |
| **A01** Controle de acesso | Toda rota do painel exige sessão. Os casos de uso conferem se o pet é do usuário (`exigirPetDoResponsavel`), e o SQL filtra por `responsavel_id`. Pet alheio e pet inexistente dão o **mesmo 404**. O responsável vem da sessão, nunca do corpo (campos extras dão 400). Só ONG coloca animal para adoção. Fotos só com nome `UUID.ext`. | `application/pets.js`, `domain/validacao.js`, `infrastructure/postgres/repositorios.js`, `infrastructure/arquivos/fotos-disco.js` | 13 rotas sem login → 401; IDOR em 9 operações → 404; mass assignment; papéis; 6 tentativas de path traversal |
| **A02** Falhas criptográficas | Senhas com **argon2id** (19 MiB, t=2, p=1, mínimo do OWASP). Token de sessão de 256 bits, e o banco guarda só o **SHA-256** dele. Cookie `HttpOnly` + `SameSite=Strict`; em HTTPS, `Secure` com o prefixo `__Host-`. Rotas privadas com `Cache-Control: no-store`. | `infrastructure/seguranca/*`, `interfaces/http/middlewares/sessao.js` | hash `$argon2id$`; o token não aparece no banco; flags do cookie; modo produção |
| **A03** Injeção | 100% das consultas parametrizadas (`$1, $2`). Validação de tipo, tamanho e lista fechada no domínio. Caracteres de controle recusados. No front, só interpolação do Angular (escapada), **nenhum `innerHTML`**. | `domain/*`, `repositorios.js`, templates Angular | 6 payloads SQL × login, rotas e query; `pg_sleep` não executa; tabela continua lá; NoSQL-style `{ "$ne": null }`; XSS guardado como texto; E2E: XSS não executa |
| **A04** Design inseguro | A página do QR mostra **só o pet** (whitelist de campos). Token de coleira UUID v4 (122 bits). Token inválido, inexistente ou desativado dão a mesma resposta. Localização arredondada a **3 casas (~110 m)** e só com consentimento. Gerar coleira nova desativa a antiga. Raio ≤ 20 km e página ≤ 1000. | `domain/pet.js` (`visaoPublica`), `domain/localizacao.js` | campos da página pública; token v4; respostas iguais; arredondamento no banco; notificação sem dados de quem achou |
| **A05** Configuração | Helmet: CSP `default-src 'none'` na API, `nosniff`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, HSTS, CORP, **sem `X-Powered-By`**. Front com CSP `script-src 'self'` e `frame-ancestors 'none'` (Nginx). Erros sem stack trace. Banco e API sem porta publicada no Compose. | `middlewares/seguranca.js`, `middlewares/erros.js`, `frontend/nginx/` | cabeçalhos; 404 JSON; JSON quebrado sem vazamento; 500 genérico + log; E2E: zero violações de CSP |
| **A06** Componentes vulneráveis | Dependências enxutas, só bibliotecas mantidas, `npm audit` e `npm ci` com lockfile. | `package-lock.json` | `npm audit`: 0 no back, 0 no front |
| **A07** Autenticação | Login responde igual para e-mail inexistente e senha errada, e verifica um hash fictício para o **tempo de resposta também ser igual**. Rate limit: 10 falhas / 15 min por IP (sucessos não contam) e 20 cadastros / hora. Logout **revoga** a sessão no servidor. Novo login troca o token (contra fixação de sessão). Sessão expira em 7 dias. | `application/auth.js`, `rotas/auth.js` | mensagens iguais; 401 → 429 na 4ª tentativa; senha certa bloqueada durante o limite; logout; fixação; sessão expirada |
| **A08** Integridade de dados e arquivos | Upload: 1 arquivo, campo `foto`, ≤ 5 MB. Tipo detectado pelos **bytes** (JPEG/PNG/WebP), nunca pela extensão ou Content-Type. Nome gerado pelo servidor. Servido com `nosniff` + `CSP: sandbox`. | `domain/foto.js`, `middlewares/upload.js`, `rotas/publico.js` | SVG com script, HTML, PHP e GIF com script → 400; 5 MB+ → 413 sem salvar; campo errado e dois arquivos → 400 |
| **A09** Logs e monitoramento | Log JSON por requisição (id, rota, status, tempo, usuário). **Sem** corpo, cookie, query string (pode ter localização) nem token do QR. Erros internos registrados. | `middlewares/log.js` | 500 gera `erro_interno` no log |
| **A10** SSRF | O servidor faz POST no endpoint de cada inscrição de push. Por isso só aceita **HTTPS** sem porta nem usuário, nos hosts dos serviços de push dos navegadores (FCM, Mozilla, Apple, Windows). | `domain/push.js` | localhost, 169.254.169.254, `db:5432`, hosts parecidos → 400; FCM → 201 |
| CSRF | `SameSite=Strict` + recusa de `Origin` diferente do front e de `Sec-Fetch-Site: cross-site` nas escritas + escrita só com JSON ou multipart (formulário `text/plain` → 415). Sem CORS liberado. | `middlewares/seguranca.js` | Origin externo → 403; cross-site → 403; text/plain → 415; mesma origem → 201 |
| DoS | JSON ≤ 10 KB, timeouts no servidor e no banco, rate limit geral (600 / 15 min), "Encontrei este pet" ≤ 10 / 10 min por IP (evita spam de notificações). | `app.js`, `pool.js`, `main.js` | 413; 429 nas leituras (só 2 notificações); 429 geral |

### Do lado do PWA

| Risco | Controle | Teste (E2E) |
| --- | --- | --- |
| Dados privados presos no cache de um aparelho compartilhado | `ngsw-config.json` só guarda dados **públicos**. `/api/pets` e `/api/auth` ficam de fora. | Os caches do SW não têm nenhuma URL `/api/pets` ou `/api/auth` |
| SW devolvendo `index.html` no lugar da API | `navigationUrls` exclui `/api/**` e `/health` | (configuração) |
| Roubo de sessão por XSS | Cookie HttpOnly: `document.cookie` fica vazio | `document.cookie === ""` |
| Redirecionamento aberto após o login | `?voltar=` só aceita caminho interno (`/x`, não `//x`) | `?voltar=//site-malicioso.example` continua no Petship |
| Script injetado | CSP `script-src 'self'`. Ela bloqueou até o `eval` do próprio Playwright durante os testes. | zero violações de CSP e nenhum `alert()` disparado |

## Riscos que continuam (e por quê)

- **Cadastro informa "e-mail já cadastrado" (409).** Isso permite descobrir se um e-mail tem conta. Ficou assim por
  usabilidade. O rate limit de cadastro reduz a coleta em massa. A alternativa é confirmar o cadastro por e-mail.
- **Rate limit em memória.** Vale para uma instância. Com várias réplicas (Cloud Run escalando), use um store
  compartilhado (Redis).
- **`style-src 'unsafe-inline'`.** O Angular injeta os estilos dos componentes em `<style>`. Scripts continuam só `'self'`.
- **Sem verificação de e-mail, recuperação de senha nem MFA** no MVP.
- **Fotos são públicas** para quem tiver a URL (nome UUID aleatório). Faz sentido para pets perdidos e adoção.
- **HSTS e `Secure` só têm efeito com HTTPS** (deploy). Localmente o app roda em `http://localhost`.
- **Web Push testado até a borda.** O envio real depende do FCM, Mozilla ou Apple. Os testes cobrem a validação da
  inscrição, o disparo pelo caso de uso (com notificador falso) e a configuração do SW. Não houve entrega real de push no
  ambiente de teste.

## Como os testes foram executados

- Backend: Node.js 22 e PostgreSQL 16 locais. O Compose usa Node 24 e PostgreSQL 17, que são compatíveis.
- E2E: build de produção (`ng build`) servido por `e2e/servidor-estatico.mjs`, com os mesmos cabeçalhos do
  `nginx/seguranca.conf`. O Docker Hub não estava acessível no ambiente de teste, então o Nginx em si não foi executado.
