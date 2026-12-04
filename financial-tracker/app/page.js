"use client";

import { useEffect, useRef, useState } from "react";
import Chart from "chart.js/auto";

const NAV = [
  ["Dashboard", "grid"], ["Transactions", "swap"], ["Income", "arrow-up"],
  ["Expenses", "arrow-down"], ["Budgets", "pie"], ["Savings Goals", "target"],
  ["Reports & Analytics", "chart"], ["Categories", "tag"], ["Settings", "gear"],
];

const formatMoney = (value, currency = "BDT") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value || 0));

async function api(path, options) {
  const response = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function Home() {
  const [active, setActive] = useState("Dashboard");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [theme, setTheme] = useState("light");
  const [dashboard, setDashboard] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const expenseChart = useRef(null);
  const trendChart = useRef(null);

  useEffect(() => {
    api("/api/auth/me")
      .then(({ user: current }) => {
        setUser(current);
        if (current) loadData(current);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!dashboard) return;
    if (expenseChart.current) expenseChart.current.destroy();
    if (trendChart.current) trendChart.current.destroy();
    const expenseCanvas = document.getElementById("expenseChart");
    const trendCanvas = document.getElementById("trendChart");
    if (expenseCanvas) {
      const entries = Object.entries(dashboard.expenseByCategory);
      expenseChart.current = new Chart(expenseCanvas, {
        type: "doughnut",
        data: { labels: entries.map(([name]) => name), datasets: [{ data: entries.map(([, value]) => value), backgroundColor: ["#155eef","#ffb020","#34c759","#ff4d4f","#9b51e0","#50b7f5"], borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: "70%", plugins: { legend: { position: "bottom", labels: { boxWidth: 10, usePointStyle: true, padding: 14 } } } },
      });
    }
    if (trendCanvas) {
      trendChart.current = new Chart(trendCanvas, {
        type: "line",
        data: { labels: ["Week 1","Week 2","Week 3","Week 4"], datasets: [
          { label: "Income", data: [dashboard.summary.income * .2, dashboard.summary.income * .25, dashboard.summary.income * .25, dashboard.summary.income * .3], borderColor: "#34c759", backgroundColor: "rgba(52,199,89,.08)", fill: true, tension: .35 },
          { label: "Expenses", data: [dashboard.summary.expenses * .18, dashboard.summary.expenses * .22, dashboard.summary.expenses * .28, dashboard.summary.expenses * .32], borderColor: "#ff4d4f", backgroundColor: "rgba(255,77,79,.08)", fill: true, tension: .35 },
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "top", align: "end" } }, scales: { y: { beginAtZero: true, grid: { color: "rgba(148,163,184,.12)" } }, x: { grid: { display: false } } } },
      });
    }
  }, [dashboard, active]);

  async function loadData(current) {
    setTheme(current?.theme || "light");
    const [dash, tx, cat, budget, saving] = await Promise.all([
      api("/api/dashboard"),
      api("/api/transactions?pageSize=20"),
      api("/api/categories"),
      api(`/api/budgets?month=${new Date().toISOString().slice(0, 7)}`),
      api("/api/savings"),
    ]);
    setDashboard(dash); setTransactions(tx.items); setCategories(cat.items); setBudgets(budget.items); setGoals(saving.items);
  }

  async function authSubmit(event) {
    event.preventDefault();
    setAuthError("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const data = await api(`/api/auth/${authMode}`, { method: "POST", body: JSON.stringify(payload) });
      setUser(data.user);
      await loadData(data.user);
    } catch (error) {
      setAuthError(error.message);
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null); setDashboard(null);
  }

  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(""), 2600);
  }

  async function saveTransaction(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.amount = Number(payload.amount);
    payload.recurring = form.has("recurring");
    try {
      await api("/api/transactions", { method: "POST", body: JSON.stringify(payload) });
      setModal(null); notify("Transaction added successfully");
      await loadData(user);
    } catch (error) {
      notify(error.message);
    }
  }

  async function deleteTransaction(id) {
    if (!window.confirm("Delete this transaction?")) return;
    await api(`/api/transactions/${id}`, { method: "DELETE" });
    notify("Transaction deleted");
    await loadData(user);
  }

  async function saveBudget(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.amount = Number(payload.amount);
    try {
      await api("/api/budgets", { method: "POST", body: JSON.stringify(payload) });
      setModal(null); notify("Budget saved");
      await loadData(user);
    } catch (error) {
      notify(error.message);
    }
  }

  async function saveGoal(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.targetAmount = Number(payload.targetAmount);
    if (payload.contribution) payload.contribution = Number(payload.contribution);
    try {
      await api("/api/savings", { method: "POST", body: JSON.stringify(payload) });
      setModal(null); notify("Savings goal created");
      await loadData(user);
    } catch (error) {
      notify(error.message);
    }
  }

  async function exportCSV() {
    const rows = [["Date","Type","Category","Description","Payment Method","Amount"], ...transactions.map((item) => [
      item.date?.slice(0,10), item.type, item.category?.name || "", item.description, item.paymentMethod, item.amount,
    ])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"','""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a"); link.href = url; link.download = "transactions.csv"; link.click(); URL.revokeObjectURL(url);
  }

  if (loading) return <div className="loader">Loading Financial Tracker...</div>;

  if (!user) {
    return (
      <main className="auth-shell">
        <section className="auth-brand">
          <div className="brand-mark">F</div>
          <h1>Finova</h1>
          <p>Take control of your money.</p>
        </section>
        <section className="auth-card">
          <div className="auth-tabs">
            <button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>Sign in</button>
            <button className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>Create account</button>
          </div>
          <h2>{authMode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p className="muted">{authMode === "login" ? "Sign in to manage your finances." : "Start tracking your financial journey."}</p>
          {authError && <div className="alert-error">{authError}</div>}
          <form onSubmit={authSubmit} className="auth-form">
            {authMode === "register" && <label>Full name<input name="name" placeholder="Alex Morgan" required /></label>}
            <label>Email address<input name="email" type="email" placeholder="you@example.com" required /></label>
            <label>Password<input name="password" type="password" placeholder="Minimum 8 characters" required /></label>
            <button className="primary-button" type="submit">{authMode === "login" ? "Sign in" : "Create account"}</button>
          </form>
        </section>
      </main>
    );
  }

  const summary = dashboard?.summary || { balance: 0, income: 0, expenses: 0, savings: 0 };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">F</div><span>Finova</span></div>
        <nav>
          {NAV.map(([label, icon]) => (
            <button key={label} className={active === label ? "active" : ""} onClick={() => setActive(label)}>
              <span className={`nav-icon icon-${icon}`} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="logout" onClick={logout}><span className="nav-icon icon-power" />Logout</button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><p className="eyebrow">Personal finance</p><h1>{active}</h1></div>
          <div className="top-actions">
            <button className="icon-button" title="Toggle theme" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>◐</button>
            <div className="avatar">{user.name?.[0]?.toUpperCase() || "U"}</div>
          </div>
        </header>

        {active === "Dashboard" && (
          <div className="page-stack">
            <section className="summary-grid">
              {[
                ["Total Balance", summary.balance, "balance"],
                ["Total Income", summary.income, "income"],
                ["Total Expenses", summary.expenses, "expense"],
                ["Net Savings", summary.savings, "savings"],
              ].map(([label, value, kind]) => (
                <article className="summary-card" key={label}>
                  <div className={`summary-icon ${kind}`}>{kind === "balance" ? "৳" : kind === "income" ? "↗" : kind === "expense" ? "↘" : "◎"}</div>
                  <div><p>{label}</p><h2>{formatMoney(value)}</h2></div>
                </article>
              ))}
            </section>
            <section className="chart-grid">
              <article className="panel trend-panel"><div className="panel-heading"><div><p>Cash flow</p><h3>Monthly overview</h3></div><select><option>This month</option></select></div><div className="chart"><canvas id="trendChart" /></div></article>
              <article className="panel expense-panel"><div className="panel-heading"><div><p>Distribution</p><h3>Expense breakdown</h3></div></div><div className="chart"><canvas id="expenseChart" /></div></article>
            </section>
            <section className="bottom-grid">
              <article className="panel"><div className="panel-heading"><div><p>Latest activity</p><h3>Recent transactions</h3></div><button className="text-button" onClick={() => setActive("Transactions")}>View all</button></div><TransactionTable items={(dashboard?.recentTransactions || []).slice(0, 5)} currency="BDT" compact /></article>
              <article className="panel"><div className="panel-heading"><div><p>Limits</p><h3>Budget progress</h3></div></div><BudgetList budgets={dashboard?.budgets || []} /></article>
            </section>
          </div>
        )}

        {(active === "Transactions" || active === "Income" || active === "Expenses") && (
          <section className="panel full-panel">
            <div className="toolbar">
              <div><h3>{active}</h3><p className="muted">{transactions.length} records</p></div>
              <div className="toolbar-actions"><button className="secondary-button" onClick={exportCSV}>Export CSV</button><button className="primary-button small" onClick={() => setModal({ type: "transaction", transactionType: active === "Income" ? "INCOME" : active === "Expenses" ? "EXPENSE" : "EXPENSE" })}>+ Add {active === "Transactions" ? "Transaction" : active.slice(0, -1)}</button></div>
            </div>
            <TransactionTable items={active === "Income" ? transactions.filter((item) => item.type === "INCOME") : active === "Expenses" ? transactions.filter((item) => item.type === "EXPENSE") : transactions} currency="BDT" onDelete={deleteTransaction} />
          </section>
        )}

        {active === "Budgets" && (
          <section className="module-grid">
            <div className="toolbar panel full-span"><div><h3>Monthly budgets</h3><p className="muted">Plan spending by category</p></div><button className="primary-button small" onClick={() => setModal({ type: "budget" })}>+ Create budget</button></div>
            {dashboard?.budgets?.length ? dashboard.budgets.map((budget) => (
              <article className="goal-card" key={budget.id}><div className="goal-top"><div className="goal-icon blue">▰</div><button className="more">•••</button></div><h3>{budget.name}</h3><p className="muted">{formatMoney(budget.spent)} of {formatMoney(budget.limit)}</p><div className="progress"><span style={{ width: `${Math.min(100, budget.percent)}%` }} /></div><div className="goal-foot"><strong>{budget.percent}% used</strong><span>{formatMoney(Math.max(0, budget.limit - budget.spent))} left</span></div></article>
            )) : <div className="empty panel full-span"><div className="empty-icon">▰</div><h3>No budgets yet</h3><p>Create your first category budget for this month.</p><button className="primary-button small" onClick={() => setModal({ type: "budget" })}>Create budget</button></div>}
          </section>
        )}

        {active === "Savings Goals" && (
          <section className="module-grid">
            <div className="toolbar panel full-span"><div><h3>Savings goals</h3><p className="muted">Track your progress toward financial targets</p></div><button className="primary-button small" onClick={() => setModal({ type: "goal" })}>+ New goal</button></div>
            {goals.length ? goals.map((goal) => {
              const current = goal.contributions.reduce((sum, item) => sum + Number(item.amount), 0);
              const target = Number(goal.targetAmount);
              const percent = target ? Math.min(100, Math.round(current / target * 100)) : 0;
              return <article className="goal-card" key={goal.id}><div className="goal-top"><div className="goal-icon green">◎</div><button className="more">•••</button></div><h3>{goal.name}</h3><p className="muted">{formatMoney(current)} of {formatMoney(target)}</p><div className="progress"><span style={{ width: `${percent}%` }} /></div><div className="goal-foot"><strong>{percent}% complete</strong><span>{goal.targetDate ? new Date(goal.targetDate).toLocaleDateString() : "No deadline"}</span></div></article>;
            }) : <div className="empty panel full-span"><div className="empty-icon">◎</div><h3>No savings goals</h3><p>Add a goal and start building your savings.</p><button className="primary-button small" onClick={() => setModal({ type: "goal" })}>Create goal</button></div>}
          </section>
        )}

        {(active === "Reports & Analytics" || active === "Categories" || active === "Settings") && (
          <section className="panel full-panel">
            {active === "Reports & Analytics" && <>
              <div className="toolbar"><div><h3>Financial reports</h3><p className="muted">Analyze income, expenses, and savings</p></div><button className="secondary-button" onClick={exportCSV}>Export CSV</button></div>
              <div className="report-grid"><article><p>Net cash flow</p><h2>{formatMoney(summary.savings)}</h2></article><article><p>Total income</p><h2>{formatMoney(summary.income)}</h2></article><article><p>Total expenses</p><h2>{formatMoney(summary.expenses)}</h2></article></div>
            </>}
            {active === "Categories" && <>
              <div className="toolbar"><div><h3>Categories</h3><p className="muted">Organize your transactions</p></div></div>
              <div className="category-grid">{categories.map((category) => <article key={category.id}><span className={`category-dot ${category.type.toLowerCase()}`} /> <strong>{category.name}</strong><small>{category.type}</small></article>)}</div>
            </>}
            {active === "Settings" && <SettingsPanel user={user} notify={notify} loadData={loadData} setTheme={setTheme} />}
          </section>
        )}
      </main>

      {modal && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="modal-heading"><h3>{modal.type === "transaction" ? "Add transaction" : modal.type === "budget" ? "Create budget" : "Create savings goal"}</h3><button onClick={() => setModal(null)}>×</button></div>
            {modal.type === "transaction" && (
              <form onSubmit={saveTransaction} className="form-grid">
                <label>Type<select name="type" defaultValue={modal.transactionType}><option value="INCOME">Income</option><option value="EXPENSE">Expense</option><option value="TRANSFER">Transfer</option></select></label>
                <label>Amount<input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required /></label>
                <label>Description<input name="description" placeholder="Transaction description" required /></label>
                <label>Category<select name="categoryId"><option value="">Uncategorized</option>{categories.filter((item) => item.type === "INCOME" ? modal.transactionType === "INCOME" : modal.transactionType !== "INCOME").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Payment method<select name="paymentMethod"><option>Cash</option><option>Bank Transfer</option><option>Debit Card</option><option>Credit Card</option><option>Mobile Banking</option><option>Other</option></select></label>
                <label>Date<input name="date" type="date" defaultValue={new Date().toISOString().slice(0,10)} required /></label>
                <label className="full">Notes<textarea name="notes" placeholder="Optional notes" /></label>
                <label className="check full"><input name="recurring" type="checkbox" /> Recurring transaction</label>
                <div className="modal-actions full"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-button small">Save transaction</button></div>
              </form>
            )}
            {modal.type === "budget" && (
              <form onSubmit={saveBudget} className="form-grid"><label>Month<input name="month" type="month" defaultValue={new Date().toISOString().slice(0,7)} required /></label><label>Category<select name="categoryId" required>{categories.filter((item) => item.type === "EXPENSE").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="full">Budget amount<input name="amount" type="number" min="1" step="0.01" required /></label><div className="modal-actions full"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-button small">Save budget</button></div></form>
            )}
            {modal.type === "goal" && (
              <form onSubmit={saveGoal} className="form-grid"><label className="full">Goal name<input name="name" placeholder="Emergency fund" required /></label><label>Target amount<input name="targetAmount" type="number" min="1" step="0.01" required /></label><label>Target date<input name="targetDate" type="date" /></label><label className="full">Initial contribution<input name="contribution" type="number" min="0.01" step="0.01" placeholder="Optional" /></label><div className="modal-actions full"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-button small">Create goal</button></div></form>
            )}
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function TransactionTable({ items, currency, compact = false, onDelete }) {
  if (!items.length) return <div className="empty-inline">No transactions found</div>;
  return <div className="table-wrap"><table><thead><tr><th>Transaction</th><th>Category</th><th>Date</th><th>Status</th><th className="right">Amount</th>{!compact && <th></th>}</tr></thead><tbody>{items.map((item) => (
    <tr key={item.id}>
      <td><div className="transaction-name"><div className={`transaction-icon ${item.type.toLowerCase()}`}>{item.type === "INCOME" ? "↗" : "↘"}</div><div><strong>{item.description}</strong><small>{item.paymentMethod}</small></div></div></td>
      <td><span className="category-pill">{item.category?.name || "Uncategorized"}</span></td><td>{new Date(item.date).toLocaleDateString()}</td><td><span className="status">Completed</span></td><td className={`right amount ${item.type.toLowerCase()}`}>{item.type === "EXPENSE" ? "-" : "+"}{formatMoney(item.amount, currency)}</td>{!compact && <td className="table-action"><button onClick={() => onDelete?.(item.id)} title="Delete">⋮</button></td>}
    </tr>
  ))}</tbody></table></div>;
}

function BudgetList({ budgets }) {
  if (!budgets.length) return <div className="empty-inline">No budgets for this month</div>;
  return <div className="budget-list">{budgets.map((budget) => <div className="budget-row" key={budget.id}><div className="budget-title"><strong>{budget.name}</strong><span>{budget.percent}%</span></div><div className="progress"><span style={{ width: `${Math.min(100, budget.percent)}%` }} /></div><small>{formatMoney(budget.spent)} of {formatMoney(budget.limit)}</small></div>)}</div>;
}

function SettingsPanel({ user, notify, loadData, setTheme }) {
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.emailNotifications = form.has("emailNotifications");
    payload.budgetAlerts = form.has("budgetAlerts");
    payload.lowBalanceAlerts = form.has("lowBalanceAlerts");
    if (!payload.password) delete payload.password;
    await api("/api/settings", { method: "PUT", body: JSON.stringify(payload) });
    setTheme(payload.theme); notify("Settings saved"); await loadData(user);
  }
  return <form onSubmit={submit} className="settings-form"><h3>Profile & preferences</h3><div className="form-grid"><label>Name<input name="name" defaultValue={user.name} /></label><label>Currency<select name="currency" defaultValue="BDT"><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option><option>INR</option></select></label><label>Date format<select name="dateFormat" defaultValue="DD/MM/YYYY"><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></label><label>Theme<select name="theme" defaultValue="light"><option value="light">Light</option><option value="dark">Dark</option></select></label><label className="full">New password<input name="password" type="password" placeholder="Leave blank to keep current password" /></label><label className="check"><input name="emailNotifications" type="checkbox" defaultChecked /> Email notifications</label><label className="check"><input name="budgetAlerts" type="checkbox" defaultChecked /> Budget alerts</label><label className="check"><input name="lowBalanceAlerts" type="checkbox" defaultChecked /> Low balance alerts</label></div><div className="modal-actions"><button type="submit" className="primary-button small">Save settings</button></div></form>;
}
