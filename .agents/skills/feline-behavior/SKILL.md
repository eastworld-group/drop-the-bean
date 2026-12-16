---
name: feline-behavior
description: "Use for idle variety, mood, slow blinks, ear and tail language, attention seeking, kneading, grooming, loafing, yawns or behavior cooldowns in js/room.js, js/screens.js and js/art.js."
---

# Feline behavior for Drop the Bean

## 1. Scope in this repo

- `js/room.js:1045–1060` defines `PET_USES`, `petSpots` and `petDelay`. `petSeat` at 1098 gives each spot a pose.
- `newPet` at 1123 initializes `rest,energy,sleep,wake,smile,perk,happy,until,last,at,move,feather,clock`.
- `petSit` and `petArrive` at 1157 control release, stretch and return time. `petGo` at 1180 handles invitations.
- `petVisit` and `petIdle` at 1375–1402 prioritize different activities when possible.
- `roomUpdate` at 1406 owns scheduling, deadlines, pause rebasing, energy, sleep and sound crossings.
- `petMotion` at 1563 samples `loaf,yawn,stretch,blink,flick,look,swish,groom,wipe,lick,knead,wrap`.
- `petCat` at 1808 handles taps. `stepFeather` at 1897 and `roomStroke` at 1947 handle play and petting.
- `petExpression` at 2016 paints chatter and tongue. `drawPetBody` at 2027 maps these weights to `drawCat`.
- `js/screens.js:174–251,371–378` has `homeCat`, `homeUpdate`, `purrHome`, `drawHomeCat`, `homeBusy` and `drawHome`.
- `js/art.js:1148,1277,1470` gives `catFace`, `catNeck` and `paintHead`. Only `mood === "sad"` selects sad art.

## 2. Technical knowledge and math

### Translate a cue into an action

Use these as expressive choices for Bean. Read clusters of ear, eye, tail and stance cues together.

| Intention | Eyes and ears | Body and tail |
|---|---|---|
| Comfortable | Slow lid close, short hold, reopen, soft ears | Low chest movement, loose wrap, alternating knead |
| Curious | Open gaze shifts first, one ear swivels toward sound | Delayed head tilt, short tip curl |
| Tracking play | Fixate near toy, ears forward, hold blink | Weight back, tip twitch, one measured bat |
| Drowsy | Lids linger, ears relax outward | Tuck paws, lower shoulders, curl into loaf |
| Brief surprise | Short outward ear response then recover | Freeze, look, release tension without a repeated startle |
| Seeking attention | Look up, pause, small paw lift | Lean once toward viewer, return to quiet breathing |

- `paintHead` converts each ear weight to a 0.24-radian factor about its root. Positive values swivel outward.
- Bias just one ear with `p.ear` and `flick`. Check the mirrored room against unmirrored Home.
- Ordinary room blink uses `petBeat(age,0,0.18,0.27,0.52)`. Home closes in 0.22 s and reopens from 0.31 to 0.62.
- Use the longer Home contour for a relaxed slow blink. Combine closure weights with `Math.max`.
- `catFace` uses `awake*(1-max(smile,blink))` after clamping. Sad takes priority over the happy squint.
- `catNeck` follows live eyes at rate 32 and head at 14. Preserve direct `headLook` sampling for authored glances.
- `catPlume` uses `sway,swish,wrap,tailSide,tailCurl(lag),tailWag(lag)`. Keep the root quiet and cue the tip.

### Schedule at decision boundaries

Preserve existing randomness when tuning a single pose. For a requested new scheduler, reuse `petIdle`'s
eligible spots, activity variety and return path. Keep all added state transient and separate from `S`.
Initialize a cooldown map and chosen mood once per `newPet`. An example for the decision inside `petIdle` follows.

```js
function chooseVisit(p, spots, now, random) {
  const sleepy = p.sleep > .5 || (now - (p.lastYawn ?? -Infinity) < 8);
  const content = p.smile > .5 || (now - (p.lastPet ?? -Infinity) < 20);
  const mood = sleepy ? "sleepy" : content ? "content" : "curious";
  p.behaviorMood = mood;
  const until = p.cooldowns || (p.cooldowns = Object.create(null));
  let total = 0, chosen = null;
  for (const sp of spots) {
    const kind = PET_USES[sp];
    if (!kind || now < (until[sp] ?? -Infinity)) continue;
    const repeat = sp === p.last ? .12 : kind === PET_USES[p.last] ? .45 : 1;
    const bias = mood === "sleepy" ? (kind === "nap" ? 4 : .4) :
      mood === "content" ? (kind === "roll" ? 3 : 1) : (kind === "bat" ? 2 : 1);
    const weight = repeat * bias;
    total += weight;
    if (random() * total < weight) chosen = sp;
  }
  return chosen;
}
```

This weighted reservoir selects each eligible spot with probability `weight/sum(weights)`. Bias values are examples.
Use `p.clock` for now and for every cooldown expiry. It stops off-screen. `p.until` remains on global `time`.
On a valid selection call `petVisit(sp)` and set `p.cooldowns[sp] = p.clock + 18` as a trial interval.
If every spot is cooling down, schedule a later `p.until` and rest. Preserve the original empty-room fallback.
Inject a seeded test stream. Draw random values only on decisions, never from `petMotion` or a paint callback.
In `petCat` set `p.lastPet=p.clock`. During update record `p.lastYawn=p.clock` once when a visible yawn peaks.
The example remembers yawns for 8 s and petting for 20 s because `p.smile` can expire before a visit.
Keep behavior labels separate from `o.mood`. Clear memory with the live pet and leave the save untouched.

