
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  serverTimestamp
} from "firebase/firestore";

import {
  Wallet,
  Plus,
  Trash2,
  Pencil,
  X,
  PiggyBank,
  AlertTriangle
} from "lucide-react";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import "../styles/Budgets.css";

const CATEGORIES = [
  "Food",
  "Shopping",
  "Transport",
  "Bills",
  "Healthcare",
  "Entertainment",
  "Education",
  "Other"
];

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

function Budgets() {
  const { user } = useAuth();

  const [budgets, setBudgets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState("Food");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const currentMonth = getCurrentMonth();

  useEffect(() => {
    if (!user) {
      setBudgets([]);
      setTransactions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const budgetsRef = collection(db, "users", user.uid, "budgets");
    const transactionsRef = collection(
      db,
      "users",
      user.uid,
      "transactions"
    );

    const unsubscribeBudgets = onSnapshot(
      query(budgetsRef),
      (snapshot) => {
        setBudgets(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        );
        setLoading(false);
      },
      (err) => {
        console.error("Budgets error:", err);
        setError("Unable to load budgets. Check your Firebase permissions.");
        setLoading(false);
      }
    );

    const unsubscribeTransactions = onSnapshot(
      query(transactionsRef, orderBy("date", "desc")),
      (snapshot) => {
        setTransactions(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        );
      },
      (err) => {
        console.error("Budget transactions error:", err);
        setError("Unable to load transaction data.");
      }
    );

    return () => {
      unsubscribeBudgets();
      unsubscribeTransactions();
    };
  }, [user]);

  const currentBudgets = useMemo(
    () => budgets.filter((item) => item.month === currentMonth),
    [budgets, currentMonth]
  );

  const budgetCards = useMemo(() => {
    return currentBudgets.map((budget) => {
      const spent = transactions
        .filter((item) => {
          return (
            item.type === "expense" &&
            item.category === budget.category &&
            item.date?.startsWith(currentMonth)
          );
        })
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const limit = Number(budget.amount || 0);
      const remaining = limit - spent;
      const percentage =
        limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;

      return {
        ...budget,
        spent,
        remaining,
        percentage,
        exceeded: spent > limit
      };
    });
  }, [currentBudgets, transactions, currentMonth]);

  const totalBudget = budgetCards.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalSpent = budgetCards.reduce(
    (sum, item) => sum + item.spent,
    0
  );

  const totalRemaining = totalBudget - totalSpent;

  const resetForm = () => {
    setCategory("Food");
    setAmount("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (budget) => {
    setCategory(budget.category);
    setAmount(String(budget.amount));
    setEditingId(budget.id);
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!user) return;

    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid budget amount greater than zero.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const budgetsRef = collection(db, "users", user.uid, "budgets");

      if (editingId) {
        await updateDoc(
          doc(db, "users", user.uid, "budgets", editingId),
          {
            category,
            amount: numericAmount,
            month: currentMonth,
            updatedAt: serverTimestamp()
          }
        );
      } else {
        const existing = currentBudgets.find(
          (item) => item.category === category
        );

        if (existing) {
          await updateDoc(
            doc(db, "users", user.uid, "budgets", existing.id),
            {
              amount: numericAmount,
              updatedAt: serverTimestamp()
            }
          );
        } else {
          await addDoc(budgetsRef, {
            category,
            amount: numericAmount,
            month: currentMonth,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }
      }

      resetForm();
    } catch (err) {
      console.error("Save budget error:", err);
      setError("Could not save budget. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!user) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this budget?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "users", user.uid, "budgets", id));
    } catch (err) {
      console.error("Delete budget error:", err);
      setError("Could not delete this budget.");
    }
  };

  if (loading) {
    return <div className="budgets-page">Loading your budgets...</div>;
  }

  return (
    <div className="budgets-page">
      <div className="budgets-heading">
        <div>
          <h1>Monthly Budgets</h1>
          <p>Plan your spending and stay in control of your money.</p>
        </div>

        <button
          className="budget-add-button"
          onClick={() => {
            setEditingId(null);
            setCategory("Food");
            setAmount("");
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Create Budget
        </button>
      </div>

      {error && <div className="budget-error">{error}</div>}

      <div className="budget-summary">
        <div className="budget-summary-card">
          <Wallet />
          <p>Total Budget</p>
          <h2>{formatCurrency(totalBudget)}</h2>
        </div>

        <div className="budget-summary-card">
          <PiggyBank />
          <p>Total Spent</p>
          <h2>{formatCurrency(totalSpent)}</h2>
        </div>

        <div className="budget-summary-card">
          <Wallet />
          <p>Remaining Budget</p>
          <h2>{formatCurrency(totalRemaining)}</h2>
        </div>
      </div>

      {showForm && (
        <div className="budget-form-card">
          <div className="budget-form-heading">
            <h3>{editingId ? "Edit Budget" : "Create New Budget"}</h3>
            <button onClick={resetForm} aria-label="Close form">
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <label>Expense Category</label>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <label>Monthly Budget Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="Enter amount"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />

            <div className="budget-form-actions">
              <button type="button" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Budget" : "Save Budget"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="budget-section-heading">
        <div>
          <h2>Your Category Budgets</h2>
          <p>Track your spending for this month.</p>
        </div>
        <span>{new Date().toLocaleString("en-IN", {
          month: "long",
          year: "numeric"
        })}</span>
      </div>

      {budgetCards.length === 0 ? (
        <div className="budget-empty">
          <PiggyBank size={42} />
          <h3>No budgets created yet</h3>
          <p>Create your first category budget to start tracking expenses.</p>
          <button
            className="budget-add-button"
            onClick={() => setShowForm(true)}
          >
            <Plus size={17} />
            Create Your First Budget
          </button>
        </div>
      ) : (
        <div className="budget-grid">
          {budgetCards.map((budget) => (
            <div className="budget-card" key={budget.id}>
              <div className="budget-card-top">
                <div className="budget-category-icon">
                  <Wallet size={21} />
                </div>

                <div className="budget-card-actions">
                  <button
                    onClick={() => handleEdit(budget)}
                    aria-label="Edit budget"
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    onClick={() => handleDelete(budget.id)}
                    aria-label="Delete budget"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>

              <h3>{budget.category}</h3>
              <p className="budget-spent-label">Amount spent</p>
              <h2>{formatCurrency(budget.spent)}</h2>

              <div className="budget-progress-labels">
                <span>Budget: {formatCurrency(budget.amount)}</span>
                <strong>{Math.round(budget.percentage)}%</strong>
              </div>

              <div className="budget-progress-track">
                <div
                  className={`budget-progress-fill ${
                    budget.exceeded ? "over-budget" : ""
                  }`}
                  style={{ width: `${budget.percentage}%` }}
                />
              </div>

              <div className="budget-remaining">
                {budget.exceeded ? (
                  <span className="budget-warning">
                    <AlertTriangle size={15} />
                    Over budget by {formatCurrency(Math.abs(budget.remaining))}
                  </span>
                ) : (
                  <span>
                    Remaining: {formatCurrency(budget.remaining)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Budgets;
