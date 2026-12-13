# uso: python e2e/capturas.py <token-da-coleira-do-Caramelo> [pasta]
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:4200"
TOKEN = sys.argv[1]
PASTA = Path(sys.argv[2] if len(sys.argv) > 2 else "docs/capturas")
PASTA.mkdir(parents=True, exist_ok=True)
SENHA = "petship-demo-2026"
UBERABA = {"latitude": -19.7499, "longitude": -47.9350}
FOTO = Path(__file__).resolve().parent / "fotos-demo" / "mia.jpg"

def foto(page, nome):
    page.wait_for_timeout(400)
    page.screenshot(path=str(PASTA / f"{nome}.png"), full_page=True)
    print("  ", nome)

def esperar_sw(page):
    for _ in range(120):
        if page.evaluate("() => navigator.serviceWorker.controller !== null"):
            return
        page.wait_for_timeout(250)

def entrar(page, email):
    page.goto(f"{BASE}/entrar")
    page.fill("#email", email)
    page.fill("#senha", SENHA)
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")

with sync_playwright() as p:
    nav = p.chromium.launch()
    desk = dict(viewport={"width": 1280, "height": 800}, locale="pt-BR", timezone_id="America/Sao_Paulo")
    mob = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2,
               locale="pt-BR", timezone_id="America/Sao_Paulo")

    print("Desktop")
    ctx = nav.new_context(**desk)
    page = ctx.new_page()
    page.goto(BASE)
    expect(page.get_by_text("Escaneou a coleira")).to_be_visible()
    foto(page, "01-inicio")
    page.goto(f"{BASE}/entrar")
    page.fill("#email", "ana@petship.dev")
    foto(page, "02-entrar")
    entrar(page, "ana@petship.dev")
    expect(page.get_by_text("Caramelo")).to_be_visible()
    foto(page, "03-meus-pets")
    page.get_by_role("link", name="Caramelo").click()
    page.wait_for_url(re.compile(r"/meus-pets/[0-9a-f-]{36}$"))
    expect(page.locator("img.qr")).to_be_visible()
    expect(page.get_by_text("Contato deixado")).to_be_visible()
    foto(page, "04-detalhe-caramelo-qr-alerta-leituras")
    page.goto(f"{BASE}/meus-pets/novo")
    page.fill("#nome", "Mia")
    page.select_option("#especie", "gato")
    page.select_option("#porte", "pequeno")
    page.fill("#descricao", "Gata cinza rajada, olhos verdes.")
    page.set_input_files("#foto", str(FOTO))
    expect(page.locator("img.previa")).to_be_visible()
    foto(page, "05-cadastrar-pet-com-previa")
    page.goto(f"{BASE}/adocao")
    expect(page.get_by_text("Pipoca")).to_be_visible()
    foto(page, "06-vitrine-adocao")
    ctx.close()

    ctx = nav.new_context(**desk)
    page = ctx.new_page()
    entrar(page, "contato@patinhas.dev")
    page.get_by_role("link", name="Pipoca").click()
    expect(page.get_by_text("Pedidos de adoção")).to_be_visible()
    expect(page.get_by_text("Bruno Lima")).to_be_visible()
    foto(page, "07-ong-pedidos-de-adocao")
    ctx.close()

    print("Celular")
    ctx = nav.new_context(**mob, geolocation=UBERABA, permissions=["geolocation"])
    page = ctx.new_page()
    page.goto(f"{BASE}/p/{TOKEN}")
    expect(page.get_by_text("Olá! Eu sou Caramelo")).to_be_visible()
    foto(page, "08-celular-pagina-do-qr")
    page.fill("#mensagem", "Achei ele no parque, está bem!")
    page.get_by_role("button", name="Avisar o tutor").click()
    expect(page.get_by_text("O tutor foi avisado")).to_be_visible()
    foto(page, "09-celular-tutor-avisado")
    page.goto(f"{BASE}/alertas")
    page.get_by_role("button", name="Usar minha localização").click()
    expect(page.get_by_text("alerta(s) encontrado(s)")).to_be_visible()
    foto(page, "10-celular-perdidos-perto")
    page.goto(f"{BASE}/p/{TOKEN}")
    esperar_sw(page)
    page.reload()
    expect(page.get_by_text("Olá! Eu sou Caramelo")).to_be_visible()
    page.wait_for_timeout(800)
    ctx.set_offline(True)
    page.reload()
    expect(page.get_by_text("Você está offline")).to_be_visible(timeout=10_000)
    expect(page.get_by_text("Olá! Eu sou Caramelo")).to_be_visible()
    foto(page, "11-celular-offline-pelo-cache")
    ctx.close()
    nav.close()
