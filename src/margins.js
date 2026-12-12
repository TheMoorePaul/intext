// Comments in the margins. Fountain notes ([[like this]], but not [[image: …]] pictures) and Markdown/HTML comments
// (<!-- like this -->) are shown as cards in the darker space beside the page, level with their line, and are edited there.
// In the text itself they are hidden while the cards are showing (the file still holds them exactly as Fountain/Markdown
// writes them), and a thin line runs from each card to the spot in the text where its comment sits.
//
// Placement: a comment whose spot is in the left half of the page goes to the left margin, otherwise to the right, so the line
// to it stays short. The line runs just under the text, like an underline, ending in a dot at the comment's spot. Cards on one
// side are stacked in text order and pushed down just enough not to overlap. If the window leaves too little room beside the
// page (phones, narrow windows), or in Focus mode, there are no cards and the comments show in the text as ordinary notes.
import {ViewPlugin,Decoration,WidgetType,EditorView} from '@codemirror/view';
import {StateField,StateEffect} from '@codemirror/state';
import {findComments,stack,commentEdit,OPEN} from './comments.js';

const MIN_W=120,MAX_W=230,PAD=14;   // card width limits, space from the window and page edges

// Whether the cards are showing (and so the comments hidden in the text). Set by the plugin below after each layout.
const showCards=StateEffect.define();
// Ask the plugin to put the caret in the card of the comment that starts at this position (used by "Add comment").
export const focusComment=StateEffect.define();

// A zero-width stand-in where a hidden comment sits: it keeps the spot addressable, and the card's line ends there.
class Spot extends WidgetType{
  eq(){return true}
  toDOM(){const s=document.createElement('span');s.className='cspot';return s}
  ignoreEvent(){return false}
}
const spot=Decoration.replace({widget:new Spot()});

// The comments of the document, whether the cards are showing, and the decorations that hide the comments while they are.
// A state field (not a view plugin) because a hidden comment may span line breaks, which only a field may replace.
const commentsField=md=>StateField.define({
  create:st=>build(findComments(st.doc.toString(),md),false),
  update(v,tr){
    let show=v.show;
    for(const e of tr.effects)if(e.is(showCards))show=e.value;
    if(tr.docChanged)return build(findComments(tr.state.doc.toString(),md),show);
    return show===v.show?v:build(v.list,show);
  },
  provide:f=>[EditorView.decorations.from(f,v=>v.deco),
    // the caret steps over a hidden comment in one move instead of wandering through invisible text
    EditorView.atomicRanges.of(view=>view.state.field(f).deco)]
});
function build(list,show){return {list,show,deco:show?Decoration.set(list.map(n=>spot.range(n.from,n.to))):Decoration.none}}

