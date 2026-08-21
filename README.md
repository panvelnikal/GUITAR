# AIRBAND AI

Turn your hand movements into music. Point a camera at your hand, pick guitar or ukulele, and strum in the air — no music theory, no experience, no setup required.

This build implements the **core user journey** and the **production-quality foundations** (error recovery, performance-conscious architecture, accessibility basics, testing) from the AIRBAND AI specification. It is a real, working app, not a mockup — see "What's implemented" below for exactly what that covers, and "Roadmap" for what's intentionally deferred.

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
- **Pure, framework-free gesture logic.** `src/vision/strumDetector.ts` takes a stream of `{x, y, z, timestamp}` samples and returns strum events — no DOM, no camera, no React — so it's fully unit-tested (see `strumDetector.test.ts`) without mocking a camera.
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
- **Testing** (52–53, 59): 19 unit tests (chord library, help search, strum-gesture logic) plus 3 Playwright end-to-end tests that drive a real production build with a synthetic camera/microphone through the full onboarding journey. Typecheck, lint, unit tests, build, and e2e all pass — see `npm run` scripts above.

## ACOUSTIC_GUITAR_LOOP_LIBRARY — a playable loop player, not a catalog

`src/loops/` + `src/audio/` + the **Loop Library** screen (reachable from Welcome or Main Stage → "Open Loop Library") together form a real, playable instrument: 222 original, chord-agnostic rhythm/technique patterns (strumming, fingerstyle, arpeggio, bass+chord, muted/percussive, syncopated) spanning 4/4, 3/4, 6/8, and 12/8, every one of them actually audible, tempo-adjustable, and playable over any chord — not a static description of what it *would* sound like.

**Data → sound pipeline** (spec section 3/42): `GuitarLoop.events` (compiled `PatternEvent[]`, see `notation.ts`) → `src/loops/voicing.ts` resolves the active chord symbol to real per-string notes in standard tuning (hand-picked open shapes for the common chords, algorithmic E-/A-shape barre templates for the rest — 30 chords in the selector, all validated) → `src/audio/eventRendering.ts` turns one event + one voicing into "strum these notes" / "pluck this note" / "muted percussive hit" (pure functions, fully unit-tested) → `src/audio/LoopPlayer.ts` schedules every event as **ticks** on `Tone.Transport`/`Tone.Part` (`src/audio/scheduling.ts`) so tempo changes are tempo-elastic with zero pitch shift and zero rescheduling, never `setTimeout` → `src/audio/AudioEngine.ts`'s synthesized guitar voice, noise voice (mutes), and click voice (metronome) actually hit the Web Audio graph.

**What's really playable:**
- Play / pause / stop / restart / next / previous / loop on-off / seek (draggable timeline with musical subdivisions) / volume / mute.
- BPM slider (30–240) and speed presets (0.5x–2x) that change real playback tempo, not a UI timer.
- A 30-chord selector (C through B, sharps, minors, 7ths) plus a chord-progression builder (add/remove/reorder/clear) that advances one chord per bar while playing — the same loop, rendered over whatever chord is active, boundary-aligned so a chord/loop change never lands mid-strum (spec sections 35/40).
- Metronome (on/off, accented downbeat) and 0/1/2-bar count-in, sample-accurately synced to the same Transport.
- A strum visualizer (highlights the live event) and a small animated virtual-guitar-strings SVG, both driven by the actual scheduled events, not a canned animation.
- Library browser with search/filters/category "Play All"/shuffle, a queue, ⭐ favorites, recently-played, and named playlists — favorites/recents/playlists/volume/loop-mode persist locally (`localStorage` via zustand `persist`).
- A non-drag-and-drop **arrangement builder**: pick a loop + chord per song section (intro/verse/pre-chorus/chorus/bridge/outro) and play the whole arrangement in order.
- **Learn mode**: slow-speed playback (0.5x → 1x) with the pattern, chord diagram, and strum visualizer, plus **Practice with camera**, which reuses the existing `HandTracker`/`StrumDetector` to score your real strums against the loop's expected direction sequence (timing/direction/consistency, all computed from actual captured gesture timestamps).
- **Export**: bounces the current loop/progression through `Tone.Offline` and downloads a real 16-bit PCM WAV — the app's own synthesized audio, not a bundled recording.
- **Just Sing**: opens the microphone and runs a real `Tone.Meter` RMS analysis of your singing volume/energy, feeding it into `selectLoops()` (spec sections 38–40) to automatically pick and boundary-aligned-switch loops live as you get quieter or busier. This is honestly scoped — it's real energy-driven selection, **not** full pitch/key/melody detection; that stays the bigger DSP project below.
- **504 unit tests** for the pure logic (`src/loops/*.test.ts`, `src/audio/*.test.ts`) — every loop's metadata/compiled events, the chord-voicing engine against known-correct guitar shapes, tick-accurate scheduling math, event→sound rendering, and the player-store logic (queue/favorites/playlists/progression/play-all ordering) — plus `scripts/verify-loop-player.mjs`, a Playwright script that drives a real Chromium instance against the real dev server, intercepts actual Web Audio parameter automation, and confirms 20 different loops each produce hundreds of real, live synthesis events, that chord/BPM/next/previous all measurably change what's playing, with zero page errors.

