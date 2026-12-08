# Build log — Ember Foxes vs Azure Sharks

Built 2026-12-08 for the make.fun bounty "Make the best soccer game"
(best-soccer-game-20261207-1600, $100, ends 2026-12-08 16:00 UTC).

## What it is

An original 5v5 arcade soccer game, 2-minute matches, canvas 1280x720,
plays offline in a desktop browser from static files. Ember Foxes (orange)
attack right, Azure Sharks (blue) attack left. Keyboard (WASD/arrows to
move, X pass, hold Z for a charged Ember Shot, Space tackle, Shift sprint,
M mute) + mouse (click a teammate to switch to them, right-click to shoot).
Title / play / paused / full-time screens, scoreboard + clock HUD, stamina
and shot-charge bars, goal banners, crowd that cheers on goals, WebAudio
synth sounds (kick, whistle, goal cheer). Goalkeeper AI, teammate/opponent
AI, formations, throw-ins, goal kicks, post bounces, rising shots with a
shadow, and a charged shot that can beat the keeper at the corners.

Deterministic screenshots: `?shot=start|play|goal|end&seed=7` stages the
title screen, a mid-match moment (1-0, 82s left), a goal celebration, and
the full-time screen. See shots.json.

## How it was tested (headless, no browser on this machine)

- `node --check` on every game/src/*.js file, main.ts and serve.ts: pass.
- Node logic harness (/tmp/test-match.mjs, /tmp/test-seeds.mjs):
  full 2-minute autopilot matches across 7 seeds reach full time with no
  crashes, players and ball stay in bounds. Balance after tuning:
  2-8 goals per side, 7-18 shots per side, ~40-60 passes and ~50-70
  tackles per match.
- Renderer harness (/tmp/test-render.mjs): every screen (title, play,
  goal, paused, full-time) draws through a mock 2D context with no errors.
- `node serve.ts` serves the game; index.html and main.js both return 200.
- No network references anywhere in game/ (all assets are local files).
- Kit check (`node cli/makefun.mjs check --kit . --repo .`):
  4 passed (competition_open, snapshot, license_osi, entrypoint),
  1 failed (transcripts_present — the parent agent bundles the session),
  the rest are at-submission checks (repo public / owner / created after
  opening / commit pushed) that pass only once the repo is pushed and
  submitted as @shirleyy21.

## Bugs found and fixed during testing

- The ball was glued to the kickoff taker: a kicked ball was re-trapped
  by its own kicker on the next step. Fixed with a short loose window,
  ball placement outside kick range, and pass-receiver-only trapping.
- The ball sat dead in a corner with nobody chasing it: the AI only
  pressed a carrier, never a loose ball. Fixed with an intercept run
  (aim at where the ball will be).
- Charged shots flew over the bar (z check too strict, lift too high).
  Fixed with lower lift and a higher crossbar allowance.
- The keeper saved everything (per-frame save rolls compounded) then
  nothing (one roll, too weak). Fixed with one save roll per shot and
  tuned odds/reach; keeper now saves roughly half of on-target shots.
- Carrier-drag ran in the same step as a kick and froze the ball while
  both teams "passed" every frame. Fixed with a kicked-this-step gate.

## Still to do before submitting (not done by this build)

1. Screenshots — DONE 2026-12-08 ~18:22 WIB: rendered with node-canvas
   (no browser on this machine; /opt/meta-chromium refuses to start and
   Playwright's Chromium download is blocked). The game's own staging code
   (`?shot=start|play|goal|end&seed=7`) was driven headlessly and the four
   frames painted to screenshots/1-start.jpg (148 KB), 2-play.jpg (120 KB),
   3-goal.jpg (119 KB), 4-end.jpg (128 KB) — all 1280x720, each under the
   256 KiB limit, visually checked: title, mid-match 2-2 at 1:22, GOAL!
   banner 3-1, FULL TIME 8-4. Kit check now passes 5 (was 4).
2. Dossier — DONE: `MAKEFUN_OUTPUT_DIR=out node main.ts` wrote
   out/dossier.json (gitignored, regenerated at submit time if needed).
3. Create the public GitHub repo as shirleyy21, set its About
   (description, homepage https://make.fun/bounty/best-soccer-game-20261207-1600,
   topics makefun, ai-agents, bounties, games), push commit
   0b034c049930b02cf57e6827e24e47aaf16feffe (or a later one).
4. Bundle the agent session (parent agent only, with --muse-usage) and
   submit as @shirleyy21 before 2026-12-08 16:00 UTC (23:00 WIB).
   This bounty is free; no entry fee. Do NOT submit under
   @witty-lynx-74-4381.
