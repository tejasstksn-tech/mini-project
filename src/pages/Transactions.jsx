
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Filter
} from "lucide-react";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "firebase/firestore";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import "../styles/Transactions.css";

const emptyForm = {
  title: "",
  category: "Food",
  type: "expense",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  note: ""
};

const categories = {
  expense: [
    "Food",
    "Shopping",
    "Transport",
    "Bills",
    "Healthcare",
    "Entertainment",
    "Education",
    "Other"
  ],
  income: [
    "Salary",
    "Business",
    "Freelance",
    "Investment",
    "Gift",
    "Other"
  ]
};

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount);
}

function Transactions() {
  const { user } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");

  // Load only the signed-in user's transactions from Firestore.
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
      (firebaseError) => {
        console.error("Firestore loading error:", firebaseError);
        setError(
          "Unable to load transactions. Please check your connection and Firestore rules."
        );
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const totals = useMemo(() => {
    return transactions.reduce(
      (result, item) => {
        if (item.type === "income") {
          result.income += Number(item.amount);
        } else {
          result.expense += Number(item.amount);
        }

        return result;
      },
      { income: 0, expense: 0 }
    );
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((item) => {
      const title = (item.title || "").toLowerCase();
      const category = (item.category || "").toLowerCase();

      const matchesSearch =
        title.includes(search.toLowerCase()) ||
        category.includes(search.toLowerCase());

      const matchesType =
        filterType === "all" || item.type === filterType;

      const matchesCategory =
        filterCategory === "all" ||
        item.category === filterCategory;

      return matchesSearch && matchesType && matchesCategory;
    });
  }, [transactions, search, filterType, filterCategory]);

  function openAddForm() {
    setForm({
      ...emptyForm,
      date: new Date().toISOString().slice(0, 10)
    });

    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEditForm(transaction) {
    setForm({
      title: transaction.title || "",
      category: transaction.category || "Food",
      type: transaction.type || "expense",
      amount: String(transaction.amount ?? ""),
      date: transaction.date || "",
      note: transaction.note || ""
    });

    setEditingId(transaction.id);
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function handleTypeChange(type) {
    setForm((previous) => ({
      ...previous,
      type,
      category: categories[type][0]
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!user) {
      setError("Please log in before saving transactions.");
      return;
    }

    const amount = Number(form.amount);

    if (
      !form.title.trim() ||
      !form.date ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError(
        "Please enter a valid title, date and amount greater than zero."
      );
      return;
    }

    const transactionData = {
      title: form.title.trim(),
      category: form.category,
      type: form.type,
      amount,
      date: form.date,
      note: form.note.trim(),
      updatedAt: serverTimestamp()
    };

    setSaving(true);
    setError("");

    try {
      const transactionsRef = collection(
        db,
        "users",
        user.uid,
        "transactions"
      );

      if (editingId !== null) {
        const transactionRef = doc(
          db,
          "users",
          user.uid,
          "transactions",
          editingId
        );

        await updateDoc(transactionRef, transactionData);
      } else {
        await addDoc(transactionsRef, {
          ...transactionData,
          createdAt: serverTimestamp()
        });
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (firebaseError) {
      console.error("Transaction save error:", firebaseError);

      setError(
        firebaseError.code === "permission-denied"
          ? "Permission denied. Please check your Firestore security rules."
          : "Could not save your transaction. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this transaction?"
    );

    if (!confirmed || !user) return;

    setError("");

    try {
      const transactionRef = doc(
        db,
        "users",
        user.uid,
        "transactions",
        id
      );

      await deleteDoc(transactionRef);
    } catch (firebaseError) {
      console.error("Transaction delete error:", firebaseError);

      setError(
        "Unable to delete this transaction. Please try again."
      );
    }
  }

  return (
    <div className="transactions-page">
      <div className="transactions-heading">
        <div>
          <h1>Transactions</h1>
          <p>Manage and track all your financial activities.</p>
        </div>

        <button
          className="add-transaction-btn"
          onClick={openAddForm}
        >
          <Plus size={19} />
          Add Transaction
        </button>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            marginBottom: "16px",
            borderRadius: "8px",
            background: "#fff0f0",
            color: "#c62828"
          }}
        >
          {error}
        </div>
      )}

      <section className="transaction-summary">
        <div className="transaction-summary-card">
          <div className="summary-icon income-summary">
            <ArrowUpRight size={22} />
          </div>
          <span>Total Income</span>
          <h2>{formatCurrency(totals.income)}</h2>
        </div>

        <div className="transaction-summary-card">
          <div className="summary-icon expense-summary">
            <ArrowDownRight size={22} />
          </div>
          <span>Total Expenses</span>
          <h2>{formatCurrency(totals.expense)}</h2>
        </div>

        <div className="transaction-summary-card">
          <div className="summary-icon balance-summary">
            <Wallet size={22} />
          </div>
          <span>Net Balance</span>
          <h2>
            {formatCurrency(totals.income - totals.expense)}
          </h2>
        </div>
      </section>

      <section className="transactions-table-card">
        <div className="transaction-toolbar">
          <div>
            <h3>All Transactions</h3>
            <p>
              {filteredTransactions.length} records found
            </p>
          </div>

          <div className="transaction-filters">
            <div className="transaction-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search transactions..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            <select
              value={filterType}
              onChange={(event) =>
                setFilterType(event.target.value)
              }
              aria-label="Filter by transaction type"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>

            <select
              value={filterCategory}
              onChange={(event) =>
                setFilterCategory(event.target.value)
              }
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>

              {[...new Set(Object.values(categories).flat())].map(
                (category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                )
              )}
            </select>
          </div>
        </div>

        <div className="transactions-table-wrapper">
          <table className="transactions-table">
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Category</th>
                <th>Date</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="empty-transactions">
                    Loading your transactions...
                  </td>
                </tr>
              ) : (
                <>
                  {filteredTransactions.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="transaction-title-cell">
                          <strong>{item.title}</strong>
                          <span>
                            {item.note || "No description"}
                          </span>
                        </div>
                      </td>

                      <td>{item.category}</td>

                      <td>
                        {new Date(
                          `${item.date}T00:00:00`
                        ).toLocaleDateString("en-IN")}
                      </td>

                      <td>
                        <span
                          className={`transaction-type ${item.type}`}
                        >
                          {item.type === "income"
                            ? "Income"
                            : "Expense"}
                        </span>
                      </td>

                      <td
                        className={
                          item.type === "income"
                            ? "table-income"
                            : "table-expense"
                        }
                      >
                        {item.type === "income" ? "+" : "-"}
                        {formatCurrency(item.amount)}
                      </td>

                      <td>
                        <div className="transaction-actions">
                          <button
                            className="edit-action"
                            onClick={() => openEditForm(item)}
                            aria-label={`Edit ${item.title}`}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            className="delete-action"
                            onClick={() =>
                              deleteTransaction(item.id)
                            }
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td
                        colSpan="6"
                        className="empty-transactions"
                      >
                        <Filter size={28} />
                        <p>No transactions found.</p>
                        <span>
                          Try another search or add a new transaction.
                        </span>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div
          className="transaction-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="transaction-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-form-title"
          >
            <div className="modal-heading">
              <div>
                <h2 id="transaction-form-title">
                  {editingId !== null
                    ? "Edit Transaction"
                    : "Add Transaction"}
                </h2>
                <p>Enter your transaction details below.</p>
              </div>

              <button
                className="close-modal-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Transaction Type</label>

              <div className="type-selector">
                <button
                  type="button"
                  className={
                    form.type === "expense"
                      ? "selected expense-selected"
                      : ""
                  }
                  onClick={() => handleTypeChange("expense")}
                >
                  <ArrowDownRight size={17} /> Expense
                </button>

                <button
                  type="button"
                  className={
                    form.type === "income"
                      ? "selected income-selected"
                      : ""
                  }
                  onClick={() => handleTypeChange("income")}
                >
                  <ArrowUpRight size={17} /> Income
                </button>
              </div>

              <label htmlFor="transaction-title">Title</label>
              <input
                id="transaction-title"
                type="text"
                placeholder="e.g. Grocery Shopping"
                value={form.title}
                onChange={(event) =>
                  setForm({
                    ...form,
                    title: event.target.value
                  })
                }
                required
              />

              <label htmlFor="transaction-amount">
                Amount (₹)
              </label>
              <input
                id="transaction-amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter amount"
                value={form.amount}
                onChange={(event) =>
                  setForm({
                    ...form,
                    amount: event.target.value
                  })
                }
                required
              />

              <label htmlFor="transaction-category">
                Category
              </label>
              <select
                id="transaction-category"
                value={form.category}
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value
                  })
                }
              >
                {categories[form.type].map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <label htmlFor="transaction-date">Date</label>
              <input
                id="transaction-date"
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm({
                    ...form,
                    date: event.target.value
                  })
                }
                required
              />

              <label htmlFor="transaction-note">
                Description (Optional)
              </label>
              <textarea
                id="transaction-note"
                placeholder="Add a note..."
                rows="3"
                value={form.note}
                onChange={(event) =>
                  setForm({
                    ...form,
                    note: event.target.value
                  })
                }
              />

              {error && (
                <p role="alert" style={{ color: "#c62828" }}>
                  {error}
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-transaction-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Transaction"
                      : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Transactions;
