# Curriculum Map for UC Student Portal

A Chrome extension for University of the Cordilleras students. It reads your curriculum and residency evaluation from the student portal and shows:

- the prerequisite graph
- the longest chain
- your projected finishing term
- what failing any subject costs, and which subjects to petition or cross-enroll in to recover

Not affiliated with the University of the Cordilleras.

## Develop

```sh
pnpm install
pnpm dev          # Chrome with the extension loaded, reloads on change
pnpm test         # parser, planner, layout and links-file tests
pnpm compile      # type-check
pnpm build        # production build in .output/chrome-mv3
pnpm zip          # store upload package in .output/
```

To try a build in your own Chrome:

1. Run `pnpm build`.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click **Load unpacked** and choose `.output/chrome-mv3`.

## How it works

- **Content scripts** ([src/entrypoints/](src/entrypoints/)) run only on the portal's curriculum, residency evaluation and menu pages. They parse each page and save the result to `chrome.storage.local`. The menu script also fetches the residency evaluation page the menu links to, so students don't have to open it.
- **Core** ([src/core/](src/core/)) is plain TypeScript with no browser APIs:
  - parsers for each page
  - the prerequisite graph
  - the term-by-term planner: offerings, failure impact, petitions, retake options
  - what-if scenarios
  - the graph layout
  - the shareable links file format
- **Map page** ([src/entrypoints/app/](src/entrypoints/app/), opened in a tab from the toolbar icon) is React with React Flow for the graph.

Test fixtures in [tests/fixtures/](tests/fixtures/) are saved portal pages with the student's name and ID replaced.

### Data flow

The pieces never call each other directly. `chrome.storage.local` sits in the middle: content scripts write to it, the map page reads it, and the map page's own edits go back into it. Every write fires `storage.onChanged`, and the map page recomputes everything from the new data.

```mermaid
flowchart LR
  subgraph Portal["Student portal tabs"]
    CP[Curriculum page]
    EP[Residency evaluation page]
    MP[Menu page]
  end

  subgraph CS["Content scripts"]
    CC[curriculum.content.ts]
    EC[evaluation.content.ts]
    MC[menu.content.ts]
  end

  S[("chrome.storage.local<br/>lib/storage.ts")]

  subgraph App["Map page: app.html, React"]
    A["App.tsx<br/>readStore, onStoreChanged"]
    U[useAnalysis]
    V["CurriculumGraph, Overview,<br/>SubjectDetails"]
  end

  BG[background.ts]

  CP --> CC
  EP --> EC
  MP --> MC
  CC -- "parseCurriculum" --> S
  EC -- "parseEvaluation" --> S
  MC -- "parseCurrentTerm" --> S
  S -- "read, then re-read on every change" --> A
  A --> U --> V
  V -- "user edits: links, what-ifs,<br/>petitions toggle, theme" --> S
  BG -- "toolbar click opens or focuses the tab" --> App
```

### What the map page computes

[useAnalysis](src/entrypoints/app/useAnalysis.ts) turns the stored data for the active program into one `Analysis` object, and every view reads from that. It reruns only when its inputs change.

```mermaid
flowchart TD
  C[Curriculum] --> BG
  L["User links: added, removed"] --> BG
  BG["buildGraph<br/>graph.ts"] --> G[Graph]

  E[Evaluation] --> BS
  O[What-if overrides] --> BS
  T[Current term] --> BS
  G --> BS["buildScenario<br/>scenario.ts"]
  BS --> PO[PlanOptions]

  G --> LC["longestChain<br/>graph.ts"]
  PO --> PL["plan<br/>plan.ts"]
  PO --> FI["failImpact<br/>plan.ts"]
  PO --> RP["recoveryPetitions<br/>plan.ts"]
  P[Petitions toggle] --> FI
  P --> RP

  LC --> AN[Analysis]
  PL --> AN
  FI --> AN
  RP --> AN
  AN --> Views["Graph view, Overview, Subject details"]
```

The graph view lays out the nodes with [layoutGraph](src/core/layout.ts) on the portal's prerequisites only. Because of that, adding or removing a link doesn't shuffle the subjects around.

### Core modules

Arrows point from a module to the modules it imports. Everything also imports [types.ts](src/core/types.ts), which is left out of the diagram.

```mermaid
flowchart BT
  mNormalize[normalize.ts]
  mParseCurriculum[parseCurriculum.ts] --> mNormalize
  mParseEvaluation[parseEvaluation.ts] --> mParseCurriculum
  mParseEvaluation --> mNormalize
  mCurrentTerm[currentTerm.ts] --> mNormalize

  mGraph[graph.ts]
  mPlan[plan.ts] --> mGraph
  mScenario[scenario.ts] --> mGraph
  mScenario --> mPlan
  mLayout[layout.ts] --> mGraph
  mLinksFile[linksFile.ts] --> mGraph
  mLinksFile --> mNormalize

  mTerms[terms.ts]
```

- **Reading the portal:** `parseCurriculum`, `parseEvaluation` and `currentTerm` turn portal HTML into `Curriculum`, `Evaluation` and `CurrentTerm`. `normalize` cleans up codes and text.
- **Structure:** `graph` holds the prerequisite graph (who requires whom, ancestors, cycles, the longest chain).
- **Scheduling:** `plan` places each subject in a term and answers what-if-I-fail questions. `scenario` combines your real progress with what-ifs into `PlanOptions` for it.
- **Display and sharing:** `layout` positions nodes, `terms` turns term numbers into labels, and `linksFile` imports and exports your link changes.

## Chrome Web Store

Listing text, privacy policy, icons, screenshots and promo tile are in [chrome-web-store/](chrome-web-store/).

## Website

[site/](site/) is the extension's homepage and privacy policy, built with Astro and published at [docs.jmrecondo.com/uc-curriculum-map](https://docs.jmrecondo.com/uc-curriculum-map/). The privacy page renders [chrome-web-store/PRIVACY.md](chrome-web-store/PRIVACY.md) and the home page uses the store screenshots, so there is one copy of each.

```sh
pnpm --filter site dev     # local preview with hot reload
pnpm --filter site build   # static build in site/dist
```

Pushing to `main` deploys it to GitHub Pages ([.github/workflows/site.yml](.github/workflows/site.yml)).

The `store` in [site/src/links.ts](site/src/links.ts) is the listing URL in the Chrome Web Store. Once set, the home page shows **Add to Chrome**.

## License

[MIT](LICENSE)
