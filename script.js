// ===== helpers & storage =====
const $ = s => document.querySelector(s);
const fmt = n => (Number(n)||0).toLocaleString(undefined,{style:"currency",currency:"USD",maximumFractionDigits:0});

// Safe Year-Month helpers
function parseYM(ym){ const [y,m] = ym.split('-').map(Number); return {y,m}; }
function ymString(y,m){ return `${y}-${String(m).padStart(2,'0')}`; }
function incYM(ym){ let {y,m}=parseYM(ym); m+=1; if(m===13){m=1;y+=1;} return ymString(y,m); }
function decYM(ym){ let {y,m}=parseYM(ym); m-=1; if(m===0){m=12;y-=1;} return ymString(y,m); }

const monthStr = d => ymString(d.getFullYear(), d.getMonth()+1);
const keyFor = m => `bf-v3-${m}`; // storage key

let currentMonth = monthStr(new Date());

function defaultMonth() {
  return {
    // 1) Bank accounts: starting, deposits, withdrawals -> ending (auto)
    accounts: [
      { name: "Checking",       starting: 0, deposits: 0, withdrawals: 0 },
      { name: "Savings",        starting: 0, deposits: 0, withdrawals: 0 },
      { name: "Emergency Fund", starting: 0, deposits: 0, withdrawals: 0 }
    ],
    // 2) Debts: starting, payment -> ending (auto)
    debts: [
      { name: "Capital One", starting: 0, payment: 0 },
      { name: "Chase",       starting: 0, payment: 0 },
      { name: "Affirm #1",   starting: 0, payment: 0 },
      { name: "Affirm #2",   starting: 0, payment: 0 },
      { name: "Affirm #3",   starting: 0, payment: 0 },
      { name: "Klarna",      starting: 0, payment: 0 },
      { name: "Car Loan",    starting: 0, payment: 0 }
    ],
    // 3) Income rows
    income: [
      { name: "Paycheck 1", planned: 0, actual: 0, spouse: 0 },
      { name: "Paycheck 2", planned: 0, actual: 0, spouse: 0 },
      { name: "Refunds",    planned: 0, actual: 0, spouse: 0 },
      { name: "Transfers",  planned: 0, actual: 0, spouse: 0 }
    ],
    // 4) Expenses lists
    fixed: [],
    variable: [],
    savings: [] // optional, used when moving leftover to EF
  };
}
const read = m => JSON.parse(localStorage.getItem(keyFor(m)) || "null") || defaultMonth();
const write = (m, data) => localStorage.setItem(keyFor(m), JSON.stringify(data));

// ===== roll forward for new months =====
function acctEnding(a){ return (Number(a.starting)||0) + (Number(a.deposits)||0) - (Number(a.withdrawals)||0); }
function debtEnding(d){ return Math.max(0, (Number(d.starting)||0) - (Number(d.payment)||0)); }

function rollForward(prevM, newM) {
  const prev = read(prevM);
  const next = read(newM);

  // accounts: next.starting = prev.ending
  next.accounts = (prev.accounts && prev.accounts.length ? prev.accounts : next.accounts).map(a => ({
    name: a.name,
    starting: acctEnding(a),
    deposits: 0,
    withdrawals: 0
  }));

  // debts: next.starting = prev.ending
  next.debts = (prev.debts && prev.debts.length ? prev.debts : next.debts).map(d => ({
    name: d.name,
    starting: debtEnding(d),
    payment: 0
  }));

  // income: keep planned, reset actual/spouse
  next.income = (prev.income && prev.income.length ? prev.income : next.income).map(i => ({
    name: i.name, planned: i.planned, actual: 0, spouse: 0
  }));

  // fixed/variable: keep names + planned, reset actual
  next.fixed = (prev.fixed||[]).map(x => ({ name:x.name, planned:x.planned||0, actual:0 }));
  next.variable = (prev.variable||[]).map(x => ({ name:x.name, planned:x.planned||0, actual:0 }));
  next.savings = (prev.savings||[]).map(x => ({ name:x.name, planned:x.planned||0, actual:0 }));

  write(newM, next);
}

// ===== totals =====
const sum = (arr, key) => arr.reduce((t,x)=>t+(Number(x[key])||0),0);
function computeAll(data){
  const totalIncome = data.income.reduce((t,x)=>t + ((Number(x.actual)||0) - (Number(x.spouse)||0)), 0);
  const totalFixed = sum(data.fixed,'actual');
  const totalVariable = sum(data.variable,'actual');
  const totalDebt = sum(data.debts,'payment');
  const totalSavings = sum(data.savings,'actual');
  const totalExpenses = totalFixed + totalVariable + totalDebt + totalSavings;
  const leftover = totalIncome - totalExpenses;
  return { totalIncome, totalFixed, totalVariable, totalDebt, totalSavings, totalExpenses, leftover };
}

