// Integer channel selects the dye. The fraction preserves the painted
// exposure (0.5 is the original base tone). Coordinates are tile-local.
export function homeFabric(
  folder: string, part: string, x: number, y: number, r: number, g: number, b: number,
): number {
  const front = part === 'torso_front';
  const torso = front || part === 'torso_back';
  if (!torso && !(folder === 'val' && part === 'upper_arm')) return 0;
  const center = Math.abs(x - .5);

  if (folder === 'val') {
    // Protect the neck, exposed waist and metallic fasteners.
    if (torso && (y < .15 || (y > .55 && y < .65))) return 0;
    if (b > 130 && g > 134 && r - b < 45 && r > 140) {
      return 2 + g / 510;
    }
    if (r < 50 || g > r * .52 || b > r * .58) return 0;
    // Wine panels and sleeve piping use the accent dye. Keep the deep
    // red shadows of the jacket in the same channel as its lit folds.
    if (b > g + 7 && b > r * .21) return 2 + Math.min(.65, r / 196);
    return 1 + r / 485 + g / 860;
  }

  if (folder === 'mina') {
    if (g > r + 18 && g >= b - 3 && g > 39) {
      return 2.49 + (g - 57) / 300;
    }
    // Gold side insets flank a white top and gold shorts. Leave the
    // white leg stripes as separators between the two selectable dyes.
    if (r > 145 && g > 95 && g > b + 48 && r - g < 91) {
      const side = y < .76 || center > .29;
      return (side ? 2 : 1) + (g - 20) / 365;
    }
    if (y > .16 && y < .765 && b > 110 && b >= r - 5 && Math.abs(r - g) < 12) {
      return 1 + .5 + (g - 249) / 305;
    }
    return 0;
  }

  if (folder === 'dani') {
    if (y < .145) return 0;
    if (r > 190 && b > 118 && g > 162) {
      return 2.5 + (g - 241) / 425;
    }
    if (r > 70 && g > b + 13 && g < r * .84 && b < 118) {
      return 1 + (r + g) / 785;
    }
    // The high-neck compression layer is separate from the shorts panels.
    if (y > .34 && g > r + 19 && b > r + 17) return 2 + Math.min(.7, g / 118);
  }
  return 0;
}
