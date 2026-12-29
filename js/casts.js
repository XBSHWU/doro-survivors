// ============================================================
// DORO SURVIVORS 2.0 — Enemies and bosses that belong to one map
// ============================================================
//
// A cast is an object; only `boss` is required.
//   boss                   type that arrives at 3:15 and joins the endless bosses
//   types                  stats, same shape as ENEMY_TYPES, plus optional
//                            tip         I18N key of the banner at its first arrival each run
//                            ownTravel   never pushed, flung or recycled by the engine
//                            harmless    touching it does not hurt
//   painters               how to draw each type, see enemyPainters in sprites.js
//   create()               state for one run, kept in game.castState
//   pick(minute, endless, game)  type for an ordinary spawn, or null for a common enemy
//   spawned(game, e)       a new enemy of this cast exists; give it `e.own` state here
//   update(game, dt)       once a frame, before enemies move: hazards and timed events
//   move(game, e, dt, to)  sets e.vx and e.vy; to = { dx, dy, dist, slowMult, room }.
//                            Frozen enemies do not get here
//   takeDamage(game, e, damage)      returns the damage it really takes
//   killed(game, e, weaponId)        any enemy died, bosses and common ones too
//   propBroken(game, prop)           a crate or crystal is about to break
//   drawFloor(ctx, game)   above pickups, below enemies (world coordinates)
//   drawOver(ctx, game)    above enemies, below Doro

import { enemyPainters } from './sprites.js';
import { edenCast } from './cast-eden.js';
import { arkCast } from './cast-ark.js';
import { snowCast } from './cast-snow.js';

export const CASTS = { eden: edenCast, ark: arkCast, snow: snowCast };

for (const cast of Object.values(CASTS)) Object.assign(enemyPainters, cast.painters);
