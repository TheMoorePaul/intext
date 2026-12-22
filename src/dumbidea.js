// "Give me a dumb idea" (New Screenplay's Title): two words picked at random from the spelling dictionaries there are (English,
// the Global Dictionary languages downloaded, and the writer's own word lists), each from a dictionary picked at random, and
// put together as a title. These are the pure parts, shared by the page (spell.js, for English and the writer's words) and the
// spelling workers (spellworker.js, for each other language, whose word list lives only there).

// A Hunspell .dic file: a count on the first line, then one word a line, often with "/FLAGS" after it. Its lines are split
// once, the first time a word is asked of it.
export function dicLines(text){
  const l=String(text||'').split('\n');
  if(/^\s*\d+\s*$/.test(l[0]||''))l.shift();
  return l;
}
// A usable word from a list, picked at random: tried a number of times, since many lines aren't one (abbreviations, words with
// digits or apostrophes, prefixes, very short or very long ones, and the ones on the list below). null if none turned up.
export function pickWord(lines,rand=Math.random,tries=60){
  if(!lines||!lines.length)return null;
  for(let i=0;i<tries;i++){
    const w=String(lines[Math.floor(rand()*lines.length)]||'').split('/')[0].trim();
    if(usable(w))return w;
  }
  return null;
}
// A real word to put in a title: letters only (any alphabet, accents too), 3 to 14 of them, not all capitals (abbreviations
// like NASA), and not on the list below
export function usable(w){
  w=String(w||'');
  return /^\p{L}{3,14}$/u.test(w)&&w!==w.toUpperCase()&&!blocked(w);
}
// Words never offered, English only: slurs, strong profanity and the like, so a random title never insults anyone. Kept as
// hashes (32-bit FNV-1a of the lowercase word, in base 36) so the words themselves aren't written here; a word that happens to
// share a hash with one of them is simply skipped. The other languages' dictionaries have no such list.
const BLOCK=new Set('l0zz4 q6rqx ttvqm 1hbgyx 1vzpvf 1wa97i 250c6y 390wot 3a2zwq 4j0m0x 5h13uc 5kl94a 5kq7nl 6i2x4p 6ichpm 6ilkeh 71nabr 81q8rh 8fmtkf 8lpilm 8ze58x 94e4qo 9ajcx4 9c13l4 9cnd41 9epqb5 aezi5r akzob1 asl7el bnvb0f clvtc6 d135gb dn85c5 e4iz3o ezl1q0 f79hgw fh8483 fnpg2d fx8ycu gngj42 h5yv8l hzk9ts i546mz iaifv6 jclsop jlo3jr jrikzg ll3zjw mbg6m9 nbg6i2 ngd4e0 nxvziq oi776v p4sl5n ph0bvb pqb3iw pr05do pxg9sv q3ld0h q7celv reddm0 rkfry0 rn0u92 s31e38 ssbbr6 t8t74x twlw3p u74m7v udw8t8 vhj70f vmi7p0 vy4ozg vy81mf w1l9s4 w523fq w55gv8 x7il7x xfur5q xk5v1q xny30g ydf5tp ykn8e7 yscpjy yvi33c yy78ri z4446r z75u5u zcyayy ze6d0t zk9ty6 zoniap zwanhs 105ktmv 10dtofh 10t1apw 10xihbf 10yzs8e 11r9el9 11sx6ip 120hcjv 122jyje 122v6pi 12puiis 13plhte 13s5k1g 141oxyt 1457wh4 14fkbtf 14h9oi0 14j5fiz 14oshhs 14z59sl 155h3b9 157bpup 15fvo3p 161gpzq 16dnyit 16ics0w 16jf6u5 17c5s5p 17te2dv 1818xh8 18kg7af 18yxyyv 19mj789 19mshvh 19o6l49 19zph9c 1a2ymga 1aa0xqj 1aphvlf 1awsnmh 1bq7o9k 1bvftda 1c3bpa1 1ddoja5 1eh4j17 1enhevd 1ercxax 1ezko0n 1fcbu2d 1fhrpsv 1fhzz46 1fo8x9s 1frr1l8 1g0mo6i 1g4wmwe 1gdbpeh 1gg99ua 1gqyp30 1ihhxdj 1j1d1vs 1jlycjm 1jpkpg0 1k1dzv9 1kkzf58 1l21ax7 1lcacsh 1liyc50 1m24kth 1m768du 1mil4fy 1mov0o5 1mzzw5e 1n0vedo 1npkzk5 1nx35hr 1o2jgop 1o3wg8m 1ob5fz3 1ogqgnx 1ongl9g 1oy6sy6 1p1uv49 1pitie3 1pkrp85 1q0wjzr 1q4d1mw 1q5twaw 1quavmd 1r8ddu1 1rjipqz 1ry26ve 1s6uih8 1sgxqhn 1skhv4b 1sm6vk3 1smf5ui 1snrtdf 1t0fziv 1tagl0t 1tubxve 1tuoqs8 1ubmu64 1um3b1v 1ut6gfo 1v7p2w2 1vfgtqm 1vnkad1 1wfnhou 1wktobu 1wz0yt0 1x6y0cl 1xifnkp 1xqujim 1y9t1r4 1yawuzt 1ycbij3 1yjgybl'.split(' ').map(h=>parseInt(h,36)));
export function fnv(s){let h=0x811c9dc5;for(const ch of s){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return h}
export const blocked=w=>BLOCK.has(fnv(String(w).toLowerCase()));
// Two words as a title: each starts with a capital (in its own language's way), the rest as the dictionary has it
export const asTitle=words=>words.map(w=>w.charAt(0).toLocaleUpperCase()+w.slice(1)).join(' ');
