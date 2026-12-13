# uso: python e2e/telas_figma.py <token-Caramelo> <token-Mia> [pasta]
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:4200"
TOKEN_PERDIDO, TOKEN_NORMAL = sys.argv[1], sys.argv[2]
PASTA = Path(sys.argv[3] if len(sys.argv) > 3 else "docs/figma")
SENHA = "petship-demo-2026"
FOTO = Path(__file__).resolve().parent / "fotos-demo" / "mia.jpg"
UBERABA = {"latitude": -19.7499, "longitude": -47.9350}
SAO_PAULO = {"latitude": -23.5505, "longitude": -46.6333}

TAMANHOS = {
    "desktop": dict(viewport={"width": 1440, "height": 900}),
    "mobile": dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True),
}

NAV = [
    ("a.brand", "01 Início"),
    ("nav a:has-text('Perdidos')", "09a Perdidos perto - antes da busca"),
    ("nav a:has-text('Adoção')", "10a Adoção - vitrine"),
    ("nav a:has-text('Meus pets')", "04a Meus pets - lista"),
    ("nav a:has-text('Entrar')", "02a Entrar"),
    ("nav button:has-text('Sair')", "01 Início"),
]
VOLTAR = "main > p > a:has-text('Meus pets')"
SUBMIT = "main button[type=submit]"
LINKS = {
    "01 Início": [("a.button:has-text('Criar conta grátis')", "03a Criar conta"), ("a.button:has-text('Já tenho conta')", "02a Entrar"),
                  ("a.atalho:has-text('Pets perdidos')", "09a Perdidos perto - antes da busca"), ("a.atalho:has-text('Adoção')", "10a Adoção - vitrine")],
    "02a Entrar": [(SUBMIT, "02b Entrar - validação"), ("main a.button:has-text('Criar conta')", "03a Criar conta")],
    "02b Entrar - validação": [(SUBMIT, "02c Entrar - erro de login")],
    "02c Entrar - erro de login": [(SUBMIT, "04a Meus pets - lista")],
    "03a Criar conta": [(SUBMIT, "04b Meus pets - vazio"), ("label:has-text('ONG ou protetor')", "03b Criar conta - ONG"),
                        ("main a.button:has-text('Já tenho conta')", "02a Entrar")],
    "03b Criar conta - ONG": [(SUBMIT, "07a ONG - animais"), ("label:has-text('Tutor de um pet')", "03a Criar conta")],
    "04a Meus pets - lista": [("a.pet-link:has-text('Caramelo')", "06c Pet - perdido com leituras"), (".page-header a.button", "05a Cadastrar pet")],
    "04b Meus pets - vazio": [(".page-header a.button", "05a Cadastrar pet"), ("main .card a.button:has-text('Cadastrar pet')", "05a Cadastrar pet")],
    "04d Meus pets - erro de rede": [("button:has-text('Tentar de novo')", "04c Meus pets - carregando")],
    "05a Cadastrar pet": [(SUBMIT, "05b Cadastrar pet - validação"), ("#foto", "05d Cadastrar pet - com foto"),
                          ("main a.button:has-text('Cancelar')", "04b Meus pets - vazio")],
    "05b Cadastrar pet - validação": [("#foto", "05d Cadastrar pet - com foto"), ("main a.button:has-text('Cancelar')", "04b Meus pets - vazio")],
    "05c Editar pet": [(SUBMIT, "06c Pet - perdido com leituras"), ("main a.button:has-text('Cancelar')", "06c Pet - perdido com leituras")],
    "05d Cadastrar pet - com foto": [(SUBMIT, "06a Pet - sem coleira")],
    "06a Pet - sem coleira": [("button:has-text('Gerar coleira')", "06b Pet - coleira gerada"), (VOLTAR, "04a Meus pets - lista")],
    "06b Pet - coleira gerada": [("button:has-text('Marcar como perdido')", "06c Pet - perdido com leituras"), (VOLTAR, "04a Meus pets - lista")],
    "06c Pet - perdido com leituras": [(VOLTAR, "04a Meus pets - lista"), ("main a.button:has-text('Editar')", "05c Editar pet")],
    "07a ONG - animais": [("a.pet-link:has-text('Pipoca')", "07b ONG - pedidos de adoção")],
    "07b ONG - pedidos de adoção": [(VOLTAR, "07a ONG - animais")],
    "08a Página do QR - normal": [("button:has-text('Avisar o tutor')", "08d Página do QR - tutor avisado")],
    "08b Página do QR - PERDIDO": [("#mensagem", "08c Página do QR - preenchendo aviso"), ("button:has-text('Avisar o tutor')", "08d Página do QR - tutor avisado")],
    "08c Página do QR - preenchendo aviso": [("button:has-text('Avisar o tutor')", "08d Página do QR - tutor avisado")],
    "08e Página do QR - coleira inválida": [("a.button:has-text('Ver pets perdidos')", "09a Perdidos perto - antes da busca")],
    "09a Perdidos perto - antes da busca": [("button:has-text('Usar minha localização')", "09b Perdidos perto - resultados")],
    "10a Adoção - vitrine": [("main a.button:has-text('Entre para adotar')", "02a Entrar"), ("button:has-text('Quero adotar')", "10c Adoção - pedido"),
                             ("#especie", "10b Adoção - vazio")],
    "10b Adoção - vazio": [("#especie", "10a Adoção - vitrine")],
    "10c Adoção - pedido": [("button:has-text('Enviar pedido')", "10d Adoção - pedido enviado"), ("main form button:has-text('Cancelar')", "10a Adoção - vitrine")],
    "12 Página não encontrada 404": [("a.button:has-text('Voltar ao início')", "01 Início")],
}
HOTSPOTS = {}

