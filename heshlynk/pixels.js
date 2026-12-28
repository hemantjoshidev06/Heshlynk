// A standard emoji with an app-local variation marker. Old clients retain the base emoji.
// No image uploads, remote fonts, HTML or user-supplied drawing instructions.
const mark='\u{E0100}';
const designs=[
 ['😊','Mint smile','jade'],['😂','Laugh loop','gold'],['😍','Heart eyes','peach'],['😎','Incognito','jade'],
 ['😭','Waterfall','blue'],['😴','Power nap','lilac'],['😮','Surprise','gold'],['😡','Overheat','coral'],
 ['😉','Wink','peach'],['😛','Glitch tongue','lilac'],['🤖','Byte bot','jade'],['🐱','Ginger cat','gold'],
 ['💗','Pulse heart','coral'],['👻','Float ghost','lilac'],['🌱','Sprout','jade'],['🎮','Game pad','blue']
];
export const pixelPack=designs.map(([emoji,name])=>({emoji:emoji+mark,name}));
const lookup=new Map(pixelPack.map(({emoji},i)=>[emoji,i]));
const match=new RegExp('('+pixelPack.map(p=>p.emoji).join('|')+')','gu');
export function pixelParts(value){
 return value.includes(mark)?value.split(match).filter(Boolean):[value];
}
const colors={jade:['#6ff4c4','#1ca990'],gold:['#ffdb65','#f69a39'],coral:['#ff7583','#db395b'],
 peach:['#ffb593','#e97066'],blue:['#89dafa','#5790ed'],lilac:['#c6afff','#8d72df']};
const sprites=[];
function sprite(i){
 if(sprites[i])return sprites[i];
 const tile=document.createElement('canvas');tile.width=tile.height=16;
 const g=tile.getContext('2d'),[base,shade]=colors[designs[i][2]];
 const ink='#152634',white='#fffde8',pink='#ff6681',water='#29cfff';
 function rect(x,y,w=1,h=1,c=ink){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function row(y,w,c){rect((16-w)/2,y,w,1,c)}
 function stamp(x,y,pattern,c=ink){
  pattern.split('/').forEach((r,v)=>[...r].forEach((a,u)=>{if(a==='#')rect(x+u,y+v,1,1,c)}));
 }
 function shape(rows){
  const palette={x:ink,o:base,s:shade,w:white,p:pink,b:water};
  rows.forEach((r,y)=>[...r].forEach((a,x)=>{if(palette[a])rect(x,y,1,1,palette[a])}));
 }
 if(i===12){
  shape(['','','..xxxx....xxxx','.xoooox..xoooox','xowwoooxxooooosx','xowooooooooooosx','xooooowooooooosx','xoooowowooowosx','.xwwwwoowwwosx','..xooooowooosx','...xooooooosx','....xooooosx','.....xooosx','......xssx','.......xx']);
 }else if(i===14){
  shape(['','.........xxxxxx','........xoooosx','.xxxxx.xooossx','.xooooxxoossx','..xsssoxssxx','...xxxxoxx','.......xx','....xxxxxxxx','...xowooooosx','...xooxooxosx','...xooxooxosx','...xoooppoosx','....xssssssx','.....xxxxxx']);
 }else if(i===15){
  shape(['','','','..xxxx....xxxx','.xwoooxxxxoooox','.xoooooooooooox','xoooxoooooooposx','xooxxxoooopoossx','xoooxooooooooosx','xoooooxxxxoooosx','xoooxx....xxoosx','xoosx......xsosx','xssx........xssx','.xx..........xx']);
 }else{
  const widths=[0,8,12,14,14,16,16,16,16,16,16,14,14,12,8,0];
  widths.forEach((w,y)=>{
   if(!w)return;
   row(y,w,ink);
   if(y>=2&&y<=13){
    const inner=Math.min(w-2,widths[y-1],widths[y+1]);
    row(y,inner,shade);if(y<12)rect((16-inner)/2,y,inner-(y>9?2:1),1,base);
   }
  });
  rect(4,3,3,1,white);rect(3,4,1,1,white);
  if(i===10){rect(7,0,2,3);rect(7,0,2,1,pink);rect(1,5,14,6);rect(3,6,2,3,base);rect(11,6,2,3,base);rect(6,9,4,1,white)}
  if(i===11)for(const x of [1,11]){rect(x,0,4,5);rect(x+1,1,2,4,base);rect(x+1,2,2,2,pink)}
  if(i===13){rect(1,10,14,4,base);row(14,14,ink);for(const x of [1,6,11])rect(x,13,4,2,ink);rect(0,10,1,4);rect(15,10,1,4)}
  for(const x of [4,10]){
   if(i===10)continue;
   if(i===1)stamp(x-1,6,'.#./#.#');
   else if(i===2)stamp(x-1,5,'.#.#./#####/.###./..#..',pink);
   else if(i===3){rect(1,5,14,1);rect(x-2,6,5,3);rect(x-1,6,1,1,white)}
   else if(i===5||i===8&&x===10)rect(x-1,7,4,1);
   else{
    rect(x,6,2,3);
    if(i===7)stamp(x-1,4,x===4?'##../..##':'..##/##..');
   }
   if(i===1||i===4)rect(x,8,2,i===1?3:5,water);
   else if(i!==3)rect(x===4?2:12,9,2,1,pink);
  }
  if(i===1||i===9){rect(5,9,6,3);rect(6,11,4,i===9?3:1,pink)}
  else if(i===6||i===13)rect(7,9,2,3);
  else if(i===4||i===7)stamp(6,10,'.##./#..#');
  else if(i===5){rect(7,10,2,1);stamp(11,0,'#####/...#./..#../.#.../#####',white)}
  else if(i!==10)stamp(6,9,'#..#/.##.');
 }
 sprites[i]=tile;return tile;
}
export function pixelIcon(value){
 const i=lookup.get(value);if(i===undefined)return;
 const node=document.createElement('canvas');
 node.width=node.height=16;node.className='bytePixel';node.textContent=value;
 node.setAttribute('role','img');node.setAttribute('aria-label','Byte · '+pixelPack[i].name);
 node.getContext('2d').drawImage(sprite(i),0,0);return node;
}
export function pixelOnly(text){
 if(!text.includes(mark)||text.length>32)return false;
 const parts=pixelParts(text.trim()).filter(s=>s.trim());
 return parts.length>0&&parts.length<=4&&parts.every(p=>lookup.has(p));
}
export function appendPixels(node,text){
 if(!text.includes(mark)){node.append(text);return}
 let count=0;
 for(const piece of pixelParts(text))node.append(count++<96&&pixelIcon(piece)||piece);
}
export function paintPixels(node){
 const text=node.textContent;
 node.classList.toggle("pixelsOnly",pixelOnly(text));
 if(text.includes(mark)){node.textContent='';appendPixels(node,text)}
 return node;
}
