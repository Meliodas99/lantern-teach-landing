# Screenshots

All 15 slots are **filled** with real screenshots captured 2026-08-06 from both apps
running locally. Drop a replacement in with the same filename and redeploy — the HTML
never needs editing.

**v2 additions (2026-08-07):** vignette crops cut from the full-res captures for the
bento/detail sections, plus the social-preview cards:

| File | What it is | Used on |
|---|---|---|
| `crop-question.png` | Question 1 card from the Electricity worksheet | teach bento |
| `crop-mix.png` | Difficulty-mix + refine panel (worksheet right rail) | teach bento |
| `crop-objectives.png` | Framework-objectives card from a lesson plan | teach bento |
| `crop-answer.png` | Chat Q&A with book figure + "From your book" chip | tutor safety |
| `crop-rings.png` | Subject mastery rings from Progress | tutor grown-ups (floating card) |
| `og-teach.png` / `og-tutor.png` | 1200×630 social cards (PIL-composed: headline + tilted shot) | link previews |

**v3 addition (2026-08-09):** the book's own page, not a screenshot of the app.

| File | What it is | Used on |
|---|---|---|
| `book-volcano.jpg` | Cambridge Grade 4 Science p.88 ("How do volcanoes affect people?"), cropped to the chapter tab → the Question and resized to 880px. Cut from `shiksha-ai/assets/extracted/library/grade4/science/page_0088.jpg`. The tutor walkthrough's Read scene positions its highlighter in % of **this crop** — re-crop it and those percentages in `tutor/index.html` have to be re-measured. | tutor walkthrough, step 02 |

```bash
cd ~/lantern-teach-landing && vercel deploy --prod --yes
```

## What's here

| File | Screen | Size |
|---|---|---|
| `teach-home.png` | Home — stat pills, recent lessons/papers | 1600×960 (16:9.6) |
| `teach-planner.png` | A real lesson plan — framework objectives, intentions, success criteria | 1600×1000 |
| `teach-worksheets.png` | "Unit 6 Electricity" worksheet — difficulty mix + refine panel | 1600×1000 |
| `teach-grader.png` | Grading — assessment picker + scan drop zone | 1600×1000 |
| `teach-reports.png` | Class overview — roster, 3-step path, home-practice link | 1600×1000 |
| `teach-ask.png` | Ask Lantern copilot dock, open on Home | 1600×1000 |
| `teach-link.png` | The "Practice at home" card, composited on a 2:1 cream banner | 2400×1200 |
| `tutor-chat.png` | Chat — question, grounded answer, real book figure, citation | 1600×960 |
| `tutor-chat-2.png` | Chat empty state — starter chips seeded from progress | 1600×1000 |
| `tutor-library.png` | Library — 2 coursebooks + 9 illustrated stories | 1600×1000 |
| `tutor-stories.png` | A story lesson mid-branch, on a real question | 1600×1000 |
| `tutor-practice.png` | Practice builder — modes, difficulty, length | 1600×1000 |
| `tutor-map.png` | Oli's map — three lanes + the detail panel | 1600×1000 |
| `tutor-progress.png` | Grown-up view — fortnight summary, subject rings | 1600×1000 |
| `tutor-pip.png` | Pip in the storybook world | 1600×1000 |

Compressed with sharp (palette PNG, q88): 5.17 MB → 1.72 MB total.

## Two edits made to what the apps rendered

Both are redactions of things that shouldn't be on a public page — no product
behaviour was faked:

- **`teach-reports.png`** — the live class join code was replaced with `••••••••`.
  That code lets a parent link a child to that class; it must not be published.
- **`tutor-pip.png`** — the `.avatar-memstrip` row was hidden. It was showing leftover
  manual-test questions ("hey hi how", "how are you").

## Known gaps

- **`teach-reports.png` shows empty attainment states** ("nothing marked yet",
  "Attainment appears here once work is marked in Grading"). The demo teacher account
  has 0 marked assessments, so no screenshot of that account can show objective bands.
  Re-shoot from an account with marked work to fix. Everything else on that page — the
  roster, the three-step path, "1 of 1 connected" home practice — is real.
- **`teach-grader.png` is the upload screen**, not a paper mid-marking, for the same
  reason: nothing has been marked on this account.
