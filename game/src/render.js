// Everything the eye sees: the fighters (canvas-drawn original sprites — a striped
// tiger brawler and a hornbill striker, no borrowed art), the HUD (health bars,
// round timer, round pips, special cooldown), hit sparks, dust, projectiles and the
// title / round / K.O. / winner banners. The renderer only reads the match; it
// never changes it.

import { FIGHTER_H, FIGHTER_W } from './fighter.js';
import { GROUND_Y, MOVES, ROUND_TIME, VIEW_H, VIEW_W } from './config.js';
import { drawArena } from './arena.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function bar(ctx, x, y, w, h, frac, color, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
}

function outlinedText(ctx, text, x, y, size, color, align = 'center') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = 'rgba(20, 10, 30, 0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** The drawn sprite is taller than the 148-unit skeleton it was posed on. */
const SPRITE_SCALE = 182 / 148;

/** Draw one fighter at its position, posed by its state and stateTime. */
function drawFighter(ctx, f, time) {
  const def = f.def;
  const bob = f.state === 'idle' ? Math.sin(time * 3 + f.x) * 3 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(time * 12) * 10 : 0;
  const isKo = f.state === 'ko';
  const isWin = f.state === 'win';

  ctx.save();
  ctx.translate(f.x, f.y + bob);
  if (isKo) {
    // Lying flat on the ground: rotate the whole body onto its back, stars circling.
    ctx.translate(0, -12);
    ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
    ctx.rotate(-f.facing * Math.PI * 0.47);
    drawBody(ctx, f, def, 0, false);
    ctx.restore();
    ctx.save();
    const sx = f.x - f.facing * 30;
    const sy = f.y - 132 + Math.sin(time * 4) * 4;
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + (i * Math.PI * 2) / 3;
      drawStar(ctx, sx + Math.cos(a) * 22, sy + Math.sin(a) * 8, 7);
    }
    ctx.restore();
    return;
  }
  ctx.scale(f.facing * SPRITE_SCALE, SPRITE_SCALE);
  if (f.state === 'hit' || f.state === 'blockstun') ctx.rotate(-0.08 * Math.sin(f.stateTime * 30));
  if (isWin) ctx.translate(0, -Math.abs(Math.sin(time * 5)) * 12);

  drawBody(ctx, f, def, walkSwing, false);
  ctx.restore();
}

