import {EditorState,RangeSetBuilder,StateField,StateEffect,Prec,Compartment} from '@codemirror/state';
import {EditorView,Decoration,ViewPlugin,WidgetType,keymap,placeholder,tooltips,repositionTooltips,layer,RectangleMarker} from '@codemirror/view';
import {history,undo,redo,defaultKeymap,indentWithTab} from '@codemirror/commands';
// CodeMirror's own keys, less ⌘[ / ⌘] (Ctrl+[ / Ctrl+] elsewhere): indent and outdent. On a Mac those are InText's Back and
// Forward (keys.js), which would take them first anyway; in notes, Tab and Shift+Tab indent and outdent instead (indentWithTab).
const editorDefaults=defaultKeymap.filter(k=>k.key!=='Mod-['&&k.key!=='Mod-]');
import {search,searchKeymap,openSearchPanel,closeSearchPanel,searchPanelOpen,findNext,findPrevious} from '@codemirror/search';
import {getKey} from './keys.js';
import {autocompletion,completionKeymap,acceptCompletion,completionStatus,closeCompletion,startCompletion,selectedCompletion} from '@codemirror/autocomplete';
import {parse,marks,enterBreaksFor} from './parser.js';
import {SCENE_COLOR,sceneColorIn,withSceneColor,COLORS} from './colors.js';
import {cycleElement} from './tools.js';
import {tokens,isMisspelled,setKnown,knownFrom} from './spell.js';
import {mdBlocks,mdInline,mdSkip} from './markdown.js';
import {scan,rich} from './emphasis.js';
import {scriptWords,suggest} from './complete.js';
import {marginNotes,getSigner,addComment as addCommentAt} from './margins.js';
import {findExtras,findText} from './findcase.js';
import {sceneFolding,toggleScene as toggleSceneIn,collapseAll,expandAll,collapsedScenes,collapseScenes} from './folding.js';
export {findCharacter} from './findcase.js';
export {addComment,setSigner} from './margins.js';

// Which CSS class each speech element gets inside a dual-dialogue column. The names differ from the page classes on purpose so the
// normal indents (.char, .dia ...) don't apply inside the grid.
const KIND={char:'dc',par:'dp',dia:'dd',lyric:'dl'};

// Dual dialogue (two blocks) is drawn as real columns while the cursor is outside the group.
// Tapping it, or moving into it, swaps back to the editable lines.
// A block widget that replaces the raw lines of a dual-dialogue pair with a real two-column grid. CodeMirror lines are stacked blocks,
// so side-by-side columns can't be made from the lines themselves; a widget is the reliable way to get true alignment.
class DualWidget extends WidgetType{
  constructor(cols){super();this.cols=cols}
  // CodeMirror reuses the existing DOM when eq() is true. Line numbers are part of the data, so a shifted group is redrawn.
  eq(o){return JSON.stringify(o.cols)===JSON.stringify(this.cols)}
  toDOM(view){
    const w=document.createElement('div');
    w.className='dual-grp';w.style.setProperty('--n',this.cols.length);
    this.cols.forEach(col=>{
      const c=document.createElement('div');
      col.forEach(x=>{
        const d=document.createElement('div');d.className=x.c;d.dataset.l=x.l;
        // Emphasis inside the columns: one span per run of the same style, markers left out (as on any line you're not editing)
        const r=rich(x.t);let k=0;
        while(k<r.t.length){
          let z=k;while(z<r.t.length&&r.s[z]===r.s[k])z++;
          const sp=document.createElement('span');sp.textContent=r.t.slice(k,z);
          if(r.s[k])sp.className=((r.s[k]&1?' em-b':'')+(r.s[k]&2?' em-i':'')+(r.s[k]&4?' em-u':'')).trim();
          d.appendChild(sp);k=z;
        }
        c.appendChild(d);
      });
      w.appendChild(c);
    });
    // Tapping the columns drops the caret at the end of the tapped line. That puts the selection inside the group, which swaps the
    // widget back to editable lines. preventDefault stops the browser from placing a caret inside the widget itself.
    w.addEventListener('mousedown',e=>{
      e.preventDefault();
      const el=e.target.closest('[data-l]'),pos=el?view.state.doc.line(+el.dataset.l).to:view.posAtDOM(w);
      view.dispatch({selection:{anchor:pos}});view.focus();
    });
    return w;
  }
  // CodeMirror lays out blocks it hasn't measured using this guess (24 px per line); a decent guess avoids a visible scroll jump.
  get estimatedHeight(){return Math.max(...this.cols.map(c=>c.length))*24}
  // We handle mouse events ourselves above, so tell CodeMirror to leave them alone.
  ignoreEvent(){return true}
}

