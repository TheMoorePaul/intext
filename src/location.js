// Where you are, for the features that need it (today: the Daylight theme, which turns dark at sunset and light at sunrise).
// Chosen in ⋯ → Location…, one of three ways:
//   auto    your system says where you are (it asks your permission the first time)
//   manual  you type your city, state or province, and country; InText looks the place up once
//   tz      a typical spot in your time zone, worked out on this computer (the default: nothing is asked or sent)
// The setting and the coordinates stay on this computer (localStorage), rounded to a tenth of a degree (about 10 km): plenty for
// sunset times, and no more exact than it needs to be.
import {guessLocation} from './sun.js';

const KEY='fountain:location';
const round=x=>Math.round(x*10)/10;
export const MODES={auto:'Automatic',manual:'Manual',tz:'Time zone'};

// Where the writer is, for Daylight's sunset: Automatic, Manual or Time zone (the default, which asks for nothing)
export function locSetting(){
  try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&MODES[s.mode])return s}catch(e){}
  return {mode:'tz'};
}
export function saveLocSetting(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}

// The coordinates to use right now: the stored ones for Automatic and Manual (Automatic keeps its last answer, so it works offline
// and when the system says no on a later day), the time zone's otherwise.
export function currentLocation(){
  const s=locSetting();
  if(s.mode!=='tz'&&Number.isFinite(s.lat)&&Number.isFinite(s.lon))return {lat:s.lat,lon:s.lon};
  return guessLocation();
}
// A line saying where InText thinks you are, for the dialog
export function describe(s){
  if(s.mode==='tz'){let z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}return 'Using a typical spot in your time zone'+(z?' ('+z.replace(/_/g,' ')+')':'')+'.'}
  if(!Number.isFinite(s.lat))return '';
  return 'Using '+(s.label?s.label+' ':'')+'('+fmt(s.lat,'N','S')+', '+fmt(s.lon,'E','W')+').';
}
const fmt=(v,p,n)=>Math.abs(v).toFixed(1)+'° '+(v<0?n:p);

// Automatic: the system's location service, through the web view's standard geolocation. The first time, the system (or the
// web view) asks your permission. Errors say what happened in plain words.
export function fromSystem(){
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation)return reject(new Error('this system has no location service InText can use'));
    navigator.geolocation.getCurrentPosition(
      p=>resolve({lat:round(p.coords.latitude),lon:round(p.coords.longitude)}),
      e=>reject(new Error(e.code===1?'permission to use your location was turned down (you can allow it in your system’s privacy settings)':e.code===3?'your system took too long to answer':'your system couldn’t find your location')),
      {enableHighAccuracy:false,timeout:15000,maximumAge:6*3600*1000});           // city-level is enough; a few hours old is fine
  });
}

// Manual: look the place up with Open-Meteo's free geocoding service (no account or key; place data from GeoNames). Only the city
// name you typed is sent, once, when you press Save. Of the places with that name, the one in the country and state or province
// you gave wins; if you gave none, the biggest one.
const COUNTRY={usa:'us','united states of america':'us',america:'us',uk:'gb','united kingdom':'gb','great britain':'gb',england:'gb',scotland:'gb',wales:'gb'};
// Two-letter codes people write for a state or province (US, Canada, Australia), so "Portland, ME" finds Maine
const REGION={al:'alabama',ak:'alaska',az:'arizona',ar:'arkansas',ca:'california',co:'colorado',ct:'connecticut',de:'delaware',dc:'district of columbia',
  fl:'florida',ga:'georgia',hi:'hawaii',id:'idaho',il:'illinois',in:'indiana',ia:'iowa',ks:'kansas',ky:'kentucky',la:'louisiana',me:'maine',md:'maryland',
  ma:'massachusetts',mi:'michigan',mn:'minnesota',ms:'mississippi',mo:'missouri',mt:'montana',ne:'nebraska',nv:'nevada',nh:'new hampshire',nj:'new jersey',
  nm:'new mexico',ny:'new york',nc:'north carolina',nd:'north dakota',oh:'ohio',ok:'oklahoma',or:'oregon',pa:'pennsylvania',ri:'rhode island',
  sc:'south carolina',sd:'south dakota',tn:'tennessee',tx:'texas',ut:'utah',vt:'vermont',va:'virginia',wa:'washington',wv:'west virginia',wi:'wisconsin',
  wy:'wyoming',pr:'puerto rico',ab:'alberta',bc:'british columbia',mb:'manitoba',nb:'new brunswick',nl:'newfoundland and labrador',ns:'nova scotia',
  on:'ontario',pe:'prince edward island',qc:'quebec',sk:'saskatchewan',yt:'yukon',nt:'northwest territories',nu:'nunavut',
  nsw:'new south wales',vic:'victoria',qld:'queensland',tas:'tasmania',act:'australian capital territory'};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[.]/g,'').trim();
// Manual location: a city typed by the writer, looked up on Open-Meteo's free geocoder (no key, no account). get is fetch, or a
// stand-in in the tests.
export async function lookUp(city,region,country,get=fetch){
  const q=String(city||'').trim();
  if(!q)throw new Error('type your city first');
  let r;
  try{r=await get('https://geocoding-api.open-meteo.com/v1/search?count=20&language=en&format=json&name='+encodeURIComponent(q))}
  catch(e){throw new Error('the place search couldn’t be reached (are you online?)')}
  if(!r.ok)throw new Error('the place search didn’t answer ('+r.status+')');
  const list=((await r.json()).results||[]);
  const R0=norm(region),R=REGION[R0]||R0,C0=norm(country),C=COUNTRY[C0]||C0;
  const inCountry=p=>!C||norm(p.country)===C||norm(p.country_code)===C;
  const inRegion=p=>!R||norm(p.admin1)===R||norm(p.admin1).startsWith(R)||norm(p.admin2)===R;
  const pool=list.filter(inCountry);
  if(!pool.length)throw new Error(list.length?'no “'+q+'” found in '+country.trim():'no place called “'+q+'” was found');
  pool.sort((a,b)=>(inRegion(b)-inRegion(a))||((b.population||0)-(a.population||0)));
  const p=pool[0];
  return {lat:round(p.latitude),lon:round(p.longitude),label:[p.name,p.admin1,p.country].filter(Boolean).join(', ')};
}