def medir_hotspots(page, tamanho, nome):
    rolagem = page.evaluate("() => [window.scrollX, window.scrollY]")
    links = []
    for seletor, destino in NAV + LINKS.get(nome, []):
        alvo = page.locator(seletor).first
        if alvo.count() == 0 or not alvo.is_visible():
            continue
        caixa = alvo.bounding_box()
        if caixa and destino != nome:
            links.append({"x": round(caixa["x"] + rolagem[0]), "y": round(caixa["y"] + rolagem[1]),
                          "w": round(caixa["width"]), "h": round(caixa["height"]), "destino": destino,
                          "global": (seletor, destino) in NAV})
    HOTSPOTS.setdefault(tamanho, {})[nome] = links

def salvar(page, pasta, nome):
    page.wait_for_timeout(350)
    medir_hotspots(page, pasta.name, nome)

    arquivo = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode()
    page.screenshot(path=str(pasta / f"{arquivo}.png"), full_page=True)
    print("   ", pasta.name, nome, f"({len(HOTSPOTS[pasta.name][nome])} hotspots)")

def entrar(page, email):
    page.goto(f"{BASE}/entrar")
    page.fill("#email", email)
    page.fill("#senha", SENHA)
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")

def nova_conta(page, nome, tipo="tutor"):
    email = f"{re.sub(r'\W', '', nome.lower())}.{time.time_ns()}@petship.dev"
    page.goto(f"{BASE}/cadastro")
    if tipo == "ong":
        page.get_by_label("ONG ou protetor").check()
    page.fill("#nome", nome)
    page.fill("#email", email)
    page.fill("#senha", SENHA)
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")
    return email

def atrasar(rota):
    time.sleep(4)
    rota.continue_()