- **No `og-teach.png` / `og-tutor.png`** (1200×630 social cards), so link previews have
  no image. Both pages reference them; add the files and previews start working.

## Re-capturing

Both apps are gated behind a login. The recipe that worked:

1. `cd ~/personal/lantern-teach-ui && LANTERN_TEACH_API_URL=https://lantern-teach.fly.dev npx next dev -p 3100`
   (uses the live Fly backend — no need to run the Python teacher API).
2. Tutor backend: `set -a; source .env; set +a` then
   `venv/bin/uvicorn tutor_api.server:app --app-dir src --port 8000` in `~/personal/shiksha-ai`
   (~60s warm-up while it loads the BGE embedding model; `/api/health` returns
   `{"ok":false,"warming":true}` until ready).
3. Tutor frontend: `cd ~/personal/shiksha-ai-web && npx next dev -p 3200`.
4. Launch Chrome with `--remote-debugging-port=9222 --user-data-dir=<profile>`, sign in
   by hand, then drive that session with
   `chromium.connectOverCDP('http://localhost:9222')`.

Gotchas: pass `animations: 'disabled'` to every `screenshot()` or it times out waiting
for a stable frame; the `/avatar` page never reaches `networkidle`, so use
`domcontentloaded` + a long fixed wait; size the viewport to the slot's exact ratio so
`object-fit: cover` has nothing to crop.

---

# v3 — real generated documents (2026-08-07)

The `/samples` and `/docs` folders hold the **actual output of the app**, not screenshots
of it — the educam.in pattern of showing the paper a teacher walks away with.

| Path | What it is |
|---|---|
| `samples/lantern-worksheet.pdf` | 9-page generated worksheet, Science Stage 4 Unit 1, with colour figures and the teacher answer key on p9 |
| `samples/lantern-lesson-plan.pdf` | 2-page generated lesson plan, Science Stage 4 Unit 6 |
| `docs/ws-1..3.png` | Worksheet pages chosen for the fanned stack (animals / skeleton / children) |
| `docs/key-1..2.png` | Answer-key page + a question page behind it |
| `docs/plan-1..2.png` | Both lesson-plan pages |

## How the documents were produced

1. Generated a worksheet in the app with the teacher prompt steering the figures:
   *"include at least five picture-based questions, each with a bright, full-colour
   illustrated diagram — colourful animals, plants, minibeasts and habitats drawn in a
   friendly, modern children's textbook style"*. This is the lever: the per-question
   `dalle_prompt` is written by the model, and the free-text teacher prompt shapes it.
   Generation took ~5 minutes for 12 questions with 5 generated figures.
2. Export in the app is a **print of `content.html`**, not a server-side PDF. So: open
   the doc, click Export/Download, and read the `srcdoc` of the preview iframe — that
   string is the whole self-contained document (images inline as data URIs, ~1.3 MB).
3. Render it to PDF in **headless** Chrome (`page.pdf()` refuses to run in headed Chrome):
   `setContent` → wait for every image to `decode()` → `emulateMedia('print')` →
   `pdf({ preferCSSPageSize: true })`. **Without the explicit decode wait the figures
   come out blank**, and the document sets its own `@page` margins so don't add your own.
4. Rasterise pages with PyMuPDF at 2× for the paper stacks.

## Name in screenshots

The demo account is "Test Teacher". Before capturing, the greeting and account chip are
DOM-patched to a realistic name (Eleanor Hayes) — a display-name substitution only, no
product behaviour is altered. The rail avatar still reads "TT" but is illegible at the
size it renders on the page.

---

# v4 note — `teach-worksheets.png`

This shot was briefly overwritten with an app error screen ("Couldn't reach the server")
when the dev server was reaped mid-capture. It has been restored from the original good
capture, and the account chip was **pixel-transplanted** from `teach-home.png` so it reads
"Eleanor Hayes" rather than "Test Teacher" — the two captures share identical app chrome at
the same 1600px width, so the paste is seamless. Same class of display-name substitution as
the DOM patch described above; no product behaviour is misrepresented.

Note the demo app's login is a **session cookie** — it does not survive a browser restart,
so any re-capture needs a fresh manual sign-in at `localhost:3100`.
