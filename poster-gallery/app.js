// ponytail: 창 폭에 맞춰 iframe 배율만 바꾼다
const fitScreens=()=>document.querySelectorAll('.screen').forEach(d=>{const f=d.querySelector('iframe');f.style.transform=`scale(${d.clientWidth/1100})`});
const ro=new ResizeObserver(fitScreens);document.querySelectorAll('.screen').forEach(d=>ro.observe(d));fitScreens();

// LECTURE.EXE: 녹음 → 받아쓰기(ref/lecture/transcript.txt 실제 문장) → 요약 → 퀴즈 3문제 → 다시 녹음
(()=>{
const LINES=['안녕하세요. 오늘은 운영체제의 인트로덕션에서 소개해드리는 첫 시간이 되겠습니다.','운영체제라는 것은 일종의 소프트웨어죠.','소프트웨어인데 컴퓨터 하드웨어 바로 윗단에 설치되는 소프트웨어입니다.','좁은 의미로 이야기하는 운영체제를 보통은 커널이라고 부릅니다.','이러한 운영체제의 목적이 무엇이냐 크게 두 가지로 나누어 볼 수가 있습니다.'];
const NOTE=[['운영체제','하드웨어 바로 위, 사용자·프로그램을 잇는 소프트웨어'],['커널','부팅 뒤 늘 메모리에 있는 핵심 (좁은 뜻)'],['목적 1','CPU·메모리·입출력 자원을 효율적·공평하게 관리'],['목적 2','여러 프로그램이 동시에 돌아도 각자 혼자 쓰는 듯 편하게']];
const QUIZ=[['부팅 뒤 늘 메모리에 있는, 좁은 뜻의 운영체제는?',['유틸리티','커널','드라이버'],1],['자원 관리에서 효율성과 함께 챙기는 것은?',['형평성','보안성','이식성'],0],['다음 중 소프트웨어 자원은?',['CPU','메모리','파일'],2]];
const STAGES=['REC','받아쓰기','요약 노트','복습 퀴즈'];
const $=id=>document.getElementById(id),T=$('lecT'),N=$('lecN'),B=$('lecB');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
let step=0,timers=[];
const clear=()=>{timers.forEach(clearInterval);timers=[];B.replaceChildren()};
const head=(i,sub)=>{T.textContent=STAGES[i];N.textContent=sub||`${i+1}/4`};
function rec(){head(0);const r=h('div','rec'),clock=h('span',null,'00:00');r.append(h('i'),clock);const w=h('div','wave');
  for(let i=0;i<18;i++){const b=h('b');b.style.setProperty('--h',(.3+Math.random()*.7).toFixed(2));b.style.animationDelay=`${-Math.random()}s`;w.append(b)}
  B.append(r,w,h('p','src','반효경 「운영체제」 2강 · 앞 10분'));let s=0;
  timers.push(setInterval(()=>{s++;clock.textContent=`${String(s/60|0).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`},1000))}
function type(){head(1);const box=h('div','typed');B.append(box);if(still){LINES.forEach(l=>box.append(h('p',null,l)));return}
  let li=0,ci=0,p=box.appendChild(h('p'));timers.push(setInterval(()=>{if(li>=LINES.length)return;p.textContent=LINES[li].slice(0,++ci);
    if(ci>=LINES[li].length&&++li<LINES.length){ci=0;p=box.appendChild(h('p'))}},45))}
function note(){head(2);const ul=h('ul');NOTE.forEach(([k,v])=>{const li=h('li');li.append(h('b',null,k+' '),v);ul.append(li)});B.append(ul)}
function quiz(q){head(3,`Q${q+1}/3`);const[text,opts,ans]=QUIZ[q],res=h('p','res');B.append(h('p','q',text));
  opts.forEach((o,i)=>{const b=h('button','opt',`${'①②③'[i]} ${o}`);b.type='button';b.onclick=e=>{e.stopPropagation();
    B.querySelectorAll('.opt').forEach((x,j)=>{x.disabled=true;if(j===ans)x.classList.add('ok')});
    if(i!==ans)b.classList.add('no');res.textContent=i===ans?'O 정답!':'X 아쉬워요';};B.append(b)});B.append(res)}
const VIEWS=[rec,type,note,()=>quiz(0),()=>quiz(1),()=>quiz(2)];
const show=()=>{clear();VIEWS[step]()};
const next=()=>{step=(step+1)%VIEWS.length;show()};
$('lec').addEventListener('click',next);show();
})();

// 블럭이 화면 아래에서 15% 들어오면 한 번만 나타난다
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15});
document.querySelectorAll('.archive figure,.perk,.steps li,.board,.stamp,.faq details,.sec-t,.apply>*:not(.stk)').forEach(f=>{f.classList.add('rv');io.observe(f)});

// 팝업: 창을 dialog로 옮기고(상태 유지), 자리에는 같은 높이 빈칸. 원래 자리→가운데로 커지는 FLIP
const pop=document.getElementById('pop');let cur=null,ph=null;
const fly=(el,from,ms)=>{const to=el.getBoundingClientRect();return el.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width})`,transformOrigin:'0 0'},{transform:'none',transformOrigin:'0 0'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:ms,easing:'cubic-bezier(.2,.8,.2,1)'}).finished};
function open(win){const r=win.getBoundingClientRect();ph=document.createElement('div');ph.className='ph';ph.style.height=r.height+'px';win.before(ph);cur=win;pop.append(win);pop.showModal();fly(win,r,450)}
async function close(){if(!cur)return;const win=cur;cur=null;const to=ph.getBoundingClientRect(),from=win.getBoundingClientRect();
  const a=win.animate([{transform:'none',transformOrigin:'0 0'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width})`,transformOrigin:'0 0'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:320,easing:'ease-in'});
  await a.finished;ph.replaceWith(win);pop.close()}
document.querySelectorAll('.archive .win').forEach(w=>{w.addEventListener('click',e=>{if(w.closest('#pop'))return;if(w.closest('figure.dim')){e.stopPropagation();e.preventDefault();return}e.stopPropagation();e.preventDefault();open(w)},true);
  w.querySelector('.r').addEventListener('click',e=>{if(w.closest('#pop')){e.stopPropagation();close()}})});
pop.addEventListener('click',e=>{if(e.target===pop)close()});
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
