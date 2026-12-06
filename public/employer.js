(()=> {
  const $ = id => document.getElementById(id);
  const token = () => localStorage.getItem("tok");
  const api = async (p, o={}) => {
    const r = await fetch(p, {...o, headers: {"content-type":"application/json", ...(token()?{authorization:"Bearer "+token()}:{}), ...(o.headers||{})}});
    let d={}; try { d=await r.json(); } catch {}
    return {ok:r.ok,status:r.status,d};
  };
  const words = {
    ps:{employer:"د کارورکوونکي برخه",request:"د موسسې د ثبت غوښتنه",existing:"موجوده موسسه",neworg:"نوې موسسه",orgname:"د موسسې نوم",website:"رسمي وېبپاڼه",category:"کټګوري",contact:"د اړیکې ایمیل",phone:"تلیفون",message:"د غوښتنې پیغام",send:"غوښتنه ولېږئ",claims:"زما غوښتنې",orgs:"منل شوې موسسې",jobs:"زما اعلان شوې دندې",post:"نوې دنده اعلانول",title:"د دندې نوم",province:"ولایت",district:"ولسوالي",type:"د دندې ډول",deadline:"وروستۍ نېټه",education:"تعلیم",experience:"تجربه",languages:"ژبې",skills:"مهارتونه",salary:"معاش",description:"د دندې تشریح",responsibilities:"مسؤلیتونه",qualifications:"شرایط",applyurl:"د غوښتنلیک لینک",applyemail:"د غوښتنلیک ایمیل",submit:"اعلان ثبتول",pending:"تر ارزونې لاندې",open:"خلاص",rejected:"رد شوی",filled:"ډکه شوې",close:"دنده بنده کړئ",none:"تر اوسه معلومات نشته",choose:"موسسه وټاکئ",ok:"په بریالیتوب ثبت شو",error:"ستونزه رامنځته شوه"},
    fa:{employer:"بخش کارفرما",request:"درخواست ثبت سازمان",existing:"سازمان موجود",neworg:"سازمان جدید",orgname:"نام سازمان",website:"وب‌سایت رسمی",category:"دسته‌بندی",contact:"ایمیل تماس",phone:"تلفن",message:"پیام درخواست",send:"ارسال درخواست",claims:"درخواست‌های من",orgs:"سازمان‌های تأییدشده",jobs:"آگهی‌های من",post:"ثبت وظیفه جدید",title:"عنوان وظیفه",province:"ولایت",district:"ولسوالی",type:"نوع وظیفه",deadline:"آخرین مهلت",education:"تحصیلات",experience:"تجربه",languages:"زبان‌ها",skills:"مهارت‌ها",salary:"معاش",description:"شرح وظیفه",responsibilities:"مسئولیت‌ها",qualifications:"شرایط",applyurl:"لینک درخواست",applyemail:"ایمیل درخواست",submit:"ثبت آگهی",pending:"در انتظار بررسی",open:"باز",rejected:"رد شده",filled:"تکمیل شده",close:"بستن وظیفه",none:"هنوز اطلاعاتی نیست",choose:"انتخاب سازمان",ok:"با موفقیت ثبت شد",error:"خطا رخ داد"},
    en:{employer:"Employer",request:"Organization registration request",existing:"Existing organization",neworg:"New organization",orgname:"Organization name",website:"Official website",category:"Category",contact:"Contact email",phone:"Phone",message:"Request message",send:"Send request",claims:"My requests",orgs:"Approved organizations",jobs:"My vacancies",post:"Post a vacancy",title:"Job title",province:"Province",district:"District",type:"Employment type",deadline:"Deadline",education:"Education",experience:"Experience",languages:"Languages",skills:"Skills",salary:"Salary",description:"Job description",responsibilities:"Responsibilities",qualifications:"Qualifications",applyurl:"Application URL",applyemail:"Application email",submit:"Submit vacancy",pending:"Pending review",open:"Open",rejected:"Rejected",filled:"Filled",close:"Close vacancy",none:"Nothing here yet",choose:"Choose organization",ok:"Saved successfully",error:"Something went wrong"}
  };
  const tr = k => (words[L]||words.en)[k] || k;
  const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const tabbar = document.querySelector(".tabs");
  if (!tabbar || $("te")) return;
  const b=document.createElement("button"); b.id="te"; b.onclick=()=>{tab="employer";ui()}; tabbar.appendChild(b);
  const prevUI=ui; ui=function(){prevUI(); $("te").textContent=tr("employer"); $("te").className=tab==="employer"?"on":"";};
  const prevExtra=extraLoad;
  extraLoad=async(k,box)=>{
    if(k!=="employer") return prevExtra(k,box);
    if(!token()){box.innerHTML='<p>'+esc(t("loginfirst"))+'</p>';return;}
    const me=await api("/api/profile");
    if(!me.ok){box.textContent=tr("error");return;}
    if(me.d.role!=="employer"){box.textContent=tr("error");return;}
    const data=await api("/api/employer/me");
    if(!data.ok){box.textContent=tr("error");return;}
    const d=data.d;
    const claims=(d.claims||[]).map(c=>'<div class="row"><b>'+esc(c.org_name)+'</b> · '+esc(c.status)+(c.admin_note?'<p>'+esc(c.admin_note)+'</p>':'')+'</div>').join("")||tr("none");
    const orgs=(d.orgs||[]).map(o=>'<option value="'+o.id+'">'+esc(o.name)+'</option>').join("");
    const jobs=(d.jobs||[]).map(j=>'<div class="row"><b>'+esc(j.title)+'</b> · '+esc(j.org_name)+'<p>'+esc(j.status)+'</p>'+(j.status==="open"?'<button data-close="'+j.id+'">'+tr("close")+'</button>':'')+'</div>').join("")||tr("none");
    box.innerHTML='<section class="f"><h3>'+tr("request")+'</h3><form id="claim"><label>'+tr("existing")+'</label><select name="org_id"><option value="">'+tr("neworg")+'</option>'+orgs+'</select><label>'+tr("orgname")+'</label><input name="org_name" maxlength="120"><label>'+tr("website")+'</label><input name="website" type="url" placeholder="https://example.org"><label>'+tr("category")+'</label><input name="category"><label>'+tr("contact")+'</label><input name="contact_email" type="email" required><label>'+tr("phone")+'</label><input name="phone"><label>'+tr("message")+'</label><textarea name="message" rows="3"></textarea><p><button>'+tr("send")+'</button> <span id="claimmsg"></span></p></form><h3>'+tr("claims")+'</h3>'+claims+'<h3>'+tr("orgs")+'</h3>'+((d.orgs||[]).map(o=>'<p>'+esc(o.name)+'</p>').join("")||tr("none"))+'<h3>'+tr("post")+'</h3><form id="vacancy"><label>'+tr("choose")+'</label><select name="org_id" required>'+orgs+'</select><label>'+tr("title")+'</label><input name="title" required minlength="3"><label>'+tr("province")+'</label><input name="province" required><label>'+tr("district")+'</label><input name="district"><label>'+tr("type")+'</label><select name="employment_type" required>'+["Full-time","Part-time","Contract","Internship","Consultancy","Volunteer"].map(x=>'<option>'+x+'</option>').join("")+'</select><label>'+tr("deadline")+'</label><input name="deadline" type="date" required><label>'+tr("education")+'</label><input name="education"><label>'+tr("experience")+'</label><input name="experience"><label>'+tr("languages")+'</label><input name="languages"><label>'+tr("skills")+'</label><input name="skills"><label>'+tr("salary")+'</label><input name="salary"><label>'+tr("description")+'</label><textarea name="description" rows="5" required minlength="30"></textarea><label>'+tr("responsibilities")+'</label><textarea name="responsibilities"></textarea><label>'+tr("qualifications")+'</label><textarea name="qualifications"></textarea><label>'+tr("applyurl")+'</label><input name="apply_url" type="url" placeholder="https://"><label>'+tr("applyemail")+'</label><input name="apply_email" type="email"><p><button>'+tr("submit")+'</button> <span id="jobmsg"></span></p></form><h3>'+tr("jobs")+'</h3>'+jobs+'</section>';
    const formObj=f=>Object.fromEntries(new FormData(f).entries());
    $("claim").onsubmit=async e=>{e.preventDefault();const payload=formObj(e.currentTarget);if(!payload.org_id)delete payload.org_id;const r=await api("/api/employer/claims",{method:"POST",body:JSON.stringify(payload)});$("claimmsg").textContent=r.ok?tr("ok"):(r.d.message||r.d.error||tr("error"));if(r.ok)extraLoad("employer",box)};
    $("vacancy").onsubmit=async e=>{e.preventDefault();const r=await api("/api/employer/jobs",{method:"POST",body:JSON.stringify(formObj(e.currentTarget))});$("jobmsg").textContent=r.ok?tr("ok")+" ("+r.d.status+")":(r.d.message||r.d.error||tr("error"));if(r.ok)extraLoad("employer",box)};
    box.onclick=async e=>{const id=e.target.dataset.close;if(id&&confirm(tr("close")+"?")){await api("/api/employer/jobs/"+id+"/close",{method:"POST",body:JSON.stringify({status:"filled"})});extraLoad("employer",box)}};
  };
  // Re-render after all feature tabs have been registered so their labels are translated.
  ui();
})();
