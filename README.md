# AIRBAND AI

Turn your hand movements into music. Point a camera at your hand, pick guitar or ukulele, and strum in the air — no music theory, no experience, no setup required.

This build implements the **core user journey** and the **production-quality foundations** (error recovery, performance-conscious architecture, accessibility basics, testing) from the AIRBAND AI specification. It is a real, working app, not a mockup — see "What's implemented" below for exactly what that covers, and "Roadmap" for what's intentionally deferred.

For a line-by-line, evidence-based inventory of exactly what's real vs. missing (checked by reading the code, not from memory), see **[`CORE_AUDIT.md`](./CORE_AUDIT.md)**. Short version: camera → hand → gesture → guitar is real and working (real MediaPipe landmarks, real trajectory-based strum/fist/pinch/open-palm detection, real Tone.js audio). Microphone → singing → musical analysis → AI-inferred guitar accompaniment does not exist yet — zero pitch/key/tempo/harmony code anywhere in the tree. That's the single biggest item in the roadmap below.

## Quick start

```bash
npm install
npm run dev       # http://localhost:5173
```

Other scripts:

```bash
npm run typecheck   # tsc, no emit
npm run lint         # oxlint
npm run test         # unit tests (vitest)
npm run test:watch   # unit tests, watch mode
npm run e2e           # end-to-end journey tests (Playwright, real browser)
npm run build         # production build
npm run preview       # serve the production build locally
```

`npm run e2e` needs a Chromium binary. It drives the app with a synthetic
(fake) camera and microphone, so it exercises the real permission and
device-readiness flow rather than a mock.

## The golden path

Welcome → camera check → microphone check → pick guitar or ukulele → tap to
start sound → strum → hear music → celebration → main stage. Every screen
has exactly one primary action, and every camera/microphone/audio failure
shows a plain-language explanation with a way forward — never a blank
screen or a raw error code.

## Architecture, and why

- **React + TypeScript + Vite + Tailwind v4.** Conventional, fast dev loop, small production bundle.
- **Zustand for app state — but only discrete, human-scale state.** Onboarding stage, readiness flags, the occasional strum event. Per-frame camera/hand-landmark data never touches this store or React state at all; it flows through refs and is drawn straight to a `<canvas>` (`src/vision/useHandTracking.ts`). This is the direct answer to spec section 11 ("camera frame → React state update → entire UI rerender" is exactly what *not* to do).
- **Tone.js for audio, scheduled off its audio clock, not `setTimeout`.** A "strum" fires each string's note with a small clock-accurate stagger (`src/audio/AudioEngine.ts`), so it feels like a real strum instead of a chord stabbed all at once.
- **Synthesized instrument voices, not sample libraries.** Zero audio assets to download means the first sound plays with nothing fetched over the network, and the instrument still works offline.
- **MediaPipe Tasks Vision (`HandLandmarker`) for hand tracking**, loaded with a dynamic `import()` inside `HandTracker.init()` — the ~150 KB vision bundle is not part of the initial page load; it only downloads once a screen actually starts tracking a hand (spec sections 8–10).
- **Code-split screens.** `App.tsx` only ships `WelcomeScreen` eagerly; everything past it is `React.lazy`.
- **Pure, framework-free gesture logic.** `src/vision/strumDetector.ts` (trajectory: velocity + cooldown, for strum up/down) and `src/vision/poseClassifier.ts` (geometry: finger-curl and thumb/index distance, for fist/open-palm/pinch) take real landmark data — no DOM, no camera, no React — so both are fully unit-tested without mocking a camera. `src/vision/gestureEngine.ts` unifies them into one typed `GestureEvent` stream per hand (left and right tracked independently).
- **A real developer debug page** at `/?debug=1` (`src/screens/DebugScreen.tsx`): live camera/mic/hand/gesture/FPS state, and every field with no real implementation behind it (pitch, key, BPM, inferred chord) renders the literal text "Not implemented" instead of a fabricated number.
- **Every device/permission failure goes through one translator** (`src/lib/deviceErrors.ts`) that turns a raw `DOMException` into a title, a plain-language message, and named recovery actions, consumed by one shared `<RecoverablePrompt>` component.
- **`<ErrorBoundary subsystem="...">` wraps camera/hand-tracking regions**, so a crash in that subsystem shows "Hand tracking stopped. [Restart Hand Tracking]" instead of taking down the app (spec section 57).
- **State communicated by icon + text + color together** (`<StatusBadge>`), never color alone (spec section 41).

## What's implemented

