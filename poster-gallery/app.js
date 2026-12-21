// ponytail: 창 폭에 맞춰 iframe 배율만 바꾼다
// 창 속 페이지는 data-w(기본 1100) 폭으로 그린 뒤 창에 맞게 줄인다
const fitScreens=()=>document.querySelectorAll('.screen').forEach(d=>{const f=d.querySelector('iframe'),cw=d.clientWidth;if(!cw)return;
  // 폰에서는 폰 폭(430)으로 그려서 글자가 거의 원래 크기로 보이게
  const w=innerWidth<=720?430:(+f.dataset.w||1100);f.style.width=w+'px';f.style.height=w*d.clientHeight/cw+'px';f.style.transform=`scale(${cw/w})`});
const ro=new ResizeObserver(fitScreens);document.querySelectorAll('.screen').forEach(d=>ro.observe(d));fitScreens();


// 블럭이 화면 아래에서 15% 들어오면 한 번만 나타난다
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:0});
document.querySelectorAll('.archive figure,.perk,.steps li,.board,.tower,.faq details,.sec-t,.apply>*:not(.stk)').forEach(f=>{f.classList.add('rv');io.observe(f)});

// 팝업: 창을 dialog로 옮기고(상태 유지), 자리에는 같은 높이 빈칸. 원래 자리→가운데로 커지는 FLIP
const pop=document.getElementById('pop');let cur=null,ph=null;
const fly=(el,from,ms)=>{const to=el.getBoundingClientRect();return el.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width})`,transformOrigin:'0 0'},{transform:'none',transformOrigin:'0 0'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:ms,easing:'cubic-bezier(.2,.8,.2,1)'}).finished};
function open(win){const f=win.querySelector("iframe[data-src]:not([src])");if(f)f.src=f.dataset.src;const r=win.getBoundingClientRect();ph=document.createElement('div');ph.className='ph';ph.style.height=r.height+'px';win.before(ph);cur=win;pop.append(win);pop.showModal();fly(win,r,450)}
async function close(){if(!cur)return;const win=cur;cur=null;const to=ph.getBoundingClientRect(),from=win.getBoundingClientRect();
  const a=win.animate([{transform:'none',transformOrigin:'0 0'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width})`,transformOrigin:'0 0'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:320,easing:'ease-in'});
  await a.finished;ph.replaceWith(win);pop.close()}
document.querySelectorAll('.archive .win').forEach(w=>{w.addEventListener('click',e=>{if(w.closest('#pop'))return;if(w.closest('figure.dim')){e.stopPropagation();e.preventDefault();return}e.stopPropagation();e.preventDefault();open(w)},true);
  w.querySelector('.r').addEventListener('click',e=>{if(w.closest('#pop')){e.stopPropagation();close()}})});
pop.addEventListener('click',e=>{if(e.target===pop)close()});
pop.querySelector('.pop-x').addEventListener('click',close);
pop.addEventListener('cancel',e=>{e.preventDefault();close()});

// D-day: 마감 시각은 #dday의 data-deadline 하나만 고치면 된다
(()=>{const el=document.getElementById('dday'),foot=document.getElementById('ddayFoot');if(!el)return;
  const end=new Date(el.dataset.deadline),days=Math.ceil((end-Date.now())/864e5);
  const label=days>0?`D-${days}`:days===0?'D-DAY':'마감';
  el.querySelector('b').textContent=label;
  if(foot)foot.textContent=days>=0?`모집 마감 ${end.getMonth()+1}월 ${end.getDate()}일 · ${label}`:'이번 모집은 마감됐어요. 다음 기수에서 만나요!';})();
// 아카이브 분야 칩: 안 맞는 작품은 흐리게(배치는 그대로)
(()=>{const chips=[...document.querySelectorAll('.chip')];
  chips.forEach(c=>c.addEventListener('click',()=>{const f=c.dataset.f;
    chips.forEach(x=>{x.classList.toggle('on',x===c);x.setAttribute('aria-pressed',x===c)});
    document.querySelectorAll('.archive figure').forEach(fig=>fig.classList.toggle('dim',f!=='all'&&fig.dataset.tag!==f));}));
  chips.forEach(x=>x.setAttribute('aria-pressed',x.classList.contains('on')));})();
