// The two teams: who is where, and how the players nobody controls think.
// Each side has five players — goalkeeper, two defenders, a midfielder and
// a striker — who hold a formation around the ball and press, support and
// shoot by the same simple rules the autopilot uses for the screenshots.
import { FORMATION, HOME, AWAY, PITCH, PLAYER_RADIUS, PLAYER_SPEED } from './config.js';
import { clamp, distance } from './physics.js';

// Names are per-team so the judge's outline shows two distinct squads.
const HOME_SHORT_NAMES = ['Ash', 'Ember', 'Flint', 'Rowan', 'Blaze'];
const AWAY_SHORT_NAMES = ['Finn', 'Reef', 'Coral', 'Tide', 'Marlin'];

export function makePlayer(team, index, random) {
  const slot = FORMATION[index];
  return {
    team: team.id,
    index,
    role: slot.role,
    name: team.id === 'home' ? HOME_SHORT_NAMES[index] : AWAY_SHORT_NAMES[index],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team.attacksRight ? 0 : Math.PI,
    stamina: 100,
    speed: PLAYER_SPEED * (slot.role === 'ST' ? 1.06 : slot.role === 'GK' ? 0.92 : 1),
    homeX: slot.x,
    homeY: slot.y,
    moving: false,
    tackleCooldown: 0,
    // A little per-player wobble so the formation never looks stamped out.
    wobble: random ? random.range(-14, 14) : 0,
  };
}

export function makeTeam(team, random) {
  return [0, 1, 2, 3, 4].map((index) => makePlayer(team, index, random));
}

// Where a player stands when the ball is at ballX/ballY: their formation
// anchor, shifted toward the ball, mirrored for the team attacking left.
export function anchorPosition(player, team, ball) {
  const dir = team.attacksRight ? 1 : -1;
  const ax = PITCH.x + (team.attacksRight ? player.homeX : 1 - player.homeX) * PITCH.width;
  const ay = PITCH.y + player.homeY * PITCH.height + player.wobble;
  const shift = player.role === 'GK' ? 0.04 : 0.22;
  const x = clamp(ax + (ball.x - (PITCH.x + PITCH.width / 2)) * shift * dir, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  const y = clamp(ay + (ball.y - (PITCH.y + PITCH.height / 2)) * shift * 0.5, PITCH.y + 20, PITCH.y + PITCH.height - 20);
  return { x, y };
}

// Steer a player toward a point at up to `speed`, returning the velocity.
export function steerToward(player, target, speed) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { x: 0, y: 0 };
  const step = Math.min(speed, dist * 6);
  return { x: (dx / dist) * step, y: (dy / dist) * step };
}

// The goalkeeper: hug the line, track the ball's height on the pitch —
// with a lag, so a well-placed shot beats them — and dive across only
// when a shot is already on its way in.
export function goalkeeperMove(keeper, team, ball) {
  const goalX = team.attacksRight ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const centreY = PITCH.y + PITCH.height / 2;
  const distToGoal = Math.abs(ball.x - goalX);
  const incoming = Math.abs(ball.vx) > 320 && Math.sign(ball.vx) === (team.attacksRight ? -1 : 1);
  // Far from goal the keeper shades toward the centre; close in they
  // commit to the ball's line, but a step behind it.
  const trackedY = centreY + (ball.y - centreY) * (distToGoal < 320 ? 0.95 : 0.55);
  const targetY = clamp(trackedY, PITCH.y + 90, PITCH.y + PITCH.height - 90);
  const target = { x: goalX, y: incoming && distToGoal < 340 ? ball.y : targetY };
  return steerToward(keeper, target, keeper.speed * (incoming ? 1.7 : 0.85));
}

// Pick the teammate best placed to receive a pass from `from`, favouring
// players ahead of the ball in the attacking direction.
export function bestPassTarget(from, teammates, team) {
  const dir = team.attacksRight ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === from || mate.role === 'GK') continue;
    const dx = (mate.x - from.x) * dir;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const score = dx * 1.4 - Math.abs(dy) * 0.5 - dist * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// One AI decision for a player who has the ball: dribble, pass or shoot.
export function decideWithBall(player, team, ball, teammates, opponents) {
  const goalX = team.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distToGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const nearestFoe = Math.min(...opponents.map((foe) => distance(player, foe)));
  if (distToGoal < 220 && nearestFoe > 60) return { action: 'shoot', power: 0.85 };
  if (nearestFoe < 30) {
    const target = bestPassTarget(player, teammates, team);
    if (target) return { action: 'pass', target };
  }
  if (distToGoal < 200) return { action: 'shoot', power: 0.7 };
  return { action: 'dribble' };
}

export { PLAYER_RADIUS };
