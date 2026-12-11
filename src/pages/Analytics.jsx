
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query
} from "firebase/firestore";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  BarChart3
} from "lucide-react";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import "../styles/Analytics.css";

const COLORS = [
  "#7461ed",
  "#20b486",
  "#f5a623",
  "#e66b91",
  "#399bd5",
  "#9b70db",
  "#ef815b",
  "#8491a5"
];

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount || 0);
}

function Analytics() {
  const { user } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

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
      (err) => {
        console.error("Analytics Firestore error:", err);
        setError("Unable to load analytics data.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const currentMonthTransactions = useMemo(() => {
    const now = new Date();

    return transactions.filter((item) => {
      const date = new Date(`${item.date}T00:00:00`);

      return (
        !Number.isNaN(date.getTime()) &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    });
  }, [transactions]);

  const totalIncome = currentMonthTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const totalExpenses = currentMonthTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const savings = totalIncome - totalExpenses;

  const monthlyData = useMemo(() => {
    const now = new Date();

    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(
        now.getFullYear(),
        now.getMonth() - 5 + index,
        1
      );

      const monthTransactions = transactions.filter((item) => {
        const date = new Date(`${item.date}T00:00:00`);

        return (
          !Number.isNaN(date.getTime()) &&
          date.getMonth() === monthDate.getMonth() &&
          date.getFullYear() === monthDate.getFullYear()
        );
      });

      return {
        month: monthDate.toLocaleString("en-IN", {
          month: "short"
        }),
        income: monthTransactions
          .filter((item) => item.type === "income")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0),
        expenses: monthTransactions
          .filter((item) => item.type === "expense")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
      };
    });
  }, [transactions]);

  const categoryData = useMemo(() => {
    const totals = {};

    currentMonthTransactions
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        const category = item.category || "Other";

        totals[category] =
          (totals[category] || 0) + Number(item.amount || 0);
      });

    return Object.entries(totals).map(([name, value], index) => ({
      name,
      value,
      color: COLORS[index % COLORS.length]
    }));
  }, [currentMonthTransactions]);

  const totalBalance = transactions.reduce((sum, item) => {
    const amount = Number(item.amount || 0);

    return item.type === "income"
      ? sum + amount
      : sum - amount;
  }, 0);

  const cards = [
    {
      title: "Total Balance",
      amount: totalBalance,
      icon: Wallet,
      color: "purple"
    },
    {
      title: "Monthly Income",
      amount: totalIncome,
      icon: TrendingUp,
      color: "green"
    },
    {
      title: "Monthly Expenses",
      amount: totalExpenses,
      icon: TrendingDown,
      color: "orange"
    },
    {
      title: "Monthly Savings",
      amount: savings,
      icon: PiggyBank,
      color: "blue"
    }
  ];

  const monthLabel = new Date().toLocaleString("en-IN", {
    month: "long",
    year: "numeric"
  });

  if (loading) {
    return (
      <div className="analytics-page">
        <p>Loading your analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-page">
        <p className="analytics-error">{error}</p>
      </div>
    );
  }

  return (
    <div className="analytics-page">

      <div className="analytics-heading">
        <div>
          <h1>Financial Analytics</h1>
          <p>Understand your income and spending patterns.</p>
        </div>

        <span>{monthLabel}</span>
      </div>

      <section className="analytics-stats">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="analytics-stat-card" key={card.title}>
              <div className={`analytics-icon ${card.color}`}>
                <Icon size={22} />
              </div>

              <p>{card.title}</p>
              <h2>{formatCurrency(card.amount)}</h2>
              <span>Based on your recorded transactions</span>
            </div>
          );
        })}
      </section>

      <section className="analytics-charts">

        <div className="analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Income vs Expenses</h3>
              <p>Financial activity over the last six months</p>
            </div>
            <BarChart3 size={22} />
          </div>

          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyData}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e9edf5"
              />

              <XAxis dataKey="month" axisLine={false} tickLine={false} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(value) => `₹${value / 1000}k`}
              />

              <Tooltip
                formatter={(value) => formatCurrency(value)}
              />

              <Bar
                dataKey="income"
                name="Income"
                fill="#7461ed"
                radius={[5, 5, 0, 0]}
              />

              <Bar
                dataKey="expenses"
                name="Expenses"
                fill="#f5a623"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Expense Categories</h3>
              <p>Where your money goes this month</p>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                  >
                    {categoryData.map((item) => (
                      <Cell
                        key={item.name}
                        fill={item.color}
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="analytics-category-list">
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
            <div className="analytics-empty">
              <PiggyBank size={35} />
              <p>No expense data for this month.</p>
              <span>Add expenses to see your category analysis.</span>
            </div>
          )}
        </div>

      </section>

    </div>
  );
}

export default Analytics;
