# Concept sketches for map-specific enemies (throwaway, design stage only)

The user has NOT approved building this. You draw what it would look like and check feasibility.
READ-ONLY on /home/user/doro-survivors: no edits, commits, branches or pushes. Write only in your own
folder, /tmp/claude-0/s/857646070872/scratchpad/step4/<map>/.

Game: static HTML5 canvas survivor game, vanilla ES modules. Look first at js/sprites.js (paintEnemy,
drawBossSprite, drawBattlefield, drawMapProp, drawGlow, drawPolygon, drawStar, drawDoro), js/config.js
(MAPS, ENEMY_TYPES), js/game.js (_updateWaveDirector, _pickEnemyType, _updateEnemies, _updateMapProps),
js/queen.js (an example of a boss with warnings and phases) and js/bursts.js.

## Deliver
1. `art.js`: ES module with one paint function per enemy and one for the boss, plain Canvas 2D, same visual
   language as today: dark body, thin bright outline, one glowing core, readable at real size
   (ordinary enemies radius 15-22, boss about 46-50). Shape must be recognisable without colour, and distinct from
   existing enemies. Original designs; do not copy characters or logos from any existing work.
2. `scene.png`: a 1000x560 mock battle at deviceScaleFactor 2 on the real map background (drawBattlefield with
   the map id), with a Doro, the map's prop, several of each new enemy among a few existing ones, and the boss
   showing its main attack WITH its warning marks. No text in the picture.
3. `sheet.png`: 1000x300 at scale 2: the two enemies and the boss, large, side by side on a dark background,
   each with its special behaviour visible. No text.
Look at both pictures yourself and improve them until they read clearly. Warnings on the ground must be clearly
different from decoration, and must not look like orange pickups.

Render: headless Chromium with the preinstalled Playwright (allowed; never install it). See
/tmp/claude-0/s/857646070872/scratchpad/web/lib.js for request interception on the host game.test; copy it, do not edit it.
Keep each command under about a minute, one browser at a time.

## Report (under 300 words)
- For each enemy and the boss: does the idea work with the engine as it is? Name the function it would hook into, and any clash
  (sprite cache, 260 enemy limit, recycling of far enemies, freeze/slow, bursts that fling enemies, dash, several bosses in endless).
- Fairness risks: hits the player cannot see coming, stacking with other bosses, phone screens (390x844).
- Anything in the idea you would change, with the reason.
