# 🗺️ TTG Club 5e14 (Nuxt) — Project Map

> **Purpose:** Nuxt port of the legacy D&D 5e 2014 reference (`5e14.ttg.club`).
> Every page of the old Vite SPA is ported: this app serves the whole domain
> and proxies `/api` to `ttg-club-backend`. The old SPA code is removed; git
> history keeps it. Coding rules live in [AGENTS.md](./AGENTS.md).

## 🏗️ Project Structure

```
./
├── app/
│   ├── app.vue                 # Root: Nuxt UI, theme class, page meta from /api/v1/meta
│   ├── error.vue               # Error page: legacy phrases by status (401, 403, 404, 500, other)
│   ├── app.config.ts           # Nuxt UI icons
│   ├── assets/css/             # Tailwind v4 + legacy palette (theme.css), content typography (content.scss)
│   ├── assets/icons/           # Custom SVG icons (`ttg` collection)
│   ├── composables/            # useTheme / useThemeHead (shared cookie with the legacy SPA, svifty7 and custom theme), useLayoutWidth (section width), useSectionFiltersCollapsed / useSectionColumnSides / useSectionCentered / useSectionSplitSize (wide-mode layouts), useListView (list columns), usePageMeta, useUser (session), useApi (API client)
│   ├── features/               # DDD domains
│   │   ├── bug-report/         # button (sidebar), modal (description, page, selected text, up to 5 screenshots with marks), selection ("Ошибка в тексте" under a selection); posts to bug-report.api.ttg.club
│   │   ├── comments/           # section (discussion under an entry: collapsed preview, tree of replies, composer with cooldown, edit, delete, report, moderator restore, #comment-<id> links); talks to comments-service via /api/v1/comments
│   │   ├── bookmarks/          # panel (sidebar), button (add to a group), guest storage and server groups
│   │   ├── content/            # render (HTML from the DB without the Vue compiler, or core-api markup), detail-tooltip, entity-drawer, roll-table
│   │   ├── section/            # page (whole section, two modes), entry (entry card shell: page, pane or drawer, with comments), layout (top bar or filter column + list + entry pane in 8 wide-mode arrangements, resizable), controls (search, sources, menu, grouping switch), filter-inline (filter groups in the filters column), filter-drawer (content filter in a right drawer), sources-drawer (sources like new.ttg.club: left drawer, books as rows with English names from `/api/v1/books`, collapsible groups, presets), entry-drawer (entry in a right drawer), list (infinite scroll), tab-list (list inside a tab), entry-modal (entry in a modal), detail-pane, source-bar, source-badge, stat-grid, image-preview (round preview, square cover, viewer), collapse (titled block with an arrow), detail-layout (properties column + text)
│   │   ├── character/          # feats, backgrounds, class options, spells, races, classes; link-card (cover card of a race or class, drawer with subraces or archetypes, picker of a subclass or subrace), references (links to classes, races…)
│   │   ├── inventory/          # weapons, armors, items (by category or alphabet), magic items, treasures
│   │   ├── bestiary/           # creatures: list by challenge rating, stat block with rolls
│   │   ├── wiki/               # gods, rules, books, screens: list rows and entry cards
│   │   ├── tools/              # generator (form + results shell), madness, wild-magic, encounters (with the table modal), names, loot (shared tiles + drawer), trader, treasury, ability-calc (settings modal, share links via query), tavern, tokenator (client-only token maker), initiative (tracker list, combat workspace with turn reel, hit points and armor class on the device, guest key slot)
│   │   ├── info/               # info pages (/info/<url>): schema, useInfoPage
│   │   ├── home/               # hero (map, search, tools), sections, news (site news and community news from new.ttg.club), bug-hunters (rating from new.ttg.club), latest-game, comments (latest comments of this site), social-links, partners, ui-kit
│   │   ├── news/               # news of new.ttg.club read here: model (core-api articles and community news), card (hero, tile), drawer (quick reading, page opens on new.ttg.club), body, video (YouTube / VK player), markup (render of the new site markup `{@...}`; links lead to new.ttg.club)
│   │   ├── character-sheet/    # character sheet (/tools/character-sheet), 5e14 rules: model (lenient zod document, calculations, catalog loaders), composables (sheet with autosave and version conflict, class mechanics from the catalog, catalog search), list, sheet (header, abilities, combat stats, hit points, skills, inventory, spells, features, personality, notes), dialogs; stored in the account (/api/v1/character-sheets)
│   │   ├── dm-screen/          # Master's screen (/dm-screen): canvas (header with search; windows on a big field that pans, zooms out and has a minimap; grid picker, snap layouts and shared dividers like Windows 11; phone list), area (Figma-like frames with a label that move their windows along), link (arrowed lines between window and area sides: drag from anchor to anchor, re-route ends, style and colour; stored as `/dm-screen-link/…` records next to windows), window (entry or note: drag, resize by any side, snapping), screen (guest in the browser, own screen from the account — one per user for now), dialogs
│   │   ├── dice-roller/        # roller (clickable formula), history (window + formula input), useDiceRoll, useDiceHistory
│   │   ├── infrastructure/     # navigation (site menu as a static list `MENU_SECTIONS`, like new.ttg.club, no API request; shared by the sidebar menu, the home page, the footer and the DM screen), sidebar (panel, menu drawn from `navigation`: section columns via `getMenuColumns`, tools as a separate full-width block), search (palette, page results), display-settings (popover like new.ttg.club: theme pills incl. svifty7 and custom theme editor (background and accent colors with swatches and brightness sliders), 8 section layout tiles paired by filters side (useSectionLayout), list columns), custom-theme (palette of the custom theme mapped onto the legacy palette), analytics (counters, online heartbeat, tool usage marks: `useFeatureUsage` reports time worked with the DM screen), maintenance ("site closed for an update" screen with sign in, gate state), footer (site footer like new.ttg.club: legal links lead to new.ttg.club; shown by layouts and by SectionLayout outside the wide split mode)
│   │   ├── admin/              # model (YouTube API, schemas), youtube (/admin/youtube: video list, add, rename, delete, active flag; the home page no longer shows videos); editors only
│   │   ├── workshop/           # model (sections, revisions, html-editor, spells, feats, options, backgrounds, classes, races, bestiary, screens, gods, rules, weapons, armors, items, magic-items), gate (editors only), html-editor (visual + source, dice, markup problems), markup-editor (core-api markup, TipTap), revisions, form (names, source select, sticky actions, list sections), preview (preview drawer), entry-state (edit frame), images (gallery and class/race cover uploaded to S3 via `/api/v1/workshop/images`: "Images" tab in class, archetype and race editors, block under the form elsewhere), spells, feats, options, backgrounds (personalization tables), classes (class and archetype editors, traits, progression table), starting-equipment (structured starting equipment of classes and backgrounds, «parse from text»), races (ability bonuses, features), bestiary (creature editor, saving throws and skills, action blocks, legendary actions), screens, gods, rules, weapons, armors, items, magic-items
│   │   └── user/               # helmet (user menu), auth-modal (sign in, sign up with consents, password reset request), password-input, password-reset (/reset-password), verify-email (/verify-email), profile (/profile split into sections: general, /profile/sources, /profile/subscription, /profile/security), subscription (status, activation, promo codes)
│   ├── layouts/                # default: sidebar like the legacy SPA (bottom bar on mobile); home and section: same, full width
│   ├── pages/                  # File-based routes
│   ├── middleware/             # maintenance.global (rechecks the maintenance gate on client navigation)
│   ├── plugins/                # api ($api: API client, renews the session on 401 and retries), user-session (restores the session), analytics (Yandex.Metrika, GA), online-heartbeat (online visitors, one tab via Web Locks), maintenance.server (gate from the request context)
│   └── shared/                 # consts (API paths, UI texts), ui (logo, hamburger)
├── server/
│   ├── api/[...].ts            # Proxy /api/** → NITRO_API_URL (subscriptions/comments may go to their own services); guest catalog reads go through domain/catalog-cache
│   ├── api/tools/tavern/       # Proxy /api/tools/tavern/** → backend /tools/tavern/** (HTML outside /api)
│   ├── api/maintenance.get.ts  # Maintenance gate for the current visitor (served by Nitro, not proxied)
│   ├── domain/catalog-cache/   # In-memory cache of catalog reads for guests (POST lists/records/filters keyed by body hash, GET meta); any workshop write clears it, x-catalog-cache: hit|miss
│   ├── consts/                 # Server constants (maintenance response, settings cache)
│   ├── middleware/maintenance.ts # Maintenance gate before render, page requests only
│   ├── plugins/maintenanceResponse.ts # 503, Retry-After, X-Robots-Tag, no-store while the gate is on
│   ├── routes/s3/[...].ts      # Proxy GET /s3/** → backend (site images from S3, /s3/5e14/<path>)
│   ├── routes/sitemap.xml.ts   # Sitemap from the backend
│   └── utils/                  # upstreams (upstream URLs from the environment), maintenance (settings from core-app, gate by the visitor's roles)
├── shared/                     # Isomorphic consts, types and utils (cookie names, proxy routing, user profile, maintenance)
├── test/                       # Vitest unit tests
└── Dockerfile                  # Standalone image: `node server/index.mjs`, port 3000
```

