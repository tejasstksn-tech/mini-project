import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
  query,
  orderBy
} from "firebase/firestore";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  ShoppingBag,
  Utensils,
  Car,
  Receipt,
  Briefcase,
  CircleDollarSign,
  ArrowLeftRight
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

import "../styles/Dashboard.css";

const COLORS = [
  "#6366f1",
  "#06b6d4",
  "#f59e0b",
  "#ec4899",
  "#16a36a",
  "#8b5cf6",
  "#f97316",
  "#64748b"
];

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount || 0);
}

function getTransactionIcon(category) {
  const icons = {
    Food: Utensils,
    Shopping: ShoppingBag,
    Transport: Car,
    Bills: Receipt,
    Salary: Briefcase,
    Business: Briefcase,
    Freelance: CircleDollarSign
  };

  return icons[category] || ArrowLeftRight;
}

function Dashboard() {
  const { user } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transactionError, setTransactionError] = useState("");

useEffect(() => {
  if (!user) {
    setTransactions([]);
    setLoading(false);
    return;
  }

  setLoading(true);
  setTransactionError("");

  const transactionsRef = collection(
    db,
    "users",
    user.uid,
    "transactions"
  );

  const transactionsQuery = query(
    transactionsRef,
    orderBy("date", "desc")
  );

  const unsubscribe = onSnapshot(
    transactionsQuery,
    (snapshot) => {
      const records = snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
      }));

      setTransactions(records);
      setLoading(false);
    },
    (error) => {
      console.error("Dashboard Firestore error:", error);
      setTransactionError("Unable to load your financial data.");
      setLoading(false);
    }
  );

  return () => unsubscribe();
}, [user]);

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  const currentMonthTransactions = useMemo(() => {
    return transactions.filter((item) => {
      const date = new Date(`${item.date}T00:00:00`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.getMonth() === currentMonth &&
        date.getFullYear() === currentYear
      );
    });
  }, [transactions, currentMonth, currentYear]);

  const monthlyIncome = currentMonthTransactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + Number(item.amount || 0), 0);

  const monthlyExpenses = currentMonthTransactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + Number(item.amount || 0), 0);

  const monthlySavings = monthlyIncome - monthlyExpenses;

  // Net balance based on all recorded transactions.
  const totalBalance = transactions.reduce((total, item) => {
    const amount = Number(item.amount || 0);

    return item.type === "income"
      ? total + amount
      : total - amount;
  }, 0);

  const monthlyData = useMemo(() => {
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(currentYear, currentMonth - 5 + index, 1);

      const monthTransactions = transactions.filter((item) => {
        const itemDate = new Date(`${item.date}T00:00:00`);

        return (
          !Number.isNaN(itemDate.getTime()) &&
          itemDate.getMonth() === date.getMonth() &&
          itemDate.getFullYear() === date.getFullYear()
        );
      });

      return {
        month: date.toLocaleString("en-IN", { month: "short" }),
        income: monthTransactions
          .filter((item) => item.type === "income")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0),
        expenses: monthTransactions
          .filter((item) => item.type === "expense")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
      };
    });
  }, [transactions, currentMonth, currentYear]);

  const categoryData = useMemo(() => {
    const totals = {};

    currentMonthTransactions
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        totals[item.category] =
          (totals[item.category] || 0) + Number(item.amount || 0);
      });

    return Object.entries(totals).map(([name, value], index) => ({
      name,
      value,
      color: COLORS[index % COLORS.length]
    }));
  }, [currentMonthTransactions]);

