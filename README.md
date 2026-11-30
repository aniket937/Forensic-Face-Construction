# Forensic Face Reconstruction & Identification System

# Introduction
The Forensic Face Reconstruction and Identification System is designed to assist police officers by digitally reconstructing suspect faces from witness descriptions and supporting future face matching capabilities

Frontend for a forensic reconstruction platform used by law enforcement to turn
a witness account into a usable facial likeness within the same session.

# System Workflow

Officer Login
      ↓
Case Registration
      ↓
Witness Description
(Text/Voice)
      ↓
Description Processing
      ↓
Facial Feature Extraction
      ↓
3D Face Reconstruction
      ↓
Review & Corrections
      ↓
Finalize & Save

# Objectives

1) To develop an AI-assisted system that reconstructs realistic 3D facial models from structured witness descriptions to support criminal investigations.

2) To provide law enforcement officers with an intuitive platform for collecting, processing, and managing witness statements and investigation details digitally.

3) To automate the facial feature extraction and reconstruction process, reducing dependence on manual forensic sketching and improving reconstruction consistency.

4) To build a scalable and secure architecture that supports future integration of AI-based face recognition, criminal database matching, and advanced forensic analytics.

5) To enhance the efficiency and accuracy of suspect identification by generating realistic facial reconstructions that assist investigators in narrowing down potential suspects.

# Major Challenges

1) Accurate Witness Descriptions – Witnesses may forget or inaccurately describe facial features, affecting reconstruction quality.
2) Natural Language Understanding – Converting free-text or voice descriptions into precise facial attributes is a challenging NLP task.
3) Realistic 3D Face Generation – Combining multiple facial attributes into a natural-looking and anatomically correct 3D face without distortions.
4) Limited Training Data – There is no large public dataset that directly maps witness descriptions to corresponding 3D facial models, requiring custom dataset creation.
5) High Computational Requirements – Training deep learning models for face reconstruction and recognition requires high-performance CUDA-enabled GPUs.
6) Attribute Ambiguity – Terms like "medium nose" or "sharp jawline" can be interpreted differently by different people, making standardized reconstruction difficult.
7) Scalability and Future Integration – Designing a modular architecture that supports future AI models, criminal databases, and real-time face matching without major redesign.
8) Privacy and Security – Protecting sensitive case information, witness details, and generated facial data through secure authentication and data handling.

# Need in System 

There is a need for a Forensic Face Reconstruction and Identification System because traditional suspect-sketch methods can be time-consuming and depend heavily on the availability and skill of forensic artists. Witnesses may remember different facial features but may find it difficult to communicate them precisely. Our system aims to provide police officers with a digital, structured, and interactive method to record witness descriptions and convert those descriptions into a realistic facial reconstruction. This can help investigators visualize and document a potential suspect more efficiently, while also providing a foundation for future AI-based facial identification and matching.


# Technical Specification

The proposed system is being developed using a modern AI and full-stack technology stack. The frontend is built with React.js, TypeScript, and Tailwind CSS to provide an interactive and responsive user interface, while FastAPI serves as the backend framework for high-performance API development. PostgreSQL is used for structured data management, and JWT ensures secure authentication. The AI pipeline is developed using PyTorch along with computer vision libraries such as OpenCV, MTCNN, ArcFace (InsightFace), and MediaPipe for facial feature detection, embedding generation, and future face recognition capabilities. Three.js, React Three Fiber, and Blender are utilized for realistic 3D facial reconstruction and visualization. Additional technologies including Axios, Zustand, Git, and GitHub support efficient API communication, state management, and version control, enabling the development of a scalable, secure, and production-ready forensic face reconstruction system.

**Current phase: frontend only.** There is no backend, database or AI model in
this build, and none is stubbed in a way that would need unpicking later. Every
seam where a service will attach is a single named function behind an interface.

Delivered so far:

1. **Landing page** - the public overview.
2. **Secure portal** - sign-in and the officer dashboard.
3. **Reconstruction workstation** - witness capture, analysis and face assembly.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check, then production bundle
npm run preview  # serve the production build
npm run lint
```

### Tests

Two suites, both runnable without a browser:

```bash
# Generation: geometry, colour, determinism and diversity, 86 assertions
npx esbuild scripts/generation.test.ts --bundle --platform=node --format=esm \
  --alias:@=./src --external:three --outfile=node_modules/.tmp/generation.mjs && \
  node node_modules/.tmp/generation.mjs

