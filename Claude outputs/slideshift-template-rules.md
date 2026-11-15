# SlideShift template rules (for designing new templates with an AI)

Paste this whole file into the AI, then ask for what you want, for example:
"Design a new slide template called Ribbon: titles on a diagonal ribbon, hollow round markers."

---

## What a template is

A SlideShift template is **only a layer of CSS** added after SlideShift's own stylesheet. The HTML never
changes: the same classes, the same layouts, the same text. A template changes how things look, never
what is on the page. Every template must pass the same automatic checks as the built in ones.

There are two kinds:

- **Slide template**: styles a 1280 x 720 slide (8 layouts, listed below). Printed, exported to PDF and PowerPoint.
- **Lesson template**: styles an interactive lecture shown one screen at a time on phones (390 px wide),
  tablets (768) and laptops (1280), with Previous and Next buttons.

## What to give back

For each template:

1. **id**: lowercase, letters, digits, - or _ (for example `ribbon`)
2. **name**: one or two words (for example `Ribbon`)
3. **description**: one sentence a lecturer reads in the template list
4. **css**: the CSS layer only. No HTML, no JavaScript, no explanation inside the CSS.

## Colours: the most important rule

Use **only these CSS variables** for every colour (text, backgrounds, borders, shadows, gradients):

| Variable | What it is |
|---|---|
| `var(--primary)` | the course's main colour |
| `var(--accent)` | the course's second colour |
| `var(--text)` | the text colour |
| `var(--background)` | the page background |
| `var(--primary-soft)` | main colour, about 8% see through (tinted boxes) |
| `var(--accent-soft)` | second colour, about 20% see through |
| `var(--line)` | text colour, about 16% see through (thin lines) |

Lesson templates also have `var(--surface)` (main 4%), `var(--primary-line)` (main 30%) and `var(--muted)` (text 72%).

- `transparent` is fine. `opacity` is fine.
- **Never** write a colour code (`#fff`, `rgb(...)`, `hsl(...)`) or a colour name (`white`, `black`, `red`...).
  The lecturer's course colours replace the variables, so the template must look good with ANY palette,
  including a dark one (light text on a dark background). Text sits on `--background` or `--primary-soft`
  with `--text`, or on `--primary` with `--background`.

## Hard rules (a template that breaks one is refused)

1. **No added words.** `content:` may only be `""` (an empty shape), `none`, a counter
   (`counter(step)`, `counter(step, upper-alpha)`), or arrow and quote marks
   (`"\2190"`, `"\2192"`, `"\201C"`). Never a word.
2. **Never hide content.** No `display:none`, `visibility:hidden`, `opacity:0`, `font-size:0`, zero height,
   text the same colour as its background, or `clip`/`overflow:hidden` on anything that holds text.
   (Hiding `.strip` on slides is allowed: it holds no text.)
3. **Nothing from outside.** No `@import`, no `url(...)`, no `@font-face`, no web fonts. Do not set `font-family`.
4. **Text stays readable.** No text smaller than 14 px. Slide text uses `em` sizes (the base is 24 px and
   shrinks to fit), so keep body text at 0.85em or more.
5. **Everything fits.** Slides are exactly 1280 x 720: nothing may reach past the edges, and no text may
   overlap other text or a picture. Lessons must fit 390 px wide phones: no fixed widths over 360 px,
   no sideways scrolling.
6. **Decorations are pseudo elements or backgrounds.** Circles, ribbons, stripes and corners go in `::before`
   or `::after` with `content:""`, or in `background` gradients of the variables. Keep them behind or beside
   the text (use `position:relative;z-index:1` on the text if a shape sits under it).
7. **Do not change the layout logic.** Do not change `display`, `grid-template-*` or `position` of the main
   containers in a way that moves parts out of order or out of the slide. Spacing, borders, radius,
   backgrounds, sizes of headings and markers are yours.
8. **Never use `!important`, `position:fixed` (except the lesson `.nav`), `transform` on text, or animations
   on slides.** Lessons may use short transitions; respect `prefers-reduced-motion`.

## Slide template: the HTML it styles

Every slide (except the cover):

```html
<body>
  <div class="strip"></div>                          <!-- 14 px colour strip at the top -->
  <div class="content">                              <!-- padding 40px 64px 0 -->
    <h1>Slide title</h1><div class="rule"></div>     <!-- title and the short rule under it -->
    ... the layout's content ...
  </div>
  <div class="foot-course">CMPS 200 · Chapter 1</div> <!-- bottom left, optional -->
  <div class="pageno">3 / 17</div>                    <!-- bottom right -->
</body>
```

The 8 layouts (what goes inside `.content` after the title):