## 🌍 Environment

| Variable                         | Purpose                                                                                                   |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `NITRO_API_URL`                  | Backend (or gateway) base URL, required                                                                   |
| `NITRO_SUBSCRIBER_API_URL`       | subscriber-service (Nitro passes the token cookie as `Bearer`); empty → `NITRO_API_URL`                   |
| `NITRO_COMMENTS_API_URL`         | comments-service (Nitro passes the token cookie as `Bearer`); empty → `NITRO_API_URL`                     |
| `NITRO_CORE_API_URL`             | core-api (site news and community news on the home page); empty → `NITRO_API_URL`                         |
| `NITRO_MAINTENANCE_SETTINGS_URL` | core-app maintenance settings of this site (`<core-app>/api/maintenance/sites/5e14`); empty → site closed |
| `NUXT_SITE_URL`                  | Canonical origin, defaults to `https://5e14.ttg.club`                                                     |
| `NUXT_SITE_ENV`                  | `preview` on the dev stand to disable indexing                                                            |
| `NUXT_PUBLIC_GTAG_ID`            | Google Analytics id, empty disables it                                                                    |
| `NUXT_PUBLIC_YANDEX_METRIKA_ID`  | Yandex.Metrika id, empty disables it                                                                      |
| `NUXT_PUBLIC_NEW_SITE_URL`       | D&D 2024 site origin for the edition card, defaults to `https://new.ttg.club`                             |

