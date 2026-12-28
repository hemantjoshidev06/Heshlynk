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
const colors={jade:['#69f5c2','#18b49e'],gold:['#ffde59','#ff9c37'],coral:['#ff8082','#ed435b'],
 peach:['#ffc094','#fa805c'],blue:['#9ce6ff','#5297f4'],lilac:['#d1bcff','#9774f1']};
const sprites=[];
// Work directly on a 16-pixel grid. Wider eye shapes and a different mouth
// silhouette for each expression keep reactions distinct at inline sizes.
export function pixelGrid(i){
 const tile=Array.from({length:16},()=>Array(16).fill('.'));
 function stamp(x,y,pattern){
  pattern.split('/').forEach((row,v)=>[...row].forEach((c,u)=>{
   if(c!=='.')tile[y+v][x+u]=c;
  }));
 }
 function line(y,w,c){stamp((16-w)/2,y,c.repeat(w))}
 if(i<10){
  const widths=[6,10,12,14,14,16,16,16,16,16,16,14,14,12,10,6];
  widths.forEach((w,y)=>{
   line(y,w,'x');
   if(y&&y<15){
    const inside=Math.min(w-2,widths[y-1],widths[y+1]);
    line(y,inside,'s');
    if(y<13)stamp((16-inside)/2,y,'o'.repeat(inside-(y>8?2:1)));
   }
  });
  stamp(3,2,'.www/w');
  if([0,6,8,9].includes(i)){stamp(2,9,'pp');stamp(12,9,'pp')}
  const smile=()=>stamp(5,9,'x....x/xxxxxx/.xppx./..xx..');
  const eyes=()=>{for(const x of [4,10])stamp(x,5,'xx/xx/xx')};
  switch(i){
   case 0:
    for(const x of [3,9])stamp(x,5,'.xx./xxxx/x..x');
    smile();break;
   case 1:
    stamp(2,4,'xx.../.xxx./..xxx/.xxx.');stamp(9,4,'...xx/.xxx./xxx../.xxx.');
    stamp(4,8,'xxxxxxxx/xwwwwwwx/xxxxxxxx/.xrppxx./..xxxx..');
    stamp(0,7,'..xbx/.xbwx/xbbbx/xbbx/.xx');stamp(11,7,'xbx../xwbx./xbbbx/.xbbx/..xx.');break;
   case 2:
    for(const x of [1,8])stamp(x,4,'.rr.rr./rwrtrrt/rrrrrrt/.rrrrt./..rrt../...t...');
    stamp(5,10,'xxxxxx/xwwwwx/.xppx./..xx..');break;
   case 3:
    stamp(1,5,'xxxxxxxxxxxxxx/xwwxxxooxwwxxx/xwxxxxooxwxxxx/.xxxx....xxxx.');
    stamp(5,10,'.....xx/x...xx./xxxxx..');break;
   case 4:
    stamp(2,4,'..xx....xx../.x........x.');
    for(const x of [3,9])stamp(x,6,'xxxx/xbbx/.wb./.wb./.bb./.bb./.bb./.bb.');
    stamp(6,9,'.xx./xxxx/xxxx/xppx/.xx.');break;
   case 5:
    stamp(2,6,'x..x..x..x/.xx....xx.');stamp(6,10,'xx/xx');
    stamp(9,0,'xxxxxxx/xwwwwwx/xxxxwxx/xxxwxxx/xxwxxxx/xwwwwwx/xxxxxxx');break;
   case 6:
    for(const x of [3,9])stamp(x,4,'.xx./xwwx/xwxx/.xx.');
    stamp(6,9,'.xx./xxxx/xxxx/xxxx/.xx.');break;
   case 7:
    stamp(2,4,'xx........xx/.xx......xx./..xxx..xxx../..xx....xx../..xx....xx..');
    stamp(5,10,'.xxxx./xx..xx/x....x');break;
   case 8:
    stamp(4,5,'xx/xx/xx');stamp(9,5,'..xx/.xx./xxxx');
    stamp(5,9,'.....x/x...xx/xxxxx.');break;
   case 9:
    eyes();stamp(4,8,'x......x/xxxxxxxx/.xppprx./.xppprx./.xppprx./..xxxx..');break;
  }
 }else{
  const art=[
   '.......xx......./......xrrx....../.......xx......./..xxxxxxxxxxxx../.xwoooooooooosx./.xoxxxxxxxxxxsx./xxoxxbbxxbbxxsxx/xsoxxbbxxbbxxosx/xsoxxxxxxxxxxosx/xxoxxxwwwwxxxsxx/.xoxxxxxxxxxxsx./.xooooooooooosx./.xoooxoxoxoossx./..xssssssssssx../...xxxxxxxxxx...',
   '.xxx........xxx./.xoxx......xxox./.xpoxxxxxxxxopx./.xppooooooosppx./.xoooossssoooox./.xooooossooooox./xoooxxooooxxoosx/xoooxxooooxxoosx/xoppoooppoopposx/xxxooooxxooooxxx/xooooxoxxoxooosx/xxxoooxooxoooxxx/.xoooooooooossx./..xssssssssssx../...xxxxxxxxxx...',
   '/..xxxx....xxxx../.xoooox..xoooox./xowwoooxxooooosx/xowooooooooooosx/xoooooowoooooosx/xoooooowwooooosx/xowwwowowowwwosx/.xooowooowooosx./..xooooooooosx../...xooooooosx.../....xooooosx..../.....xooosx...../......xssx....../.......xx.......',
   '.....xxxxxx...../...xxwwwwwwxx.../..xwwwwwwwwwwx../.xwwwwwwwwwwwsx./.xwwxxwwwwxxwsx./.xwwxxwwwwxxwsx./.xwwxxwwwwxxwsx./xxwwwwwwwwwwwsxx/xowppxxxxxxppwsx/xowwwxrrppxwwwsx/.xwwwxppppxwwsx./.xwwwwxxxxwwwsx./.xwwwwwwwwwwwsx./.xwwxxwwwwxxwsx./.xwx..xwwx..xsx./..x....xx....x..',
   '..........xxxxx./.........xoooox./.xxxxx..xowosx../.xoooox.xoosx.../..xwosxxoosx..../...xssxoxxx...../....xxxox......./.......xx......./..xxxxxxxxxxxx../..xwgggggggggx../..xxggggggggxx../...xgxxggxxgx.../...xgxxggxxgx.../...xgggxxgggx.../....xggggggx..../.....xxxxxx.....',
   '//..xxxx....xxxx../.xwoooxxxxoooox./.xoooooooooooox./xoooxxooooopposx/xoooxxooooopposx/xoxxxxxxooggoosx/xoxxxxxxooggoosx/xoooxxoooooooosx/xoooxxsssssssssx/xoosxx....xxossx/xosx........xssx/.xx..........xx.'
  ];
  stamp(0,0,art[i-10]);
 }
 return tile.map(row=>row.join(''));
}
function sprite(i){
 if(sprites[i])return sprites[i];
 const tile=document.createElement('canvas');tile.width=tile.height=16;
 const g=tile.getContext('2d'),[o,s]=colors[designs[i][2]];
 const palette={x:'#142039',o,s,w:'#fffdf3',p:'#ff7c99',r:'#f42f5b',t:'#b71853',b:'#19bcff',g:'#ffb360'};
 pixelGrid(i).forEach((row,y)=>[...row].forEach((c,x)=>{
  if(c!=='.'){g.fillStyle=palette[c];g.fillRect(x,y,1,1)}
 }));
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