## Roadmap (explicitly not in this build)

This is a from-scratch first build of a specification describing a full AI music-education platform. The items below are real, scoped work — not vague future intentions:

- **Guided Mode and Expert Mode** (22–23): only Beginner Mode's screens exist; the `uxMode` field and chord/settings data model are already shaped to support them.
- **The full AIRBAND GUIDE** (25–30, 34, 48): 20-section interactive learning center, interactive guitar-parts diagram, interactive fretboard, string-by-string audio guide, chord-transition trainer, full strumming-pattern trainer with gesture grading. `src/content/help.ts` is the seed to build this content into.
- **Full real-time singer mode** (37–39): true pitch/key/melody detection and automatic chord-following accompaniment. "Just Sing" (see above) already does real, live microphone-energy-driven loop selection and boundary-aligned switching — what's missing is pitch tracking, key estimation, and harmonic inference to also drive the *chord* automatically. This is a substantial DSP feature that needs its own design pass; `featureFlags.REALTIME_HARMONY_EXPERIMENTAL` is reserved for it.
- **Drag-and-drop arrangement timeline** (27–29): the arrangement builder is real and playable but uses per-section dropdown pickers, not drag-and-drop.
- **Record mode with live vocal + guitar** (34): Export renders the generated guitar performance to WAV; recording the user's own microphone performance alongside it isn't built.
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
  state/
    appStore.ts             Zustand store — onboarding/gesture state, see Architecture above
    playerStore.ts           Zustand store — loop player's discrete state (queue/favorites/playlists/progression/…)
  content/                 Chord library, help topics (pure data + pure functions)
  loops/                   ACOUSTIC_GUITAR_LOOP_LIBRARY: pattern notation compiler, 222 loops, voicing engine, LoopSelector
  audio/
    AudioEngine.ts           Synthesized guitar/ukulele/noise/click voices, master volume/mute
    LoopPlayer.ts             Tone.Transport/Part scheduler: play/pause/loop/seek/metronome/count-in/boundary-aligned swaps
    scheduling.ts             Pure tick/seconds math (tempo-elastic, meter-aware)
    eventRendering.ts         Pure "loop event + chord voicing -> what to play" logic
    renderLoopToWav.ts         Tone.Offline bounce + WAV encoder + download
    microphone.ts, useMicrophoneCheck.ts   Mic check + level meter
  vision/                  Camera lifecycle, HandTracker (MediaPipe), strum detector, React hooks
  components/
    loopPlayer/               Loop browser, transport/chord/visualizer controls, library panel, arrangement builder, Learn mode, camera practice, Just Sing
    ...                        Shared UI: buttons, StatusBadge, HelpModal, ErrorBoundary, CameraPreview
  screens/                  One file per onboarding/main-stage/loop-player screen
  lib/                       Error logging, feature flags, device-error translation
e2e/                        Playwright end-to-end journey tests
scripts/verify-loop-player.mjs   Manual real-audio verification script (see ACOUSTIC_GUITAR_LOOP_LIBRARY above)
```
