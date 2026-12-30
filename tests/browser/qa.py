"""Testes de QA que precisam de navegador de verdade (layout, toque, rede).

Uso:  npm run build && npx vite preview --port 4173 &  ;  python3 tests/browser/qa.py
Precisa de `pip install playwright` e `playwright install chromium`.
"""
import sys
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:4173/'
SEED = """([k])=>new Promise(res=>{const r=indexedDB.open('proseia',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');for(const [a,b] of Object.entries(k))t.objectStore('kv').put(b,a);t.oncomplete=()=>{r.result.close();res()}}})"""
SETTINGS = {'ui': 'pt', 'course': 'en', 'theme': 'light', 'audio': False, 'mic': False, 'explain': 'en'}
failed = []


def check(name, ok, extra=''):
    print(('PASSOU ' if ok else 'FALHOU ') + name, extra)
    if not ok:
        failed.append(name)


def seed(page, route, **data):
    page.goto(BASE)
    page.wait_for_timeout(500)
    page.evaluate(SEED, [{'settings': SETTINGS, **data}])
    page.goto(BASE + '#' + route)
    page.reload()
    page.wait_for_timeout(900)


def center(locator):
    b = locator.bounding_box()
    return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def new(width=390, height=844, **kw):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, locale='pt-BR', **kw)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        return ctx, page

    # bug 1: toque duplo com mouse e com tela de toque
    for touch in (False, True):
        ctx, page = new(has_touch=touch, is_mobile=touch)
        seed(page, 'licao-en-a1-u1-l1')
        page.get_by_role('radio', name='Goodbye!').check()
        x, y = center(page.get_by_role('button', name='Conferir'))
        if touch:
            page.touchscreen.tap(x, y)
            page.wait_for_timeout(90)
            page.touchscreen.tap(x, y)
        else:
            page.mouse.dblclick(x, y)
        page.wait_for_timeout(400)
        check(f'bug 1 toque duplo (touch={touch}) não pula a explicação', page.get_by_text('Por que errei?').count() == 1)
        ctx.close()

    # bug 4 e 12: tela de 320 x 568
    ctx, page = new(320, 568)
    seed(page, 'licao-en-a1-u1-l1')
    page.get_by_role('radio', name='Goodbye!').check()
    page.get_by_role('button', name='Conferir').click()
    page.wait_for_timeout(700)
    box = page.get_by_role('button', name='Continuar').bounding_box()
    check('bug 4 "Continuar" visível sem rolar em 320x568', box['y'] + box['height'] <= 568, f"(base em {box['y'] + box['height']:.0f}px)")
    page.screenshot(path='/tmp/qa-bug4.png')
    for route in ('prova-en-a1-u1-prova', 'dialogo-en-a1-u1'):
        seed(page, route)
        x = page.get_by_role('button', name='Voltar').bounding_box()['x']
        check(f'bug 12 botão Voltar dentro da tela ({route})', x >= 0, f'(x={x:.0f})')
    ctx.close()

    # bug 8: sem internet ao trocar para um curso ainda não baixado
    ctx, page = new()
    seed(page, 'trilha')
    ctx.set_offline(True)
    page.goto(BASE + '#cursos')
    page.get_by_role('button', name='espanhol').first.click()
    page.wait_for_timeout(1500)
    other = page.get_by_role('button', name='Escolher outro curso')
    check('bug 8 tela de erro sem internet oferece outro curso', other.count() == 1)
    if other.count():
        other.click()
        page.get_by_role('button', name='inglês').first.click()
        page.wait_for_timeout(800)
        check('bug 8 volta para o curso já baixado, ainda sem internet', page.get_by_text('O conteúdo não carregou.').count() == 0)
    ctx.close()

    check('nenhum erro de JavaScript', not errors, str(errors[:3]))
    browser.close()

print('falhas:', len(failed))
sys.exit(1 if failed else 0)
