"""Shared setup for the site's tests.

Serves the site folder over local HTTP, opens it in a real browser at each
device size, and records console errors, page errors and failed requests so
every test can assert the page stayed clean.
"""
import functools
import http.server
import os
import pathlib
import re
import shutil
import socketserver
import threading

import pytest
from playwright.sync_api import sync_playwright

SITE = pathlib.Path(os.environ.get("SITE_DIR", pathlib.Path(__file__).resolve().parent.parent))
SHOTS = pathlib.Path(os.environ.get("SHOTS_DIR", "/tmp/trailsunseen-shots"))

# Device sizes every test runs on. Small phones catch most layout breaks.
DEVICES = {
    "phone-small": dict(viewport={"width": 360, "height": 640}, is_mobile=True, has_touch=True, device_scale_factor=2),
    "iphone": dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=3),
    "phone-large": dict(viewport={"width": 430, "height": 932}, is_mobile=True, has_touch=True, device_scale_factor=3),
    "tablet": dict(viewport={"width": 768, "height": 1024}, is_mobile=True, has_touch=True, device_scale_factor=2),
    "laptop": dict(viewport={"width": 1366, "height": 768}),
    "desktop": dict(viewport={"width": 1920, "height": 1080}),
}
MOBILE = {"phone-small", "iphone", "phone-large"}


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope="session")
def base_url():
    handler = functools.partial(_Quiet, directory=str(SITE))
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}/"
    srv.shutdown()


@pytest.fixture(scope="session")
def browser():
    engine = os.environ.get("BROWSER", "chromium")
    with sync_playwright() as p:
        if engine == "webkit":
            b = p.webkit.launch()
        else:
            chrome = shutil.which("google-chrome") or "/usr/bin/google-chrome"
            b = p.chromium.launch(executable_path=chrome, args=["--no-sandbox"]) if os.path.exists(chrome) else p.chromium.launch()
        yield b
        b.close()


def pytest_generate_tests(metafunc):
    if "device" in metafunc.fixturenames:
        only = getattr(metafunc.function, "devices", None)
        names = [d for d in DEVICES if only is None or d in only]
        metafunc.parametrize("device", names)


def mobile_only(fn):
    fn.devices = MOBILE
    return fn


def desktop_only(fn):
    fn.devices = {"laptop", "desktop"}
    return fn


@pytest.fixture
def page(browser, base_url, device, request):
    ctx = browser.new_context(**DEVICES[device], locale="en-IN", timezone_id="Asia/Kolkata")
    pg = ctx.new_page()
    pg.errors = []
    pg.on("pageerror", lambda e: pg.errors.append(f"page error: {e}"))
    # The test build of WebKit has no 3x icons for its own video player, and says so on any page with a video.
    pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and "Button failed to load, iconName" not in m.text and pg.errors.append(f"console error: {m.text}"))
    pg.on("requestfailed", lambda r: r.url.startswith(base_url) and pg.errors.append(f"request failed: {r.url}"))

    def failed(resp):
        if resp.url.startswith(base_url) and resp.status >= 400:
            pg.errors.append(f"HTTP {resp.status}: {resp.url}")
    pg.on("response", failed)
    # Never really leave the site: WhatsApp / Google Script calls are recorded, not sent.
    pg.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
    pg.add_init_script("window.__opened=[];window.open=(u)=>{window.__opened.push(String(u));return {opener:1}};")
    pg.goto(base_url)
    pg.wait_for_load_state("networkidle")
    pg.wait_for_timeout(400)
    pg.device = device
    pg.mobile = device in MOBILE
    yield pg
    SHOTS.mkdir(parents=True, exist_ok=True)
    if getattr(request.node, "rep_call", None) and request.node.rep_call.failed:
        pg.screenshot(path=str(SHOTS / f"FAIL-{request.node.name}.png"))
    ctx.close()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    out = yield
    rep = out.get_result()
    setattr(item, "rep_" + rep.when, rep)
