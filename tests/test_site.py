"""Parikrama website — UI regression tests.

Every test runs on 6 screen sizes (3 phones, a tablet, a laptop, a large
desktop) unless marked phone-only or computer-only. Run before every deploy:

    tests/run.sh            # all tests
    tests/run.sh -k picker  # just the tests whose name contains "picker"
"""
import datetime as dt
import pathlib
import re
import urllib.parse

from PIL import Image

from conftest import SITE, SHOTS, desktop_only, mobile_only
from helpers import (active_index, assert_clean, fully_visible, no_horizontal_scroll,
                     overflowing_text, scroll_to)

WA_NUMBER = "917975591302"
LOGO = ".top .lg2:visible"   # header logo: whichever version this screen shows
LAUNCH = dt.date(2027, 1, 5)
BANNED = ["goparikrama", "Bengaluru", "Bangalore", "TripinGuru", "Parikrama", "lorem", "undefined", "NaN", "[object"]


def expected_default_date():
    d = dt.date.today() + dt.timedelta(days=14)
    return max(d, LAUNCH).isoformat()


def pick_journey(page, value="kashi"):
    page.select_option("#s-j", value)
    page.wait_for_timeout(150)


# ───────────────────────── 1. Page health ─────────────────────────

def test_01_page_loads_without_errors(page, device):
    """No script errors, console errors or missing files (404s) on load and after scrolling the whole page."""
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(800)
    page.evaluate("window.scrollTo(0, 0)")
    assert_clean(page)


def test_02_no_sideways_scrolling(page, device):
    """The page never scrolls left-right, at the top or anywhere further down."""
    no_horizontal_scroll(page, "at the top")
    for sel in ["#journeys", "#care", "#how", "#faq", "footer"]:
        scroll_to(page, sel)
        no_horizontal_scroll(page, f"at {sel}")


def test_03_all_images_load(page, device):
    """Every image on the page (after scrolling to it) actually loaded."""
    page.evaluate("document.querySelectorAll('img').forEach(i => i.loading='eager')")
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(1500)
    broken = page.evaluate("[...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src'))")
    assert not broken, f"images that did not load on {device}: {broken}"


def test_04_no_text_spills_out_of_buttons_or_labels(page, device):
    """Button, label, chip and heading text stays inside its box."""
    bad = overflowing_text(page)
    assert not bad, f"text spilling out of its box on {device}: {bad}"


# ───────────────────────── 2. Opening screen ─────────────────────────

def test_10_hero_title_subtitle_logo_and_search_visible(page, device):
    """Title, subtitle, logo and the whole search card are visible on the first screen, with nothing overlapping."""
    assert page.inner_text(".hero h1").strip() == "Discover the glory of Bharat."
    for sel, what in [(".hero h1", "title"), (".hero p.sub", "subtitle"), (LOGO, "logo"), ("#search", "search card")]:
        fully_visible(page, sel, what)
    # Text width = where the words actually are; text height = the element's line boxes
    # (font glyph boxes can be taller than the lines and would give false overlaps).
    boxes = page.evaluate("""() => ['.hero h1','.hero p.sub','LOGO','#search'].map(s => {const e=s==='LOGO'?[...document.querySelectorAll('.top .lg2')].find(x=>x.offsetParent&&x.getBoundingClientRect().width):document.querySelector(s);let r=e.getBoundingClientRect();if(/^(H1|P)$/.test(e.tagName)){const g=document.createRange();g.selectNodeContents(e);const rs=[...g.getClientRects()];const b=e.getBoundingClientRect();r={left:Math.min(...rs.map(x=>x.left)),top:b.top,right:Math.max(...rs.map(x=>x.right)),bottom:b.bottom}}return [s,r.left,r.top,r.right,r.bottom]})""")
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            overlap = not (a[3] <= b[1] + 1 or b[3] <= a[1] + 1 or a[4] <= b[2] + 1 or b[4] <= a[2] + 1)
            assert not overlap, f"{a[0]} overlaps {b[0]} on {device}"


@mobile_only
def test_11_phone_logo_is_on_the_right(page, device):
    lg = page.locator(LOGO).first.bounding_box()
    assert lg["x"] > page.viewport_size["width"] / 2, "logo should sit on the right on phones"


def test_12_travel_date_defaults_correctly(page, device):
    """Travel date is pre-filled: 5 Jan 2027 until launch, then today + 14 days. Past dates can't be picked."""
    assert page.input_value("#s-m") == expected_default_date()
    assert page.get_attribute("#s-m", "min") >= dt.date.today().isoformat()


