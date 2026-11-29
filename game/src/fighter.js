// One fighter: its body, its state machine and its combat.
// A fighter is a plain object; every frame the match calls updateFighter with the
// player's intent and the opponent, and the fighter walks, jumps, blocks, attacks,
// takes hits or falls. Hit detection lives here too: an attack's active frames
// project a hitbox in front of the attacker, and the first frame it overlaps the
// opponent lands the blow (damage, stun, knockback, hitstop, sparks) exactly once.

import {
  ARENA_LEFT, ARENA_RIGHT, GRAVITY, GROUND_Y, HITSTOP_HEAVY, HITSTOP_LIGHT,
  JUMP_SPEED, MOVES, STEP, WALK_SPEED,
} from './config.js';

export const FIGHTER_W = 76;
export const FIGHTER_H = 182;

/** A fighter standing at x, facing `facing` (1 = right, -1 = left). */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    state: 'idle',
    stateTime: 0,
    move: null,
    moveHitDone: false,
    specialCooldown: 0,
    wins: 0,
    airborne: false,
    blocking: false,
  };
}

/** Put a fighter back at its start spot, full health, for a new round. */
export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = GROUND_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = 100;
  f.state = 'idle';
  f.stateTime = 0;
  f.move = null;
  f.moveHitDone = false;
  f.specialCooldown = 0;
  f.airborne = false;
  f.blocking = false;
}

function startMove(f, name) {
  f.move = name;
  f.state = name;
  f.stateTime = 0;
  f.moveHitDone = false;
  const move = MOVES[name];
  f.vx = f.facing * move.lunge * 10;
}

/** The attack's hitbox this frame, or null when the move is not in its active frames. */
function attackHitbox(f) {
  if (!f.move) return null;
  const move = MOVES[f.move];
  const age = f.stateTime * 60;
  if (age < move.startup || age >= move.startup + move.active) return null;
  const reach = move.range;
  const front = f.facing === 1 ? f.x + FIGHTER_W / 2 : f.x - FIGHTER_W / 2 - reach;
  return { x: front, y: f.y - FIGHTER_H + 22, w: reach, h: 118 };
}

