// Small offline phrase translator for devices without a system language model.
// Match complete phrases only. Unknown words must never result in a partial translation.
import {subjectPhrase} from './agreement.js';
const columns=['en','id','hi','de','es','ne'];
const common=[
 ['hello','halo','नमस्ते','hallo','hola','नमस्ते'],
 ['good morning','selamat pagi','सुप्रभात','guten Morgen','buenos días','शुभ प्रभात'],
 ['good evening','selamat malam','शुभ संध्या','guten Abend','buenas noches','शुभ सन्ध्या'],
 ['good night','selamat tidur','शुभ रात्रि','gute Nacht','buenas noches','शुभ रात्री'],
 ['how are you','apa kabar','कैसे हो','wie geht es dir','cómo estás','तिमीलाई कस्तो छ'],
 ["i'm fine",'aku baik-baik saja','मैं ठीक हूँ','mir geht es gut','estoy bien','म ठीक छु'],
 ['thank you','terima kasih','धन्यवाद','danke','gracias','धन्यवाद'],
 ["you're welcome",'sama-sama','कोई बात नहीं','gern geschehen','de nada','स्वागत छ'],
 ['see you tomorrow','sampai besok','कल मिलते हैं','bis morgen','hasta mañana','भोलि भेटौँला'],
 ['see you later','sampai nanti','बाद में मिलते हैं','bis später','hasta luego','पछि भेटौँला'],
 ['yes','iya','हाँ','ja','sí','हो'],
 ['no','tidak','नहीं','nein','no','होइन'],
 ['sorry','maaf','माफ़ करना','tut mir leid','lo siento','माफ गर'],
 ['please wait','tolong tunggu','कृपया रुको','bitte warte','por favor espera','कृपया पर्ख'],
 ['where are you','kamu di mana','तुम कहाँ हो','wo bist du','dónde estás','तिमी कहाँ छौ'],
 ['call me','telepon aku','मुझे कॉल करो','ruf mich an','llámame','मलाई फोन गर'],
 ['i love you','aku cinta kamu','मुझे तुमसे प्यार है','ich liebe dich','te quiero','म तिमीलाई माया गर्छु'],
 ['i miss you','aku kangen kamu','मुझे तुम्हारी याद आती है','ich vermisse dich','te extraño','मलाई तिम्रो याद आउँछ'],
 ['happy birthday','selamat ulang tahun','जन्मदिन मुबारक हो','alles Gute zum Geburtstag','feliz cumpleaños','जन्मदिनको शुभकामना'],
 ['good afternoon','selamat siang','नमस्कार','guten Tag','buenas tardes','शुभ दिउँसो'],
 ['what are you doing','kamu sedang apa','तुम क्या कर रहे हो','was machst du','qué haces','तिमी के गर्दै छौ'],
 ['what is your name','siapa namamu','तुम्हारा नाम क्या है','wie heißt du','cómo te llamas','तिम्रो नाम के हो'],
 ['where are you from','kamu berasal dari mana','तुम कहाँ से हो','woher kommst du','de dónde eres','तिमी कहाँबाट हौ'],
 ['how about you','bagaimana denganmu','और तुम','und du','y tú','अनि तिमी'],
 ['see you soon','sampai jumpa lagi','जल्द मिलते हैं','bis bald','hasta pronto','छिट्टै भेटौँला'],
 ['i am at home','aku di rumah','मैं घर पर हूँ','ich bin zu Hause','estoy en casa','म घरमा छु'],
 ['i am busy','aku sibuk','मैं व्यस्त हूँ','ich bin beschäftigt','estoy ocupado','म व्यस्त छु'],
 ['are you free','apakah kamu senggang','क्या तुम खाली हो','hast du Zeit','estás libre','तिमी फुर्सदमा छौ'],
 ['can we meet tomorrow','bisakah kita bertemu besok','क्या हम कल मिल सकते हैं','können wir uns morgen treffen','podemos vernos mañana','के हामी भोलि भेट्न सक्छौँ'],
 ['have you eaten','kamu sudah makan','क्या तुमने खाना खाया','hast du schon gegessen','ya comiste','खाना खायौ'],
 ['i understand','aku mengerti','मैं समझ गया','ich verstehe','entiendo','मैले बुझेँ'],
 ["i don't understand",'aku tidak mengerti','मुझे समझ नहीं आया','ich verstehe nicht','no entiendo','मैले बुझिनँ'],
 ['can you help me','bisakah kamu membantuku','क्या तुम मेरी मदद कर सकते हो','kannst du mir helfen','puedes ayudarme','के तिमी मलाई मद्दत गर्न सक्छौ'],
 ['wait for me','tunggu aku','मेरा इंतज़ार करो','warte auf mich','espérame','मलाई पर्ख'],
 ['i will call you later','aku akan meneleponmu nanti','मैं बाद में फोन करूँगा','ich rufe dich später an','te llamaré más tarde','म पछि फोन गर्छु'],
 ['take care','jaga diri','अपना ख्याल रखना','pass auf dich auf','cuídate','आफ्नो ख्याल राख'],
 ['are you at home','kamu di rumah','क्या तुम घर पर हो','bist du zu Hause','estás en casa','तिमी घरमा छौ'],
 ['how was your day','gimana harimu','तुम्हारा दिन कैसा रहा','wie war dein Tag','cómo te fue hoy','तिम्रो दिन कस्तो भयो'],
 ['where should we meet','kita ketemu di mana','हम कहाँ मिलें','wo treffen wir uns','dónde quedamos','हामी कहाँ भेटौँ'],
 ['when are you free','kapan kamu senggang','तुम कब खाली हो','wann hast du Zeit','cuándo tienes tiempo','तिमी कहिले फुर्सदमा हुन्छौ'],
 ['i need help','aku butuh bantuan','मुझे मदद चाहिए','ich brauche Hilfe','necesito ayuda','मलाई मद्दत चाहिन्छ'],
 ['i am hungry','aku lapar','मुझे भूख लगी है','ich habe Hunger','tengo hambre','मलाई भोक लागेको छ'],
 ['i am sleepy','aku ngantuk','मुझे नींद आ रही है','ich bin müde','tengo sueño','मलाई निद्रा लागेको छ'],
 ['i am in class','aku di kelas','मैं क्लास में हूँ','ich bin im Unterricht','estoy en clase','म कक्षामा छु'],
 ['i am on my way','aku lagi di jalan','मैं रास्ते में हूँ','ich bin unterwegs','estoy de camino','म बाटोमा छु'],
 ['i am here','aku di sini','मैं यहाँ हूँ','ich bin hier','estoy aquí','म यहाँ छु'],
 ['talk to you later','ngobrol lagi nanti','बाद में बात करते हैं','wir reden später','hablamos luego','पछि कुरा गरौँला'],
 ['send me the photo','kirim fotonya ke aku','मुझे फोटो भेजो','schick mir das Foto','mándame la foto','मलाई फोटो पठाऊ'],
 ['i have a question','aku punya pertanyaan','मेरा एक सवाल है','ich habe eine Frage','tengo una pregunta','मेरो एउटा प्रश्न छ'],
 ['what happened','apa yang terjadi','क्या हुआ','was ist passiert','qué pasó','के भयो'],
 ['are you okay','kamu baik-baik saja','तुम ठीक हो','geht es dir gut','estás bien','तिमी ठीक छौ'],
 ["i don't know",'aku tidak tahu','मुझे नहीं पता','ich weiß es nicht','no sé','मलाई थाहा छैन'],
 ['good luck','semoga berhasil','शुभकामनाएँ','viel Glück','buena suerte','शुभकामना']
];
const chat=[
 ['hello there','halo di sana'],['how is it going','bagaimana kabarmu'],['what do you mean','apa maksudmu'],
 ['good to see you','senang melihatmu'],['can we be friends','bisakah kita berteman'],['thank you very much','terima kasih banyak'],
 ['i like this','aku suka ini'],['i love this','aku suka sekali ini'],['i love Indonesia','aku cinta Indonesia'],
 ['i am from India','aku berasal dari India'],['i am from Indonesia','aku berasal dari Indonesia'],
 ['how was your exam','bagaimana ujianmu'],['where do you live','kamu tinggal di mana'],
 ['do you speak English','apakah kamu bisa berbahasa Inggris'],['do you speak Indonesian','apakah kamu bisa berbahasa Indonesia'],
 ['i am learning Indonesian','aku sedang belajar bahasa Indonesia'],['i am learning English','aku sedang belajar bahasa Inggris'],
 ['can we meet','bisakah kita bertemu'],['i am good','aku baik-baik saja'],['i am fine thank you','aku baik-baik saja terima kasih'],
 ['how are you today','apa kabarmu hari ini'],['where are you right now','kamu di mana sekarang'],
 ['can you call me when you are free','bisakah kamu meneleponku saat kamu senggang'],
 ["can you call me when you're free",'bisa telepon aku saat kamu senggang'],
 ['let\'s study together tomorrow','besok kita belajar bareng yuk'],['how about you','bagaimana denganmu'],
 ["what's up",'ada apa'],['what are you doing','kamu sedang apa'],['what happened','apa yang terjadi'],
 ['what is your name','siapa namamu'],['where are you from','kamu berasal dari mana'],
 ['how old are you','berapa umurmu'],['nice to meet you','senang bertemu denganmu'],
 ['good afternoon','selamat siang'],['sweet dreams','mimpi indah'],['take care','jaga diri'],
 ['thank you so much','terima kasih banyak'],['no problem','tidak masalah'],['of course','tentu saja'],
 ['okay','oke'],['maybe','mungkin'],['really','benarkah'],['me too','aku juga'],
 ['sounds good','kedengarannya bagus'],['i agree','aku setuju'],['i know','aku tahu'],
 ["i don't know",'aku tidak tahu'],['i understand','aku mengerti'],["i don't understand",'aku tidak mengerti'],
 ["i'm sorry",'aku minta maaf'],["don't worry",'jangan khawatir'],['are you okay','kamu baik-baik saja'],
 ['i love you too','aku juga cinta kamu'],['i miss you too','aku juga kangen kamu'],
 ['i like you','aku suka kamu'],['i need you','aku membutuhkanmu'],['i am here for you','aku ada untukmu'],
 ['you are amazing','kamu luar biasa'],['you are beautiful','kamu cantik'],['i am proud of you','aku bangga padamu'],
 ['i need help','aku butuh bantuan'],['can you help me','bisakah kamu membantuku'],
 ['can we talk','bisakah kita bicara'],['can i call you','bolehkah aku meneleponmu'],
 ['can you call me','bisakah kamu meneleponku'],['call me back','telepon aku kembali'],
 ['text me','kirim pesan kepadaku'],['wait for me','tunggu aku'],['let me know','beri tahu aku'],
 ["i'm on my way",'aku sedang dalam perjalanan'],['i will be late','aku akan terlambat'],
 ['when will you arrive','kapan kamu akan tiba'],['what time is it','sekarang jam berapa'],
 ['what time is class','kelas jam berapa'],['is there class tomorrow','besok ada kelas'],
 ['when is the deadline','kapan tenggat waktunya'],['have you eaten','kamu sudah makan'],
 ["let's go",'ayo pergi'],["let's meet",'ayo bertemu'],["let's play",'ayo bermain'],
 ['get well soon','semoga lekas sembuh'],['congratulations','selamat'],['good job','kerja bagus'],
 ['happy new year','selamat tahun baru'],['bye','sampai jumpa'],['hello everyone','halo semuanya'],
 ['hello my friend','halo temanku'],['hello how are you','halo apa kabar'],['this is a test','ini adalah tes'],
 ['how was your day','bagaimana harimu'],['are you there','kamu di sana'],['are you coming','kamu akan datang'],
 ['i am waiting for you','aku sedang menunggumu'],['i will call you','aku akan meneleponmu'],
 ['i will text you','aku akan mengirim pesan kepadamu'],['can you hear me','kamu bisa mendengarku'],
 ['can you see me','kamu bisa melihatku'],['the network is slow','jaringannya lambat'],
 ['my phone is about to die','baterai ponselku hampir habis'],['i am coming','aku sedang menuju ke sana']
];
const states=[
 ['busy','sibuk'],['free','senggang'],['ready','siap'],['hungry','lapar'],['thirsty','haus'],
 ['happy','senang'],['sad','sedih'],['okay','baik-baik saja'],['sick','sakit'],['angry','marah'],
 ['tired','lelah'],['sleepy','mengantuk'],['late','terlambat'],['here','di sini'],['online','online'],
 ['at home','di rumah'],['at school','di sekolah'],['at college','di kampus'],['in class','di kelas'],
 ['at work','di tempat kerja'],['at the library','di perpustakaan'],['at the station','di stasiun'],
 ['at the hostel','di asrama'],['studying','sedang belajar'],['working','sedang bekerja'],
 ['playing','sedang bermain'],['sleeping','sedang tidur'],['eating','sedang makan'],['waiting','sedang menunggu']
];
for(const [en,id] of states){
 chat.push(['i am '+en,'aku '+id],['are you '+en,'apakah kamu '+id],['we are '+en,'kami '+id]);
}
for(const [en,id] of [['notes','catatan'],['the link','tautan'],['the file','berkas'],['the photo','foto'],['the address','alamat'],['your location','lokasimu'],['the schedule','jadwal'],['the assignment','tugas']]){
 chat.push(['send me '+en,'kirimkan '+id+' kepadaku'],['can you send me '+en,'bisakah kamu mengirimkan '+id+' kepadaku']);
}
// One-way phrases whose reverse would otherwise assign a gender or an age.
const oneWay={
 iden:[
  ['dia mencintainya','they love them'],['dia menyukainya','they like them'],
  ['dia guru saya','they are my teacher'],['dia guru aku','they are my teacher'],
  ['aku kangen dia','I miss them'],['aku merindukan dia','I miss them'],
  ['aku suka dia','I like them'],['aku mencintai dia','I love them'],
  ['dia sedang menunggumu','they are waiting for you'],['dia sedang menunggu','they are waiting'],
  ['dia belum datang',"they haven't arrived yet"],['dia tidak datang',"they didn't come"]
 ],
 enid:[['she is my sister','dia saudara perempuan saya'],['he is my brother','dia saudara laki-laki saya']],
 enhi:[
  ['she likes him','वह उसे पसंद करती है'],['he likes her','वह उसे पसंद करता है'],
  ['she likes her','वह उसे पसंद करती है'],['he likes him','वह उसे पसंद करता है'],
  ['she is my sister','वह मेरी बहन है'],['he is my brother','वह मेरा भाई है']
 ],
 enes:[['he likes her','a él le gusta ella'],['she likes him','a ella le gusta él']],
 hien:[['वह मेरी बहन है','she is my sister'],['वह मेरा भाई है','he is my brother']]
};
const times=[['now','sekarang'],['today','hari ini'],['tonight','malam ini'],['tomorrow','besok'],['later','nanti'],
 ['tomorrow morning','besok pagi'],['this evening','sore ini'],['after class','setelah kelas'],['this weekend','akhir pekan ini']];
