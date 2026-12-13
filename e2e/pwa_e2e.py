# uso: python e2e/pwa_e2e.py [--capturas pasta]
import json
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://localhost:4200"
RAIZ = Path(__file__).resolve().parent.parent
FOTO = RAIZ / "frontend" / "public" / "icons" / "icon-512x512.png"
PASTA_CAPTURAS = Path(sys.argv[sys.argv.index("--capturas") + 1]) if "--capturas" in sys.argv else None
UBERABA = {"latitude": -19.748312, "longitude": -47.931876}
XSS = "<img src=x onerror=alert('xss-petship')>Rex"

resultados = []

def checar(nome, ok, detalhe=""):
    resultados.append((nome, bool(ok), detalhe))
    print(("  ✔ " if ok else "  ✘ ") + nome + (f"  [{detalhe}]" if detalhe and not ok else ""))

def capturar(page, nome):
    if PASTA_CAPTURAS:
        PASTA_CAPTURAS.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(PASTA_CAPTURAS / f"{nome}.png"), full_page=True)

def observar(page, violacoes, dialogos):
    page.on("console", lambda m: violacoes.append(m.text) if "Content Security Policy" in m.text else None)
    page.on("dialog", lambda d: (dialogos.append(d.message), d.accept()))

def esperar_service_worker(page, limite=30):

    for _ in range(limite * 4):
        if page.evaluate("() => navigator.serviceWorker.controller !== null"):
            return
        page.wait_for_timeout(250)
    raise TimeoutError("Service Worker não assumiu a página")

