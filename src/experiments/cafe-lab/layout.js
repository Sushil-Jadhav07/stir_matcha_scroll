// Where a normalised rectangle of a 1672x941 destination background lands on screen when the image is drawn "cover"
// (with an object-position posX/posY), optionally clamped inside the visible area. Pure, unit-tested.
export const IMG = Object.freeze({ w: 1672, h: 941 });

export function coverBox(boxW, boxH, posX = 0.5, posY = 0.5, img = IMG) {
  const s = Math.max(boxW / img.w, boxH / img.h);
  const w = img.w * s;
  const h = img.h * s;
  return { s, w, h, left: (boxW - w) * posX, top: (boxH - h) * posY };
}

/** rect = [x, y, w, h] in image fractions. */
export function coverRect(boxW, boxH, rect, posX = 0.5, posY = 0.5, clampTo = null) {
  const c = coverBox(boxW, boxH, posX, posY);
  let x = c.left + rect[0] * c.w;
  let y = c.top + rect[1] * c.h;
  let w = rect[2] * c.w;
  let h = rect[3] * c.h;
  if (clampTo) {
    const x2 = Math.min(x + w, boxW - clampTo.right);
    const y2 = Math.min(y + h, boxH - clampTo.bottom);
    x = Math.max(x, clampTo.left);
    y = Math.max(y, clampTo.top);
    w = Math.max(0, x2 - x);
    h = Math.max(0, y2 - y);
  }
  return { x, y, w, h };
}

// Calibrated on the supplied backgrounds (image fractions).
export const MENU_FRAME = [202 / 1672, 120 / 941, (1465 - 202) / 1672, (783 - 120) / 941]; // inside the wooden board
// Window seat: the display drink (960x960 canvas, visible bounds 158..801 x 97..882) standing on the table at image (632, 838).
export const SEAT_DRINK = (() => {
  const visibleH = 172; // image px
  const canvas = (visibleH * 960) / (882 - 97);
  const x = 632 - canvas / 2;
  const y = 838 - (882 / 960) * canvas;
  return [x / 1672, y / 941, canvas / 1672, canvas / 941];
})();
export const SEAT_SHADOW = [(632 - 62) / 1672, (838 - 9) / 941, 124 / 1672, 22 / 941];