// Match whole conversational phrases, avoiding guesses about individual names.
const hindiChat=[
 [/^(?:tum |aap )?kaise ho$/,'कैसे हो'],
 [/^(?:tum )?kya (?:kar|kr) (?:rahe|rhe) ho$/,'तुम क्या कर रहे हो'],
 [/^(?:tum )?kya (?:kar|kr) (?:rahi|rhi) ho$/,'तुम क्या कर रही हो'],
 [/^(?:vo|woh|wo|vah) meri (?:dost|friend|saheli) (?:hai|h)$/,'वह मेरी दोस्त है'],
 [/^(?:vo|woh|wo|vah) mera (?:dost|friend) (?:hai|h)$/,'वह मेरा दोस्त है'],
 [/^(?:vo|woh|wo|vah) (?:aa|a) (?:rahi|rhi) (?:hai|h)$/,'वह आ रही है'],
 [/^(?:vo|woh|wo|vah) (?:aa|a) (?:raha|rha) (?:hai|h)$/,'वह आ रहा है'],
 [/^(?:tum )?(?:kahan|kaha|kha) ho$/,'तुम कहाँ हो'],
 [/^(?:main |mai )?(?:theek|thik) (?:hu|hun|hoon)$/,'मैं ठीक हूँ'],
 [/^kal milte (?:hai|hain|h)$/,'कल मिलते हैं'],
 [/^(?:mujhe )?(?:call|phone) karo$/,'मुझे कॉल करो'],
 [/^(?:shukriya|dhanyavaad|dhanyawad)$/,'धन्यवाद'],
 [/^(?:khana khaya|khaana khaaya)$/,'क्या तुमने खाना खाया'],
 [/^(?:tum )?th(?:ee|i)k ho$/,'तुम ठीक हो'],
 [/^kya (?:hua|huwa)$/,'क्या हुआ'],
 [/^(?:mujhe|mujhey) (?:nahi|nhi|nahin) (?:pata|pta)$/,'मुझे नहीं पता'],
 [/^mujhe (?:bhukh|bhookh) lagi (?:hai|h)$/,'मुझे भूख लगी है'],
 [/^baad (?:mein|me) baat karte (?:hain|hai|h)$/,'बाद में बात करते हैं'],
 [/^(?:hum )?(?:kahan|kaha) mile(?:n)?$/,'हम कहाँ मिलें'],
 [/^mera intezar karo$/,'मेरा इंतज़ार करो'],
 [/^apna (?:khayal|khyal) rakhna$/,'अपना ख्याल रखना'],
 [/^(?:mai|main) ghar (?:pe|par) (?:hu|hun|hoon)$/,'मैं घर पर हूँ']
];
const nepaliChat=[
 [/^(?:timi )?ka(?:ha|ta) (?:chhau|chau|chou|xau)$/,'तिमी कहाँ छौ'],
 [/^(?:timi )?ke? gardai (?:chhau|chau|chou|xau)$/,'तिमी के गर्दै छौ'],
 [/^(?:timi )?kasto (?:chhau|chau|chou|xau)$/,'तिमीलाई कस्तो छ'],
 [/^ma (?:thik|theek|sanchai) (?:chu|chhu|xu)$/,'म ठीक छु'],
 [/^ma gharma (?:chu|chhu|xu)$/,'म घरमा छु'],
 [/^ma batoma (?:chu|chhu|xu)$/,'म बाटोमा छु'],
 [/^khana khay(?:au|ou)$/,'खाना खायौ'],
 [/^(?:ke|k) bhayo$/,'के भयो'],
 [/^malai thaha (?:chaina|chhaina|xaina)$/,'मलाई थाहा छैन'],
 [/^bholi bhet(?:aula|au|amla)$/,'भोलि भेटौँला'],
 [/^pachhi kura garaula$/,'पछि कुरा गरौँला']
];
export function conversational(text,lang){
 if(lang==='ne')return text.replace(/^([a-z]+(?:[ \t]+[a-z]+)*)(?=[.!?…]*$)/i,s=>{
  const key=s.toLowerCase().replace(/\s+/g,' ');
  return nepaliChat.find(([pattern])=>pattern.test(key))?.[1]||s;
 });
 if(lang==='hi')return text.replace(/[a-z]+(?:[ \t]+[a-z]+)*/gi,s=>{
  const key=s.toLowerCase().replace(/\s+/g,' ');
  return hindiChat.find(([pattern])=>pattern.test(key))?.[1]||s;
 });
 if(lang==='en')return text.replace(/\bhow r u\b/gi,'how are you').replace(/\bwru\b/gi,'where are you')
  .replace(/\bwyd\b/gi,'what are you doing').replace(/\bidk\b/gi,"I don't know")
  .replace(/\b(?:pls|plz)\b/gi,'please').replace(/\b(?:thx|tysm)\b/gi,s=>s.length===3?'thanks':'thank you so much')
  .replace(/\bur\b(?= (?:free|coming|going|doing|ready|here)\b)/gi,"you're")
  .replace(/\bu\b(?=\s|[?!.]|$)/g,'you').replace(/\brn\b/g,'right now');
 if(lang==='id')return text.replace(/\b(?:kamu |km |kmu )?(?:lagi |lg )?ngapain\b/gi,'kamu sedang apa')
  .replace(/\bkmu\b|\bkm\b(?=\s+(?:dmn|dmna|di|dimana|lagi|lg|mau|udah|sudah|bisa|apa|sedang)\b)/gi,'kamu')
  .replace(/\b(?:dmn|dimana|dmna)\b/gi,'di mana').replace(/\b(?:gk|ga|gak|ngga|nggak)\b/gi,'tidak')
  .replace(/\btau\b/g,'tahu').replace(/\blg\b/g,'sedang').replace(/\b(?:udh|udah|sdh)\b/gi,'sudah').replace(/\bblm\b/gi,'belum')
  .replace(/\botw\b/gi,'sedang dalam perjalanan').replace(/\bgimana\b/gi,'bagaimana')
  .replace(/\bmakasih(?: banyak)? ya\b/gi,s=>/banyak/i.test(s)?'terima kasih banyak':'terima kasih');
 return text;
}
function normalize(s,lang){
 s=s.toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ').trim();
 if(lang==='en')return s.replace(/^i do not know$/,"i don't know").replace(/^(hi+|hey+|hello+)\b/,'hello').replace(/^(?:i'm|im) /,'i am ').replace(/^u\b/,'you')
  .replace(/^how r u\b/,'how are you').replace(/^thanks$/,'thank you').replace(/^ok$/,'okay')
  .replace(/^what's your name$/,'what is your name').replace(/^where r u$/,'where are you')
  .replace(/^what are you up to$/,'what are you doing').replace(/^how's your day$/,'how was your day');
 if(lang==='id')return s.replace(/^(hai|hallo|hi)\b/,'halo').replace(/\bsaya\b/g,'aku').replace(/\banda\b/g,'kamu')
  .replace(/\b(gak|nggak|ga)\b/g,'tidak').replace(/\bdimana\b/g,'di mana').replace(/^di mana kamu$/,'kamu di mana')
  .replace(/^(makasih|terimakasih)$/,'terima kasih').replace(/^(lagi apa|kamu lagi apa|apa yang kamu lakukan)$/,'kamu sedang apa')
  .replace(/^(?:apa kabarmu|bagaimana kabarnya)$/,'apa kabar').replace(/^aku sayang kamu$/,'aku cinta kamu');
 return s;
}
export function phraseEngine({from,to}){
 const a=columns.indexOf(from),b=columns.indexOf(to);
 if(a<0||b<0||a===b)return null;
 const table=new Map((oneWay[from+to]||[]).map(([key,value])=>[normalize(key,from),value])),pair=a<2&&b<2;
 for(const row of pair?[...common,...chat,...times]:common){
  const key=normalize(row[a],from);if(!table.has(key))table.set(key,row[b]);
 }
 function lookup(input){
  const natural=conversational(input,from);
  const subject=subjectPhrase(natural,from,to);
  if(subject)return subject;
  const key=normalize(natural,from);
  let out=table.get(key==='तुम क्या कर रही हो'?'तुम क्या कर रहे हो':key);
  if(pair&&!out){
   for(const time of times){
    if(!key.endsWith(' '+time[a]))continue;
    const prefix=table.get(key.slice(0,-time[a].length-1));
    if(prefix){out=prefix+' '+time[b];break}
   }
   if(from==='id'&&!out)out=table.get('apakah '+key);
   if(!out){
    const timed=key.match(from==='en'?/^(.*) at (\d{1,2})(?::(\d{2}))?(?: (am|pm))?$/:/^(.*) (?:jam|pukul) (\d{1,2})(?:[.:](\d{2}))?$/);
    if(timed){
     const prefix=table.get(timed[1]),minutes=timed[3]||'00',am=timed[4];
     let hour=Number(timed[2]);
     if(!prefix||hour>23||Number(minutes)>59||am&&(hour<1||hour>12))throw Error('Invalid time');
     if(am)hour=hour%12+(am==='pm'?12:0);
     out=prefix+(from==='en'?' pukul ':' at ')+String(hour).padStart(2,'0')+':'+minutes;
    }
   }
  }
  if(!out)throw Error('Unknown phrase');
  return out[0].toUpperCase()+out.slice(1);
 }
 return {limited:true,translate(text){
  const reviewed=slangText(text,from,to);
  if(reviewed)return reviewed;
  if(/\d/.test(text.replace(/⟦\d+⟧/gu,''))){
   const plain=text.replace(/[?!.]+$/,'');
   const out=lookup(plain);
   return out+text.slice(plain.length);
  }
  return text.replace(/\p{L}[\p{L}\p{M}]*(?:[’'\- \t]+[\p{L}\p{M}]+)*/gu,lookup);
 }};
}

// Prefer everyday wording for complete chat phrases. Keep earlier forms as
// input aliases, so older clients and people typing formally still work.
const everyday=[
 ['Can we talk','Bisa ngobrol','बात करें','Können wir reden','¿Podemos hablar','कुरा गरौँ'],
 ['Can you help me','Bisa bantu aku','मेरी मदद कर सकते हो','Kannst du mir helfen','¿Me ayudas','मलाई मद्दत गर्न सक्छौ'],
 ['Can I call you','Aku boleh telepon kamu','कॉल करूँ','Kann ich dich anrufen','¿Te puedo llamar','फोन गरूँ'],
 ['Can you call me','Bisa telepon aku','मुझे कॉल कर सकते हो','Kannst du mich anrufen','¿Me llamas','मलाई फोन गर्न सक्छौ'],
 ['Can we meet','Bisa ketemu','मिल सकते हैं','Können wir uns treffen','¿Nos vemos','भेट्न सक्छौँ'],
 ['Let me know','Kasih tahu aku','मुझे बता देना','Sag mir Bescheid','Avísame','मलाई भन है'],
 ['Text me','Chat aku','मुझे मैसेज करना','Schreib mir','Escríbeme','मलाई मेसेज गर'],
 ['Wait a sec','Tunggu sebentar','एक सेकंड रुको','Warte kurz','Un segundo','एकछिन पर्ख'],
 ['No worries','Nggak apa-apa','कोई बात नहीं','Kein Problem','No pasa nada','केही छैन'],
 ['See you soon','Sampai ketemu lagi','जल्द मिलते हैं','Bis bald','Nos vemos pronto','छिट्टै भेटौँला'],
 ['Get well soon','Cepat sembuh ya','जल्दी ठीक हो जाओ','Gute Besserung','Que te mejores','छिट्टै निको होऊ'],
 ['Thanks a lot','Makasih banyak','बहुत शुक्रिया','Vielen Dank','Muchas gracias','धेरै धन्यवाद']
];
const informal=[
 ["I'm on my way",'Aku lagi di jalan'],["I'll be late",'Aku bakal telat'],
 ["I'll text you",'Nanti aku chat kamu'],["I'll call you",'Nanti aku telepon kamu'],
 ["I'm tired",'Aku capek'],["I'm sleepy",'Aku ngantuk'],["I'm busy",'Aku lagi sibuk'],
 ["I'm studying",'Aku lagi belajar'],["I'm working",'Aku lagi kerja'],
 ["What's up",'Ada apa'],["How about you",'Kalau kamu gimana'],
 ['Really','Serius'],['I need you','Aku butuh kamu'],['I get it','Aku paham'],
 ['Call me back','Telepon aku balik'],['Nice to meet you','Senang kenal kamu'],
 ['Thanks','Makasih'],['No problem','Nggak masalah'],["Don't worry",'Jangan khawatir'],
 ['My phone is about to die','Baterai HP-ku hampir habis']
];
const casualTables=new Map();
function casualKey(text,lang){
 return normalize(text.replace(/^¿/,''),lang).replace(/^i will /,"i'll ").replace(/^i am /,"i'm ");
}
export function everydayText(text,from,to){
 const a=columns.indexOf(from),b=columns.indexOf(to);
 const pair=from+to;
 if(!casualTables.has(pair)){
  const table=new Map();
  for(const row of [...everyday,...informal]){
   if(!row[a]||!row[b])continue;
   table.set(casualKey(row[a],from),row[b]);
  }
  casualTables.set(pair,table);
 }
 const marks=text.match(/[?!.।…]+$/u)?.[0]||'';
 const value=casualTables.get(pair).get(casualKey(text.slice(0,text.length-marks.length),from));
 if(!value)return;
 return (marks.includes('?')?value:value.replace(/^¿/,''))+
  (to==='hi'||to==='ne'?marks.replace(/^\.$/,'।'):marks.replaceAll('।','.'));
}
// Complete, case-sensitive sentences only. No global replacements of words
// that could instead be names, quotes, negatives or parts of another clause.
export const chatPairs={
 hi:[
  ['मुझे इस समय काम है','मुझे अभी काम है'],
  ['कृपया थोड़ी देर प्रतीक्षा करें','थोड़ा इंतज़ार करें, प्लीज़'],
  ['मुझे यह पसंद है','मुझे ये पसंद है'],
  ['यह बहुत अच्छा है','ये बहुत अच्छा है'],
  ['धन्यवाद','शुक्रिया'],
  ['मुझे भोजन करना है','मुझे खाना खाना है'],
  ['मैं घर पहुँच चुकी हूँ','मैं घर पहुँच गई हूँ'],
  ['तुम्हारा दिन कैसा व्यतीत हुआ','तुम्हारा दिन कैसा गया'],
  ['मुझे बहुत प्रसन्नता हुई','मुझे बहुत खुशी हुई'],
  ['मुझे आपकी सहायता चाहिए','मुझे आपकी मदद चाहिए'],
  ['मैं अभी व्यस्त हूँ','मैं अभी बिज़ी हूँ'],
  ['मुझे थोड़ी सहायता चाहिए','मुझे थोड़ी मदद चाहिए'],
  ['मुझे इस समय भूख लगी है','मुझे अभी भूख लगी है'],
  ['क्या हम कल भेंट कर सकते हैं','क्या हम कल मिल सकते हैं'],
  ['मुझे यह बहुत पसंद है','मुझे ये बहुत पसंद है']
 ],
 en:[
  ['I am on my way',"I'm on my way"],
  ['I will call you later',"I'll call you later"],
  ['We are almost there',"We're almost there"],
  ['That is great',"That's great"],
  ['I have just arrived',"I've just arrived"],
  ['Let us meet tomorrow',"Let's meet tomorrow"],
  ['Thank you so much','Thanks so much'],
  ['I would love to',"I'd love to"],
  ['How is it going',"How's it going"],
  ['You are welcome',"You're welcome"],
  ['I am tired',"I'm tired"],['I am here',"I'm here"],['I am ready',"I'm ready"],
  ['I will be there',"I'll be there"],['I will text you',"I'll text you"],
  ['I am going home',"I'm going home"],['We will see',"We'll see"],['It is getting late',"It's getting late"]
 ],
 id:[
  ['Saya sedang belajar','Aku lagi belajar'],
  ['Saya dalam perjalanan','Aku di jalan'],
  ['Saya sudah sampai','Aku sudah sampai'],
  ['Terima kasih banyak','Makasih banyak'],
  ['Saya lelah','Aku capek'],
  ['Bisakah kamu membantu saya','Bisa bantu aku'],
  ['Saya sedang bekerja','Aku lagi kerja'],
  ['Apa yang sedang kamu lakukan','Kamu lagi ngapain'],
  ['Saya ingin makan','Aku mau makan'],
  ['Saya akan menelepon kamu nanti','Nanti aku telepon kamu'],
  ['Saya sedang dalam perjalanan','Aku lagi di jalan'],['Saya sedang sibuk','Aku lagi sibuk'],
  ['Saya mengerti','Aku paham'],['Saya sudah di rumah','Aku sudah di rumah'],
  ['Saya sangat lelah','Aku capek banget'],['Saya juga','Aku juga']
 ],
 de:[
  ['Ich habe Zeit','Ich hab Zeit'],
  ['Wie geht es dir','Wie geht’s dir'],
  ['Ich komme gleich','Ich komm gleich'],
  ['Ich rufe dich später an','Ich ruf dich später an'],
  ['Das ist in Ordnung','Das ist okay'],
  ['Ich bin gerade unterwegs','Ich bin grad unterwegs'],
  ['Ich freue mich darauf','Ich freu mich drauf'],
  ['Ich schreibe dir morgen','Ich schreib dir morgen'],
  ['Ich gehe jetzt nach Hause','Ich geh jetzt nach Hause'],
  ['Ich schicke dir das gleich','Ich schick dir das gleich'],
  ['Ich habe Hunger','Ich hab Hunger'],['Ich habe Durst','Ich hab Durst'],
  ['Ich komme später','Ich komm später'],['Ich bin gerade zu Hause','Ich bin grad zu Hause'],
  ['Ich melde mich später','Ich meld mich später']
 ],
 es:[
  ['¿Cómo te encuentras','¿Cómo estás'],
  ['¿Qué estás haciendo','¿Qué andas haciendo'],
  ['Estoy de camino','Voy de camino'],
  ['De acuerdo','Vale'],
  ['En este momento estoy en casa','Ahora estoy en casa'],
  ['Te llamaré más tarde','Te llamo más tarde'],
  ['¿Puedes ayudarme','¿Me puedes ayudar'],
  ['Nos veremos mañana','Nos vemos mañana'],
  ['¿Te gustaría venir','¿Te apetece venir'],
  ['Por supuesto que sí','Claro que sí'],
  ['Te escribiré mañana','Te escribo mañana'],['Enseguida regreso','Vuelvo enseguida'],
  ['En este momento estoy trabajando','Ahora estoy trabajando'],['Nos veremos luego','Nos vemos luego'],
  ['¿Todo está bien','¿Todo bien']
 ]
};
const chatForms=new Map(Object.entries(chatPairs).map(([lang,rows])=>[lang,new Map(rows)]));
export function chatWording(text,lang){
 const match=/^([^.!?।…\r\n]+)([.!?।…]*)$/u.exec(text);
 if(!match)return text;
 const [,line,marks]=match;
 // These slots are protected by sentences(). Never substitute their contents.
 if(lang==='id'&&line==='Harap beri tahu ⟦0⟧ untuk mengirimkan tautan ⟦1⟧ sebelum ⟦2⟧')
  return 'Tolong beri tahu ⟦0⟧ untuk kirim link ⟦1⟧ sebelum ⟦2⟧'+marks;
 if(lang==='id'&&line==='Harap beri tahu ⟦0⟧ untuk memeriksa tautan ⟦1⟧ sebelum kelas')
  return 'Tolong beri tahu ⟦0⟧ untuk cek link ⟦1⟧ sebelum kelas'+marks;
 const value=chatForms.get(lang)?.get(line);
 return value?value+marks:text;
}

// Whole-message chat vocabulary. The first form is the output. Additional
// spellings (including Roman Hindi) are input aliases, never substitutions
// inside a sentence. Columns follow en, id, hi, de, es.
const slang=[
 ['You can do it|you got this|you’ve got this','Semangat|semangat ya','तुमसे हो जाएगा|tumse ho jayega|tum kar sakte ho|tum kar sakti ho|हिम्मत रखो|himmat rakho','Du schaffst das|du packst das','Tú puedes|tu puedes|ánimo|animo'],
 ['Awesome|amazing|so cool','Mantap|mantul|keren|keren banget','कमाल है|kamal hai|kamaal hai|mast|मस्त|badhiya|badiya|बढ़िया','Super|mega|klasse','Genial|qué guay|que guay|buenísimo'],
 ['Ex-partner','Mantan','एक्स पार्टनर|ex partner','Ex-Partner','Expareja'],
 ['Take it easy|relax|chill','Santai|santai aja|santuy','आराम से|aaram se|aram se','Ganz entspannt|bleib locker','Con calma|tranqui'],
 ["No worries|no problem|it's okay|it's ok|no prob","Gapapa|gpp|nggak apa-apa|gak apa-apa|ga apa apa|nggak papa|gak papa|ga papa|gapapa kok",'कोई बात नहीं|koi baat nahi|koi bat nahi|koi baat nhi|koi baat nahin|koi baat nai','Kein Problem|kein Ding','No pasa nada|sin problema'],
 ["I'm on my way|on my way|omw|otw",'Lagi di jalan|otw|aku lagi di jalan|dalam perjalanan','रास्ते में हूँ|raste mein hu|raaste mein hoon|raste me hu|raaste mein hu|otw','Bin unterwegs|ich bin unterwegs','Ya voy|voy de camino|en camino'],
 ['Haha|hahaha|lol','Wkwk|wkwkwk|wkwkwkwk|haha|hahaha','हाहा|haha|hahaha|हाहाहा','Haha|hahaha|lol','Jaja|jajaja|jajajaja'],
 ['Good luck','Semoga berhasil|sukses ya','ऑल द बेस्ट|all the best|शुभकामनाएँ','Viel Glück|viel glueck','Suerte|mucha suerte'],
 ['Thanks|thx|ty','Makasih|makasih ya|makasi|trims','शुक्रिया|shukriya|shukria','Danke|dank dir','Gracias'],
 ['Sure|of course','Tentu|boleh|boleh banget','बिलकुल|बिल्कुल|bilkul|zaroor|ज़रूर','Klar|na klar','Claro|por supuesto'],
 ['Okay|ok|alright','Oke|oke deh|ok','ठीक है|theek hai|thik hai|thik h|theek h|theek|ठीक','Okay|ok|alles klar','Vale|de acuerdo|ok'],
 ['Really|for real','Serius|beneran|masa sih','सच में|sach mein|sach me|sach mai','Echt|wirklich','En serio|de verdad'],
 ['Wait a sec|one sec|hold on','Bentar|sebentar|bentar ya','एक सेकंड रुको|ek second|ek sec|ruko|रुको','Warte kurz|moment mal','Un segundo|espera'],
 ['See you later|see ya|cya','Sampai nanti|sampai jumpa','बाद में मिलते हैं|baad mein milte hain|baad me milte hain','Bis später|bis spaeter','Hasta luego|nos vemos luego'],
 ["Let's go|lets go",'Ayo|yuk|gas yuk','चलो|chalo|chalo na','Los geht’s|auf geht’s','Vamos|vámonos'],
 ['Sorry|my bad','Maaf|maaf ya','सॉरी|sorry|maaf karna|माफ़ करना','Tut mir leid|sorry','Perdón|perdon|lo siento'],
 ['Nice work|well done','Kerja bagus|hebat','शाबाश|shabash|shaabaash','Gut gemacht','Bien hecho'],
 ["Don't worry|dont worry",'Jangan khawatir|tenang aja','चिंता मत करो|chinta mat karo|tension mat lo','Mach dir keine Sorgen','No te preocupes'],
 ["I don't know|idk",'Nggak tahu|gak tau|gatau|nggak tau|nggak tahu deh','मुझे नहीं पता|pata nahi|pata nhi|pta nhi|पता नहीं','Keine Ahnung|weiß nicht|weiss nicht','No sé|no se'],
 ['Exactly','Betul|bener banget','बिलकुल सही|bilkul sahi','Genau','Exacto'],
 ['How’s it going|sup','Gimana kabarnya|gimana kabar','क्या हाल है|kya haal hai|kya haal|kya hal hai','Wie läuft’s|wie geht’s','Qué tal|que tal'],
 ['Not yet','Belum|belum nih','अभी नहीं|abhi nahi|abhi nhi','Noch nicht','Todavía no|aún no'],
 ['Take care','Jaga diri|jaga diri ya','अपना ख्याल रखना|apna khayal rakhna|apna khyal rakhna','Pass auf dich auf','Cuídate|cuidate'],
 ['Talk later|ttyl','Ngobrol nanti|nanti ngobrol','बाद में बात करते हैं|baad me baat karte hain','Bis nachher','Hablamos luego'],
 ['All good','Aman|semua baik','सब ठीक है|sab theek hai|sab thik hai','Alles gut','Todo bien']
];
const chatKey=s=>s.normalize('NFC').toLowerCase().replaceAll('’',"'").replace(/\s+/gu,' ').trim();
const shorten=s=>s.replace(/([a-zäöüßáéíóúñ])\1+/gu,'$1');
const indexes=new Map();
function slangIndex(lang){
 if(indexes.has(lang))return indexes.get(lang);
 const col=columns.indexOf(lang),exact=new Map(),variants=[];
 for(const row of slang){
  for(const alias of row[col].split('|')){
   const key=chatKey(alias);
   exact.set(key,exact.has(key)&&exact.get(key)!==row?null:row);
   variants.push({row,words:shorten(key).split(' ')});
  }
 }
 const index={exact,variants};indexes.set(lang,index);return index;
}
// One insertion, deletion, substitution or neighboring transposition. Never
// correct short tokens, join words, remove accents or change two words.
function oneEdit(a,b){
 if(b.length<6||a.length<5||Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
 return a.slice(i+1)===b.slice(i+1)||
  a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}
function matchSlang(key,lang){
 const {exact,variants}=slangIndex(lang);
 if(exact.has(key))return exact.get(key);
 const words=shorten(key).split(' ');
 const folded=new Set(),matches=new Set();
 for(const candidate of variants){
  if(words.length!==candidate.words.length)continue;
  let edits=0;
  if(words.every((word,i)=>word===candidate.words[i]||++edits===1&&oneEdit(word,candidate.words[i]))){
   (edits?matches:folded).add(candidate.row);
  }
 }
 const best=folded.size?folded:matches;
 return best.size===1?best.values().next().value:null;
}
export function slangText(input,from,to){
 if(!input||input.length>96||from===to||![from,to].every(lang=>columns.slice(0,5).includes(lang)))return;
 const part=input.match(/^([¿¡]?)([\p{L}\p{M}]+(?:[ ’'\t-]+[\p{L}\p{M}]+)*)([?!.।…]*)$/u);
 if(!part)return;
 const key=chatKey(part[2]),row=matchSlang(key,from);
 if(!row)return;
 const value=row[columns.indexOf(to)].split('|')[0];
 return (to==='es'?part[1]:'')+value+part[3];
}