def test_13_journey_list_has_all_nine_journeys(page, device):
    opts = page.evaluate("[...document.querySelectorAll('#s-j option')].map(o => [o.value, o.textContent])")
    assert opts[0][0] == "" and "Select" in opts[0][1]
    assert len(opts) == 10, f"expected 9 journeys + placeholder, got {len(opts) - 1}"
    for v, t in opts[1:]:
        assert "(" in t and ")" in t, f"journey '{t}' should list its cities in brackets"


# ───────────────────────── 3. Travellers picker ─────────────────────────

def test_20_travellers_picker_fully_visible(page, device):
    """The adults/children picker opens completely on screen — not cut off, not hidden behind anything."""
    page.click("#search .tvb")
    fully_visible(page, "#search .tvp", "travellers picker")
    fully_visible(page, "#search .tvp .done2", "picker Done button")
    page.screenshot(path=str(SHOTS / f"picker-{device}.png"))


def test_21_travellers_picker_rules(page, device):
    """At least 1 adult, children from 0, 12 travellers max, label updates, Done closes."""
    page.click("#search .tvb")
    plus_a, minus_a = "#search .tvp button[data-k=a][data-d='1']", "#search .tvp button[data-k=a][data-d='-1']"
    plus_c = "#search .tvp button[data-k=c][data-d='1']"
    page.click(minus_a)
    page.click(minus_a) if page.is_enabled(minus_a) else None
    assert page.input_value("#s-p").startswith("1,"), "adults must not go below 1"
    assert page.is_disabled(minus_a)
    page.click(plus_c)
    assert page.inner_text("#search .tvb").strip() == "1 adult, 1 child"
    for _ in range(15):
        if page.is_enabled(plus_a):
            page.click(plus_a)
    a, c = map(int, page.input_value("#s-p").split(","))
    assert a + c == 12, f"max should be 12 travellers, got {a + c}"
    assert page.is_disabled(plus_a) and page.is_disabled(plus_c)
    page.click("#search .tvp .done2")
    assert page.locator("#search .tvp").is_hidden()


def test_22_picker_closes_on_outside_tap(page, device):
    page.click("#search .tvb")
    page.mouse.click(5, 5)
    assert page.locator("#search .tvp").is_hidden()


# ───────────────────────── 4. Plan trip ─────────────────────────

def test_30_plan_trip_needs_a_journey(page, device):
    """Tapping Plan trip without a journey shows a clear error and does nothing else."""
    btn = "#s-wa" if page.mobile else "#search button[type=submit]"
    page.click(btn)
    page.wait_for_timeout(300)
    assert page.is_visible("#s-err") and "journey" in page.inner_text("#s-err")
    assert page.evaluate("window.__opened.length") == 0
    assert page.locator("#ov-e.on").count() == 0


@mobile_only
def test_31_phone_plan_trip_opens_whatsapp_with_details(page, device):
    """On phones, Plan trip opens WhatsApp to our number with journey, date and travellers already written."""
    pick_journey(page)
    href = page.get_attribute("#s-wa", "href")
    assert href.startswith(f"https://wa.me/{WA_NUMBER}?text="), href
    msg = urllib.parse.unquote(href.split("text=", 1)[1])
    assert msg.startswith("Hi TrailsUnseen")
    assert "Divine Trilogy" in msg and "Jan" in msg and "2 adults" in msg, msg
    assert page.get_attribute("#s-wa", "target") == "_blank"


@desktop_only
def test_32_computer_enquiry_flow(page, device):
    """Computer: Plan trip → form shows the trip, asks only name + mobile, validates, then opens WhatsApp in a new tab."""
    pick_journey(page)
    page.click("#search button[type=submit]")
    fully_visible(page, "#eq", "enquiry form")
    assert "Divine Trilogy" in page.inner_text("#e-sum")
    page.fill("#e-n", "Test Person")
    page.fill("#e-t", "12345")
    page.click("#ef button[type=submit]")
    assert page.is_visible("#er-t"), "a wrong mobile number should show an error"
    page.fill("#e-t", "9876543210")
    page.click("#ef button[type=submit]")
    page.wait_for_timeout(400)
    assert page.is_visible("#eq-done")
    opened = page.evaluate("window.__opened")
    assert opened and opened[0].startswith(f"https://wa.me/{WA_NUMBER}?text="), opened
    msg = urllib.parse.unquote(opened[0].split("text=", 1)[1])
    assert "Test Person" in msg and "9876543210" in msg and "Divine Trilogy" in msg, msg
    assert page.get_attribute("#d-wa", "href").startswith(f"https://wa.me/{WA_NUMBER}")
    page.screenshot(path=str(SHOTS / f"enquiry-done-{device}.png"))


