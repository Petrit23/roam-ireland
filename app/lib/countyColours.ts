// Each county's sporting colours, as worn on its flags and jerseys, widest band first. Pure data: no react-native imports.

const green = "#0b7a3b";
const gold = "#f5c518";
const saffron = "#f4a81d";
const red = "#d21f2b";
const white = "#ffffff";
const black = "#111111";
const blue = "#1d4ed8";
const navy = "#12284c";
const sky = "#6cb4e8";
const maroon = "#7a1f3d";
const purple = "#5b2a86";
const orange = "#f26b1d";

export const COUNTY_COLOURS: Record<string, string[]> = {
  Antrim: [saffron, white],
  Armagh: [orange, white],
  Carlow: [red, green, gold],
  Cavan: [blue, white],
  Clare: [saffron, blue],
  Cork: [red, white],
  Derry: [red, white],
  Donegal: [gold, green],
  Down: [red, black],
  Dublin: [sky, navy],
  Fermanagh: [green, white],
  Galway: [maroon, white],
  Kerry: [green, gold],
  Kildare: [white, white],
  Kilkenny: [black, saffron],
  Laois: [blue, white],
  Leitrim: [green, gold],
  Limerick: [green, white],
  Longford: [blue, gold],
  Louth: [red, white],
  Mayo: [green, red],
  Meath: [green, gold],
  Monaghan: [white, blue],
  Offaly: [green, white, gold],
  Roscommon: [gold, blue],
  Sligo: [black, white],
  Tipperary: [blue, gold],
  Tyrone: [white, red],
  Waterford: [white, blue],
  Westmeath: [maroon, white],
  Wexford: [purple, gold],
  Wicklow: [blue, gold],
};

/** A county's colours; a name written as "Co. Kerry" finds Kerry. Nothing for a place that is not a county. */
export function countyColours(county: string): string[] | null {
  return COUNTY_COLOURS[county.replace(/^Co\.\s*/, "")] ?? null;
}
