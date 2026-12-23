# Hearth & Banner (prototype)

An original medieval strategy RPG for the browser. This first piece is the battle system: three linked fights, up to
eight companies a side, four in front and four behind, led by generals you win over along the way.

```
npm install
npm run dev                    # play
npm test                       # rules, journey, saves, balance
npm run spec:coverage          # every requirement has a test or a manual check
npm run playtest <name>        # text version, for AI playtesters
sh scripts/simulate-all.sh     # win rates
```

Built spec-first: start with [specs/00-vision.md](specs/00-vision.md).

Play it at https://cghyzel.github.io/hearth-and-banner/. It is an early prototype, and balance is still being tuned.

All characters are invented. Names, art, rules and text are original to this project. MIT licensed.
