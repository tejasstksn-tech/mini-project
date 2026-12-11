
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Wallet,
  Bot,
  Settings,
  Sparkles,
  LogOut,
  ChevronRight,
  Target
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

const menuItems = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Transactions", path: "/transactions", icon: ArrowLeftRight },
  { name: "Analytics", path: "/analytics", icon: ChartNoAxesCombined },
  { name: "Budgets", path: "/budgets", icon: Wallet },
  { name: "Savings Goals", path: "/savings-goals", icon: Target },
  { name: "AI Advisor", path: "/ai-advisor", icon: Bot },
  { name: "Settings", path: "/settings", icon: Settings }
];

function Sidebar() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      alert("Unable to log out: " + error.message);
    }
  }

  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "User";

  return (
    <aside className="sidebar">

      <div className="brand">
        <div className="brand-icon">
          <Sparkles size={25} strokeWidth={2.2} />
        </div>

        <div className="brand-text">
          <h2>SpendWise<span>AI</span></h2>
          <p>Smart Personal Finance</p>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="menu-heading">WORKSPACE</p>

        <nav className="sidebar-menu">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                to={item.path}
                key={item.name}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `menu-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={19} strokeWidth={2} />

                <span>{item.name}</span>

                {item.name === "AI Advisor" && (
                  <span className="ai-menu-tag">AI</span>
                )}

                <ChevronRight
                  className="menu-chevron"
                  size={15}
                />
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">

        <div className="sidebar-tip">
          <div className="tip-icon">
            <Sparkles size={18} />
          </div>

          <p>
            Make smarter money decisions with SpendWise AI.
          </p>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="user-avatar">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <div className="user-details">
              <strong>{displayName}</strong>
              <span>{user?.email || "Account"}</span>
            </div>
          </div>

          <button
            className="logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>

      </div>
    </aside>
  );
}

export default Sidebar;
