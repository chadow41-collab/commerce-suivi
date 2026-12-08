const STORAGE_KEY = "commerce-suivi-finance-v2";
const NOTES_KEY = "commerce-suivi-notes-v1";
let transactions = [];
let startingBalance = 3500;
let currentPage = "dashboard";
let apiConnected = false;
let webhookConfigured = false;
let eventStreamConnected = false;
let sourceMode = "demo";
let toastTimer;
let eventStream;
let notes = loadNotes();

function isoDaysAgo(days, hour = 12) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function demoData() {
  const items = [
    ["income",1450,"Ventes boutique","Papeterie","Ventes",150],
    ["expense",520,"Achat de marchandises","Papeterie","Achats",145],
    ["income",2380,"Ventes en ligne","Informatique","Ventes",118],
    ["expense",740,"Achat de matériel","Informatique","Achats",112],
    ["income",890,"Ventes accessoires","Maison & déco","Ventes",78],
    ["expense",250,"Publicité locale","Maison & déco","Marketing",72],
    ["income",1720,"Ventes boutique","Papeterie","Ventes",35],
    ["expense",630,"Réassort fournisseur","Papeterie","Achats",30],
    ["income",2950,"Commandes web","Informatique","Ventes",18],
    ["expense",910,"Achat de stock","Informatique","Achats",15],
    ["income",1120,"Ventes accessoires","Maison & déco","Ventes",8],
    ["expense",315,"Campagne publicitaire","Maison & déco","Marketing",6],
    ["income",1860,"Ventes boutique","Papeterie","Ventes",2],
    ["expense",690,"Réassort fournisseur","Papeterie","Achats",1],
    ["expense",115,"Frais bancaires","Frais généraux","Frais",1]
  ];
  return items.map((x, i) => ({
    id:"demo-" + i, type:x[0], amount:x[1], description:x[2], domain:x[3], category:x[4],
    source:"Données de démonstration", occurredAt:isoDaysAgo(x[5],9 + i % 7), externalId:null
  }));
}

