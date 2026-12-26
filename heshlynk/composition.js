export function quietHours({start,end},now=new Date()){
 if(!start||!end)return false;
 const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 return start<end?time>=start&&time<end:time>=start||time<end;
}

// Coordinates use source pixels. Quarter turns keep the crop edges parallel to the photo.
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function fitFrame(photo,angle,ratio,zoom,center){
 const turn=angle%2!==0,w=turn?photo.height:photo.width,h=turn?photo.width:photo.height;
 const aspect=ratio||w/h;
 const width=Math.min(w,h*aspect)/zoom,height=width/aspect;
 const x=clamp(center.x,width/2,w-width/2),y=clamp(center.y,height/2,h-height/2);
 return {x,y,width,height,w,h,zoom};
}
export function zoomAt(frame,scale,start,end=start){
 const zoom=clamp(frame.zoom*scale,1,6),k=frame.zoom/zoom;
 return {zoom,x:frame.x+(start.x-end.x*k)*frame.width,y:frame.y+(start.y-end.y*k)*frame.height};
}
export function dimensions(frame,limit){
 const k=Math.min(1,limit/Math.max(frame.width,frame.height));
 return [Math.max(1,Math.round(frame.width*k)),Math.max(1,Math.round(frame.height*k))];
}
export function rotateCover(box,height){
 return {x:height-box.y,y:box.x,w:-box.h,h:box.w};
}
export function paletteFor(rgb){
 const [r,g,b]=rgb.map(v=>v/255),high=Math.max(r,g,b),d=high-Math.min(r,g,b);
 if(d<.07)return 'tide';
 const h=((high===r?(g-b)/d:high===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
 return h<48||h>=330?'apricot':h<173?'grove':h<245?'tide':'iris';
}
export function arrivals(previous,next){
 if(!previous.length)return new Set(next.map(m=>m.id));
 const ids=new Set(previous.map(m=>m.id)),last=previous[0];
 return new Set(next.filter(m=>!ids.has(m.id)&&(m.at>last.at||m.at===last.at&&m.id>last.id)).map(m=>m.id));
}

// Only advance the private cursor when the latest incoming message is in view.
// A call, an outgoing reply or a sheet covering the thread cannot count as a read.
export function visibleReceipt(rows,owner,{covered,filtered,height,bottom}){
 if(covered||filtered||height<=0||bottom>12)return null;
 return rows.find(item=>!item.caller&&item.author&&item.author!==owner)?.at??null;
}
