// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, steered by a
// simple autopilot (walk into range, strike when close, fire the special when it is
// ready and the foe is far, block sometimes when the foe attacks), so every frame
// is what a short real game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { startMatch, updateMatch } from './game.js';

const SAMPLE = STEP;

/** A blank intent: no keys held, no attacks pressed. */
function blank() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

/**
 * One autopilot decision for `me` against `foe`. `skill` 1.0 fights properly;
 * 0.0 stands still and never blocks (the ko scene's loser). `random` is the
 * match's seeded generator, so the scene is deterministic.
 */
function autopilot(me, foe, random, skill) {
  const intent = blank();
  if (skill <= 0) return intent;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const foeAttacking = foe.state === 'punch' || foe.state === 'kick' || foe.state === 'special';

  if (foeAttacking && dist < 190 && random() < 0.45) {
    intent.block = true;
    return intent;
  }
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko') return intent;

  if (dist > 260 && me.specialCooldown <= 0 && random() < 0.5) {
    intent.special = true;
    return intent;
  }
  if (dist > 130) {
    intent[toward] = true;
    if (random() < 0.06) intent.jump = true;
    return intent;
  }
  const roll = random();
  if (roll < 0.4) intent.punch = true;
  else if (roll < 0.75) intent.kick = true;
  else if (me.specialCooldown <= 0 && random() < 0.5) intent.special = true;
  else if (random() < 0.2) intent.block = true;
  return intent;
}

/** Step the match once with both autopilots. Sound stays off in screenshot mode. */
function stepBoth(match, random, skillA, skillB) {
  const [a, b] = match.fighters;
  updateMatch(match, { p1: autopilot(a, b, random, skillA), p2: autopilot(b, a, random, skillB) }, false);
}

/**
 * Stage the named scene on a fresh match and return the match, ready to paint.
 * Unknown names stage the title.
 */
export function stageShot(name, match) {
  const random = match.random;
  if (name === 'title') {
    // The title screen itself: two fighters idling at their start spots under
    // the title. No match started, no round banner.
    match.phase = 'title';
    match.phaseTime = 0;
    return match;
  }
  startMatch(match);
  // Skip the intro banner: jump straight into the fight.
  match.phase = 'fight';
  match.phaseTime = 0;

  if (name === 'fight') {
    // Play until a blow has just landed (sparks still on screen) after 4 seconds,
    // or 12 seconds at most.
    let hitAt = -1;
    for (let t = 0; t < 12; t += SAMPLE) {
      const hpBefore = match.fighters[0].hp + match.fighters[1].hp;
      stepBoth(match, random, 1, 1);
      if (match.fighters[0].hp + match.fighters[1].hp < hpBefore) hitAt = t;
      if (hitAt >= 0 && t - hitAt > 0.12 && t > 4) break;
      if (match.phase !== 'fight') break;
    }
    return match;
  }

  if (name === 'special') {
    // Play until a fireball is flying well inside the arena, then a few frames
    // more so it reads mid-flight, not at the caster's hand.
    for (let t = 0; t < 25; t += SAMPLE) {
      stepBoth(match, random, 1, 1);
      const proj = match.projectiles[0];
      if (proj && proj.x > 520 && proj.x < 860) {
        for (let i = 0; i < 10; i += 1) stepBoth(match, random, 1, 1);
        break;
      }
      if (match.phase !== 'fight') break;
    }
    return match;
  }

  if (name === 'ko') {
    // BARA never fights back; KALA finishes the round for real. Then let the
    // K.O. banner and the winner's pose settle for a few frames.
    for (let t = 0; t < 120; t += SAMPLE) {
      stepBoth(match, random, 1, 0);
      if (match.phase === 'roundEnd') {
        for (let i = 0; i < 18; i += 1) updateMatch(match, { p1: blank(), p2: blank() }, false);
        break;
      }
    }
    return match;
  }

  return match;
}
