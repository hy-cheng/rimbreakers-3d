// Source colors belong to the illustrated sprite kit. Each material occupies
// one integer band, with the fractional part encoding the original cel value.
function dye(channel: number, value: number) {
  return channel + Math.max(.03, Math.min(.97, value));
}

export function awayFabric(folder: string, part: string, x: number, y: number,
  r: number, g: number, b: number): number {
  // Soraia has two jersey sleeves. Leave the long compression layer,
  // cuff piping and the bare arm below the diagonally cut hem intact.
  if (part === 'upper_arm' || part === 'upper_arm_alt') {
    if (folder !== 'soraia' || b < 75 || b < r + 30 || g > 192 ||
        y > .52 - .17 * x || (r > 55 && g < 90 && b < 185)) return 0;
    return dye(1, .5 + (g - 100) / 225);
  }
  // These kits have the entire shorts hems on the torso sprites.
  if (part !== 'torso_front' && part !== 'torso_back') return 0;
  const center = Math.abs(x - .5);
  if (folder === 'amara') {
    // Gold binding. The upper bound protects the neck.
    if (r > g && g > b + 23 && y > .16 && (y > .295 || center > .18 || g > b + 64)) {
      return dye(2, .5 + (g - 173) / 310);
    }
    // Retain white piping, back yoke and the original dark outline.
    if (g < 35 || g < r + 8 || g < b + 3 || b > 156) return 0;
    if (g > 130 && r > 48 && b < 109) return dye(2, .5 + (g - 173) / 310);
    return dye(1, .5 + (g - 105) / 218);
  }
  if (folder !== 'camille' && folder !== 'soraia') return 0;
  if (folder === 'soraia') {
    if (r > g + 30 && r > b + 15 && y > .16 && (y > .3 || center > .18 || r > b + 88)) {
      return dye(2, .5 + (r - 186) / 370);
    }
    if (b < 48 || b > 222 || b < r + 11) return 0;
    return dye(1, .5 + (b - 152) / 290);
  }
  if (b > 90 && b > g + 35 && r > g + 4) return dye(2, .5 + (g - 106) / 320);
  if (b < 39 || b > 192 || b < r + 12) return 0;
  return dye(1, .5 + (g - 54) / 155);
}
