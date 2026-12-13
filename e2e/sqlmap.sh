#!/usr/bin/env sh
# uso: BASE=http://127.0.0.1:3000 COOKIE=<valor do cookie petship_sessao> PET=<id de um pet seu> TOK=<token da coleira> sh e2e/sqlmap.sh
set -u
OUT=${OUT:-./sqlmap-relatorio}
COMUM="--ignore-code=401 --batch --dbms=PostgreSQL --level=5 --risk=3 --technique=BEUST --threads=4 --flush-session --disable-coloring --output-dir=$OUT"
JSON="Content-Type: application/json"

alvo() { echo; echo "================ $1"; shift; sqlmap "$@" $COMUM 2>&1 | grep -E "CRITICAL|is vulnerable|injectable|appears to be|HTTP error codes|times$|Parameter:|Type:"; }

alvo "POST /api/auth/login (JSON: email, senha)" \
  -u "$BASE/api/auth/login" --data '{"email":"alvo@t.com","senha":"senha-forte-1"}' -H "$JSON"
alvo "POST /api/auth/registro (JSON: nome, email, senha, tipo)" \
  -u "$BASE/api/auth/registro" --data '{"nome":"Eva","email":"eva@t.com","senha":"senha-forte-1","tipo":"tutor"}' -H "$JSON"
alvo "GET /api/public/adocoes?especie&page" \
  -u "$BASE/api/public/adocoes?especie=cao&page=1"
alvo "GET /api/public/alertas?lat&lng&raioKm" \
  -u "$BASE/api/public/alertas?lat=-19.75&lng=-47.93&raioKm=5"
alvo "GET /api/public/coleiras/:token (rota)" \
  -u "$BASE/api/public/coleiras/$TOK*"
alvo "POST /api/public/coleiras/:token/leituras (JSON: lat, lng, mensagem, contato)" \
  -u "$BASE/api/public/coleiras/$TOK/leituras" --data '{"lat":"-19.75","lng":"-47.93","mensagem":"achei","contato":"34 9999"}' -H "$JSON"
alvo "GET /api/pets?page (logado + cookie)" \
  -u "$BASE/api/pets?page=1" --cookie "petship_sessao=$COOKIE"
alvo "GET /api/pets/:id (rota, logado)" \
  -u "$BASE/api/pets/$PET*" --cookie "petship_sessao=$COOKIE"
alvo "POST /api/pets (JSON: nome, especie, porte, descricao, logado)" \
  -u "$BASE/api/pets" --data '{"nome":"Rex","especie":"cao","porte":"medio","descricao":"coleira azul"}' -H "$JSON" --cookie "petship_sessao=$COOKIE"
alvo "PUT /api/pets/:id (JSON, logado)" \
  -u "$BASE/api/pets/$PET" --method PUT --data '{"nome":"Rex","especie":"cao","porte":"medio","descricao":"x"}' -H "$JSON" --cookie "petship_sessao=$COOKIE"
alvo "POST /api/pets/:id/alertas (JSON: descricao, lat, lng, logado)" \
  -u "$BASE/api/pets/$PET/alertas" --data '{"descricao":"fugiu","lat":"-19.7","lng":"-47.9"}' -H "$JSON" --cookie "petship_sessao=$COOKIE"