# Case registration, 37 assertions
npx esbuild scripts/investigation.test.ts --bundle --platform=node --format=esm \
  --alias:@=./src --outfile=node_modules/.tmp/investigation.test.mjs && \
  node node_modules/.tmp/investigation.test.mjs
```

> Not wired to `npm test` - that would mean editing `package.json`, which is
> gated on your approval. Say the word and it becomes a one-line addition.
> `esbuild` is fetched by `npx` on demand and is **not** a project dependency.

## Stack

| Concern | Choice |
| --- | --- |
| Build | Vite 8 (Rolldown) + React 19 + TypeScript |
| Styling | Tailwind CSS v4, theme-token driven |
| Motion | Framer Motion |
| Icons | Lucide (single icon set - do not add another) |
| 3D | three.js via @react-three/fiber + drei, lazy-loaded |
| Voice | Browser Web Speech API, per attribute. No external service |
| Type | Inter, self-hosted, latin subset |
| Backend (planned) | **FastAPI**. Not Node, not Express. |

Target architecture:

```
React + Vite  →  FastAPI  →  AI engine (future)
```

## Architecture

```
src/
  app/              route table, route shell, auth guard, streaming fallback
  components/
    ui/             design-system primitives - Button, Card, Dialog, TextField, …
    layout/         Navbar, Footer, DashboardLayout, PageTransition, SkipLink
    landing/        one file per landing section
    auth/           sign-in narrative panel and credential card
    dashboard/      sidebar, header, palette, stats, records, timeline
    reconstruction/ structured form, per-field dictation, processing, viewport
    visual/
      head/         the parametric generator: parameters, geometry, scene
      …             ambient backdrop, landmark lattice, particles
    brand/          emblem and wordmark
  content/          page copy and navigation as typed data
  features/
    investigation/  case record types and registration validation
    reconstruction/ traits, prompt builder, service, summary, state machine
  hooks/            parallax, media queries, clock, dictation
  lib/              motion vocabulary, formatting, class joiner, type helpers
  pages/            route entry points (public + dashboard/)
  services/         HTTP transport for the FastAPI backend
  session/          officer session, case session, preferences
  styles/           theme.css (tokens) + global.css (base + composites)
scripts/
  generation.test.ts     determinism and diversity checks
  investigation.test.ts  case registration checks
```

Nothing is loaded from `public/` for the reconstruction. There are no model
assets in the project at all.

### A note on dashes

Officer-facing copy and source comments use plain hyphens throughout. There are
no em or en dashes anywhere in `src/`, `scripts/`, the README or `index.html`,
and the case-registration suite asserts none creep back into the visible
strings.

## Design tokens

`src/styles/theme.css` is the only place a colour, radius, duration, easing or
type scale is defined. Components reference generated utilities
(`text-parchment`, `rounded-card`, `ease-standard`, `px-gutter`) and never raw
hex values.

The palette is deep slate navy with a warm accent - Apple/Palantir restraint
with a luxury brown, not a gaming UI:

| Role | Token | Value |
| --- | --- | --- |
| Background | `void` | `#0F172A` |
| Surface | `raised` | `#1E293B` |
| Card | `elevated` | `#273449` |
| Primary accent | `ember-500` / `brass-500` | `#C08457` |
| Secondary accent | `brass-300` | `#E6C7A5` |
| Highlight | `highlight` | `#F8F3EC` |
| Text | `parchment` | `#FFFFFF` |
| Secondary text | `parchment-mute` | `#CBD5E1` |
| Border | `border` | `#475569` |
| Success / warning / error | `verified` / `caution` / `alert` | `#22C55E` / `#F59E0B` / `#EF4444` |

One Tailwind v4 gotcha worth knowing: `duration-[--my-var]` does **not** wrap in
`var()` - it emits invalid CSS that browsers silently drop. Write
`duration-[var(--my-var)]`, or use the generated named utility where the token
sits in a Tailwind theme namespace (`--radius-*`, `--ease-*`, `--spacing-*`,
`--color-*`, `--text-*`, `--shadow-*`, `--animate-*`). `--duration-*` is *not* a
namespace, which is why durations use the explicit `var()` form.

