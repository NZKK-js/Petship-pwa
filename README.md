# Petship · PWA

**Escaneou a coleira, o pet volta para casa.**

Projeto integrador de Programação para Internet (prof. Mateus Valente).
O front é um **PWA em Angular 22**, baseado no exemplo `crud-pwa-angular-node`. A API em **Node.js + Express 5** segue a
**Clean Architecture** do exemplo `crud-exemplo-clean-architecture`, e os dados ficam no **PostgreSQL**.

MVP (Bloco A): coleira com QR code, alerta de pet perdido e adoção por ONGs.

**Figma:** [protótipo navegável](https://www.figma.com/proto/rDzVyhCzpYuiqvEObCKu0B/Untitled?node-id=1-273) ·
[arquivo de design](https://www.figma.com/design/rDzVyhCzpYuiqvEObCKu0B/Untitled?node-id=1-273)
(telas em `docs/figma/`, plugin que monta o protótipo em `figma-plugin/`).

## Arquitetura

```text
                     navegador / app instalado
                               |
                     Angular PWA (SPA + Service Worker)
                               |
              +----------------+----------------+
              |                                 |
      Service Worker (ngsw)               HTTP / JSON (mesma origem)
      cache do app (offline)                    |
      cache só de dados PÚBLICOS                v
      Web Push (notificação)          Nginx  ──/api──>  Node.js + Express 5
                                                        Clean Architecture
                                                              |
                                                              v
                                                         PostgreSQL
```

### Clean Architecture no backend

As dependências apontam sempre para dentro: `interfaces → application → domain`. A `infrastructure` implementa as portas
definidas pela `application`.

| Pasta | Responsabilidade |
| --- | --- |
| `src/domain/` | Regras e validação: usuário, pet, alerta, leitura, localização, foto, push. Também os erros de negócio. Não importa nada de fora. |
| `src/application/` | Casos de uso (`auth`, `pets`, `coleiras`, `alertas`, `adocoes`, `push`) e o contrato das portas (`portas.js`). Recebe as implementações por injeção de dependência. |
| `src/infrastructure/` | PostgreSQL (repositórios), argon2id (senhas), tokens de sessão, fotos em disco, gerador de QR e Web Push. |
| `src/interfaces/http/` | Express: rotas, cookie de sessão, Helmet, CSRF, rate limit, upload, log e tradução dos erros para HTTP. |
| `src/composicao.js` | Raiz de composição: o único arquivo que conhece todas as camadas e as conecta. |
| `src/main.js` | Lê o `.env`, monta a aplicação e sobe o servidor. |

Os testes unitários (`test/unit`) usam repositórios **em memória** e não precisam de banco nem de Express. Essa é a vantagem
prática da separação em camadas.

### O que torna o front um PWA

O front é uma SPA Angular (roteamento no cliente, `HttpClient`, sem recarregar a página) e, além disso, tem:

- `manifest.webmanifest`: nome, cores da marca, `display: standalone`, ícones comuns e *maskable* e atalhos;
- `@angular/service-worker` com o `ngsw-config.json`:
  - **app shell** em cache (`prefetch`): o app abre sem internet;
  - **página pública do QR** (`/api/public/coleiras/*`) com estratégia *freshness*: quem já abriu a página do pet a vê de novo mesmo offline;
  - **vitrine de adoção e alertas** com *freshness*, e **fotos** com *performance*;
  - **dados privados** (`/api/pets`, `/api/auth`) **nunca** vão para o cache, para não vazarem num aparelho compartilhado;
  - `navigationUrls` exclui `/api/**`, para o SW não devolver o `index.html` no lugar da API;
- **Web Push** (`SwPush` + VAPID): o tutor recebe "Alguém encontrou o Rex!" com o app fechado, e o toque abre o pet;
- aviso de **nova versão** (`SwUpdate`) e indicador **Online/Offline**;
- instalação na tela inicial (Android/desktop pelo navegador; iPhone por *Compartilhar → Adicionar à Tela de Início*).

> **Por que Nginx e não `ng serve`?** O `ng serve` (Vite) injeta `/@vite/client` no `index.html`. Isso muda o hash que o
> `ngsw.json` espera, e o Service Worker não instala o cache do app. Nos testes, o offline só funcionou servindo o
> **build de produção**. Por isso o Compose gera o build e o entrega com Nginx.

## Abrir no VS Code

1. Instale o **Docker Desktop**, o **Node.js 24 LTS** e o **VS Code**.
2. Descompacte o projeto e abra a pasta `petship-pwa` em **File → Open Folder**.
3. Aceite instalar as **extensões recomendadas** (`.vscode/extensions.json`).
4. Use **Terminal → Run Task**: `Petship: subir tudo`, `popular dados de demonstração`, `testes`.
5. `api/petship.http` tem requisições prontas para a extensão REST Client.

## Executar

Igual ao exemplo do professor: só clonar e subir. Não precisa criar `.env`.

```bash
git clone <url-do-repositorio> petship-pwa
cd petship-pwa
docker compose up
```

Na primeira vez, o Docker instala as dependências e gera o build do Angular (alguns minutos). Quando aparecer
`api_iniciada` no log:

- App (PWA): <http://localhost:4200>
- Saúde da API: <http://localhost:4200/health>

Dados de demonstração (opcional, em outro terminal; contas `ana@petship.dev`, `bruno@petship.dev`,
`contato@patinhas.dev`, senha `petship-demo-2026`):

```bash
node e2e/popular-demo.mjs
```

Os valores padrão do compose servem para rodar em aula. Para trocar senhas ou fixar as chaves do Web Push, copie
`.env.example` para `.env`: o Compose lê o arquivo sozinho e ele sobrescreve os padrões.

```bash
docker compose run --rm --no-deps backend sh -c "npm ci && npm run vapid"   # chaves VAPID para colar no .env
```

Recriar o banco do zero: `docker compose down -v && docker compose up`.

### Testar como PWA

1. Abra <http://localhost:4200> no Chrome → DevTools → **Application**.
2. Confira **Manifest** (ícones, *installable*) e **Service Workers** (`ngsw-worker.js` ativo).
3. Cadastre um pet, gere a coleira e abra o link público `/p/<token>`.
4. Em **Network**, marque **Offline** e recarregue: a página do pet continua abrindo.
5. Em **Meus pets**, toque em **Ativar notificações** e registre uma leitura pela página pública: chega a notificação.

## Rotas

### Angular

| Rota | Acesso | Tela |
| --- | --- | --- |
| `/` | público | Início |
| `/p/:token` | público | Página do QR: "Encontrei este pet" |
| `/alertas` | público | Pets perdidos perto de você |
| `/adocao` | público | Vitrine de adoção |
| `/entrar`, `/cadastro` | público | Login e cadastro (tutor ou ONG) |
| `/meus-pets`, `/meus-pets/novo` | login | Painel e cadastro com foto |
| `/meus-pets/:id`, `/meus-pets/:id/editar` | login | QR, alerta, leituras, pedidos de adoção |

### API

| Método | Rota | Login | O que faz |
| --- | --- | --- | --- |
| GET | `/health` | não | Saúde da API e do banco |
| POST | `/api/auth/registro` · `/login` · `/logout` | não | Sessão por cookie HttpOnly |
| GET | `/api/auth/me` | sim | Usuário da sessão |
| GET · POST | `/api/pets` | sim | Listar · cadastrar (multipart com foto) |
| GET · PUT · DELETE | `/api/pets/:id` | sim | Detalhar · editar · excluir |
| POST | `/api/pets/:id/coleiras` | sim | Gerar coleira (desativa a anterior) |
| GET | `/api/pets/:id/coleira/qr.png` | sim | QR em PNG |
| GET | `/api/pets/:id/leituras` | sim | Histórico de leituras |
| POST | `/api/pets/:id/alertas` | sim | Marcar como perdido |
| PATCH | `/api/alertas/:id` | sim | Encerrar alerta (`status: "encontrado"`) |
| GET | `/api/pets/:id/solicitacoes` | sim | Pedidos de adoção recebidos (ONG) |
| POST | `/api/adocoes/:petId/solicitacoes` | sim | Pedir adoção |
| GET | `/api/public/coleiras/:token` | não | Dados públicos do pet pelo QR |
| POST | `/api/public/coleiras/:token/leituras` | não | "Encontrei este pet" |
| GET | `/api/public/alertas?lat&lng&raioKm` | não | Alertas ativos num raio de até 20 km |
| GET | `/api/public/adocoes?especie&page` | não | Vitrine de adoção |
| GET | `/api/fotos/:arquivo` | não | Foto do pet |
| GET · POST · DELETE | `/api/push/chave-publica` · `/inscricoes` | parcial | Web Push |

Os erros seguem sempre o mesmo formato: `{ "erro": { "codigo": "VALIDACAO", "mensagem": "...", "campos": { ... } } }`.

## Testes

```bash
cd backend
npm run test:unit       # 21 testes de domínio e casos de uso, sem banco
npm run test:security   # 97 testes de segurança (78 OWASP + 19 de SQL injection) contra a API real + PostgreSQL
npm audit               # dependências
```

Os testes de segurança usam o banco de `TEST_DATABASE_URL` (padrão `postgres://petship:petship@127.0.0.1:5432/petship_teste`),
que é **apagado e recriado** a cada execução.

Teste no navegador (precisa do app rodando em :4200):

```bash
pip install playwright && python -m playwright install chromium
python e2e/pwa_e2e.py --capturas docs/capturas
```

Varredura com **sqlmap** (precisa da API com limites altos; veja o cabeçalho do script):

```bash
pip install sqlmap
BASE=http://127.0.0.1:3000 COOKIE=<cookie> PET=<id> TOK=<token> sh e2e/sqlmap.sh
```

Dados e capturas de demonstração:

```bash
node e2e/popular-demo.mjs                      # contas ana@, bruno@, contato@patinhas.dev · senha petship-demo-2026
python e2e/capturas.py <token-do-Caramelo>     # gera docs/capturas/01..11
python e2e/capturas_sql_injection.py           # gera docs/capturas/12..13
```

Resultados da última execução: [`docs/resultados-testes.txt`](docs/resultados-testes.txt) e [`docs/sql-injection/`](docs/sql-injection/).
Relatório de segurança com o mapeamento OWASP: [`docs/seguranca.md`](docs/seguranca.md).

## Estrutura

```text
petship-pwa/
├── backend/
│   ├── src/
│   │   ├── domain/            # regras puras
│   │   ├── application/       # casos de uso + portas
│   │   ├── infrastructure/    # postgres, argon2, push, QR, fotos
│   │   ├── interfaces/http/   # Express: app, rotas, middlewares
│   │   ├── composicao.js
│   │   ├── config.js
│   │   └── main.js
│   ├── test/{unit,security}/
│   ├── scripts/gerar-vapid.js
│   └── Dockerfile
├── frontend/
│   ├── public/{icons/, manifest.webmanifest}
│   ├── src/app/{models,services,guards,pages}/
│   ├── nginx/{default.conf, seguranca.conf}
│   ├── ngsw-config.json
│   └── angular.json
├── db/init.sql
├── e2e/{pwa_e2e.py, sqlmap.sh, analisar_log_postgres.py, popular-demo.mjs, capturas*.py}
├── docs/{seguranca.md, resultados-testes.txt, capturas/, sql-injection/, figma/}
├── figma-plugin/{manifest.json, ui.html, src/, build.mjs}
├── api/petship.http
├── .vscode/{extensions.json, tasks.json, settings.json}
├── docker-compose.yml
└── .env.example
```

Assim como no exemplo do professor, os Dockerfiles **não usam `COPY`**: o código entra por volume
(`./backend:/app`, `./frontend:/app`) e as dependências ficam em volumes nomeados.
