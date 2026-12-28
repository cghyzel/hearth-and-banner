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

Play it at https://cghyzel.github.io/hearth-and-banner/. It can be put on an iPad or iPhone Home Screen, and plays offline after the first visit. What changed in each version is in [CHANGELOG.md](CHANGELOG.md), which the game also shows under "What's new".

The campaign's generals are based on real people where possible; those of the single battles are invented. Art, rules and text are original to this project. MIT licensed.

Made by Chris Ghyzel. More projects and writing at [cghyzel.github.io](https://cghyzel.github.io/).

## How it was made

Chris Ghyzel directed the game and made the design decisions. Claude Code, an AI coding agent, wrote the specs, code, tests and art. The first commit was on
22 December 2026, and version 1.0 followed five days later.

**1. The riskiest part first.** Battles are the heart of the game, so they were built as a prototype and played before any campaign existed.

**2. Write the rule, then build it.** Each behaviour is a numbered requirement in plain English, such as this one:

> **R-448** WHEN the player loses a city, to an enemy or to its own people, the news SHALL begin with it, and on a phone the map SHALL show it.

Tests carry the number of the requirement they check. `npm run spec:coverage` fails if a requirement has neither a test nor a manual check, and nothing is
deployed unless it passes.

**3. Rules apart from screens.** The rules in `src/core` know nothing about the page, and the same seed always gives the same game. So the same battles can be
played by touch, by tests, as text by AI players, or by the hundred to check balance.

**4. Playtest, fix, repeat.** AI agents played or reviewed builds in character: an armchair strategist, a min-maxer, a beginner, a casual player, a historian,
a Total War veteran, a tester out to break things, art critics, and others. Their reports led to fixes, and big changes to the rules went to Chris first. An
agent's score is an opinion, not proof that people have fun.

**5. A person decides.** Chris played the game, chose the sounds by ear, turned down ideas that didn't fit, and approved each release. Some of the most useful
findings came from that play and not from the agents: units that felt alike, a victory that didn't trigger, soldiers with odd arms.

**6. Keep the reasons.** Decisions are logged with who asked and why, including ideas that were turned down.

### What we would do differently

- **Test with real people sooner.** Agents are quick and thorough, but the person playing found what they missed. Most of the checks that need a real device are
  still open.
- **Fewer AI playtests, each with one question.** "Can a new player break a siege?" teaches more than another general review, and scores shouldn't decide when
  to publish.
- **Settle the art early.** The soldiers were redrawn several times. One finished figure, approved first, would have saved most of that.
- **Change one or two rules at a time.** Some updates changed many at once, which hid which one helped.
- **Tidy as you go.** The campaign screen grew into one file of 100,000 characters before it was split up for version 1.4.
- **Keep the specs current.** The vision still listed sound as "not yet" days after it was in the game.

### Where to look

| Read | For |
|---|---|
| [Vision](specs/00-vision.md) | What the game is meant to be |
| [Requirements](specs/01-requirements.md) | Every rule, numbered |
| [Design](specs/02-design.md) and [mechanics](specs/04-mechanics.md) | How it works, and the balance figures |
| [Decisions](specs/03-tasks.md) | What was chosen, and why |
| [Manual checks](specs/manual-checks.md) | What only a person with a real device can judge. Most are still open |

## Sounds

Sounds are mixed from recordings their makers released as CC0, with thanks: weapons by Ben Jaszczak and Brian Nelson (Still North Media), and
battle yells and grunts, from OpenGameArt; arrows, gunshots, cannon and falls by Joseph Sardin, [BigSoundBank.com](https://bigsoundbank.com). The horns, bells, drums and marching feet were made for this game.
