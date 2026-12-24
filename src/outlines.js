// Story structures to start an outline from (New note › Start from). Each becomes a Markdown note: a title, a line saying where
// the structure comes from, then a heading for every beat with a one-line prompt and an empty bullet to write in.
//
// The structures are methods, which copyright doesn't cover; the beat names are short phrases. Every prompt here is InText's
// own wording, not the authors' text, and each outline credits its source. "Save the Cat!" is a registered trademark of
// Blake Snyder Enterprises, LLC, so that one goes by a plain name of InText's own (Beat Sheet) and is credited, never
// named as their product. Names carry no counts of beats or stages: the two Hero's Journeys are told apart by their authors.
//
// A structure: {id, name, credit, groups: [{name|null, beats: [[heading, prompt], …]}]}. A group with a name becomes an
// "## Act One" style heading with its beats under it as "###"; without one, beats are "##".

export const OUTLINES=[
  {id:'three-act',name:'Three-Act Structure',
   credit:'A beginning, a middle and an end, the shape Aristotle described in the Poetics, as screenwriters use it today.',
   groups:[
    {name:'Act One: Setup',beats:[
      ['Opening','Who are we with, where, and what does an ordinary day look like for them?'],
      ['Inciting Incident','What happens that knocks their life off its usual track?'],
      ['First Turning Point','What do they decide or do that commits them to the story, with no easy way back?']]},
    {name:'Act Two: Confrontation',beats:[
      ['Rising Complications','What stands in the way, and how does each attempt make things harder?'],
      ['Midpoint','What changes halfway: a win that isn’t what it seemed, or a truth that raises the stakes?'],
      ['Low Point','When does it look hopeless, and what has it cost them?'],
      ['Second Turning Point','What new insight or event gives them one last way forward?']]},
    {name:'Act Three: Resolution',beats:[
      ['Climax','How do they face the central conflict head on, and who are they when they do?'],
      ['Resolution','What does their world look like now, and what has changed in them?']]}]},

  {id:'freytag',name:'Freytag’s Pyramid',
   credit:'After the five-part dramatic structure Gustav Freytag described in Technique of the Drama (1863).',
   groups:[{name:null,beats:[
    ['Exposition','What do we need to know about the people, the place and the situation before things start moving?'],
    ['Rising Action','Which events tighten the conflict, one after another?'],
    ['Climax','Where does it turn: the moment of highest tension, after which nothing can go back?'],
    ['Falling Action','What are the consequences as the conflict unwinds?'],
    ['Denouement','How are the loose ends tied, and where are we left?']]}]},

  {id:'kishotenketsu',name:'Kishōtenketsu',
   credit:'A four-part structure from classical Chinese poetry, used widely in Japanese and Korean storytelling. It needs no conflict: the turn comes from a shift in view.',
   groups:[{name:null,beats:[
    ['Ki: Introduction','Who and what are we looking at? Set it down plainly.'],
    ['Shō: Development','Let it unfold: more of the same world, deepened, with nothing yet out of place.'],
    ['Ten: Twist','Bring in something unexpected, perhaps seemingly unrelated, that makes us see the first two parts differently.'],
    ['Ketsu: Reconciliation','How do the pieces come together, and what does the whole mean now?']]}]},

  {id:'fichtean',name:'Fichtean Curve',
   credit:'After the Fichtean curve as John Gardner described it in The Art of Fiction: start in trouble, and build through crises.',
   groups:[{name:null,beats:[
    ['First Crisis','Open in the middle of trouble. What’s going wrong, and what do we learn in passing while it does?'],
    ['Second Crisis','How does it get worse, and what does it reveal about them?'],
    ['Third Crisis','Push further: what are they forced to risk now? (Add as many crises as the story needs.)'],
    ['Climax','The biggest crisis: what do they do when there’s nowhere left to go?'],
    ['Falling Action','What settles, briefly, after the climax?']]}]},

  {id:'heros-journey-12',name:'Hero’s Journey (Vogler)',
   credit:'After Christopher Vogler’s twelve-stage version for screenwriters (The Writer’s Journey), adapting Joseph Campbell’s monomyth.',
   groups:[
    {name:'Act One: Departure',beats:[
      ['The Ordinary World','Where does the hero start, and what’s missing or out of balance there?'],
      ['The Call to Adventure','What problem, offer or challenge arrives?'],
      ['Refusal of the Call','What makes them hesitate: fear, duty, doubt?'],
      ['Meeting the Mentor','Who or what gives them the advice, training or gift they need to begin?'],
      ['Crossing the First Threshold','When do they finally commit and step into the unfamiliar?']]},
    {name:'Act Two: Initiation',beats:[
      ['Tests, Allies and Enemies','How does the new world test them, and who turns out to be friend or foe?'],
      ['Approach to the Inmost Cave','How do they prepare for the most dangerous place or moment?'],
      ['The Ordeal','What’s the central crisis, the brush with defeat or death?'],
      ['The Reward','What do they gain for surviving it?']]},
    {name:'Act Three: Return',beats:[
      ['The Road Back','What pulls them back toward the ordinary world, and what chases them?'],
      ['The Resurrection','What final test proves they’ve truly changed?'],
      ['Return with the Elixir','What do they bring home that makes their world better?']]}]},

  {id:'heros-journey-17',name:'Hero’s Journey (Campbell)',
   credit:'After the seventeen stages of Joseph Campbell’s monomyth in The Hero with a Thousand Faces (1949).',
   groups:[
    {name:'Departure',beats:[
      ['The Call to Adventure','What summons the hero from everyday life?'],
      ['Refusal of the Call','What makes them turn it down, at first?'],
      ['Supernatural Aid','What help appears once they’re committed?'],
      ['Crossing the First Threshold','Where’s the border between the known world and the unknown, and how do they cross it?'],
      ['Belly of the Whale','What swallows them up, the moment they’re fully cut off from the old life?']]},
    {name:'Initiation',beats:[
      ['The Road of Trials','What series of tests do they face, and which do they fail?'],
      ['The Meeting with the Goddess','What love, or sense of wholeness, do they encounter?'],
      ['Temptation','What tempts them to abandon the quest?'],
      ['Atonement with the Father','What power over their life must they confront and come to terms with?'],
      ['Apotheosis','What new understanding raises them beyond who they were?'],
      ['The Ultimate Boon','What do they achieve, the goal of the quest?']]},
    {name:'Return',beats:[
      ['Refusal of the Return','Why might they not want to go back?'],
      ['The Magic Flight','How do they escape with the prize?'],
      ['Rescue from Without','Who helps bring them back?'],
      ['The Crossing of the Return Threshold','How do they carry what they’ve learned back into the ordinary world?'],
      ['Master of the Two Worlds','How do they now move between both worlds with ease?'],
      ['Freedom to Live','What does life look like, free of the fear that held them before?']]}]},

  {id:'story-circle',name:'Story Circle',
   credit:'After Dan Harmon’s Story Circle: eight steps around a circle, the hero ending where they began, changed.',
   groups:[{name:null,beats:[
    ['You','Who is this character, comfortable where they are?'],
    ['Need','What do they want, or lack?'],
    ['Go','How do they leave the familiar for something new?'],
    ['Search','How do they adapt and struggle in this new place?'],
    ['Find','What do they get, the thing they wanted?'],
    ['Take','What does it cost them?'],
    ['Return','How do they come back to where they started?'],
    ['Change','How are they different now?']]}]},

  {id:'seven-point',name:'Seven-Point Structure',
   credit:'After Dan Wells’s Seven-Point Story Structure. Tip: write the Resolution first, then the Hook as its opposite.',
   groups:[{name:null,beats:[
    ['Hook','Where does the character start, ideally the opposite of where they’ll end?'],
    ['Plot Turn 1','What sets the story in motion and changes their world?'],
    ['Pinch 1','What pressure forces them to act, often from the antagonist?'],
    ['Midpoint','When do they stop reacting and start acting?'],
    ['Pinch 2','What goes badly wrong, leaving them with seemingly nothing?'],
    ['Plot Turn 2','What do they discover or gain that lets them win?'],
    ['Resolution','How does it end, and how far have they come since the Hook?']]}]},

  {id:'fifteen-beat',name:'Beat Sheet',
   credit:'After the fifteen-beat sheet in Blake Snyder’s Save the Cat! (2005). Save the Cat! is a registered trademark of Blake Snyder Enterprises, LLC; this outline isn’t theirs or endorsed by them.',
   groups:[
    {name:'Act One',beats:[
      ['Opening Image','What single picture shows the hero’s world, and the problem in it, before anything changes?'],
      ['Theme Stated','Who says, perhaps in passing, what the story is really about?'],
      ['Set-Up','What do we need to know about the hero’s life and what’s wrong with it?'],
      ['Catalyst','What event changes everything?'],
      ['Debate','How does the hero wrestle with what to do?']]},
    {name:'Act Two',beats:[
      ['Break into Two','What choice takes them into the new world of the story?'],
      ['B Story','Who comes in, a new relationship that carries the theme?'],
      ['Fun and Games','What are the scenes the premise promises, the hero exploring the new world?'],
      ['Midpoint','What false victory or false defeat raises the stakes?'],
      ['Bad Guys Close In','How do the pressures, outside and inside, tighten?'],
      ['All Is Lost','What’s the lowest point, where something or someone is lost?'],
      ['Dark Night of the Soul','How does the hero sit with that loss, and what do they finally see?']]},
    {name:'Act Three',beats:[
      ['Break into Three','What idea, often from the B Story, shows them the way?'],
      ['Finale','How do they put what they’ve learned into action, and win?'],
      ['Final Image','What picture mirrors the Opening Image, and shows how far things have come?']]}]},
];

export const outlineById=id=>OUTLINES.find(o=>o.id===id)||null;

// The note for a structure, as Markdown. For: what it's an outline of (a screenplay's title), if anything.
export function outlineText(o,forTitle){
  const out=['# '+o.name+(forTitle?': '+forTitle:''),'','> '+o.credit+' The beats are a guide: rename, merge, reorder or skip any of them.',''];
  for(const g of o.groups){
    if(g.name)out.push('## '+g.name,'');
    for(const [h,p] of g.beats)out.push((g.name?'### ':'## ')+h,'',p,'','- ','');
  }
  return out.join('\n');
}
