
import { useEffect, useMemo, useState } from "react";
import {
  Bot, Sparkles, Send, Search, Bell, ChevronDown,
  CalendarDays, Target, ShieldCheck, SlidersHorizontal
} from "lucide-react";

import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../services/firebase";
import { model } from "../services/ai";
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
  const [isSending, setIsSending] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hey! I'm your SpendWise financial assistant. Ask me about your spending, savings, budgets and financial goals."
    }
  ]);

  // STEP 1: Listen to Firestore transactions and savings goals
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

  // STEP 4: Calculate financial health indicator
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

  // STEP 6: Prepare financial overview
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

  // STEP 7: REAL GEMINI AI CHAT
  async function handleSend(event) {
    event.preventDefault();

    const question = message.trim();

    if (!question || isSending) return;

    if (loading) {
      setMessages((previous) => [
        ...previous,
        { role: "user", text: question },
        {
          role: "assistant",
          text: "Please wait while I load your financial records."
        }
      ]);
      setMessage("");
      return;
    }

    const userMessage = { role: "user", text: question };

    setMessages((previous) => [...previous, userMessage]);
    setMessage("");
    setIsSending(true);

    try {
      // Prepare transaction information for Gemini
      const transactionDetails = transactions
        .slice(-50)
        .map((item) => ({
          title: item.title || "Transaction",
          category: item.category || "Other",
          type: item.type || "Unknown",
          amount: Number(item.amount) || 0,
          date: getDateValue(item.date)?.toLocaleDateString("en-IN") || "Unknown"
        }));

      // Prepare savings goals for Gemini
      const savingsDetails = goals.map((goal) => ({
        name: goal.title || goal.name || "Savings goal",
        targetAmount: Number(goal.targetAmount) || 0,
        currentAmount: Number(goal.currentAmount) || 0
      }));

      // Give Gemini the user's financial context
      const prompt = `
You are SpendWise AI, an intelligent personal finance assistant
inside an Indian personal finance management application.

Your job is to help users understand their money, spending,
budgeting, saving and financial goals.

IMPORTANT RULES:
1. Give clear, friendly and practical answers.
2. Use Indian Rupees (₹) for all financial amounts.
3. Use the financial information supplied below.
4. Never invent transactions or financial records.
5. If there are no records, clearly explain that.
6. Give suggestions based on the user's actual financial data.
7. Explain financial concepts in beginner-friendly language.
8. Do not guarantee investment returns or profits.
9. Explain risks when discussing investment options.
10. Distinguish educational information from professional financial advice.
11. Do not claim that you can directly access bank or UPI accounts.
12. Do not recommend investing money needed for immediate expenses.

USER FINANCIAL SUMMARY:

Total Income: ${formatMoney(summary.income)}
Total Expenses: ${formatMoney(summary.expenses)}
Current Calculated Balance: ${formatMoney(summary.balance)}

Savings Goals:
${JSON.stringify(savingsDetails, null, 2)}

Recent Financial Transactions:
${JSON.stringify(transactionDetails, null, 2)}

User's Question:
${question}

Provide a personalized answer using the information above.
Use short paragraphs and numbered steps when helpful.
If the user asks about saving or budgeting, include practical
suggestions with realistic amounts where the available data supports them.
`;

      // Send prompt to the actual Gemini model
      const result = await model.generateContent(prompt);

      const aiResponse = result.response.text();

      if (!aiResponse || !aiResponse.trim()) {
        throw new Error("Gemini returned an empty response.");
      }

      // Display Gemini's real response
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: aiResponse.trim()
        }
      ]);

    } catch (error) {
      console.error("Gemini AI error:", error);

      let errorMessage =
        "Sorry, I couldn't generate a response right now. Please try again.";

      if (
        error.message?.includes("API key") ||
        error.message?.includes("403")
      ) {
        errorMessage =
          "AI access was denied. Please check your Firebase AI Logic configuration and API access.";
      } else if (
        error.message?.includes("429") ||
        error.message?.includes("quota")
      ) {
        errorMessage =
          "The AI request limit has been reached. Please wait and try again.";
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: errorMessage
        }
      ]);

    } finally {
      setIsSending(false);
    }
  }

  // STEP 8: Suggested questions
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
                {isSending ? "Thinking..." : "Financial assistant"}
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

          {/* SUGGESTED PROMPTS */}
          <div className="ai-prompts">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => setMessage(prompt)}
                disabled={isSending}
              >
                <Sparkles size={13} />
                {prompt}
              </button>
            ))}
          </div>

          {/* CHAT MESSAGES */}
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

                <p style={{ whiteSpace: "pre-wrap" }}>
                  {item.text}
                </p>
              </div>
            ))}

            {isSending && (
              <div className="ai-message assistant">
                <div className="ai-message-avatar">
                  <Bot size={16} />
                </div>
                <p>Analyzing your finances... ✨</p>
              </div>
            )}
          </div>

          {/* CHAT INPUT */}
          <form className="ai-chat-input" onSubmit={handleSend}>
            <input
              type="text"
              placeholder="Ask me anything about your finances..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              disabled={isSending}
            />

            <button
              type="submit"
              aria-label="Send message"
              disabled={!message.trim() || isSending}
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
