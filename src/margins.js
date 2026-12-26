// Comments in the margins. Fountain notes ([[like this]], but not [[image: …]] pictures) and Markdown/HTML comments
// (<!-- like this -->) are shown as cards in the darker space beside the page, level with their line, and are edited there.
// In the page itself they are hidden (the file still holds them exactly as Fountain/Markdown writes them); a comment on a line
// of its own takes its line with it. A thin line runs from each card to the spot in the text where its comment sits.
//
// Placement: a comment whose spot is in the left half of the page goes to the left margin, otherwise to the right, so the line
// to it stays short. The line runs just under the text, like an underline, ending in a dot at the comment's spot. Cards on one
// side are stacked in text order and pushed down just enough not to overlap. If the window leaves too little room beside the
// page (phones, narrow windows), or in Focus mode, there are no cards: each comment is a small flag in the accent color
// instead, and clicking the flag opens the comment for reading and editing right there.
import {ViewPlugin,Decoration,WidgetType,EditorView} from '@codemirror/view';
import {StateField,StateEffect} from '@codemirror/state';
import {sigText,sigLength} from './profile.js';
import {initialsColor,COLORS} from './colors.js';

// Comment colors (colors.js): each comment takes its signer's color, from the initials it's signed with ("PM: …"), on its card,
// its line and dot, and its flag. Unsigned comments keep the accent. chosen: the colors you've given people yourself
// (Settings › Profile › Comment Colors), {PM:'blue'}, set by main.js; changing them redraws (setCommentColors + recolor).
let chosen={};
export function setCommentColors(map){chosen=map||{}}
export const recolor=StateEffect.define();
export function commentInitials(text){const n=sigLength(text);return n?text.slice(0,n-2):''}
// (a leftover scene color, "color: blue" on a line that's no longer a heading, shows in the color it names, not as a person)
export function commentColor(text){
  const m=/^color\s*:\s*([a-z]+)$/i.exec(text||''),c=m&&m[1].toLowerCase();if(c&&COLORS.includes(c))return c;
  return initialsColor(commentInitials(text),chosen);
}

// The initials that sign a new comment ("[[PM: …]]"), from the active profile (main.js, Settings › Profile); none, unsigned
let signer='';
export function setSigner(ini){signer=ini||''}
export const getSigner=()=>signer;
// Selects a card's text after its signature (if it has one), so typing replaces the placeholder and keeps "PM: "
function selectAfterSig(el){
  const r=document.createRange();r.selectNodeContents(el);
  const t=el.firstChild,n=sigLength(el.textContent);
  if(n&&t&&t.nodeType===3&&t.length>=n)r.setStart(t,n);
  const s=getSelection();s.removeAllRanges();s.addRange(r);
}
import {findComments,stack,commentEdit,hideRange,OPEN} from './comments.js';
import {foldedRanges} from '@codemirror/language';

const MIN_W=120,MAX_W=230,PAD=14;   // card width limits, space from the window and page edges

// 'cards' (cards in the margins) or 'flags' (no room for cards: flags in the text). Set by the plugin below after each layout.
const setMode=StateEffect.define();
// Ask the plugin to put the caret in the card of the comment that starts at this position (used by "Add comment").
export const focusComment=StateEffect.define();

// A zero-width stand-in where a hidden comment sits: it keeps the spot addressable, and the card's line ends there.
class Spot extends WidgetType{
  eq(){return true}
  toDOM(){const s=document.createElement('span');s.className='cspot';return s}
  ignoreEvent(){return false}
}
const spot=Decoration.replace({widget:new Spot()});
// Without room for cards: a little flag in the accent color. `at` (where the hidden stretch starts) finds its comment on click.
const FLAG='<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M2 1v12" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M2.8 1.5h7.4l-1.9 2.8 1.9 2.8H2.8z" fill="currentColor"/></svg>';
class Flag extends WidgetType{
  constructor(at,color){super();this.at=at;this.color=color}
  eq(o){return o.at===this.at&&o.color===this.color}
  toDOM(){const s=document.createElement('span');s.className='cflag';s.dataset.at=this.at;if(this.color)s.dataset.color=this.color;s.title='Comment';s.innerHTML=FLAG;return s}
  ignoreEvent(){return true}      // clicks are the plugin's (they open the comment), not the editor's
}

