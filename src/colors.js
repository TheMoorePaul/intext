// The one set of colors InText offers wherever a writer can color something: cards in the grid (cards.js), scenes in the
// screenplay (below) and the people who sign comments (margins.js). The primary and secondary colors, grey and brown. style.css
// draws each as a family: --cc-<color> a card's background, --cd-<color> its ink (a deep tone in the light theme, a light one in
// the dark), so a color means the same thing everywhere in the app.
export const COLORS=['red','yellow','blue','green','orange','purple','grey','brown'];
export const COLOR_NAMES={red:'Red',yellow:'Yellow',blue:'Blue',green:'Green',orange:'Orange',purple:'Purple',grey:'Grey',brown:'Brown'};

/* --- Scene colors ---
   A scene's color is kept in the screenplay itself, as a Fountain note on its heading: "INT. DINER - NIGHT [[color: blue]]".
   So it survives rewrites, reordering and copying, and goes wherever the file goes. Other Fountain apps show it as a note; the
   PDF and Final Draft exports drop notes, so it's never printed. The parser takes it off the heading (parser.js: the heading
   text, scene numbers and Scene Cards never see it) and keeps the color; the editor hides it and draws the scene's stripe. */
export const SCENE_COLOR=/[ \t]*\[\[\s*color\s*:\s*([a-z]+)\s*\]\]/i;
// The color noted on a heading line, or null (a note with an unknown color counts as none)
export function sceneColorIn(line){const m=String(line).match(SCENE_COLOR),c=m&&m[1].toLowerCase();return COLORS.includes(c)?c:null}
// The heading line with its color set (or taken off, for null): any color note goes, and the new one goes at the end
export function withSceneColor(line,color){
  const bare=String(line).replace(new RegExp(SCENE_COLOR.source,'gi'),'').replace(/[ \t]+$/,'');
  return COLORS.includes(color)?bare+' [[color: '+color+']]':bare;
}

/* --- Comment colors ---
   Each person who signs comments ("[[PM: …]]") gets a color from their initials: the same initials, the same color, in every
   screenplay and on every device. You can give anyone another color (Settings › Profile, or right-click their comment); that
   choice is yours, kept on this device. Unsigned comments keep the accent. */
export function initialsColor(ini,chosen){
  const k=String(ini||'').toUpperCase();if(!k)return null;
  if(chosen&&COLORS.includes(chosen[k]))return chosen[k];
  // FNV-1a with a final mix: stable (no randomness, nothing depends on who signed first), and it spreads short strings like
  // initials evenly over eight colors (a plain h*31+c put two-letter initials on half of them)
  let h=2166136261;for(const ch of k){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}
  h=(h^(h>>>16))>>>0;h=Math.imul(h,0x45d9f3b)>>>0;h=(h^(h>>>16))>>>0;   // (>>>0: keep it unsigned, or % gives negatives)
  return COLORS[h%COLORS.length];
}
