---
title: "Move Extra Action Button"
description: "Move the Extra Action Button and the alternate power bar anywhere on screen."
addon: ea
sidebar:
  order: 14
---

## Screenshots

![Default position](/images/addons/move-extra-action-button/extraactionbutton-png-5db394.webp)

![Moved to a new position](/images/addons/move-extra-action-button/extraactionbutton2-png-e20e12.webp)

## What it does

**Move Extra Action Button** adds a small mover frame for `ExtraActionButton1`, the big button some encounters and quests give you. Show the mover, drag it where you want and the button snaps to it. On Mists of Pandaria Classic it can also move the Alternate Power Bar.

## Features

- Blue mover frame for the Extra Action Button (`/eab`).
- Mists Classic only: orange mover frame for the Alternate Power Bar (`PlayerPowerBarAlt`) (`/eap`).
- The button is re-anchored to the mover on login, after combat and whenever the extra action bar, vehicle or alternate power bar updates.
- Never touches protected frames during combat (in Mists Classic the movers can't be dragged or toggled in combat either).
- Labels and help translated into 20 languages.

## Usage

- `/eab` — show or hide the Extra Action Button mover. Drag it with the left mouse button.
- `/eap` — show or hide the Alternate Power Bar mover (Mists Classic).
- `/eab help` or `/eap help` — list the commands (Mists Classic).

## Installation

Install it with the CurseForge app, the Wago app or WowUp, which keep it updated, or by hand:

1. Download the zip from the [latest release](https://github.com/Pirson-s-Addons/MoveExtraActionButton/releases/latest) or from [CurseForge](https://www.curseforge.com/wow/addons/move-extra-action-button).
2. Extract the `MoveExtraActionButton` folder into:
   - TBC Anniversary: `World of Warcraft/_anniversary_/Interface/AddOns/`
   - Mists of Pandaria Classic: `World of Warcraft/_classic_/Interface/AddOns/`
3. Restart WoW and enable the addon.

## Notes

- There are no options and no saved variables: the mover is a regular movable frame, so its position is kept by the game's own frame layout.
