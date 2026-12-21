'use strict';
/* Public content. The separate preview stays local until the owner opts into a configured form endpoint. */

const booksOpenThrough = '';
const $ = id => document.getElementById(id);
// The static albums are also the source for the interactive gallery. The
// original markup remains usable when the viewer disables JavaScript.
const collections = new Map([...document.querySelectorAll('#gallery .album')].map(album=>{
  const category=album.dataset.style;
  const works=[...album.querySelectorAll('figure')].map(figure=>{
    const img=figure.querySelector('img');
    const {id,style,also,placement,full}=figure.dataset;
    return {
      id,style:style||category,also,placement,full,
      src:img.getAttribute('src'),alt:img.alt,
      frame:img.getAttribute('style')||'',
      title:figure.querySelector('figcaption').textContent,
      image:figure.querySelector('.image').outerHTML
    };
  });
  return [category,works];
}));
const styles=[...collections.keys()];
const symbol = (name,cls='icon') => `<svg class="${cls}" aria-hidden="true"><use href="#${name}"/></svg>`;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const isMobile = matchMedia('(max-width:760px)');
const shortStyle = s => s.toLowerCase().replace(/ /g,'-');
const studioClock = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',hourCycle:'h23'});
const eastern = () => Object.fromEntries(studioClock.formatToParts(new Date()).map(x=>[x.type,x.value]));
function updateStudio(){
  const {year,month,weekday,hour} = eastern();
  $('year').textContent=year;
  $('availability').hidden=year+'-'+month>booksOpenThrough || !booksOpenThrough;
  if(!$('availability').hidden){
    const label=new Date(booksOpenThrough+'-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
    $('availability').lastChild.nodeValue='Books open for '+label;
  }
  const open=weekday!=='Sun' && Number(hour)>=12 && Number(hour)<18;
  const nextOpen = weekday==='Sun'||(weekday==='Sat'&&Number(hour)>=18) ? 'Monday' : Number(hour)<12 ? 'today' : 'tomorrow';
  $('status').textContent=open ? 'Open until 6:00 PM ET' : 'Opens '+nextOpen+' at 12:00 PM ET';
  $('status').classList.toggle('open-now',open);
}
updateStudio();
setInterval(updateStudio,60000);
const menu = on=>{
  $('header').classList.toggle('open',on);
  $('menu').setAttribute('aria-expanded',String(on));
  if(on) $('nav').querySelector('a').focus({preventScroll:true});
};
$('menu').onclick=()=>menu(!$('header').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
document.addEventListener('focusin',e=>{if(!e.target.closest('header'))menu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('header').classList.contains('open')){menu(false);$('menu').focus()}
});
isMobile.addEventListener('change',()=>menu(false));
const links = [...$('nav').querySelectorAll('a')];
const sections=links.map(a=>document.querySelector(a.hash));
function indicatePosition(){
  const browsing=document.body.classList.contains('gallery-page');
  $('header').classList.toggle('solid',browsing||scrollY>35);
  let active=-1;
  sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=innerHeight*.32)active=i});
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)active=links.length-1;
  if(browsing)active=0;
  links.forEach((a,i)=>{
    if(i===active)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll',indicatePosition,{passive:true});
addEventListener('resize',indicatePosition);
indicatePosition();

/* The reel is shared by the hero and the accessible full-color viewer. */
const video=$('reel'), cinema=$('cinema'), viewer=$('viewer');
let onScreen=true, manuallyPaused=motion.matches || navigator.connection?.saveData===true;
function reflectPlay(){
  const paused=video.paused;$('switch').classList.toggle('waiting',paused);
  $('switch').setAttribute('aria-label',paused?'Play video':'Pause video');
  $('switch').querySelector('use').setAttribute('href',paused?'#play':'#pause');
}
function syncReel(){
  if(cinema.open)return;
  if(manuallyPaused || !onScreen || document.hidden || viewer.open)video.pause();
  else video.play().catch(reflectPlay);
}
video.addEventListener('play',reflectPlay);
video.addEventListener('pause',reflectPlay);
video.addEventListener('timeupdate',()=>{
  if(video.duration)$('elapsed').style.transform=`scaleX(${video.currentTime/video.duration})`;
});
video.addEventListener('error',()=>{$('controls').hidden=true;$('film').classList.add('failed')});
$('switch').onclick=()=>{manuallyPaused=!video.paused;syncReel()};
motion.addEventListener('change',e=>{manuallyPaused=e.matches;syncReel()});
document.addEventListener('visibilitychange',syncReel);
if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;syncReel()},{rootMargin:'-70px 0px 0px 0px'}).observe($('film'));
}
$('expand-film').onclick=()=>{
  $('screen').append(video);video.controls=true;cinema.showModal();video.play().catch(reflectPlay);
};
cinema.addEventListener('close',()=>{
  video.controls=false;$('film').append(video);syncReel();
});
for(const dialog of [cinema,viewer]){
  dialog.querySelector('.dismiss').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  });
}
video.poster=$('film').querySelector('.preview-still').src;
video.autoplay=!manuallyPaused;video.preload='metadata';
video.muted=true;
reflectPlay();syncReel();

