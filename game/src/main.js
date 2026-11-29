// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The match moves between title, intro, fight, round end
// and match end, with a pause screen on top.
//
// ?seed=N fixes the match's random stream. ?shot=title|fight|special|ko (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createMatch, startMatch, updateMatch } from './game.js';
import { createRenderer } from './render.js';
import { ensureAudio, isMuted, playSound, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, match.time + 0.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let soundOn = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (match.phase === 'title' || match.phase === 'matchEnd') {
        soundOn = true;
        startMatch(match);
        announce('Round 1. Fight!');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (match.phase === 'fight' || match.phase === 'intro') {
        match.pausedFrom = match.phase;
        match.phase = 'paused';
        announce('Paused.');
      } else if (match.phase === 'paused') {
        match.phase = match.pausedFrom || 'fight';
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const intents = input.read();
    if (match.phase !== 'title' && match.phase !== 'paused') {
      // Attack presses are edges: they must fire once, on the first sub-step of
      // the frame, not again on every catch-up step after a stall.
      const empty = { p1: {}, p2: {} };
      let first = true;
      while (accumulator >= STEP) {
        updateMatch(match, first ? intents : empty, soundOn && !isMuted());
        first = false;
        accumulator -= STEP;
        if (match.phase === 'title' || match.phase === 'paused') break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, now / 1000);
  }

  // Leaving the tab pauses a running fight rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (match.phase === 'fight' || match.phase === 'intro')) {
      match.pausedFrom = match.phase;
      match.phase = 'paused';
      announce('Paused.');
    }
  });

  announce('Rimba Rumble. Press Enter to start. Player 1: A S D F G H. Player 2: arrow keys, comma, period, slash.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
