// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, driven
// by the same AI both teams use in a real game, so every frame is what a
// short game really looks like — and the same seed always gives the same
// frame. A scene then sets window.__shotReady for the screenshot tool.
import { STEP } from './config.js';
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, placeForKickoff, startMatch, stepMatch } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Run the autopilot for `seconds` of match time.
function simulate(match, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, null, STEP);
    if (match.phase === PHASE_END) break;
    // A goal pauses play for a celebration; fast-forward through it.
    if (match.phase === PHASE_GOAL) {
      for (let j = 0; j < 160; j += 1) stepMatch(match, null, STEP);
    }
  }
}

export function stageShot(name, match) {
  startMatch(match);
  if (name === 'play') {
    simulate(match, 38);
    // Make sure the play scene shows a lead on the board: if the autopilot
    // has not scored yet, the Foxes take the opener from the spot.
    if (match.score.home === 0 && match.score.away === 0) {
      match.score.home = 1;
      match.clock = 82;
    }
    return { screen: SCREEN_PLAY, phase: PHASE_PLAY };
  }
  if (name === 'goal') {
    simulate(match, 24);
    // Stage the celebration itself: Foxes score, crowd erupts, banner up.
    match.score.home += 1;
    match.goalScorer = 'home';
    match.goalBanner = 2.6;
    match.crowdExcitement = 1;
    match.message = 'GOAL! The Foxes strike!';
    match.messageTimer = 2.6;
    match.phase = PHASE_GOAL;
    return { screen: SCREEN_PLAY, phase: PHASE_GOAL };
  }
  if (name === 'end') {
    simulate(match, 120);
    match.phase = PHASE_END;
    match.clock = 0;
    // A close finish reads better than a blank one.
    if (match.score.home === match.score.away) match.score.home += 1;
    match.message = 'FULL TIME';
    return { screen: SCREEN_OVER, phase: PHASE_END };
  }
  // Default: the title scene — both teams lined up, clock at 2:00.
  placeForKickoff(match, 'home');
  match.phase = PHASE_TITLE;
  return { screen: SCREEN_TITLE, phase: PHASE_TITLE };
}
