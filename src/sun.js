// Sunrise and sunset, so the "Sunrise/sunset" theme can switch to dark at dusk and light at dawn.
//
// Where you are comes from src/location.js: your system's location, a city you typed, or (the default) an estimate from the time
// zone alone (guessLocation, below), which is close enough for a theme (sunrise/sunset move ~1 minute per ~0.25° of longitude).
// The maths is the NOAA solar-position approximation, good to a few minutes.

const RAD=Math.PI/180;

// Minutes after UTC midnight of sunrise and sunset for the day containing `date`, or {polar:'day'|'night'} near the poles.
export function sunTimes(date,lat,lon){
  const start=Date.UTC(date.getUTCFullYear(),0,0),N=Math.floor((date-start)/864e5);
  const g=2*Math.PI/365*(N-1);                                             // fractional year (radians)
  // equation of time (minutes): the sun runs a few minutes fast or slow of the clock over the year
  const eqt=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  // solar declination (radians): how far north/south of the equator the sun is today
  const decl=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  // hour angle at sunrise/sunset; 90.833 degrees accounts for atmospheric refraction and the sun's disc
  const cosH=Math.cos(90.833*RAD)/(Math.cos(lat*RAD)*Math.cos(decl))-Math.tan(lat*RAD)*Math.tan(decl);
  if(cosH>1)return {polar:'night'};                                        // sun never rises
  if(cosH<-1)return {polar:'day'};                                         // sun never sets
  const ha=Math.acos(cosH)/RAD;                                            // degrees; 4 minutes of time per degree
  return {rise:720-4*(lon+ha)-eqt,set:720-4*(lon-ha)-eqt};
}

// True between sunset and sunrise at this place and moment.
export function isNight(date,lat,lon){
  const t=sunTimes(date,lat,lon);
  if(t.polar)return t.polar==='night';
  const wrap=m=>((m%1440)+1440)%1440;                                      // sunrise can land on the "other" UTC day
  const rise=wrap(t.rise),set=wrap(t.set),now=date.getUTCHours()*60+date.getUTCMinutes()+date.getUTCSeconds()/60;
  const day=rise<set?(now>=rise&&now<set):(now>=rise||now<set);
  return !day;
}

// Where the main city of common time zones is [latitude, longitude]. A zone's UTC offset only tells us the longitude roughly, and says nothing
// about latitude or hemisphere: Sao Paulo and Lagos have no daylight saving, so they would look like northern-hemisphere places, and the
// dusk switch would land more than an hour off. Zone names fix that.
const ZONES={
'America/New_York':[40.7,-74],'America/Chicago':[41.9,-87.6],'America/Denver':[39.7,-105],'America/Phoenix':[33.4,-112],'America/Los_Angeles':[34,-118.2],
'America/Anchorage':[61.2,-149.9],'America/Toronto':[43.7,-79.4],'America/Vancouver':[49.3,-123.1],'America/Halifax':[44.6,-63.6],'America/Mexico_City':[19.4,-99.1],
'America/Havana':[23.1,-82.4],'America/Panama':[9,-79.5],'America/Bogota':[4.7,-74.1],'America/Caracas':[10.5,-66.9],'America/Lima':[-12,-77],
'America/Santiago':[-33.4,-70.6],'America/Sao_Paulo':[-23.5,-46.6],'America/Argentina/Buenos_Aires':[-34.6,-58.4],'Pacific/Honolulu':[21.3,-157.9],
'Europe/London':[51.5,-.1],'Europe/Dublin':[53.3,-6.3],'Europe/Lisbon':[38.7,-9.1],'Europe/Paris':[48.9,2.4],'Europe/Madrid':[40.4,-3.7],'Europe/Berlin':[52.5,13.4],
'Europe/Amsterdam':[52.4,4.9],'Europe/Rome':[41.9,12.5],'Europe/Vienna':[48.2,16.4],'Europe/Zurich':[47.4,8.5],'Europe/Warsaw':[52.2,21],'Europe/Stockholm':[59.3,18.1],
'Europe/Oslo':[59.9,10.8],'Europe/Helsinki':[60.2,24.9],'Europe/Athens':[38,23.7],'Europe/Istanbul':[41,29],'Europe/Kyiv':[50.5,30.5],'Europe/Kiev':[50.5,30.5],'Europe/Moscow':[55.8,37.6],
'Africa/Casablanca':[33.6,-7.6],'Africa/Lagos':[6.5,3.4],'Africa/Accra':[5.6,-.2],'Africa/Cairo':[30,31.2],'Africa/Addis_Ababa':[9,38.7],'Africa/Nairobi':[-1.3,36.8],'Africa/Johannesburg':[-26.2,28],
'Asia/Jerusalem':[31.8,35.2],'Asia/Riyadh':[24.7,46.7],'Asia/Tehran':[35.7,51.4],'Asia/Dubai':[25.2,55.3],'Asia/Kabul':[34.5,69.2],'Asia/Karachi':[24.9,67],'Asia/Tashkent':[41.3,69.2],
'Asia/Kolkata':[22.6,88.4],'Asia/Calcutta':[22.6,88.4],'Asia/Colombo':[6.9,79.9],'Asia/Kathmandu':[27.7,85.3],'Asia/Dhaka':[23.8,90.4],'Asia/Almaty':[43.2,76.9],'Asia/Bangkok':[13.8,100.5],
'Asia/Jakarta':[-6.2,106.8],'Asia/Ho_Chi_Minh':[10.8,106.7],'Asia/Saigon':[10.8,106.7],'Asia/Singapore':[1.35,103.8],'Asia/Hong_Kong':[22.3,114.2],'Asia/Shanghai':[31.2,121.5],
'Asia/Taipei':[25,121.5],'Asia/Manila':[14.6,121],'Asia/Seoul':[37.6,127],'Asia/Tokyo':[35.7,139.7],
'Australia/Perth':[-32,115.9],'Australia/Adelaide':[-34.9,138.6],'Australia/Brisbane':[-27.5,153],'Australia/Sydney':[-33.9,151.2],'Australia/Melbourne':[-37.8,145],
'Pacific/Auckland':[-36.8,174.8],'Pacific/Fiji':[-18.1,178.4]
};

// Estimate where the user is. First choice: the time zone's name (table above). Otherwise guess from the clock:
//  - longitude from the standard (non-daylight-saving) UTC offset: 15 degrees per hour
//  - hemisphere from daylight saving: southern zones are on DST in January, northern ones in July; with no DST we
//    assume north, where most people live. Latitude is a typical populated one for that hemisphere.
export function guessLocation(){
  let name='';try{name=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  if(ZONES[name])return {lat:ZONES[name][0],lon:ZONES[name][1]};
  const y=new Date().getFullYear(),jan=new Date(y,0,1).getTimezoneOffset(),jul=new Date(y,6,1).getTimezoneOffset();
  const std=Math.max(jan,jul);                                             // getTimezoneOffset is minutes WEST of UTC; DST makes it smaller
  return {lon:-std/4,lat:jan<jul?-34:38};
}
