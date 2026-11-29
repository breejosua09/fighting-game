// Rimba Rumble — shared constants and the move table.
// One file, one job: every number the fighters, the match and the shots agree on lives here,
// so a balance tweak is a one-line change and never a hunt through the code.

export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2600;
export const WALK_SPEED = 270;
export const JUMP_SPEED = 880;

/** Seconds of freeze on a hit (hitstop): the punch that lands stops the action for a beat. */
export const HITSTOP_LIGHT = 0.05;
export const HITSTOP_HEAVY = 0.09;

// The three moves. Each has its own reach, damage, startup / active / recovery frames,
// the stun it causes, the knockback it deals and how far the attacker lunges in.
export const MOVES = {
  punch:   { range: 96,  damage: 6,  startup: 5,  active: 4,  recover: 9,  hitstun: 13, blockstun: 8,  knock: 110, lunge: 30,  chip: 1 },
  kick:    { range: 124, damage: 10, startup: 9,  active: 5,  recover: 15, hitstun: 18, blockstun: 11, knock: 190, lunge: 38,  chip: 1 },
  special: { range: 0,   damage: 12, startup: 16, active: 1,  recover: 22, hitstun: 20, blockstun: 14, knock: 220, lunge: 0,   chip: 2, cooldown: 240, projSpeed: 480 },
};

export const FIGHTERS = [
  {
    id: 'kala',
    name: 'KALA',
    title: 'Si Loreng Rimba',
    body: '#e8632c',
    dark: '#a83c14',
    accent: '#ffd23e',
    trim: '#fff3d6',
    kind: 'tiger',
  },
  {
    id: 'bara',
    name: 'BARA',
    title: 'Si Paruh Api',
    body: '#1f9d8a',
    dark: '#0f5f56',
    accent: '#ff7a3d',
    trim: '#dffcf3',
    kind: 'hornbill',
  },
];