// ---------- Pictures ----------
// A picture line is  [[image: name.png]]. The file itself lives in .binder/images, so the widget asks the host (main.js) for a URL and
// a width. Until the file has been read the host returns null and a small placeholder is shown instead.
let imageHost={url:()=>null,width:()=>4};
export const setImageHost=h=>{imageHost=h};
// Dispatch this when a picture finished loading or its width changed, so the widgets are rebuilt.
export const refreshImages=StateEffect.define();
// Title page flags and the folded text above a title page (main.js sets them; see the model below)
const titleFlags=StateEffect.define();
export function setTitleFlags(v,o){v.dispatch({effects:titleFlags.of(o)})}
export function getPreamble(v){const m=v.state.field(model,false);return m&&m.tf.pre!=null?m.tf.pre:null}
// The marker that stands in for a title page further down the script. A click shows its lines (the caret goes into them).
class TitlePageWidget extends WidgetType{
  constructor(meta){super();this.meta=meta}
  eq(o){return JSON.stringify(o.meta)===JSON.stringify(this.meta)}
  toDOM(view){
    const w=document.createElement('div');w.className='tp-mark';w.title='A title page, here in the script. It prints as a title page of its own. Click to see its lines.';
    const t=String(this.meta.title||'').split('\n')[0].replace(/[*_]/g,''),by=String(this.meta.author||'').split('\n')[0];
    w.textContent='Title page'+(t?' · '+t:'')+(by?' · '+by:'');
    w.addEventListener('mousedown',e=>{if(e.button!==0)return;e.preventDefault();view.dispatch({selection:{anchor:view.posAtDOM(w)}});view.focus()});
    return w;
  }
  ignoreEvent(){return true}
}
// The folded text above a title page
class FoldedWidget extends WidgetType{
  constructor(n){super();this.n=n}
  eq(o){return o.n===this.n}
  toDOM(view){
    const w=document.createElement('div');w.className='pre-fold';w.textContent='▸ '+this.n+(this.n===1?' line':' lines')+' above the title page';
    w.title='Kept at the top of the file, above the title page. Click to see it.';
    w.addEventListener('mousedown',e=>{if(e.button!==0)return;e.preventDefault();view.dispatch({selection:{anchor:0}});view.focus()});
    return w;
  }
  ignoreEvent(){return true}
}
// A ⚠ at the end of a line that InText has a question about. main.js asks the question (intext:titleflag).
class FlagWidget extends WidgetType{
  constructor(kind,line,tip){super();this.kind=kind;this.line=line;this.tip=tip}
  eq(o){return o.kind===this.kind&&o.line===this.line}
  toDOM(){
    const b=document.createElement('button');b.className='tflag';b.type='button';b.textContent='⚠';b.title=this.tip;b.setAttribute('aria-label',this.tip);
    b.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation();window.dispatchEvent(new CustomEvent('intext:titleflag',{detail:{kind:this.kind,line:this.line}}))});
    return b;
  }
  ignoreEvent(){return true}
}
class ImageWidget extends WidgetType{
  constructor(name){super();this.name=name;this.url=imageHost.url(name);this.w=imageHost.width(name)}
  // Same picture, same size, same loaded state: keep the existing DOM (otherwise the image would flash on every keystroke elsewhere).
  eq(o){return o.name===this.name&&o.url===this.url&&o.w===this.w}
  toDOM(view){
    const w=document.createElement('div');w.className='img-wrap';w.dataset.name=this.name;
    if(this.url){
      const i=document.createElement('img');i.src=this.url;i.alt=this.name;i.draggable=false;
      // 1 inch is 6em on the page (Courier is 10 characters to the inch at 0.6em each), so the stored width in inches maps straight to em.
      i.style.width=(this.w*6)+'em';w.appendChild(i);
    }else{w.className+=' img-missing';w.textContent='Picture: '+this.name}
    // Same trick as the dual-dialogue widget: a tap puts the caret on the line, which swaps the widget for the editable [[image: ...]] text.
    w.addEventListener('mousedown',e=>{if(e.button!==0)return;e.preventDefault();view.dispatch({selection:{anchor:view.posAtDOM(w)}});view.focus()});
    return w;
  }
  get estimatedHeight(){return this.w*96*0.66}
  ignoreEvent(){return true}
}

// Where the widgets go, worked out once per text change: dual-dialogue groups {a,b (first/last line index), cols} and picture lines.
// A caret move then only rebuilds the handful of widgets, instead of walking every line of the script again.
function widgetSpots(items){
  const groups=new Map(),pics=[];
  const tps=[],lone=[];
  items.forEach((it,i)=>{
    if(it.tpMeta){tps.push({a:i,b:it.tpEnd,meta:it.tpMeta});return}
    if(it.lone)lone.push({i,text:String(it.text).trim()});
    if(it.type==='image'){pics.push({i,name:it.text});return}
    if(it.g==null)return;
    let g=groups.get(it.g);if(!g)groups.set(it.g,g={a:i,b:i,cols:[]});
    g.b=i;(g.cols[it.col]=g.cols[it.col]||[]).push({c:KIND[it.type],t:it.text,l:i+1});
  });
  return {groups:[...groups.values()],pics,tps,lone};
}
// One widget per dual-dialogue group and per picture, except where the selection is: a widget can't be edited in place, so the
// raw lines show there instead.
function widgetDeco(spots,doc,sel,tf){
  const out=[];
  // A title page further down the script: one small marker (the raw lines show while the caret is in them)
  for(const t of spots.tps||[]){
    const from=doc.line(t.a+1).from,to=doc.line(Math.min(t.b+1,doc.lines)).to;
    if(sel.from<=to&&sel.to>=from)continue;
    out.push(Decoration.replace({widget:new TitlePageWidget(t.meta),block:true}).range(from,to));
  }
  // The text above the title page, folded (the writer chose to collapse it): one line saying so, open while the caret is in it
  if(tf&&tf.pre){
    const end=Math.max(0,tf.pre-1),last=doc.lineAt(end);
    let n=last.number;while(n>1&&!doc.line(n).text.trim())n--;          // the count leaves out the blank line before the title page
    if(!(sel.from<=last.to))out.push(Decoration.replace({widget:new FoldedWidget(n),block:true}).range(0,last.to));
  }
  // ⚠ flags: a lone "Title:" (unless the writer said it isn't the title page), and text above a title page that could be collapsed
  if(tf)for(const l of spots.lone||[])if(!tf.ignore.includes(l.text)&&l.i<doc.lines)out.push(Decoration.widget({widget:new FlagWidget('lone',l.i,'Is this the title page?'),side:1}).range(doc.line(l.i+1).to));
  if(tf&&tf.offer&&!tf.pre&&doc.lines)out.push(Decoration.widget({widget:new FlagWidget('above',0,'Text above the title page: collapse it?'),side:1}).range(doc.line(1).to));
  for(const g of spots.groups){
    const from=doc.line(g.a+1).from,to=doc.line(g.b+1).to;
    if(sel.from<=to&&sel.to>=from)continue;
    out.push(Decoration.replace({widget:new DualWidget(g.cols),block:true}).range(from,to));
  }
  for(const p of spots.pics){
    const l=doc.line(p.i+1);
    if(sel.from<=l.to&&sel.to>=l.from)continue;
    out.push(Decoration.replace({widget:new ImageWidget(p.name),block:true}).range(l.from,l.to));
  }
  // a folded block can contain other widgets' lines: the fold wins
  const pre=tf&&tf.pre&&!(sel.from<=doc.lineAt(Math.max(0,tf.pre-1)).to)?doc.lineAt(Math.max(0,tf.pre-1)).to:-1;
  return Decoration.set(pre<0?out:out.filter(d=>d.from===0&&d.to===pre||d.from>pre),true);                                   // sorts the two kinds of widget into one set
}

