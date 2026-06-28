"use client";

import { useEffect, useMemo, useState } from "react";

type Toast = {
  type: "success" | "error" | "info" | string;
  title: string;
  message: string;
};

type ApiResponse<T = any> = {
  ok: boolean;
  data?: T;
  error?: string;
  toast?: Toast;
};

type Summary = {
  month: string;
  total_wallet_balance: number;
  budget_remaining: number;
  daily_remaining: number;
  flexible_remaining: number;
  flexible_target_remaining: number;
  active_receivable: number;
  spent_budget: number;
  spendable_budget: number;
  status?: {
    overall_status: string;
    overall_message: string;
    burn_status: string;
    burn_message: string;
  };
  month_progress?: {
    total_days: number;
    days_left: number;
    days_elapsed: number;
  };
  display?: Record<string, string>;
};

type Wallet = {
  wallet_id: string;
  wallet_name: string;
  type: string;
  current_balance: number;
  display_current_balance?: string;
};

type Budget = {
  month: string;
  category_id: string;
  category_name: string;
  group: string;
  budget: number;
  spent: number;
  remaining: number;
  affects_budget: boolean;
  display_budget?: string;
  display_spent?: string;
  display_remaining?: string;
};

type Transaction = {
  id: string;
  timestamp: string;
  date: string;
  type: string;
  amount: number;
  display_amount?: string;
  wallet_name: string;
  category_name: string;
  person?: string;
  note?: string;
  raw_input?: string;
};

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatRupiah(value: number | string | undefined | null) {
  const num = typeof value === "number" ? value : Number(String(value ?? "0").replace(/[^\d.-]/g, ""));
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

function parseAmountInput(input: string | null) {
  if (!input) return NaN;
  const raw = input.trim().toLowerCase().replace(/\s+/g, "");
  const match = raw.match(/^(\d+(?:[.,]\d+)?)(rb|ribu|k|jt|juta|m)?$/);
  if (!match) {
    return Number(raw.replace(/[^\d.-]/g, ""));
  }

  const number = Number(match[1].replace(",", "."));
  const suffix = match[2];

  if (!suffix) return Math.round(number);
  if (["rb", "ribu", "k"].includes(suffix)) return Math.round(number * 1000);
  if (["jt", "juta", "m"].includes(suffix)) return Math.round(number * 1000000);
  return Math.round(number);
}

function typeLabel(type: string) {
  const map: Record<string, string> = {
    expense: "Keluar",
    income: "Masuk",
    loan_out: "Piutang",
    loan_payment: "Bayar utang",
    transfer: "Transfer",
  };
  return map[type] || type;
}

export default function Home() {
  const [month, setMonth] = useState(getCurrentMonth());
  const [text, setText] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [loading, setLoading] = useState(false);
  const [examplesOpen, setExamplesOpen] = useState(false);

  const statusClass = useMemo(() => {
    const status = summary?.status?.overall_status;
    if (status === "rawan") return "status status-danger";
    if (status === "hati_hati") return "status status-warning";
    return "status status-safe";
  }, [summary]);

  async function callApi<T = any>(payload: Record<string, any>): Promise<ApiResponse<T>> {
    const response = await fetch("/api/money", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as ApiResponse<T>;

    if (data.toast) {
      setToast(data.toast);
      window.setTimeout(() => setToast(null), 3500);
    }

    if (!data.ok && !data.toast) {
      setToast({
        type: "error",
        title: "Gagal",
        message: data.error || "Ada error yang belum diketahui.",
      });
      window.setTimeout(() => setToast(null), 3500);
    }

    return data;
  }

  async function loadAll(activeMonth = month) {
    setLoading(true);
    try {
      const [summaryRes, walletsRes, budgetsRes, txRes] = await Promise.all([
        callApi<Summary>({ action: "getSummary", month: activeMonth }),
        callApi<Wallet[]>({ action: "getWallets" }),
        callApi<Budget[]>({ action: "getBudgets", month: activeMonth }),
        callApi<Transaction[]>({ action: "getTransactions", month: activeMonth, limit: 12 }),
      ]);

      if (summaryRes.ok && summaryRes.data) setSummary(summaryRes.data);
      if (walletsRes.ok && walletsRes.data) setWallets(walletsRes.data);
      if (budgetsRes.ok && budgetsRes.data) setBudgets(budgetsRes.data);
      if (txRes.ok && txRes.data) setTransactions(txRes.data);
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickAdd() {
    if (!text.trim()) {
      setToast({
        type: "error",
        title: "Input kosong",
        message: "Contoh: ayam geprek 25rb mandiri makan",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await callApi({ action: "quickAdd", text });
      if (res.ok) {
        setText("");
        await loadAll(month);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSetWallet(wallet: Wallet) {
    const input = window.prompt(
      `Saldo asli ${wallet.wallet_name} sekarang berapa?\\nContoh: 820000 atau 820rb`,
      String(wallet.current_balance ?? "")
    );

    if (input === null) return;

    const newBalance = parseAmountInput(input);
    if (!Number.isFinite(newBalance)) {
      setToast({
        type: "error",
        title: "Nominal tidak kebaca",
        message: "Coba tulis 820000 atau 820rb.",
      });
      return;
    }

    const note = window.prompt("Catatan koreksi saldo:", "koreksi saldo") || "koreksi saldo";

    setLoading(true);
    try {
      const res = await callApi({
        action: "setWalletBalance",
        wallet_id: wallet.wallet_id,
        new_balance: newBalance,
        note,
      });
      if (res.ok) await loadAll(month);
    } finally {
      setLoading(false);
    }
  }

  async function handleEditBudget(budget: Budget) {
    const input = window.prompt(
      `Budget ${budget.category_name} untuk ${month}:`,
      String(budget.budget ?? "")
    );

    if (input === null) return;

    const newBudget = parseAmountInput(input);
    if (!Number.isFinite(newBudget) || newBudget < 0) {
      setToast({
        type: "error",
        title: "Budget tidak kebaca",
        message: "Coba tulis 125000 atau 125rb.",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await callApi({
        action: "updateBudget",
        month,
        category_id: budget.category_id,
        budget: newBudget,
      });
      if (res.ok) await loadAll(month);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteTransaction(transaction: Transaction) {
    const ok = window.confirm(`Hapus transaksi "${transaction.note || transaction.category_name}"?`);
    if (!ok) return;

    setLoading(true);
    try {
      const res = await callApi({
        action: "deleteTransaction",
        id: transaction.id,
      });
      if (res.ok) await loadAll(month);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  return (
    <main className="page">
      {toast && (
        <div className={`toast toast-${toast.type === "error" ? "error" : "success"}`}>
          <strong>{toast.title}</strong>
          <span>{toast.message}</span>
        </div>
      )}

      <section className="hero">
        <div>
          <p className="eyebrow">Money Nest</p>
          <h1>Halo, Aura 🌷</h1>
          <p className="muted">Catat uang cepat, lihat status budget, dan jaga Dana Aman tetap hidup.</p>
        </div>

        <div className="hero-actions">
          <label>
            Bulan
            <input
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </label>
          <button className="secondary" onClick={() => loadAll(month)} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </section>

      <section className="quick-card">
        <div>
          <h2>Quick input</h2>
          <p className="muted">Tulis satu line aja. App yang nerjemahin.</p>
        </div>

        <div className="quick-input">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleQuickAdd();
            }}
            placeholder="ayam geprek 25rb mandiri makan"
          />
          <button onClick={handleQuickAdd} disabled={loading}>
            Simpan
          </button>
        </div>

        <button className="ghost" onClick={() => setExamplesOpen(!examplesOpen)}>
          {examplesOpen ? "Tutup contoh" : "Lihat contoh input"}
        </button>

        {examplesOpen && (
          <div className="examples">
            <code>kopi susu 18rb gopay kopi</code>
            <code>ngelesi 150rb mandiri</code>
            <code>rani pinjam 50rb mandiri</code>
            <code>rani bayar utang 50rb mandiri</code>
            <code>tf 50rb mandiri gopay</code>
          </div>
        )}
      </section>

      <section className="grid cards">
        <div className="card featured">
          <p className="label">Total uang</p>
          <h2>{formatRupiah(summary?.total_wallet_balance)}</h2>
          <p className="muted">Gabungan Mandiri, BSI, cash, dan e-wallet.</p>
        </div>

        <div className="card">
          <p className="label">Sisa budget</p>
          <h2>{formatRupiah(summary?.budget_remaining)}</h2>
          <p className="muted">
            Terpakai {formatRupiah(summary?.spent_budget)} dari {formatRupiah(summary?.spendable_budget)}
          </p>
        </div>

        <div className="card">
          <p className="label">Makan / minum / kopi</p>
          <h2>{formatRupiah(summary?.daily_remaining)}</h2>
          <p className="muted">Sisa khusus kategori harian.</p>
        </div>

        <div className="card">
          <p className="label">Status bulan ini</p>
          <div className={statusClass}>{summary?.status?.overall_message || "Memuat..."}</div>
          <p className="muted">
            Sisa {summary?.month_progress?.days_left ?? "-"} hari · target fleksibel {formatRupiah(summary?.flexible_target_remaining)}
          </p>
        </div>
      </section>

      <section className="two-col">
        <div className="panel">
          <div className="section-head">
            <div>
              <h2>Wallet</h2>
              <p className="muted">Saldo bisa diset manual kalau beda dari saldo asli.</p>
            </div>
          </div>

          <div className="wallet-list">
            {wallets.map((wallet) => (
              <div className="wallet" key={wallet.wallet_id}>
                <div>
                  <strong>{wallet.wallet_name}</strong>
                  <p className="muted">{wallet.type}</p>
                </div>
                <div className="right">
                  <strong>{formatRupiah(wallet.current_balance)}</strong>
                  <button className="small" onClick={() => handleSetWallet(wallet)}>
                    Set saldo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="section-head">
            <div>
              <h2>Info penting</h2>
              <p className="muted">Ringkasan tambahan buat ngecek kondisi uang.</p>
            </div>
          </div>

          <div className="mini-stats">
            <div>
              <span>Fleksibel tersisa</span>
              <strong>{formatRupiah(summary?.flexible_remaining)}</strong>
            </div>
            <div>
              <span>Target fleksibel sekarang</span>
              <strong>{formatRupiah(summary?.flexible_target_remaining)}</strong>
            </div>
            <div>
              <span>Piutang aktif</span>
              <strong>{formatRupiah(summary?.active_receivable)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Budget kantong</h2>
            <p className="muted">Klik edit untuk ubah jatah per kantong bulan ini.</p>
          </div>
        </div>

        <div className="budget-list">
          {budgets
            .filter((budget) => budget.budget > 0)
            .map((budget) => (
              <div className="budget-row" key={budget.category_id}>
                <div className="budget-main">
                  <strong>{budget.category_name}</strong>
                  <span>{budget.group}</span>
                  <div className="progress">
                    <div
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, budget.budget ? (budget.spent / budget.budget) * 100 : 0)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="budget-money">
                  <strong>{formatRupiah(budget.remaining)}</strong>
                  <span>
                    {formatRupiah(budget.spent)} / {formatRupiah(budget.budget)}
                  </span>
                </div>

                <button className="small" onClick={() => handleEditBudget(budget)}>
                  Edit
                </button>
              </div>
            ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Transaksi terbaru</h2>
            <p className="muted">Kalau typo, bisa hapus transaksi di sini.</p>
          </div>
        </div>

        <div className="tx-list">
          {transactions.length === 0 && <p className="muted">Belum ada transaksi bulan ini.</p>}

          {transactions.map((tx) => (
            <div className="tx" key={tx.id}>
              <div>
                <strong>{tx.note || tx.category_name}</strong>
                <p className="muted">
                  {typeLabel(tx.type)} · {tx.wallet_name} · {tx.category_name}
                  {tx.person ? ` · ${tx.person}` : ""}
                </p>
              </div>

              <div className="right">
                <strong className={tx.type === "income" || tx.type === "loan_payment" ? "positive" : "negative"}>
                  {tx.type === "income" || tx.type === "loan_payment" ? "+" : "-"}
                  {formatRupiah(tx.amount)}
                </strong>
                <button className="small danger" onClick={() => handleDeleteTransaction(tx)}>
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
