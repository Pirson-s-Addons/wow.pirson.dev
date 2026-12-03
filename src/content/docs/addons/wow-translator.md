---
title: "WoW Translator"
description: "Translates WoW chat slang, abbreviations and dungeon names into 44 languages."
addon: wt
sidebar:
  order: 1
---

## Screenshots

![How to use WoW Translator v2.00](/images/addons/wow-translator/maxresdefault-25793e.webp)

[▶ How to use WoW Translator v2.00](https://www.youtube.com/watch?v=DmyrbF9iDdQ)

![All languages in chat, in real time](/images/addons/wow-translator/languajes-png-130a70.webp)

## What it does

WoW Translator reads incoming chat messages and adds the meaning of WoW jargon next to each term, in the colour you choose. A message like `LFM ICC HC 25m Need Tank and Healer` keeps its original text, with the translation of every recognised acronym or word added in brackets. Nothing is sent for you: it only annotates what you receive.

## Features

- Translates dungeon and raid acronyms, slang, classes, roles, stats, professions, combat, trade, group, guild and status terms.
- 44 target languages; defaults to your game client's language.
- Whole sentences: typical messages (looking for group, recruiting, trade, crafters, portals, guild recruiting) also get the full sentence on a line below, in the speaker's voice, in 20 languages.
- Zone, item set and race names from LibBabble, in your client's language, each with its own colour.
- Turn each category and the instance names of each expansion (Classic to Midnight) on or off.
- Pick which chat channels are translated: say, yell, emote, global channels, whispers, Battle.net, guild, party, raid, instance, battleground and communities.
- Ignore list for words you never want translated.
- `/wt en` turns text written in your target language back into English WoW terms and leaves it in the chat box for you to review and send.
- Beta: also recognises WoW slang written in Korean and Simplified Chinese (off by default).
- Minimap button and options panel translated into 20 languages.

## Usage

- `/wt config` — open the options panel (also from the minimap button).
- `/wt on` / `/wt off` — enable or disable translations.
- `/wt test` — run a translation test in chat.
- `/wt search <word>` — look up a translation directly.
- `/wt en <text>` — compose a message in English.
- `/wt` — list the commands.
- `/wtr` and `/wowtranslator` work exactly like `/wt` (handy if another addon also uses `/wt`).

The options panel has General (enable, colour, target language, slang in other languages, test and reset buttons), Categories, Expansions, Chat Channels, Ignored Words and Help.

## Installation

Install it with the CurseForge app, the Wago app or WowUp, which keep it updated, or by hand:

1. Download the zip from the [latest release](https://github.com/Pirson-s-Addons/WoW-Translator/releases/latest) or from [CurseForge](https://www.curseforge.com/wow/addons/wow-translator).
2. Extract the `WoWTranslator` folder into the `Interface/AddOns/` folder of your game version:
   - Retail: `World of Warcraft/_retail_/Interface/AddOns/`
   - Mists of Pandaria Classic: `World of Warcraft/_classic_/Interface/AddOns/`
   - Classic Era: `World of Warcraft/_classic_era_/Interface/AddOns/`
   - Anniversary: `World of Warcraft/_anniversary_/Interface/AddOns/`
   - WoW Forever: `World of Warcraft/_forever_/Interface/AddOns/`
3. Restart WoW and enable the addon.

## Notes

- Besides current clients, it ships TOC files for older clients (2.4.3, 3.3.5, 4.3, 5.4, WoD 6.2, Legion 7.3, BfA 8.3 and Shadowlands 9.2), such as those used on private servers.
- Settings are saved account-wide in `WoWTranslatorDB`.
- Part of the slang (sry, ez, o7, w2w, brez, m+, ksm, touch grass...) comes from [BabelChat](https://github.com/Yumash/BabelChat) by Andrey Yumashev, used with his permission (MIT).

## For addon authors

### Public API

Read-only and versioned. It reads the whole dictionary, not just the categories the player turned on. Add `## OptionalDeps: WoWTranslator` to your TOC.

```lua
local api = WoWTranslatorAPI
if api and api.version == 1 then
    api.Lookup("lfm")            -- translation in the client's language, category ("GruposDict"...)
    api.Lookup("ty", "deDE")     -- "Danke"
    api.GetTranslations("ty")    -- { esES = "Gracias", enUS = "Thank you", ... } (copy)
    api.GetTerms()               -- { { term, category, multiword }, ... } to spot slang in a text
    api.GetCategories()          -- { "SocialDict", "GruposDict", ... }
end
```