// Parsed lines plus the widgets, kept in one field so both stay in sync. Reading the new doc/selection from the transaction
// (rather than tr.state) avoids asking for a state that is still being built. doc.toJSON() hands over CodeMirror's own line
// array, which is cheaper than joining the whole script into one string and splitting it again on every keystroke.
// tf: the title page flags. pre = where the folded text above the title page ends (moved along as the text changes), offer =
// show the flag offering to collapse it, ignore = lone "Title:" lines the writer said aren't the title page.
const model=StateField.define({
  create(s){const items=parse(s.doc.toJSON()),spots=widgetSpots(items),tf={pre:null,offer:false,ignore:[]};return {items,spots,tf,deco:widgetDeco(spots,s.doc,s.selection.main,tf)}},
  update(v,tr){
    const pics=tr.effects.some(e=>e.is(refreshImages)),fx=tr.effects.filter(e=>e.is(titleFlags));
    if(!tr.docChanged&&!tr.selection&&!pics&&!fx.length)return v;
    let {items,spots,tf}=v;
    if(tr.docChanged){items=parse(tr.newDoc.toJSON());spots=widgetSpots(items);if(tf.pre!=null)tf=Object.assign({},tf,{pre:tr.changes.mapPos(tf.pre,-1)})}
    for(const e of fx)tf=Object.assign({},tf,e.value);
    return {items,spots,tf,deco:widgetDeco(spots,tr.newDoc,tr.newSelection.main,tf)};
  },
  provide:f=>EditorView.decorations.from(f,v=>v.deco)
});
// ---------- Markdown notes (.md / .txt) ----------
// The second editor variant. It keeps the text exactly as typed and only styles standard Markdown; there is no Fountain parsing at all.
const mdModel=StateField.define({
  create:s=>({items:mdBlocks(s.doc.toJSON())}),
  update:(v,tr)=>tr.docChanged?{items:mdBlocks(tr.newDoc.toJSON())}:v
});
// Both editor variants answer getItems; callers only ever look at line types.
export const getItems=s=>(s.field(model,false)||s.field(mdModel)).items;
const hasModel=s=>!!s.field(model,false);

// Force-flag markers (. @ ! > ~ ^) are real text. On lines you're not editing we hide them with a replace decoration; on the
// line you are editing they are shown in gray so you can still see and delete them.
const hide=Decoration.replace({}),gray=Decoration.mark({class:'fm'});
// Settings › View › Show Force Flags: the markers show in gray on every line, not just the one being edited (emphasis * and _
// still hide). setShowFlags redraws the page.
let showFlags=false;
const flagsChanged=StateEffect.define();
export function setShowFlags(v,on){showFlags=!!on;if(v)v.dispatch({effects:flagsChanged.of(null)})}

