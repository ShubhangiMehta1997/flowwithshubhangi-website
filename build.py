"""Tiny static-site builder for flowwithshubhangi.com (no dependencies).

Edit content in src/pages/*.html and the shared header/footer in src/layout.html,
then run:  python build.py
The finished pages are written to the repository root, which GitHub Pages serves.

Each page file starts with metadata comments:
    <!-- title: Page title -->
    <!-- description: Meta description -->
    <!-- nav: about -->            (which nav link to highlight; optional)

Images: write {{img:NAME|alt text|optional-class}} and it becomes a responsive <img>
using assets/img/NAME-sm.webp and assets/img/NAME-lg.webp.

Two designs share the same content:
    Design A  src/layout.html + styles.css              (original)
    Design B  src/design-b/layout.html + styles-b.css   ("morning sun")
A page in src/design-b/pages/ replaces the shared page of the same name for design B.
Design B uses its own brighter versions of the photos, in assets/b/ (same file names).
LIVE_DESIGN below picks which one is the real website. The other is built into preview/,
hidden from search engines. To switch: change the letter, run this script, commit and push.
"""
import hashlib
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
SITE = "https://flowwithshubhangi.com"
LIVE_DESIGN = "a"   # "a" or "b"
NAV_KEYS = ["about", "classes", "online", "fees", "schedule", "journal", "faq", "breathe", "contact"]

# WhatsApp: country code + number, digits only (e.g. "919876543210"). Leave "" to hide the buttons.
WHATSAPP = "919930133366"
PHONE_DISPLAY = "+91 99301 33366"
# Optional links: leave "" to hide.
INSTAGRAM = "https://www.instagram.com/flowwithshubhangi/"
GOOGLE_REVIEW_URL = ""  # the "Ask for reviews" link from Google Business Profile
CF_ANALYTICS_TOKEN = "" # Cloudflare Web Analytics token (cookie-free visitor stats)
WA_TEXT = "Hi%20Shubhangi%2C%20I%20found%20your%20website%20and%20would%20like%20to%20know%20more%20about%20your%20yoga%20sessions."
WA_ICON = ('<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91A9.86 9.86 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23a8.2 8.2 0 0 1 8.23 8.24c0 4.54-3.7 8.23-8.23 8.23Zm4.51-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.22-.16-.47-.28Z"/></svg>')


REVIEWS_HTML = f'''<section class="section section--linen">
  <div class="container statement reveal">
    <p class="eyebrow">Kind words</p>
    <h2>Read what students say, <em>or add your own.</em></h2>
    <p>Every review helps someone else find their way to the mat.</p>
    <div class="btn-row" style="justify-content:center"><a class="btn" href="{GOOGLE_REVIEW_URL}" target="_blank" rel="noopener">Reviews on Google</a></div>
  </div>
</section>'''


def business_jsonld():
    offer = lambda name, desc: {"@type": "Offer", "itemOffered": {"@type": "Service", "name": name, "description": desc}}
    data = {
        "@context": "https://schema.org",
        "@type": "SportsActivityLocation",
        "additionalType": "https://schema.org/HealthAndBeautyBusiness",
        "name": "flowwithshubhangi",
        "alternateName": "Yoga with Shubhangi",
        "url": SITE + "/",
        "image": SITE + "/assets/og-image.jpg",
        "logo": SITE + "/assets/icon-512.png",
        "telephone": "+" + WHATSAPP,
        "email": "hello@flowwithshubhangi.com",
        "address": {"@type": "PostalAddress", "addressLocality": "Mumbai", "addressRegion": "Maharashtra", "addressCountry": "IN"},
        "areaServed": [{"@type": "City", "name": "Mumbai"}, {"@type": "Country", "name": "India"}],
        "founder": {"@type": "Person", "name": "Shubhangi", "jobTitle": "Yoga teacher"},
        "knowsAbout": ["Ashtanga yoga", "Prenatal yoga", "Postpartum yoga", "Pain management", "Kids yoga", "Senior yoga",
                       "Weight management", "Meditation", "Pranayama", "Alignment"],
        "makesOffer": [offer("Small group yoga classes", "Small group classes in Mumbai"),
                       offer("Live online yoga classes", "One-to-one live online classes, worldwide"),
                       offer("Private home yoga sessions", "One-to-one sessions at your home in Mumbai"),
                       offer("Prenatal and postpartum yoga", "Yoga before and after birth"),
                       offer("Workplace yoga", "Yoga sessions for teams")],
        "sameAs": [x for x in [INSTAGRAM] if x],
    }
    return '\n  <script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>"


def versioned(html):
    """Append ?v=<content hash> to local CSS/JS links so browsers always fetch the latest version."""
    def add(m):
        path = m.group(2)
        f = ROOT / path
        if not f.is_file():
            return m.group(0)
        v = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
        return f'{m.group(1)}{path}?v={v}"'
    return re.sub(r'((?:href|src)=")((?:portal/)?[\w-]+\.(?:css|js))"', add, html)


