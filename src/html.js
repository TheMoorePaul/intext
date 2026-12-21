// Text made safe to put inside HTML or XML, as element text or an attribute value in double quotes. One copy for the whole
// app (the Infodrawer, the Shelf, Move to Binder, the start-screen quote, Final Draft export), so they all escape alike; it takes
// any value (a scene number can be a number) and turns it into text first.
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
