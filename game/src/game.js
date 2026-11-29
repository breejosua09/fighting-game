// The match: phases, the round timer, projectiles, particles and hitstop.
// Phases: title → intro (round banner) → fight → roundEnd → intro … → matchEnd.
// The match owns no input and no drawing; main.js feeds it intents each frame and
// render.js paints it. Every step is one fixed 1/60 s tick.

import {
  ARENA_LEFT, ARENA_RIGHT, GROUND_Y, HITSTOP_HEAVY, MOVES, ROUND_TIME,
  ROUNDS_TO_WIN, STEP,
} from './config.js';
import { FIGHTERS } from './config.js';
import { FIGHTER_H, FIGHTER_W, applyProjectileHit, createFighter, resetFighter, updateFighter } from './fighter.js';
import { playSound } from './audio.js';

const START_X = [430, 850];

export function createMatch(random) {
  const match = {
    random,
    fighters: [createFighter(FIGHTERS[0], START_X[0], 1), createFighter(FIGHTERS[1], START_X[1], -1)],
    projectiles: [],
    particles: [],
    phase: 'title',
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    roundWinner: null,
    timeWinner: null,
    matchWinner: null,
    hitstop: 0,
    shake: 0,
    time: 0,
  };
  return match;
}

function spawnSparks(match, hit, count) {
  for (let i = 0; i < count; i += 1) {
    const a = match.random() * Math.PI * 2;
    const speed = 60 + match.random() * 220;
    match.particles.push({
      kind: 'spark',
      x: hit.x,
      y: hit.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 40,
      age: 0,
      life: 0.28 + match.random() * 0.14,
      color: hit.blocked ? '#9fd8ff' : '#ffd23e',
    });
  }
}

function spawnDust(match, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    match.particles.push({
      kind: 'dust',
      x: x + (match.random() - 0.5) * 30,
      y: y - 4,
      vx: (match.random() - 0.5) * 60,
      vy: -20 - match.random() * 40,
      age: 0,
      life: 0.4 + match.random() * 0.2,
      color: '#c9a06a',
    });
  }
}

function startRound(match) {
  const [a, b] = match.fighters;
  resetFighter(a, START_X[0], 1);
  resetFighter(b, START_X[1], -1);
  match.projectiles = [];
  match.particles = [];
  match.timer = ROUND_TIME;
  match.roundWinner = null;
  match.timeWinner = null;
  match.phase = 'intro';
  match.phaseTime = 0;
  playSound('bell');
}

export function startMatch(match) {
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.round = 1;
  startRound(match);
}

function endRound(match, winner, byTimeout) {
  match.roundWinner = byTimeout ? null : winner;
  match.timeWinner = byTimeout ? winner : null;
  match.phase = 'roundEnd';
  match.phaseTime = 0;
  match.projectiles = [];
  if (!byTimeout) {
    winner.state = 'win';
    winner.stateTime = 0;
    winner.wins += 1;
    playSound('ko');
  } else {
    playSound('bell');
  }
}

function endMatch(match, winner) {
  match.matchWinner = winner;
  match.phase = 'matchEnd';
  match.phaseTime = 0;
}

/** One fixed tick. `intents` is { p1, p2 } from input.read(); sound plays only when enabled. */
export function updateMatch(match, intents, soundOn) {
  match.time += STEP;
  match.phaseTime += STEP;
  if (match.shake > 0) match.shake = Math.max(0, match.shake - STEP * 60);
  if (match.hitstop > 0) {
    match.hitstop -= STEP;
    return;
  }

  // Particles always age, even between phases.
  for (let i = match.particles.length - 1; i >= 0; i -= 1) {
    const p = match.particles[i];
    p.age += STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += 300 * STEP;
    if (p.age >= p.life) match.particles.splice(i, 1);
  }

  if (match.phase === 'intro') {
    if (match.phaseTime >= 1.4) {
      match.phase = 'fight';
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase === 'roundEnd') {
    if (match.phaseTime >= 2.4) {
      const winner = match.roundWinner || match.timeWinner;
      if (winner && winner.wins >= ROUNDS_TO_WIN) endMatch(match, winner);
      else if (match.roundWinner || match.timeWinner) {
        match.round += 1;
        startRound(match);
      } else {
        // A draw replays the same round.
        startRound(match);
      }
    }
    return;
  }

  if (match.phase !== 'fight') return;

  // The clock runs only while the fighters fight.
  match.timer -= STEP;
  if (match.timer <= 0) {
    match.timer = 0;
    const [a, b] = match.fighters;
    const winner = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
    endRound(match, winner, true);
    return;
  }

  const [a, b] = match.fighters;
  const eventsA = {};
  const eventsB = {};
  updateFighter(a, b, intents.p1, eventsA);
  updateFighter(b, a, intents.p2, eventsB);
  handleEvents(match, eventsA, soundOn);
  handleEvents(match, eventsB, soundOn);

  // Projectiles fly, hit, or fizzle at the arena's edge.
  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const p = match.projectiles[i];
    p.x += p.vx * STEP;
    p.life -= STEP;
    // A short ember trail.
    if (match.random() < 0.6) {
      match.particles.push({
        kind: 'ember', x: p.x - Math.sign(p.vx) * 14, y: p.y + (match.random() - 0.5) * 14,
        vx: -Math.sign(p.vx) * 30, vy: (match.random() - 0.5) * 30, age: 0, life: 0.25, color: '#ff8c2e',
      });
    }
    let consumed = false;
    for (const target of match.fighters) {
      if (target === p.owner || target.state === 'ko') continue;
      const dx = Math.abs(p.x - target.x);
      const inHeight = p.y > target.y - FIGHTER_H && p.y < target.y;
      if (dx < FIGHTER_W / 2 + 14 && inHeight) {
        const ev = {};
        applyProjectileHit(target, p, ev);
        handleEvents(match, ev, soundOn);
        consumed = true;
        break;
      }
    }
    if (consumed || p.x < ARENA_LEFT - 40 || p.x > ARENA_RIGHT + 40 || p.life <= 0) {
      match.projectiles.splice(i, 1);
    }
  }

  // A knockout ends the round.
  for (const f of match.fighters) {
    if (f.hp <= 0 && f.state === 'ko') {
      const winner = f === a ? b : a;
      endRound(match, winner, false);
      return;
    }
  }
}

function handleEvents(match, events, soundOn) {
  if (!events || Object.keys(events).length === 0) return;
  if (events.projectile) {
    match.projectiles.push({ ...events.projectile, life: 1.6 });
    if (soundOn) playSound('fireball');
  }
  if (events.landed) {
    spawnDust(match, events.landed.x, GROUND_Y, 5);
  }
  if (events.hit) {
    const hit = events.hit;
    spawnSparks(match, hit, hit.blocked ? 6 : hit.move.damage >= 10 ? 14 : 10);
    match.shake = hit.move.damage >= 10 ? 7 : 4;
    if (events.hitstop) match.hitstop = events.hitstop;
    if (soundOn) playSound(hit.blocked ? 'block' : hit.move === MOVES.kick ? 'kick' : 'punch');
  }
}
