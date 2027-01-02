// The places designed by hand, by the address of their map, and how much higher the land next door lies where a path crosses.
import { PALLET } from './pallet.js';
import { NORTH, SOUTH, TOWN } from './roads.js';

PALLET.shape = TOWN;
export const PLACES = { [0x08fda90c]: PALLET, [0x08fda92c]: NORTH, [0x08fda62c]: SOUTH };
export const MEET = {};