/* Portfolio and lightbox. */
const all='All work';
const byStyle=s=>collections.get(s);
const featured=styles.map(s=>byStyle(s)[0]);
const categoryTitle=s=>s==='Cover-ups'?s:s+' tattoos';
const seeAll=s=>s;
let filter=all, selection=featured, current=0, alternate=false;
/* A single keyboard-accessible set of links. A second pass keeps the loop seamless. */
function mountStyleStrip(){
  const strip=$('style-strip'),toggle=$('style-toggle');
  const row=strip.querySelector('.style-list');
  const copy=row.cloneNode(true);
  copy.setAttribute('aria-hidden','true');
  copy.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
  strip.append(copy);
  let paused=false,hovered=false,touching=false,visible=true;
  let frame=0,offset=0,last=0,span=0,release;
  function tick(time){
    const elapsed=last?Math.min(64,time-last):0;
    last=time;
    offset=(offset+elapsed*(isMobile.matches ? .028 : .041))%span;
    strip.scrollLeft=offset;
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    last=0;
    if(motion.matches||paused||!visible||hovered||touching||document.hidden||strip.querySelector(':focus-visible'))return;
    span=row.getBoundingClientRect().width;
    if(!span)return;
    offset=strip.scrollLeft%span;
    frame=requestAnimationFrame(tick);
  }
  toggle.onclick=()=>{
    paused=!paused;
    toggle.setAttribute('aria-label',paused?'Resume scrolling styles':'Pause scrolling styles');
    toggle.querySelector('use').setAttribute('href',paused?'#play':'#pause');
    sync();
  };
  strip.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=true;sync()}});
  strip.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovered=false;sync()}});
  strip.addEventListener('touchstart',()=>{clearTimeout(release);touching=true;sync()},{passive:true});
  for(const event of ['touchend','touchcancel']){
    strip.addEventListener(event,()=>{release=setTimeout(()=>{touching=false;sync()},1700)},{passive:true});
  }
  strip.addEventListener('focusin',e=>{
    if(e.target.matches('a:focus-visible')){
      sync();
      e.target.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
    }
  });
  strip.addEventListener('focusout',()=>queueMicrotask(sync));
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',()=>{strip.scrollLeft=0;sync()});
  if('ResizeObserver' in window)new ResizeObserver(sync).observe(row);
  else window.addEventListener('resize',sync);
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(strip);
  }
  document.fonts.ready.then(sync);
}
mountStyleStrip();
const gallery=$('works');
function manualGallery(){
 const buttons=[$('folio-prev'),$('folio-next')];
 const update=()=>{buttons[0].disabled=gallery.scrollLeft<2;buttons[1].disabled=gallery.scrollLeft+gallery.clientWidth>=gallery.scrollWidth-2};
 buttons.forEach((b,i)=>b.onclick=()=>{const p=gallery.querySelectorAll('.print');gallery.scrollBy({left:(i?1:-1)*(p[1].offsetLeft-p[0].offsetLeft),behavior:motion.matches?'instant':'smooth'})});
 gallery.addEventListener('scroll',update);new ResizeObserver(update).observe(gallery);update();
}
function pieceMarkup(w){
  return `<button class="piece" type="button" data-piece="${w.id}" aria-haspopup="dialog" aria-label="Enlarge ${w.title}">
    <span class="piece-content">
      ${w.image}
      <span class="caption"><span class="piece-title">${w.title}</span>${symbol('expand')}</span>
    </span>
  </button>`;
}
function mountHighlights(){
  gallery.className='rolling';
  gallery.setAttribute('role','region');
  gallery.setAttribute('aria-roledescription','carousel');
  gallery.setAttribute('aria-label','Featured tattoos by Monik Reede');
  gallery.innerHTML='<div class="prints">'+featured.map(w=>
    `<div class="print">
      ${pieceMarkup(w)}
      <a class="style text-link" href="#${shortStyle(w.style)}">${symbol('spark')}${seeAll(w.style)}${symbol('arrow')}</a>
    </div>`
  ).join('')+'</div>';
  manualGallery();
}
const stylePhotos=$('style-photos');
const homeTitle=document.title;
const galleryRoute=hash=>hash==='#gallery'||styles.some(s=>hash==='#'+shortStyle(s));
let returnTo=null;
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(!link||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  if(!document.body.classList.contains('gallery-page')&&galleryRoute(link.hash)){
    returnTo={link,offset:link.getBoundingClientRect().top};
  }
});
const bookingCategory=(category,work)=>category===all&&work?work.style:category;
function selectBooking(category,work){
  category=bookingCategory(category,work);
  if(category==='Cover-ups'){
    $('request-1').checked=true;
    category=work?.also||'';
  }
  if(category&&category!==all){
    form.querySelector('[name="style"][value="'+category+'"]').checked=true;
  }
  back();
}
$('gallery-book').onclick=()=>selectBooking(filter);
function showRoute(){
  const showing=galleryRoute(location.hash);
  const wasShowing=document.body.classList.contains('gallery-page');
  const index=location.hash==='#gallery';
  filter=styles.find(s=>'#'+shortStyle(s)===location.hash)||all;
  if(viewer.open)viewer.close();
  document.body.classList.toggle('gallery-page',showing);
  $('filters').querySelectorAll('a').forEach(a=>{
    if(a.dataset.filter===filter)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
    if(a.dataset.filter===all)a.href=showing?'#gallery':'#portfolio';
  });
  const heading=!showing?'Portfolio':index?'Tattoo styles':categoryTitle(filter);
  $('folio-title').textContent=heading;
  $('folio-title').setAttribute('aria-level',showing?'1':'2');
  document.title=showing?heading+' — Monik Reede Tattoo':homeTitle;
  $('gallery-actions').hidden=stylePhotos.hidden=!showing;
  gallery.hidden=$('more').hidden=$('folio-controls').hidden=showing;
  $('gallery-book').querySelector('span').textContent=filter==='Cover-ups'?'Book a cover-up':'Book a session';
  
  stylePhotos.replaceChildren();
  if(showing){
    const items=index?featured:byStyle(filter);
    stylePhotos.className=index?'directory':'collection '+shortStyle(filter);
    stylePhotos.dataset.size=items.length;
    const directoryCard=w=>`<a class="piece" href="#${shortStyle(w.style)}">
      <span class="piece-content">
        ${w.image}
        <span class="caption"><span class="piece-title">${seeAll(w.style)}</span>${symbol('arrow')}</span>
      </span>
    </a>`;
    stylePhotos.innerHTML='<div class="pieces">'+items.map(w=>index?directoryCard(w):pieceMarkup(w)).join('')+'</div>';
    
    $('count').textContent=index?'Browse tattoos by style.':heading+', showing '+items.length+' tattoos.';
    window.scrollTo({top:0,behavior:'instant'});
    $('folio-title').focus({preventScroll:true});
    
  }else{
    $('count').textContent='Featured tattoos. Select a style to see the full gallery.';
    if(wasShowing){
      const id=location.hash.slice(1)||'top';
      const returning=id==='portfolio'||!location.hash;
      if(returning&&returnTo){
        const {link,offset}=returnTo;
        window.scrollBy({top:link.getBoundingClientRect().top-offset,behavior:'instant'});
        link.focus({preventScroll:true});
      }else{
        const target=$(id)||$('portfolio');
        target.scrollIntoView({behavior:'instant',block:'start'});
        if(target===$('portfolio'))$('folio-title').focus({preventScroll:true});
      }
      returnTo=null;
    }
  }
  indicatePosition();
}
mountHighlights();
showRoute();
addEventListener('hashchange',showRoute);
function showPicture(position,placement=false){
  current=Math.max(0,Math.min(selection.length-1,position));
  const w=selection[current];
  const frame=$('photo-frame'),framed=!!w.frame;
  const canSwitch=!!(w.full||w.placement);
  alternate=placement&&canSwitch;
  frame.className=framed?(alternate?'placement':'detail'):'';
  frame.style.cssText=alternate?w.full||'':w.frame;
  $('photo').src=alternate&&w.placement?w.placement:w.src;
  $('photo').alt=w.alt+(alternate?', showing the placement':'');
  const label=[w.style==='Cover-ups'?'Cover-up':w.style,w.also].filter(Boolean).join(' · ');
  $('index').textContent=`${label}   /   ${current+1} of ${selection.length}`;
  $('title').textContent=w.title;
  $('alt-photo').hidden=!canSwitch;
  $('alt-photo').textContent=alternate?'See close-up':'See placement';
  $('alt-photo').setAttribute('aria-pressed',String(alternate));
  $('inspire').querySelector('span').textContent=bookingCategory(filter,w)==='Cover-ups'?'Book a cover-up':'Use as inspiration';
  $('prev-photo').hidden=$('next-photo').hidden=selection.length<2;
  $('prev-photo').disabled=current===0;
  $('next-photo').disabled=current===selection.length-1;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-piece]');
  if(!b)return;
  selection=filter===all?featured:byStyle(filter);
  showPicture(selection.findIndex(w=>w.id===b.dataset.piece));
  viewer.showModal();syncReel();
});