Mapped to the spec's section numbers:

- **Core user journey** (3): the full onboarding flow through first strum and celebration.
- **Child-friendly UX / one primary action per screen / visual language** (4–6): plain-language copy throughout, one obvious primary button per screen, large touch targets, `More options` hides secondary controls (instrument switch, performance mode) on the main stage.
- **Never leave the user confused / loading experience** (7–8): every camera/mic/hand-tracking failure state has friendly copy and a retry action; loading states are always a spinner *plus* a sentence.
- **Startup priority / performance budget discipline** (9–10): UI renders first; camera starts on the camera-check screen; the hand-tracking model and Tone.js are dynamically imported only when needed.
- **Main-thread-friendly camera loop** (11–12): the vision `requestAnimationFrame` loop is decoupled from React re-renders.
- **Audio scheduler, not `setTimeout`** (13).
- **Configurable camera quality / performance modes** (14–15): `auto` / `balanced` / `performance` map to capture resolution and hand-tracking processing FPS (`src/vision/camera.ts`, `src/vision/HandTracker.ts`).
- **Resource cleanup** (16): camera and microphone streams always stop every track on unmount/retry; the hand-tracking model is `close()`d; the audio voice is disposed when switching instruments.
- **Camera / microphone / audio error recovery** (17–19): dedicated recoverable-error UI at each of the three checks, including the "tap anywhere to start sound" AudioContext-resume flow.
- **Offline-capable core** (20): hand tracking, gesture recognition, and both instruments' audio are synthesized locally — nothing about making a sound requires a network round trip once the app and the hand-tracking model have loaded once. (The hand-tracking *model* itself is still fetched from a CDN on first use — see Roadmap.)
- **Beginner mode as default** (21): the only mode implemented; `uxMode` exists in the store for Guided/Expert to build on.
- **Universal help button + searchable help** (24, 43): present on every screen, with a small seeded topic set in `src/content/help.ts`.
- **Guitar vs. ukulele, chord library, beginner progression** (31, 35, 36): six guitar chords and four ukulele chords with beginner-friendly descriptions and difficulty ratings; a four-chord beginner progression the main stage cycles through as you strum.
- **Child-safe, encouraging language** (40): "Great! I can see you!", "You did it!" — no "error", "invalid", or "failure" anywhere in user-facing copy.
- **Accessible visual feedback** (41), **reduced motion** (55): status is never color-only; a global `prefers-reduced-motion` rule collapses animation/transition durations.
- **Progress system seed** (46): five achievements tracked in the store (first strum, first chord, first song, first performance, first ukulele song); no UI surface for them yet (see Roadmap).
- **Structured client-side logging** (56): `src/lib/errorLog.ts` — component, severity, timestamp, safe context only; never raw audio/video.
- **Crash recovery per subsystem** (57): `<ErrorBoundary>` around the camera/hand-tracking region.
- **Feature flags** (58): `src/lib/featureFlags.ts`, all off, for the four experimental systems the spec names.
- **Testing** (52–53, 59): 30 unit tests (chord library, help search, strum/pose/gesture-engine logic) plus 5 Playwright end-to-end tests that drive a real production build with a synthetic camera/microphone — through the full onboarding journey, and through the debug page, including an assertion that every not-yet-implemented field says so rather than showing a fake value. Typecheck, lint, unit tests, build, and e2e all pass — see `npm run` scripts above.

## ACOUSTIC_GUITAR_LOOP_LIBRARY

`src/loops/` is AIRBAND's master acoustic-guitar performance vocabulary: 222 original, chord-agnostic rhythm/technique patterns (strumming, fingerstyle, arpeggio, bass+chord, muted/percussive, syncopated) spanning 4/4, 3/4, 6/8, and 12/8, plus dedicated families for song sections, transitions, fills, and turnarounds. It's the foundation the real-time singer-mode pipeline (see Roadmap below) will call into once it exists — the loop-selection and gesture-integration *logic* is built now, ahead of the DSP that will drive it live.

