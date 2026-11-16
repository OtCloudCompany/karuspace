# KarUSpace item pages (kubuni theme)

## Where things are
- `src/themes/kubuni/app/item-page/simple/karu-item-view/` — the one shared item page layout.
  Thesis, publication, presentation, newsletter, newspaper article and untyped items all render
  through it; their own templates only add the back button and the IIIF viewer.
  The graduation booklet keeps its own template (inline PDF viewer).
- `.../simple/karu-related-items/` — "More supervised by…", "More from the department…" and
  "Related publications" lists (browser-only search requests, loaded when scrolled into view).
- `.../simple/field-components/file-section/file-section.component.html` — download buttons.
- `src/themes/kubuni/styles/_theme_sass_variable_overrides.scss` — brand colours ($primary, links).
- `src/themes/kubuni/styles/_global-styles.scss` — item page styles (`.karu-item …`).
- Labels: `src/themes/kubuni/assets/i18n/en.json5`, then `npm run merge-i18n -- -s src/themes/kubuni/assets/i18n`.

## Audio and video
The player appears above the abstract whenever an item has an audio or video file. It does not
depend on `mediaViewer` in the config file. Browsers can only play formats they support
(MP4/H.264, WebM, MP3, M4A, OGG, WAV); other formats still get a download button.

## Thumbnails
The item page shows the item's thumbnail above the download button. Thumbnails are made by the
backend, so new uploads only get one after the filter-media job has run:

    [dspace]/bin/dspace filter-media

## Production settings worth turning on (config/config.prod.yml on the server)
These are server settings, not part of the code. They make repeat page loads much cheaper.

```yaml
cache:
  serverSide:
    botCache:
      max: 1000            # cache rendered pages for search-engine bots
      timeToLive: 86400000
      allowStale: true
    anonymousCache:
      max: 500             # 0 = off (the default). Cache rendered pages for logged-out visitors
      timeToLive: 30000    # 30 seconds
      allowStale: true
```

Also check that the web server in front of the UI (nginx/Apache) has gzip or brotli compression
on for `text/html`, `application/javascript`, `text/css` and `application/json`.