function drawBody(ctx, f, def, walkSwing, lying) {
  const t = f.stateTime;
  const punchExt = f.state === 'punch' ? punchExtend(t) : 0;
  const kickExt = f.state === 'kick' ? kickExtend(t) : 0;
  const specialGlow = f.state === 'special' ? specialCharge(t) : 0;

  // Legs.
  ctx.fillStyle = def.dark;
  if (lying) {
    ctx.fillRect(-26, -16, 52, 14);
    ctx.fillRect(-26, 2, 52, 14);
  } else {
    const legA = walkSwing;
    const legB = -walkSwing;
    ctx.save();
    ctx.translate(-8, -58);
    ctx.rotate(legA * 0.02);
    ctx.fillRect(-9, 0, 18, 58);
    ctx.restore();
    ctx.save();
    ctx.translate(10, -58);
    ctx.rotate(legB * 0.02);
    ctx.fillRect(-9, 0, 18, 58);
    ctx.restore();
    // Belt.
    ctx.fillStyle = def.accent;
    ctx.fillRect(-30, -66, 60, 10);
  }

  // Torso.
  ctx.fillStyle = def.body;
  roundRect(ctx, -30, -128, 60, 66, 12);
  ctx.fill();
  if (def.kind === 'tiger') {
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-28, -116 + i * 16);
      ctx.lineTo(-8, -110 + i * 16);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.ellipse(0, -96, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back arm (guard).
  ctx.fillStyle = def.dark;
  ctx.save();
  ctx.translate(-22, -118);
  ctx.rotate(f.state === 'block' || f.state === 'blockstun' ? -0.5 : 0.5);
  ctx.fillRect(-8, -8, 16, 42);
  ctx.restore();

  // Front arm: punch extends it, special charges a glow in the palm.
  ctx.save();
  const armY = -118;
  ctx.translate(20 + punchExt, armY);
  if (f.state === 'block' || f.state === 'blockstun') ctx.rotate(-1.1);
  else if (f.state === 'punch') ctx.rotate(0);
  else ctx.rotate(0.7);
  ctx.fillStyle = def.body;
  ctx.fillRect(-8, -8, 26 + punchExt, 16);
  // Fist.
  ctx.fillStyle = def.trim;
  ctx.beginPath();
  ctx.arc(20 + punchExt, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  if (specialGlow > 0) {
    const g = ctx.createRadialGradient(24, 0, 2, 24, 0, 26 * specialGlow + 8);
    g.addColorStop(0, 'rgba(255, 180, 60, 0.95)');
    g.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(24, 0, 26 * specialGlow + 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Head.
  ctx.save();
  ctx.translate(4, -150);
  if (def.kind === 'tiger') {
    // Ears.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(-10, -28);
    ctx.lineTo(-2, -14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.lineTo(16, -28);
    ctx.lineTo(22, -10);
    ctx.closePath();
    ctx.fill();
    // Face.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.arc(2, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.ellipse(8, 10, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stripes on the forehead.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 8 - 2, -22);
      ctx.lineTo(i * 8 + 2, -12);
      ctx.stroke();
    }
  } else {
    // Crest.
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-14, -10);
    ctx.quadraticCurveTo(-6, -34, 10, -30);
    ctx.quadraticCurveTo(2, -18, -2, -12);
    ctx.closePath();
    ctx.fill();
    // Head.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.arc(2, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    // Big hornbill beak.
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(16, -8);
    ctx.quadraticCurveTo(52, -6, 50, 6);
    ctx.quadraticCurveTo(30, 12, 14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.quadraticCurveTo(34, -20, 44, -8);
    ctx.quadraticCurveTo(28, -4, 14, -4);
    ctx.closePath();
    ctx.fill();
  }
  // Eye: narrowed when attacking or blocking, wide otherwise.
  const eyeH = f.state === 'punch' || f.state === 'kick' || f.state === 'block' ? 3 : 6;
  ctx.fillStyle = '#141021';
  ctx.beginPath();
  ctx.ellipse(10, -4, 5, eyeH, 0, 0, Math.PI * 2);
  ctx.fill();
  // Angry brow while attacking.
  if (f.state === 'punch' || f.state === 'kick' || f.state === 'special') {
    ctx.strokeStyle = '#141021';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(18, -10);
    ctx.stroke();
  }
  ctx.restore();

  // Kicking leg, extended forward.
  if (kickExt > 0) {
    ctx.fillStyle = def.dark;
    ctx.save();
    ctx.translate(10, -58);
    ctx.rotate(-1.35);
    ctx.fillRect(-9, -kickExt - 8, 18, kickExt + 20);
    ctx.restore();
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.arc(10 + kickExt + 4, -58 - kickExt * 0.28, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail for the tiger, wing for the hornbill.
  if (def.kind === 'tiger') {
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    const wag = Math.sin(f.stateTime * 6 + (f.state === 'idle' ? 0 : 2)) * 8;
    ctx.beginPath();
    ctx.moveTo(-28, -70);
    ctx.quadraticCurveTo(-58, -60 + wag, -62, -96 + wag);
    ctx.stroke();
  } else {
    ctx.fillStyle = def.dark;
    ctx.save();
    ctx.translate(-24, -112);
    ctx.rotate(0.4 + Math.sin(f.stateTime * 4) * 0.06);
    ctx.beginPath();
    ctx.ellipse(-12, 0, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function punchExtend(t) {
  const f = t * 60;
  if (f < MOVES.punch.startup) return (f / MOVES.punch.startup) * 18;
  if (f < MOVES.punch.startup + MOVES.punch.active) return 46;
  const r = (f - MOVES.punch.startup - MOVES.punch.active) / MOVES.punch.recover;
  return Math.max(0, 46 * (1 - r));
}

function kickExtend(t) {
  const f = t * 60;
  if (f < MOVES.kick.startup) return (f / MOVES.kick.startup) * 14;
  if (f < MOVES.kick.startup + MOVES.kick.active) return 62;
  const r = (f - MOVES.kick.startup - MOVES.kick.active) / MOVES.kick.recover;
  return Math.max(0, 62 * (1 - r));
}

function specialCharge(t) {
  const f = t * 60;
  if (f < MOVES.special.startup) return f / MOVES.special.startup;
  return 0;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const age = p.age / p.life;
    ctx.globalAlpha = Math.max(0, 1 - age);
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      drawStar(ctx, p.x, p.y, 10 * (1 - age * 0.6));
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + age * 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ember') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawProjectiles(ctx, projectiles, time) {
  for (const p of projectiles) {
    const pulse = 1 + Math.sin(time * 18) * 0.12;
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30 * pulse);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.4, '#ffb03a');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a14';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  // Health bars.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 6;
  roundRect(ctx, 40, 26, 480, 30, 6);
  ctx.fillStyle = '#2a1a2e';
  ctx.fill();
  roundRect(ctx, 760, 26, 480, 30, 6);
  ctx.fillStyle = '#2a1a2e';
  ctx.fill();
  ctx.restore();
  bar(ctx, 42, 28, 476, 26, a.hp / 100, a.hp > 30 ? '#ffcf3d' : '#ff4d3d', 'transparent');
  const bw = 476 * Math.min(1, Math.max(0, b.hp / 100));
  ctx.fillStyle = b.hp > 30 ? '#ffcf3d' : '#ff4d3d';
  ctx.fillRect(760 + 476 - bw + 2, 30, Math.max(0, bw - 4), 22);
  // Names + round pips.
  outlinedText(ctx, a.def.name, 44, 74, 22, '#ffffff', 'left');
  outlinedText(ctx, b.def.name, 1236, 74, 22, '#ffffff', 'right');
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(150 + i * 24, 74, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1130 - i * 24, 74, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = '#2a1a2e';
  ctx.beginPath();
  ctx.arc(640, 52, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  outlinedText(ctx, String(Math.max(0, Math.ceil(match.timer))), 640, 53, 30, '#ffffff');
  // Special cooldown bars ("JURUS").
  outlinedText(ctx, 'JURUS', 44, 100, 13, 'rgba(255,255,255,0.75)', 'left');
  outlinedText(ctx, 'JURUS', 1236, 100, 13, 'rgba(255,255,255,0.75)', 'right');
  const coolA = 1 - Math.min(1, a.specialCooldown / MOVES.special.cooldown);
  const coolB = 1 - Math.min(1, b.specialCooldown / MOVES.special.cooldown);
  bar(ctx, 44, 108, 150, 8, coolA, coolA >= 1 ? '#ff8c2e' : '#7a5a3a', 'rgba(0,0,0,0.45)');
  bar(ctx, 1236 - 150, 108, 150, 8, coolB, coolB >= 1 ? '#ff8c2e' : '#7a5a3a', 'rgba(0,0,0,0.45)');
  if (coolA >= 1) outlinedText(ctx, 'SIAP!', 202, 112, 13, '#ffb03a', 'left');
  if (coolB >= 1) outlinedText(ctx, 'SIAP!', 1078, 112, 13, '#ffb03a', 'right');
}

function drawBanner(ctx, match, time) {
  if (match.phase === 'intro') {
    outlinedText(ctx, `RONDE ${match.round}`, 640, 300, 64, '#ffffff');
    if (match.phaseTime > 0.7) outlinedText(ctx, 'BERTARUNG!', 640, 390, 44, '#ffd23e');
  } else if (match.phase === 'roundEnd') {
    if (match.roundWinner) {
      outlinedText(ctx, 'K.O.!', 640, 280, 96, '#ff4d3d');
      outlinedText(ctx, `${match.roundWinner.def.name} MEMENANGKAN RONDE ${match.round}`, 640, 380, 34, '#ffffff');
    } else {
      outlinedText(ctx, 'WAKTU HABIS!', 640, 280, 72, '#ffd23e');
      outlinedText(ctx, match.timeWinner ? `${match.timeWinner.def.name} UNGGUL` : 'SERI — RONDE DIULANG', 640, 380, 34, '#ffffff');
    }
  } else if (match.phase === 'matchEnd') {
    const w = match.matchWinner;
    outlinedText(ctx, `${w.def.name} JUARA!`, 640, 260, 84, '#ffd23e');
    outlinedText(ctx, `${w.def.title} — ${w.wins} : ${match.fighters[1 - match.fighters.indexOf(w)].wins}`, 640, 350, 30, '#ffffff');
    outlinedText(ctx, 'Tekan ENTER untuk tanding ulang', 640, 420, 24, '#ffffff');
  }
}

function drawTitle(ctx, match, time) {
  ctx.fillStyle = 'rgba(16, 8, 28, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlinedText(ctx, 'RIMBA RUMBLE', 640, 150, 88, '#ffd23e');
  outlinedText(ctx, 'Duel Dua Petarung Rimba', 640, 220, 30, '#ffffff');
  outlinedText(ctx, `${match.fighters[0].def.name} — ${match.fighters[0].def.title}`, 330, 300, 26, '#ff9a5c');
  outlinedText(ctx, 'VS', 640, 300, 34, '#ffffff');
  outlinedText(ctx, `${match.fighters[1].def.name} — ${match.fighters[1].def.title}`, 950, 300, 26, '#5cd6c4');
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) outlinedText(ctx, 'Tekan ENTER untuk mulai', 640, 480, 28, '#ffffff');
  outlinedText(ctx, 'P1: A/D gerak · W lompat · S tahan · F pukul · G tendang · H jurus api', 640, 560, 20, 'rgba(255,255,255,0.85)');
  outlinedText(ctx, 'P2: ←/→ gerak · ↑ lompat · ↓ tahan · , pukul · . tendang · / jurus api', 640, 592, 20, 'rgba(255,255,255,0.85)');
  outlinedText(ctx, 'P jeda · M suara · Menang 2 ronde untuk jadi juara', 640, 632, 18, 'rgba(255,255,255,0.65)');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(16, 8, 28, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlinedText(ctx, 'JEDA', 640, 330, 72, '#ffffff');
  outlinedText(ctx, 'Tekan P untuk lanjut', 640, 410, 24, '#ffffff');
}

/** Paint the whole frame for the match's current screen. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(match, time) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
      const ox = (canvas.width - VIEW_W * scale) / 2;
      const oy = (canvas.height - VIEW_H * scale) / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#141021';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      if (match.shake > 0) {
        ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
      }
      drawArena(ctx, time);
      drawProjectiles(ctx, match.projectiles, time);
      // The fighter further back (higher y) draws first; here both stand on one line,
      // so the loser of a round draws first and the winner on top.
      const [a, b] = match.fighters;
      const order = a.state === 'ko' ? [a, b] : b.state === 'ko' ? [b, a] : [a, b];
      for (const f of order) drawFighter(ctx, f, time);
      drawParticles(ctx, match.particles);
      drawHud(ctx, match);
      drawBanner(ctx, match, time);
      if (match.phase === 'title') drawTitle(ctx, match, time);
      if (match.phase === 'paused') drawPaused(ctx);
      // Controls reminder, small, during a fight.
      if (match.phase === 'fight') {
        outlinedText(ctx, 'P1: F pukul · G tendang · H jurus    |    P2: , pukul · . tendang · / jurus', 640, VIEW_H - 16, 15, 'rgba(255,255,255,0.6)');
      }
      ctx.restore();
    },
  };
}
