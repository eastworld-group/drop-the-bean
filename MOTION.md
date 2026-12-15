# Drop the Bean motion rulebook

How everything in the game moves. Builders follow this; reviews check against it.
The feel: a sleepy, happy cat. Soft, round, a little bouncy, never sharp or flashy.

## 1. Timing (seconds)

| Kind | Duration | Notes |
|---|---|---|
| Tap feedback (button squish, cell press) | 0.10 to 0.14 | squish to 0.94, spring back |
| Small UI (toast, chip, tab underline) | 0.18 to 0.24 | |
| Card enter | 0.28 to 0.34 | rise 16 px + fade, slight overshoot |
| Card exit | 0.16 to 0.20 | faster than enter, no overshoot |
| Reward beat (one star, one coin, one item) | 0.22 to 0.30 each | stagger 0.12 to 0.16 between beats |
| Whole reward sequence | 1.0 to 1.6 | always skippable with one tap |
| Cat gesture (paw lift, ear flick) | 0.25 to 0.6 | |
| Cat action (jump, stretch, scratch bout) | 0.6 to 2.6 | |

Board play stays snappy: nothing on the board may delay the next slide.

## 2. Easing

- Enter: easeOutBack with a small overshoot (about 1.2). Exit: easeInCubic.
- Moves between two places: easeInOutSine or easeInOutCubic. Never linear, except spins and scrolling.
- Things that fall or jump: real arcs (gravity), fast at contact, then squash.
- Particles: fade with easeOutQuad, shrink as they fade. Max life 0.9 s.

## 3. The four beats of any reward

1. **Anticipation** (0.10 to 0.18): a small wobble, crouch or squeeze before the good thing.
2. **Pop** (0.12 to 0.20): scale up to 1.25 to 1.35 and back, with a sparkle.
3. **Travel** (0.35 to 0.6): the reward flies on an arc to where it lives (coin counter, cat's head, room spot).
4. **Settle** (0.15 to 0.25): the place it lands bumps (scale 1.12) and shines once.

Skip: a tap jumps to the final state at once, with no particles left behind.

## 4. Cat body rules

- Paws are round mittens. A foreleg is short and chunky, never longer than the head radius, never a thin tube.
- Reach by moving the shoulders and body toward the target, not by stretching the arm.
- Every action has anticipation (crouch, ears back, look at target), action, follow-through (tail lags, ears settle).
- The tail always lags the body by 0.08 to 0.15 s and keeps moving a moment after the body stops.
- Eyes lead, head follows, body follows the head.
- Contact must be real: paws that scratch touch the post, paws that bat touch the toy, feet that walk stay planted.
- Objects she touches react: the post wobbles, fluff falls where the paw is, toys roll.

## 5. Effects rules

- Particles: at most 24 on screen in normal mode, cached sprites, warm palette (gold, cream, soft pink). No harsh white flashes.
- Light rays and glows: soft, pale, short (under 0.6 s).
- Nothing overlaps text or the cats' faces. Popups like "x4" sit above the bed, clear of the cats.
- Text that matters (stars, coins, item names) is large enough to read on a 375 pt phone: 14 pt minimum.

## 6. Calm mode

Calm mode keeps fades and the final states only. No particles, no flights, no overshoot, no camera moves. The cat breathes, blinks and turns her head; no jumps.

## 7. Performance

- Time based (dt) everywhere, same look at 30, 60 and 120 Hz.
- Full frame rate only while something visibly moves, then back to the idle refresh.
- No per-frame gradient creation, no shadows or filters, capped particles, pre-rendered sprites for repeated shapes.
