# Agent notes — dhevarghese.github.io

Personal academic site based on **al-folio** (Jekyll). Live site: https://dhevarghese.github.io

Workspace layout: the git repo lives in `dhevarghese.github.io/` (parent folder `GitHub-io page/` may contain other paths). Prefer this directory as the project root for all commands.

## Launch (local preview)

**Preferred (Docker):**

```bash
cd "/home/dheeraa/GitHub-io page/dhevarghese.github.io"
docker compose pull
docker compose up
```

- Site: http://localhost:8080
- Livereload: port `35729`
- Slim image option: `docker compose -f docker-compose-slim.yml up`

**Legacy (Ruby/Bundler — only if gems are installed):**

```bash
bundle install
bundle exec jekyll serve --lsi
```

- Site: http://localhost:4000
- Note: a bare `bundle exec jekyll` may fail here if gems are not installed; prefer Docker.

`_config.yml` changes need a rebuild/restart. Most Markdown/content edits hot-reload after refresh.

## Deploy

- Edit and commit on **`main`** (or the default content branch). Do **not** hand-edit `gh-pages`.
- Push to GitHub → Actions builds → Pages serves from the `gh-pages` branch.
- Full install/deploy detail: [INSTALL.md](INSTALL.md). Theme customization map: [CUSTOMIZE.md](CUSTOMIZE.md).

## Where to edit what

| Goal | Location |
|------|----------|
| Site identity, socials, news/announcements settings | `_config.yml` |
| Home / about copy + section toggles | `_pages/about.md` (`news`, `selected_papers`, `social`) |
| Navbar pages | `_pages/*.md` with `nav: true` and optional `nav_order` |
| News items | `_news/*.md` (copy an existing file) |
| Blog posts | `_posts/YYYY-MM-DD-title.md` |
| Publications | `_bibliography/papers.bib` |
| Repositories grid | `_data/repositories.yml` |
| CV content | `assets/json/resume.json` (preferred) or `_data/cv.yml` fallback; PDF via `cv_pdf` in `_pages/cv.md` |
| News list markup | `_includes/news.liquid` (used on about + `/news/`) |

## Site-specific conventions (current)

- **Resume in navbar:** hidden via `_pages/cv.md` → `nav: false`. Page still exists at `/cv/`. Set `nav: true` to show it again.
- **Navbar labels** come from each page’s `title` frontmatter (e.g. `code`, `blog`, `Soos Talks`).
- **About sections** are controlled in `_pages/about.md` frontmatter, not the navbar.
- **News on about page:** `{% include news.liquid limit=true %}` in `_layouts/about.liquid`. Behavior is driven by `_config.yml`:

  ```yaml
  announcements:
    enabled: true
    scrollable: true   # intended scroll when > 3 items
    limit: 5           # caps items when include.limit is true
  ```

### News scroll gotchas (important)

Stock al-folio news scrolling is easy to misread:

1. **`announcements.limit`** (here: `5`) applies whenever `include.limit` is true — so the **about** page only renders that many rows unless you change the Liquid or the config.
2. Scroll CSS historically used **`max-height: 60vw`** (viewport **width**). On wide screens that height is huge, so content often never overflows and **no scrollbar appears**. Prefer a height-based cap (e.g. `min(42vh, 20rem)`) plus `overflow-y: auto` on a dedicated wrapper if implementing scroll.
3. The dedicated **`/news/`** page includes `news.liquid` **without** `limit=true`, so it does not get the theme’s scroll styling unless you pass an extra flag or wrap it yourself.
4. If the goal is “scroll through **all** news on the home page,” do **not** keep applying `announcements.limit` while scroll mode is on — show all items inside the scroll container.

## Canal page (`/canal/`)

Dheeraj sits in the Three.js meadow on the homepage. Scrolling through the hero lets him recline on the grass. Selecting a prop makes him stand, walk over and sit down to read, drink or play. The original forward-facing seat and greeting use `assets/js/little-portrait.js` and `assets/img/notebook/dheeraj-portrait.webp`. The close-up greeting samples shoulder-to-fingertip drawings in `assets/img/notebook/dheeraj-greeting.webp`, registered to the screen-right shoulder, with the seated knee in front of the arm. The standing camera follows the painted height on the way up and eases back as he sits. The scroll blends through 64 frames of the original illustrated recline. The portrait and reclining poses share one artboard and ground anchor. The walk and object actions use whole-body drawings in `assets/img/notebook/dheeraj-meadow-poses.webp`. `assets/js/little-dheeraj.js` selects the pose and `assets/js/little-field.js` handles movement and interaction. `_includes/little_me.liquid` places keyboard-accessible links over the objects, including on the static poster (`assets/img/notebook/little-dheeraj.webp`). The site’s shared navigation and headings use the locally hosted IBM Plex Mono in `assets/css/notebook.css`.

`/canal/` contains the rotatable sprite-stacked neighborhood. Scroll on the canal page to guide Dheeraj through the five stops. Drag horizontally or use the camera buttons to change the angle. The navigation works with a keyboard and with reduced motion.

- `assets/js/canal-miniatures.js` builds the horizontal slices for the street, and `assets/js/guide-stack.js` contains Dheeraj’s directional model, walk cycle and greeting poses. The face, curls and jacket use the original pixel sprite in `assets/img/notebook/dheeraj-sprite.webp` through `assets/js/guide-portrait.js`.
- `assets/js/canal-horizon.js` paints the day and dusk skylines behind the quay. The live scene and fallback posters share the layouts in `assets/css/pixel-walk.css`. Shared lettering and controls are in `assets/css/pixel-interface.css`.
- `assets/img/notebook/pixel/` contains the room artwork, publication sprites, and desktop and portrait fallback views. `assets/img/notebook/guide-face.png` is a close-up of the walking model.
- `assets/js/pixel-canal.js` draws the layers back to front and projects landmark targets. `assets/js/pixel-entry.js` connects the camera and walk to page scroll, links, and the illustrated rooms.
- Use `_data/canal_places.yml` for stop copy and destinations; when changing the physical route, also update the corresponding waypoints in `pixel-canal.js`.
- The earlier composed ASCII, comparison print and illustrated walks remain at `?view=live`, `?view=print` and `?view=sketch`. Those views use `canal-walk.js`, `canal-type.js` and `canal-renderer.js`.
- Compare the two walkable Three.js experiments at `/canal/variations/`. The study and grove use `study-environment.js`, `forest-environment.js`, and the shared `study-guide.js` inside `assets/js/`. `walk-variation.js` handles movement, camera and lighting controls. The comparison page and fallback views use renders in `assets/img/notebook/variations/`.
- `/blog/preview/` demonstrates the Clarity-based Markdown post layout without listing a new post in the blog index.

## Agent working rules for this repo

- Prefer small, content-oriented edits; avoid drive-by refactors of unused al-folio theme code.
- Do **not** commit or push unless the user explicitly asks.
- Treat `INSTALL.md` / `CUSTOMIZE.md` / `FAQ.md` as upstream theme docs; keep site-specific notes in this file.
- When changing Liquid includes used on the homepage, verify both about (`limit=true`) and `/news/` paths.
