
import { useEffect, useMemo, useState } from "react";
import {
  Bot, Sparkles, Send, Search, Bell, ChevronDown,
  CalendarDays, Target, ShieldCheck, SlidersHorizontal
} from "lucide-react";

import {
  collection,
  onSnapshot
} from "firebase/firestore";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import "../styles/AIAdvisor.css";

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

function getDateValue(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function AIAdvisor() {
  const { user } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState("");

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hey! I'm your SpendWise financial assistant. Your financial records will help us understand your spending and savings."
    }
  ]);

  // STEP 1: Listen to Firebase transactions and savings goals
  useEffect(() => {
    if (!user?.uid) {
      setTransactions([]);
      setGoals([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError("");

    const transactionsRef = collection(
      db, "users", user.uid, "transactions"
    );

    const goalsRef = collection(
      db, "users", user.uid, "savingsGoals"
    );

    let transactionsLoaded = false;
    let goalsLoaded = false;

    const finishLoading = () => {
      if (transactionsLoaded && goalsLoaded) {
        setLoading(false);
      }
    };

    const unsubscribeTransactions = onSnapshot(
      transactionsRef,
      (snapshot) => {
        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        setTransactions(data);
        transactionsLoaded = true;
        finishLoading();
      },
      (error) => {
        console.error("Transaction loading error:", error);
        setDataError("Unable to load transactions. Check Firebase permissions.");
        transactionsLoaded = true;
        finishLoading();
      }
    );

    const unsubscribeGoals = onSnapshot(
      goalsRef,
      (snapshot) => {
        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        setGoals(data);
        goalsLoaded = true;
        finishLoading();
      },
      (error) => {
        console.error("Savings goals loading error:", error);
        setDataError("Unable to load savings goals. Check Firebase permissions.");
        goalsLoaded = true;
        finishLoading();
      }
    );

    return () => {
      unsubscribeTransactions();
      unsubscribeGoals();
    };
  }, [user?.uid]);

  // STEP 2: Calculate income, expenses and balance
  const summary = useMemo(() => {
    const income = transactions
      .filter((item) => String(item.type).toLowerCase() === "income")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    const expenses = transactions
      .filter((item) => String(item.type).toLowerCase() === "expense")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    return {
      income,
      expenses,
      balance: income - expenses
    };
  }, [transactions]);

  // STEP 3: Calculate savings goal progress
  const goalSummary = useMemo(() => {
    const saved = goals.reduce(
      (sum, goal) => sum + (Number(goal.currentAmount) || 0),
      0
    );

    const target = goals.reduce(
      (sum, goal) => sum + (Number(goal.targetAmount) || 0),
      0
    );

    return {
      saved,
      target,
      percentage: target > 0
        ? Math.min(100, Math.round((saved / target) * 100))
        : 0
    };
  }, [goals]);

  // STEP 4: Calculate an indicative savings-rate score
  const healthScore = summary.income > 0
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((summary.income - summary.expenses) / summary.income) * 100
          )
        )
      )
    : null;

  // STEP 5: Prepare recent transactions
  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => {
        const dateA = getDateValue(a.date)?.getTime() || 0;
        const dateB = getDateValue(b.date)?.getTime() || 0;
        return dateB - dateA;
      })
      .slice(0, 5);
  }, [transactions]);