def gerar(nav, tamanho):
    pasta = PASTA / tamanho
    pasta.mkdir(parents=True, exist_ok=True)
    base = dict(**TAMANHOS[tamanho], locale="pt-BR", timezone_id="America/Sao_Paulo")

    ctx = nav.new_context(**base, geolocation=UBERABA, permissions=["geolocation"])
    page = ctx.new_page()
    page.goto(BASE)
    expect(page.get_by_text("Escaneou a coleira")).to_be_visible()
    salvar(page, pasta, "01 Início")

    page.goto(f"{BASE}/entrar")
    salvar(page, pasta, "02a Entrar")
    page.click("button[type=submit]")
    salvar(page, pasta, "02b Entrar - validação")
    page.fill("#email", "ana@petship.dev")
    page.fill("#senha", "senha-errada")
    page.click("button[type=submit]")
    expect(page.get_by_text("E-mail ou senha inválidos.")).to_be_visible()
    salvar(page, pasta, "02c Entrar - erro de login")

    page.goto(f"{BASE}/cadastro")
    salvar(page, pasta, "03a Criar conta")
    page.get_by_label("ONG ou protetor").check()
    salvar(page, pasta, "03b Criar conta - ONG")

    page.goto(f"{BASE}/p/{TOKEN_NORMAL}")
    expect(page.get_by_text("Olá! Eu sou Mia")).to_be_visible()
    salvar(page, pasta, "08a Página do QR - normal")
    page.goto(f"{BASE}/p/{TOKEN_PERDIDO}")
    expect(page.get_by_text("Olá! Eu sou Caramelo")).to_be_visible()
    salvar(page, pasta, "08b Página do QR - PERDIDO")
    page.fill("#mensagem", "Achei ele no parque, está comigo.")
    page.fill("#contato", "(34) 98888-1111")
    salvar(page, pasta, "08c Página do QR - preenchendo aviso")
    page.get_by_role("button", name="Avisar o tutor").click()
    expect(page.get_by_text("O tutor foi avisado")).to_be_visible()
    salvar(page, pasta, "08d Página do QR - tutor avisado")
    page.goto(f"{BASE}/p/00000000-0000-4000-8000-000000000000")
    expect(page.get_by_text("Coleira não encontrada")).to_be_visible()
    salvar(page, pasta, "08e Página do QR - coleira inválida")

    page.goto(f"{BASE}/alertas")
    salvar(page, pasta, "09a Perdidos perto - antes da busca")
    page.get_by_role("button", name="Usar minha localização").click()
    expect(page.get_by_text("alerta(s) encontrado(s)")).to_be_visible()
    salvar(page, pasta, "09b Perdidos perto - resultados")

    page.goto(f"{BASE}/adocao")
    expect(page.get_by_text("Pipoca")).to_be_visible()
    salvar(page, pasta, "10a Adoção - vitrine")
    page.select_option("#especie", "outro")
    expect(page.get_by_text("Nenhum animal disponível")).to_be_visible()
    salvar(page, pasta, "10b Adoção - vazio")

    page.goto(f"{BASE}/pagina-que-nao-existe")
    salvar(page, pasta, "12 Página não encontrada 404")

    page.goto(f"{BASE}/p/{TOKEN_PERDIDO}")
    for _ in range(120):
        if page.evaluate("() => navigator.serviceWorker.controller !== null"):
            break
        page.wait_for_timeout(250)
    page.reload()
    expect(page.get_by_text("Olá! Eu sou Caramelo")).to_be_visible()
    page.wait_for_timeout(800)
    ctx.set_offline(True)
    page.reload()
    expect(page.get_by_text("Você está offline")).to_be_visible(timeout=10_000)
    salvar(page, pasta, "11 Offline - página do QR pelo cache")
    ctx.close()

    ctx = nav.new_context(**base, geolocation=SAO_PAULO, permissions=["geolocation"])
    page = ctx.new_page()
    page.goto(f"{BASE}/alertas")
    page.get_by_role("button", name="Usar minha localização").click()
    expect(page.get_by_text("Nenhum alerta ativo")).to_be_visible()
    salvar(page, pasta, "09c Perdidos perto - vazio")
    ctx.close()

    ctx = nav.new_context(**base, geolocation=UBERABA, permissions=["geolocation"], service_workers="block")
    page = ctx.new_page()
    entrar(page, "ana@petship.dev")
    expect(page.get_by_text("Caramelo")).to_be_visible()
    salvar(page, pasta, "04a Meus pets - lista")
    page.get_by_role("link", name="Caramelo").click()
    page.wait_for_url(re.compile(r"/meus-pets/[0-9a-f-]{36}$"))
    expect(page.locator("img.qr")).to_be_visible()
    expect(page.get_by_text("Contato deixado").first).to_be_visible()
    salvar(page, pasta, "06c Pet - perdido com leituras")
    page.get_by_role("link", name="Editar").click()
    expect(page.locator("#nome")).to_have_value("Caramelo")
    salvar(page, pasta, "05c Editar pet")

    page.route("**/api/pets", atrasar)
    page.goto(f"{BASE}/meus-pets", wait_until="commit")
    expect(page.get_by_text("Carregando...")).to_be_visible()
    salvar(page, pasta, "04c Meus pets - carregando")
    page.unroute("**/api/pets")
    page.route("**/api/pets", lambda rota: rota.abort())
    page.goto(f"{BASE}/meus-pets")
    expect(page.get_by_role("button", name="Tentar de novo")).to_be_visible()
    salvar(page, pasta, "04d Meus pets - erro de rede")
    page.unroute("**/api/pets")
    ctx.close()

    ctx = nav.new_context(**base, geolocation=UBERABA, permissions=["geolocation"])
    page = ctx.new_page()
    nova_conta(page, "Carla Dias")
    expect(page.get_by_text("Cadastre seu primeiro pet")).to_be_visible()
    salvar(page, pasta, "04b Meus pets - vazio")
    page.goto(f"{BASE}/meus-pets/novo")
    salvar(page, pasta, "05a Cadastrar pet")
    page.click("button[type=submit]")
    salvar(page, pasta, "05b Cadastrar pet - validação")
    page.fill("#nome", "Mia")
    page.select_option("#especie", "gato")
    page.select_option("#porte", "pequeno")
    page.fill("#descricao", "Gata cinza rajada, olhos verdes.")
    page.set_input_files("#foto", str(FOTO))
    expect(page.locator("img.previa")).to_be_visible()
    salvar(page, pasta, "05d Cadastrar pet - com foto")
    page.click("button[type=submit]")
    page.wait_for_url(re.compile(r"/meus-pets/[0-9a-f-]{36}$"))
    expect(page.get_by_role("button", name="Gerar coleira")).to_be_visible()
    salvar(page, pasta, "06a Pet - sem coleira")
    page.get_by_role("button", name="Gerar coleira").click()
    expect(page.locator("img.qr")).to_be_visible()
    salvar(page, pasta, "06b Pet - coleira gerada")

    page.goto(f"{BASE}/adocao")
    page.get_by_role("button", name="Quero adotar").first.click()
    page.locator("textarea").first.fill("Moro em casa com quintal e trabalho em home office.")
    salvar(page, pasta, "10c Adoção - pedido")
    page.get_by_role("button", name="Enviar pedido").click()
    expect(page.get_by_text("Pedido enviado!")).to_be_visible()
    salvar(page, pasta, "10d Adoção - pedido enviado")
    ctx.close()

    ctx = nav.new_context(**base)
    page = ctx.new_page()
    entrar(page, "contato@patinhas.dev")
    salvar(page, pasta, "07a ONG - animais")
    page.get_by_role("link", name="Pipoca").click()
    expect(page.get_by_text("Pedidos de adoção")).to_be_visible()
    salvar(page, pasta, "07b ONG - pedidos de adoção")
    ctx.close()

(PASTA / "mobile" / ".barra-status-aplicada").unlink(missing_ok=True)

with sync_playwright() as p:
    nav = p.chromium.launch()
    for tamanho in TAMANHOS:
        print(tamanho)
        gerar(nav, tamanho)
    nav.close()

(PASTA / "hotspots.json").write_text(json.dumps(HOTSPOTS, ensure_ascii=False, indent=1), encoding="utf-8")
print("hotspots.json salvo")

from barra_status import aplicar  # noqa: E402

aplicar(PASTA)
