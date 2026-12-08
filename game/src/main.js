// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, PHASE_END, PHASE_GOAL, PHASE_PAUSED, PHASE_PLAY, PHASE_TITLE, startMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('ember-foxes-soccer-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('ember-foxes-soccer-best', String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastGoalBanner = 0;
  let lastPhase = match.phase;

  function announce(message) {
    status.textContent = message;
  }

  function beginMatch() {
    startMatch(match);
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(1);
    announce('Kick off. Ember Foxes against Azure Sharks. Two minutes on the clock.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    audio.whistle(2);
    const homeWon = match.score.home > match.score.away;
    if (homeWon && match.score.home > best) {
      best = match.score.home;
      saveBest(best);
    }
    announce(`Full time. Ember Foxes ${match.score.home}, Azure Sharks ${match.score.away}.`);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    // Goal and full-time sounds fire on the phase change, not every frame.
    if (match.phase === PHASE_GOAL && lastPhase !== PHASE_GOAL) audio.goalCheer();
    if (match.phase === PHASE_END && lastPhase !== PHASE_END) endMatch();
    lastPhase = match.phase;

    if (screen === SCREEN_TITLE) {
      if (input.actionPressed(ACTION_CONFIRM)) {
        audio.click();
        beginMatch();
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.actionPressed(ACTION_PAUSE)) {
        match.pausedFrom = screen;
        screen = SCREEN_PAUSED;
        match.phase = PHASE_PAUSED;
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          stepMatch(match, input, STEP);
          accumulator -= STEP;
        }
        if (match.phase === PHASE_END) endMatch();
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.actionPressed(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        match.phase = PHASE_PLAY;
      }
      if (input.actionPressed(ACTION_RESTART)) {
        beginMatch();
      }
    } else if (screen === SCREEN_OVER) {
      if (input.actionPressed(ACTION_RESTART)) {
        audio.click();
        beginMatch();
      }
    }

    if (match.goalBanner !== lastGoalBanner) lastGoalBanner = match.goalBanner;

    renderer.draw(match, screen, now / 1000);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // Mute toggle lives outside the frame handler so it works on any screen.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