with sync_playwright() as p:
    navegador = p.chromium.launch()
    violacoes, dialogos = [], []
    email = f"ana.{int(time.time())}@teste.com"

    tutor = navegador.new_context(geolocation=UBERABA, permissions=["geolocation"], locale="pt-BR",
                                  viewport={"width": 1280, "height": 900})
    page = tutor.new_page()
    observar(page, violacoes, dialogos)

    print("PWA")
    resposta = page.goto(BASE)
    csp = resposta.headers.get("content-security-policy", "")
    checar("index.html com CSP (script-src 'self', frame-ancestors 'none')",
           "script-src 'self'" in csp and "frame-ancestors 'none'" in csp, csp)
    manifest = json.loads(page.request.get(f"{BASE}/manifest.webmanifest").text())
    checar("manifest com nome, start_url, display standalone e ícone 512 maskable",
           manifest["short_name"] == "Petship" and manifest["display"] == "standalone"
           and any(i.get("purpose") == "maskable" and i["sizes"] == "512x512" for i in manifest["icons"]))
    registrado = page.evaluate("navigator.serviceWorker.ready.then(r => r.active !== null)")
    checar("Service Worker (ngsw) registrado e ativo", registrado)
    capturar(page, "01-inicio")

    print("Conta e sessão")
    page.goto(f"{BASE}/cadastro")
    page.fill("#nome", "Ana Tutora")
    page.fill("#email", email)
    page.fill("#senha", "senha-forte-123")
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")
    cookie = next(c for c in tutor.cookies() if c["name"] == "petship_sessao")
    checar("cookie de sessão HttpOnly + SameSite=Strict", cookie["httpOnly"] and cookie["sameSite"] == "Strict")
    checar("JavaScript da página não lê o cookie (document.cookie vazio)", page.evaluate("document.cookie") == "")
    expect(page.get_by_text("Cadastre seu primeiro pet")).to_be_visible()
    checar("estado vazio do painel aparece", True)

    print("Cadastro do pet com foto")
    page.goto(f"{BASE}/meus-pets/novo")
    page.fill("#nome", XSS)
    page.select_option("#porte", "medio")
    page.fill("#descricao", "Vira-lata caramelo, coleira azul.")
    page.set_input_files("#foto", str(FOTO))
    expect(page.locator("img.previa")).to_be_visible()
    page.click("button[type=submit]")
    page.wait_for_url(re.compile(r"/meus-pets/[0-9a-f-]{36}$"))
    expect(page.locator("h1")).to_contain_text("<img src=x")
    pet_id = page.url.rsplit("/", 1)[1]
    titulo = page.locator("h1").inner_text()
    checar("XSS no nome aparece como texto, não como HTML", "<img src=x" in titulo, titulo)
    checar("nenhuma <img src='x'> foi injetada no DOM", page.locator("img[src='x']").count() == 0)
    expect(page.locator(f"img[alt^='Foto de']")).to_be_visible()

    print("Coleira QR e alerta")
    page.get_by_role("button", name="Gerar coleira").click()
    expect(page.locator("img.qr")).to_be_visible()
    checar("QR exibido a partir de blob: (permitido pela CSP)", page.locator("img.qr").get_attribute("src").startswith("blob:"))
    link_publico = page.locator("a[href*='/p/']").first.get_attribute("href")
    checar("link público no formato /p/<uuid v4>",
           link_publico is not None and len(link_publico.rsplit("/", 1)[1]) == 36, str(link_publico))
    page.fill("#descricao-alerta", "Fugiu perto da praça.")
    page.get_by_role("button", name="Marcar como perdido").click()
    expect(page.get_by_text("Alerta criado")).to_be_visible()
    expect(page.locator(".selo-perdido").first).to_be_visible()
    capturar(page, "02-detalhe-do-pet")

    urls_em_cache = page.evaluate(
        """async () => {
            const urls = [];
            for (const nome of await caches.keys()) {
              const cache = await caches.open(nome);
              for (const req of await cache.keys()) urls.push(new URL(req.url).pathname);
            }
            return urls;
        }"""
    )
    checar("cache do Service Worker não guarda dados privados (/api/pets, /api/auth)",
           not any(u.startswith("/api/pets") or u.startswith("/api/auth") for u in urls_em_cache),
           ", ".join(u for u in urls_em_cache if u.startswith("/api")))

    print("Página pública do QR (sem login)")
    achador = navegador.new_context(geolocation=UBERABA, permissions=["geolocation"], locale="pt-BR",
                                    viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    publica = achador.new_page()
    observar(publica, violacoes, dialogos)
    publica.goto(link_publico)
    expect(publica.get_by_text("Olá! Eu sou")).to_be_visible()
    texto = publica.locator("main").inner_text()
    checar("selo PERDIDO e descrição do alerta visíveis", "PERDIDO" in texto and "Fugiu perto da praça." in texto)
    checar("página pública não mostra e-mail nem nome do tutor", email not in texto and "Ana Tutora" not in texto)
    capturar(publica, "03-pagina-publica-mobile")

    publica.fill("#mensagem", "Está comigo na padaria da esquina.")
    publica.fill("#contato", "34 99999-0000")
    publica.get_by_role("button", name="Avisar o tutor").click()
    expect(publica.get_by_text("O tutor foi avisado")).to_be_visible()
    checar("leitura enviada com localização", True)
    capturar(publica, "04-tutor-avisado")

    print("Offline")
    publica.reload()
    esperar_service_worker(publica)
    expect(publica.get_by_text("Olá! Eu sou")).to_be_visible()
    publica.wait_for_timeout(500)
    achador.set_offline(True)
    publica.reload()
    expect(publica.get_by_text("Olá! Eu sou")).to_be_visible(timeout=10_000)
    checar("sem internet, a página do pet abre pelo cache do Service Worker", True)
    expect(publica.get_by_text("Você está offline")).to_be_visible()
    checar("banner de offline aparece", True)
    capturar(publica, "05-offline")
    achador.set_offline(False)

    print("Tutor recebe a leitura")
    page.goto(f"{BASE}/meus-pets/{pet_id}")
    expect(page.get_by_text("Contato deixado: 34 99999-0000")).to_be_visible()
    checar("leitura com mensagem e contato aparece no painel", True)
    mapa = page.locator("a[href*='openstreetmap']").first.get_attribute("href")
    checar("localização guardada arredondada (-19.748, não -19.748312)", "mlat=-19.748&" in mapa and "-19.7483" not in mapa, mapa)

    print("Sessão e redirecionamento")
    page.get_by_role("button", name="Sair").click()
    page.goto(f"{BASE}/meus-pets")
    page.wait_for_url(f"{BASE}/entrar*")
    checar("depois de sair, o painel redireciona para /entrar", "/entrar" in page.url)
    page.goto(f"{BASE}/entrar?voltar=//site-malicioso.example")
    page.fill("#email", email)
    page.fill("#senha", "senha-forte-123")
    page.click("button[type=submit]")
    page.wait_for_url(f"{BASE}/meus-pets")
    checar("?voltar=//outro-site não redireciona para fora (open redirect)", page.url.startswith(BASE))

    print("Navegador")
    checar("nenhuma violação de CSP no console", not violacoes, " | ".join(violacoes[:3]))
    checar("nenhum alert() de XSS foi disparado", not any("xss" in d for d in dialogos), ", ".join(dialogos))

    navegador.close()

falhas = [r for r in resultados if not r[1]]
print(f"\n{len(resultados) - len(falhas)}/{len(resultados)} verificações passaram")
sys.exit(1 if falhas else 0)