@desktop_only
def test_33_enquiry_form_picker_fully_visible(page, device):
    pick_journey(page)
    page.click("#search button[type=submit]")
    page.click("#ef details.chg summary")
    page.click("#ef .tvb")
    fully_visible(page, "#ef .tvp", "travellers picker in the form")


# ───────────────────────── 5. Journeys ─────────────────────────

def test_40_journey_cards_and_filters(page, device):
    scroll_to(page, "#journeys")
    assert page.locator("#jgrid .jc").count() == 9
    chips = page.locator("#chips .chip")
    assert chips.count() >= 3
    chips.nth(1).click()
    n = page.locator("#jgrid .jc:visible").count()
    assert 0 < n < 9, f"region filter should narrow the list, showed {n}"
    chips.nth(0).click()
    assert page.locator("#jgrid .jc:visible").count() == 9
    bad = overflowing_text(page, "#jgrid")
    assert not bad, bad


def test_41_journey_details_open_fully_on_screen(page, device):
    scroll_to(page, "#journeys")
    page.locator("#jgrid .jc").first.click()
    fully_visible(page, "#sheet .x", "close button")
    fully_visible(page, "#sheet .sh-cta .btn:visible", "Plan trip button in journey details")
    no_horizontal_scroll(page, "with journey details open")
    page.screenshot(path=str(SHOTS / f"journey-{device}.png"))


def test_42_day_plan_opens_one_day_at_a_time(page, device):
    """Day 1 open by default; opening another day closes the previous one; tapping the open day closes it."""
    scroll_to(page, "#journeys")
    page.locator("#jgrid .jc").first.click()
    days = page.locator("#sheet .day")
    assert days.count() >= 3
    assert active_index(page, "#sheet .day") == 0
    assert page.locator("#sheet .day.on").count() == 1
    page.locator("#sheet .dh").nth(2).click()
    page.wait_for_timeout(300)
    assert page.locator("#sheet .day.on").count() == 1 and active_index(page, "#sheet .day") == 2
    assert page.get_attribute("#sheet .day >> nth=2 >> .dh", "aria-expanded") == "true"
    page.locator("#sheet .dh").nth(2).click()
    assert page.locator("#sheet .day.on").count() == 0


def test_43_inclusions_are_correct(page, device):
    scroll_to(page, "#journeys")
    page.locator("#jgrid .jc").first.click()
    inc = page.inner_text("#sheet .inx > div:first-child")
    exc = page.inner_text("#sheet .inx > div:last-child")
    assert "lunch" in inc.lower() and "puja" in inc.lower()
    assert "Lunches" not in exc and "puja ticket" not in exc.lower()


def test_44_journey_details_close_and_leave_a_clean_address(page, device):
    scroll_to(page, "#journeys")
    page.locator("#jgrid .jc").first.click()
    assert re.search(r"#\w+$", page.url), "an open journey should have its own link"
    page.keyboard.press("Escape")
    assert page.locator("#ov-j.on").count() == 0
    assert "#" not in page.url, f"address should be clean after closing, got {page.url}"
    page.locator("#jgrid .jc").nth(1).click()
    page.click("#sheet .x")
    assert page.locator("#ov-j.on").count() == 0 and "#" not in page.url


def test_45_journey_link_opens_that_journey(page, device, base_url):
    page.goto(base_url + "#puri")
    page.wait_for_timeout(600)
    assert page.locator("#ov-j.on").count() == 1 and "Jagannath" in page.inner_text("#sh-title")


# ───────────────────────── 6. Why Parikrama story ─────────────────────────

def test_50_story_comes_after_journeys(page, device):
    order = page.evaluate("[...document.querySelectorAll('main section[id], body > section[id]')].map(s => s.id)")
    assert order.index("journeys") < order.index("care") < order.index("how"), order


def test_51_story_plays_by_itself_and_tap_goes_next(page, device):
    scroll_to(page, "#care")
    first = active_index(page, "#care .caps li")
    page.wait_for_timeout(8000)
    second = active_index(page, "#care .caps li")
    assert second != first, "the story should move to the next photo by itself"
    box = page.locator("#care .stage").bounding_box()
    page.mouse.click(box["x"] + box["width"] * .7, box["y"] + box["height"] * .5)
    page.wait_for_timeout(300)
    assert active_index(page, "#care .caps li") == (second + 1) % 6, "tapping a photo should go to the next one"
    fully_visible(page, "#care .caps li.on h3", "story caption")


def test_52_story_does_not_trap_scrolling(page, device):
    """The story is one screen tall, so people can scroll past it to How it works."""
    h = page.evaluate("[document.querySelector('#care').offsetHeight, innerHeight]")
    assert h[0] <= h[1] * 1.05, f"story is {h[0]}px tall on a {h[1]}px screen"


# ───────────────────────── 7. Header, menu, other sections ─────────────────────────

