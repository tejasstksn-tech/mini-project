
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Search,
  UserCircle,
  Settings,
  X
} from "lucide-react";

function Navbar() {
  const [search, setSearch] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  return (
    <header className="top-navbar">
      <div className="navbar-welcome">
        <h3>Welcome to SpendWise AI</h3>
        <p>Manage your money smarter.</p>
      </div>

      <div className="navbar-actions">

        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search transactions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className="clear-search"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="navbar-menu-wrapper">
          <button
            className={`icon-button ${showNotifications ? "selected" : ""}`}
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            aria-label="Notifications"
          >
            <Bell size={20} />
            <span className="notification-dot"></span>
          </button>

          {showNotifications && (
            <div className="navbar-dropdown notification-dropdown">
              <h4>Notifications</h4>
              <div className="notification-empty">
                <Bell size={27} />
                <strong>You're all caught up!</strong>
                <p>No new notifications right now.</p>
              </div>
            </div>
          )}
        </div>

        <div className="navbar-menu-wrapper">
          <button
            className="profile-button"
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}
            aria-label="Profile menu"
          >
            <UserCircle size={31} />
          </button>

          {showProfile && (
            <div className="navbar-dropdown profile-dropdown">
              <div className="profile-menu-heading">
                <UserCircle size={34} />
                <div>
                  <strong>My Account</strong>
                  <span>SpendWise AI User</span>
                </div>
              </div>

              <Link
                to="/settings"
                onClick={() => setShowProfile(false)}
              >
                <Settings size={17} />
                Settings
              </Link>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}

export default Navbar;
