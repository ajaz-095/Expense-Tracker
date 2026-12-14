const STORAGE_KEY = "spendly_transactions_v1";
const $ = (id) => document.getElementById(id);
const form = $("entryForm");
let entries = loadEntries();
let editingId = null;

const icons = {Food:"🍔",Transport:"🚗",Shopping:"🛍️",Bills:"🧾",Health:"💊",Salary:"💼",Freelance:"💻",Education:"📚",Other:"✨"};

function loadEntries(){
  try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(saved) ? saved : []; }
  catch { return []; }
}
function saveEntries(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
function money(value){ return "Rs " + Number(value || 0).toLocaleString("en-PK",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function dateLabel(value){ return new Date(value + "T00:00:00").toLocaleDateString("en-PK",{day:"numeric",month:"short",year:"numeric"}); }
function escapeHTML(value){ return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }

function render(){
  const income = entries.filter(e=>e.type==="income").reduce((s,e)=>s+Number(e.amount),0);
  const expense = entries.filter(e=>e.type==="expense").reduce((s,e)=>s+Number(e.amount),0);
  $("totalIncome").textContent = money(income);
  $("totalExpense").textContent = money(expense);
  $("currentBalance").textContent = money(income-expense);

  const category = $("filterCategory").value;
  const query = $("searchInput").value.trim().toLowerCase();
  const filtered = entries.filter(e=>(category==="all"||e.category===category) && (e.title.toLowerCase().includes(query)||e.category.toLowerCase().includes(query)||e.type.includes(query)));
  $("entryCount").textContent = `${filtered.length} ${filtered.length===1?"entry":"entries"}`;
  $("transactionList").innerHTML = filtered.map(e=>`
    <article class="transaction-item">
      <div class="category-icon">${icons[e.category]||"✨"}</div>
      <div class="transaction-info"><strong>${escapeHTML(e.title)}</strong><small>${escapeHTML(e.category)} · ${dateLabel(e.date)}</small></div>
      <div class="amount ${e.type}">${e.type==="income"?"+":"−"}${money(e.amount)}</div>
      <div class="item-actions">
        <button type="button" title="Edit entry" aria-label="Edit ${escapeHTML(e.title)}" onclick="editEntry('${e.id}')">✎</button>
        <button type="button" title="Delete entry" aria-label="Delete ${escapeHTML(e.title)}" onclick="deleteEntry('${e.id}')">⌫</button>
      </div>
    </article>`).join("");
  $("emptyState").classList.toggle("hidden",filtered.length>0);
  $("transactionList").classList.toggle("hidden",filtered.length===0);
  drawChart();
}

form.addEventListener("submit", event=>{
  event.preventDefault();
  const title=$("title").value.trim(), amount=Number($("amount").value), date=$("date").value;
  if(!title || !Number.isFinite(amount) || amount<=0 || !date){alert("Please enter a title, a valid amount and a date.");return;}
  const item={id:editingId||((crypto.randomUUID&&crypto.randomUUID())||String(Date.now()+Math.random())),title,amount,category:$("category").value,type:$("type").value,date};
  if(editingId){entries=entries.map(e=>e.id===editingId?item:e);editingId=null;} else entries.unshift(item);
  saveEntries(); form.reset(); $("date").value=new Date().toISOString().slice(0,10); resetFormState(); render();
});
window.editEntry = id=>{
  const e=entries.find(item=>item.id===id); if(!e)return;
  editingId=id; $("title").value=e.title; $("amount").value=e.amount; $("category").value=e.category; $("type").value=e.type; $("date").value=e.date;
  $("formHeading").textContent="Edit entry"; $("submitBtn").textContent="Save changes"; $("cancelEdit").classList.remove("hidden");
  $("title").focus(); window.scrollTo({top:0,behavior:"smooth"});
};
window.deleteEntry = id=>{
  if(!confirm("Delete this transaction?"))return;
  entries=entries.filter(e=>e.id!==id);
  if(editingId===id){editingId=null;form.reset();resetFormState();}
  saveEntries();render();
};
function resetFormState(){$("formHeading").textContent="Add an entry";$("submitBtn").textContent="＋ Add transaction";$("cancelEdit").classList.add("hidden");}
$("cancelEdit").addEventListener("click",()=>{editingId=null;form.reset();$("date").value=new Date().toISOString().slice(0,10);resetFormState();});
$("filterCategory").addEventListener("change",render);
$("searchInput").addEventListener("input",render);

function drawChart(){
  const totals={};
  entries.filter(e=>e.type==="expense").forEach(e=>totals[e.category]=(totals[e.category]||0)+Number(e.amount));
  const data=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  const canvas=$("expenseChart"), ctx=canvas.getContext("2d"), dpr=window.devicePixelRatio||1;
  const width=canvas.clientWidth||600, height=220;
  canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  $("chartEmpty").classList.toggle("hidden",data.length>0);canvas.classList.toggle("hidden",data.length===0);
  if(!data.length)return;
  const styles=getComputedStyle(document.body), muted=styles.getPropertyValue("--muted").trim(), line=styles.getPropertyValue("--line").trim();
  const max=Math.max(...data.map(d=>d[1]))||1, left=8, right=12, top=12, bottom=45;
  const plotW=width-left-right, plotH=height-top-bottom, slot=plotW/data.length, barW=Math.min(42,slot*.55);
  ctx.font="10px DM Sans, sans-serif";ctx.textAlign="center";
  for(let i=0;i<4;i++){const y=top+(plotH/3)*i;ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(width-right,y);ctx.stroke();}
  data.forEach(([name,value],i)=>{
    const h=(value/max)*(plotH*.88), x=left+i*slot+(slot-barW)/2, y=top+plotH-h;
    const grad=ctx.createLinearGradient(0,y,0,top+plotH);grad.addColorStop(0,"#8276f3");grad.addColorStop(1,"#c2bcff");
    ctx.fillStyle=grad;roundRect(ctx,x,y,barW,h,7);ctx.fill();
    ctx.fillStyle=muted;ctx.fillText(name.length>9?name.slice(0,8)+"…":name,x+barW/2,height-22);
    ctx.fillStyle=styles.getPropertyValue("--text").trim();ctx.font="10px DM Sans, sans-serif";ctx.fillText(value>=1000?(value/1000).toFixed(1)+"k":Math.round(value),x+barW/2,Math.max(10,y-6));
  });
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
$("themeToggle").addEventListener("click",()=>{
  document.body.classList.toggle("dark");
  const dark=document.body.classList.contains("dark");
  $("themeToggle").textContent=dark?"☀":"☾";
  localStorage.setItem("spendly_theme",dark?"dark":"light");drawChart();
});
if(localStorage.getItem("spendly_theme")==="dark"){document.body.classList.add("dark");$("themeToggle").textContent="☀";}
$("todayLabel").textContent=new Date().toLocaleDateString("en-PK",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
$("date").value=new Date().toISOString().slice(0,10);
window.addEventListener("resize",drawChart);
render();
