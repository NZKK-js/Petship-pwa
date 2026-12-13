# Plugin "Petship · Montar protótipo"

Monta o protótipo do Petship no Figma a partir das telas de `docs/figma/`: páginas, estilos, frames, hotspots,
ligações e pontos de início dos fluxos. O passo a passo de uso está em `docs/figma/GUIA-FIGMA.md` (Jeito automático).

| Arquivo | O que é |
| --- | --- |
| `manifest.json` | Importe este arquivo no Figma para computador (Plugins → Development → Import plugin from manifest) |
| `code.js` | Código que roda no Figma (gerado, com as posições dos hotspots embutidas) |
| `ui.html` | Janela do plugin para escolher as pastas |
| `src/code.src.js` | Código-fonte, com checagem de tipos (`@figma/plugin-typings`) |
| `build.mjs` | Gera o `code.js` com `docs/figma/hotspots.json`. Rode de novo se refizer as telas |
| `teste/simular.mjs` | Executa o plugin num Figma simulado e confere frames, hotspots, fluxos e que rodar duas vezes não duplica |

Refazer as telas e o plugin (app rodando em :4200 com `node e2e/popular-demo.mjs`):

```bash
python e2e/telas_figma.py <token-Caramelo> <token-Mia> docs/figma
node figma-plugin/build.mjs
node figma-plugin/teste/simular.mjs
```
