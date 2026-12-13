// Converts other screenplay formats to Fountain text.
// parasToFountain is pure; the *ToFountain functions take an already-parsed XML/HTML document.
const SCENE=/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;
const KIND={'scene heading':'scene',action:'action',general:'action',shot:'action',character:'char',parenthetical:'par',dialogue:'dia',transition:'tr'};
const lc=s=>(s||'').trim().toLowerCase();
const kids=n=>Array.from(n.children);

// paras: [{type:'scene'|'action'|'char'|'par'|'dia'|'tr'|'center', text, dual:0|1|2}]
// Every format is first reduced to a list of typed paragraphs, then written as Fountain here. That keeps all the Fountain quirks in one place.
export function parasToFountain(paras,meta={}){
  // Fountain needs a blank line between elements, but never two in a row.
  const out=[],gap=()=>{if(out.length&&out[out.length-1]!=='')out.push('')};
  Object.keys(meta).forEach(k=>{if(meta[k])out.push(k+': '+meta[k])});
  if(out.length)out.push('');
  paras.forEach(p=>{
    let t=(p.text||'').replace(/\r/g,'').trim();
    if(p.type==='pb'){gap();out.push('===');return}
    if(!t)return;
    if(p.type==='scene'){gap();out.push(SCENE.test(t)?t:'.'+t)}
    else if(p.type==='char'){gap();out.push((t!==t.toUpperCase()||/^[^A-Za-z0-9]/.test(t)?'@':'')+t+(p.dual===2?'^':''))}
    else if(p.type==='par')out.push(/^\(.*\)$/.test(t)?t:'('+t.replace(/^\(|\)$/g,'')+')');
    else if(p.type==='dia')out.push(t.split('\n').map(l=>l.trim()?l:'  ').join('\n'));
    else if(p.type==='tr'){gap();t=t.toUpperCase();out.push(/TO:$/.test(t)?t:'> '+t)}
    else if(p.type==='center'){gap();out.push('> '+t+' <')}
    else{gap();out.push(/^[.@!>~=#]/.test(t)||SCENE.test(t)||(t===t.toUpperCase()&&/[A-Z]/.test(t))?'!'+t:t)}
  });
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim()+'\n';
}

// Final Draft stores bold/italic/underline as run styles; Fountain uses * ** _. Surrounding spaces stay outside the markers because Fountain emphasis can't start or end with a space.
function emph(s,st){
  st=lc(st);if(!s.trim())return s;
  const w=(st.includes('bold')?'**':'')+(st.includes('italic')?'*':''),u=st.includes('underline')?'_':'',m=s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return m[1]+u+w+m[2]+w+u+m[3];
}

// Final Draft (.fdx)
// Final Draft (.fdx) is XML. DualDialogue blocks hold two characters; the second is written with the ^ marker.
export function fdxToFountain(doc){
  const root=doc.documentElement,paras=[],meta={};
  const text=(p,styled)=>Array.from(p.getElementsByTagName('Text')).map(x=>styled?emph(x.textContent,x.getAttribute('Style')):x.textContent).join('');
  const add=(p,dual)=>{
    const t=KIND[lc(p.getAttribute('Type'))];if(!t)return;
    const center=t==='action'&&lc(p.getAttribute('Alignment'))==='center';
    // a forced page break before it, and the scene number Final Draft keeps as an attribute (#12A# in Fountain)
    if(lc(p.getAttribute('StartsNewPage'))==='yes'&&paras.length)paras.push({type:'pb'});
    const num=t==='scene'&&p.getAttribute('Number');
    paras.push({type:center?'center':t,dual,text:text(p,t==='action'||t==='dia'||t==='par')+(num?' #'+num.trim()+'#':'')});
  };
  const content=kids(root).find(n=>n.tagName==='Content');
  const dual=n=>{let c=0;kids(n).forEach(p=>{if(p.tagName!=='Paragraph')return;if(lc(p.getAttribute('Type'))==='character')c++;add(p,Math.min(Math.max(c,1),2))})};
  if(content)kids(content).forEach(n=>{
    // Final Draft wraps a DualDialogue in a paragraph of its own (no Type); some other apps put it straight in Content
    const dd=n.tagName==='Paragraph'&&kids(n).find(k=>k.tagName==='DualDialogue');
    if(dd)dual(dd);
    else if(n.tagName==='Paragraph')add(n,0);
    else if(n.tagName==='DualDialogue')dual(n);
  });
  const tp=root.getElementsByTagName('TitlePage')[0];
  if(tp){
    const l=Array.from(tp.getElementsByTagName('Paragraph')).map(p=>text(p,false).trim()).filter(Boolean),i=l.findIndex(x=>/^(written\s+)?by$/i.test(x));
    meta.Title=l[0]||'';meta.Credit=i>0?l[i]:'';meta.Author=i>0?(l[i+1]||''):(l[1]||'');
  }
  return parasToFountain(paras,meta);
}

// Open Screenplay Format (Fade In's document.xml, .osf)
// Open Screenplay Format (Fade In's document.xml) names each paragraph's style; unknown styles fall back to action.
export function osfToFountain(doc){
  return parasToFountain(Array.from(doc.getElementsByTagName('para')).map(p=>{
    const st=p.getElementsByTagName('style')[0];
    const tx=Array.from(p.getElementsByTagName('text')).map(x=>x.textContent).join('')||p.textContent;
    return {type:KIND[lc(st&&(st.getAttribute('basestyle')||st.getAttribute('name')))]||'action',dual:0,text:tx};
  }));
}

// Celtx script HTML
const CLS={sceneheading:'scene',action:'action',character:'char',dialog:'dia',dialogue:'dia',parenthetical:'par',transition:'tr',shot:'action',general:'action'};
// Celtx stores each element as <p class='...'>, so the class tells us the element type.
export function celtxHtmlToFountain(doc){
  const paras=[];
  doc.querySelectorAll('p').forEach(p=>{const t=CLS[(p.className||'').toLowerCase().trim().split(/\s+/)[0]];if(t)paras.push({type:t,dual:0,text:p.textContent})});
  return parasToFountain(paras);
}
