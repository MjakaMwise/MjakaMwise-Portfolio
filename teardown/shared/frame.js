// The frame a picture is composed on, in px: 16 to 9, with everything that matters kept inside the middle SAFE.w of
// it. In a box of another shape the safe part is fitted inside the box and the stage shows more bench round it, so a
// box as narrow as 3 to 2 still has the picture at its full height.
export const FRAME = {w: 1120, h: 630};
export const SAFE = {w: 960, h: 630};
/** px from the eye to the frame: the lens takes in 28 degrees over 900 px, of which the frame is the middle 630. */
export const FOCAL = 450 / Math.tan((14 * Math.PI) / 180);
/** How many px of a box w by h one px of the frame takes. */
export const fitOf = (w, h) => Math.min(w / SAFE.w, h / SAFE.h);
