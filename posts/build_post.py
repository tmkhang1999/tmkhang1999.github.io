"""Turn a report written in Markdown into a page of this site.

Run: python3 posts/build_post.py <report.md> <figures dir with SVGs> <out dir> [--short]
The report keeps its figures as figures/png/<name>.png (for Medium); the page uses the SVGs next to it.
--short builds the Medium cut: same page with PNG figures (Medium takes no SVG), noindex. Its canonical is itself, because Medium's import follows the canonical link; set the full article as
the canonical in the Medium story settings instead.
Needs the `markdown` package (pip install markdown).
"""
import os
import re
import shutil
import sys

try:
    import markdown
except ImportError:
    sys.exit("The markdown package is missing: pip install markdown")

SITE = "https://tmkhang1999.github.io"
SLUG = "text-to-sql-lessons"
FULL_URL = "%s/posts/%s/" % (SITE, SLUG)

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} | Khang Tran</title>
  <meta name="description" content="{desc}">
  <meta name="author" content="Khang Tran">
  <meta name="theme-color" content="#0f172a">
  {robots}<link rel="canonical" href="{canonical}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Khang Tran">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{site}/posts/{slug}/figures/fig2-pipeline.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/png" href="/favicons/wolf.png">
  <link href="/css/bootstrap.min.css?v=1.1" rel="stylesheet">
  <link href="/css/styles.css?v=5.5" rel="stylesheet">
  <link href="/css/post.css?v=1" rel="stylesheet">
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <nav class="navbar fixed-top site-navbar" aria-label="Main">
    <div class="container d-flex justify-content-between align-items-center h-100">
      <a href="/index.html" class="site-nav-brand" aria-label="Khang Tran, home page">kt.</a>
      <div class="site-nav-links">
        <a href="/index.html" class="site-nav-link site-nav-home">Home</a>
        <a href="/research.html" class="site-nav-link">Research</a>
        <a href="/projects.html" class="site-nav-link active">Projects</a>
        <a href="/about.html" class="site-nav-link">Experience</a>
        <a href="/gallery.html" class="site-nav-link">Gallery</a>
      </div>
    </div>
  </nav>
  <main id="main" tabindex="-1">
    <article class="post">
      <p class="post-meta">Khang Tran &middot; December 2026 &middot; {minutes} min read &middot; <a class="link-text" href="/projects.html#planz">PlanZ project</a></p>
{body}
    </article>
  </main>
  <footer class="footer-bottom">
    <p>
      Khang Tran, 2026 &middot;
      <a class="link-text" href="https://github.com/tmkhang1999" target="_blank" rel="noopener">GitHub</a> &middot;
      <a class="link-text" href="https://www.linkedin.com/in/khangtm99/" target="_blank" rel="noopener">LinkedIn</a>
    </p>
  </footer>
</body>
</html>
"""


def table_as_list(m):
    """One bullet per row: the first cell in bold, then the other cells after their column names."""
    heads = [re.sub(r"<[^>]+>", "", h).strip() for h in re.findall(r"<th[^>]*>(.*?)</th>", m.group(0), re.S)]
    items = []
    for row in re.findall(r"<tr>(.*?)</tr>", m.group(0), re.S)[1:]:
        cells = [c.strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        rest = "; ".join("%s: %s" % (h, c) for h, c in zip(heads[1:], cells[1:]))
        items.append("<li><strong>%s</strong>. %s</li>" % (cells[0], rest))
    return "<ul>\n%s\n</ul>" % "\n".join(items)


def build(md_path, fig_dir, out_dir, short):
    text = open(md_path, encoding="utf-8").read()
    text = re.sub(r"^<!--.*?-->\s*", "", text, flags=re.S)  # drafting notes stay out of the page
    title = re.search(r"^# (.+)$", text, re.M).group(1).strip()
    desc = re.search(r"^\*(.+)\*$", text, re.M).group(1).strip()
    words = len(re.sub(r"\]\([^)]*\)", "]", text).split())

    # Figures: PNG paths of the Markdown become the SVGs, with the caption as a figcaption.
    def figure(m):
        # Medium does not take SVG, so the Medium cut keeps the PNGs.
        name = os.path.basename(m.group(2)) if short else os.path.basename(m.group(2)).replace(".png", ".svg")
        # Medium's import needs absolute image URLs.
        src = (FULL_URL if short else "") + "figures/" + name
        return '\n<figure markdown="1">\n<img src="%s" alt="%s" loading="lazy">\n</figure>\n' % (src, m.group(1))
    text = re.sub(r"!\[([^\]]*)\]\(([^)]+\.png)\)", figure, text)
    # Python-Markdown nests blocks in a list item only at 4 spaces; the report uses 3 (GitHub style).
    text = re.sub(r"^   (?=\S)", "    ", text, flags=re.M)
    # Fenced code inside a list item is not seen by fenced_code: make it an indented code block instead.
    text = re.sub(r"^    ```\w*\n(.*?)^    ```\n",
                  lambda m: "".join("    " + ln + "\n" for ln in m.group(1).splitlines()), text, flags=re.M | re.S)
    # A list item right after an indented paragraph needs a blank line, or it is read as that paragraph.
    text = re.sub(r"^(    \S.*)\n(\d+\. )", r"\1\n\n\2", text, flags=re.M)
    html = markdown.markdown(text, extensions=["tables", "fenced_code", "md_in_html"])
    # The italic caption paragraph right after a figure becomes its figcaption.
    html = re.sub(r"</figure>\s*<p><em>(.*?)</em></p>", r"<figcaption>\1</figcaption></figure>", html, flags=re.S)
    html = re.sub(r"<figure>\s*<p>(<img[^>]*>)</p>", r"<figure>\1", html)
    if short:
        html = re.sub(r"<table>.*?</table>", table_as_list, html, flags=re.S)  # Medium has no tables
    html = html.replace("<table>", '<div class="table-wrap"><table>').replace("</table>", "</table></div>")
    html = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', html)

    os.makedirs(os.path.join(out_dir, "figures"), exist_ok=True)
    for f in os.listdir(fig_dir):
        if f.endswith(".svg"):
            shutil.copy(os.path.join(fig_dir, f), os.path.join(out_dir, "figures", f))
    png_dir = os.path.join(fig_dir, "png")
    for f in os.listdir(png_dir) if os.path.isdir(png_dir) else []:
        # fig2 is the social preview image; the Medium cut needs all of them
        if f.endswith(".png") and (short or f == "fig2-pipeline.png"):
            shutil.copy(os.path.join(png_dir, f), os.path.join(out_dir, "figures", f))

    page = PAGE.format(title=title, desc=desc.replace('"', "&quot;"), site=SITE, slug=SLUG,
                       canonical=FULL_URL + ("for-medium.html" if short else ""), robots='<meta name="robots" content="noindex">\n  ' if short else "",
                       minutes=max(1, round(words / 230)), body=html)
    name = "for-medium.html" if short else "index.html"
    page.encode("ascii")  # the site keeps ASCII sources; a non-ASCII letter here is a bug in the report
    with open(os.path.join(out_dir, name), "w", encoding="ascii") as fh:
        fh.write(page)
    print("wrote", os.path.join(out_dir, name), "(%d words)" % words)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 3:
        sys.exit(__doc__)
    build(args[0], args[1], args[2], "--short" in sys.argv)