## Motion

`src/lib/motion.ts` holds every curve, duration and shared variant. Components
compose from it rather than tuning their own values. `MotionConfig
reducedMotion` at the app root makes the whole product honour the OS setting -
and Settings can force it on for officers who cannot change that setting.

## Generation

The head is **generated**, not loaded. There is no base mesh, no GLB, no
template and nothing on disk: `components/visual/head/` sculpts a skull from
about fifty anthropometric parameters every time a description is submitted.

```
40 structured attributes
  -> resolveDescription()   fills gaps with context-aware defaults, hashes an identity
  -> deriveParameters()     maps traits onto anthropometry, plus per-identity variation
  -> createHeadSurface()    a displacement field over a unit sphere
  -> createHeadGeometry()   skull, forehead, orbits, mid-face, mandible, chin, nape
     + neck, shoulders, ears, nose, lips, eyes, brows, hair, beard, spectacles
```

Two influences combine. **Traits** are the dominant signal, so stating a sharp
jawline moves the jaw parameters and nothing else. **Identity** is a hash of the
whole resolved description, applied at low amplitude across every parameter,
which is what stops two similar descriptions collapsing onto the same face.

The result is a closed manifold covering skull, neck and shoulders with both
ears attached, so it reads correctly from any camera angle rather than as a
frontal mask. `OrbitControls` are enabled on the finished model with no polar
limit, so it can be checked from above and below as well as in profile.

### Two things that needed care

**The nose is lofted, not scaled.** Cross-sections are stacked from the nasal
root to the base, each with its own width, forward reach and vertical offset,
which gives a real dorsum narrowing to a tip and alar wings that flare only at
the bottom. It is closed at both ends, and sized by proportion: roughly a sixth
of face height and a fifth of face width. A scaled sphere gets none of that and
reads as a growth. Nostrils are dark recesses seated into the underside rather
than boolean cuts, which would leave an open shell and a rim of back faces.

**Colour fidelity uses Khronos PBR Neutral tone mapping**, not ACES. ACES
desaturates hard on its way to a film response, so a chosen red rendered as
brown. The hair palette is also deliberately lighter and more saturated than a
real swatch: the model is lit from three sides and shown small, and an officer
who picks red has to be able to see red.

Both are asserted rather than eyeballed. `generation.test.ts` checks the nose
against head proportions, verifies it is a closed manifold by counting edge
adjacency, and checks that every hair option maps to a distinct colour with red
actually red-dominant.

### Determinism and diversity

Both are asserted numerically in `scripts/generation.test.ts`, because a
generator can pass a visual review and fail either one silently:

- the same description always produces identical parameters, and whitespace or
  casing never changes identity;
- leaving a field blank reaches the same face as stating its default;
- sixteen individual attribute changes each move the model measurably;
- five distinct descriptions produce five identities with no near-collisions;
- a one-word edit still yields a different person.

### What this is not

It is **not AI**, and it is **not photorealistic**. There is no model and no
backend to host one. This is parametric anthropometric reconstruction, which is
how forensic reconstruction software has historically worked, rendered
flat-shaded and low-poly on purpose: a procedurally-built near-photoreal head
lands in the uncanny valley, and a faceted one reads honestly as a
reconstruction.

When a generation engine exists behind FastAPI, `getReconstructionService()`
switches to it and the structured prompt in `traitPrompt.ts` is what it
receives. No component changes.

## The intake workflow

```
Dashboard -> New Investigation -> Case Information -> Facial Description -> Reconstruction
```

### Case information

`/dashboard/case`. The investigation is registered before any reconstruction
work starts, because a likeness that is not attached to a case is not evidence
of anything.

- **Case ID** is issued by the portal (`CASE-<year>-<sequence>`) and read only.
  It stays focusable and selectable so it can be copied.
- **Investigating officer** is taken from the session rather than typed;
  letting it be edited would break attribution.
- **Witness name** relaxes to optional when the relationship is *Anonymous*.
- Validation reports every outstanding field at once and scrolls to the first.

`/dashboard/witness` is gated on a registered case. The case supplies the
reference and witness line for every reconstruction filed in that session, and
finalising a reconstruction closes the case.

