// The match itself: the world state, kickoffs, goals, the clock, stamina,
// throw-ins and goal kicks, and the numbers the scoreboard shows. The loop
// in main.js calls step() sixty times a second; everything a goal or the
// final whistle needs to know lives here.
import {
  AWAY, BALL_RADIUS, CHARGE_SECONDS, HOME, MATCH_SECONDS, PASS_SPEED,
  PITCH, PLAYER_RADIUS, PLAYER_SPEED, SHOT_MAX_SPEED, SHOT_MIN_SPEED,
  SPRINT_MULTIPLIER, STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN,
  TACKLE_COOLDOWN, TACKLE_RANGE, KICK_RANGE, STEP,
} from './config.js';
import { bouncePosts, clamp, distance, keepBallInPlay, kickBall, movePlayer, stepBall } from './physics.js';
import {
  anchorPosition, bestPassTarget, decideWithBall, goalkeeperMove, makeTeam, steerToward,
} from './teams.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';
export const PHASE_PAUSED = 'paused';

export function createMatch(random) {
  const match = {
    random,
    phase: PHASE_TITLE,
    home: makeTeam(HOME, random),
    away: makeTeam(AWAY, random),
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, loose: 0, lastKicker: null, blockPlayer: null, blockTimer: 0, kickedThisStep: false, saveChecked: false },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    lastTouch: 'home',
    controlled: null,
    charge: 0,
    charging: false,
    goalBanner: 0,
    goalScorer: null,
    crowdExcitement: 0,
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0, tackles: 0, saves: 0 },
    message: '',
    messageTimer: 0,
    restartTimer: 0,
    pausedFrom: null,
  };
  placeForKickoff(match, 'home');
  match.controlled = match.home[4];
  return match;
}

function placeTeam(team, players, attackingRight) {
  for (const player of players) {
    const x = PITCH.x + (attackingRight ? player.homeX : 1 - player.homeX) * PITCH.width;
    const y = PITCH.y + player.homeY * PITCH.height + player.wobble;
    player.x = x;
    player.y = y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = STAMINA_MAX;
    player.facing = attackingRight ? 0 : Math.PI;
  }
}

export function placeForKickoff(match, kickoffTeam) {
  placeTeam(HOME, match.home, true);
  placeTeam(AWAY, match.away, false);
  match.ball.x = PITCH.x + PITCH.width / 2;
  match.ball.y = PITCH.y + PITCH.height / 2;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.lastTouch = kickoffTeam;
  const taker = kickoffTeam === 'home' ? match.home[4] : match.away[4];
  taker.x = match.ball.x - (kickoffTeam === 'home' ? 26 : -26);
  taker.y = match.ball.y;
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.clock = MATCH_SECONDS;
  match.stats = { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0, tackles: 0, saves: 0 };
  match.goalBanner = 0;
  match.crowdExcitement = 0;
  match.message = '';
  placeForKickoff(match, 'home');
  match.phase = PHASE_PLAY;
  match.controlled = match.home[4];
}

function teamOf(match, teamId) {
  return teamId === 'home' ? match.home : match.away;
}

function otherTeam(match, teamId) {
  return teamId === 'home' ? match.away : match.home;
}

function goalTarget(team) {
  return team.attacksRight
    ? { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.height / 2 };
}

