# Khang Tran, personal website

Live site: https://tmkhang1999.github.io/

This is the portfolio of Khang Tran, a Machine Learning Engineer. It shows research, projects, work experience and a photo gallery. The site is plain HTML, CSS and a little JavaScript. There is no build step.

## Pages

| File | What it shows |
|---|---|
| `index.html` | Home: career constellation, CV, interactive projects, roaming mascots, education, news and contact |
| `research.html` | Research projects and course reports |
| `projects.html` | Industry and personal projects, with animated demos (`js/demo-planz.js`, `js/demo-flows.js`) |
| `about.html` | Experience (work, education, awards, skills) |
| `gallery.html` | Photo gallery with region filters and a viewer |
| `404.html` | Page shown for a missing address |
| `blogs.html`, `cari/`, `research/cari/` | Small redirect pages for old links |

## Run it on your computer

You need Python 3 only.

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser. Stop the server with Ctrl+C. Pages use addresses that start with `/`, so open the site through the server and not by double-clicking the files.

## Folder structure

```
css/        bootstrap.min.css (grid and utilities) and styles.css (all site styles)
js/         cosmic-hero.js, selected-work.js and companions.js (home), lightbox.js (photo viewer), visits.js (visit counts), project demos
images/     photos, logos and project icons, grouped by page
favicons/   site icon and web manifest
reports/    PDF reports linked from the research page
```

## How the styles work

`css/styles.css` starts with design tokens (colours, type sizes, spacing) in one `:root` block. The site has one dark theme. Text colours are chosen to keep a contrast ratio of at least 4.5 to 1 against the page background. Shared parts (navigation, footer, section labels, cards, buttons) are defined once in the stylesheet and copied as HTML into each page.

When you change the stylesheet, raise the version in every page, for example `styles.css?v=4.1`. This makes browsers load the new file.

## Change the site

1. Edit the HTML file of the page.
2. Keep the navigation and footer the same on every page. The active link in the navigation gets `class="active"` and `aria-current="page"`.
3. Give every image a short `alt` text and a `width` and `height`.
4. Open the page at 1280, 768 and 375 pixels wide and check there is no sideways scroll.
5. Commit and push to `main`.

## Home illustrations

The nine original SVGs in `images/personal/` have named parts. The paths in `js/companions.js` use the whitespace between sections and the outer margins. One character moves at a time. Hover, tap or focus it to play its own gesture. The motion control and the reduced-motion preference apply to every character.

## Visit counts

`js/visits.js` counts page views, CV opens and PlanAsk video plays with GoatCounter, without cookies, and shows the site total at the end of the footer (turn on "Allow adding visitor counts on your website" in GoatCounter). Set `CODE` in that file to the site code from goatcounter.com; while it is empty, nothing is loaded. A link such as `/?ref=company-name` shows up as its own referrer. Open a live page once with `#toggle-goatcounter` to leave out your own visits.

## Publish

GitHub Pages serves the `main` branch from the repository root. A push to `main` updates the site in about a minute. HTML files have no Jekyll front matter, so GitHub copies them as they are.

## Credits

- Layout started from the Start Bootstrap "1 Col Portfolio" template (MIT licence), through a template by Gsurma.
- Icons on the projects page come from Flaticon: Khao manee cat icons by MrHamster, flu icons by flatart_icons, natural disaster icons by Freepik, Airbnb icons by berkahicon, API icons by AProsymbols, emotion icons by Freepik. Check this list again whenever the images in `images/home-gif/` change.
- Fonts are Outfit and JetBrains Mono from Google Fonts. Icons in the interface are from Font Awesome.
- Photos and research figures are by Khang Tran unless a caption says otherwise.