@mobile_only
def test_60_phone_header_hides_on_scroll(page, device):
    scroll_to(page, "#journeys")
    page.wait_for_timeout(500)
    assert page.evaluate("document.querySelector('.top').getBoundingClientRect().bottom") <= 1


@desktop_only
def test_61_computer_menu_scrolls_without_changing_address(page, device):
    for sel in ["#journeys", "#care", "#how", "#faq"]:
        page.click(f".top nav a[href='{sel}']")
        page.wait_for_timeout(900)
        top, at_end = page.evaluate(f"[document.querySelector('{sel}').getBoundingClientRect().top, innerHeight + scrollY >= document.documentElement.scrollHeight - 2]")
        assert abs(top) < 120 or (at_end and top < page.viewport_size['height'] / 2), f"menu link {sel} did not scroll to its section"
        assert "#" not in page.url
    fully_visible(page, ".top", "header")


def test_62_how_it_works_four_steps_in_one_row(page, device):
    scroll_to(page, "#how")
    tops = page.evaluate("[...document.querySelectorAll('#how .step')].map(s => Math.round(s.getBoundingClientRect().top))")
    assert len(tops) == 4 and max(tops) - min(tops) <= 2, f"steps not on one row: {tops}"
    sw = page.evaluate("(() => {const s=document.querySelector('#how .steps');return [s.scrollWidth, s.clientWidth]})()")
    assert sw[0] <= sw[1] + 1, "How it works must not scroll sideways"


def test_63_faq_opens(page, device):
    scroll_to(page, "#faq")
    first = page.locator("#faqs details").first
    first.locator("summary").click()
    assert first.evaluate("d => d.open")
    text = page.inner_text("#faqs")
    assert "flight" not in text.lower(), "flights FAQ was removed on purpose"


def test_64_privacy_and_terms_open_and_close(page, device):
    for link in ["#privacy", "#terms"]:
        scroll_to(page, "footer")
        page.click(f"footer a[href='{link}']")
        page.wait_for_timeout(300)
        assert page.locator("#ov-p.on").count() == 1
        fully_visible(page, "#ov-p.on [data-close]", "close button")
        page.click("#ov-p.on [data-close]")
        assert page.locator("#ov-p.on").count() == 0


# ───────────────────────── 8. Content, brand and sharing ─────────────────────────

def test_70_brand_and_wording(page, device):
    """The brand is TrailsUnseen everywhere; no Parikrama/goParikrama left over."""
    text = page.evaluate("""() => { let t = document.body.innerText;
      return t; }""") + page.title()
    found = [w for w in BANNED if (w in text if w in ("NaN", "undefined") else w.lower() in text.lower())]
    assert not found, f"unwanted words on the page: {found}"
    assert page.title().startswith("TrailsUnseen")


def test_71_whatsapp_preview_tags():
    html = (SITE / "index.html").read_text()
    def meta(attr, name):
        m = re.search(rf'<meta {attr}="{re.escape(name)}" content="([^"]*)"', html)
        return m and m.group(1)
    assert meta("property", "og:title", ).startswith("TrailsUnseen")
    assert len(meta("property", "og:description") or "") > 40
    img = meta("property", "og:image")
    assert img and img.startswith("https://")
    local = SITE / urllib.parse.urlparse(img).path.lstrip("/")
    assert local.exists(), f"preview image {local} missing"
    with Image.open(local) as im:
        assert im.size == (1200, 630), im.size
    assert local.stat().st_size < 300_000, "keep the preview image under 300 KB so WhatsApp shows it"


@mobile_only
def test_72_tap_targets_big_enough(page, device):
    """Buttons people tap on phones are at least 40px tall."""
    small = page.evaluate("""[...document.querySelectorAll('#search button, #search a.btn, #search select, .chip, .jc, .tvb')]
      .filter(e => e.offsetParent).map(e => [e.className || e.tagName, Math.round(e.getBoundingClientRect().height)]).filter(([n,h]) => h < 40)""")
    assert not small, f"tap targets smaller than 40px: {small}"


def test_99_full_page_screenshot(page, device):
    """Saves a full-page picture per screen size for a quick human look (never fails)."""
    page.evaluate("document.querySelectorAll('img').forEach(i => i.loading='eager')")
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(1200)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS / f"full-{device}.png"), full_page=True)


def test_12_hero_title_wraps_sensibly(page, device):
    """The big title must not be squeezed into one word per line (max 3 lines on phones, 2 on wider screens)."""
    lines = page.evaluate("""() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.hero h1'));
      return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; }""")
    limit = 3 if page.viewport_size["width"] <= 760 else 2
    assert lines <= limit, f"title runs to {lines} lines on {page.device} (max {limit})"
