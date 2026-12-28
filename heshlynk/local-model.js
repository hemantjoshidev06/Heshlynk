// Inference for the 256-wide Marian tiny11 intgemm models in the pinned catalogue.
// Only verified data is passed here. All calculations run off the UI thread.
import {subjectPhrase,keepMeaning} from './agreement.js';
const decoder=new TextDecoder(),vector=n=>new Float32Array(n);
function tensors(buffer){
 const data=new DataView(buffer),number=pos=>data.getUint32(pos,true);
 const fields=[],weights=Object.create(null);
 let offset=16;
 const next=()=>{offset+=8;return number(offset-8)};
 for(let i=0;i<number(8);i++)fields.push({len:next(),type:next(),rank:next(),size:next()});
 for(const f of fields){
  f.name=decoder.decode(new Uint8Array(buffer,offset,f.len-1));offset+=f.len;
 }
 for(const f of fields){f.width=number(offset);f.height=number(offset+4);offset+=4*f.rank}
 const skip=next();offset+=skip;
 for(const {name,type,size,width,height} of fields){
  if(type===16641){
   const length=width*height;
   weights[name]={width,height,values:new Int8Array(buffer,offset,length),scale:1/data.getFloat32(offset+length,true)};
  }else if(type===1028)weights[name]=new Float32Array(buffer,offset,width*height);
  offset+=size;
 }
 if(weights.Wemb.width!==32000||weights.Wemb.height!==256)throw Error('Unexpected model');
 return weights;
}

// Read the pieces and log probabilities from the SentencePiece protobuf.
// Maximum-score segmentation, with byte fallback for out-of-vocabulary symbols.
function vocabulary(buffer){
 const bytes=new Uint8Array(buffer),data=new DataView(buffer);
 const words=[],scores=[],ids=new Map();
 let at=0,longest=1;
 function read(){
  let n=0,shift=0;
  while(at<bytes.length&&shift<32){
   const b=bytes[at++];n|=(b&127)<<shift;
   if(b<128)return n;
   shift+=7;
  }
  throw Error('Invalid vocabulary');
 }
 while(bytes[at]===10){
  at++;const size=read(),end=at+size;
  if(read()!==10)throw Error('Invalid piece');
  const n=read(),piece=decoder.decode(bytes.subarray(at,at+n));at+=n;
  const score=read()===21?data.getFloat32(at,true):0;
  if(score<0){ids.set(piece,words.length);longest=Math.max(longest,piece.length)}
  words.push(piece);scores.push(score);at=end;
 }
 const eos=words.indexOf('</s>'),unknown=words.indexOf('<unk>');
 if(words.length!==32000||eos<0)throw Error('Unexpected vocabulary');
 const byteStart=words.indexOf('<0x00>');
 function encode(input){
  const s='▁'+input.normalize('NFKC').trim().replace(/\s+/gu,'▁');
  const best=new Float64Array(s.length+1).fill(-Infinity),prev=[];
  best[0]=0;
  for(let i=0;i<s.length;i++){
   if(!Number.isFinite(best[i]))continue;
   const len=s.codePointAt(i)>65535?2:1;
   for(let j=i+len;j<=Math.min(i+longest,s.length);j++){
    const id=ids.get(s.slice(i,j));
    if(id===undefined&&j!==i+len)continue;
    const score=best[i]+(scores[id]??-40);
    if(score>best[j]){best[j]=score;prev[j]={i,id}}
   }
  }
  const tokens=[eos];
  for(let end=s.length;end>0;){
   const {i,id}=prev[end];
   if(id!==undefined)tokens.push(id);
   else if(byteStart>=0)for(const b of new TextEncoder().encode(s.slice(i,end)).reverse())tokens.push(byteStart+b);
   else throw Error('Unknown character');
   end=i;
  }
  return tokens.reverse();
 }
 function decode(tokens){
  let s='',pending=[];
  for(const id of tokens){
   if(byteStart>=0&&id>=byteStart&&id<byteStart+256){pending.push(id-byteStart);continue}
   if(pending.length){s+=decoder.decode(new Uint8Array(pending));pending=[]}
   s+=words[id];
  }
  if(pending.length)s+=decoder.decode(new Uint8Array(pending));
  return s.replaceAll('▁',' ').trim();
 }
 return {encode,decode,eos,unknown};
}

