import {initA11y} from './a11y.js';
import {initDialogQueue} from './dialogs.js';
import {readFont} from './pdffont.js';                       // Courier Prime for the PDF (pdfBaseFont)
import {safeName,backupOwner,backupBaseOf,backupsToThin,backupRule,listProblems,pruneList,imageRefs,midTitlePageRepairs,applyMidRepairs} from './audit.js';
import {EditorView} from '@codemirror/view';
import {undo,redo} from '@codemirror/commands';
import {pageCount,parse,marks} from './parser.js';
import {flag} from './tools.js';
import {setSigner,closeOverlays,setShowFlags,createEditor,getItems,resetDoc,setTitleFlags,getPreamble,applyFont,getFontMarks,setFontMarks,applySize,getSizeMarks,setSizeMarks,applyColor,getColorMarks,setColorMarks,refreshSpell,setImageHost,refreshImages,openFind,addComment,reloadKeys,findCharacter,toggleScene,collapseAll,expandAll,getCollapsed,setCollapsed,findTag} from './editor.js';
import {mdTags} from './markdown.js';
import {ACTIONS,getKey,setKey,resetKey,resetAll,isCustom,onKeysChange,fromEvent,matches,defKey,clashes,isMac,display as keyText} from './keys.js';
import {runTime,sectionEighths,secLevel,moveScene} from './scenes.js';
import {diffLines,wordDiff,hunks,stats as diffStats,backupTime} from './diff.js';
import {isNight} from './sun.js';
import {locSetting,saveLocSetting,currentLocation,describe as describeLoc,fromSystem,lookUp,MODES as LOC_MODES} from './location.js';
import {isNative,fileSize,caseOnly,binderTrash,emptyBinderTrash,fileTime,isTauri,isWeb,pickFile,pickFolder,saveAs,writeText,readText,exists,ensureDir,renameFile,readTree as readTreeRaw,removePath,trashMovedLoose,trashName,copyFile,readBytes,writeBytes,appConfigPath,documentPath,pickSavePath,pathKind,listDir,appWindow,readJson,writeJson,join,baseName,isAndroid,ANDROID_STORAGE,setFolderBrowser} from './native.js';
import {repairTop,textAbove,scriptLike,blockMeta,splitAuthors,splitAuthorList,joinAuthorList,authorsNeedMemory,authorsShown,canonKey,canonMeta} from './titlepage.js';
import {esc} from './html.js';
import {outlinesFor,outlineById,outlineText} from './outlines.js';
import {PROFILE_KEYS,EXT as PROF_EXT,initialsOf,cleanInitials,cleanName as cleanProfName,newId,makeProfileFile,readProfileFile,sigText,cleanPenNames,readPenNames,defaultPen,followCopyright} from './profile.js';
import {splitMeta,joinMeta,draftDateLike,plain,liftSubtitle} from './meta.js';
import {EP,EPT,episodeLines,episodeToSubtitle,subtitleToEpisode,retitle,hasEpisode} from './episode.js';
import {ask,showCtx,hideCtx,initUi} from './ui.js';
import {shelfHtml,wireShelf,isScriptPath,rememberKind} from './shelf.js';
import {cueName,cardFact,setCardRole,isCharacterCard,missingQuestions,addQuestions,isCardList,listLinks,setCardColor,removeCardLine,cardList,cardSummary,characterListFile,sceneListFile,CARDS_DIR,CARD_FOLDERS,cardHref,listKind,legacyList,relinkList,resolveRel,leadCharacter,charactersOf,scenesOf,isProperName,titleCase,renameCardLink,characterFile,sceneFile,characterCard,sceneCard,screenplayTitle} from './cards.js';
import {WEB_ROOT,hasDiskFolders,pickDiskFolder,keepStorage,trashList,restoreFromTrash,onServer} from './webfs.js';
import {chooseBinder} from './movepanel.js';
import {COLORS,COLOR_NAMES,withSceneColor,initialsColor} from './colors.js';
import {setCommentColors,recolor,commentInitials} from './margins.js';
import {findComments} from './comments.js';
import {iconSvg,iconPng,readableOnWhite,BRAND} from './icon.js';
import {isCommonWord,ensureEngine,isMisspelled,setSpellOn,suggest,tokens,setDict,getDict,addWord,removeWord,inDict,ignoreWord,addLanguage,dropLanguage,languageState,onSpellChange,suggestMore,randomWords} from './spell.js';
import {asTitle} from './dumbidea.js';
import {optimizeImage,pictureSize,toJpeg,mimeOf,backdropJpeg} from './imgopt.js';
import {MAX_TEXT,MAX_PICTURE,MAX_FONT,MAX_IMPORT,TREE_FILES,TREE_DIRS,tooBig} from './limits.js';
import {fonts,fontBytes,loadFonts,installBytes,removeFont,searchFontsource,installFontsource,installGoogle,pdfFont} from './fonts.js';
// Fonts ship with the app (not loaded from Google), so the native app looks right offline too
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/400-italic.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/courier-prime/700-italic.css';           // bold italic too, or the browser fakes it by slanting the bold


// The PDF writer, the importers (Final Draft, Fade In, zips ...) and Yeet Binders are only needed when you export, open or share,
// so they are loaded on first use instead of at start-up. Vite turns each into its own small file.
var pdfMod=null;
function loadPdf(){return pdfMod?Promise.resolve(pdfMod):import('./pdf.js').then(function(m){return pdfMod=m})}
function importFile(f){return import('./import.js').then(function(m){return m.importFile(f)})}
function buildPack(o){return import('./pack.js').then(function(m){return m.buildPack(o)})}
function toFdx(t){return import('./fdx.js').then(function(m){return m.fountainToFdx(t)})}

var $=function(i){return document.getElementById(i)};
var body=document.body,root=document.documentElement,ed=$('ed');
// localStorage keys: the script itself and the chosen theme.
var KEY='fountain:doc',TKEY='fountain:theme',items=[],confirmNew=false,view;

var SAMPLE=['Title: Night Shift','Credit: Written by','Author: Your Name','',
'INT. DINER - NIGHT','',
'Rain streaks the window. MAYA (30s) wipes the same spot on the counter for the third time.','',
'MAYA','(to herself)','Come on, come on.','',
'The door chimes. A SOAKED STRANGER steps in.','',
'STRANGER','You’re still open?','',
'MAYA','For another hour. Coffee?','',
'CUT TO:','',
'.THE PARKING LOT','',
'!BANG. A car door slams. Nobody is inside.','',
'> THE END <',''].join('\n');

// localStorage can throw (private mode, quota), so every read/write goes through here and quietly degrades.
function store(k,v){try{if(v==null)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
// Escape text before it goes into innerHTML. Quotes too, because names are also used inside attributes.

/* ---------- Scenes drawer ---------- */
// Drawer state. Merged-character aliases are saved apart from the script so the script text is never altered by a merge.
var tab='s',merging=false,sel=[],aliases={};
// Merged characters belong to one script, so the storage key includes the script's path
function AKEY(){return 'fountain:aliases'+(filePath||'')}
function loadAl(){try{aliases=JSON.parse(store(AKEY())||'{}')||{}}catch(e){aliases={}}}
loadAl();
function saveAl(){store(AKEY(),JSON.stringify(aliases))}
// Follow alias links to the surviving name. The step limit guards against an accidental cycle.
function canon(n){var k=0;while(aliases[n]&&k++<20)n=aliases[n];return n}
/* Speaking characters grouped by merged name, with the scene numbers they appear in */
// Scene numbers are counted exactly as in the Scenes tab, so a chip always matches the scene it names.
function analyze(){
  var sn=0,idx=[],g={},order=[];
  items.forEach(function(it,i){
    if(it.type==='scene'){sn++;idx[sn]=i}
    else if(it.type==='char'){
      var raw=cueName(it.text);   // MARY and MARY (V.O.) are one person (cards.js)if(!raw)return;
      var n=canon(raw),o=g[n];
      if(!o){o=g[n]={name:n,sc:[],alts:[],lines:0};order.push(o)}
      o.lines++;if(raw!==n&&o.alts.indexOf(raw)<0)o.alts.push(raw);
      if(sn&&o.sc.indexOf(sn)<0)o.sc.push(sn);
    }
  });
  order.sort(function(a,b){return b.sc.length-a.sc.length||b.lines-a.lines||(a.name<b.name?-1:1)});
  return {list:order,idx:idx};
}
// One renderer for both tabs. It restores scrollTop afterwards, otherwise picking a character would jump the list to the top.
function renderDrawer(){
  var L=$('list'),st=L.scrollTop,h='',n=0;
  if(tab==='s'&&mdMode){
    // Notes have no scenes: the first tab, Outline, lists the Markdown headings instead (# to ######, and underlined === / ---
    // headings), indented and sized by level so the outline reads like the note's structure. Clicking one goes there.
    h=items.map(function(it,i){
      if(it.type!=='h')return '';
      var text=(it.raw||'').replace(/[*_`]+/g,'').trim();       // the heading's words, without emphasis markers
      return '<button class="sb ol h'+it.lvl+'" data-i="'+i+'" style="padding-left:'+(10+(it.lvl-1)*14)+'px"><span>'+esc(text||'(empty heading)')+'</span></button>';
    }).join('')||'<div class="empty">No headings yet. Start a line with # and a space to make one.</div>';
    // #tags used in the note, most used first: click one to find it in the note
    var tags=mdTags(view.state.doc.toString().split('\n'),items);
    if(tags.length)h+='<div class="ol-tags"><h4>Tags</h4>'+tags.map(function(t){return '<button class="tagb" data-tag="'+esc(t.tag)+'">'+esc(t.tag)+(t.n>1?'<i>'+t.n+'</i>':'')+'</button>'}).join('')+'</div>';
  }else if(tab==='s'){
    // Lengths come from the same page layout as the PDF (sceneInfo, worked out after a pause in typing). Until it is ready,
    // or right after an edit moved things, a scene without a known length simply shows none.
    var L8=sceneInfo?sceneInfo.lens:{},S8=sceneInfo?sceneInfo.secs:{},e8=pdfMod&&pdfMod.eighthsText,bars=[],top=0;
    h=items.map(function(it,i){
      if(it.type==='sec'){
        // a # section: its name and roughly how long it runs on screen (a page a minute)
        var lv=secLevelAt(i);
        return '<button class="sb sec" data-i="'+i+'" style="padding-left:'+(10+(lv-1)*12)+'px"><span>'+esc(it.text||'(untitled section)')+'</span>'+(S8[i]?'<em class="len">'+(function(t){return t[0]==='<'?t:'≈ '+t})(runTime(S8[i]/8))+'</em>':'')+'</button>';
      }
      if(it.type!=='scene')return '';
      n++;var e=L8[i];
      if(e){bars.push([i,n,e,it.color]);if(e>top)top=e}
      // (a colored scene: a dot in its color beside the number; colors.js)
      return '<button class="sb" draggable="true" data-sc="1" data-i="'+i+'"'+(it.color?' data-color="'+it.color+'"':'')+'><i>'+n+'</i><span>'+esc(it.text.toUpperCase())+'</span>'+(e&&e8?'<em class="len">'+e8(e)+'</em>':'')+'</button>';
    }).join('');
    if(!n)h='<div class="empty">No scenes yet. Start a line with INT. or EXT.</div>';
    // The pacing strip: one bar per scene, as tall as the scene is long. Long stretches and quick runs show at a glance.
    else if(bars.length>1&&e8)h='<div class="pace" aria-label="Scene lengths">'+bars.map(function(b){
      return '<button data-i="'+b[0]+'"'+(b[3]?' data-color="'+b[3]+'"':'')+' title="Scene '+b[1]+' · '+e8(b[2])+(b[2]>8?' pages':' page')+'" style="height:'+Math.max(8,Math.round(b[2]/top*100))+'%"></button>';
    }).join('')+'</div>'+h;
  }else if(tab==='f'){
    // The binder as a file tree: folders first, folders open and close, the open script is bold. The header row is also a drop target for "move to the top level".
    h=viewSwitch()+(treeView==='all'?allBindersHtml():loose?'<div class="hint"><b>'+(mdMode?'Loose note':'Loose screenplay')+'</b><span class="lh">Not in a Binder. Use Move or Copy to Binder… to file it.</span></div>'+treeHtml(tree,0):'<div class="hint" data-rel="" data-bin="'+esc(binder||'')+'"><b>'+esc(binder?baseName(binder):'')+'</b><button class="mi" data-act="newscript" data-rel="">+ Screenplay</button><button class="mi" data-act="newnote" data-rel="">+ Note</button><button class="mi" data-act="newfolder" data-rel="">+ Folder</button>'+binderMo(binder)+'</div>'+(treeHtml(tree,0)||'<div class="empty">No screenplays or notes yet.</div>')
      // shown only while something is being dragged: a plain target for "move to the top level of the binder"
      +'<div class="rootdrop" data-rel="">Drop here to move to the top level of '+esc(binder?baseName(binder):'the Binder')+'</div>');
  }else{
    var a=analyze();
    if(!a.list.length)h='<div class="empty">No characters yet. A name in caps above a line of dialogue shows up here.</div>';
    else h=merging?'<div class="hint">Tap two or more names. The first one you tap is the name that stays.</div>'
      :(a.list.length>1?'<button class="mstart" data-ms="1">Merge characters</button>':'');
    var lead=leadOf(a.list);
    a.list.forEach(function(c){
      var k=sel.indexOf(c.name),ns=c.sc.length,rl=roles[c.name];
      // Lead (automatic) and the writer's role, beside the name; the role chip opens the list of roles
      var tags=(c.name===lead?'<em class="lead" title="Speaks the most">Lead</em>':'')+(merging?'':'<button class="role'+(rl?' r-'+rl:' none')+'" data-role="'+esc(c.name)+'" aria-label="Role of '+esc(c.name)+': '+(rl?roleLabel(rl):'none')+'">'+(rl?roleLabel(rl):'+ Role')+'</button>');
      // right-click the name (or a merged alternate) to find and replace it in the screenplay
      h+='<div class="ch'+(merging?' pick':'')+(k>-1?' on':'')+'" data-n="'+esc(c.name)+'"><div class="chh"><b class="rn" data-rn="'+esc(c.name)+'" title="Right-click to find and replace '+esc(c.name)+'">'+esc(c.name)+'</b>'+tags+(k>-1?'<i class="ord">'+(k+1)+'</i>':'')+'<span>'+ns+(ns===1?' scene':' scenes')+'</span></div>'
        +(c.alts.length?'<div class="alts">Also: '+c.alts.map(function(a){return '<span class="rn alt" data-rn="'+esc(a)+'" title="Right-click to find and replace '+esc(a)+'">'+esc(a)+'</span>'}).join(', ')+'<button data-split="'+esc(c.name)+'">Split</button></div>':'')
        // (a colored scene's note takes its color: colors.js, style.css .chips)
        +'<div class="chips">'+(c.sc.map(function(s){var it=items[a.idx[s]],col=it&&it.color;return '<button data-i="'+a.idx[s]+'"'+(col?' data-color="'+col+'"':'')+'>'+s+'</button>'}).join('')||'<em>Not in a scene yet</em>')+'</div></div>';
    });
  }
  L.innerHTML=h;L.scrollTop=st;
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'),function(b){b.classList.toggle('on',b.dataset.t===tab)});
  $('mbar').hidden=!(tab==='c'&&merging);
  $('stats').hidden=tab!=='s'||mdMode;$('stTime').textContent=fmtTime(Date.now()-t0);
  $('bbar').hidden=!(tab==='f'&&treeView==='this'&&binder&&!loose);if(!$('bbar').hidden)trashLook();    // Backups and Binder Settings: the open Binder's
  $('mtxt').textContent=sel.length>1?'Keep '+sel[0]+', merge '+(sel.length-1)+' more':'Pick two or more';
  $('mgo').disabled=sel.length<2;
}
window.addEventListener('intext:shelf',function(){if(tab==='f'&&treeView==='all'&&body.classList.contains('open'))renderDrawer()});   // the binder search finished
// The wordmark in the header goes back to the start page (the Shelf), after saving. The browser version has no start page.
// (isNative() here, not the native variable: this runs before that is set further down, when it was still undefined. That left the
// wordmark disabled in every version from 0.32.0 to 0.34.1.)
$('bHome').onclick=function(){if(isNative())flush().then(showSplash).catch(failed)};
if(!isNative()){$('bHome').disabled=true;$('bHome').removeAttribute('title');$('bHome').setAttribute('aria-label','InText')}
$('bScenes').onclick=function(){updateStats(true);merging=false;sel=[];if(tab==='f'&&binder)refreshScripts();else renderDrawer();body.classList.add('open')};
$('sh').onclick=function(){body.classList.remove('open')};
// A double-click on a card folder (Characters, Scenes) in the Binder tab shows or hides its cards under it
var cardClickT=0;
$('list').addEventListener('dblclick',function(e){
  var r=e.target.closest&&e.target.closest('.fr[data-cards]');if(!r||e.target.closest('.mo')||e.target.closest('.tg'))return;   // the arrow toggles on its own click
  e.preventDefault();clearTimeout(cardClickT);toggleCardFolder(r).catch(failed);
});
// Unfolds or folds a card folder in place (like any folder, so it animates); its lists are read again first, so what shows is
// what they list now
async function toggleCardFolder(r){
  var rel=r.dataset.rel,open=!expanded[rel];expanded[rel]=open;saveExpanded();
  if(open){
    cardKinds=await cardListsIn(binder).catch(function(){return cardKinds});
    var n=(tree||[]).find(function(x){return x.rel===rel});
    var ki=r.nextElementSibling&&r.nextElementSibling.querySelector('.ki');if(n&&ki)ki.innerHTML=cardKidsHtml(r.dataset.cards,n,0);
  }
  r.classList.toggle('open',open);
  var kids=r.nextElementSibling;if(kids&&kids.classList.contains('kids'))kids.classList.toggle('open',open);
}
$('list').addEventListener('click',function(e){
  var tg=e.target.closest&&e.target.closest('.tagb');if(tg){findTag(view,tg.dataset.tag);return}
  var b=e.target.closest('button');
  if(treeClick(e))return;                                  // Binder tab rows and buttons
  if(b&&b.dataset.ms){merging=true;sel=[];renderDrawer();return}
  if(b&&b.dataset.role!==undefined){var rr=b.getBoundingClientRect();showCtx(rr.left,rr.bottom,[{header:'Role of '+b.dataset.role}].concat(roleItems(b.dataset.role)));return}
  if(b&&b.dataset.split){
    Object.keys(aliases).forEach(function(k){if(aliases[k]===b.dataset.split)delete aliases[k]});
    saveAl();renderDrawer();return;
  }
  if(merging){
    var ch=e.target.closest('.ch');
    if(ch){var n=ch.dataset.n,k=sel.indexOf(n);if(k<0)sel.push(n);else sel.splice(k,1);renderDrawer()}
    return;
  }
  if(!b||b.dataset.i==null)return;
  var i=+b.dataset.i;body.classList.remove('open');goto(i);
});
document.querySelector('.tabs').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;tab=b.dataset.t;merging=false;sel=[];if(tab==='s')updateStats(true);if(tab==='f'&&binder)refreshScripts();else renderDrawer()});
$('mx').onclick=function(){merging=false;sel=[];renderDrawer()};
$('mgo').onclick=function(){
  if(sel.length<2)return;
  var t=sel[0],rest=sel.slice(1);
  if(!roles[t])rest.some(function(n){if(roles[n]){roles[t]=roles[n];return true}return false});   // the merged character keeps a role
  rest.forEach(function(n){delete roles[n]});saveRoles().catch(function(){});
  rest.forEach(function(n){aliases[n]=t});
  Object.keys(aliases).forEach(function(k){if(rest.indexOf(aliases[k])>-1)aliases[k]=t});
  saveAl();merging=false;sel=[];renderDrawer();toast('Merged into '+t);
};

/* ---------- Menu ---------- */
// A new message replaces the one showing, and gets its own full time on screen (an older message's timer can't cut it short)
var toastT,recentProblems=[];       // the last few error messages, for Report a problem
function toast(t,ms){
  if(/couldn’t|could not|can’t|failed|error|not available/i.test(t)){recentProblems.push(new Date().toTimeString().slice(0,5)+' '+t);if(recentProblems.length>5)recentProblems.shift()}var el=$('toast');el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on')},ms||1600)}
// Closing also resets the two-step 'New script' confirmation so a stale tap can't wipe the script.
function closeMenu(){$('menu').hidden=true;confirmNew=false;document.querySelector('[data-m="new"]').textContent='New screenplay'}
$('bMenu').onclick=function(e){e.stopPropagation();$('menu').hidden=!$('menu').hidden};
document.addEventListener('click',function(e){if(!$('menu').contains(e.target))closeMenu()});
$('menu').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;e.stopPropagation();
  var a=b.dataset.m;
  if(a==='look'){closeMenu();openLook();return}
  if(a==='export'){closeMenu();$('expd').hidden=false;return}
  if(a==='tobinder'){closeMenu();if(fileRel)moveToBinderAsk(fileRel).catch(failed);return}
  if(a==='new'){
    if(native){closeMenu();newScreenplayHere().catch(failed)}                     // the old script is already autosaved, so no confirmation is needed
    else if(!confirmNew){confirmNew=true;b.textContent='Tap again to clear everything'}   // a browser has no binder: clearing is destructive
    else{view.dispatch({changes:{from:0,to:view.state.doc.length,insert:''}});aliases={};saveAl();closeMenu();view.focus()}
    return;
  }
  closeMenu();runAction(a);
});
// What each menu, panel or shortcut item does (the ⋯ menu, the Appearance and Export panels)
function runAction(a){
  if(a==='focus')toggleFocus();
  else if(a==='spell')setSpell(!spellOn());
  else if(a==='tpage')setShowTp(!showTp);
  else if(a==='snums')setSceneNums(!sceneNums);
  else if(a==='flags')setFlagsShown(!flagsShown);
  else if(a==='colors')setColorsOn(!colorsOn);
  else if(a==='cbmode')setCbMode(!cbMode);
  else if(a==='foldall'){if(!mdMode){collapseAll(view);view.focus()}}
  else if(a==='unfoldall'){if(!mdMode){expandAll(view);view.focus()}}
  else if(a==='keys')openLook('keys');                       // Settings › Shortcuts (from Help, or its own shortcut)
  else if(a==='help')openHelp();
  else if(a==='guide')openGuide().catch(failed);
  else if(a==='licenses')openLicenses();
  else if(a==='full')toggleFull().catch(failed);
  else if(a==='open')openDoc().catch(failed);
  else if(a==='find')openFind(view);
  else if(a==='compare')openCompare().catch(failed);                       // also Ctrl/Cmd+F, from the editor's own keymap
  else if(a==='carbon')carbonCopy().catch(failed);
  else if(a==='fdx')exportFdx().catch(failed);
  else if(a==='report')reportProblem().catch(failed);
  else if(a==='trash')restoreTrash().catch(failed);
  else if(a==='signout')signOut().catch(failed);
  else if(a==='pdf')openPdfDialog().catch(failed);
  else if(a==='mailpdf')openPdfDialog('email').catch(failed);
  else if(a==='fonts')openFonts();
  else if(a==='pack')openPackDialog().catch(failed);
  else if(a==='copy')copyText();
}

/* ---------- The Settings and Export panels ---------- */
// Settings: Theme, Page, View, Shortcuts, Spelling, Export and Updates, as tabs of one panel (it was Appearance, with Keyboard
// shortcuts a panel of its own). Its switches and choices take effect at once and the panel stays open, so you see the result;
// Fonts… and the collapse/expand commands close it first. Settings for one Binder are elsewhere: Binder Settings, the gear at the
// bottom of the Binder tab. Export: choosing one closes the panel and starts it.
var LOOK_STAYS={tpage:1,snums:1,full:1,spell:1,flags:1,colors:1,cbmode:1};
var LOOK_TABS=['theme','page','view','keys','saving','spell','export','profile','updates'];
function openLook(tab){
  recording=null;renderKeys();fillSaving();fillSpelling();fillExportDefaults();fillUpdates();renderProfiles();
  showLookTab(tab||'theme');fillLocation();syncSwitches();$('lookd').hidden=false;
}
function closeLook(){recording=null;$('lookd').hidden=true}
function showLookTab(t){
  Array.prototype.forEach.call(document.querySelectorAll('#lookd [data-pt]'),function(b){var on=b.dataset.pt===t;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
    // on a phone the seven tabs scroll sideways: keep the chosen one in view
    if(on){var bar=b.parentNode,l=b.offsetLeft-bar.offsetLeft,vis=[].filter.call(bar.children,function(x){return !x.hidden});
      if(b===vis[vis.length-1])bar.scrollLeft=bar.scrollWidth;else if(b===vis[0])bar.scrollLeft=0;      // (the ends go all the way: see fadeTabs)
      else if(l<bar.scrollLeft)bar.scrollLeft=l-8;else if(l+b.offsetWidth>bar.scrollLeft+bar.clientWidth)bar.scrollLeft=l+b.offsetWidth-bar.clientWidth+8;
      fadeTabs(bar)}});
  Array.prototype.forEach.call(document.querySelectorAll('#lookd section[role=tabpanel]'),function(s){s.hidden=s.id!=='pt-'+t});
  // the keyboard focus follows the chosen tab (if it was on the tabs), so the focus ring never stays on a tab that isn't chosen
  var fb=document.querySelector('#lookd [data-pt="'+t+'"]');if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#lookd .ptabs')&&fb)fb.focus();   // (the tabs' own panels; the dictionaries' inside Spelling have theirs: dictTab)
  if(t==='spell')dictTab(dictTabNow);
  Array.prototype.forEach.call(document.querySelectorAll('#lookd .kinds'),segMark);   // now it's shown, its highlight in place
}
// A switch's state is its On/Off label; screen readers get it as aria-checked
function syncSwitches(){Array.prototype.forEach.call(document.querySelectorAll('[role=switch]'),function(b){var em=b.querySelector('em');if(em)b.setAttribute('aria-checked',String(em.textContent!=='Off'))})}
$('lookd').addEventListener('click',function(e){
  if(e.target===$('lookd')){closeLook();return}                           // a click outside the panel closes it
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.pt){showLookTab(b.dataset.pt);return}
  if(b.dataset.c!==undefined){setTint(b.dataset.c);return}                 // an accent swatch
  if(b.dataset.th){setTheme(b.dataset.th);return}                          // a theme
  var a=b.dataset.m;if(!a)return;
  if(LOOK_STAYS[a]){runAction(a);setTimeout(syncSwitches,50);return}       // full screen reports back a moment later
  closeLook();runAction(a);
});
// ← and → move between the tabs, as in any tab list
// Tabs that run past the panel's edge (Settings and Help on a phone) fade out on the side that's cut off; the chosen tab
// is scrolled into view
function fadeTabs(el){var l=el.scrollLeft>2,r=el.scrollLeft+el.clientWidth<el.scrollWidth-2;el.classList.toggle('mL',l);el.classList.toggle('mR',r)}
[].forEach.call(document.querySelectorAll('.ptabs'),function(el){
  el.addEventListener('scroll',function(){fadeTabs(el)},{passive:true});
  el.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
    // the first and last tabs take the row all the way to its start or end (scrolled only to "nearest", the row's own
    // padding stayed hidden, so the last tab was still under the fade); the others just come into view
    var tabs=[].filter.call(el.querySelectorAll('button'),function(x){return !x.hidden});
    if(b===tabs[0])el.scrollTo({left:0,behavior:'smooth'});else if(b===tabs[tabs.length-1])el.scrollTo({left:el.scrollWidth,behavior:'smooth'});
    else b.scrollIntoView({block:'nearest',inline:'nearest'});
    setTimeout(function(){fadeTabs(el)},350)});
  new ResizeObserver(function(){fadeTabs(el)}).observe(el);
});
document.querySelector('#lookd .ptabs').addEventListener('keydown',function(e){
  var t=LOOK_TABS.filter(function(x){return !document.querySelector('#lookd [data-pt="'+x+'"]').hidden}),i=t.indexOf(e.target.dataset.pt),d={ArrowRight:1,ArrowLeft:-1}[e.key];
  if(i<0||!d)return;e.preventDefault();var n=t[(i+d+t.length)%t.length];showLookTab(n);document.querySelector('#lookd [data-pt="'+n+'"]').focus();
});
$('lookX').onclick=closeLook;
// Escape closes Settings (while a shortcut is being recorded, Escape only cancels that: see the Shortcuts tab)
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!recording&&!$('lookd').hidden&&$('ask').hidden&&$('bgd').hidden){closeLook();view.focus()}});   // (Escape in Find a CC0 Picture closes only that)

/* --- Settings › Saving: how often a backup copy is kept ---
   The writing itself is saved about a second after typing stops (flush); this is the timed, timecoded copy in .binder/backups
   (backup), made only if the text changed since the last one. 30 minutes unless chosen; kept on this device. */
$('imgOptB').addEventListener('click',function(){store(IMG_OPT,imgOptOn()?'off':'on');fillSaving()});
function fillSaving(){$('imgOptS').textContent=imgOptOn()?'On':'Off';syncSwitches();pickSeg($('bkEvery'),'min',backupMinutes())}
$('bkEvery').addEventListener('click',function(e){var x=e.target.closest('[data-min]');if(!x)return;store(BK_EVERY,x.dataset.min);scheduleBackups();fillSaving()});

/* --- Settings › Spelling: checking on or off, and the words in the two dictionaries --- */
// Your dictionary (central) counts in every Binder; this Binder's is in its .binder folder (dictionary.json), so it travels with it
// and whoever shares the Binder shares it too. Words are added here or from a misspelled word's right-click menu.
var SPELL_OFF='fountain:spelloff';
function spellOn(){return store(SPELL_OFF)!=='1'}
function fillSpelling(){
  $('spS').textContent=spellOn()?'On':'Off';
  var row=function(which){return function(w){return '<div class="fi"><span>'+esc(w)+'</span><button data-dw="'+esc(w)+'" data-dict="'+which+'">Remove</button></div>'}};
  var c=getDict('central'),b=binder&&!loose?getDict('binder'):null;
  $('dictCentral').innerHTML=c.length?c.map(row('central')).join(''):'<p class="hint">No words yet.</p>';
  $('dictBinderL').hidden=$('dictBinder').hidden=$('dictBinderRow').hidden=!b;$('dictBinderNone').hidden=!!b;
  if(b){$('dictBinderN').textContent=baseName(binder);$('dictBinder').innerHTML=b.length?b.map(row('binder')).join(''):'<p class="hint">No words yet.</p>'}
  dictTab(dictTabNow);
}
// The three dictionaries are tabs (a .kinds row): Your dictionary, This Binder's, Global dictionary (other languages)
var dictTabNow='mine';
function dictTab(t){
  dictTabNow=t;pickSeg($('dictTabs'),'dt',t);
  ['mine','binder','global'].forEach(function(x){$('dt-'+x).hidden=x!==t;$('dtb-'+x).setAttribute('aria-selected',String(x===t))});
  if(t==='global')fillLanguages().catch(failed);
}
$('dictTabs').addEventListener('click',function(e){var x=e.target.closest('[data-dt]');if(x)dictTab(x.dataset.dt)});

/* --- Settings › Spelling › Global dictionary: spelling in other languages ---
   Dictionaries come from wooorm/dictionaries (github.com/wooorm/dictionaries), an open-source collection of Hunspell
   dictionaries, normalized to UTF-8 and published on npm as dictionary-<code>, the same collection InText's built-in English
   comes from. The list of languages is the collection's folder list (GitHub's API, as Check for updates uses); a language's two
   files (index.aff, index.dic) and its license come from npm through jsDelivr, as fonts from Fontsource do. Each dictionary
   keeps its own license (shown beside it): InText doesn't ship them, it fetches the one you ask for.
   Kept on this device, in the app's configuration folder: dictionaries/<code>.aff and .dic, and dictionaries/languages.json,
   [{code, name, version, license, on}]. Turned-on languages load after English, each in a background worker of its own
   (spellworker.js), so even a huge one never holds up typing; the list says which are still loading. Removing one asks first
   and sends its files to the Trash. */
var LANG_REPO='https://api.github.com/repos/wooorm/dictionaries/contents/dictionaries',LANG_CDN='https://cdn.jsdelivr.net/npm/';
var langList=null,langBusy={},langMine=null;
// How heavy each language is for InText's spellchecker (nspell), measured by loading every dictionary in the collection on a
// modest 2-core computer (December 2026; English, for comparison: 0.1 s and 12 MB). Only the ones worth a word are here:
//   'h'       didn't finish loading within 45 seconds (or ran out of memory): it may stall InText as it starts, or never load
//   [s, MB]   loads, but takes s seconds and MB of memory each time InText starts (1.5 s or 100 MB and up)
//   'slow'    loads quickly, but checking each word is slow, so typing can lag
// A faster computer does better, but the order holds. Languages load in the background (spellworker.js), so none of this holds up
// writing; it's the wait before their words stop being underlined, and memory. Very heavy ones ask before they're downloaded.
var LANG_COST={bg:[2.1,195],br:[1.8,160],ca:'h','ca-valencia':'h',cs:[7.2,360],da:[1.6,104],el:[0.7,106],'el-polyton':[1.9,184],eo:'h',et:'h',eu:'h',
  fa:[1.4,160],fr:[3.6,295],gl:'h',he:'h',hu:'h',hy:'h',hyw:'h',it:'h',ko:'slow',la:'h',lt:'h',ltg:[2.2,165],lv:'h',mn:'h',nb:[1.5,96],ne:[2.5,204],
  oc:[2.7,167],pl:[7.8,345],pt:'h','pt-PT':'h',ru:[2,161],rw:'h',sk:[2.4,172],tlh:[1.4,154],'tlh-Latn':[1.3,145],tr:[1.4,137],uk:[6.7,351]};
function langWarn(code){
  var c=LANG_COST[code];if(!c)return '';
  var t=c==='h'?'Very large for InText’s spellchecker: in testing it didn’t finish loading in 45 seconds, and it uses a lot of memory. It loads in the background, so writing isn’t held up, but its words may stay underlined for a long time, or for good.'
    :c==='slow'?'Loads quickly, but checks each word slowly: underlines can take a moment to appear or go.'
    :'Large: takes about '+c[0]+' s to load in the background each time InText starts (its words are underlined until then), and '+c[1]+' MB of memory.';
  return '<p class="lwarn'+(c==='h'?' heavy':'')+'">'+t+'</p>';
}
function langName(code){try{var n=new Intl.DisplayNames([navigator.language||'en'],{type:'language'}).of(code);return n&&n!==code?n:code}catch(e){return code}}
async function langDir(){return join(await appConfigPath(),'dictionaries')}
async function myLanguages(){
  if(langMine)return langMine;
  var l=native?await readJson(join(await langDir(),'languages.json'),[]):[];
  langMine=Array.isArray(l)?l.filter(function(x){return x&&/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(x.code||'')}):[];
  return langMine;
}
async function saveLanguages(){await ensureDir(await langDir());await writeJson(join(await langDir(),'languages.json'),langMine)}
// the turned-on languages, each started in its own background worker (they load side by side, beside the page)
async function loadLanguages(){
  for(var l of (await myLanguages()).filter(function(x){return x.on}))startLanguage(l.code).catch(function(){});
}
// read a language's files and start it loading; the list shows Loading… until it's ready (or why it couldn't)
async function startLanguage(code){
  var d=await langDir(),aff=await readText(join(d,code+'.aff')),dic=await readText(join(d,code+'.dic'));
  var p=addLanguage(code,aff,dic);langUi();
  return p.then(langUi,function(e){langUi();console.warn('dictionary '+code,e);throw e});
}
// the underlines are drawn again when a language finishes loading or answers about words; the list, if it's showing, too
function langUi(){if(!$('lookd').hidden&&!$('dt-global').hidden)fillLanguages().catch(function(){})}
onSpellChange(function(){refreshSpellUi();langUi()});
async function fillLanguages(){
  if(!native){$('dictLangs').innerHTML='';$('dictAvail').innerHTML='';$('dictGlobalNote').textContent='Other languages need InText’s own storage, which this browser doesn’t have.';return}
  var mine=await myLanguages();
  $('dictLangs').innerHTML='<div class="fi"><span>English (US)<small>built in</small></span></div>'+mine.map(function(l){
    var st=l.on?languageState(l.code):null,now=!st?'':st.state==='loading'?' · loading…':st.state==='failed'?' · couldn’t load: '+st.why:'';
    return '<div class="fi"><label><input type="checkbox" data-lon="'+esc(l.code)+'"'+(l.on?' checked':'')+'> '+esc(l.name)+'<small>'+esc(l.code)+' · '+esc(l.license||'')+esc(now)+'</small></label><button data-ldel="'+esc(l.code)+'">Remove</button></div>'+langWarn(l.code);
  }).join('');
  if(!langList){
    $('dictGlobalNote').textContent='Looking up the languages…';
    try{
      var r=await fetch(LANG_REPO,{headers:{Accept:'application/vnd.github+json'}});
      if(!r.ok)throw new Error('GitHub didn’t answer ('+r.status+')');
      langList=(await r.json()).filter(function(x){return x.type==='dir'&&x.name!=='en'}).map(function(x){return {code:x.name,name:langName(x.name)}})
        .sort(function(a,b){return a.name.localeCompare(b.name)});
      $('dictGlobalNote').textContent='';
    }catch(e){$('dictGlobalNote').textContent='Couldn’t get the list of languages ('+((e&&e.message)||e)+'). Are you online?';return}
  }
  renderAvail();
}
function renderAvail(){
  if(!langList)return;
  var q=$('dictFind').value.trim().toLowerCase(),mine=(langMine||[]).map(function(l){return l.code});
  var list=langList.filter(function(l){return !q||l.name.toLowerCase().indexOf(q)>-1||l.code.toLowerCase().indexOf(q)>-1});
  $('dictAvail').innerHTML=list.length?list.map(function(l){
    var have=mine.indexOf(l.code)>-1,busy=langBusy[l.code];
    return '<div class="fi"><span>'+esc(l.name)+'<small>'+esc(l.code)+'</small></span><button data-lget="'+esc(l.code)+'"'+(have||busy?' disabled':'')+'>'+(have?'Added':busy?'Getting…':'Get')+'</button></div>'+(have?'':langWarn(l.code));
  }).join(''):'<p class="hint">No language matches.</p>';
}
async function getLanguage(code){
  if(langBusy[code])return;
  if(LANG_COST[code]==='h'&&!await ask({title:'Get '+langName(code)+' anyway?',message:'This dictionary is very large for InText’s spellchecker: in testing it didn’t finish loading in 45 seconds. It loads in the background, so writing isn’t held up, but it uses a lot of memory and may never finish loading. You can turn it off or remove it later.',ok:'Get it anyway'}))return;
  langBusy[code]=1;renderAvail();
  try{
    var pkg=LANG_CDN+'dictionary-'+code.toLowerCase();
    var pr=await fetch(pkg+'/package.json');if(!pr.ok)throw new Error('npm didn’t answer ('+pr.status+')');
    var meta=await pr.json(),v=String(meta.version||'');if(!/^\d+\.\d+\.\d+$/.test(v))throw new Error('no version to download');
    var get=async function(f){var x=await fetch(pkg+'@'+v+'/'+f);if(!x.ok)throw new Error(f+' ('+x.status+')');var t=await x.text();if(t.length>MAX_TEXT*2.5)throw new Error(f+' is too big');return t};
    var aff=await get('index.aff'),dic=await get('index.dic');
    var d=await langDir();await ensureDir(d);
    await writeText(join(d,code+'.aff'),aff);await writeText(join(d,code+'.dic'),dic);
    var mine=await myLanguages();mine=langMine=mine.filter(function(l){return l.code!==code});
    mine.push({code:code,name:langName(code),version:v,license:typeof meta.license==='string'?meta.license:'see its package',on:true});
    await saveLanguages();
    toast(langName(code)+' added to spelling. It loads in the background; its words stop being underlined once it’s ready.',5000);
    startLanguage(code).catch(function(e){toast(langName(code)+' couldn’t be loaded: '+((e&&e.message)||e)+'. Remove it, or try another.',8000)});
  }catch(e){toast('Couldn’t get '+langName(code)+': '+((e&&e.message)||e)+'.',6000)}
  finally{delete langBusy[code];fillLanguages().catch(failed)}
}
$('dictAvail').addEventListener('click',function(e){var b=e.target.closest('[data-lget]');if(b&&!b.disabled)getLanguage(b.dataset.lget)});
$('dictFind').addEventListener('input',renderAvail);
$('dictLangs').addEventListener('change',function(e){
  var c=e.target.closest('[data-lon]');if(!c)return;var code=c.dataset.lon,on=c.checked;
  myLanguages().then(async function(mine){
    var l=mine.filter(function(x){return x.code===code})[0];if(!l)return;l.on=on;await saveLanguages();
    if(on)startLanguage(code).catch(function(){});else dropLanguage(code);        // (off: its worker ends, and its memory goes back)
    langUi();
  }).catch(failed);
});
$('dictLangs').addEventListener('click',function(e){
  var b=e.target.closest('[data-ldel]');if(!b)return;var code=b.dataset.ldel;
  ask({title:'Remove '+langName(code)+'?',message:'Its dictionary files go to the Trash. You can get it again any time.',ok:'Remove',danger:true}).then(async function(ok){
    if(!ok)return;var d=await langDir();
    for(var f of [code+'.aff',code+'.dic'])if(await exists(join(d,f)))await removePath(join(d,f));
    langMine=(await myLanguages()).filter(function(l){return l.code!==code});await saveLanguages();
    dropLanguage(code);refreshSpellUi();fillLanguages().catch(failed);
  }).catch(failed);
});
function setSpell(on){store(SPELL_OFF,on?'0':'1');setSpellOn(on);refreshSpellUi();fillSpelling()}
setSpellOn(spellOn());                                      // as it was left
['dictCentral','dictBinder'].forEach(function(id){$(id).addEventListener('click',function(e){
  var b=e.target.closest('button[data-dw]');if(!b)return;dropFromDict(b.dataset.dict,b.dataset.dw);fillSpelling();
})});
[['dictCentralIn','dictCentralGo','central'],['dictBinderIn','dictBinderGo','binder']].forEach(function(x){
  var go=function(){var w=$(x[0]).value.trim();if(!w)return;if(/\s/.test(w)){toast('One word at a time.',2500);return}addToDict(x[2],w);$(x[0]).value='';fillSpelling()};
  $(x[1]).onclick=go;$(x[0]).addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();go()}});
});

/* --- Settings › Export: what every PDF starts with ---
   Kept on this device. Export to PDF (and Email PDF) start from these; a change in the PDF panel is for that PDF only. */
function fillExportDefaults(){
  var d=pdfDefaults();
  $('xContd').checked=d.contd;$('xNums').checked=d.sceneNums;$('xSplit').checked=d.split;$('xColors').checked=!!d.textColors;$('xWm').checked=!!d.wm;
  $('xWmText').value=d.wmText||'';$('xWmOp').value=d.wmOp;$('xWmOpV').textContent=d.wmOp+'%';$('xWmOpts').hidden=!d.wm;
}
function saveExportDefaults(){
  store('fountain:pdf',JSON.stringify({contd:$('xContd').checked,sceneNums:$('xNums').checked,split:$('xSplit').checked,textColors:$('xColors').checked,wm:$('xWm').checked,
    wmText:$('xWmText').value,wmOp:Math.min(15,Math.max(10,+$('xWmOp').value||12))}));
  fillExportDefaults();
}
['xContd','xNums','xSplit','xColors','xWm'].forEach(function(id){$(id).addEventListener('change',saveExportDefaults)});
$('xWmText').addEventListener('input',function(){var d=pdfDefaults();d.wmText=this.value;store('fountain:pdf',JSON.stringify(d))});
$('xWmOp').addEventListener('input',saveExportDefaults);

/* --- Settings › Updates: the update schedule ---
   Three schedules for the installed app (kept on this device, fountain:updmode):
   - manual: InText never looks by itself; Check for updates… is the only way.
   - scan (the default): it looks when it starts and once a day, and asks when there's something to install.
   - auto: it looks just as often, and installs a new version by itself once you've been away (no typing, clicking or scrolling)
     for 30 minutes, saving first and reopening where you were. Choosing Automatic updates is your permission to do that, and
     choosing either other schedule takes it back: an update already downloaded and waiting is then not installed (autoInstall
     checks the schedule again at the last moment).
   Android can't install an app by itself, so there Automatic updates downloads the new version after 30 idle minutes and
   Android asks you to install it. A version skipped on Android ("Not now" on its offer) can be offered again from here. The web
   app updates itself, so there it just says so. (Before 0.40 this was an on/off switch, fountain:autoupd: off means manual.) */
var UPD_MODE='fountain:updmode',UPD_MODES=['manual','scan','auto'],UPD_LAST='fountain:updlast',IDLE_UPD=30*60*1000,DAY=24*60*60*1000;
function updMode(){var m=store(UPD_MODE);if(UPD_MODES.indexOf(m)>-1)return m;return store('fountain:autoupd')==='0'?'manual':'scan'}
var UPD_HINT={manual:'InText never looks for updates by itself. Use Check for Updates… whenever you like.',
  scan:'InText looks for a new version when it opens and once a day, and tells you when there’s one to install. Nothing is installed unless you say so.',
  auto:'InText looks when it opens and once a day, and installs a new version by itself once you’ve been away for 30 minutes: it saves your work first and reopens where you were. Choosing this is your permission; choose another schedule to take it back.'};
function fillUpdates(){
  var app=tauri&&(!mobile||isAndroid()),m=updMode();
  $('updApp').hidden=!app;$('updWeb').hidden=app||!webApp;
  fillObtainium();
  document.querySelector('#lookd [data-pt="updates"]').hidden=!app&&!webApp;
  $('updVer').textContent='You have InText '+__APP_VERSION__+'.';
  pickSeg($('updMode'),'um',m);
  $('updModeT').textContent=m==='auto'&&tauri&&isAndroid()?'InText looks when it opens and once a day, and downloads a new version by itself once you’ve been away for 30 minutes. Android then asks you to install it (it never lets an app install itself). Choose another schedule to stop this.':UPD_HINT[m];
  var sk=store(SKIP_V);$('updSkip').hidden=!sk;if(sk)$('updSkipT').textContent='You chose to skip version '+sk+'.';
  var pin=store(UPD_PIN);$('updPin').hidden=!pin||m==='manual';if(pin)$('updPinT').textContent='You went back to '+pin+', so InText doesn’t update it by itself.';
}
$('updSkipX').onclick=function(){store(SKIP_V,'');fillUpdates()};
$('updPinX').onclick=function(){store(UPD_PIN,'');fillUpdates();checkForUpdate(false)};
// Going back to an earlier version (Check for updates…) holds there: neither schedule updates it again until you choose a
// version yourself or let it update from here. Installing the newest takes the hold away.
var UPD_PIN='fountain:updpin';
function pinnedHere(){var p=store(UPD_PIN);if(p&&p!==__APP_VERSION__){store(UPD_PIN,'');return false}return !!p}
$('updMode').addEventListener('click',function(e){
  var x=e.target.closest('[data-um]');if(!x)return;var was=updMode(),m=x.dataset.um;
  store(UPD_MODE,m);fillUpdates();if(m===was)return;
  if(m==='auto'){toast('Automatic updates on: InText will install new versions by itself when you’ve been away for 30 minutes.',5000);checkForUpdate(false)}
  else if(was==='auto'){if(autoPending)toast('Automatic updates off: the update that was waiting won’t be installed.',5000);if(autoPending&&autoPending.close)autoPending.close().catch(function(){});autoPending=null}
  else if(m==='scan')checkForUpdate(false);
});
$('updCheck').onclick=function(){closeLook();checkForUpdate(true)};

/* --- Obtainium (Android) ---
   Obtainium (github.com/ImranR98/Obtainium) keeps apps from GitHub up to date. When it's on the phone, InText can hand its
   updates over to it: Settings › Updates › Update With Obtainium…, or "Update with Obtainium" on an update's offer. That opens
   Obtainium's import with InText set up already (InTextObtainium.add, scripts/android-patch.mjs: InText's releases, only the
   phone's file), and Obtainium asks before it adds it. From then on (fountain:obtainium):
   - InText doesn't look for updates itself: the quiet checks stay silent, and nothing downloads on the Automatic schedule;
     otherwise both would offer every version, and two downloads of one update is one too many.
   - Check for updates (the start page, Settings) asks Obtainium to look now, and Obtainium shows what it finds.
   - Stop Using Obtainium gives the updates back to InText, on the schedule it had.
   If Obtainium leaves the phone, InText looks for its own updates again by itself, and says so in Settings. InText can't see
   whether you confirmed the import in Obtainium, so Settings offers to open it again. */
var OBT='fountain:obtainium';
function obtainiumHere(){try{return !!(window.InTextObtainium&&window.InTextObtainium.installed())}catch(e){return false}}
function obtainiumOn(){return store(OBT)==='1'&&obtainiumHere()}
// Opens Obtainium's import for InText and, if it opened, hands the updates over. sure: already agreed (an update's offer);
// otherwise this says what will happen first.
async function useObtainium(sure){
  if(!sure&&!(await ask({title:'Update InText with Obtainium',
    message:'Obtainium adds InText to its list, set up for InText’s releases on GitHub, and from then on looks for new versions and installs them (Android asks you first). InText stops looking for updates itself.\n\nIn Obtainium, confirm the import. To switch back, choose Stop Using Obtainium in Settings › Updates.',
    ok:'Open Obtainium'})))return false;
  var opened=false;try{opened=!!window.InTextObtainium.add()}catch(e){}
  if(!opened){toast('Couldn’t open Obtainium. Is it still on this phone?',5000);fillObtainium();return false}
  store(OBT,'1');apkPending=null;                        // a download waiting for the idle half hour is Obtainium's now
  toast('In Obtainium, confirm the import. Obtainium keeps InText updated from now on.',7000);
  fillObtainium();return true;
}
function stopObtainium(){
  store(OBT,'');fillUpdates();                            // InText's own schedule comes back
  toast('InText looks for its own updates again. Remove it from Obtainium’s list, or both will offer each new version.',7000);
}
// Settings › Updates on Android: offer Obtainium when it's here; when it has the updates, hide InText's own schedule
function fillObtainium(){
  var andr=tauri&&isAndroid(),here=andr&&obtainiumHere(),gave=store(OBT)==='1',on=here&&gave;
  $('updOb').hidden=!here;if(on)$('updApp').hidden=true;        // InText's own schedule and check make way for Obtainium's
  $('updObT').textContent=on?'Obtainium keeps InText updated: it looks for new versions and installs them, so InText doesn’t look itself. Check for Updates… asks Obtainium to look now.'
    :'Obtainium is on this phone. It can keep InText updated instead: it looks for new versions and installs them (Android asks you first), and InText stops looking itself.';
  $('updObGo').hidden=on;$('updObChk').hidden=!on;$('updObOff').hidden=!on;$('updObAgain').hidden=!on;
  // without Obtainium here: how to get the hand-over, or (handed over before) that InText is looking for itself again
  $('updObt').hidden=!andr||here;
  $('updObt').textContent=gave?'Obtainium isn’t on this phone anymore, so InText looks for its own updates again.'
    :'Use Obtainium? Once it’s on this phone, InText can add itself to it from here. (Or add github.com/TheMoorePaul/intext-screentyper in Obtainium yourself.)';
}
$('updObGo').onclick=function(){useObtainium(false).catch(failed)};
$('updObAdd').onclick=function(){useObtainium(true).catch(failed)};
$('updObOff').onclick=stopObtainium;
$('updObChk').onclick=function(){closeLook();checkForUpdate(true)};   // (checkAndroid hands it to Obtainium)
// Back from Obtainium, or from installing it, with Settings open: show what's true now
document.addEventListener('visibilitychange',function(){if(!document.hidden&&tauri&&isAndroid()&&!$('lookd').hidden)fillUpdates()});

/* --- Help: how InText works, by topic, with Keyboard shortcuts and Report a problem --- */
// Which lines show depends on the version (the classes on <html>, see the CSS for .hl-*). The <kbd data-k> boxes show each
// shortcut as it is set now, so a changed shortcut is described correctly; one with no shortcut hides its sentence part.
var HELP_TABS=['start','write','tools','help'];
function openHelp(tab){
  Array.prototype.forEach.call(document.querySelectorAll('#helpd kbd[data-k]'),function(k){var t=keyText(getKey(k.dataset.k));k.textContent=t;k.hidden=!t});
  root.classList.toggle('kfocus',!!getKey('focus'));
  $('helpVer').textContent='InText '+__APP_VERSION__+' · '+(tauri?(mobile?'Android app':'desktop app'):server?'server version':webApp?'web app':'in a web browser');
  showHelpTab(tab||'start');$('helpd').hidden=false;
}
// Help's tabs: one panel shown at a time, the tab marked for screen readers too, and back to the top of the new panel
function showHelpTab(t){
  Array.prototype.forEach.call(document.querySelectorAll('#helpd [data-ht]'),function(b){var on=b.dataset.ht===t;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1});
  Array.prototype.forEach.call(document.querySelectorAll('#helpd [role=tabpanel]'),function(s){s.hidden=s.id!=='ht-'+t});
  $('helpd').querySelector('.pbody').scrollTop=0;
}
$('helpd').addEventListener('click',function(e){
  if(e.target===$('helpd')){$('helpd').hidden=true;return}               // a click outside the panel closes it
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.ht){showHelpTab(b.dataset.ht);return}
  var a=b.dataset.m;if(!a)return;
  $('helpd').hidden=true;
  if(a==='report')reportProblem().catch(failed);else runAction(a);
});
document.querySelector('#helpd .ptabs').addEventListener('keydown',function(e){
  var i=HELP_TABS.indexOf(e.target.dataset.ht),d={ArrowRight:1,ArrowLeft:-1}[e.key];
  if(i<0||!d)return;e.preventDefault();var n=HELP_TABS[(i+d+HELP_TABS.length)%HELP_TABS.length];showHelpTab(n);document.querySelector('#helpd [data-ht="'+n+'"]').focus();
});
$('helpX').onclick=function(){$('helpd').hidden=true};
// Help › Licenses and notices…: the notices file is read from the app itself (it's bundled, so this works offline)
function openLicenses(){
  $('licd').hidden=false;$('licd').querySelector('.pbody').scrollTop=0;
  if($('licT').dataset.done)return;
  fetch('third-party-licenses.txt').then(function(r){if(!r.ok)throw 0;return r.text()})
    // divider lines (a row of = or -, 78 wide in the file) become a rule across the panel: as text they wrapped on a phone
    .then(function(t){var el=$('licT');el.textContent='';
      var buf=[],flush=function(){if(buf.length)el.appendChild(document.createTextNode(buf.join('\n')));buf=[]};
      t.split('\n').forEach(function(l){if(/^[=-]{10,}$/.test(l)){flush();var r=document.createElement('span');r.className='licrule';el.appendChild(r)}else buf.push(l)});flush();
      el.dataset.done='1'})
    .catch(function(){$('licT').textContent='The notices file couldn’t be read. It’s also in the source repository: THIRD_PARTY_NOTICES.md.'});
}
$('licX').onclick=function(){$('licd').hidden=true};
$('licd').addEventListener('click',function(e){if(e.target===$('licd'))$('licd').hidden=true});
// The full guide (README) on GitHub. The desktop app asks the system browser (open_guide in lib.rs: a fixed address); a phone
// app has no browser to hand it to from here, so it gives the address.
async function openGuide(){
  var url='https://github.com/TheMoorePaul/intext-screentyper#readme';
  if(!tauri){window.open(url,'_blank','noopener');return}
  if(!mobile){await (await import('@tauri-apps/api/core')).invoke('open_guide');return}
  if(openLink(url))return;                                  // Android: the phone's browser (InTextLinks)
  try{await navigator.clipboard.writeText(url)}catch(e){}
  toast('The guide is at github.com/TheMoorePaul/intext-screentyper (address copied).',6000);
}
$('expd').addEventListener('click',function(e){
  if(e.target===$('expd')){$('expd').hidden=true;return}
  var b=e.target.closest('button[data-m]');if(!b)return;
  $('expd').hidden=true;runAction(b.dataset.m);
});
$('expX').onclick=function(){$('expd').hidden=true};

/* ---------- Subtle color theme: tints surfaces lightly and sets the accent ---------- */
// The accent color is just one CSS variable (--tint). The stylesheet derives backgrounds and a contrast-safe accent from it.
var tint=store('fountain:tint')||'';
// Toggle a class plus one variable; all the color maths happens in CSS.
function applyTint(){
  updateIcon();
  root.classList.toggle('tinted',!!tint);
  if(tint)root.style.setProperty('--tint',tint);else root.style.removeProperty('--tint');
  $('cS').textContent=tint?tint.toUpperCase():'Off';
  Array.prototype.forEach.call(document.querySelectorAll('#cp .sw button'),function(b){b.classList.toggle('on',(b.dataset.c||'')===tint)});
}
function setTint(c){tint=c;store('fountain:tint',c);$('hex').value=c;applyTint()}

/* --- the app icon follows the accent color and the theme while InText runs --- */
// The browser tab, the running window (Windows, Linux) and the macOS Dock show the icon with the slash in the accent, made darker
// or lighter where needed to stay readable. In the dark theme they show the dark version (ink board, white letters). The installed
// icon (Finder, Start menu, shortcuts) is never changed: it stays the recognisable default, and macOS puts the Dock icon back by
// itself when the app quits.
var iconT,iconShown='',favHref=null;
// Dark as the page actually shows it: the theme picked in the menu, or the system's when the theme is System
function themeIsDark(){return root.dataset.theme?root.dataset.theme==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)}
function updateIcon(){
  clearTimeout(iconT);
  iconT=setTimeout(function(){                                 // typing a hex code changes the accent on every key; wait for a pause
    paintSystemBars();
    var dark=themeIsDark(),acc=tint?readableOnWhite(tint,dark):BRAND,key=acc+(dark?':dark':'');
    if(key===iconShown)return;
    var first=!iconShown;iconShown=key;
    var plain=acc===BRAND&&!dark;                              // exactly the installed icon: nothing to draw
    var link=document.querySelector('link[rel="icon"]');
    if(link){if(favHref===null)favHref=link.getAttribute('href');link.setAttribute('href',plain?favHref:'data:image/svg+xml,'+encodeURIComponent(iconSvg(acc,dark)))}
    if(!tauri||(first&&plain))return;                          // at start-up the installed icon is already showing (a browser shows the favicon)
    iconPng(acc,256,dark).then(async function(png){
      if(root.classList.contains('mac')){
        var core=await import('@tauri-apps/api/core');
        await core.invoke('set_dock_icon',{png:plain?[]:Array.from(png)});   // empty: the app's own icon again
      }else await (await appWindow()).setIcon(png);
    }).catch(function(){});
  },300);
}
// Android: the strips behind the status bar, around a camera notch and behind the navigation buttons take the page's background
// color, with dark or light system icons to match. InText's own screen sits between them (scripts/android-patch.mjs keeps it clear
// of them); InTextBars is the small bridge MainActivity adds, and it can only set those colors.
function paintSystemBars(){
  if(!window.InTextBars)return;
  try{
    // the background can be a color-mix() (a tinted theme), so let a 1-pixel canvas turn it into plain red, green and blue
    var c=document.createElement('canvas');c.width=c.height=1;var x=c.getContext('2d');
    x.fillStyle=getComputedStyle(document.body).backgroundColor;x.fillRect(0,0,1,1);
    var d=x.getImageData(0,0,1,1).data,hex='#'+[d[0],d[1],d[2]].map(function(n){return(n<16?'0':'')+n.toString(16)}).join('');
    window.InTextBars.set(hex,themeIsDark());
  }catch(e){}
}
// the System theme follows the OS, so the icon has to as well
if(window.matchMedia){var darkQ=matchMedia('(prefers-color-scheme: dark)');if(darkQ.addEventListener)darkQ.addEventListener('change',updateIcon)}
$('hex').addEventListener('input',function(){
  var v=this.value.trim().replace(/^#/,'');
  if(/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)){tint='#'+(v.length===3?v.replace(/./g,'$&$&'):v).toLowerCase();store('fountain:tint',tint);applyTint()}
});


/* --- Settings › Theme › Background: a picture behind the page ---
   In place of the plain backdrop around the page (main's, in whatever color the theme gives it), a picture: one from Openverse marked CC0, or one of the writer's own.
   Kept on this device in the configuration folder (backgrounds/background.jpg, with background.json saying where it came from),
   as a JPEG sized for screens (2560 px across at most), whatever the original was; an uploaded file is never touched. A new
   picture replaces that copy; No Picture just stops showing it. Blur (0 to 40 px) softens it, so a busy photo sits quietly behind
   the words.
   Openverse (openverse.org, run by WordPress) is an open search engine for openly licensed pictures. InText asks it only for
   CC0 ones (license=cc0: no rights reserved, so any use is fine) that are wide (aspect_ratio=wide) and large, and fetches both
   the small previews and the picture itself through Openverse's own image service (…/thumb/, and ?full_size=true for the
   picture), so api.openverse.org is the only address involved. No account or key: anonymous requests, the way openverse.org
   itself makes them, limited per person (a writer's handful of searches is far below it). The CC0 mark is the sharer's own;
   background.json keeps the picture's title, creator and page, shown under the preview in Settings. */
var BG_API='https://api.openverse.org/v1/images/',BG_MAX=2560,bgUrl=null,bgInfo=null,bgq={q:'',page:0,pages:0};
async function bgDir(){return join(await appConfigPath(),'backgrounds')}
function bgBlur(){var n=Math.round(+store('fountain:bgblur'));return n>=0&&n<=40?n:0}
async function loadBackground(){
  try{
    var d=await bgDir(),f=join(d,'background.jpg');
    if(store('fountain:bg')!=='on'||!(await exists(f))){showBackground(null);return}
    bgInfo=await readJson(join(d,'background.json'),{});
    showBackground(new Blob([await readBytes(f)],{type:'image/jpeg'}));
  }catch(e){showBackground(null)}
}
function showBackground(blob){
  if(bgUrl){URL.revokeObjectURL(bgUrl);bgUrl=null}
  if(blob)bgUrl=URL.createObjectURL(blob);
  $('bgpic').style.backgroundImage=bgUrl?'url("'+bgUrl+'")':'';root.classList.toggle('bgpic',!!bgUrl);
  applyBgBlur();renderBgUi();
}
// (scaled up a little as it blurs, so the blur's soft edge stays outside the window)
function applyBgBlur(){var b=bgBlur(),p=$('bgpic');p.style.filter=b?'blur('+b+'px)':'';p.style.transform=b?'scale('+(1+b/200).toFixed(3)+')':''}
function renderBgUi(){
  var on=!!bgUrl,b=bgBlur();
  $('bgS').textContent=on?'Picture':'None';$('bgThumb').style.backgroundImage=on?'url("'+bgUrl+'")':'';
  $('bgOff').disabled=!on;$('bgBlurRow').hidden=!on;$('bgBlur').value=b;$('bgBlurV').textContent=b?b+' px':'Off';
  var c=!on?'':bgInfo&&bgInfo.source==='openverse'?'“'+(bgInfo.title||'Untitled')+'”'+(bgInfo.creator?' by '+bgInfo.creator:'')+', CC0, from Openverse':'Your own picture'+(bgInfo&&bgInfo.name?' ('+bgInfo.name+')':'');
  $('bgCredit').textContent=c;$('bgCredit').hidden=!c;
}
async function setBackground(bytes,name,info){
  var jpg=await backdropJpeg(bytes,name,BG_MAX),d=await bgDir();
  await ensureDir(d);await writeBytes(join(d,'background.jpg'),jpg);await writeJson(join(d,'background.json'),info);
  store('fountain:bg','on');bgInfo=info;showBackground(new Blob([jpg],{type:'image/jpeg'}));
}
$('bgPick').onclick=function(){(async function(){
  var r=await pickFile(null,{max:MAX_PICTURE,what:'picture'});if(!r)return;
  if(!/\.(png|jpe?g|gif|webp)$/i.test(r.file.name))throw new Error('Pictures can be PNG, JPEG, GIF or WebP files.');
  await setBackground(new Uint8Array(await r.file.arrayBuffer()),r.file.name,{source:'own',name:r.file.name});
})().catch(failed)};
$('bgOff').onclick=function(){store('fountain:bg','off');showBackground(null)};
$('bgBlur').addEventListener('input',function(){store('fountain:bgblur',String(Math.round(+this.value)));applyBgBlur();$('bgBlurV').textContent=bgBlur()?bgBlur()+' px':'Off'});
// Find a CC0 Picture
$('bgFind').onclick=function(){$('bgd').hidden=false;setTimeout(function(){$('bgQ').focus()},50)};
$('bgX').onclick=function(){$('bgd').hidden=true;$('bgFind').focus()};
$('bgQGo').onclick=function(){var q=$('bgQ').value.trim();if(q)bgSearch(q,1).catch(failed)};
$('bgQ').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();$('bgQGo').click()}});
[].forEach.call($('bgIdeas').querySelectorAll('button'),function(b){b.onclick=function(){$('bgQ').value=b.textContent;bgSearch(b.textContent,1).catch(failed)}});
$('bgMore').onclick=function(){if(bgq.q)bgSearch(bgq.q,bgq.page+1).catch(failed)};
function bgSay(t){$('bgMsg').textContent=t||''}
async function bgSearch(q,page){
  if(page===1)$('bgGrid').textContent='';
  $('bgMore').hidden=true;bgSay('Looking for pictures of “'+q+'”…');
  var u=BG_API+'?'+new URLSearchParams({q:q,license:'cc0',aspect_ratio:'wide',size:'large',page_size:'20',page:String(page)}).toString(),r;
  try{r=await fetch(u,{headers:{Accept:'application/json'}})}catch(e){bgSay('Openverse couldn’t be reached. Are you online?');return}
  if(r.status===429){bgSay('Openverse asks for a short break between searches. Try again in a few minutes.');return}
  if(!r.ok){bgSay(page>1?'That’s as far as Openverse goes for this search.':'Openverse didn’t answer (error '+r.status+'). Try again in a moment.');return}
  var j=await r.json(),list=(j.results||[]).filter(function(x){return x&&x.license==='cc0'&&x.id});
  bgq={q:q,page:page,pages:j.page_count||0};
  list.forEach(function(x){
    var b=document.createElement('button');b.className='bgt';b.setAttribute('role','listitem');
    var nm=(x.title||'Untitled')+(x.creator?' by '+x.creator:'');b.title=nm;b.setAttribute('aria-label',nm);
    var im=document.createElement('img');im.alt='';im.loading='lazy';im.decoding='async';im.src=BG_API+encodeURIComponent(x.id)+'/thumb/';
    im.onerror=function(){b.remove()};                         // (a picture Openverse can't show any more: left out)
    b.appendChild(im);b.onclick=function(){useOpenverse(x,b).catch(failed)};$('bgGrid').appendChild(b);
  });
  bgSay(!$('bgGrid').children.length?'No CC0 pictures of “'+q+'”. Try other words.':'');
  $('bgMore').hidden=!(list.length&&page<Math.min(bgq.pages,5));   // (Openverse goes a few pages deep for anonymous searches)
}
async function useOpenverse(x,tile){
  [].forEach.call($('bgGrid').children,function(t){t.classList.toggle('on',t===tile)});
  bgSay('Downloading “'+(x.title||'Untitled')+'”…');
  var r;try{r=await fetch(BG_API+encodeURIComponent(x.id)+'/thumb/?full_size=true&compressed=false')}catch(e){r=null}
  if(!r||!r.ok){bgSay('That picture couldn’t be downloaded. Try another.');return}
  var bytes=new Uint8Array(await r.arrayBuffer());
  if(bytes.length>MAX_PICTURE){bgSay('That picture is too large. Try another.');return}
  await setBackground(bytes,'openverse.'+((r.headers.get('content-type')||'').indexOf('png')>-1?'png':'jpg'),
    {source:'openverse',id:x.id,title:x.title||'',creator:x.creator||'',page:x.foreign_landing_url||'',openverse:'https://openverse.org/image/'+x.id,license:'cc0'});
  bgSay('Now behind the page. Pick another, or Done.');
}
loadBackground();

/* --- Profiles (profile.js; Settings › Profile, and "Writing as …" on the start page) ---
   Who is writing on this device, with their settings. The active profile's settings are the ones in use (localStorage and the
   configuration folder's files, as always), so switching writes the current ones into the profile's file,
   profiles/<id>.intextprofile, puts the other profile's in their place and reloads, which is the one way to be sure every
   part of InText picks them up. Whatever was open opens again (as after an update). Export saves that same file wherever the
   writer chooses; Import adds one (or replaces the profile with its id, if asked). Deleting a profile moves its file to the
   Trash, from where it can be imported again. The profile list (names and initials) is kept in fountain:profiles. */
var PROFS='fountain:profiles';
function profs(){var p=null;try{p=JSON.parse(store(PROFS)||'null')}catch(e){}return p&&Array.isArray(p.list)&&p.list.length?p:null}
function saveProfs(p){store(PROFS,JSON.stringify(p))}
function activeProf(){var p=profs();return p&&(p.list.find(function(x){return x.id===p.active})||p.list[0])}
// The first time: one profile, named from the Author New Screenplay last used (or "Me"), holding the settings already in use
function ensureProfiles(){
  if(profs())return;
  var kept={};try{kept=JSON.parse(store('fountain:newtitlepage')||'{}')||{}}catch(e){}
  var name=cleanProfName(kept.Author)||'Me',id=newId();
  saveProfs({active:id,list:[{id:id,name:name,initials:initialsOf(name==='Me'?'':name)}]});
}
ensureProfiles();
// Pen names (Settings › Profile › Pen Names; profile.js) are for the Author line only. Comments are signed by who's writing:
// the Writing As name's initials (the active profile's), whatever the pen names are
var PEN='fountain:pennames';
function pens(){return readPenNames(store(PEN))}
function savePens(list){store(PEN,JSON.stringify(cleanPenNames(list)));applySigner()}
// Once per profile: the Author New Screenplay used to remember becomes its first pen name (and the default), and New Screenplay
// stops remembering Author on its own (it starts from the default pen name instead)
function ensurePens(){
  if(store(PEN)!=null)return;
  var kept={};try{kept=JSON.parse(store('fountain:newtitlepage')||'{}')||{}}catch(e){}
  var a=cleanProfName(kept.Author);
  store(PEN,JSON.stringify(a?cleanPenNames([{name:a,def:true}]):[]));
  if('Author' in kept){delete kept.Author;store('fountain:newtitlepage',JSON.stringify(kept))}
}
ensurePens();
function signerNow(){var a=activeProf();return a?a.initials:''}
function applySigner(){setSigner(signerNow())}
// The pen names offered under an Author box (New Screenplay, the title page panel): all of them when the box is empty or holds
// one, otherwise those with the typed letters in them. ↑ ↓ choose, Enter picks, Escape closes the list (not the panel), and a
// click or tap picks; picking puts the name in the box as typing would (an input event), so whatever follows typing follows.
// "Add … to my pen names", under an Author box: shown only when the box holds a name that isn't a pen name yet, unchecked
// unless ticked. commit() adds the name if it's ticked (New Screenplay on Create, the title page panel as it closes).
function penAddBox(box){
  var row=document.createElement('label');row.className='penadd';row.hidden=true;
  row.innerHTML='<input type="checkbox"> <span></span>';
  var cb=row.firstChild,txt=row.lastChild,label=box.closest('label');
  (label||box).insertAdjacentElement('afterend',row);
  var name=function(){return cleanProfName(box.value)};
  var sync=function(){
    var n=name(),known=pens().some(function(p){return p.name.toLowerCase()===n.toLowerCase()});
    // (the Author box holds the writer's one name, co-authors have lines of their own, so "and" in it is part of the name)
    row.hidden=!n||known;txt.textContent='Add “'+n+'” to my pen names';
  };
  box.addEventListener('input',sync);sync();
  return {commit:function(){
    var n=name();if(row.hidden||!cb.checked||!n)return false;
    var l=pens();l.push({name:n,def:!l.length});savePens(l);row.hidden=true;cb.checked=false;
    toast('“'+n+'” is now one of your pen names (Settings › Profile)',3000);return true;
  }};
}
// Co-authors, one per line under an Author box (New Screenplay, the title page panel). The Author box has a + that adds a
// co-author line below it; each co-author line has its own & or "and" (the word written before that name, so a writing
// team and a separate writer can share one credit: "Paul Moore & Jane Roe and Kit Marlowe"), a + for another line below
// it, and a × that removes it. The Author line on the page is everyone joined that way (titlepage.js joinAuthorList).
// Co-author lines never offer pen names nor "Add … to my pen names": those are the writer's own names. A new line starts
// with the word last chosen (fountain:cojoin, a profile setting). Because each name has a box of its own, a name with "and"
// in it stays one name; names() gives the list so the panel can remember it for the screenplay (see rememberAuthors).
// start: the Author line as it is ('' for a new screenplay); remembered: the list saved for it, if any; changed(): called
// whenever the joined line changes.
var COJOIN='fountain:cojoin';
function coAuthors(box,start,changed,remembered){
  var L=splitAuthorList(start,remembered),lines=L.lines;          // (an Authors: block stays one per line until a word is chosen)
  if(L.names.length)box.value=L.names[0].name;
  var wrap=document.createElement('div');wrap.className='coauth';
  // the Author box and its +, side by side (the box keeps its label above it)
  var line=document.createElement('span');line.className='coline';box.parentNode.insertBefore(line,box);line.appendChild(box);
  var plus=function(){var b=document.createElement('button');b.type='button';b.className='coadd';b.textContent='+';b.title='Add a co-author below';b.setAttribute('aria-label','Add a co-author below');return b};
  var mainAdd=plus();line.appendChild(mainAdd);
  box.closest('label').insertAdjacentElement('afterend',wrap);
  var rows=function(){return [].slice.call(wrap.querySelectorAll('.corow'))};
  var relabel=function(){rows().forEach(function(r,i){r.querySelector('.coin').setAttribute('aria-label','Co-author '+(i+1))})};
  var addRow=function(after,name,join,focus){
    var r=document.createElement('div');r.className='corow coline';
    r.innerHTML='<select class="cojw" aria-label="Word before this name" title="The word before this name: & for a writing team, “and” for writers who worked separately"><option value="&amp;">&amp;</option><option value="and">and</option></select>'+
      '<input class="coin" autocomplete="off" placeholder="Co-author">';
    r.appendChild(plus());
    var x=document.createElement('button');x.type='button';x.className='codel';x.textContent='×';x.title='Remove this co-author';x.setAttribute('aria-label','Remove this co-author');r.appendChild(x);
    r.querySelector('.cojw').value=join==='and'?'and':'&';r.querySelector('.coin').value=name||'';
    if(after)after.insertAdjacentElement('afterend',r);else wrap.insertBefore(r,wrap.firstChild);
    relabel();if(focus)r.querySelector('.coin').focus();
    return r;
  };
  var def=function(){return store(COJOIN)==='and'?'and':'&'};
  L.names.slice(1).forEach(function(n){addRow(rows().pop()||null,n.name,lines?def():n.join,false)});
  var list=function(){return [{name:box.value,join:null}].concat(rows().map(function(r){return {name:r.querySelector('.coin').value,join:r.querySelector('.cojw').value}}))};
  var value=function(){return joinAuthorList(list(),lines)};
  mainAdd.addEventListener('click',function(){addRow(null,'',def(),true)});   // (an empty line changes nothing until a name is typed)
  wrap.addEventListener('click',function(e){
    var r=e.target.closest('.corow');if(!r)return;
    if(e.target.closest('.coadd'))addRow(r,'',def(),true);
    else if(e.target.closest('.codel')){
      var prev=r.previousElementSibling,had=r.querySelector('.coin').value.trim();r.remove();relabel();
      (prev?prev.querySelector('.coin'):box).focus();if(had)changed();
    }
  });
  wrap.addEventListener('input',function(e){e.stopPropagation();changed()});     // (not a title page field of its own)
  wrap.addEventListener('change',function(e){
    if(!e.target.classList.contains('cojw'))return;
    store(COJOIN,e.target.value);lines=false;changed();
  });
  return {value:value,main:function(){return box.value.trim()},names:function(){return list().filter(function(n){return n.name.trim()}).map(function(n,i){return {name:n.name.trim(),join:i?n.join:null}})}};
}
var penSug=null,penOpen=false;
function penPicker(box){
  if(!penSug){penSug=document.createElement('div');penSug.id='penSug';penSug.className='pensug';penSug.setAttribute('role','listbox');penSug.hidden=true;document.body.appendChild(penSug)}
  var hi=-1,items=[];
  var close=function(){penSug.hidden=true;penOpen=false;hi=-1;box.removeAttribute('aria-activedescendant')};
  var pick=function(n){box.value=n;close();box.dispatchEvent(new Event('input',{bubbles:true}))};
  var mark=function(){[].forEach.call(penSug.children,function(c,i){c.classList.toggle('on',i===hi);c.setAttribute('aria-selected',String(i===hi))});if(hi>=0)box.setAttribute('aria-activedescendant','penSug'+hi)};
  var open=function(){
    var all=pens().map(function(p){return p.name}),v=box.value.trim().toLowerCase();
    items=!v||all.some(function(n){return n.toLowerCase()===v})?all:all.filter(function(n){return n.toLowerCase().indexOf(v)>-1});
    if(!items.length||items.length===1&&items[0].toLowerCase()===v){close();return}
    penSug.innerHTML=items.map(function(n,i){return '<div role="option" id="penSug'+i+'">'+esc(n)+'</div>'}).join('');
    [].forEach.call(penSug.children,function(c,i){c.onmousedown=function(e){e.preventDefault();pick(items[i])}});
    var r=box.getBoundingClientRect();penSug.style.left=r.left+'px';penSug.style.top=(r.bottom+2)+'px';penSug.style.width=Math.max(r.width,160)+'px';
    penSug.hidden=false;penOpen=true;hi=-1;mark();
  };
  box.setAttribute('role','combobox');box.setAttribute('aria-controls','penSug');box.setAttribute('aria-autocomplete','list');
  box.addEventListener('focus',open);box.addEventListener('click',open);
  box.addEventListener('input',function(e){if(e.isTrusted)open()});
  box.addEventListener('blur',function(){setTimeout(close,0)});
  box.addEventListener('keydown',function(e){
    if(!penOpen){if(e.key==='ArrowDown'){open();if(penOpen){hi=0;mark();e.preventDefault()}}return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hi=(hi+(e.key==='ArrowDown'?1:-1)+items.length+1)%(items.length+1);if(hi===items.length)hi=-1;mark()}
    else if(e.key==='Enter'&&hi>=0){e.preventDefault();e.stopPropagation();pick(items[hi])}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  });
}
applySigner();
async function profDir(){return join(await appConfigPath(),'profiles')}
async function profPath(id){return join(await profDir(),id+'.'+PROF_EXT)}
function b64(bytes){var s='';for(var i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(s)}
function unb64(t){var s=atob(t),b=new Uint8Array(s.length);for(var i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b}
// The profile file for the active profile, from the settings in use now
async function snapshotProf(){
  var a=activeProf(),settings={};
  PROFILE_KEYS.forEach(function(k){var v=store(k);if(typeof v==='string')settings[k]=v});
  var bg=null;
  try{var d=await bgDir(),f=join(d,'background.jpg');if(store('fountain:bg')==='on'&&await exists(f))bg={info:await readJson(join(d,'background.json'),{}),jpeg:b64(await readBytes(f))}}catch(e){}
  return makeProfileFile({profile:a,settings:settings,dictionary:await centralWords(),background:bg});
}
// Your Dictionary's words as they are now. Until a Binder or screenplay has opened they haven't been read (loadDicts), and the
// start page, where "Writing as" switches profiles, is exactly that moment: read them from where they're kept, so a profile is
// never saved with an empty list (which switching back would then write over the real one).
async function centralWords(){
  if(centralLoaded)return getDict('central');
  if(!native){try{return JSON.parse(store('fountain:dict:central')||'[]')}catch(e){return []}}
  return readJson(join(await appConfigPath(),'dictionary.json'),[]);
}
// Puts a profile's settings in place of the ones in use (then the caller reloads)
async function applyProf(r){
  PROFILE_KEYS.forEach(function(k){try{if(k in r.settings)localStorage.setItem(k,r.settings[k]);else localStorage.removeItem(k)}catch(e){}});
  setDict('central',r.dictionary);await saveDict('central');
  var d=await bgDir();
  if(r.background){await ensureDir(d);await writeBytes(join(d,'background.jpg'),unb64(r.background.jpeg));await writeJson(join(d,'background.json'),r.background.info||{})}
  else store('fountain:bg','off');                                   // (the picture file stays: the next one replaces it)
}
// Back where the writer was once InText reloads, saying whose settings these are now
function reloadAs(name){
  store('fountain:resume',JSON.stringify({b:loose?null:binder||null,p:loose?filePath:null,v:'',prof:name}));
  location.reload();
}
async function switchProf(id){
  var p=profs(),a=activeProf();if(!p||!a||id===a.id)return;
  var to=p.list.find(function(x){return x.id===id});if(!to)return;
  var r=readProfileFile(await readText(await profPath(id)));                  // read first: if it can't be, nothing has changed
  await flush();
  await ensureDir(await profDir());await writeText(await profPath(a.id),await snapshotProf());
  r.profile.name=to.name;r.profile.initials=to.initials;                    // (the list is newer than the file for these)
  await applyProf(r);
  p.active=id;saveProfs(p);reloadAs(to.name);
}
// New Profile…: a name; it starts with the settings in use now (most writers want the same look under a pen name) and no title
// page details, and InText switches to it
async function newProf(){
  var name=await ask({title:'New Profile',message:'Who’s writing? A name, or a pen name.',input:true,value:'',ok:'Create'});
  name=cleanProfName(name);if(!name)return;
  var p=profs(),a=activeProf(),id=newId();
  await flush();await ensureDir(await profDir());await writeText(await profPath(a.id),await snapshotProf());
  p.list.push({id:id,name:name,initials:initialsOf(name)});p.active=id;saveProfs(p);
  store('fountain:newtitlepage','');                                        // its own Credit and Contact, from its first New Screenplay
  store(PEN,JSON.stringify(cleanPenNames([{name:name,def:true}])));          // and its name as its first pen name, the default
  reloadAs(name);
}
async function exportProf(id){
  var a=activeProf(),txt;
  if(id===a.id)txt=await snapshotProf();
  else{var r=readProfileFile(await readText(await profPath(id))),it=profs().list.find(function(x){return x.id===id});
    r.profile.name=it.name;r.profile.initials=it.initials;txt=makeProfileFile(r)}
  var name=fileNameFrom(JSON.parse(txt).profile.name,'')+'.'+PROF_EXT;
  if(!tauri){save(name,txt,'application/json');return}
  var path=await saveAs({name:name,label:'InText profile',ext:PROF_EXT},txt);
  if(path)toast('Exported to '+baseName(path));
}
async function importProf(){
  var f=await pickFile(null,{max:40*1024*1024,what:'profile'});if(!f)return;
  var r=readProfileFile(await f.file.text()),p=profs(),a=activeProf(),same=p.list.find(function(x){return x.id===r.profile.id});
  if(same){
    var c=await ask({title:'Import Profile',message:'“'+same.name+'” is already here'+(same.id===a.id?', and it’s the one in use':'')+'. Replace it with the imported one, or keep both?',choices:[{label:'Keep Both',value:'both'},{label:'Replace',value:'replace',danger:true}]});
    if(!c)return;
    if(c==='both'){r.profile.id=newId();r.profile.name+=' (imported)';same=null}
  }
  await ensureDir(await profDir());
  if(same&&same.id===a.id){                                               // replacing the profile in use: its settings, now
    same.name=r.profile.name;same.initials=r.profile.initials;saveProfs(p);await applyProf(r);reloadAs(same.name);return;
  }
  await writeText(await profPath(r.profile.id),makeProfileFile(r));
  if(same){same.name=r.profile.name;same.initials=r.profile.initials}else p.list.push({id:r.profile.id,name:r.profile.name,initials:r.profile.initials});
  saveProfs(p);renderProfiles();
  var go=await ask({title:'Import Profile',message:'“'+r.profile.name+'” is ready. Switch to it now?',choices:[{label:'Switch',value:'go'}],cancel:'Not Now'});
  if(go)await switchProf(r.profile.id);
}
// Delete…: only a profile not in use (switch first), after asking; its file goes to the Trash, where it can be imported from again
async function deleteProf(id){
  var p=profs(),it=p.list.find(function(x){return x.id===id});if(!it||id===p.active)return;
  var ok=await ask({title:'Delete Profile',message:'Delete “'+it.name+'”? Its file goes to the '+trashName+', from where Import Profile can bring it back.',ok:'Move to '+trashName,danger:true});
  if(!ok)return;
  var f=await profPath(id);if(await exists(f))await removePath(f);
  p.list=p.list.filter(function(x){return x.id!==id});saveProfs(p);renderProfiles();
}
// Settings › Profile
function renderProfiles(){
  var p=profs(),a=activeProf();if(!p||!a)return;
  if(document.activeElement!==$('profName'))$('profName').value=a.name;
  if(document.activeElement!==$('profIni'))$('profIni').value=a.initials;
  $('profSig').textContent='[['+sigText(signerNow())+'like this]]';
  renderPens();renderCommentColors();
  var k=keyText(getKey('addComment'));$('profKey').hidden=!k;$('profKey').querySelector('kbd').textContent=k;   // (as set now in Shortcuts)
  $('profList').innerHTML=p.list.map(function(x){
    var on=x.id===a.id;
    return '<div class="krow" data-id="'+esc(x.id)+'"><span><b>'+esc(x.name)+'</b>'+(on?' <em>· in use</em>':'')+'</span>'+
      (on?'':'<button data-pa="switch">Switch</button>')+'<button data-pa="export">Export…</button>'+(on?'':'<button data-pa="delete">Delete…</button>')+'</div>';
  }).join('');
  $('spProfN').textContent=a.name;
}
// Settings › Profile › Comment Colors: one row per person, for you (the Writing As initials), everyone who signs a comment in the
// open screenplay or note, and anyone you've already chosen a color for. Auto is the color their initials give (colors.js); a
// color chosen here is yours, kept on this device (fountain:commentcolors, {PM:'blue'}), and every comment redraws at once.
var CC_KEY='fountain:commentcolors';
function commentColorMap(){try{var m=JSON.parse(store(CC_KEY)||'{}');return m&&typeof m==='object'?m:{}}catch(e){return {}}}
setCommentColors(commentColorMap());
function renderCommentColors(){
  var map=commentColorMap(),me=String(signerNow()||'').toUpperCase(),seen=[];
  var add=function(k){k=String(k||'').toUpperCase();if(k&&seen.indexOf(k)<0)seen.push(k)};
  add(me);
  // (a leftover "color: blue" from a heading that became another element isn't a person)
  if(view&&fileRel)findComments(view.state.doc.toString(),mdMode).forEach(function(n){if(!/^color\s*:\s*[a-z]+$/i.test(n.text))add(commentInitials(n.text))});
  Object.keys(map).forEach(add);
  $('ccList').innerHTML=seen.length?seen.map(function(k){
    var auto=initialsColor(k,null),now=map[k]&&COLORS.indexOf(map[k])>-1?map[k]:null;
    return '<div class="krow ccrow" role="listitem" data-ini="'+esc(k)+'"><span><b>'+esc(k)+'</b>'+(k===me?' <em>· you</em>':'')+'</span>'+
      '<span class="ccpick" role="radiogroup" aria-label="Comment color for '+esc(k)+'">'+
      '<button data-cc="" role="radio" aria-checked="'+!now+'" title="Automatic: '+COLOR_NAMES[auto]+'" class="ccauto"><span class="csw" data-color="'+auto+'" aria-hidden="true"></span>Auto</button>'+
      COLORS.map(function(c){return '<button data-cc="'+c+'" role="radio" aria-checked="'+(now===c)+'" title="'+COLOR_NAMES[c]+'" aria-label="'+COLOR_NAMES[c]+'"><span class="csw" data-color="'+c+'" aria-hidden="true"></span></button>'}).join('')+
      '</span></div>';
  }).join(''):'<div class="penempty">No signed comments yet. Set your initials under Writing As, and comments you add are signed and colored.</div>';
}
$('ccList').addEventListener('click',function(e){
  var b=e.target.closest('[data-cc]');if(!b)return;
  var k=b.closest('[data-ini]').dataset.ini,map=commentColorMap();
  if(b.dataset.cc)map[k]=b.dataset.cc;else delete map[k];
  store(CC_KEY,JSON.stringify(map));setCommentColors(map);
  if(view)view.dispatch({effects:recolor.of(null)});
  renderCommentColors();
  var again=$('ccList').querySelector('[data-ini="'+k.replace(/"/g,'')+'"] [data-cc="'+b.dataset.cc+'"]');if(again)again.focus();   // (the row was redrawn)
});
// Settings › Profile › Pen Names: edited in place (a working copy, so a row being typed into stays while its name is blank);
// what's kept is the cleaned list (profile.js cleanPenNames). 
var penEdit=null;
function renderPens(){
  penEdit=pens();
  $('penList').innerHTML=penEdit.length?penEdit.map(function(p,i){
    return '<div class="krow penrow" role="listitem" data-i="'+i+'"><label class="pendef"><input type="radio" name="pendef"'+(p.def?' checked':'')+'> Default</label>'+
      '<input class="ain pn" value="'+esc(p.name)+'" aria-label="Pen name" maxlength="60" autocomplete="off">'+
      '<button class="kreset" data-pr aria-label="Remove '+esc(p.name)+'" title="Remove">×</button></div>';
  }).join(''):'<div class="penempty">No pen names yet: Add Pen Name puts the first one here, as the default.</div>';
}
function keepPens(){savePens(penEdit)}
$('penList').addEventListener('input',function(e){
  var row=e.target.closest('[data-i]');if(!row)return;var p=penEdit[+row.dataset.i];
  // (a pen name's initials, kept in the list by older versions, follow its name: they no longer sign anything)
  if(e.target.classList.contains('pn')){p.name=e.target.value;p.initials=initialsOf(p.name)}
  else if(e.target.type==='radio'){penEdit.forEach(function(x,i){x.def=i===+row.dataset.i})}
  keepPens();
});
$('penList').addEventListener('click',function(e){
  var b=e.target.closest('[data-pr]');if(!b)return;
  penEdit.splice(+b.closest('[data-i]').dataset.i,1);keepPens();renderPens();
  var n=$('penList').querySelector('.pn');if(n)n.focus();else $('penAdd').focus();
});
// a name left blank when its box is left is dropped (it was never kept)
$('penList').addEventListener('focusout',function(e){if(e.target.classList.contains('pn')&&!e.target.value.trim())setTimeout(function(){if(!$('penList').contains(document.activeElement)||document.activeElement.closest('[data-i]')!==e.target.closest('[data-i]'))renderPens()},0)});
$('penAdd').onclick=function(){
  penEdit=pens();penEdit.push({name:'',initials:'',def:!penEdit.length});
  var keep=penEdit;renderPens();penEdit=keep;                  // (renderPens reads the kept list; the blank row is added to the view)
  $('penList').innerHTML=(penEdit.length>1?$('penList').innerHTML:'')+'<div class="krow penrow" role="listitem" data-i="'+(penEdit.length-1)+'"><label class="pendef"><input type="radio" name="pendef"'+(penEdit.length===1?' checked':'')+'> Default</label><input class="ain pn" value="" aria-label="Pen name" maxlength="60" autocomplete="off"><button class="kreset" data-pr aria-label="Remove" title="Remove">×</button></div>';
  $('penList').lastChild.querySelector('.pn').focus();
};
$('profList').addEventListener('click',function(e){
  var b=e.target.closest('button[data-pa]');if(!b)return;var id=b.closest('[data-id]').dataset.id;
  ({switch:switchProf,export:exportProf,delete:deleteProf})[b.dataset.pa](id).catch(failed);
});
$('profNew').onclick=function(){newProf().catch(failed)};
$('profImport').onclick=function(){importProf().catch(failed)};
// The name and initials save as they're typed; initials follow the name until the writer types their own
$('profName').addEventListener('input',function(){
  var p=profs(),a=p.list.find(function(x){return x.id===p.active});if(!a)return;
  var follow=!a.initials||a.initials===initialsOf(a.name);
  a.name=cleanProfName(this.value)||a.name;if(follow)a.initials=initialsOf(a.name);
  saveProfs(p);applySigner();renderProfiles();
});
$('profName').addEventListener('blur',function(){var a=activeProf();if(a&&!cleanProfName(this.value))this.value=a.name});   // (a name can't be blank: the one kept comes back)
$('profIni').addEventListener('input',function(){
  var p=profs(),a=p.list.find(function(x){return x.id===p.active});if(!a)return;
  var v=cleanInitials(this.value);if(v!==this.value)this.value=v;
  a.initials=v;saveProfs(p);applySigner();renderProfiles();
});
// Writing as …: the profiles to switch between, and Profiles… for the rest
$('spProf').onclick=function(e){
  var p=profs(),a=activeProf(),r=this.getBoundingClientRect();
  var items=[{header:'Writing as'}].concat(p.list.map(function(x){
    return {label:(x.id===a.id?'✓ ':'')+x.name,run:function(){if(x.id!==a.id)switchProf(x.id).catch(failed)}};
  }),[{sep:1},{label:'Profiles…',run:function(){openLook('profile')}}]);
  showCtx(r.left,r.bottom+4,items);e.stopPropagation();
};
renderProfiles();

/* Keep the layout above the on-screen keyboard */
var vv=window.visualViewport;
// On phones the keyboard shrinks the visual viewport, not the layout viewport. Sizing the page to it keeps the toolbar above the keys.
function fit(){root.style.height=(vv?vv.height:innerHeight)+'px';window.scrollTo(0,0)}
if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
window.addEventListener('resize',fit);fit();



// Downloads work by clicking a temporary link to a Blob URL. The URL is revoked later to free memory.
function save(name,data,type){
  var a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:type}));
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u)},4000);
}
/* Opening replaces the script in one transaction, so Undo brings the old one back */
// Opening a file replaces the whole script in one transaction, so a single Undo restores the old one.
/* ---------- Binder, files and backups ---------- */
// Time the app has been open. Measured from a timestamp (not by counting ticks) so it stays right even if the timer is throttled in the background.
var t0=Date.now();
function fmtTime(ms){var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60,p=function(n){return String(n).padStart(2,'0')};return (h?h+':'+p(m):m)+':'+p(r)}

var native=isNative();
// The installed app (desktop or Android), as opposed to the web app. native is true for both: they have files. Only the installed
// app has its own window, an updater, the system Trash and email attachments, so those check tauri.
var tauri=isTauri(),webApp=isWeb(),server=webApp&&onServer();   // server: the server version, Binders on an InText server (docs/SERVER.md)
var LAST='fountain:last:',RECENT='fountain:recent',EXP='fountain:expanded:';
var binder=null;        // the folder chosen on the splash screen. Scripts are .fountain files anywhere inside it; InText's own files live in binder/.binder
var fileRel=null;       // the open script, relative to the binder and always with "/" separators ("Act 1/Opening.fountain")
var filePath=null;      // the same, as a full path
var autoNamed=false;    // true for scripts the app created ("Untitled"): they are renamed from the title once one is written
var dirty=false;        // something changed since the last write: text, title page or fonts
var lastBackup=null;    // the last text (and styling, see backup) a backup was made of
var tree=[];            // folders and scripts, for the Binder tab
var expanded={};        // which folders are open in that tree
var meta={};            // the title page (Title, Credit, Author, Draft date ...). Kept out of the editor; written back at the top of the file
var saveT,renameT;
var diskText='';        // the text of the script file as we last read or wrote it: if the file differs later, someone else changed it
var fileEol='\n';       // line endings of the file as opened, so saving doesn't silently convert a Windows file
var moving=false;       // true while a rename or move is under way: the open file is briefly at neither name (see flush)
var ioBusy=false;       // true while we are writing, so the "changed outside InText" check never mistakes our own save for someone else's
var metaBlocks=[];      // title page keys whose value sits on the lines below the key, kept that way when saving
// The title page as it was read (splitMeta's orig): fields that haven't changed are written back exactly as they were (joinMeta)
var metaOrig=null;
// Takes in a title page as splitMeta read it. (Its fields are compared before liftSubtitle: a title over two lines that
// becomes Title and Subtitle is a change, written as such on the next save.)
function takeMeta(s){meta=liftSubtitle(s.meta);metaBlocks=s.blocks||[];metaOrig=s.orig||null}
var wraps={};           // emphasis wrapper ("**") around each title page field, shown in the header without the asterisks
var loose=false;        // the open screenplay isn't in a binder (opened or created from the splash screen); binder is then just its folder
var centralBinder=null; // <app config>/.binder: InText's files for loose screenplays
var mdMode=false;       // the open file is a Markdown / text note, edited in the Markdown variant of the editor
var images={};          // pictures: name -> {width in inches, px:[w,h]}, kept in .binder/images.json
var imgUrls={};         // name -> blob URL once the file has been read ('' when it is missing)
var pdfImgInfo={};      // picture data prepared for the PDF export and its preview (see pdfImages)
var pdfFontInfo={fonts:{},data:{},missing:[]};   // custom fonts prepared for the PDF (see pdfFonts)
var dictBase={binder:new Set(),central:new Set()},dictGone={binder:new Set(),central:new Set()};   // for merging dictionary edits (see saveDict)

function failed(e){toast((e&&e.message)||String(e),6000)}
// Local date and time safe for file names (no colons, which Windows forbids): 2026-12-07 14-30-05
function stamp(){var d=new Date(),p=function(n){return String(n).padStart(2,'0')};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+'-'+p(d.getMinutes())+'-'+p(d.getSeconds())}
// Characters no OS accepts in a file name taken out, and any dots or spaces it starts with: a name like ".hidden" makes a
// hidden file, which the Binder (like the Finder) doesn't list, so the screenplay would vanish and the Binder check would
// then take its backups for leftovers
function cleanName(s){return s.replace(/[<>:"\/\\|?*\x00-\x1f]+/g,'').trim().replace(/^[.\s]+/,'')}
// A screenplay's file name from its title page: "Title - Subtitle" (as the header shows it), each as one line of plain text
// (emphasis markers off). Only the name is cleaned, never the title page itself: the characters no system accepts in a name
// (< > : " / \ | ? * and control characters) are taken out, spaces closed up, and a name may not end in a dot or a space or be
// one of Windows' device names (CON, NUL, COM1 ...), which get an underscore. Kept to 120 characters, well inside every
// system's limit. Nothing usable left: "Untitled".
function fileNameFrom(title,subtitle){
  var n=[oneLine(title),oneLine(subtitle)].filter(Boolean).join(' - ');
  n=cleanName(n).replace(/\s+/g,' ').slice(0,120).replace(/[. ]+$/,'').trim();
  if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(n))n+='_';
  return n||'Untitled';
}

/* --- title page (kept outside the editor) --- */
// Keys are matched ignoring case, so a file that says "title:" or "Draft Date:" is edited in place instead of duplicated.
// The key a field is written under: the file's own spelling of it (any capitalization), else another name for it the file uses
// ("Writer" for Author, "E-mail" for Contact, "Written by" for Author), so editing changes that line instead of adding a second.
function mkey(k){
  var l=k.toLowerCase(),x=Object.keys(meta).filter(function(x){return x.toLowerCase()===l})[0];if(x)return x;
  return synKeys(k)[0]||k;
}
// The keys written under other names for a field (E-mail and Phone for Contact), when the file has none under its own name
function synKeys(k){
  var l=k.toLowerCase();if(l==='credit')return [];                   // ("Written by: Paul" is the author's line, not the credit's)
  var ks=Object.keys(meta);if(ks.some(function(x){return x.toLowerCase()===l}))return [];
  return ks.filter(function(x){var c=canonKey(x);return c&&c.how!=='same'&&c.key.toLowerCase()===l});
}
function mget(k){var key=mkey(k);return key in meta&&synKeys(k).length<2?meta[key]||'':canonMeta(meta)[k.toLowerCase()]||''}   // ("Written by" as the Credit, from "Written by: Paul")
// The usual order of a title page. A field added later is slotted into this order, so the file reads naturally.
var ORDER=['title','subtitle','episode','episode title','credit','author','authors','source','draft date','contact','copyright','notes'];
function mset(k,v){
  var key=mkey(k),syn=synKeys(k);
  // a field written under several other names (E-mail, Phone): edited as one, it's kept under the first, the rest emptied
  // (and so left out when saving)
  if(syn.length>1)syn.slice(1).forEach(function(x){meta[x]=''});
  if(key in meta||!v){if(key in meta)meta[key]=v;return}
  var at=ORDER.indexOf(key.toLowerCase()),o={},done=at<0;
  Object.keys(meta).forEach(function(x){if(!done&&ORDER.indexOf(x.toLowerCase())>at){o[key]=v;done=true}o[x]=meta[x]});
  if(!(key in o))o[key]=v;
  meta=o;
}
function lowerMeta(){return canonMeta(meta)}                // (for printing: other names for a field count as it)
function composeText(){
  if(mdMode)return view.state.doc.toString();                // notes have no title page
  var d=view.state.doc.toString(),p=getPreamble(view);
  // text above the title page, folded in the editor: it stays at the very top of the file, with the title page under it
  if(p)return d.slice(0,p).replace(/\n*$/,'\n')+joinMeta(meta,d.slice(p).replace(/^\n+/,''),metaBlocks,metaOrig);
  return joinMeta(meta,d,metaBlocks,metaOrig);
}
// The screenplay as other apps should get it (Final Draft export): without the text above the title page
function scriptText(){var p=getPreamble(view);return p&&!mdMode?joinMeta(meta,view.state.doc.toString().slice(p).replace(/^\n+/,''),metaBlocks):composeText()}
// Fountain allows "Authors:" too; use whichever the file already has
function tpKey(k){return k==='Author'&&!Object.keys(meta).some(function(x){return x.toLowerCase()==='author'})&&Object.keys(meta).some(function(x){return x.toLowerCase()==='authors'})?mkey('Authors'):k}   // (mget and mset find the file's own key for it, other names included)
// A value as one line of plain text: emphasis markers off each line, lines joined by a space (for the header and file names)
function oneLine(v){return String(v||'').split('\n').map(function(l){return plain(l.trim()).text}).filter(Boolean).join(' ')}

/* --- the title page panel --- */
// The header shows the title (and credit + author) as a box; clicking it opens this panel with every title page field.
// [field, textarea (several lines allowed) or not, placeholder]. Subtitle sits right under Title. The title is one line;
// anything more goes in the subtitle (see liftSubtitle), which may run to several lines.
var TPF=[['Title',false,'Untitled'],['Subtitle',true,''],['Credit',false,'Written by'],['Author',false,'Your name'],['Source',false,'Based on the novel by …'],
  ['Contact',true,'Email, phone, agent'],['Copyright',false,'© '+new Date().getFullYear()+' …'],['Notes',true,'']];
// In a Series Binder a screenplay is an episode: Episode (its number) and Episode Title take Subtitle's place (episode.js).
var EPF=[[EP,false,'101'],[EPT,false,'Pilot']];
function isSeries(){return !!binder&&!loose&&binderKinds[binder]==='series'}
function tpFields(series){var i=TPF.findIndex(function(f){return f[0]==='Subtitle'});return series?TPF.slice(0,i).concat(EPF,TPF.slice(i+1)):TPF}
// What the header and file names put after the title: the Subtitle, or in a Series the episode title
function subOf(get){return get('Subtitle')||get(EPT)}
/* --- the title page, drawn above the script --- */
// The title page as it will print, laid out like the PDF's (title, subtitle, credit, author and source in the upper middle;
// contact and copyright bottom left; notes and the draft date bottom right), on a page of its own above the script. Clicking it
// opens the title page panel. Hidden with Appearance > Title page, in Focus mode, and for notes (they have no title page).
var showTp=store('fountain:titlepage')!=='off';
function tpLine(v,upper){
  // one value, line by line, with its emphasis wrapper (**bold**, *italic*, _underline_) turned into styling
  return String(v||'').split('\n').filter(function(l){return l.trim()}).map(function(l){
    var p=plain(l.trim()),w=p.wrap,st=(w.indexOf('**')>-1?'font-weight:700;':'')+((w.split('*').length-1)%2?'font-style:italic;':'')+(w.indexOf('_')>-1?'text-decoration:underline;':'');
    return '<div'+(st?' style="'+st+'"':'')+'>'+esc(upper?p.text.toUpperCase():p.text)+'</div>';
  }).join('');
}
// The title page above the script, laid out the way it prints (made once, then refreshed whenever a field changes). Click it
// to edit it.
function renderTitlePage(){
  var el=$('tpage');
  if(!el){el=document.createElement('div');el.id='tpage';el.title='Click to edit the title page';ed.insertBefore(el,ed.firstChild);el.onclick=openTitlePanel}
  var t=mget('Title'),au=mget(tpKey('Author')),dd=mget('Draft date')?draftDateLike(mget('Draft date'),new Date()):'';
  var mid=(t?'<div class="tp-title">'+tpLine(t,true)+'</div>':'<div class="tp-title tp-ph">UNTITLED</div>')
    +(mget('Subtitle')?'<div class="tp-gap1">'+tpLine(mget('Subtitle'))+'</div>':'')
    +(episodeLines(meta).length?'<div class="tp-gap1">'+episodeLines(meta).map(function(l){return tpLine(l)}).join('')+'</div>':'')   // "Pilot", then Episode 102
    +(mget('Credit')?'<div class="tp-gap2">'+tpLine(mget('Credit'))+'</div>':'')
    +(au?'<div class="tp-gap1">'+tpLine(au)+'</div>':'')
    +(mget('Source')?'<div class="tp-gap2">'+tpLine(mget('Source'))+'</div>':'')
    +(!t&&!au?'<div class="tp-gap2 tp-ph">'+(touchFirst()?'Tap':'Click')+' to add a title page</div>':'');
  var left=tpLine(mget('Contact'))+(mget('Copyright')?'<div class="tp-gap1">'+tpLine(mget('Copyright'))+'</div>':'');
  var right=tpLine(mget('Notes'))+(dd?'<div'+(mget('Notes')?' class="tp-gap1"':'')+'>'+esc(dd)+'</div>':'');
  el.innerHTML='<div class="tp-mid">'+mid+'</div><div class="tp-foot"><div class="tp-l">'+left+'</div><div class="tp-r">'+right+'</div></div>';
  el.hidden=!showTp||mdMode;
}
// Scene numbers in the editor's margins (Appearance > Scene numbers), as the PDF prints them when its option is on. The numbers
// are always on the scene heading lines (editor.js); this class shows them. Remembered on this device.
var sceneNums=store('fountain:scenenums')==='on';
// Settings › View › Show Force Flags (editor.js setShowFlags): kept on this device; off unless chosen
// Settings › Theme › Colors (style.css .nocolors and .cb, colors.js). Show Colors off sets aside every color given to cards,
// scenes, comment signers and text, leaving the accent (the choices stay, for when it's on again); Color-Blind Mode gives each
// color a symbol and a palette made to stay apart with color blindness. Both belong to the profile, like the theme.
var colorsOn=store('fountain:colors')!=='off',cbMode=store('fountain:cbmode')==='on';
function setColorsOn(on){colorsOn=on;store('fountain:colors',on?'on':'off');root.classList.toggle('nocolors',!on);$('colS').textContent=on?'On':'Off';syncSwitches()}
function setCbMode(on){cbMode=on;store('fountain:cbmode',on?'on':'off');root.classList.toggle('cb',on);$('cbS').textContent=on?'On':'Off';syncSwitches()}
var flagsShown=store('fountain:showflags')==='on';
function setFlagsShown(on){flagsShown=on;store('fountain:showflags',on?'on':'off');$('flgS').textContent=on?'On':'Off';if(view)setShowFlags(view,on);syncSwitches()}
function setSceneNums(on){sceneNums=on;store('fountain:scenenums',on?'on':'off');body.classList.toggle('sn-on',on);$('snS').textContent=on?'On':'Off'}
function setShowTp(on){
  showTp=on;store('fountain:titlepage',on?'on':'off');$('tpgS').textContent=on?'On':'Off';renderTitlePage();
  window.dispatchEvent(new Event('resize'));               // the script moved: the margin comments re-measure
}
function setMetaInputs(){
  var t=oneLine(mget('Title')),sub=oneLine(subOf(mget)),by=[oneLine(mget('Credit')),authorsShown(mget(tpKey('Author')))].filter(Boolean).join(' ');   // (names on lines of their own: Paul Moore & Jane Roe)
  $('tTitle').textContent=(t||'Untitled')+(sub?' - '+sub:'');$('tTitle').classList.toggle('ph',!t);   // "Title - Subtitle"
  $('tBy').textContent=by||'Add title page…';
  showDraft();                                                     // a title page added or emptied shows or hides the draft box
  $('ttlBox').title=(t||'Untitled')+(sub?' - '+sub:'')+'\nClick to edit the title page';
  renderTitlePage();
}
// The title page panel's fields: the usual ones in their usual order, then any other keys the file already has, so nothing in
// the file is hidden from the writer
function fillTitlePanel(){
  wraps={};
  var fields=tpFields(isSeries()),known=fields.map(function(f){return f[0].toLowerCase()}).concat(['authors','draft date']);
  // any other fields the file already has stay editable too
  var extra=Object.keys(meta).filter(function(x){var c=canonKey(x);return known.indexOf(x.toLowerCase())<0&&!(c&&c.how!=='same')}).map(function(x){return [x,/\n/.test(meta[x]),'']});
  $('tpF').innerHTML=fields.concat(extra).map(function(f){
    var k=f[0],v=mget(tpKey(k)),p=v.indexOf('\n')>-1?{text:v,wrap:''}:plain(v);wraps[k]=p.wrap;
    var a=' data-k="'+esc(k)+'" placeholder="'+esc(f[2])+'" autocomplete="off"';
    var box=f[1]?'<textarea rows="'+Math.max(1,p.text.split('\n').length)+'"'+a+'>'+esc(p.text)+'</textarea>':'<input'+a+' value="'+esc(p.text)+'">';
    // a screenplay with no title yet (an Untitled one InText started) gets Give me a dumb idea, as New Screenplay has it
    if(k==='Title'&&!p.text.trim())box='<span class="nstitle">'+box+'<button type="button" id="tpDumb" title="Two words at random from your spelling dictionaries">Give me a dumb idea</button></span>';
    return '<label><span>'+esc(k)+'</span>'+box+'</label>';
  }).join('');
  var b=$('tpDumb'),t=$('tpF').querySelector('[data-k="Title"]');
  // its idea goes in as if typed, so the title page, the header and the file name follow it as they do typing
  tpDumb=b&&t?dumbIdea(t,b,function(){t.dispatchEvent(new Event('input',{bubbles:true}))}):null;
  // Author offers the pen names (penPicker), and Copyright follows it while it still names the old author (followCopyright)
  // (the line as written: an <input> drops the line breaks of an Authors: block, one name per line)
  var au=$('tpF').querySelector('[data-k="Author"]'),auRaw=mget(tpKey('Author'));if(au){penPicker(au);tpAuthorWas=auRaw;au.value=splitAuthors(auRaw).main||au.value}
  // co-authors: Author shows the writer's own name, Co-Authors the rest; a change to either rewrites the one Author line.
  // (First, so "Add … to my pen names" sees only the writer's own name.)
  tpCo=au?coAuthors(au,auRaw,function(){au.dispatchEvent(new Event('input',{bubbles:true}))},styleExtra.authors):null;
  tpPenAdd=au?penAddBox(au):null;
}
var tpCo=null;                                                // the title page panel's co-authors, while it's open
// A screenplay's co-author list, kept in its .binder styles file ({line, names}) when the Author line alone would read back
// differently (a name with "and" or & in it); dropped when it wouldn't. The line is the Author line as written to the file.
function rememberAuthors(names){
  if(names.length>1&&authorsNeedMemory(names))styleExtra.authors={line:mget(tpKey('Author')),names:names};
  else delete styleExtra.authors;
}
var tpPenAdd=null;                                            // the title page panel's "Add … to my pen names", while it's open
var tpAuthorWas='';
var tpDumb=null;                                              // the title page panel's Give me a dumb idea, while it has one
// Opens the title page panel under the title box in the header
function openTitlePanel(){
  closeMenu();fillTitlePanel();
  var r=$('ttlBox').getBoundingClientRect(),tp=$('tp');
  // the panel opens centered under the title box (kept inside the window on narrow screens)
  var pw=Math.min(340,innerWidth-20);
  tp.style.top=Math.round(r.bottom+6)+'px';tp.style.right='auto';tp.style.left=Math.max(10,Math.min(Math.round((r.left+r.right)/2-pw/2),innerWidth-pw-10))+'px';
  tp.hidden=false;$('ttlBox').setAttribute('aria-expanded','true');
  var first=tp.querySelector('[data-k]');if(first)first.focus();
}
function closeTitlePanel(){if(!$('tp').hidden&&tpPenAdd)tpPenAdd.commit();$('tp').hidden=true;$('ttlBox').setAttribute('aria-expanded','false')}
$('ttlBox').addEventListener('click',function(e){e.stopPropagation();if($('tp').hidden)openTitlePanel();else closeTitlePanel()});
document.addEventListener('mousedown',function(e){if(!$('tp').hidden&&!$('tp').contains(e.target)&&!$('ttlBox').contains(e.target)&&!(e.target.closest&&e.target.closest('#penSug')))closeTitlePanel()});   // (a pen name picked from the Author list is inside, in effect)
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('tp').hidden){closeTitlePanel();$('ttlBox').focus()}});
$('tpF').addEventListener('input',function(e){
  var f=e.target,k=f.dataset.k;if(!k)return;
  if(f.tagName==='TEXTAREA'){f.style.height='auto';f.style.height=f.scrollHeight+'px'}      // grow with the text
  if(k==='Title'&&tpDumb)tpDumb.sync();
  var w=wraps[k]||'',v=k==='Author'&&tpCo?tpCo.value():f.value;                  // (Author: everyone, with co-authors)
  mset(tpKey(k),v&&w?w+v+w.split('').reverse().join(''):v);       // a remembered wrapper goes back around the text; "_**" closes as "**_"
  // Fountain's convention: an author comes with a credit line, "Written by" unless the writer chose another
  if(k==='Author'&&v&&!mget('Credit')){mset('Credit','Written by');var c=$('tpF').querySelector('[data-k="Credit"]');if(c)c.value='Written by'}
  // (only a copyright line that's there: one isn't added to a screenplay that has none)
  // An empty Author is skipped, and the last name kept: clearing the box to retype a name would otherwise empty the
  // copyright line, and the new name would then find nothing to follow
  if(k==='Author'&&v.trim()){var cp=$('tpF').querySelector('[data-k="Copyright"]'),nc=cp&&cp.value.trim()?followCopyright(cp.value,tpAuthorWas,v):null;
    if(nc!=null){cp.value=nc;mset('Copyright',nc)}tpAuthorWas=v}
  if(k==='Author'&&tpCo)rememberAuthors(tpCo.names());
  setMetaInputs();queueSave();
  if(native){clearTimeout(renameT);renameT=setTimeout(function(){maybeRename().catch(function(){})},20000)}
});
// Today, written the way the file already writes dates. Only on a screenplay that has a title page: one without was left
// that way on purpose, and a lone "Draft date:" would give it a title page (above any custom-field lines it starts with)
// A Draft date left alone after every other field was emptied isn't a title page: it goes too, instead of keeping one alive.
function hasTitlePage(){return Object.keys(meta).some(function(k){return k.toLowerCase()!=='draft date'&&String(meta[k]).trim()!==''})}
function stampDraft(){if(hasTitlePage())mset('Draft date',draftDateLike(mget('Draft date'),new Date()));else if(mget('Draft date'))mset('Draft date','')}
// the corner box over the page, and the same line under the Infodrawer stats (used instead on phones, where the box would cover the text)
// Empty (so hidden) on a screenplay with no title page: saving doesn't stamp a date there, so the box would show one that isn't saved
function showDraft(){$('draft').textContent=$('stDraft').textContent=hasTitlePage()?'Draft · '+draftDateLike(mget('Draft date'),new Date()):''}
// The same text used for PDFs, with the draft date brought up to today
function pdfItems(){
  stampDraft();var it=items.slice();it.meta=lowerMeta();
  // the folded text above the title page isn't part of the screenplay, so it doesn't print (its lines count as notes)
  var p=getPreamble(view);if(p&&!mdMode){var n=view.state.doc.lineAt(Math.max(0,p-1)).number;for(var k=0;k<n&&k<it.length;k++)it[k]=Object.assign({},it[k],{type:'note'})}
  return it;
}

// File name for exports and (in a browser) downloads
function docName(){return cleanName(oneLine(mget('Title'))).replace(/\s+/g,'-')||'screenplay'}
var NOTE=/\.(md|markdown|txt)$/i,SCRIPTX=/\.(fountain|md|markdown|txt)$/i;     // .md / .markdown / .txt open as notes
function isNoteName(n){return NOTE.test(n||'')}
function extOf(n){return (String(n).match(/\.[^.\/]+$/)||[''])[0]}
function scriptBase(){return fileRel?baseName(fileRel).replace(SCRIPTX,''):docName()}
// Switch the page between the screenplay editor and the Markdown note editor: classes for the CSS, and the drawer's first tab.
function applyMode(note){
  mdMode=!!note;ed.classList.toggle('md',mdMode);body.classList.toggle('md-mode',mdMode);
  var c=document.querySelector('.tabs [data-t="c"]'),sc=document.querySelector('.tabs [data-t="s"]');
  if(c)c.hidden=mdMode;if(sc)sc.textContent=mdMode?'Outline':'Scenes';
  if(mdMode&&tab==='c')tab='s';
  if($('tpage'))$('tpage').hidden=!showTp||mdMode;
}

/* --- paths inside the binder --- */
function absPath(rel){return rel?rel.split('/').reduce(join,binder):binder}
function dirOf(rel){return rel.split('/').slice(0,-1).join('/')}
function flatRels(nodes){var o=[];nodes.forEach(function(n){o=o.concat(n.dir?flatRels(n.children):[n.rel])});return o}
function dirRels(nodes){var o=[];nodes.forEach(function(n){if(n.dir)o=o.concat([n.rel],dirRels(n.children))});return o}
// Font marks are stored per script in .binder/styles, named after the script's path
// Where InText's own files are: <binder>/.binder, or, for a loose screenplay (one that isn't in any binder), the central .binder in
// the app's configuration folder.
function bpath(sub){var base=loose?centralBinder:absPath('.binder');return sub?sub.split('/').reduce(join,base):base}
// Style files are named after the script's path in its binder. Loose files can come from anywhere, so their full path is used instead
// (two loose "Draft.fountain" files in different folders must not share one).
function styleKey(rel){return loose?absPath(rel).replace(/[\\\/:]+/g,'__').replace(/^_+/,''):rel.replace(/\//g,'__')}
function styleFile(rel){return bpath('styles/'+styleKey(rel)+'.json')}
// "Name.fountain", or "Name 2.fountain" ... if that exists in that folder; nothing is ever overwritten
async function uniqueRel(dir,base,ext){
  var n=1,rel;ext=ext||'.fountain';
  do{rel=(dir?dir+'/':'')+base+(n>1?' '+n:'')+ext;n++}while(await exists(absPath(rel)));
  return rel;
}

/* --- autosave --- */
// Called after every change (text, title page or fonts). Native: write the script about a second after typing stops.
// Browser: keep it in localStorage. Either way the Draft date is stamped at the moment of saving.
function queueSave(){
  dirty=true;clearTimeout(saveT);
  if(native){
    clearTimeout(journalT);journalT=setTimeout(journal,400);
    saveT=setTimeout(function(){flush().catch(saveFailedNow)},800);
  }
  else saveT=setTimeout(saveInBrowser,400);
}
// A browser too old for files (no Binders) keeps the screenplay in its small settings storage (about 5 MB, shared with InText's
// settings). If that's full the save fails: InText makes room by letting go of settings it no longer needs (pruneStore) and
// tries again, and if it still can't, says so once, plainly, rather than losing the writing without a word.
var browserFullSaid=false;
function storeTry(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function saveInBrowser(){
  if(!mdMode)stampDraft();
  var t=composeText(),okS=storeTry(KEY,t);
  if(!okS){pruneStore();okS=storeTry(KEY,t)}
  storeTry(KEY+':mode',mdMode?'md':'fountain');
  if(okS)browserFullSaid=false;
  else if(!browserFullSaid){browserFullSaid=true;toast('This browser’s storage is full, so this screenplay isn’t being saved. Export it now (the ⋯ menu › Export…) to keep a copy.',15000)}
}
// Settings kept for files and Binders InText no longer knows (not on the Shelf, not recent): which scenes were folded, which
// folders open, the file used last, the Old Drafts choice. They pile up over years; this lets them go. Run when a save in the
// browser runs out of room, and when the start page shows.
function pruneStore(){
  try{
    var known=shelfAll().concat(recents()).concat(binder&&!loose?[binder]:[]).concat(filePath?[filePath]:[]);
    var under=function(p){return known.some(function(b){return p===b||p.indexOf(b+'/')===0||p.indexOf(b+'\\')===0})};
    var pre=['fountain:folds:',LAST,EXP,'fountain:keepdrafts:'],gone=[];
    for(var i=0;i<localStorage.length;i++){
      var k=localStorage.key(i),pf=pre.filter(function(x){return k.indexOf(x)===0})[0];
      if(pf&&k!=='fountain:folds:browser'&&!under(k.slice(pf.length)))gone.push(k);
    }
    gone.forEach(function(k){localStorage.removeItem(k)});
    return gone.length;
  }catch(e){return 0}
}
/* --- never losing the last few seconds ---
   The journal: while there are unsaved changes, a copy of the whole text sits in the app's own storage (localStorage), keyed by
   the file's path, and is cleared once the file is saved. If InText is closed or killed before it could save (a crash, a power
   cut, a full disk), the next time that file opens InText finds the copy and offers it back. */
var journalT,retryT,saveFailed=false;
function journalKey(p){return 'fountain:unsaved:'+(p||filePath)}
function journal(){if(native&&filePath&&dirty)store(journalKey(),JSON.stringify({t:composeText(),at:Date.now()}))}
function clearJournal(p){if(store(journalKey(p)))store(journalKey(p),'')}
// A save that fails (full disk, the folder went away, no permission) is said once, clearly, and tried again every 15 seconds; the
// journal keeps the text meanwhile. When a save works again, it says so.
function saveFailedNow(e){
  journal();
  if(!saveFailed)toast('Couldn’t save: '+((e&&e.message)||e)+'. InText keeps a copy of your text and keeps trying.',15000);
  saveFailed=true;
  clearTimeout(retryT);retryT=setTimeout(function(){flush().catch(saveFailedNow)},15000);
}
function savedOk(){clearTimeout(retryT);if(saveFailed){saveFailed=false;toast('Saved',2500)}}
// Opening a file: is there a journal copy from a session that ended before it could save?
async function checkUnsaved(p,disk){
  var j=null;try{j=JSON.parse(store(journalKey(p))||'null')}catch(e){}
  if(!j||typeof j.t!=='string')return;
  var norm=function(s){return s.replace(/\r\n?/g,'\n')};
  if(norm(j.t)===norm(disk)){clearJournal(p);return}
  var name=baseName(p),when=new Date(j.at||Date.now()).toLocaleString();
  var c=await ask({title:'Unsaved changes found',message:'InText closed before it could save your last changes to “'+name+'” ('+when+'). What would you like to do?',choices:[
    {label:'Restore my unsaved changes',value:'restore'},
    {label:'Keep the file as it is (the unsaved text is kept in Backups)',value:'keep'}]});
  if(p!==filePath)return;                                      // another file was opened meanwhile: ask again next time
  if(c==='restore'){
    var s=isNoteName(fileRel)?{meta:{},blocks:[],body:norm(j.t)}:splitMeta(norm(j.t));
    if(!mdMode){takeMeta(s);setMetaInputs()}
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:s.body}});    // one change, so Undo takes it back
    queueSave();toast('Restored your unsaved changes',3000);
  }else if(c==='keep'){
    var dir=bpath('backups');await ensureDir(dir);
    // named like any backup (backupName), so Compare With a Backup lists it and the structure audit knows whose it is. It used
    // to say "unsaved" in its name, which neither of them understood (both still read those older names: diff.js, audit.js).
    await writeText(join(dir,backupName(fileRel)),j.t);
    clearJournal(p);toast('Kept the unsaved text in Backups (Compare With a Backup can show it)',4000);
  }
}
// Saves now (autosave calls this a second after typing stops; switching files, closing and exporting call it first so nothing
// is lost). It never overwrites a change someone else made to the file: see resolveConflict.
async function flush(){
  await flushCard().catch(failed);                          // a card open beside the screenplay saves with it
  clearTimeout(saveT);
  if(!native||!filePath||!dirty)return;
  if(moving){saveT=setTimeout(function(){flush().catch(failed)},500);return}   // mid-rename: saved once it has its new name
  dirty=false;                                              // cleared first: anything typed during the write marks it dirty again
  ioBusy=true;
  try{
    // Shared binders (Dropbox, iCloud, Syncthing...): if the file differs from what we last read or wrote, someone else saved it.
    // Never overwrite that silently.
    if(await exists(filePath)){
      var disk=await readText(filePath);
      if(disk!==diskText&&!(await resolveConflict(disk)))return;
    }
    // Gone: deleted, renamed or moved outside InText (the Finder, Explorer, a sync service). Writing it now would quietly bring
    // a deleted file back, or leave a second copy under the old name. Asked first (resolveMissing).
    else if(!missingOk&&!(await resolveMissing()))return;
    missingOk=false;                                        // (an answer covers this one save; gone again later, asked again)
    if(!mdMode)stampDraft();
    var text=composeText();
    if(fileEol!=='\n')text=text.replace(/\n/g,fileEol);
    await writeText(filePath,text);diskText=text;
    await saveStyles();                                     // (notes too: their text colors)
    if(!dirty)clearJournal();                               // saved, and nothing new typed during the write
    savedOk();
  }catch(e){dirty=true;journal();throw e}finally{ioBusy=false}
  if(!mdMode)showDraft();
}
// The open file is no longer where InText opened it: deleted, renamed or moved outside InText. Asked once, with the text still
// on the Writing Desk: put it back where it was, or close it (its text is kept in Backups first, so closing loses nothing).
// Cancelling keeps it open and unsaved, and asks again at the next save. Returns true when the save may go ahead.
var missingAsking=false,missingOk=false;                     // missingOk: "Save it again" was chosen, for the save that follows
async function resolveMissing(){
  if(missingAsking)return false;missingAsking=true;
  try{
    var kind=mdMode?'note':'screenplay',name=baseName(fileRel||filePath||'');
    var choice=await ask({title:'This '+kind+' was moved or deleted',message:'“'+name+'” isn’t where InText opened it any more: it was deleted, renamed or moved outside InText. The text is still here.',choices:[
      {label:'Save it again where it was',value:'save'},
      {label:'Close it (a copy goes to Backups)',value:'close'}]});
    if(choice==='save'){dirty=true;missingOk=true;return true}
    if(choice==='close'){await closeGone();return false}
    dirty=true;return false;                                   // (cancelled: still unsaved, asked again next time)
  }finally{missingAsking=false}
}
// Closes a file that's gone, after keeping its text in Backups, and opens another one (or the Shelf for a loose screenplay)
async function closeGone(){
  try{await ensureDir(bpath('backups'));await writeText(join(bpath('backups'),backupName(fileRel)),composeText())}catch(e){}
  clearTimeout(saveT);clearTimeout(renameT);dirty=false;clearJournal();fileRel=filePath=null;
  tree=await scanTree();
  if(loose){showSplash();return}
  var all=flatRels(tree);if(all.length)await openScript(all[0]);else{await newScriptIn('');offerTitlePage(fileRel)}
}
// The file changed on disk while we hold unsaved edits. Three ways out; cancelling keeps the edits and asks again at the next save.
async function resolveConflict(disk){
  var choice=await ask({title:'This '+(mdMode?'note':'screenplay')+' changed outside InText',message:'Another app, person or sync service saved a different version. Which should win?',choices:[
    {label:'Keep my version (replace theirs)',value:'mine'},
    {label:'Use the version on disk (discard my unsaved changes)',value:'theirs'},
    {label:'Keep both (save mine as a separate copy)',value:'both'}]});
  if(choice==='mine')return true;
  if(choice==='theirs'){reloadFrom(disk);return false}
  if(choice==='both'){
    var rel=await uniqueRel(dirOf(fileRel),scriptBase()+' (my version '+stamp()+')',extOf(fileRel));
    await writeText(absPath(rel),composeText());
    reloadFrom(disk);tree=await scanTree();renderDrawer();
    toast('Your version was saved as “'+baseName(rel)+'”',5000);
    return false;
  }
  dirty=true;return false;
}
// Show the on-disk text in the editor, keeping the caret where it was.
function reloadFrom(disk){
  clearJournal();                                           // the version on disk was chosen (or nothing was unsaved)
  var pos=view.state.selection.main.head,moved=caretMoved;
  setScript(fileRel,disk,autoNamed);
  view.dispatch({selection:{anchor:Math.min(pos,view.state.doc.length)}});caretMoved=moved;   // a reload isn't you moving the caret
}
// Run when the window regains focus and every few seconds: pick up changes made outside InText (a collaborator's sync, another editor).
// With unsaved edits nothing happens here; flush() notices the difference at the next save and asks.
async function checkExternal(){
  if(!native||!filePath||dirty||ioBusy||moving)return;
  if(!(await exists(filePath))){if(await resolveMissing())await flush();return}     // gone while InText was in the background (saved at once if asked)
  var disk=await readText(filePath);
  if(disk!==diskText&&!dirty&&!ioBusy){reloadFrom(disk);toast('Updated: this '+(mdMode?'note':'screenplay')+' was changed outside InText',4000)}
}
// Scripts the app created are named from their title. This waits for a pause in typing (a title is written letter by letter,
// and renaming on every letter would be silly), never overwrites an existing file, and leaves files you named yourself alone.
async function maybeRename(){
  if(!native||!autoNamed||!filePath||mdMode||!mget('Title'))return;
  await flush();
  var want=fileNameFrom(mget('Title'),subOf(mget));     // (the same name New Screenplay gives it)
  if(!want||want===scriptBase())return;
  var nrel=(dirOf(fileRel)?dirOf(fileRel)+'/':'')+want+'.fountain';
  if(!caseOnly(fileRel,nrel)&&await exists(absPath(nrel)))return;
  await movePath(fileRel,nrel,false);
}
/* --- backups --- */
// How often the timed copy is made: Settings › Saving (30 minutes unless chosen; kept on this device)
var BK_MINS=[5,10,15,30,45,60],BK_EVERY='fountain:backupmin',bkTimer=null;
function backupMinutes(){var m=+store(BK_EVERY);return BK_MINS.indexOf(m)>-1?m:30}
function scheduleBackups(){clearInterval(bkTimer);bkTimer=setInterval(function(){backup().catch(function(){})},backupMinutes()*60*1000)}

// A timecoded copy in <binder>/.binder/backups, only when the text changed since the last one. Autosave overwrites the script
// itself, so these copies are the only way back to an earlier version.
// The one place a backup's name is made: "<path, folders joined with ' - '> <YYYY-MM-DD HH-MM-SS><ext>" (diff.js backupTime and
// audit.js backupOwner read it back)
function backupName(rel){return backupBaseOf(rel)+' '+stamp()+extOf(rel)}
// orig: the file exactly as it was read, for the backup made as it opens. A backup is otherwise what InText has understood of
// it; if InText ever misread something, that first backup still holds every line of the file as it was.
async function backup(orig){
  if(!native||!binder||!filePath)return;
  var t=orig!=null?orig:composeText(),st=styleNow();
  if(orig!=null?!orig.trim():!view.state.doc.length&&(mdMode||!mget('Title')))return;         // nothing written yet
  // a change of font, text size or picture width alone is worth a backup too (the text is then the same as the last one)
  var sig=t+(st?'\u0000'+JSON.stringify([st.fonts,st.sizes,st.images,st.colors]):'');
  if(sig===lastBackup)return;
  var dir=bpath('backups'),name=backupName(fileRel);await ensureDir(dir);
  await writeText(join(dir,name),t);
  // the text first: a styling file is never there without its backup (backupExtras sweeps one whose backup is gone)
  if(st)await writeSide(dir,name,st).catch(function(e){console.warn('backup styling',e)});
  lastBackup=sig;
}

/* --- What a screenplay's backup keeps beside its text: fonts, text sizes and pictures ---
   The .fountain file holds none of these (they're in .binder/styles, images.json and the Binder's fonts and images folders), so
   a backup of the text alone brought back the words but not how they looked, and a picture or font removed since was gone for
   good. Each screenplay backup now has a small styling file, .binder/backups/styles/<backup name>.json: its font and text size
   marks, the width of every picture it shows, and which installed fonts it uses. The picture and font files themselves are
   copied into .binder/backups/files once per distinct file (named by a checksum of their bytes, so a picture used in a hundred
   backups is stored once, and a changed picture with the same name is stored again). Restore puts all of it back.
   Notes have no styling, so they get no styling file. Backups made before 0.40 have none either: restoring one keeps the
   fonts and sizes there now. */
var BK_SIDE='styles',BK_FILES='files';
function sidePath(dir,name){return join(join(dir,BK_SIDE),name+'.json')}
// a file the styling file points to: only ever "files/<name>" (the styling file sits in a synced folder, so its paths aren't trusted)
function sideFile(dir,rel){var m=/^files\/([^\/\\]+)$/.exec(String(rel||''));if(!m||m[1][0]==='.')throw new Error('bad backup file');return join(join(dir,BK_FILES),m[1])}
// FNV-1a: a quick checksum, plenty to tell two versions of one picture apart (the size is in the name too)
function fnv(b){var h=0x811c9dc5;for(var i=0;i<b.length;i++){h^=b[i];h=Math.imul(h,0x01000193)>>>0}return ('0000000'+h.toString(16)).slice(-8)}
async function keepAsset(dir,bytes,name){
  var k=fnv(bytes)+'-'+bytes.length+'-'+String(name).replace(/[\/\\:*?"<>|\x00-\x1f]+/g,'_'),p=join(join(dir,BK_FILES),k);
  // (the checksum names the copy; whether two are the same picture is decided byte for byte, as everywhere: freeImageName)
  for(var j=2;await exists(p);j++){if(sameBytes(await readBytes(p),bytes))return BK_FILES+'/'+k;k=k.replace(/^([0-9a-f]+-\d+)(-\d+)?-/,'$1-'+j+'-');p=join(join(dir,BK_FILES),k)}
  await ensureDir(join(dir,BK_FILES));await writeBytes(p,bytes);
  return BK_FILES+'/'+k;
}
// A picture or font file of the Binder, kept for the backups: the same file unchanged since last time (same size and time
// changed) isn't read again. Without this, every backup re-read every picture and font the screenplay uses, and compared each
// with its copy: tens of MB at each backup for a screenplay with many photos. (Remembered for this session only.)
var assetMemo={};
async function keepFile(dir,src,name){
  var t=await fileTime(src),n=await fileSize(src),k=dir+'\n'+src,m=assetMemo[k];
  if(m&&t&&n>=0&&m.t===t&&m.n===n&&await exists(sideFile(dir,m.ref)))return m.ref;
  var ref=await keepAsset(dir,await readBytes(src),name);
  if(t&&n>=0)assetMemo[k]={t:t,n:n,ref:ref};
  return ref;
}
// the open screenplay's styling as it is now (null for a note)
function styleNow(){
  // a note has no fonts, sizes or pictures, only text colors: a styling file for its backup only when it has some
  if(mdMode){var nc=getColorMarks(view);return nc.length?{fonts:[],sizes:[],colors:nc,images:{},fontFiles:{}}:null}
  var im={},fam={};
  imageRefs(composeText()).forEach(function(m){if(images[m.name])im[m.name]={width:imageWidth(m.name),px:images[m.name].px||[0,0]}});
  var fm=getFontMarks(view);
  fm.forEach(function(m){var e=fonts.filter(function(f){return f.family===m.font})[0];if(e)fam[m.font]=e});   // installed fonts only (the built-in ones are always there)
  return {fonts:fm,sizes:getSizeMarks(view),colors:getColorMarks(view),images:im,fontFiles:fam};
}
async function writeSide(dir,name,st){
  var side={version:1,fonts:st.fonts,sizes:st.sizes,colors:st.colors||[],images:{},fontFiles:{}},fdir=join(fontDir(),'fonts');
  for(var n in st.images){
    side.images[n]=Object.assign({},st.images[n]);
    try{side.images[n].file=await keepFile(dir,join(imgDir(),n),n)}catch(e){}       // (a picture that's missing: its width is still kept)
  }
  for(var f in st.fontFiles){
    var e=st.fontFiles[f],o={entry:e};
    try{o.file=await keepFile(dir,join(fdir,e.file),e.file);if(e.pdfFile)o.pdf=await keepFile(dir,join(fdir,e.pdfFile),e.pdfFile)}catch(err){}
    side.fontFiles[f]=o;
  }
  await ensureDir(join(dir,BK_SIDE));await writeJson(sidePath(dir,name),side);
}
// Restoring: pictures and fonts the backup used that aren't in the Binder any more come back from the backup's copies, and each
// picture gets the width it had then. (Picture widths belong to the Binder, so another screenplay showing the same picture
// shows it at that width too.) An installed font is never replaced. Returns the names of what came back.
async function restoreSide(dir,side){
  var back=[],imgCh=false;
  for(var n in side.images||{}){
    var si=side.images[n]||{};if(!safeImg(n))continue;
    if(!(await exists(join(imgDir(),n)))&&si.file){try{var ib=await readBytes(sideFile(dir,si.file));await ensureDir(imgDir());await writeBytes(join(imgDir(),n),ib);back.push(n)}catch(e){continue}}
    if(await exists(join(imgDir(),n))){images[n]={width:Math.min(6.5,Math.max(0.5,+si.width||4)),   // (the range the health check accepts too)
      px:Array.isArray(si.px)?si.px:[0,0]};dropImgUrl(n);imgCh=true}
  }
  if(imgCh){await saveImages();refreshImagesUi()}
  var fdir=join(fontDir(),'fonts'),fl=await readJson(join(fontDir(),'fonts.json'),[]),fCh=false,okFile=/^[\w\- ]+\.(woff2?|ttf|otf)$/i;
  if(!Array.isArray(fl))fl=[];
  for(var f in side.fontFiles||{}){
    var o=side.fontFiles[f]||{},en=o.entry;
    if(fl.some(function(x){return x.family===f})||!o.file||!en||!okFile.test(en.file||''))continue;
    try{
      await ensureDir(fdir);await writeBytes(join(fdir,en.file),await readBytes(sideFile(dir,o.file)));
      en=Object.assign({},en,{family:f});
      if(o.pdf&&okFile.test(en.pdfFile||''))await writeBytes(join(fdir,en.pdfFile),await readBytes(sideFile(dir,o.pdf))).catch(function(){delete en.pdfFile});
      else delete en.pdfFile;
      fl.push(en);fCh=true;back.push(f);
    }catch(e){}
  }
  if(fCh){await writeJson(join(fontDir(),'fonts.json'),fl);await loadFonts(fontDir())}
  return back;
}
// What goes to the Trash with some backups: their styling files, styling files whose backup is gone anyway, and copied pictures
// and fonts that no remaining styling file uses. Paths relative to the backups folder.
async function backupExtras(dir,names){
  var gone=new Set(names),out=[],keep=new Set(),files=[],sides=[],live;
  try{live=new Set((await listDir(dir)).filter(function(e){return !e.dir&&!gone.has(e.name)}).map(function(e){return e.name}))}catch(e){return []}
  try{sides=(await listDir(join(dir,BK_SIDE))).filter(function(e){return !e.dir}).map(function(e){return e.name})}catch(e){}
  try{files=(await listDir(join(dir,BK_FILES))).filter(function(e){return !e.dir}).map(function(e){return e.name})}catch(e){}
  for(var sn of sides){
    if(!live.has(sn.replace(/\.json$/,''))){out.push(BK_SIDE+'/'+sn);continue}
    if(!files.length)continue;                                   // nothing copied: no need to read what each one uses
    var sd=await readJson(join(join(dir,BK_SIDE),sn),null)||{};
    Object.values(sd.images||{}).concat(Object.values(sd.fontFiles||{})).forEach(function(x){if(x&&x.file)keep.add(x.file);if(x&&x.pdf)keep.add(x.pdf)});
  }
  files.forEach(function(fn){if(!keep.has(BK_FILES+'/'+fn))out.push(BK_FILES+'/'+fn)});
  return out;
}

/* --- font and text size marks: saved next to the script, not in it --- */
// One small file per screenplay or note in the Binder's .binder/styles folder: {fonts:[{from,to,font,text}],
// sizes:[{from,to,size,text}], colors:[{from,to,color,text}]}. The file itself never holds any of it, so a screenplay reads the
// same in any other Fountain app and a note in any Markdown app. (A note has only text colors: no fonts or sizes.)
async function saveStyles(){
  if(!native||!filePath)return;
  var marks=getFontMarks(view),sz=getSizeMarks(view),tc=getColorMarks(view),p=styleFile(fileRel);
  // anything else in the file (written by a newer InText) is written back untouched
  if(marks.length||sz.length||tc.length||styleExtra.authors){await ensureDir(bpath('styles'));await writeJson(p,Object.assign({},styleExtra,{fonts:marks,sizes:sz,colors:tc}))}
  else if(await exists(p))await writeJson(p,Object.assign({},styleExtra,{fonts:[],sizes:[],colors:[]}));     // emptied, not removed: nothing is deleted behind the writer's back
}
var styleExtra={};       // fields in the open file's styles that this version doesn't use (kept as they are)
async function loadStyles(){
  var d=native&&filePath?await readJson(styleFile(fileRel),null):null;
  styleExtra={};if(d&&typeof d==='object'&&!Array.isArray(d))Object.keys(d).forEach(function(k){if(k!=='fonts'&&k!=='sizes'&&k!=='colors')styleExtra[k]=d[k]});
  if(!mdMode){setFontMarks(view,d&&d.fonts);setSizeMarks(view,d&&d.sizes)}
  setColorMarks(view,d&&d.colors);
  loadRoles();
  titleChecks();
}

/* --- the binder --- */
function recents(){try{return JSON.parse(store(RECENT)||'[]')}catch(e){return []}}
// The whole shelf: recently opened first, then the binders the launch-time search found (shelf.js keeps the same order)
var FOUND='fountain:found';
function shelfAll(){var r=recents(),f=[];try{f=JSON.parse(store(FOUND)||'[]')}catch(e){}return r.concat(f.filter(function(p){return r.indexOf(p)<0}))}
function shelfBinders(){return shelfAll().filter(function(p){return !SCRIPTX.test(p)})}
function addRecent(p){store(RECENT,JSON.stringify([p].concat(recents().filter(function(x){return x!==p})).slice(0,6)))}
// Before the web app kept screenplays as files (0.36), a browser kept one screenplay in its own storage (fountain:doc), and
// nothing has shown it since. The first time the web app opens with one there, it becomes a screenplay file, "Kept in this
// browser", in Documents/InText (on the Shelf, said once). The stored text is left where it was, and it's never done twice.
// (Not the sample screenplay a first visit used to start with.)
async function rescueBrowserScript(){
  var t=store(KEY);if(!t||!t.trim()||t===SAMPLE||store(KEY+':rescued'))return;
  var md=store(KEY+':mode')==='md',dir=await looseHome(),name='Kept in this browser',ext=md?'.md':'.fountain',n=1,f;
  do{f=join(dir,name+(n>1?' '+n:'')+ext);n++}while(await exists(f));
  await writeText(f,t);
  store(KEY+':rescued',new Date().toISOString());
  addRecent(f);if(!$('splash').classList.contains('closed'))showSplash();
  toast('The '+(md?'note':'screenplay')+' an older InText kept in this browser is now “'+baseName(f).replace(/\.(fountain|md)$/,'')+'” on your Shelf, in Documents/InText.',10000);
}
// Back to the start page with the Shelf (the last screenplay was closed, or none could be opened)
function showSplash(){
  savePos();                                                // where you were in what's open, before the start page covers it
  pruneStore();
  var r=shelfAll();
  // The Shelf: binders and loose screenplays opened recently, newest first
  $('spRecent').innerHTML=shelfHtml(r);                   // the same drawing boot.js used before the app loaded
  r.filter(function(p){return !isScriptPath(p)}).forEach(function(p){kindOf(p).catch(function(){})});
  $('splash').classList.remove('closed');
  navPush({splash:true});
}
// .binder holds everything InText adds to a binder, so scripts stay plain files that any app can open. The name says what it configures.
// binder.md is written once, for whoever finds the folder; it is never overwritten, so people can add their own notes to it.
// When InText starts keeping something new in .binder, a short note about it is added at the end instead (BINDER_ADDED: each
// entry is added once, found by its marker, and nothing already there is changed).
var BINDER_ADDED=[['backups/styles/','Added by InText 0.40: `backups/styles/` keeps each screenplay backup\'s fonts, text sizes and picture widths, and `backups/files/` one copy of each picture and font file those backups use, so restoring a backup brings back how it looked.']];
var BINDER_README=['# .binder','',
'This is the configuration folder of an InText Binder. InText keeps everything it adds to your screenplays and notes here,',
'so the files themselves stay ordinary `.fountain` screenplays and `.md` or `.txt` notes that any other app can open.','',
'It is safe to sync or share this folder with the Binder. Deleting it only resets InText\'s extras; your screenplays and notes are not inside it.','',
'| Item | What it configures |','| --- | --- |',
'| `backups/` | Timecoded copies of your screenplays and notes, made while you write, as often as Settings › Saving says (every 30 minutes unless changed). `backups/styles/` keeps each screenplay backup\'s fonts, text sizes and picture widths; `backups/files/` one copy of each picture and font file they use. |',
'| `fonts/`, `fonts.json` | Custom fonts installed for this Binder, and the list of them. |',
'| `styles/` | Which words and lines of each screenplay use which font and which text size. One file per screenplay or note. |',
'| `images/`, `images.json` | Pictures placed in screenplays with `[[image: name]]`, and the width each is shown at. |',
'| `dictionary.json` | The Binder’s dictionary: words the spell checker should accept in this Binder. |',
'| `binder.json` | Basic information about the Binder. |',''].join('\n');
// ---- The Binder format (docs/FILE-FORMAT.md) ----
// binder.json's "version" is the version of the .binder folder's layout, not of the app. Adding something new (a new file, a new
// field) keeps the number, and older InText leaves what it doesn't know alone. Changing or removing something bumps it: then
// MIGRATIONS[n] turns a format-n .binder into format n+1 when a newer InText opens it, after copying the old files aside.
var BINDER_FORMAT=1;
var MIGRATIONS={};                // none yet: format 1 is the first
var binderNewer=false;            // the open Binder comes from a newer InText: its .binder isn't "repaired" (see repairBinder)
// Returns false if the writer chose not to open a Binder from a newer InText. ask=false for the central .binder (InText's own).
async function checkFormat(d,askFirst){
  var info=await readJson(join(d,'binder.json'),null),v=info&&Number.isInteger(info.version)&&info.version>0?info.version:1;
  binderNewer=v>BINDER_FORMAT;
  if(binderNewer){
    if(!askFirst)return true;
    return !!(await ask({title:'This Binder is from a newer InText',message:'It was set up by a newer version of InText (Binder format '+v+'; this version understands format '+BINDER_FORMAT+'). Your screenplays and notes open as usual and InText leaves the newer settings in its .binder folder alone, but some of them may not show. Update InText (⋯ → Check for updates) to see everything.',ok:'Open it'}));
  }
  if(v<BINDER_FORMAT){
    var keep=join(d,'migrated '+stamp());await ensureDir(keep);
    for(var f of ['binder.json','fonts.json','images.json','dictionary.json'])if(await pathKind(join(d,f))==='file')await copyFile(join(d,f),join(keep,f));
    for(var n=v;n<BINDER_FORMAT;n++)if(MIGRATIONS[n])await MIGRATIONS[n](d);
    await writeJson(join(d,'binder.json'),Object.assign({},info||{},{app:'InText',version:BINDER_FORMAT}));
  }
  return true;
}
// base: a binder folder (default: the open one). Loose screenplays use the central .binder, which has no earlier .intext to migrate.
async function initBinderDir(base){
  var d=base?join(base,'.binder'):bpath(),old=base?join(base,'.intext'):loose?null:absPath('.intext');
  // A FILE called .binder can't hold anything: set it aside (renamed, never deleted) so the folder can be made
  if(await pathKind(d)==='file')await renameFile(d,d+' (damaged '+stamp()+')');
  // Earlier versions called this folder .intext; rename it (once) so nothing is lost.
  if(old&&!(await exists(d))&&(await exists(old)))await renameFile(old,d);
  await ensureDir(d);
  // Missing folders are made here; one that exists as a FILE is left for the health check (repairBinder) to set aside
  for(var sub of ['backups','fonts','styles','images'])if(!(await pathKind(join(d,sub))))await ensureDir(join(d,sub));
  // no binder.json yet: a Binder being created now (true is returned, and openBinder offers its setup)
  var made=!(await exists(join(d,'binder.json')));
  if(made)await writeJson(join(d,'binder.json'),{app:'InText',version:BINDER_FORMAT,created:new Date().toISOString()});
  if(!(await exists(join(d,'binder.md'))))await writeText(join(d,'binder.md'),BINDER_README);
  else{
    var bm=await readText(join(d,'binder.md')).catch(function(){return null}),add=BINDER_ADDED.filter(function(a){return bm!=null&&bm.indexOf(a[0])<0});
    if(add.length)await writeText(join(d,'binder.md'),bm.replace(/\s*$/,'\n')+add.map(function(a){return '\n'+a[1]+'\n'}).join('')).catch(function(){});
  }
  return made;
}
// ---- .binder health check, run every time a binder opens ----
// Each item InText keeps in .binder is checked for the damage that sync conflicts, crashes mid-write or hand edits cause:
// unreadable JSON, a file where a folder belongs (or the reverse), entries of the wrong shape, references to font files that are
// gone, styling for scripts that no longer exist. Anything damaged is MOVED into .binder/repaired (never deleted) and replaced by
// a clean version, salvaging what can be salvaged. Returns a short description of each fix (empty when all is well).
// scripts: the binder's scripts (relative paths), to spot leftover styling; null skips that check (the central .binder).
async function repairBinder(d,scripts){
  // A .binder from a newer InText may hold things this version doesn't understand; "repairing" them could damage them
  if(binderNewer)return [];
  var fixed=[],rep=join(d,'repaired');
  var setAside=async function(p,why){await ensureDir(rep);await renameFile(p,join(rep,baseName(p)+' '+stamp()));fixed.push(why)};
  var isObj=function(v){return v&&typeof v==='object'&&!Array.isArray(v)};
  // the four folders must be folders
  for(var sub of ['backups','fonts','styles','images']){
    var sp=join(d,sub),k=await pathKind(sp);
    if(k==='file')await setAside(sp,sub+' was a file instead of a folder');
    if(k!=='dir')await ensureDir(sp);
  }
  // A JSON file: parse it, clean it, write it back only if something changed. Unreadable -> set aside, rebuilt from what can be salvaged.
  var json=async function(name,clean,salvage){
    var p=join(d,name),k=await pathKind(p);
    if(k==='dir'){await setAside(p,name+' was a folder instead of a file');var c0=clean(undefined);await writeJson(p,c0);return c0}
    if(!k)return clean(undefined);
    var raw=await readText(p),v;
    try{v=JSON.parse(raw)}catch(e){
      await setAside(p,name+' was unreadable');
      var s=clean(salvage?salvage(raw):undefined);await writeJson(p,s);return s;
    }
    var c=clean(v);
    if(JSON.stringify(c)!==JSON.stringify(v)){await writeJson(p,c);fixed.push(name+' had invalid entries')}
    return c;
  };
  await json('binder.json',function(v){return isObj(v)&&v.app==='InText'?v:Object.assign({app:'InText',version:1,created:new Date().toISOString()},isObj(v)?v:{},{app:'InText'})});
  // dictionary: words only, no duplicates. From a broken file, every quoted word is recovered.
  await json('dictionary.json',function(v){var o=[];(Array.isArray(v)?v:[]).forEach(function(w){if(typeof w==='string'&&w.trim()&&o.indexOf(w.trim())<0)o.push(w.trim())});return o},
    function(raw){return (raw.match(/"((?:[^"\\]|\\.)*)"/g)||[]).map(function(q){try{return JSON.parse(q)}catch(e){return ''}})});
  // fonts: entries need a family and a file that is really in fonts/
  var have=(await listDir(join(d,'fonts'))).filter(function(e){return !e.dir}).map(function(e){return e.name});
  var fj=join(d,'fonts.json');
  if(await pathKind(fj)||have.length)await json('fonts.json',function(v){
    var o=[],seen={};
    (Array.isArray(v)?v:[]).forEach(function(f){if(isObj(f)&&typeof f.family==='string'&&f.family&&typeof f.file==='string'&&have.indexOf(f.file)>-1&&!seen[f.family]){seen[f.family]=1;o.push(f)}});
    return o;
  });
  // pictures: a safe name and a sensible width per entry
  await json('images.json',function(v){
    var o={};
    if(isObj(v))Object.keys(v).forEach(function(n){
      if(!safeImg(n))return;var e=isObj(v[n])?v[n]:{};
      var w=typeof e.width==='number'&&e.width>=0.5&&e.width<=6.5?e.width:4;
      var px=Array.isArray(e.px)&&e.px.length===2&&e.px.every(function(x){return typeof x==='number'&&x>=0})?e.px:[0,0];
      o[n]=Object.assign({},e,{width:w,px:px});
    });
    return o;
  });
  // styling: one readable {fonts:[...], sizes:[...]} per script that still exists
  var keys=scripts?scripts.map(function(r){return r.replace(/\//g,'__')+'.json'}):null;
  for(var e of await listDir(join(d,'styles'))){
    var p=join(join(d,'styles'),e.name);
    if(e.dir||!/\.json$/i.test(e.name)){continue}
    if(keys&&keys.indexOf(e.name)<0){await setAside(p,'styling for a screenplay or note that no longer exists ('+e.name.replace(/__/g,'/').replace(/\.json$/,'')+')');continue}
    var v=null;try{v=JSON.parse(await readText(p))}catch(err){await setAside(p,'unreadable styling ('+e.name+')');continue}
    var span=function(m){return isObj(m)&&Number.isInteger(m.from)&&Number.isInteger(m.to)&&m.from>=0&&m.to>m.from};
    var marks=(isObj(v)&&Array.isArray(v.fonts)?v.fonts:[]).filter(function(m){return span(m)&&typeof m.font==='string'&&m.font});
    // sizes are optional (files from before text sizes have none); a size is a multiple of the page's text size, 0.25 to 4
    var sizes=(isObj(v)&&Array.isArray(v.sizes)?v.sizes:[]).filter(function(m){return span(m)&&typeof m.size==='number'&&isFinite(m.size)&&m.size>=.25&&m.size<=4});
    // text colors are optional too, and only the eight colors (colors.js)
    var tcs=(isObj(v)&&Array.isArray(v.colors)?v.colors:[]).filter(function(m){return span(m)&&COLORS.indexOf(m.color)>-1});
    if(!isObj(v)||!Array.isArray(v.fonts)||marks.length!==v.fonts.length||(v.sizes!==undefined&&(!Array.isArray(v.sizes)||sizes.length!==v.sizes.length))||(v.colors!==undefined&&(!Array.isArray(v.colors)||tcs.length!==v.colors.length))){
      // only the bad entries go: the rest of the file (roles, title page answers, anything a newer InText added) stays
      await writeJson(p,Object.assign(isObj(v)?v:{},{fonts:marks,sizes:sizes},v&&v.colors!==undefined?{colors:tcs}:{}));fixed.push('invalid styling entries ('+e.name+')');
    }
  }
  return fixed;
}

// Show a script in the editor. A fresh editor state means a clean Undo history. The title page goes to the header, a backup of the
// text as opened is taken straight away (autosave is about to start overwriting it), and its font marks are re-applied.
// Where you were in each screenplay or note, on this device: the caret, and the line at the top of the screen. Kept as you
// move around and when you leave it, and put back when it opens again (after a restart too). One never opened here starts at
// the top (it used to open wherever the last one had been scrolled, with the caret on line 1).
function posKeyOf(p){return 'fountain:pos:'+p}
function topPos(){
  try{var r=$('sc').getBoundingClientRect(),c=view.contentDOM.getBoundingClientRect();
    var p=view.posAtCoords({x:c.left+8,y:Math.max(r.top,c.top)+8});return p==null?view.state.selection.main.head:view.state.doc.lineAt(p).from}catch(e){return 0}
}
function savePos(){
  if(!filePath||!view||!$('splash').classList.contains('closed'))return;
  try{store(posKeyOf(filePath),JSON.stringify({a:view.state.selection.main.head,t:topPos()}))}catch(e){}
}
function restorePos(){
  var ps=null;try{ps=JSON.parse(store(posKeyOf(filePath))||'null')}catch(e){}
  try{var n=view.state.doc.length,a=ps&&ps.a>=0?Math.min(ps.a,n):0,t=ps&&ps.t>=0?Math.min(ps.t,n):0;
    view.dispatch({selection:{anchor:a},effects:EditorView.scrollIntoView(t,{y:'start'})})}catch(e){}
}
var posT=0;function savePosSoon(){clearTimeout(posT);posT=setTimeout(savePos,600)}
$('sc').addEventListener('scroll',savePosSoon,{passive:true});
document.addEventListener('visibilitychange',function(){if(document.hidden)savePos()});
window.addEventListener('pagehide',savePos);
function setScript(rel,text,auto){
  if(filePath)savePos();                                    // the one being left
  fileRel=rel;filePath=absPath(rel);autoNamed=auto;dirty=false;lastBackup=null;diskText=text;fileEol=/\r\n/.test(text)?'\r\n':'\n';
  var note=isNoteName(rel);closeTitlePanel();
  if(cardp&&(cardp.b!==binder||cardp.rel===rel))closeCardPanel().catch(failed);   // one file is never open twice
  // A note is just text: no title page to split off and nothing hidden from the editor.
  var s=note?{meta:{},blocks:[],body:text.replace(/\r\n?/g,'\n')}:splitMeta(text);takeMeta(s);
  resetDoc(view,s.body,note?'md':'fountain');caretMoved=false;applyMode(note);sync(view.state);setMetaInputs();if(!note)showDraft();loadAl();
  loadImages().then(refreshImagesUi).catch(function(){});
  loadStyles().catch(function(){});backup(text).catch(function(){});
  restoreFolds();restorePos();
  boardText=false;refreshBoard();                           // a list of cards opens as its grid
  if(native)checkUnsaved(filePath,text).catch(function(){});
  navPush(loose?{path:filePath}:{b:binder,rel:rel});         // a screen of its own, for Back and Forward
}
// The text of a screenplay or note to open in the editor, refused (with tooBig: true) past MAX_TEXT before any of it is read
async function readDoc(path){
  var n=await fileSize(path);
  if(n>MAX_TEXT){var e=tooBig(baseName(path),n,MAX_TEXT,'screenplay or note');e.tooBig=true;throw e}
  return readText(path);
}
async function openScript(rel){
  await flush();
  setScript(rel,await readDoc(absPath(rel)),false);
  store(LAST+binder,rel);renderDrawer();
}
// A new screenplay in a folder of the Binder, opened at once. tp: its title page (New Screenplay, askTitlePage), which names the
// file "Title - Subtitle" (… 2 if that's taken). Without one (a Binder that opens with nothing in it, or loses its last
// screenplay) it starts empty as Untitled, and is renamed from its title once one is written (maybeRename).
async function newScriptIn(dir,tp){
  await flush();
  var text=tp?joinMeta(tp,''):'',rel=await uniqueRel(dir,tp?fileNameFrom(tp.Title,tp.Subtitle||tp[EPT]):'Untitled');
  await writeText(absPath(rel),text);
  if(dir)expanded[dir]=true;
  // a co-author list that needs remembering goes into its styles file first, where opening it (loadStyles) finds it
  if(tp&&tp.authorList&&native){try{await ensureDir(bpath('styles'));await writeJson(styleFile(rel),{fonts:[],sizes:[],authors:{line:tp.Author,names:tp.authorList}})}catch(e){}}
  tree=await scanTree();setScript(rel,text,true);store(LAST+binder,rel);renderDrawer();
  view.dispatch({selection:{anchor:view.state.doc.length},scrollIntoView:true});view.focus();
}
// New screenplay, as the writer asks for it (the menu, right-click › New screenplay here): the title page first
async function newScriptAsk(dir){var tp=await askTitlePage(whereIn(dir),isSeries);if(tp)await newScriptIn(dir,tp)}
// Where a new file in this Binder will go, as the panels that ask for its name say it: "Night Shift › Drafts"
function whereIn(dir){return [baseName(binder)].concat(dir?dir.split('/'):[]).join(' › ')}
// The screenplays InText makes on its own (an empty Binder opened, the last screenplay moved to the Trash) start as Untitled at
// once, so there's always something open, and New Screenplay's panel then offers the title page the same as when one is asked
// for. Its answer goes on the page only if that screenplay is still the open one and still empty (the writer may have started
// typing, or moved on); the file then takes its name from the title (maybeRename). Cancel keeps it Untitled.
// The panel waits its turn behind any other (dialogs.js), so a new Binder's Set Up comes first.
function offerTitlePage(rel){
  askTitlePage(whereIn(dirOf(rel)),isSeries).then(function(tp){
    if(!tp||fileRel!==rel||view.state.doc.length||mget('Title'))return;
    // (the title page isn't in the editor's text: it's kept beside it, as the header's title page panel keeps it)
    Object.keys(tp).forEach(function(k){mset(k,tp[k])});setMetaInputs();queueSave();view.focus();
    return flush().then(maybeRename);
  }).catch(failed);
}
// New Screenplay's panel: the title page's fields, laid out like the title page panel in the header (#tp), Title first and
// required, the rest optional; Author starts as the default pen name (Settings › Profile › Pen Names, the others offered as
// it's typed: penPicker), Credit and Contact as they were for the last new screenplay (a writer is usually the same person). Where the file goes and the name it will get are shown as it's typed.
// where: that folder, as whereIn says it. Answers {Title, Subtitle, Credit, Author, …} (empty fields left out) or null.
var NS_KEEP='fountain:newtitlepage';
// series: whether it's for a Series Binder, asked when the panel shows (a new Binder's label is chosen in Set Up, which comes
// first): Episode and Episode Title then show in place of Subtitle. Both sets are in the panel; the hidden one isn't answered.
function askTitlePage(where,series){
  return new Promise(function(resolve){
    var kept={};try{kept=JSON.parse(store(NS_KEEP)||'{}')||{}}catch(e){}
    var dp=defaultPen(pens());                                 // (Author: the default pen name, Settings › Profile)
    var start={Credit:kept.Credit!=null?kept.Credit:'Written by',Author:dp?dp.name:'',Contact:kept.Contact||''};
    // Copyright follows Author ("© 2026 Paul Moore") until the writer types a copyright of their own: it's the one field
    // that's otherwise typed the same way every time
    var cpFor=function(a){return a.trim()?'© '+new Date().getFullYear()+' '+oneLine(a):''},cpAuto=cpFor(start.Author);
    start.Copyright=cpAuto;
    $('nsF').innerHTML=tpFields(false).concat(EPF).map(function(f){
      var id='ns'+f[0].replace(/\W/g,''),v=esc(start[f[0]]||''),ph=esc(f[0]==='Title'?'Required':f[2]);
      // one-line boxes that grow with the text, as in the title page panel
      var box=f[1]?'<textarea id="'+id+'" data-k="'+f[0]+'" rows="1" placeholder="'+ph+'">'+v+'</textarea>':'<input id="'+id+'" data-k="'+f[0]+'" placeholder="'+ph+'" value="'+v+'" autocomplete="off">';
      if(f[0]==='Title')box='<span class="nstitle">'+box+'<button type="button" id="nsDumb" title="Two words at random from your spelling dictionaries">Give me a dumb idea</button></span>';
      return '<label for="'+id+'"'+(f[0]==='Subtitle'?' data-row="sub"':EPF.some(function(e){return e[0]===f[0]})?' data-row="ep"':'')+'><span>'+f[0]+'</span>'+box+'</label>';
    }).join('');
    // Episode and Episode Title go where Subtitle is, shown instead of it in a Series
    var epRows=[].slice.call($('nsF').querySelectorAll('[data-row="ep"]')),subRow=$('nsF').querySelector('[data-row="sub"]');
    epRows.slice().reverse().forEach(function(r){subRow.after(r)});
    var showSeries=function(){var on=!!(series&&series());subRow.hidden=on;epRows.forEach(function(r){r.hidden=!on})};showSeries();
    var whenShown=new MutationObserver(function(){if(!$('nsd').hidden){showSeries();if(typeof sync==='function')sync()}});whenShown.observe($('nsd'),{attributes:true,attributeFilter:['hidden']});
    var title=$('nsTitle');
    var nsCo=null;
    var get=function(){var m={};[].forEach.call($('nsF').querySelectorAll('[data-k]'),function(el){if(el.closest('label').hidden)return;var v=el.value.replace(/\s+$/g,'').replace(/^\s*\n/,'');if(v.trim())m[el.dataset.k]=v});
      if(nsCo){var a=nsCo.value();if(a)m.Author=a;else delete m.Author}                     // (everyone, with co-authors)
      // the names as typed, for the new screenplay to remember (not a field: non-enumerable, so joinMeta never writes it)
      if(nsCo&&m.Author&&authorsNeedMemory(nsCo.names()))Object.defineProperty(m,'authorList',{value:nsCo.names()});
      return m};
    var sync=function(){var m=get();$('nsOk').disabled=!m.Title;
      savedAs($('nsName'),where,m.Title?fileNameFrom(m.Title,m.Subtitle||m[EPT])+'.fountain':'')};
    var dumb=dumbIdea(title,$('nsDumb'),sync);
    var done=function(v){whenShown.disconnect();$('nsd').hidden=true;$('nsF').oninput=null;document.removeEventListener('keydown',key,true);resolve(v)};
    var key=function(e){if($('nsd').hidden||penOpen)return;if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!$('nsOk').disabled){e.preventDefault();$('nsOk').click()}};
    penPicker($('nsAuthor'));var nsAdd=penAddBox($('nsAuthor'));
    $('nsF').oninput=function(e){
      var f=e.target;
      if(f.tagName==='TEXTAREA'){f.style.height='auto';f.style.height=f.scrollHeight+'px'}
      if(f.dataset.k==='Author')authorChanged();
      sync();dumb.sync();
    };
    // Copyright follows the whole Author line, co-authors too, until the writer types a copyright of their own
    var authorChanged=function(){var c=$('nsCopyright');if(c.value===cpAuto){cpAuto=cpFor(nsCo?nsCo.value():$('nsAuthor').value);c.value=cpAuto}};
    nsCo=coAuthors($('nsAuthor'),'',function(){authorChanged();sync()});
    sync();dumb.sync();
    $('nsOk').onclick=function(){var m=get();if(!m.Title)return;
      store(NS_KEEP,JSON.stringify({Credit:m.Credit||'',Contact:m.Contact||''}));nsAdd.commit();done(m)};
    $('nsX').onclick=function(){done(null)};
    document.addEventListener('keydown',key,true);
    $('nsd').hidden=false;setTimeout(function(){title.focus()},50);
  });
}
// "Saved in Night Shift as Pilot.fountain" under a box that names a new file (New Screenplay, New note); before there's a name,
// "Saved in Night Shift once it has a name". InText cleans names quietly otherwise (fileNameFrom), so this shows what it'll be.
function savedAs(el,where,name){
  el.innerHTML='Saved in <b>'+esc(where)+'</b>'+(name?' as <b>'+esc(name)+'</b>':' once it has a name');
}
// "Give me a dumb idea": two words at random from the spelling dictionaries (spell.js randomWords, dumbidea.js) as the title.
// It fills a blank title, and while the title is still its last idea it can be asked again; a title of the writer's own is
// never replaced. Used by New Screenplay and by the title page panel in the header (#tp, for an Untitled screenplay).
// box: the Title box; btn: the button; after(): called once the box has its idea. Answers {sync}: call it as the box changes.
function dumbIdea(box,btn,after){
  var idea='',ok=function(){var t=box.value.trim();return !t||t===idea};
  btn.onclick=function(e){
    e.preventDefault();if(!ok())return;
    btn.disabled=true;
    randomWords(2).then(function(w){
      if(w.length<2){toast('No dictionary words to pick from yet. Try again in a moment.',4000);return}
      idea=asTitle(w);box.value=idea;after();
    }).catch(failed).then(function(){btn.disabled=!ok();box.focus()});
  };
  return {sync:function(){btn.disabled=!ok()}};
}
// A new empty Markdown note, named as asked (New note asks first: newNoteAsk), or Untitled note, Untitled note 2 ...
// A note made at the top of the Binder goes into its Notes folder, where opening the Binder would move it anyway (sortNotes)
function noteDir(dir){return !dir&&!loose?NOTES_DIR:dir}
// The file name a typed name becomes: one typed with .txt keeps it, otherwise it's a Markdown note; cleaned as a screenplay's is
function noteFile(name){
  var ext=/\.txt$/i.test(name||'')?'.txt':'.md';
  return {base:name?fileNameFrom(String(name).replace(/\.(md|markdown|txt)$/i,''),'').replace(/^Untitled$/,'Untitled note'):'Untitled note',ext:ext};
}
// text: what the note starts with (an outline from New Note's Start from), or nothing
async function newNoteIn(dir,name,text){
  await flush();
  dir=noteDir(dir);if(dir===NOTES_DIR&&!loose)await ensureDir(absPath(dir));
  var n=noteFile(name),rel=await uniqueRel(dir,n.base,n.ext);
  await writeText(absPath(rel),text||'');
  if(dir)expanded[dir]=true;
  tree=await scanTree();setScript(rel,text||'',false);store(LAST+binder,rel);renderDrawer();
  view.focus();
}
// New note, as the writer asks for it: its name first (cleaned the way a screenplay's is, shown under the box as it's typed;
// one that's taken gets a number)
// Start from: a blank note, or an outline of a story structure (outlines.js) to fill in, the ones that fit what the Binder is
// for (Feature, Series, Short; all of them when it's Undefined or there's no Binder), each with a line on what it's good for
// under the choice. Picking one names the note after it
// ("Night Shift - Story Circle", from the open screenplay's title) while the name box is empty or still holds the last such
// name; a name typed by hand stays.
async function newNoteAsk(dir){
  var where=loose?await looseWhere():whereIn(noteDir(dir));
  var title=!mdMode&&fileRel?(mget('Title')||'').split('\n')[0].replace(/\*/g,'').trim():'',auto='';
  var list=outlinesFor(!loose&&binder?await kindOf(binder):'');
  var r=await ask({title:'New Note',message:'What should it be called?',input:true,value:'',ok:'Create',
    hint:function(v,el){var t=v.trim(),n=noteFile(t);savedAs(el,where,t?n.base+n.ext:'')},
    select:{label:'Start from',value:'',options:[{value:'',label:'A blank note'}].concat(list.map(function(o){return {value:o.id,label:'An outline: '+o.name,note:'Good for '+o.good}})),
      change:function(id,box){
        var o=outlineById(id),nm=o?(title?title+' - ':'')+o.name:'';
        if(!box.value.trim()||box.value===auto){box.value=nm;auto=nm}
      }}});
  if(r===null)return;
  var o=outlineById(r.choice);
  await newNoteIn(dir,r.text.trim()||null,o?outlineText(o,title):'');
}
// "Make a screenplay copy": the note's text as a new .fountain script beside it. The note is left alone.
async function toScreenplay(rel){
  await flush();
  var nrel=await uniqueRel(dirOf(rel),baseName(rel).replace(SCRIPTX,''));
  await writeText(absPath(nrel),await readText(absPath(rel)));
  tree=await scanTree();await openScript(nrel);toast('Created “'+baseName(nrel)+'”');
}
async function refreshScripts(){tree=await scanTree();renderDrawer()}
// Opens a Binder: repairs its .binder folder if needed, then opens the screenplay used last (or the first one, or a new one)
var quietOpen=false;                                         // set by Back and Forward (navShow)
// A phone or tablet (a touch screen and no mouse): words that say Click elsewhere say Tap there
function touchFirst(){try{return mobile||matchMedia('(hover:none) and (pointer:coarse)').matches}catch(e){return false}}
// Words in the page that a touch screen says differently (data-touch: Right-click → Long-press), swapped once at startup
setTimeout(function(){if(touchFirst())[].forEach.call(document.querySelectorAll('[data-touch]'),function(e){e.textContent=e.dataset.touch})},0);
// Android: does InText have All files access? (scripts/android-patch.mjs InTextStorage; true where there's no such question)
function allFilesOk(){try{return !(typeof window!=='undefined'&&window.InTextStorage&&!window.InTextStorage.allFiles())}catch(e){return true}}
var storageOkBefore=allFilesOk(),askedAllFiles=false;   // (asked about it once per session, when a Binder looks empty)
var tooBigSaid={};                                           // Binders already said to be too big to list (scanTree), this session
async function openBinder(path){
  try{
    await flush();
    var t=await readTree(path);                             // fails here if the folder is gone or access was lost
    // Android without All files access: a folder another app keeps in sync shows nothing InText didn't make itself
    if(!allFilesOk()&&!flatRels(t).length&&!askedAllFiles){
      askedAllFiles=true;
      ask({title:'This folder looks empty to InText',message:'Android shows InText only the files InText made itself. If another app keeps your screenplays here (a synced vault, say), turn on All files access for InText, then come back.',ok:'Turn On All Files Access'})
        .then(function(go){if(go)try{window.InTextStorage.ask()}catch(e){}}).catch(function(){});
    }
    if(t.over&&!quietOpen){
      if(!(await tooBigBinder(path))){if(!binder)$('splash').classList.remove('closed');pickFolder().then(function(p){if(p)openBinder(p)}).catch(failed);return}
    }
    if(!(await checkFormat(join(path,'.binder'),true)))return;     // from a newer InText, and the writer chose not to open it
    binder=path;loose=false;addRecent(path);tree=t;
    try{expanded=JSON.parse(store(EXP+path)||'{}')}catch(e){expanded={}}
    var isNew=await initBinderDir();
    var fixed=await repairBinder(bpath(),flatRels(t));
    await loadDicts();
    await loadFonts(bpath());
    await loadImages();
    cardKinds=await cardListsIn(path).catch(function(){return cardKinds});
    var last=store(LAST+path),all=flatRels(t);
    // the one used last, or the first; one too big to open (limits.js) is passed over, with a word about it
    var tries=(last&&all.indexOf(last)>-1?[last]:[]).concat(all.filter(function(x){return x!==last}).slice(0,20)),opened=false;
    for(var tr of tries){try{await openScript(tr);opened=true;break}catch(e){if(!e.tooBig)throw e;toast(e.message,8000)}}
    var offer=false;if(!opened){await newScriptIn('');offer=true}  // (its title page is offered below, once the Binder is open)
    $('splash').classList.add('closed');
    warmSpell();
    if(fixed.length)toast('Repaired this Binder’s .binder folder: '+fixed.join('; ')+'. Damaged files were kept in .binder/repaired.',8000);
    // then the structure audit (a report, fixed only if the writer says so) and the older screenplays at the top (offered):
    // after the screenplay is open, one panel at a time (dialogs.js)
    // A new Binder first gets its setup (the decisions it needs, defaults picked); one whose backup schedule was chosen has its
    // spare backups thinned on that schedule (choosing it was the go-ahead)
    // Reached by Back or Forward (quietOpen): just the screen you went back to. The checks ran when you opened it, and asking
    // again (Old Drafts' "Not now", the audit) for a step back through the history is in the way.
    if(quietOpen)return;
    (isNew?openSetup(path):autoThin(path)).catch(function(e){console.warn('backups',e)})
      .then(function(){if(offer&&fileRel)offerTitlePage(fileRel)})
      .then(function(){return runAudit()}).catch(function(e){console.warn('audit',e)}).then(function(){return offerOldDrafts()}).catch(failed);
    // sync conflict copies are listed by the structure audit (runAudit), and marked ! in the Binder tab
  }catch(e){toast('Could not open that Binder: '+((e&&e.message)||e),6000)}
}
$('spOpen').onclick=$('spNew').onclick=function(){pickFolder().then(function(p){if(p)openBinder(p)}).catch(failed)};
// Pick a cover to open it (shelf.js handles scrolling, dragging and spines on a touch screen)
wireShelf($('spRecent'),function(p){(SCRIPTX.test(p)?openPath(p):openBinder(p)).catch(failed)});
$('spNewS').onclick=function(){newLooseAsk().catch(failed)};
$('spUpd').onclick=function(){checkForUpdate(true)};
$('spSet').onclick=function(){openLook()};                     // the start page's way into Settings (it opens over the start page)
$('spOpenS').onclick=function(){openScreenplayDialog().catch(failed)};

/* --- loose screenplays: not in any binder --- */
// Their InText files (backups, fonts, styling, pictures, dictionary) go in a central .binder in the app's configuration folder.
// The Binder tab then shows just that one file.
// The order in the Binder tab, in every folder: screenplays first, then folders, then notes; each by name (2 before 10).
// The desktop, web and server versions each read the folders their own way; the order is set here, once, for all of them.
var SCRIPT_FILE=/\.fountain$/i;
function treeRank(n){return SCRIPT_FILE.test(n.name)&&!n.dir?0:n.dir?1:2}
function orderTree(nodes){
  return (nodes||[]).map(function(n){return n.dir&&Array.isArray(n.children)?Object.assign({},n,{children:orderTree(n.children)}):n})
    .sort(function(a,b){return treeRank(a)-treeRank(b)||cmpName(stem(a),stem(b))||cmpName(a.name,b.name)});
}
// by name without the extension, so "Untitled" comes before "Untitled 2" (a space sorts before the dot of ".fountain")
function stem(n){return n.dir?n.name:n.name.replace(/\.[^.]+$/,'')}
function cmpName(a,b){return a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'})
}
// (over: the folder was too big to list in full, limits.js; kept through the reordering)
async function readTree(root,rel){var r=await readTreeRaw(root,rel),o=orderTree(r);if(r&&r.over)o.over=true;return o}
// Opening a folder past TREE_FILES screenplays and notes or TREE_DIRS folders: most likely the wrong folder (a home folder,
// a whole drive). The writer says whether to open what was found anyway.
async function tooBigBinder(path){
  return (await ask({title:'This folder is very big',message:'“'+baseName(path)+'” has more than '+TREE_FILES.toLocaleString()+' screenplays and notes, or more than '+TREE_DIRS.toLocaleString()+' folders, so InText stopped looking. Is it the folder you meant to open as a Binder?',choices:[
    {label:'Choose another folder',value:'other'},{label:'Open what was found',value:'open'}]}))==='open';
}
async function scanTree(){
  if(loose)return fileRel?[{name:baseName(fileRel),rel:fileRel,dir:false}]:[];
  var t=await readTree(binder);
  if(t.over&&!tooBigSaid[binder]){tooBigSaid[binder]=1;toast('This Binder is too big to list in full: the Binder tab shows the first '+TREE_FILES.toLocaleString()+' screenplays and notes.',6000)}
  cardKinds=await cardListsIn(binder).catch(function(){return {characters:[],scenes:[]}});
  return t;
}
/* --- Tidying a Binder as it opens ---
   Notes (.md, .markdown, .txt) belong in the Binder's Notes folder, where + Note makes them: the ones at the top, and the ones in
   other folders (Research/ideas.md becomes Notes/Research/ideas.md, so their grouping stays). Cards stay where they are: any
   note in Characters or Scenes that a card list links to, or that is a card (#character, #scene) or a card list. The structure
   audit lists them and moves them only if the writer says so: any folder can be opened as a Binder, and moving every README in,
   say, Documents without asking would be a mess to undo. Folders that hold a code project (a .git folder) are left alone
   altogether. Moved, never deleted, never over another file (a clash gets " 2"); styling, backups and the open file follow.
   Then, if several screenplays sit at the top, InText offers to move all but the most recently changed into Old Drafts. */
var NOTES_DIR='Notes',OLD_DRAFTS='Old Drafts',NOTE_FILE=/\.(md|markdown|txt)$/i;
async function notesToSort(){
  if(loose||!binder)return [];
  // a folder with a .git folder in it is someone's code project: its READMEs are part of it (cached per folder, one check each)
  var git={},isCode=async function(d){
    if(!(d in git))git[d]=(d&&await isCode(dirOf(d)))||(await exists(join(absPath(d),'.git')).catch(function(){return false}));
    return git[d];
  };
  var linked={};for(var k in cardLinks)cardLinks[k].forEach(function(g){g.cards.forEach(function(c){linked[c.rel]=1})});
  var cardDirs=Object.keys(CARD_FOLDERS).map(function(k){return CARD_FOLDERS[k]}),moves=[];
  for(var rel of flatRels(tree)){
    if(!NOTE_FILE.test(rel)||rel.indexOf(NOTES_DIR+'/')===0)continue;
    if(rel.indexOf('/')>0&&cardDirs.indexOf(rel.split('/')[0])>-1){
      if(linked[rel])continue;
      var txt=await readText(absPath(rel)).catch(function(){return ''});
      if(/(^|\n)#(character|scene)\s*$/m.test(txt)||isCardList(txt))continue;     // a card (or a card list) no list links to yet
    }
    if(await isCode(dirOf(rel)))continue;
    moves.push(rel);
  }
  return moves;
}
// Moves the notes notesToSort found (the audit's fix). The tree is read again once at the end, not after every note.
async function sortNotes(moves){
  var done=[];
  for(var r of moves){
    if(!(await exists(absPath(r))))continue;
    var dest=NOTES_DIR+(dirOf(r)?'/'+dirOf(r):'');
    await ensureDir(absPath(dest));
    var to=await uniqueRel(dest,baseName(r).replace(/\.[^.]+$/,''),extOf(r));
    await movePath(r,to,false,true);done.push([r,to]);
  }
  if(done.length)await refreshScripts();
  return done;
}
// Several screenplays at the top of the Binder: offer to move all but the newest into Old Drafts. "Not now" asks next time;
// "Keep them here" stops asking until the screenplays at the top change. Nothing happens if their times can't be told.
// Not in a Series Binder (its episodes sit at the top on purpose). An Untitled screenplay, not yet named, doesn't count: it's
// someone starting something, not the newest draft of what's there. "Keep them here" means for good (Binder Settings can offer
// it again); before, it lasted only until the screenplays at the top changed.
async function offerOldDrafts(){
  if(loose||!binder)return;
  var b=binder;if((await kindOf(b))==='series'||b!==binder)return;
  var roots=flatRels(tree).filter(function(r){return r.indexOf('/')<0&&/\.fountain$/i.test(r)&&!/^Untitled( \d+)?\.fountain$/i.test(r)});
  if(roots.length<2)return;
  var key=roots.slice().sort().join('\n'),kept=store('fountain:keepdrafts:'+b);if(kept==='*'||kept===key)return;
  var times=await Promise.all(roots.map(function(r){return fileTime(absPath(r))}));
  if(!times.some(Boolean))return;
  var ni=times.indexOf(Math.max.apply(null,times)),newest=roots[ni],old=roots.filter(function(r,i){return i!==ni});
  var nm=function(r){return '“'+r.replace(/\.fountain$/i,'')+'”'};
  var v=await ask({title:'Move older drafts?',message:'This Binder has '+roots.length+' screenplays at the top. Keep '+nm(newest)+' (changed most recently) here, and move '
    +(old.length===1?nm(old[0]):'the other '+old.length+' ('+old.map(nm).join(', ')+')')+' into an Old Drafts folder?',
    choices:[{label:'Move to Old Drafts',value:'move'},{label:'Not now',value:'later'},{label:'Keep them here',value:'keep'}],ok:'OK'});
  if(b!==binder)return;                                      // another Binder opened meanwhile
  if(v==='keep'){store('fountain:keepdrafts:'+b,'*');return}
  if(v!=='move')return;
  await ensureDir(absPath(OLD_DRAFTS));expanded[OLD_DRAFTS]=expanded[OLD_DRAFTS]||false;
  for(var r of old){var to=await uniqueRel(OLD_DRAFTS,r.replace(/\.fountain$/i,''),'.fountain');await movePath(r,to,false)}
  toast('Moved '+(old.length===1?'1 screenplay':old.length+' screenplays')+' into Old Drafts.',4500);
}

/* --- Structure audit, every time a Binder opens ---
   After the .binder health check (repairs what's damaged on its own), InText looks over the Binder's structure and reports
   what it finds in a panel, fixing only what the writer ticks:
   - card lists: links to cards that are gone, cards listed twice, cards no list has;
   - leftovers: backups and remembered folds of files that are gone, pictures listed but missing, pictures nothing uses,
     backups to thin out (audit.js backupsToThin);
   - folders and names: notes outside Notes, empty folders, names Windows can't hold (: ? * ...), sync conflict copies;
   - in the screenplays: [[image: ...]] with no such picture, title pages further down that need the title page repair.
   Some findings only need the writer's eyes (a conflict copy, a missing picture); they're listed without a checkbox.
   Fixes move or rename, and anything taken away goes to the Trash. "Leave it" stops the panel until something new turns up. */
var AUDIT_GROUPS=['Cards','Leftovers','Folders and names','In the screenplays'];
var THIN_AT=30;
// How a Binder's backups are thinned: in its .binder/binder.json ("backups": {mode, days, keep}), so it travels with the Binder
// (synced, zipped, opened on another computer) like everything else InText keeps for it. Read through audit.js backupRule, which
// fills in the defaults and keeps the numbers sensible.
// chosen: the writer picked this schedule (Backups panel, or a new Binder's setup). That is their go-ahead for InText to thin on
// it by itself (autoThin); without it the defaults only shape what the structure audit offers, and nothing goes unasked.
async function backupRuleOf(b){var info=await readJson(join(join(b,'.binder'),'binder.json'),null),c=!!(info&&info.backups&&typeof info.backups==='object');return Object.assign(backupRule(c?info.backups:null),{chosen:c})}
// The spare backups by a Binder's rule ([] if it has no backups folder); THIN_AT by age, a tenth of N (at least 5) by number, so
// the Trash gets one folder now and then, not a file at every save
async function spareBackups(b,rule){
  var bd=join(join(b,'.binder'),'backups'),names=[];try{names=(await listDir(bd)).filter(function(en){return !en.dir}).map(function(en){return en.name})}catch(e){return []}
  var wanted=new Set();(b===binder&&!loose?flatRels(tree):await listFiles(b,'').then(function(l){return l.map(function(r){return r.replace(/^\//,'')})}).catch(function(){return []}))
    .concat(cardKinds.characters,cardKinds.scenes).forEach(function(x){wanted.add(backupBaseOf(x)+extOf(x))});
  var thin=backupsToThin(names,wanted,new Date(),rule);
  return thin.length>=(rule.mode==='count'?Math.max(5,Math.ceil(rule.keep/10)):THIN_AT)?thin:[];
}
// Thinning on the writer's chosen schedule, as the Binder opens and when the schedule is saved: the spare backups go to the
// Trash together, as one folder, and InText says how many. Nothing happens if no schedule was chosen.
async function autoThin(b){
  var rule=await backupRuleOf(b);if(!rule.chosen)return 0;
  var thin=await spareBackups(b,rule);if(!thin.length)return 0;
  await trashTogether(join(join(b,'.binder'),'backups'),thin,'Older backups',b);
  toast('Moved '+thin.length+' older backups to the '+trashName+', on this Binder’s backup schedule.',5000);
  return thin.length;
}
function ruleText(r){return r.mode==='count'?'InText keeps each file’s newest '+r.keep+' backups.':'InText keeps every backup from the last day, one a day for the last '+r.days+' days and one a week before that.'}
// Set Up <name>: a Binder that was just created. It asks the decisions a Binder needs, with the defaults already picked: today
// that's the backup schedule (fonts, pictures and the rest need no decision until they're used). "Use these settings" saves
// them; "Later" leaves the schedule unchosen (the structure audit asks before thinning; Binder Settings can choose it any time).
var bkBinder=null;
async function openSetup(b){
  var r=await backupRuleOf(b);bkBinder=b;
  $('bkH').textContent='Set Up '+baseName(b);$('bkX').textContent='Later';$('bkGo').textContent='Use these settings';
  $('bkInfo').textContent='A new Binder needs two decisions: what it’s for, and how its backups are thinned out. The usual choices are picked; change them if you like. (Binder Settings, the gear at the bottom of the Binder tab, changes them later.)';
  $('bkAge').checked=r.mode==='age';$('bkCount').checked=r.mode==='count';$('bkDays').value=r.days;$('bkKeep').value=r.keep;
  var k0=await kindOf(b);showKinds('bkKinds',k0==='undefined'?'feature':k0);   // most projects are features: picked unless it says otherwise
  $('bkd').hidden=false;
}
// Saving a schedule (the setup, or Binder Settings): kept in .binder/binder.json, and, since choosing it is the go-ahead, the
// spare backups are thinned on it straight away
async function saveBackupRule(b,r){
  await saveBinderInfo(b,{backups:r});
  toast('Saved. '+ruleText(r),4000);
  return autoThin(b);
}
// binder.json: the Binder's own settings, each kept alongside the rest of the file
async function saveBinderInfo(b,more){
  var p=join(join(b,'.binder'),'binder.json'),info=await readJson(p,{});
  await writeJson(p,Object.assign({},info&&typeof info==='object'?info:{},more));
}
/* --- What a Binder is for: a Feature, a Series or a Short ---
   Asked when a Binder is created (Feature picked), changeable in Binder Settings, kept in binder.json as "kind". For now it's a
   label beside the Binder's name under On Your Shelf; later it can shape what InText offers for each kind of project. */
// 'undefined' is a choice too ("not saying yet"), and what a Binder without a kind is shown as
var KINDS={feature:'Feature',series:'Series',short:'Short',undefined:'Undefined'},binderKinds={};   // binder path -> kind
async function kindOf(b){var info=await readJson(join(join(b,'.binder'),'binder.json'),null);var k=info&&typeof info.kind==='string'&&Object.prototype.hasOwnProperty.call(KINDS,info.kind)?info.kind:'undefined';binderKinds[b]=k;if(rememberKind(b,k)&&!$('splash').classList.contains('closed'))spKindsLater();return k}
// The start page's Binder covers say what each is for: the Binders on it are looked at once it shows, and it's redrawn if any
// label changed (shelf.js remembers them, so the next start shows them straight away)
var spKindsT=0;function spKindsLater(){clearTimeout(spKindsT);spKindsT=setTimeout(function(){if(!$('splash').classList.contains('closed'))$('spRecent').innerHTML=shelfHtml(shelfAll())},150)}
// A row of choices: the one whose data-<attr> is val is chosen (filled, aria-checked), and the highlight slides to it. Every
// .kinds row goes through this (what a Binder is for, the backup interval, the update schedule).
function pickSeg(box,attr,val){Array.prototype.forEach.call(box.querySelectorAll('[data-'+attr+']'),function(x){var on=x.dataset[attr]===String(val);x.classList.toggle('on',on);x.setAttribute('aria-checked',String(on))});segMark(box)}
function showKinds(box,k){pickSeg($(box),'kind',k)}
// A row of choices (.kinds): its highlight slides to the chosen one, like the theme picker's. Columns come from the grid itself
// (a phone wraps six choices into two rows of three), so the highlight moves across and down in steps of one choice.
function segMark(box){
  if(!box||!box.querySelectorAll||typeof getComputedStyle!=='function')return;
  var bs=Array.prototype.slice.call(box.querySelectorAll('button')),i=bs.findIndex(function(b){return b.classList.contains('on')});
  var g=getComputedStyle(box).gridTemplateColumns||'',m=g.match(/repeat\((\d+)/),cols=m?+m[1]:g.split(' ').filter(Boolean).length||bs.length;
  box.style.setProperty('--cols',cols);box.style.setProperty('--rows',Math.ceil(bs.length/cols));
  box.style.setProperty('--seg-on',i<0?0:1);
  if(i>-1){box.style.setProperty('--x',i%cols);box.style.setProperty('--y',Math.floor(i/cols))}
}
function pickedKind(box){var x=$(box).querySelector('[data-kind].on');return x?x.dataset.kind:''}
$('bkKinds').addEventListener('click',function(e){var x=e.target.closest('[data-kind]');if(x)showKinds('bkKinds',x.dataset.kind)});
$('bsDrafts').addEventListener('change',function(){if(!binder||loose)return;store('fountain:keepdrafts:'+binder,this.checked?'':'*')});
$('bsKinds').addEventListener('click',function(e){
  var x=e.target.closest('[data-kind]');if(!x||!binder||loose)return;var b=binder,k=x.dataset.kind,was=binderKinds[b]||'undefined';
  showKinds('bsKinds',k);binderKinds[b]=k;rememberKind(b,k);
  saveBinderInfo(b,{kind:k}).then(function(){renderDrawer();return episodesForKind(b,was,k)}).catch(failed);
});
// Right-click a Binder's label under On Your Shelf: choose what it's for, for any Binder on the Shelf (open or not). The same
// choice as Binder Settings › What it's for, kept in that Binder's binder.json.
function kindMenu(b){
  var cur=binderKinds[b]||'undefined';
  return [{header:'What '+baseName(b)+' is for'}].concat(Object.keys(KINDS).map(function(k){
    return {label:KINDS[k],hint:k===cur?'✓':'',run:function(){setKind(b,k).catch(failed)}};
  }));
}
async function setKind(b,k){
  if(!Object.prototype.hasOwnProperty.call(KINDS,k))return;
  var was=binderKinds[b]||await kindOf(b);
  binderKinds[b]=k;rememberKind(b,k);
  await saveBinderInfo(b,{kind:k});
  if(b===binder&&!loose&&!$('bsetd').hidden)showKinds('bsKinds',k);     // Binder Settings open on it: follow
  renderDrawer();
  await episodesForKind(b,was,k);
}
// A Binder's label changed to or from Series: its screenplays' episode fields (episode.js), asked about once for the whole
// Binder (open or not). Out of a Series: keep each episode title as the screenplay's Subtitle, or remove it (the episode number
// goes either way). Into one: make each Subtitle the episode title, or leave them. Cancel leaves the files as they are (the
// fields then show in the title page panel with its other fields). Each screenplay is backed up before it's rewritten; the
// open one changes in place, through the usual save.
async function episodesForKind(b,was,now){
  if((was==='series')===(now==='series'))return;
  var out=was==='series',here=b===binder&&!loose;
  if(here)closeTitlePanel();                                  // (its fields are the other kind's now)
  var rels=flatRels(here?tree:await readTree(b)).filter(function(r){return /\.fountain$/i.test(r)}),hits=[];
  for(var r of rels){
    var open=here&&r===fileRel&&!mdMode,m=null;
    if(open)m=meta;else{try{m=splitMeta(await readText(join(b,r))).meta}catch(e){continue}}
    if(out?hasEpisode(m):!!subtitleToEpisode(m))hits.push(r);
  }
  if(!hits.length)return;
  var nm='“'+baseName(b)+'”',one=hits.length===1;
  var v=out?await ask({title:'Keep the episode titles?',message:nm+' isn’t a Series anymore, and '+(one?'1 screenplay has':hits.length+' screenplays have')+
      ' an episode title or number. Keep each episode title as the screenplay’s Subtitle, or remove it? Episode numbers are removed either way. A backup of each screenplay is kept first.',
      choices:[{label:'Keep as subtitles',value:'keep'},{label:'Remove them',value:'remove'}],cancel:'Leave as they are'})
    :await ask({title:'Make the subtitles episode titles?',message:nm+' is a Series now, and '+(one?'1 screenplay has':hits.length+' screenplays have')+
      ' a Subtitle. Make each one the screenplay’s episode title? A backup of each screenplay is kept first.',
      choices:[{label:'Make them episode titles',value:'ep'}],cancel:'Leave them'});
  if(!v)return;
  var fn=out?function(m){return episodeToSubtitle(m,v==='keep')}:subtitleToEpisode,done=0;
  for(var h of hits){
    try{
      if(b===binder&&!loose&&h===fileRel&&!mdMode){
        await backup();var nmeta=fn(meta);if(!nmeta)continue;
        meta=nmeta;setMetaInputs();queueSave();await flush();done++;continue;
      }
      var p=join(b,h),t=await readText(p),nt=retitle(t,fn);if(nt==null)continue;
      var bd=join(join(b,'.binder'),'backups');await ensureDir(bd);await writeText(join(bd,backupName(h)),t);
      await writeText(p,nt);done++;
    }catch(e){console.warn('episode titles',h,e)}
  }
  if(!done)return;
  var n=done===1?'1 screenplay':done+' screenplays';
  toast(out?(v==='keep'?'Episode titles are subtitles now in '+n+'.':'Removed the episodes from '+n+'.'):'Subtitles are episode titles now in '+n+'.',4500);
}
/* --- The bottom of the Binder tab, and Binder Settings ---
   Backups (bottom left) opens the Backups panel above; the gear (bottom right) opens Binder Settings, for the Binder that's
   open: the fonts installed in it (remove, or install more in the Fonts panel), its pictures (with what uses each; remove), and
   what of it is in the Trash (Restore… where InText keeps its own). Removing a font or a picture moves its file to the Trash
   like everything else. Empty Trash, red, between the two, is the one thing in InText that deletes for good, so it says exactly
   that and asks first (native.js binderTrash / emptyBinderTrash). */
$('bbBk').onclick=function(){if(binder&&!loose)openBackupList().catch(failed)};
$('bbSet').onclick=function(){openBinderSettings().catch(failed)};
// Refresh: reads the Binder's folder again (files added, moved or removed in Finder, Explorer or by a sync service), with its
// card lists, and redraws the tree. Unsaved typing is saved first, so the tree and the open file agree.
$('bbRef').onclick=async function(){
  if(!binder||loose)return;
  var b=this;b.disabled=true;
  try{await flush();delete otherTrees[binder];await refreshScripts();toast('Refreshed '+baseName(binder)+'.',2000)}
  catch(e){failed(e)}
  b.disabled=false;
};
async function openBinderSettings(){
  if(!binder||loose)return;
  // where it is: the real folder in the app; in the browser or on a server, its place there ("In this browser/Sunset Nights")
  $('bsWhere').textContent=isTauri()?binder:binder.replace(/^\/(web|srv)\/?/,fbName+'/').replace(/^\/disk\/[^\/]+\//,'');
  // the backup schedule: filled in once as the panel opens (not on every refresh, so it never undoes what's being typed)
  showKinds('bsKinds',await kindOf(binder));
  $('bsDrafts').checked=store('fountain:keepdrafts:'+binder)!=='*';
  var r=await backupRuleOf(binder);
  $('bsAge').checked=r.mode==='age';$('bsCount').checked=r.mode==='count';$('bsDays').value=r.days;$('bsKeep').value=r.keep;
  ruleNote(r);
  $('bsetd').hidden=false;
  await renderBinderSettings();
}
// Under the schedule: what saving it means. Chosen, InText thins on it by itself; not yet chosen, the audit asks first.
function ruleNote(r){
  // by number, what that comes to in time at the backup interval (Settings › Saving), while writing steadily
  var hrs=function(n){var h=n*backupMinutes()/60;return h<1.5?'about '+Math.round(h*60)+' minutes':h<36?'about '+Math.round(h)+' hours':'about '+Math.round(h/8)+' writing days of 8 hours'};
  var cover=$('bsCount').checked?' At a backup every '+backupMinutes()+' minutes (Settings › Saving), '+(+$('bsKeep').value||r.keep)+' backups cover up to '+hrs(+$('bsKeep').value||r.keep)+' of writing (less when files are opened often, since each opening also makes one).':'';
  $('bsRuleNote').textContent=(r.chosen?'Backups beyond this schedule go to the '+trashName+' on their own as the Binder opens, together in one folder.'
    :'No schedule chosen yet, so the structure audit asks before thinning. Saving one is your go-ahead: from then on, backups beyond it go to the '+trashName+' on their own as the Binder opens.')+cover;
}
var curRule=function(){return backupRule({mode:$('bsCount').checked?'count':'age',days:$('bsDays').value,keep:$('bsKeep').value})};
$('bsDays').addEventListener('input',function(){$('bsAge').checked=true;backupRuleOf(binder).then(function(r){ruleNote(Object.assign(curRule(),{chosen:r.chosen}))})});
$('bsKeep').addEventListener('input',function(){$('bsCount').checked=true;backupRuleOf(binder).then(function(r){ruleNote(Object.assign(curRule(),{chosen:r.chosen}))})});
['bsAge','bsCount'].forEach(function(id){$(id).addEventListener('change',function(){backupRuleOf(binder).then(function(r){ruleNote(Object.assign(curRule(),{chosen:r.chosen}))})})});
$('bsRuleGo').onclick=function(){
  var b=binder;if(!b||loose)return;
  var r=backupRule({mode:$('bsCount').checked?'count':'age',days:$('bsDays').value,keep:$('bsKeep').value});
  $('bsDays').value=r.days;$('bsKeep').value=r.keep;                 // what was kept, if a number was out of range
  saveBackupRule(b,r).then(function(){ruleNote(Object.assign({chosen:true},r));return renderBinderSettings()}).catch(failed);
};
async function renderBinderSettings(){
  if($('bsetd').hidden)return;
  var b=binder;
  $('bsFonts').innerHTML=fonts.length?fonts.map(function(f){return '<div class="fi"><span style="font-family:\''+esc(f.family)+'\'">'+esc(f.family)+'</span><button data-rmf="'+esc(f.family)+'">Remove</button></div>'}).join('')
    :'<p class="hint">No fonts installed. The Writing Desk and PDFs use Courier Prime.</p>';
  // pictures: every file in .binder/images, with how many screenplays use it (unsaved changes saved first, so it's current)
  await flush();
  var names=[];try{names=(await listDir(imgDir())).filter(function(e){return !e.dir&&e.name[0]!=='.'}).map(function(e){return e.name}).sort()}catch(e){}
  var uses={};
  for(var r of flatRels(tree).filter(function(x){return /\.fountain$/i.test(x)})){
    var t=await readText(absPath(r)).catch(function(){return ''});
    new Set(imageRefs(t).map(function(m){return m.name})).forEach(function(n){uses[n]=(uses[n]||0)+1});
  }
  if(b!==binder)return;
  $('bsImgs').innerHTML=names.length?names.map(function(n){var u=uses[n]||0;
    return '<div class="fi"><span>'+esc(n)+'<small>'+(u?'in '+u+' screenplay'+(u===1?'':'s'):'not used')+'</small></span><button data-rmi="'+esc(n)+'" data-uses="'+u+'">Remove</button></div>'}).join('')
    :'<p class="hint">No pictures yet. Right-click in a screenplay › Insert picture here… adds one.</p>';
  // the Trash: what InText removed from inside this Binder
  var tr={supported:false,count:0};try{tr=await binderTrash(b)}catch(e){tr={supported:false,count:0,error:(e&&e.message)||String(e)}}
  if(b!==binder)return;
  $('bsTrash').textContent=tr.error?'Couldn’t read the '+trashName+': '+tr.error
    :!tr.supported?'Files InText removes from this Binder go to the Finder’s Trash. Empty it from the Finder (InText can’t reach it item by item).'
    :tr.count?tr.count+' item'+(tr.count===1?'':'s')+' removed from this Binder '+(tr.count===1?'is':'are')+' in the '+trashName+'.'
    :'Nothing from this Binder is in the '+trashName+'.';
  $('bsRestore').hidden=!tr.items||!tr.count;                 // the browser and the server can put things back from here
}
$('bsetX').onclick=function(){$('bsetd').hidden=true};
$('bsetd').addEventListener('click',function(e){if(e.target===this)this.hidden=true});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('bsetd').hidden&&$('fontd').hidden&&$('ask').hidden)$('bsetd').hidden=true});
$('bsFontAdd').onclick=function(){openFonts()};
$('bsRestore').onclick=function(){restoreTrash().then(renderBinderSettings).catch(failed)};
$('bsFonts').addEventListener('click',function(e){
  var bt=e.target.closest('button[data-rmf]');if(!bt)return;var fam=bt.dataset.rmf;
  ask({title:'Remove the font “'+fam+'”?',message:'Its file goes to the '+trashName+'. Text styled with it falls back to the default font.',ok:'Move to '+trashName,danger:true})
    .then(function(ok){if(ok)return removeFont(fontDir(),fam).then(renderBinderSettings)}).catch(failed);
});
$('bsImgs').addEventListener('click',function(e){
  var bt=e.target.closest('button[data-rmi]');if(!bt)return;var n=bt.dataset.rmi,u=+bt.dataset.uses;
  ask({title:'Remove the picture “'+n+'”?',message:'Its file goes to the '+trashName+'.'+(u?' '+(u===1?'A screenplay uses it':u+' screenplays use it')+': the [[image: '+n+']] line'+(u===1?' stays and shows':'s stay and show')+' that the picture is missing.':''),ok:'Move to '+trashName,danger:true})
    .then(function(ok){if(!ok)return;return removePath(join(imgDir(),n)).then(function(){delete images[n];dropImgUrl(n);return saveImages()}).then(renderBinderSettings)}).catch(failed);
});
// Empty Trash is quiet until there's something to empty: dimmed with nothing of this Binder's in the Trash (still clickable,
// to say so), outlined in red when there is, filled red only under the pointer. On a Mac, where the Finder's Trash can't be
// counted, it stays ready. Looked up when the Binder tab's bar shows, which a removal redraws; a quick check, debounced.
var trashLookT=0;
function trashLook(){clearTimeout(trashLookT);trashLookT=setTimeout(function(){var b=binder;if(!b||loose)return;
  binderTrash(b).then(function(t){if(b===binder)$('bbTrash').classList.toggle('empty',t.supported&&!t.count)}).catch(function(){})},250)}
// Empty Trash (red, the middle of the Binder tab's bottom bar): the one thing in InText that deletes for good, so it always asks
// first, saying how many items and that it can't be undone. Where the Trash can't be emptied item by item (a Mac), it says so.
$('bbTrash').onclick=async function(){
  try{
    var b=binder;if(!b||loose)return;
    var tr=await binderTrash(b);
    if(!tr.supported){await ask({title:'Empty the Trash from the Finder',message:'On a Mac, files InText removes from '+baseName(b)+' are in the Finder’s Trash, which an app can’t empty item by item. Empty it from the Finder.',ok:'OK'});return}
    if(!tr.count){toast('Nothing from this Binder is in the '+trashName+'.',3000);return}
    var ok=await ask({title:'Empty the '+trashName+' for this Binder?',message:tr.count+' item'+(tr.count===1?'':'s')+' that InText removed from '+baseName(b)+' will be deleted for good. This can’t be undone. Anything else in the '+trashName+' is left alone.',ok:'Delete for good',danger:true});
    if(!ok)return;
    var n=await emptyBinderTrash(b);
    toast('Deleted '+n+' item'+(n===1?'':'s')+' from the '+trashName+' for good.',4000);
    await renderBinderSettings();trashLook();
  }catch(e){failed(e)}
};
// typing in a number picks its option
$('bkDays').addEventListener('input',function(){$('bkAge').checked=true});
$('bkKeep').addEventListener('input',function(){$('bkCount').checked=true});
// Set Up closes here, whichever way (Later, Escape, outside it, Use these settings): someone waiting on it (New Binder… in
// Move to Binder) carries on
var setupWait=null;
function closeSetup(){$('bkd').hidden=true;if(setupWait){var f=setupWait;setupWait=null;f()}}
$('bkX').onclick=closeSetup;
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('bkd').hidden)closeSetup();else if(e.key==='Enter'&&!$('bkd').hidden&&e.target.classList.contains('bkn'))$('bkGo').click()});
$('bkd').addEventListener('click',function(e){if(e.target===this)closeSetup()});
$('bkGo').onclick=function(){
  var b=bkBinder;if(!b)return closeSetup();$('bkd').hidden=true;
  var k=pickedKind('bkKinds'),was=binderKinds[b]||'undefined';binderKinds[b]=k;rememberKind(b,k);
  // saved before anyone waiting carries on (New Binder… moves a file in next)
  saveBinderInfo(b,{kind:k}).then(function(){renderDrawer();episodesForKind(b,was,k).catch(failed);return saveBackupRule(b,backupRule({mode:$('bkCount').checked?'count':'age',days:$('bkDays').value,keep:$('bkKeep').value}))}).catch(failed).then(closeSetup);
};
// Many files to the Trash as one item: moved into a folder named for what they are ("Older backups 2026-12-14 20-30-00") and the
// folder sent to the Trash, so restoring them is one step, not hundreds, and the Trash isn't flooded. If the Trash refuses the
// folder, the files go back where they were.
// (Every caller trashes backups, so their styling files and the copies no other backup uses go along: see backupExtras.)
async function trashTogether(dir,names,label,b){
  if(!names.length)return;
  names=names.concat(await backupExtras(dir,names));
  var box=join(b?join(b,'.binder'):bpath(),label+' '+stamp()),moved=[],at=function(d,r){return r.split('/').reduce(join,d)};
  await ensureDir(box);
  try{for(var n of names){if(n.indexOf('/')>0)await ensureDir(join(box,n.split('/')[0]));await renameFile(at(dir,n),at(box,n));moved.push(n)}await removePath(box)}
  catch(e){for(var m of moved)await renameFile(at(box,m),at(dir,m)).catch(function(){});await removePath(box).catch(function(){});throw e}
}
async function auditBinder(){
  if(loose||!binder||!tree)return [];
  var b=binder,F=[],rels=flatRels(tree),have=new Set(rels),add=function(group,id,text,fix){F.push({group:group,id:id,text:text,fix:fix||null})};
  var nm=function(r){return '“'+baseName(r).replace(SCRIPTX,'')+'”'},list=function(a){return a.slice(0,4).join(', ')+(a.length>4?' and '+(a.length-4)+' more':'')};
  // -- card lists
  var listed={characters:new Set(),scenes:new Set()};
  for(var kind in cardLinks)for(var g of cardLinks[kind]){
    var lp=join(b,g.list),lt=await readText(lp).catch(function(){return null});if(lt===null)continue;
    g.cards.forEach(function(c){listed[kind].add(c.rel)});
    var pr=listProblems(lt,CARDS_DIR,have),gname=kind==='characters'?'Character Cards':g.title+' Scene Cards';
    if(pr.missing.length)add('Cards','gone:'+g.list+':'+pr.missing.map(function(c){return c.rel}).join(','),gname+' lists '+(pr.missing.length===1?'a card that is':pr.missing.length+' cards that are')+' gone: '+list(pr.missing.map(function(c){return c.label}))+'. Take '+(pr.missing.length===1?'it':'them')+' off the list.',
      (function(lp,drop){return async function(){await writeText(lp,pruneList(await readText(lp),CARDS_DIR,drop))}})(lp,new Set(pr.missing.map(function(c){return c.rel}))));
    if(pr.dups.length)add('Cards','dup:'+g.list+':'+pr.dups.map(function(c){return c.rel}).join(','),gname+' lists '+list(pr.dups.map(function(c){return c.label}))+' more than once. Keep the first of each.',
      (function(lp){return async function(){await writeText(lp,pruneList(await readText(lp),CARDS_DIR,new Set()))}})(lp));
  }
  // cards no list has: a card in Characters or Scenes (tagged #character / #scene) that its list doesn't link to
  for(var r of rels){
    var top=r.split('/')[0],k2=top===CARD_FOLDERS.characters?'characters':top===CARD_FOLDERS.scenes?'scenes':null;
    if(!k2||!/\.md$/i.test(r)||listed[k2].has(r))continue;
    var ct=await readText(absPath(r)).catch(function(){return ''});
    if(!new RegExp('(^|\\n)#'+(k2==='characters'?'character':'scene')+'\\s*$','m').test(ct))continue;
    var label=(ct.match(/^#\s+(.+)$/m)||[])[1]||baseName(r).replace(/\.md$/i,''),target=null;
    if(k2==='characters')target=cardKinds.characters[0]||null;
    else{var st=(ct.match(/^[-*]\s+\*\*Screenplay:\*\*\s*(.+)$/m)||[])[1];if(st){var want=CARDS_DIR+'/'+sceneListFile(st.trim());if(cardKinds.scenes.indexOf(want)>-1)target=want}}
    add('Cards','orphan:'+r,nm(r)+' is a card that '+(target?(k2==='characters'?'the Character Cards list':'its Scene Cards list')+' doesn’t have. Add it to the list.':'no card list has (there’s no list for it to go on).'),
      target?(function(t,rel,label){return async function(){var p=join(b,t),old=await readText(p);await writeText(p,cardList(old,{heading:'',cards:[{label:(label.match(/(Scene\s+\S+:\s*.+)$/)||[])[1]||label,file:cardHref(rel)}]}))}})(target,r,label):null);
  }
  // -- leftovers
  // whose backups are still wanted: every file in the Binder, and the card lists in .binder/cards (they're opened and backed up too)
  var bases={};rels.concat(cardKinds.characters,cardKinds.scenes).forEach(function(x){bases[backupBaseOf(x)+extOf(x)]=1});
  var gone={},bdir=bpath('backups');
  try{(await listDir(bdir)).forEach(function(en){var o=!en.dir&&backupOwner(en.name);if(o&&!bases[o.base+o.ext])(gone[o.base+o.ext]=gone[o.base+o.ext]||[]).push(en.name)})}catch(e){}
  var gk=Object.keys(gone);
  if(gk.length){var nb=gk.reduce(function(a,k){return a+gone[k].length},0);
    add('Leftovers','backups:'+gk.sort().join('|'),nb+' backup'+(nb===1?'':'s')+' of '+(gk.length===1?'a file':gk.length+' files')+' no longer in the Binder ('+list(gk.map(function(k){return k.replace(/\.[^.]+$/,'')}))+'). Move them to the Trash (you can still get them back from there).',
      async function(){var all=[];gk.forEach(function(k){all=all.concat(gone[k])});await trashTogether(bdir,all,'Backups of files no longer in the Binder')})}
  // too many backups, and no schedule chosen yet: offered by the default rule (by age; audit.js backupsToThin). A chosen schedule
  // thins on its own (autoThin), so it isn't asked about here. "Leave it" holds until next month.
  var rule=await backupRuleOf(b),thin=rule.chosen?[]:await spareBackups(b,rule);
  if(thin.length){
    var tf={};thin.forEach(function(n){var o=backupOwner(n);tf[o.base]=1});var tk=Object.keys(tf),now=new Date();
    add('Leftovers','thin:'+(rule.mode==='count'?'n'+rule.keep:'d'+rule.days)+':'+now.getFullYear()+'-'+(now.getMonth()+1),
      thin.length+' older backups of '+(tk.length===1?tk[0]:tk.length+' files ('+list(tk)+')')+' can go: '+ruleText(rule)+' Move the rest to the Trash, together in one folder. (Choose a schedule with Backups, at the bottom of the Binder tab, and InText does this by itself.)',
      async function(){await trashTogether(bdir,thin,'Older backups')});
  }
  // A save cut off at the wrong moment leaves its newest text in a hidden ".Name.fountain.saving" next to the file (native.js
  // writeText). Offered back: as the file itself when that's gone, otherwise as a recovered copy beside it; never over anything.
  for(var sd of ['' ].concat(dirRels(tree))){
    var sents=await listDir(absPath(sd)).catch(function(){return []});
    for(var se of sents){var sm=!se.dir&&/^\.(.+)\.saving$/.exec(se.name);if(!sm)continue;
      (function(dir,leftover,real){
        var lrel=(dir?dir+'/':'')+real,ext=extOf(real),stem=real.slice(0,real.length-ext.length);
        add('Leftovers','saving:'+lrel,'An unfinished save of “'+real+'” was left behind'+(have.has(lrel)?' (newer than the file, perhaps). Keep it as “'+stem+' (recovered)'+ext+'”':'. Put it back as “'+real+'”')+'.',
          async function(){
            var from=join(absPath(dir),leftover);
            if(!(await exists(absPath(lrel)))){await renameFile(from,absPath(lrel));return}
            var to=await uniqueRel(dir,stem+' (recovered)',ext);await renameFile(from,absPath(to));
          });
      })(sd,se.name,sm[1]);
    }
  }
  var fp='fountain:folds:',sep=binder.indexOf('\\')>-1?'\\':'/',fk=[];
  try{for(var i=0;i<localStorage.length;i++){var key=localStorage.key(i);if(key&&key.indexOf(fp+binder+sep)===0){var fr=key.slice((fp+binder+sep).length).split(sep).join('/');if(!have.has(fr))fk.push(key)}}}catch(e){}
  // where you were in files no longer in the Binder: only a convenience, so forgotten without asking
  try{var pp='fountain:pos:'+binder+sep,pk=[];for(var j=0;j<localStorage.length;j++){var pkey=localStorage.key(j);if(pkey&&pkey.indexOf(pp)===0&&!have.has(pkey.slice(pp.length).split(sep).join('/')))pk.push(pkey)}pk.forEach(function(k){localStorage.removeItem(k)})}catch(e){}
  if(fk.length)add('Leftovers','folds:'+fk.length,'Folded scenes remembered for '+(fk.length===1?'a file':fk.length+' files')+' no longer in the Binder. Forget them.',async function(){fk.forEach(function(k){try{localStorage.removeItem(k)}catch(e){}})});
  var inames=Object.keys(images||{}),idir=bpath('images'),missingImg=[],used={},texts={};
  for(var n of inames)if(!await exists(join(idir,n)))missingImg.push(n);
  for(var s of rels.filter(function(x){return /\.fountain$/i.test(x)})){texts[s]=await readText(absPath(s)).catch(function(){return ''});imageRefs(texts[s]).forEach(function(m){used[m.name]=1})}
  if(missingImg.length)add('Leftovers','imgmissing:'+missingImg.join('|'),'Picture'+(missingImg.length===1?' ':'s ')+list(missingImg)+(missingImg.length===1?' is':' are')+' listed but the file is gone. Take '+(missingImg.length===1?'it':'them')+' off the list of pictures.',
    async function(){missingImg.forEach(function(n){delete images[n]});await saveImages()});
  var unused=inames.filter(function(n){return missingImg.indexOf(n)<0&&!used[n]});
  if(unused.length)add('Leftovers','imgunused:'+unused.join('|'),'Picture'+(unused.length===1?' ':'s ')+list(unused)+(unused.length===1?' isn’t':' aren’t')+' used in any screenplay. Move '+(unused.length===1?'it':'them')+' to the Trash.',
    async function(){for(var n of unused){await removePath(join(idir,n)).catch(function(){});delete images[n]}await saveImages()});
  // -- folders and names
  // notes outside Notes: listed, moved only if ticked (notesToSort says which, and leaves code projects alone)
  var strayNotes=await notesToSort().catch(function(){return []});
  if(strayNotes.length)add('Folders and names','notes:'+strayNotes.join('|'),(strayNotes.length===1?'A note sits':strayNotes.length+' notes sit')+' outside the Notes folder: '+list(strayNotes.map(function(r){return baseName(r)}))+'. Move '+(strayNotes.length===1?'it':'them')+' into Notes'+(strayNotes.some(function(r){return r.indexOf('/')>0})?' (notes in folders keep their folder inside Notes)':'')+'.',
    (function(m){return async function(){await sortNotes(m)}})(strayNotes));
  for(var d of dirRels(tree)){
    if(d===NOTES_DIR||d===OLD_DRAFTS)continue;               // InText's own folders may be empty
    var ents=await listDir(absPath(d)).catch(function(){return null});
    if(ents&&!ents.filter(function(en){return en.name!=='.DS_Store'&&en.name!=='desktop.ini'}).length)
      add('Folders and names','empty:'+d,'The folder '+nm(d)+' is empty. Move it to the Trash.',(function(d){return async function(){await removePath(absPath(d))}})(d));
  }
  // names Windows can't hold: files first, then folders deepest first, so each rename's path is still right when it runs
  var badFiles=rels.filter(function(x){return safeName(baseName(x))}),badDirs=dirRels(tree).filter(function(x){return safeName(baseName(x))}).sort(function(a,b){return b.split('/').length-a.split('/').length});
  badFiles.concat(badDirs).forEach(function(x){
    var isDir=badDirs.indexOf(x)>-1,to=safeName(baseName(x));
    add('Folders and names','name:'+x,nm(x)+' has characters in its name that Windows can’t use. Rename it “'+to.replace(SCRIPTX,'')+'”.',async function(){
      var ext=isDir?'':extOf(to),dest=await uniqueRel(dirOf(x),isDir?to:to.slice(0,to.length-ext.length),ext);await movePath(x,dest,isDir);
    });
  });
  rels.filter(function(x){return CONFLICT.test(baseName(x))}).forEach(function(x){
    add('Folders and names','conflict:'+x,nm(x)+' looks like a copy a sync service made when two versions clashed. Compare it with the original and keep what you need; InText leaves it alone.')});
  // -- in the screenplays
  for(var s2 in texts){
    imageRefs(texts[s2]).forEach(function(m){if(!images[m.name])add('In the screenplays','imgref:'+s2+':'+m.name,nm(s2)+', line '+m.line+': the picture “'+m.name+'” isn’t in this Binder. Put it back, or remove the [[image: '+m.name+']] line.')});
    var reps=midTitlePageRepairs(texts[s2]);
    if(reps.length)add('In the screenplays','midtp:'+s2+':'+reps.map(function(x){return x.line}).join(','),nm(s2)+' has a title page further down (line '+reps.map(function(x){return x.line}).join(', ')+') with lines InText can’t sort out ('+reps[0].notes[0]+'). Fix it the way the title page repair would.',
      (function(s2){return async function(){
        if(s2===fileRel){await flush();var t=await readText(absPath(s2));var nt=applyMidRepairs(t,midTitlePageRepairs(t));await writeText(absPath(s2),nt);setScript(fileRel,nt,autoNamed);diskText=nt}
        else{var t2=await readText(absPath(s2));await writeText(absPath(s2),applyMidRepairs(t2,midTitlePageRepairs(t2)))}
      }})(s2));
  }
  return F;
}
// The panel: the findings by group, the fixable ones ticked. Shown only when something hasn't been left before.
var auditFound=[];
async function runAudit(){
  var b=binder,F=await auditBinder();if(b!==binder||!F.length)return;
  var left=[];try{left=JSON.parse(store('fountain:auditleft:'+b)||'[]')}catch(e){}
  if(F.every(function(f){return left.indexOf(f.id)>-1}))return;     // nothing new since "Leave it"
  auditFound=F;
  $('auditList').innerHTML=AUDIT_GROUPS.map(function(g){
    var fs=F.map(function(f,i){return [f,i]}).filter(function(x){return x[0].group===g});if(!fs.length)return '';
    return '<h3>'+esc(g)+'</h3>'+fs.map(function(x){var f=x[0],i=x[1];
      return f.fix?'<label class="afix"><input type="checkbox" data-i="'+i+'" checked><span>'+esc(f.text)+'</span></label>'
        :'<div class="anote"><span aria-hidden="true">i</span><span>'+esc(f.text)+'</span></div>'}).join('');
  }).join('');
  auditCount();
  await new Promise(function(res){auditDone=res;$('auditd').hidden=false});
}
var auditDone=null;
function auditCount(){
  var boxes=[...$('auditList').querySelectorAll('input[type=checkbox]')],on=boxes.filter(function(c){return c.checked}).length;
  $('auditGo').hidden=!boxes.length;$('auditGo').disabled=!on;
  $('auditGo').textContent=on===boxes.length?'Fix all':'Fix '+on;
  $('auditX').textContent=boxes.length?'Leave it':'OK';
}
$('auditList').addEventListener('change',auditCount);
function closeAudit(){$('auditd').hidden=true;var d=auditDone;auditDone=null;if(d)d()}
$('auditX').onclick=function(){
  store('fountain:auditleft:'+binder,JSON.stringify(auditFound.map(function(f){return f.id})));closeAudit();
};
$('auditGo').onclick=async function(){
  var picks=[...$('auditList').querySelectorAll('input[type=checkbox]:checked')].map(function(c){return auditFound[+c.dataset.i]}),ok=0,bad=[];
  $('auditGo').disabled=true;
  for(var f of picks){try{await f.fix();ok++}catch(e){bad.push(f.text.split('.')[0])}}
  // what was left unticked (and what can't be fixed) counts as left: not asked about again until something new turns up
  store('fountain:auditleft:'+binder,JSON.stringify(auditFound.filter(function(f){return picks.indexOf(f)<0}).map(function(f){return f.id})));
  closeAudit();
  tree=await scanTree();renderDrawer();
  toast('Fixed '+ok+(ok===1?' thing':' things')+(bad.length?'. Couldn’t fix: '+bad.join('; '):'')+'.',bad.length?8000:4000);
};

/* --- Card folders: Characters and Scenes in the Binder tab ---
   The folders Create Character Cards and Create Scene Cards fill show as one row each, with their own icon. A click (Enter,
   a tap) opens the grid: the list in .binder/cards. A double-click (or ⋯ › Show cards) unfolds the cards the list links to,
   in its order, under the folder; anything else in the folder stays out of the way. Scenes can hold several screenplays'
   cards: it opens the open screenplay's list, or asks which, and unfolds each list under its screenplay's name. */
var cardKinds={characters:[],scenes:[]};                      // the lists in this Binder's .binder/cards, by kind
var cardLinks={characters:[],scenes:[]};                      // and what each lists: [{list, title, cards:[{label, rel}]}]
// Moves lists made before they lived in .binder (still in Characters or Scenes) into .binder/cards, links rewritten; then
// says which lists there are. A move, not a deletion: the file and everything the writer added to it go along.
async function cardListsIn(b){
  var dir=join(b,CARDS_DIR);
  for(var kind in CARD_FOLDERS){
    var folder=CARD_FOLDERS[kind],fp=join(b,folder),ents;
    try{ents=await listDir(fp)}catch(e){continue}            // no such folder
    for(var en of ents){
      var lg=!en.dir&&legacyList(en.name,baseName(b));if(!lg||lg.kind!==kind)continue;
      var from=join(fp,en.name),text=await readText(from).catch(function(){return null});
      if(text===null||!isCardList(text))continue;              // the writer's own note with a list-like name: theirs
      var to=join(dir,lg.to);if(await exists(to))continue;     // one is already there: leave this one be
      await ensureDir(dir);await renameFile(from,to);await writeText(to,relinkList(text,folder));
      if(fileRel===folder+'/'+en.name&&b===binder)fileRel=CARDS_DIR+'/'+lg.to;   // it was open: it's the same note, moved
    }
  }
  var out={characters:[],scenes:[]},links={characters:[],scenes:[]};
  try{(await listDir(dir)).forEach(function(en){var k=!en.dir&&listKind(en.name);if(k)out[k].push(CARDS_DIR+'/'+en.name)})}catch(e){}
  for(var k2 in out){
    out[k2].sort(function(x,y){return x.localeCompare(y,undefined,{numeric:true,sensitivity:'base'})});
    for(var lr of out[k2]){
      var lt=await readText(join(b,lr)).catch(function(){return ''}),h=(lt.match(/^#\s+(.+)$/m)||[])[1];
      links[k2].push({list:lr,title:(h||baseName(lr)).replace(/: Scene Cards$/,''),
        cards:listLinks(lt).map(function(l){return {label:l.label,rel:resolveRel(CARDS_DIR,l.href)}})});
    }
  }
  if(b===binder)cardLinks=links;
  return out;
}
// The rows under an unfolded card folder: the cards its list(s) link to that exist, in the list's order, each under its
// list label (Maya, Scene 4: INT. DINER - NIGHT). Several screenplays' Scene Cards: a small heading for each.
function cardKidsHtml(kind,n,depth){
  var have={};(function w(ns){(ns||[]).forEach(function(x){if(x.dir)w(x.children);else have[x.rel]=1})})(n.children);
  var groups=cardLinks[kind]||[],pad='padding-left:'+(4+(depth+1)*14)+'px';
  return groups.map(function(g){
    var rows=g.cards.filter(function(c){return have[c.rel]}).map(function(c){
      return '<div class="fr card'+(c.rel===fileRel?' cur':'')+'" data-rel="'+esc(c.rel)+'" draggable="true" style="'+pad+'"><span class="tg"></span>'+fileIcon(c.rel)
        +'<span class="fn">'+esc(c.label||baseName(c.rel).replace(/\.md$/i,''))+'</span><button class="mo" aria-label="Actions">⋯</button></div>';
    }).join('');
    return (groups.length>1?'<div class="fsub" style="'+pad+'">'+esc(g.title)+'</div>':'')+rows;
  }).join('')||'<div class="fsub" style="'+pad+'">No cards listed</div>';
}
// Is this row a card folder? Only Characters or Scenes at the top of the Binder, and only once it has a list
function cardFolderKind(n,depth){
  if(!n.dir||depth)return null;
  for(var k in CARD_FOLDERS)if(n.name===CARD_FOLDERS[k]&&cardKinds[k].length)return k;
  return null;
}
async function openCardFolder(kind){
  var lists=cardKinds[kind]||[];if(!lists.length)return;
  var pick=lists[0];
  if(lists.length>1){
    // the open screenplay's Scene Cards if it has them; otherwise ask which
    var mine=CARDS_DIR+'/'+sceneListFile(screenplayTitle({title:mget('Title')},baseName(fileRel||'')));
    if(!mdMode&&lists.indexOf(mine)>-1)pick=mine;
    else{
      pick=await ask({title:'Which Scene Cards?',message:'This Binder has Scene Cards for more than one screenplay.',
        choices:lists.map(function(l){return {label:baseName(l).replace(/-scncards\.md$/i,''),value:l}}),ok:'Open'});
      if(!pick)return;
    }
  }
  body.classList.remove('open');await openScript(pick);
}
function dirPart(p){return String(p).replace(/[\\\/][^\\\/]*$/,'')}
// "Name.ext", or "Name 2.ext" ... in any folder (uniqueRel does the same inside the open binder)
async function uniqueIn(dir,base,ext){var n=1,nm;do{nm=base+(n>1?' '+n:'')+ext;n++}while(await exists(join(dir,nm)));return nm}
// Documents/InText, where new loose screenplays go
async function looseHome(){var d=join(await documentPath(),'InText');await ensureDir(d);return d}
async function useCentral(){
  centralBinder=centralBinder||join(await appConfigPath(),'.binder');
  await initBinderDir();
  await checkFormat(bpath(),false);
  var fixed=await repairBinder(bpath(),null);
  if(fixed.length)toast('Repaired InText’s central .binder folder: '+fixed.join('; ')+'.',8000);await loadDicts();await loadFonts(bpath());await loadImages();
}
// Open a screenplay file on its own. If it is inside a binder on the Shelf it opens in that binder instead, with everything the
// binder keeps for it.
async function openPath(path,auto){
  try{
    var home=shelfBinders().filter(function(b){return (path.indexOf(b+'/')===0||path.indexOf(b+'\\')===0)})[0];
    if(home){store(LAST+home,path.slice(home.length+1).replace(/\\/g,'/'));await openBinder(home);return}
    await flush();
    var text=await readDoc(path);
    binder=dirPart(path);loose=true;fileRel=baseName(path);
    await useCentral();
    tree=await scanTree();setScript(fileRel,text,!!auto);addRecent(path);renderDrawer();
    $('splash').classList.add('closed');warmSpell();
  }catch(e){toast('Could not open that '+(isNoteName(path)?'note':'screenplay')+': '+((e&&e.message)||e),6000)}
}
// "New Screenplay" (the start page, or the menu with a loose screenplay open): a script in Documents/InText. tp: its title page
// (askTitlePage), which names it "Title - Subtitle"; without one it's Untitled, named from its title once one is written.
async function newLooseScreenplay(tp){
  await flush();
  var dir=await looseHome(),rel=await uniqueIn(dir,tp?fileNameFrom(tp.Title,tp.Subtitle||tp[EPT]):'Untitled','.fountain');
  await writeText(join(dir,rel),tp?joinMeta(tp,''):'');
  await openPath(join(dir,rel),true);
  view.dispatch({selection:{anchor:view.state.doc.length},scrollIntoView:true});view.focus();
}
// New Screenplay where the writer is (the menu, ⌘N / Ctrl+N): beside the open screenplay in its Binder; a loose one, or the
// start page with no Binder open, makes a loose one in Documents/InText
function newScreenplayHere(){
  var onStart=!$('splash').classList.contains('closed');
  return loose||onStart||!binder?newLooseAsk():newScriptAsk(fileRel?dirOf(fileRel):'');
}
async function newLooseAsk(){var tp=await askTitlePage(await looseWhere());if(tp)await newLooseScreenplay(tp)}
// Where loose screenplays go, as the panels say it: "Documents › InText"
async function looseWhere(){return (await looseHome()).split(/[\\/]/).filter(Boolean).slice(-2).join(' › ')}
// "Open Screenplay": any file. Fountain, Markdown and text open as they are; other formats (Final Draft, Fade In ...) are converted
// into a new .fountain file in Documents/InText, so the original is never touched.
async function openScreenplayDialog(){
  var r=await pickFile(null,{max:MAX_IMPORT,what:'file'});if(!r)return;
  if(r.path&&SCRIPTX.test(r.path))return openPath(r.path);
  var dir=await looseHome();
  // The web app only gets the file, not where it lives: a screenplay or note is copied in as it is (the original is untouched)
  if(!r.path&&SCRIPTX.test(r.file.name)){
    var nm=await uniqueIn(dir,cleanName(r.file.name.replace(/\.[^.]+$/,''))||'Imported',extOf(r.file.name).toLowerCase());
    await writeText(join(dir,nm),new TextDecoder().decode(new Uint8Array(await r.file.arrayBuffer())).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'));
    return openPath(join(dir,nm));
  }
  var im=await importFile(r.file);
  var rel=await uniqueIn(dir,cleanName(r.file.name.replace(/\.[^.]+$/,''))||'Imported','.fountain');
  await writeText(join(dir,rel),im.text);
  await openPath(join(dir,rel));
}

/* --- moving scripts into and between binders --- */
// The script is copied with everything InText keeps for it (styling, the pictures it uses and their sizes, the fonts its styling
// needs), then removed from where it was. Copy-then-delete rather than rename, because the two folders can be on different drives.
// ---- Moving between binders ----
// What InText keeps about a script lives in its binder's .binder folder. For the open binder that's the usual helpers (which also
// cover a loose screenplay and the central .binder); for any other binder it is read straight from <binder>/.binder.
function srcCtx(b){
  if(b===binder)return {styleOf:styleFile,imgDir:imgDir(),imgs:function(){return Promise.resolve(images)},
    font:function(f){return Promise.resolve({entry:fontEntryOf(f),dir:bpath('fonts')})}};
  var bd=join(b,'.binder');
  return {styleOf:function(rel){return join(join(bd,'styles'),rel.replace(/\//g,'__')+'.json')},imgDir:join(bd,'images'),
    imgs:function(){return readJson(join(bd,'images.json'),{})},
    font:function(f){return readJson(join(bd,'fonts.json'),[]).then(function(l){return {entry:l.filter(function(x){return x.family===f})[0],dir:join(bd,'fonts')}})}};
}
// Copy one script into another binder (into folder destDir there), with its pictures, picture sizes, styling and the fonts that
// styling uses, then remove the original. Returns the script's path in the destination. Never overwrites: a name that is taken
// gets a number. Copy first, delete last, because the two binders can be on different drives.
// copy (Move or Copy to Binder › Copy): the same copy, and nothing more: the original stays, with its backups (the copy starts
// its own, as Duplicate's does). leftAt says, after a move, where an original that couldn't go to the Trash still is.
var leftAt=null;
async function moveFileAcross(srcB,rel,dest,destDir,copy){
  var c=srcCtx(srcB),src=join(srcB,rel),name=baseName(rel),ext=extOf(name),stem=name.slice(0,name.length-ext.length);
  var db=join(dest,'.binder'),ddir=destDir?destDir.split('/').reduce(join,dest):dest,nm=name,k=1;
  if(destDir)await ensureDir(ddir);
  while(await exists(join(ddir,nm)))nm=stem+' '+(++k)+ext;
  var nrel=(destDir?destDir+'/':'')+nm,text=await readText(src);
  if(!isNoteName(name)){
    // pictures: same name and same picture -> reuse; same name, different picture -> numbered copy, and the lines are rewritten
    var di=await readJson(join(db,'images.json'),{}),si=await c.imgs(),ren={},used=[];
    text.split('\n').forEach(function(l){var m=l.trim().match(/^\[\[image:\s*(.+?)\s*\]\]$/i);if(m&&safeImg(m[1])&&used.indexOf(m[1])<0)used.push(m[1])});
    for(var n of used){
      var from=join(c.imgDir,n);if(!(await exists(from)))continue;
      var bytes=await readBytes(from);
      await ensureDir(join(db,'images'));
      var fm=await freeImageName(join(db,'images'),n,bytes),to=fm.name;
      if(!fm.same)await writeBytes(join(join(db,'images'),to),bytes);
      di[to]=si[n]||di[to]||{width:4};if(to!==n)ren[n]=to;
    }
    if(used.length)await writeJson(join(db,'images.json'),di);
    text=renameImageLines(text,ren);
    // styling, and the fonts it uses (unless the destination binder already has a font of that name)
    // (any of it: sizes or remembered co-authors without custom fonts used to stay behind)
    var sty=await readJson(c.styleOf(rel),null);
    if(sty&&((sty.fonts&&sty.fonts.length)||(sty.sizes&&sty.sizes.length)||(sty.colors&&sty.colors.length)||sty.authors)){
      await ensureDir(join(db,'styles'));await writeJson(join(join(db,'styles'),nrel.replace(/\//g,'__')+'.json'),sty);
    }
    if(sty&&sty.fonts&&sty.fonts.length){
      var df=await readJson(join(db,'fonts.json'),[]),need={};sty.fonts.forEach(function(m){need[m.font]=1});
      for(var fam of Object.keys(need)){
        if(df.some(function(x){return x.family===fam}))continue;
        var fs=await c.font(fam);if(!fs.entry)continue;
        try{await ensureDir(join(db,'fonts'));await writeBytes(join(join(db,'fonts'),fs.entry.file),await readBytes(join(fs.dir,fs.entry.file)));df.push(fs.entry)}catch(err){}
      }
      await writeJson(join(db,'fonts.json'),df);
    }
  }else{
    // a note: no pictures or fonts, but its text colors go with it
    var nsty=await readJson(c.styleOf(rel),null);
    if(nsty&&nsty.colors&&nsty.colors.length){await ensureDir(join(db,'styles'));await writeJson(join(join(db,'styles'),nrel.replace(/\//g,'__')+'.json'),nsty)}
  }
  await writeText(join(ddir,nm),text);
  keepPerFile(srcB,rel,dest,nrel,copy);                             // its folds and PDF place go with it (a copy gets them too)
  if(copy)return nrel;
  // its backups are copied along (copied, not moved: the binders can be on different drives, and the originals stay with the
  // original, which goes to the Trash; the source binder's structure audit offers them to the Trash later)
  try{
    var sbk=srcB===binder?bpath('backups'):join(join(srcB,'.binder'),'backups'),dbk=join(db,'backups'),ob=backupBaseOf(rel),nb=backupBaseOf(nrel);
    for(var en of await listDir(sbk).catch(function(){return []})){
      var ow=!en.dir&&backupOwner(en.name);if(!ow||ow.base!==ob||ow.ext.toLowerCase()!==ext.toLowerCase())continue;
      var tnm=nb+en.name.slice(ow.base.length),tn=join(dbk,tnm);
      await ensureDir(dbk);if(!(await exists(tn)))await copyFile(join(sbk,en.name),tn);
      // its styling, with the picture and font copies it uses
      var sd=await readJson(sidePath(sbk,en.name),null);
      if(sd&&!(await exists(sidePath(dbk,tnm)))){
        await ensureDir(join(dbk,BK_SIDE));await copyFile(sidePath(sbk,en.name),sidePath(dbk,tnm));
        for(var x of Object.values(sd.images||{}).concat(Object.values(sd.fontFiles||{})))for(var fr of [x&&x.file,x&&x.pdf])if(fr){
          try{var dfp=sideFile(dbk,fr);if(!(await exists(dfp))){await ensureDir(join(dbk,BK_FILES));await copyFile(sideFile(sbk,fr),dfp)}}catch(e2){}
        }
      }
    }
  }catch(err){console.warn('backups',err)}
  // the original goes to the Trash / Recycle Bin (not deleted): if anything went wrong with the copy, it can be restored
  if(srcB===binder&&rel===fileRel){clearTimeout(saveT);clearTimeout(renameT);dirty=false}   // autosave mustn't recreate the original
  try{if(await exists(c.styleOf(rel)))await removePath(c.styleOf(rel))}catch(err){}
  // A loose screenplay can live anywhere (the Desktop, say), and InText only sends its own folders' files to the Trash. For one you
  // opened yourself, the desktop app makes a narrow exception once the copy is written (lib.rs trash_moved_loose), so a move is a
  // move. Where even that can't (a phone, or a file InText didn't open), the original stays where it was and moveAcross says so,
  // rather than "Moved": the copy in the Binder is the one InText uses from now on.
  try{await removePath(src)}
  catch(err){
    if(!(loose&&srcB===binder))throw err;
    try{await trashMovedLoose(src,join(ddir,nm))}catch(e2){leftAt=src}
  }
  return nrel;
}
// Inside a binder that isn't open: a plain rename, carrying the styling files along
async function moveWithinOther(b,rel,destDir,isDir){
  var nrel=(destDir?destDir+'/':'')+baseName(rel),abs=function(r){return r.split('/').reduce(join,b)};
  if(await exists(abs(nrel)))throw new Error('“'+baseName(rel)+'” already exists in that folder');
  var c=srcCtx(b),moved=isDir?(await listFiles(b,rel)).filter(function(r){return SCRIPTX.test(r)}):[rel];
  var all=isDir?await listFiles(b,rel):[rel];
  await renameFile(abs(rel),abs(nrel));
  for(var r of moved){var nw=nrel+r.slice(rel.length);try{if(await exists(c.styleOf(r)))await moveStyle(c.styleOf(r),c.styleOf(nw))}catch(e){}}
  await moveBackups(join(join(b,'.binder'),'backups'),all.map(function(r){return [r,nrel+r.slice(rel.length)]}));    // and its backups
}
// Every file under a folder of a binder (relative paths), scripts or not
async function listFiles(b,dir){
  var out=[],walk=async function(d){
    for(var e of await listDir(d.split('/').reduce(join,b))){
      if(e.name[0]==='.')continue;
      var r=d+'/'+e.name;
      if(e.dir)await walk(r);else out.push(r);
    }
  };
  await walk(dir);return out;
}
// The one entry point for every move, by menu or by dragging: a file or folder (rel, in binder srcB) into folder destDir of
// binder dest. Inside the open binder it is the ordinary move; anything else goes through the copy-then-delete path above.
async function moveAcross(srcB,rel,isDir,dest,destDir,copy){
  destDir=destDir||'';copy=!!copy&&!isDir;leftAt=null;             // (a folder only ever moves: dragging between Binders)
  if(isDir&&srcB===dest&&(destDir===rel||destDir.indexOf(rel+'/')===0))throw new Error('A folder can’t be moved into itself');
  if(srcB===dest&&dirOf(rel)===destDir)return;                    // dropped where it already is
  await flush();
  var openHere=srcB===binder&&!loose;
  if(srcB===dest){
    if(openHere)return moveItem(rel,destDir,isDir);
    await moveWithinOther(srcB,rel,destDir,isDir);delete otherTrees[srcB];renderDrawer();return;
  }
  await initBinderDir(dest);
  var follow=null,name=baseName(rel),count=1;
  if(!isDir){var n=await moveFileAcross(srcB,rel,dest,destDir,copy);if(!copy&&srcB===binder&&rel===fileRel)follow=n}
  else{
    // a folder: a new folder of the same name (numbered if taken) in the destination, then every file in it, keeping the layout
    var fname=name,k=1,droot=destDir?destDir.split('/').reduce(join,dest):dest;
    while(await exists(join(droot,fname)))fname=name+' '+(++k);
    var top=(destDir?destDir+'/':'')+fname,files=await listFiles(srcB,rel);count=files.filter(function(r){return SCRIPTX.test(r)}).length;
    await ensureDir(join(droot,fname));
    for(var f of files){
      var sub=top+dirOf(f).slice(rel.length);
      if(SCRIPTX.test(f)){var nr=await moveFileAcross(srcB,f,dest,sub);if(srcB===binder&&f===fileRel)follow=nr}
      else{var to=sub.split('/').reduce(join,dest);await ensureDir(to);await writeBytes(join(to,baseName(f)),await readBytes(join(srcB,f)));await removePath(join(srcB,f))}
    }
    await removePath(rel.split('/').reduce(join,srcB));            // empty by now (to the Trash, like every removal)
  }
  addRecent(dest);delete otherTrees[srcB];delete otherTrees[dest];
  if(follow!==null){store(LAST+dest,follow);fileRel=filePath=null;await openBinder(dest)}   // the open script moved: go with it
  else{if(srcB===binder||dest===binder)tree=await scanTree();renderDrawer()}
  // what happened, in the words of what was asked: Copied, Moved, or (an original that had to stay) copied, and where it still is
  if(leftAt)toast('Copied “'+name+'” to '+baseName(dest)+'. The original couldn’t go to the Trash, so it’s still at '+leftAt+'; remove it yourself if you like.',9000);
  else toast((copy?'Copied “':'Moved “')+name+'”'+(isDir?' ('+count+' file'+(count===1?'':'s')+')':'')+' to '+baseName(dest),4000);
  return isDir?null:n;                                            // where a file went in dest (New Binder… opens it there)
}
async function moveToBinder(rel,dest,copy){
  if(!loose&&dest===binder)throw new Error('It is already in this Binder');
  return moveAcross(binder,rel,false,dest,'',copy);
}
// Pick the destination in the Move to Binder panel (movepanel.js): the other Binders on the Shelf, drawn as on the splash screen,
// or any folder (which becomes a Binder).
async function moveToBinderAsk(rel){
  var others=shelfBinders().filter(function(p){return loose||p!==binder});
  var r=await chooseBinder(baseName(rel),others);              // {to, copy}: the panel's Move or Copy choice goes with every way out
  if(!r)return;
  var dest=r.to;
  if(dest==='+')return moveToNewBinder(rel,r.copy);
  if(dest==='?'){dest=await pickFolder();if(!dest)return}
  return moveToBinder(rel,dest,r.copy);
}
// Move to Binder › New Binder…: a folder chosen (or made) the way Create Binder does it, set up as a new Binder (what it's for,
// its backups: Set Up, with "Later" too), then the screenplay or note moved in, and the new Binder opened on it. A folder
// that's already a Binder skips Set Up (its decisions are made). A copy goes in the same way, but you stay where you are: the
// original is still the one open, and the new Binder is on the Shelf.
async function moveToNewBinder(rel,copy){
  var dest=await pickFolder();if(!dest)return;
  if(!loose&&dest===binder)throw new Error('It is already in this Binder');
  if(!(await exists(join(dest,'.binder')))){
    await initBinderDir(dest);
    // Set Up is a panel of its own (openSetup); the move waits for it to close, however it closes (closeSetup)
    await new Promise(function(done){setupWait=done;openSetup(dest).catch(function(){closeSetup()})});
    rememberKind(dest,await kindOf(dest));
  }
  var moved=await moveAcross(binder,rel,false,dest,'',copy);
  if(!copy&&binder!==dest&&moved){store(LAST+dest,moved);fileRel=filePath=null;await openBinder(dest)}   // (already open if the script moved was the open one)
}

/* --- Binder tab: a small file manager --- */
// Small icons in the Binder tab, so screenplays and notes are told apart at a glance: a clapperboard for a screenplay (the app
// icon's shape), a page with a folded corner for a note. Drawn in currentColor, so they follow the theme.
var ICON_SCRIPT='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6.5h11v7h-11z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2.3 6.3 2 3.4l11-1.6.4 2.9z" fill="currentColor"/><path d="M5 2.9 6.9 5.2M8.6 2.4l1.9 2.3" style="stroke:var(--paper)" stroke-width="1.1"/></svg>';
// A plain folder, so folder names line up with file names (marker, icon, name) at every depth
var ICON_FOLDER='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.6 3.6h4.3l1.4 1.5h7.1v7.8H1.6z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
var ICON_NOTE='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 1.5h6l3 3v10h-9z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M9.5 1.5v3h3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M5.5 8h5M5.5 10.5h5" stroke="currentColor" stroke-width="1.1"/></svg>';
// Card folders (Characters, Scenes): a stack of index cards, with a person on the front one or a film frame, for the scenes
var ICON_CARDS_BACK='<path d="M4.5 2.5h9v7" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" opacity=".55"/>';
var ICON_CHARCARDS='<svg viewBox="0 0 16 16" aria-hidden="true">'+ICON_CARDS_BACK+'<rect x="1.5" y="4.5" width="10" height="9" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="6.5" cy="7.6" r="1.6" fill="currentColor"/><path d="M3.6 12.6c.4-1.8 1.6-2.6 2.9-2.6s2.5.8 2.9 2.6" fill="currentColor"/></svg>';
var ICON_SCNCARDS='<svg viewBox="0 0 16 16" aria-hidden="true">'+ICON_CARDS_BACK+'<rect x="1.5" y="4.5" width="10" height="9" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="4" y="7" width="5" height="4" fill="currentColor"/><path d="M2.9 6.6v.8M2.9 8.6v.8M2.9 10.6v.8M10.1 6.6v.8M10.1 8.6v.8M10.1 10.6v.8" stroke="currentColor" stroke-width=".9"/></svg>';
// Names sync services give the copy they make when two versions clash: Dropbox and Nextcloud ("conflicted copy"), Syncthing
// (".sync-conflict-"), Resilio and others ("(conflict)", ".conflict")
var CONFLICT=/conflicted copy|\.sync-conflict-\d|\(conflict(ed)?\)|\.conflict\b/i;
function fileIcon(name){var n=isNoteName(name);return '<span class="ficon '+(n?'note':'script')+'" title="'+(n?'Note':'Screenplay')+'">'+(n?ICON_NOTE:ICON_SCRIPT)+'</span>'}
function treeHtml(nodes,depth){
  return nodes.map(function(n){
    var pad='padding-left:'+(4+depth*14)+'px',a=' data-rel="'+esc(n.rel)+'" draggable="true"';
    var ck=cardFolderKind(n,depth);
    if(ck){
      // a card folder: its own icon; the row is marked while its grid is open. Unfolded, its cards (not its files) are under it.
      var on=!!fileRel&&fileRel.indexOf(CARDS_DIR+'/')===0&&listKind(baseName(fileRel))===ck,cop=!!expanded[n.rel],kn=ck==='characters'?'Character':'Scene';
      return '<div class="fr dir cardf'+(on?' cur':'')+(cop?' open':'')+'"'+a+' data-dir="1" data-cards="'+ck+'" style="'+pad+'" title="Click to open the '+kn+' Cards; the arrow or a double-click shows or hides them here"><span class="tg" title="Show or hide the cards here"></span>'
        +'<span class="ficon cards" title="'+kn+' Cards">'+(ck==='characters'?ICON_CHARCARDS:ICON_SCNCARDS)+'</span><span class="fn">'+esc(n.name)+'</span><button class="mo" aria-label="Actions">⋯</button></div>'
        +'<div class="kids'+(cop?' open':'')+'"><div class="ki">'+cardKidsHtml(ck,n,depth)+'</div></div>';
    }
    if(n.dir){
      var open=!!expanded[n.rel];
      // A folder's children are always in the page, just collapsed, so opening and closing can animate (see .kids in the CSS).
      return '<div class="fr dir'+(open?' open':'')+'"'+a+' data-dir="1" style="'+pad+'"><span class="tg"></span><span class="ficon dir">'+ICON_FOLDER+'</span><span class="fn">'+esc(n.name)+'</span><button class="mo" aria-label="Actions">⋯</button></div>'
        +'<div class="kids'+(open?' open':'')+'"><div class="ki">'+treeHtml(n.children,depth+1)+'</div></div>';
    }
    var cf=CONFLICT.test(n.name)?'<span class="cfl" title="A sync service made this copy when two versions clashed. Open it and compare, then keep what you need.">!</span>':'';
    return '<div class="fr'+(n.rel===fileRel?' cur':'')+(cf?' conflict':'')+'"'+a+' style="'+pad+'"><span class="tg"></span>'+fileIcon(n.name)+'<span class="fn">'+esc(isNoteName(n.name)?n.name:n.name.replace(/\.fountain$/i,''))+'</span>'+cf+'<button class="mo" aria-label="Actions for '+esc(n.name)+'">⋯</button></div>';
  }).join('');
}
function saveExpanded(){store(EXP+binder,JSON.stringify(expanded))}

/* --- Binder tab: this binder, or every binder on the shelf --- */
// A two-way switch at the top of the tab. "All binders" lists every binder on the shelf; each opens like a folder to show its
// scripts (read when first opened), and clicking a script switches to that binder with that script open.
var treeView='this',allOpen={},otherTrees={};     // otherTrees: binder path -> its tree, 'loading' or 'error'
function viewSwitch(){
  return '<div class="tv" role="tablist"><button data-tv="this" class="'+(treeView==='this'?'on':'')+'">This Binder</button><button data-tv="all" class="'+(treeView==='all'?'on':'')+'">On Your Shelf</button></div>';
}
function otherHtml(b,nodes,depth){
  return nodes.map(function(n){
    var pad='padding-left:'+(18+depth*14)+'px';
    var a=' data-ob="'+esc(b)+'" data-orel="'+esc(n.rel)+'" draggable="true" style="'+pad+'"';
    if(n.dir)return '<div class="fr dir open ro"'+a+' data-dir="1"><span class="tg"></span><span class="ficon dir">'+ICON_FOLDER+'</span><span class="fn">'+esc(n.name)+'</span></div>'+otherHtml(b,n.children,depth+1);
    return '<div class="fr ro'+(b===binder&&n.rel===fileRel?' cur':'')+'"'+a+'><span class="tg"></span>'+fileIcon(n.name)+'<span class="fn">'+esc(isNoteName(n.name)?n.name:n.name.replace(/\.fountain$/i,''))+'</span></div>';
  }).join('');
}
// The "On Your Shelf" side of the Binder tab: every Binder on the Shelf, each one opening in place to show its files
// Create Binder at the end: the same as on the start page (the folder chooser; a new folder made there becomes the Binder)
function allBindersHtml(){
  var list=shelfBinders(),add='<button class="newbinder" data-newbinder>+ Create Binder…</button>';
  if(!list.length)return '<div class="empty">No Binders on your Shelf yet.</div>'+add;
  return list.map(function(b){
    var open=!!allOpen[b],t=b===binder&&!loose?tree:otherTrees[b];
    var kids=!open?'':t==='loading'?'<div class="empty sm">Opening…</div>':t==='error'?'<div class="empty sm">Can’t read this Binder right now.</div>':Array.isArray(t)?(otherHtml(b,t,0)||'<div class="empty sm">No screenplays or notes yet.</div>'):'';
    // what the Binder is for, read from its binder.json the first time it's shown (then drawn again with the label)
    if(binderKinds[b]===undefined){binderKinds[b]='undefined';kindOf(b).then(function(k){if(k!=='undefined'&&treeView==='all')renderDrawer()}).catch(function(){})}
    // (right-click it to change it; Undefined is tinted, a nudge to pick one)
    var kd=binderKinds[b]?'<span class="bkind'+(binderKinds[b]==='undefined'?' undef':'')+'" data-bkind="'+esc(b)+'" title="What this Binder is for (right-click to change it)">'+KINDS[binderKinds[b]]+'</span>':'';
    return '<div class="bh'+(open?' open':'')+(b===binder&&!loose?' here':'')+'" data-bh="'+esc(b)+'" title="'+esc(b)+'"><span class="tg"></span><b>'+esc(baseName(b))+'</b>'+kd+(b===binder&&!loose?'<em>open</em>':'')+binderMo(b)+'</div>'+kids;
  }).join('')+add;
}
/* --- A Binder's own menu (⋯ beside its name in the Infodrawer's Binder tab, or a right-click on the name) --- */
// Create Character Cards and Create Scene Cards, in every version (Android too)
function binderMo(b){return b?'<button class="mo bmo" data-bm="'+esc(b)+'" aria-label="Actions for the Binder '+esc(baseName(b))+'" title="Binder actions">⋯</button>':''}
function binderMenu(b){
  return [{header:baseName(b)},
    {label:'Create Character Cards…',run:function(){openCards('characters',b).catch(failed)}},
    {label:'Create Scene Cards…',run:function(){openCards('scenes',b).catch(failed)}}];
}

/* --- Create Character Cards / Create Scene Cards --- */
// A note (.md) for each character, or each scene, of one of the Binder's screenplays, in the Binder's Characters or Scenes
// folder: the facts from the screenplay at the top, then room to write (cards.js says what goes in them). The panel shows
// what will get a card, each with a checkbox. Cards that already exist are never touched: the writer may have filled them in.
var cards=null;      // {kind, binder, scripts:[rel], rel, title, list:[{key, label, sub, file, text, on, proper}]}
async function openCards(kind,b){
  var t=b===binder&&!loose?tree:await readTree(b),scripts=[];
  (function walk(ns){ns.forEach(function(n){if(n.dir)walk(n.children||[]);else if(/\.fountain$/i.test(n.name))scripts.push(n.rel)})})(t||[]);
  if(!scripts.length){toast('There are no screenplays in '+baseName(b)+' yet.',3500);return}
  if(kind==='characters')await ensureEngine().catch(function(){});        // the dictionary tells names from descriptions
  // the open screenplay; or else the one cards were last made from in this Binder (making Scene Cards from a card list); or
  // else the first
  var prev=cards&&cards.binder===b&&scripts.indexOf(cards.rel)>-1?cards.rel:null;
  var start=b===binder&&!loose&&fileRel&&scripts.indexOf(fileRel)>-1?fileRel:prev||scripts[0];
  cards={kind:kind,binder:b,scripts:scripts};
  $('cardH').textContent=kind==='characters'?'Create Character Cards':'Create Scene Cards';
  $('cardScript').innerHTML=scripts.map(function(r){return '<option value="'+esc(r)+'">'+esc(r.replace(/\.fountain$/i,''))+'</option>'}).join('');
  $('cardScript').value=start;$('cardScriptL').hidden=scripts.length<2;
  $('cardProperL').hidden=kind!=='characters';
  await loadCards(start);
  $('cardd').hidden=false;
}
// Read the chosen screenplay (the open one as it is on screen, with its merged names; another one from its file) and list
// its characters or scenes
// Reads happen while the panel is open: switching screenplays twice quickly starts two, and only the latest may fill the list
var cardsRun=0;
async function loadCards(rel){
  var run=++cardsRun,b=cards.binder,path=rel.split('/').reduce(join,b),isOpen=b===binder&&!loose&&rel===fileRel,its,al={};
  var rl={};
  if(isOpen){its=getItems(view.state);its.meta=its.meta||{};al=aliases;rl=roles}
  else{
    its=parse((await readText(path)).replace(/\r\n?/g,'\n').split('\n'));
    try{al=JSON.parse(store('fountain:aliases'+path)||'{}')||{}}catch(e){}
    var sf=await readJson(join(join(join(b,'.binder'),'styles'),rel.replace(/\//g,'__')+'.json'),null);   // its roles, kept with its styles
    if(sf&&sf.roles&&typeof sf.roles==='object')rl=sf.roles;
  }
  if(run!==cardsRun)return;                                  // another screenplay was chosen meanwhile
  var title=screenplayTitle(isOpen?{title:mget('Title')}:its.meta,baseName(rel));
  cards.rel=rel;cards.title=title;
  cards.list=cardCandidates(cards.kind,its,al,rl,title);
  // which cards are already there (they stay as they are)
  await Promise.all(cards.list.map(function(c){return exists(c.file.split('/').reduce(join,b)).then(function(x){c.have=x;if(x)c.on=false}).catch(function(){})}));
  if(run!==cardsRun)return;
  if(cards.kind==='characters'&&!$('cardProper').checked)cards.list.forEach(function(c){if(!c.have)c.on=true});
  renderCards();
}
// Every card a screenplay could have, in order (characters most present first, scenes as they come): what each card is
// called, its file in the Binder and the text a new one starts with. The Create Cards panel lists them, and a card made from
// the editor's menu (createCard) takes its place among them in the card list.
function cardCandidates(kind,its,al,rl,title){
  var common=function(w){return isCommonWord(w)};
  return kind==='characters'
    ?(function(cs){var ld=leadCharacter(cs);return cs.map(function(c){var p=isProperName(c.name,common);return {key:c.name,label:titleCase(c.name),sub:(c.appears||c.scenes).length+((c.appears||c.scenes).length===1?' scene':' scenes'),name:titleCase(c.name),file:CARD_FOLDERS.characters+'/'+characterFile(c),text:characterCard(c,{title:title,role:roleLabel(rl[c.name]),lead:c===ld}),proper:p,on:p}})})(charactersOf(its,al))
    :scenesOf(its).map(function(x){return {key:x.num,label:x.num+'  '+x.heading,name:'Scene '+x.num+': '+x.heading,sub:'',file:CARD_FOLDERS.scenes+'/'+sceneFile(x,title),text:sceneCard(x,{title:title}),proper:true,on:true,i:x.i}});
}
// The list of cards (<Binder>-charcards.md, or <Title>-scncards.md, in .binder/cards): every card of this screenplay that
// exists now, in order. New ones are added to an existing list; what the writer changed in it stays. A list from before
// the move to .binder is moved there first (cardListsIn). A note of the writer's own with that name (no #cards tag) stays.
// Answers the list's place in the Binder, or null when it was left alone.
async function writeCardList(b,kind,title,list){
  await cardListsIn(b);
  var listRel=CARDS_DIR+'/'+(kind==='characters'?characterListFile(baseName(b)):sceneListFile(title)),lp=listRel.split('/').reduce(join,b);
  var old=await exists(lp)?await readText(lp):null;
  if(old!==null&&!isCardList(old))return null;
  var next=cardList(old,{heading:kind==='characters'?'Character Cards':title+': Scene Cards',
    cards:list.filter(function(c){return c.have}).map(function(c){return {label:c.name,file:cardHref(c.file)}})});
  if(next!==old){await ensureDir(join(b,CARDS_DIR));await writeText(lp,next)}
  return listRel;
}
// Create Cards panel: one row per character or scene; cards that already exist are shown, ticked off and left alone
function renderCards(){
  var folder=cards.kind==='characters'?'Characters':'Scenes',n=cards.list.length;
  $('cardM').textContent=n?'A note for each '+(cards.kind==='characters'?'character':'scene')+' of “'+cards.title+'”, in '+baseName(cards.binder)+' › '+folder+'. Cards that are already there are left as they are.'
    :(cards.kind==='characters'?'Nobody speaks in this screenplay yet.':'This screenplay has no scenes yet.');
  $('cardList').innerHTML=cards.list.map(function(c,i){
    return '<label class="'+(c.have?'have':'')+'"><input type="checkbox" data-ci="'+i+'"'+(c.on?' checked':'')+(c.have?' disabled':'')+'><span>'+esc(c.label)+(c.have?'<em>already has a card</em>':c.sub?'<em>'+esc(c.sub)+'</em>':'')+'</span></label>';
  }).join('');
  var k=cards.list.filter(function(c){return c.on}).length,fresh=cards.list.filter(function(c){return !c.have}).length;
  $('cardCount').textContent=n?k+' of '+fresh+' selected':'';
  $('cardAll').hidden=!fresh;$('cardAll').textContent=k===fresh?'Select none':'Select all';
  $('cardGo').disabled=!k;$('cardGo').textContent=k?'Create '+k+(k===1?' card':' cards'):'Create';
}
$('cardList').addEventListener('change',function(e){var i=e.target.dataset.ci;if(i===undefined)return;cards.list[+i].on=e.target.checked;renderCards()});
$('cardAll').onclick=function(){var fresh=cards.list.filter(function(c){return !c.have}),all=fresh.every(function(c){return c.on});fresh.forEach(function(c){c.on=!all});renderCards()};
// Only proper names: unticks the descriptions (or ticks everyone again); the writer's own ticks for the rest stay
$('cardProper').addEventListener('change',function(){var only=this.checked;cards.list.forEach(function(c){if(!c.have)c.on=only?c.proper:true});renderCards()});
$('cardScript').addEventListener('change',function(){loadCards(this.value).catch(failed)});
$('cardX').onclick=function(){$('cardd').hidden=true};
$('cardd').addEventListener('click',function(e){if(e.target===$('cardd'))$('cardd').hidden=true});
$('cardGo').onclick=async function(){
  var b=cards.binder,todo=cards.list.filter(function(c){return c.on&&!c.have}),folder=cards.kind==='characters'?'Characters':'Scenes',made=0,kept=0;
  $('cardGo').disabled=true;
  try{
    await ensureDir(join(b,folder));
    for(var i=0;i<todo.length;i++){
      var p=todo[i].file.split('/').reduce(join,b);
      if(await exists(p)){kept++;todo[i].have=true;continue}   // made meanwhile (another device, a sync service): left alone
      await writeText(p,todo[i].text);made++;todo[i].have=true;
    }
    var listed=await writeCardList(b,cards.kind,cards.title,cards.list);
  }finally{$('cardGo').disabled=false}
  $('cardd').hidden=true;
  if(b===binder&&!loose){tree=await scanTree()}else delete otherTrees[b];
  renderDrawer();
  toast('Made '+made+(made===1?' card':' cards')+' in '+baseName(b)+' › '+folder+(kept?' ('+kept+' already there, left as they were)':'')+'.',4500);
  if(listed&&b===binder&&!loose){body.classList.remove('open');await openScript(listed)}   // show them: the list opens as a grid of cards
};

/* --- The board: a list of cards shown as a grid --------------------------------------------------------------------------
   A note with the #cards tag (cards.js) is shown in the main window as a grid of cards, one for each note it links to, in its
   order: the card's title and role, its facts, and its four questions (Character Cards) or the start of its synopsis. Click one
   to open it. "Edit list" shows the note as text (reorder or remove lines); "Show as cards" goes back. Landscape on wide
   screens; in one column (phones), a tap on a card's header folds it. */
var boardText=false,boardRun=0;
function refreshBoard(){
  var isList=native&&mdMode&&!!fileRel&&isCardList(view.state.doc.toString());
  $('board').hidden=!isList||boardText;$('sc').hidden=isList&&!boardText;$('boardShow').hidden=!(isList&&boardText);
  if(isList&&!boardText)renderBoard().catch(failed);
  moreQState();
}
// More questions: on an open Character Card that doesn't have them all yet (cards.js MORE_QUESTIONS)
function moreQState(){
  var t=native&&mdMode&&fileRel?view.state.doc.toString():'';
  $('cardMore').hidden=!(t&&isCharacterCard(t)&&missingQuestions(t).length);
}
$('cardMore').onclick=function(){
  var t=view.state.doc.toString(),n=addQuestions(t);if(n==null){moreQState();return}
  var first=missingQuestions(t)[0],at=n.indexOf('## '+first+'\n');
  // the whole note is replaced in one step (one Undo takes it back); the caret goes to the first new question's answer line
  view.dispatch({changes:{from:0,to:t.length,insert:n},selection:{anchor:at<0?0:at+first.length+4},scrollIntoView:true});
  view.focus();moreQState();
  toast('Added '+(n.split('\n## ').length-t.split('\n## ').length)+' more questions. Answer any of them whenever you like.',3500);
};
// Draws a card list as its grid: each linked note is read for its title, facts and answers (cards.js cardSummary). boardRun
// makes a slower, older drawing give way to the newest one.
async function renderBoard(){
  var run=++boardRun,text=view.state.doc.toString(),dir=dirOf(fileRel),links=listLinks(text);
  $('boardH').textContent=((text.match(/^#\s+(.+)$/m)||[])[1]||baseName(fileRel).replace(SCRIPTX,'')).trim();
  $('boardN').textContent=links.length+(links.length===1?' card':' cards');
  var tiles=await Promise.all(links.map(async function(l){
    var rel=resolveRel(dir,l.href);                                  // from .binder/cards: ../../Characters/Maya.md
    try{return {rel:rel,href:l.href,color:l.color,sum:cardSummary(await readText(absPath(rel)))}}catch(e){return {rel:rel,href:l.href,gone:true,label:l.label||l.href}}
  }));
  if(run!==boardRun)return;                                   // a newer render (or another file) took over
  $('boardGrid').innerHTML=tiles.length?tiles.map(function(t){
    // a card whose note is gone: choosing it offers to take it off the list (so it isn't a tile that can only be looked at)
    if(t.gone)return '<button class="fc gone" data-gone="'+esc(t.href)+'" data-label="'+esc(t.label)+'"><h3>'+esc(t.label)+'</h3><p>This card isn’t there any more (moved, renamed or removed). '+(mobile?'Tap':'Click')+' to take it off this list.</p></button>';
    var s=t.sum;
    return '<button class="fc'+(foldedCards[t.rel]?' fold':'')+'" data-card="'+esc(t.rel)+'" data-href="'+esc(t.href)+'"'+(t.color?' data-color="'+t.color+'"':'')+'><h3><span class="nm">'+esc(s.title||baseName(t.rel).replace(SCRIPTX,''))+'</span>'
      +(s.role||[]).map(function(r){return '<span class="crole'+(r==='Lead'?' lead':'')+'">'+esc(r)+'</span>'}).join('')+'</h3>'
      +(s.facts.length?'<dl>'+s.facts.map(function(f){var v=esc(f[1]);return '<dt>'+esc(f[0])+'</dt><dd'+(/ˢ/.test(v)?' title="S: speaks in this scene"':'')+'>'+v.replace(/ˢ/g,'<sup>S</sup>')+'</dd>'}).join('')+'</dl>':'')
      +(s.qa?'<div class="qa">'+s.qa.map(function(q){return '<div class="q">'+esc(q[0])+'</div><div class="a">'+(q[1]?esc(q[1]):'<span class="na">Not answered yet</span>')+'</div>'}).join('')+'</div>':'')
      +(s.text?'<p>'+esc(s.text)+'</p>':'')+'</button>';
  }).join(''):'<div class="empty">No cards listed yet. Edit the list to add links to notes.</div>';
  oneColumn();
}
// Where the cards stand in one column (phones, narrow windows), tapping a card's header folds it down to the header, to run
// down a long list; tapping the rest of it opens it, as everywhere. Folded cards are remembered (per card, on this device).
var foldedCards={};try{foldedCards=JSON.parse(store('fountain:foldedcards')||'{}')||{}}catch(e){}
function oneColumn(){var g=$('boardGrid');g.classList.toggle('one',!$('board').hidden&&getComputedStyle(g).gridTemplateColumns.trim().split(/\s+/).length===1)}
if(window.ResizeObserver)new ResizeObserver(oneColumn).observe($('boardGrid'));else window.addEventListener('resize',oneColumn);
// Remove from List: the missing card's line comes out of the list note, as one edit Undo takes back (no file is touched)
function dropGoneCard(g){
  ask({title:'“'+g.dataset.label+'” isn’t there any more',message:'Its note was moved, renamed or removed. Take it off this list? Undo puts it back.',ok:'Remove from List'}).then(function(go){
    if(!go)return;var t=view.state.doc.toString(),n=removeCardLine(t,g.dataset.gone);if(n===t)return;
    view.dispatch({changes:{from:0,to:t.length,insert:n}});renderBoard().catch(failed);
  });
}
$('boardGrid').addEventListener('click',function(e){
  var g=e.target.closest('[data-gone]');if(g){dropGoneCard(g);return}
  var b=e.target.closest('[data-card]');if(!b)return;
  if($('boardGrid').classList.contains('one')&&e.target.closest('h3')){
    var f=!b.classList.contains('fold');b.classList.toggle('fold',f);b.setAttribute('aria-expanded',String(!f));
    if(f)foldedCards[b.dataset.card]=1;else delete foldedCards[b.dataset.card];
    store('fountain:foldedcards',JSON.stringify(foldedCards));return;
  }
  openScript(b.dataset.card).catch(failed);
});
// Card color: right-click a card (a long press on a phone, or the Menu key on a focused card) for its background color, or
// none. The color is written on the card's line in the list note (cards.js setCardColor), as one change Undo takes back,
// and saved like any edit. It means nothing to InText beyond the color: no role, tag or category goes with it.
// The eight colors as menu items (colors.js), each with its swatch, a check on the one in use (now), and No color. One menu for
// card colors, scene colors and comment colors, so choosing a color works the same everywhere.
function colorItems(now,pick){
  var off=colorsOn?[]:[{header:'Colors are off (Settings › Theme)'}];   // a choice still counts; it shows when colors are on
  return off.concat(COLORS.map(function(c){return {label:COLOR_NAMES[c],swatch:c,hint:now===c?'✓':'',run:function(){pick(c)}}})
    .concat([{sep:1},{label:'No color',disabled:!now,run:function(){pick(null)}}]));
}
function colorCard(href,color){
  var t=view.state.doc.toString(),n=setCardColor(t,href,color);if(n===t)return;
  view.dispatch({changes:{from:0,to:t.length,insert:n}});
  renderBoard().catch(failed);
}
$('boardGrid').addEventListener('contextmenu',function(e){
  var g=e.target.closest('[data-gone]');
  if(g){e.preventDefault();var gr=g.getBoundingClientRect();showCtx(e.clientX||gr.left+12,e.clientY||gr.top+12,[{label:'Remove from List…',run:function(){dropGoneCard(g)}}]);return}
  var b=e.target.closest('[data-card][data-href]');if(!b)return;
  e.preventDefault();
  var now=b.dataset.color||null,href=b.dataset.href,r=b.getBoundingClientRect();
  Array.prototype.forEach.call(document.querySelectorAll('#boardGrid .picking'),function(c){c.classList.remove('picking')});   // (one menu open at a time)
  b.classList.add('picking');                                // ringed while its menu is open (cleared when the menu closes, below)
  // from the keyboard there's no pointer: the menu opens at the card's top corner instead
  var x=e.clientX||r.left+12,y=e.clientY||r.top+12;
  showCtx(x,y,[{header:'Card color'}].concat(colorItems(now,function(c){colorCard(href,c)})));
});
// The menu closes many ways (a choice, a click elsewhere, Escape, a scroll): whichever it is, the ring goes with it
if(typeof MutationObserver==='function')new MutationObserver(function(){
  if($('ctx').hidden)Array.prototype.forEach.call(document.querySelectorAll('#boardGrid .picking'),function(c){c.classList.remove('picking')});
}).observe($('ctx'),{attributes:true,attributeFilter:['hidden']});
$('boardEdit').onclick=function(){boardText=true;refreshBoard();view.focus()};
$('boardShow').onclick=function(){flush().catch(function(){});boardText=false;refreshBoard()};

// Opens or closes another Binder in "On Your Shelf"; its files are read the first time it opens, then kept
async function toggleOtherBinder(b){
  allOpen[b]=!allOpen[b];
  if(allOpen[b]&&!(b===binder&&!loose)&&!Array.isArray(otherTrees[b])){
    otherTrees[b]='loading';renderDrawer();
    try{otherTrees[b]=await readTree(b)}catch(e){otherTrees[b]='error'}
  }
  renderDrawer();
}
// Opens a file from another Binder: switches to that Binder, remembering the file as its last one, so it opens there
async function openInBinder(b,rel){
  if(b===binder&&!loose){if(rel!==fileRel)await openScript(rel);return}
  store(LAST+b,rel);await openBinder(b);                    // opens that binder with this script
}
function rowMenu(rel,isDir){
  var go=function(act){return function(){fileAction(act,rel,isDir).catch(failed)}};
  // a card folder (Characters, Scenes) offers its grid first
  var ck=isDir&&!rel.includes('/')&&Object.keys(CARD_FOLDERS).find(function(k){return CARD_FOLDERS[k]===rel&&cardKinds[k].length});
  var cardsOpen=ck?[{label:'Open '+(ck==='characters'?'Character':'Scene')+' Cards',run:function(){openCardFolder(ck).catch(failed)}},
    {label:expanded[rel]?'Hide cards':'Show cards',run:function(){var r=document.querySelector('#list .fr[data-cards][data-rel="'+rel+'"]');if(r)toggleCardFolder(r).catch(failed)}},{sep:1}]:[];
  return isDir
    ?cardsOpen.concat([{label:'New screenplay here',run:go('newscript')},{label:'New note here',run:go('newnote')},{label:'New folder here',run:go('newfolder')},{sep:1},{label:'Rename…',run:go('rename')},{label:'Move to…',run:go('move')},{sep:1},{label:'Delete…',run:go('delete')}])
    :loose?[{label:'Rename…',run:go('rename')},{label:'Move or Copy to Binder…',run:go('tobinder')},{sep:1},{label:'Delete…',run:go('delete')}]
    :[{label:'Open',run:go('open')},{label:'Rename…',run:go('rename')},{label:'Duplicate',run:go('duplicate')}].concat(isNoteName(rel)?[{label:'Make a screenplay copy',run:go('toscreenplay')}]:[],[{label:'Move to…',run:go('move')},{label:'Move or Copy to Binder…',run:go('tobinder')},{sep:1},{label:'Delete…',run:go('delete')}]);
}
// Clicks inside the Binder tab. Returns true when the click was one of ours.
function treeClick(e){
  var tv=e.target.closest('[data-tv]');
  var bm=e.target.closest('[data-bm]');
  if(bm){var br=bm.getBoundingClientRect();showCtx(br.left,br.bottom,binderMenu(bm.dataset.bm));return true}   // a Binder's ⋯
  if(tv){treeView=tv.dataset.tv;if(treeView==='all'){otherTrees={}}renderDrawer();return true}   // re-read other binders each time the view opens
  if(e.target.closest('[data-newbinder]')){pickFolder().then(function(p){if(p)openBinder(p)}).catch(failed);return true}   // Create Binder…
  var bh=e.target.closest('[data-bh]');if(bh){toggleOtherBinder(bh.dataset.bh).catch(failed);return true}
  var ob=e.target.closest('[data-ob]');if(ob&&ob.dataset.dir)return true;
  if(ob){body.classList.remove('open');openInBinder(ob.dataset.ob,ob.dataset.orel).catch(failed);return true}
  var mi=e.target.closest('.mi');
  if(mi){fileAction(mi.dataset.act,mi.dataset.rel,true).catch(failed);return true}
  var row=e.target.closest('.fr');if(!row)return false;
  if(row.classList.contains('ro'))return true;              // a folder row in the All binders view: display only
  var rel=row.dataset.rel,isDir=!!row.dataset.dir;
  if(e.target.closest('.mo')){var r=e.target.getBoundingClientRect();showCtx(r.left,r.bottom,rowMenu(rel,isDir));return true}
  // a card folder: a click opens its grid, a double-click unfolds its cards (dblclick, below). A mouse click waits a beat in
  // case it's the first of two, so a double-click doesn't open the grid on the way; Enter (a click with no mouse, e.detail 0)
  // and a tap of a finger or pen open it at once (the click says what made it; older browsers don't: a phone counts as a tap).
  if(row.dataset.cards){
    var tap=e.pointerType?e.pointerType!=='mouse':root.classList.contains('mobile'),kind=row.dataset.cards;
    clearTimeout(cardClickT);
    // the marker (the dot beside it) unfolds or folds it at once, as on any folder (a double-click there counts once: its second click is skipped)
    if(e.target.closest('.tg')){if(e.detail<2)toggleCardFolder(row).catch(failed);return true}
    if(e.detail===0||tap)openCardFolder(kind).catch(failed);
    else if(e.detail===1)cardClickT=setTimeout(function(){openCardFolder(kind).catch(failed)},260);
    return true;
  }
  if(isDir){
    expanded[rel]=!expanded[rel];saveExpanded();
    row.classList.toggle('open',!!expanded[rel]);             // toggling classes instead of re-rendering is what lets the CSS animate it
    var kids=row.nextElementSibling;if(kids&&kids.classList.contains('kids'))kids.classList.toggle('open',!!expanded[rel]);
  }
  else{body.classList.remove('open');openScript(rel).catch(failed)}
  return true;
}
// What the ⋯ menu and right-click on a file or folder in the Binder tab do
async function fileAction(act,rel,isDir){
  if(act==='open'){body.classList.remove('open');return openScript(rel)}
  if(act==='newscript')return newScriptAsk(rel);
  if(act==='newnote')return newNoteAsk(rel);
  if(act==='toscreenplay')return toScreenplay(rel);
  if(act==='tobinder')return moveToBinderAsk(rel);
  if(act==='newfolder')return newFolder(rel);
  if(act==='rename')return renameItem(rel,isDir);
  if(act==='duplicate')return duplicateItem(rel);
  if(act==='move')return moveTo(rel,isDir);
  if(act==='delete')return deleteItem(rel,isDir);
}
// A new folder in the Binder (never over an existing one)
async function newFolder(dir){
  var name=cleanName(await ask({title:'New Folder',input:true,value:'New folder',ok:'Create'})||'');if(!name)return;
  var rel=dir?dir+'/'+name:name;
  if(await exists(absPath(rel)))throw new Error('“'+name+'” already exists here');
  await ensureDir(absPath(rel));
  if(dir)expanded[dir]=true;expanded[rel]=true;saveExpanded();
  await refreshScripts();
}
// Renames a file or folder in place (never over an existing one); its styling (fonts, sizes, roles) and the open screenplay
// follow the new name (movePath)
async function renameItem(rel,isDir){
  var old=rel.split('/').pop(),ext=isDir?'':extOf(old),base=isDir?old:old.slice(0,old.length-ext.length);
  var name=cleanName(await ask({title:'Rename',input:true,value:base,ok:'Rename'})||'');if(!name||name===base)return;
  var dir=dirOf(rel),nrel=(dir?dir+'/':'')+name+ext;      // a note keeps .md / .txt, a script keeps .fountain
  if(!caseOnly(rel,nrel)&&await exists(absPath(nrel)))throw new Error('“'+name+'” already exists here');   // "draft" → "Draft" is allowed
  autoNamed=autoNamed&&rel!==fileRel;                       // naming it yourself means the app stops renaming it from the title
  await movePath(rel,nrel,isDir);
}
// Rename or move a file or folder. Font marks go with each script, and the open script keeps working at its new path.
async function movePath(from,to,isDir,later){              // later: the caller refreshes the Binder tab once it's done
  await flush();
  var moved=isDir?flatRels(tree).filter(function(r){return r.indexOf(from+'/')===0}):[from];
  moving=true;
  try{await renameFile(absPath(from),absPath(to))}catch(e){moving=false;throw e}
  moved.forEach(function(r){keepPerFile(binder,r,binder,to+r.slice(from.length))});   // folded scenes, the PDF's place
  for(var i=0;i<moved.length;i++){
    var nw=to+moved[i].slice(from.length);
    try{if(await exists(styleFile(moved[i])))await moveStyle(styleFile(moved[i]),styleFile(nw))}catch(e){}
  }
  await moveBackups(bpath('backups'),moved.map(function(r){return [r,to+r.slice(from.length)]}));
  // A loose screenplay is on the Shelf by its full path, so the Shelf follows the rename
  if(loose)store(RECENT,JSON.stringify(recents().map(function(p){return p===absPath(from)?absPath(to):p})));
  if(fileRel&&(fileRel===from||fileRel.indexOf(from+'/')===0)){fileRel=to+fileRel.slice(from.length);filePath=absPath(fileRel);store(LAST+binder,fileRel)}
  moving=false;
  navHist.forEach(function(h){if(h.b===binder&&h.rel&&(h.rel===from||h.rel.indexOf(from+'/')===0))h.rel=to+h.rel.slice(from.length)});   // Back finds it at its new name
  if(!later)await refreshScripts();
}
// What InText remembers about a file by its path, in this device's storage: its folded scenes, where you were in it, and where
// its PDF was last saved.
// A rename or move takes them along (they were left behind, and the Binder check then offered the folds as leftovers); a
// duplicate gets a copy (copy: true). From and to are a Binder and a path inside it.
function keepPerFile(fromB,fromRel,toB,toRel,copy){
  var keys=[[foldKeyOf(join2(fromB,fromRel)),foldKeyOf(join2(toB,toRel))],[posKeyOf(join2(fromB,fromRel)),posKeyOf(join2(toB,toRel))],['fountain:pdfpath:'+fromB+':'+fromRel,'fountain:pdfpath:'+toB+':'+toRel]];
  keys.forEach(function(k){var v=store(k[0]);if(v==null||k[0]===k[1])return;store(k[1],v);if(!copy)try{localStorage.removeItem(k[0])}catch(e){}});
}
function join2(b,rel){return rel.split('/').reduce(join,b)}
// Styling is kept per path, so a styling file already at the new path belongs to a file that is gone: it goes to the Trash (renames
// never replace a file, see native.js renameFile) and this script's styling takes its place.
async function moveStyle(from,to){
  if(from===to)return;
  if(!caseOnly(from,to)&&await exists(to))await removePath(to);
  await renameFile(from,to);
}
// Backups are named after the file's path ("Act 1 - Draft 2026-12-14 20-05-00.fountain"), so a rename or a move takes them along:
// without that, Compare With a Backup lost the history, and the structure audit then offered the old ones to the Trash as backups
// of a file that's gone. That happened on its own, too (the rename from the title, Old Drafts). pairs: [[old rel, new rel], ...].
// A backup whose new name is taken stays where it is; nothing is ever replaced.
async function moveBackups(dir,pairs){
  if(!pairs.length)return;
  var names=[];try{names=(await listDir(dir)).filter(function(e){return !e.dir}).map(function(e){return e.name})}catch(e){return}
  var by={};pairs.forEach(function(p){by[backupBaseOf(p[0])+'|'+extOf(p[0]).toLowerCase()]=backupBaseOf(p[1])});
  for(var n of names){
    var o=backupOwner(n),nb=o&&by[o.base+'|'+o.ext.toLowerCase()];
    if(nb===undefined||nb===o.base)continue;
    var nn=nb+n.slice(o.base.length);
    try{await renameFile(join(dir,n),join(dir,nn))}catch(e){continue}
    try{if(await exists(sidePath(dir,n)))await renameFile(sidePath(dir,n),sidePath(dir,nn))}catch(e){}    // its styling follows
  }
}
// A copy next to the original, named "<name> copy" (or "copy 2"...), never over an existing file
async function duplicateItem(rel){
  var base=baseName(rel).replace(SCRIPTX,'')+' copy',nrel=await uniqueRel(dirOf(rel),base,extOf(rel));
  if(rel===fileRel)await flush();                                // the copy has what's on the Writing Desk
  await copyFile(absPath(rel),absPath(nrel));
  // its styling (fonts, sizes, remembered co-authors) and folds come too: a copy that looks the same
  try{if(await exists(styleFile(rel))&&!(await exists(styleFile(nrel)))){await ensureDir(bpath('styles'));await copyFile(styleFile(rel),styleFile(nrel))}}catch(e){}
  keepPerFile(binder,rel,binder,nrel,true);
  await refreshScripts();
}
// "Move to…" lists every folder; dragging a row onto a folder does the same thing.
async function moveTo(rel,isDir){
  var choices=[{label:'(Top level of the Binder)',value:''}].concat(dirRels(tree).filter(function(d){return !isDir||(d!==rel&&d.indexOf(rel+'/')!==0)}).map(function(d){return {label:d,value:d}}));
  var dest=await ask({title:'Move “'+baseName(rel)+'” to…',choices:choices});
  if(dest===null)return;
  return moveItem(rel,dest,isDir);
}
// Moves a file or folder to another folder of the same Binder (drag and drop, or ⋯ › Move to); its styling comes too (movePath)
async function moveItem(rel,destDir,isDir){
  if(isDir===undefined)isDir=dirRels(tree).indexOf(rel)>-1;
  if(destDir===dirOf(rel))return;
  if(isDir&&(destDir===rel||destDir.indexOf(rel+'/')===0))throw new Error('A folder can’t be moved into itself');
  var nrel=(destDir?destDir+'/':'')+baseName(rel);
  if(await exists(absPath(nrel)))throw new Error('“'+baseName(rel)+'” already exists in that folder');
  if(destDir){expanded[destDir]=true;saveExpanded()}
  await movePath(rel,nrel,isDir);
}
async function deleteItem(rel,isDir){
  // Always asked first, and never permanent: it goes to the Trash / Recycle Bin, where it can be restored
  var ok=await ask({title:'Move “'+baseName(rel)+'” to the '+trashName+'?',message:(isDir?'The folder and everything in it go to the '+trashName+'. ':'')+'You can restore it from there. Backups in .binder are kept.',ok:'Move to '+trashName,danger:true});
  if(!ok)return;
  var wasOpen=fileRel&&(fileRel===rel||fileRel.indexOf(rel+'/')===0);
  if(wasOpen){clearTimeout(saveT);clearTimeout(renameT);dirty=false;fileRel=filePath=null}    // so autosave can't bring it back
  await removePath(absPath(rel));
  // Its styling file stays in .binder: restored from the Trash, the script gets its fonts back. (Opening the binder later sets
  // styling of scripts that are gone aside in .binder/repaired, so nothing piles up.)
  tree=await scanTree();
  if(wasOpen&&loose){showSplash();return}                       // nothing left to show: back to the Shelf
  if(wasOpen){var all=flatRels(tree);if(all.length)await openScript(all[0]);else{await newScriptIn('');offerTitlePage(fileRel)}}
  else renderDrawer();
}
$('list').addEventListener('contextmenu',function(e){
  // a scene in the Scenes tab (or its bar in the pacing strip): its color
  var scn=tab==='s'&&!mdMode&&e.target.closest&&e.target.closest('.sb[data-sc],.pace [data-i]');
  if(scn){e.preventDefault();var sr=scn.getBoundingClientRect();showCtx(e.clientX||sr.left+12,e.clientY||sr.bottom,[{header:'Scene color'}].concat(sceneColorMenu(+scn.dataset.i)));return}
  var rn=e.target.closest&&e.target.closest('.rn');
  if(rn&&tab==='c'&&!merging){e.preventDefault();charMenu(rn.dataset.rn,e.clientX,e.clientY);return}
  // a Binder's label (Feature, Series…) under On Your Shelf: what it's for
  var bk=tab==='f'&&e.target.closest('[data-bkind]');
  if(bk){e.preventDefault();showCtx(e.clientX,e.clientY,kindMenu(bk.dataset.bkind));return}
  // a Binder's name (This Binder's header, or any Binder in All binders): the Binder's own menu
  var bh=tab==='f'&&e.target.closest('[data-bh],.hint[data-bin]');
  if(bh){e.preventDefault();showCtx(e.clientX,e.clientY,binderMenu(bh.dataset.bh||bh.dataset.bin));return}
  var row=e.target.closest('.fr');if(!row)return;
  e.preventDefault();showCtx(e.clientX,e.clientY,rowMenu(row.dataset.rel,!!row.dataset.dir));
});
// Drag a script or folder onto a folder (or onto the binder name at the top) to move it
// Dragging rows: in This binder onto a folder or the binder's name (top level); in All binders onto any binder or any folder,
// including another binder's. What is dragged travels as {b: binder, rel, dir}.
var dragging=null;
function dropTarget(e){
  if(!dragging)return null;
  var b,dir,el,cssq=function(v){return '"'+String(v).replace(/["\\]/g,'\\$&')+'"'};
  var t=e.target.closest('.dir,.hint,[data-bh],.fr,.rootdrop');
  if(!t){
    // empty space in the list (below the last row): the top level of the open binder, in This binder view
    if(treeView!=='this'||!e.target.closest('#list'))return null;
    b=binder;dir='';el=$('list').querySelector('.rootdrop')||$('list').querySelector('.hint')||$('list');
  }else if(t.classList.contains('rootdrop')){b=binder;dir='';el=t}                     // the "top level" strip
  else if(t.dataset.bh!==undefined){b=t.dataset.bh;dir='';el=t}                       // a binder's name in All binders: its top level
  else if(t.classList.contains('dir')){                                               // a folder
    if(t.dataset.ob!==undefined){b=t.dataset.ob;dir=t.dataset.orel}else{b=binder;dir=t.dataset.rel||''}
    el=t;
  }else if(t.classList.contains('hint')){b=binder;dir='';el=t}                        // This binder: the binder's name
  else{
    // a script row: it lands beside that script, in the same folder (the folder row, or the top level, is what lights up)
    if(t.dataset.ob!==undefined){b=t.dataset.ob;dir=dirOf(t.dataset.orel)}else{b=binder;dir=dirOf(t.dataset.rel||'')}
    if(dir)el=$('list').querySelector(t.dataset.ob!==undefined?'.fr.dir[data-ob='+cssq(b)+'][data-orel='+cssq(dir)+']':'.fr.dir[data-rel='+cssq(dir)+']');
    else el=t.dataset.ob!==undefined?$('list').querySelector('[data-bh='+cssq(b)+']'):($('list').querySelector('.rootdrop')||$('list').querySelector('.hint'));
    el=el||t;
  }
  if(dragging.dir&&b===dragging.b&&(dir===dragging.rel||dir.indexOf(dragging.rel+'/')===0))return null;   // not into itself
  return {el:el,b:b,dir:dir};
}
function clearDrop(){document.querySelectorAll('#list .drop-on').forEach(function(x){x.classList.remove('drop-on')})}
$('list').addEventListener('dragstart',function(e){
  var r=e.target.closest('.fr');if(!r||(r.classList.contains('ro')&&r.dataset.orel===undefined))return;
  dragging=r.dataset.ob!==undefined?{b:r.dataset.ob,rel:r.dataset.orel,dir:!!r.dataset.dir}:{b:binder,rel:r.dataset.rel,dir:!!r.dataset.dir};
  e.dataTransfer.setData('text/plain',dragging.rel);e.dataTransfer.effectAllowed='move';
  $('list').classList.add('dragging');                         // shows the "top level" strip
});
$('list').addEventListener('dragover',function(e){
  var t=dropTarget(e);clearDrop();
  if(t){e.preventDefault();e.dataTransfer.dropEffect='move';t.el.classList.add('drop-on')}
});
$('list').addEventListener('dragleave',function(e){if(!$('list').contains(e.relatedTarget))clearDrop()});
$('list').addEventListener('dragend',function(){clearDrop();dragging=null;$('list').classList.remove('dragging')});
$('list').addEventListener('drop',function(e){
  var t=dropTarget(e),d=dragging;clearDrop();dragging=null;$('list').classList.remove('dragging');
  if(!t||!d)return;
  e.preventDefault();
  if(d.b===t.b){moveAcross(d.b,d.rel,d.dir,t.b,t.dir).catch(failed);return}
  // between binders: a folder asks first (it can hold a lot); a single script just goes
  (d.dir?ask({title:'Move the folder “'+baseName(d.rel)+'” to '+baseName(t.b)+'?',message:'Its screenplays and notes move with their styling, pictures and fonts.',ok:'Move'}):Promise.resolve(true))
    .then(function(ok){if(ok)return moveAcross(d.b,d.rel,d.dir,t.b,t.dir)}).catch(failed);
});

/* --- opening and copying --- */
// Open... imports a file (Fountain, Final Draft, Fade In...). In the native app the result becomes a NEW script in the binder,
// so the original file is never touched; in a browser it replaces the text (one Undo step restores it).
async function loadFile(f){
  try{
    // too big to be what it says (the web app's file input and drag and drop come here without pickFile's check)
    var lim=isNoteName(f.name)||SCRIPTX.test(f.name)?MAX_TEXT:MAX_IMPORT;
    if(f.size>lim)throw tooBig(f.name,f.size,lim,lim===MAX_TEXT?'screenplay or note':'file');
    // .md / .markdown / .txt open as notes in the Markdown editor. A .txt that is really Final Draft or Open Screenplay XML still goes through the importer.
    var head=new TextDecoder().decode(new Uint8Array(await f.slice(0,400).arrayBuffer()));
    var asNote=isNoteName(f.name)&&!/<FinalDraft|<document[\s>]/i.test(head);
    var r=asNote?{text:new TextDecoder().decode(new Uint8Array(await f.arrayBuffer())).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')}:await importFile(f);
    if(native&&binder&&loose){                                     // no binder open: the import becomes a new loose file in Documents/InText
      await flush();
      var lh=await looseHome();binder=lh;
      var lrel=await uniqueRel('',cleanName((r.pack?r.pack.name:f.name).replace(/\.[^.]+$/,''))||'Imported',asNote?extOf(f.name).toLowerCase():'.fountain');
      fileRel=lrel;                                                  // so the pack's styling is keyed to the new file
      var lr=r.pack?await applyPack(r.pack,lrel):null;
      if(lr&&lr.renames)r.text=renameImageLines(r.text,lr.renames);
      await writeText(join(lh,lrel),r.text);
      await openPath(join(lh,lrel));
      return;
    }
    if(native&&binder){
      await flush();
      var base=cleanName((r.pack?r.pack.name:f.name).replace(/\.[^.]+$/,''))||'Imported',rel=await uniqueRel(dirOf(fileRel||''),base,asNote?extOf(f.name).toLowerCase():'.fountain');
      var rpt=r.pack?await applyPack(r.pack,rel):null;               // fonts, pictures, styling and dictionary words from a Yeet Binder
      if(rpt&&rpt.renames)r.text=renameImageLines(r.text,rpt.renames);
      await writeText(absPath(rel),r.text);
      tree=await scanTree();setScript(rel,r.text,false);store(LAST+binder,rel);renderDrawer();
      toast('Imported '+f.name+(asNote?' as a new note':' as a new screenplay')+(rpt&&rpt.missing.length?'. Not available, shown in the default font: '+rpt.missing.join(', '):''),rpt&&rpt.missing.length?7000:3500);
    }else{
      var s=asNote?{meta:{},blocks:[],body:r.text}:splitMeta(r.text);takeMeta(s);closeTitlePanel();setMetaInputs();
      if(asNote!==mdMode){                                           // the other editor variant: a fresh state (no Undo across the switch)
        resetDoc(view,s.body,asNote?'md':'fountain');caretMoved=false;applyMode(asNote);sync(view.state);queueSave();
        toast('Opened '+f.name+(r.pack?'. (Fonts and styling from the Yeet Binder need the desktop app.)':''),3500);
      }else{
        view.dispatch({changes:{from:0,to:view.state.doc.length,insert:s.body},selection:{anchor:0},scrollIntoView:true});caretMoved=false;
        toast('Opened '+f.name+'. Undo restores your previous text.'+(r.pack?' (Fonts and styling from the Yeet Binder need the desktop app.)':''),3500);
      }
      aliases={};saveAl();
      setTitleFlags(view,{pre:null});if(!asNote)titleChecks(r.text);      // a title page that needs a hand (titlepage.js)
    }
  }catch(e){toast(e.message||'Could not open that file',4500)}
}
// Native: system open dialog. Browser: the hidden <input type=file>. Both end up in loadFile.
async function openDoc(){
  if(!native){$('file').click();return}
  var r=await pickFile(null,{max:MAX_IMPORT,what:'file'});if(r)loadFile(r.file);
}
$('file').addEventListener('change',function(){var f=this.files[0];this.value='';if(f)loadFile(f)});

// A one-off copy of the script, named "<script name> <date> <time>". It never changes which file is open.
async function carbonCopy(){
  if(!mdMode)stampDraft();
  var ext=mdMode?(extOf(fileRel)||'.md').slice(1):'fountain',text=composeText(),name=scriptBase()+' '+stamp()+'.'+ext;
  if(!tauri){save(name,text,'text/plain');return}                 // a browser downloads it
  var p=await saveAs({name:name,label:mdMode?'Markdown':'Fountain',ext:ext},text);
  if(p)toast('Carbon copy saved: '+baseName(p));
}
// Report a problem: a new GitHub issue with a short form to fill in and the details that help (InText's version, the system, the
// last few error messages). Nothing is sent by itself: the form opens in the web browser, where you read it, add to it and submit
// it (a free GitHub account is needed). Paths in messages are shortened so your name in them (/Users/you/...) isn't shared.
function problemReport(){
  var ua=navigator.userAgent,os=/Mac/.test(ua)?'macOS':/Windows/.test(ua)?'Windows':/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':/Linux/.test(ua)?'Linux':'unknown';
  var tidy=function(s){return s.replace(/(\/Users\/|\/home\/|[A-Z]:\\Users\\)[^\/\\]+/g,'~')};
  return ['**What happened?**','','','**What did you expect to happen?**','','','**Steps to make it happen again** (if you know them)','1. ','',
    '---','InText '+__APP_VERSION__+' · '+os+' · '+(tauri?(root.classList.contains('mobile')?'app (phone/tablet)':'desktop app'):webApp?'web app':'web browser'),
    recentProblems.length?'Recent messages:\n'+recentProblems.map(function(m){return '- '+tidy(m)}).join('\n'):'No recent error messages.'].join('\n');
}
// Help › Report a problem: a new GitHub issue with a short form and this version's details filled in. Desktop: the browser,
// through lib.rs (a fixed address); Android: the link bridge; otherwise copied, to paste.
async function reportProblem(){
  var body=problemReport(),title='';
  if(tauri&&!root.classList.contains('mobile')){await (await import('@tauri-apps/api/core')).invoke('report_problem',{title:title,body:body});toast('Opened a new problem report in your web browser',4000);return}
  if(!tauri){window.open('https://github.com/TheMoorePaul/intext-screentyper/issues/new?title=&body='+encodeURIComponent(body),'_blank','noopener');return}
  // Android: the phone's browser, through InTextLinks. Without it (an older build), the details go to the clipboard.
  if(openLink('https://github.com/TheMoorePaul/intext-screentyper/issues/new?title=&body='+encodeURIComponent(body))){toast('Opened a new problem report in your browser',4000);return}
  try{await navigator.clipboard.writeText(body)}catch(e){}
  toast('Copied the details. Report the problem at github.com/TheMoorePaul/intext-screentyper/issues and paste them in.',8000);
}
// Export to Final Draft (FDX): the screenplay as a .fdx file for Final Draft and the apps that read it (see fdx.js for what
// carries over). It's a copy for sending on, like a PDF: the open screenplay stays the .fountain file.
async function exportFdx(){
  if(mdMode){toast('Final Draft export is for screenplays. Use Carbon Copy to save a note.',3500);return}
  var xml=await toFdx(scriptText()),name=cleanName(scriptBase())||'Screenplay';
  if(!tauri){save(name+'.fdx',xml,'application/xml');return}          // a browser downloads it
  // Phones and tablets: the system's save screen hands back an address the file functions can't write to, so the file goes
  // next to the screenplay instead (or in Documents/InText for a new one), as "Name.fdx", "Name 2.fdx" ... never over another file.
  if(root.classList.contains('mobile')){
    var dir=binder?absPath(dirOf(fileRel||'')):await looseHome(),nm=await uniqueIn(dir,name,'.fdx');
    await writeText(join(dir,nm),xml);toast('Saved '+nm+' next to the screenplay',4000);return;
  }
  var p=await saveAs({name:name+'.fdx',label:'Final Draft',ext:'fdx'},xml);
  if(p)toast('Saved '+baseName(p),4000);
}
// Copies the whole screenplay (title page included) as plain Fountain text
// Where the browser won't allow copying, the same text can be saved as a .fountain file instead, rather than ending at "failed".
function copyText(){
  var txt=composeText();
  var instead=function(why){
    toast('Copy failed: '+why,3000);
    ask({title:'Couldn’t copy the Fountain text',message:'This browser '+why+'. Save it as a Fountain file instead?',ok:'Save as Fountain…'}).then(function(go){
      if(go)saveAs({name:(cleanName(scriptBase())||'Screenplay')+'.fountain',label:'Fountain',ext:'fountain'},txt).then(function(p){if(p)toast('Saved '+baseName(p),4000)}).catch(failed);
    });
  };
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(function(){toast('Copied')},function(){instead('didn’t allow copying')});
  else instead('can’t copy from here');
}


/* --- sharing: Yeet Binder (.yeetbin; called an InText Pack, .intextpack, before 0.33) --- */
// A pack is the script as a normal .fountain file plus InText's extras in one zip (see pack.js). Fonts travel as references
// (Fontsource id / Google family) that the other person's InText downloads, not as copies.
function usedFonts(marks){var s={};marks.forEach(function(x){s[x.font]=1});return Object.keys(s)}
function fontEntryOf(family){return fonts.filter(function(x){return x.family===family})[0]}
async function openPackDialog(){
  if(mdMode){toast('Yeet Binder is for screenplays. Use Carbon Copy for a note.',3500);return}
  var marks=native&&filePath?getFontMarks(view):[],used=usedFonts(marks),by={fontsource:0,google:0,file:0};
  used.forEach(function(f){var e=fontEntryOf(f);by[(e&&e.source&&e.source.type)||'file']++});
  var words=getDict('binder').length;
  $('packInfo').textContent='“'+scriptBase()+'” goes in as a normal .fountain file, so any app can still open it. InText adds '+
    used.length+(used.length===1?' font':' fonts')+(used.length?' ('+by.fontsource+' from Fontsource, '+by.google+' from Google Fonts, '+by.file+' installed from files)':'')+', '+
    marks.length+' styled '+(marks.length===1?'range':'ranges')+' and '+words+' dictionary '+(words===1?'word':'words')+'.';
  $('packFilesRow').hidden=by.file===0;$('pFiles').checked=false;
  $('packd').hidden=false;
}
// Yeet Binder: the screenplay with its fonts, styling and pictures in one .intext file (pack.js), shared or saved
async function sharePack(){
  var includeFiles=$('pFiles').checked,marks=native&&filePath?getFontMarks(view):[],list=[];
  for(var f of usedFonts(marks)){
    var e=fontEntryOf(f);
    if(!e){list.push({family:f,source:{type:'file'}});continue}              // styled with a font that isn't installed here: keep its name anyway
    var item={family:e.family,source:e.source||{type:'file'},file:e.file};
    if(includeFiles&&item.source.type==='file')item.bytes=await fontBytes(fontDir(),e);
    list.push(item);
  }
  stampDraft();
  var pics=await packImages();
  var bytes=await buildPack({name:scriptBase()+'.fountain',text:composeText(),fonts:list,styles:marks,sizes:native&&filePath?getSizeMarks(view):[],colors:native&&filePath?getColorMarks(view):[],dictionary:getDict('binder'),includeFiles:includeFiles,images:pics}),name=scriptBase()+'.yeetbin';
  if(!tauri){save(name,bytes,'application/zip');return true}
  var p=await saveAs({name:name,label:'Yeet Binder',ext:'yeetbin'},bytes);
  if(p)toast('Yeeted: '+baseName(p));
  return !!p;
}
$('packX').onclick=function(){$('packd').hidden=true};
$('packd').addEventListener('click',function(e){if(e.target===this)this.hidden=true});
$('packGo').onclick=function(){sharePack().then(function(ok){if(ok)$('packd').hidden=true}).catch(failed)};
// Unpack a pack's extras next to the script that was just written. Fonts that can't be fetched (offline, or installed by hand
// on the sender's side) are listed in the result; the styling still attaches to them by name and appears once they are installed.
async function applyPack(p,rel){
  var man=p.manifest,missing=[];
  for(var f of man.fonts||[]){
    if(fontEntryOf(f.family))continue;
    try{
      var s=f.source||{},file=f.file&&f.file.replace(/^fonts\//,'');
      if(s.type==='fontsource')await installFontsource(fontDir(),s.id);
      else if(s.type==='google')await installGoogle(fontDir(),s.family||f.family);
      else if(file&&p.fontFiles[file])await installBytes(fontDir(),f.family,p.fontFiles[file],(file.match(/\.([^.]+)$/)||[])[1]||'ttf',{type:'file'});
      else throw new Error('not available');
    }catch(e){missing.push(f.family)}
  }
  // Pictures: copy them into this binder's images folder. A name that is already taken by a different picture gets a number, and the
  // [[image: ...]] lines of the incoming script are rewritten to match (the caller does that with the returned renames).
  var renames={};
  for(var im of man.images||[]){
    var bytes=p.imageFiles&&p.imageFiles[im.name];if(!bytes||!safeImg(im.name))continue;
    await ensureDir(imgDir());
    var fi=await freeImageName(imgDir(),im.name,bytes),nm=fi.name;   // the very same picture already here is reused
    if(!fi.same)await writeBytes(join(imgDir(),nm),bytes);
    images[nm]={width:im.width||4,px:im.px||[0,0]};dropImgUrl(nm);
    if(nm!==im.name)renames[im.name]=nm;
  }
  if((man.images||[]).length)await saveImages();
  var marks=(man.styles&&man.styles.fonts)||[],szs=(man.styles&&Array.isArray(man.styles.sizes)&&man.styles.sizes)||[];
  var tcs=(man.styles&&Array.isArray(man.styles.colors)?man.styles.colors:[]).filter(function(m){return m&&COLORS.indexOf(m.color)>-1});   // (only the eight)
  if(marks.length||szs.length||tcs.length){await ensureDir(bpath('styles'));await writeJson(styleFile(rel),{fonts:marks,sizes:szs,colors:tcs})}
  // The dictionary is the recipient's own setting, so ask before changing it.
  var theirs=(man.dictionary||[]).filter(function(w){return !inDict('binder',w)});
  if(theirs.length&&await ask({title:'Add '+theirs.length+' dictionary '+(theirs.length===1?'word':'words')+'?',message:'The sender’s Binder dictionary has words yours doesn’t. Add them to this Binder’s dictionary so they aren’t underlined?',ok:'Add words'})){
    theirs.forEach(function(w){addWord('binder',w)});await saveDict('binder');
  }
  return {missing:missing,renames:renames};
}

/* --- dictionaries --- */
// Binder dictionary: <binder>/.binder/dictionary.json. Central dictionary: the app's configuration folder, shared by every binder.
// In a browser both fall back to localStorage.
var centralLoaded=false;                                     // (the words are read when a Binder or screenplay first opens)
async function loadDicts(){
  try{
    if(native){
      setDict('central',await readJson(join(await appConfigPath(),'dictionary.json'),[]));
      setDict('binder',binder?await readJson(bpath('dictionary.json'),[]):[]);
    }else{
      setDict('central',JSON.parse(store('fountain:dict:central')||'[]'));
      setDict('binder',JSON.parse(store('fountain:dict:binder')||'[]'));
    }
  }catch(e){}
  centralLoaded=true;
  ['binder','central'].forEach(function(w){dictBase[w]=new Set(getDict(w));dictGone[w]=new Set()});   // what the file held when we loaded it
  refreshSpellUi();
}
async function saveDict(which){
  if(!native){store('fountain:dict:'+which,JSON.stringify(getDict(which)));return}
  if(which==='central'){var d=await appConfigPath();await ensureDir(d);await writeJson(join(d,'dictionary.json'),getDict('central'));return}
  // A shared binder may have the dictionary edited by someone else too. Words added on disk since we loaded it are kept (unless
  // we deliberately removed them here), so two people adding words never erase each other's.
  var path=bpath('dictionary.json'),disk=await readJson(path,[]);
  disk.forEach(function(w){if(!dictBase.binder.has(w)&&!dictGone.binder.has(w))addWord('binder',w)});
  var words=getDict('binder');
  await writeJson(path,words);
  dictBase.binder=new Set(words);refreshSpellUi();
}
// The spelling dictionary takes a moment to build, so it loads when the browser is idle and only AFTER start-up (the splash screen,
// then the first script) is done. It never competes with them.
var spellWarm=false;
function warmSpell(){
  if(spellWarm)return;spellWarm=true;
  var go=function(){ensureEngine().then(refreshSpellUi).then(function(){if(native)return loadLanguages()}).catch(function(){})};
  if(window.requestIdleCallback)window.requestIdleCallback(go,{timeout:5000});else setTimeout(go,1500);
}
function refreshSpellUi(){if(view)view.dispatch({effects:refreshSpell.of(null)})}
function addToDict(which,w){dictGone[which].delete(w.toLowerCase());addWord(which,w);refreshSpellUi();saveDict(which).catch(failed);toast('Added “'+w+'” to '+(which==='binder'?'this Binder’s':'your')+' dictionary')}
function dropFromDict(which,w){dictGone[which].add(w.toLowerCase());removeWord(which,w);refreshSpellUi();saveDict(which).catch(failed)}

/* --- editor context menu: spelling, fonts, clipboard --- */
function applyFontTo(from,to,font){applyFont(view,from,to,font);queueSave()}   // queueSave: the font marks are saved with the script

// Text size, as a multiple of the page's text size, so it scales with the page. It prints in the PDF too (lineSizes), which is
// why the first change warns that the PDF's page count stops being standard (the Infodrawer keeps counting standard pages).
var SIZES=[[.75,'Smaller (75%)'],[.9,'Small (90%)'],[1,'Default size'],[1.25,'Large (125%)'],[1.5,'Larger (150%)'],[2,'Largest (200%)']];
function sizeAt(pos){var m=getSizeMarks(view).find(function(x){return x.from<=pos&&x.to>pos});return m?m.size:1}
// The PDF takes each line's text size from here: a size counts for a line when it covers at least half of the line's text.
// {line index: size}, the same indexes as the parsed lines.
function lineSizes(){return lineMarks(getSizeMarks(view),'size')}
// Text sizes print in the PDF too, so the first time a size is changed the writer is told what that does to the page count.
async function applySizeTo(from,to,size){
  if(size!==1&&store('fountain:sizewarned')!=='1'){
    if(!await ask({title:'Text sizes change the PDF’s page count',message:'Text sizes print in the PDF as well, so the PDF won’t have standard pages and its page count won’t match a standard screenplay. The page count, scene lengths and running time in the Infodrawer keep counting standard pages, and the Infodrawer shows the PDF’s own page count next to them.',ok:'Change size'}))return;
    store('fountain:sizewarned','1');
  }
  applySize(view,from,to,size===1?null:size);queueSave();
}
// Right-click › Text color: the eight colors (colors.js) for the selection or the line, with the one there now ticked, and No
// color. Kept like fonts and sizes, in the Binder's styles file, never in the screenplay or note; drawn in each color's ink
// (style.css .tc-*), so it reads on the page in either theme. Prints in the PDF only with Print Text Colors on.
function colorAt(pos){var m=getColorMarks(view).find(function(x){return x.from<=pos&&x.to>pos});return m?m.color:null}
function textColorItems(r){return colorItems(colorAt(r.from),function(c){applyColor(view,r.from,r.to,c);queueSave()})}
// Right-click › Text size: the sizes to choose from, the current one ticked
function sizeItems(r){
  var now=sizeAt(r.from);
  return SIZES.map(function(s){return {label:(s[0]===now?'✓ ':'')+s[1],run:function(){applySizeTo(r.from,r.to,s[0]).catch(failed)}}});
}
// Larger text / Smaller text (no shortcut by default; give them one in Keyboard shortcuts): one step through the sizes above,
// for the selection, or the current line when nothing is selected
function stepSize(dir){
  if(mdMode||!native||!binder)return;
  var sel=view.state.selection.main,line=view.state.doc.lineAt(sel.head),r=sel.empty?{from:line.from,to:line.to}:{from:sel.from,to:sel.to};
  if(r.to<=r.from)return;
  var vals=SIZES.map(function(s){return s[0]}),i=vals.indexOf(sizeAt(r.from));if(i<0)i=2;
  var n=vals[Math.max(0,Math.min(vals.length-1,i+dir))];
  applySizeTo(r.from,r.to,n).then(function(){if(sizeAt(r.from)===n)toast(SIZES[vals.indexOf(n)][1],1500)}).catch(failed);
}
// Right-click › Font: the installed fonts, each shown in itself
function fontItems(r){
  var out=[{label:'Default font',run:function(){applyFontTo(r.from,r.to,null)}}];
  if(!fonts.length)out.push({label:'No fonts installed yet',disabled:true});
  fonts.forEach(function(f){out.push({label:f.family,style:"font-family:'"+f.family+"'",run:function(){applyFontTo(r.from,r.to,f.family)}})});
  // the Fonts dialog, to install or remove fonts without going through Appearance
  out.push({sep:1},{label:'Fonts…',run:openFonts});
  return out;
}
// Fountain's force flags, for the line that was right-clicked. Each one is a toggle: a ✓ marks the flags the line already has, and
// choosing it again removes it. The flag's own character is shown on the right, so the menu also teaches the syntax.
var FLAGS=[['.','Scene heading','.'],['@','Character','@'],['!','Action','!'],['>','Transition','>'],['c','Centered','> <'],['~','Lyric','~'],
  ['^','Dual dialogue','^'],['#','Section','#'],['=','Synopsis','='],['===','Page break','==='],['[[','Note','[[ ]]']];
function hasFlag(k,t){
  t=t.trim();
  if(k==='.')return /^\.(?!\.)/.test(t);if(k==='>')return /^>/.test(t)&&!/<$/.test(t);if(k==='c')return /^>.*<$/.test(t);
  if(k==='^')return /\^\s*$/.test(t);if(k==='=')return /^=(?!==)/.test(t);if(k==='===')return t==='===';if(k==='[[')return /^\[\[.*\]\]$/.test(t);
  return t[0]===k;
}
// Right-click › Force element: Fountain's force marks (! action, @ character, . scene heading...), ticked when the line has one
function forceItems(line){
  return FLAGS.map(function(f){return {label:(hasFlag(f[0],line.text)?'✓ ':'')+f[1],hint:f[2],run:function(){
    var l=view.state.doc.line(line.number),r=flag(f[0])(l.text,l.length);          // re-read the line: the text may have changed since the menu opened
    view.dispatch({changes:{from:l.from,to:l.to,insert:r.t},selection:{anchor:l.from+r.col},scrollIntoView:true,userEvent:'input'});view.focus();
  }}});
}
// Suggestions from the other languages for the word at pos, if it's misspelled (they answer from their workers; at most 300 ms)
function moreSuggestionsAt(pos,v){
  v=v||view;var line=v.state.doc.lineAt(pos),off=pos-line.from,tok=tokens(line.text).filter(function(t){return off>=t.from&&off<=t.to})[0];
  return tok&&isMisspelled(tok.word)?suggestMore(tok.word):Promise.resolve([]);
}
// Spelling at pos, for the top of a right-click menu: suggestions (or No suggestions), Ignore and Add to a dictionary for a
// word InText doesn't know, Remove from a dictionary for one that's there. v: the screenplay's editor or the card panel's.
function spellItems(v,pos,more){
  var line=v.state.doc.lineAt(pos),off=pos-line.from,items=[];
  var tok=tokens(line.text).filter(function(t){return off>=t.from&&off<=t.to})[0];
  if(tok){
    var w=tok.word,a=line.from+tok.from,z=line.from+tok.to;
    if(isMisspelled(w)){
      var sg=suggest(w);(more||[]).forEach(function(x){if(sg.length<8&&sg.indexOf(x)<0)sg.push(x)});   // English's first, then the other languages'
      if(sg.length)sg.forEach(function(s){items.push({label:s,style:'font-weight:700',run:function(){v.dispatch({changes:{from:a,to:z,insert:s}})}})});
      else items.push({label:'No suggestions',disabled:true});
      items.push({sep:1},{label:'Ignore',run:function(){ignoreWord(w);refreshSpellUi()}},
        {label:'Add “'+w+'” to this Binder’s dictionary',run:function(){addToDict('binder',w)}},
        {label:'Add “'+w+'” to your dictionary',run:function(){addToDict('central',w)}});
    }else{
      ['binder','central'].forEach(function(wh){if(inDict(wh,w))items.push({label:'Remove “'+w+'” from '+(wh==='binder'?'this Binder’s':'your')+' dictionary',run:function(){dropFromDict(wh,w)}})});
    }
    if(items.length)items.push({sep:1});
  }
  return items;
}
function editorMenu(pos,more,card){
  var st=view.state,sel=st.selection.main,line=st.doc.lineAt(pos),items=spellItems(view,pos,more);
  // Add comment comes first among the editing actions, on every screen size: on a short or narrow window the menu may have to
  // scroll, and this is the one way to make a comment there without typing the [[ ]] or <!-- --> yourself. It makes a Fountain
  // note ([[ ]]) or, in notes, an HTML comment: a card in the margin when there's room, otherwise a flag that opens it.
  items.push({label:'Add comment',run:function(){addComment(view,pos,mdMode)}},{sep:1});
  if(native&&binder){
    // One entry: the highlighted selection if there is one, otherwise the whole line. Fonts and sizes are for screenplays;
    // text color is for notes too.
    var tgt=!sel.empty?{from:sel.from,to:sel.to}:{from:line.from,to:line.to};
    if(!mdMode)items.push({label:'Change font…',sub:fontItems(tgt)},{label:'Text size',sub:sizeItems(tgt)});
    if(tgt.to>tgt.from)items.push({label:'Text color',sub:textColorItems(tgt)});
    items.push({sep:1});
  }
  if(!mdMode){
    // collapse or expand the scene this line belongs to (the ▾/▸ beside its heading does the same). Not on phones and tablets:
    // there's little to gain on a small screen, and the arrows need a mouse to show.
    if(!mobile)items.push({label:'Collapse or expand scene',run:function(){view.dispatch({selection:{anchor:pos}});toggleScene(view)}});
    items.push({label:'Force element',sub:forceItems(line)});
    var si=sceneOfLine(getItems(st),line.number-1);if(si>=0)items.push({label:'Scene color',sub:sceneColorMenu(si)});
  }
  // the card of the scene or character on this line, beside the screenplay (made first if there isn't one yet)
  if(card)items.push({label:(card.have?'Open ':'Create and open ')+card.kindLabel,run:function(){(card.have?openCardPanel(card.rel):createCard(card)).catch(failed)}});
  if(native&&binder&&!mdMode)items.push({label:'Insert picture here…',run:function(){insertImage(pos).catch(failed)}});
  items.push({sep:1},{label:'Undo',hint:keyText(getKey('undo')),run:function(){undo(view);view.focus()}},{label:'Redo',hint:keyText(getKey('redo')),run:function(){redo(view);view.focus()}});
  // Cut, Copy and Paste are on the phone's own text toolbar, which appears with a long press anyway
  if(mobile)return items;
  items.push({sep:1},{label:'Cut',run:function(){view.focus();document.execCommand('cut')}},{label:'Copy',run:function(){view.focus();document.execCommand('copy')}},
    {label:'Paste',run:function(){navigator.clipboard.readText().then(function(t){view.dispatch(view.state.replaceSelection(t))}).catch(function(){})}});
  return items;
}
/* --- Scene colors ---
   Right-click anywhere in a scene (or its row in the Scenes tab) › Scene color: a bar beside the scene on the page, a dot in the
   Scenes tab and its bar in the pacing strip. Kept in the screenplay as a note on the heading ([[color: blue]], colors.js), so
   it's one ordinary edit: saved like typing, and Undo takes it back. Just a color: it means whatever the writer wants (a
   storyline, a timeline, what still needs work), and nothing else in InText reads it. */
// The heading of the scene that line (0-based) belongs to, or -1 before the first scene
function sceneOfLine(its,ln){for(var k=Math.min(ln,its.length-1);k>=0;k--)if(its[k].type==='scene')return k;return -1}
function setSceneColor(i,color){
  var line=view.state.doc.line(i+1),n=withSceneColor(line.text,color);if(n===line.text)return;
  view.dispatch({changes:{from:line.from,to:line.to,insert:n}});
}
function sceneColorMenu(i){var it=getItems(view.state)[i];return colorItems(it&&it.color||null,function(c){setSceneColor(i,c)})}
// The right-click menu from the keyboard (the Menu key, or Shift+F10): it opens at the caret, for the line the caret is on
ed.addEventListener('keydown',function(e){
  if(!(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))||!view.hasFocus)return;
  e.preventDefault();e.stopPropagation();
  var head=view.state.selection.main.head,c=view.coordsAtPos(head);
  Promise.all([moreSuggestionsAt(head),cardAt(head).catch(function(){return null})]).then(function(r){showCtx(c?c.left:100,c?c.bottom+4:100,editorMenu(head,r[0],r[1]))});
},true);
ed.addEventListener('contextmenu',function(e){
  if(e.button!==2&&e.clientX===0&&e.clientY===0)return;      // a keyboard-made one with no position: handled just above
  var wrap=e.target.closest&&e.target.closest('.img-wrap');
  if(wrap){e.preventDefault();showCtx(e.clientX,e.clientY,imageMenu(wrap.dataset.name,view.posAtDOM(wrap)));return}
  var pos=view.posAtCoords({x:e.clientX,y:e.clientY});
  if(pos==null)return;
  // On a phone the long press also selects a word and shows Android's text toolbar just above it, so InText's menu opens a
  // little below the finger instead of on top of that toolbar
  e.preventDefault();var x=e.clientX,y=e.clientY+(mobile?28:0);
  Promise.all([moreSuggestionsAt(pos),cardAt(pos).catch(function(){return null})]).then(function(r){showCtx(x,y,editorMenu(pos,r[0],r[1]))});
});

/* --- A card beside the screenplay ---
   Right-click (or long-press) a scene heading or a character's cue: Open Scene Card / Open Character Card shows that card in a
   small panel floating over the page, so the writer can look something up or jot it down without leaving the screenplay,
   which stays editable underneath. Where there's no card yet, Create and open makes it first, just as Create Scene Cards or
   Create Character Cards would (same file, same text, and its place in the card list). The panel is a second editor (a note,
   editor.js createEditor) on the card's file: it saves on its own, a moment after typing stops and whenever the screenplay
   saves (flush), and asks before overwriting a card that changed outside InText. Open on Writing Desk hands the card to the main
   editor (with its board and questions); the panel closes then, so one file is never open twice. */
var cardp=null;      // the open card: {b, rel, path, view, disk (its text on disk as last read or written), eol, dirty, t}
// The card for the line at pos: a scene heading's Scene Card or a cue's Character Card, and whether it exists yet
async function cardAt(pos){
  if(!binder||loose||mdMode||!fileRel)return null;
  var its=getItems(view.state),ln=view.state.doc.lineAt(pos).number-1,it=its[ln];
  if(!it||(it.type!=='scene'&&it.type!=='char'))return null;
  var kind=it.type==='scene'?'scenes':'characters',title=screenplayTitle({title:mget('Title')},baseName(fileRel));
  var list=cardCandidates(kind,its,aliases,roles,title),c;
  if(kind==='scenes')c=list.find(function(x){return x.i===ln});
  else{var n=cueName(it.text),k=0;while(aliases[n]&&k++<20)n=aliases[n];c=list.find(function(x){return x.key===n})}
  if(!c)return null;
  return {kind:kind,kindLabel:kind==='scenes'?'Scene Card':'Character Card',rel:c.file,b:binder,title:title,its:its,have:await exists(absPath(c.file))};
}
// Create and open: the card file as Create Cards would make it (never over one that's there by now), its place in the card list
async function createCard(card){
  var b=card.b;if(b!==binder)return;
  var list=cardCandidates(card.kind,card.its,aliases,roles,card.title);
  await ensureDir(join(b,CARD_FOLDERS[card.kind]));
  var me=list.find(function(x){return x.file===card.rel});
  if(me&&!(await exists(absPath(me.file))))await writeText(absPath(me.file),me.text);
  await Promise.all(list.map(function(c){return exists(c.file.split('/').reduce(join,b)).then(function(x){c.have=x}).catch(function(){})}));
  await writeCardList(b,card.kind,card.title,list);
  if(b!==binder)return;
  cardKinds=await cardListsIn(b).catch(function(){return cardKinds});
  tree=await scanTree();renderDrawer();
  await openCardPanel(card.rel);
}
async function openCardPanel(rel){
  if(!binder||loose)return;
  if(cardp&&cardp.b===binder&&cardp.rel===rel){cardp.view.focus();return}
  await closeCardPanel();
  if(fileRel===rel){view.focus();return}                    // it's the file the editor is showing: nothing to float
  var path=absPath(rel),text=await readDoc(path);
  var c={b:binder,rel:rel,path:path,disk:text,eol:/\r\n/.test(text)?'\r\n':'\n',dirty:false,t:0};
  // the title bar says what kind of card it is; the card's own first heading already says whose (or which scene)
  var nm=baseName(rel).replace(/\.md$/i,''),kd=rel.indexOf(CARD_FOLDERS.characters+'/')===0?'Character Card':rel.indexOf(CARD_FOLDERS.scenes+'/')===0?'Scene Card':nm;
  $('cardpT').textContent=kd;$('cardpT').title=nm;$('cardp').setAttribute('aria-label',kd+': '+nm);$('cardp').hidden=false;placeCardPanel();
  c.view=createEditor($('cardpEd'),{mode:'md',doc:text.replace(/\r\n?/g,'\n'),
    onChange:function(){c.dirty=true;clearTimeout(c.t);c.t=setTimeout(function(){flushCard().catch(failed)},800)},
    onRenamed:function(){},onFocus:function(){},onBlur:function(){flushCard().catch(failed)}});
  cardp=c;
  if(!mobile)c.view.focus();                                // (on a phone, no keyboard until the writer taps into the card)
}
// Save the open card if it has changes. If its file changed outside InText meanwhile (a sync service, another device),
// nothing is overwritten without asking: the same three choices a screenplay offers.
async function flushCard(){
  var c=cardp;if(!c||!c.dirty||c.asking)return;              // (while its question is open, typing waits in the panel)
  clearTimeout(c.t);c.dirty=false;
  var text=c.view.state.doc.toString();if(c.eol!=='\n')text=text.replace(/\n/g,c.eol);
  try{
    var disk=await exists(c.path)?await readText(c.path):null;
    if(disk!==null&&disk!==c.disk&&disk!==text){
      // The question is asked once, and nothing waits for the answer: the screenplay goes on saving (flush calls this),
      // and what's typed in the card meanwhile is saved once it's answered, by the rule chosen.
      c.asking=true;c.dirty=true;
      ask({title:'This card changed outside InText',message:'Another app, person or sync service saved a different version of “'+baseName(c.rel)+'”. Which should win?',choices:[
        {label:'Keep my version (replace theirs)',value:'mine'},
        {label:'Use the version on disk (discard my unsaved changes)',value:'theirs'},
        {label:'Keep both (save mine as a separate copy)',value:'both'}]}).then(async function(ch){
        c.asking=false;
        var now=c.view&&cardp===c?c.view.state.doc.toString():text.replace(/\r\n/g,'\n');if(c.eol!=='\n')now=now.replace(/\n/g,c.eol);
        if(ch==='mine'){c.disk=await readText(c.path).catch(function(){return disk});c.dirty=true;return flushCard()}
        if(ch==='theirs'||ch==='both'){
          if(ch==='both'&&c.b===binder){var rel=await uniqueRel(dirOf(c.rel),baseName(c.rel).replace(/\.md$/i,'')+' (mine)','.md');await writeText(absPath(rel),now);tree=await scanTree();renderDrawer();toast('Your version is kept as “'+baseName(rel)+'”.',4000)}
          c.disk=disk;c.dirty=false;if(cardp===c)resetDoc(c.view,disk.replace(/\r\n?/g,'\n'),'md');
        }
        // (no answer: asked again at the next save)
      }).catch(function(e){c.asking=false;failed(e)});
      return;
    }
    await writeText(c.path,text);c.disk=text;
  }catch(e){c.dirty=true;throw e}
}
async function closeCardPanel(){
  var c=cardp;if(!c)return;
  await flushCard().catch(failed);
  if(cardp!==c)return;
  cardp=null;clearTimeout(c.t);c.view.destroy();$('cardpEd').textContent='';$('cardp').hidden=true;
}
// Where the panel was last put (and how big), kept on screen; the first time, at the right, clear of the header
function placeCardPanel(){
  var p=$('cardp'),r=null;try{r=JSON.parse(store('fountain:cardpanel')||'null')}catch(e){}
  if(!r)return;
  var w=Math.min(Math.max(260,r.w||380),innerWidth-16),h=Math.min(Math.max(180,r.h||480),innerHeight-16);
  p.style.width=w+'px';p.style.height=h+'px';
  p.style.left=Math.max(8,Math.min(r.x,innerWidth-w-8))+'px';p.style.top=Math.max(8,Math.min(r.y,innerHeight-h-8))+'px';p.style.right='auto';
}
function keepCardPlace(){
  var p=$('cardp');if(p.hidden||mobile||innerWidth<=600)return;
  var r=p.getBoundingClientRect();store('fountain:cardpanel',JSON.stringify({x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}));
}
// Dragged by its title bar (not its buttons); resized from its corner (CSS resize), remembered either way
$('cardpH').addEventListener('pointerdown',function(e){
  if(e.button!==0||e.target.closest('button')||mobile||innerWidth<=600)return;
  var p=$('cardp'),r=p.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
  e.preventDefault();$('cardpH').setPointerCapture(e.pointerId);
  function mv(ev){p.style.right='auto';p.style.left=Math.max(0,Math.min(ev.clientX-dx,innerWidth-r.width))+'px';p.style.top=Math.max(0,Math.min(ev.clientY-dy,innerHeight-40))+'px'}
  function up(){$('cardpH').removeEventListener('pointermove',mv);$('cardpH').removeEventListener('pointerup',up);$('cardpH').removeEventListener('pointercancel',up);keepCardPlace()}
  $('cardpH').addEventListener('pointermove',mv);$('cardpH').addEventListener('pointerup',up);$('cardpH').addEventListener('pointercancel',up);
});
$('cardp').addEventListener('pointerup',function(){keepCardPlace()});          // (after a resize from the corner)
$('cardpX').onclick=function(){closeCardPanel().then(function(){view.focus()}).catch(failed)};
$('cardpOpen').onclick=function(){var rel=cardp&&cardp.rel;if(!rel)return;closeCardPanel().then(function(){return openScript(rel)}).catch(failed)};
// Right-click (or long-press) in the card: its spelling, then the editing basics. Nothing that only makes sense in a screenplay
// (Force element, fonts, pictures, comments in the margin).
function cardMenu(v,pos,more){
  var items=spellItems(v,pos,more);
  items.push({label:'Undo',hint:keyText(getKey('undo')),run:function(){undo(v);v.focus()}},{label:'Redo',hint:keyText(getKey('redo')),run:function(){redo(v);v.focus()}});
  if(mobile)return items;                                   // (Cut, Copy and Paste are on the phone's own toolbar)
  items.push({sep:1},{label:'Cut',run:function(){v.focus();document.execCommand('cut')}},{label:'Copy',run:function(){v.focus();document.execCommand('copy')}},
    {label:'Paste',run:function(){navigator.clipboard.readText().then(function(t){v.dispatch(v.state.replaceSelection(t))}).catch(function(){})}});
  return items;
}
$('cardpEd').addEventListener('contextmenu',function(e){
  var v=cardp&&cardp.view;if(!v)return;
  var pos=v.posAtCoords({x:e.clientX,y:e.clientY});if(pos==null)return;
  e.preventDefault();var x=e.clientX,y=e.clientY+(mobile?28:0);
  moreSuggestionsAt(pos,v).then(function(more){if(cardp&&cardp.view===v)showCtx(x,y,cardMenu(v,pos,more))});
});
// The panel stays inside the window when the window gets smaller (and remembers where it ended up)
addEventListener('resize',function(){
  var p=$('cardp');if(p.hidden||mobile||innerWidth<=600||!p.style.left)return;
  var r=p.getBoundingClientRect(),x=Math.max(0,Math.min(r.left,innerWidth-r.width)),y=Math.max(0,Math.min(r.top,innerHeight-40));
  if(x!==r.left||y!==r.top){p.style.left=x+'px';p.style.top=y+'px';clearTimeout(p.keepT);p.keepT=setTimeout(keepCardPlace,400)}
});
// Escape in the card closes it (after whatever the card's own editor uses Escape for: its find bar, suggestions)
$('cardp').addEventListener('keydown',function(e){if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();$('cardpX').click()}});

/* --- fonts dialog --- */
var fqT;
function fontDir(){return bpath()}
function openFonts(){
  if(!native||!binder){toast('Fonts are kept in a Binder. Open one in the desktop app first.',4000);return}
  $('fontd').hidden=false;renderFontList();searchFonts();$('fq').focus();
}
// Fonts panel: the fonts installed in this Binder, each with Remove
function renderFontList(){
  $('finst').innerHTML=fonts.length?fonts.map(function(f){return '<div class="fi"><span style="font-family:\''+esc(f.family)+'\'">'+esc(f.family)+'</span><button data-rm="'+esc(f.family)+'">Remove</button></div>'}).join(''):'<p class="hint">No custom fonts yet.</p>';
}
// Fonts panel search: Fontsource's catalog (fonts.js), or a Google Fonts family typed exactly as it's named there
async function searchFonts(){
  var q=$('fq').value.trim(),box=$('fres');
  if($('fsrc').value==='google'){
    box.innerHTML=q?'<div class="fi"><span>'+esc(q)+'</span><button data-g="'+esc(q)+'">Install</button></div>':'<p class="hint">Type a family name exactly as on fonts.google.com, for example Special Elite.</p>';
    return;
  }
  box.innerHTML='<p class="hint">Searching…</p>';
  try{
    var r=await searchFontsource(q);
    box.innerHTML=r.length?r.map(function(f){return '<div class="fi"><span>'+esc(f.family)+'</span><button data-id="'+esc(f.id)+'">Install</button></div>'}).join(''):'<p class="hint">Nothing found.</p>';
  }catch(e){box.innerHTML='<p class="hint">Couldn’t reach Fontsource ('+esc((e&&e.message)||'offline')+'). You can still install from a file.</p>'}
}
// Installs a font into the Binder, with the button saying what's happening
async function doInstall(btn,fn,arg){
  btn.disabled=true;btn.textContent='Installing…';
  try{var fam=await fn(fontDir(),arg);toast('Installed '+fam);renderFontList()}catch(e){failed(e)}
  btn.disabled=false;btn.textContent='Install';
}
$('fq').addEventListener('input',function(){clearTimeout(fqT);fqT=setTimeout(searchFonts,300)});
$('fsrc').addEventListener('change',searchFonts);
$('fres').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.id)doInstall(b,installFontsource,b.dataset.id);
  else if(b.dataset.g)doInstall(b,installGoogle,b.dataset.g);
});
$('finst').addEventListener('click',function(e){
  var b=e.target.closest('button');
  if(b&&b.dataset.rm){
    var fam=b.dataset.rm;
    ask({title:'Remove the font “'+fam+'”?',message:'Its file goes to the '+trashName+'. Text styled with it falls back to the default font.',ok:'Move to '+trashName,danger:true})
      .then(function(ok){if(ok)return removeFont(fontDir(),fam).then(renderFontList)}).catch(failed);
  }
});
// Manual install: any .ttf / .otf / .woff / .woff2 file
$('ffile').onclick=async function(){
  try{
    // Only font files are offered. Upper-case extensions are listed too: on Linux the file dialog's filter is case-sensitive.
    var FONT_EXT=['ttf','otf','woff','woff2'];
    var r=await pickFile([{name:'Fonts (TTF, OTF, WOFF, WOFF2)',extensions:FONT_EXT.concat(FONT_EXT.map(function(x){return x.toUpperCase()}))}],{max:MAX_FONT,what:'font'});if(!r)return;
    var base=r.file.name.replace(/\.[^.]+$/,''),ext=(r.file.name.match(/\.([^.]+)$/)||[])[1]||'ttf';
    var fam=cleanName(await ask({title:'Name This Font',message:'This is the name shown in the font list.',input:true,value:base,ok:'Install'})||'');
    if(!fam)return;
    await installBytes(fontDir(),fam,new Uint8Array(await r.file.arrayBuffer()),ext.toLowerCase());
    toast('Installed '+fam);renderFontList();
  }catch(e){failed(e)}
};
$('fclose').onclick=function(){$('fontd').hidden=true;renderBinderSettings().catch(function(){})};   // Binder Settings' list follows
$('fontd').addEventListener('click',function(e){if(e.target===this)this.hidden=true});

/* --- pictures --- */
// A picture in a screenplay is one line, [[image: name.png]] (a Fountain note, so other apps ignore it). The file is in .binder/images
// and its width (in inches, centered on the page) is in .binder/images.json, so the .fountain file itself stays plain text.
var IMGW=[['Small',2],['Medium',3],['Large',4],['Full width',6]];     // 6 in is the full text width of the page
function imgDir(){return bpath('images')}
// File names come from the script text, which could come from anybody, so a picture name may never point outside the images folder.
function safeImg(n){return typeof n==='string'&&n.length>0&&!/[\/\\:*?"<>|\x00-\x1f]/.test(n)&&n[0]!=='.'}
function sameBytes(a,b){if(a.length!==b.length)return false;for(var i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}
function imageWidth(n){return (images[n]&&images[n].width)||4}
// The editor asks for a URL while drawing. The first ask starts reading the file and returns null; when it arrives the widgets are redrawn.
function imageUrl(n){
  if(!native||!binder||!safeImg(n))return null;
  if(imgUrls[n]!==undefined)return imgUrls[n]||null;
  // (each URL holds the picture's bytes in memory until it's let go: dropImgUrl when the picture changes, all of them when the
  // Binder's pictures are reloaded)
  imgUrls[n]='';
  readBytes(join(imgDir(),n)).then(function(b){if(imgUrls[n]!=='')return;imgUrls[n]=URL.createObjectURL(new Blob([b],{type:mimeOf(n)}));refreshImagesUi()}).catch(function(){});   // (only if nothing else made one meanwhile, or it would be lost)
  return null;
}
function refreshImagesUi(){if(view)view.dispatch({effects:refreshImages.of(null)})}
// The Binder's pictures list (.binder/images.json); old picture addresses are let go so they don't pile up in memory
// A picture changed or went away: let go of the in-memory copy behind its URL (just forgetting the URL kept the bytes)
function dropImgUrl(n){if(imgUrls[n])URL.revokeObjectURL(imgUrls[n]);delete imgUrls[n]}
async function loadImages(){
  Object.keys(imgUrls).forEach(function(k){if(imgUrls[k])URL.revokeObjectURL(imgUrls[k])});imgUrls={};
  images=native&&binder?await readJson(bpath('images.json'),{}):{};
}
async function saveImages(){await ensureDir(bpath());await writeJson(bpath('images.json'),images)}
// A picture's name in a Binder's images folder (dir): the name it came with, or "<name> 2", "<name> 3"... if that's taken by a
// different picture. The very same picture already there (byte for byte) is reused rather than stored twice. The one place
// this is decided: Insert and Replace picture, importing a pack, moving a screenplay to another Binder.
async function freeImageName(dir,name,bytes){
  var ext=extOf(name),stem=name.slice(0,name.length-ext.length),to=name,j=1;
  while(await exists(join(dir,to))){if(sameBytes(await readBytes(join(dir,to)),bytes))return {name:to,same:true};to=stem+' '+(++j)+ext}
  return {name:to,same:false};
}
// Optimize pictures as they're added (imgopt.js): on unless turned off; kept on this device, like the backup interval
var IMG_OPT='fountain:imgopt';
function imgOptOn(){return store(IMG_OPT)!=='off'}
function kb(n){return n<1e6?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB'}
// Pick a picture file and copy it into .binder/images under a name that is not taken. The original file is never touched.
async function storeImage(){
  if(!native||!binder)throw new Error('Pictures are kept in a Binder. Open one in the desktop app first.');
  var r=await pickFile(null,{max:MAX_PICTURE,what:'picture'});if(!r)return null;
  var ext=extOf(r.file.name).toLowerCase();
  if(!/^\.(png|jpe?g|gif|webp)$/.test(ext))throw new Error('Pictures can be PNG, JPEG, GIF or WebP files.');
  var bytes=new Uint8Array(await r.file.arrayBuffer()),stem=cleanName(r.file.name.slice(0,r.file.name.length-ext.length)).replace(/^\.+/,'')||'picture',name=stem+ext;
  // sized for print and made smaller (imgopt.js), unless Settings › Saving says not to; the original file is never changed
  if(imgOptOn()){var o=await optimizeImage(bytes,name);if(o.changed){bytes=o.bytes;ext=extOf(o.name);name=stem+ext;toast('Optimized '+r.file.name+' for print: '+kb(o.before)+' → '+kb(o.after)+'.',3000)}}
  await ensureDir(imgDir());
  var f=await freeImageName(imgDir(),name,bytes);name=f.name;
  if(!f.same)await writeBytes(join(imgDir(),name),bytes);
  var px=await pictureSize(bytes,name);
  // Default width: the picture's natural size at 96 dpi, kept between 1 and 4 inches so a big photo doesn't swallow the page.
  if(f.same&&images[name]){await saveImages();return name}     // the same picture again: it keeps the width it was given
  images[name]={width:Math.min(4,Math.max(1,Math.round(px[0]/96*10)/10)),px:px};
  await saveImages();return name;
}
// Put a picture on its own line at the caret, with a blank line after it, and move the caret below it so it shows straight away.
async function insertImage(pos){
  var name=await storeImage();if(!name)return;
  var l=view.state.doc.lineAt(pos),txt='[[image: '+name+']]',empty=l.text.trim()==='';
  var ins=empty?txt+'\n':'\n\n'+txt+'\n',at=empty?l.from:l.to;
  view.dispatch({changes:{from:at,insert:ins},selection:{anchor:at+ins.length},scrollIntoView:true});
  view.focus();
}
// Right-click › Replace picture: a new file, kept at the old one's width
async function replaceImage(name,pos){
  var nn=await storeImage();if(!nn)return;
  images[nn].width=imageWidth(name);await saveImages();
  var l=view.state.doc.lineAt(pos);
  view.dispatch({changes:{from:l.from,to:l.to,insert:'[[image: '+nn+']]'}});
}
// Right-click on a picture: its print width
function imageMenu(name,pos){
  var cur=imageWidth(name);
  return IMGW.map(function(w){return {label:(Math.abs(cur-w[1])<.05?'✓ ':'')+w[0]+' ('+w[1]+' in)',run:function(){
    images[name]=Object.assign({},images[name],{width:w[1]});saveImages().then(refreshImagesUi).catch(failed);queueSave();
  }}}).concat([{sep:1},{label:'Replace picture…',run:function(){replaceImage(name,pos).catch(failed)}},
    {label:mdMode?'Remove from note':'Remove from screenplay',run:function(){var l=view.state.doc.lineAt(pos);view.dispatch({changes:{from:l.from,to:Math.min(view.state.doc.length,l.to+1)}})}}]);
}
// Rewrite [[image: old]] lines after an import renamed a picture to avoid a clash.
function renameImageLines(text,map){
  return text.split('\n').map(function(ln){
    var m=ln.trim().match(/^\[\[image:\s*(.+?)\s*\]\]$/i);
    return m&&map[m[1]]?'[[image: '+map[m[1]]+']]':ln;
  }).join('\n');
}
// Names of the pictures the open script uses that exist and are safe to read
function usedImages(){var o=[];items.forEach(function(it){if(it.type==='image'&&safeImg(it.text)&&o.indexOf(it.text)<0)o.push(it.text)});return o}
// Pictures for a pack: the bytes plus the stored width.
async function packImages(){
  var out=[];
  if(!native||!binder)return out;
  for(var n of usedImages()){
    try{out.push({name:n,bytes:await readBytes(join(imgDir(),n)),width:imageWidth(n),px:(images[n]&&images[n].px)||[0,0]})}catch(e){}
  }
  return out;
}
// PDFs embed JPEG data directly. A JPEG file is used as it is; anything else (PNG, GIF, WebP, CMYK JPEGs) is redrawn on a white
// canvas and re-encoded, because PDF has no simple way to embed those and white is what shows through transparency on paper.
// (toJpeg is in imgopt.js, with the other picture decoding)
// Custom fonts for the PDF. Like text sizes, a font counts for a line when it covers at least half of the line's text (the PDF
// lays out whole lines). Each font used is read once (fonts.js pdfFont); one that can't be embedded prints in Courier, and the
// writer is told which and why.
function lineMarks(ms,key){
  var out={},doc=view.state.doc;
  ms.forEach(function(m){
    var a=doc.lineAt(m.from).number,b=doc.lineAt(Math.max(m.from,m.to-1)).number;
    for(var n=a;n<=b;n++){var L=doc.line(n),len=L.text.trim().length;if(!len)continue;if((Math.min(m.to,L.to)-Math.max(m.from,L.from))*2>=len)out[n-1]=m[key]}
  });
  return out;
}
// The fonts the PDF needs, read from the Binder (the PDF embeds them, so it looks the same everywhere). Fonts missing from
// the Binder are listed, and fall back to the page's font.
// Courier Prime for the PDF's page font, read once: {F1 regular, F2 italic, F3 bold, F4 bold italic} as pdffont.js reads them.
// If any face can't be read, false: the PDF falls back to the standard Courier every PDF reader has.
// The four faces are built into the app as files (vite.config.js pdfFontsPlugin): WOFF 1, which pdffont.js reads, Latin, which
// covers every character the PDF can print. Courier Prime is under the SIL Open Font License, which allows embedding it in documents.
var CP_FILES=['latin-400-normal','latin-400-italic','latin-700-normal','latin-700-italic'].map(function(f){return 'fonts/courier-prime-'+f+'.woff'});
var pdfBase=null;
async function pdfBaseFont(){
  if(pdfBase!==null)return pdfBase;
  try{
    var f=await Promise.all(CP_FILES.map(function(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(function(a){return readFont(new Uint8Array(a))})}));
    pdfBase=f.every(Boolean)?{F1:f[0],F2:f[1],F3:f[2],F4:f[3]}:false;
  }catch(e){console.warn('Courier Prime for the PDF',e);pdfBase=false}
  return pdfBase;
}
async function pdfFonts(){
  var out={fonts:{},data:{},missing:[]};
  if(!native||!binder||mdMode)return out;
  out.fonts=lineMarks(getFontMarks(view),'font');
  var fams=[];Object.keys(out.fonts).forEach(function(k){if(fams.indexOf(out.fonts[k])<0)fams.push(out.fonts[k])});
  for(var f of fams){
    try{var r=await pdfFont(fontDir(),f);if(r.font)out.data[f]=r.font;else out.missing.push(f+': '+r.why)}
    catch(e){out.missing.push(f+': '+((e&&e.message)||e))}
  }
  return out;
}
// The pictures the PDF needs, read from the Binder, with their sizes
async function pdfImages(){
  var out={};
  if(!native||!binder)return out;
  for(var n of usedImages()){
    try{
      var jpegInfo=(await loadPdf()).jpegInfo,b=await readBytes(join(imgDir(),n)),inf=jpegInfo(b);
      if(!inf||inf.comp===4){b=await toJpeg(b,n);inf=jpegInfo(b)}
      if(inf)out[n]={bytes:b,w:inf.w,h:inf.h,comp:inf.comp,widthIn:imageWidth(n),url:imageUrl(n)||(imgUrls[n]=URL.createObjectURL(new Blob([b],{type:'image/jpeg'})))}   // (kept with the others, so it's let go with them: dropImgUrl);
    }catch(e){}                                                    // a missing picture prints as "[image ... not found]"
  }
  return out;
}

/* --- collapsed scenes, remembered --- */
// Which scenes are collapsed is kept per screenplay on this device (by heading, see folding.js), so a screenplay opens the way it
// was left. It's a view setting, like the window size, so it isn't written into the Binder.
function foldKey(){return 'fountain:folds:'+(filePath||'browser')}
function foldKeyOf(p){return 'fountain:folds:'+p}
var foldSaveT;
function saveFolds(){clearTimeout(foldSaveT);foldSaveT=setTimeout(function(){try{var l=getCollapsed(view);if(l.length)store(foldKey(),JSON.stringify(l));else localStorage.removeItem(foldKey())}catch(e){}},400)}
function restoreFolds(){
  if(mobile)return;                                         // no collapsing on phones and tablets (see editorMenu)
  var l=null;try{l=JSON.parse(store(foldKey())||'null')}catch(e){}
  if(Array.isArray(l)&&l.length)setTimeout(function(){setCollapsed(view,l)},0);   // after the new text is in the editor
}

/* --- Compare With a Backup --- */
// The open screenplay or note against one of its backups (the timecoded copies in .binder/backups): removed lines in red, added
// lines in green, with the words that changed inside a line marked, and long unchanged stretches folded away. "Restore this backup"
// puts the backup's text back, after first saving a backup of what's there now, so nothing can be lost by restoring.
var cmpList=[];
function backupBase(){return backupBaseOf(fileRel)}
async function listBackups(){
  var dir=bpath('backups'),base=backupBase(),ext=extOf(fileRel),out=[];
  for(var e of await listDir(dir)){if(e.dir)continue;var t=backupTime(e.name,base,ext);if(t)out.push({name:e.name,time:t})}
  return out.sort(function(a,b){return b.time-a.time});
}
// A backup's time the way people say it: Today, 2:15 PM; Yesterday...; or the date
function whenText(d){
  var now=new Date(),same=d.toDateString()===now.toDateString(),y=new Date(now-864e5).toDateString()===d.toDateString();
  var hm=d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  return same?'Today, '+hm:y?'Yesterday, '+hm:d.toLocaleDateString([], {month:'short',day:'numeric',year:d.getFullYear()===now.getFullYear()?undefined:'numeric'})+', '+hm;
}
// ⋯ › Compare With a Backup: saves first, so the comparison is with what's on screen. pick: a backup to start on (its file name;
// from the Backups list, which also shows "‹ All backups" to go back to it)
async function openCompare(pick){
  if(!native||!binder||!filePath){toast('Backups are kept for screenplays and notes saved on this computer.',4000);return}
  await flush();cmpList=await listBackups();
  if(!cmpList.length){toast('No backups of this '+(mdMode?'note':'screenplay')+' yet. InText makes one every '+backupMinutes()+' minutes while you write.',5000);return}
  $('cmpSel').innerHTML=cmpList.map(function(b,i){return '<option value="'+i+'">'+esc(whenText(b.time))+'</option>'}).join('');
  var at=Math.max(0,cmpList.findIndex(function(b){return b.name===pick}));$('cmpSel').value=String(at);
  $('cmpAll').hidden=!pick;
  $('cmpd').hidden=false;await showCompare(at);
}
/* --- Backups (the bottom left of the Binder tab) ---
   Every backup of the Binder's screenplays and notes, one group per file (the open one first, then by name), newest first.
   A file's ten newest show; "Show all" lists the rest. Choosing one opens that file (if it isn't open) and Compare With a Backup
   on that backup: what changed since, and Restore this backup…, which keeps what's there now as a backup first. */
var bklOpen={};                                             // files whose whole list is showing
async function openBackupList(){
  if(!binder||loose)return;
  await flush();
  $('bklHint').textContent='Open one to see what changed since, and go back to it if you like. InText makes a backup when a file opens, and every '+(backupMinutes()===60?'hour':backupMinutes()+' minutes')+' while it changes (Settings › Saving).';
  $('bkld').hidden=false;$('bklH').textContent='Backups of '+baseName(binder);
  await renderBackupList();
}
async function renderBackupList(){
  var b=binder,names=[];try{names=(await listDir(bpath('backups'))).filter(function(e){return !e.dir}).map(function(e){return e.name})}catch(e){}
  var byKey={};flatRels(tree).forEach(function(r){byKey[backupBaseOf(r)+'|'+extOf(r).toLowerCase()]=r});
  var groups={};
  names.forEach(function(n){
    var o=backupOwner(n),rel=o&&byKey[o.base+'|'+o.ext.toLowerCase()];if(!rel)return;
    var t=backupTime(n,backupBaseOf(rel),extOf(rel));if(t)(groups[rel]=groups[rel]||[]).push({name:n,time:t});
  });
  if(b!==binder)return;
  var rels=Object.keys(groups).sort(function(x,y){return (y===fileRel)-(x===fileRel)||x.localeCompare(y)});
  $('bklList').innerHTML=rels.length?rels.map(function(rel){
    var g=groups[rel].sort(function(x,y){return y.time-x.time}),all=bklOpen[rel]||g.length<=10,shown=all?g:g.slice(0,10);
    return '<h4>'+fileIcon(baseName(rel))+esc(isNoteName(rel)?rel:rel.replace(/\.fountain$/i,''))+'<small>'+g.length+' backup'+(g.length===1?'':'s')+'</small>'+(rel===fileRel?'<em>open</em>':'')+'</h4>'
      +shown.map(function(x){return '<button class="bkr" data-rel="'+esc(rel)+'" data-name="'+esc(x.name)+'"><span>'+esc(whenText(x.time))+'</span><small>Open</small></button>'}).join('')
      +(all?'':'<button class="bkmore" data-more="'+esc(rel)+'">Show all '+g.length+'</button>');
  }).join(''):'<p class="hint">No backups yet. InText makes one when a file opens and every '+backupMinutes()+' minutes while it changes.</p>';
}
$('bklList').addEventListener('click',function(e){
  var m=e.target.closest('[data-more]');if(m){bklOpen[m.dataset.more]=true;renderBackupList().catch(failed);return}
  var r=e.target.closest('.bkr');if(!r)return;
  var rel=r.dataset.rel,name=r.dataset.name;
  $('bkld').hidden=true;
  (rel===fileRel?Promise.resolve():openScript(rel)).then(function(){return openCompare(name)}).catch(failed);
});
function closeBackupList(){$('bkld').hidden=true}
$('bklX').onclick=closeBackupList;
$('bkld').addEventListener('click',function(e){if(e.target===this)closeBackupList()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('bkld').hidden)closeBackupList()});
$('cmpAll').onclick=function(){closeCompare();openBackupList().catch(failed)};
// Compare: what changed between a backup and now, line by line, with the changed words marked inside edited lines and long
// unchanged stretches folded away
async function showCompare(i){
  var b=cmpList[i];if(!b)return;
  var old=(await readText(join(bpath('backups'),b.name))).replace(/\r\n/g,'\n'),now=composeText().replace(/\r\n/g,'\n');
  var ops=diffLines(old.split('\n'),now.split('\n')),st=diffStats(ops);
  $('cmpStat').textContent=!st.add&&!st.del?'No changes since then':(st.del?'−'+st.del+' ':'')+(st.add?'+'+st.add:'')+' lines';
  if(!st.add&&!st.del){$('cmpOut').innerHTML='<div class="cmpsame">This '+(mdMode?'note':'screenplay')+' is the same as that backup.</div>';return}
  var h=hunks(ops,3),html=[];
  // a removed line right before an added one is shown as one edited line: the changed words are marked in each
  for(var k=0;k<h.length;k++){
    var o=h[k];
    if(o.t==='skip'){html.push('<div class="cmpskip">⋯ '+o.n+' unchanged line'+(o.n===1?'':'s')+'</div>');continue}
    if(o.t==='-'&&h[k+1]&&h[k+1].t==='+'){
      var w=wordDiff(o.text,h[k+1].text);
      html.push('<div class="cmpl del"><i>−</i><span>'+w.filter(function(x){return x.t!=='+'}).map(function(x){return x.t==='-'?'<mark>'+esc(x.text)+'</mark>':esc(x.text)}).join('')+'</span></div>');
      html.push('<div class="cmpl add"><i>+</i><span>'+w.filter(function(x){return x.t!=='-'}).map(function(x){return x.t==='+'?'<mark>'+esc(x.text)+'</mark>':esc(x.text)}).join('')+'</span></div>');
      k++;continue;
    }
    html.push('<div class="cmpl'+(o.t==='-'?' del':o.t==='+'?' add':'')+'"><i>'+(o.t==='-'?'−':o.t==='+'?'+':'')+'</i><span>'+(esc(o.text)||'&nbsp;')+'</span></div>');
  }
  $('cmpOut').innerHTML=html.join('');$('cmpOut').scrollTop=0;
}
$('cmpSel').onchange=function(){showCompare(+this.value).catch(failed)};
function closeCompare(){$('cmpd').hidden=true;$('cmpOut').innerHTML='';view.focus()}
$('cmpX').onclick=closeCompare;
$('cmpd').addEventListener('click',function(e){if(e.target===this)closeCompare()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('cmpd').hidden)closeCompare()});
$('cmpRestore').onclick=async function(){
  var b=cmpList[+$('cmpSel').value];if(!b)return;
  if(!await ask({title:'Restore the backup from '+whenText(b.time)+'?',message:'The '+(mdMode?'note':'screenplay')+' goes back to that version. What’s there now is saved as a backup first, so you can come back to it here.',ok:'Restore'}))return;
  try{
    lastBackup=null;await backup();                              // what's there now, kept
    var text=await readText(join(bpath('backups'),b.name)),side=await readJson(sidePath(bpath('backups'),b.name),null);   // (a note's has only its text colors)
    // fonts and text sizes: replacing the whole text would drop them all (and the next save would write that), so they're put
    // back afterwards wherever their words are found again, as after a sync (editor.js markSet put)
    var keepF=getFontMarks(view),keepS=getSizeMarks(view),keepC=getColorMarks(view);
    if(mdMode)view.dispatch({changes:{from:0,to:view.state.doc.length,insert:text.replace(/\r\n/g,'\n')}});
    else{var s=splitMeta(text.replace(/\r\n/g,'\n'));takeMeta(s);setMetaInputs();view.dispatch({changes:{from:0,to:view.state.doc.length,insert:s.body}})}
    // a backup with its styling (0.40 on) brings back its fonts, text sizes and pictures; an older one keeps today's
    var back=[];
    if(side&&typeof side==='object'){back=await restoreSide(bpath('backups'),side);setFontMarks(view,side.fonts||[]);setSizeMarks(view,side.sizes||[]);setColorMarks(view,side.colors||[])}
    else{setFontMarks(view,keepF);setSizeMarks(view,keepS);setColorMarks(view,keepC)}
    queueSave();closeCompare();
    toast('Restored the backup from '+whenText(b.time)+(side?(mdMode?', with its text colors':', with its fonts, text sizes, colors and pictures'):'')+(back.length?' ('+back.join(', ')+' put back in the Binder)':'')+'. Undo, or Compare With a Backup, brings the newer text back.',6000);
  }catch(err){failed(err)}
};

/* --- Getting around: Back, Forward (Alt+←, Alt+→ by default), Reload, On Your Shelf (no keys unless given some) ---
   Desktop and web. Every screen you open goes into a history, like a browser's: a screenplay or note (in its Binder, or loose),
   a card grid (a list of cards is a file too), and the start page. Back and Forward walk it; opening something new after going
   back drops what was ahead, as a browser does. A file that's gone since is skipped. Reload saves what's typed, then reads the
   document (and the Binder's tree) from disk again, for changes made outside InText. On Your Shelf opens the Infodrawer there. */
var navHist=[],navAt=-1,navBusy=false;
function navKey(h){return (h.splash?'splash':h.path?'p:'+h.path:'b:'+h.b+'|'+h.rel)+(h.at!=null?'@'+h.at:'')}
// A jump within the open file (a scene from the Infodrawer): the step you're on is given the spot you're leaving, and the spot
// you're going to is the next step. Moving back to a step with a spot puts the caret and the screen back there (navShow).
function navJump(to){
  if(navBusy||!filePath)return;
  var here=loose?{path:filePath}:{b:binder,rel:fileRel},cur=navHist[navAt];
  if(cur&&navKey(Object.assign({},cur,{at:null,top:null}))===navKey(here)){cur.at=view.state.selection.main.head;cur.top=topPos()}
  else navPush(Object.assign(here,{at:view.state.selection.main.head,top:topPos()}));
  navPush(Object.assign(loose?{path:filePath}:{b:binder,rel:fileRel},{at:to,top:to}));
}
function navPush(h){
  if(navBusy)return;                                        // moving through the history doesn't add to it
  if(navHist[navAt]&&navKey(navHist[navAt])===navKey(h))return;
  navHist=navHist.slice(0,navAt+1);navHist.push(h);
  if(navHist.length>100)navHist.shift();
  navAt=navHist.length-1;
}
async function navShow(h){
  if(h.splash){await flush();showSplash();return}
  var same=h.path?filePath===h.path:(!loose&&binder===h.b&&fileRel===h.rel);
  if(h.at!=null&&same&&$('splash').classList.contains('closed')){navSpot(h);return}   // a spot in the file that's open: no reopening
  if(h.path)await openPath(h.path);
  else{
    if(!(await exists(h.rel.split('/').reduce(join,h.b))))throw new Error('gone');
    if(h.b!==binder||loose){store(LAST+h.b,h.rel);quietOpen=true;try{await openBinder(h.b)}finally{quietOpen=false}if(binder!==h.b)throw new Error('gone');if(fileRel!==h.rel)await openScript(h.rel)}
    else if(fileRel!==h.rel||!$('splash').classList.contains('closed'))await openScript(h.rel);
  }
  $('splash').classList.add('closed');
  if(h.at!=null)navSpot(h);
}
function navSpot(h){var n=view.state.doc.length;view.dispatch({selection:{anchor:Math.min(h.at,n)},effects:EditorView.scrollIntoView(Math.min(h.top!=null?h.top:h.at,n),{y:'start',yMargin:16})});view.focus()}
async function navGo(d){
  for(var i=navAt+d;i>=0&&i<navHist.length;i+=d){
    navBusy=true;
    try{await navShow(navHist[i]);navAt=i;return}
    catch(e){navHist.splice(i,1);if(i<navAt)navAt--;i-=d}    // gone since: forget it and try the next one
    finally{navBusy=false}
  }
  toast(d<0?'Nothing further back.':'Nothing further forward.',2000);
}
/* --- Android's Back button ---
   scripts/android-patch.mjs hands each press to window.intextBack and asks whether InText used it. One thing per press, the top
   one first: a menu, a question, a panel (the folder browser goes up a folder first, as Android's own file pickers do), the title
   page, the name suggestions or the find bar, the Infodrawer. Then the history, as Back (Alt+←) does: the screenplay, card grid or
   start page you were on before. Then the start page. Only on the start page with nothing behind it does Android get the press,
   and it moves InText to the background (still open, as Home would), never closes it. */
function androidBack(){
  if(!$('ctx').hidden){hideCtx();return true}
  if(!$('menu').hidden){$('bMenu').click();return true}
  if(!$('ask').hidden){$('askX').click();return true}
  var m=[].slice.call(document.querySelectorAll('.modal')).filter(function(x){return !x.hidden}).pop();
  if(m){
    if(m.id==='fbd'){if(!$('fbUp').disabled)$('fbUp').click();else fbClose(null);return true}
    // every other panel closes on Escape (a11y.js and each panel's own keys), so Back does what Escape does; if one ever didn't,
    // its close button (…X) does it, so Back can never get stuck on a panel
    (document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    if(!m.hidden){var x=m.querySelector('button[id$="X"]');if(x)x.click()}
    return true;
  }
  if(!$('tp').hidden){closeTitlePanel();return true}
  if(cardp){if(!closeOverlays(cardp.view))$('cardpX').click();return true}
  if(view&&closeOverlays(view))return true;
  if(body.classList.contains('open')){body.classList.remove('open');return true}
  if(navAt>0){navGo(-1).catch(failed);return true}
  if($('splash').classList.contains('closed')){$('bHome').click();return true}
  return false;
}
window.intextBack=androidBack;

/* --- The closed Infodrawer is out of reach of the keyboard ---
   It's off-screen when closed, but its tabs and every scene in its list stayed in the Tab order, so focus vanished there for as
   many presses as the screenplay has scenes. inert takes it out (and away from screen readers) until it opens; kept in step with
   the body's "open" class, whichever way that changes. */
(function(){var pn=$('panel'),sync=function(){var open=body.classList.contains('open');if(pn.inert===open)pn.inert=!open};
  if(typeof MutationObserver==='function')new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:['class']});sync()})();

/* --- The browser's Back button (the web app) ---
   The desktop and Android apps have their own Back; in a browser, Back (the button, a mouse's back button, Android's back gesture
   for the installed web app) left InText for whatever page came before it. Now it does what Android's Back does (androidBack):
   the top menu or panel closes, or the previous screen or spot comes back. Only with nothing left to go back to does the
   browser go back for real. One extra history entry stands in front of the page for this; Chrome skips entries a page adds
   without a click or key, so it's put back at the next click or key press after each Back. */
if(!tauri&&window.history&&history.pushState){
  var backArmed=false,backLeaving=false;
  try{history.replaceState({intext:'page'},'')}catch(e){}
  var armBack=function(){if(backArmed||backLeaving)return;try{history.pushState({intext:'back'},'');backArmed=true}catch(e){}};
  document.addEventListener('pointerdown',armBack,true);document.addEventListener('keydown',armBack,true);
  window.addEventListener('popstate',function(e){
    if(backLeaving)return;
    if(e.state&&e.state.intext==='back'){backArmed=true;return}       // Forward onto it again: nothing to do
    if(!(e.state&&e.state.intext==='page'))return;
    backArmed=false;
    if(!androidBack()){backLeaving=true;history.back()}              // nothing left to close or go back to: leave
  });
}

async function reloadDoc(){
  if(!$('splash').classList.contains('closed')){showSplash();return}
  if(!filePath)return;
  await flush();
  if(!loose)tree=await scanTree();
  var text=await readText(filePath);
  // the same as what's on screen (the usual case): nothing to reload, so undo and the cursor stay as they are
  if(text===composeText()||text.replace(/\r\n/g,'\n')===composeText().replace(/\r\n/g,'\n')){diskText=text;renderDrawer();toast(baseName(fileRel)+' is up to date.',2000);return}
  navBusy=true;try{reloadFrom(text)}finally{navBusy=false}   // changed elsewhere: read again, the cursor where it was
  renderDrawer();toast('Reloaded '+baseName(fileRel)+' (it was changed outside InText).',3000);
}
function showShelfTab(){
  if(!$('splash').classList.contains('closed')||!native)return;   // the start page is the Shelf already
  tab='f';treeView='all';merging=false;sel=[];body.classList.add('open');renderDrawer();
}
/* --- PDF export dialog --- */
// watermark: off until ticked; its text and opacity (10-15%) are remembered for the next export
// What every PDF starts with (Settings › Export), and the options of the PDF being made (the PDF panel starts from the defaults;
// its changes are for that PDF only)
function pdfDefaults(){var d={contd:false,sceneNums:false,split:true,textColors:false,wm:false,wmText:'',wmOp:12};try{Object.assign(d,JSON.parse(store('fountain:pdf')||'{}'))}catch(e){}return d}
var pdfOpts=pdfDefaults();
// The preview is built from the same drawing instructions the PDF uses, drawn at real page size (612x792) and scaled to fit.
function renderPrev(){
  var box=$('pdfPrev');
  if(!pdfMod)return;                                        // the dialog loads the PDF writer before the first preview
  // Fit the page to the preview, less its own padding (it sits beside the options, or under them on a narrow screen), and no
  // bigger than 90% of real size.
  // When there's room, a whole page fits in view top to bottom too; on a short or stacked layout, width alone decides.
  var cs=getComputedStyle(box),padW=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight)+4,padH=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+4;
  var byW=(box.clientWidth-padW)/pdfMod.PAGE.W,byH=(box.clientHeight-padH)/pdfMod.PAGE.H;
  box.style.setProperty('--s',Math.max(.2,Math.min(.9,byW,byH>=.45?byH:byW)));
  box.innerHTML=pdfMod.renderPages(pdfItems(),runOpts()).map(function(ops){
    return '<div class="pgw"><div class="pg">'+ops.map(function(o){
      var q=pdfMod.opPos(o);
      if(o.img){var inf=pdfImgInfo[o.img.name];return '<img src="'+esc(inf&&inf.url||'')+'" style="left:'+o.x.toFixed(1)+'px;top:'+q.top+'px;width:'+o.w.toFixed(1)+'px;height:'+o.h.toFixed(1)+'px">'}
      // Bold, italic and underline exactly as the PDF prints them
      return '<span style="left:'+q.x.toFixed(1)+'px;top:'+q.top+'px'+(q.z!==1?';font-size:'+(12*q.z).toFixed(1)+'px':'')+(q.ff?";font-family:'"+q.ff.replace(/['\"\\\\]/g,'')+"',var(--mono)":'')+(q.it?';font-style:italic':'')+(q.b?';font-weight:700':'')+(q.u?';text-decoration:underline':'')+(q.rgb?';color:rgb('+q.rgb.map(function(v){return Math.round(v*255)}).join(',')+')':'')+'">'+esc(q.t)+'</span>';
    }).join('')+wmPreview()+'</div></div>';
  }).join('');
}
// The page options plus the picture data prepared for this export
function runOpts(){return Object.assign({},pdfOpts,{images:pdfImgInfo,sizes:lineSizes(),fonts:pdfFontInfo.fonts,fontData:pdfFontInfo.data,watermark:wmChosen(),baseFont:pdfBase||null},
  pdfOpts.textColors?{colors:lineColors(),colorRGB:printColors()}:{})}
// Print Text Colors: each text color as ranges of its line's own text, as the parser gives it (the PDF prints that text: leading
// spaces and a force flag are not part of it), {item index: [{a, b, c}]}, c being the color's number (1-8, colors.js order).
function lineColors(){
  var out={},doc=view.state.doc,its=getItems(view.state);
  getColorMarks(view).forEach(function(m){
    var c=COLORS.indexOf(m.color)+1;if(!c)return;
    var a=doc.lineAt(m.from).number,b=doc.lineAt(Math.max(m.from,m.to-1)).number;
    for(var n=a;n<=b;n++){
      var L=doc.line(n),it=its[n-1];if(!it||!it.text)continue;
      var lead=L.text.length-L.text.replace(/^\s+/,'').length,off=lead+marks(it,L.text.trim())[0];   // where the item's text starts in the line
      var s=Math.max(m.from,L.from)-L.from-off,e=Math.min(m.to,L.to)-L.from-off;
      if(e>0&&s<it.text.length)(out[n-1]=out[n-1]||[]).push({a:Math.max(0,s),b:Math.min(it.text.length,e),c:c});
    }
  });
  return out;
}
// The color each text color prints in: its ink as the light theme draws it on the white page (color-blind mode's when that's on),
// read from the stylesheet so the PDF and the page always agree. [[r,g,b] 0-1], by color number.
function printColors(){
  var probe=document.createElement('span'),out={};probe.style.display='none';
  // the light theme's values, whatever theme is on screen: paper is white
  probe.setAttribute('data-print','');document.body.appendChild(probe);
  COLORS.forEach(function(c,i){
    probe.style.color='var(--pd-'+c+')';var m=getComputedStyle(probe).color.match(/[\d.]+/g)||[0,0,0];
    out[i+1]=[+m[0]/255,+m[1]/255,+m[2]/255];
  });
  probe.remove();return out;
}
// The watermark to print, or null (not ticked, or no text yet)
function wmChosen(){return pdfOpts.wm&&String(pdfOpts.wmText||'').trim()?{text:pdfOpts.wmText,opacity:pdfOpts.wmOp/100}:null}
// The preview's watermark: the same tiles as the PDF (pdf.js watermarkTiles). A span's top-left sits on the text's baseline,
// then it's turned about that point; translateY lifts the letters onto the line first (Courier's capitals are ~0.8 em tall).
function wmPreview(){
  var w=wmChosen(),t=w&&pdfMod.watermarkTiles(w.text);if(!t)return '';
  return '<div class="wm" style="opacity:'+pdfMod.wmOpacity(w.opacity)+';font-size:'+t.size.toFixed(1)+'px">'+t.tiles.map(function(p){
    return '<span style="left:'+p.x.toFixed(1)+'px;top:'+(pdfMod.PAGE.H-p.y).toFixed(1)+'px;transform:rotate(-'+pdfMod.WM_ANGLE+'deg) translateY(-.8em)">'+esc(t.text)+'</span>';
  }).join('')+'</div>';
}
// ---- where a PDF is saved ----
// By default next to the script, inside its binder ("Act 1/Sunset Nights.pdf"). "Change…" picks any other place; that choice is
// remembered for this script (the exact file the system's save dialog gave permission to write).
function pdfKey(){return 'fountain:pdfpath:'+(binder||'')+':'+(fileRel||'')}
function pdfDefault(){return absPath((dirOf(fileRel||'')?dirOf(fileRel)+'/':'')+(cleanName(scriptBase())||'Screenplay')+'.pdf')}
function pdfTarget(){return store(pdfKey())||pdfDefault()}
function showPdfTarget(){
  if(!tauri||!binder||!fileRel){$('pdfTo').hidden=true;return}      // a browser downloads the PDF instead
  var p=pdfTarget(),inside=binder&&p.indexOf(binder)===0;
  $('pdfTo').hidden=false;
  $('pdfWhere').textContent=inside?(loose?baseName(p):p.slice(binder.length+1)):p;   // inside the binder: shown relative to it
  $('pdfWhere').title=p;
}
$('pdfWhereBtn').onclick=function(){
  pickSavePath({name:baseName(pdfTarget()),label:'PDF',ext:'pdf'}).then(function(p){
    if(!p)return;
    if(p===pdfDefault())store(pdfKey(),'');else store(pdfKey(),p);
    showPdfTarget();
  }).catch(failed);
};
// Write the PDF where it belongs. If that place can't be written (moved, or access was lost), ask where instead.
// forEmail: the email app can only be handed a file inside the Binder (lib.rs email_file attaches nothing else on the computer),
// so a PDF for an email goes next to the screenplay when the chosen export folder is somewhere else
async function writePdf(bytes,forEmail){
  var p=pdfTarget();
  if(forEmail&&!loose&&binder&&p.indexOf(binder+'/')!==0&&p.indexOf(binder+'\\')!==0)p=pdfDefault();
  try{await writeBytes(p,bytes);return p}
  catch(e){
    var alt=await saveAs({name:baseName(p),label:'PDF',ext:'pdf'},bytes);
    if(alt){store(pdfKey(),alt);showPdfTarget()}
    return alt;
  }
}

// mode: 'save' (Export to PDF) or 'email' (Email PDF: the same dialog and options, then a new email with the PDF attached)
var pdfMode='save';
async function openPdfDialog(mode){
  if(mdMode){toast('PDF export is for screenplays. Use Carbon Copy to save a note.',3500);return}
  pdfMode=mode==='email'?'email':'save';
  $('pdfH').textContent=pdfMode==='email'?'Email PDF':'Export to PDF';$('pdfGo').textContent=pdfMode==='email'?'Email':'Export';
  showPdfTarget();
  await loadPdf();await pdfBaseFont();pdfImgInfo=await pdfImages();pdfFontInfo=await pdfFonts();fontNote();
  pdfOpts=pdfDefaults();                                    // each PDF starts from Settings › Export
  $('oContd').checked=pdfOpts.contd;$('oNums').checked=pdfOpts.sceneNums;$('oSplit').checked=pdfOpts.split;$('oColors').checked=!!pdfOpts.textColors;
  $('oWm').checked=!!pdfOpts.wm;$('oWmText').value=pdfOpts.wmText||'';$('oWmOp').value=pdfOpts.wmOp;$('oWmOpV').textContent=pdfOpts.wmOp+'%';$('wmOpts').hidden=!pdfOpts.wm;
  $('pdfd').hidden=false;renderPrev();
}
// Under the preview: which custom fonts will print in Courier instead, and why
function fontNote(){
  var n=$('pdfFontNote');if(!n)return;
  n.textContent=pdfFontInfo.missing.length?'Printed in Courier: '+pdfFontInfo.missing.join('; ')+'.':'';n.hidden=!pdfFontInfo.missing.length;
}
function closePdfDialog(){$('pdfd').hidden=true;$('pdfPrev').innerHTML=''}
[['oContd','contd'],['oNums','sceneNums'],['oSplit','split'],['oColors','textColors']].forEach(function(p){
  $(p[0]).addEventListener('change',function(){pdfOpts[p[1]]=this.checked;renderPrev()});   // this PDF only
});
// The watermark: ticking it shows its text and opacity (and puts the caret in the text); the preview follows as they change
function saveWm(){renderPrev()}                              // (the watermark's text and opacity are for this PDF only)
// (on a phone the options scroll in a short box: bring the text and the slider into view together)
$('oWm').addEventListener('change',function(){
  pdfOpts.wm=this.checked;$('wmOpts').hidden=!this.checked;
  if(this.checked){$('oWmText').focus({preventScroll:true});$('wmOpts').scrollIntoView({block:'nearest'})}
  saveWm();
});
$('oWmText').addEventListener('input',function(){pdfOpts.wmText=this.value;saveWm()});
$('oWmOp').addEventListener('input',function(){pdfOpts.wmOp=Math.min(15,Math.max(10,+this.value||12));$('oWmOpV').textContent=pdfOpts.wmOp+'%';saveWm()});
$('pdfX').onclick=closePdfDialog;
$('pdfd').addEventListener('click',function(e){if(e.target===this)closePdfDialog()});
window.addEventListener('resize',function(){if(!$('pdfd').hidden)renderPrev()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('pdfd').hidden)closePdfDialog()});
// PDFs are exports: they never become the open script. Resolves false if the save dialog was cancelled (the dialog stays open).
async function exportPdf(){
  await pdfBaseFont();pdfImgInfo=await pdfImages();pdfFontInfo=await pdfFonts();
  var bytes=(await loadPdf()).buildPdf(pdfItems(),runOpts()),name=scriptBase()+'.pdf';
  if(!tauri){save(name,bytes,'application/pdf');return true}
  // no binder open (shouldn't happen in the desktop app): ask where
  var p=binder&&fileRel?await writePdf(bytes):await saveAs({name:name,label:'PDF',ext:'pdf'},bytes);
  if(p)toast('Saved '+(binder&&p.indexOf(binder)===0&&!loose?p.slice(binder.length+1):p),4000);
  return !!p;
}
$('pdfGo').onclick=function(){(pdfMode==='email'?emailPdf():exportPdf()).then(function(ok){if(ok)closePdfDialog()}).catch(failed)};

// Email PDF: build the PDF exactly as Export would, then open a new message in the default email app with it attached.
// Email links (mailto:) can't carry attachments, so the desktop app asks the system to do it (email_file in src-tauri/src/lib.rs);
// a browser uses the system share sheet where it can. If neither works, the PDF can be saved to attach by hand.
function emailText(){
  var t=oneLine(mget('Title'))||scriptBase(),by=[oneLine(mget('Credit')),oneLine(mget(tpKey('Author')))].filter(Boolean).join(' ');
  return {subject:t,body:t+(by?', '+by.charAt(0).toLowerCase()+by.slice(1):'')+'. The screenplay is attached as a PDF.'};
}
// Email PDF: the PDF attached to a new email. A browser uses the share sheet, or downloads it and opens an email to attach it
// to; the desktop app saves it and hands it to the email app (lib.rs email_file).
async function emailPdf(){
  pdfImgInfo=await pdfImages();
  var bytes=(await loadPdf()).buildPdf(pdfItems(),runOpts()),name=(cleanName(scriptBase())||'Screenplay')+'.pdf',m=emailText();
  if(!tauri){
    var file=new File([bytes],name,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:m.subject,text:m.body});return true}catch(e){if(e&&e.name==='AbortError')return false}
    }
    // no share sheet: download the PDF and start the email; the writer attaches the download
    save(name,bytes,'application/pdf');
    location.href='mailto:?subject='+encodeURIComponent(m.subject)+'&body='+encodeURIComponent(m.body+'\n\n(Attach '+name+', just downloaded.)');
    toast('The PDF was downloaded. Attach it to the new email.',6000);return true;
  }
  // the PDF is saved like an export (next to the script, or where the writer chose), and attached from there
  var p=await writePdf(bytes,true);if(!p)return false;name=baseName(p);
  try{
    var how=await (await import('@tauri-apps/api/core')).invoke('email_file',{path:p,subject:m.subject,body:m.body});
    // "manual": the email app can't take attachments from other apps (Windows Mail, the new Outlook), so a new email opened and
    // the PDF is shown selected in a folder window, to drag in
    toast(how==='shared'?'Pick your email app in the Share panel: it opens a new email with '+name+' attached.':how==='manual'?'A new email opened. Drag '+name+' from the folder window into it to attach it.':'Opening a new email with '+name+' attached…',how==='attached'?3500:9000);
    return true;
  }catch(e){
    var go=await ask({title:'Couldn’t start an email with the PDF',message:String((e&&e.message)||e)+'\n\nSave the PDF instead, so you can attach it yourself?',ok:'Save PDF…'});
    if(!go)return false;
    var sp=await saveAs({name:name,label:'PDF',ext:'pdf'},bytes);
    if(sp)toast('Saved '+baseName(sp));
    return !!sp;
  }
}

/* --- themes --- */
// System follows the OS and is the default. Light and Dark are fixed. Daylight is light until sunset and dark until sunrise, using the
// sun times for where the time zone says you are (see sun.js).
var THEMES=['system','light','dark','daylight'];
function themeMode(){var t=store(TKEY);if(t==='sun')t='daylight';return THEMES.indexOf(t)>-1?t:'system'}   // an earlier version stored Daylight as 'sun'
function applyTheme(){
  var mode=themeMode();
  if(mode==='system')delete root.dataset.theme;                            // no attribute: the stylesheet follows prefers-color-scheme
  else if(mode==='daylight'){var loc=currentLocation();root.dataset.theme=isNight(new Date(),loc.lat,loc.lon)?'dark':'light'}
  else root.dataset.theme=mode;
  $('themes').style.setProperty('--i',THEMES.indexOf(mode));
  updateIcon();                                             // light or dark icon to match                // slides the highlight (see .themes::before in the CSS)
  Array.prototype.forEach.call(document.querySelectorAll('#themes button'),function(b){var on=b.dataset.th===mode;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on))});
}
function setTheme(mode){store(TKEY,mode);applyTheme()}
/* --- One clock for everything that runs once a minute ---
   Daylight's switch at sunset, the Draft date box, the daily update check and an automatic update waiting for you to be away
   all share it. It also notices when the computer slept (or a phone put InText in the background): timers stop then, so a tick
   that comes much later than a minute means the device just woke, which counts as you coming back (an update mustn't install
   the moment you open the lid because no key was pressed while it slept). */
var minuteJobs=[],lastTick=Date.now(),lastInput=Date.now();   // lastInput: the last key, click, scroll or touch (autoInstall)
function everyMinute(fn){minuteJobs.push(fn)}
setInterval(function(){
  var now=Date.now();if(now-lastTick>3*60*1000)lastInput=now;lastTick=now;
  minuteJobs.forEach(function(fn){try{fn()}catch(e){console.warn(e)}});
},60*1000);
everyMinute(function(){if(themeMode()==='daylight')applyTheme()});         // so the switch happens on time

/* --- Location (src/location.js): ⋯ → Location… --- */
function showLocState(){$('locS').textContent=LOC_MODES[locSetting().mode]}
// The choice is a row like every other choice in Settings (pickSeg); what each does is said under it
var LOC_TEXT={tz:'A typical spot in your time zone. Nothing is asked or sent. Sunset can be off by up to an hour or so.',
  auto:'Your system says where you are. It asks your permission the first time.',
  manual:'Type where you are. InText looks the city up once, with the free Open-Meteo place search; only the city’s name is sent.'};
var locPicked='tz';
function locChoice(){return locPicked}
function locFields(){$('locF').hidden=locChoice()!=='manual';pickSeg($('locMode'),'loc',locPicked);$('locModeT').textContent=LOC_TEXT[locPicked]||''}
function fillLocation(){
  var s=locSetting();
  locPicked=LOC_TEXT[s.mode]?s.mode:'tz';
  $('locCity').value=s.city||'';$('locRegion').value=s.region||'';$('locCountry').value=s.country||'';
  locFields();$('locNow').textContent=describeLoc(s);$('locGo').disabled=false;
}
$('locMode').addEventListener('click',function(e){var x=e.target.closest('[data-loc]');if(!x)return;locPicked=x.dataset.loc;locFields();$('locNow').textContent='';if(locPicked==='manual')$('locCity').focus()});
$('pt-theme').addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type!=='radio'){e.preventDefault();$('locGo').click()}});
// Use this location: Automatic and Manual find the place first, and say what went wrong if they can't
$('locGo').onclick=async function(){
  var m=locChoice(),go=$('locGo'),now=$('locNow'),s;
  go.disabled=true;now.textContent=m==='auto'?'Asking your system where you are…':m==='manual'?'Looking the place up…':'';
  try{
    if(m==='auto')s=Object.assign({mode:'auto',label:'your location'},await fromSystem());
    else if(m==='manual'){var c=$('locCity').value,r=$('locRegion').value,k=$('locCountry').value;s=Object.assign({mode:'manual',city:c.trim(),region:r.trim(),country:k.trim()},await lookUp(c,r,k))}
    else s={mode:'tz'};
  }catch(e){now.textContent='Couldn’t: '+((e&&e.message)||e)+'.';go.disabled=false;return}
  saveLocSetting(s);showLocState();applyTheme();
  go.disabled=false;now.textContent=describeLoc(s);
};
// Automatic: refresh the position quietly at start-up, in case you've moved (the last one is kept if the system doesn't answer)
showLocState();
if(locSetting().mode==='auto')fromSystem().then(function(p){var s=locSetting();if(s.mode==='auto'){saveLocSetting(Object.assign(s,p));applyTheme()}}).catch(function(){});

/* --- Focus mode: typewriter scrolling (desktop) --- */
// With a mouse or trackpad, Focus mode keeps the line you are writing just below the middle of the window, like a typewriter:
// the page moves, your eyes don't. (On touch screens the on-screen keyboard owns the bottom half, so it stays off there.)
var caretMoved=false;                                        // has the caret been placed (or anything typed) since this file opened?
var FOCUS_AT=.54;                                            // 54% down the writing area: "just below the center"
function typewriter(){return body.classList.contains('focus')&&window.matchMedia&&matchMedia('(pointer: fine)').matches}
// "Reduce motion" in the system's accessibility settings: scroll in one step instead of gliding
function calm(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}
function centerCaret(smooth){
  if(!view||!typewriter())return;
  // requestMeasure reads the caret's position after CodeMirror has laid the change out, then scrolls, without forcing extra layouts
  view.requestMeasure({key:'typewriter',read:function(v){return v.coordsAtPos(v.state.selection.main.head)},write:function(c){
    if(!c)return;
    var sc=$('sc'),r=sc.getBoundingClientRect(),d=(c.top+c.bottom)/2-(r.top+sc.clientHeight*FOCUS_AT);
    if(Math.abs(d)<2)return;
    // a line or two (typing, arrow keys) moves at once; a jump (a click far away, turning Focus mode on) glides
    sc.scrollTo({top:sc.scrollTop+d,behavior:!calm()&&(smooth||Math.abs(d)>sc.clientHeight/3)?'smooth':'auto'});
  }});
}

/* --- Full screen --- */
// The desktop app asks the operating system for real full screen (no title bar, no dock or taskbar); a browser uses the
// Fullscreen API. The html.full class lets the page drop its own window buttons and the space kept for the macOS traffic lights.
function setFullUi(on){root.classList.toggle('full',!!on);$('fullS').textContent=on?'On':'Off'}
async function toggleFull(force){
  if(tauri){var w=await appWindow(),on=force!==undefined?force:!(await w.isFullscreen());await w.setFullscreen(on);setFullUi(on);return}
  if(!document.fullscreenElement&&force!==false)await root.requestFullscreen();
  else if(document.fullscreenElement&&force!==true)await document.exitFullscreen();
}
document.addEventListener('fullscreenchange',function(){setFullUi(!!document.fullscreenElement)});

/* --- Choosing a folder: the Android app, and the web app --- */
// Android's own folder picker hands back content:// addresses, not folder paths, and every Binder feature works on paths. So on
// Android "Open Binder" and "Create Binder" use this small folder browser instead: the phone's shared storage, folder by folder,
// with Binders marked, a New folder button, and "Use this folder". It needs All files access (asked for on the first launch);
// without it the browser says how to turn it on.
// The web app uses the same browser for its own storage ("In this browser", webfs.js). In Chrome and Edge on a computer it also
// offers "Folder on this computer…", the browser's own folder picker.
var fbState=null,FB_HIDE=['Android','DCIM','Pictures','Movies','Music','Ringtones','Alarms','Notifications','Podcasts','Audiobooks','Recordings'];
var fbRoot=tauri?ANDROID_STORAGE:WEB_ROOT,fbName=tauri?'Internal storage':server?'On the server':'In this browser';
function browseFolder(){
  $('fbDisk').hidden=!(webApp&&hasDiskFolders());
  return new Promise(function(done){fbState={done:done,path:tauri?ANDROID_STORAGE+'/Documents':WEB_ROOT};$('fbd').hidden=false;fbShow().catch(failed)});
}
function fbShown(p){return fbName+p.slice(fbRoot.length)}
// Android's folder browser (choosing where a Binder lives): the folders here, Binders marked, with a way up
async function fbShow(){
  var p=fbState.path,list=$('fbList');
  $('fbPerm').hidden=allFilesOk();
  $('fbPath').textContent=fbShown(p);
  $('fbUp').disabled=p===fbRoot;
  var entries;
  try{entries=await listDir(p)}
  catch(e){
    list.innerHTML=tauri?'<div class="fbmsg">InText can’t see the folders here yet. Turn on <b>All files access</b> for InText (Settings > Apps > InText > Permissions, or Settings > Security & privacy > All files access), then come back.</div>'
      :server?'<div class="fbmsg">'+esc((e&&e.message)||e)+'.</div>'
      :'<div class="fbmsg">This browser won’t let InText use its storage ('+esc((e&&e.message)||e)+'). A private window often can’t: try a normal one.</div>';
    $('fbUse').disabled=true;return;
  }
  $('fbUse').disabled=false;
  // the system's app data and the media folders are off limits (src-tauri/capabilities/mobile.json), so they aren't offered
  var dirs=entries.filter(function(e){return e.dir&&e.name[0]!=='.'&&!(tauri&&p===ANDROID_STORAGE&&FB_HIDE.indexOf(e.name)>-1)}).sort(function(a,b){return a.name.localeCompare(b.name)});
  var marks=await Promise.all(dirs.map(function(d){return exists(join(join(p,d.name),'.binder')).catch(function(){return false})}));
  var here=await exists(join(p,'.binder')).catch(function(){return false});
  $('fbUse').textContent=here?'Open this Binder':'Use this folder';
  // the web app's storage itself can't be a Binder (its own .config and Trash live there): make a folder in it first
  $('fbUse').disabled=!tauri&&p===fbRoot;
  list.innerHTML=dirs.length?dirs.map(function(d,i){return '<button class="fbrow" data-n="'+esc(d.name)+'">'+(marks[i]?'<span class="fbb">Binder</span>':'')+esc(d.name)+'</button>'}).join(''):'<div class="fbmsg">'+(!tauri&&p===fbRoot?'No Binders here yet. Choose New folder to start one.':'No folders here.')+'</div>';
}
function fbClose(v){$('fbd').hidden=true;var d=fbState&&fbState.done;fbState=null;if(d)d(v)}
$('fbList').addEventListener('click',function(e){var b=e.target.closest('.fbrow');if(!b||!fbState)return;fbState.path=join(fbState.path,b.dataset.n);fbShow().catch(failed)});
$('fbUp').onclick=function(){if(!fbState)return;fbState.path=fbState.path.replace(/\/[^\/]+$/,'')||fbRoot;if(fbState.path.length<fbRoot.length)fbState.path=fbRoot;fbShow().catch(failed)};
$('fbNew').onclick=async function(){
  if(!fbState)return;
  var n=await ask({title:'New Folder',message:'In '+fbShown(fbState.path),input:true,ok:'Create'});
  n=cleanName(n||'');if(!n)return;
  try{await ensureDir(join(fbState.path,n));fbState.path=join(fbState.path,n);await fbShow()}catch(err){failed(err)}
};
$('fbUse').onclick=function(){if(fbState)fbClose(fbState.path)};
// opens Android's screen for All files access; coming back to InText, the folder browser looks again (and the Binder tab)
$('fbPermGo').onclick=function(){try{window.InTextStorage.ask()}catch(e){}};
document.addEventListener('visibilitychange',function(){
  if(document.hidden||!window.InTextStorage)return;
  if(fbState)fbShow().catch(failed);
  if(binder&&!loose&&allFilesOk()&&!storageOkBefore){storageOkBefore=true;delete otherTrees[binder];refreshScripts().catch(function(){})}
});
$('fbX').onclick=function(){fbClose(null)};
$('fbDisk').onclick=function(){pickDiskFolder().then(function(p){if(p)fbClose(p)}).catch(failed)};
if(isAndroid()||webApp)setFolderBrowser(browseFolder);

/* --- The web app: working offline, and new versions --- */
// sw.js (built from src/sw-template.js) stores the whole app on the device. When a newer version has been fetched it waits; this
// says so, and offers to start it now (after saving). Otherwise it starts the next time InText is opened.
function registerWorker(){
  if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
  navigator.serviceWorker.register('./sw.js').then(function(reg){
    function waiting(w){
      if(!navigator.serviceWorker.controller)return;                     // the very first install: nothing to replace
      ask({title:'A new version of InText is ready',message:'It starts the next time you open InText. Start it now? Your work is saved first.',ok:'Start it now'}).then(function(go){
        if(!go)return;
        flush().catch(function(){}).then(function(){
          navigator.serviceWorker.addEventListener('controllerchange',function(){location.reload()},{once:true});
          w.postMessage('skipWaiting');
        });
      });
    }
    if(reg.waiting)waiting(reg.waiting);
    reg.addEventListener('updatefound',function(){
      var w=reg.installing;if(!w)return;
      w.addEventListener('statechange',function(){if(w.state==='installed')waiting(w)});
    });
    setInterval(function(){reg.update().catch(function(){})},6*60*60*1000);   // long sessions look for a new version now and then
  }).catch(function(){});
}

/* --- The server version (docs/SERVER.md) --- */
// Writing goes on when the server can't be reached: a save that fails keeps the text in the browser and tries again (saveFailedNow),
// and as soon as the browser is back online it tries at once. If the sign-in has ended, InText offers to sign in again; the
// unsaved text is kept in the browser meanwhile and offered back when the screenplay opens again.
function serverStart(){
  window.addEventListener('online',function(){if(saveFailed)flush().catch(saveFailedNow)});
  var asked=false;
  window.addEventListener('intext:signedout',function(){
    if(asked)return;asked=true;journal();
    ask({title:'Signed out of InText',message:'Your sign-in on this server has ended. Your unsaved changes are kept in this browser and are offered back when you open the screenplay again.',ok:'Sign in'}).then(function(go){
      asked=false;if(go)location.href='/login';
    });
  });
  // Sign out (⋯ menu), when InText itself signs people in; with sign-in by a proxy, signing out happens there
  fetch('api/info',{headers:{'X-InText':'1'},credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(i){
    if(i&&i.auth==='password')$('mOut').hidden=false;
  }).catch(function(){});
}
// Server version: signs out (after saving) and goes back to the sign-in page
async function signOut(){
  await flush().catch(function(){});
  // (a request, not a form: the page's security policy allows no form submissions, form-action 'none')
  await fetch('api/logout',{method:'POST',headers:{'X-InText':'1'},credentials:'same-origin'}).catch(function(){});
  location.href='/login';
}

/* --- Updates for the Android app --- */
// The phone app can't replace itself. Each release carries InText_<version>_droid_aarch64.apk, signed with the release key;
// this finds the newest one and, when it's newer, offers to download it in the phone's browser. Opening the download
// installs it over this copy (same key), and Binders stay where they are. A version you said "Not now" to isn't offered again
// by the automatic check; Check for updates… always looks.
var APK=/_droid_[\w.-]*\.apk$/;
// The published releases on GitHub that carry a given file (has: a test on an asset's name), newest first. The one place the
// list is fetched and filtered (drafts, pre-releases and odd tags left out), for the Android check and Check for updates….
// Throws a sentence fit to show the writer.
async function releasesWith(has,n){
  var r;try{r=await fetch('https://api.github.com/repos/TheMoorePaul/intext-screentyper/releases?per_page='+n,{headers:{Accept:'application/vnd.github+json'}})}
  catch(e){throw new Error('Couldn’t reach GitHub to look for versions (are you online?).')}
  if(!r.ok)throw new Error('GitHub didn’t answer ('+r.status+'). Try again in a little while.');
  return (await r.json()).filter(function(x){return !x.draft&&!x.prerelease&&/^v\d+\.\d+\.\d+$/.test(x.tag_name)&&(x.assets||[]).some(function(a){return has(a.name)})})
    .sort(function(a,b){return semverCmp(b.tag_name.slice(1),a.tag_name.slice(1))});
}
// "Not now" or "Later" on an update's offer skips that version: the quiet check doesn't offer it again (the next one, it does).
// Settings › Updates can offer it again; Check for updates… always shows it. The same on desktop and Android. (The key's name
// is from when only Android did this.)
var SKIP_V='fountain:apkskip';
var APK_GOT='fountain:apkgot';                           // the version whose APK was last downloaded (getApk)
async function checkAndroid(manual){
  if(updBusy)return;updBusy=true;
  try{
    // Obtainium has the updates (see "Obtainium"): the quiet check leaves it to Obtainium, and checking by hand asks Obtainium
    // to look now. Only if Obtainium can't be opened does InText look itself.
    if(obtainiumOn()){
      if(!manual)return;
      var asked=false;try{asked=!!window.InTextObtainium.check()}catch(e){}
      // (Obtainium says nothing back: if the import was cancelled, or Obtainium is too old to look on request, nothing would
      // happen, so the message says where to add InText again)
      if(asked){toast('Obtainium is looking for a new version of InText. Nothing there? Settings › Updates › Add It Again puts InText in Obtainium’s list.',7000);return}
    }
    var rel;try{rel=(await releasesWith(function(n){return APK.test(n)},30))[0]}catch(e){if(manual)toast(e.message,4000);return}
    var v=rel&&rel.tag_name.slice(1);
    if(!rel||semverCmp(v,__APP_VERSION__)<=0){if(manual)toast('You have the newest version of InText ('+__APP_VERSION__+').',3500);return}
    if(!manual&&store(SKIP_V)===v)return;
    var apk=rel.assets.filter(function(a){return APK.test(a.name)})[0];
    // Already downloaded (APK_GOT): the quiet check doesn't offer it again (it did, when the start-up check came seconds after
    // a Download from the start page). Checking by hand says where it is, and can fetch it again.
    if(store(APK_GOT)===v){
      if(!manual)return;
      var again=await ask({title:'InText '+v+' is downloaded',message:'It’s in your phone’s Downloads ('+apk.name+'). Tap Android’s “download complete” notification, or open the file from Downloads (the Files app), to install it over this one. Your Binders stay as they are.',
        choices:[{label:'Download it again',value:'again'}],cancel:'OK'});   // (no OK button beside choices: Cancel says OK)
      if(again==='again')await getApk(v,apk,rel.html_url);
      return;
    }
    if(!manual&&updMode()==='auto'){apkPending={v:v,apk:apk,page:rel.html_url};return}   // downloaded once the phone's been idle 30 minutes (apkAutoGet)
    var obt=obtainiumHere();                                 // (not handed over, or we'd have stopped above)
    var go=await ask({title:'InText '+v+' is out',message:'You have '+__APP_VERSION__+'. The new version downloads to your phone’s Downloads; Android says when it’s done, and tapping that installs it over this one. Your Binders stay as they are.'+
      (obt?' Or let Obtainium install it, and keep InText updated from now on.':'')+'\n\n'+notesText(rel.body||'').slice(0,600),
      // (with choices the dialog shows no OK button, so Download is one of them)
      choices:obt?[{label:'Download',value:'dl'},{label:'Update with Obtainium',value:'obt'}]:null,ok:'Download'});
    if(go==='obt'){await useObtainium(true);return}
    if(!go){if(!manual)store(SKIP_V,v);return}
    await getApk(v,apk,rel.html_url);
  }catch(e){if(manual)failed(e)}                             // an answer GitHub garbled, say: the quiet check stays quiet
  finally{updBusy=false}
}
// Getting the new APK, in the most reliable way the app has:
//   1. Android's own download manager (InTextLinks.download): into Downloads, with a notification that installs it when tapped.
//      No browser is involved, so a browser's download prompts, settings or missing storage permission can't stop it.
//   2. An app from before that bridge: the download link in the browser, as before.
//   3. Neither works: say why, and offer the link to copy (and the release page), rather than a message that leads nowhere.
async function getApk(v,apk,page){
  var how='';try{how=window.InTextLinks&&window.InTextLinks.download?String(window.InTextLinks.download(apk.browser_download_url,apk.name)):''}catch(e){how='error: '+((e&&e.message)||e)}
  if(how==='ok'){store(APK_GOT,v);toast('Downloading InText '+v+'. When Android says it’s done, tap the notification to install it.',8000);return}
  if(!how&&openLink(apk.browser_download_url)){store(APK_GOT,v);toast('The download opened in your browser. When it’s done, open it to install.',6000);return}
  var why=how&&how!=='refused'?how.replace(/^error:\s*/,''):'the download couldn’t start';
  toast('Couldn’t download InText '+v+': '+why+'.',6000);         // (kept for Report a problem too)
  var c=await ask({title:'Download InText '+v+' yourself',message:'The download couldn’t start here ('+why+'). The file is '+apk.name+', at:\n\n'+apk.browser_download_url,
    choices:[{label:'Copy the link',value:'copy'},{label:'Open the release page',value:'page'}],ok:'OK'});
  if(c==='copy'){try{await navigator.clipboard.writeText(apk.browser_download_url);toast('Link copied. Paste it into your browser.',4000)}catch(e){toast('Couldn’t copy it. The release page is github.com/TheMoorePaul/intext-screentyper/releases',6000)}}
  else if(c==='page'&&!openLink(page||'https://github.com/TheMoorePaul/intext-screentyper/releases'))toast('Couldn’t open the browser. The release page is github.com/TheMoorePaul/intext-screentyper/releases',6000);
}
// Opens one of InText's own GitHub pages in the phone's browser (the InTextLinks bridge, scripts/android-patch.mjs, which
// refuses any other address). Returns false where there's no bridge (an older test build).
function openLink(url){try{return !!(window.InTextLinks&&window.InTextLinks.open(url))}catch(e){return false}}

/* --- The web app's Trash --- */
// A browser can't reach the system Trash, so what InText removes there goes to its own (webfs.js toTrash). This lists it, newest
// first, and puts the chosen item back where it was. Nothing in it is ever deleted by InText.
async function restoreTrash(){
  var items=await trashList();
  if(!items.length){toast('The InText Trash is empty.',3000);return}
  var pick=await ask({title:'Restore from Trash',message:'Choose what to put back. It returns to where it was.',
    choices:items.slice(0,60).map(function(t,i){
      // where it was, without the storage's own prefix ("Pilot/Act 1", or "In this browser" for the top level)
      var d=new Date(t.at),from=t.from.replace(/^\/(web|srv)\//,'').replace(/^\/disk\/[^\/]+\//,'').replace(/\/?[^\/]*$/,'')||fbName;
      return {label:t.name+' — from '+from+', removed '+d.toLocaleDateString(undefined,{month:'short',day:'numeric'})+' '+d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),value:String(i)};
    }),ok:'Restore'});
  if(pick===null||pick===undefined)return;
  var to=await restoreFromTrash(items[+pick]);
  delete otherTrees[binder];if(binder){tree=await scanTree();renderDrawer()}
  showSplashIfOpen();
  toast('Restored '+baseName(to),3500);
}
function showSplashIfOpen(){if(!$('splash').classList.contains('closed'))showSplash()}


/* --- The window frame (desktop app) --- */
// Windows and Linux: the window has no system frame; the header is the title bar and these are its buttons.
// macOS keeps its own traffic lights, drawn over the header (see tauri.macos.conf.json).
var mobile=root.classList.contains('mobile');      // the Android (later iOS) app: no window frame, no in-app updates
if(tauri&&!mobile){
  appWindow().then(function(w){
    var sync=function(){Promise.all([w.isMaximized(),w.isFullscreen()]).then(function(r){root.classList.toggle('maxed',r[0]);setFullUi(r[1])}).catch(function(){})};
    w.onResized(sync);sync();                                  // also catches full screen left with the system's own controls
    // Whichever way the window is closed, the last keystrokes are written first. If that fails (a full disk, say), InText says so
    // and lets you choose: stay open, or close anyway (the journal keeps the text and offers it back next time).
    w.onCloseRequested(async function(e){
      journal();
      try{await flush()}catch(err){
        var go=await ask({title:'Your latest changes couldn’t be saved',message:((err&&err.message)||err)+'\n\nIf you close anyway, InText keeps a copy and offers it back the next time you open this '+(mdMode?'note':'screenplay')+'.',ok:'Close anyway'});
        if(!go)e.preventDefault();
      }
    });
    $('winCtl').addEventListener('click',function(e){
      var b=e.target.closest('button');if(!b)return;
      if(b.dataset.w==='min')w.minimize();else if(b.dataset.w==='max')w.toggleMaximize();else w.close();
    });
  }).catch(function(){});
}

/* --- updates (desktop app) --- */
// Installed copies look for a newer release (the feed set in tauri.conf.json > plugins.updater, published by
// .github/workflows/release.yml). An update is only installed after you say so, and only if its signature matches the public key
// built into the app. Your work is saved first; the app restarts into the new version.
var updBusy=false;
// Release notes come from CHANGELOG.md: drop the Markdown headings, keep the bullet points, and keep it short for the dialog.
function notesText(s){s=(s||'').replace(/^#+\s*/gm,'').replace(/`/g,'').trim();return s.length>700?s.slice(0,700).replace(/\s+\S*$/,'')+' …':s}
async function checkForUpdate(manual){
  // the quiet check (at start-up and once a day) only on the Scan or Automatic schedule; Check for updates… works on any
  if(!manual){if(updMode()==='manual')return;store(UPD_LAST,String(Date.now()))}
  if(mobile){if(tauri&&isAndroid())return checkAndroid(manual);return}   // phone apps are updated by installing the new version
  if(!tauri||updBusy)return;                                // the web app updates itself (sw.js)
  if(manual){openUpdates().catch(failed);return}            // Check for updates…: the list of versions to choose from
  // From here on it's the quiet check: it only speaks up when there is something to install
  if(pinnedHere())return;                                   // you went back to this version on purpose: it stays (Settings › Updates)
  if(updMode()==='auto'){if(!autoPending)autoUpdate().catch(function(){});return}
  updBusy=true;
  var agreed=false,failedAt=null;
  try{
    var up=await (await import('@tauri-apps/plugin-updater')).check();
    if(!up||store(SKIP_V)===up.version)return;              // (a version you said Later to: see SKIP_V)
    var go=await ask({title:'InText '+up.version+' is available',message:'You have '+up.currentVersion+'.'+(up.body?'\n\n'+notesText(up.body):''),ok:'Install and restart'});
    if(!go){store(SKIP_V,up.version);return}
    agreed=true;
    await flush();                                           // nothing typed is lost to the restart
    // Where the writer is, so the new version opens straight back into it (see "back from an update" at start-up)
    store('fountain:resume',JSON.stringify({b:loose?null:binder,p:loose?filePath:null,v:up.version}));
    // The window's place is normally saved when InText closes; an update ends the app abruptly on Windows, so save it now
    try{var ws=await import('@tauri-apps/plugin-window-state');await ws.saveWindowState(ws.StateFlags.ALL)}catch(e){}
    var total=0,got=0;
    await up.downloadAndInstall(function(e){
      if(e.event==='Started'){total=e.data.contentLength||0;toast('Downloading update…',120000)}
      else if(e.event==='Progress'){got+=e.data.chunkLength||0;if(total)toast('Downloading update… '+Math.min(100,Math.round(got/total*100))+'%',120000)}
      else if(e.event==='Finished')toast('Installing update…',120000);
    });
    // macOS and Linux: the new app is in place, so start it. (On Windows the installer has already closed InText by now, and
    // reopens it itself when it finishes.)
    await (await import('@tauri-apps/plugin-process')).relaunch();
  }catch(e){
    // Looking stays quiet (offline, or a development build without the updater set up). But once the writer chose "Install and
    // restart", a failed download or install is said plainly, in place of the "Downloading update…" message that would linger.
    if(agreed)failedAt=e;
  }finally{updBusy=false}
  if(failedAt)updateFailed(up&&up.version,failedAt);
}

/* --- Automatic updates (the Automatic schedule, desktop) ---
   Found: noted, nothing downloaded yet. Once there's been no typing, clicking or scrolling for 30 minutes (idleFor) it's
   downloaded and installed in one go: saved first, the place remembered, restarted into the new version, which says so.
   (Downloading only then means the update, 10 to 80 MB, isn't held in memory for the hours it may wait.) Every step checks
   that the schedule is still Automatic, so choosing another one stops it at any point before the install. */
var autoPending=null;lastInput=Date.now();      // (declared with the minute clock, which also resets it when the device wakes)
['keydown','pointerdown','wheel','touchstart'].forEach(function(t){document.addEventListener(t,function(){lastInput=Date.now()},{capture:true,passive:true})});
// coming back to InText's window counts as coming back, even before a key is pressed
window.addEventListener('focus',function(){lastInput=Date.now()});
document.addEventListener('visibilitychange',function(){if(!document.hidden)lastInput=Date.now()});
function idleFor(){return Date.now()-lastInput}
async function autoUpdate(){
  if(updBusy||autoPending)return;
  updBusy=true;
  try{
    var up=await (await import('@tauri-apps/plugin-updater')).check();
    if(!up||updMode()!=='auto'||store(SKIP_V)===up.version)return;
    autoPending=up;                                          // downloaded when you're away (autoInstall)
  }catch(e){}                                                // offline, say: tried again at the next check
  finally{updBusy=false}
}
async function autoInstall(){
  var up=autoPending;
  if(!up||updBusy||idleFor()<IDLE_UPD)return;
  if(updMode()!=='auto'){autoPending=null;return}            // permission taken back since it was downloaded
  // a question or any panel open (Binder Settings with changes not saved yet, Compare, a title page being fixed…): wait until
  // it's closed, so nothing in it is lost to the restart
  if(document.querySelector('.modal:not([hidden])'))return;
  updBusy=true;
  try{
    await flush();                                           // nothing typed is lost to the restart
    await up.download();                                     // only now, so it's never held in memory for hours
    if(updMode()!=='auto'){autoPending=null;return}
    if(idleFor()<IDLE_UPD)return;                            // (the writer came back meanwhile: next time, downloaded again)
    store('fountain:resume',JSON.stringify({b:loose?null:binder,p:loose?filePath:null,v:up.version,auto:1}));
    try{var ws=await import('@tauri-apps/plugin-window-state');await ws.saveWindowState(ws.StateFlags.ALL)}catch(e){}
    autoPending=null;
    await up.install();
    await (await import('@tauri-apps/plugin-process')).relaunch();
  }catch(e){store('fountain:resume','');console.warn('automatic update',e)}   // tried again after the next check
  finally{updBusy=false}
}
// Android on the Automatic schedule: after 30 idle minutes, the new APK is downloaded (Android asks before installing it)
var apkPending=null;
function apkAutoGet(){
  if(!apkPending||idleFor()<IDLE_UPD)return;
  if(updMode()!=='auto'||obtainiumOn()){apkPending=null;return}
  var p=apkPending;apkPending=null;getApk(p.v,p.apk,p.page).catch(function(){});
}

/* --- Choosing a version (⋯ → Check for updates…) ---
   Every published release from UPD_OLDEST on, newest first. Older ones are left out: they can't choose a version themselves,
   so going back to one would leave the writer with only "update to the newest" until the next release. The newest is chosen
   by default; any other can be picked, older ones included, for example to go back if a new version misbehaves. The list
   comes from GitHub's public release list; the install itself is done by the app (install_version in lib.rs), which only
   accepts InText's own signed builds. */
var updReleases=[],UPD_OLDEST='0.33.0';
function semverCmp(a,b){var x=a.split('.').map(Number),y=b.split('.').map(Number);for(var i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0}
async function openUpdates(){
  $('updNow').textContent='You have InText '+__APP_VERSION__+'. Looking for versions…';
  $('updList').innerHTML='';$('updNotes').textContent='';$('updGo').disabled=true;$('updGo').textContent='Install';
  $('updd').hidden=false;
  var list;try{list=await releasesWith(function(n){return n==='latest.json'},50)}catch(e){$('updNow').textContent=e.message;return}
  updReleases=list.filter(function(x){return semverCmp(x.tag_name.slice(1),UPD_OLDEST)>=0})
    .map(function(x){return {v:x.tag_name.slice(1),date:x.published_at,notes:x.body||''}});
  if(!updReleases.length){$('updNow').textContent='You have InText '+__APP_VERSION__+'. No published versions were found.';return}
  var latest=updReleases[0].v,cmp=semverCmp(latest,__APP_VERSION__);
  $('updNow').textContent='You have InText '+__APP_VERSION__+'. '+(cmp>0?'InText '+latest+' is the newest.':'That’s the newest version.')+' You can also go back to an earlier one.';
  $('updList').innerHTML=updReleases.map(function(x,i){
    var d=x.date?new Date(x.date).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'',tags=[];
    if(i===0)tags.push('newest');if(x.v===__APP_VERSION__)tags.push('yours');
    return '<label class="upd-row"><input type="radio" name="updv" value="'+esc(x.v)+'"'+(i===0?' checked':'')+'><span><b>'+esc(x.v)+'</b>'+(tags.length?' <em>'+tags.join(' · ')+'</em>':'')+'<small>'+esc(d)+'</small></span></label>';
  }).join('');
  showUpdChoice();
}
function updChoice(){var r=document.querySelector('#updList input:checked');return r?r.value:null}
// Check for updates: the button says what choosing that version would do (update, go back, or nothing)
function showUpdChoice(){
  var v=updChoice(),x=updReleases.filter(function(r){return r.v===v})[0];if(!x)return;
  var c=semverCmp(v,__APP_VERSION__),go=$('updGo');
  go.disabled=c===0;go.textContent=c===0?'This is your version':c>0?'Update to '+v:'Go back to '+v;
  $('updNotes').textContent=(c<0?'Going back: an earlier version may not have features you use now, and settings it doesn’t know are left as they are. Your screenplays and notes are plain text, so every version opens them.\n\n':'')+notesText(x.notes);
}
$('updList').addEventListener('change',showUpdChoice);
$('updX').onclick=function(){$('updd').hidden=true};
// A desktop update that couldn't be installed (from Check for updates…, or the offer's Install and restart): say why, and give
// two ways on instead of a message that fades: Try Again (the list of versions, newest chosen) or the release page, to
// download the installer and run it by hand. (The message before it is kept for Report a problem.)
async function updateFailed(v,e){
  var why=String((e&&e.message)||e||'something went wrong').replace(/\.\s*$/,'');
  toast('Couldn’t install InText '+(v||'')+': '+why+'.',4000);
  var c=await ask({title:'InText '+(v||'the update')+' couldn’t be installed',message:why+'.\n\nInText is still the version you had, and your work is saved. Try again, or download the installer from InText’s release page and run it yourself.',
    choices:[{label:'Try Again',value:'again'},{label:'Open the Release Page',value:'page'}],cancel:'Close'});
  if(c==='again')openUpdates().catch(failed);
  else if(c==='page'){
    try{await (await import('@tauri-apps/api/core')).invoke('open_releases')}
    catch(err){toast('Couldn’t open the browser. The release page is github.com/TheMoorePaul/intext-screentyper/releases',8000)}
  }
}
$('updGo').onclick=async function(){
  var v=updChoice();if(!v||v===__APP_VERSION__)return;
  $('updGo').disabled=true;$('updd').hidden=true;updBusy=true;var err=null;
  store(UPD_PIN,updReleases.length&&v!==updReleases[0].v?v:'');      // an earlier version than the newest: hold there (pinnedHere)
  try{
    await flush();                                           // nothing typed is lost to the restart
    store('fountain:resume',JSON.stringify({b:loose?null:binder,p:loose?filePath:null,v:v}));
    try{var ws=await import('@tauri-apps/plugin-window-state');await ws.saveWindowState(ws.StateFlags.ALL)}catch(e){}
    toast('Downloading InText '+v+'…',600000);
    await (await import('@tauri-apps/api/core')).invoke('install_version',{version:v});
    toast('Installing InText '+v+'…',120000);
    await (await import('@tauri-apps/plugin-process')).relaunch();       // (Windows: the installer has closed InText and reopens it)
  }catch(e){err=e}
  finally{updBusy=false}
  if(err)updateFailed(v,err);                                // (after updBusy is cleared, so Try Again can look again)
};

// Jump to a scene: move the caret to the start of line i and scroll it to the top with a little headroom. The jump is a step in
// Back and Forward, like a link in a browser: Back returns to the spot you jumped from, in this screenplay (navJump).
function goto(i){
  const p=view.state.doc.line(i+1).from;
  navJump(p);
  view.dispatch({selection:{anchor:p},effects:EditorView.scrollIntoView(p,{y:'start',yMargin:16})});
  view.focus();
}
// Everything derived from the script (header counts, drawer data) is refreshed from the parsed lines after each change.
function sync(state){
  items=getItems(state);
  if(!mdMode)items.meta=lowerMeta();                       // the title page lives in the header, not in the editor text
  // The page and scene counts walk the whole script, so they wait for a short pause in typing instead of running on every key.
  clearTimeout(statT);statT=setTimeout(updateStats,300);   // (in a note this only refreshes the Outline, if it's showing)
}
var statT;
function updateStats(force){
  // notes have no pages or scenes to count, but the Outline follows the headings as you type
  if(mdMode){if(body.classList.contains('open')&&tab==='s')renderDrawer();return}
  var sn=0;for(var i=0;i<items.length;i++)if(items[i].type==='scene')sn++;
  $('stPages').textContent=pageCount(items);$('stScenes').textContent=sn;
  // Scene lengths and running time lay the script out like the PDF, so they only run while the Scenes tab can show them
  if(force||(body.classList.contains('open')&&tab==='s'))measureScenes();
}

/* --- Scene lengths, section times and running time (the Scenes tab) --- */
// Measured with the PDF's own page layout, so "2 3/8" here is 2 3/8 pages in the exported PDF. The layout code is loaded on first use.
var sceneInfo=null,measureN=0;
function secLevelAt(i){return secLevel(view.state.doc.line(i+1).text)}
function measureScenes(){
  var at=++measureN,its=items;                               // a newer request wins if typing continues meanwhile
  loadPdf().then(function(m){
    if(at!==measureN||mdMode)return;
    // Page count, scene lengths and running time are always measured on STANDARD pages (every line 12 pt), whatever text sizes
    // the screenplay uses: a bigger font doesn't make a scene run longer on screen, and eighths and page counts are only
    // comparable between screenplays (and with what a producer expects) on standard pages. The PDF does print the sizes, so
    // when they change its length, the stats box says how many pages the PDF actually has.
    var base=Object.assign({},pdfDefaults(),{images:pdfImgInfo||{}}),sz=lineSizes();   // laid out as a PDF made now would be
    var r=m.sceneLengths(its,base),lens={},exact={};
    r.scenes.forEach(function(x){lens[x.i]=x.eighths;exact[x.i]=x.exact});
    // A section adds up its scenes' exact lengths and is rounded once, when shown: summing the per-scene eighths (each at
    // least 1/8) would make a run of short scenes look far longer than it is
    sceneInfo={lens:lens,secs:sectionEighths(its,exact,function(i){return view.state.doc.line(i+1).text}),pages:r.pages};
    var std=Math.max(1,Math.ceil(r.pages-.01)),printed=Object.keys(sz).length?Math.max(1,Math.ceil(m.sceneLengths(its,Object.assign({},base,{sizes:sz})).pages-.01)):std;
    $('stPages').textContent=std;
    $('stPagesL').textContent=printed!==std?'standard pages':(std===1?'page':'pages');
    $('stPdf').textContent=printed!==std?'PDF: '+printed:'';
    $('stPages').parentNode.title=printed!==std?'On standard pages the screenplay runs '+std+'. With your text sizes the PDF has '+printed+' pages.':'';
    $('stRun').textContent=runTime(r.pages);
    if(body.classList.contains('open')&&tab==='s'&&!sceneDrag)renderDrawer();
  }).catch(function(){});                                    // the counts are extras: a failure leaves the plain counts in place
}

/* --- Reordering scenes by dragging them in the Scenes tab --- */
// Drop on the top half of a scene to put the dragged scene before it, on the bottom half to put it after.
// The scene's lines move as one block (heading to the next heading or # section), in one edit, so Undo puts it back.
var sceneDrag=null;
function sceneDropAt(e){
  var r=e.target.closest('.sb[data-sc]');if(!r||sceneDrag==null)return null;
  var bx=r.getBoundingClientRect();
  return {el:r,i:+r.dataset.i,after:e.clientY>bx.top+bx.height/2};
}
function clearSceneDrop(){document.querySelectorAll('#list .drop-before,#list .drop-after').forEach(function(x){x.classList.remove('drop-before','drop-after')})}
$('list').addEventListener('dragstart',function(e){
  var r=e.target.closest('.sb[data-sc]');if(!r||tab!=='s')return;
  sceneDrag=+r.dataset.i;e.dataTransfer.setData('text/plain',r.textContent);e.dataTransfer.effectAllowed='move';
  r.classList.add('lift');
});
$('list').addEventListener('dragover',function(e){
  var t=sceneDropAt(e);clearSceneDrop();
  if(t&&t.i!==sceneDrag){e.preventDefault();e.dataTransfer.dropEffect='move';t.el.classList.add(t.after?'drop-after':'drop-before')}
});
$('list').addEventListener('dragend',function(){clearSceneDrop();sceneDrag=null;var l=$('list').querySelector('.lift');if(l)l.classList.remove('lift')});
$('list').addEventListener('drop',function(e){
  var t=sceneDropAt(e),from=sceneDrag;clearSceneDrop();sceneDrag=null;
  if(!t||t.i===from)return;
  e.preventDefault();
  var ch=moveScene(items,view.state.doc,from,t.i,t.after);if(!ch)return;
  view.dispatch({changes:ch,userEvent:'move.scene'});      // sync() re-parses; the list redraws once the new lengths are in
  sceneInfo=null;renderDrawer();updateStats(true);
  toast('Scene moved. Undo puts it back.');
});

// Turning Focus mode on before you've put the caret anywhere in this file (it opened, and you went straight to Focus mode): start
// at the end of the script's last line, where you most likely carry on writing, instead of at the very top.
function toggleFocus(){
  var on=body.classList.toggle('focus');$('fS').textContent=on?'On':'Off';$('mFocus').setAttribute('aria-checked',String(on));   // (shown in the ⋯ menu)
  if(on&&!caretMoved){
    var doc=view.state.doc,n=doc.lines;
    while(n>1&&!doc.line(n).text.trim())n--;                 // the last line with writing on it, not the blank lines after it
    view.dispatch({selection:{anchor:doc.line(n).to}});view.focus();
  }
  if(on)centerCaret(true);
}

/* --- Finding a character (Characters tab > right-click) --- */
// Right-click a name in the Characters tab: Find and replace opens with that name (whole words, any capitalization, keep
// capitalization on), so renaming a character is an ordinary Replace all, with every match shown first.
function charMenu(name,x,y){
  showCtx(x,y,[{label:'Find and replace “'+name+'”…',run:function(){body.classList.remove('open');findCharacter(view,name)}},{sep:1},
    {label:'Role',sub:roleItems(canon(name))}]);
}

/* --- Title pages that need a hand (titlepage.js) --- */
// When a screenplay opens: a title page InText can't sort into the header gets the repair panel (as it is, and as it would be);
// a "Title:" line on its own in the script gets a ⚠ flag (is this the title page?); text above a title page gets a ⚠ flag offering
// to collapse it. The writer's answers are kept with the screenplay (in its .binder/styles file, beside its fonts):
// above: 'fold' or 'no'; notTitle: lone lines that aren't the title page; tpFixSkip: a title page to leave as it is.
var tpRepair=null;
function hashStr(t){var h=0;for(var i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return String(h)}
// Without files (a browser keeping the screenplay in its own storage) the answers are kept there too.
function titleAns(){if(rolesHere())return styleExtra;try{return JSON.parse(store('fountain:titleans')||'{}')||{}}catch(e){return {}}}
// src: the screenplay as it was read (the file, or what the browser kept)
function titleChecks(src){
  if(mdMode||!view){if(view)setTitleFlags(view,{offer:false,pre:null,ignore:[]});return}
  if(src==null)src=rolesHere()?diskText:(store(KEY)||'');
  var ex=titleAns(),ta=getPreamble(view)?null:textAbove(src);
  if(ta&&ex.above==='fold'&&!dirty){foldAbove(ta,src);return}
  setTitleFlags(view,{offer:!!ta&&ex.above!=='no',ignore:Array.isArray(ex.notTitle)?ex.notTitle:[]});
  var r=repairTop(src);
  if(r&&ex.tpFixSkip!==hashStr(r.raw))showRepair(r);
}
// The writer's answers about the title page (fold the text above it, a lone line that isn't the title page, leave a title page
// as it is), kept with the screenplay; without files, in the browser
async function saveTitleAnswers(ex){
  if(!rolesHere()){store('fountain:titleans',JSON.stringify(ex));return}
  Object.assign(styleExtra,ex);
  await ensureDir(bpath('styles'));
  await writeJson(styleFile(fileRel),Object.assign({},styleExtra,{roles:roles,fonts:getFontMarks(view),sizes:getSizeMarks(view),colors:getColorMarks(view)}));
}
// The repair panel
function showRepair(r){
  tpRepair=r;
  $('tpfixNotes').innerHTML=r.notes.map(function(n){return '<li>'+esc(n)+'</li>'}).join('');
  $('tpfixRaw').textContent=r.raw;$('tpfixNew').textContent=r.fixed;
  $('tpfixd').hidden=false;
}
$('tpfixGo').onclick=function(){
  var r=tpRepair;if(!r)return;$('tpfixd').hidden=true;tpRepair=null;
  // the file as it is on disk stays the reference (so saving doesn't take the fix for someone else's change); a backup of it
  // was made when it opened
  if(rolesHere()){var orig=diskText;setScript(fileRel,r.text,autoNamed);diskText=orig;dirty=true;queueSave()}
  else{var sp=splitMeta(r.text);takeMeta(sp);resetDoc(view,sp.body,'fountain');sync(view.state);setMetaInputs();queueSave()}
  toast(rolesHere()?'Title page fixed. The way it was is in Backups (⋯ › Compare with a backup…).':'Title page fixed.',5000);
};
$('tpfixX').onclick=function(){
  var r=tpRepair;$('tpfixd').hidden=true;tpRepair=null;
  if(r){var ex=titleAns();ex.tpFixSkip=hashStr(r.raw);saveTitleAnswers(ex).catch(function(){})}
};
// Text above the title page, folded: it stays at the top of the file; the title page under it goes into the header
function foldAbove(ta,src){
  var lines=src.replace(/\r\n?/g,'\n').split('\n'),pre=lines.slice(0,ta.from).join('\n')+'\n';
  var block=lines.slice(ta.from,ta.to+1).join('\n'),rest=lines.slice(ta.to+1);
  while(rest.length&&!rest[0].trim())rest.shift();
  var s=splitMeta(block+'\n\n');takeMeta(s);
  resetDoc(view,pre+rest.join('\n'),'fountain');sync(view.state);setMetaInputs();showDraft();
  var ex=titleAns();setTitleFlags(view,{pre:pre.length,offer:false,ignore:Array.isArray(ex.notTitle)?ex.notTitle:[]});
  view.dispatch({selection:{anchor:Math.min(pre.length,view.state.doc.length)}});        // the caret below the fold, so it stays folded
}
// The ⚠ flags
window.addEventListener('intext:titleflag',function(e){
  var d=e.detail||{};
  if(d.kind==='above'){
    ask({title:'Text above the title page',message:'The first '+(textAbove(composeText())||{lines:0}).lines+' lines come before the title page and aren’t part of the screenplay. Collapse them? They stay at the top of the file, folded to one line here, and the title page goes into the header.',
      choices:[{label:'Collapse it',value:'fold'},{label:'Leave it as it is',value:'no'}],ok:'OK'}).then(function(v){
      if(!v)return;
      var ex=titleAns();ex.above=v;saveTitleAnswers(ex).catch(failed);
      if(v==='fold'){var t=composeText(),ta=textAbove(t);if(ta)foldAbove(ta,t)}
      else setTitleFlags(view,{offer:false});
    });
    return;
  }
  if(d.kind==='lone'){
    var ln=view.state.doc.line(d.line+1),text=ln.text.trim();
    ask({title:'Is this the title page?',message:'“'+text+'” is on its own in the script, away from any other title page lines. Is it meant to be the title page?',
      choices:[{label:'Yes: put it on the title page',value:'yes'},{label:'No: it belongs in the script',value:'no'}],ok:'OK'}).then(function(v){
      if(v==='no'){
        var ex=titleAns();ex.notTitle=(Array.isArray(ex.notTitle)?ex.notTitle:[]).concat([text]);
        saveTitleAnswers(ex).catch(failed);setTitleFlags(view,{ignore:ex.notTitle});
      }
      if(v!=='yes')return;
      // the line, and any indented lines under it (a title over several lines), move into the header's title page
      // the lines straight under it come too, up to a blank line or the script ("Written by", a name...), sorted out the way
      // the repair panel would (titlepage.js repairTop)
      var doc=view.state.doc,last=ln.number;
      while(last<doc.lines&&doc.line(last+1).text.trim()&&!scriptLike(doc.line(last+1).text))last++;
      var lines=[];for(var k=ln.number;k<=last;k++)lines.push(doc.line(k).text);
      var fx=repairTop(lines.join('\n')+'\n\nINT. X');if(fx)lines=fx.fixed.split('\n');
      var m=blockMeta(lines),was=oneLine(mget('Title'));
      Object.keys(m).forEach(function(k){var name=k==='draft date'?'Draft date':k.charAt(0).toUpperCase()+k.slice(1);mset(name,m[k])});
      var from=ln.from,to=doc.line(last).to;
      if(last<doc.lines&&!doc.line(last+1).text.trim())to=doc.line(last+1).to+1>doc.length?doc.length:doc.line(last+1).to+1;   // and the blank line after it
      else if(ln.number>1&&!doc.line(ln.number-1).text.trim())from=doc.line(ln.number-1).from;
      view.dispatch({changes:{from:from,to:Math.min(to,doc.length),insert:''}});
      setMetaInputs();queueSave();
      toast(was&&was!==oneLine(mget('Title'))?'The title page’s title was “'+was+'”; it’s now “'+oneLine(mget('Title'))+'”.':'Moved to the title page.',5000);
    });
  }
});

/* --- Character roles (Characters tab) --- */
// Main, Supporting, Guest or Extra, chosen by the writer for each character (the chip beside the name, or right-click › Role).
// Lead is added by itself to whoever speaks most (most speeches; the one in more scenes if that's a tie), whatever their role.
// Roles are kept with the screenplay: in its file in the Binder's .binder/styles, beside its fonts and text sizes, so they
// follow it when it's moved or renamed and travel with the Binder. (In the browser with one screenplay: this browser's storage.)
var ROLES=[['main','Main'],['supporting','Supporting'],['guest','Guest'],['extra','Extra']],roles={};
var roleLabel=function(r){var x=ROLES.filter(function(p){return p[0]===r})[0];return x?x[1]:''};
function rolesHere(){return native&&filePath&&!mdMode}
function loadRoles(){
  if(rolesHere()){var r=styleExtra.roles;roles=r&&typeof r==='object'&&!Array.isArray(r)?Object.assign({},r):{}}
  else{try{roles=JSON.parse(store('fountain:roles')||'{}')||{}}catch(e){roles={}}}
}
// The roles chosen in the Characters tab, kept with the screenplay in its .binder/styles file (beside its fonts), so they move
// with it; without files, in the browser
async function saveRoles(){
  if(!rolesHere()){store('fountain:roles',JSON.stringify(roles));return}
  styleExtra.roles=Object.assign({},roles);
  await ensureDir(bpath('styles'));
  await writeJson(styleFile(fileRel),Object.assign({},styleExtra,{fonts:getFontMarks(view),sizes:getSizeMarks(view),colors:getColorMarks(view)}));
}
// Gives a character a role (or none); their card's Role line follows (syncCardRole)
function setRole(name,role){
  if(role)roles[name]=role;else delete roles[name];
  saveRoles().catch(failed);if(tab==='c')renderDrawer();
  syncCardRole(name).catch(function(){});
}
// A character's card (Characters/<Name>.md in this Binder, if it's this screenplay's) shows the role chosen here: its Role
// line follows changes. A card of the same name from another screenplay of the Binder is left alone.
async function syncCardRole(name){
  if(!rolesHere()||!binder||loose)return;
  var p=join(join(binder,'Characters'),characterFile({name:name}));
  if(!await exists(p))return;
  var md=await readText(p),title=screenplayTitle({title:mget('Title')},baseName(fileRel));
  if(cardFact(md,'Screenplay')!==title)return;
  var ld=leadCharacter(charactersOf(items,aliases)),lead=!!ld&&ld.name===name;
  var next=setCardRole(md,[lead?'Lead':'',roleLabel(roles[name])].filter(Boolean).join(', '));
  if(next!==md)await writeText(p,next);
}
// The Role submenu: the four roles, the current one ticked, and No role
function roleItems(name){
  return ROLES.map(function(r){return {label:(roles[name]===r[0]?'✓ ':'')+r[1],run:function(){setRole(name,r[0])}}})
    .concat([{sep:1},{label:'No role',disabled:!roles[name],run:function(){setRole(name,null)}}]);
}
// Who's the Lead: the most speeches, then the most scenes. Nobody, until someone speaks.
function leadOf(list){
  var best=null;list.forEach(function(c){if(c.lines&&(!best||c.lines>best.lines||(c.lines===best.lines&&c.sc.length>best.sc.length)))best=c});
  return best&&best.name;
}
// After Replace all on a character's name: merges follow the new name, so merged spellings stay together
function charRenamed(old,nw){
  var NEW=(nw||'').replace(/\s+/g,' ').trim().toUpperCase();if(!NEW||NEW===old)return;
  Object.keys(aliases).forEach(function(k){if(aliases[k]===old)aliases[k]=NEW});
  if(aliases[old]!==undefined){var to=aliases[old];delete aliases[old];if(to!==NEW)aliases[NEW]=to}
  if(roles[old]){roles[NEW]=roles[NEW]||roles[old];delete roles[old];saveRoles().catch(function(){})}   // the role follows the new name
  saveAl();if(body.classList.contains('open')&&tab==='c')renderDrawer();
  offerCardRename(old,NEW).catch(failed);
}
// A character renamed by Replace all (from the Characters tab): their Character Card would keep the old name, the card list
// would still point at it, and the next Create Character Cards would make a second card. So InText offers to rename the card
// too: the file (with its styling and backups, movePath), its title line, and its link in the Binder's card lists. Never over
// a card that's already there for the new name.
async function offerCardRename(old,NEW){
  if(loose||!binder||!native)return;
  var b=binder,from=CARD_FOLDERS.characters+'/'+characterFile({name:old}),to=CARD_FOLDERS.characters+'/'+characterFile({name:NEW});
  if(from===to||!(await exists(absPath(from))))return;
  var oldT=titleCase(old),newT=titleCase(NEW);
  if(!caseOnly(from,to)&&await exists(absPath(to))){toast(oldT+'’s card is left as it is: '+newT+' already has one.',5000);return}
  if(!await ask({title:'Rename '+oldT+'’s card too?',message:'“'+from+'” becomes “'+to+'”, with its title, and the Character Cards list follows.',ok:'Rename the card'}))return;
  if(b!==binder)return;
  await movePath(from,to,false);
  var p=absPath(to),t=await readText(p),first=t.split('\n')[0];
  if(first.replace(/^#\s*/,'').trim().toLowerCase()===oldT.toLowerCase()){t=t.replace(first,'# '+newT);await writeText(p,t)}
  for(var lr of cardKinds.characters){
    var lp=lr.split('/').reduce(join,b),lt=await readText(lp).catch(function(){return null});if(lt==null)continue;
    var nt=renameCardLink(lt,from,to,newT,oldT);if(nt!==lt)await writeText(lp,nt);
  }
  if(fileRel===to)setScript(to,await readText(p),false);   // the card itself was open: show its new title
  toast('Renamed '+oldT+'’s card to '+newT+'.',3000);
}

/* --- Settings › Shortcuts --- */
// Every shortcut in one list (keys.js). Click one, press the new keys; Backspace or Delete leaves it without a shortcut, Escape
// cancels. Keys already used by another action move to the new one, and that action shows "None" so nothing is silently doubled.
var recording=null;
function renderKeys(note){
  // collapsing scenes isn't offered on phones and tablets, so neither are its shortcuts
  // two actions on the same keys (a shortcut set before a new default came along): both marked, and said below the list
  var clash={},cs=clashes();cs.forEach(function(c){var la=function(id){return ACTIONS.find(function(x){return x.id===id}).label};clash[c[0]]=la(c[1]);clash[c[1]]=la(c[0])});
  if(cs.length&&!note)note=cs.map(function(c){return keyText(c[2])+' is set for two things: '+clash[c[1]]+' and '+clash[c[0]]+'. Give one of them other keys.'}).join(' ');
  $('klist').innerHTML=ACTIONS.filter(function(a){return !(mobile&&/^(foldScene|foldAll|unfoldAll|navBack|navFwd|reloadDoc|showShelf)$/.test(a.id))}).map(function(a){
    var k=getKey(a.id),rec=recording===a.id,cl=clash[a.id];
    return '<div class="krow'+(cl?' clash':'')+'"'+(cl?' title="Same keys as “'+esc(cl)+'”"':'')+'><span>'+esc(a.label)+(a.where?'<small>'+esc(a.where==='screenplays'?'Screenplays only':a.where)+'</small>':'')+'</span>'
      +'<button class="kkey'+(rec?' rec':'')+'" data-k="'+a.id+'">'+(rec?'Press keys…':k?esc(keyText(k)):'<em>None</em>')+'</button>'
      +'<button class="kreset" data-r="'+a.id+'" title="Back to the default ('+esc(keyText(defKey(a))||'none')+')"'+(isCustom(a.id)?'':' hidden')+'>↺</button></div>';
  }).join('');
  $('knote').textContent=note||'';
}
$('klist').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.r){resetKey(b.dataset.r);renderKeys();return}
  recording=recording===b.dataset.k?null:b.dataset.k;renderKeys(recording?'Press the new shortcut. Backspace removes it, Escape cancels.':'');
});
// capture phase, so the editor and the app's own shortcuts never see the keys being recorded
document.addEventListener('keydown',function(e){
  if(!recording)return;
  e.preventDefault();e.stopPropagation();
  var id=recording;
  if(e.key==='Escape'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){recording=null;renderKeys();return}
  if((e.key==='Backspace'||e.key==='Delete')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){recording=null;setKey(id,'');renderKeys();return}
  var k=fromEvent(e);if(!k)return;                          // a modifier on its own: keep listening
  recording=null;var taken=setKey(id,k);
  renderKeys(taken?keyText(k)+' was '+ACTIONS.find(function(a){return a.id===taken}).label+'; that now has no shortcut.':'');
},true);
$('kreset').onclick=function(){resetAll();recording=null;renderKeys('All shortcuts are back to their defaults.')};
onKeysChange(function(){reloadKeys(view)});

// Start-up order matters: theme first, then the editor, then reveal the page once the font is ready.
/* Boot */
applyTheme();
$('hex').value=tint;applyTint();
// Keep the writing-time box live while the drawer is open (no work when it's closed)
setInterval(function(){if(body.classList.contains('open')&&tab==='s')$('stTime').textContent=fmtTime(Date.now()-t0)},1000);
// Capture phase: these come before the editor's own keys (CodeMirror's Alt+↑/↓ move a line; in a screenplay they collapse and
// expand all scenes instead) and the browser's (Alt+← is Back).
// Not while a panel is open (its own keys), not in a text box other than the page itself (the Find bar, the title page panel, a
// comment card: there the keys move the cursor as usual), and not on phones and tablets (no Alt key).
// In a browser, Alt+← and Alt+→ (on a Mac ⌘[ and ⌘]) are the browser's own Back and Forward, which would leave InText: those
// are always held back, even where InText doesn't use them (a panel open, a text box).
function inTextBox(t){return !!(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"],[contenteditable=""]')&&!t.closest('.cm-content'))}
document.addEventListener('keydown',function(e){
  if(recording||mobile)return;
  var browserNav=!tauri&&!e.shiftKey&&(isMac?e.metaKey&&!e.altKey&&!e.ctrlKey&&(e.key==='['||e.key===']')
    :e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight'));
  if(document.querySelector('.modal:not([hidden])')||inTextBox(e.target)){if(browserNav)e.preventDefault();return}
  // typing in the card beside the screenplay: Alt+↑/↓ move a line there (it's a note), and Back/Forward do nothing, so a
  // stray key can't fold the screenplay or take it off the screen
  if(e.target.closest&&e.target.closest('#cardp')){if(browserNav)e.preventDefault();return}
  var a=['navBack','navFwd','reloadDoc','showShelf'].concat(mdMode?[]:['foldAll','unfoldAll']).filter(function(id){return matches(e,id)})[0];
  if(!a){if(browserNav)e.preventDefault();return}
  e.preventDefault();e.stopPropagation();
  if(a==='foldAll'){collapseAll(view);return}
  if(a==='unfoldAll'){expandAll(view);return}
  (a==='navBack'?navGo(-1):a==='navFwd'?navGo(1):a==='reloadDoc'?reloadDoc():Promise.resolve(showShelfTab())).catch(failed);
},true);

// The app's own shortcuts (the editor's are in editor.js), all changeable in Menu > Keyboard shortcuts…
// preventDefault stops the browser's own "save page" / "open file" dialogs.
document.addEventListener('keydown',function(e){
  if(recording)return;                                      // the Keyboard shortcuts dialog is listening for new keys
  // Full screen: F11 (Windows, Linux) or Ctrl+Cmd+F (macOS) by default. Escape leaves it when nothing else is open to close.
  if(matches(e,'fullscreen')){e.preventDefault();toggleFull().catch(failed);return}
  if(e.key==='Escape'&&tauri&&root.classList.contains('full')&&$('menu').hidden&&$('tp').hidden&&$('ctx').hidden&&!document.querySelector('.modal:not([hidden])')){toggleFull(false).catch(failed);return}
  // Autosave makes a Save command unnecessary, so Save just writes right now (native) or downloads a copy (browser)
  if(matches(e,'save')){e.preventDefault();(native?flush().then(function(){toast('Saved')}):carbonCopy()).catch(failed)}
  else if(matches(e,'open')){e.preventDefault();openDoc()}
  // not over another panel: its own question comes first (and New Screenplay's panel is already open, or waiting)
  // Add Comment at the caret, in the open screenplay or note (signed with the profile's initials), not over a panel
  else if(matches(e,'addComment')){if(view&&$('splash').classList.contains('closed')&&!document.querySelector('.modal:not([hidden])')&&!e.target.closest('#cardp')){e.preventDefault();addComment(view,view.state.selection.main.head,mdMode)}}
  else if(matches(e,'newScript')){e.preventDefault();if(native&&!document.querySelector('.modal:not([hidden])'))newScreenplayHere().catch(failed)}
  else if(matches(e,'focus')){e.preventDefault();toggleFocus()}
  else if(matches(e,'help')){e.preventDefault();if($('helpd').hidden)openHelp();else $('helpd').hidden=true}
  // the screenplay's own keys are the screenplay's: typing in the card beside it, Alt+↑/↓ move a line in the card instead
  else if(e.target.closest&&e.target.closest('#cardp'))return;
  else if(!mdMode&&!mobile&&matches(e,'foldScene')){e.preventDefault();toggleScene(view)}
  else if(!mdMode&&!mobile&&matches(e,'foldAll')){e.preventDefault();collapseAll(view)}
  else if(!mdMode&&!mobile&&matches(e,'unfoldAll')){e.preventDefault();expandAll(view)}
  else if(matches(e,'sizeUp')){e.preventDefault();stepSize(1)}
  else if(matches(e,'sizeDown')){e.preventDefault();stepSize(-1)}
  // outside the editor (a card, the title page ...) find still opens the search panel
  else if(matches(e,'find')&&!view.hasFocus&&!(e.target.closest&&e.target.closest('input,textarea,[contenteditable]'))){e.preventDefault();openFind(view)}
});
// The Force menu is part of the always-visible toolbar now, so close it when you click anywhere else
// Native: start empty behind the splash screen and let the binder decide what opens. Browser: the script lives in localStorage.
// Either way the title page is split off first: it is edited in the header, not in the editor.
// In a browser the last document is remembered along with which editor variant it needs.
var bootMode=!native&&store(KEY+':mode')==='md';
var first=bootMode?{meta:{},blocks:[],body:store(KEY)||''}:splitMeta(native?'':(store(KEY)!==null?store(KEY):SAMPLE));
takeMeta(first);
setImageHost({url:imageUrl,width:imageWidth});
view=createEditor(ed,{
  mode:bootMode?'md':'fountain',
  doc:first.body,
  onChange:function(state){
    sync(state);queueSave();
    if(native){clearTimeout(renameT);renameT=setTimeout(function(){maybeRename().catch(function(){})},20000)}
  },
  onCaret:function(){caretMoved=true;centerCaret(false);savePosSoon()},
  onRenamed:function(a,b){charRenamed(a,b)},
  onFold:function(){saveFolds()},
  onFocus:function(){body.classList.add('typing')},
  onBlur:function(){setTimeout(function(){if(!view.hasFocus)body.classList.remove('typing')},150)}
});
applyMode(bootMode);sync(view.state);updateStats();setMetaInputs();showDraft();
if(!native)setTimeout(function(){titleChecks()},0);     // without files: the title page checks (with files they run as a screenplay opens)
$('tpgS').textContent=showTp?'On':'Off';setSceneNums(sceneNums);setFlagsShown(flagsShown);setColorsOn(colorsOn);setCbMode(cbMode);
initUi();
initDialogQueue();                                          // before initA11y: see dialogs.js
initA11y({editor:function(){return view}});                  // keyboard and screen-reader support for menus, dialogs and the Infodrawer
// The Draft date box sits to the left of the page's scrollbar, whatever its width (about 15px for classic scrollbars, 0 for overlay ones)
function updateSbw(){var s=$('sc');root.style.setProperty('--sbw',(s.offsetWidth-s.clientWidth)+'px')}
if(window.ResizeObserver){var ro=new ResizeObserver(updateSbw);ro.observe($('sc'));ro.observe(ed)}
window.addEventListener('resize',updateSbw);updateSbw();
everyMinute(showDraft);                                                   // the Draft date box follows the system clock
if(!native){loadDicts();warmSpell();loadRoles()}                                       // in a browser there is no splash to wait for; native warms up in openBinder
if(native){
  $('tabF').hidden=false;$('mNew').hidden=true;$('mMove').hidden=false;showSplash();
  if(webApp){
    $('spUpd').hidden=true;$('mTrash').hidden=false;
    registerWorker();
    if(server)serverStart();
    // Safari in a tab (not installed to the Home Screen or Dock) may clear the storage after a week without a visit: say so
    var standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
    root.classList.toggle('evict',!standalone&&/Safari/.test(navigator.userAgent)&&!/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|Android/.test(navigator.userAgent));
    keepStorage().catch(function(){});                                     // ask the browser not to clear its storage when space runs low
    rescueBrowserScript().catch(function(e){console.warn('rescue',e)});
  }
  // phones and tablets: no scene collapsing and no full screen, so Settings › View offers neither (Focus mode is in the ⋯ menu)
  if(mobile){$('spUpd').hidden=!isAndroid();['foldall','unfoldall','full'].forEach(function(m){var b=document.querySelector('#lookd [data-m="'+m+'"]');if(b)b.hidden=true})}
  setTimeout(function(){checkForUpdate(false)},8000);                       // quietly, once the app has settled
  // Back from an update: reopen the binder (or loose screenplay) that was open, instead of stopping at the splash screen
  var resume=null;try{resume=JSON.parse(store('fountain:resume')||'null')}catch(e){}
  if(resume){
    store('fountain:resume','');
    (resume.b?openBinder(resume.b):resume.p?openPath(resume.p):Promise.resolve()).then(function(){
      if(resume.prof)toast('Writing as '+resume.prof,3000);
      else if(resume.v===__APP_VERSION__)toast('Now on InText '+__APP_VERSION__+(resume.auto?' (updated automatically while you were away; Settings › Updates changes that)':''),resume.auto?8000:3000);
    }).catch(function(){});
  }
  // and once a day (a day after the last look, even across restarts), with an automatic update installed once the writer's
  // been away for 30 minutes: checked every minute
  everyMinute(function(){
    var last=+store(UPD_LAST)||0;if(Date.now()-last>=DAY)checkForUpdate(false);
    autoInstall().catch(function(){});apkAutoGet();
  });
  window.addEventListener('focus',function(){checkExternal().catch(function(){})});                  // changes made outside InText (sync, another editor)
  setInterval(function(){if(!document.hidden)checkExternal().catch(function(){})},15000);
  scheduleBackups();                                                         // a backup copy every 30 minutes, or as Settings › Saving says (if the script changed)
  document.addEventListener('visibilitychange',function(){if(document.hidden)flush().catch(function(){})});   // don't lose the last second when the window is hidden
}
// Hide the page until Courier Prime has loaded (max 1.5 s). Without this the text first appears in a fallback font and visibly jumps.
Promise.race([
  Promise.all(['400','700','italic 400'].map(function(w){return document.fonts.load(w+' 16px "Courier Prime"')})),
  new Promise(function(r){setTimeout(r,1500)})
]).then(function(){root.classList.add('ready')},function(){root.classList.add('ready')});
// Everything above has run, so the splash buttons work now (until then they are dimmed and show "Starting…")
root.classList.add('booted');
if(window.__intextReady)window.__intextReady();                           // press any splash button that was clicked while we were loading
