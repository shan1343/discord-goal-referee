"""Repeatable local demo UI check. No real service/keys or external requests."""
import json
import threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / "captures" / "FN-0812c"
OUT.mkdir(parents=True, exist_ok=True)
NEW = "\n".join([
    "2026-08-15 11:00 지민: 2026-08-20까지 발표 자료를 준비할게.",
    "2026-08-15 11:02 수빈: 발표 자료를 누가 준비할까?",
    "2026-08-16 13:00 현우: 일정표는 제가 작성하겠습니다.",
    "2026-08-16 13:05 수빈: 일정표를 맡지 않을게.",
    "2026-08-17 09:00 지민: 확인했어."
])
DISCORD_INLINE = """읽을 수 없는 줄
현우 — 오늘 오전 9:02
로그인 버그 수정은 제가 할게요. 금요일까지 해 볼게요.
수빈 — 오늘 오전 9:03
그럼 DB 백업은 누가 해?
태호 — 오늘 오전 9:04
내가 할게
금요일까지 해 볼게요.
유나 — 오늘 오전 9:05
좋아요.
서연 — 오늘 오전 9:06
확인했어."""
DISCORD_SEPARATE = """유나
2026. 8. 12. 오전 9:00
발표 일정 공유해 줘.
서연
2026. 8. 12. 오전 9:01
Node.js 문서 정리는
누가 해?
민재
2026. 8. 12. 오전 9:02
제가 맡을게요.
유나
2026. 8. 12. 오전 9:03
좋아.
현우
2026. 8. 12. 오전 9:04
검토하고 공유해 줘."""
NO_TASKS = "2026-08-15 11:00 유나: 진행 상황 공유해 줘.\n2026-08-16 13:00 서연: 누가 할까?"
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server = ThreadingHTTPServer(("127.0.0.1",0), partial(Handler,directory=str(ROOT/"dist")))
thread = threading.Thread(target=server.serve_forever,daemon=True)
thread.start()
base = f"http://127.0.0.1:{server.server_port}"
results = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome",headless=True)
        for surface,url in [("html",(ROOT/"sites"/"index.html").as_uri()),("next",base+"/")]:
            for width,height in [(1440,900),(390,844)]:
                name=f"{surface}-{width}"
                context=browser.new_context(viewport={"width":width,"height":height},device_scale_factor=1)
                context.tracing.start(screenshots=True,snapshots=True,sources=True)
                page=context.new_page()
                errors=[]; external=[]; stages=[]
                page.on("pageerror",lambda error:errors.append(str(error)))
                page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
                def route_request(route):
                    url=route.request.url
                    if url.startswith(("file:","data:",base+"/")):
                        route.continue_()
                    else:
                        external.append(url); route.abort()
                page.route("**/*",route_request)
                def metrics(vals):
                    expect(page.locator(".metrics b")).to_have_text([str(v) for v in vals])
                def capture(stage):
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{name}:{stage} overflow"
                    page.screenshot(path=OUT/f"{name}-{stage}.png",full_page=True,animations="disabled")
                    stages.append(stage)
                def click(action,card=None):
                    loc=page.locator(f'button[data-action="{action}"]')
                    if card is not None: loc=page.locator(".task").nth(card).locator(f'button[data-action="{action}"]')
                    loc.click()
                def reextract(keep):
                    click("extract")
                    expect(page.locator("dialog")).to_be_visible()
                    click("extract-keep" if keep else "extract-clear")
                    expect(page.locator("dialog")).to_be_hidden()
                def open_input():
                    if not page.locator(".conversation details").evaluate("(el)=>el.open"):
                        page.locator(".conversation summary").click()
                try:
                    page.goto(url,wait_until="networkidle")
                    metrics([8,4,4,0]);assert page.locator(".conversation details").evaluate("(el)=>el.open");assert "2026-08-12" in page.locator("textarea").input_value();capture("01-initial")
                    open_input();click("sample")
                    assert "2026-08-14" in page.locator("textarea").input_value()
                    capture("02-sample-input")
                    click("extract");metrics([8,4,4,0]);capture("03-extracted")
                    first=page.locator(".task").nth(0)
                    second=page.locator(".task").nth(1)
                    expect(first.locator('[data-action="confirm"]')).to_be_disabled()
                    expect(first.locator('[data-action="reject"]')).to_be_disabled()
                    click("toggle",0);expect(first.locator(".evidence")).to_contain_text("도윤 · 2026-08-12 09:02")
                    expect(first.locator(".evidence")).to_contain_text("Discord Bot, GitHub 연동과 배포는 내가 맡을게.")
                    expect(first.locator(".evidence article")).to_have_count(4)
                    expect(first.locator(".evidence")).to_contain_text("Goal은 15:30까지")
                    expect(first.locator(".evidence")).to_contain_text("정답셋과 보안 공격 테스트")
                    capture("04-evidence")
                    click("confirm",0);metrics([8,4,3,1]);capture("05-confirmed")
                    click("toggle",1);click("reject",1);metrics([8,4,2,1]);expect(second.locator(".badge")).to_have_text("담당 거절");capture("06-rejected")
                    first.locator('input[type="date"]').fill("2026-08-19")
                    first.locator("select").select_option("진행 중")
                    capture("07-deadline-progress")
                    page.reload(wait_until="networkidle");metrics([8,4,2,1])
                    expect(first.locator('input[type="date"]')).to_have_value("2026-08-19");expect(first.locator("select")).to_have_value("진행 중")
                    expect(second.locator(".badge")).to_have_text("담당 거절");capture("08-reload")
                    click("reconsider",1);expect(second.locator(".badge")).to_have_text("확인 대기");metrics([8,4,3,1])
                    click("toggle",1);expect(second.locator(".evidence")).to_be_hidden()
                    first.locator("select").select_option("완료")
                    open_input();page.locator("textarea").fill(NEW);capture("09-new-conversation")
                    before=page.evaluate("localStorage.getItem('goal-referee-showcase-v1')")
                    before_html=page.locator("[data-results]").inner_html()
                    click("extract");expect(page.locator("dialog")).to_be_visible();capture("09a-three-choices")
                    click("extract-cancel");expect(page.locator("dialog")).to_be_hidden()
                    assert page.evaluate("localStorage.getItem('goal-referee-showcase-v1')")==before
                    assert page.locator("[data-results]").inner_html()==before_html
                    expect(page.locator("textarea")).to_have_value(NEW)
                    click("extract");page.keyboard.press("Escape");expect(page.locator("dialog")).to_be_hidden()
                    assert page.evaluate("localStorage.getItem('goal-referee-showcase-v1')")==before
                    assert page.locator("[data-results]").inner_html()==before_html
                    capture("09b-cancel-unchanged")
                    reextract(False);metrics([5,2,2,0])
                    expect(page.locator(".task h3")).to_have_text(["발표 자료","일정표"])
                    expect(page.locator(".task strong")).to_have_text(["지민","현우"])
                    expect(page.locator(".task").nth(0)).to_contain_text("2026-08-20")
                    capture("10-new-extraction")
                    click("toggle",0);click("confirm",0)
                    expect(first.locator('input[type="date"]')).to_have_value("2026-08-20")
                    page.reload(wait_until="networkidle");metrics([5,2,1,1])
                    expect(page.locator(".task h3")).to_have_text(["발표 자료","일정표"])
                    open_input();expect(page.locator("textarea")).to_have_value(NEW);reextract(True);metrics([5,2,1,1]);capture("11-new-reload")
                    page.locator("textarea").fill(NEW+"\n2026-08-18 09:00 지민: 발표 자료를 맡지 않을게.");reextract(False);metrics([6,2,2,0]);capture("12-changed-source-recheck")
                    click("toggle",0);click("confirm",0);metrics([6,2,1,1])
                    page.locator("textarea").fill("");click("extract");expect(page.locator("[data-feedback]")).to_contain_text("대화를 붙여넣은 뒤")
                    metrics([6,2,1,1])
                    page.locator("textarea").fill("잘못된 형식");click("extract");expect(page.locator("[data-feedback]")).to_contain_text("읽지 못한 줄 1개")
                    metrics([6,2,1,1]);capture("13-error")
                    page.locator("textarea").fill(NO_TASKS);reextract(False);metrics([2,0,0,0])
                    expect(page.locator(".panel").nth(1)).to_contain_text("맡겠다는 발언을 찾지 못했습니다")
                    capture("14-empty")
                    page.locator("textarea").fill(DISCORD_INLINE);click("extract");metrics([5,2,2,0])
                    expect(page.locator(".task h3")).to_have_text(["로그인 버그 수정","DB 백업"])
                    expect(page.locator(".task strong")).to_have_text(["현우","태호"])
                    expect(page.locator("[data-feedback]")).to_contain_text("읽지 못한 줄 1개")
                    capture("15-discord-inline")
                    click("toggle",1)
                    expect(second.locator(".evidence article")).to_have_count(5)
                    expect(second.locator(".evidence")).to_contain_text("그럼 DB 백업은 누가 해?")
                    expect(second.locator(".evidence")).to_contain_text("확인했어.")
                    capture("16-question-context")
                    click("confirm",1);second.locator("input").fill("2026-08-20");second.locator("select").select_option("진행 중")
                    page.locator("textarea").fill(DISCORD_SEPARATE)
                    reextract(True);metrics([5,2,1,1])
                    expect(first.locator("h3")).to_have_text("Node.js 문서 정리")
                    expect(second.locator("h3")).to_have_text("DB 백업")
                    expect(second).to_contain_text("이전 대화")
                    expect(second.locator("input")).to_have_value("2026-08-20")
                    expect(second.locator("select")).to_have_value("진행 중")
                    capture("17-discord-separated-keep")
                    page.reload(wait_until="networkidle");metrics([5,2,1,1])
                    expect(second.locator("select")).to_have_value("진행 중")
                    click("toggle",1);expect(second.locator(".evidence article")).to_have_count(5)
                    capture("18-retained-reload")
                    reextract(False);metrics([5,1,1,0]);expect(first.locator("h3")).to_have_text("Node.js 문서 정리")
                    click("toggle",0);expect(first.locator(".evidence article")).to_have_count(5)
                    capture("19-reset-confirmed")
                    page.locator("textarea").fill("현우 — 오늘 오전 9:02\nNode.js 연동은\n제가 할게요. 금요일까지 해 볼게요.")
                    click("extract");metrics([1,1,1,0]);expect(first.locator("h3")).to_have_text("Node.js 연동")
                    capture("20-multiline")
                    page.locator("textarea").fill("2026-08-15 11:00 지민: 발표 자료는 제가 만들어 둘게요.\n2026-08-15 11:01 현우: DB 백업은 제가 해 둘게요.")
                    click("extract");metrics([2,2,2,0])
                    expect(page.locator(".task h3")).to_have_text(["발표 자료","DB 백업"])
                    capture("20a-auxiliary-verbs")
                    click("reset");metrics([8,4,4,0]);capture("21-reset")
                    page.reload(wait_until="networkidle");metrics([8,4,4,0])
                    assert not errors, errors
                    assert not external, external
                    results.append({"surface":surface,"width":width,"height":height,"status":"PASS","stages":stages,"console_errors":errors,"external_requests":external})
                    print(f"{name}: PASS ({len(stages)} screenshots)",flush=True)
                except Exception as exc:
                    page.screenshot(path=OUT/f"{name}-failure.png",full_page=True)
                    results.append({"surface":surface,"width":width,"height":height,"status":"FAIL","stages":stages,"console_errors":errors,"external_requests":external,"error":str(exc)})
                    raise
                finally:
                    context.tracing.stop(path=OUT/f"{name}-trace.zip")
                    context.close()
                    (OUT/"results.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
        browser.close()
finally:
    server.shutdown()
