// Keeping capitalization when replacing text (Find and replace > keep capitalization, findcase.js). A pure function, so the tests
// can check it without an editor.

// The new name, written the way the old one was written at one place in the text
export function matchCase(found,typed){
  const letters=found.replace(/[^\p{L}]/gu,'');
  if(letters&&letters===letters.toUpperCase())return typed.toUpperCase();
  if(letters&&letters===letters.toLowerCase())return typed.toLowerCase();
  // Title case or anything else: the name as typed if it has its own mixed case (McCOY, DeShawn), else Title Case
  if(/\p{Ll}/u.test(typed)&&/\p{Lu}/u.test(typed))return typed;
  return typed.toLowerCase().replace(/(^|[\s'\-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
}
