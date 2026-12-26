function format12(time) {
  const [h, m] = time.split(' ')[0].split(':').map(Number);
  const hour = h % 12 || 12;
  const period = h < 12 ? 'صباحًا' : 'مساءً';
  return `${hour}:${String(m).padStart(2,'0')} ${period}`;
}
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const pages = ['home','quran','adhkar','daily','prayer','qibla'];
let currentSurah = null, currentAyahFont = 25, prayerData = null, userCoords = null, goal = 5, readPages = 0;
let selectedReciter = 'ar.alafasy', selectedReciterName = 'مشاري راشد العفاسي', audioPlaylist = [], audioIndex = 0;
const prayerNames = {Fajr:'الفجر',Sunrise:'الشروق',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function showPage(name){pages.forEach(p=>$('#page-'+p).classList.toggle('active',p===name));$$('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===name));$('#sidebar').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'});if(name==='quran'&&!$('#surahList').dataset.loaded)loadSurahs();}
$$('[data-page]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.go)));
$('#menuBtn').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
$('#todayDate').textContent=new Intl.DateTimeFormat('ar-EG',{weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(new Date());

async function loadSurahs(){
 const list=$('#surahList');
 try{
  const r=await fetch('https://api.alquran.cloud/v1/surah'); if(!r.ok) throw Error();
  const data=(await r.json()).data; list.dataset.loaded='1'; list.innerHTML='';
  data.forEach(s=>{const b=document.createElement('button');b.className='surah-item';b.dataset.name=s.name;b.innerHTML=`<span class="surah-number"><span>${s.number}</span></span><span class="surah-info"><b>${s.englishName}</b><small>${s.numberOfAyahs} آية · ${s.revelationType==='Meccan'?'مكية':'مدنية'}</small></span><span class="surah-ar">${s.name}</span>`;b.addEventListener('click',()=>loadSurah(s.number,s.name,s.numberOfAyahs,s.revelationType));list.appendChild(b)});
 }catch(e){list.innerHTML='<div class="loading">تعذر تحميل السور. تحقق من اتصال الإنترنت ثم أعد تحميل الصفحة.</div>'}
}
$('#surahSearch').addEventListener('input',e=>{$$('.surah-item').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
async function loadSurah(num,name,count,type){
 currentSurah={num,name};$$('.surah-item').forEach(b=>b.classList.toggle('active',b.querySelector('.surah-number span').textContent==num));
 $('#currentSurah').textContent=name;$('#surahMeta').textContent=`${count} آية · ${type==='Meccan'?'مكية':'مدنية'}`;$('#ayahContainer').innerHTML='<div class="loading">جارٍ تحميل الآيات...</div>';
 try{const r=await fetch(`https://api.alquran.cloud/v1/surah/${num}`);if(!r.ok)throw Error();const data=(await r.json()).data;let html=num!==1&&num!==9?'<div class="bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>':'';html+=data.ayahs.map(a=>`<span class="ayah">${a.text} <span class="ayah-end">${a.numberInSurah}</span> </span>`).join('');$('#ayahContainer').innerHTML=html;$$('.ayah').forEach(a=>a.style.fontSize=currentAyahFont+'px');$('#audioStatus').textContent='يمكنك الاستماع إلى تلاوة السورة';}
 catch(e){$('#ayahContainer').innerHTML='<div class="loading">تعذر تحميل السورة. تحقق من الإنترنت.</div>'}
}
$('#fontUp').onclick=()=>{currentAyahFont=Math.min(40,currentAyahFont+2);$$('.ayah').forEach(a=>a.style.fontSize=currentAyahFont+'px')};
$('#fontDown').onclick=()=>{currentAyahFont=Math.max(17,currentAyahFont-2);$$('.ayah').forEach(a=>a.style.fontSize=currentAyahFont+'px')};
const quranAudio = $('#audioPlayer');
function setAudioStatus(message){ $('#audioStatus').textContent = message; }
function audioSurahUrl(edition, surah){ return `https://cdn.islamic.network/quran/audio-surah/128/${edition}/${surah}.mp3`; }
async function prepareAyahFallback(){
 if(!currentSurah) return false;
 try{
   const response = await fetch(`https://api.alquran.cloud/v1/surah/${currentSurah.num}/${selectedReciter}`);
   if(!response.ok) throw new Error('API response not OK');
   const payload = await response.json();
   const urls = (payload?.data?.ayahs || []).map(a=>a.audio).filter(Boolean);
   if(!urls.length) throw new Error('No audio URLs');
   audioPlaylist = urls; audioIndex = 0;
   quranAudio.pause(); quranAudio.src = audioPlaylist[0]; quranAudio.load();
   quranAudio.onended = ()=>{
     audioIndex++;
     if(audioIndex < audioPlaylist.length){
       quranAudio.src=audioPlaylist[audioIndex]; quranAudio.load();
       quranAudio.play().catch(()=>setAudioStatus('اضغط تشغيل لمتابعة الآيات التالية.'));
     } else setAudioStatus('انتهت تلاوة السورة.');
   };
   setAudioStatus('تم تجهيز التلاوة آيةً آية. اضغط تشغيل في المشغل.');
   return true;
 }catch(error){ setAudioStatus('تعذر الوصول إلى خادم الصوت. جرّب قارئاً آخر أو تحقق من اتصال الإنترنت.'); return false; }
}
$('#playSurah').onclick=async()=>{
 if(!currentSurah){toast('اختر سورة أولاً');return;}
 quranAudio.pause(); quranAudio.onended=null; audioPlaylist=[]; audioIndex=0;
 quranAudio.src=audioSurahUrl(selectedReciter,currentSurah.num); quranAudio.load();
 setAudioStatus(`جارٍ تحميل سورة ${currentSurah.name} بصوت ${selectedReciterName}...`);
 try{
   await quranAudio.play();
   setAudioStatus(`تُتلى سورة ${currentSurah.name} بصوت ${selectedReciterName}`);
 }catch(error){
   setAudioStatus('لم يبدأ ملف السورة؛ نحاول مساراً بديلاً...');
   const ok=await prepareAyahFallback();
   if(ok) quranAudio.play().then(()=>setAudioStatus(`تُتلى سورة ${currentSurah.name} بصوت ${selectedReciterName}`)).catch(()=>setAudioStatus('اضغط زر التشغيل داخل مشغل الصوت لبدء التلاوة.'));
 }
};
$$('.reciter-card').forEach(card=>card.addEventListener('click',()=>{
 $$('.reciter-card').forEach(c=>c.classList.toggle('selected',c===card));
 selectedReciter=card.dataset.reciter; selectedReciterName=card.dataset.name;
 $('#selectedReciterLabel').textContent=`القارئ المختار: ${selectedReciterName}`;
 quranAudio.pause(); quranAudio.removeAttribute('src'); quranAudio.load(); quranAudio.onended=null;
 setAudioStatus(`تم اختيار ${selectedReciterName}. اختر سورة ثم اضغط الاستماع.`);
}));
quranAudio.addEventListener('error',()=>{
 if(currentSurah && !audioPlaylist.length){
   setAudioStatus('تعذر تحميل الملف المباشر؛ نحاول تشغيل الآيات من مصدر بديل...');
   prepareAyahFallback();
 } else setAudioStatus('تعذر تحميل الصوت. تحقق من اتصال الإنترنت أو جرّب قارئاً آخر.');
});
quranAudio.addEventListener('playing',()=>{if(currentSurah)setAudioStatus(`التلاوة تعمل الآن · ${selectedReciterName}`)});

const adhkar={
 morning:[
 ['أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.','مرة واحدة'],
 ['اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.','مرة واحدة'],
 ['سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.','١٠٠ مرة'],
 ['رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا.','٣ مرات']
 ],
 evening:[
 ['أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.','مرة واحدة'],
 ['اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.','مرة واحدة'],
 ['أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.','٣ مرات'],
 ['سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.','١٠٠ مرة']
 ],
 after:[
 ['أَسْتَغْفِرُ اللَّهَ.','٣ مرات'],
 ['اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.','مرة واحدة'],
 ['سُبْحَانَ اللَّهِ.','٣٣ مرة'],
 ['الْحَمْدُ لِلَّهِ.','٣٣ مرة'],
 ['اللَّهُ أَكْبَرُ.','٣٣ مرة']
 ],
 general:[
 ['سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.','كررها ما شئت'],
 ['لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.','كنز من كنوز الجنة'],
 ['اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.','كررها ما شئت'],
 ['أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.','كررها ما شئت']
 ]};
function renderDhikr(kind){$('#dhikrList').innerHTML='';adhkar[kind].forEach(([txt,amount],i)=>{const card=document.createElement('article');card.className='dhikr-card';card.innerHTML=`<p>${txt}</p><div class="dhikr-foot"><span class="dhikr-count">${amount}</span><button class="count-btn">تسبيح · <span>0</span></button></div>`;let n=0;const btn=$('button',card);btn.onclick=()=>{n++;$('span',btn).textContent=n;if(n>=({ '٣٣ مرة':33,'١٠٠ مرة':100,'٣ مرات':3,'مرة واحدة':1}[amount]||1)){btn.classList.add('done');btn.textContent='تمّ الذكر ✓'} };$('#dhikrList').appendChild(card)})}
$$('.tab').forEach(b=>b.onclick=()=>{$$('.tab').forEach(x=>x.classList.toggle('active',x===b));renderDhikr(b.dataset.kind)});renderDhikr('morning');

function updateDaily(){const pct=Math.min(100,readPages/goal*100);$('#progressText').textContent=`${readPages} / ${goal} صفحات`,$('#progressBar').style.width=pct+'%';$('#pagesRead').textContent=readPages;if(readPages>=goal)toast('ما شاء الله! أتممت وردك اليومي.')}
$$('[data-goal]').forEach(b=>b.onclick=()=>{goal=+b.dataset.goal;$$('[data-goal]').forEach(x=>x.classList.toggle('selected',x===b));updateDaily()});
$('#increasePage').onclick=()=>{readPages++;updateDaily()};$('#decreasePage').onclick=()=>{readPages=Math.max(0,readPages-1);updateDaily()};$('#resetDaily').onclick=()=>{readPages=0;updateDaily()};updateDaily();

function getCoords(){return new Promise((resolve,reject)=>{if(!navigator.geolocation)return reject(Error('المتصفح لا يدعم تحديد الموقع'));navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude}),e=>reject(e),{enableHighAccuracy:true,timeout:15000})})}
function bearing(lat1,lon1,lat2,lon2){const toRad=x=>x*Math.PI/180;const y=Math.sin(toRad(lon2-lon1))*Math.cos(toRad(lat2));const x=Math.cos(toRad(lat1))*Math.sin(toRad(lat2))-Math.sin(toRad(lat1))*Math.cos(toRad(lat2))*Math.cos(toRad(lon2-lon1));return (Math.atan2(y,x)*180/Math.PI+360)%360}
async function locate(){
 try{
  toast('جارٍ تحديد موقعك...');userCoords=await getCoords();const {lat,lon}=userCoords;$('#locationLabel').textContent=`${lat.toFixed(2)}, ${lon.toFixed(2)}`;$('#prayerLocation').textContent=`خط العرض ${lat.toFixed(4)} · خط الطول ${lon.toFixed(4)}`;$('#qiblaLocation').textContent='تم تحديد موقعك بنجاح';
  const angle=bearing(lat,lon,21.4225,39.8262);$('#qiblaDegree').textContent=Math.round(angle)+'°';$('#qiblaDirection').textContent='من اتجاه الشمال مع عقارب الساعة';$('#needle').style.transform=`rotate(${angle}deg)`;
  await loadPrayerTimes(lat,lon);toast('تم تحديد الموقع وتحديث البيانات');
 }catch(e){toast(e.code===1?'لم تسمح بالوصول إلى الموقع. فعّل إذن الموقع من المتصفح.':'تعذر تحديد الموقع. تحقق من إعدادات الجهاز.')}
}
$('#locateBtn').onclick=locate;$('#qiblaLocateBtn').onclick=locate;
async function loadPrayerTimes(lat,lon){
 const method=$('#methodSelect').value;try{const r=await fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=${method}`);if(!r.ok)throw Error();const data=(await r.json()).data;prayerData=data;const t=data.timings;const order=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];const now=new Date();const mins=now.getHours()*60+now.getMinutes();let next=order.find(k=>{const [h,m]=t[k].split(' ')[0].split(':').map(Number);return h*60+m>mins});if(!next)next='Fajr';$('#nextPrayerName').textContent=prayerNames[next];$('#nextPrayerTime').textContent=format12(t[next]);$('#prayerGrid').innerHTML=order.map(k=>`<div class="panel prayer-card ${k===next?'next':''}"><div class="prayer-icon">${({Fajr:'☀',Sunrise:'◌',Dhuhr:'☼',Asr:'◷',Maghrib:'◒',Isha:'☾'})[k]}</div><b>${prayerNames[k]}</b><strong>${format12(t[k])}</strong></div>`).join('');$('#hijriDate').textContent=`${data.date.hijri.day} ${data.date.hijri.month.ar} ${data.date.hijri.year} هـ`;}
 catch(e){$('#prayerGrid').innerHTML='<div class="panel empty-state">تعذر تحميل المواقيت. تحقق من اتصال الإنترنت.</div>'}
}
$('#methodSelect').onchange=()=>{if(userCoords)loadPrayerTimes(userCoords.lat,userCoords.lon)};

// شاشة الافتتاح والوضع الليلي
(function(){
 const intro=document.getElementById('introScreen');
 window.addEventListener('load',()=>setTimeout(()=>intro&&intro.classList.add('hide'),1500));
 const saved=localStorage.getItem('noor-theme');
 if(saved==='dark') document.body.classList.add('dark');
 const toggle=document.getElementById('themeToggle');
 function updateThemeButton(){
   if(!toggle)return;
   const dark=document.body.classList.contains('dark');
   toggle.innerHTML=dark?'☀ <span>الوضع النهاري</span>':'☾ <span>الوضع الليلي</span>';
   toggle.setAttribute('aria-label',dark?'تفعيل الوضع النهاري':'تفعيل الوضع الليلي');
 }
 updateThemeButton();
 if(toggle)toggle.addEventListener('click',()=>{
   document.body.classList.toggle('dark');
   localStorage.setItem('noor-theme',document.body.classList.contains('dark')?'dark':'light');
   updateThemeButton();
 });
})();

// مشغل الأذان والتنبيه عند دخول وقت الصلاة (طالما الصفحة مفتوحة)
const adhanSources={
 Fajr:'https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_01_Fajr_Adhan.mp3',
 Dhuhr:'https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_02_Dhuhr_Adhan.mp3',
 Asr:'https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_03_Asr_Adhan.mp3',
 Maghrib:'https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_04_Maghrib_Adhan.mp3',
 Isha:'https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_05_Isha_Adhan.mp3'
};
let adhanEnabled=false, lastAdhanKey='';
const adhanAudio=$('#adhanPlayer');
function playAdhan(prayer='Dhuhr'){
 const src=adhanSources[prayer]||adhanSources.Dhuhr;
 if(adhanAudio.src!==src)adhanAudio.src=src;
 adhanAudio.play().then(()=>{$('#adhanStatus').textContent=`يُشغَّل أذان ${prayerNames[prayer]||'الصلاة'} الآن`}).catch(()=>{$('#adhanStatus').textContent='لم يبدأ الصوت. اضغط تشغيل في مشغل الأذان واسمح بالصوت من المتصفح.';toast('اسمح بتشغيل الصوت من المتصفح ثم جرّب مرة أخرى')});
}
$('#testAdhan').addEventListener('click',()=>playAdhan('Dhuhr'));
adhanAudio.addEventListener('error',()=>{$('#adhanStatus').textContent='تعذر تحميل ملف الأذان. تحقق من اتصال الإنترنت.'});
$('#enableAdhan').addEventListener('click',()=>{
 adhanEnabled=!adhanEnabled;
 $('#enableAdhan').textContent=adhanEnabled?'إيقاف الأذان التلقائي':'تفعيل الأذان التلقائي';
 $('#enableAdhan').classList.toggle('selected',adhanEnabled);
 $('#adhanStatus').textContent=adhanEnabled?'تم التفعيل. سيعمل الأذان عند دخول الوقت والصفحة مفتوحة.':'الأذان التلقائي متوقف';
 if(adhanEnabled){
   // محاولة تشغيل قصيرة داخل تفاعل المستخدم لتهيئة صلاحية الصوت؛ لا نبدأ أذاناً كاملاً هنا.
   adhanAudio.src=adhanSources.Dhuhr;
   adhanAudio.load();
 }
});
function checkAdhanTime(){
 if(!adhanEnabled||!prayerData)return;
 const now=new Date(), minute=now.getHours()*60+now.getMinutes();
 for(const key of ['Fajr','Dhuhr','Asr','Maghrib','Isha']){
   const [h,m]=prayerData.timings[key].split(' ')[0].split(':').map(Number);
   const prayerMinute=h*60+m;
   const stamp=`${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${key}`;
   if(minute===prayerMinute&&lastAdhanKey!==stamp){lastAdhanKey=stamp;playAdhan(key);break;}
 }
}
setInterval(checkAdhanTime,15000);

// =====================================
// نظام التحديات اليومية والنقاط والمستويات
// =====================================

// ==========================================
// نظام نور المطور: التحديات والنقاط والإنجازات
// ==========================================
(function initNoorAdvanced() {
  const KEY = 'noor-xp-system-v1';

  const levels = [
    { name: 'مبتدئ', xp: 0 },
    { name: 'مجتهد', xp: 100 },
    { name: 'مواظب', xp: 300 },
    { name: 'متقدم', xp: 600 },
    { name: 'متميز', xp: 1000 },
    { name: 'صاحب ورد', xp: 1500 }
  ];

  const pool = [
    { id: 'pages', name: 'قراءة صفحتين من القرآن', points: 20, icon: '📖' },
    { id: 'morning', name: 'إتمام أذكار الصباح', points: 15, icon: '🌅' },
    { id: 'evening', name: 'إتمام أذكار المساء', points: 15, icon: '🌙' },
    { id: 'listen', name: 'الاستماع إلى سورة كاملة', points: 20, icon: '🎧' },
    { id: 'juz', name: 'قراءة جزء من القرآن', points: 50, icon: '🏆' },
    { id: 'memorize', name: 'حفظ 3 آيات جديدة', points: 30, icon: '🧠' },
    { id: 'revision', name: 'مراجعة 5 آيات محفوظة', points: 25, icon: '🔁' },
    { id: 'repeat', name: 'قراءة صفحة بتدبر وتركيز', points: 20, icon: '✨' },
    { id: 'meaning', name: 'قراءة تفسير 3 آيات', points: 25, icon: '💡' },
    { id: 'adhkar', name: 'المحافظة على أذكار اليوم', points: 20, icon: '🤲' }
  ];

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  const addDays = (key, amount) => {
    const [y,m,d] = key.split('-').map(Number);
    const date = new Date(y,m-1,d);
    date.setDate(date.getDate()+amount);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  };

  const taskById = id => pool.find(t => t.id === id);

  let old = {};
  try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e) {}

  let data = {
    xp: Number(old.xp) || 0,
    completed: Array.isArray(old.completed) ? old.completed : [],
    date: old.date || today(),
    history: Array.isArray(old.history) ? old.history : [],
    dailyXp: Number(old.dailyXp) || 0
  };

  // تقدير نقاط اليوم القديم عند الترقية من النظام السابق
  if (old.dailyXp === undefined) {
    data.dailyXp = data.completed.reduce((sum,id) =>
      sum + (taskById(id)?.points || 0), 0);
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function archiveDay() {
    if (data.history.some(day => day.date === data.date)) return;

    data.history.push({
      date: data.date,
      earned: data.dailyXp,
      completed: data.completed.length,
      ids: [...data.completed]
    });

    data.history = data.history.slice(-90);
  }

  function checkNewDay() {
    if (data.date !== today()) {
      archiveDay();
      data.completed = [];
      data.dailyXp = 0;
      data.date = today();
      save();
      render();
    }
  }

  checkNewDay();

  function getTasks() {
    const startDate = new Date(2026, 0, 1);
    const current = new Date();
    const days = Math.floor((new Date(current.getFullYear(),current.getMonth(),current.getDate()) - startDate) / 86400000);
    const start = ((days % pool.length) + pool.length) % pool.length;
    return Array.from({length:5}, (_,i) => pool[(start+i)%pool.length]);
  }

  function getLevel() {
    return [...levels].reverse().find(level => data.xp >= level.xp) || levels[0];
  }

  function allDays() {
    const map = new Map(data.history.map(day => [day.date, day]));
    map.set(data.date, {
      date: data.date,
      earned: data.dailyXp,
      completed: data.completed.length,
      ids: data.completed
    });
    return [...map.values()].sort((a,b) => a.date.localeCompare(b.date));
  }

  function getStreak() {
    const days = allDays();
    const active = new Set(days.filter(d => d.completed > 0).map(d => d.date));
    let cursor = active.has(today()) ? today() : addDays(today(), -1);
    let streak = 0;

    while (active.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function getStats(numberOfDays) {
    const from = addDays(today(), -(numberOfDays-1));
    const days = allDays().filter(d => d.date >= from && d.date <= today());

    return {
      xp: days.reduce((s,d) => s + (d.earned || 0), 0),
      tasks: days.reduce((s,d) => s + (d.completed || 0), 0),
      active: days.filter(d => d.completed > 0).length
    };
  }

  function getBadges() {
    const days = allDays();
    const totalTasks = days.reduce((s,d) => s + (d.completed || 0), 0);
    const activeDays = days.filter(d => d.completed > 0).length;
    const ids = days.flatMap(d => d.ids || []);
    const streak = getStreak();

    return [
      { name:'أول خطوة', icon:'🌱', info:'إكمال أول تحدٍ', ok:totalTasks>=1 },
      { name:'المثابر', icon:'📚', info:'إكمال 7 تحديات', ok:totalTasks>=7 },
      { name:'همة عالية', icon:'🏅', info:'إكمال 30 تحديًا', ok:totalTasks>=30 },
      { name:'ثلاثة أيام', icon:'🔥', info:'الاستمرار 3 أيام', ok:streak>=3 },
      { name:'أسبوع من النور', icon:'🌟', info:'الاستمرار 7 أيام', ok:streak>=7 },
      { name:'جامع النقاط', icon:'💎', info:'جمع 500 نقطة', ok:data.xp>=500 },
      { name:'ألف نقطة', icon:'👑', info:'جمع 1000 نقطة', ok:data.xp>=1000 },
      { name:'الحافظ', icon:'🧠', info:'إنجاز تحدي حفظ', ok:ids.includes('memorize') },
      { name:'المراجع', icon:'🔁', info:'إنجاز تحدي مراجعة', ok:ids.includes('revision') },
      { name:'أيام مباركة', icon:'🗓️', info:'الإنجاز في 7 أيام مختلفة', ok:activeDays>=7 }
    ];
  }

  function statsHTML(title, stats) {
    return `
      <div class="noor-stats-card">
        <h3>${title}</h3>
        <div class="noor-stats-grid">
          <div><strong>${stats.xp}</strong><small>نقطة مكتسبة</small></div>
          <div><strong>${stats.tasks}</strong><small>تحدٍ مكتمل</small></div>
          <div><strong>${stats.active}</strong><small>يوم نشط</small></div>
        </div>
      </div>`;
  }

  function render() {
    const container = document.getElementById('noorChallenges');
    if (!container) return;

    const current = getLevel();
    const index = levels.indexOf(current);
    const next = levels[index+1];
    const progress = next
      ? Math.min(100, ((data.xp-current.xp)/(next.xp-current.xp))*100)
      : 100;

    const tasks = getTasks();
    const weekly = getStats(7);
    const monthly = getStats(30);

    container.innerHTML = `
      <div class="noor-xp-profile">
        <div class="noor-xp-top">
          <div>
            <span class="noor-xp-caption">مستواك الحالي</span>
            <h2>⭐ ${current.name}</h2>
          </div>
          <div class="noor-xp-total">
            <strong>${data.xp}</strong><span>XP نقطة</span>
          </div>
        </div>
        <div class="noor-xp-progress"><div style="width:${progress}%"></div></div>
        <p class="noor-xp-next">
          ${next ? `تحتاج ${next.xp-data.xp} نقطة للوصول إلى ${next.name}` : '🎉 وصلت إلى أعلى مستوى!'}
        </p>
      </div>

      <div class="noor-streak">
        🔥 سلسلة الاستمرار الحالية: <strong>${getStreak()} يوم</strong>
      </div>

      <h2 class="noor-challenge-heading">🎯 تحديات اليوم</h2>
      <p class="noor-challenge-subtitle">اختر التحدي بعد إتمامه بالفعل لتحصل على نقاطه.</p>

      <div class="noor-task-list">
        ${tasks.map(task => {
          const done = data.completed.includes(task.id);
          return `
            <div class="noor-task ${done?'completed':''}">
              <div class="noor-task-icon">${task.icon}</div>
              <div class="noor-task-info">
                <strong>${task.name}</strong>
                <span>+${task.points} XP</span>
              </div>
              <button class="noor-task-button" data-task="${task.id}" ${done?'disabled':''}>
                ${done?'تم الإنجاز ✓':'أنجزت التحدي'}
              </button>
            </div>`;
        }).join('')}
      </div>

      <h2 class="noor-challenge-heading">📊 إحصائياتك</h2>
      ${statsHTML('آخر 7 أيام',weekly)}
      ${statsHTML('آخر 30 يومًا',monthly)}

      <div class="noor-level-list">
        <h3>🏅 مستويات نُور</h3>
        ${levels.map(level => `
          <div class="noor-level-row ${data.xp>=level.xp?'unlocked':''}">
            <span>${level.name}</span><span>${level.xp} XP</span>
          </div>`).join('')}
      </div>

      <button class="noor-open-achievements" id="openNoorAchievements">
        🏆 مشاهدة صفحة الإنجازات
      </button>

      <p class="noor-xp-note">
        التحديات تعتمد على تسجيلك لإنجازك بنفسك. نقاطك محفوظة على هذا المتصفح.
      </p>
    `;

    container.querySelectorAll('[data-task]').forEach(button => {
      button.addEventListener('click', () => {
        const task = taskById(button.dataset.task);
        if (!task || data.completed.includes(task.id)) return;

        data.completed.push(task.id);
        data.xp += task.points;
        data.dailyXp += task.points;
        save();
        render();
        renderAchievements();
        updateTopBadge();
        toast(`أحسنت! حصلت على ${task.points} نقطة XP 🎉`);
      });
    });

    document.getElementById('openNoorAchievements').onclick = () => showPage('achievements');
    updateTopBadge();
  }

  // إنشاء صفحة الإنجازات ورابطها في القائمة
  const main = document.querySelector('.main');
  const nav = document.querySelector('.nav');
  const footer = main?.querySelector('footer');

  if (!document.getElementById('page-achievements') && main) {
    const page = document.createElement('section');
    page.className = 'page';
    page.id = 'page-achievements';
    page.innerHTML = `
      <div class="section-heading">
        <div><span class="eyebrow">رحلتك مع نُور</span><h2>🏆 إنجازاتي</h2>
        <p class="muted">كل خطوة صغيرة تصنع فرقًا.</p></div>
      </div>
      <div id="noorAchievementsContent"></div>`;
    main.insertBefore(page, footer);
  }

  if (nav && !nav.querySelector('[data-page="achievements"]')) {
    const button = document.createElement('button');
    button.className = 'nav-link';
    button.dataset.page = 'achievements';
    button.innerHTML = '<span>🏆</span> الإنجازات';
    button.onclick = () => showPage('achievements');
    nav.appendChild(button);
  }

  if (!pages.includes('achievements')) pages.push('achievements');

  function renderAchievements() {
    const target = document.getElementById('noorAchievementsContent');
    if (!target) return;

    const badges = getBadges();
    const unlocked = badges.filter(b => b.ok).length;
    const days = allDays().slice().reverse().slice(0,30);

    target.innerHTML = `
      <div class="noor-badge-summary">
        <strong>${unlocked} / ${badges.length}</strong>
        <span>شارات تم الحصول عليها</span>
      </div>

      <h3 class="noor-challenge-heading">🌟 شاراتك</h3>
      <div class="noor-badges-grid">
        ${badges.map(b => `
          <div class="noor-badge ${b.ok?'earned':''}">
            <span>${b.icon}</span>
            <strong>${b.name}</strong>
            <small>${b.info}</small>
            <em>${b.ok?'تم الحصول عليها ✓':'لم تُفتح بعد'}</em>
          </div>`).join('')}
      </div>

      <h3 class="noor-challenge-heading">📅 سجل إنجازاتك</h3>
      <div class="noor-history">
        ${days.length ? days.map(day => `
          <div class="noor-history-row">
            <strong>${day.date}</strong>
            <span>${day.completed || 0} تحدٍ</span>
            <span>+${day.earned || 0} XP</span>
          </div>`).join('') :
          '<p>ستظهر إنجازاتك هنا بعد إكمال أول تحدٍ.</p>'}
      </div>
      <p class="noor-xp-note">يبدأ السجل من تاريخ تفعيل النظام المطور، ولا يمكن استعادة إنجازات الأيام السابقة التي لم تكن محفوظة.</p>
    `;
  }

  // شارة المستوى أعلى الموقع
  function updateTopBadge() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;

    let badge = document.getElementById('noorTopLevelBadge');
    if (!badge) {
      badge = document.createElement('button');
      badge.id = 'noorTopLevelBadge';
      badge.className = 'noor-top-badge';
      badge.onclick = () => showPage('daily');
      topbar.appendChild(badge);
    }

    badge.textContent = `⭐ ${getLevel().name} · ${data.xp} XP`;
  }

  // تصميم الإضافات
  const style = document.createElement('style');
  style.textContent = `
    .noor-xp-profile{background:linear-gradient(135deg,#176b50,#103e35);color:white;border-radius:18px;padding:22px;margin-bottom:20px}
    .noor-xp-top{display:flex;justify-content:space-between;align-items:center;gap:12px}
    .noor-xp-caption{opacity:.85;font-size:14px}
    .noor-xp-top h2{margin:8px 0}
    .noor-xp-total{text-align:center}
    .noor-xp-total strong{display:block;font-size:30px}
    .noor-xp-progress{height:11px;background:#ffffff35;border-radius:20px;overflow:hidden;margin-top:18px}
    .noor-xp-progress div{height:100%;background:#f5cf68;border-radius:20px;transition:width .4s}
    .noor-xp-next{font-size:13px;margin-bottom:0}
    .noor-streak{background:#fff1d9;color:#754b13;border-radius:13px;padding:15px;margin:15px 0;font-weight:700}
    .noor-challenge-heading{margin-top:25px}
    .noor-challenge-subtitle{opacity:.75;margin-bottom:18px}
    .noor-task{display:flex;align-items:center;gap:12px;padding:15px;margin-bottom:12px;border-radius:14px;background:var(--card,#f5f5f5);border:1px solid var(--border,#ddd)}
    .noor-task.completed{opacity:.7;border-color:#27966b}
    .noor-task-icon{font-size:25px}
    .noor-task-info{flex:1;min-width:0}
    .noor-task-info strong,.noor-task-info span{display:block;color:#111}
    .noor-task-info span{color:#27966b;font-size:13px;margin-top:5px}
    .noor-task-button{border:0;border-radius:10px;padding:10px;background:#176b50;color:white;cursor:pointer;font-family:inherit;font-size:12px}
    .noor-task-button:disabled{background:#777;cursor:default}
    .noor-level-list,.noor-stats-card,.noor-history{margin-top:18px;padding:18px;border-radius:15px;background:var(--card,#f5f5f5);border:1px solid var(--border,#ddd)}
    .noor-level-row,.noor-history-row{display:flex;justify-content:space-between;gap:10px;padding:11px 4px;border-bottom:1px solid var(--border,#ddd)}
    .noor-level-row{opacity:.5}
    .noor-level-row.unlocked{opacity:1;font-weight:bold}
    .noor-stats-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center}
    .noor-stats-grid strong{display:block;font-size:24px;color:#176b50}
    .noor-stats-grid small{font-size:11px}
    .noor-open-achievements{width:100%;padding:15px;border:0;border-radius:12px;background:#176b50;color:white;font:inherit;font-weight:bold;margin-top:20px;cursor:pointer}
    .noor-badge-summary{background:#e7f2e9;border-radius:15px;padding:20px;text-align:center;color:#164b35}
    .noor-badge-summary strong{display:block;font-size:30px}
    .noor-badges-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .noor-badge{display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:18px 10px;border-radius:14px;border:1px solid var(--border,#ddd);background:var(--card,#f5f5f5);opacity:.5}
    .noor-badge.earned{opacity:1;border-color:#c6a65e;background:#fffaf0}
    .noor-badge span{font-size:30px}
    .noor-badge small,.noor-badge em{font-size:11px}
    .noor-badge em{font-style:normal;color:#26734e}
    .noor-xp-note{font-size:12px;opacity:.7;margin-top:18px}
    .noor-top-badge{border:0;border-radius:20px;background:#e7f2e9;color:#164b35;padding:8px 12px;font:inherit;font-size:12px;font-weight:bold;cursor:pointer}
    .ayah-tafsir-btn{display:inline-block;margin:7px 5px;padding:5px 10px;border:1px solid #b99b61;border-radius:8px;background:#fff9e9;color:#604b24;font:12px Cairo,sans-serif;cursor:pointer}
    .ayah-tafsir-text{display:block;margin:8px 0;padding:10px;background:#f1f5ef;border-right:3px solid #b99b61;border-radius:8px;font:15px/2 Cairo,sans-serif;color:#183b2e;white-space:normal}
    @media(max-width:650px){.noor-task{flex-wrap:wrap}.noor-task-button{width:100%}.noor-badges-grid{grid-template-columns:1fr}.noor-stats-grid strong{font-size:19px}.noor-top-badge{font-size:10px;padding:6px}}
  `;
  document.head.appendChild(style);

  // إضافة التحديات إلى صفحة الورد اليومي
  const dailyPage = document.getElementById('page-daily');
  if (dailyPage) {
    let section = document.getElementById('noorChallenges');
    if (!section) {
      section = document.createElement('section');
      section.id = 'noorChallenges';
      dailyPage.prepend(section);
    }
  }

  // إضافة التفسير الميسر لكل آية دون تغيير نص القرآن
  const originalLoadSurah = loadSurah;
  loadSurah = async function(num,name,count,type) {
    await originalLoadSurah(num,name,count,type);

    const ayahs = document.querySelectorAll('#ayahContainer .ayah');
    ayahs.forEach((ayah,index) => {
      const button = document.createElement('button');
      button.className = 'ayah-tafsir-btn';
      button.textContent = '📘 التفسير الميسر';

      const result = document.createElement('span');
      result.className = 'ayah-tafsir-text';
      result.hidden = true;

      button.onclick = async () => {
        if (!result.dataset.loaded) {
          button.textContent = 'جارٍ تحميل التفسير...';
          try {
            const response = await fetch(
              `https://api.alquran.cloud/v1/ayah/${num}:${index+1}/ar.muyassar`
            );
            if (!response.ok) throw new Error();
            const json = await response.json();
            result.textContent = json.data.text;
            result.dataset.loaded = '1';
          } catch(e) {
            result.textContent = 'تعذر تحميل التفسير. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
          }
        }
        result.hidden = !result.hidden;
result.style.display = result.hidden ? 'none' : 'block';
        button.textContent = result.hidden ? '📘 التفسير الميسر' : 'إخفاء التفسير';
      };

      ayah.append(button,result);
    });
  };

  renderAchievements();
  render();
  setInterval(checkNewDay, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkNewDay();
  });
})();
// تحسين وضوح النصوص والألوان في موقع نور
const noorReadabilityFix = document.createElement('style');

noorReadabilityFix.textContent = `
  #noorChallenges,
  #page-achievements {
    color: #172b24 !important;
    font-size: 17px !important;
    line-height: 1.9 !important;
  }

  #noorChallenges h2,
  #noorChallenges h3,
  #page-achievements h2,
  #page-achievements h3 {
    color: #14543d !important;
    font-size: 22px !important;
  }

  .noor-task,
  .noor-level-list,
  .noor-stats-card,
  .noor-history {
    background: #ffffff !important;
    color: #172b24 !important;
    font-size: 16px !important;
  }

  .noor-task-info strong {
    color: #172b24 !important;
    font-size: 16px !important;
  }

  .noor-task-info span {
    color: #16804d !important;
    font-size: 15px !important;
  }

  .noor-level-row,
  .noor-history-row {
    color: #172b24 !important;
    font-size: 15px !important;
  }

  .noor-badge {
    color: #172b24 !important;
    background: #ffffff !important;
    font-size: 15px !important;
  }

  .noor-badge.earned {
    background: #fff8e8 !important;
  }

  .noor-badge small {
    color: #344b40 !important;
  }

  .noor-stats-grid small {
    color: #344b40 !important;
    font-size: 13px !important;
  }

  .ayah-tafsir-text {
    display: block;
    background: #f1f5ef !important;
    color: #172b24 !important;
    font-size: 17px !important;
    line-height: 2 !important;
    padding: 14px !important;
  }

  .ayah-tafsir-text[hidden] {
    display: none !important;
  }

  .ayah-tafsir-btn {
    font-size: 15px !important;
    font-weight: bold !important;
  }

  .noor-xp-note {
    color: #344b40 !important;
    font-size: 14px !important;
  }
`;

document.head.appendChild(noorReadabilityFix);
