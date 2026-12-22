"""Optional QA. Requires Python Playwright, Chromium and Node, never opens a personal profile."""
import base64,json,subprocess,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix="pet-lab-") as temp, sync_playwright() as pw:
    d=Path(temp)
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":980,"height":660},device_scale_factor=1.25)
    errors=[]
    def until(predicate):
        for _ in range(90):
            if page.evaluate(predicate):return
            page.wait_for_timeout(80)
        raise AssertionError((predicate,errors))
    page.on("pageerror",lambda err:errors.append(str(err)))
    def load(folder):
        page.goto((folder/'web/index.html').as_uri())
        page.evaluate("()=>window.labReady")
        until("!!actors.icy.box")
    load(root)
    if '--photo' in sys.argv:
        page.screenshot(path=str(root/'docs/demo.png'))
    assert page.evaluate("()=>window.checkPet()")=="ok"
    page.click('[data-act=head]')
    until("actors.duo.visible && actors.duo.player.state==='head_idle'")
    page.click('[data-mode=icy]')
    assert page.evaluate("!actors.duo.visible&&!actors.tteru.visible")
    # Export original, procedurally drawn sample rows as test inputs.
    pair=json.loads((root/'examples/pair.json').read_text(encoding='utf8'))
    for id,values in pair['art'].items():
        for state,entry in values.items():
            name=entry if isinstance(entry,str) else entry['file']
            data=page.evaluate("""([id,s])=>{
            const [w,h,rows]=spec[id],n=s==='idle'?1:rows[s][0];
            const o=document.createElement('canvas');o.width=w*n;o.height=h;
            const c=o.getContext('2d');
            for(let i=0;i<n;i++){ c.setTransform(1,0,0,1,i*w,0); drawPetFrame(c,id,s,i,n,w,h) }
            return o.toDataURL().split(',')[1]}""",[id,state])
            (d/name).write_bytes(base64.b64decode(data))
            if '--samples' in sys.argv:
                (root/'examples'/name).write_bytes((d/name).read_bytes())
    page.set_input_files('#upload',d/'fox.png')
    until("document.querySelector('#status').textContent.includes('한 장 미리보기')")
    assert page.evaluate("!actors.tteru && actors.icy.sheet.frames('idle').length===1")
    (d/'pair.json').write_text(json.dumps(pair),encoding='utf8')
    for folder,args in [('one',['--image','fox.png','--name','별이','--time','15:00']),('two',['--config','pair.json'])]:
        subprocess.run(['node',root/'tools/create.cjs','--out',folder,*args],cwd=d,check=True)
        load(d/folder)
        assert page.evaluate("()=>window.checkPet()")=='ok'
        assert page.evaluate("Boolean(actors.tteru)")== (folder=='two')
        if folder=='one':
            assert page.evaluate("settings.name==='별이'&&settings.reminders[0].time==='15:00'")
            assert page.title().startswith("별이") and not page.locator("nav").is_visible()
            assert not page.locator("[data-act=hug]").is_visible()
            page.mouse.move(539,565)
            page.mouse.down()
            page.mouse.move(370,350,steps=5)
            assert page.evaluate("actors.icy.control==='drag'")
            page.mouse.up()
            until("actors.icy.control==='auto'&&actors.icy.y===ground()")
        else:
            assert page.evaluate("actors.icy.sheet.frames('walk').length===6&&!actors.duo.sheet.has('head_walk')")
    assert not errors,errors
    browser.close()
    print('PASS preview, head, hug, upload, one, drag, fall, pair, strips')
