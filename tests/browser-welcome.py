"""Verify the real first-launch and category flows in a mobile browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os, re

url = os.environ.get('COLORLUNE_URL', 'http://127.0.0.1:4198/')
screens = Path(os.environ.get('COLORLUNE_SCREENSHOTS', '/tmp'))
screens.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('COLORLUNE_CHROMIUM'), args=['--no-sandbox', '--no-zygote'])
    def mob(locale, size):
        return browser.new_page(viewport={'width': size[0], 'height': size[1]}, locale=locale, has_touch=True, is_mobile=True, device_scale_factor=2)
    q = mob('tr-TR',(390,844))
    errors = []
    q.on('pageerror', lambda e: errors.append(str(e)))
    q.goto(url)
    dialog = q.get_by_role('dialog', name='Boyadıkça dünyan canlansın')
    expect(dialog).to_be_visible()
    expect(dialog.locator('img')).to_have_js_property('complete',True)
    q.screenshot(path=str(screens/'Colorlune-Tanitim.png'), animations='disabled')
    dialog.get_by_role('button',name='Devam et').click()
    expect(q.get_by_role('heading',name='Her ruh hâline bir boyama')).to_be_visible()
    q.get_by_role('dialog').get_by_role('button',name='Geri').click()
    expect(dialog).to_be_visible()
    dialog.get_by_role('button',name='Devam et').click()
    q.get_by_role('dialog').get_by_role('button',name='Devam et').click()
    expect(q.get_by_role('heading',name='Sesini aç, acele etme')).to_be_visible()
    q.get_by_role('button',name='Dünyama git').click()
    expect(q.get_by_role('heading',name='Dünyam',exact=True)).to_be_visible()
    q.reload()
    expect(q.get_by_role('dialog')).to_have_count(0)
    q.get_by_role('button',name='Kategoriler',exact=True).locator('visible=true').first.click()
    grid = q.get_by_role('region',name='Kategoriler')
    expect(grid.get_by_role('button',name=re.compile(r'^Doğa\b'))).to_be_visible()
    for name in ('Doğa', 'Yiyecek ve İçecek', 'Mandala'):
        img=grid.get_by_role('button',name=re.compile('^'+name+r'\b')).locator('img')
        expect(img).to_have_js_property('complete', True)
        assert img.evaluate('(el)=>el.naturalWidth>0')
    q.evaluate('document.fonts.ready.then(()=>true)')
    q.screenshot(path=str(screens/'Colorlune-Kategoriler.png'), animations='disabled')
    grid.get_by_role('button',name=re.compile(r'^Doğa\b')).click()
    expect(q.get_by_role('heading',name='Doğa',exact=True)).to_be_visible()
    assert not errors, errors
    for locale,skip,title in [('en-US','Skip','Color a world to life'),('ar-SA','تخطَّ','أضف الحياة إلى عالمك بالألوان')]:
        m = mob(locale,(320,570))
        m.goto(url)
        d = m.get_by_role('dialog',name=title)
        expect(d).to_be_visible()
        if locale=='ar-SA': expect(m.locator('html')).to_have_attribute('dir','rtl')
        d.get_by_role('button',name=skip,exact=True).click()
        expect(m.get_by_role('dialog')).to_have_count(0)
        m.reload()
        expect(m.get_by_role('dialog')).to_have_count(0)
    print('Welcome: TR 3 steps/back/world; EN and AR skip, RTL, persistence and category navigation passed')
