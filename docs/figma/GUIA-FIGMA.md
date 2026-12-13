# Petship · Montando o protótipo no Figma

A Etapa 1 pede um protótipo **desktop e mobile**, com o **fluxo feliz completo**, os **estados vazio, carregando e
erro**, e **testado com outra pessoa**. Esta pasta tem 33 telas de cada tamanho, tiradas do app rodando:

- `desktop/`: frames de **1440 px** de largura;
- `mobile/`: frames de **390 px** (iPhone 14/15).

O nome do arquivo já é o nome do frame. Telas mais altas que a viewport (rolagem) já vêm na altura inteira.

## Jeito automático: plugin (recomendado)

O plugin **Petship · Montar protótipo** (pasta `figma-plugin/`) faz sozinho os passos 1 a 4 deste guia:

- cria as páginas Desktop, Mobile e Estilos;
- cria os 9 estilos de cor e os 5 de texto, e desenha a paleta, a tipografia e a logo;
- cria os 66 frames, uma linha por fluxo, com o título em cima;
- coloca **368 hotspots** nos botões, nas posições medidas no app rodando;
- liga as telas e configura o "carregando" para avançar sozinho;
- cria os 4 pontos de início: Tutor, Quem encontra o pet, Adoção e Estados de erro.

Plugins em desenvolvimento só rodam no **app do Figma para computador** (Windows ou Mac), não no navegador.

1. Instale o Figma para computador em <https://www.figma.com/downloads/> e entre na sua conta.
2. Descompacte o `petship-telas-figma.zip`.
3. Crie um arquivo novo: **New design file**.
4. Menu principal (logo do Figma, no canto superior esquerdo) → **Plugins → Development → Import plugin from
   manifest…** → escolha `figma-plugin/manifest.json`. Isso só precisa ser feito uma vez.
5. **Plugins → Development → Petship · Montar protótipo**.
6. Na janela do plugin, escolha a pasta `desktop`, depois a pasta `mobile`, e clique em **Montar no Figma**. Leva cerca
   de um minuto.
7. Falta só o que o Figma não deixa um plugin fazer: em cada página, clique numa área vazia e ajuste
   **Prototype → Device**. Na página **Mobile**, escolha **iPhone 14** (390×844). Na página **Desktop**, escolha
   **Custom size** com **1440 × 900**, ou **No device**.
   Depois é só clicar em **Present ▶**.

Rodar o plugin de novo **substitui** o que ele criou antes, sem duplicar.
Depois faça o **teste com outra pessoa** (passo 5) e **compartilhe o link** (passo 6).

---

## Jeito manual

## 1. Arquivo e páginas

1. No Figma: **New design file** → renomeie para `Petship · Protótipo`.
2. Crie 3 páginas (painel da esquerda, em **Pages**, clique em **+**): `Desktop`, `Mobile` e `Estilos`.

## 2. Estilos (página "Estilos")

Crie os **Color styles** (selecione um retângulo → Fill → ícone de estilos → **+**):

| Nome | Hex | Uso |
| --- | --- | --- |
| `Primária` | `#0F766E` | Cabeçalho, botões, links |
| `Primária escura` | `#115E59` | Hover, títulos |
| `Destaque` | `#F97316` | Selo PERDIDO (texto escuro por cima) |
| `Destaque texto` | `#C2410C` | Laranja usado como texto |
| `Texto` | `#1F2937` | Corpo |
| `Texto suave` | `#4B5563` | Legendas |
| `Fundo` | `#F8FAF9` | Fundo das páginas |
| `Erro` | `#B91C1C` | Mensagens de erro |
| `Sucesso` | `#166534` | Mensagens de sucesso |

Todas as combinações passam no contraste **WCAG AA (4,5:1)**, já verificado na Etapa 1.

**Text styles:** fonte **Inter** (no Figma é padrão).

| Estilo | Tamanho | Peso |
| --- | --- | --- |
| Título 1 | 32 | Bold |
| Título 2 | 20 | Semi Bold |
| Corpo | 16 | Regular |
| Legenda | 14 | Regular |
| Botão | 16 | Semi Bold |

Componentes que valem a pena criar: **Botão** (primário, secundário, perigo), **Selo PERDIDO**, **Card de pet**,
**Campo de formulário** e **Cabeçalho**.

## 3. Colocar as telas como frames

Para cada imagem (comece pelas do fluxo, listadas no passo 4):

1. Arraste o PNG da pasta para a página certa (`Desktop` ou `Mobile`).
2. Com a imagem selecionada, pressione **Ctrl + Alt + G** (Mac: **⌘ + ⌥ + G**), que é o *Frame selection*.
3. Renomeie o frame com o nome do arquivo (duplo clique no nome, no painel de camadas).

