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
  won 67 % on eden, 66 % on ark, 56 % on snow, about 105 runs each.
Tests: copy tests/ to a scratch folder, copy js/ into new/js beside them, run `node X.mjs ./new`.
Nothing goes into main before the user says so.
