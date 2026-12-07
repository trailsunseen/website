"""Reusable checks. The key one is fully_visible(): it fails when any part of an
element is off-screen, clipped by a parent, or covered by something else —
exactly the kind of bug where the travellers picker was cut off."""

FULLY_VISIBLE_JS = """
(el) => {
  const r = el.getBoundingClientRect();
  const out = {w: r.width, h: r.height, problems: []};
  if (r.width < 1 || r.height < 1) { out.problems.push('has no size (hidden?)'); return out; }
  const vw = innerWidth, vh = innerHeight;
  if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5)
    out.problems.push(`outside the screen: box ${Math.round(r.left)},${Math.round(r.top)} → ${Math.round(r.right)},${Math.round(r.bottom)} on a ${vw}×${vh} screen`);
  // Clipped by a parent that hides overflow?
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (/(hidden|clip|auto|scroll)/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
      const q = p.getBoundingClientRect();
      if (r.left < q.left - 0.5 || r.top < q.top - 0.5 || r.right > q.right + 0.5 || r.bottom > q.bottom + 0.5)
        out.problems.push(`cut off by parent <${p.tagName.toLowerCase()} class="${p.className}">`);
    }
  }
  // Covered by another element? Probe a grid of points inside the box.
  const pts = [[.25,.25],[.5,.2],[.75,.25],[.2,.5],[.5,.5],[.8,.5],[.25,.75],[.5,.8],[.75,.75]];
  for (const [fx, fy] of pts) {
    const x = r.left + r.width * fx, y = r.top + r.height * fy;
    if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
    const hit = document.elementFromPoint(x, y);
    if (hit && hit !== el && !el.contains(hit))
      { out.problems.push(`covered at ${Math.round(fx*100)}%,${Math.round(fy*100)}% by <${hit.tagName.toLowerCase()} class="${hit.className}">`); break; }
  }
  return out;
}
"""


def fully_visible(page, selector, what=None):
    loc = page.locator(selector).first
    loc.wait_for(state="visible", timeout=4000)
    res = loc.evaluate(FULLY_VISIBLE_JS)
    assert not res["problems"], f"{what or selector} is not fully visible on {page.device}: " + "; ".join(res["problems"])


def no_horizontal_scroll(page, where=""):
    w = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    assert w[0] <= w[1] + 1, f"page scrolls sideways {where} on {page.device}: content {w[0]}px wide on a {w[1]}px screen"


def overflowing_text(page, scope="body"):
    """Text that spills out of its own box (and is not deliberately cut with …)."""
    return page.evaluate("""(scope) => [...document.querySelector(scope).querySelectorAll('button,a.btn,label,h1,h2,h3,h4,.tvb,.chip,select,summary')]
      .filter(e => e.offsetParent && e.getBoundingClientRect().width > 0)
      .filter(e => { const cs = getComputedStyle(e); return cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2 && cs.overflowX !== 'visible' || (e.scrollWidth > e.clientWidth + 2 && cs.whiteSpace === 'nowrap' && cs.textOverflow !== 'ellipsis'); })
      .map(e => (e.className || e.tagName) + ': ' + e.textContent.trim().slice(0, 40))""", scope)


def scroll_to(page, selector):
    page.locator(selector).first.evaluate("e => e.scrollIntoView({block:'start'})")
    page.wait_for_timeout(500)


def active_index(page, selector):
    return page.evaluate(f"[...document.querySelectorAll('{selector}')].findIndex(x => x.classList.contains('on'))")


def assert_clean(page):
    assert not page.errors, f"errors on {page.device}:\n" + "\n".join(page.errors)
