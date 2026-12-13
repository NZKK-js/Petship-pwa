# uso: python e2e/analisar_log_postgres.py /var/log/postgresql/postgresql-16-main.log
import re
import sys
from collections import Counter

MARCADORES = ["pg_sleep", "UNION SELECT", "UNION ALL SELECT", "DROP TABLE pets", "OR '1'='1", "OR 1=1",
              "COPY (SELECT", "pg_read_file", "1=CAST(", "SET tipo='ong'", "INSERT INTO usuarios(nome)",
              "CHR(", "GENERATE_SERIES", "CASE WHEN", "MD5(", "CURRENT_SCHEMA"]
inicio = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d+ \S+ \[\d+\] ")

entradas, atual = [], None
for linha in open(sys.argv[1], encoding="utf-8", errors="replace"):
    if inicio.match(linha):
        if atual:
            entradas.append(atual)
        atual = linha
    elif atual is not None:
        atual += linha
if atual:
    entradas.append(atual)

sql_executado = [e for e in entradas if "LOG:  execute" in e or "LOG:  statement:" in e]
parametros = [e for e in entradas if "DETAIL:  Parameters:" in e or "DETAIL:  parameters:" in e]
erros_sql = [e for e in entradas if "ERROR:  syntax error" in e]

no_sql = Counter()
nos_parametros = Counter()
for m in MARCADORES:

    no_sql[m] = sum(m.lower() in e.lower() for e in sql_executado)

    nos_parametros[m] = sum(m.lower() in e.replace("''", "'").lower() for e in parametros)

print(f"Comandos SQL executados no log:      {len(sql_executado)}")
print(f"Blocos de parâmetros ($1, $2...):    {len(parametros)}")
print(f"Erros de sintaxe SQL no PostgreSQL:  {len(erros_sql)}")
print()
print(f"{'payload':<28}{'no texto do SQL':>18}{'como parâmetro':>18}")
for m in MARCADORES:
    print(f"{m:<28}{no_sql[m]:>18}{nos_parametros[m]:>18}")

exemplo = detalhe = None
for i, e in enumerate(entradas[:-1]):
    prox = entradas[i + 1]
    if "LOG:  execute" in e and "arameters:" in prox and "pg_sleep" in prox.lower():
        exemplo, detalhe = e, prox
        break
if exemplo:
    print("\nExemplo real do log (payload time-based gravado num campo):")
    print("  SQL:        " + " ".join(exemplo.split("LOG:  ")[1].split())[:118] + "...")
    print("  Parâmetro:  " + " ".join(detalhe.split("DETAIL:  ")[1].split())[:118] + "...")

falhou = any(no_sql.values()) or erros_sql
print("\nRESULTADO:", "FALHOU — payload chegou ao texto do SQL" if falhou else
      "OK — nenhum payload entrou no texto do SQL; todos foram tratados como dados.")
sys.exit(1 if falhou else 0)