// The home player nearest the ball becomes the controlled one, unless the
// player is holding the ball carrier already.
export function pickControlled(match) {
  let best = null;
  let bestDist = Infinity;
  for (const player of match.home) {
    if (player.role === 'GK') continue;
    const dist = distance(player, match.ball);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

function nearestPlayer(players, point) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const dist = distance(player, point);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

function ballCarrier(match) {
  // A fast ball (a shot) cannot be trapped — it must be saved or it goes
  // in. A ball fresh off the foot can only be trapped by the pass's
  // intended receiver, so a pass travels to its target instead of being
  // stolen at the passer's feet. Otherwise the nearest player inside
  // kick range traps it, except the kicker for a blink after their own
  // kick, and a player who has just been tackled off the ball.
  if (Math.hypot(match.ball.vx, match.ball.vy) > 450) return null;
  if ((match.ball.loose ?? 0) > 0) {
    const receiver = match.ball.intendedReceiver;
    if (receiver && match.ball.z < 20 && distance(receiver, match.ball) < KICK_RANGE) return receiver;
    return null;
  }
  let best = null;
  let bestDist = KICK_RANGE;
  for (const player of [...match.home, ...match.away]) {
    if (match.ball.z >= 20) continue;
    if (player === match.ball.blockPlayer && (match.ball.blockTimer ?? 0) > 0) continue;
    const d = distance(player, match.ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

function passBall(match, from, team) {
  const mates = teamOf(match, team.id);
  const target = bestPassTarget(from, mates, team);
  if (!target) return false;
  // Lead the receiver: aim where they will be when the ball arrives.
  const leadX = target.x + (target.vx || 0) * 0.25;
  const leadY = target.y + (target.vy || 0) * 0.25;
  const angle = Math.atan2(leadY - from.y, leadX - from.x);
  kickBall(match.ball, from, angle, PASS_SPEED, 0, target);
  match.lastTouch = team.id;
  if (team.id === 'home') match.stats.homePasses += 1;
  else match.stats.awayPasses += 1;
  match.controlled = target;
  return true;
}

function shootBall(match, from, team, power) {
  const goal = goalTarget(team);
  // Aim inside the mouth, biased toward a corner the keeper cannot cover.
  const corner = match.random.next() > 0.5 ? 1 : -1;
  const aimY = goal.y + corner * match.random.range(28, 58);
  const spread = (match.random.next() - 0.5) * 0.08;
  const angle = Math.atan2(aimY - from.y, goal.x - from.x) + spread;
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power;
  const lift = power > 0.6 ? 90 + power * 90 : 0;
  kickBall(match.ball, from, angle, speed, lift);
  match.lastTouch = team.id;
  if (team.id === 'home') match.stats.homeShots += 1;
  else match.stats.awayShots += 1;
}

function doGoal(match, scoringTeam) {
  if (scoringTeam === 'home') match.score.home += 1;
  else match.score.away += 1;
  match.goalScorer = scoringTeam;
  match.goalBanner = 2.6;
  match.crowdExcitement = 1;
  match.phase = PHASE_GOAL;
  match.restartTimer = 2.6;
  match.message = scoringTeam === 'home' ? 'GOAL! The Foxes strike!' : 'GOAL! The Sharks strike!';
  match.messageTimer = 2.6;
}

function restartAfterStoppage(match, teamId, spot) {
  match.ball.x = spot.x;
  match.ball.y = spot.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  const taker = nearestPlayer(teamOf(match, teamId), spot);
  if (taker) {
    taker.x = spot.x - 24;
    taker.y = spot.y;
  }
  match.lastTouch = teamId;
}

// One human-controlled step: move, sprint, pass, charge and fire, tackle.
function humanStep(match, input, dt) {
  const player = match.controlled;
  if (!player) return;
  const move = input.moveVector(player);
  const sprinting = input.sprinting() && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
  const speed = player.speed * (sprinting ? SPRINT_MULTIPLIER : 1) * (player.stamina < 20 ? 0.8 : 1);
  player.stamina = clamp(
    player.stamina + (sprinting ? -STAMINA_DRAIN : STAMINA_REGEN) * dt,
    0, STAMINA_MAX,
  );
  movePlayer(player, move.x * speed, move.y * speed, dt);

  const hasBall = ballCarrier(match) === player;
  if (hasBall) {
    if (input.shootHeld()) {
      match.charging = true;
      match.charge = Math.min(1, match.charge + dt / CHARGE_SECONDS);
    } else if (match.charging) {
      // Releasing Z fires the charged shot; the release edge is spent here.
      match.charging = false;
      shootBall(match, player, HOME, 0.25 + match.charge * 0.75);
      match.charge = 0;
      return;
    } else if (input.shootReleased()) {
      // Right-click fires an instant mid-power shot.
      shootBall(match, player, HOME, 0.55);
    }
  } else {
    match.charging = false;
    match.charge = 0;
  }
  if (input.passPressed()) {
    if (hasBall) passBall(match, player, HOME);
    else pickControlled(match);
  }
  if (input.tacklePressed() && player.tackleCooldown <= 0) {
    player.tackleCooldown = TACKLE_COOLDOWN;
    const carrier = ballCarrier(match);
    if (carrier && carrier.team !== 'home' && distance(player, carrier) < TACKLE_RANGE + 22) {
      match.stats.tackles += 1;
      match.ball.blockPlayer = carrier;
      match.ball.blockTimer = 0.6;
      const angle = Math.atan2(match.ball.y - player.y, match.ball.x - player.x);
      kickBall(match.ball, player, angle, 300);
      match.lastTouch = 'home';
    }
  }
  if (input.actionPressed('switch')) pickControlled(match);
}

// One AI step for a single player on the side that is not human-controlled,
// or for a home player while the human controls someone else.
function aiStep(match, player, team, dt) {
  const ball = match.ball;
  const mates = teamOf(match, team.id);
  const foes = otherTeam(match, team.id);
  const carrier = ballCarrier(match);
  const myBall = carrier === player;

  if (player.role === 'GK') {
    const vel = goalkeeperMove(player, team, ball);
    movePlayer(player, vel.x, vel.y, dt);
    if (myBall) {
      const target = bestPassTarget(player, mates, team);
      if (target) passBall(match, player, team);
    }
    return;
  }

  if (myBall) {
    const decision = decideWithBall(player, team, ball, mates, foes);
    if (decision.action === 'shoot') {
      shootBall(match, player, team, decision.power);
    } else if (decision.action === 'pass' && decision.target) {
      passBall(match, player, team);
    } else {
      // Dribbling with the ball is a touch slower than running free.
      const goal = goalTarget(team);
      const vel = steerToward(player, goal, player.speed * 0.98);
      movePlayer(player, vel.x, vel.y, dt);
    }
    return;
  }

  // Chase the ball when closest to it, otherwise hold the formation.
  const closest = nearestPlayer(mates.filter((p) => p.role !== 'GK'), ball);
  if (closest === player && !carrier) {
    // Loose ball, nobody's got it: race for it — aim at where the ball
    // will be, not where it is, or a rolling ball is never caught.
    const intercept = { x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3 };
    const vel = steerToward(player, intercept, player.speed * 1.08);
    movePlayer(player, vel.x, vel.y, dt);
    return;
  }
  if (closest === player && carrier && carrier.team !== team.id) {
    const vel = steerToward(player, ball, player.speed * 1.0);
    movePlayer(player, vel.x, vel.y, dt);
    // A tackle is a committed lunge, not a magnet: it needs to get
    // properly close, and even then it only comes off part of the time.
    if (distance(player, carrier) < 30 && player.tackleCooldown <= 0 && match.random.next() < 0.6) {
      player.tackleCooldown = TACKLE_COOLDOWN;
      match.stats.tackles += 1;
      match.ball.blockPlayer = carrier;
      match.ball.blockTimer = 0.6;
      const angle = Math.atan2(ball.y - player.y, ball.x - player.x);
      kickBall(ball, player, angle, 280);
      match.lastTouch = team.id;
    }
    return;
  }
  if (carrier && carrier.team === team.id) {
    // Support the carrier: push up into space ahead of the ball.
    const anchor = anchorPosition(player, team, ball);
    const ahead = { x: anchor.x + (team.attacksRight ? 60 : -60), y: anchor.y };
    const vel = steerToward(player, ahead, player.speed * 0.8);
    movePlayer(player, vel.x, vel.y, dt);
    return;
  }
  const anchor = anchorPosition(player, team, ball);
  const vel = steerToward(player, anchor, player.speed * 0.75);
  movePlayer(player, vel.x, vel.y, dt);
}

// A goalkeeper's save: a fast ball heading for their goal, inside their
// reach, gets parried away instead of flying in. Close to the keeper's
// chest it is almost always saved; at full stretch, about half the time.
function keeperSave(match) {
  const ball = match.ball;
  if (Math.hypot(ball.vx, ball.vy) < 350) return false;
  // One save attempt per shot: the roll happens the first frame the ball
  // enters the keeper's zone, not every frame it spends there.
  if (ball.saveChecked) return false;
  for (const keeper of [match.home[0], match.away[0]]) {
    const team = keeper.team === 'home' ? HOME : AWAY;
    const goalX = team.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
    const towardGoal = team.attacksRight ? ball.vx < 0 : ball.vx > 0;
    if (!towardGoal) continue;
    if (Math.abs(ball.x - goalX) > 150) continue;
    const dist = distance(keeper, ball);
    if (dist > 100) continue;
    ball.saveChecked = true;
    const chance = dist < 30 ? 0.85 : 0.65;
    if (match.random.next() > chance) continue;
    ball.vx = -ball.vx * 0.45;
    ball.vy += (match.random.next() - 0.5) * 320;
    ball.vz = 0;
    ball.loose = 0.35;
    match.lastTouch = keeper.team;
    match.stats.saves += 1;
    match.message = keeper.team === 'home' ? 'What a save by Ash!' : 'What a save by Finn!';
    match.messageTimer = 1.0;
    return true;
  }
  return false;
}

function updateCrowd(match, dt) {
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);
  if (match.messageTimer > 0) match.messageTimer -= dt;
}

// Advance the match one fixed step. `input` is null when the autopilot
// (screenshots) drives both teams instead of a human.
export function stepMatch(match, input, dt) {
  if (match.phase === PHASE_GOAL) {
    match.restartTimer -= dt;
    match.goalBanner -= dt;
    updateCrowd(match, dt);
    if (match.restartTimer <= 0) {
      match.goalBanner = 0;
      placeForKickoff(match, match.goalScorer === 'home' ? 'away' : 'home');
      match.phase = PHASE_PLAY;
      match.controlled = match.home[4];
    }
    return;
  }
  if (match.phase !== PHASE_PLAY) return;

  match.clock -= dt;
  match.ball.loose = Math.max(0, (match.ball.loose ?? 0) - dt);
  match.ball.blockTimer = Math.max(0, (match.ball.blockTimer ?? 0) - dt);
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = PHASE_END;
    match.message = 'FULL TIME';
    return;
  }

  for (const player of [...match.home, ...match.away]) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  }
  match.ball.kickedThisStep = false;

  if (input) humanStep(match, input, dt);
  for (const player of match.away) aiStep(match, player, AWAY, dt);
  for (const player of match.home) {
    if (player !== match.controlled) aiStep(match, player, HOME, dt);
  }
  if (!input) {
    // Autopilot: the home side is driven by the same AI as the away side.
    // (humanStep is skipped, so every home player gets an aiStep above
    // except the nominal controlled one — drive it too.)
    if (match.controlled) aiStep(match, match.controlled, HOME, dt);
  }

  // The ball carrier drags the ball with them — unless the ball was
  // kicked this very step, in which case it must be allowed to travel.
  const carrier = ballCarrier(match);
  if (carrier && !match.ball.kickedThisStep) {
    const speed = Math.hypot(carrier.vx || 0, carrier.vy || 0);
    if (speed > 0) {
      match.ball.x = carrier.x + Math.cos(carrier.facing) * 20;
      match.ball.y = carrier.y + Math.sin(carrier.facing) * 20;
      match.ball.vx = 0;
      match.ball.vy = 0;
    }
    match.lastTouch = carrier.team;
  }

  const outcome = keeperSave(match) ? null : stepBall(match.ball, dt);
  bouncePosts(match.ball);
  if (outcome === 'goal-home') doGoal(match, 'home');
  else if (outcome === 'goal-away') doGoal(match, 'away');
  else if (outcome === 'out-side') {
    const teamId = match.lastTouch === 'home' ? 'away' : 'home';
    match.message = 'Throw-in';
    match.messageTimer = 1.2;
    restartAfterStoppage(match, teamId, {
      x: clamp(match.ball.x, PITCH.x + 40, PITCH.x + PITCH.width - 40),
      y: match.ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 30 : PITCH.y + PITCH.height - 30,
    });
  } else if (outcome === 'out-end') {
    const teamId = match.lastTouch === 'home' ? 'away' : 'home';
    match.message = 'Goal kick';
    match.messageTimer = 1.2;
    const atRight = match.ball.x > PITCH.x + PITCH.width / 2;
    restartAfterStoppage(match, teamId, {
      x: atRight ? PITCH.x + PITCH.width - 120 : PITCH.x + 120,
      y: PITCH.y + PITCH.height / 2,
    });
  }
  keepBallInPlay(match.ball);
  updateCrowd(match, dt);
  if (match.controlled && match.controlled.team === 'away') pickControlled(match);
}

export function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function scoreText(match) {
  return `${match.score.home} - ${match.score.away}`;
}

export { PLAYER_RADIUS, PLAYER_SPEED, STEP };
