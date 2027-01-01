import { useEffect, useState, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  History,
  AudioLines,
  ChevronsUpDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "../auth-context";
import Brand from "./Brand";
import { ThemeToggle } from "./ThemeToggle";
import { Button, Avatar, Modal, IconButton, Dropdown, Tooltip } from "./ui";
import "../styles/navigation.css";

const links = [
  ["/dashboard", "Dashboard", LayoutDashboard],
  ["/start", "Interview practice", AudioLines],
  ["/history", "Interview history", History],
];
const key = "interview-sidebar-collapsed";

function Navigation({ compact, onNavigate }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  return (
    <>
      <nav aria-label="Main">
        {links.map(([to, label, Icon]) => (
          <Tooltip label={compact ? label : null} key={to}>
            <NavLink
              to={to}
              aria-label={label}
              className={
                to === "/history" && pathname.startsWith("/sessions/")
                  ? "active"
                  : undefined
              }
              onClick={onNavigate}
            >
              <Icon size={19} />
              {!compact && label}
            </NavLink>
          </Tooltip>
        ))}
      </nav>
      <div className="account">
        {!compact && (
          <>
            <p className="eyebrow mb-3">Appearance</p>
            <ThemeToggle />
          </>
        )}
        <Tooltip label={compact ? "Profile" : null}>
          <Dropdown
            label={compact ? "Profile" : "Profile for " + user.full_name}
            trigger={
              <>
                <Avatar name={user.full_name} />
                {!compact && (
                  <>
                    <span className="truncate flex-1 text-left">
                      {user.full_name}
                    </span>
                    <ChevronsUpDown size={16} />
                  </>
                )}
              </>
            }
          >
            <p className="font-semibold text-sm">{user.full_name}</p>
            <p className="text-xs text-app-subtext mt-1 mb-4">{user.email}</p>
            {compact && <ThemeToggle />}
            <Button className="w-full mt-2" variant="outline" onClick={logout}>
              <LogOut size={16} />
              Log out
            </Button>
          </Dropdown>
        </Tooltip>
      </div>
    </>
  );
}

export default function AppLayout() {
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem(key) === "true";
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const content = useRef(null);
  useEffect(() => {
    document.title =
      (links.find(([to]) => to === pathname)?.[1] || "Session review") +
      " · AI Interview Evaluator";
    window.scrollTo(0, 0);
    content.current.focus({ preventScroll: true });
  }, [pathname]);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 960px)");
    function resize() {
      if (desktop.matches) setOpen(false);
    }
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, []);
  function toggle() {
    setCompact(!compact);
    try {
      localStorage.setItem(key, String(!compact));
    } catch {
      return;
    }
  }
  const Icon = compact ? PanelLeftOpen : PanelLeftClose;
  const action = compact ? "Expand sidebar" : "Collapse sidebar";
  return (
    <div className={compact ? "shell compact" : "shell"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="side-head">
          <Brand compact={compact} />
          <Tooltip label={compact ? action : null}>
            <IconButton label={action} size="sm" onClick={toggle}>
              <Icon size={18} />
            </IconButton>
          </Tooltip>
        </div>
        <Navigation compact={compact} />
      </aside>
      <header className="mobile-head">
        <Brand />
        <IconButton label="Open navigation" onClick={() => setOpen(true)}>
          <Menu />
        </IconButton>
      </header>
      <Modal
        className="drawer"
        title="AI Interview Evaluator"
        open={open}
        onClose={() => setOpen(false)}
      >
        {open && <Navigation onNavigate={() => setOpen(false)} />}
      </Modal>
      <div id="content" tabIndex={-1} ref={content}>
        <div key={pathname} className="app-fade-in">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