// One class per line from its Fountain type. Force-flag markers are hidden unless the line is being edited.
// One class per line from its Fountain type, so CSS can indent and style each element. Rebuilt on any doc/selection/focus change
// because the active line's markers depend on all three.
const format=ViewPlugin.fromClass(class{
  constructor(v){this.build(v)}
  update(u){if(u.docChanged||u.selectionSet||u.focusChanged||u.viewportChanged||u.transactions.some(t=>t.effects.some(e=>e.is(flagsChanged))))this.build(u.view)}
  // Only the lines on screen (CodeMirror's viewport, which already includes a margin above and below) get decorations, so typing
  // in a 120-page script costs the same as in a 2-page one. Scrolling changes the viewport and rebuilds them.
  // Two sets: everything that styles the page (deco), and only the hidden markers (atomic). Keeping them apart matters: the caret
  // should skip over invisible characters, but not over a whole bold word.
  build(v){
    const s=v.state,all=[],hid=[],cur=v.hasFocus?s.doc.lineAt(s.selection.main.head).number-1:-1;
    const items=s.field(model).items,sn=sceneNumbers(items);
    eachVisibleLine(v,i=>{
      const it=items[i];if(!it)return;
      const l=s.doc.line(i+1),act=i===cur;
      // scene headings carry their number, shown in the margins when Appearance > Scene numbers is on (CSS: .sn-on)
      all.push(Decoration.line({class:it.type+(it.dual?' dual':'')+(it.f?' f':'')+(act?' cur':''),attributes:it.type==='scene'?{'data-sn':sn[i]}:undefined}).range(l.from));
      // a scene's color note ([[color: blue]], colors.js) is a setting, not text: hidden even on the line being edited, and the
      // caret steps over it. Right-click › Scene color changes it.
      if(it.type==='scene'){const cm=l.text.match(SCENE_COLOR);if(cm){const a=l.from+cm.index,b=a+cm[0].length;all.push(hide.range(a,b));hid.push(hide.range(a,b))}}
      const [p,q]=marks(it,l.text),d=act?gray:hide;
      const add=(a,b)=>{if(b<=a)return;all.push(d.range(a,b));if(!act)hid.push(hide.range(a,b))};
      // the force flags themselves: shown on every line when Show Force Flags is on
      const flagAdd=showFlags?(a,b)=>{if(b>a)all.push(gray.range(a,b))}:add;
      flagAdd(l.from,l.from+p);flagAdd(l.to-q,l.to);
      // Bold / italic / underline, styled the way the PDF prints them. The * and _ markers behave like force flags: hidden on other
      // lines, gray on the line being edited.
      if(EMPH.test(it.type)&&/[*_]/.test(l.text)){
        const e=scan(l.text),n=l.text.length-q;
        for(let k=p;k<n;){
          if(e.mark[k]){let z=k;while(z<n&&e.mark[z])z++;add(l.from+k,l.from+z);k=z;continue}
          const st=e.st[k];let z=k;while(z<n&&!e.mark[z]&&e.st[z]===st)z++;
          if(st)all.push(emMark(st).range(l.from+k,l.from+z));
          k=z;
        }
      }
    });
    this.deco=Decoration.set(all,true);this.atomic=Decoration.set(hid,true);
  }
// Atomic ranges make the caret skip over hidden markers instead of stopping on invisible characters.
},{decorations:v=>v.deco,provide:p=>EditorView.atomicRanges.of(v=>(v.plugin(p)||{}).atomic||Decoration.none)});
// Scene colors survive Replace. A scene's color note is hidden text, so Find & Replace All, and renaming a character from the
// Characters tab (which replaces the name everywhere), reach it too: renaming a character called Grey would turn
// [[color: grey]] into [[color: silver]], and the scene would quietly lose its color. After any replace, a heading whose color
// note it changed gets its color back, in the same step (one Undo takes back both).
const keepSceneColors=EditorState.transactionFilter.of(tr=>{
  if(!tr.docChanged||!(tr.isUserEvent('input.replace')||tr.isUserEvent('input.replace.all')))return tr;
  const before=tr.startState.field(model,false);if(!before)return tr;
  const fix=[],doc=tr.newDoc;
  before.items.forEach((it,i)=>{
    if(it.type!=='scene'||!it.color)return;
    const from=tr.changes.mapPos(tr.startState.doc.line(i+1).from,1),line=doc.lineAt(Math.min(from,doc.length));
    if(sceneColorIn(line.text)===it.color||!SCENE_COLOR_ANY.test(line.text))return;   // unchanged, or its note is gone entirely
    const t=withSceneColor(line.text.replace(new RegExp(SCENE_COLOR_ANY.source,'gi'),''),it.color);
    if(t!==line.text)fix.push({from:line.from,to:line.to,insert:t});
  });
  return fix.length?[tr,{changes:fix,sequential:true}]:tr;
});
// any color note, valid color or not (the one a replace turned into "silver")
const SCENE_COLOR_ANY=/[ \t]*\[\[\s*color\s*:\s*[^\]\s]+\s*\]\]/i;
// Scene colors: one bar per colored scene, near the page's left edge, from its heading to its last line (the blank lines before
// the next heading left out, so neighboring scenes of one color still read as two). Drawn as a layer rather than on each line:
// cues and dialogue are indented with margins, so a per-line bar would zigzag. On a phone the page has almost no margin, so
// the bar is thinner and sits right at the edge. Clear of the scene numbers and of the dual-dialogue bar (.dual, 12px out).
const sceneStripes=layer({
  above:false,class:'cm-scstripes',
  update:u=>u.docChanged||u.viewportChanged||u.geometryChanged||u.heightChanged,
  markers(view){
    const st=view.state,items=(st.field(model,false)||{}).items;if(!items)return [];
    const page=view.dom.parentElement,pad=page?parseFloat(getComputedStyle(page).paddingLeft)||0:0;
    const wide=pad>=40,w=wide?4:3,left=-pad+(wide?18:1);
    const r=view.scrollDOM.getBoundingClientRect(),off=view.documentTop-(r.top-view.scrollDOM.scrollTop);
    const {from:vf,to:vt}=view.viewport,doc=st.doc,out=[];
    for(let i=0;i<items.length;i++){
      if(items[i].type!=='scene'||!items[i].color)continue;
      let e=i+1;while(e<items.length&&items[e].type!=='scene')e++;
      let last=e-1;while(last>i&&items[last].type==='blank')last--;
      const a=doc.line(i+1).from,b=doc.line(last+1).to;
      if(b<vf||a>vt)continue;                                    // off screen: CodeMirror hasn't measured it, and nobody sees it
      const top=view.lineBlockAt(Math.max(a,vf)).top,bot=view.lineBlockAt(Math.min(b,vt)).bottom;
      out.push(new RectangleMarker('scs scs-'+items[i].color,left,top+off,w,Math.max(2,bot-top)));
    }
    return out;
  }
});
// Every scene heading's number, as the PDF prints it: counted in order, unless the heading fixes its own with #12A# at the end
// (then that is its number, and counting carries on from the count, as in the PDF). {item index: number}
function sceneNumbers(items){
  const out={};let n=0;
  items.forEach((it,i)=>{if(it.type!=='scene')return;n++;const m=it.text.match(/\s+#([^#\s]+)#\s*$/);out[i]=m?m[1]:String(n)});
  return out;
}
// Lines whose emphasis is styled (not notes, boneyard or synopses, which aren't printed)
const EMPH=/^(action|dia|par|lyric|center|tr|char|scene|sec)$/;
// Call fn(line index) once for every line in the visible ranges, in order. (Ranges can share a line, around a widget.)
function eachVisibleLine(v,fn){
  let done=-1;
  for(const {from,to} of v.visibleRanges){
    for(let pos=from;pos<=to;){
      const line=v.state.doc.lineAt(pos);pos=line.to+1;
      if(line.number-1<=done)continue;
      done=line.number-1;fn(done);
    }
  }
}
const emCache=new Map();
// One mark per combination of bold, italic and underline (st is a bit set), made once and reused: every line asks for them
const emMark=st=>{if(!emCache.has(st))emCache.set(st,Decoration.mark({class:((st&1?' em-b':'')+(st&2?' em-i':'')+(st&4?' em-u':'')).trim()}));return emCache.get(st)};

// Styling for Markdown mode: a class per line (md-h1, md-q ...) and a mark per inline piece (bold, italic, code, link, gray syntax).
const mdMarks={t:Decoration.mark({class:'md-tag'}),m:Decoration.mark({class:'md-m'}),b:Decoration.mark({class:'md-b'}),i:Decoration.mark({class:'md-i'}),c:Decoration.mark({class:'md-c'}),a:Decoration.mark({class:'md-a'}),u:Decoration.mark({class:'md-u'}),lu:Decoration.mark({class:'md-u'})};
// Ctrl/Cmd+click on a #tag finds it in the note (Find and replace, whole words); a plain click just places the caret, for editing
const tagClick=EditorView.domEventHandlers({mousedown(e,v){
  if(!(e.metaKey||e.ctrlKey))return false;
  const t=e.target.closest&&e.target.closest('.md-tag');if(!t)return false;
  e.preventDefault();findText(v,t.textContent,{wholeWord:true});return true;
}});
export const findTag=(v,tag)=>findText(v,tag,{wholeWord:true});
// A "- " / "* " / "+ " list marker, drawn as a bullet on lines not being edited
class BulletWidget extends WidgetType{
  eq(){return true}
  toDOM(){const s=document.createElement('span');s.className='md-bullet';s.textContent='•\u00a0';return s}
}
const bullet=Decoration.replace({widget:new BulletWidget()});
// Notes hide their Markdown the way screenplays hide force flags: on lines not being edited the # of a heading, the > of a
// quote, the ** _ ` around styled text and a link's brackets and address are hidden (a list's - becomes a bullet), so the note
// reads as it's meant to. The line with the caret shows them all, in gray, to edit. Numbered lists keep their numbers (they're
// content), and code blocks and setext underlines (=== under a heading) stay as written.
const mdFormat=ViewPlugin.fromClass(class{
  constructor(v){this.build(v)}
  update(u){if(u.docChanged||u.viewportChanged||u.selectionSet||u.focusChanged)this.build(u.view)}
  build(v){
    const s=v.state,all=[],hid=[],items=s.field(mdModel).items,cur=v.hasFocus?s.doc.lineAt(s.selection.main.head).number-1:-1;
    eachVisibleLine(v,i=>{                                       // only what is on screen, as in the screenplay editor
      const it=items[i];if(!it)return;
      const l=s.doc.line(i+1),act=i===cur;
      all.push(Decoration.line({class:'md-'+it.type+(it.lvl?' md-h'+it.lvl:'')}).range(l.from));
      if(it.type==='hmark'){if(l.to>l.from)all.push(mdMarks.m.range(l.from,l.to));return}
      if(it.type==='code'||it.type==='hr'||it.type==='blank')return;
      // syntax: gray on the line being edited, hidden (and skipped by the caret) elsewhere
      const syn=(a,b,d)=>{if(b<=a)return;if(act){all.push(mdMarks.m.range(a,b));return}all.push((d||hide).range(a,b));hid.push(hide.range(a,b))};
      // The leading # / > / list marker is syntax, then the rest of the line is styled inline
      let p=0;const pm=l.text.match(it.type==='h'?/^ {0,3}#{1,6}\s*/:it.type==='q'?/^\s*(>\s?)+/:it.type==='li'?/^(\s*)([-*+]|\d{1,9}[.)])\s+/:null);
      if(pm){
        p=pm[0].length;
        if(it.type!=='li')syn(l.from,l.from+p);
        else if(/\d/.test(pm[2]))all.push(mdMarks.m.range(l.from,l.from+p));          // 1. 2. 3. stay: they're content
        else syn(l.from+pm[1].length,l.from+p,bullet);                                  // the indent stays, so nesting shows
      }
      mdInline(l.text.slice(p)).forEach(r=>{
        const a=l.from+p+r.from,b=l.from+p+r.to;
        if(r.cls==='m'||r.cls==='lu'){if(act)all.push(mdMarks[r.cls].range(a,b));else syn(a,b)}
        else all.push(mdMarks[r.cls].range(a,b));
      });
    });
    this.deco=Decoration.set(all,true);this.atomic=Decoration.set(hid,true);
  }
},{decorations:v=>v.deco,provide:p=>EditorView.atomicRanges.of(v=>(v.plugin(p)||{}).atomic||Decoration.none)});

// Editor setup. lineWrapping because screenplay lines are paragraphs; history/keymap come from CodeMirror so undo, redo,
// IME composition and mobile selection work without custom code.
// ---------- Spell checking ----------
// Dispatch this effect to redraw the underlines (after the dictionary finished loading or a user dictionary changed).
export const refreshSpell=StateEffect.define();
const CHECKED=/^(action|dia|par|lyric|center)$/;      // not scene headings, cues, transitions, notes
const bad=Decoration.mark({class:'misspelled'});

// Only the lines on screen are checked, so very long scripts stay fast.
// checked(item) says whether a line's type is spell-checked; skip(text) gives stretches of a line to leave alone (Markdown code and links).
const spellFor=(checked,skip)=>ViewPlugin.fromClass(class{
  constructor(v){this.deco=this.build(v)}
  update(u){
    if(u.docChanged||u.viewportChanged||u.selectionSet||u.transactions.some(t=>t.effects.some(e=>e.is(refreshSpell))))this.deco=this.build(u.view);
  }
  build(v){
    const s=v.state,items=getItems(s),b=new RangeSetBuilder(),head=v.hasFocus?s.selection.main.head:-1;
    // Names in the script are never misspellings. Collecting them means reading every cue and heading, so after the first time
    // it waits for a pause in typing (0.4 s), then redraws the underlines: a brand-new name typed into a line of action may be
    // underlined until then. Done on every key, it was one of the larger costs of typing in a long screenplay on a phone.
    if(this.items!==items){this.items=items;if(hasModel(s)){clearTimeout(this.kt);
      if(!this.kOnce){this.kOnce=true;setKnown(knownFrom(items))}
      else this.kt=setTimeout(()=>{if(!v.dom.isConnected)return;setKnown(knownFrom(getItems(v.state)));v.dispatch({effects:refreshSpell.of(null)})},400)}}
    eachVisibleLine(v,i=>{
      const it=items[i];if(!it||!checked(it.type))return;
      const line=s.doc.line(i+1),sk=skip?skip(line.text):[];
      for(const t of tokens(line.text)){
        if(sk.length&&sk.some(r=>t.from<r.to&&t.to>r.from))continue;
        const a=line.from+t.from,z=line.from+t.to;
        if(z===head)continue;                                                    // don't underline a word while it is still being typed
        if(isMisspelled(t.word))b.add(a,z,bad);
      }
    });
    return b.finish();
  }
},{decorations:v=>v.deco});
const spellPlugin=spellFor(t=>CHECKED.test(t),null),mdSpell=spellFor(t=>/^(p|q|li|h)$/.test(t),mdSkip);

// ---------- Custom fonts, text sizes and text colors on words and lines ----------
// Sets of marks that move with the text as you edit: one for fonts, one for text sizes, one for text colors. They are saved outside
// the file (the Binder's .binder/styles folder, see main.js), so a screenplay stays plain Fountain and a note plain Markdown.
// They all work the same way, so one factory makes each: `key` is the mark's value (a font family, a size as a multiple of the page's
// text size, e.g. 1.5, or one of the eight colors), `style` turns it into CSS, or into the attributes to give it (an object: a
// color is a class, so the stylesheet can follow the theme, color-blind mode and Colors off).
function markSet(key,style){
  const set=StateEffect.define();                 // {from,to,[key]} (value null = clear) or {all:[...]} to replace everything
  const mark=val=>{const a=style(val);return Decoration.mark({attributes:typeof a==='object'?a:{style:a},[key]:val})};
  const list=deco=>{const r=[];deco.between(0,1e9,(from,to,d)=>{r.push({from,to,[key]:d.spec[key]})});return r};
  const toSet=ms=>Decoration.set(ms.filter(m=>m.to>m.from).map(m=>mark(m[key]).range(m.from,m.to)),true);
  const field=StateField.define({
    create:()=>Decoration.none,
    update(v,tr){
      v=v.map(tr.changes);
      for(const e of tr.effects)if(e.is(set)){
        const {from,to,all}=e.value,val=e.value[key];
        if(all){v=toSet(all);continue}
        const out=[];
        // Trim marks that overlap the new range rather than deleting them, so a font (or size) on a whole line survives a
        // different one on a single word.
        list(v).forEach(m=>{
          if(m.to<=from||m.from>=to){out.push(m);return}
          if(m.from<from)out.push({from:m.from,to:from,[key]:m[key]});
          if(m.to>to)out.push({from:to,to:m.to,[key]:m[key]});
        });
        if(val)out.push({from,to,[key]:val});
        v=toSet(out);
      }
      return v;
    },
    provide:f=>EditorView.decorations.from(f)
  });
  const apply=(v,from,to,val)=>v.dispatch({effects:set.of({from,to,[key]:val})});
  // Marks plus a snapshot of the text each covers, so they can be re-attached if the file was edited elsewhere in between.
  const get=v=>list(v.state.field(field,false)||Decoration.none).map(m=>({...m,text:v.state.doc.sliceString(m.from,m.to)}));
  const put=(v,saved)=>{
    const s=v.state.doc.toString(),ok=[];
    for(const m of saved||[]){
      if(s.slice(m.from,m.to)===m.text){ok.push(m);continue}
      if(m.text.length<3)continue;                                            // too short to find again reliably
      let best=-1,i=-1;
      while((i=s.indexOf(m.text,i+1))>-1)if(best<0||Math.abs(i-m.from)<Math.abs(best-m.from))best=i;   // nearest occurrence
      if(best>-1)ok.push({...m,from:best,to:best+m.text.length});
    }
    v.dispatch({effects:set.of({all:ok})});
  };
  return {field,apply,get,put};
}
const fonts=markSet('font',f=>"font-family:'"+String(f).replace(/['"\\]/g,'')+"',var(--mono)");
// Sizes are relative (em), so they scale with the page as the window or the zoom changes; the line grows to fit.
const sizes=markSet('size',z=>'font-size:'+Math.min(4,Math.max(.25,+z||1))+'em');
// Text colors (right-click › Text color): the eight colors (colors.js), drawn in each color's ink, the tone that reads on the page
// in either theme (style.css .tc-*). An unknown color is dropped as the marks are read, so a hand-edited styles file can't
// inject anything into the page.
const tcolors=markSet('color',c=>({class:'tc tc-'+(COLORS.includes(c)?c:'none')}));
const fontField=fonts.field,sizeField=sizes.field,colorField=tcolors.field;
export const applyFont=fonts.apply,getFontMarks=fonts.get,setFontMarks=fonts.put;
export const applySize=sizes.apply,getSizeMarks=sizes.get,setSizeMarks=sizes.put;
export const applyColor=tcolors.apply,getColorMarks=tcolors.get;
export const setColorMarks=(v,saved)=>tcolors.put(v,(saved||[]).filter(m=>m&&COLORS.includes(m.color)));

// ---------- Find and replace ----------
// CodeMirror's own search panel (Ctrl/Cmd+F, and Ctrl/Cmd+Alt+F or the menu for replace), shown at the top of the page.
export const openFind=v=>openSearchPanel(v);
// Android's Back button (main.js, androidBack): closes the name suggestions, else the find bar. True if it closed one.
export const closeOverlays=v=>closeCompletion(v)||(searchPanelOpen(v.state)&&closeSearchPanel(v));
// Collapsing scenes (folding.js): the scene the caret is in, or every scene at once
export const toggleScene=v=>toggleSceneIn(v,getItems);
export {collapseAll,expandAll};
export const getCollapsed=v=>v.md?[]:collapsedScenes(v.state,getItems),setCollapsed=(v,list)=>{if(!v.md)collapseScenes(v,getItems,list)};

// ---------- Completing names and places ----------
// While typing a character cue or a scene heading, InText offers the names and locations the script already uses. It stays quiet
// until two letters are typed, shows at most eight suggestions, and Tab accepts one (Escape, or simply typing on,
// dismisses it). Enter never does: it always starts a new line, so a new character whose name begins like an old one
// (DEV when there's a DEVON) stays as typed, and Enter takes the same number of presses whether or not the list is showing. Suggestions come only from this script.
// ---------- Signed notes, typed ----------
// Typing [[ in a screenplay starts a comment as Add Comment does: "[[PM: Comment]]", signed with the profile's initials
// (Settings › Profile), its card (or flag) open with "Comment" selected to type over. (A comment can't be typed into in place:
// once its ]] is there it's hidden in the page and shown in the margin.) Not when ]] already follows on the line (the writer
// is fixing a note by hand), and not with no initials, when [[ is just typed. A picture line typed by hand, "image: …" in the
// card, loses the signature (margins.js write).
const signTyped=EditorView.inputHandler.of((v,from,to,text)=>{
  const ini=getSigner();if(!ini||from!==to||text!=='[')return false;
  const st=v.state,line=st.doc.lineAt(from),before=st.sliceDoc(line.from,from);
  if(!before.endsWith('[')||before.endsWith('[[')||/^[^\[]*\]\]/.test(st.sliceDoc(from,line.to)))return false;
  v.dispatch({changes:{from:from-1,to:from},userEvent:'input.type'});   // (the first [: the comment brings its own)
  addCommentAt(v,from-1,false);
  return true;
});

// ---------- Blank lines after a block widget, kept ----------
// Several lines arriving at once as typed input (dictation, a keyboard that commits more than one line, Chrome's insertText)
// are read back from the page by CodeMirror. Since its rewrite (@codemirror/view 6.44), that reading can miss an empty line
// that sits right after a block widget (a dual-dialogue pair, a picture, a title page marker): the change comes back as
// "replace the empty line and the line after it with that line plus the new text", which deletes the blank line. In a
// screenplay a blank line decides what a line is (a scene heading needs one above it), so losing it changes the script.
// When the caret is at the end of such a change, and what it replaces is only empty lines plus text the insert starts with
// again, the writer meant to insert at the caret: do just that. Backspace and other deletions (nothing new inserted) and
// one-line typing (no line break, which CodeMirror doesn't misread) are left alone.
const keepBlankLines=EditorView.inputHandler.of((v,from,to,text)=>{
  const sel=v.state.selection.main;if(from>=to||!sel.empty||sel.head!==to)return false;
  const was=v.state.sliceDoc(from,to),lost=/^\n+/.exec(was);if(!lost)return false;
  const kept=was.slice(lost[0].length),added=text.slice(kept.length);
  if(!text.startsWith(kept)||!added.includes('\n'))return false;
  v.dispatch({changes:{from:to,insert:added},selection:{anchor:to+added.length},userEvent:'input.type',scrollIntoView:true});
  return true;
});

// ---------- How to start a blank screenplay ----------
// A screenplay with nothing in it yet (a title page at most) offers its usual first lines on the empty line the caret is on:
// INT. and EXT. start a scene heading; OVER BLACK opens on a black screen (sound or a voice before the first picture), then
// a blank line and the caret on the line after, where what's heard is described. The blank line matters: in Fountain a line
// in capitals with text right under it is a character cue, so with no blank line the next line would be dialogue. And no
// colon: "OVER BLACK:" at the top of a script reads as a title page field (Key: value), and would move into the title page. They're in the same list as the names below: ↑ ↓ to choose, Space (or Tab) to take
// one, a click or a tap works too, and Escape or typing anything else puts it away. Escape keeps it away until the text changes.
const STARTS=[
  {label:'INT.',detail:'Inside',apply:'INT. ',start:true},
  {label:'EXT.',detail:'Outside',apply:'EXT. ',start:true},
  {label:'OVER BLACK',detail:'Sound before the first picture',apply:'OVER BLACK\n\n',start:true},
];
// Nothing but the title page and blank lines, and the caret on an empty line
function blankStart(state){
  if(!state.field(model,false))return false;                                   // a screenplay, not a note
  const sel=state.selection.main;if(!sel.empty||state.doc.lineAt(sel.head).length)return false;
  return getItems(state).every(it=>it.type==='meta'||it.type==='blank');
}
// Opens the list by itself (nothing has been typed to ask for it): when a blank screenplay has the caret on an empty line
const startOffer=ViewPlugin.fromClass(class{
  constructor(v){this.away=false;this.t=0;this.check(v)}
  update(u){
    if(u.docChanged)this.away=false;                         // (Escape put it away: until the text changes, below)
    if(u.docChanged||u.selectionSet||u.focusChanged)this.check(u.view);
  }
  check(v){
    clearTimeout(this.t);
    // (after this update is over: a view can't be changed while it's being updated)
    this.t=setTimeout(()=>{if(!this.away&&v.hasFocus&&!completionStatus(v.state)&&blankStart(v.state))startCompletion(v)},0);
  }
  destroy(){clearTimeout(this.t)}
});
const isStartList=state=>{const c=selectedCompletion(state);return !!(c&&c.start)};

function fountainCompletions(ctx){
  if(blankStart(ctx.state))return {from:ctx.pos,options:STARTS,filter:false};
  const line=ctx.state.doc.lineAt(ctx.pos),before=line.text.slice(0,ctx.pos-line.from);
  if(line.to!==ctx.pos&&line.text.slice(ctx.pos-line.from).trim())return null;      // only at the end of what's typed
  const prevBlank=line.number===1||!ctx.state.doc.line(line.number-1).text.trim();
  const r=suggest(before,prevBlank,scriptWords(getItems(ctx.state)));
  // no validFor: asking again on every key lets a fully typed name close the list, so Enter makes a new line as usual
  return r&&{from:line.from+r.from,options:r.list.map(label=>({label}))};
}
const completion=[
  autocompletion({override:[fountainCompletions],icons:false,maxRenderedOptions:8,closeOnBlur:true,defaultKeymap:false}),   // (its own keys include Enter; ours below leave it out)
  // Tab accepts a suggestion when one is showing; otherwise Tab keeps cycling the line's element
  // The page scrolls in #sc, around the editor, not in the editor itself. CodeMirror places a tooltip (this list) when the editor
  // or the window scrolls or resizes, so on its own the list stayed where it was first put, or hidden, as the page moved under
  // it: it's placed again on any scroll. In the page's body, so nothing around the editor can clip it.
  tooltips({parent:document.body}),
  ViewPlugin.fromClass(class{
    constructor(v){this.f=()=>repositionTooltips(v);document.addEventListener('scroll',this.f,true)}
    destroy(){document.removeEventListener('scroll',this.f,true)}
  }),
  // Space takes one of a blank screenplay's first lines (STARTS); in the names list it's just a space
  Prec.highest(keymap.of([{key:'Tab',run:v=>completionStatus(v.state)==='active'&&acceptCompletion(v)},
    {key:'Space',run:v=>completionStatus(v.state)==='active'&&isStartList(v.state)&&acceptCompletion(v)},
    // Escape puts the first-lines list away for good (until the text changes); the list's own Escape then closes it
    {key:'Escape',run:v=>{const p=v.plugin(startOffer);if(p&&isStartList(v.state))p.away=true;return false}},
    ...completionKeymap.filter(b=>b.key!=='Enter')])),
  startOffer
];

// Enter writes TWO line breaks (a blank line, which is what separates screenplay elements) and Shift+Enter writes one.
// Enter writes just one where the next element follows directly: after a character cue or a parenthetical, when it splits a
// line in two (there is text after the caret), and on an empty line. See enterBreaks.
// The same on a phone or tablet: CodeMirror turns the on-screen keyboard's Enter into an Enter key press, so these rules apply
// there too (an on-screen keyboard has no Shift+Enter, but a plugged-in keyboard does).
// How many line breaks Enter makes at the caret: 1 or 2 (the rules are in parser.js, enterBreaksFor).
export function enterBreaks(state){
  const pos=state.selection.main.head,line=state.doc.lineAt(pos);
  const prevBlank=line.number===1||!state.doc.line(line.number-1).text.trim();
  return enterBreaksFor(line.text,pos-line.from,getItems(state)[line.number-1],prevBlank);
}
// The new-paragraph and line-break keys (Enter and Shift+Enter unless changed): n new lines at the caret, recorded as
// typing (one Undo step, like any keystroke)
const newlines=n=>v=>{v.dispatch(v.state.replaceSelection('\n'.repeat(n)),{scrollIntoView:true,userEvent:'input'});return true};
// Enter with the caret between a cue's name and its extension ("MAYA| (V.O.)", after going back to fix the name)
// finishes the cue instead of splitting it: the caret goes past the extension first
function pastExtension(v){
  const r=v.state.selection.main;if(!r.empty)return;
  const L=v.state.doc.lineAt(r.head),before=L.text.slice(0,r.head-L.from),after=L.text.slice(r.head-L.from);
  if(/^\s*\([^()]*\)\s*$/.test(after)&&/\p{Lu}/u.test(before)&&before===before.toUpperCase())v.dispatch({selection:{anchor:L.to}});
}

// The writer's shortcuts (keys.js, changed in Menu > Keyboard shortcuts…). In a compartment so a change applies at once.
// Undo/redo replace CodeMirror's history keys (which also put Redo on Ctrl+Y), and find/next/previous replace those in its search
// keys; the rest of the search keys (Escape closes the panel, Mod-d selects the next match ...) stay as they are.
const keysComp=new Compartment();
const cycle=dir=>v=>{cycleElement(v,getItems(v.state),dir);return true};
function writerKeys(md){
  const bind=(id,run,extra)=>getKey(id)?[Object.assign({key:getKey(id),run,preventDefault:true},extra)]:[];
  const inPanel={scope:'editor search-panel'};
  const fountain=md?[]:[...bind('para',v=>{pastExtension(v);return newlines(enterBreaks(v.state))(v)}),...bind('lineBreak',newlines(1)),
    ...bind('nextEl',cycle(1)),...bind('prevEl',cycle(-1)),{key:'ArrowDown',run:intoWidget(1)},{key:'ArrowUp',run:intoWidget(-1)}];
  const rest=searchKeymap.filter(b=>b.run!==openSearchPanel&&b.run!==findNext);
  return keymap.of([...fountain,...bind('undo',undo),...bind('redo',redo),...bind('find',openSearchPanel,inPanel),
    ...bind('findNext',findNext,inPanel),...bind('findPrev',findPrevious,inPanel),...rest,...(md?[indentWithTab]:[]),...editorDefaults]);
}
// Arrow up/down next to a dual-dialogue pair or a picture. CodeMirror moves over a widget as one block and lands on the line past
// it, so the arrow keys could never get into a dual-dialogue pair. Step onto its nearest line instead (the first line going down,
// the last going up): the caret is then inside the group, which opens it up as editable lines.
const intoWidget=dir=>v=>{
  const r=v.state.selection.main;
  if(!r.empty||v.state.selection.ranges.length>1)return false;
  const doc=v.state.doc,{spots}=v.state.field(model),next=v.moveVertically(r,dir>0);
  for(const [a,b] of [...spots.groups.map(g=>[g.a,g.b]),...spots.pics.map(p=>[p.i,p.i])]){
    const from=doc.line(a+1).from,end=doc.line(b+1).to;
    if(dir>0?!(r.head<from&&next.head>=from):!(r.head>end&&next.head<=end))continue;   // this move doesn't cross it
    const L=doc.line((dir>0?a:b)+1),col=r.head-doc.lineAt(r.head).from;
    v.dispatch({selection:{anchor:L.from+Math.min(col,L.length)},scrollIntoView:true});
    return true;
  }
  return false;                                             // nothing in the way: the usual move
};
// After the shortcuts change: rebuild the editor's keymap in place
export function reloadKeys(v){v.dispatch({effects:keysComp.reconfigure(writerKeys(v.md))})}

// Everything that makes up an editor state. A fresh state per script means opening another script starts with a clean
// undo history, so Undo can never reach back into a different script. mode: 'fountain' (screenplays) or 'md' (Markdown notes).
// The Find and replace bar's words in sentence case, like the rest of InText (CodeMirror's own are all lowercase)
const FIND_WORDS=EditorState.phrases.of({'Find':'Find','next':'Next','previous':'Previous','all':'All','match case':'Match case',
  'regexp':'Regular expression','by word':'Whole words','Replace':'Replace with','replace':'Replace','replace all':'Replace all','close':'Close'});
function buildState(doc,{onChange,onFocus,onBlur,onCaret,onRenamed,onFold},mode='fountain'){
  const md=mode==='md';
  return EditorState.create({doc,extensions:[
    md?mdModel:model,history(),
    search({top:true}),findExtras(onRenamed),                // keep capitalization, finding a character (findcase.js)
    FIND_WORDS,
    ...(md?[]:completion),
    keepBlankLines,...(md?[]:[signTyped]),
    // Fountain: Enter/Shift+Enter as above, Tab / Shift+Tab change the line's element (all changeable, see writerKeys).
    // Markdown: ordinary Enter, and Tab indents (indentWithTab).
    keysComp.of(writerKeys(md)),
    EditorView.lineWrapping,...(md?[mdFormat,mdSpell,tagClick,colorField]:[format,sceneStripes,keepSceneColors,fontField,sizeField,colorField,spellPlugin,sceneFolding(getItems,onFold)]),
    marginNotes(md),                                   // comments shown as cards beside the page (margins.js)
    placeholder(md?'Start writing…':'Start with a scene heading, like INT. KITCHEN - DAY'),
    // The browser's own spellcheck is off: InText's checker (with its editable dictionaries) replaces it.
    EditorView.contentAttributes.of({autocapitalize:'sentences',spellcheck:'false','aria-label':md?'Note':'Screenplay'}),
    // keep the caret 40px away from the edges so it never hides behind the header. Not while a list of suggestions shows:
    // CodeMirror hides a list whose line is inside these margins of the editor, and the editor doesn't scroll itself (#sc
    // around it does), so in a short screenplay every line is within 40px of an edge and the list never showed.
    EditorView.scrollMargins.of(v=>completionStatus(v.state)?null:{top:40,bottom:40}),
    EditorView.updateListener.of(u=>{if(u.docChanged)onChange(u.state);if(onCaret&&(u.docChanged||u.selectionSet))onCaret(u.view)}),   // onCaret: Focus mode keeps the line centered
    EditorView.domEventHandlers({focus:onFocus,blur:onBlur})
  ]});
}

// Editor setup. lineWrapping because screenplay lines are paragraphs; history/keymap come from CodeMirror so undo,
// redo, IME composition and mobile selection work without custom code.
export function createEditor(parent,o){
  const v=new EditorView({parent,state:buildState(o.doc,o,o.mode)});
  v.md=o.mode==='md';
  v.opts=o;                          // kept so resetDoc can rebuild the state with the same callbacks
  return v;
}

// Swap in another script or note (and the editor variant it needs). setState doesn't fire the update listener, so callers refresh anything derived from the text.
export function resetDoc(v,doc,mode='fountain'){v.md=mode==='md';v.setState(buildState(doc,v.opts,mode))}