function bodyBox(f) {
  return { x: f.x - FIGHTER_W / 2, y: f.y - FIGHTER_H, w: FIGHTER_W, h: FIGHTER_H };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Step one fighter one frame. Returns an event object the match turns into
 * feedback: { hit } when this fighter's attack lands, { projectile } when its
 * special fires, { landed } when it touches down from a jump.
 */
export function updateFighter(f, foe, intent, events) {
  f.stateTime += STEP;
  if (f.specialCooldown > 0) f.specialCooldown -= 1;

  // Face the opponent whenever free to act.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  const busy = f.state === 'punch' || f.state === 'kick' || f.state === 'special'
    || f.state === 'hit' || f.state === 'blockstun' || f.state === 'ko' || f.state === 'win';

  // Blocking: hold back (away from the foe) or the block key, on the ground, free to act.
  f.blocking = !busy && !f.airborne && (intent.block || (f.facing === 1 ? intent.left : intent.right));

  if (!busy) {
    if (intent.special && f.specialCooldown <= 0) {
      startMove(f, 'special');
    } else if (intent.kick) {
      startMove(f, 'kick');
    } else if (intent.punch) {
      startMove(f, 'punch');
    } else if (intent.jump && !f.airborne) {
      f.vy = -JUMP_SPEED;
      f.airborne = true;
      f.state = 'jump';
      f.stateTime = 0;
    } else if (f.blocking) {
      f.state = 'block';
      f.vx = 0;
    } else if (intent.left || intent.right) {
      f.state = 'walk';
      const dir = intent.left ? -1 : 1;
      f.vx = dir * WALK_SPEED;
    } else {
      f.state = 'idle';
      f.vx = 0;
    }
  }

  // A special's fireball leaves the hand at the end of its startup.
  if (f.state === 'special' && !f.moveHitDone && f.stateTime * 60 >= MOVES.special.startup) {
    f.moveHitDone = true;
    events.projectile = { owner: f, x: f.x + f.facing * 56, y: f.y - 118, vx: f.facing * MOVES.special.projSpeed };
    f.specialCooldown = MOVES.special.cooldown;
  }

  // An attack that reaches the foe lands once, on its first active frame of overlap.
  if ((f.state === 'punch' || f.state === 'kick') && !f.moveHitDone) {
    const box = attackHitbox(f);
    if (box && boxesOverlap(box, bodyBox(foe))) {
      f.moveHitDone = true;
      applyHit(foe, f, MOVES[f.move], events);
    }
  }

  // Attacks end when their frames run out.
  if (f.move) {
    const move = MOVES[f.move];
    const total = (move.startup + move.active + move.recover) / 60;
    if (f.stateTime >= total) {
      f.move = null;
      f.state = 'idle';
      f.stateTime = 0;
    }
  }

  // Stun wears off.
  if ((f.state === 'hit' || f.state === 'blockstun') && f.stateTime >= f.stunTime) {
    f.state = 'idle';
    f.stateTime = 0;
  }

  // Gravity and the ground.
  if (f.airborne || f.y < GROUND_Y) {
    f.vy += GRAVITY * STEP;
    f.y += f.vy * STEP;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      if (f.airborne) {
        events.landed = { x: f.x };
        f.airborne = false;
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateTime = 0;
        }
      }
    }
  }

  // Walk / lunge movement, kept inside the arena and out of the foe's body.
  // The gap leaves a visible sliver of stage between the two fighters even
  // in a clinch, so they never read as one merged sprite.
  f.x += f.vx * STEP;
  if (f.state === 'punch' || f.state === 'kick' || f.state === 'special' || f.state === 'hit' || f.state === 'blockstun') {
    f.vx *= 0.86;
  }
  f.x = Math.max(ARENA_LEFT + FIGHTER_W / 2, Math.min(ARENA_RIGHT - FIGHTER_W / 2, f.x));
  const gap = FIGHTER_W * 1.15;
  if (Math.abs(f.x - foe.x) < gap && f.y > GROUND_Y - FIGHTER_H && foe.y > GROUND_Y - FIGHTER_H) {
    f.x = foe.x + (f.x < foe.x ? -gap : gap);
  }

  // A fall ends the round for this fighter.
  if (f.hp <= 0 && f.state !== 'ko') {
    f.state = 'ko';
    f.stateTime = 0;
    f.move = null;
    f.vx = 0;
  }
  return events;
}

/** Land a move on `target`: damage (or chip through a block), stun, knockback, hitstop. */
function applyHit(target, attacker, move, events) {
  const blocked = target.blocking && !target.airborne;
  const damage = blocked ? move.chip : move.damage;
  target.hp = Math.max(0, target.hp - damage);
  target.vx = attacker.facing * move.knock;
  if (blocked) {
    target.state = 'blockstun';
    target.stunTime = move.blockstun / 60;
    events.hit = { target, attacker, move, blocked: true, damage, x: target.x - attacker.facing * 30, y: target.y - 118 };
  } else {
    target.state = 'hit';
    target.stunTime = move.hitstun / 60;
    events.hit = { target, attacker, move, blocked: false, damage, x: target.x - attacker.facing * 30, y: target.y - 118 };
    events.hitstop = move.damage >= 10 ? HITSTOP_HEAVY : HITSTOP_LIGHT;
  }
  target.stateTime = 0;
  target.move = null;
}

/** A projectile hits `target`: same rules as a move, from the projectile's owner. */
export function applyProjectileHit(target, proj, events) {
  const move = MOVES.special;
  const blocked = target.blocking && !target.airborne;
  const damage = blocked ? move.chip : move.damage;
  target.hp = Math.max(0, target.hp - damage);
  target.vx = Math.sign(proj.vx) * move.knock;
  target.state = blocked ? 'blockstun' : 'hit';
  target.stunTime = (blocked ? move.blockstun : move.hitstun) / 60;
  target.stateTime = 0;
  target.move = null;
  events.hit = { target, attacker: proj.owner, move, blocked, damage, x: proj.x, y: proj.y };
  if (!blocked) events.hitstop = HITSTOP_HEAVY;
  if (target.hp <= 0 && target.state !== 'ko') {
    target.state = 'ko';
    target.stateTime = 0;
    target.vx = 0;
  }
}
