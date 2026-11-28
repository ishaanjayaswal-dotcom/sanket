# Screen modules

One file per screen. The router (`js/app.js`) picks the module from the address and renders it. To fill a placeholder,
replace its `render` body (and add `mount` if it needs behaviour). Keep `meta`. Do not change the route name.

## Address and routes

`#/<route>/<param>/<param>?key=value`. Routes are listed in `ROUTES` in `js/app.js`:

| Route | Address | Module | Lane |
|---|---|---|---|
| Learn (home) | `#/` | home.js | S1 done |
| Lesson | `#/lesson/<lessonId>/<step>` (steps 0..n-1 watch, n..2n-1 quick check, 2n done) | lesson.js | S1 done |
| Quick check page | `#/quiz/<lessonId>` | quiz.js | S2 placeholder |
| Lesson done page | `#/complete/<lessonId>` | complete.js | S2 placeholder |
| Camera practice | `#/practice/<signId>?next=<encoded address>` | practice.js | S3 placeholder |
| Record yourself | `#/record/<signId>` | record.js | S3 placeholder |
| Interpret | `#/interpret` | interpret.js | S4 placeholder |
| Speak to sign | `#/speak` | speak.js | S4 placeholder |
| Face to face | `#/facetoface` | facetoface.js | S4 placeholder |
| Dictionary | `#/dictionary` | dictionary.js | S5 placeholder |
| One sign | `#/sign/<signId>` | sign.js | S5 placeholder |
| You | `#/you` | you.js | S5 placeholder |
| How it works | `#/limits` | limits.js | S5 placeholder |

An unknown route goes to `#/`. The lesson's "Try it on camera" button opens
`#/practice/<signId>?next=%23%2Flesson%2Fl1%2F1`. Practice must send the learner back to `ctx.query.get('next')`.

## Shape of a module

```js
import { shell, player } from '../ui/kit.js';

export const meta = { title: 'Dictionary', tab: 'dictionary' };  // title may be a function (ctx) => string

export function render(ctx) {          // may be async; returns an HTML string
  return shell(ctx, { tab: 'dictionary', title: 'Dictionary', body: '...' });
}

export function mount(root, ctx) {     // optional: add listeners after render; return a cleanup function
  const onClick = (e) => { /* ... */ };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
```

After each render the router wires every clip player, scrolls to the top and moves focus to the first `h1`. Every page
needs exactly one `h1` (`shell` makes one from `title`; focus pages write their own, or a `.sr` one).

To re-render the same address after a state change, call
`window.dispatchEvent(new HashChangeEvent('hashchange'))`. lesson.js does this after an answer.

## ctx

| Field | What it is |
|---|---|
| `ctx.data.signs` / `byId` | the 30 rows of `js/data/signs.json`; `byId.water` is one row |
| `ctx.data.lessons` / `lessonById` / `units` / `categories` | from `js/data/lessons.json` |
| `ctx.data.cameraSigns` / `cameraCount` / `total` | camera-checked signs and the counts, from the data: a sign counts only if it has templates and a calibrated limit (otherwise `check` becomes `'watch'` and `plannedCheck` keeps `'camera'`). **Never type a count** |
| `ctx.data.people` / `examples` | who recorded the examples (distinct `person` values) and how many; say "from N people" only when N >= 2 |
| `ctx.progress` | the store in `js/engine/progress.js`: `read`, `markLearned` (covered), `markShown` (checked: quiz right or camera Got it), `setResult(id, band)`, `addMinutes`, `touchStreak`, `streakNow`, `minutesOn`, `week`, `toPractise`, `hasUnsaved`, `reset` |
| `ctx.today` | `"YYYY-MM-DD"` local day |
| `ctx.name`, `ctx.params`, `ctx.query` | route name, path parts, `URLSearchParams` |
| `ctx.go(hash)` | navigate |

A sign row has `id, word, hindi, category, clip, poster, source, hands, moving, camera, check ("camera" | "watch"),
aliases, notes {hand, where, movement, face|null}, credit`, and `label` (where the clip's burned-in word sits).

## Kit (`js/ui/kit.js`)

| Part | Use |
|---|---|
| `shell(ctx, {tab, title, body, right?, back?, narrow?})` | main frame: sidebar on laptop, tab bar on phone, title row |
| `focus({pct, body, foot, footClass?, close?, streak})` | lesson frame: close, progress bar, streak, sticky footer (`footClass` `good` or `bad`) |
| `player(sign, {cap?, extra?, autoplay?, hideLabel?})` | the clip with Play again and Slow (0.5x). Use `hideLabel: true` wherever the learner must guess the sign: it covers the word ISLRTC burns into the clip |
| `thumb(sign)`, `signcard(sign)`, `signRow(sign, href, tagHtml)` | poster picture, grid card (links to `#/sign/<id>`), list row |
| `checkTag(sign)`, `bandTag(band)`, `BAND`, `bands(band)` | "Camera check" or "Watch only" tag; Got it / Close / Try again tags and the three-band meter |
| `notes(sign)`, `note(icon, k, v)`, `NOTES_SOURCE` | hand notes and the line that says a deaf signer has not checked them |
| `check(ok, text, hint)` | one row of a camera checklist |
| `week(days)`, `streakPill(n)` | week dots (from `progress.week(today)`) and the streak pill |
| `emptyState({icon, title, text, action})`, `loadingState(heights)`, `errorState({title, text, href})` | the three states |
| `placeholder(what, lane)` | the plain "being built" state these placeholders use. Delete it when you fill a screen |
| `ic(name)`, `P` | icons: x check right left search play user mic volume camera replay flip flame book lock star arrow keyboard alert talk hand info move pin smile shield plus copy slow tool |
| `esc`, `andList`, `plural` | text helpers. Always `esc()` data you put into HTML |

CSS classes come from `css/base.css` (tokens, frame, parts) and `css/screens.css` (per-screen layout), ported from
`docs/targets-src/`. Match the pictures in `docs/targets/`; do not add new colours or radii.
