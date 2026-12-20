(()=>{
 const btn=document.getElementById('langToggle');let lang='bn';
 const apply=()=>{document.documentElement.lang=lang;document.querySelectorAll('[data-bn][data-en]').forEach(el=>{el.innerHTML=el.dataset[lang]});btn.textContent=lang==='bn'?'English':'বাংলা'};
 btn.addEventListener('click',()=>{lang=lang==='bn'?'en':'bn';apply()});
 document.getElementById('year').textContent=new Date().getFullYear();
 const root='assets/';
 const catalogs={
  birth:{title:'জন্ম নিবন্ধন সেবা',items:[['service-birth.jpg','জন্ম নিবন্ধন আবেদন','নতুন জন্ম নিবন্ধন'],['service-death.jpg','জন্ম নিবন্ধন পুনর্মুদ্রণ','সনদের পুনরায় কপি'],['service-document.jpg','জন্ম নিবন্ধন সংশোধন','তথ্য সংশোধনের আবেদন']]},
  cert:{title:'প্রত্যয়ন সেবা — প্রত্যয়নে তালিকাভুক্ত সনদসমূহ',items:[
   ['📜','চারিত্রিক সনদ'],['🪪','জাতীয়তা সনদ'],['🏛️','নাগরিকত্ব সনদ'],['👨‍👩‍👧','পারিবারিক সনদ'],['📑','ওয়ারিশ সনদ'],['📜','উত্তরাধিকার সনদ'],['✍️','ক্ষমতা অর্পণ প্রত্যয়ন'],['⚡','নতুন বিদ্যুৎ সংযোগের প্রত্যয়ন'],['🕯️','মৃত্যু প্রত্যয়ন'],['🌍','রোহিঙ্গা নয় প্রত্যয়ন'],['🔎','ভোটার তথ্য যাচাই-বাছাই প্রত্যয়ন'],['🧑‍💼','বেকারত্ব সনদ'],['🪪','নতুন ভোটার প্রত্যয়ন'],['🗳️','ভোটার এলাকা স্থানান্তর প্রত্যয়ন'],['🗳️','ভোটার তালিকা বাদ পড়ায় অন্তর্ভুক্তির প্রত্যয়ন'],['♿','প্রতিবন্ধী সনদ'],['🛡️','অনাপত্তি সনদ'],['💰','আর্থিক অস্বচ্ছলতার সনদ'],['💵','আর্থিক স্বচ্ছলতার সনদ'],['📈','বার্ষিক আয়ের সনদ'],['💳','মাসিক আয়ের সনদ'],['👶','নিঃসন্তান প্রত্যয়ন'],['🌐','সম্প্রদায় সনদ'],['🪪','জাতীয় পরিচয় তথ্য সংশোধন প্রত্যয়ন'],['👪','অভিভাবক সম্মতি সনদ'],['👩','বিধবা প্রত্যয়ন'],['🌾','কৃষি প্রত্যয়ন'],['🛂','পাসপোর্ট প্রদানের প্রত্যয়ন'],['✅','জীবিত ব্যক্তির প্রত্যয়ন'],['💼','পেশাগত সনদ'],['💍','যৌতুক বিহীন বিবাহ প্রত্যয়ন'],['📄','অবিবাহিত সনদ'],['💍','পুনঃবিবাহ সনদ'],['🔁','পুনঃবিবাহ না হওয়ার প্রত্যয়ন'],['💑','বিবাহিত প্রত্যয়ন'],['🧒','এতিম সনদ'],['🌱','ভূমিহীন সনদ'],['🏠','স্থায়ী বাসিন্দা সনদ'],['🧵','উপজাতি সনদ'],['🎖️','মুক্তিযোদ্ধা প্রত্যয়ন'],['👥','একই ব্যক্তির প্রত্যয়ন'],['🏗️','অবকাঠামো নির্মাণের অনুমতি সনদ'],['🚗','যানবাহন লাইসেন্স'],['🧾','বিবিধ সনদ'] ]},
  online:{title:'অনলাইন সেবা',items:[['service-birth.jpg','জন্ম ও মৃত্যু নিবন্ধন',''],['service-nid.jpg','NID-সংক্রান্ত সহায়তা',''],['service-passport.jpg','ই-পাসপোর্ট',''],['service-police.jpg','পুলিশ ক্লিয়ারেন্স',''],['service-gd.jpg','অনলাইন জিডি',''],['service-trade.jpg','ট্রেড লাইসেন্স',''],['service-tax.jpg','ই-টিন',''],['service-land.jpg','ভূমি সেবা',''],['service-jobs.jpg','সরকারি চাকরির আবেদন',''],['service-education.jpg','শিক্ষা আবেদন',''],['service-bill-ticket.jpg','বিল ও টিকিট সেবা','']]},
  photo:{title:'ছবি তোলা ও সম্পাদনা — বিভিন্ন ফরম্যাট ও সাইজ',items:[
   ['photo-samples/portrait-formal-male.jpg','পাসপোর্ট ছবি','৩৫ × ৪৫ মিমি'],['photo-samples/portrait-hijab-female.jpg','ভিসা ছবি','২ × ২ ইঞ্চি'],['photo-samples/portrait-glasses-male.jpg','জাতীয় পরিচয়পত্রের ছবি','প্রয়োজনীয় অনলাইন মাপ'],['photo-samples/portrait-female-purple.jpg','জন্ম নিবন্ধন / অনলাইন আবেদন','নির্দেশিত পিক্সেল ও KB'],['photo-samples/portrait-casual-male.jpg','চাকরির আবেদন ছবি','নিয়োগ বিজ্ঞপ্তির মাপ'],['photo-samples/portrait-female-blue.jpg','শিক্ষা প্রতিষ্ঠানের ছবি','প্রতিষ্ঠানের নির্দেশনা অনুযায়ী'],['photo-samples/portrait-formal-male.jpg','স্ট্যাম্প সাইজ ছবি','২৫ × ৩০ মিমি'],['photo-samples/portrait-hijab-female.jpg','৪R প্রিন্ট ছবি','৪ × ৬ ইঞ্চি'],['photo-samples/portrait-glasses-male.jpg','৫R প্রিন্ট ছবি','৫ × ৭ ইঞ্চি'],['photo-samples/portrait-female-purple.jpg','স্কয়ার প্রোফাইল ছবি','১:১ অনুপাত'],['photo-samples/portrait-casual-male.jpg','প্রফেশনাল প্রোফাইল ছবি','কাস্টম / স্কয়ার'],['photo-samples/portrait-female-blue.jpg','ডিজিটাল ফাইল','JPG / PNG / নির্ধারিত KB'] ]},
  graphic:{title:'গ্রাফিক্স ডিজাইন — কাজের নমুনা',items:[['graphic/logo 2.jpg','লোগো ডিজাইন',''],['graphic/poster.avif','পোস্টার ডিজাইন',''],['graphic/BOOK COVER DESIGN 1.jpg','বুক কভার ডিজাইন',''],['graphic/flayer design 2.jpg','ফ্লায়ার ডিজাইন',''],['graphic/invoice.jpg','ইনভয়েস ডিজাইন',''],['graphic/Blue Modern Creative Professional Company Invoice.jpg','প্রফেশনাল ইনভয়েস',''],['graphic/exam invoice.jpg','প্রমোশনাল পোস্টার',''],['graphic/Desk Calendar Mockup Landscape.jpg','ডেস্ক ক্যালেন্ডার',''],['graphic-extra/business-card.svg','বিজনেস কার্ড ডিজাইন','নতুন নমুনা'],['graphic-extra/social-banner.svg','সোশ্যাল মিডিয়া ব্যানার','নতুন নমুনা'],['graphic-extra/flyer.svg','প্রমোশনাল ফ্লায়ার','নতুন নমুনা']]},
  other:{title:'অন্যান্য ডিজিটাল সেবা',items:[['service-typing.jpg','বাংলা ও ইংরেজি টাইপিং',''],['service-document.jpg','ডকুমেন্ট তৈরি',''],['service-pdf.jpg','PDF তৈরি / সম্পাদনা / কনভার্ট',''],['service-print.jpg','স্ক্যান',''],['service-print.jpg','ফটোকপি',''],['service-print.jpg','কালার প্রিন্ট',''],['service-document.jpg','ই-মেইল ও অনলাইন ফরম পূরণে সহায়তা','']]}
 };
 const detail=document.getElementById('serviceDetail'),grid=document.getElementById('detailGrid'),title=document.getElementById('detailTitle');
 document.querySelectorAll('.service-open').forEach(card=>card.addEventListener('click',()=>{
  const data=catalogs[card.dataset.service];title.textContent=data.title;
  grid.innerHTML=data.items.map((item)=>{const isCert=card.dataset.service==='cert';const [img,name,sub]=item;return isCert?`<article class="detail-item cert-item"><div class="cert-icon" aria-hidden="true">${img}</div><strong>${name}</strong></article>`:`<article class="detail-item ${card.dataset.service==='graphic'?'design-item':''} ${card.dataset.service==='photo'?'photo-item':''}"><img loading="lazy" src="${root+img}" alt="${name}"><strong>${name}</strong>${sub?`<small>${sub}</small>`:''}</article>`}).join('');
  if(card.dataset.service==='cert')grid.insertAdjacentHTML('beforeend','<p class="detail-note">প্রত্যয়নপত্রের নাম ও প্রাপ্যতা ইউনিয়ন পরিষদ/পৌরসভা/সংশ্লিষ্ট কর্তৃপক্ষের নিয়ম অনুযায়ী পরিবর্তিত হতে পারে।</p>');
  const birthTrigger=document.getElementById('showBirthList'); if(birthTrigger) birthTrigger.hidden=card.dataset.service!=='birth';
  detail.classList.remove('hidden');
  publicList.hidden=true;
  detail.scrollIntoView({behavior:'smooth',block:'start'});
 }));

 const publicList=document.getElementById('publicBirthList');
 const showBirthList=document.getElementById('showBirthList');
 const hideBirthList=document.getElementById('hideBirthList');
 const publicRows=document.getElementById('publicBirthRows');
 const publicSearch=document.getElementById('publicBirthSearch');
 const publicSearchCount=document.getElementById('publicBirthSearchCount');
 let publicBirthRecords=[];
 const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const publicDate=value=>{if(!value)return '—';const raw=String(value).trim();let m=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(m)return `${String(m[3]).padStart(2,'0')}/${String(m[2]).padStart(2,'0')}/${m[1]}`;m=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);return m?`${String(m[1]).padStart(2,'0')}/${String(m[2]).padStart(2,'0')}/${m[3]}`:escapeHTML(raw);};
 const deliveryLabel=value=>({submit:'অপেক্ষমাণ',received:'গ্রহণ করা হয়েছে','Higher A':'প্রক্রিয়াধীন',printed:'সম্পন্ন',delivered:'গ্রাহককে প্রদান','Possible duplicate':'Possible duplicate',rejected:'rejected'}[value]||value||'—');
 const renderPublicBirthRows=()=>{
  const q=(publicSearch?.value||'').trim().toLocaleLowerCase();
  const filtered=publicBirthRecords.filter(r=>[r.application_date,r.customer_name,r.date_of_birth,r.application_no,r.application_type,r.village,deliveryLabel(r.delivery_status)].some(v=>String(v??'').toLocaleLowerCase().includes(q)));
  publicRows.innerHTML=filtered.length?filtered.map((r,i)=>`<tr><td>${i+1}</td><td>${publicDate(r.application_date)}</td><td>${escapeHTML(r.customer_name)}</td><td>${publicDate(r.date_of_birth)}</td><td>${escapeHTML(r.application_no)}</td><td>${escapeHTML(r.application_type)}</td><td>${escapeHTML(r.village)}</td><td>${escapeHTML(deliveryLabel(r.delivery_status))}</td></tr>`).join(''):`<tr><td colspan="8">${q?'আপনার খোঁজা তথ্য পাওয়া যায়নি।':'এখনো কোনো জন্ম নিবন্ধন আবেদন পাওয়া যায়নি।'}</td></tr>`;
  if(publicSearchCount)publicSearchCount.textContent=q?`${filtered.length}টি ফলাফল / মোট ${publicBirthRecords.length}টি`:`মোট ${publicBirthRecords.length}টি আবেদন`;
 };
 const loadPublicBirths=async()=>{
  publicRows.innerHTML='<tr><td colspan="8">তালিকা লোড হচ্ছে…</td></tr>';
  try{
   if(!window.MDC_SUPABASE)throw new Error('সার্ভার সংযোগ পাওয়া যায়নি।');
   const {data,error}=await window.MDC_SUPABASE.rpc('public_birth_application_list');
   if(error)throw error;
   publicBirthRecords=Array.isArray(data)?data:[];
   renderPublicBirthRows();
  }catch(error){
   console.error('Public birth list load failed:',error);
   publicRows.innerHTML='<tr><td colspan="8">তালিকা লোড করা যাচ্ছে না। পরে আবার চেষ্টা করুন।</td></tr>';
   if(publicSearchCount)publicSearchCount.textContent='';
  }
 };
 publicSearch?.addEventListener('input',renderPublicBirthRows);
 showBirthList?.addEventListener('click',async()=>{publicList.hidden=false;publicList.scrollIntoView({behavior:'smooth',block:'start'});await loadPublicBirths()});
 hideBirthList?.addEventListener('click',()=>{publicList.hidden=true});
 document.getElementById('closeDetail').addEventListener('click',()=>{detail.classList.add('hidden');publicList.hidden=true;document.getElementById('services').scrollIntoView({behavior:'smooth',block:'start'})});
})();
