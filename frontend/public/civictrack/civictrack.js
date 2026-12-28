const $=id=>document.getElementById(id),SEV=['Critical','Major','Minor'],CAT=['Roads','Waste','Water'],COL={Critical:0xff5470,Major:0xffb547,Minor:0x3be0e8};
const AREA=['Koramangala','Indiranagar','Whitefield','Hebbal','Jayanagar','Yeshwanthpur'];
let ev=[],n=0,scene,beacons,full=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const count=f=>ev.filter(f).length,stat=(l,v,c)=>`<div style="--c:${c||''}">${l}<strong>${v}</strong></div>`;
function render(){
 $('sev').innerHTML=SEV.map(s=>stat(s,count(e=>e.s===s),`var(--${s})`)).join('');
 $('totals').innerHTML=stat('Active events',count(e=>!e.v))+stat('Sample detections',ev.length)+stat('Verified events',count(e=>e.v));
 const f=$('filter').value,list=ev.filter(e=>f==='All categories'||e.c===f);
 $('feed').innerHTML=list.map(e=>`<li><span>${e.c} issue, ${e.a}</span><span style="color:var(--${e.s})">${e.s}</span></li>`).join('')||'<li>No events yet. Add one in the AI detection lab.</li>';
 $('queue').innerHTML=ev.filter(e=>!e.v).map(e=>`<li><span>${e.c} issue, ${e.a}</span><button data-id="${e.id}">Verify</button></li>`).join('')||'<li>Nothing waiting for verification.</li>';
 $('cats').innerHTML=CAT.map(c=>{const k=count(e=>e.c===c);return `<div style="--c:var(--cyan);margin:12px 0">${c}: ${k}<div class="bar" style="width:${ev.length?k/ev.length*100:0}%"></div></div>`}).join('');
 $('report').textContent=ev.length?`${ev.length} sample incidents, ${count(e=>e.v)} verified (${Math.round(count(e=>e.v)/ev.length*100)}%).`:'No data to report yet.';
 if(beacons){beacons.clear();ev.forEach(e=>{const h=e.s==='Critical'?16:e.s==='Major'?11:7,m=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,h,8),new THREE.MeshBasicMaterial({color:e.v?0x7dffa8:COL[e.s]}));m.position.set(e.x,h/2,e.z);beacons.add(m)})}
}
$('add').onclick=()=>{const r=a=>a[Math.random()*a.length|0],e={id:++n,s:r(SEV),c:r(CAT),a:r(AREA),x:(Math.random()-.5)*50,z:(Math.random()-.5)*50};ev.unshift(e);render();$('last').textContent=`Added: ${e.s.toLowerCase()} ${e.c.toLowerCase()} issue in ${e.a}.`};
$('clear').onclick=()=>{ev=[];$('last').textContent='';render()};
$('queue').onclick=x=>{const e=ev.find(e=>e.id==x.target.dataset.id);if(e){e.v=true;render()}};
$('filter').onchange=render;
const label=()=>$('motion').textContent='Motion: '+(full?'full':'reduced');$('motion').onclick=()=>{full=!full;label()};label();
setInterval(()=>$('clock').textContent=new Date().toLocaleTimeString(),1000);
let R,cam;
try{
 R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));document.body.prepend(R.domElement);
 scene=new THREE.Scene();scene.background=new THREE.Color(0x0a1022);scene.fog=new THREE.Fog(0x0a1022,35,110);
 cam=new THREE.PerspectiveCamera(50,1,.1,300);
 scene.add(new THREE.HemisphereLight(0x8fa8ff,0x10152e,.9),new THREE.GridHelper(120,40,0x27365f,0x1a2547));
 const box=new THREE.BoxGeometry(1,1,1),edge=new THREE.EdgesGeometry(box),mat=new THREE.MeshLambertMaterial({color:0x1c2a58}),lm=new THREE.LineBasicMaterial({color:0x3a5aa8});
 for(let x=-30;x<=30;x+=4)for(let z=-30;z<=30;z+=4){if(Math.abs(x)<3||Math.random()<.2)continue;const m=new THREE.Mesh(box,mat),h=1+Math.random()**3*9;m.scale.set(2.4,h,2.4);m.position.set(x,h/2,z);m.add(new THREE.LineSegments(edge,lm));scene.add(m)}
 beacons=new THREE.Group();scene.add(beacons);
}catch(e){R=null}
const V=(a)=>new THREE.Vector3(...a),secs=[...document.querySelectorAll('section')],links=[...document.querySelectorAll('nav a')];
const path=R&&new THREE.CatmullRomCurve3([[38,34,48],[4,9,34],[-30,16,12],[-14,6,-24],[2,70,8]].map(V));
let t=0;
function frame(){
 const max=document.documentElement.scrollHeight-innerHeight,p=Math.min(1,Math.max(0,scrollY/(max||1)));
 t=full?t+(p-t)*.07:p;
 let cur=0;
 secs.forEach((s,i)=>{const d=s.getBoundingClientRect().top/innerHeight,c=s.firstElementChild,k=Math.max(-1,Math.min(1,d));if(Math.abs(d)<.5)cur=i;
  c.style.transform=full?`translateZ(${-Math.abs(k)*220}px) rotateX(${k*18}deg)`:'none';c.style.opacity=full?1-Math.abs(k)*.6:1});
 links.forEach((a,i)=>a.classList.toggle('on',i===cur));
 if(R){const c=R.domElement;if(c.width!==Math.floor(innerWidth*R.getPixelRatio())||c.height!==Math.floor(innerHeight*R.getPixelRatio())){R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
  cam.position.copy(path.getPoint(full?t:0));cam.lookAt(0,2,0);R.render(scene,cam)}
 requestAnimationFrame(frame);
}
render();frame();
