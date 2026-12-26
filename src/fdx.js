// Final Draft (.fdx) export: a screenplay's Fountain text written as Final Draft XML, so it opens in Final Draft and in the
// other apps that read FDX (Fade In, Highland, WriterDuet, Arc Studio ...). The reverse of fdxToFountain in convert.js.
//
// What carries over: every screenplay element (scene headings with their scene numbers, action, centered text, characters,
// parentheticals, dialogue, lyrics, transitions), dual dialogue, forced page breaks, bold / italic / underline, and the title
// page. What doesn't, because Final Draft has nowhere to put it: sections (#), synopses (=), [[comments]], /* boneyard */ text,
// pictures, and InText's custom fonts and text sizes (Final Draft uses its own Courier layout).
import {parse} from './parser.js';
import {splitMeta,liftSubtitle} from './meta.js';
import {episodeLines} from './episode.js';
import {canonMeta} from './titlepage.js';

const TYPE={scene:'Scene Heading',action:'Action',center:'Action',char:'Character',par:'Parenthetical',dia:'Dialogue',lyric:'Dialogue',tr:'Transition'};
import {esc} from './html.js';

// Fountain emphasis to Final Draft text runs: [{text, style}] where style is e.g. "Bold+Italic". A marker only counts when it has a
// partner later in the line (like Fountain), so a lone * or _ stays a plain character. \* and \_ are literal.
export function runs(s){
  const out=[],on={b:0,i:0,u:0};let buf='';
  const style=()=>[on.b&&'Bold',on.i&&'Italic',on.u&&'Underline'].filter(Boolean).join('+');
  const flush=()=>{if(buf){const st=style(),l=out[out.length-1];if(l&&l.style===st)l.text+=buf;else out.push({text:buf,style:st});buf=''}};
  for(let i=0;i<s.length;){
    if(s[i]==='\\'&&/[*_\\]/.test(s[i+1]||'')){buf+=s[i+1];i+=2;continue}
    const m=s.slice(i).match(/^(\*{1,3}|_)/);
    if(m){
      const mk=m[1],keys=mk==='_'?['u']:mk.length===3?['b','i']:mk.length===2?['b']:['i'];
      const open=keys.every(k=>on[k]);
      // opening needs a closing partner further on; closing is always allowed
      if(open||s.indexOf(mk,i+mk.length)>-1){flush();keys.forEach(k=>{on[k]=open?0:1});i+=mk.length;continue}
    }
    buf+=s[i];i++;
  }
  flush();
  return out;
}

// Inline [[comments]] and /* boneyard */ stretches inside a line are dropped; Final Draft would show them as script text.
const clean=s=>s.replace(/\[\[[\s\S]*?\]\]/g,'').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s{2,}/g,' ').trim();

function para(type,text,attrs){
  const a=Object.entries(Object.assign({Type:type},attrs||{})).filter(([,v])=>v!=null).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('');
  const r=runs(text);
  return '    <Paragraph'+a+'>'+(r.length?r.map(x=>'<Text'+(x.style?' Style="'+x.style+'"':'')+'>'+esc(x.text)+'</Text>').join(''):'<Text></Text>')+'</Paragraph>';
}

