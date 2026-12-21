// Google Apps Script. Enable the advanced Calendar service before deployment.
const zone = 'America/New_York';
function slots(now) {
 const first=new Date(now.getTime()+86400000), last=new Date(now.getTime()+29*86400000);
 const result=Calendar.Freebusy.query({timeMin:first.toISOString(),timeMax:last.toISOString(),items:[{id:'primary'}]});
 const busy=Object.values(result.calendars)[0];
 if(!busy || busy.errors?.length || !busy.busy)throw Error('No calendar');
 const available=[];
 for(let i=0;i<28;i++){
   const date=Utilities.formatDate(new Date(+first+i*86400000),zone,'yyyy-MM-dd');
   if(new Date(date+'T12:00:00Z').getUTCDay()===0)continue;
   const noon=Utilities.parseDate(date+' 12',zone,'yyyy-MM-dd HH');
   for(let h=12;h<18;h++){
     const s=+noon+(h-12)*3600000;
     if(s>=+first && s+3600000<=+last && !busy.busy.some(b=>Date.parse(b.start)<s+3600000 && Date.parse(b.end)>s))available.push(date+'T'+h)
   }
 }
 return available;
}
function display(data,when,owner,event) {
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const rows=[['Client',data.name],['Contact',data.email+' '+data.phone],['Tattoo',data.request],['Style',data.style],['Placement & size',data.place||'To discuss'],['Idea',data.idea],['References',data.photos.length+' attached']];
 return '<div style="max-width:540px;background:#f7f3eb;color:#1c1814;font:16px/1.55 Arial"><div style="padding:24px;background:#171512;color:white"><span style="letter-spacing:3px;color:#e7c690;font-size:12px">MONIK REEDE TATTOO</span><h2 style="font:32px Georgia;margin:10px 0">Consultation booked</h2>'+escape(when)+'<br>Calendar · '+escape(owner)+'<br><a style="color:#e7c690" href="'+escape(event.htmlLink)+'">Open appointment in Google Calendar ↗</a></div><div style="padding:12px 24px 24px">'+rows.map(([k,v])=>'<div style="border-bottom:1px solid #d9cebb;padding:12px 0"><strong style="color:#70552b;font-size:13px">'+k+'</strong><br>'+escape(v)+'</div>').join('')+'</div></div>';
}
function doPost(e){
 const out=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
 const lock=LockService.getScriptLock();
 try{
 const cfg=PropertiesService.getScriptProperties(), owner=cfg.getProperty('OWNER');
 if(!owner||owner!==Session.getEffectiveUser().getEmail()||e.contentLength>8200000)return out({ok:false});
 const d=JSON.parse(e.postData.contents);
 if(d.action==='slots')return out({slots:slots(new Date())});
 if(d.action!=='book'||d.website||d.is_18!=='yes'||!/^\S+@[^\s@]+\.\S+$/.test(d.email)||
 !['name','email','idea','style','request','phone','place'].every(k=>typeof d[k]==='string'&&d[k].length<=(k==='idea'?1200:180))||
 !d.name.trim()||!d.idea.trim()||!Array.isArray(d.photos)||d.photos.length>4)return out({ok:false});
 const files=d.photos.map((s,i)=>{
 if(!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(s)||s.length>2000000)throw Error();
 return Utilities.newBlob(Utilities.base64Decode(s.split(',')[1]),'image/jpeg','Reference-'+(i+1)+'.jpg')
 });
 lock.waitLock(12000);
 if(!slots(new Date()).includes(d.slot))return out({conflict:true});
 const start=Utilities.parseDate(d.slot,zone,"yyyy-MM-dd'T'HH"),end=new Date(+start+3600000);
 const when=Utilities.formatDate(start,zone,'EEE, MMM d, yyyy · h:mm a')+' – '+Utilities.formatDate(end,zone,'h:mm a')+' ET';
 const description=[when,d.name,d.email,d.phone,d.request,d.style,d.place,d.idea,files.length+' reference photos'].join('\n');
 const event=Calendar.Events.insert({summary:'Tattoo consultation · '+d.name,description,visibility:'private',transparency:'opaque',start:{dateTime:start.toISOString()},end:{dateTime:end.toISOString()}},'primary');
 if(!event.id)return out({ok:false});
 const saved=Calendar.Events.get('primary',event.id);
 if(saved.status!=='confirmed'||!saved.htmlLink||Date.parse(saved.start.dateTime)!==+start||Date.parse(saved.end.dateTime)!==+end)return out({ok:false});
 try{MailApp.sendEmail({to:owner,subject:'Consultation · '+when,body:description+"\nCalendar · "+owner+"\n"+saved.htmlLink,htmlBody:display(d,when,owner,saved),attachments:files});return out({ok:true,emailed:true})}
 catch(err){console.error('Email failed for event '+event.id);return out({ok:true,emailed:false})}
 }catch(err){return out({ok:false})}finally{if(lock.hasLock())lock.releaseLock()}
}
