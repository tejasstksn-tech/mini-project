
import { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  increment
} from "firebase/firestore";

import {
  Plus,
  Target,
  PiggyBank,
  TrendingUp,
  CalendarDays,
  Trash2,
  X,
  Wallet
} from "lucide-react";

import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import "../styles/SavingsGoals.css";

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

export default function SavingsGoals() {
  const { user } = useAuth();

  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      setGoals([]);
      setLoading(false);
      return;
    }

    const goalsRef = collection(
      db,
      "users",
      user.uid,
      "savingsGoals"
    );

    const goalsQuery = query(
      goalsRef,
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      goalsQuery,
      (snapshot) => {
        setGoals(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        );
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Savings goals error:", err);
        setError("Could not load savings goals. Please try again.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const totalTarget = goals.reduce(
    (sum, goal) => sum + Number(goal.targetAmount || 0),
    0
  );

  const totalSaved = goals.reduce(
    (sum, goal) => sum + Number(goal.currentAmount || 0),
    0
  );

  const remaining = Math.max(0, totalTarget - totalSaved);

  const overallProgress = totalTarget > 0
    ? Math.min(100, (totalSaved / totalTarget) * 100)
    : 0;

  const resetForm = () => {
    setTitle("");
    setTargetAmount("");
    setDeadline("");
    setNote("");
    setShowForm(false);
  };

  const handleCreateGoal = async (event) => {
    event.preventDefault();

    if (!user?.uid) {
      setError("Please log in to create a savings goal.");
      return;
    }

    const amount = Number(targetAmount);

    if (!title.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter a goal name and a valid target amount.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await addDoc(
        collection(db, "users", user.uid, "savingsGoals"),
        {
          title: title.trim(),
          targetAmount: amount,
          currentAmount: 0,
          deadline: deadline || "",
          note: note.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      );

      resetForm();
    } catch (err) {
      console.error("Create goal error:", err);
      setError("Could not create your goal. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleContribution = async (goal) => {
    if (!user?.uid) return;

    const input = window.prompt(
      `How much do you want to add to "${goal.title}"? Enter amount in ₹.`
    );

    if (input === null) return;

    const amount = Number(input);
    const current = Number(goal.currentAmount || 0);
    const target = Number(goal.targetAmount || 0);

    if (!Number.isFinite(amount) || amount <= 0) {
      window.alert("Please enter a valid amount greater than zero.");
      return;
    }

    if (current + amount > target) {
      window.alert(
        `This contribution exceeds your remaining target of ${formatMoney(
          Math.max(0, target - current)
        )}.`
      );
      return;
    }

    try {
      await updateDoc(
        doc(db, "users", user.uid, "savingsGoals", goal.id),
        {
          currentAmount: increment(amount),
          updatedAt: serverTimestamp()
        }
      );
    } catch (err) {
      console.error("Contribution error:", err);
      setError("Could not add your contribution.");
    }
  };

  const handleDeleteGoal = async (goalId) => {
    if (!user?.uid) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this savings goal?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(
        doc(db, "users", user.uid, "savingsGoals", goalId)
      );
    } catch (err) {
      console.error("Delete goal error:", err);
      setError("Could not delete this goal.");
    }
  };

  if (!user) {
    return (
      <div className="savings-page">
        Please log in to view your savings goals.
      </div>
    );
  }

  return (
    <div className="savings-page">
      <div className="savings-heading">
        <div>
          <h1>Savings Goals</h1>
          <p>Set targets, save consistently and achieve your dreams.</p>
        </div>

        <button
          className="savings-primary-btn"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
          {showForm ? "Close" : "Create Goal"}
        </button>
      </div>

      {error && <div className="savings-error">{error}</div>}

      <div className="savings-summary">
        <div className="savings-stat-card">
          <Target size={25} />
          <span>Total Target</span>
          <strong>{formatMoney(totalTarget)}</strong>
        </div>

        <div className="savings-stat-card">
          <PiggyBank size={25} />
          <span>Total Saved</span>
          <strong>{formatMoney(totalSaved)}</strong>
        </div>

        <div className="savings-stat-card">
          <Wallet size={25} />
          <span>Remaining to Save</span>
          <strong>{formatMoney(remaining)}</strong>
        </div>
      </div>

      <div className="savings-overview">
        <div className="savings-overview-top">
          <div>
            <h2>Overall Savings Progress</h2>
            <p>Progress across all your savings goals</p>
          </div>
          <strong>{overallProgress.toFixed(1)}%</strong>
        </div>

        <div className="savings-progress-track">
          <div
            className="savings-progress-fill"
            style={{ width: `${overallProgress}%` }}
          />
        </div>

        <p>
          {formatMoney(totalSaved)} saved out of {formatMoney(totalTarget)}
        </p>
      </div>

      {showForm && (
        <form
          className="savings-form"
          onSubmit={handleCreateGoal}
        >
          <h2>Create a New Savings Goal</h2>

          <label>Goal Name</label>
          <input
            type="text"
            placeholder="Example: Buy a new laptop"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            required
          />

          <label>Target Amount (₹)</label>
          <input
            type="number"
            placeholder="Example: 50000"
            min="1"
            step="1"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            required
          />

          <label>Target Date</label>
          <input
            type="date"
            min={new Date().toISOString().split("T")[0]}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />

          <label>Note (Optional)</label>
          <textarea
            placeholder="Why are you saving for this goal?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows="3"
            maxLength={300}
          />

          <div className="savings-form-actions">
            <button
              type="button"
              className="savings-cancel-btn"
              onClick={resetForm}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="savings-primary-btn"
              disabled={saving}
            >
              {saving ? "Creating..." : "Save Goal"}
            </button>
          </div>
        </form>
      )}

      <div className="savings-goals-heading">
        <div>
          <h2>Your Goals</h2>
          <p>Track your progress one contribution at a time.</p>
        </div>
        <span>{goals.length} Goals</span>
      </div>

      {loading ? (
        <div className="savings-empty">Loading your savings goals...</div>
      ) : goals.length === 0 ? (
        <div className="savings-empty">
          <PiggyBank size={42} />
          <h3>No savings goals yet</h3>
          <p>Create your first goal and start saving towards it.</p>
          <button
            className="savings-primary-btn"
            onClick={() => setShowForm(true)}
          >
            <Plus size={18} /> Create Your First Goal
          </button>
        </div>
      ) : (
        <div className="savings-goals-grid">
          {goals.map((goal) => {
            const target = Number(goal.targetAmount || 0);
            const saved = Number(goal.currentAmount || 0);
            const percentage = target > 0
              ? Math.min(100, (saved / target) * 100)
              : 0;

            const completed = target > 0 && saved >= target;

            return (
              <div className="savings-goal-card" key={goal.id}>
                <div className="savings-goal-card-top">
                  <div className="savings-goal-icon">
                    <Target size={23} />
                  </div>

                  <button
                    className="savings-delete-btn"
                    onClick={() => handleDeleteGoal(goal.id)}
                    title="Delete goal"
                    aria-label={`Delete ${goal.title}`}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                <h3>{goal.title}</h3>
                {goal.note && <p className="savings-goal-note">{goal.note}</p>}

                <div className="savings-goal-amounts">
                  <div>
                    <span>Saved</span>
                    <strong>{formatMoney(saved)}</strong>
                  </div>
                  <div>
                    <span>Target</span>
                    <strong>{formatMoney(target)}</strong>
                  </div>
                </div>

                <div className="savings-goal-progress-track">
                  <div
                    className="savings-goal-progress-fill"
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <div className="savings-goal-progress-label">
                  <span>{percentage.toFixed(1)}% completed</span>
                  <strong>
                    {formatMoney(Math.max(0, target - saved))} left
                  </strong>
                </div>

                {goal.deadline && (
                  <div className="savings-deadline">
                    <CalendarDays size={16} />
                    Target date: {goal.deadline}
                  </div>
                )}

                {completed ? (
                  <div className="savings-completed">
                    <TrendingUp size={17} />
                    Goal achieved!
                  </div>
                ) : (
                  <button
                    className="savings-contribute-btn"
                    onClick={() => handleContribution(goal)}
                  >
                    <Plus size={17} /> Add Savings
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
