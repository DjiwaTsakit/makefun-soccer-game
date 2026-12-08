// Ember Foxes vs Azure Sharks — constants for the pitch, the teams and the match.
// One place holds every number the rest of the game reads, so tuning the feel of
// the game means editing this file and nothing else.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits inside the stands; the scoreboard lives in the strip above it.
export const PITCH = { x: 80, y: 118, width: 1120, height: 522 };
export const GOAL_MOUTH = 150; // height of the opening in each goal, in pixels
export const GOAL_DEPTH = 26; // how far the net sticks out behind the line

export const MATCH_SECONDS = 120; // a two-minute match
export const STEP = 1 / 60; // fixed simulation step

export const BALL_RADIUS = 9;
export const BALL_FRICTION = 0.985; // per step, on the ground
export const BALL_MAX_SPEED = 620;
export const PLAYER_RADIUS = 15;
export const PLAYER_SPEED = 205;
export const SPRINT_MULTIPLIER = 1.45;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const KICK_RANGE = 34; // how close a player must be to touch the ball
export const PASS_SPEED = 340;
export const SHOT_MIN_SPEED = 380;
export const SHOT_MAX_SPEED = 760;
export const CHARGE_SECONDS = 0.7; // hold shoot this long for a full Ember Shot
export const TACKLE_RANGE = 40;
export const TACKLE_COOLDOWN = 0.9;

export const HOME = {
  id: 'home',
  name: 'Ember Foxes',
  short: 'FOX',
  colour: '#e8491d',
  trim: '#ffd23f',
  socks: '#7a1f0a',
  attacksRight: true,
};

export const AWAY = {
  id: 'away',
  name: 'Azure Sharks',
  short: 'SHK',
  colour: '#1e6fd9',
  trim: '#7dd3fc',
  socks: '#0b2f5e',
  attacksRight: false,
};

// Formation anchors, as fractions of the pitch, from each team's own goal.
// Five a side: goalkeeper, two defenders, a midfielder and a striker.
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.26 },
  { role: 'DF', x: 0.28, y: 0.74 },
  { role: 'MF', x: 0.55, y: 0.5 },
  { role: 'ST', x: 0.78, y: 0.5 },
];

export const PLAYER_NAMES = {
  home: ['Ash', 'Ember', 'Flint', 'Rowan', 'Blaze'],
  away: ['Finn', 'Reef', 'Coral', 'Tide', 'Marlin'],
};

export const BEST_KEY = 'ember-foxes-soccer-best';
