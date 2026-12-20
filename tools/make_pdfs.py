"""Renders dist/manual.html into dist/manual-<lang>.pdf and dist/workbooks.html into
dist/workbook-<book>-<lang>.pdf with headless Chromium (Playwright)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
FOOT = {'pt': 'Manual do Altair 8800', 'en': 'Altair 8800 Manual', 'de': 'Altair-8800-Handbuch', 'fr': 'Manuel de l’Altair 8800'}
async def main():
    async with async_playwright() as p:
        kw = {'args': ['--no-sandbox', '--disable-background-networking', '--disable-component-update']}
        if os.path.exists(CHROME): kw['executable_path'] = CHROME
        b = await p.chromium.launch(**kw)
        for lang in ['pt', 'en', 'de', 'fr']:
            pg = await b.new_page()
            await pg.goto('file://' + os.path.join(ROOT, 'dist', 'manual.html') + '#' + lang)
            await pg.wait_for_timeout(600)
            out = os.path.join(ROOT, 'dist', f'manual-{lang}.pdf')
            await pg.pdf(path=out, format='A4', print_background=True, display_header_footer=True,
                         header_template='<span></span>',
                         footer_template=f'<div style="font-size:8px;width:100%;text-align:center;color:#666">{FOOT[lang]} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
                         margin={'top': '16mm', 'bottom': '16mm', 'left': '14mm', 'right': '14mm'})
            print(out, os.path.getsize(out) // 1024, 'KB')
            await pg.close()
        wb = os.path.join(ROOT, 'dist', 'workbooks.html')
        if os.path.exists(wb) and os.environ.get('SKIP_WORKBOOKS') != '1':
            for book in ['panel', 'machine', 'asm', 'basic', 'tape']:
                for lang in ['pt', 'en', 'de', 'fr']:
                    pg = await b.new_page()
                    await pg.goto('file://' + wb + '#' + lang + '-' + book)
                    await pg.wait_for_timeout(400)
                    await pg.evaluate("document.querySelectorAll('details.ans').forEach(d => d.open = true)")
                    title = await pg.evaluate("document.querySelector('.wbname').textContent")
                    out = os.path.join(ROOT, 'dist', f'workbook-{book}-{lang}.pdf')
                    await pg.pdf(path=out, format='A4', print_background=True, display_header_footer=True,
                                 header_template='<span></span>',
                                 footer_template=f'<div style="font-size:8px;width:100%;text-align:center;color:#666">Altair 8800 · {title} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
                                 margin={'top': '16mm', 'bottom': '16mm', 'left': '14mm', 'right': '14mm'})
                    print(out, os.path.getsize(out) // 1024, 'KB')
                    await pg.close()
        await b.close()
asyncio.run(main())
