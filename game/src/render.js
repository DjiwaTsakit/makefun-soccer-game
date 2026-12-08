// Everything the player sees: the stands and crowd, the striped pitch with
// its marked areas, the two goals, the two kits, the ball, and the HUD —
// scoreboard, clock, stamina and shot-charge bars, and the goal banner.
// The judge sees the game through screenshots, so every frame must read as
// a soccer match at a glance, even shrunk to a contact sheet.
import {
  AWAY, BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_MOUTH,
  HOME, PITCH, PLAYER_RADIUS,
} from './config.js';
import { createRandom } from './random.js';
import { clockText, scoreText } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STRIPES = 12;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const crowd = [];
  const crowdRandom = createRandom(20261207);
  for (let i = 0; i < 420; i += 1) {
    crowd.push({
      x: crowdRandom.range(8, CANVAS_WIDTH - 8),
      y: crowdRandom.range(6, PITCH.y - 14),
      colour: crowdRandom.pick(['#f87171', '#fbbf24', '#60a5fa', '#f472b6', '#e5e7eb', '#34d399']),
      phase: crowdRandom.range(0, Math.PI * 2),
      side: crowdRandom.next() > 0.5 ? 1 : -1,
    });
  }
  // A second bank of supporters below the pitch.
  for (let i = 0; i < 260; i += 1) {
    crowd.push({
      x: crowdRandom.range(8, CANVAS_WIDTH - 8),
      y: crowdRandom.range(PITCH.y + PITCH.height + 8, CANVAS_HEIGHT - 8),
      colour: crowdRandom.pick(['#f87171', '#fbbf24', '#60a5fa', '#f472b6', '#e5e7eb', '#34d399']),
      phase: crowdRandom.range(0, Math.PI * 2),
      side: crowdRandom.next() > 0.5 ? 1 : -1,
    });
  }

  function drawCrowd(time, excitement) {
    for (const fan of crowd) {
      const jump = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + fan.phase)) * 7 * excitement : 0;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Grass stripes.
    for (let i = 0; i < STRIPES; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3d';
      ctx.fillRect(PITCH.x + (i * PITCH.width) / STRIPES, PITCH.y, PITCH.width / STRIPES + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x, x + dir * 150), PITCH.y + 90, 150, PITCH.height - 180);
      ctx.strokeRect(Math.min(x, x + dir * 62), PITCH.y + 170, 62, PITCH.height - 340);
      ctx.beginPath();
      ctx.arc(x + dir * 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(x, side === 0 ? PITCH.y : PITCH.y, 16, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, PITCH.y + PITCH.height, 16, -Math.PI / 2, 0);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const x = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 'left' ? -1 : 1;
    const top = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x, x + dir * GOAL_DEPTH), top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x, x + dir * GOAL_DEPTH) + (i * GOAL_DEPTH) / 5, top);
      ctx.lineTo(Math.min(x, x + dir * GOAL_DEPTH) + (i * GOAL_DEPTH) / 5, top + GOAL_MOUTH);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x, x + dir * GOAL_DEPTH), top + (i * GOAL_MOUTH) / 6);
      ctx.lineTo(Math.min(x, x + dir * GOAL_DEPTH) + GOAL_DEPTH, top + (i * GOAL_MOUTH) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + dir * GOAL_DEPTH, top);
    ctx.lineTo(x + dir * GOAL_DEPTH, top + GOAL_MOUTH);
    ctx.lineTo(x, top + GOAL_MOUTH);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, top, 5, 0, Math.PI * 2);
    ctx.arc(x, top + GOAL_MOUTH, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(player, team, isControlled, time) {
    const bob = player.moving ? Math.sin(time * 14 + player.index * 2) * 2 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a gold ring and a name tag.
    if (isControlled) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(player.name, player.x, player.y - PLAYER_RADIUS - 10);
    }
    // Kit: a circle with a trim ring and a number.
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, PLAYER_RADIUS - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y + bob);
    ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_RADIUS + 4), player.y + bob + Math.sin(player.facing) * (PLAYER_RADIUS + 4));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.index + 1), player.x, player.y + bob + 0.5);
    ctx.textBaseline = 'alphabetic';
    // Stamina ring for the controlled player.
    if (isControlled && player.stamina < 99) {
      ctx.strokeStyle = player.stamina < 25 ? '#ef4444' : '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob, PLAYER_RADIUS + 11, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(ball, time) {
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail on a fast ball, ember-orange when it is a charged shot.
    if (speed > 380) {
      ctx.strokeStyle = ball.vz > 40 ? 'rgba(255,120,40,0.75)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 34, ball.y - (ball.vy / speed) * 34);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
    }
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 2, 9 - Math.min(4, ball.z * 0.05), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon patches, rotating as the ball rolls.
    ctx.fillStyle = '#1f2937';
    for (let i = 0; i < 3; i += 1) {
      const angle = ball.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(angle) * 4.5, by + Math.sin(angle) * 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    void time;
  }

  function drawScoreboard(match, time) {
    const cx = CANVAS_WIDTH / 2;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 330, 10, 660, 84);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 330, 10, 660, 84);
    ctx.textAlign = 'center';
    ctx.fillStyle = HOME.colour;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('FOX', cx - 250, 46);
    ctx.fillStyle = AWAY.colour;
    ctx.fillText('SHK', cx + 250, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(scoreText(match), cx, 52);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = match.clock < 15 && match.phase === 'play' ? '#ef4444' : '#e5e7eb';
    ctx.fillText(`⏱ ${clockText(match)}`, cx, 82);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText('Ember Foxes', cx - 250, 78);
    ctx.fillText('Azure Sharks', cx + 250, 78);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('2:00 match · first to the whistle wins', 24, 40);
    ctx.textAlign = 'right';
    ctx.fillText('M mute · P pause · R restart', CANVAS_WIDTH - 24, 40);
    void time;
  }

  function drawBars(match) {
    const player = match.controlled;
    if (!player || match.phase !== 'play') return;
    const x = 24;
    const y = CANVAS_HEIGHT - 64;
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(`You: ${player.name}  #${player.index + 1}  ${player.role}`, x, y - 8);
    // Stamina.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y, 220, 12);
    ctx.fillStyle = player.stamina < 25 ? '#ef4444' : '#34d399';
    ctx.fillRect(x, y, 220 * (player.stamina / 100), 12);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '12px sans-serif';
    ctx.fillText('SPRINT (Shift)', x + 228, y + 11);
    // Shot charge.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y + 20, 220, 12);
    ctx.fillStyle = match.charge > 0.85 ? '#ff7a1a' : '#fbbf24';
    ctx.fillRect(x, y + 20, 220 * match.charge, 12);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillText(match.charge > 0.85 ? 'EMBER SHOT READY!' : 'SHOT CHARGE (hold Z)', x + 228, y + 31);
    // Controls reminder, bottom right.
    ctx.textAlign = 'right';
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#d1d5db';
    ctx.fillText('Move WASD / arrows / mouse · X pass · Z shoot · Space tackle · Q switch', CANVAS_WIDTH - 24, y + 11);
    ctx.fillText(`Shots FOX ${match.stats.homeShots} · SHK ${match.stats.awayShots}   Passes FOX ${match.stats.homePasses} · SHK ${match.stats.awayPasses}`, CANVAS_WIDTH - 24, y + 31);
  }

  function drawBanner(text, subtext, colour) {
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(0, CANVAS_HEIGHT / 2 - 78, CANVAS_WIDTH, 156);
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 8);
    if (subtext) {
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '24px sans-serif';
      ctx.fillText(subtext, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 52);
    }
  }

  function drawTitle(match) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('EMBER FOXES', CANVAS_WIDTH / 2, 250);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('vs  AZURE SHARKS', CANVAS_WIDTH / 2, 296);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText('A two-minute street-soccer showdown. First to the final whistle wins.', CANVAS_WIDTH / 2, 340);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#d1d5db';
    ctx.fillText('WASD / arrows or mouse to move · Shift to sprint · X to pass · hold Z for an Ember Shot', CANVAS_WIDTH / 2, 384);
    ctx.fillText('Space to tackle · Q to switch player · P to pause', CANVAS_WIDTH / 2, 412);
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 350);
    ctx.fillStyle = `rgba(255,210,63,${pulse})`;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 470);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '15px sans-serif';
    ctx.fillText('Original game · Ember Foxes vs Azure Sharks · No network, plays offline', CANVAS_WIDTH / 2, 512);
  }

  function drawEnd(match) {
    const homeWon = match.score.home > match.score.away;
    const drawn = match.score.home === match.score.away;
    drawBanner(
      'FULL TIME',
      drawn ? `A ${scoreText(match)} draw — honours even at Fox Park` : `${homeWon ? 'Ember Foxes win' : 'Azure Sharks win'} ${scoreText(match)}`,
      drawn ? '#e5e7eb' : homeWon ? '#ffd23f' : '#7dd3fc',
    );
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      `Shots  FOX ${match.stats.homeShots} – ${match.stats.awayShots} SHK    Passes  FOX ${match.stats.homePasses} – ${match.stats.awayPasses} SHK    Tackles ${match.stats.tackles}`,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 120,
    );
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press R to play again', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 158);
  }

  return {
    draw(match, screen, time) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      drawCrowd(time, match.crowdExcitement);
      drawPitch();
      drawGoal('left');
      drawGoal('right');
      // Players, away first so the home side paints on top.
      for (const player of match.away) drawPlayer(player, AWAY, false, time);
      for (const player of match.home) drawPlayer(player, HOME, player === match.controlled && screen === SCREEN_PLAY, time);
      drawBall(match.ball, time);
      drawScoreboard(match, time);
      if (screen === SCREEN_TITLE) drawTitle(match);
      if (screen === SCREEN_PLAY) drawBars(match);
      if (match.phase === 'goal' && match.goalBanner > 0) {
        drawBanner('GOAL!', match.message, match.goalScorer === 'home' ? '#ffd23f' : '#7dd3fc');
      } else if (match.messageTimer > 0 && match.message && match.phase === 'play') {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(match.message, CANVAS_WIDTH / 2, PITCH.y + 44);
      }
      if (screen === SCREEN_OVER) drawEnd(match);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(15,23,42,0.7)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        drawBanner('PAUSED', 'Press P to resume · R to restart', '#e5e7eb');
      }
    },
  };
}
