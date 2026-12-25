import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Heart,
  IndianRupee,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { Link, NavLink, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./auth";

export function Button({ as: Component = "button", variant = "primary", size = "md", className = "", children, ...props }) {
  const classes = [
    "button",
    variant !== "primary" && `button-${variant}`,
    size === "sm" && "button-small",
    className,
  ].filter(Boolean).join(" ");
  return <Component className={classes} {...props}>{children}</Component>;
}

export function IconButton({ icon: Icon, label, className = "", ...props }) {
  return (
    <button type="button" className={`icon-button ${className}`.trim()}
      aria-label={label} title={label} {...props}>
      <Icon aria-hidden="true" size={18} strokeWidth={1.9} />
    </button>
  );
}

export function Input({ label, className = "", ...props }) {
  if (!label) return <input className={className} {...props} />;
  return <label className="field"><span>{label}</span><input className={className} {...props} /></label>;
}

export function Card({ as: Component = "div", className = "", ...props }) {
  return <Component className={`card ${className}`.trim()} {...props} />;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = user
    ? user.role === "seeker"
      ? [
          ["/", "Home"],
          ["/jobs", "Browse jobs"],
          ["/saved-jobs", "Saved jobs"],
          ["/applications", "Applications"],
          ["/profile", "Profile"],
          ["/about", "About"],
          ["/contact", "Contact"],
        ]
      : [
          ["/", "Home"],
          ["/dashboard", "Dashboard"],
          ["/post-job", "Post job"],
          ["/manage-jobs", "Manage jobs"],
          ["/applicants", "Applicants"],
          ["/company-profile", "Company profile"],
          ["/about", "About"],
          ["/contact", "Contact"],
        ]
    : [
        ["/", "Home"],
        ["/jobs", "Browse jobs"],
        ["/about", "About"],
        ["/contact", "Contact"],
      ];
  return (
    <header className="navbar">
      <Link className="brand" to="/">
        <span className="brand-mark">N</span> Northstar
        <span className="brand-accent">Jobs</span>
      </Link>
      <button
        className="nav-toggle"
        type="button"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? "Close" : "Menu"}
      </button>
      <nav id="primary-navigation" className={`nav-links ${menuOpen ? "open" : ""}`}>
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"} onClick={() => setMenuOpen(false)}>
            {label}
          </NavLink>
        ))}
        {user ? (
          <>
            <button className="link-button" onClick={() => { setMenuOpen(false); logout(); }}>
              Log out
            </button>
          </>
        ) : (
          <>
            <Button as={Link} size="sm" to="/login" onClick={() => setMenuOpen(false)}>
              Sign in
            </Button>
            <Button as={Link} size="sm" variant="light" to="/register" onClick={() => setMenuOpen(false)}>
              Create account
            </Button>
          </>
        )}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div>
        <strong>
          Northstar<span className="brand-accent">Jobs</span>
        </strong>
        <p>Find work that moves you forward.</p>
      </div>
      <span>© 2026 Northstar Jobs</span>
    </footer>
  );
}

export function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role))
    return <Navigate to="/dashboard" replace />;
  return children;
}
export function Loading({ label = "Loading your workspace" }) {
  return (
    <div className="loading">
      <span className="spinner" />
      {label}
    </div>
  );
}
export function Notice({ message, type = "info" }) {
  return message ? (
    <div className={`notice notice-${type}`}>{message}</div>
  ) : null;
}
export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Sparkles aria-hidden="true" size={25} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function DashboardLayout({ title, eyebrow, children, sidebar = true }) {
  const location = useLocation();
  const { user } = useAuth();
  const seeker = user?.role === "seeker";
  const links = seeker
    ? [
        ["/dashboard", "Overview"],
        ["/profile", "My profile"],
        ["/resumes", "Resumes"],
        ["/education", "Education"],
        ["/experience", "Experience"],
        ["/saved-jobs", "Saved jobs"],
        ["/applications", "Applications"],
      ]
    : [
        ["/dashboard", "Overview"],
        ["/company-profile", "Company profile"],
        ["/manage-jobs", "Manage jobs"],
        ["/post-job", "Post a job"],
        ["/applicants", "Applicants"],
      ];
  return (
    <div className="dashboard-shell">
      {sidebar && (
        <aside className="sidebar">
          <div className="sidebar-user">
            <div className="avatar">{user?.username?.[0]?.toUpperCase()}</div>
            <div>
              <strong>{user?.username}</strong>
              <small>{seeker ? "Job seeker" : "Employer"}</small>
            </div>
          </div>
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              className={
                location.pathname === to ? "side-link active" : "side-link"
              }
              to={to}
            >
              {label}
            </NavLink>
          ))}
        </aside>
      )}
      <main className="dashboard-main">
        <div className="page-heading">
          <div>
            <p className="eyebrow">{eyebrow || "Northstar workspace"}</p>
            <h1>{title}</h1>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function JobCard({ job, onSave, saved }) {
  return (
    <Card as="article" className="job-card">
      <div className="company-logo">
        {job.company_name?.[0]?.toUpperCase() || "J"}
      </div>
      <div className="job-card-content">
        <div className="job-card-top">
          <div>
            <Link to={`/jobs/${job.id}`} className="job-title">
              {job.title}
            </Link>
            <p className="company-name">{job.company_name}</p>
          </div>
          {onSave && (
            <IconButton
              icon={Heart}
              label={saved ? "Unsave job" : "Save job"}
              aria-pressed={Boolean(saved)}
              className={`save-button ${saved ? "saved" : ""}`}
              onClick={() => onSave(job)}
            />
          )}
        </div>
        <div className="job-meta">
          <span><MapPin aria-hidden="true" size={15} /> {job.location}</span>
          <span><BriefcaseBusiness aria-hidden="true" size={15} /> {job.employment_type?.replaceAll("_", " ")}</span>
          <span><IndianRupee aria-hidden="true" size={15} /> {Number(job.salary).toLocaleString("en-IN")}</span>
        </div>
        <div className="tag-row">
          {job.skills
            ?.split(",")
            .slice(0, 3)
            .map((skill) => (
              <span className="tag" key={skill}>
                {skill.trim()}
              </span>
            ))}
        </div>
      </div>
    </Card>
  );
}

export function SearchBar({ value, onChange, onSubmit }) {
  return (
    <form className="search-bar" onSubmit={onSubmit}>
      <Search aria-hidden="true" size={18} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search roles, skills, or companies"
      />
      <Button type="submit">
        Search jobs
      </Button>
    </form>
  );
}
export function Pagination({ page, hasNext, onPage }) {
  return (
    <div className="pagination">
      <Button variant="light" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ArrowLeft aria-hidden="true" size={16} /> Previous
      </Button>
      <span>Page {page}</span>
      <Button variant="light" disabled={!hasNext} onClick={() => onPage(page + 1)}>
        Next <ArrowRight aria-hidden="true" size={16} />
      </Button>
    </div>
  );
}
export function Field({ label, ...props }) {
  return <Input label={label} {...props} />;
}
