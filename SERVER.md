# Server automation (2026-11-20 → 2026-12-23)

The page was updated hourly on a Linux server (cron `20 * * * *`, Asia/Taipei) until 2026-12-23, when it was stopped and the server copy removed. This branch holds everything needed to run it again.

- `scrapers/`: Playwright (headless Chromium, zh-TW, TWD) replacements for the old browser helpers
  - `cabins.py` (liveaboard.com cabins, config `cabl.json`), `flights_ow.py` (domestic one-way), `flights_rt.py` (round trips + same-airline verify), `gf.py` (Google Flights parsing)
  - `select_dom.py` (domestic flight rules), `routes.py` (dive-site map), `model.py`, `run.py` (full pipeline: scrape → rt_apply → assemble → finish → push → report)
- `work/`: page scripts and data. Added on the server: `patch_sel.py`, `patch_cabin.py`, `only_tabs.py`, `keep_tabs.json`, `cute-addon*.html`, `routes*.json`, `dom_override.json`, `also_auto.json`.
- Paths are hard-coded to `/home/claude` (this is `~/lb` on the server) (work/, scrapers/, build/, test/ = clone of `main`). Pushing used `gh auth login`.
- Chromium system libraries were unpacked without root into `lb/syslibs` (`scrapers/common.py` sets `LD_LIBRARY_PATH`); on a machine with sudo use `playwright install --with-deps chromium` instead.
- Rules and change history: `work/RUN_NOTES.txt`.
