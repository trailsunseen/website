"""Checks on the published site, in a real browser at each device size.

The site is built from website/ in the prime-travel repo, which has its own tests for the content.
These check that the built pages work: they load, fit the screen, link to each other, and take an enquiry.
"""
import re
from urllib.parse import unquote

from conftest import SITE, desktop_only, mobile_only  # noqa: F401
from helpers import assert_clean, fully_visible, no_horizontal_scroll

PAGES = sorted(str(p.relative_to(SITE)) for p in SITE.rglob("index.html") if not {"tests", "parikrama-v2"} & set(p.relative_to(SITE).parts))   # parikrama-v2: an older draft, kept as it was
JOURNEYS = {"kashi-prayagraj-ayodhya", "haridwar-rishikesh-devprayag", "braj"}


def test_home_loads_without_errors_and_fits_the_screen(page, device):
    assert "TrailsUnseen" in page.title()
    no_horizontal_scroll(page)
    assert_clean(page)


def test_every_page_loads_and_fits_the_screen(page, device, base_url):
    assert len(PAGES) >= 12
    for path in PAGES:
        page.goto(base_url + path, wait_until="networkidle")
        assert page.locator("h1").count() == 1, path
        no_horizontal_scroll(page, path)
    assert_clean(page)


def test_every_picture_on_the_home_page_loads(page, device):
    broken = page.evaluate("""async () => {
      const bad = [];
      for (const i of document.images) {
        i.loading = 'eager';
        try { await i.decode(); } catch (e) { bad.push(i.src); }
      }
      return bad;
    }""")
    assert not broken


def test_the_three_journeys_are_on_the_home_page(page, device):
    found = set(page.evaluate("[...document.querySelectorAll('#journeys .card a[data-journey]')].map(a => a.dataset.journey)"))
    assert JOURNEYS <= found


def test_the_planner_fills_the_form(page, device):
    page.select_option("#pl-m", "March 2027")
    page.select_option("#pl-n", "5")
    page.click("#quick button")
    assert page.input_value("#en-m") == "March 2027"
    assert page.input_value("#en-n") == "5"


def test_an_enquiry_needs_a_name_and_a_number_then_opens_whatsapp(page, device):
    """One tap saves the lead to the sheet and opens WhatsApp with the details typed in."""
    saved = []
    page.route(re.compile(r"^https://script\.google\.com/"), lambda r: (saved.append(r.request.post_data_json),
               r.fulfill(status=200, content_type="application/json", body='{"ok":true}')))
    page.locator("#plan button").click()
    assert page.inner_text("#er-name") and page.inner_text("#er-tel")
    assert page.evaluate("window.__opened.length") == 0, "WhatsApp must not open before the form is valid"
    page.fill("#en-name", "Test Person")
    page.fill("#en-tel", "98765 43210")
    page.locator("#plan button").click()
    page.locator("#plan-done").wait_for(state="visible")
    opened = [unquote(u) for u in page.evaluate("window.__opened")]
    assert len(opened) == 1 and opened[0].startswith("https://wa.me/919611186606?text=") and "Test Person" in opened[0]
    assert "WhatsApp has opened" in page.inner_text("#done-text")
    link = unquote(page.get_attribute("#done-wa", "href"))
    assert link == opened[0] and page.locator("#done-wa").is_visible()
    page.wait_for_timeout(300)
    assert len(saved) == 1 and saved[0]["name"] == "Test Person" and saved[0]["mobile"] == "9876543210"
    assert "thank you, test" in page.inner_text("#done-title").lower()
    fully_visible(page, "#done-wa", "the WhatsApp button after an enquiry")
    assert_clean(page)


def test_an_enquiry_that_is_not_saved_is_not_thanked(page, device):
    """The save fails (conftest blocks it), so the visitor is asked to press Send in WhatsApp."""
    page.fill("#en-name", "Test Person")
    page.fill("#en-tel", "98765 43210")
    page.locator("#plan button").click()
    page.get_by_text("Your details may not have reached us.").wait_for(state="visible")
    assert "thank you" not in page.inner_text("#plan-done").lower()
    assert page.inner_text("#done-wa").strip().lower() == "send on whatsapp"
    assert unquote(page.get_attribute("#done-wa", "href")).startswith("https://wa.me/919611186606?text=")
    fully_visible(page, "#done-wa", "the WhatsApp button after an enquiry that was not saved")
    assert_clean(page)


def test_if_whatsapp_is_blocked_the_visitor_gets_a_button(page, device):
    page.evaluate("window.open = function () { return null; }")
    page.fill("#en-name", "Test Person")
    page.fill("#en-tel", "98765 43210")
    page.locator("#plan button").click()
    page.locator("#plan-done").wait_for(state="visible")
    assert page.inner_text("#done-wa") .strip().lower() == "send on whatsapp"
    assert unquote(page.get_attribute("#done-wa", "href")).startswith("https://wa.me/919611186606?text=")
    assert_clean(page)


def test_a_question_opens(page, device):
    first = page.locator("#questions details").first
    first.locator("summary").click()
    lines = first.locator("p").all()   # an answer can have more than one paragraph
    assert lines and all(p.is_visible() for p in lines)


def test_links_inside_the_site_go_somewhere():
    missing = []
    for path in PAGES + ["404.html"]:
        html = (SITE / path).read_text(encoding="utf-8")
        for link in re.findall(r'(?:href|src|poster)="([^"]+)"', html):
            target = link.split("#")[0].split("?")[0]
            if not target or re.match(r"[a-z]+:", target):
                continue
            where = SITE / target.lstrip("/") if target.startswith("/") else (SITE / path).parent / target
            if not where.exists():
                missing.append((path, link))
    assert not missing


def test_the_preview_picture_for_shared_links_is_there():
    html = (SITE / "index.html").read_text(encoding="utf-8")
    url = re.search(r'property="og:image" content="https://trailsunseen.com/([^"]+)"', html).group(1)
    assert (SITE / url).stat().st_size < 300000   # WhatsApp skips large pictures
    assert (SITE / "CNAME").read_text().strip() == "trailsunseen.com"
