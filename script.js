const STORAGE_KEY="sihemat_state_v1",MEAL_BENCHMARK=20000;
const DEFAULT_ENVELOPES=[
{id:"kebutuhan-pokok",name:"Kebutuhan Pokok",budget:1200000,color:"#10b981",icon:"🍚"},
{id:"tabungan-darurat",name:"Tabungan & Darurat",budget:500000,color:"#3b82f6",icon:"🛡️"},
{id:"jajan-nongkrong",name:"Jajan & Nongkrong",budget:450000,color:"#ec4899",icon:"🧋"},
{id:"transport-keperluan",name:"Transport & Keperluan",budget:350000,color:"#f59e0b",icon:"🛵"}];
const DEMO=[
["Kopi susu sore",18000,"jajan-nongkrong",true,"Kopi / Minuman"],
["Ongkir & biaya layanan snack",12000,"jajan-nongkrong",true,"Ongkir / Admin"],
["Belanja beras, telur & sayur",340000,"kebutuhan-pokok",false,"Lainnya"],
["Top up transport harian",75000,"transport-keperluan",false,"Lainnya"],
["Camilan sore + es teh",22000,"jajan-nongkrong",true,"Jajan / Snack"]];

function getTodayISO(){const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`}
// esc: dipakai hanya saat render ke HTML (menghindari escape ganda)
function esc(v){return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}
function clean(v){return String(v??"").trim()}
function formatRupiah(a){const n=Number.isFinite(Number(a))?Math.round(Number(a)):0;return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n)}
function createInitialState(){return{monthlyIncome:2500000,envelopes:DEFAULT_ENVELOPES.map(e=>({...e})),transactions:[]}}

function loadState(){
try{
const raw=localStorage.getItem(STORAGE_KEY);if(!raw)return createInitialState();
const p=JSON.parse(raw);const inc=Number(p.monthlyIncome);
const envs=Array.isArray(p.envelopes)&&p.envelopes.length?p.envelopes.map((e,i)=>({id:clean(e.id)||`pos-${i}`,name:clean(e.name)||`Pos ${i+1}`,budget:Number.isFinite(Number(e.budget))&&Number(e.budget)>=0?Number(e.budget):0,color:/^#[0-9a-fA-F]{6}$/.test(String(e.color))?String(e.color):((DEFAULT_ENVELOPES[i]||{}).color||"#6366f1"),icon:clean(e.icon)||((DEFAULT_ENVELOPES[i]||{}).icon||"📁")})):DEFAULT_ENVELOPES.map(e=>({...e}));
const tx=Array.isArray(p.transactions)?p.transactions.filter(t=>t&&typeof t==="object").map((t,i)=>({id:clean(t.id)||`tx-${Date.now()}-${i}`,title:clean(t.title)||"Pengeluaran",amount:Number.isFinite(Number(t.amount))&&Number(t.amount)>0?Number(t.amount):0,date:/^\d{4}-\d{2}-\d{2}$/.test(String(t.date))?String(t.date):getTodayISO(),envelopeId:clean(t.envelopeId)||envs[0].id,isSubtleLeak:Boolean(t.isSubtleLeak),leakCategory:clean(t.leakCategory)||"Lainnya"})).filter(t=>t.amount>0):[];
return{monthlyIncome:Number.isFinite(inc)&&inc>0?inc:2500000,envelopes:envs,transactions:tx};
}catch{return createInitialState()}}
function saveState(s){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(s))}catch{}}
let appState=loadState();

const $=id=>document.getElementById(id);
const els={income:$("monthly-income"),envInputs:$("envelope-inputs"),budgetForm:$("budget-form"),budgetFb:$("budget-feedback"),
expForm:$("expense-form"),title:$("expense-title"),amount:$("expense-amount"),date:$("expense-date"),expEnv:$("expense-envelope"),leakCat:$("leak-category"),isLeak:$("is-subtle-leak"),expFb:$("expense-feedback"),
fSearch:$("filter-search"),fEnv:$("filter-envelope"),fLeak:$("filter-leak-only"),list:$("transaction-list"),badge:$("history-count-badge")};

function showFeedback(el,msg,err=false){el.textContent=msg;el.classList.toggle("feedback-error",err);el.classList.toggle("feedback-success",!err&&Boolean(msg))}

function renderBudgetFormInputs(){
els.income.value=appState.monthlyIncome;
els.envInputs.innerHTML=appState.envelopes.map(e=>`<div class="fg"><label for="env-budget-${esc(e.id)}">${esc(e.icon)} ${esc(e.name)} (Rp)</label><input type="number" id="env-budget-${esc(e.id)}" data-envelope-id="${esc(e.id)}" min="0" step="1" value="${Number(e.budget)}" required></div>`).join("")}

function renderEnvelopeSelects(){
const pe=els.expEnv.value,pf=els.fEnv.value;
const opts=appState.envelopes.map(e=>`<option value="${esc(e.id)}">${esc(e.icon)} ${esc(e.name)}</option>`).join("");
els.expEnv.innerHTML=opts;
if(appState.envelopes.some(e=>e.id===pe))els.expEnv.value=pe;
els.fEnv.innerHTML=`<option value="ALL">Semua Pos</option>`+opts;
if(pf==="ALL"||appState.envelopes.some(e=>e.id===pf))els.fEnv.value=pf||"ALL"}

function calculateHealthScore(totalSpent,leakTotal,envs){
let score=100;
const over=envs.filter(e=>{const s=appState.transactions.filter(t=>t.envelopeId===e.id).reduce((a,t)=>a+t.amount,0);return e.budget>0&&s>e.budget}).length;
if(appState.monthlyIncome>0&&totalSpent>appState.monthlyIncome){const r=(totalSpent-appState.monthlyIncome)/appState.monthlyIncome*100;score-=Math.min(45,Math.round(r*1.2))}
score-=over*12;
if(totalSpent>0)score-=Math.min(30,Math.round(leakTotal/totalSpent*60));
score=Math.max(0,Math.min(100,score));
if(score>=75)return{score,label:"Aman Terkendali",pillClass:"pill-good",message:"Alokasi pos anggaran dan kebocoran halus masih dalam batas wajar."};
if(score>=45)return{score,label:"Perlu Waspada",pillClass:"pill-warn",message:"Ada pos yang mulai menipis atau pengeluaran receh berulang mulai menumpuk."};
return{score,label:"Bocor Halus",pillClass:"pill-bad",message:"Pengeluaran tinggi atau kebocoran halus cukup besar. Saatnya rem transaksi receh."}}

function renderSummaryAndSimulator(){
const spent=appState.transactions.reduce((s,t)=>s+t.amount,0),inc=appState.monthlyIncome;
$("summary-income").textContent=formatRupiah(inc);
$("summary-spent").textContent=formatRupiah(spent);
$("summary-spent-ratio").textContent=`${inc>0?(spent/inc*100).toFixed(1):"0.0"}% dari pemasukan`;
$("summary-remaining").textContent=formatRupiah(inc-spent);
const leaks=appState.transactions.filter(t=>t.isSubtleLeak),lt=leaks.reduce((s,t)=>s+t.amount,0),lc=leaks.length;
$("leak-month-total").textContent=formatRupiah(lt);
$("leak-share-text").textContent=`${spent>0?(lt/spent*100).toFixed(1):"0.0"}% dari total pengeluaran`;
$("leak-avg-item").textContent=formatRupiah(lc?Math.round(lt/lc):0);
$("leak-count-text").textContent=`${lc} transaksi ditandai`;
[["30d",lt],["6m",lt*6],["1y",lt*12]].forEach(([k,v])=>{
$("proj-"+k).textContent=formatRupiah(v);
$("equiv-"+k).textContent=`Setara ${Math.floor(v/MEAL_BENCHMARK)} porsi makan (Rp20rb/porsi)`});
const h=calculateHealthScore(spent,lt,appState.envelopes);
$("health-score").textContent=`${h.score} / 100`;
$("health-pill").textContent=h.label;$("health-pill").className=`status-pill ${h.pillClass}`;
$("health-message").textContent=h.message}

function renderEnvelopesProgress(){
$("envelopes-progress-list").innerHTML=appState.envelopes.map(e=>{
const spent=appState.transactions.filter(t=>t.envelopeId===e.id).reduce((s,t)=>s+t.amount,0);
const b=Number(e.budget)||0,pct=b>0?spent/b*100:spent>0?100:0,w=Math.min(100,Math.max(0,pct)),d=b-spent;
let fc="fill-safe",sl="Aman";
if(pct>100){fc="fill-danger";sl="Melewati Batas"}else if(pct>=80){fc="fill-warn";sl="Mendekati Batas"}
return `<div class="env"><div class="envt"><span><i class="dot" style="background:${esc(e.color)}"></i>${esc(e.icon)} ${esc(e.name)}</span><span>${formatRupiah(spent)} / ${formatRupiah(b)}</span></div><div class="track"><div class="fill ${fc}" style="width:${w.toFixed(1)}%${fc==="fill-safe"?";background:"+esc(e.color):""}"></div></div><div class="envm"><span>${sl} (${pct.toFixed(0)}%)</span><span>${d>=0?"Sisa: "+formatRupiah(d):"Lebih: "+formatRupiah(Math.abs(d))}</span></div></div>`}).join("")}

function envName(id){const f=appState.envelopes.find(e=>e.id===id);return f?`${f.icon} ${f.name}`:"📁 Pos Umum"}

function renderTransactions(){
const kw=clean(els.fSearch.value).toLowerCase(),se=els.fEnv.value,ol=els.fLeak.checked;
const f=appState.transactions.filter(t=>(!kw||t.title.toLowerCase().includes(kw))&&(se==="ALL"||t.envelopeId===se)&&(!ol||t.isSubtleLeak));
els.badge.textContent=`${f.length} item`;
if(!f.length){els.list.innerHTML=`<div class="empty">Belum ada transaksi yang cocok dengan filter saat ini.</div>`;return}
els.list.innerHTML=f.map(t=>`<div class="tx${t.isSubtleLeak?" tx-leak":""}"><div><div><span class="txt">${esc(t.title)}</span><span class="tag">${esc(envName(t.envelopeId))}</span>${t.isSubtleLeak?`<span class="tag leak">🔍 Kebocoran Halus · ${esc(t.leakCategory)}</span>`:""}</div><div class="txs">Tanggal: ${esc(t.date)}</div></div><div class="right"><b>${formatRupiah(t.amount)}</b><button type="button" class="del" data-delete-id="${esc(t.id)}">Hapus</button></div></div>`).join("")}

function renderAll(){renderBudgetFormInputs();renderEnvelopeSelects();renderSummaryAndSimulator();renderEnvelopesProgress();renderTransactions()}
function refresh(){renderSummaryAndSimulator();renderEnvelopesProgress();renderTransactions()}

els.budgetForm.addEventListener("submit",ev=>{
ev.preventDefault();
const iv=Number(els.income.value);
if(!Number.isFinite(iv)||iv<=0){showFeedback(els.budgetFb,"Total pemasukan bulanan harus berupa angka lebih dari 0.",true);return}
const upd=[];
for(const inp of els.envInputs.querySelectorAll("input[data-envelope-id]")){
const v=Number(inp.value);
if(!Number.isFinite(v)||v<0){showFeedback(els.budgetFb,"Batas anggaran setiap pos tidak boleh minus.",true);return}
const id=inp.getAttribute("data-envelope-id"),ex=appState.envelopes.find(e=>e.id===id);
upd.push({id,name:ex?ex.name:"Pos",budget:Math.round(v),color:ex?ex.color:"#3b82f6",icon:ex?ex.icon:"📁"})}
appState.monthlyIncome=Math.round(iv);appState.envelopes=upd;saveState(appState);
renderEnvelopeSelects();refresh();
showFeedback(els.budgetFb,"Pengaturan pemasukan & pos anggaran berhasil disimpan.")});

document.querySelectorAll(".chip[data-preset]").forEach(b=>b.addEventListener("click",()=>{
els.amount.value=(Number(els.amount.value)||0)+(Number(b.getAttribute("data-preset"))||0);els.amount.focus()}));

els.expForm.addEventListener("submit",ev=>{
ev.preventDefault();
const title=clean(els.title.value),amt=Number(els.amount.value),dt=els.date.value;
if(!title){showFeedback(els.expFb,"Nama pengeluaran wajib diisi.",true);els.title.focus();return}
if(!Number.isFinite(amt)||amt<=0){showFeedback(els.expFb,"Nominal pengeluaran harus lebih dari Rp0.",true);els.amount.focus();return}
if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)){showFeedback(els.expFb,"Pilih tanggal transaksi yang valid.",true);return}
appState.transactions.unshift({id:`tx-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,title:title,amount:Math.round(amt),date:dt,envelopeId:els.expEnv.value,isSubtleLeak:els.isLeak.checked,leakCategory:clean(els.leakCat.value)||"Lainnya"});
saveState(appState);refresh();
els.title.value="";els.amount.value="";els.isLeak.checked=false;
showFeedback(els.expFb,"Transaksi berhasil ditambahkan.")});

