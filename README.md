# Hearth & Banner

An original medieval strategy RPG for the browser. Lead England, Scotland or the Angevins from 1138 to 1170, a summer and a winter at a time: run cities,
raise armies, study crafts, and fight battles of up to eight companies a side. Five set battles can be played on their own.

```
npm install
npm run dev                    # play
npm test                       # rules, journey, saves, balance
npm run spec:coverage          # every requirement has a test or a manual check
npm run playtest <name>        # text version, for AI playtesters
sh scripts/simulate-all.sh     # win rates of the set battles
npx vite-node scripts/simulate-campaign.ts -- 1 60   # whole campaigns, first seed and how many
```

Built spec-first: start with [specs/00-vision.md](specs/00-vision.md).

Play it at https://cghyzel.github.io/hearth-and-banner/. What changed in each version is in [CHANGELOG.md](CHANGELOG.md), which the game also shows under "What's new".

The campaign's generals are based on real people where possible; those of the single battles are invented. Art, rules and text are original to this project. MIT licensed.

Made by Chris Ghyzel. More projects and writing at [cghyzel.github.io](https://cghyzel.github.io/).

## Sounds

Sounds are mixed from recordings their makers released as CC0, with thanks: weapons by Ben Jaszczak and Brian Nelson (Still North Media), and
battle yells and grunts, from OpenGameArt; arrows, gunshots, cannon and falls by Joseph Sardin, [BigSoundBank.com](https://bigsoundbank.com). The horns, bells, drums and marching feet were made for this game.