function money(value) {
  return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number(value)||0);
}
function number(value) { return new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0}).format(Number(value)||0); }
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function shortDate(value) {
  return new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(value));
}
function monthKey(date) {
  const d = new Date(date);
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0");
}
function currentMonthTransactions() {
  const key = monthKey(new Date());
  return transactions.filter(t => monthKey(t.occurredAt) === key);
}
function sum(list,type) {
  return list.filter(t => !type || t.type === type).reduce((total,t)=>total + Number(t.amount||0),0);
}
function totals(list) {
  const revenue = sum(list,"income");
  const expenses = sum(list,"expense");
  return {revenue,expenses,result:revenue-expenses,margin:revenue ? ((revenue-expenses)/revenue)*100 : 0};
}
function monthName(date) {
  return new Intl.DateTimeFormat("fr-FR",{month:"short"}).format(date).replace(".","");
}
function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>element.classList.remove("show"),2600);
}
function demoOnly() {
  return transactions.length > 0 && transactions.every(t => String(t.source||"").toLowerCase().includes("démonstration"));
}
function setConnection() {
  const pill = document.querySelector("#connectionPill");
  if (!pill) return;
  if (apiConnected && eventStreamConnected) {
    pill.className = "connection-pill online";
    pill.innerHTML = "<i></i><span>Flux interne actif</span>";
  } else if (apiConnected) {
    pill.className = "connection-pill";
    pill.innerHTML = "<i></i><span>Serveur connecté</span>";
  } else {
    pill.className = "connection-pill demo";
    pill.innerHTML = "<i></i><span>Mode local / démo</span>";
  }
}
function loadNotes() {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}
function persistNotes() {
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch {}
}
function persistLocal() {
  try { localStorage.setItem(STORAGE_KEY,JSON.stringify({startingBalance,transactions})); } catch {}
  persistNotes();
}
async function loadFromServer() {
  try {
    const response = await fetch("/api/transactions",{cache:"no-store"});
    if (!response.ok) throw new Error("API indisponible");
    const payload = await response.json();
    transactions = Array.isArray(payload.transactions) ? payload.transactions : [];
    startingBalance = Number(payload.startingBalance ?? 3500);
    apiConnected = true;
    sourceMode = "server";
    const health = await fetch("/api/health",{cache:"no-store"}).then(r=>r.json()).catch(()=>({}));
    webhookConfigured = Boolean(health.webhookConfigured);
    persistLocal();
  } catch {
    apiConnected = false;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.transactions)) {
        transactions = saved.transactions;
        startingBalance = Number(saved.startingBalance ?? 3500);
      } else {
        transactions = demoData();
        startingBalance = 3500;
        persistLocal();
      }
    } catch {
      transactions = demoData();
      startingBalance = 3500;
    }
    sourceMode = "local";
  }
  render();
  setConnection();
  if (apiConnected) connectEvents();
}
function connectEvents() {
  if (typeof EventSource === "undefined") return;
  if (eventStream) eventStream.close();
  eventStream = new EventSource("/api/events");
  eventStream.addEventListener("connected",()=>{
    eventStreamConnected = true;
    setConnection();
  });
  eventStream.addEventListener("transaction",async e=>{
    let incoming = null;
    try { incoming = JSON.parse(e.data).transaction; } catch {}
    await refreshLive();
    toast("Nouvelle opération reçue" + (incoming ? " : " + incoming.description : ""));
  });
  eventStream.addEventListener("transaction-deleted",refreshLive);
  eventStream.addEventListener("settings",refreshLive);
  eventStream.onerror = ()=>{
    eventStreamConnected = false;
    setConnection();
  };
}
async function refreshLive() {
  if (!apiConnected) return;
  try {
    const r = await fetch("/api/transactions",{cache:"no-store"});
    if (!r.ok) return;
    const payload = await r.json();
    transactions = payload.transactions || [];
    startingBalance = Number(payload.startingBalance ?? 3500);
    persistLocal();
    render();
  } catch {}
}
async function saveTransaction(data) {
  const tx = {
    type:data.type, amount:Number(data.amount), description:data.description.trim(),
    domain:data.domain.trim() || "Non classé", category:data.category.trim() || "Autre",
    occurredAt:data.occurredAt ? new Date(data.occurredAt + "T12:00:00").toISOString() : new Date().toISOString(),
    source:"Saisie depuis Commerce Suivi"
  };
  if (!tx.description || !Number.isFinite(tx.amount) || tx.amount <= 0) {
    toast("Vérifiez le libellé et le montant.");
    return;
  }
  if (apiConnected) {
    const response = await fetch("/api/transactions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(tx)});
    const result = await response.json();
    if (!response.ok) { toast(result.error || "Impossible d'enregistrer."); return; }
    await refreshLive();
  } else {
    tx.id = "local-" + Date.now();
    transactions.unshift(tx);
    persistLocal();
    render();
  }
  closeModal();
  toast("Opération enregistrée.");
}
async function deleteTransaction(id) {
  if (!confirm("Supprimer cette opération ?")) return;
  if (apiConnected) {
    const response = await fetch("/api/transactions/" + encodeURIComponent(id),{method:"DELETE"});
    if (!response.ok) { toast("La suppression a échoué."); return; }
    await refreshLive();
  } else {
    transactions = transactions.filter(t=>t.id!==id);
    persistLocal();
    render();
  }
  toast("Opération supprimée.");
}
function monthStats() {
  const thisMonth = totals(currentMonthTransactions());
  const prev = new Date();
  prev.setMonth(prev.getMonth()-1);
  const previous = totals(transactions.filter(t=>monthKey(t.occurredAt)===monthKey(prev)));
  const cash = startingBalance + sum(transactions,"income") - sum(transactions,"expense");
  return {thisMonth,previous,cash};
}
function trend(current, previous) {
  if (!previous) return current ? "Nouveau ce mois-ci" : "Pas encore de données";
  const delta = ((current-previous)/Math.abs(previous))*100;
  const prefix = delta > 0 ? "+" : "";
  return prefix + delta.toFixed(1).replace(".",",") + " % vs mois précédent";
}
function pageHead(kicker,title,description,button) {
  return '<div class="page-head"><div><div class="eyebrow">'+kicker+'</div><h1>'+title+'</h1><p>'+description+'</p></div>'+(button||"")+'</div>';
}
function stat(label,value,detail,icon,kind) {
  return '<article class="stat"><div class="stat-top"><span>'+label+'</span><span class="stat-icon '+(kind||"")+'">'+icon+'</span></div><strong>'+value+'</strong><small>'+detail+'</small></article>';
}
function chartMarkup() {
  const months = [];
  for (let i=5;i>=0;i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth()-i);
    const key = monthKey(d);
    const values = totals(transactions.filter(t=>monthKey(t.occurredAt)===key));
    months.push({label:monthName(d),income:values.revenue,expense:values.expenses});
  }
  const max = Math.max(100,...months.map(m=>Math.max(m.income,m.expense)));
  return '<div class="chart-bars">'+months.map(m=>{
    const ih = Math.max(m.income ? 4 : 0,(m.income/max)*100);
    const eh = Math.max(m.expense ? 4 : 0,(m.expense/max)*100);
    return '<div class="chart-month"><div class="bar-stack"><span class="bar income" style="height:'+ih+'%"></span><span class="bar expense" style="height:'+eh+'%"></span></div><small>'+m.label+'</small></div>';
  }).join("")+'</div>';
}
function dailyIncomeChartMarkup() {
  const days=[];
  for(let i=6;i>=0;i--){
    const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);
    const total=transactions.filter(t=>t.type==="income"&&new Date(t.occurredAt).toDateString()===d.toDateString()).reduce((v,t)=>v+Number(t.amount||0),0);
    days.push({label:new Intl.DateTimeFormat("fr-FR",{weekday:"short"}).format(d).replace(".",""),date:new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"short"}).format(d),total});
  }
  const max=Math.max(1,...days.map(d=>d.total));
  const sum7=days.reduce((v,d)=>v+d.total,0);
  return '<div class="chart-summary"><strong>'+money(sum7)+'</strong><span>encaissé sur 7 jours</span></div><div class="daily-income-chart">'+days.map(d=>{
    const height=d.total?Math.max(7,(d.total/max)*100):0;
    return '<div class="daily-income-column" title="'+safe(d.date)+' · '+money(d.total)+'"><div class="daily-income-track"><span style="height:'+height+'%"></span></div><b>'+money(d.total).replace(",00 €"," €")+'</b><small>'+safe(d.label)+'</small></div>';
  }).join("")+'</div>';
}
function incomeSectorChartMarkup() {
  const groups=new Map();
  transactions.filter(t=>t.type==="income").forEach(t=>{
    const name=String(t.domain||"Non classé");
    groups.set(name,(groups.get(name)||0)+Number(t.amount||0));
  });
  const ranked=Array.from(groups.entries()).sort((a,b)=>b[1]-a[1]).slice(0,6);
  if(!ranked.length) return '<div class="empty-state">Ajoutez des recettes pour afficher le classement.</div>';
  const max=Math.max(1,...ranked.map(x=>x[1]));
  return '<div class="sector-income-list">'+ranked.map(([name,value])=>'<div class="sector-income-row"><div class="sector-income-meta"><b>'+safe(name)+'</b><strong>'+money(value)+'</strong></div><div class="sector-income-track"><span style="width:'+(value/max*100)+'%"></span></div></div>').join("")+'</div>';
}
function latestRows(list) {
  if (!list.length) return '<div class="empty-state">Aucune transaction enregistrée.</div>';
  return list.slice(0,6).map(t=>'<div class="activity-row"><span class="activity-icon '+(t.type==="income"?"income":"expense")+'">'+(t.type==="income"?"↙":"↗")+'</span><div class="activity-copy"><b>'+safe(t.description)+'</b><small>'+safe(t.domain||"Non classé")+' · '+safe(t.source||"Saisie")+'</small></div><div class="activity-amount '+(t.type==="income"?"positive":"negative")+'">'+(t.type==="income"?"+":"−")+money(t.amount)+'<small>'+shortDate(t.occurredAt)+'</small></div></div>').join("");
}
function dashboardPage() {
  const s = monthStats();
  const t = s.thisMonth;
  const isDemo = demoOnly();
  const alerts = [];
  if (t.result < 0) alerts.push("Les dépenses du mois dépassent les recettes.");
  if (!transactions.length) alerts.push("Ajoutez vos premières opérations pour démarrer l'analyse.");
  const best = domainPerformance().sort((a,b)=>b.result-a.result)[0];
  if (best && best.result > 0) alerts.push("Le secteur « "+best.name+" » génère actuellement le meilleur résultat dans les données enregistrées.");
  return pageHead("PILOTAGE FINANCIER","Votre activité, en un coup d’œil","Suivez votre trésorerie et vos résultats sans attendre.",'<div class="head-actions"><button class="btn secondary" onclick="openBalance()">Solde de départ</button><button class="btn" onclick="openTransaction()">＋ Ajouter une opération</button></div>')+
    (isDemo?'<div class="demo-banner"><span>ⓘ</span><div><b>Exemple de données fictives</b><small>Les montants affichés servent à illustrer l’application. Enregistrez vos propres opérations ou connectez un site pour voir vos chiffres réels.</small></div></div>':"")+
    '<section class="stats">'+
      stat("Trésorerie estimée",money(s.cash),"Solde initial + recettes − dépenses","◈")+
      stat("Recettes du mois",money(t.revenue),trend(t.revenue,s.previous.revenue),"↙","positive")+
      stat("Dépenses du mois",money(t.expenses),trend(t.expenses,s.previous.expenses),"↗","negative")+
      stat("Résultat du mois",money(t.result),t.revenue?"Marge nette : "+t.margin.toFixed(1).replace(".",",")+" %":"En attente de recettes","◎",t.result>=0?"positive":"negative")+
    '</section>'+
    '<div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h3>Évolution financière</h3><p>Recettes et dépenses des six derniers mois</p></div><div class="chart-legend"><span><i class="legend-income"></i>Recettes</span><span><i class="legend-expense"></i>Dépenses</span></div></div>'+chartMarkup()+'</section>'+
    '<section class="panel"><div class="panel-head"><div><h3>Lecture de l’agent</h3><p>Signaux issus des opérations enregistrées</p></div><span class="agent-mark">✳</span></div><div class="insight-list">'+(alerts.length?alerts.map((a,i)=>'<div class="insight-item"><span class="insight-number">'+(i+1)+'</span><p>'+safe(a)+'</p></div>').join(""):'<div class="empty-state">Ajoutez des opérations pour recevoir des signaux utiles.</div>')+'</div><button class="text-link" onclick="go(&#39;assistant&#39;)">Ouvrir l’agent financier →</button></section></div>'+
    '<div class="finance-charts-grid"><section class="panel"><div class="panel-head"><div><h3>Entrées d’argent par jour</h3><p>Recettes encaissées sur les 7 derniers jours</p></div><span class="chart-tag">7 jours</span></div>'+dailyIncomeChartMarkup()+'</section><section class="panel"><div class="panel-head"><div><h3>Recettes par secteur</h3><p>Les domaines qui génèrent le plus d’entrées</p></div><span class="chart-tag">Classement</span></div>'+incomeSectorChartMarkup()+'</section></div>'+
    '<section class="panel"><div class="panel-head"><div><h3>Notes récentes</h3><p>Vos rappels et idées enregistrés sur cet appareil</p></div><button class="text-link" onclick="go(&#39;notes&#39;)">Voir les notes →</button></div>'+notesPreview()+'</section>'+
    '<section class="panel"><div class="panel-head"><div><h3>Transactions récentes</h3><p>Dernières recettes et dépenses</p></div><button class="text-link" onclick="go(&#39;transactions&#39;)">Tout afficher →</button></div><div class="activity-list">'+latestRows(transactions.slice().sort((a,b)=>new Date(b.occurredAt)-new Date(a.occurredAt)))+'</div></section>';
}
function transactionRows(list) {
  if (!list.length) return '<tr><td colspan="6"><div class="empty-state">Aucune opération ne correspond à ces filtres.</div></td></tr>';
  return list.map(t=>'<tr><td><b>'+safe(t.description)+'</b><small>'+safe(t.source||"Saisie manuelle")+'</small></td><td><span class="type-pill '+t.type+'">'+(t.type==="income"?"Recette":"Dépense")+'</span></td><td>'+safe(t.domain||"Non classé")+'</td><td>'+safe(t.category||"Autre")+'</td><td class="amount-cell '+(t.type==="income"?"positive":"negative")+'">'+(t.type==="income"?"+":"−")+money(t.amount)+'</td><td>'+shortDate(t.occurredAt)+' <button class="delete-link" title="Supprimer" onclick="deleteTransaction(&#39;'+safe(t.id)+'&#39;)">×</button></td></tr>').join("");
}
function transactionsPage() {
  return pageHead("JOURNAL FINANCIER","Transactions","Centralisez les recettes et dépenses, manuelles ou reçues depuis un site connecté.",'<button class="btn" onclick="openTransaction()">＋ Nouvelle opération</button>')+
    '<div class="toolbar"><label class="searchbox"><span>⌕</span><input id="txSearch" placeholder="Rechercher un libellé ou un secteur…" oninput="filterTransactions()"></label><select class="filter-select" id="txType" onchange="filterTransactions()"><option value="all">Tous les types</option><option value="income">Recettes</option><option value="expense">Dépenses</option></select><select class="filter-select" id="txPeriod" onchange="filterTransactions()"><option value="all">Toutes les dates</option><option value="month">Ce mois</option><option value="30">30 derniers jours</option></select></div>'+
    '<section class="panel"><div class="panel-head"><div><h3>Historique complet</h3><p>'+transactions.length+' opération(s) enregistrée(s)</p></div><button class="text-link" onclick="exportCsv()">Exporter CSV ↓</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Libellé / source</th><th>Type</th><th>Secteur</th><th>Catégorie</th><th>Montant</th><th>Date</th></tr></thead><tbody id="transactionRows">'+transactionRows(transactions.slice().sort((a,b)=>new Date(b.occurredAt)-new Date(a.occurredAt)))+'</tbody></table></div></section>';
}
function filterTransactions() {
  const q=(document.querySelector("#txSearch")?.value||"").toLowerCase();
  const type=document.querySelector("#txType")?.value||"all";
  const period=document.querySelector("#txPeriod")?.value||"all";
  const now=new Date();
  const filtered=transactions.filter(t=>{
    const matches=(t.description+" "+t.domain+" "+t.category+" "+t.source).toLowerCase().includes(q);
    const matchesType=type==="all"||t.type===type;
    let matchesPeriod=true;
    if(period==="month") matchesPeriod=monthKey(t.occurredAt)===monthKey(now);
    if(period==="30") matchesPeriod=(now-new Date(t.occurredAt))<=30*86400000;
    return matches&&matchesType&&matchesPeriod;
  }).sort((a,b)=>new Date(b.occurredAt)-new Date(a.occurredAt));
  const body=document.querySelector("#transactionRows");
  if(body) body.innerHTML=transactionRows(filtered);
}
function domainPerformance() {
  const groups = new Map();
  transactions.forEach(t=>{
    const name=String(t.domain||"Non classé");
    if(!groups.has(name)) groups.set(name,{name,revenue:0,expenses:0,count:0});
    const g=groups.get(name);
    if(t.type==="income") g.revenue+=Number(t.amount);
    else g.expenses+=Number(t.amount);
    g.count++;
  });
  return Array.from(groups.values()).map(g=>({...g,result:g.revenue-g.expenses,margin:g.revenue?((g.revenue-g.expenses)/g.revenue)*100:0})).sort((a,b)=>b.result-a.result);
}
function opportunitiesPage() {
  const groups=domainPerformance();
  const rows=groups.length?groups.map((g,i)=>{
    const label=g.revenue===0?"Dépenses à suivre":g.result>0&&g.margin>=35?"Marge favorable":g.result>0?"Résultat positif":"Résultat négatif";
    const klass=g.result>0?"good":"bad";
    return '<tr><td><b>'+safe(g.name)+'</b><small>'+g.count+' opération(s)</small></td><td>'+money(g.revenue)+'</td><td>'+money(g.expenses)+'</td><td class="'+klass+'">'+money(g.result)+'</td><td>'+g.margin.toFixed(1).replace(".",",")+' %</td><td><span class="type-pill '+klass+'">'+label+'</span></td></tr>';
  }).join(""):'<tr><td colspan="6"><div class="empty-state">Pas encore assez de données pour comparer des secteurs.</div></td></tr>';
  const top=groups.find(g=>g.revenue>0);
  const note=top?'Le meilleur résultat enregistré est actuellement « '+safe(top.name)+' » avec '+money(top.result)+' de résultat attribué.':'Ajoutez des transactions et associez-les à un secteur pour faire apparaître une comparaison.';
  return pageHead("ANALYSE D’ACTIVITÉ","Quels secteurs sont rentables ?","Comparez les recettes et les dépenses que vous attribuez à chaque domaine.",'<button class="btn secondary" onclick="go(&#39;transactions&#39;)">Voir les transactions</button>')+
    '<div class="notice-card"><span>◈</span><div><b>Repérage des secteurs porteurs</b><p>'+note+' Cette comparaison décrit uniquement vos données saisies : elle ne prédit pas la demande du marché et ne garantit pas la rentabilité future.</p></div></div>'+
    '<section class="panel"><div class="panel-head"><div><h3>Performance par secteur</h3><p>Les dépenses doivent être associées au secteur concerné pour comparer correctement les résultats.</p></div><span class="neutral-pill">Analyse interne</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Secteur / domaine</th><th>Recettes</th><th>Dépenses</th><th>Résultat attribué</th><th>Marge</th><th>Signal</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>'+
    '<div class="tip-grid"><article class="tip-card"><span>01</span><b>Comparer dans la durée</b><p>Un secteur intéressant doit rester performant plusieurs mois, pas uniquement sur une vente exceptionnelle.</p></article><article class="tip-card"><span>02</span><b>Attribuer les coûts</b><p>Rattachez les achats, la publicité et les frais au bon secteur pour éviter de surestimer sa marge.</p></article><article class="tip-card"><span>03</span><b>Vérifier la demande</b><p>Une bonne marge ne suffit pas : confrontez-la au volume de clients, à la concurrence et aux stocks nécessaires.</p></article></div>';
}
function notesPreview() {
  if(!notes.length) return '<div class="empty-state">Aucune note pour le moment. Ajoutez un rappel depuis l’espace Notes.</div>';
  return '<div class="notes-preview-list">'+notes.slice().sort((a,b)=>new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt)).slice(0,3).map(n=>'<article class="note-preview"><span class="note-pin">▧</span><div><b>'+safe(n.title)+'</b><p>'+safe(n.body)+'</p><small>'+shortDate(n.updatedAt||n.createdAt)+'</small></div><button class="text-link" onclick="openNote('+Number(n.id)+')">Modifier</button></article>').join("")+'</div>';
}
function notesPage() {
  const items=notes.slice().sort((a,b)=>new Date(b.updatedAt||b.createdAt)-new Date(a.updatedAt||a.createdAt));
  return pageHead("CARNET PERSONNEL","Mes notes","Conservez vos rappels, idées commerciales et points à vérifier.",'<button class="btn" onclick="openNote()">＋ Nouvelle note</button>')+
    '<div class="notice-card subtle"><span>ⓘ</span><div><b>Notes enregistrées sur cet appareil</b><p>Les notes sont conservées dans le navigateur utilisé. Elles ne sont pas envoyées au serveur ni partagées avec les autres appareils.</p></div></div>'+
    (items.length?'<div class="notes-grid">'+items.map(n=>'<article class="note-card"><div class="note-card-top"><span class="note-pin">▧</span><small>'+shortDate(n.updatedAt||n.createdAt)+'</small></div><h3>'+safe(n.title)+'</h3><p>'+safe(n.body)+'</p><div class="note-card-actions"><button class="mini-action" onclick="openNote('+Number(n.id)+')">Modifier</button><button class="mini-action danger" onclick="deleteNote('+Number(n.id)+')">Supprimer</button></div></article>').join("")+'</div>':'<section class="panel empty-notes"><span>▧</span><b>Votre carnet est prêt</b><p>Créez une première note pour garder une idée, un rappel ou une action commerciale.</p><button class="btn" onclick="openNote()">＋ Créer ma première note</button></section>');
}
function openNote(id) {
  const existing=notes.find(n=>Number(n.id)===Number(id));
  const body='<div class="field"><label>Titre *</label><input name="title" required maxlength="100" value="'+safe(existing?.title||"")+'" placeholder="Ex. Appeler le fournisseur"></div><div class="field"><label>Note *</label><textarea name="body" required maxlength="3000" placeholder="Écrivez votre rappel ou votre idée…">'+safe(existing?.body||"")+'</textarea></div>';
  openModal(existing?"Modifier la note":"Nouvelle note","Un carnet simple pour les idées et rappels de votre commerce.",body,form=>{
    const data=Object.fromEntries(form);
    const now=new Date().toISOString();
    if(existing){existing.title=data.title.trim();existing.body=data.body.trim();existing.updatedAt=now;}
    else notes.unshift({id:Date.now(),title:data.title.trim(),body:data.body.trim(),createdAt:now,updatedAt:now});
    persistNotes();closeModal();render();toast("Note enregistrée.");
  });
}
function deleteNote(id) {
  if(!confirm("Supprimer cette note ?")) return;
  notes=notes.filter(n=>Number(n.id)!==Number(id));
  persistNotes();render();toast("Note supprimée.");
}
function connectorsPage() {
  const base=location.protocol==="file:"?"http://localhost:3000":location.origin;
  const endpoint=base+"/api/webhook/financial";
  const example=JSON.stringify({externalId:"commande-2026-001",type:"income",amount:129.9,description:"Commande #1001 payée",domain:"Accessoires",category:"Ventes web",occurredAt:new Date().toISOString(),source:"Mon site e-commerce"},null,2);
  return pageHead("SYNCHRONISATION","Connecter votre site","Préparez la transmission automatique des opérations vers Commerce Suivi.")+
    '<div class="connection-overview"><div class="connection-icon">⌁</div><div><b>'+(apiConnected?"API de Commerce Suivi disponible":"Serveur API non détecté")+'</b><p>'+(apiConnected?"Le tableau de bord échange avec son serveur. Le flux temps réel "+(eventStreamConnected?"est actif.":"est en attente."):"Lancez l’application avec le serveur Node.js pour recevoir des évènements en direct.")+'</p></div><span class="status-tag '+(apiConnected?"good":"pending")+'">'+(apiConnected?"Connecté":"Hors ligne")+'</span></div>'+
    '<div class="connector-grid"><section class="panel"><div class="panel-head"><div><h3>Récepteur d’évènements financiers</h3><p>Adresse à renseigner dans les webhooks du site source</p></div><span class="status-tag '+(webhookConfigured?"good":"pending")+'">'+(webhookConfigured?"Secret configuré":"Secret à configurer")+'</span></div><label class="copy-label">URL du webhook</label><div class="copy-field"><code>'+safe(endpoint)+'</code><button class="btn secondary" onclick="copyWebhookUrl()">Copier</button></div><div class="connector-steps"><div><b>1. Choisir la source</b><p>Exemples possibles : boutique e-commerce, système de caisse, facturation ou solution de paiement. Il faut utiliser l’API officielle ou les webhooks du service choisi.</p></div><div><b>2. Sécuriser la réception</b><p>Sur le serveur, configurez <code>COMMERCE_WEBHOOK_SECRET</code> dans le fichier <code>.env</code>. Ne placez jamais ce secret dans le navigateur ou dans un dépôt public.</p></div><div><b>3. Déclarer l’évènement</b><p>Configurez le site source pour envoyer une requête HTTP POST à cette URL lors d’un paiement confirmé ou d’une dépense enregistrée. L’en-tête attendu est <code>Authorization: Bearer VOTRE_SECRET</code>.</p></div></div></section>'+
    '<section class="panel"><div class="panel-head"><div><h3>Format des données</h3><p>Exemple de transaction acceptée</p></div><button class="text-link" onclick="copyWebhookExample()">Copier JSON</button></div><pre class="code-sample">'+safe(example)+'</pre><p class="small-note">Types acceptés : <code>income</code> (recette) ou <code>expense</code> (dépense). Le champ <code>externalId</code> permet d’éviter les doublons lors des renvois du même évènement.</p></section></div>'+
    '<div class="notice-card subtle"><span>ⓘ</span><div><b>'+(externalSources.length?"Données externes détectées":"Aucune source externe détectée pour le moment")+'</b><p>'+(externalSources.length?"Source(s) repérée(s) dans les opérations : "+externalSources.map(safe).join(", ")+". Le serveur a déjà reçu au moins une opération externe.":"Le récepteur est prêt, mais aucun site n’a encore transmis d’opération. Il faudra configurer le webhook dans la plateforme choisie.")+' N’envoyez jamais de mot de passe bancaire : utilisez uniquement les autorisations officielles du service connecté.</p></div></div>'+
    '<section class="panel"><div class="panel-head"><div><h3>Test de réception</h3><p>Vérifiez le serveur avant de connecter votre plateforme.</p></div></div><button class="btn secondary" onclick="checkConnection()">Tester la connexion</button><span class="test-result" id="connectionTest"></span></section>';
}
function assistantPage() {
  const stats=monthStats();
  const d=domainPerformance();
  const top=d.find(g=>g.revenue>0);
  const bottom=d.filter(g=>g.revenue>0).sort((a,b)=>a.result-b.result)[0];
  const suggestions=[];
  suggestions.push("Ce mois-ci, les recettes enregistrées sont de "+money(stats.thisMonth.revenue)+" et les dépenses de "+money(stats.thisMonth.expenses)+".");
  if(stats.thisMonth.result<0) suggestions.push("Attention : votre résultat mensuel est négatif. Vérifiez les dépenses récurrentes et les achats.");
  else if(stats.thisMonth.revenue>0) suggestions.push("Votre résultat mensuel est positif de "+money(stats.thisMonth.result)+". Continuez à suivre l’évolution de la marge.");
  if(top) suggestions.push("Le secteur « "+top.name+" » affiche le résultat le plus élevé dans vos opérations : "+money(top.result)+".");
  if(bottom && bottom.result<0) suggestions.push("Le secteur « "+bottom.name+" » est à examiner : ses dépenses attribuées dépassent ses recettes enregistrées.");
  return pageHead("COPILOTE","Agent financier","Une aide de lecture pour comprendre les chiffres et détecter les signaux à vérifier.")+
    '<div class="agent-banner"><div class="agent-avatar">✳</div><div><b>Agent de suivi actif</b><p>Analyse locale des transactions reçues. Les suggestions sont indicatives et ne remplacent pas un conseil comptable ou financier.</p></div><span class="status-tag good">Analyse disponible</span></div>'+
    '<div class="assistant-grid"><section class="panel"><div class="panel-head"><div><h3>Analyse de vos chiffres</h3><p>Actualisée à partir des dernières données enregistrées</p></div></div><div class="insight-list">'+suggestions.map((s,i)=>'<div class="insight-item"><span class="insight-number">'+(i+1)+'</span><p>'+safe(s)+'</p></div>').join("")+'</div><button class="btn secondary" onclick="go(&#39;opportunities&#39;)">Comparer les secteurs</button></section>'+
    '<section class="panel chat-panel"><div class="panel-head"><div><h3>Poser une question</h3><p>Questions rapides sur votre suivi</p></div></div><div id="chatMessages" class="chat-messages"><div class="bubble">Bonjour ! Je peux résumer vos recettes et dépenses, comparer vos secteurs et attirer votre attention sur les résultats à vérifier.</div></div><form id="chatForm" class="chat-form"><input id="chatInput" autocomplete="off" placeholder="Ex. Quel secteur est le plus rentable ?"><button class="btn">Envoyer</button></form></section></div>';
}
function assistantAnswer(question) {
  const q=question.toLowerCase();
  const s=monthStats();
  const groups=domainPerformance();
  if(q.includes("recette")||q.includes("chiffre d'affaires")||q.includes("encaissé")) return "Les recettes enregistrées ce mois-ci s’élèvent à "+money(s.thisMonth.revenue)+". Sur toute la période, elles totalisent "+money(sum(transactions,"income"))+".";
  if(q.includes("dépense")||q.includes("cout")||q.includes("coût")) return "Les dépenses enregistrées ce mois-ci s’élèvent à "+money(s.thisMonth.expenses)+". Sur toute la période, elles totalisent "+money(sum(transactions,"expense"))+".";
  if(q.includes("trésorerie")||q.includes("solde")) return "La trésorerie estimée est de "+money(s.cash)+". Elle est calculée à partir du solde initial paramétré sur le serveur, augmenté des recettes et diminué des dépenses saisies.";
  if(q.includes("marge")||q.includes("rentable")||q.includes("secteur")||q.includes("domaine")) {
    const ranked=groups.filter(g=>g.revenue>0).sort((a,b)=>b.result-a.result);
    if(!ranked.length) return "Je n’ai pas encore assez de recettes classées par secteur. Ajoutez vos ventes et associez-les à un domaine pour obtenir une comparaison.";
    return "Dans les données actuelles, « "+ranked[0].name+" » présente le meilleur résultat attribué, avec "+money(ranked[0].result)+" et une marge de "+ranked[0].margin.toFixed(1).replace(".",",")+" %. Cela reflète uniquement vos opérations saisies, pas une étude complète du marché.";
  }
  if(q.includes("résultat")||q.includes("bénéfice")||q.includes("profit")) return "Votre résultat enregistré ce mois-ci est de "+money(s.thisMonth.result)+". Il correspond aux recettes moins les dépenses enregistrées pour le mois en cours.";
  if(q.includes("connect")||q.includes("site")||q.includes("direct")) return "Ouvrez « Connexion en direct » pour obtenir l’URL webhook et le format des données. Le site source devra envoyer chaque paiement confirmé au serveur avec le secret partagé.";
  return "Je peux analyser vos recettes, dépenses, trésorerie et secteurs d’activité. Essayez : « Quel secteur est le plus rentable ? », « Quelles sont mes dépenses ? » ou « Quelle est ma trésorerie ? ».";
}
function bindAssistant() {
  const form=document.querySelector("#chatForm");
  if(!form) return;
  form.onsubmit=e=>{
    e.preventDefault();
    const input=document.querySelector("#chatInput");
    const q=input.value.trim();
    if(!q) return;
    const box=document.querySelector("#chatMessages");
    box.insertAdjacentHTML("beforeend",'<div class="bubble user">'+safe(q)+'</div><div class="bubble">'+safe(assistantAnswer(q))+'</div>');
    input.value="";
    box.scrollTop=box.scrollHeight;
  };
}
function openBalance() {
  const body='<div class="field"><label>Solde de départ (€) *</label><input name="startingBalance" type="number" step="0.01" required value="'+Number(startingBalance).toFixed(2)+'"></div><p class="form-help">Indiquez le solde de votre trésorerie au début de la période suivie. Ce montant sert de base au calcul de la trésorerie estimée.</p>';
  openModal("Configurer le solde de départ","Utilisez un montant de départ vérifié dans vos comptes ou votre caisse.",body,async form=>{
    const value=Number(form.get("startingBalance"));
    if(!Number.isFinite(value)){toast("Montant invalide.");return;}
    if(apiConnected){
      const response=await fetch("/api/settings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({startingBalance:value})});
      const result=await response.json();
      if(!response.ok){toast(result.error||"Mise à jour impossible.");return;}
      startingBalance=Number(result.startingBalance);
      await refreshLive();
    }else{
      startingBalance=value;
      persistLocal();
      render();
    }
    closeModal();
    toast("Solde de départ mis à jour.");
  });
}
function openTransaction() {
  const date=new Date().toISOString().slice(0,10);
  const body='<div class="field"><label>Type d’opération *</label><select name="type"><option value="income">Recette</option><option value="expense">Dépense</option></select></div>'+
    '<div class="field"><label>Libellé *</label><input name="description" required maxlength="180" placeholder="Ex. Vente boutique, achat fournisseur…"></div>'+
    '<div class="form-pair"><div class="field"><label>Montant (€) *</label><input name="amount" type="number" min="0.01" step="0.01" required placeholder="0,00"></div><div class="field"><label>Date *</label><input name="occurredAt" type="date" value="'+date+'" required></div></div>'+
    '<div class="field"><label>Secteur / domaine</label><input name="domain" placeholder="Ex. Papeterie, informatique…"></div>'+
    '<div class="field"><label>Catégorie</label><select name="category"><option>Ventes</option><option>Achats</option><option>Marketing</option><option>Loyer</option><option>Salaires</option><option>Frais</option><option>Autre</option></select></div>';
  openModal("Ajouter une opération","Chaque transaction alimente le suivi de trésorerie et l’analyse des secteurs.",body,async form=>{
    await saveTransaction(Object.fromEntries(form));
  });
}
function openModal(title,description,body,submit) {
  const box=document.querySelector("#modal");
  box.innerHTML='<h2>'+title+'</h2><p>'+description+'</p><form id="modalForm">'+body+'<div class="modal-actions"><button type="button" class="btn secondary" onclick="closeModal()">Annuler</button><button class="btn">Enregistrer</button></div></form>';
  document.querySelector("#modalBackdrop").classList.add("open");
  document.querySelector("#modalForm").onsubmit=async e=>{e.preventDefault();await submit(new FormData(e.target));};
}
function closeModal(){document.querySelector("#modalBackdrop").classList.remove("open");}
function copyWebhookUrl() { const base=location.protocol==="file:"?"http://localhost:3000":location.origin; return copyText(base+"/api/webhook/financial"); }
function copyWebhookExample() { const example={externalId:"commande-2026-001",type:"income",amount:129.9,description:"Commande #1001 payée",domain:"Accessoires",category:"Ventes web",occurredAt:new Date().toISOString(),source:"Mon site e-commerce"}; return copyText(JSON.stringify(example,null,2)); }
function exportCsv() {
  const rows=[["date","type","libelle","secteur","categorie","montant_eur","source"],...transactions.map(t=>[t.occurredAt,t.type,t.description,t.domain,t.category,t.amount,t.source])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="commerce-suivi-transactions.csv";a.click();
  URL.revokeObjectURL(url);
}
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); toast("Copié dans le presse-papiers."); }
  catch { toast("Copie impossible dans ce navigateur."); }
}
async function checkConnection() {
  const result=document.querySelector("#connectionTest");
  result.textContent="Vérification…";
  try {
    const response=await fetch("/api/health",{cache:"no-store"});
    const health=await response.json();
    apiConnected=Boolean(health.ok);
    webhookConfigured=Boolean(health.webhookConfigured);
    result.textContent=health.ok?"Serveur accessible · "+health.transactions+" transaction(s) · webhook "+(health.webhookConfigured?"configuré":"non configuré"):"Serveur indisponible.";
    setConnection();
  } catch {
    result.textContent="Serveur non détecté. Lancez « npm start » dans le dossier du projet.";
  }
}
function go(page) {
  const allowed = ["dashboard","transactions","opportunities","connectors","notes","assistant"];
  if (!allowed.includes(page)) return;
  currentPage = page;
  render();
}
function render() {
  const pages={dashboard:dashboardPage,transactions:transactionsPage,opportunities:opportunitiesPage,connectors:connectorsPage,notes:notesPage,assistant:assistantPage};
  const names={dashboard:"Vue financière",transactions:"Transactions",opportunities:"Rentabilité des secteurs",connectors:"Connexion en direct",notes:"Notes",assistant:"Agent financier"};
  document.querySelector("#crumb").textContent=names[currentPage];
  document.querySelector("#pageContent").innerHTML=pages[currentPage]();
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page===currentPage));
  document.querySelector("#sidebar").classList.remove("open");
  if(currentPage==="assistant") bindAssistant();
}
document.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",()=>{currentPage=button.dataset.page;render();}));
document.querySelector("#menuToggle").addEventListener("click",()=>document.querySelector("#sidebar").classList.toggle("open"));
document.querySelector("#modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
document.querySelector("#today").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
loadFromServer();
