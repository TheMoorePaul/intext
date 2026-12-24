// Story structures to start an outline from (New note › Start from). Each becomes a Markdown note: a title, a line saying where
// the structure comes from, then a heading for every beat with a one-line prompt and an empty bullet to write in.
//
// The structures are methods, which copyright doesn't cover; the beat names are short phrases. Every prompt here is InText's
// own wording, not the authors' text, and each outline credits its source. "Save the Cat!" is a registered trademark of
// Blake Snyder Enterprises, LLC, so that one goes by a plain name of InText's own (Beat Sheet) and is credited, never
// named as their product. Names carry no counts of beats or stages: the two Hero's Journeys are told apart by their authors.
//
// A structure: {id, name, kinds, good, credit, groups: [{name|null, beats: [[heading, prompt], …]}]}. kinds: what Binders
// it's offered in (feature, series, short: a Binder marked Undefined, or none, gets them all); good: what it's good for, the
// line Start from shows under the choice ("Good for …", so written to follow those words). A group with a name becomes an "## Act One" style heading with its beats under it as "###"; without
// one, beats are "##".
// The series and short forms (Sitcom, One-Hour Drama, Pilot, Season Arc, Short Film, Sketch) are common industry shapes, not
// anyone's method: their credit lines say so.

export const OUTLINES=[
  {id:'three-act',kinds:['feature','short'],good:'features of any genre, and shorts with a clear goal: the shape most readers and producers expect.',name:'Three-Act Structure',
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

  {id:'freytag',kinds:['feature'],good:'tragedy, stage plays and stories of a rise and fall, where the turn comes in the middle.',name:'Freytag’s Pyramid',
   credit:'After the five-part dramatic structure Gustav Freytag described in Technique of the Drama (1863).',
   groups:[{name:null,beats:[
    ['Exposition','What do we need to know about the people, the place and the situation before things start moving?'],
    ['Rising Action','Which events tighten the conflict, one after another?'],
    ['Climax','Where does it turn: the moment of highest tension, after which nothing can go back?'],
    ['Falling Action','What are the consequences as the conflict unwinds?'],
    ['Denouement','How are the loose ends tied, and where are we left?']]}]},

  {id:'kishotenketsu',kinds:['feature','short'],good:'quiet stories with no villain: slice of life, literary shorts, many anime and family films.',name:'Kishōtenketsu',
   credit:'A four-part structure from classical Chinese poetry, used widely in Japanese and Korean storytelling. It needs no conflict: the turn comes from a shift in view.',
   groups:[{name:null,beats:[
    ['Ki: Introduction','Who and what are we looking at? Set it down plainly.'],
    ['Shō: Development','Let it unfold: more of the same world, deepened, with nothing yet out of place.'],
    ['Ten: Twist','Bring in something unexpected, perhaps seemingly unrelated, that makes us see the first two parts differently.'],
    ['Ketsu: Reconciliation','How do the pieces come together, and what does the whole mean now?']]}]},

  {id:'fichtean',kinds:['feature','short'],good:'thrillers, horror, survival and crime: tension from the first page, backstory slipped in along the way.',name:'Fichtean Curve',
   credit:'After the Fichtean curve as John Gardner described it in The Art of Fiction: start in trouble, and build through crises.',
   groups:[{name:null,beats:[
    ['First Crisis','Open in the middle of trouble. What’s going wrong, and what do we learn in passing while it does?'],
    ['Second Crisis','How does it get worse, and what does it reveal about them?'],
    ['Third Crisis','Push further: what are they forced to risk now? (Add as many crises as the story needs.)'],
    ['Climax','The biggest crisis: what do they do when there’s nowhere left to go?'],
    ['Falling Action','What settles, briefly, after the climax?']]}]},

  {id:'heros-journey-12',kinds:['feature'],good:'adventure, fantasy, sci-fi and coming of age: leaving home, being tested, coming back changed.',name:'Hero’s Journey (Vogler)',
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

  {id:'heros-journey-17',kinds:['feature'],good:'epics, mythic fantasy and stories of inner transformation; also a lens for looking at a draft.',name:'Hero’s Journey (Campbell)',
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

  {id:'story-circle',kinds:['feature','series','short'],good:'TV episodes, shorts and character arcs, one circle per character; characters can end where they began.',name:'Story Circle',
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

  {id:'seven-point',kinds:['feature','series'],good:'a fast first plan: work out the ending, then its opposite as the start, then the turns between.',name:'Seven-Point Structure',
   credit:'After Dan Wells’s Seven-Point Story Structure. Tip: write the Resolution first, then the Hook as its opposite.',
   groups:[{name:null,beats:[
    ['Hook','Where does the character start, ideally the opposite of where they’ll end?'],
    ['Plot Turn 1','What sets the story in motion and changes their world?'],
    ['Pinch 1','What pressure forces them to act, often from the antagonist?'],
    ['Midpoint','When do they stop reacting and start acting?'],
    ['Pinch 2','What goes badly wrong, leaving them with seemingly nothing?'],
    ['Plot Turn 2','What do they discover or gain that lets them win?'],
    ['Resolution','How does it end, and how far have they come since the Hook?']]}]},

  {id:'fifteen-beat',kinds:['feature'],good:'commercial features (comedy, thriller, family, genre) where key moments should land on time.',name:'Beat Sheet',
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
  {id:'sitcom',name:'Sitcom',kinds:['series'],good:'half-hour comedy: an A story, a B story (and maybe a C), a cold open and a tag.',
   credit:'The usual shape of a half-hour comedy episode: a cold open, two acts with a break between them, and a tag. Plan an A story for the lead and a B story (and maybe a C) for the others, and let them collide.',
   groups:[
    {name:'Cold Open',beats:[['Cold Open','What quick, funny scene before the titles sets the tone (and maybe the episode’s problem)?']]},
    {name:'Act One',beats:[
      ['A Story Begins','What does the lead want this episode, and what gets in the way?'],
      ['B Story Begins','What’s the smaller story for the others, and how might it mirror or clash with the A story?'],
      ['Act Break','What complication or bad decision leaves us wanting to come back?']]},
    {name:'Act Two',beats:[
      ['Escalation','How does the plan go wrong, and get worse each time someone tries to fix it?'],
      ['The Stories Collide','Where do the A and B stories run into each other?'],
      ['Low Point','When does it all fall apart?'],
      ['Resolution','How does it come right (or wrong in a satisfying way), and who learns what, if anyone?']]},
    {name:'Tag',beats:[['Tag','What last short scene, often a runner or a callback, sends us off with a laugh?']]}]},

  {id:'one-hour',name:'One-Hour Drama',kinds:['series'],good:'hour-long drama: a teaser, then acts that each end on a hook before the break.',
   credit:'The usual shape of an hour-long drama episode: a teaser, then acts that each end on a hook (an “act out”) before the break. Network episodes often have five acts, streaming ones fewer or none: merge acts to fit.',
   groups:[
    {name:'Teaser',beats:[['Teaser','What opening grabs us: the case, the crisis, the question this episode will answer?']]},
    {name:'Act One',beats:[['Setup','What’s the episode’s main problem, and what’s each lead’s stake in it?'],['Act Out','What turn makes us need to know what happens next?']]},
    {name:'Act Two',beats:[['Complications','What new information or obstacle changes the plan?'],['Act Out','What raises the stakes going into the break?']]},
    {name:'Act Three',beats:[['Midpoint','What reversal or revelation turns the episode around?'],['Act Out','What leaves things at their most uncertain?']]},
    {name:'Act Four',beats:[['Crisis','What’s the darkest moment, and what does it cost?'],['Act Out','What forces the final confrontation?']]},
    {name:'Act Five',beats:[['Climax','How is the episode’s problem resolved, or not?'],['Closing','What lingers: a character beat, or a hook into the next episode or the season’s story?']]}]},

  {id:'pilot',name:'Pilot',kinds:['series'],good:'a first episode: its own story, plus everything a pilot has to set up for the series.',
   credit:'What a pilot usually has to do, besides tell a good story of its own: introduce the world and the people, and show the engine that will make more episodes.',
   groups:[{name:null,beats:[
    ['The World','Where are we, and what makes this place worth returning to every week?'],
    ['The Lead','Who are we following, what do they want, and what’s in their way, for good?'],
    ['The Ensemble','Who else is here, and what does each want from the lead?'],
    ['The Inciting Change','What happens in this episode that starts the series: someone arrives, leaves, finds out, takes a job?'],
    ['The Episode’s Story','What problem is set up and solved (or not) in this episode alone?'],
    ['The Engine','What will keep producing stories: the case of the week, the workplace, the family, the con?'],
    ['The Hook','What’s left open that makes us want the next episode?']]}]},

  {id:'season',name:'Season Arc',kinds:['series'],good:'a whole season: the long story above the episodes, from premiere to finale.',
   credit:'A common shape for a season of television: the long story that runs above the episodes, built around a premiere, a midseason turn and a finale.',
   groups:[{name:null,beats:[
    ['Premiere','Where do the characters start the season, and what new question or threat does it open with?'],
    ['Early Episodes','How do the episodes build the world and the stakes, each with its own story?'],
    ['Midseason Turn','What revelation or event changes the season’s direction halfway?'],
    ['Escalation','How do the pressures close in, episode by episode?'],
    ['Penultimate Episode','What’s the big confrontation or loss before the end?'],
    ['Finale','How is the season’s question answered, and who has changed?'],
    ['Next Season','What’s left open, or newly opened, for what comes next?']]}]},

  {id:'short',name:'Short Film',kinds:['short'],good:'a short: one character, one situation, one turn, and an ending that lands.',
   credit:'A shape many short films share: one character, one situation, one turn. Start as late as you can and end as soon as the turn has landed.',
   groups:[{name:null,beats:[
    ['Hook','What first image or line tells us at once whose story this is and what kind of story it is?'],
    ['The Situation','What’s the one situation, and what does the character want from it?'],
    ['Complication','What makes it harder, or stranger?'],
    ['The Turn','What changes everything: a reveal, a choice, a reversal?'],
    ['The Ending','What final image or moment lets the turn land, and leaves us thinking?']]}]},

  {id:'sketch',name:'Sketch',kinds:['short'],good:'comedy sketches: find the one unusual thing, then heighten it.',
   credit:'After the “game of the scene” idea from improv comedy: set up a normal world, find the first unusual thing, then keep heightening it to a button.',
   groups:[{name:null,beats:[
    ['Base Reality','Where are we, who are these people, and what’s normal here?'],
    ['The First Unusual Thing','What’s the one thing that’s wrong, odd or absurd?'],
    ['Heighten','How does it get bigger, or follow its own logic further?'],
    ['Heighten Again','How far can it go, or what twist on it surprises us?'],
    ['Button','What final line or beat ends it on its biggest laugh?']]}]},
];

export const outlineById=id=>OUTLINES.find(o=>o.id===id)||null;
// The structures offered for a Binder of this kind (feature, series, short); any other (Undefined, or no Binder): all of them
// (the ones made for that kind alone first: a Series Binder lists Sitcom, One-Hour Drama, Pilot and Season Arc on top)
export function outlinesFor(kind){
  if(!/^(feature|series|short)$/.test(kind||''))return OUTLINES.slice();
  const fit=OUTLINES.filter(o=>o.kinds.includes(kind));
  return fit.filter(o=>o.kinds.length===1).concat(fit.filter(o=>o.kinds.length>1));
}

// The note for a structure, as Markdown. For: what it's an outline of (a screenplay's title), if anything.
export function outlineText(o,forTitle){
  const out=['# '+o.name+(forTitle?': '+forTitle:''),'','> '+o.credit+' The beats are a guide: rename, merge, reorder or skip any of them.',''];
  for(const g of o.groups){
    if(g.name)out.push('## '+g.name,'');
    for(const [h,p] of g.beats)out.push((g.name?'### ':'## ')+h,'',p,'','- ','');
  }
  return out.join('\n');
}
