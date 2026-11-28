# Game design

The challenge defines the mandatory rules below. Values or behaviors not settled by the source are explicitly proposed.

## Match lifecycle

1. Open the main menu, inspect controls, change options or view Ranking and Match History.
2. Start a battle. Load or reuse required assets and offer a retry if loading fails. Start from a frozen snapshot of validated options and typed balance parameters.
3. Count 60–180 seconds of active play while the player steers and fights. Award one point per enemy destroyed by the player's attacks. A Chaser that explodes on player impact awards zero.
4. Pause on manual command, focus loss or hidden tab. Simulation, cooldowns and the timer stay suspended, and only a deliberate resume action restores gameplay. Clear held actions across the transition.
5. End on elapsed active time or zero player health. Freeze gameplay and show the ending reason, total score, actual duration and registration state. Play Again creates a new session with fresh entities, time, health and score.
6. Save the latest completed result and retain an unconfirmed submission for retry. Leaving the combat screen or reloading during a battle abandons it and creates no entry in either remote view.

## Arena and combat

| Entity or system | Required behavior |
| --- | --- |
| Arena | Visible water and at least one island that blocks ships and projectiles. The player stays within the arena. |
| Player | Advances and rotates both ways. Has finite health and takes damage from enemy fire and Chaser impact. Can move and fire concurrently. |
| Front cannon | Emits one projectile along the bow. |
| Left and right broadsides | Emit three parallel projectiles from the selected side. Each weapon respects its configured cooldown. |
| Chaser | Turns and moves toward the player, takes damage and respects island collisions. Contact with the player inflicts damage and destroys the Chaser with an explosion. |
| Shooter | Turns and moves toward the player. Fires within attack range, takes damage and respects island collisions. |
| Spawning | Runs on the configured interval during active combat with free spawn points sufficiently far from the player. A standard match presents both enemy types. |
| Projectile | Has an owner, direction, speed, damage and range or lifetime. Hits only eligible opposing targets. Applies damage once and disappears on eligible hit, island contact, expiration or leaving the arena. |
| Destruction and feedback | Destroyed enemies leave attacks and collision logic. Fire, impact, damage, deterioration and destruction are visually legible. |

## Screens and controls

| Screen | Mandatory elements |
| --- | --- |
| Main menu | Play, Options, keyboard and touch instructions, Ranking and Match History tabs |
| Options | Game session time and positive bounded enemy spawn time, with validation and persistence |
| Battle | PixiJS arena, on-ship health for every ship, score, remaining time, accessible state, pause, and touch controls |
| Result | Score, played time, end reason, recording status, Play Again and Main Menu |
| Ranking and Match History | Paged lists with the fields defined in [the requirements](REQUIREMENTS.md#screens-architecture-and-data) |

Support keyboard and touch for forward, left/right rotation and all three attacks. Present the final bindings in the UI. Keep menu actions keyboard navigable, use visible focus and manage dialog focus. Preserve arena bounds and rule units through responsive layout changes.

## Current balance and controls

- A standard match has 120 active seconds and a 3-second spawn interval. Options accept 60–180 seconds and a 2–10 second spawn interval. The first two valid spawns cover both enemy types and later spawns use equal weights.
- The arena uses two static islands. Spawn sites are at least 170 logical units from the player and 94 units from other enemies. A spawn can be skipped if all sites are occupied.
- Use W or Up Arrow for forward, S or Down Arrow for reverse, A/D or Left/Right Arrow to turn, Space for the frontal shot, Q/E for broadsides, and Esc to pause. Z also turns left. Reverse starts at 50% of forward speed and uses the same collision solver. Touch has separate Reverse, Forward, turn and fire buttons, with simultaneous pointers in portrait and landscape.
- The player has 100 health, a Chaser has 45, and a Shooter has 65. Chaser impact deals 25 damage. Shooter shots deal 10 damage within a 290-unit attack range. The frontal cannon deals 30 per shot and each broadside projectile deals 15. Cooldowns are 0.65 seconds frontal, 1.25 seconds per broadside, and 1.8 seconds for the Shooter.
- If defeat and timeout occur in the same fixed step, the result is defeat. Pale and amber trails distinguish player and enemy shots. The supplied sprites show flashes, hull deterioration, hits and explosions. Supplied WAVs add the start cue, cannon and broadside fire, impacts and explosions. Options persist the mute preference separately from gameplay settings.
