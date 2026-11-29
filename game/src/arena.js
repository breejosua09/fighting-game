// The stage: a jungle clearing at dusk, drawn fresh every frame from plain canvas
// shapes — no image files, nothing fetched. A gradient sky, a low sun, layered
// tree silhouettes, swaying leaves, two torches and a dirt fighting ground.
// `time` drives the flicker and sway so the stage feels alive behind the fighters.

import { GROUND_Y, VIEW_H, VIEW_W } from './config.js';

function leaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawArena(ctx, time) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2b1d4e');
  sky.addColorStop(0.55, '#7a3b5e');
  sky.addColorStop(1, '#e8734a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  // Low sun and its glow.
  const glow = ctx.createRadialGradient(640, 470, 10, 640, 470, 260);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(340, 170, 600, 600);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(640, 470, 58, 0, Math.PI * 2);
  ctx.fill();

  // Far tree line.
  ctx.fillStyle = '#3d2b52';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= VIEW_W; x += 64) {
    const h = 120 + 46 * Math.sin(x * 0.021 + 1.7);
    ctx.lineTo(x, GROUND_Y - h);
    ctx.lineTo(x + 32, GROUND_Y - h - 34);
    ctx.lineTo(x + 64, GROUND_Y - h);
  }
  ctx.lineTo(VIEW_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Near tree line, darker, with trunks.
  ctx.fillStyle = '#241a38';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= VIEW_W; x += 96) {
    const h = 70 + 40 * Math.sin(x * 0.013 + 4.2);
    ctx.lineTo(x, GROUND_Y - h);
    ctx.lineTo(x + 48, GROUND_Y - h - 26);
    ctx.lineTo(x + 96, GROUND_Y - h);
  }
  ctx.lineTo(VIEW_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Hanging vines from the top corners, swaying gently.
  ctx.strokeStyle = '#1d5c33';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const x0 = 60 + i * 46;
    const sway = Math.sin(time * 0.9 + i * 1.3) * 10;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + sway, 90, x0 + sway * 1.6, 170 + i * 12);
    ctx.stroke();
    leaf(ctx, x0 + sway * 1.6, 170 + i * 12, 16, 0.6 + i, '#2f8f4e');
  }
  for (let i = 0; i < 4; i += 1) {
    const x0 = VIEW_W - 60 - i * 46;
    const sway = Math.sin(time * 0.9 + i * 2.1 + 2) * 10;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + sway, 90, x0 + sway * 1.6, 170 + i * 12);
    ctx.stroke();
    leaf(ctx, x0 + sway * 1.6, 170 + i * 12, 16, -0.6 - i, '#2f8f4e');
  }

  // Dirt ground.
  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  ground.addColorStop(0, '#6b4a2f');
  ground.addColorStop(1, '#3d2718');
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#7d5a38';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6);
  // Grass tufts and pebbles.
  ctx.strokeStyle = '#4c7a3d';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 53 + 31) % VIEW_W;
    const y = GROUND_Y + 14 + ((i * 37) % 88);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y - 12);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 8, y - 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6a44';
  for (let i = 0; i < 12; i += 1) {
    const x = (i * 173 + 90) % VIEW_W;
    const y = GROUND_Y + 26 + ((i * 61) % 70);
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTorch(ctx, 108, GROUND_Y, time, 0);
  drawTorch(ctx, VIEW_W - 108, GROUND_Y, time, 2.4);
}

function drawTorch(ctx, x, baseY, time, phase) {
  // Wooden post.
  ctx.fillStyle = '#4a2f1d';
  ctx.fillRect(x - 5, baseY - 96, 10, 96);
  ctx.fillStyle = '#6b4426';
  ctx.fillRect(x - 9, baseY - 104, 18, 12);
  // Flickering flame.
  const flick = Math.sin(time * 11 + phase) * 3 + Math.sin(time * 23 + phase * 2) * 2;
  const flame = ctx.createRadialGradient(x, baseY - 128, 2, x, baseY - 128, 34);
  flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
  flame.addColorStop(0.5, 'rgba(255, 140, 50, 0.55)');
  flame.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(x, baseY - 128, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - 112);
  ctx.quadraticCurveTo(x - 13, baseY - 138 - flick, x, baseY - 152 - flick);
  ctx.quadraticCurveTo(x + 13, baseY - 138 - flick, x + 9, baseY - 112);
  ctx.closePath();
  ctx.fill();
}