// ===== render =====
function render(){
  const { y, m } = parseYM(currentMonth);
  const dateForLabel = new Date(y, m-1, 1);
  $('#monthLabel').textContent = dateForLabel.toLocaleDateString(undefined,{month:'long',year:'numeric'});

  const data = read(currentMonth);

  // Accounts
  const acctBody = $('#acctBody'); acctBody.innerHTML = '';
  data.accounts.forEach((a,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-t="acct" data-f="name" data-i="${i}" value="${a.name}"></td>
      <td><input type="number" step="0.01" data-t="acct" data-f="starting" data-i="${i}" value="${a.starting}"></td>
      <td><input type="number" step="0.01" data-t="acct" data-f="deposits" data-i="${i}" value="${a.deposits}"></td>
      <td><input type="number" step="0.01" data-t="acct" data-f="withdrawals" data-i="${i}" value="${a.withdrawals}"></td>
      <td class="right">${fmt(acctEnding(a))}</td>
      <td><button class="del" data-del="acct" data-i="${i}">Delete</button></td>`;
    acctBody.appendChild(tr);
  });

  // Debts
  const debtBody = $('#debtBody'); debtBody.innerHTML = '';
  data.debts.forEach((d,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-t="debt" data-f="name" data-i="${i}" value="${d.name}"></td>
      <td><input type="number" step="0.01" data-t="debt" data-f="starting" data-i="${i}" value="${d.starting}"></td>
      <td><input type="number" step="0.01" data-t="debt" data-f="payment" data-i="${i}" value="${d.payment}"></td>
      <td class="right">${fmt(debtEnding(d))}</td>
      <td><button class="del" data-del="debt" data-i="${i}">Delete</button></td>`;
    debtBody.appendChild(tr);
  });

  // Income
  const incBody = $('#incBody'); incBody.innerHTML = '';
  let incTotal = 0;
  data.income.forEach((r,i)=>{
    const yourNet = (Number(r.actual)||0) - (Number(r.spouse)||0);
    incTotal += yourNet;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-t="inc" data-f="name" data-i="${i}" value="${r.name}"></td>
      <td><input type="number" step="0.01" data-t="inc" data-f="planned" data-i="${i}" value="${r.planned}"></td>
      <td><input type="number" step="0.01" data-t="inc" data-f="actual" data-i="${i}" value="${r.actual}"></td>
      <td><input type="number" step="0.01" data-t="inc" data-f="spouse" data-i="${i}" value="${r.spouse}"></td>
      <td class="right">${fmt(yourNet)}</td>
      <td><button class="del" data-del="inc" data-i="${i}">Delete</button></td>`;
    incBody.appendChild(tr);
  });
  $('#incTotal').textContent = fmt(incTotal);

  // Fixed
  const fixBody = $('#fixBody'); fixBody.innerHTML = '';
  data.fixed.forEach((r,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-t="fix" data-f="name" data-i="${i}" value="${r.name}"></td>
      <td><input type="number" step="0.01" data-t="fix" data-f="planned" data-i="${i}" value="${r.planned}"></td>
      <td><input type="number" step="0.01" data-t="fix" data-f="actual" data-i="${i}" value="${r.actual}"></td>
      <td><button class="del" data-del="fix" data-i="${i}">Delete</button></td>`;
    fixBody.appendChild(tr);
  });

  // Variable
  const varBody = $('#varBody'); varBody.innerHTML = '';
  data.variable.forEach((r,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input data-t="var" data-f="name" data-i="${i}" value="${r.name}"></td>
      <td><input type="number" step="0.01" data-t="var" data-f="planned" data-i="${i}" value="${r.planned}"></td>
      <td><input type="number" step="0.01" data-t="var" data-f="actual" data-i="${i}" value="${r.actual}"></td>
      <td><button class="del" data-del="var" data-i="${i}">Delete</button></td>`;
    varBody.appendChild(tr);
  });

  // Totals row calculations
  const fixPlan = sum(data.fixed,'planned');  const fixAct = sum(data.fixed,'actual');
  const varPlan = sum(data.variable,'planned'); const varAct = sum(data.variable,'actual');
  $('#fixPlanTotal').textContent = fmt(fixPlan);
  $('#fixActTotal').textContent = fmt(fixAct);
  $('#varPlanTotal').textContent = fmt(varPlan);
  $('#varActTotal').textContent = fmt(varAct);

  // Summary block
  const { totalIncome, totalFixed, totalVariable, totalDebt, totalSavings, totalExpenses, leftover } = computeAll(data);
  $('#totalIncome').textContent = fmt(totalIncome);
  $('#totalExpenses').textContent = fmt(totalExpenses);
  $('#leftover').textContent = fmt(leftover);

  $('#sumIncome').textContent = fmt(totalIncome);
  $('#sumFixed').textContent = fmt(totalFixed);
  $('#sumVariable').textContent = fmt(totalVariable);
  $('#sumDebt').textContent = fmt(totalDebt);
  $('#sumSavings').textContent = fmt(totalSavings);
  $('#sumExpenses').textContent = fmt(totalExpenses);
  $('#sumLeftover').textContent = fmt(leftover);
}

// ===== input + delete handlers =====
document.body.addEventListener('input', (e)=>{
  const el = e.target;
  const t = el.dataset.t, f = el.dataset.f;
  if(!t || !f) return;
  const i = Number(el.dataset.i);
  const data = read(currentMonth);

  const groups = { acct:"accounts", debt:"debts", inc:"income", fix:"fixed", var:"variable" };
  const g = groups[t]; if(!g) return;
  const row = data[g][i];
  row[f] = (el.type === "number") ? Number(el.value || 0) : el.value;

  write(currentMonth, data);
  render();
});

document.body.addEventListener('click', (e)=>{
  if(!e.target.dataset.del) return;
  const t = e.target.dataset.del;
  const i = Number(e.target.dataset.i);
  const data = read(currentMonth);
  const groups = { acct:"accounts", debt:"debts", inc:"income", fix:"fixed", var:"variable" };
  data[groups[t]].splice(i,1);
  write(currentMonth, data);
  render();
});

// ===== add row forms =====
$('#acctForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  const data = read(currentMonth);
  data.accounts.push({ name: $('#acctName').value.trim(), starting: Number($('#acctStart').value||0), deposits:0, withdrawals:0 });
  write(currentMonth, data); e.target.reset(); render();
});
$('#debtForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  const data = read(currentMonth);
  data.debts.push({ name: $('#debtName').value.trim(), starting: Number($('#debtStart').value||0), payment:0 });
  write(currentMonth, data); e.target.reset(); render();
});
$('#incForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  const data = read(currentMonth);
  data.income.push({
    name: $('#incName').value.trim(),
    planned: Number($('#incPlanned').value||0),
    actual: Number($('#incActual').value||0),
    spouse: Number($('#incSpouse').value||0)
  });
  write(currentMonth, data); e.target.reset(); render();
});
$('#fixForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  const data = read(currentMonth);
  data.fixed.push({ name: $('#fixName').value.trim(), planned: Number($('#fixPlanned').value||0), actual: Number($('#fixActual').value||0) });
  write(currentMonth, data); e.target.reset(); render();
});
$('#varForm').addEventListener('submit',(e)=>{
  e.preventDefault();
  const data = read(currentMonth);
  data.variable.push({ name: $('#varName').value.trim(), planned: Number($('#varPlanned').value||0), actual: Number($('#varActual').value||0) });
  write(currentMonth, data); e.target.reset(); render();
});

// move leftover -> Emergency Fund
$('#leftoverToEF').addEventListener('click', ()=>{
  const data = read(currentMonth);
  const { totalIncome, totalFixed, totalVariable, totalDebt, totalSavings } = computeAll(data);
  const leftover = totalIncome - (totalFixed + totalVariable + totalDebt + totalSavings);
  if (leftover <= 0) { alert("No leftover to move."); return; }
  const ef = data.accounts.find(a => a.name.toLowerCase().includes('emergency'));
  if (!ef) { alert("Add an account named 'Emergency Fund' first."); return; }
  ef.deposits += leftover; // deposit into EF
  data.savings.push({name:"Transfer to Emergency Fund", planned:0, actual:leftover}); // expense so leftover becomes 0
  write(currentMonth, data);
  render();
});

// month nav
$('#prevMonth').addEventListener('click', ()=>{
  const prev = decYM(currentMonth);
  if (!localStorage.getItem(keyFor(prev))) write(prev, defaultMonth());
  currentMonth = prev; render();
});
$('#nextMonth').addEventListener('click', ()=>{
  const prev = currentMonth;
  const next = incYM(currentMonth);
  if (!localStorage.getItem(keyFor(prev))) write(prev, defaultMonth());
  if (!localStorage.getItem(keyFor(next))) { write(next, defaultMonth()); rollForward(prev, next); }
  currentMonth = next; render();
});
$('#copyStructure').addEventListener('click', ()=>{
  const prev = decYM(currentMonth);
  if (!localStorage.getItem(keyFor(prev))) write(prev, defaultMonth());
  if (!localStorage.getItem(keyFor(currentMonth))) write(currentMonth, defaultMonth());
  rollForward(prev, currentMonth); render();
});

// initial
if(!localStorage.getItem(keyFor(currentMonth))) write(currentMonth, defaultMonth());
render();