const recentTransactions = transactions.slice(0, 5);

  const stats = [
    {
      title: "Total Balance",
      amount: totalBalance,
      icon: Wallet,
      className: "purple"
    },
    {
      title: "Monthly Income",
      amount: monthlyIncome,
      icon: TrendingUp,
      className: "green"
    },
    {
      title: "Monthly Expenses",
      amount: monthlyExpenses,
      icon: TrendingDown,
      className: "orange"
    },
    {
      title: "Monthly Savings",
      amount: monthlySavings,
      icon: PiggyBank,
      className: "blue"
    }
  ];

  const monthLabel = new Date().toLocaleString("en-IN", {
    month: "long",
    year: "numeric"
  });

  return (
    <div className="dashboard">

      {/* Dashboard Heading */}
      {loading && (
  <p className="dashboard-message">Loading your financial data...</p>
)}

{transactionError && (
  <p className="dashboard-error">{transactionError}</p>
)}

      <div className="dashboard-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Here's your financial overview.</p>
        </div>

        <span className="date-label">{monthLabel}</span>
      </div>

      {/* Financial Summary Cards */}

      <section className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.title}>
              <div className={`stat-icon ${stat.className}`}>
                <Icon size={22} />
              </div>

              <p>{stat.title}</p>

              <h2>{formatCurrency(stat.amount)}</h2>

              <span className="stat-change">
                {stat.amount >= 0 ? (
                  <ArrowUpRight size={15} />
                ) : (
                  <ArrowDownRight size={15} />
                )}
                Calculated from your transactions
              </span>
            </div>
          );
        })}
      </section>

      {/* Financial Charts */}

      <section className="charts-grid">

        <div className="dashboard-card income-chart">
          <div className="card-heading">
            <div>
              <h3>Income vs Expenses</h3>
              <p>Your financial activity over six months</p>
            </div>

            <span className="chart-period">Last 6 months</span>
          </div>

          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={monthlyData}>
              <defs>
                <linearGradient
                  id="incomeGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>

                <linearGradient
                  id="expenseGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e9edf5"
              />

              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) => `₹${value / 1000}k`}
              />

              <Tooltip
                formatter={(value) => formatCurrency(value)}
              />

              <Area
                type="monotone"
                dataKey="income"
                name="Income"
                stroke="#6366f1"
                fill="url(#incomeGradient)"
                strokeWidth={3}
              />

              <Area
                type="monotone"
                dataKey="expenses"
                name="Expenses"
                stroke="#f59e0b"
                fill="url(#expenseGradient)"
                strokeWidth={3}
              />
            </AreaChart>
          </ResponsiveContainer>

          <div className="chart-legend">
            <span><i className="legend-income" /> Income</span>
            <span><i className="legend-expense" /> Expenses</span>
          </div>
        </div>

        {/* Expense Category Breakdown */}

        <div className="dashboard-card category-chart">
          <div className="card-heading">
            <div>
              <h3>Expense Breakdown</h3>
              <p>Current month's spending</p>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={90}
                    paddingAngle={4}
                  >
                    {categoryData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>

                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="category-legend">
                {categoryData.map((item) => (
                  <div key={item.name}>
                    <span>
                      <i style={{ background: item.color }} />
                      {item.name}
                    </span>

                    <strong>{formatCurrency(item.value)}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-chart">
              <PiggyBank size={35} />
              <p>No expenses recorded this month.</p>
              <span>Add transactions to see your spending breakdown.</span>
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}

      <section className="dashboard-card transactions-card">
        <div className="card-heading">
          <div>
            <h3>Recent Transactions</h3>
            <p>Your latest financial activities</p>
          </div>
        </div>

        <div className="transaction-list">
          {recentTransactions.length > 0 ? (
            recentTransactions.map((transaction) => {
              const Icon = getTransactionIcon(transaction.category);

              return (
                <div
                  className="transaction-row"
                  key={transaction.id}
                >
                  <div className="transaction-icon">
                    <Icon size={19} />
                  </div>

                  <div className="transaction-info">
                    <strong>{transaction.title}</strong>

                    <span>
                      {transaction.category} ·{" "}
                      {new Date(
                        `${transaction.date}T00:00:00`
                      ).toLocaleDateString("en-IN")}
                    </span>
                  </div>

                  <strong
                    className={
                      transaction.type === "income"
                        ? "amount-income"
                        : "amount-expense"
                    }
                  >
                    {transaction.type === "income" ? "+" : "-"}
                    {formatCurrency(transaction.amount)}
                  </strong>
                </div>
              );
            })
          ) : (
            <div className="empty-chart">
              <Wallet size={35} />
              <p>No transactions yet.</p>
              <span>Add your first transaction to see it here.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
