// Small sentence patterns for chat. A shared form (dia, वह, ऊ)
// is evidence for a person, never for a particular gender. No profile inference.
const subjects={
 en:['She','He','They'],id:['Dia','Dia','Dia'],hi:['वह','वह','वह'],
 es:['Ella','Él','Esa persona'],de:['Sie','Er','Die Person'],ne:['ऊ','ऊ','ऊ']
};
const forms=[];
function pattern(en,id,hi,es,de,ne){
 forms.push({en,id,hi,es,de,ne});
}
pattern('','','','','','');
pattern('is here|is here|are here','ada di sini','यहाँ है','está aquí','ist hier','यहाँ छ');
pattern('is there|is there|are there','ada di sana','वहाँ है','está allí','ist dort','त्यहाँ छ');
pattern('is at home|is at home|are at home','di rumah','घर पर है','está en casa','ist zu Hause','घरमा छ');
pattern('is happy|is happy|are happy','senang','खुश है','está feliz','ist glücklich','खुसी छ');
pattern('is busy|is busy|are busy','sibuk','व्यस्त है','está ocupada|está ocupado|está ocupada','ist beschäftigt','व्यस्त छ');
pattern('is not here|is not here|are not here','tidak ada di sini','यहाँ नहीं है','no está aquí','ist nicht hier','यहाँ छैन');
pattern('is my friend|is my friend|are my friend','temanku','मेरी दोस्त है|मेरा दोस्त है','es mi amiga|es mi amigo','ist meine Freundin|ist mein Freund','मेरो साथी हो');
pattern('is a student|is a student|are a student','seorang pelajar','एक छात्रा है|एक छात्र है','es estudiante','ist Studentin|ist Student','विद्यार्थी हो');
pattern('is coming|is coming|are coming','sedang datang','आ रही है|आ रहा है','viene','kommt','आउँदै छ');
pattern('is coming tomorrow|is coming tomorrow|are coming tomorrow','datang besok','कल आ रही है|कल आ रहा है','viene mañana','kommt morgen','भोलि आउँदै छ');
pattern('will come tomorrow','akan datang besok','कल आएगी|कल आएगा','vendrá mañana','wird morgen kommen','भोलि आउनेछ');
pattern('is going home|is going home|are going home','sedang dalam perjalanan pulang','घर जा रही है|घर जा रहा है','va a casa','geht nach Hause','घर जाँदै छ');
pattern('is studying|is studying|are studying','sedang belajar','पढ़ाई कर रही है|पढ़ाई कर रहा है','está estudiando','lernt gerade','पढ्दै छ');
pattern('is learning English|is learning English|are learning English','sedang belajar bahasa Inggris','अंग्रेज़ी सीख रही है|अंग्रेज़ी सीख रहा है','está aprendiendo inglés','lernt Englisch','अङ्ग्रेजी सिक्दै छ');
pattern('is not coming|is not coming|are not coming','tidak akan datang','नहीं आ रही है|नहीं आ रहा है','no viene','kommt nicht','आउँदै छैन');
pattern('is sleeping|is sleeping|are sleeping','sedang tidur','सो रही है|सो रहा है','está durmiendo','schläft','सुतिरहेको छ');
pattern('works here|works here|work here','bekerja di sini','यहाँ काम करती है|यहाँ काम करता है','trabaja aquí','arbeitet hier','यहाँ काम गर्छ');
pattern('loves me|loves me|love me','mencintaiku','मुझसे प्यार करती है|मुझसे प्यार करता है','me quiere','liebt mich','मलाई माया गर्छ');
pattern('will not come today','tidak akan datang hari ini','आज नहीं आएगी|आज नहीं आएगा','no vendrá hoy','wird heute nicht kommen','आज आउनेछैन');