// ponytail: 지원서 주소가 아직 없음. 받으면 data-apply 링크의 href만 바꾸면 된다
document.querySelectorAll('[data-apply]').forEach(a=>{if(a.getAttribute('href')==='#')a.addEventListener('click',e=>{e.preventDefault();a.querySelector('i').textContent='🛠';a.firstChild.textContent='지원서 준비 중이에요 ';})});

// ===== 인터랙션 =====
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,fine=matchMedia('(pointer:fine)').matches;
const stickers=[...document.querySelectorAll('.stk,.haha')];
// 스티커 드래그(마우스) / 톡 치면 통(터치)
stickers.forEach(el=>{
  const boing=()=>{el.classList.remove('boing');void el.offsetWidth;el.classList.add('boing')};
  if(!fine)return;
  let sx,sy,ox,oy;
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('grab');
    sx=e.clientX;sy=e.clientY;ox=parseFloat(el.style.getPropertyValue('--dx'))||0;oy=parseFloat(el.style.getPropertyValue('--dy'))||0});
  el.addEventListener('pointermove',e=>{if(!el.classList.contains('grab'))return;
    el.style.setProperty('--dx',ox+e.clientX-sx+'px');el.style.setProperty('--dy',oy+e.clientY-sy+'px')});
  const drop=()=>{if(!el.classList.contains('grab'))return;el.classList.remove('grab');boing()};
  el.addEventListener('pointerup',drop);el.addEventListener('pointercancel',drop);
});
// 스크롤 시차: 스티커마다 다른 속도로 살짝 뜬다
if(!calm&&fine){const speed=stickers.map((_,i)=>[.06,-.05,.1,-.08,.04][i%5]);let ticking=false;
  const para=()=>{ticking=false;stickers.forEach((el,i)=>{const r=el.getBoundingClientRect(),mid=r.top+r.height/2-innerHeight/2;el.style.setProperty('--py',(-mid*speed[i]).toFixed(1)+'px')})};
  addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(para)}},{passive:true});para();}
// 커서 반짝이(마우스만)
if(fine&&!calm){let last=0;addEventListener('pointermove',e=>{const t=performance.now();if(t-last<45||e.pointerType!=='mouse')return;last=t;
  const s=document.createElement('i');s.className='spark';s.style.left=e.clientX+'px';s.style.top=e.clientY+'px';
  s.style.setProperty('--sx',(Math.random()*40-20)+'px');s.style.setProperty('--sy',(Math.random()*30+10)+'px');
  if(Math.random()<.35)s.style.background='#f7a3c6';document.body.append(s);s.addEventListener('animationend',()=>s.remove())},{passive:true})}
// 혜택 카드 기울기
if(fine&&!calm)document.querySelectorAll('.perk').forEach(c=>{
  c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    c.style.setProperty('--ry',(x*10).toFixed(2)+'deg');c.style.setProperty('--rx',(-y*10).toFixed(2)+'deg')});
  c.addEventListener('pointerleave',()=>{c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg')})});
// 버튼 자석 + 누르면 별 터짐
document.querySelectorAll('.btn').forEach(b=>{
  if(fine&&!calm){b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();
      b.style.setProperty('--mx',((e.clientX-r.left-r.width/2)*.18).toFixed(1)+'px');b.style.setProperty('--my',((e.clientY-r.top-r.height/2)*.3).toFixed(1)+'px')});
    b.addEventListener('pointerleave',()=>{b.style.setProperty('--mx','0px');b.style.setProperty('--my','0px')})}
  b.addEventListener('click',e=>{if(calm)return;const r=b.getBoundingClientRect();
    for(let i=0;i<14;i++){const s=document.createElement('i'),a=i/14*Math.PI*2,d=60+Math.random()*60;s.className='spark';
      s.style.left=r.left+r.width/2+'px';s.style.top=r.top+r.height/2+'px';s.style.width=s.style.height='18px';
      s.style.setProperty('--sx',Math.cos(a)*d+'px');s.style.setProperty('--sy',Math.sin(a)*d+'px');if(i%2)s.style.background='#f7a3c6';
      document.body.append(s);s.addEventListener('animationend',()=>s.remove())}})});
// 제목 글자 나누기(마우스 올리면 한 글자씩 통통)
document.querySelectorAll('.ttl .sf').forEach(t=>{const txt=t.textContent;
  t.innerHTML=`<span class="sr">${txt}</span>`+[...txt].map(c=>c===' '?' ':`<span class="ch" aria-hidden="true">${c}</span>`).join('')});