| Layout | HTML |
|---|---|
| Title (cover) | `<div class="cover"><h1>..</h1><div class="rule"></div><div class="subtitle">..</div></div>` (no .strip, no .content; footer and number get class `cover-pageno` too) |
| Bullets | `<ul><li>point<ul class="sub"><li>sub point</li></ul></li><li class="plain">no marker</li></ul>` |
| Steps | `<ol><li>step</li>...</ol>` (numbers come from `ol>li::before` with `counter(step)`) |
| Two column | `<div class="cols"><div class="col"><h2>heading</h2><ul>..</ul></div><div class="col">..</div></div>` |
| Table | `<p class="caption">..</p><table><tr><th>..</th></tr><tr><td>..</td></tr></table>` (`table.dense` when long) |
| Callout | `<div class="callout">key statement</div><ul>..</ul>` |
| Figure | `<p class="caption">..</p>` then `<div class="figs"><figure class="fig"><img></figure></div>` (`.content.below`) |
| Quiz | `<div class="question">..</div><ol class="options"><li>..</li></ol><div class="answer"><div class="label">Answer</div><div>..</div><div class="explanation">..</div></div>` |

Any layout may also put figures beside the text: `<div class="withfig"><div>..text..</div><div class="side"><figure class="fig">..</figure></div></div>`.

Markers today: `ul li::before` is a small square (0.5em, `--accent`), `ul.sub li::before` a hollow square,
`ol>li::before` the number. `li` has `padding-left:1.4em`.

### Example slide template (Horizon)

```css
.strip{display:none}
.content{padding:0 64px}
.content.below{height:720px}
.content>h1{margin:0 -64px;padding:30px 64px 22px;background:var(--primary);color:var(--background)}
.content>.rule{width:auto;height:8px;margin:0 -64px 30px;background:var(--accent)}
ul li::before{border-radius:50%;width:.55em;height:.55em;top:.42em}
ul.sub li::before{background:transparent;border:2px solid var(--accent)}
ol>li{padding-left:1.9em}
ol>li::before{width:1.35em;height:1.35em;border-radius:50%;background:var(--primary);color:var(--background);
  display:grid;place-items:center;font-size:.72em;top:.12em}
ol.options>li::before{border-radius:8px}
.cols{gap:40px}
.col{background:var(--primary-soft);border-radius:18px;padding:18px 24px 8px}
.col h2{border-top:0;padding:0 0 10px 0;border-bottom:4px solid var(--accent);display:inline-block}
th{background:var(--primary);color:var(--background)}
th:first-child{border-top-left-radius:12px}
th:last-child{border-top-right-radius:12px}
td{border-bottom:0}
tr:nth-child(even) td{background:var(--primary-soft)}
.callout{border-left:0;background:var(--accent-soft);border-radius:18px;padding:20px 28px;
  box-shadow:inset 10px 0 0 var(--accent)}
.answer{border-left:0;background:var(--primary-soft);border-radius:16px;padding:14px 24px}
.cover{position:relative;background:var(--primary);padding:0 120px}
.cover::before{content:"";position:absolute;right:-170px;top:-170px;width:560px;height:560px;border-radius:50%;
  background:var(--accent)}
.cover::after{content:"";position:absolute;right:150px;bottom:-120px;width:260px;height:260px;border-radius:50%;
  border:28px solid var(--accent-soft)}
.cover h1,.cover .rule,.cover .subtitle{position:relative;z-index:1;max-width:840px}
.cover h1{color:var(--background);font-size:2.6em}
.cover .rule{background:var(--accent);width:120px;height:8px;border-radius:4px}
.cover .subtitle{color:var(--background)}
```

## Lesson template: the HTML it styles

```html
<main class="wrap">
  <div class="screen"><div class="inner">                       <!-- one screen; only one shows at a time -->
    <header class="hero"><h1>Lecture title</h1><div class="rule"></div><p>subtitle</p></header>
  </div></div>
  <div class="screen"><div class="inner">
    <section class="sec"><h2><span class="n">1</span>Section heading</h2> ...component... </section>
  </div></div>
</main>
<nav class="nav"><button id="prev">Previous</button><span class="count">3 / 14</span><button id="next">Next</button></nav>
<div class="bar"></div>                                           <!-- progress line at the top -->
```

The 13 components (inside `.sec`, after the `h2`; `.lead` is an optional first line, `.card` a plain box):

| Component | Main classes |
|---|---|
| Text | `.card` with `<p>` |
| Key points | `ul.points > li` (marker is `li::before`), sub points `ul` inside |
| Reveal | `button.reveal` > `.q` (question, `+` sign from `::after`) and `.a > div` (answer) |
| Cards | `.grid > .chip` with `<b>` title |
| Flip cards | `button.flip > .faces > .face.front` and `.face.back` |
| Tabs | `.tabs > button.tab` (`.tab.active`), `.pane` (`.pane.active`) |
| Steps | `ol.timeline > li` (number circle `::before`, connecting line `::after`), `<b>` title |
| Compare | `.cols > .col` with `h3` |
| Table | `table`, `th`, `td` (stacked as cards under 600 px) |
| Quote | `figure.quote > blockquote` and `figcaption` |
| Callout | `.callout` |
| Figure | `figure.fig > img` |
| Quiz | `.question > .ask`, `button.opt` (`.opt.right`, `.opt.wrong`), `.why`, `.score` |