### Facial description

`/dashboard/witness`. Twelve columns: the structured form on five, the viewport
on seven, stacking with the form first below `lg`. The viewport is sticky on a
tall screen so the model stays in view while the officer works down forty
attributes.

Forty labelled fields grouped by region. Closed vocabularies (gender, face
shape, skin tone, eye colour, hair length, expression, ear size and shape) use
an ARIA listbox; everything else is free text with a worked placeholder, so a
witness's own words are not forced into a taxonomy.

**Every field is optional.** A description that leaves gaps still generates a
complete head: unstated attributes resolve to context-aware defaults, and the
summary reports only what the officer actually stated so a default is never
presented as testimony.

#### Voice

Dictation is bound to one attribute at a time. The officer taps the microphone
on the field they are recording and speaks the value, so the description stays
a set of labelled attributes however it was entered.

- Speech **appends** to whatever the field already held, so dictating into a
  partly-typed field extends it rather than replacing it.
- Speech and typing write to the same field, so a dictated value can be
  corrected by hand. Recognition mishears proper nouns, and officers correct
  them.
- Short attributes end on the natural pause. **Overall notes** stays open
  across pauses, because closing mid-sentence on a long remark would be
  useless.
- Selects have no microphone: there is nothing for speech to write into a
  closed vocabulary.
- Generating stops the microphone first, so a description is never analysed
  while speech is still writing into it.

`hooks/useDictation.ts` owns the Web Speech API surface. It is the only file
that would change if dictation moved to a service.

## Routes

| Path | Access | What it is |
| --- | --- | --- |
| `/` | public | Landing page |
| `/login` | public | Secure investigation portal sign-in |
| `/dashboard` | guarded | Shift overview |
| `/dashboard/case` | guarded | Case information, step 1 of the intake |
| `/dashboard/witness` | guarded | Reconstruction workstation, needs a registered case |
| `/dashboard/faces` | guarded | Every reconstruction in the session |
| `/dashboard/settings` | guarded | Preferences, profile, data handling |

`RequireAuth` bounces anonymous visitors to `/login` carrying the path they
wanted. `/dashboard/*` shares one transition group - moving between portal
sections animates the content only, and the shell never remounts.

## Session model

Three providers, in this order (`src/App.tsx`):

- **`PreferencesProvider`** - display settings; also owns `MotionConfig`.
- **`AuthProvider`** - the officer session.
- **`CaseSessionProvider`** - reconstructions and the duty log; seeds from the
  officer, so it must sit inside auth.

Identity and preferences live in `sessionStorage` (a refresh does not sign you
out; closing the tab does). Reconstructions and the duty log are page memory
only. Nothing uses `localStorage`.

The shift opens with three sample records so the dashboard can be evaluated
populated; deleting them all reaches the empty state.

### Signing in

Any valid email with an 8-character passphrase is accepted. The passphrase
`incorrect` always fails, so the rejected state is reachable. The officer
profile is derived from the email - `rajesh.sharma@…` resolves to Inspector
Rajesh Sharma, and any other address resolves deterministically.

## Wiring up FastAPI

Set `VITE_API_BASE_URL` and the frontend switches from the local parser to HTTP.
That is the whole change - no component is touched.

```
POST {VITE_API_BASE_URL}/api/v1/reconstructions/analyse
  body     → AnalysisRequest   { description: string }
  response → AnalysisResponse  { composition, attributes, completeness }
```

Both shapes are in `features/reconstruction/types.ts` and the UI is already
written against them. `getReconstructionService()` picks the implementation;
`services/http.ts` handles base URL, JSON, timeouts and FastAPI's `{ detail }`
error envelope.

Other integration points, in order of likely need:

- **`session/AuthProvider.tsx` → `signIn`** - the only function that decides
  whether credentials are valid.
- **`session/CaseSessionProvider.tsx`** - swap seeded state for fetched state.
  `useCaseSession` is all any component touches.
- **`session/types.ts`** - `Officer`, `Reconstruction`, `ActivityEvent`.
- **`app/routes.ts`** - the route table; every entry is code-split.

## Accessibility