## 🚚 Migration status

| Section                                                                                                                                                                        | Status |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Skeleton: config, proxy, theme, page meta, deploy                                                                                                                              | ✅     |
| Home page                                                                                                                                                                      | ✅     |
| Sidebar menu, sign in and session on SSR, analytics, online heartbeat                                                                                                          | ✅     |
| Sign up, password reset, email verification                                                                                                                                    | ✅     |
| Profile: display name, password change, subscription and promo codes                                                                                                           | ✅     |
| Bug report: sidebar button, text selection, screenshot with marks                                                                                                              | ✅     |
| Content renderer (`RawContent` replacement), dice, tooltips                                                                                                                    | ✅     |
| Dice history                                                                                                                                                                   | ✅     |
| List + detail, URL filters, search                                                                                                                                             | ✅     |
| Bookmarks                                                                                                                                                                      | ✅     |
| Wiki: gods, rules, books                                                                                                                                                       | ✅     |
| Inventory: weapons, armors, items, magic items, treasures                                                                                                                      | ✅     |
| Character: feats, backgrounds, class options, spells, races                                                                                                                    | ✅     |
| Character: classes                                                                                                                                                             | ✅     |
| Bestiary                                                                                                                                                                       | ✅     |
| Screens                                                                                                                                                                        | ✅     |
| Info pages, error pages                                                                                                                                                        | ✅     |
| Site search: palette and `/search` page                                                                                                                                        | ✅     |
| Section modes like new.ttg.club: drawer and wide                                                                                                                               | ✅     |
| Tools: madness, wild magic, random encounters, names, trader, treasury, ability calculator, tavern, tokenator, initiative tracker, character sheet                             | ✅     |
| Account, comments, subscription, bug report                                                                                                                                    | ✅     |
| Admin: videos (`/admin/youtube`)                                                                                                                                               | ✅     |
| Home: news and community news from new.ttg.club                                                                                                                                | ✅     |
| Workshop: shell, revisions, HTML editor, spells, creatures, feats, options, backgrounds, classes, archetypes, races, screens, gods, rules, weapons, armors, items, magic items | ✅     |

