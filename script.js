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
const params=new URLSearchParams(location.hash.startsWith('#')&&location.hash.length>1?location.hash.slice(1):location.search);
// La información personalizada se guarda tras # para que WhatsApp consulte una URL corta.
const recipient=(params.get('para')||'').trim().slice(0,150);
const maxAdults=Number(params.get('adultos'));
const maxKids=Number(params.get('ninos')||0);
const names=(params.get('personas')||'').split('~').map(x=>x.trim()).filter(Boolean);
const types=(params.get('tipos')||'').split('~').map(x=>x.trim());
const expectedAdults=names.reduce((n,_,i)=>n+((types[i]||'').toLowerCase()==='adulto'?1:0),0);
const expectedKids=names.reduce((n,_,i)=>n+((types[i]||'').toLowerCase()==='niño'?1:0),0);
const hasRoster=Boolean(recipient&&Number.isInteger(maxAdults)&&maxAdults>=1&&Number.isInteger(maxKids)&&maxKids>=0&&names.length===types.length&&names.length===maxAdults+maxKids&&expectedAdults===maxAdults&&expectedKids===maxKids&&new Set(names.map(x=>x.toLocaleLowerCase('es'))).size===names.length);
const responseName=$('guestName'), attendance=$('attendance'), list=$('authorizedPeople'),countLabel=$('guestCount'),status=$('rsvpStatus');
let rosterVerified=false;
if(recipient){
 $('invitationRecipientWrap').hidden=false;
 $('invitationRecipient').value=recipient;
}
if(hasRoster){
 $('authorizedPeopleWrap').hidden=false;
 names.forEach((name,index)=>{
  const option=document.createElement('option');
  option.value=String(index);
  option.textContent=name;
  responseName.append(option);
  const label=document.createElement('label');
  label.className='authorized-choice';
  const check=document.createElement('input');
  check.type='checkbox';
  check.value=String(index);
  check.name='authorizedAttendees';
  const caption=document.createElement('span');
  caption.textContent=name+(types[index].toLowerCase()==='niño'?' · Niño':'');
  label.append(check,caption);
  list.append(label);
 });
 $('quotaNote').textContent='Tu invitación tiene '+maxAdults+' '+(maxAdults===1?'cupo de adulto':'cupos de adultos')+(maxKids?', y '+maxKids+' '+(maxKids===1?'cupo infantil':'cupos infantiles'):'')+'. Marca únicamente a las personas que asistirán.';
}else{
 $('quotaNote').textContent='Para confirmar, utiliza el enlace personalizado actualizado. Solicítalo a José o Asly si este enlace no muestra los nombres autorizados.';
 $('confirmInvite').disabled=true;
 countLabel.textContent='No se encontró la lista de personas autorizadas en este enlace.';
}
if(hasRoster){
 const button=$('confirmInvite');
 button.disabled=true;
 status.textContent='Verificando los datos de tu invitación…';
 (async()=>{
  if(!window.crypto?.subtle)throw new Error('Verificación no disponible en este navegador');
  const response=await fetch('assets/authorized-rsvp-hashes.json?v=20261201-3',{cache:'no-store'});
  if(!response.ok)throw new Error('No se pudo obtener la lista de verificación');
  const manifest=await response.json();
  const payload=JSON.stringify([recipient,maxAdults,maxKids,names,types]);
  const raw=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  const hash=[...new Uint8Array(raw)].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(manifest.version!==1||!Array.isArray(manifest.hashes)||!manifest.hashes.includes(hash))throw new Error('Invitación modificada');
  rosterVerified=true;
  button.disabled=false;
  status.textContent='';
 })().catch(()=>{
  rosterVerified=false;
  button.disabled=true;
  status.textContent='No se pudo validar esta invitación. Utiliza el enlace actualizado de tu lista o contacta a José y Asly.';
 });
}
function selection(){
 const chosen=[...list.querySelectorAll('input[type=checkbox]:checked')].map(node=>Number(node.value));
 const adults=chosen.filter(i=>(types[i]||'').toLowerCase()==='adulto').length;
 const kids=chosen.filter(i=>(types[i]||'').toLowerCase()==='niño').length;
 return {chosen,adults,kids};
}
function updateSelections(){
 const no=attendance.value==='No';
 list.querySelectorAll('input[type=checkbox]').forEach(box=>{
  box.disabled=no;
  if(no)box.checked=false;
 });
 $('authorizedPeopleWrap').hidden=no||!hasRoster;
 const selected=selection();
 countLabel.textContent=no?'No asistirán personas de esta invitación.':'Personas seleccionadas: '+selected.chosen.length+' de '+names.length+' (adultos: '+selected.adults+', niños: '+selected.kids+').';
}
list.addEventListener('change',updateSelections);
attendance.addEventListener('change',updateSelections);
if(hasRoster)updateSelections();
$('rsvpForm').addEventListener('submit',event=>{
 event.preventDefault();
 if(!hasRoster||!rosterVerified){status.textContent='Necesitas un enlace personalizado actualizado y validado para confirmar.';return;}
 const respondingIndex=Number(responseName.value);
 if(responseName.value===''||!Number.isInteger(respondingIndex)||respondingIndex<0||respondingIndex>=names.length){
  status.textContent='Selecciona el nombre de quien está confirmando.';return;
 }
 const yes=attendance.value==='Sí';
 const {chosen,adults,kids}=selection();
 if(yes&&chosen.length===0){status.textContent='Selecciona al menos una persona que asistirá.';return;}
 if(adults>maxAdults||kids>maxKids){status.textContent='La selección supera los cupos autorizados.';return;}
 const selectedNames=chosen.map(index=>names[index]);
 const attendingText=yes?selectedNames.map(name=>'- '+name).join('\n'):'Ninguna persona asistirá';
 const message='Hola 💕 quiero confirmar la asistencia a la boda de José y Asly.\n\n'
  +'Nombre de la invitación: '+recipient+'\n'
  +'Nombre de quien confirma: '+names[respondingIndex]+'\n'
  +'¿Asistirán?: '+(yes?'Sí':'No')+'\n'
  +'Personas que asistirán:\n'+attendingText+'\n'
  +'Total de asistentes: '+(yes?chosen.length:0)+' (adultos: '+(yes?adults:0)+', niños: '+(yes?kids:0)+')\n'
  +'Cupos autorizados: '+maxAdults+' adultos'+(maxKids?', '+maxKids+' niños':'')+'\n\n'
  +(yes?'¡Nos vemos para celebrar juntos este día tan especial! 💍🥂':'Muchas gracias por la invitación.');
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