## 3. Animation principles applied to Bean

- Respect priority. Player input and a committed landing outrank autonomous visits. Home return precedes `petIdle`.
- Keep `!S.calm && !p.aside && !p.feather && time >= p.perk && !overlay` and no active trip.
- First visit delay is 3–6 s, subsequent 10–18 s. Return from naps after 7.5 s and ordinary activities after 5.8 s.
- While seated and free, wash begins 1.8 s after `since`. Two tongue peaks at wash ages 0.57 and 0.96 precede the wipe.
- Keep the cheek wipe near 1.7 s, a pause and the closing blink near 2.55 s. Yield to a feather or route.
- Loaf ramps over 0.4 s, holds to 4.6 and releases by 5. Yawn peaks at 0.85–1.18 and ends at 2.1 s.
- Waking from a deep nap can start the 1.35 s stretch. Let paws reach forward while the haunches lift.
- On Home, stagger `blinkAt,tiltAt,earAt,pawAt,curlAt,wrapAt`. `purrUntil` extends by 1.64 s on a tap.
- Room taps keep `TAP_HOP=0.6`, `PURR_SHOW=1.6`, meow cooldown 1.4 s and purr cooldown 1.3 s.
- Preserve the seven-tap discovery with gaps under 1.2 s. Never synthesize player taps to request attention.

## 4. Project rules

- Gestures 0.25–0.6 s, actions 0.6–2.6 s. Long rests include still holds between gestures.
- Knead at 2.0–2.4 presses/s. `sin(p.clock*π*2.2)` and its negative give 2.2 alternating presses/s.
- Groom in order of lick, wipe, pause, blink. Tail lag 0.08–0.15 s. Eyes lead head, then body.
- For ordinary visits preserve 2.4–2.6 foresteps/s with 62% stance and turns lasting 400–500 ms.
- Keep the original sleepy, rounded Canvas 2D art and English only. Never copy Drop the Cat assets.
- Keep round mitten paws. Forelegs stay within a head radius, with transformed length/width < 2.25. No long thin arms.
- Calm mode keeps final states and fades only, plus breathing, blinks and head turns. No jumps, flights, overshoot, camera moves or particles.
- Use elapsed seconds and `dt` at 30/60/120 Hz. Keep full refresh tied to visible motion.
- No per-frame gradients, `shadowBlur` or filters. Cache repeated shapes. Max 24 visible particles, life ≤ 0.9 s.
- Keep static portraits and board sleepers pixel-identical unless the task explicitly targets them.
- Preserve gameplay, immediate board input, saves and prices. Keep the plain HTML PWA free of engines and build steps.

## 5. Common mistakes and prohibited shortcuts

- Avoid one sine driving every part, frame-by-frame lottery draws, `Math.random()` in render and fresh per-frame choice arrays.
- Do not schedule from `drawHome`, overwrite a flight target, or make every idle moment an action.
- Never leave an expired deadline firing every update. Avoid adding cooldown seconds from different clocks.
- Avoid new save fields, automatic meow loops and actions that change the discovery counter.

## 6. Acceptance criteria

- No ineligible or cooling spot is selected. Zero eligible choices produce rest without a loop.
- Replaying identical decisions with a fixed stream produces the same order at 30/60/120 Hz.
- Guard wash samples exceed 0.99 at 0.57, 0.96, 1.70 and 2.55 s for lick, lick, wipe and blink.
- Home and room each show alternating kneads at the prescribed rate. A tap interrupts idle without stacking hops.
- Calm leaves feet stationary during autonomous idle. No visit starts behind an overlay or while decorating.

## 7. Testing and verification procedure

Run from the repository root. Node checks only the first expanded script with the glob, so also run the loop.

```sh
node --check js/*.js
for file in js/*.js; do node --check "$file" || exit 1; done
node tools/check.js
node tools/check-catanim.js
```

The stock guard checks geometry and selected 30/60/120 Hz traces. For raster checks use an available
`@napi-rs/canvas` installation. This example uses the local Codex runtime. Substitute its parent `node_modules` as needed.
Use the pre-change Git ref in place of `HEAD` if changes are already committed. Review commands write PNGs at the repo root.

```sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules${NODE_PATH:+:$NODE_PATH}"
node -p 'require.resolve("@napi-rs/canvas")'
node tools/check-catanim.js --review2 HEAD
node tools/check-catanim.js --review HEAD
```

Check the identical-render count and cached head hits from `--review2`. Inspect `review-catanim2.png` and `review-catanim.png`.
Serve with `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/tests/?run`.
Wait for the final summary. Record failures from `selfTest.report()` and any unavailable checks.

Make normal and ¼-speed PNG strips per `visual-qa` for blink, pre-loaf wrap, yawn, wash and petting.
`--review` includes loaf, yawn and knead. Add a wash strip starting at `p.since+1.8` and a close-up of each ear.
At 30/60/120 Hz log decision time, eligible weights, choice, cooldowns, mood and interruptions with the same seed.
Test one toy, multiple toys, no items, a rainy bedroom, kitchen fountain and garden butterfly.
Leave mid-wash, reopen, tap repeatedly and switch Calm during feather tracking. Check gaze and sound counts.

**Rule** — never claim visual verification without inspecting rendered frames.

## 8. References

- `MOTION.md` sections 1, 4, 6–7 and “Cat locomotion” on kneading, grooming and travel.
- Combine `character-animation` for acting, `procedural-motion` for clocks and `animation-director` for pacing.
- Use `visual-qa` to inspect whether adjacent behaviors read as distinct intentions.