Organize em linhas: o fluxo do **tutor** em cima, o de **quem encontra** no meio e **adoção/ONG** embaixo. Os
**estados** (vazio, carregando, erro, offline, 404) ficam numa linha à parte. Use um texto como título de cada linha.
**Não coloque os frames dentro de seções (Shift + S):** com frames em seções, o Figma mostra só um dos flows.

> **Quer camadas editáveis em vez de imagem?** Instale a extensão **html.to.design** no Chrome e o plugin dela no
> Figma. Com o app rodando em `http://localhost:4200`, abra cada tela e importe pela extensão (ela captura a página
> que está aberta, inclusive logado). Cada tela vira um frame com textos e retângulos editáveis. O plano gratuito
> tem limite de importações, então use para as telas principais e as imagens para o resto.

## 4. Ligar o protótipo (aba **Prototype**, à direita)

Selecione o elemento (por exemplo, o botão na imagem: desenhe um retângulo transparente por cima, que funciona como
*hotspot*). Arraste a bolinha azul até o frame de destino. Use **On click → Navigate to → Smart animate**, ou
**Instant**.

### Fluxo do tutor (desktop e mobile)

| De | Clique em | Vai para |
| --- | --- | --- |
| 01 Início | Criar conta grátis | 03a Criar conta |
| 03a Criar conta | Criar conta | 04b Meus pets - vazio |
| 04b Meus pets - vazio | Cadastrar pet | 05a Cadastrar pet |
| 05a Cadastrar pet | Salvar (sem preencher) | 05b Cadastrar pet - validação |
| 05a / 05b | campo Foto | 05d Cadastrar pet - com foto |
| 05d Cadastrar pet - com foto | Salvar | 06a Pet - sem coleira |
| 06a Pet - sem coleira | Gerar coleira | 06b Pet - coleira gerada |
| 06b Pet - coleira gerada | Marcar como perdido | 06c Pet - perdido com leituras |
| 06c | ← Meus pets | 04a Meus pets - lista |

### Fluxo de quem encontra o pet (**mobile**, é o mais importante)

| De | Clique em | Vai para |
| --- | --- | --- |
| 08b Página do QR - PERDIDO | campo Mensagem | 08c Página do QR - preenchendo aviso |
| 08c | Avisar o tutor | 08d Página do QR - tutor avisado |
| 08e Página do QR - coleira inválida | Ver pets perdidos perto de mim | 09a Perdidos perto - antes da busca |
| 09a | Usar minha localização | 09b Perdidos perto - resultados |

### Adoção e ONG

| De | Clique em | Vai para |
| --- | --- | --- |
| 10a Adoção - vitrine | Quero adotar | 10c Adoção - pedido |
| 10c | Enviar pedido | 10d Adoção - pedido enviado |
| 07a ONG - animais | card Pipoca | 07b ONG - pedidos de adoção |

### Estados (ligue pelo menos um de cada)

| De | Clique em | Vai para |
| --- | --- | --- |
| 02a Entrar | Entrar (vazio) | 02b Entrar - validação |
| 02a Entrar | Entrar (senha errada) | 02c Entrar - erro de login |
| 04c Meus pets - carregando | **After delay 1500 ms** | 04a Meus pets - lista |
| 04d Meus pets - erro de rede | Tentar de novo | 04c Meus pets - carregando |

Os frames **09c**, **10b**, **11** e **12** ficam na linha *Estados* para mostrar como o app se comporta.

**Ponto de partida:** selecione o frame `01 Início` → em Prototype, **Flow starting point** → nome `Tutor`. Faça o
mesmo em `08b` (mobile) com o nome `Quem encontra o pet`.

Em **Prototype → Device**, escolha **Custom size 1440 × 900** (ou No device) na página Desktop e **iPhone 14** na página Mobile.

## 5. Teste com outra pessoa (pedido na Etapa 1)

1. Clique em **Present** (▶) no fluxo *Quem encontra o pet*.
2. Passe o celular para alguém que nunca viu o projeto e diga só: *"Você achou este cachorro na rua. Avise o dono."*
3. Anote, sem ajudar: **onde a pessoa tocou primeiro**, **onde travou** e **quanto tempo levou**.
4. Preencha no doc da Etapa 1 (seção Protótipo):
   - **Teste realizado com outra pessoa**: quem, a tarefa e onde travou;
   - **Mudanças depois do teste**: o que você mudaria.

## 6. Compartilhar o link

**Share** → *Anyone with the link* → **can view** → **Copy link**. Cole no campo **Link** da seção Protótipo e na
tabela de identificação do projeto.
