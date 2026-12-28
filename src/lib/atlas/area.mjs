// Wowhead zone id of every dungeon, for its localized name (wings share their dungeon's zone; the wing
// label is a site string). Names in Data/Dungeons.lua win over these.
// shortcut: hand-kept list (checked 2026-11-24), move it into Data/Dungeons.lua as areaID if it grows.
export const AREA = {
	RFC: 2437, WC: 718, DM: 1581, SFK: 209, STOCKS: 717, BFD: 719, GNOMER: 721, RFK: 491, SM_GY: 796, SM_LIB: 796,
	SM_ARM: 796, SM_CATH: 796, RFD: 722, ULDA: 1337, ZF: 1176, MARA: 2100, ST: 1477, BRD: 1584, LBRS: 1583,
	UBRS: 1583, DM_E: 2557, DM_W: 2557, DM_N: 2557, STRAT_LIVE: 2017, STRAT_UD: 2017, SCHOLO: 2057,
	THANES: 16919, LORDAERON: 16611, EXCAVATION: 16732, DALARAN: 16544, ALCAZ: 16620, BLACKMAW: 16554,
	SHAPERS: 16667, KROLDOK: 16842, DROWNED: 16550,
	// raids
	ONYXIA: 2159,
};

// The Darkmoon Faire's quests pay in the game's currency 515, which has no tooltip on Wowhead: its item does.
export const PRIZE_TICKET = 19182;
