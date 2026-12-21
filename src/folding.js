// Collapsing and expanding scenes in the editor. A scene folds from the end of its heading to its last line of text before the next
// scene heading or # section, so a collapsed scene shows just its heading and a "⋯" you can click to open it again. A small ▾/▸
// beside each heading (in the left margin, hidden in Focus mode) does the same. Folding only hides lines on screen: the file, the
// PDF and the Infodrawer's counts are unchanged.
import {ViewPlugin,Decoration,WidgetType,EditorView} from '@codemirror/view';
import {foldService,codeFolding,foldEffect,unfoldEffect,foldedRanges,foldAll,unfoldAll} from '@codemirror/language';
import {sceneSpan} from './scenes.js';

// Is the scene starting at r.from folded right now?
const folded=(state,r)=>{let on=false;foldedRanges(state).between(r.from,r.from+1,(a,b)=>{if(a===r.from)on=true});return on};

class Toggle extends WidgetType{
  constructor(open,at){super();this.open=open;this.at=at}
  eq(o){return o.open===this.open&&o.at===this.at}
  toDOM(){
    const b=document.createElement('span');b.className='sfold'+(this.open?'':' shut');b.dataset.at=this.at;
    b.title=this.open?'Collapse this scene':'Expand this scene';b.setAttribute('aria-hidden','true');b.textContent=this.open?'▾':'▸';
    return b;
  }
  ignoreEvent(){return false}     // the editor passes the click to the handler below, which takes it
}

export function sceneFolding(getItems,onFold){
  const range=(state,lineFrom)=>{const n=state.doc.lineAt(lineFrom).number-1;return sceneSpan(getItems(state),state.doc,n)};
  const toggles=ViewPlugin.fromClass(class{
    constructor(v){this.deco=this.build(v)}
    update(u){if(u.docChanged||u.viewportChanged||u.transactions.some(t=>t.effects.some(e=>e.is(foldEffect)||e.is(unfoldEffect))))this.deco=this.build(u.view)}
    build(v){
      const items=getItems(v.state),out=[];
      for(const {from,to} of v.visibleRanges){
        for(let pos=from;pos<=to;){
          const l=v.state.doc.lineAt(pos);pos=l.to+1;
          const i=l.number-1,r=items[i]&&items[i].type==='scene'?sceneSpan(items,v.state.doc,i):null;
          if(r)out.push(Decoration.widget({widget:new Toggle(!folded(v.state,r),l.from),side:-1}).range(l.from));
        }
      }
      return Decoration.set(out,true);
    }
  },{decorations:p=>p.deco,eventHandlers:{
    mousedown(e,v){
      const t=e.target.closest&&e.target.closest('.sfold');if(!t)return false;
      e.preventDefault();toggleAt(v,+t.dataset.at);return true;
    }
  }});
  // remember how to find a scene's range for the commands below
  sceneFolding.range=range;
  return [
    foldService.of((state,from)=>range(state,from)),
    codeFolding({placeholderDOM(view,onclick){
      const s=document.createElement('span');s.className='sfoldph';s.textContent='⋯';s.title='Collapsed scene: click to expand';s.onclick=onclick;return s;
    }}),
    toggles,
    // tell the app when scenes are collapsed or expanded, so it can remember them (see collapsedScenes)
    EditorView.updateListener.of(u=>{if(onFold&&u.transactions.some(t=>t.effects.some(e=>e.is(foldEffect)||e.is(unfoldEffect))))onFold()})
  ];
}

// Fold or unfold the scene whose heading starts at `at`
function toggleAt(v,at){
  const r=sceneFolding.range&&sceneFolding.range(v.state,at);if(!r)return false;
  v.dispatch({effects:folded(v.state,r)?unfoldEffect.of(r):foldEffect.of(r)});return true;
}
// The scene the caret is in (its heading line), folded or unfolded
export function toggleScene(v,getItems){
  const items=getItems(v.state);let i=v.state.doc.lineAt(v.state.selection.main.head).number-1;
  while(i>=0&&items[i]&&items[i].type!=='scene'){if(items[i].type==='sec')return false;i--}
  return i>=0&&toggleAt(v,v.state.doc.line(i+1).from);
}
export const collapseAll=v=>foldAll(v),expandAll=v=>unfoldAll(v);

// Which scenes are collapsed, by heading text: ["INT. DINER - NIGHT", "INT. DINER - NIGHT#2", ...] (#2 = the second scene with
// that same heading). Headings, not positions, so the list still fits after the screenplay is edited, here or elsewhere.
export function collapsedScenes(state,getItems){
  const items=getItems(state),seen={},key={},out=[];
  items.forEach((it,i)=>{if(it.type!=='scene')return;const t=it.text.trim();seen[t]=(seen[t]||0)+1;key[i]=seen[t]>1?t+'#'+seen[t]:t});
  foldedRanges(state).between(0,state.doc.length,(from)=>{const i=state.doc.lineAt(from).number-1;if(key[i])out.push(key[i])});
  return out;
}
// Collapse those scenes again (when the screenplay is opened). Headings that no longer exist are skipped.
export function collapseScenes(v,getItems,list){
  if(!list||!list.length)return;
  const want=new Set(list),items=getItems(v.state),seen={},effects=[];
  items.forEach((it,i)=>{
    if(it.type!=='scene')return;const t=it.text.trim();seen[t]=(seen[t]||0)+1;
    if(!want.has(seen[t]>1?t+'#'+seen[t]:t))return;
    const r=sceneSpan(items,v.state.doc,i);if(r)effects.push(foldEffect.of(r));
  });
  if(effects.length)v.dispatch({effects});
}
export {foldedRanges};