- **Text notation for humans, structured events for software** (spec section 9): every loop's `notation` (and `fingers`/`strings` for fingerstyle) is compiled at data-definition time into precisely-timed `PatternEvent[]` — see the notation guide at the top of `src/loops/notation.ts`. An invalid or mismatched pattern throws immediately, so bad data fails a test rather than failing silently during a performance.
- **Loops are chord-agnostic** (spec section 31): a pattern says *when* to play; `resolveBassString()` in `notation.ts` resolves *which* open string a bass note is from the current chord's root, and arpeggio string numbers (6=low E..1=high E) are meant to be mapped to real pitches by the chord-voicing system at render time.
- **`src/loops/selector.ts`** implements `LoopSelector` (ranked candidate scoring against tempo/section/energy/vocal-density/genre/instrument/difficulty), vocal-density-aware density rules (spec section 27), beginner/advanced mode filters, boundary-aware switch-point calculation (never mid-beat), a crossfade-duration recommendation, seeded/deterministic humanization, and the gesture → performance-action mapping for Hybrid mode.
- **`src/loops/index.ts`** exports the aggregated `ACOUSTIC_GUITAR_LOOP_LIBRARY` array plus `getLoopById`/`getLoopsByCategory`/`getLoopsByFamily`/`searchLoops` lookup helpers (spec section 48).
- **504 unit tests** (`src/loops/*.test.ts`) validate every loop's metadata ranges/enums, every compiled event, library size and category/meter/technique coverage, absence of meaningless duplicates, and the selector/notation logic itself.
- Not yet built: an audio-preview UI (spec section 47) and the live SingerAnalyzer/HarmonyEngine/ArrangementEngine pipeline that would call `selectLoops()` from a real microphone signal — see Roadmap.

## Roadmap (explicitly not in this build)

This is a from-scratch first build of a specification describing a full AI music-education platform. The items below are real, scoped work — not vague future intentions:

- **Guided Mode and Expert Mode** (22–23): only Beginner Mode's screens exist; the `uxMode` field and chord/settings data model are already shaped to support them.
- **The full AIRBAND GUIDE** (25–30, 34, 48): 20-section interactive learning center, interactive guitar-parts diagram, interactive fretboard, string-by-string audio guide, chord-transition trainer, full strumming-pattern trainer with gesture grading. `src/content/help.ts` is the seed to build this content into.
- **Real-time singer mode** (37–39): pitch/key detection from the microphone and automatic chord-following accompaniment. This is a substantial DSP feature (pitch tracking, key estimation, harmonic inference) that needs its own design pass; `featureFlags.REALTIME_HARMONY_EXPERIMENTAL` is reserved for it. The performance vocabulary and selection logic it will drive already exist — see `src/loops/` (ACOUSTIC_GUITAR_LOOP_LIBRARY) above.
- **Song library** (36): no songs beyond the built-in beginner progression; needs a content format and a picker UI.
- **Progress system UI** (46) and **Quick Start / 2-minute tour** (47): the achievement data model exists; no visible progress screen yet.
- **Full accessibility pass** (54): keyboard navigation and focus states work for the built screens; a full screen-reader labeling and audit pass hasn't been done.
- **Self-hosting the MediaPipe WASM runtime**: the hand-tracking *code* is already lazy-loaded from this app's own bundle, but `HandTracker.ts` currently fetches MediaPipe's WASM binaries and the hand-landmark model from `jsdelivr`/Google's CDN on first use. The npm package already vendors the WASM files locally (`node_modules/@mediapipe/tasks-vision/wasm`, ~35 MB uncompressed for all variants); copying them into `public/` and pointing `WASM_BASE` at the app's own origin would remove the CDN dependency entirely — worth doing before shipping to networks with restrictive firewalls. The model `.task` file is a separate ~7 MB binary asset that would need its own caching story (e.g. the Cache Storage API) for true offline support.
- **Developer System Health Check** (60): no self-test screen yet.
- **Full Windows/Chrome/Edge resolution test matrix** (52): the e2e suite covers the one journey most likely to break (first launch), not the full device/resolution/network matrix.
- **Guided troubleshooting assistant** (44) and **contextual coach** (49): today's error states are all specific and actionable, but there's no diagnostic flow that checks multiple subsystems in sequence.

## Project layout

```
src/
  types.ts                Shared domain types (kept dependency-free on purpose)
  state/appStore.ts        Zustand store — discrete state only, see Architecture above
  content/                 Chord library, help topics (pure data + pure functions)
  loops/                   ACOUSTIC_GUITAR_LOOP_LIBRARY: pattern notation compiler, 222 loops, LoopSelector
  audio/                   AudioEngine (Tone.js), microphone check + level meter
  vision/                  Camera lifecycle, HandTracker (MediaPipe), strum detector, React hooks
  components/               Shared UI: buttons, StatusBadge, HelpModal, ErrorBoundary, CameraPreview
  screens/                  One file per onboarding/main-stage screen
  lib/                       Error logging, feature flags, device-error translation
e2e/                        Playwright end-to-end journey tests
```
