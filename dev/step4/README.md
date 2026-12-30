# Step 4 working notes (temporary, delete before merging into main)

Goal: each map gets two enemies and one boss of its own. Interface: js/casts.js and js/cast-tools.js.
Approved design:
- eden: bud (seed bursts about 1 s after death, at most 8 seeds, none from burst kills), pollinator (heals nearby
  enemies, never bosses, drifts forward after each heal), boss "rampant blossom" (turning petal fan with gaps of at
  least 0.5 rad, then 3 root lines starting 122 px out once the petals cleared; seed pods below half health).
- ark: rider (lane lit about 1 s, near-horizontal lanes only), linked pylons (wire hurts after 0.6 s warm-up, at most
  about 180 px long, cut when either dies, off while frozen), boss chatterbox moves here (sound rings with one gap of
  at least 95 px near the player, about 180 px/s, 0.7 s preview; 2 or 3 marked laser lanes).
- snow: ice shell (ice absorbs most damage; a crystal breaking nearby breaks it), skater (aims, slides, overshoots,
  capped speed), boss "glacier colossus" (slam with 5 marked spike lanes, 0.95 s warning; ice plating with 2 or 3
  touch-only crystals about 150 px away that break it and stun for 2 s).
- The map's boss arrives at 3:15. Big floor attacks never overlap (claimFloor) and start only on screen.
- Win rate without shop upgrades should stay near 60 % on each map. Before step 4 the bot (botm.mjs, MP=<map>)
  won 69 % on eden (n=220), 63 % on ark (n=230), 55 % on snow (n=258).
- Status: eden built and merged into the working branch, 64.5 % (n=248), see tests/eden.mjs and botm-eden.mjs (its bot
  avoids the marks). snow 59.1 % (n=242), see tests/snow.mjs and botm-snow.mjs. ark 62 % (n=193), see
  tests/ark.mjs, soak-ark.mjs, botm-ark.mjs, web/shot-ark.cjs. All three built, read and merged.
Tests: copy tests/ to a scratch folder, copy js/ into new/js beside them, run `node X.mjs ./new`.
Nothing goes into main before the user says so.

## After step 4 (user, 12/30: "after the reset, optimise as much as you can, try everything you can think of")

Work on the working branch only, until 12:00 Taiwan time. One idea per commit, so the user can refuse any of them.
Never into main without asking. Old saves must keep loading. No outside services, no new dependencies.
Finish step 4 first, then in this order:
1. Measure before changing: frame time in heavy fights at 1080p and phone size, load time, memory over a long endless run.
   Keep only changes with a measured gain.
2. Balance: win rate per map and per character, weapons nobody picks or that win too much, coins per run.
3. Feel: enemy variety over the 5 minutes, dead moments in the timeline, clearer hits and warnings, new sounds per boss.
4. Layered music that follows the fight.
5. Achievements for the three map bosses; how each map's enemies work shown in the codex.
6. Difficulty tiers after the first win, and a daily challenge made from the date alone (no server).
7. Offline use and "add to home screen" (manifest and service worker): check first that updates still arrive.
8. Fresh review by an agent that wrote none of it, then fix what it proves.
Drop an idea that does not test well, and say so in the report.

## Final state (12/30)
Everything above is built, reviewed twice and tested. Win rates with bots: normal about 65 to 70 %,
Hard (half the shop) 32/44, Nightmare (whole shop) 14/35. Delete `dev/` when merging into main.
Known: ark.mjs "pylons" and "lane" fail about once in 12 runs, by chance, before these changes too.
Not tested: real phones, real controllers, Firefox, Safari, the music by ear.
