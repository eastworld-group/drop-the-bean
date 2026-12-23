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

## Cat locomotion (director's rules, from the 2026-12-15 research audit)

The cat is a round, soft body carried by two tiny alternating mittens. Four feet exist and plant correctly, but the eye should mostly read two.

- **Walk is a four-beat lateral sequence**: left hind 0.00, left fore 0.25, right hind 0.50, right fore 0.75, each foot grounded 62% of the cycle. Never a diagonal-pair trot for ordinary room walking.
- **Cadence**: cruise 2.4 to 2.6 forefoot steps per second, never above 3.0. Travel time comes from cadence, not the other way round. Ease in and out over about 240 ms.
- **Silhouette while walking**: torso about 1.14 wide by 0.90 tall (not stretched flat), only 5 to 8 units of leg below the belly, feet tucked near the centre line (front tracks about 6 apart, rear about 5), planted legs within 15 degrees of vertical (25 max), swinging legs within 30. Toe lift 3 to 4 front, 2 to 3 rear.
- **Layering**: far legs, then torso and sweater, then near legs, then head. Two dominant paws in most frames, sometimes three, never a readable four-paw spread. Walking toward or away from the camera hides the hind feet behind the belly.
- **Weight**: soft contact, a small settle (about 2.5% squash), passing pose lifts the belly. Body bob 3 to 4 units twice per stride, head bob about half that and 60 to 90 ms late. Small opposing shoulder and hip roll.
- **Face follows travel**: eyes lead by about 80 ms, head by about 120 ms, then body. Features shift toward the direction of travel (a gentle three-quarter look) while hats and sweaters stay fitted.
- **Starts, stops and turns**: weight shifts before the first step; the last step is shorter and the hind feet gather; turns take 400 to 500 ms, head first, then shoulders, then hips; tail follows last.
- **Scratching**: side or strong three-quarter view. The post is taller than the standing cat (about 110 to 115%). Hind feet planted beside it, body stretched tall and leaning in, both forepaws high and together, then alternate long downward pulls (about 26 units, about 320 ms each, 200 ms pull and 120 ms return) while the other paw stays high. Tail low behind the hips for balance. Both paws grip the half of the post that faces the cat, never past its far side. The head stays above the chest, each arm grows out of the shoulder with a soft elbow, and a sleeve covers it from the shoulder to the cuff. Nothing (hat pom-pom included) covers the paws.
- **Jumps**: about 320 ms crouch and measure, 500 to 750 ms flight, land front paws first, hind 80 to 110 ms later, 220 ms recovery.
- **Kneading** 2.0 to 2.4 presses per second. **Grooming**: lick paw, wipe cheek, pause, blink.

## Soft beds (2026-12-23)

- Bed art is sculpted once per shape, color and screen size (`bedArt` in js/art.js): a height map lit from the upper left, cached as one picture plus one feathered shadow. Never light it per frame.
- A bed leans and stretches with its speed on a damped spring (`wobble` in js/play.js), then squashes and settles in about 0.4 seconds. The lean never exceeds 0.2 of a square and never changes the puzzle.
- Stopping against something nudges it (`jostle`): the next bed wobbles, the next sleeping cat rocks and flicks an ear. Picking up a bed makes its own cats' ears flick.
- Calm mode has none of this.