Screens only show one at a time when the page has the classes `slides js`: style the navigation with
`.slides.js .nav`, `.nav button`, `.nav #prev`, `.nav #next`, `.nav .count`, `.slides.js .bar`. The bar
must stay at the bottom of the screen or float there, and never cover content (screens keep 88 px free at
the bottom). Buttons keep their words (Previous, Next).

### Example lesson template (Studio)

```css
.hero{position:relative;border-radius:28px;border-bottom-right-radius:120px}
.hero::after{content:"";position:absolute;right:clamp(16px,4vw,40px);top:clamp(16px,4vw,40px);
  width:clamp(44px,10vw,96px);height:clamp(44px,10vw,96px);border-radius:50%;background:var(--accent)}
.hero h1,.hero p,.hero .rule{position:relative;z-index:1;max-width:calc(100% - clamp(60px,14vw,140px))}
.sec{margin-top:48px}
.sec>h2{font-size:1.5rem;padding-bottom:12px;border-bottom:2px solid var(--line)}
.sec>h2 .n{width:40px;height:40px;border-radius:50%;background:var(--background);border:3px solid var(--accent);
  color:var(--primary);font-size:1.05rem}
.card{border:0;background:var(--primary-soft);border-radius:22px}
.chip{border:0;background:var(--accent-soft);border-radius:18px}
.points>li::before{border-radius:50%;width:10px;height:10px}
.reveal{border-radius:18px;background:var(--primary-soft);border-color:transparent}
.reveal .q::after{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;
  background:var(--primary);color:var(--background);font-size:1rem}
.front{border:0;background:var(--primary-soft);border-radius:20px}
.back{border-radius:20px}
.tabs{gap:4px;border-bottom:2px solid var(--line)}
.tab{border:0;border-bottom:3px solid transparent;border-radius:0;background:transparent;margin-bottom:-2px;
  padding:8px 14px}
.tab.active{background:transparent;border-bottom-color:var(--accent);color:var(--primary)}
@media (min-width:700px){
  .timeline{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px}
  .timeline>li{padding:48px 0 0}
  .timeline>li::after{left:40px;right:-14px;top:16px;bottom:auto;width:auto;height:2px}
}
.col{border:0;background:var(--primary-soft);border-radius:18px;padding:0 18px 16px;overflow:hidden}
.col h3{margin:0 -18px 12px;padding:12px 18px;border-bottom:0;background:var(--primary);color:var(--background)}
.cols>.col:nth-child(2) h3{background:var(--accent);color:var(--text)}
th:first-child{border-top-left-radius:12px}
th:last-child{border-top-right-radius:12px}
@media (min-width:601px){tr:nth-child(even) td{background:var(--primary-soft)}}
.quote{border-left:0;padding:0 0 0 56px;position:relative}
.quote::before{content:"\201C";position:absolute;left:0;top:-14px;font-size:4.2rem;line-height:1;
  color:var(--accent);font-weight:700}
.callout{background:var(--primary);color:var(--background);border:0;border-radius:22px;padding:22px 26px}
.opt{border-radius:999px;padding:12px 20px}
/* Its own way to move: a floating dock at the bottom, round buttons with arrows, the count in the
   middle, and a thick progress line on top. The buttons and their words stay the same. */
.slides.js .nav{left:0;right:0;bottom:16px;width:fit-content;max-width:calc(100% - 24px);margin:0 auto;gap:4px;padding:6px;border:0;
  border-radius:999px;background:var(--primary)}
.nav button{border:0;background:var(--background);color:var(--primary);padding:8px 18px;border-radius:999px;
  font-weight:700;white-space:nowrap}
.nav #prev::before{content:"\2190\00a0"}
.nav #next::after{content:"\00a0\2192"}
.nav .count{color:var(--background);min-width:64px}
.slides.js .bar{height:6px;background:var(--accent)}
```

## Good ideas that stay inside the rules

- Title on a coloured band, under an underline, beside a vertical bar, in a pill, on a diagonal ribbon (gradient).
- Markers: squares, circles, hollow rings, dashes, diamonds (`transform:rotate(45deg)` on the `::before` shape only).
- Numbers in filled or outlined circles, rounded squares, or large faded numerals.
- Tables: filled header with rounded corners, zebra rows with `--primary-soft`, or only thin `--line` rules.
- Callouts: tinted card, left bar (`border-left` or `box-shadow:inset 10px 0 0 var(--accent)`), solid `--primary` block.
- Cover: big shapes in `::before` / `::after`, split backgrounds with gradients of the variables.
- Navigation: bottom bar, floating pill dock, round arrow buttons, a thick or thin progress line.

## How SlideShift tests a template before it is accepted

The full example (every slide layout, or all 13 components) is rendered in three palettes, one of them dark,
at 1280 x 720 for slides and at 390, 768 and 1280 wide for lessons. It must have: no off palette colour,
no overflow past the slide, no overlapping text, no clipped boxes, no text under 14 px, and every word of the
example still on the page.
