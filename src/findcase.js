// Find and replace, two additions to CodeMirror's search panel:
//  - "keep capitalization": Replace and Replace all write the new text the way each match was written (ROY -> DREW, Roy -> Drew,
//    roy -> drew; see matchcase.js). A checkbox in the panel turns it on and off.
//  - finding a character (Characters tab > right-click > Find and replace): the panel opens with the name, whole words only, any
//    capitalization, keep capitalization on. After Replace all, onRenamed(old, new) lets the app move merged names along.
import {ViewPlugin,EditorView} from '@codemirror/view';
import {StateField,StateEffect,EditorState,Transaction} from '@codemirror/state';
import {openSearchPanel,setSearchQuery,SearchQuery,searchPanelOpen,getSearchQuery,findNext} from '@codemirror/search';
import {matchCase} from './matchcase.js';

const setFind=StateEffect.define();            // {keepCase, name}
const findField=StateField.define({
  create:()=>({keepCase:false,name:null}),
  update(v,tr){
    for(const e of tr.effects)if(e.is(setFind))v=Object.assign({},v,e.value);
    if(v.name&&!searchPanelOpen(tr.state))v=Object.assign({},v,{name:null});   // the character search ends with the panel
    return v;
  }
});

// Rewrite what Replace / Replace all insert, match by match, while keep capitalization is on
const keepCaseFilter=EditorState.transactionFilter.of(tr=>{
  if(!tr.docChanged||!tr.startState.field(findField).keepCase)return tr;
  if(!tr.isUserEvent('input.replace'))return tr;            // also matches input.replace.all
  const changes=[];let differs=false;
  tr.changes.iterChanges((fromA,toA,fromB,toB,ins)=>{
    const was=tr.startState.sliceDoc(fromA,toA),typed=ins.toString(),put=was?matchCase(was,typed):typed;
    if(put!==typed)differs=true;
    changes.push({from:fromA,to:toA,insert:put});
  });
  if(!differs)return tr;
  // matchCase only changes letters' case, so every insert keeps its length and the selection stays valid
  return {changes,selection:tr.selection,effects:tr.effects,scrollIntoView:tr.scrollIntoView,
    annotations:Transaction.userEvent.of(tr.annotation(Transaction.userEvent))};
});

// The checkbox, added to CodeMirror's panel whenever it is open
const checkbox=ViewPlugin.fromClass(class{
  constructor(view){this.view=view;this.sync()}
  update(){this.sync()}
  sync(){
    const panel=this.view.dom.querySelector('.cm-search');if(!panel)return;
    let box=panel.querySelector('input[name=keepcase]');
    if(!box){
      const label=document.createElement('label');box=document.createElement('input');
      box.type='checkbox';box.name='keepcase';box.className='cm-checkbox';
      box.onchange=()=>this.view.dispatch({effects:setFind.of({keepCase:box.checked})});
      label.append(box,'Keep capitalization');label.title='Replace writes the new text the way each match was written: ROY, Roy, roy';   // (no leading space: the label's own gap spaces it, like CodeMirror's own options)
      const close=panel.querySelector('button[name=close]');
      // after the "by word" option, before the line break that starts the replace row
      const br=panel.querySelector('br');panel.insertBefore(label,br||close);
    }
    box.checked=this.view.state.field(findField).keepCase;
  }
});

// What InText adds to the editor's search panel: Keep case, and telling main.js about a character renamed by Replace all
// (so merges and roles follow the new name)
export const findExtras=onRenamed=>[findField,keepCaseFilter,checkbox,
  EditorView.updateListener.of(u=>{
    const f=u.startState.field(findField);
    if(!f.name||!onRenamed)return;
    for(const tr of u.transactions)if(tr.isUserEvent('input.replace.all')){onRenamed(f.name,getSearchQuery(u.state).replace);break}
  })];

// Open Find and replace for some text (a #tag from the Outline tab or a Ctrl/Cmd+click), any capitalization
export function findText(view,text,{wholeWord=false}={}){
  openSearchPanel(view);
  view.dispatch({effects:[setSearchQuery.of(new SearchQuery({search:text,caseSensitive:false,wholeWord})),setFind.of({keepCase:false,name:null})]});
  findNext(view);
}

// Open Find and replace for a character's name, with the replace box ready to type in
export function findCharacter(view,name){
  openSearchPanel(view);
  view.dispatch({effects:[setSearchQuery.of(new SearchQuery({search:name,replace:name,caseSensitive:false,wholeWord:true})),setFind.of({keepCase:true,name})]});
  requestAnimationFrame(()=>{const r=view.dom.querySelector('.cm-search input[name=replace]');if(r){r.value=name;r.focus();r.select()}});
}