// The comments of the document, whether the cards are showing, and the decorations that hide the comments while they are.
// A state field (not a view plugin) because a hidden comment may span line breaks, which only a field may replace.
const commentsField=md=>StateField.define({
  create:st=>build(comments(st.doc,md),'flags'),       // flags until the first layout says whether there's room for cards
  update(v,tr){
    let mode=v.mode;
    let re=false;for(const e of tr.effects){if(e.is(setMode))mode=e.value;if(e.is(recolor))re=true}
    if(tr.docChanged||re)return build(comments(tr.state.doc,md),mode);
    return mode===v.mode?v:build(v.list,mode);
  },
  provide:f=>[EditorView.decorations.from(f,v=>v.deco),
    // the caret steps over a hidden comment in one move instead of wandering through invisible text
    EditorView.atomicRanges.of(view=>view.state.field(f).deco)]
});
function comments(doc,md){return findComments(doc.toString(),md).map(n=>Object.assign(n,{hide:hideRange(n,doc)}))}
function build(list,mode){
  return {list,mode,deco:Decoration.set(list.map(n=>(mode==='cards'?spot:Decoration.replace({widget:new Flag(n.hide.from,commentColor(n.text))})).range(n.hide.from,n.hide.to)))};
}

// The margin comments as an editor extension (see the top of this file). md: the open file is a note, whose comments are
// <!-- like this --> rather than Fountain's [[like this]].
export function marginNotes(md){
  const field=commentsField(md);
  const plugin=ViewPlugin.fromClass(class{
    constructor(view){
      this.view=view;this.cards=[];this.pending=null;this.editing=null;
      this.host=view.dom.closest('#sc')||view.dom.parentElement;            // the element that scrolls the page
      this.layer=document.createElement('div');this.layer.className='mnotes';
      this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.setAttribute('class','mlines');this.svg.setAttribute('aria-hidden','true');
      this.layer.appendChild(this.svg);this.host.appendChild(this.layer);
      this.bind(this.layer);
      // without room for cards, a flag opens its comment in a card that floats just below it
      this.pop=document.createElement('div');this.pop.className='mnote pop';this.pop.hidden=true;this.editable(this.pop);
      this.host.appendChild(this.pop);this.bind(this.pop);
      this.onFlag=e=>{const f=e.target.closest&&e.target.closest('.cflag');if(f){e.preventDefault();this.openPop(f)}};
      view.dom.addEventListener('mousedown',this.onFlag);
      this.layer.addEventListener('mouseover',e=>{if(!this.editing)this.hover(e.target.closest('.mnote'))});
      this.layer.addEventListener('mouseout',e=>{if(!this.editing&&!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('.mnote')))this.hover(null)});
      this.onResize=()=>this.schedule();window.addEventListener('resize',this.onResize);
      if(window.ResizeObserver){this.ro=new ResizeObserver(this.onResize);this.ro.observe(this.host)}
      // Focus mode is a class on <body>; the cards go away (and the comments come back into the text) when it turns on
      this.mo=new MutationObserver(this.onResize);this.mo.observe(document.body,{attributes:true,attributeFilter:['class']});
      this.mark();this.schedule();
    }
    // editing in a card writes straight back into the comment, so autosave and Undo treat it like any other typing
    bind(el){
      const view=this.view;
      el.addEventListener('input',e=>{const c=e.target.closest('.mnote');if(c)this.write(c,false)});
      el.addEventListener('focusin',e=>{const c=e.target.closest('.mnote');if(c){this.editing=c;if(c!==this.pop)this.hover(c)}});
      el.addEventListener('focusout',e=>{
        const c=e.target.closest('.mnote');if(!c)return;
        this.write(c,true);this.editing=null;this.hover(null);
        if(c===this.pop)c.hidden=true;
        this.schedule();
      });
      el.addEventListener('keydown',e=>{
        const c=e.target.closest('.mnote');if(!c)return;
        // Enter or Escape: done, back to the page right where the comment sits. Shift+Enter makes a line break in the comment.
        if((e.key==='Enter'&&!e.shiftKey)||e.key==='Escape'){e.preventDefault();const n=this.note(c);c.blur();if(n)view.dispatch({selection:{anchor:n.hide.from}});view.focus()}
      });
    }
    editable(c){
      c.spellcheck=true;c.setAttribute('role','textbox');c.setAttribute('aria-label','Comment');
      // plain text only, so pasting from a web page or a document doesn't bring its formatting along
      try{c.contentEditable='plaintext-only'}catch(e){}
      if(c.contentEditable!=='plaintext-only')c.contentEditable='true';
    }
    openPop(flag,selectAll){
      const at=+flag.dataset.at,k=this.list.findIndex(n=>n.hide.from===at);if(k<0)return;
      const p=this.pop,hr=this.host.getBoundingClientRect(),fr=flag.getBoundingClientRect(),w=Math.min(260,this.host.clientWidth-16);
      p.dataset.k=k;p.textContent=this.list[k].text;p.style.width=w+'px';p.hidden=false;
      const pc=commentColor(this.list[k].text);if(pc)p.dataset.color=pc;else delete p.dataset.color;
      p.style.left=Math.max(8,Math.min(fr.left-hr.left+this.host.scrollLeft-12,this.host.scrollLeft+this.host.clientWidth-w-8))+'px';
      p.style.top=(fr.bottom-hr.top+this.host.scrollTop+6)+'px';
      p.focus();if(selectAll){selectAfterSig(p);return}const r=document.createRange();r.selectNodeContents(p);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);
    }
    // Switching screenplays swaps the editor's state, and with it this plugin and its field (each state has its own): drawing
    // already queued for the old one can still run against the new state, so the field is looked up without insisting
    get list(){const f=this.view.state.field(field,false);return f?f.list:[]}
    // tells the stylesheet there are comments, so the page makes room for their cards
    mark(){this.host.classList.toggle('has-notes',this.list.length>0)}
    note(c){return this.list[+c.dataset.k]}
    update(u){
      let re=false;
      for(const tr of u.transactions)for(const e of tr.effects){if(e.is(focusComment))this.pending=e.value;if(e.is(recolor))re=true}
      if(re)this.schedule();
      if(u.docChanged)this.mark();
      if(u.docChanged||u.geometryChanged||u.viewportChanged||this.pending!=null)this.schedule();
    }
    write(c,final){
      const n=this.note(c);if(!n)return;
      let t=c.innerText.replace(/\n+$/,'');
      const sl=sigLength(t);
      // a signed note turned into a picture line by hand ("PM: image: …") is a picture, which isn't signed
      if(!md&&sl&&/^image\s*:/i.test(t.slice(sl)))t=t.slice(sl);
      // (a card left with just its signature, "PM: ", is as empty as one with nothing)
      if(!t.slice(sigLength(t)).trim()){
        // an emptied card removes its comment, but only once you leave it (so clearing it to retype doesn't make it vanish)
        if(final)this.view.dispatch({changes:{from:n.from,to:n.to},userEvent:'delete'});
        return;
      }
      const ch=commentEdit(n,t,md);
      if(this.view.state.sliceDoc(ch.from,ch.to)!==ch.insert)this.view.dispatch({changes:ch,userEvent:'input.comment'});
    }
    hover(card){
      this.layer.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));
      if(card){card.classList.add('on');this.svg.querySelectorAll('[data-k="'+card.dataset.k+'"]').forEach(l=>l.classList.add('on'))}
    }
    schedule(){this.view.requestMeasure({key:this,read:()=>this.dead?null:this.measure(),write:m=>{if(!this.dead&&m)this.draw(m)}})}   // (dead: retired, see destroy)
    // Read phase: where the page is, how much room each margin has, and where each comment sits (in the scroller's coordinates).
    measure(){
      const v=this.view,host=this.host,hr=host.getBoundingClientRect(),page=v.dom.closest('#ed')||v.dom,pr=page.getBoundingClientRect();
      const toY=y=>y-hr.top+host.scrollTop,toX=x=>x-hr.left+host.scrollLeft;
      const left={edge:toX(pr.left),room:pr.left-hr.left},right={edge:toX(pr.right),room:hr.left+host.clientWidth-pr.right};
      const w=Math.min(MAX_W,Math.min(left.room,right.room)-2*PAD);
      if(w<MIN_W||document.body.classList.contains('focus')||!this.list.length)return {off:true};
      const content=v.contentDOM.getBoundingClientRect(),mid=(content.left+content.right)/2,cw=v.defaultCharacterWidth,top0=v.documentTop;
      const at=pos=>{
        const c=v.coordsAtPos(pos);   // only for lines CodeMirror has drawn; others use the height map and a column estimate
        if(c)return {x:c.left,y:c.bottom-2};             // just under the text, so the line underlines rather than strikes through
        const b=v.lineBlockAt(pos),line=v.state.doc.lineAt(pos);
        return {x:content.left+Math.min(60,pos-line.from)*cw,y:top0+b.bottom-2};
      };
      // comments inside a collapsed scene get no card until the scene is expanded again
      const shut=foldedRanges(v.state),inFold=p=>{let on=false;shut.between(p,p,(a,b)=>{if(p>a&&p<b)on=true});return on};
      const notes=this.list.map((n,k)=>{if(inFold(n.hide.from))return null;const a=at(n.hide.from);return {k,side:a.x<mid?'l':'r',text:n.text,from:n.from,ax:toX(a.x),ay:toY(a.y),color:commentColor(n.text)}}).filter(Boolean);
      return {w,left,right,notes,height:host.scrollHeight};
    }
    // Write phase: one card per comment (reused between redraws), then a second pass places them once their heights are known.
    draw(m){
      this.setMode(m.off?'flags':'cards');
      if(m.off){
        this.layer.hidden=true;
        // a comment just added with "Add comment": open it from its flag, placeholder text selected
        if(this.pending!=null){
          const n=this.list.find(x=>x.from===this.pending);this.pending=null;
          if(n)requestAnimationFrame(()=>{const f=this.view.dom.querySelector('.cflag[data-at="'+n.hide.from+'"]');if(f)this.openPop(f,true)});
        }
        return;
      }
      this.layer.hidden=false;this.layer.style.height=m.height+'px';
      while(this.cards.length>m.notes.length){const c=this.cards.pop();if(c===this.editing)this.editing=null;c.remove()}
      m.notes.forEach((n,i)=>{
        let c=this.cards[i];
        if(!c){
          c=document.createElement('div');c.className='mnote';this.editable(c);this.layer.appendChild(c);this.cards.push(c);
        }
        if(c!==this.editing&&c.textContent!==n.text)c.textContent=n.text;   // never under the caret of the card being typed in
        c.dataset.k=n.k;c.classList.toggle('l',n.side==='l');c.style.width=m.w+'px';
        // its signer's color (a card being typed in follows the initials as they're typed: write() redraws)
        const col=commentColor(n.text);if(col)c.dataset.color=col;else delete c.dataset.color;
        c.style.left=(n.side==='l'?m.left.edge-PAD-m.w:m.right.edge+PAD)+'px';
      });
      // heights are known only after the text is laid out, so the tops and lines are set in a measure right after this one
      this.view.requestMeasure({key:this.layer,read:()=>this.cards.map(c=>c.offsetHeight),write:hs=>{if(!this.dead)this.place(m,hs)}});
    }
    // Cards in the margins <-> flags in the text. Changed from outside the update cycle, since a plugin may not dispatch during one.
    setMode(mode){
      const f=this.view.state.field(field,false);if(!f||f.mode===mode)return;
      setTimeout(()=>{const g=this.view.state.field(field,false);if(!this.dead&&g&&g.mode!==mode)this.view.dispatch({effects:setMode.of(mode)})},0);
    }
    place(m,hs){
      const lines=[];
      for(const side of ['l','r']){
        const ns=m.notes.map((n,i)=>({n,i})).filter(x=>x.n.side===side);
        const tops=stack(ns.map(x=>({want:x.n.ay-14,h:hs[x.i]})));
        ns.forEach((x,j)=>{
          const c=this.cards[x.i],t=tops[j];c.style.top=t+'px';
          // from the card's inner edge, to the page edge at the comment's line, then along under the text to the comment's spot
          const cy=t+10,edge=side==='l'?m.left.edge:m.right.edge,cx=side==='l'?edge-PAD:edge+PAD,y=x.n.ay;
          const dc=x.n.color?' data-color="'+x.n.color+'"':'';
          lines.push('<path data-k="'+x.n.k+'"'+dc+' d="M'+cx+' '+cy+' L'+edge+' '+y+' L'+x.n.ax+' '+y+'"/><circle data-k="'+x.n.k+'"'+dc+' cx="'+x.n.ax+'" cy="'+y+'" r="2.5"/>');
        });
      }
      this.svg.setAttribute('width',this.host.scrollWidth);this.svg.setAttribute('height',m.height);
      this.svg.innerHTML=lines.join('');
      if(this.editing)this.hover(this.editing);
      // a comment just added with "Add comment": put the caret in its card, with its placeholder text selected
      if(this.pending!=null){
        const i=m.notes.findIndex(n=>n.from===this.pending);this.pending=null;
        const c=this.cards[i];
        if(c){c.focus();selectAfterSig(c)}
      }
    }
    destroy(){this.dead=true;window.removeEventListener('resize',this.onResize);this.view.dom.removeEventListener('mousedown',this.onFlag);this.pop.remove();if(this.ro)this.ro.disconnect();this.mo.disconnect();this.host.classList.remove('has-notes');this.layer.remove()}
  });
  return [field,plugin];
}

// "Add comment": a comment at pos, its card focused when cards are showing, otherwise its placeholder text selected in place.
// Signed with the profile's initials when it has some: [[PM: Comment]], <!-- PM: Comment -->, "Comment" selected.
export function addComment(view,pos,md){
  const word='Comment',sig=sigText(signer),open=OPEN(md),text=md?'<!-- '+sig+word+' -->':'[['+sig+word+']]';
  const line=view.state.doc.lineAt(pos),before=pos>line.from&&!/\s$/.test(view.state.sliceDoc(pos-1,pos))?' ':'';
  const at=pos+before.length,inner=at+open.length+(md?1:0)+sig.length;
  view.dispatch({changes:{from:pos,insert:before+text},selection:{anchor:inner,head:inner+word.length},effects:focusComment.of(at),scrollIntoView:true,userEvent:'input'});
  view.focus();
}
