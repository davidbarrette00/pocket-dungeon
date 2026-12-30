# Pocket Dungeon

A one-thumb roguelike for your phone. Eighteen floors, six bosses, six heroes, four damage types, and moonstones that make every run stronger.

**Play:** https://davidbarrette00.github.io/pocket-dungeon/

## Add it to your phone

- **iPhone:** open the link in Safari, tap Share, then Add to Home Screen.
- **Android:** open the link in Chrome, open the menu, then Add to Home screen.

After the first visit it works offline. Progress is saved on that phone only.

## How it plays

- Pick one of six heroes: Warrior, Ranger, Mage, Rogue, Beastmaster or Berserker. Each has their own weapons, health, strength and *skill*, the round button on the right, which strikes and kills charge. The last three unlock by playing.
- Swipe to step, swipe at a foe to strike. Foes move only when you do.
- **Steel** crits, **Fire** burns, **Frost** freezes and cancels attacks, **Storm** arcs. Each has one weapon slot, and the hero always strikes with the best weapon for the foe. The mark by a foe shows its weakness.
- Hits from range *mark* a foe, up to twice, and the next close strike uses the marks for far more damage. A marked foe can be leapt at from three tiles away, and the landing hurts everyone around. Two marks also knock it back. Wands and javelins are weaker up close.
- The bag has three slots, each holding up to three of one item: potions, bandages, bombs, acid, smoke and blink stones.
- Kills in quick succession make a *streak*: more damage for each, and every third heals, charges the skill and drops gold.
- Altars grant *powers*, big abilities for that run only. One waits on the first floor and one after every boss. Eight of the 32 join once their *feat* is done, a goal listed in the main menu.
- Each hero has *mastery*, which grows with every run and lasts: more health and damage, a second skill at level 3, and more gifts at 5, 7 and 10.
- After the last boss the same run can go on for as long as it lasts, a little steeper every floor.
- Swipe into a barrel to kick it: it rolls until it hits something and blows up. Wands and javelins can set one off from afar. Foes knocked onto spikes are hurt.
- After each floor you choose between two paths, and each next floor has a twist: a moon vault, a powder store, a pitch dark hall and more.
- Cages hold companions: a wolf, drake, owl, fox or moss golem that fights beside you on its own. Tap its picture to switch between *attack* and *defend*, where it stays clear of foes and takes half damage. A companion that dies is gone for good.
- Every strike builds *flow*, twice as fast on a weakness. When it is full, the next strike is a *Surge*: all your weapons hit at once.
- **Gold** upgrades weapons and attributes during a run. **Moonstones** survive death and buy permanent upgrades from the main menu, which count at once. **Options** has the difficulty: Easy, Normal or Hard.

## Working on it

Plain JavaScript, no dependencies. All content and balance numbers are in `js/data.js`.

```
npm start          # serve locally
npm run balance    # how far a careful bot gets, run by run; add a depth and a hero: npm run balance -- 0 mage
npm test           # rules, map generation, full simulated runs
npm run build      # run after every change: stamps sw.js so phones pick up the update
                   # for a push that goes live, first raise RELEASE in js/version.js
```

Fonts: Jersey 15 and Figtree, both under the SIL Open Font License (see `fonts/`).
