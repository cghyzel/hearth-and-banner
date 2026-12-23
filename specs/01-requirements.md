# 01 — Requirements: battle prototype

EARS form. IDs are stable: do not renumber or reuse. Tests are named `R-xx: …`; the rest is in `manual-checks.md`.

## Formation and turns
- **R-01** THE GAME SHALL limit each side to 8 units, 4 in the front row and 4 in the back.
- **R-02** Each round, every unit still fighting SHALL act once, in an order set by speed and shown on screen.
- **R-03** The same seed and the same actions SHALL always give the same battle.
- **R-04** WHILE a column's front slot is occupied, its back unit SHALL be safe from melee; WHEN it empties, it is exposed.
- **R-05** Melee units in the back row SHALL NOT attack; spears SHALL reach from it, and ranged units SHALL hit either row.
- **R-06** Changing row SHALL swap a unit with whatever is in the slot in front of or behind it, and use its turn.

## Fighting
- **R-10** Fewer troops SHALL mean weaker attacks, and armour SHALL reduce damage.
- **R-11** Spears SHALL blunt a cavalry charge and strike back at it.
- **R-12** Guarding SHALL reduce damage until the unit's next turn.
- **R-13** THE GAME SHALL forecast damage before an action is confirmed, and the result SHALL fall inside the forecast.
- **R-14** Skills and commands SHALL need turns to recover before they can be used again.
- **R-15** Rain SHALL weaken ranged attacks; the ford SHALL weaken charges and units wading.

## Morale
- **R-20** Losses SHALL lower morale, and the fall of a comrade SHALL lower the whole side's.
- **R-21** WHILE morale is under 40 a unit SHALL waver and hit less hard; WHEN it reaches 0 the unit SHALL flee.
- **R-22** A general SHALL be able to rally a unit.

## Ending
- **R-30** A battle SHALL end when one side has nobody left, when the player retreats, or at nightfall after round 15,
  judged by the share of troops standing.
- **R-31** Auto-resolve SHALL use the same rules as play by hand.

## Generals
- **R-40** Generals SHALL each have a portrait, a voice, a signature command and a trait that helps their side.
- **R-41** Generals SHALL join only through story or conquest, never by hiring.
- **R-42** Hild SHALL join through the choice after battle 1, and a different reward SHALL come from refusing her.
- **R-43** Duncan SHALL be recruitable only if captured: beaten to the last man, not frightened off the field.

## Journey
- **R-50** THE GAME SHALL offer three linked battles, with a muster before each and a retry after a defeat.
- **R-51** THE GAME SHALL save after every action and resume mid-battle; an unreadable save SHALL be dropped safely.
- **R-52** After a battle, THE GAME SHALL collect ratings and a comment and turn them into text to copy or share. It SHALL
  NOT send anything anywhere itself.
- **R-53** A text version SHALL play the same rules, listing the state and every legal action.

## Screen
- **R-60** At 1210×834 and 834×1210, the whole battle SHALL fit without scrolling.
- **R-61** Touch targets SHALL be at least 48px, body text at least 17px, and nothing SHALL need hover.
- **R-62** An action with a target SHALL show its forecast and need a second tap to commit.
- **R-63** WHERE reduced motion is on, nothing SHALL shake or slide.
- **R-64** All art SHALL be original and drawn in code.

## Balance
- **R-70** Sensible play SHALL win each battle more often than careless play, and no simple habit SHALL win them all.
