// Ball and player movement: friction, wall and post bounces, and the kicks
// that put the ball in play. The ball also has a height (z) so a charged
// shot rises and its shadow stays on the grass, which is what makes a shot
// read at speed.
import {
  BALL_FRICTION, BALL_MAX_SPEED, BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH, PITCH,
} from './config.js';

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Move a player, keeping them inside the pitch (goalkeepers may step into
// the goal mouth, everyone else stays on the grass).
export function movePlayer(player, vx, vy, dt) {
  player.vx = vx;
  player.vy = vy;
  player.x = clamp(player.x + vx * dt, PITCH.x + 14, PITCH.x + PITCH.width - 14);
  player.y = clamp(player.y + vy * dt, PITCH.y + 14, PITCH.y + PITCH.height - 14);
  player.moving = Math.hypot(vx, vy) > 20;
  if (player.moving) player.facing = Math.atan2(vy, vx);
}

// Advance the ball one step. Returns 'goal-home' / 'goal-away' when it
// crosses a goal line inside the mouth, 'out-side' / 'out-end' otherwise,
// or null while play continues.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 900 * dt; // gravity pulls a rising shot back down
  } else {
    ball.z = 0;
    ball.vz = 0;
  }
  const groundFriction = ball.z > 0 ? 0.995 : BALL_FRICTION;
  ball.vx *= groundFriction;
  ball.vy *= groundFriction;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  ball.spin += speed * dt * 0.02;

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const mouthTop = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
  const mouthBottom = mouthTop + GOAL_MOUTH;

  // Sidelines: the ball goes out for a throw-in.
  if (ball.y - BALL_RADIUS < top) return 'out-side';
  if (ball.y + BALL_RADIUS > bottom) return 'out-side';

  // Goal lines: inside the mouth is a goal (a shot may rise a little over
  // the bar's height and still count), outside it is a goal kick.
  if (ball.x - BALL_RADIUS < left) {
    if (ball.y > mouthTop && ball.y < mouthBottom && ball.z < 60) return 'goal-away';
    return 'out-end';
  }
  if (ball.x + BALL_RADIUS > right) {
    if (ball.y > mouthTop && ball.y < mouthBottom && ball.z < 60) return 'goal-home';
    return 'out-end';
  }
  return null;
}

// Bounce the ball off the goal posts (the two circles at each mouth end).
export function bouncePosts(ball) {
  const mouthTop = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
  const mouthBottom = mouthTop + GOAL_MOUTH;
  const posts = [
    { x: PITCH.x, y: mouthTop },
    { x: PITCH.x, y: mouthBottom },
    { x: PITCH.x + PITCH.width, y: mouthTop },
    { x: PITCH.x + PITCH.width, y: mouthBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const min = BALL_RADIUS + 5;
    if (dist > 0 && dist < min) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.x = post.x + nx * min;
        ball.y = post.y + ny * min;
        return true;
      }
    }
  }
  return false;
}

// Keep the ball from escaping behind the goal when it missed the mouth.
export function keepBallInPlay(ball) {
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x - GOAL_DEPTH;
  const right = PITCH.x + PITCH.width + GOAL_DEPTH;
  if (ball.y < top + BALL_RADIUS) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.5;
  }
  if (ball.y > bottom - BALL_RADIUS) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.5;
  }
  if (ball.x < left) {
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.4;
  }
  if (ball.x > right) {
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.4;
  }
}

// A kick from a player at the ball: direction plus power, with an optional
// lift so a charged shot rises off the ground. The ball is placed just
// outside kick range of the kicker, so a kick actually leaves the foot
// instead of being re-trapped on the next step. A pass names its intended
// receiver: while the ball is fresh off the foot, only that receiver may
// trap it, so the ball travels to them instead of being stolen at the
// passer's feet.
export function kickBall(ball, from, angle, power, lift = 0, intendedReceiver = null) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.loose = 0.35;
  ball.lastKicker = from;
  ball.intendedReceiver = intendedReceiver;
  ball.kickedThisStep = true;
  ball.saveChecked = false;
  ball.x = from.x + Math.cos(angle) * (BALL_RADIUS + 30);
  ball.y = from.y + Math.sin(angle) * (BALL_RADIUS + 30);
}