def img(match):
    name, alt, *rest = [p.strip() for p in match.group(1).split("|")]
    cls = f' class="{rest[0]}"' if rest and rest[0] else ""
    return (f'<img{cls} src="assets/img/{name}-lg.webp" '
            f'srcset="assets/img/{name}-sm.webp 720w, assets/img/{name}-lg.webp 1200w" '
            f'sizes="(max-width: 800px) 100vw, 50vw" alt="{alt}" loading="lazy" decoding="async">')


def for_preview(html, design):
    """The design that isn't live sits one folder down: point shared files back up, add a comparison bar."""
    html = re.sub(r'((?:href|src)=")((?:assets|portal)/|(?:styles|script|manifest)[\w.-]*\.(?:css|js|webmanifest))', r"\1../\2", html)
    html = re.sub(r'(srcset="[^"]*")', lambda m: m.group(1).replace("assets/", "../assets/"), html)
    bar = (f'<div style="background:#111;color:#fff;font:15px/1.4 system-ui,sans-serif;text-align:center;padding:9px 14px">'
           f'Preview of design {design.upper()} &nbsp;&middot;&nbsp; <a href="/" style="color:#fff">See the current website</a></div>')
    return re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + "\n  " + bar, html, count=1)


DESIGNS = {"a": SRC, "b": SRC / "design-b"}
sitemap = []

for design, folder in DESIGNS.items():
    preview = design != LIVE_DESIGN
    out = ROOT / "preview" if preview else ROOT
    out.mkdir(exist_ok=True)
    layout = (folder / "layout.html").read_text(encoding="utf-8")
    pages = {p.stem: p for p in (SRC / "pages").glob("*.html")}
    pages.update({p.stem: p for p in (folder / "pages").glob("*.html")})
    if preview:
        pages.pop("404", None)

    for page in (pages[k] for k in sorted(pages)):
        raw = page.read_text(encoding="utf-8")
        meta = dict(re.findall(r"<!--\s*(\w+):\s*(.*?)\s*-->", raw[:1500]))
        body = re.sub(r"\A(\s*<!--.*?-->\s*)+", "", raw, flags=re.S)
        name = page.stem
        url_path = "/" if name == "index" else f"/{name}"

        html = layout
        for key in NAV_KEYS:
            html = html.replace(f"{{{{active_{key}}}}}", ' aria-current="page"' if meta.get("nav") == key else "")
        html = (html.replace("{{title}}", meta.get("title", "flowwithshubhangi"))
                    .replace("{{description}}", meta.get("description", ""))
                    .replace("{{canonical}}", SITE + url_path)
                    .replace("{{base}}", '\n  <base href="/">' if name == "404" else "")
                    .replace("{{body_class}}", " ".join(x for x in [meta.get("bodyclass", ""), f"p-{name}"] if x))
                    .replace("{{robots}}", '\n  <meta name="robots" content="noindex, nofollow">' if preview or meta.get("noindex") else "")
                    .replace("{{scripts}}", "".join(f'\n  <script src="{x.strip()}" defer></script>' for x in meta.get("scripts", "").split(",") if x.strip()))
                    .replace("{{head}}", meta.get("head", "") + (business_jsonld() if name == "index" else ""))
                    .replace("{{content}}", body.strip()))
        wa_url = f"https://wa.me/{WHATSAPP}?text={WA_TEXT}"
        html = (html.replace("{{wa_float}}", f'<a class="wa-float" href="{wa_url}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">{WA_ICON}<span>WhatsApp</span></a>' if WHATSAPP else "")
                    .replace("{{wa_footer}}", f'<a href="{wa_url}" target="_blank" rel="noopener">WhatsApp</a>' if WHATSAPP else "")
                    .replace("{{wa_contact}}", f'<div><p class="footer__label">Call / WhatsApp</p><a href="tel:+{WHATSAPP}">{PHONE_DISPLAY}</a><br><a class="link-arrow" style="font:400 15px/1.4 var(--sans);margin-top:10px" href="{wa_url}" target="_blank" rel="noopener">Message me on WhatsApp</a></div>' if WHATSAPP else ""))
        html = (html.replace("{{insta_footer}}", f'<a href="{INSTAGRAM}" target="_blank" rel="noopener">Instagram</a>' if INSTAGRAM else "")
                    .replace("{{analytics}}", f"\n  <script defer src=\"https://static.cloudflareinsights.com/beacon.min.js\" data-cf-beacon='{{\"token\": \"{CF_ANALYTICS_TOKEN}\"}}'></script>" if CF_ANALYTICS_TOKEN else "")
                    .replace("{{reviews}}", REVIEWS_HTML if GOOGLE_REVIEW_URL else ""))
        html = re.sub(r"\{\{img:(.*?)\}\}", img, html)
        if design == "b":
            html = html.replace("assets/img/", "assets/b/")
        html = versioned(html)
        if preview:
            html = for_preview(html, design)
        (out / f"{name}.html").write_text(html, encoding="utf-8", newline="\n")
        if not preview and name != "404" and not meta.get("noindex"):
            sitemap.append(SITE + url_path)
        print("built", (out / f"{name}.html").relative_to(ROOT).as_posix())

today = date.today().isoformat()
urls = "\n".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>" for u in sitemap)
(ROOT / "sitemap.xml").write_text(
    f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n',
    encoding="utf-8", newline="\n")
print("built sitemap.xml")