// The title page, laid out as Final Draft does it: title, credit and author centered about a third of the way down, contact
// details and the like at the bottom left. Final Draft positions everything with empty paragraphs.
// One title page's paragraphs (a mid-script title page's first paragraph starts a new page)
function titleParas(meta){
  const cm=canonMeta(meta),get=k=>String(cm[k]||'').trim();      // (other names for a field count as it: Writer, E-mail …)
  const lines=v=>v?v.split('\n').map(l=>l.trim()).filter(Boolean):[];
  const author=get('author')||get('authors');
  const mid=[...lines(get('title')).map(t=>t.toUpperCase()),...lines(get('subtitle')),...episodeLines(meta)];   // (a Series episode: "Pilot", Episode 102)
  if(!mid.length&&!author)return [];
  const P=[],blank=()=>P.push('    <Paragraph Alignment="Center"><Text></Text></Paragraph>'),c=t=>P.push('    <Paragraph Alignment="Center">'+runs(t).map(x=>'<Text'+(x.style?' Style="'+x.style+'"':'')+'>'+esc(x.text)+'</Text>').join('')+'</Paragraph>');
  for(let i=0;i<17;i++)blank();
  mid.forEach(c);
  if(get('credit')||author){blank();blank();if(get('credit'))c(get('credit'));blank();lines(author).forEach(c)}
  if(get('source')){blank();blank();lines(get('source')).forEach(c)}
  const foot=[...lines(get('contact')),...lines(get('copyright')),...lines(get('draft date')),...lines(get('notes'))];
  if(foot.length){
    for(let i=P.length;i<50-foot.length;i++)blank();
    foot.forEach(t=>P.push('    <Paragraph Alignment="Left">'+runs(t).map(x=>'<Text'+(x.style?' Style="'+x.style+'"':'')+'>'+esc(x.text)+'</Text>').join('')+'</Paragraph>'));
  }
  return P;
}
// Final Draft has one title page section. The file's own title page comes first; title pages found further down the script
// (titlepage.js) are moved here, each starting a page of its own, since Final Draft keeps title pages out of the script.
function titlePage(metas){
  const pages=metas.map(titleParas).filter(p=>p.length);
  if(!pages.length)return '';
  const P=pages.map((p,k)=>k?[p[0].replace('<Paragraph ','<Paragraph StartsNewPage="Yes" '),...p.slice(1)]:p).flat();
  return '  <TitlePage>\n   <Content>\n'+P.join('\n')+'\n   </Content>\n  </TitlePage>\n';
}

// text: the whole .fountain file (title page and script). Returns the .fdx file as a string.
// Characters XML doesn't allow at all, even escaped: control characters other than tab and line breaks, and half of a broken
// emoji (a lone surrogate). They only come from damaged or pasted text, but one would make Final Draft reject the whole file.
const NOT_XML=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
export function fountainToFdx(text){
  text=String(text).replace(NOT_XML,'');
  const {meta,body}=splitMeta(text),items=parse(body.split('\n')),out=[],more=items.filter(it=>it.tpMeta).map(it=>it.tpMeta);
  let newPage=false;
  for(let i=0;i<items.length;i++){
    const it=items[i];
    if(it.type==='pb'){newPage=true;continue}
    if(!TYPE[it.type])continue;                                  // blank lines, notes, sections, synopses, boneyard, pictures
    // Dual dialogue: both speakers' blocks go inside one <DualDialogue>, wrapped in a paragraph of its own, as Final Draft writes it
    if(it.g!=null){
      // the group runs on over the blank line between the two speakers, up to the first line that belongs to something else
      const g=it.g,inner=[];let last=i;
      for(let j=i;j<items.length;j++){
        if(items[j].g===g){inner.push(item(items[j]));last=j}
        else if(!/^(blank|note)$/.test(items[j].type))break;
      }
      i=last;
      out.push('    <Paragraph'+(newPage?' StartsNewPage="Yes"':'')+'>\n     <DualDialogue>\n'+inner.map(l=>'  '+l).join('\n')+'\n     </DualDialogue>\n    </Paragraph>');
      newPage=false;continue;
    }
    out.push(item(it,newPage?{StartsNewPage:'Yes'}:null));newPage=false;
  }
  function inSpeech(it){const k=items.indexOf(it);return k>0&&/^(char|par|dia|lyric)$/.test(items[k-1].type)}
  function item(it,extra){
    let t=clean(it.text),attrs=Object.assign({},extra);
    if(it.type==='scene'){const n=t.match(/\s*#([^#\s]+)#\s*$/);if(n){attrs.Number=n[1];t=t.slice(0,n.index).trim()}t=t.toUpperCase()}
    if(it.type==='char')t=t.replace(/\s*\^$/,'').toUpperCase();
    if(it.type==='center')attrs.Alignment='Center';
    if(it.type==='tr')t=t.toUpperCase();
    // Lyrics are dialogue sung inside a speech, an action line on their own; italic either way, as Fountain shows them
    if(it.type==='lyric'){t=t.replace(/^~\s*/,'');if(t&&!/[*]/.test(t))t='*'+t+'*';if(!inSpeech(it))return para('Action',t,attrs)}
    return para(TYPE[it.type],t,attrs);
  }
  return '<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="3">\n'+
    '  <Content>\n'+out.join('\n')+'\n  </Content>\n'+titlePage([liftSubtitle(meta),...more])+'</FinalDraft>\n';
}
