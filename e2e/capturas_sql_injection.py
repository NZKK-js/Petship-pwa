import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:4200"
PASTA = Path(sys.argv[1] if len(sys.argv) > 1 else "docs/capturas")
PASTA.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    nav = p.chromium.launch()
    ctx = nav.new_context(viewport={"width": 1280, "height": 720}, locale="pt-BR", timezone_id="America/Sao_Paulo")
    page = ctx.new_page()

    page.goto(f"{BASE}/entrar")
    page.fill("#email", "ana@petship.dev")
    page.fill("#senha", "' OR '1'='1' --")
    page.evaluate("() => document.querySelector('#senha').type = 'text'")
    page.click("button[type=submit]")
    expect(page.get_by_text("E-mail ou senha inválidos.")).to_be_visible()
    page.screenshot(path=str(PASTA / "12-sqli-login-recusado.png"))
    print("  12-sqli-login-recusado")

    page.fill("#senha", "petship-demo-2026")
    page.evaluate("() => document.querySelector('#senha').type = 'password'")
    page.fill("#email", "bruno@petship.dev")
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")
    page.goto(f"{BASE}/meus-pets/novo")
    page.fill("#nome", "Rex'; DROP TABLE pets; --")
    page.fill("#descricao", "' UNION SELECT email, senha_hash FROM usuarios --")
    page.click("button[type=submit]")
    page.wait_for_url(re.compile(r"/meus-pets/[0-9a-f-]{36}$"))
    expect(page.locator("h1")).to_contain_text("DROP TABLE pets")
    page.goto(f"{BASE}/meus-pets")
    expect(page.get_by_text("Thor")).to_be_visible()
    page.screenshot(path=str(PASTA / "13-sqli-gravado-como-texto.png"), full_page=True)
    print("  13-sqli-gravado-como-texto")

    page.get_by_role("link", name=re.compile("DROP TABLE")).click()
    page.on("dialog", lambda d: d.accept())
    page.get_by_role("button", name="Excluir").click()
    page.wait_for_url(f"{BASE}/meus-pets")
    nav.close()