function dot(x,w,offset){
 let s=0;
 for(let i=0;i<x.length;i+=4){
  s+=x[i]*w[offset+i]+x[i+1]*w[offset+i+1]+x[i+2]*w[offset+i+2]+x[i+3]*w[offset+i+3];
 }
 return s;
}
function affine(x,{values,width,height,scale},bias){
 const out=vector(height);
 for(let i=0;i<height;i++)out[i]=dot(x,values,i*width)*scale+(bias?bias[i]:0);
 return out;
}
function norm(x,y,gain,bias){
 let sum=0,square=0;
 for(let i=0;i<256;i++){const v=y[i]+=x[i];sum+=v;square+=v*v}
 const mean=sum/256,inv=1/Math.sqrt(square/256-mean*mean+1e-6);
 for(let i=0;i<256;i++)y[i]=(y[i]-mean)*inv*gain[i]+bias[i];
 return y;
}
function attention(q,keys,values){
 const out=vector(256),weights=vector(keys.length);
 for(let start=0;start<256;start+=32){
  let max=-Infinity,sum=0;
  for(let j=0;j<keys.length;j++){
   const key=keys[j];let s=0;
   for(let k=start;k<start+32;k++)s+=q[k]*key[k];
   weights[j]=s/Math.sqrt(32);max=Math.max(max,weights[j]);
  }
  for(let j=0;j<keys.length;j++)sum+=weights[j]=Math.exp(weights[j]-max);
  for(let j=0;j<values.length;j++){
   const v=values[j],a=weights[j]/sum;
   for(let k=start;k<start+32;k++)out[k]+=a*v[k];
  }
 }
 return out;
}
function block(w,prefix,source,self){
 const a=prefix+(self?'self_':'context_'),f=prefix+'ffn_';
 const keys=source.map(x=>affine(x,w[a+'Wk'],w[a+'bk']));
 const values=source.map(x=>affine(x,w[a+'Wv'],w[a+'bv']));
 return x=>{
  const q=affine(x,w[a+'Wq'],w[a+'bq']);
  const y=affine(attention(q,keys,values),w[a+'Wo'],w[a+'bo']);
  const z=norm(x,y,w[a+'Wo_ln_scale'],w[a+'Wo_ln_bias']);
  const hidden=affine(z,w[f+'W1'],w[f+'b1']);
  for(let j=0;j<hidden.length;j++)if(hidden[j]<0)hidden[j]=0;
  return norm(z,affine(hidden,w[f+'W2'],w[f+'b2']),w[f+'ffn_ln_scale'],w[f+'ffn_ln_bias']);
 };
}
function recurrent(w,prefix,source){
 const r=prefix+'rnn_',state=vector(256),context=block(w,prefix,source,false);
 return x=>{
  const gate=affine(x,w[r+'Wf'],w[r+'bf']),input=affine(x,w[r+'W']);
  for(let i=0;i<256;i++){
   const forget=1/(1+Math.exp(-gate[i]));
   state[i]=forget*state[i]+(1-forget)*input[i];input[i]=Math.max(0,state[i]);
  }
  return context(norm(x,input,w[r+'ffn_ln_scale'],w[r+'ffn_ln_bias']));
 };
}
export function localModel(model,vocab,lex){
 const w=tensors(model),{encode,decode,eos,unknown}=vocabulary(vocab);
 const {values,scale}=w.Wemb,bias=w.decoder_ff_logit_out_b;
 const count=new DataView(lex).getUint32(32,true);
 const offsets=new Uint32Array(lex,48,count*2),candidates=new Uint32Array(lex,48+count*8);
 function embed(id,position){
  const x=vector(256);
  if(id!==undefined)for(let i=0;i<256;i++)x[i]=16*values[id*256+i]*scale;
  for(let i=0;i<128;i++){
   const angle=position*Math.pow(10000,-i/127);
   x[i]+=Math.sin(angle);x[i+128]+=Math.cos(angle);
  }
  return x;
 }
 return text=>{
  const ids=encode(text.replace(/[¿¡]/g,'').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-'));
  if(ids.length>180)throw Error('Long sentence');
  const options=new Set();
  for(let i=0;i<50;i++)options.add(i);
  for(const id of ids){
   options.add(id);
   for(let j=offsets[id*2];j<offsets[id*2+2];j++)options.add(candidates[j]);
  }
  let source=ids.map(embed);
  for(let i=1;i<=6;i++)source=source.map(block(w,'encoder_l'+i+'_',source,true));
  const first=recurrent(w,'decoder_l1_',source),last=recurrent(w,'decoder_l2_',source);
  const tokens=[];
  for(let step=0;step<ids.length*2+10;step++){
   const h=last(first(embed(tokens.at(-1),step)));
   let best=-Infinity,word=0;
   for(const id of options){
    const score=dot(h,values,id*256)*scale+bias[id];
    if(score>best){best=score;word=id}
   }
   if(word===eos&&tokens.length)return decode(tokens);
   if(word===eos||word===unknown)break;
   tokens.push(word);
  }
  throw Error('Incomplete translation');
 };
}

const slot=/⟦(\d+)⟧/g;
function sentence(run,text){
 const expected=text.match(slot)||[];
 // ASCII identifiers survive translation more reliably than brackets. Check
 // exact multiplicity after each language hop, allowing the words to reorder.
 for(const label of expected.length?['ZXQ','QXZ']:['ZXQ']){
  if(text.toUpperCase().includes(label))continue;
  try{
   const masked=text.replace(slot,(_,id)=>label+String(id).padStart(3,'0'));
   const output=run(masked).replace(new RegExp(label+'\\s*(\\d{3,})','gi'),(_,id)=>'⟦'+Number(id)+'⟧');
   const found=output.match(slot)||[];
   if(found.length!==expected.length||expected.some(marker=>!found.includes(marker)))continue;
   if(!output.trim()||output.includes('\ufffd')||output.includes('<unk>'))continue;
   const repeats=/(.{7,48})\s*\1\s*\1/iu;
   if(!repeats.test(text)&&repeats.test(output))continue;
   return output;
  }catch{}
 }
 throw Error('Unreliable translation');
}
export function translateLine(run,text,id){
 const segments=typeof Intl.Segmenter==='function'?
  Array.from(new Intl.Segmenter(id.slice(0,2),{granularity:'sentence'}).segment(text),x=>x.segment):[text];
 return segments.map(segment=>{
  const input=segment.trim();
  if(!/\p{L}/u.test(input.replace(slot,'')))return segment;
  const from=id.slice(0,2),to=id.slice(2);
  const value=subjectPhrase(input,from,to)??keepMeaning(input,sentence(run,input),from,to);
  return segment.replace(input,()=>value);
 }).join('');
}
