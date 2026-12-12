"""Smoke-test the Turkish UI with Playwright after starting Vite on loopback."""
from playwright.sync_api import sync_playwright,expect
import os
import re
URL=os.environ.get('COLORLUNE_URL', 'http://127.0.0.1:4198/')
def saved(q):
 return q.evaluate("JSON.parse(localStorage.getItem('colorlune.state.v4'))")
def progress(q):
 return saved(q)['progressByArtwork']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('COLORLUNE_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 q=b.new_page(viewport={'width':390,'height':844},locale='tr-TR',has_touch=True,is_mobile=True)
 e=[];q.on('pageerror',lambda err:e.append(str(err)))
 q.goto(URL)
 q.get_by_role('button',name='Atla',exact=True).click()
 q.get_by_text('Bugün 0/4',exact=True).wait_for()
 q.get_by_role('button',name='Günlük Ritmi Aç',exact=True).click()
 expect(q.get_by_role('dialog')).to_contain_text('25 alan veya piksel boya')
 q.get_by_role('dialog').get_by_role('button',name='Kapat',exact=True).click()
 q.get_by_text('Hemen Boya',exact=True).click()
 diff=q.get_by_role('dialog')
 expect(diff.get_by_role('button',name=re.compile(r'^Sakin'))).to_be_visible()
 diff.get_by_role('button',name=re.compile(r'^Sakin')).click()
 q.locator('canvas[aria-label]').wait_for()
 wand=q.get_by_role('button',name='Sihirli Dolgu',exact=True)
 wand.click()
 q.wait_for_function("Object.values(JSON.parse(localStorage.getItem('colorlune.state.v4')).progressByArtwork).some(x=>x.percent>0&&x.pixelMask)")
 pid=next(i for i,x in progress(q).items() if x['percent']>0 and x.get('pixelMask'))
 q.get_by_role('button',name='Geri Al',exact=True).click()
 assert progress(q)[pid]['percent']==0
 wand.click()
 q.wait_for_function("(id)=>JSON.parse(localStorage.getItem('colorlune.state.v4')).progressByArtwork[id].percent>0",arg=pid)
 second=progress(q)[pid]['pixelMask']
 q.reload()
 expect(q.get_by_text(re.compile(r'Devam Et \(\d+%\)'))).to_be_visible()
 assert progress(q)[pid]['pixelMask']==second
 print('Pixel: fill, undo, persistence/reload',pid,flush=True)
 q.get_by_text('Şömine Başında Kar',exact=True).first.click()
 diff=q.get_by_role('dialog')
 diff.get_by_role('button',name=re.compile(r'^Sakin')).click()
 q.get_by_role('img',name=re.compile('boyama tuvali')).wait_for()
 q.get_by_role('button',name='Sihirli Dolgu',exact=True).click()
 q.wait_for_function("Object.values(JSON.parse(localStorage.getItem('colorlune.state.v4')).progressByArtwork).some(x=>x.percent>0&&Object.keys(x.filled??{}).length)")
 q.get_by_role('button',name='Geri Al',exact=True).click()
 assert max((x['percent'] for x in progress(q).values() if x.get('filled') and not x.get('pixelMask')), default=0)==0
 print('Classic: fill and undo',flush=True)
 q.goto(URL)
 q.get_by_role('button',name='Ayarlar',exact=True).locator('visible=true').first.click()
 q.get_by_role('button',name=re.compile('العربية')).click()
 expect(q.locator('html')).to_have_attribute('dir','rtl')
 q.reload()
 expect(q.locator('html')).to_have_attribute('lang','ar')
 assert q.evaluate("localStorage.getItem('colorlune.language.v2')")=='ar'
 assert progress(q)[pid]['pixelMask']==second
 print('Arabic: RTL and preference preserved; pixel mask preserved across language switch',flush=True)
 assert not e,e
 b.close()