const overview = useMemo(() => {
  const total =
    summary.income +
    summary.expenses +
    Math.max(0, summary.balance);

  if (total <= 0) {
    return { income: 0, expenses: 0, balance: 0 };
  }

  return {
    income: (summary.income / total) * 100,
    expenses: (summary.expenses / total) * 100,
    balance: (Math.max(0, summary.balance) / total) * 100
  };
}, [summary]);

  // STEP 7: Chat interface (AI integration comes in the next phase)
  function handleSend(event) {
    event.preventDefault();

    const question = message.trim();
    if (!question) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", text: question },
      {
        role: "assistant",
        text: "Your financial data is now connected. The actual AI-powered analysis and personalized recommendations will be enabled in our next integration step."
      }
    ]);

    setMessage("");
  }

  const prompts = [
    "Analyze my spending",
    "Suggest a budget",
    "How can I save money?",
    "Explain FD and RD"
  ];

  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "User";

  return (
    <div className="ai-advisor-page">

      {/* HEADER */}
      <header className="ai-topbar">
        <div>
          <span className="ai-top-label">PERSONAL FINANCE</span>
          <h1>AI Financial Advisor</h1>
          <p>Your intelligent partner for smarter financial decisions.</p>
        </div>

        <div className="ai-header-actions">
          <button className="ai-icon-btn" aria-label="Search">
            <Search size={19} />
          </button>

          <button className="ai-icon-btn" aria-label="Notifications">
            <Bell size={19} />
          </button>

          <div className="ai-profile">
            <div className="ai-profile-avatar">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{displayName}</strong>
              <span>Personal Account</span>
            </div>

            <ChevronDown size={16} />
          </div>
        </div>
      </header>

      {dataError && (
        <div className="ai-data-error">
          {dataError}
        </div>
      )}

      {/* MAIN GRID */}
      <div className="ai-dashboard-grid">

        {/* CHAT PANEL */}
        <section className="ai-chat-panel">

          <div className="ai-chat-heading">
            <div className="ai-bot-icon">
              <Bot size={25} />
            </div>

            <div>
              <h2>SpendWise Assistant</h2>
              <span>
                <span className="ai-online-dot"></span>
                Financial assistant
              </span>
            </div>

            <span className="ai-powered-tag">
              <Sparkles size={13} /> AI
            </span>
          </div>

          <div className="ai-welcome-card">
            <div>
              <span className="ai-greeting">
                YOUR MONEY. YOUR FUTURE.
              </span>

              <h2>Hey {displayName}! 👋</h2>

              <p>
                Let's make your financial journey smarter.
                Ask me about your spending, savings and budgets.
              </p>
            </div>

            <div className="ai-robot">
              <div className="ai-robot-face">
                <span></span>
                <span></span>
              </div>

              <div className="ai-robot-body">
                <Sparkles size={22} />
              </div>

              <div className="ai-robot-light"></div>
            </div>
          </div>

          <div className="ai-prompts">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => setMessage(prompt)}
              >
                <Sparkles size={13} />
                {prompt}
              </button>
            ))}
          </div>

          <div className="ai-conversation">
            {messages.map((item, index) => (
              <div
                key={index}
                className={`ai-message ${item.role}`}
              >
                {item.role === "assistant" && (
                  <div className="ai-message-avatar">
                    <Bot size={16} />
                  </div>
                )}

                <p>{item.text}</p>
              </div>
            ))}
          </div>

          <form className="ai-chat-input" onSubmit={handleSend}>
            <input
              type="text"
              placeholder="Ask me anything about your finances..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />

            <button
              type="submit"
              aria-label="Send message"
              disabled={!message.trim()}
            >
              <Send size={19} />
            </button>
          </form>

          <p className="ai-disclaimer">
            <ShieldCheck size={13} />
            Financial information is for educational purposes.
          </p>
        </section>

        {/* RIGHT FINANCIAL CARDS */}
        <section className="ai-insights-column">

          {/* FINANCIAL HEALTH */}
          <div className="ai-card health-card">
            <div className="ai-card-heading">
              <div>
                <span className="ai-card-label">YOUR FINANCES</span>
                <h3>Financial Health</h3>
              </div>
              <ShieldCheck size={20} />
            </div>

            <div className="health-content">
              <div className="health-score">
                <div className="health-score-inner">
                  <strong>{loading ? "..." : healthScore ?? "--"}</strong>
                  <span>/100</span>
                </div>
              </div>

              <div className="health-description">
                <strong>
                  {loading
                    ? "Loading records..."
                    : healthScore === null
                      ? "Waiting for income"
                      : "Savings rate indicator"}
                </strong>

                <p>
                  {healthScore === null
                    ? "Add income transactions to calculate your savings rate."
                    : "Calculated from your recorded income and expenses."}
                </p>

                <span>Based on your available records</span>
              </div>
            </div>
          </div>

          {/* QUICK OVERVIEW */}
          <div className="ai-card overview-card">
            <div className="ai-card-heading">
              <div>
                <span className="ai-card-label">MONEY SNAPSHOT</span>
                <h3>Quick Overview</h3>
              </div>
              <CalendarDays size={19} />
            </div>

            <div className="overview-bars">
              <div
                className="overview-bar income-bar"
                style={{ width: `${overview.income}%` }}
              ></div>

              <div
                className="overview-bar expense-bar"
                style={{ width: `${overview.expenses}%` }}
              ></div>

              <div
                className="overview-bar saving-bar"
                style={{ width: `${overview.balance > 0 ? overview.balance : 0}%` }}
              ></div>
            </div>

            <div className="overview-legend">
              <div>
                <span className="legend-dot income-dot"></span>
                <small>Income</small>
                <strong>{loading ? "..." : formatMoney(summary.income)}</strong>
              </div>

              <div>
                <span className="legend-dot expense-dot"></span>
                <small>Expenses</small>
                <strong>{loading ? "..." : formatMoney(summary.expenses)}</strong>
              </div>

              <div>
                <span className="legend-dot saving-dot"></span>
                <small>Balance</small>
                <strong>{loading ? "..." : formatMoney(summary.balance)}</strong>
              </div>
            </div>

            <p className="ai-card-footnote">
              {transactions.length} recorded transactions
            </p>
          </div>

          {/* SAVINGS GOALS */}
          <div className="ai-card savings-card">
            <div className="ai-card-heading">
              <div>
                <span className="ai-card-label">FUTURE PLANNING</span>
                <h3>Savings Goals</h3>
              </div>
              <Target size={20} />
            </div>

            <div className="savings-preview">
              <div
                className="savings-donut"
                style={{
                  background: `conic-gradient(#f0449d 0deg ${goalSummary.percentage * 3.6}deg, #28344e ${goalSummary.percentage * 3.6}deg 360deg)`
                }}
              >
                <div>
                  <Target size={24} />
                  <strong>{goalSummary.percentage}%</strong>
                  <span>Completed</span>
                </div>
              </div>

              <div className="savings-goal-list">
                <div>
                  <span className="goal-pink"></span>
                  <div>
                    <strong>{goals.length} Active Goals</strong>
                    <small>{formatMoney(goalSummary.target)} target</small>
                  </div>
                </div>

                <div>
                  <span className="goal-blue"></span>
                  <div>
                    <strong>{formatMoney(goalSummary.saved)} Saved</strong>
                    <small>
                      {formatMoney(
                        Math.max(0, goalSummary.target - goalSummary.saved)
                      )} remaining
                    </small>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RECENT TRANSACTIONS */}
          <div className="ai-card recent-card">
            <div className="ai-card-heading">
              <div>
                <span className="ai-card-label">ACTIVITY</span>
                <h3>Recent Transactions</h3>
              </div>
              <SlidersHorizontal size={19} />
            </div>

            <div className="recent-table">
              <div className="recent-table-head">
                <span>Transaction</span>
                <span>Amount</span>
              </div>

              {loading ? (
                <p className="ai-empty-state">Loading transactions...</p>
              ) : recentTransactions.length === 0 ? (
                <p className="ai-empty-state">
                  No transactions found. Add your first transaction.
                </p>
              ) : (
                recentTransactions.map((item) => {
                  const isIncome =
                    String(item.type).toLowerCase() === "income";

                  const date = getDateValue(item.date);

                  return (
                    <div className="recent-row" key={item.id}>
                      <div>
                        <strong>{item.title || "Transaction"}</strong>
                        <small>
                          {item.category || "Other"}
                          {" · "}
                          {date
                            ? date.toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short"
                              })
                            : "Date unavailable"}
                        </small>
                      </div>

                      <strong className={
                        isIncome ? "recent-income" : "recent-expense"
                      }>
                        {isIncome ? "+" : "-"}
                        {formatMoney(item.amount)}
                      </strong>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </section>
      </div>

      <div className="ai-footer-note">
        <Sparkles size={14} />
        SpendWise AI · Smarter financial decisions start here.
      </div>

    </div>
  );
}

export default AIAdvisor;