Skip link on every route, a visible brass focus ring on every interactive
element, focus-trapped dialogs that return focus to their trigger, keyboard
navigation through the workflow rail and command palette, real `<input>`
elements behind the custom checkbox and switch, ARIA labelling on sections, live
regions on form and reconstruction progress, and reduced-motion support that can
also be forced on from Settings.

## Known notes

- `npm audit` reports a high-severity advisory on `react-router`. It is an
  RSC-mode CSRF bypass, reachable only through React Server Components with
  server actions. This is a client-only SPA with no server, so it is not
  exploitable here; the available fix is a breaking downgrade for no benefit.
- The `three` chunk is large by nature. It is isolated into its own bundle and
  loaded on demand, so it never affects first paint or the sign-in route.
- Free-text capture was removed when the structured form replaced it. Voice
  remains, rebound to individual attributes rather than to a paragraph. It
  needs Chrome, Edge or Safari; Firefox has no Web Speech API, and the form
  says so rather than showing a microphone that does nothing.

## Anonymous Face Generator Module

An independent, isolated feature allowing authorized officers to generate synthetic 2D human facial approximations from natural language or structured descriptions using the Stability AI Image Core REST API.

### Key Characteristics & Isolation
- **Decoupled from Investigations**: Does not link to cases, FIR registers, witness statements, or suspect files.
- **No Biometric Matching**: Does not perform ArcFace matching, criminal registry searches, or identity recognition.
- **Collision-Safe References**: Server-allocated sequential references formatted as AF-YYYY-XXXXXX (e.g. AF-2026-000001) via atomic MongoDB sequence counters.
- **Dedicated Storage**: High-resolution generated PNG images are streamed directly from MongoDB GridFS through an authorized backend endpoint.

### Workflow & Routes

`
Dashboard ("GENERATE ANONYMOUS FACE" button)
       ?
Page A: /anonymous-faces/:anonymousId/describe
       ? (Generate Face)
Page B: /anonymous-faces/:anonymousId/generating
       ? (Completed)
Page C: /anonymous-faces/:anonymousId/result
`

| Route | Purpose |
| --- | --- |
| /anonymous-faces/:anonymousId/describe | Natural language and structured trait entry with client and server validation. |
| /anonymous-faces/:anonymousId/generating | Polished forensic status indicator tracking actual backend synthesis stages. |
| /anonymous-faces/:anonymousId/result | High-resolution image viewport, trait review, download action, and regeneration. |

### Backend API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | /api/anonymous-faces | Create draft record and allocate sequential reference number (AF-2026-XXXXXX). |
| GET | /api/anonymous-faces/{id} | Retrieve record details and description. |
| PATCH | /api/anonymous-faces/{id} | Save or edit facial description (max 4000 characters). |
| POST | /api/anonymous-faces/{id}/generate | Synthesize 2D face with Stability AI Core, store image in GridFS, update status. |
| GET | /api/anonymous-faces/{id}/result | Fetch generation status, prompt, version count, and metadata. |
| GET | /api/anonymous-faces/{id}/image | Stream binary PNG from GridFS. |
| DELETE | /api/anonymous-faces/{id} | Delete record and remove stored GridFS file. |

### Environment Configuration

Configure STABILITY_API_KEY in the root .env file (never commit .env to Git):

`env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.90e6xgo.mongodb.net/?retryWrites=true&w=majority
DATABASE_NAME=forensic_face
STABILITY_API_KEY=replace_with_your_key
`

In .env.example, keep placeholder only:
`env
STABILITY_API_KEY=replace_with_your_new_key
`

### Running the Services

**1. Start the FastAPI Backend**:
`ash
uvicorn backend.app:app --reload --port 8000
`

**2. Start the Vite Frontend**:
`ash
npm run dev
`

### Automated Testing (Zero-Cost / Mocked)

The automated test suite mocks Stability AI API calls to prevent any billable usage or credit consumption:

`ash
python backend/tests/test_anonymous_faces.py
`

Checks:
- Sequential collision-safe reference number allocation.
- Pydantic description validation (rejects blank/excessive input).
- Prompt builder with forensic parameters and negative prompts.
- Stability AI service error mapping (401 auth, 402 quota, 429 rate limit, timeouts, network).
- API key masking in error messages and logs.
- Draft creation, update, generation, regeneration (version counter increment), GridFS storage, image streaming, and deletion.