// "Di mana dia?" is singular but does not reveal gender.
const questions={
 en:['Where is she','Where is he','Where are they'],id:['Di mana dia'],hi:['वह कहाँ है'],
 es:['Dónde está ella','Dónde está él','Dónde está esa persona'],
 de:['Wo ist sie','Wo ist er','Wo ist die Person'],ne:['ऊ कहाँ छ']
};
const tables=new Map();
function render(row,lang,gender){
 const choices=row[lang].split('|');
 const rest=choices.length===1?choices[0]:choices[gender];
 if(rest===undefined)return;
 // A bare German "Sie" can also mean formal "you" or plural "they".
 if(!rest&&lang==='de'&&gender===2)return;
 return subjects[lang][gender]+(rest?' '+rest:'');
}
function sourceKey(input,lang){
 const value=input.trim().replace(/^[¿¡]/,'').toLowerCase().replace(/\s+/g,' ').replaceAll('’',"'");
 if(lang==='en')return value.replace(/^(she|he)'s /,'$1 is ').replace(/^(she|he) won't /,'$1 will not ');
 if(lang==='id')return value.replace(/^ia(?= |$)/,'dia').replace(/^dia (?:adalah )?(?:teman (?:saya|aku)|temanku)$/,'dia temanku')
  .replace(/^dia sedang sibuk$/,'dia sibuk').replace(/^dia ada di rumah$/,'dia di rumah');
 if(lang==='hi')return value.replace(/^वो(?= |$)/,'वह').replace(/^वह मेरी (?:सहेली|फ्रेंड) है$/,'वह मेरी दोस्त है');
 return value;
}
function table(lang){
 if(tables.has(lang))return tables.get(lang);
 const entries=new Map();
 for(const row of forms){
  const she=sourceKey(render(row,lang,0),lang),he=sourceKey(render(row,lang,1),lang);
  if(!entries.has(she))entries.set(she,{row,gender:she===he?2:0});
  if(!entries.has(he))entries.set(he,{row,gender:1});
 }
 for(const [i,q] of questions[lang].entries()){
  // English "they" can be plural. Leave it to the full sentence translator.
  if(i!==2)entries.set(sourceKey(q,lang),{gender:questions[lang].length===1?2:i});
 }
 tables.set(lang,entries);return entries;
}
export function subjectPhrase(input,from,to){
 const end=input.match(/[.?!।…]+$/u)?.[0]||'';
 const key=sourceKey(input.slice(0,input.length-end.length),from);
 if(from==='de'&&key==='sie')return;
 const match=table(from).get(key);
 if(!match)return;
 const value=match.row?render(match.row,to,match.gender):questions[to][match.gender]||questions[to][0];
 if(!value)return;
 const mark=to==='hi'||to==='ne'?end.replace(/^\.$/,'।'):end.replaceAll('।','.');
 return (to==='es'&&mark.endsWith('?')?'¿':'')+value+mark;
}