export function marginNotes(md){
  const field=commentsField(md);
  const plugin=ViewPlugin.fromClass(class{
    constructor(view){
      this.view=view;this.cards=[];this.pending=null;this.editing=null;
      this.host=view.dom.closest('#sc')||view.dom.parentElement;            // the element that scrolls the page
      this.layer=document.createElement('div');this.layer.className='mnotes';
      this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.setAttribute('class','mlines');this.svg.setAttribute('aria-hidden','true');
      this.layer.appendChild(this.svg);this.host.appendChild(this.layer);
      // editing in a card writes straight back into the comment, so autosave and Undo treat it like any other typing
      this.layer.addEventListener('input',e=>{const c=e.target.closest('.mnote');if(c)this.write(c,false)});
      this.layer.addEventListener('focusin',e=>{const c=e.target.closest('.mnote');if(c){this.editing=c;this.hover(c)}});
      this.layer.addEventListener('focusout',e=>{const c=e.target.closest('.mnote');if(c){this.write(c,true);this.editing=null;this.hover(null);this.schedule()}});
      this.layer.addEventListener('keydown',e=>{
        const c=e.target.closest('.mnote');if(!c)return;
        // Enter or Escape: done, back to the page right where the comment sits. Shift+Enter makes a line break in the comment.
        if((e.key==='Enter'&&!e.shiftKey)||e.key==='Escape'){e.preventDefault();const n=this.note(c);c.blur();if(n)view.dispatch({selection:{anchor:n.from}});view.focus()}
      });
      this.layer.addEventListener('mouseover',e=>{if(!this.editing)this.hover(e.target.closest('.mnote'))});
      this.layer.addEventListener('mouseout',e=>{if(!this.editing&&!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('.mnote')))this.hover(null)});
      this.onResize=()=>this.schedule();window.addEventListener('resize',this.onResize);
      if(window.ResizeObserver){this.ro=new ResizeObserver(this.onResize);this.ro.observe(this.host)}
      // Focus mode is a class on <body>; the cards go away (and the comments come back into the text) when it turns on
      this.mo=new MutationObserver(this.onResize);this.mo.observe(document.body,{attributes:true,attributeFilter:['class']});
      this.mark();this.schedule();
    }
    get list(){return this.view.state.field(field).list}
    // tells the stylesheet there are comments, so the page makes room for their cards
    mark(){this.host.classList.toggle('has-notes',this.list.length>0)}
    note(c){return this.list[+c.dataset.k]}
    update(u){
      for(const tr of u.transactions)for(const e of tr.effects)if(e.is(focusComment))this.pending=e.value;
      if(u.docChanged)this.mark();
      if(u.docChanged||u.geometryChanged||u.viewportChanged||this.pending!=null)this.schedule();
    }
    write(c,final){
      const n=this.note(c);if(!n)return;
      const t=c.innerText.replace(/\n+$/,'');
      if(!t.trim()){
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
    schedule(){this.view.requestMeasure({key:this,read:()=>this.measure(),write:m=>this.draw(m)})}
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
      const notes=this.list.map((n,k)=>{const a=at(n.from);return {k,side:a.x<mid?'l':'r',text:n.text,from:n.from,ax:toX(a.x),ay:toY(a.y)}});
      return {w,left,right,notes,height:host.scrollHeight};
    }
    // Write phase: one card per comment (reused between redraws), then a second pass places them once their heights are known.
    draw(m){
      this.setShow(!m.off);
      if(m.off){this.layer.hidden=true;return}
      this.layer.hidden=false;this.layer.style.height=m.height+'px';
      while(this.cards.length>m.notes.length){const c=this.cards.pop();if(c===this.editing)this.editing=null;c.remove()}
      m.notes.forEach((n,i)=>{
        let c=this.cards[i];
        if(!c){
          c=document.createElement('div');c.className='mnote';c.spellcheck=true;
          // plain text only, so pasting from a web page or a document doesn't bring its formatting along
          try{c.contentEditable='plaintext-only'}catch(e){}if(c.contentEditable!=='plaintext-only')c.contentEditable='true';
          c.setAttribute('role','textbox');c.setAttribute('aria-label','Comment');this.layer.appendChild(c);this.cards.push(c);
        }
        if(c!==this.editing&&c.textContent!==n.text)c.textContent=n.text;   // never under the caret of the card being typed in
        c.dataset.k=n.k;c.classList.toggle('l',n.side==='l');c.style.width=m.w+'px';
        c.style.left=(n.side==='l'?m.left.edge-PAD-m.w:m.right.edge+PAD)+'px';
      });
      // heights are known only after the text is laid out, so the tops and lines are set in a measure right after this one
      this.view.requestMeasure({key:this.layer,read:()=>this.cards.map(c=>c.offsetHeight),write:hs=>this.place(m,hs)});
    }
    // Cards showing <-> comments hidden in the text. Changed from outside the update cycle, since a plugin may not dispatch during one.
    setShow(on){
      if(this.view.state.field(field).show===on)return;
      setTimeout(()=>{if(this.view.state.field(field).show!==on)this.view.dispatch({effects:showCards.of(on)})},0);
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
          lines.push('<path data-k="'+x.n.k+'" d="M'+cx+' '+cy+' L'+edge+' '+y+' L'+x.n.ax+' '+y+'"/><circle data-k="'+x.n.k+'" cx="'+x.n.ax+'" cy="'+y+'" r="2.5"/>');
        });
      }
      this.svg.setAttribute('width',this.host.scrollWidth);this.svg.setAttribute('height',m.height);
      this.svg.innerHTML=lines.join('');
      if(this.editing)this.hover(this.editing);
      // a comment just added with "Add comment": put the caret in its card, with its placeholder text selected
      if(this.pending!=null){
        const i=m.notes.findIndex(n=>n.from===this.pending);this.pending=null;
        const c=this.cards[i];
        if(c){c.focus();const r=document.createRange();r.selectNodeContents(c);const s=getSelection();s.removeAllRanges();s.addRange(r)}
      }
    }
    destroy(){window.removeEventListener('resize',this.onResize);if(this.ro)this.ro.disconnect();this.mo.disconnect();this.host.classList.remove('has-notes');this.layer.remove()}
  });
  return [field,plugin];
}

// "Add comment": a comment at pos, its card focused when cards are showing, otherwise its placeholder text selected in place.
export function addComment(view,pos,md){
  const word='Comment',open=OPEN(md),text=md?'<!-- '+word+' -->':'[['+word+']]';
  const line=view.state.doc.lineAt(pos),before=pos>line.from&&!/\s$/.test(view.state.sliceDoc(pos-1,pos))?' ':'';
  const at=pos+before.length,inner=at+open.length+(md?1:0);
  view.dispatch({changes:{from:pos,insert:before+text},selection:{anchor:inner,head:inner+word.length},effects:focusComment.of(at),scrollIntoView:true,userEvent:'input'});
  view.focus();
}