els.list.addEventListener("click",ev=>{
const b=ev.target.closest("button[data-delete-id]");if(!b)return;
const id=b.getAttribute("data-delete-id");
appState.transactions=appState.transactions.filter(t=>t.id!==id);saveState(appState);refresh()});

els.fSearch.addEventListener("input",renderTransactions);
els.fEnv.addEventListener("change",renderTransactions);
els.fLeak.addEventListener("change",renderTransactions);

$("btn-demo-data").addEventListener("click",()=>{
appState.monthlyIncome=2500000;appState.envelopes=DEFAULT_ENVELOPES.map(e=>({...e}));
appState.transactions=DEMO.map((d,i)=>({id:`demo-${i+1}`,title:d[0],amount:d[1],date:getTodayISO(),envelopeId:d[2],isSubtleLeak:d[3],leakCategory:d[4]}));
saveState(appState);renderAll();showFeedback(els.expFb,"Contoh data demo SiHemat telah dimuat.")});

// Konfirmasi reset di dalam halaman (confirm() tidak tersedia di halaman terpublikasi)
const resetBtn=$("btn-reset-all");let resetTimer=null;
resetBtn.addEventListener("click",()=>{
if(!resetTimer){
resetBtn.textContent="Klik lagi untuk konfirmasi";resetBtn.classList.add("danger");
resetTimer=setTimeout(()=>{resetBtn.textContent="Reset semua";resetBtn.classList.remove("danger");resetTimer=null},4000);return}
clearTimeout(resetTimer);resetTimer=null;resetBtn.textContent="Reset semua";resetBtn.classList.remove("danger");
appState=createInitialState();saveState(appState);renderAll();
showFeedback(els.budgetFb,"Semua data telah di-reset.")});

els.date.value=getTodayISO();
renderAll();