## 🔐 Session

The backend keeps the session in httpOnly cookies: `dnd5_user_token` (path `/`)
and `dnd5_refresh_token` (path `/api/v1/auth`). SSR sees only the access cookie
and loads the profile with it; an expired session is refreshed in the browser
after hydration, and only when the visible marker `ttg-user-token` (shared with
the legacy SPA) says the visitor has signed in before.

## 🚧 Maintenance mode

"Site closed for an update" is switched in the core-app admin
(`/admin/maintenance`, tab "Сайт D&D 2014"); this site only reads it from
`NITRO_MAINTENANCE_SETTINGS_URL` (core-app `/api/maintenance/sites/5e14`),
cached for a minute. No address, a failed request or a foreign response means
the site is closed with the default text, and core-app is not asked again for
30 seconds. While closed, `server/middleware/maintenance.ts` decides before
render, for page requests only, whether the visitor gets the screen: admins
(roles from `/api/v1/user/info` with the visitor's cookie) see the site,
everyone else gets `MaintenanceScreen` with a 503. API, the build and Nuxt
islands pass through. The screen signs in with `SignInForm`; an admin is
reloaded into the site, anyone else sees "Вход воспрещён" with a sign-out
button. Client navigation rechecks `/api/maintenance` every 30 seconds.

## 📄 Content

HTML from the database used to be compiled as a Vue template in the browser.
`ContentRender` parses it with `htmlparser2` instead (works on SSR too), keeps
only allowed tags and attributes, and renders `dice-roller` and
`detail-tooltip` as components. From Vue bindings like `:formula="'2к6'"` only
the string literal survives. Internal links to addresses Nuxt has no page for
use a full page load. A `detail-tooltip` no
longer pops up: a plain click opens the entity card in a right drawer
(`ContentEntityDrawer` picks the section body by `type`, `SectionEntryDrawer`
loads it), as on new.ttg.club; Ctrl-click still opens the page. Untyped
tooltips show the HTML from their `/api/` address in the same drawer.

Descriptions are moving from HTML to the core-api markup (an array of block
strings, `{@b}`, `{@roll}`, `{@spell … | url:…}`, `{@table}`…), one entity at a
time (every section now). `ContentRender` takes `html`, `markup` or `content` (the API value, either form): the
markup is parsed by the `~news/markup` parser and turned by `markupToContent`
into the same node tree as the HTML (section links become `detail-tooltip`
links, rolls become `dice-roller`, tables keep the `dnd5_table` look), so the
page looks and behaves the same. API schemas accept both forms
(`contentDescriptionSchema`) until every entity is switched.

Entities already on markup are edited with `MarkupEditor`
(`workshop/markup-editor`, ported from core-app: TipTap through Nuxt UI
`UEditor`, a visual mode with native headings, lists, tables and quotes and
`{@...}` chips, plus a source mode). Its model is the block array the API
stores; `toMarkupSource` / `toStoredMarkup` (`~news/markup`) convert it to the
editable source (blocks separated by a blank line) and back. Section links are
picked through the site search; `toMarkupLink` (`~content/model`) turns the
entry address into `{@spell … | url:…}` or `{@link … | url:/…}`.

Every roll goes to the dice history (`localStorage`, last 100 rolls, synced
between tabs by the `storage` event). While the history window is open, rolls
skip the toast. The legacy SPA kept its history in IndexedDB, so it is not
carried over.

## 📚 Sections

A reference section looks like new.ttg.club: a column with the title, search
and filter on the left, entry tiles in a grid on the right
(`pages/spells/index.vue` with the `section` layout). It has two modes, picked
in the sidebar settings menu next to the theme and kept in the
`ttg_layout_width` cookie. In the wide mode (the default) the entry stands next
to the list on a resizable split and lives in `?detail=` (the path after the
section, `?detail=fireball`); the first entry is selected until the visitor
closes the pane. In the normal mode a click opens the entry in a right drawer
and the address does not change. On a phone the wide mode is off and a click
opens the entry page; a link with `?detail=` opened outside the wide mode
redirects there on SSR. The server guesses the screen from the User-Agent
(`@nuxtjs/device`). The entry page (`pages/spells/[slug].vue`) is a standalone
SSR page. `useSectionDetail` keeps the open entry, and list links get it
through `useSectionOpener`; Ctrl-click still opens the entry page.

`useSectionList` loads the first page on SSR and the next ones on scroll
(`POST` with `page`, `size`, `search`, `order`, `filter`). `useSectionFilter` takes the groups from
the section's filter endpoint and keeps only the groups changed from their
defaults in the URL (`?level=0,1&book=PHB`); sources of every type share the
`book` parameter, as in the legacy SPA. A signed-in user can untick books in the
profile (default sources, `/api/v1/user/sources`); the profile from
`/api/v1/user/info` carries them as `excludedSources`, and every section
treats them as unticked by default, so the address stays clean while the list
request carries the personal choice. On a wide screen the groups sit in the
left column as collapsible rows with value tags, as on new.ttg.club, with a
search over the filter when there are more than five groups or twenty values;
a choice applies at once. Sources open from their own button, and on a phone
the filter does too. Search lives in `?search=`.

`SectionPage` puts these together, so a section only gives its config
(`SectionConfig`: endpoints, order, page size), the list schema, the list
tile and the entry (`#entry="{ path }"`); `pageSize: SECTION_PAGE_SIZE_ALL`
loads a short section in one request, `sortItems` reorders it on the page and
`view="covers"` shows cover tiles (classes, races). `SectionEntry` is the shell
(header, bookmark, close) around the section's own body: by the page address
on the entry page, or by `path` in the pane and the drawer. It reads
`POST /api/v1<path>`; a missing entry renders a real 404 on its page and an
error in the pane. The header of `SectionDetailPane` keeps the bookmark and
close buttons; the rest sits in the «⋯» menu: open the page (pane and drawer),
copy the canonical link, the workshop editor for moderators and admins
(`/workshop/<path>/edit`), print and export. Print hides everything but the
entry (`data-print-target`); an entry next to the list opens its page with
`?print=1` and prints there. Sections with `export` in `SectionConfig`
download JSON from `/api/v1/<fvtt|lss>/<type>?id=` (spells: FVTT and LSS,
creatures: FVTT). `SectionSourceBar` replaces `DetailTopBar`.

Search and filter live in a `SectionQueryStore`: the page address by default,
or memory for `SectionTabList`, the list inside a tab (options of a class). A tab list always sends its filter, because a hidden group of the
filter picks the class. `SectionEntryModal` opens an entry from such a list in
a modal instead of leaving the page.

A class or archetype opens like other section entries: in a drawer, in the
side panel in the wide layout, or as its own page (`/classes/<class>` and
`/classes/<class>/<archetype>`). It has tabs from the API: traits (level
table, proficiencies, features, archetypes loaded on first open),
description and the options list. Above the tabs, as on new.ttg.club, a row
of buttons returns from an archetype to its class, picks an archetype in a
popover (grouped by book type, with search) and opens the spells section in a
new tab with the class filter set (`/spells?class=<id>`). The class id comes
from the hidden group of the class spell filter, so Eldritch Knight and
Arcane Trickster get the wizard list. The class and archetype open the same
way as from the list: in the drawer, the side panel or their own page.
Gallery images open in `SectionImageViewer`. Feature tooltips in the level
table use the features already loaded with the class.

The bestiary groups creatures by challenge rating. A creature card is the
legacy stat block: ability checks, saving throws, skills and hit dice roll
through `DiceRoller` with the creature name as the roll source. Foundry export
is not ported yet.

The DM screen lists only root sections (search finds nested ones too). A root
section shows its nested sections grouped by category; a click opens one in
a drawer on the right with the same entry card as the root section (link,
bookmark, page, edit, close); closing it leaves the root section open.
Section icons are SVG markup from the database: they are parsed with
`parseSvgIcon` and keep only shape tags and attributes.

## 🔖 Bookmarks

Guests keep bookmarks in `localStorage` (`ttg-bookmarks`); on the first visit
the bookmarks of the legacy SPA are read once from its IndexedDB (`dnd5club`,
store `bookmarks`). Signed-in users work with `/api/v1/bookmarks`: the default
group plus their own groups, which can be created, renamed and deleted from the
panel. The category of a page (spells, races…) comes from
`/api/v1/bookmarks/category`. `BookmarkButton` toggles the bookmark in the
default group and adds it to any custom group from its menu.

## 🏠 Home

The home page repeats the legacy one block for block. Above the hero title is
a row of counters, as on new.ttg.club: materials of this site (backend
`/api/v1/statistics/count-all`, a bare number), character sheets (`total` from
`/api/v1/statistics/character-sheets`, deleted ones included) and fixed bugs
(`fixedCount` from `/api/v1/bug-stats`); a counter whose number did not arrive is not shown. Section tiles and the
tools under the search come from the site menu (`MENU_SECTIONS`, items with
`onHome`, in the menu order) and render on SSR; friends (`/api/v1/partners`) too — they run as a one-line
marquee, shuffled in the browser on every visit: an endless loop that only
moves by itself (no manual scroll) and stops on hover and focus. Under them is the bug hunters rating, the same as on
new.ttg.club: the server route `/api/v1/bug-stats` fetches
`<new site>/api/bug-report/stats` (the new site does not answer other sites'
browsers), caches it for 5 minutes and keeps the last good answer. The latest game comes from the
new.ttg.club game service and core-api, so it loads only in the browser. The
search field opens the search palette.

News and community news are written and published on new.ttg.club and shown
here as on its home page: core-api `/api/v2/articles/search?type=NEWS` and
`/api/v2/community-news/search`, loaded in the browser. A click opens the news
in a right drawer for quick reading; the "open page" button and ctrl+click open
it on new.ttg.club in a new tab. Articles are not shown here. Each block shows
one news as a cover and rotates the latest ones on a timer; the switcher in the
panel footer (dots with a countdown bar, pause, arrows) sits in one row with
the "all news" link. The countdown pauses on hover, on focus, while a news or
its video is open and on a hidden tab. Left of the community news there is a
"Reserved" placeholder for a future block (desktop only).

The "Discussions" block under the latest game shows the latest comments of
this site only: comments-service `/api/v1/comments/recent` with the
`SITE_5E14` platform, loaded in the browser and refreshed when the tab becomes
visible again. A row opens the comment on its page (`#comment-<id>`). The
tokenator card is no longer on the home page.

Moderators and administrators manage the videos at `/admin/youtube` (also in
the user menu): add by link or ID, rename, delete, and switch up to five on.
The home page no longer shows them. The page is closed to search engines and to other users.

## 🛠️ Workshop

Moderators and administrators edit reference entries at `/workshop`. Each
section has `/workshop/<section>/create` and `/workshop/<section>/<slug>/edit`;
the edit page loads the entry from the reference API, saves through
`/api/v1/workshop/<section>` and lists its revisions with restore. Descriptions
use `WorkshopHtmlEditor` (spells, feats, class options, rules, screens, magic items, equipment, armor and weapons already use `MarkupEditor`): a visual mode with `dice-roller` tokens and a source
mode; markup the backend would reject is listed above the field and blocks the
form. Every legacy editor is ported.

Rules, gods, screens and books (sources) are edit-only (no section page or
create). Options, classes, races, creatures, screens, rules, gods and books use
lowercase slugs. Books load from `GET /api/v1/workshop/books/<slug>` and save
with `PATCH /api/v1/workshop/books/<source>`: the abbreviation is the book key,
so it is shown but not editable, and books have no revisions. The book cover is uploaded and removed under the
form through `POST`/`DELETE /api/v1/workshop/images/books/<source>/cover`
(saved at once, apart from the form); the books list shows it as a small
thumbnail (a book icon when there is none) and the book card floats it to
the right of the description.
Screens send their parent back unchanged. Creatures load from
`GET /api/v2/bestiary/<slug>` and save with `POST`/`PUT /api/v2/bestiary`
(`WorkshopEditFrame` with `has-revisions="false"`: there is no history). The
creature card returns labels, so `parseWorkshopCreature` maps them back to
backend codes; hit average and formula are computed from size, Constitution and
dice count. Archetypes are edit-only at
`/workshop/classes/<class>/<archetype>/edit`: they load from
`POST /api/v1/workshop/classes/<class>/<archetype>` and save through
`/api/v1/workshop/classes/archetypes`. Classes and archetypes share the traits
and progression table editors; table cells are `0` for «—» and `-1` for «∞». Gods load from `GET /api/v1/workshop/gods/<slug>`
instead of the reference API. Lists that mirror backend enums (option types, class option types,
weapon properties, item categories, god ranks, alignments, domains, pantheons) come from `/api/v1/filters/<section>`
through `useFilterGroups`. Magic items live at `/workshop/magic-items` but save
through `/api/v1/workshop/items/magic`.

Editor forms use a four-column grid (two on phones) and keep the save bar
(`WorkshopFormActions`) stuck to the bottom of the screen. Lists of blocks
share `WorkshopListSection`: an empty list is a note next to its heading.
«Предпросмотр» sends the form to `POST /api/v1/workshop/<section>/preview`
(`?id=` when editing; creatures send the id in the body): the backend saves
the entry inside a rolled back transaction and returns the reference card,
which `WorkshopPreviewDrawer` shows with the section's body component.
Books have no preview.

Class, archetype and race editors split fields into `UTabs` that stay mounted
(`useWorkshopFormTabs`): on a validation error the form opens the tab of the
first error. Class traits and race features are collapsed rows
(`WorkshopCollapsibleItem` + `useExpandedItems`); a new row opens at once and
rows with errors open on save or preview.

## 🔍 Search

Site search uses `POST /api/v1/search` (and `/search/random` for the dice
button). The palette is mounted by the sidebar search button, which also owns
the hotkeys (`/`, `\`, `⌘K`); the home search field opens it through
`useSearchPalette`. It shows the first 5 results, random entries and a link to
`/search`. The `/search` page renders on SSR, keeps the query in `?search=` and
the page number in `?page=`, 20 results per page.
