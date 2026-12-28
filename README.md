# Military Divorce Reference

A static, public-source reference site on military divorce: the governing law, eleven
calculators, benefits after the decree, service family-support rules, checklists, a
searchable resource directory, and a glossary. Every page carries a persistent warning
strip and a periodic "I understand" acknowledgment stating that the site is a resource
page built from public information and that readers must consult their command, their
installation legal assistance office (JAG), and a licensed attorney.

## Run it

No build step. Open `index.html` in a browser, or serve the folder with any static
host (GitHub Pages, Netlify, Cloudflare Pages, S3, nginx). Everything runs client-side.

## Files

| File | Purpose |
|---|---|
| `index.html` | Start page: orientation, five things people learn too late, quick numbers |
| `law.html` | USFSPA, 10/10, frozen benefit rule, Mansell/Howell, DRP, jurisdiction, SBP, SCRA, TSP, Reserve |
| `calculators.html` | 11 calculators (retired pay, time rule, frozen benefit, 10/10 and 20/20/20 tests, DRP, SBP, TSP, interim support by service, deadlines, Reserve points, BAH differential) |
| `benefits.html` | TRICARE/CHCBP, ID cards, commissary, SBP, BAH, GI Bill, SGLI, VA, Social Security, transitional compensation, children |
| `support.html` | Interim family support rules for Army, Navy, Marine Corps, Air Force/Space Force, Coast Guard |
| `checklist.html` | Documents, questions for legal assistance, decree requirements, first-year timeline, deployment/PCS, abuse |
| `resources.html` | Searchable directory (search, type filter, service filter, tags, copy citation) |
| `glossary.html` | Definitions |
| `about.html` | Method, omissions, privacy, the acknowledgment prompt, corrections, revision log |
| `assets/style.css` | Single stylesheet, print styles included |
| `assets/site.js` | Injects warning strip, masthead, nav, footer, and the acknowledgment modal on every page |
| `assets/calc.js` | Calculator logic; each formula cites its source in the page footer |
| `assets/resources-data.js` | The directory data (one object per source) |
| `assets/resources.js` | Directory search/filter UI |

## Maintenance

- **Revision date**: change `REVISION` in `assets/site.js` and add a row to the revision log in `about.html`.
- **Acknowledgment interval**: `ACK_MINUTES` in `assets/site.js` (default 20 minutes; also re-prompts on each new browser session and before any calculator result if expired).
- **COLA table**: `COLA` in `assets/calc.js`. Add each year's retiree COLA when announced (tracks the Social Security COLA).
- **Adding a source**: append an object to `assets/resources-data.js` with fields `t` (title), `o` (organization), `u` (URL), `k` (kind), `b` (branches array), `g` (tags array), `d` (description), `c` (short citation). Kinds: statute, regulation, case, agency, form, guide, help, org, tool.
- **Links**: several directory links point at an agency's section page rather than a deep page, because deep URLs on .mil sites move frequently. Check links periodically.
- **Contact**: add maintainer contact details in the Corrections section of `about.html`.

## What it deliberately does not do

No state-law summaries, no pay or BAH tables, no strategy, no analytics, no server-side code, no accounts. See `about.html`.