// Only adjust the subject of a single clause. Objects, names and quoted speech
// can describe entirely different people.
function subject(text,lang){
 if(lang==='en')return /^she\b/i.test(text)?'she':/^he\b/i.test(text)?'he':'';
 if(lang==='es')return /^ella\b/i.test(text)?'she':/^él\b/i.test(text)?'he':'';
 if(lang==='de'){
  if(/^er\b/i.test(text))return 'he';
  if(/^sie (?:ist|war|hat|wird|kann|will|muss|soll|kommt|geht|fährt|arbeitet|lernt|liebt|spielt|macht|schläft|wohnt|braucht|sagt|sagte|liest|mag|schreibt|wartet|möchte)\b/i.test(text))return 'she';
 }
 if(lang==='id'&&/^(dia|ia)\b/i.test(text)){
  if(/^(dia|ia) (?:adalah )?(?:(?:adik|kakak|saudara|anak) )?(?:perempuan|wanita|gadis|ibu|istri)\b/i.test(text))return 'she';
  if(/^(dia|ia) (?:adalah )?(?:(?:adik|kakak|saudara|anak) )?(?:laki-laki|pria|ayah|suami)\b/i.test(text))return 'he';
  return 'neutral';
 }
 if(lang==='hi'&&/^(वह|वो) /.test(text)&&!/(?: कि | और |[,;:])/.test(text)){
  const clause=text.replace(/[।.!?]+$/,'').trim();
  if(/ (?:रही|थी|गई|गयी|आयी|आई|करती|जाती|आती|चाहती|अच्छी|बहन|सहेली|छात्रा|[\p{L}\p{M}]+[ेए]गी)(?: है)?$/u.test(clause))return 'she';
  if(/ (?:रहा|था|गया|आया|करता|जाता|आता|चाहता|अच्छा|भाई|छात्र|[\p{L}\p{M}]+[ेए]गा)(?: है)?$/u.test(clause))return 'he';
  return 'neutral';
 }
 return '';
}
const plural={is:'are',was:'were',has:'have',does:'do',"doesn't":"don't","isn't":"aren't","wasn't":"weren't","hasn't":"haven't"};
function neutralEnglish(text){
 return text.replace(/^(?:she|he)(?:['’](ll|d|s))?\b/i,(word,ending)=>{
  if(ending==='ll'||ending==='d')return "They'"+ending;
  if(ending)return "That person's";
  const next=text.slice(word.length).match(/^ ([a-z']+)/i)?.[1]?.toLowerCase();
  if(!next||Object.hasOwn(plural,next)||/^(?:will|would|can|could|may|might|must|should|did|didn't|won't|can't|cannot|went|came|said|left|had|saw|told)$/.test(next))return 'They';
  return 'That person';
 }).replace(/^They ([a-z']+)/i,(full,verb)=>Object.hasOwn(plural,verb)?'They '+plural[verb]:full);
}
// A lost negative reverses the message. Reject clear polarity failures instead
// of sending the opposite. The caller can keep the original or use a phrase.
const negatives={
 en:/\b(?:not|never|cannot|no|nothing|nobody|neither|without)\b|n['’]t\b/i,
 id:/\b(?:tidak|tak|bukan|belum|jangan|tanpa|nggak|gak)\b/i,
 de:/\b(?:nicht|kein(?:e|em|en|er|es)?|nie|niemals|nichts|niemand|ohne)\b/i,
 es:/\b(?:no|nunca|jamás|nada|nadie|ningún|sin)\b/i,
 hi:/(?:^| )(?:नहीं|नही|मत|न|बिना|ना)(?= |[।.!?]|$)/u
};
function explicitNegative(s,lang){
 if(lang==='en')return /\b(?:do|does|did|is|are|will|can|could|would|should|have|has|was|were) not\b|\bcannot\b|n['’]t\b/i.test(s);
 if(lang==='id')return /\b(?:tidak|bukan|jangan)\b/i.test(s);
 if(lang==='hi')return /(?:^| )(?:नहीं|मत)(?: |[।.!?]|$)/u.test(s);
 if(lang==='de')return /\bnicht\b/i.test(s);
 if(lang==='es')return /\bno (?:puedo|puede|quiero|quiere|voy|va|viene|estoy|está|tengo|tiene)\b/i.test(s);
 return false;
}
export function keepMeaning(input,result,from,to){
 if(typeof result!=='string'||!result.trim())throw Error('Unavailable');
 if(negatives[to]&&explicitNegative(input,from)&&!negatives[to].test(result))throw Error('Missing negative');
 const who=subject(input,from);
 if(who&&to==='en'){
  if(who==='neutral'){
   const neutral=neutralEnglish(result);
   if(from==='id'&&/\bdia\b.*\bdia\b/i.test(input))
    return neutral.replace(/\b(that|said|says|thinks|because) (?:he|she)\b/gi,(_,lead)=>lead+' that person');
   return neutral;
  }
  const word=who==='she'?'She':'He';
  return result.replace(/^(?:he|she|it)\b/i,word).replace(/^(?:hes|shes)\b/i,word+"'s");
 }
 if(who==='she'||who==='he'){
  if(to==='de')return result.replace(/^(?:er|sie|es)\b/i,who==='she'?'Sie':'Er');
  if(to==='es')return result.replace(/^(?:él|ella)\b/i,who==='she'?'Ella':'Él');
  if(to==='hi'&&/^(?:वह|वो) /.test(result)&&!/(?: कि | और |[,;:])/.test(result)){
   const pairs=[['रही','रहा'],['गई','गया'],['आई','आया'],['करती','करता'],['चाहती','चाहता'],['आती','आता'],['जाती','जाता'],['करेगी','करेगा'],['आएगी','आएगा'],['जाएगी','जाएगा'],['थी','था']];
   for(const [f,m] of pairs){
    const old=who==='she'?m:f;
    result=result.replace(new RegExp(' '+old+'(?= (?:है|थी|था)[।.!?]*$|[।.!?]*$)','u'),' '+(who==='she'?f:m));
   }
  }
 }
 return result;
}
