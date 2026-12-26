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
 const method=$('#methodSelect').value;try{const r=await fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=${method}`);if(!r.ok)throw Error();const data=(await r.json()).data;prayerData=data;const t=data.timings;const order=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];const now=new Date();const mins=now.getHours()*60+now.getMinutes();let next=order.find(k=>{const [h,m]=t[k].split(' ')[0].split(':').map(Number);return h*60+m>mins});if(!next)next='Fajr';$('#nextPrayerName').textContent=prayerNames[next];$('#nextPrayerTime').textContent=t[next];$('#prayerGrid').innerHTML=order.map(k=>`<div class="panel prayer-card ${k===next?'next':''}"><div class="prayer-icon">${({Fajr:'☀',Sunrise:'◌',Dhuhr:'☼',Asr:'◷',Maghrib:'◒',Isha:'☾'})[k]}</div><b>${prayerNames[k]}</b><strong>${t[k]}</strong></div>`).join('');$('#hijriDate').textContent=`${data.date.hijri.day} ${data.date.hijri.month.ar} ${data.date.hijri.year} هـ`;}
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


(function initNoorLevels() {
  const storageKey = 'noor-xp-system-v1';

  const tasksPool = [
    { id: 'pages', name: 'قراءة صفحتين من القرآن', points: 20, icon: '📖' },
    { id: 'morning', name: 'إتمام أذكار الصباح', points: 15, icon: '🌅' },
    { id: 'evening', name: 'إتمام أذكار المساء', points: 15, icon: '🌙' },
    { id: 'listen', name: 'الاستماع إلى سورة كاملة', points: 20, icon: '🎧' },
    { id: 'juz', name: 'قراءة جزء من القرآن', points: 50, icon: '🏆' },
    { id: 'adhkar', name: 'قراءة أذكار متنوعة', points: 15, icon: '🤲' },
    { id: 'surah', name: 'قراءة سورة الكهف أو سورة تختارها', points: 25, icon: '📚' },
    { id: 'tasbeeh', name: 'التسبيح والاستغفار', points: 15, icon: '📿' },
    { id: 'night', name: 'قراءة أذكار النوم', points: 15, icon: '🌙' },
    { id: 'reflection', name: 'قراءة آيات والتدبر في معانيها', points: 20, icon: '✨' }
  ];

  const levels = [
    { name: 'مبتدئ', xp: 0 },
    { name: 'مجتهد', xp: 100 },
    { name: 'مواظب', xp: 300 },
    { name: 'متقدم', xp: 600 },
    { name: 'متميز', xp: 1000 },
    { name: 'صاحب ورد', xp: 1500 }
  ];

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  function loadData() {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {
        xp: 0,
        completed: [],
        date: today(),
        history: []
      };
    } catch {
      return { xp: 0, completed: [], date: today(), history: [] };
    }
  }

  let data = loadData();
  data.xp = Number(data.xp) || 0;
  data.completed = Array.isArray(data.completed) ? data.completed : [];
  data.history = Array.isArray(data.history) ? data.history : [];

  function saveData() {
    localStorage.setItem(storageKey, JSON.stringify(data));
  }

  // اختيار تحديات مختلفة حسب تاريخ اليوم
  function getTodayTasks() {
    const start = new Date(2026, 0, 1);
    const now = new Date();
    const current = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.floor((current - start) / 86400000);
    const offset = ((days % tasksPool.length) + tasksPool.length) % tasksPool.length;

    return Array.from({ length: 5 }, (_, i) =>
      tasksPool[(offset + i) % tasksPool.length]
    );
  }

  let todayTasks = getTodayTasks();

  // حفظ إنجازات اليوم المنتهي قبل بدء اليوم الجديد
  function checkNewDay() {
    if (data.date === today()) return false;

    if (data.date && data.completed.length) {
      const oldTasks = tasksPool.filter(task =>
        data.completed.includes(task.id)
      );

      data.history.unshift({
        date: data.date,
        completed: oldTasks.map(task => task.name),
        earned: oldTasks.reduce((sum, task) => sum + task.points, 0)
      });
    }

    data.history = data.history.slice(0, 30);
    data.completed = [];
    data.date = today();
    todayTasks = getTodayTasks();
    saveData();
    render();

    return true;
  }

  if (data.date !== today()) {
    checkNewDay();
  }

  function getLevel() {
    return [...levels].reverse().find(level => data.xp >= level.xp);
  }

  function render() {
    const container = document.getElementById('noorChallenges');
    if (!container) return;

    const current = getLevel();
    const index = levels.indexOf(current);
    const next = levels[index + 1];

    const progress = next
      ? Math.min(100, ((data.xp - current.xp) / (next.xp - current.xp)) * 100)
      : 100;

    const completedToday = todayTasks.filter(task =>
      data.completed.includes(task.id)
    ).length;

    container.innerHTML = `
      <div class="noor-xp-profile">
        <div class="noor-xp-top">
          <div>
            <span class="noor-xp-caption">مستواك الحالي</span>
            <h2>⭐ ${current.name}</h2>
          </div>
          <div class="noor-xp-total">
            <strong>${data.xp}</strong>
            <span>XP نقطة</span>
          </div>
        </div>

        <div class="noor-xp-progress">
          <div style="width:${progress}%"></div>
        </div>

        <p class="noor-xp-next">
          ${next
            ? `تحتاج ${next.xp - data.xp} نقطة للوصول إلى مستوى ${next.name}`
            : '🎉 وصلت إلى أعلى مستوى!'}
        </p>
      </div>

      <h2 class="noor-challenge-heading">🎯 تحديات اليوم</h2>
      <p class="noor-challenge-subtitle">
        أنجزت ${completedToday} من 5 تحديات · تتجدد التحديات عند منتصف الليل.
      </p>

      <div class="noor-task-list">
        ${todayTasks.map(task => {
          const done = data.completed.includes(task.id);
          return `
            <div class="noor-task ${done ? 'completed' : ''}">
              <div class="noor-task-icon">${task.icon}</div>
              <div class="noor-task-info">
                <strong>${task.name}</strong>
                <span>+${task.points} XP</span>
              </div>
              <button class="noor-task-button"
                data-task="${task.id}" ${done ? 'disabled' : ''}>
                ${done ? 'تم الإنجاز ✓' : 'أنجزت التحدي'}
              </button>
            </div>
          `;
        }).join('')}
      </div>

      <div class="noor-level-list">
        <h3>🏅 مستويات نُور</h3>
        ${levels.map(level => `
          <div class="noor-level-row ${data.xp >= level.xp ? 'unlocked' : ''}">
            <span>${level.name}</span>
            <span>${level.xp} XP</span>
          </div>
        `).join('')}
      </div>

      <div class="noor-level-list">
        <h3>📅 سجل الإنجازات السابقة</h3>
        ${data.history.length
          ? data.history.map(day => `
              <div class="noor-level-row">
                <span>${day.date}</span>
                <span>${day.earned} XP · ${day.completed.length} إنجاز</span>
              </div>
            `).join('')
          : '<p>ستظهر إنجازاتك السابقة هنا بعد انتهاء أول يوم.</p>'}
      </div>

      <p class="noor-xp-note">
        نقاطك محفوظة على هذا المتصفح. أكّد إنجاز التحدي بعد إتمامه بالفعل.
      </p>
    `;

    container.querySelectorAll('[data-task]').forEach(button => {
      button.addEventListener('click', () => {
        checkNewDay();

        const task = todayTasks.find(t => t.id === button.dataset.task);
        if (!task || data.completed.includes(task.id)) return;

        data.completed.push(task.id);
        data.xp += task.points;

        saveData();
        render();

        toast(`أحسنت! حصلت على ${task.points} نقطة XP 🎉`);
      });
    });
  }

  // فحص تغير التاريخ حتى لو الموقع مفتوح
  setInterval(checkNewDay, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkNewDay();
  });

  const dailyPage = document.getElementById('page-daily');

  if (dailyPage && !document.getElementById('noorChallenges')) {
    const section = document.createElement('section');
    section.id = 'noorChallenges';
    dailyPage.prepend(section);
  }

  const style = document.createElement('style');
  style.textContent = `
    .noor-xp-profile {
      background: linear-gradient(135deg,#176b50,#103e35);
      color:white;
      border-radius:18px;
      padding:22px;
      margin-bottom:25px;
    }
    .noor-xp-top {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
    }
    .noor-xp-caption { opacity:.85;font-size:14px; }
    .noor-xp-top h2 { margin:8px 0; }
    .noor-xp-total { text-align:center; }
    .noor-xp-total strong { display:block;font-size:30px; }
    .noor-xp-progress {
      height:11px;background:#ffffff35;border-radius:20px;
      overflow:hidden;margin-top:18px;
    }
    .noor-xp-progress div {
      height:100%;background:#f5cf68;border-radius:20px;
      transition:width .4s;
    }
    .noor-xp-next { font-size:13px;margin-bottom:0; }
    .noor-challenge-heading { margin-top:25px;color:#111; }
    .noor-challenge-subtitle { color:#111;margin-bottom:18px; }
    .noor-task {
      display:flex;align-items:center;gap:12px;padding:15px;
      margin-bottom:12px;border-radius:14px;
      background:var(--card,#f5f5f5);
      border:1px solid var(--border,#ddd);
    }
    .noor-task.completed { opacity:.7;border-color:#27966b; }
    .noor-task-icon { font-size:25px; }
    .noor-task-info { flex:1;min-width:0; }
    .noor-task-info strong,.noor-task-info span {
      display:block;color:#111;
    }
    .noor-task-info span {
      color:#16804f!important;font-size:13px;margin-top:5px;
    }
    .noor-task-button {
      border:0;border-radius:10px;padding:10px;
      background:#176b50;color:white;cursor:pointer;
      font-family:inherit;font-size:12px;
    }
    .noor-task-button:disabled { background:#777;cursor:default; }
    .noor-level-list {
      margin-top:25px;padding:18px;border-radius:15px;
      background:var(--card,#f5f5f5);color:#111;
    }
    .noor-level-row {
      display:flex;justify-content:space-between;padding:11px 4px;
      border-bottom:1px solid var(--border,#ddd);opacity:.5;
    }
    .noor-level-row.unlocked { opacity:1;font-weight:bold; }
    .noor-xp-note { font-size:12px;opacity:.7;margin-top:18px; }
    @media(max-width:450px) {
      .noor-task { flex-wrap:wrap; }
      .noor-task-button { width:100%; }
    }
  `;
  document.head.appendChild(style);

  render();
})();

(function addTopLevelBadge() {
  const topbar = document.querySelector('.topbar');
  if (!topbar) return;

  const badge = document.createElement('button');
  badge.className = 'noor-top-level';
  badge.type = 'button';
  badge.title = 'اضغط لفتح التحديات اليومية';

  const style = document.createElement('style');
  style.textContent = `
    .noor-top-level {
      border: 1px solid #27966b;
      background: #176b50;
      color: white;
      padding: 9px 14px;
      border-radius: 12px;
      font-family: inherit;
      font-weight: bold;
      cursor: pointer;
      white-space: nowrap;
    }
    .topbar { flex-wrap: wrap; }
  `;
  document.head.appendChild(style);
  topbar.appendChild(badge);

  function updateBadge() {
    let data;
    try {
      data = JSON.parse(
        localStorage.getItem('noor-xp-system-v1')
      ) || { xp: 0 };
    } catch {
      data = { xp: 0 };
    }

    const levels = [
      { name: 'مبتدئ', xp: 0 },
      { name: 'مجتهد', xp: 100 },
      { name: 'مواظب', xp: 300 },
      { name: 'متقدم', xp: 600 },
      { name: 'متميز', xp: 1000 },
      { name: 'صاحب ورد', xp: 1500 }
    ];

    const current = [...levels]
      .reverse()
      .find(level => data.xp >= level.xp);

    badge.textContent = `⭐ ${current.name} · ${data.xp} XP`;
  }

  updateBadge();

  const challenges = document.getElementById('noorChallenges');
  if (challenges) {
    new MutationObserver(updateBadge).observe(challenges, {
      childList: true,
      subtree: true
    });
  }

  badge.onclick = () => {
    document.querySelector('[data-page="daily"]')?.click();
  };
})();
const challengeTextStyle = document.createElement('style');

challengeTextStyle.textContent = `
  .noor-task-info strong {
    color: #111 !important;
  }

  .noor-task-info span {
    color: #16804f !important;
  }

  .noor-challenge-heading,
  .noor-challenge-subtitle {
    color: #111 !important;
  }
`;

document.head.appendChild(challengeTextStyle);
