(()=>{
'use strict';
const cfg=window.BODA_CONFIG||{};
const $=id=>document.getElementById(id);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const content=$('invitationContent'),cover=$('portada'),audio=$('musicPlayer'),toggle=$('musicToggle');
let opened=false;
let readerTookControl=false;
// Si la persona desliza mientras se abre el sobre, no forzamos el salto.
const markReaderNavigation=()=>{if(opened)readerTookControl=true;};
window.addEventListener('touchstart',markReaderNavigation,{passive:true});
window.addEventListener('wheel',markReaderNavigation,{passive:true});
window.addEventListener('keydown',event=>{
 if(['ArrowDown','ArrowUp','PageDown','PageUp',' ','Home','End'].includes(event.key))markReaderNavigation();
});
function putPhoto(id,path){
 if(!path||typeof path!=='string')return;
 const el=$(id);if(!el)return;
 const img=new Image();
 img.onload=()=>{el.style.backgroundImage=`url(${JSON.stringify(path)})`;el.classList.add('has-photo');};
 img.onerror=()=>console.warn('Fotografía pendiente de incorporar:',path);
 img.src=path;
}
if (!$('mainPhoto')?.querySelector('.portrait-photo-image')) putPhoto('mainPhoto',cfg.fotoPrincipal);
(cfg.fotosHistoria||[]).slice(0,2).forEach((path,i)=>putPhoto('storyPhoto'+(i+1),path));
function setMusicButton(){toggle.innerHTML=audio.paused?'<span aria-hidden="true">♫</span><span class="music-label">Reproducir música</span>':'<span aria-hidden="true">Ⅱ</span><span class="music-label">Pausar música</span>';}
const musicSource=typeof cfg.musica==='string'?cfg.musica.trim():'';
const musicStart=Math.max(0,Number(cfg.inicioMusica)||0);
function seekMusicStart(){
 if(!musicStart||audio.readyState<1)return;
 const target=Number.isFinite(audio.duration)?Math.min(musicStart,Math.max(0,audio.duration-.25)):musicStart;
 if(Math.abs(audio.currentTime-target)<.15)return;
 try{audio.currentTime=target;}catch(e){console.warn('No se pudo fijar el inicio de la música:',e);}
}
// Preparar los metadatos antes de abrir el sobre: el salto a 1:32 debe
// suceder ANTES de que se escuche la canción, no después de empezar en 0:00.
audio.addEventListener('loadedmetadata',seekMusicStart);
if(musicSource){
 audio.preload='metadata';
 audio.src=musicSource;
 audio.load();
}
function playMusicOnOpen(){
 if(!musicSource)return;
 toggle.hidden=false;
 seekMusicStart();
 audio.play().then(setMusicButton).catch(()=>{
  setMusicButton();
  console.warn('El navegador requiere pulsar Reproducir música para activar el audio.');
 });
}
toggle.addEventListener('click',()=>{
 if(audio.paused){
  if(audio.ended)seekMusicStart();
  audio.play().then(setMusicButton).catch(setMusicButton);
 }else{audio.pause();setMusicButton();}
});
audio.addEventListener('ended',()=>{
 seekMusicStart();
 audio.play().then(setMusicButton).catch(setMusicButton);
});
audio.addEventListener('error',()=>{setMusicButton();console.warn('No se pudo cargar el archivo de música.');});
$('openInvite').addEventListener('click',()=>{
 if(opened)return;opened=true;
 playMusicOnOpen(); // solo tras la acción del invitado
 cover.classList.add('is-opening');
 $('openInvite').setAttribute('aria-disabled','true');
 $('coverHint').textContent='Nuestra historia comienza…';
 // La tarjeta tarda aprox. 2.45 s en salir del sobre: dejar tiempo para contemplarla.
 const delay=reduced?2400:4800;
 window.setTimeout(()=>{
  content.classList.add('active');content.inert=false;
  $('presentacion').classList.add('visible');
  // Respetar el gesto manual y evitar que la página arrastre al invitado.
  if(!readerTookControl){
   $('presentacion').scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});
  }
 },delay);
});
const revealObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 entries.forEach(({target,isIntersecting})=>{if(isIntersecting){target.classList.add('visible');revealObserver.unobserve(target);}});
},{threshold:.12,rootMargin:'0px 0px -8% 0px'}):null;
document.querySelectorAll('.animated-scene,.location-block,.reveal').forEach(el=>{if(revealObserver)revealObserver.observe(el);else el.classList.add('visible');});
function updateProgress(){const max=document.documentElement.scrollHeight-window.innerHeight;const frac=max>0?Math.max(0,Math.min(1,scrollY/max)):0;$('readingProgress').style.width=(frac*100)+'%';}
window.addEventListener('scroll',updateProgress,{passive:true});window.addEventListener('resize',updateProgress);updateProgress();
function updateClock(){
 const eventDate=/^\d{4}-\d{2}-\d{2}$/.test(cfg.fecha||'')?cfg.fecha:'2026-12-26';
 const hasHour=/^([01]\d|2[0-3]):[0-5]\d$/.test(cfg.horaCeremonia||'');
 const target=new Date(`${eventDate}T${hasHour?cfg.horaCeremonia:'00:00'}:00-05:00`);
 const remaining=Math.max(0,target.getTime()-Date.now());
 const parts={days:Math.floor(remaining/86400000),hours:Math.floor((remaining%86400000)/3600000),minutes:Math.floor((remaining%3600000)/60000),seconds:Math.floor((remaining%60000)/1000)};
 Object.entries(parts).forEach(([id,n])=>$(id).textContent=id==='days'?String(n):String(n).padStart(2,'0'));
 // El contador solo actualiza cifras: el mensaje bajo la cuenta es texto fijo del HTML.
}
updateClock();window.setInterval(updateClock,1000);
const params=new URLSearchParams(location.search);
const token=params.get('invitado');
const registered=token&&cfg.invitados&&Object.prototype.hasOwnProperty.call(cfg.invitados,token)?cfg.invitados[token]:null;
// Compatibilidad con los enlaces personalizados de la lista de invitados.
const para=(params.get('para')||'').trim().slice(0,150);
const adultos=Number(params.get('adultos'));
const linked=para&&Number.isInteger(adultos)&&adultos>=1&&adultos<=20?{nombre:para,cupos:adultos}:null;
const invited=registered||linked;
const guestCount=$('guestCount');
const quota=invited?Math.max(1,Math.min(20,Math.floor(Number(invited.cupos)||1))):20;
guestCount.innerHTML='';
for(let number=1;number<=quota;number++){
 const option=document.createElement('option');
 option.value=String(number);
 option.textContent=number===1?'1 persona':number+' personas';
 guestCount.appendChild(option);
}
guestCount.value='1';
if(invited){
 $('invitationRecipientWrap').hidden=false;
 $('invitationRecipient').value=invited.nombre||'';
 $('quotaNote').textContent=`Tu invitación tiene un máximo de ${quota} ${quota===1?'cupo':'cupos'}. Puedes confirmar desde 1 hasta ${quota} ${quota===1?'persona':'personas'}, según quienes realmente asistan.`;
}
const status=$('rsvpStatus');
$('attendance').addEventListener('change',()=>{
 const declined=$('attendance').value==='No';
 guestCount.disabled=declined;
 $('companions').disabled=declined;
 if(declined)guestCount.value='1';
});
$('rsvpForm').addEventListener('submit',e=>{
 e.preventDefault();const name=$('guestName').value.trim(),yes=$('attendance').value==='Sí',count=yes?Number($('guestCount').value):0,max=quota;
 if(!name){status.textContent='Por favor, escribe tu nombre.';return}
 if(yes&&(!Number.isInteger(count)||count<1||count>max)){status.textContent=`El número de personas debe estar entre 1 y ${max}.`;return}
 const companions=yes?$('companions').value.trim():'No asistiré';
 const recipient=invited?.nombre?.trim()||'';
 const message=`Hola 💕 quiero confirmar mi asistencia a la boda de José y Asly.\n\n${recipient?'Nombre de la invitación: '+recipient+'\n':''}Nombre de quien confirma: ${name}\n\n¿Asistiré?: ${yes?'Sí':'No'}${yes?'\nAsistiré con: '+(companions||'Sin acompañantes')+'\nNúmero de personas: '+count:''}\n\n${yes?'¡Nos vemos para celebrar juntos este día tan especial! 💍🥂':'Muchas gracias por la invitación.'}`;
 const phone=String(cfg.whatsapp||'').replace(/\D/g,'');
 if(!/^\d{10,15}$/.test(phone)){
  status.textContent='El número de WhatsApp de confirmaciones está pendiente. Puedes copiar el mensaje para enviarlo al contacto que indiquen los novios.';
  $('copyMessage')?.remove();const btn=document.createElement('button');btn.id='copyMessage';btn.type='button';btn.className='cta';btn.textContent='COPIAR MENSAJE';
  btn.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(message);status.textContent='Mensaje copiado. Aún no está configurado el WhatsApp de destino.'}catch{status.textContent='No se pudo copiar; vuelve a intentar desde un navegador seguro.'}});status.after(btn);return;
 }
 status.textContent='Se abrirá WhatsApp. Recuerda enviar el mensaje para confirmar; la página no registra confirmaciones automáticamente.';
 window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');
});
})();
