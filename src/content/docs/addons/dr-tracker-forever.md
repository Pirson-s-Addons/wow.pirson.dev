---
title: "DR Tracker Forever"
description: "How long the next crowd control lasts on your target, your focus and you."
addon: dr
sidebar:
  order: 10
---

## Screenshots

![Two crowd control categories](/images/addons/dr-tracker-forever/screenshot_2-png-063d5d.webp)

![Diminishing returns step by step](/images/addons/dr-tracker-forever/screenshot_3-png-6d48d2.webp)

## What it does

Every crowd control of the same type in a row lasts less: the first one in full, the second half,
the third a quarter, and after that the enemy is immune, until 18 seconds after the last one ends.
**DR Tracker Forever** shows it as icons above your target, focus and player frames: the border and
the text say how long the **next** one lasts (50%, 25%, 0%) and the spiral shows when it resets.

WoW Forever hides the combat log from addons and its own DR system is switched off, so the DR is
counted from **your casts and your group's**, the misses and immunities the game reports, and the
effects the game lets addons see (all of them out of combat).

Crowd control is grouped into DR categories like in WoW Classic. **Kidney Shot**, **Frost Shock** and
**Mind Control** have their own DR; stuns and roots from talents and weapons (Impact, Mace
Specialization, Improved Hamstring...) are tracked apart from the regular ones; Scatter Shot counts as
an incapacitate. Blind, Turn Undead, Shackle Undead, silences and Disarm are not shown: they have no DR
in Classic.

## Commands

- `/drf` — settings
- `/drf unlock` / `/drf lock` — move the icons
- `/drf test` — sample icons for 20 seconds
- `/drf clear` — forget every tracked DR
