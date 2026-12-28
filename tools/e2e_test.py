"""Standalone browser E2E QA. Uses only a temporary copy of web/."""
import shutil
import tempfile
from pathlib import Path

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright

root = Path(__file__).resolve().parents[1]

with tempfile.TemporaryDirectory(prefix="pet-lab-e2e-") as temp, sync_playwright() as pw:
    work = Path(temp)
    shutil.copytree(root / "web", work / "web")
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 980, "height": 660})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def until(expression, timeout=15_000):
        page.wait_for_function(expression, timeout=timeout, polling=80)

    def visible_point(actor_id, candidate=0):
        point = page.evaluate("""({id, candidate}) => {
          const a=actors[id], b=a && a.box;
          if(!a || !a.visible || !b) throw new Error(id+' is not visible');
          const points=[];
          const left=Math.ceil(b.x)+2, right=Math.floor(b.x+b.w)-2;
          const top=Math.ceil(b.y)+2, bottom=Math.floor(b.y+b.h)-2;
          for(let x=left;x<=right;x+=2){
            for(let y=top;y<=bottom;y+=2){
              points.push({x,y,d:(x-(b.x+b.w/2))**2+(y-(b.y+b.h/2))**2});
            }
          }
          points.sort((p,q)=>p.d-q.d);
          const stable=[];
          for(const point of points){
            let opaque=true;
            for(let dx=-2;dx<=2 && opaque;dx++){
              for(let dy=-2;dy<=2;dy++){
                if(actorAt(point.x+dx,point.y+dy)!==a){opaque=false;break;}
              }
            }
            if(opaque){
              stable.push(point);
              if(stable.length>candidate)return point;
            }
          }
          throw new Error('no stable opaque point for '+id);
        }""", {"id": actor_id, "candidate": candidate})
        return point["x"], point["y"]

    def click_actor(actor_id, attempts=8):
        expected = "wave" if actor_id == "icy" else "jump"
        before = page.evaluate("""id => {
          const actor=actors[id];
          return {clicks:clickLog.get(actor)?.length||0, task:actor.task.kind};
        }""", actor_id)
        for attempt in range(attempts):
            x, y = visible_point(actor_id, attempt)
            page.mouse.click(x, y)
            try:
                page.wait_for_function("""({id, before, expected}) => {
                  const actor=actors[id], clicks=clickLog.get(actor)?.length||0;
                  return clicks>before.clicks || actor.task.kind==='angry' ||
                    (before.task!==expected && actor.task.kind===expected);
                }""", arg={"id": actor_id, "before": before, "expected": expected},
                    timeout=180, polling=20)
                return
            except PlaywrightTimeoutError:
                continue
        raise AssertionError(f"{actor_id} did not react after {attempts} click attempts")

    def begin_drag(actor_id, attempts=8):
        for attempt in range(attempts):
            x, y = visible_point(actor_id, attempt)
            page.mouse.move(x, y)
            page.mouse.down()
            try:
                page.wait_for_function("id => actors[id].control==='drag'", arg=actor_id,
                                       timeout=180, polling=20)
                return x, y
            except PlaywrightTimeoutError:
                page.mouse.up()
        raise AssertionError(f"{actor_id} did not enter drag after {attempts} attempts")

    page.goto((work / "web/index.html").as_uri())
    page.evaluate("() => window.labReady")
    until("() => actors.icy?.box && actors.tteru?.box")

    # Initial standalone preview and state.
    assert page.locator("header").is_visible()
    assert page.locator("#stage").is_visible()
    assert page.evaluate("""() => settings.mode==='together' &&
      actors.icy.visible && actors.tteru.visible && !actors.duo.visible &&
      actors.icy.player.state==='idle' && actors.tteru.player.state==='idle'""")
    assert page.evaluate("() => window.checkPet()") == "ok"
    page.evaluate("() => chooseMode('together')")
    until("() => actors.icy.visible && actors.tteru.visible && !actors.duo.visible")

    # Deterministic walk enters walking and returns to idle after arrival or timeout.
    page.evaluate("() => { Math.random=()=>0.99; chooseMode('icy'); demo('walk'); }")
    until("() => actors.icy.task.kind==='walk' && actors.icy.player.state==='walk'")
    until("() => actors.icy.task.kind==='idle'", timeout=16_000)
    assert page.evaluate("() => actors.icy.control==='auto'")

    # Character clicks run each one-shot animation and show the matching bubble.
    page.evaluate("() => { chooseMode('icy'); clickLog.clear(); }")
    until("() => actors.icy.visible && actors.icy.box")
    click_actor("icy")
    until("() => actors.icy.task.kind==='wave' && actors.icy.player.state==='wave' && Boolean(bubble?.text)")
    assert page.evaluate("() => bubble.text") in page.evaluate("() => settings.lines.icy")
    until("() => actors.icy.task.kind==='idle' && actors.icy.player.state==='idle'")

    page.evaluate("() => { chooseMode('tteru'); clickLog.clear(); }")
    until("() => actors.tteru.visible && actors.tteru.box")
    click_actor("tteru")
    until("() => actors.tteru.task.kind==='jump' && actors.tteru.player.state==='jump' && Boolean(bubble?.text)")
    assert page.evaluate("() => bubble.text") in page.evaluate("() => settings.lines.tteru")
    until("() => actors.tteru.task.kind==='idle' && actors.tteru.player.state==='idle'")

    # Five clicks within three seconds clear the click history and enter angry.
    page.evaluate("() => { chooseMode('icy'); clickLog.clear(); actors.icy.doTask('idle', 5000); }")
    until("() => actors.icy.visible && actors.icy.box")
    for _ in range(5):
        click_actor("icy")
        page.wait_for_timeout(35)
    until("() => actors.icy.task.kind==='angry' && actors.icy.player.state==='angry'")
    assert page.evaluate("() => clickLog.get(actors.icy)?.length") == 0
    assert page.evaluate("() => bubble.text") in page.evaluate("() => settings.lines.icyAngry")
    until("() => actors.icy.task.kind==='idle'")

    # Dragging leaves fall control first, then physics restores ground and auto.
    page.evaluate("() => chooseMode('icy')")
    until("() => actors.icy.visible && actors.icy.box")
    x, y = begin_drag("icy")
    page.mouse.move(x + 100, max(80, y - 220), steps=8)
    assert page.evaluate("() => actors.icy.control==='drag'")
    page.mouse.up()
    assert page.evaluate("() => actors.icy.control==='fall'")
    until("() => actors.icy.control==='auto' && actors.icy.y===ground()")

    # Mode buttons select the expected cast.
    page.click("[data-mode=together]")
    until("() => actors.icy.visible && actors.tteru.visible && !actors.duo.visible")
    page.click("[data-mode=icy]")
    until("() => actors.icy.visible && !actors.tteru.visible && !actors.duo.visible")
    page.click("[data-mode=tteru]")
    until("() => !actors.icy.visible && actors.tteru.visible && !actors.duo.visible")

    # Head and hug enter the combined actor and split again when their task ends.
    page.click("[data-mode=together]")
    page.click("[data-act=head]")
    until("() => actors.duo.visible && actors.duo.task.kind==='head' && actors.duo.player.state==='head_idle'")
    assert page.evaluate("() => !actors.icy.visible && !actors.tteru.visible")
    page.evaluate("() => { actors.duo.task.until=performance.now()+100; }")
    until("() => !actors.duo.visible && actors.icy.visible && actors.tteru.visible")

    page.click("[data-act=hug]")
    until("() => actors.duo.visible && actors.duo.task.kind==='hug' && actors.duo.player.state==='hug'")
    page.evaluate("() => { actors.duo.task.until=performance.now()+100; }")
    until("() => !actors.duo.visible && actors.icy.visible && actors.tteru.visible")

    # The alert test button announces its text in a bubble.
    page.evaluate("() => { bubble=null; }")
    page.click("[data-act=alert]")
    until("() => Boolean(bubble?.text)")
    assert page.evaluate("() => bubble.text") == "잠깐, 물 한 잔 마실 시간이에요!"

    assert not errors, errors
    browser.close()
    print("PASS e2e: initial, checkPet, walk, clicks, angry, drag, modes, duo, alert")