viewer.addEventListener('close',syncReel);
$('prev-photo').onclick=()=>showPicture(current-1);
$('next-photo').onclick=()=>showPicture(current+1);
$('alt-photo').onclick=()=>showPicture(current,!alternate);
viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft')showPicture(current-1);
  if(e.key==='ArrowRight')showPicture(current+1);
});
let start;
$('photo').addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
$('photo').addEventListener('touchend',e=>{
  if(!start)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.6)showPicture(current+(dx<0?1:-1));start=null;
},{passive:true});
$('inspire').onclick=()=>{
  const w=selection[current],note=`Inspired by “${w.title}”. `;
  viewer.close();
  selectBooking(filter,w);
  if(document.body.classList.contains('gallery-page')){
    history.replaceState(null,'','#book');
    showRoute();
  }
  if(form.hidden){$('book').scrollIntoView();return}
  if(!$('idea').value.includes(note.trim()))$('idea').value=note+$('idea').value;
  $('idea').dispatchEvent(new Event('input',{bubbles:true}));
  $('form').scrollIntoView({block:'start'});$('idea').focus({preventScroll:true});
};


// Set only after the artist has authorized the Apps Script deployment.
const bookingURL='';
const preview=document.documentElement.hasAttribute('data-preview') || location.protocol==='file:';
const form=$('form'),day=$('day'),photos=[];
let openings=[],sending=false,processing=false;
const dateText=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'long',day:'numeric',timeZone:'UTC'});
const clock=h=>(h%12||12)+':00 PM';
const label=s=>dateText(s.slice(0,10))+' · '+clock(+s.slice(11))+' – '+clock(+s.slice(11)+1)+' ET';
function back(){if(openings.length&&!sending){form.hidden=false;$('done').hidden=true}}
$('back').onclick=back;
async function api(body){
 const response=await fetch(bookingURL,{method:'POST',credentials:'omit',body:JSON.stringify(body),signal:AbortSignal.timeout(35000)});
 if(!response.ok)throw Error();
 return response.json()
}
function times(){
 $('slots').replaceChildren();
 for(const slot of openings.filter(s=>s.startsWith(day.value))){
 const l=document.createElement('label'),r=document.createElement('input'),s=document.createElement('span');
 r.type='radio';r.name='slot';r.value=slot;r.required=true;s.textContent=clock(+slot.slice(11));
 r.onchange=()=>$('slotinfo').textContent=label(slot);
 l.append(r,s);$('slots').append(l)}
 $('slotinfo').textContent='One hour · Eastern time';
}
day.onchange=times;
async function loadSlots(){
 let list=[];
 if(preview){
 $('sn').textContent='Preview only · No booking will be sent';$('send').textContent='Preview consultation';
 for(let i=2;i<16;i++){let d=new Date(Date.now()+86400000*i);if(d.getUTCDay())for(const h of [12,14,16])list.push(d.toISOString().slice(0,10)+'T'+h)}
 }else if(bookingURL)list=(await api({action:'slots'})).slots;
 if(!Array.isArray(list)||!list.length){$('contact').hidden=false;form.hidden=true;return}
 openings=list;day.replaceChildren();
 for(const d of new Set(list.map(s=>s.slice(0,10))))day.add(new Option(dateText(d),d));
 times();$('contact').hidden=true;form.hidden=false;
}
loadSlots().catch(()=>{$('contact').hidden=false});
function thumbs(){
 $('thumbs').replaceChildren();
 photos.forEach((src,i)=>{const b=document.createElement('button'),im=new Image();im.src=src;b.type='button';b.append(im,'Remove ×');b.onclick=()=>{photos.splice(i,1);thumbs()};$('thumbs').append(b)})
}
$('ref').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';$('photoerror').textContent='';
 if(files.length+photos.length>4){$('photoerror').textContent='Choose up to four photos.';return}
 processing=true;e.target.disabled=true;$('send').disabled=true;
 for(const file of files)try{
 if(file.size>12*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error();
 const im=new Image(),url=URL.createObjectURL(file);im.src=url;try{await im.decode()}finally{URL.revokeObjectURL(url)}
 const c=document.createElement('canvas'),scale=Math.min(1,1400/Math.max(im.width,im.height));c.width=im.width*scale;c.height=im.height*scale;
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 const src=c.toDataURL('image/jpeg',.82);if(src.length>2000000)throw Error();photos.push(src);thumbs()
 }catch{$('photoerror').textContent='A photo could not be added. Try a smaller JPEG or PNG.'}
 processing=false;e.target.disabled=false;$('send').disabled=false;
};
form.onsubmit=async e=>{
 e.preventDefault();if(sending||processing)return;
 const data=Object.fromEntries(new FormData(form));data.place=$('place').value;data.photos=photos;data.action='book';
 if(!data.slot)return;
 sending=true;$('send').disabled=true;$('err').textContent='';
 try{
 const res=preview?{ok:true}:await api(data);
 if(res.conflict){$('err').textContent='That time was taken. Please choose another.';await loadSlots();day.focus();return}
 if(!res.ok)throw Error();if(res.emailed===false)$('contact').hidden=false;
 form.hidden=true;$('done').hidden=false;$('result').textContent=preview?'Consultation preview':'Consultation booked';
 $('summary').textContent=[label(data.slot),data.request+' · '+data.style,data.place,data.idea,data.name+' · '+data.email,photos.length+' reference photos',preview?'No email sent or time reserved.':res.emailed===false?'Time reserved. Please message Monik with your photos.':'Tiger Shark Tattoo · Abington, MA'].filter(Boolean).join('\n');
 $('back').hidden=!preview;$('done').focus();if(!preview){openings=[];form.reset();photos.length=0;thumbs()}
 }catch{$('err').textContent='We could not verify the booking. Message Monik before trying again.';$('contact').hidden=false}
 finally{sending=false;$('send').disabled=false}
};

// Only retire the native controls after the interactive version has mounted.
document.body.classList.add('interactive');

$('gallery').remove();
indicatePosition();
