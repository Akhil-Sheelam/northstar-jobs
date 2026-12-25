import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, Download, Eye, FileText, Plus, Save, Trash2, Upload } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage, listData } from "./api";
import { useAuth } from "./auth";
import {
  Button,
  DashboardLayout,
  EmptyState,
  Field,
  JobCard,
  Loading,
  Notice,
  Pagination,
  SearchBar,
} from "./components";

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: "", password: "" }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to keep your next move moving."
    >
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const u = await login(form);
            const destination = location.state?.from?.pathname;
            const isApplyPath = destination?.startsWith("/apply/");
            nav(isApplyPath && u.role !== "seeker" ? "/dashboard" : (destination || "/dashboard"), { replace: true });
          } catch (x) {
            setError(errorMessage(x));
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && <Notice message={error} type="error" />}
        <Field
          label="Username"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
        />
        <Field
          label="Password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <button className="button full" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="auth-foot">
        <Link to="/forgot-password">Forgot password?</Link>
        <br />
        New here? <Link to="/register">Create an account</Link>
      </p>
    </AuthShell>
  );
}
export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
      username: "",
      email: "",
      password: "",
      password_confirm: "",
      role: "seeker",
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <AuthShell
      title="Start your next chapter"
      subtitle="Create a profile that gets you closer to work you care about."
    >
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await register(form);
            nav("/dashboard");
          } catch (x) {
            setError(errorMessage(x));
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && <Notice message={error} type="error" />}
        <Field
          label="Username"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
        />
        <Field
          label="Email"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <div className="field">
          <span>I am joining as</span>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="seeker">Job seeker</option>
            <option value="employer">Employer</option>
          </select>
        </div>
        <Field
          label="Password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <Field
          label="Confirm password"
          type="password"
          value={form.password_confirm}
          onChange={(e) =>
            setForm({ ...form, password_confirm: e.target.value })
          }
          required
        />
        <button className="button full" disabled={busy}>
          {busy ? "Creating" : "Create account"}
        </button>
      </form>
      <p className="auth-foot">
        Already a member? <Link to="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
function AuthShell({ title, subtitle, children }) {
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <Link className="brand auth-brand" to="/">
          <span className="brand-mark">N</span> Northstar
          <span className="brand-accent">Jobs</span>
        </Link>
        <p className="eyebrow">Your next move starts here</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
      </div>
      <div className="auth-art">
        <h2>
          Make work
          <br />
          <em>meaningful.</em>
        </h2>
      </div>
    </main>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  return user?.role === "employer" ? (
    <EmployerDashboard />
  ) : (
    <SeekerDashboard />
  );
}
function SeekerDashboard() {
  const { user } = useAuth();
  const [apps, setApps] = useState([]),
    [saved, setSaved] = useState([]);
  useEffect(() => {
    Promise.all([api.get("/applications/"), api.get("/saved-jobs/")]).then(
      ([a, s]) => {
        setApps(listData(a));
        setSaved(listData(s));
      },
    );
  }, []);
  return (
    <DashboardLayout
      title={`Good to see you, ${user?.first_name || user?.username}.`}
      eyebrow="Your career cockpit"
    >
      <div className="stat-grid">
        <Stat label="Applications" value={apps.length} />
        <Stat
          label="In progress"
          value={
            apps.filter((a) => !["rejected", "withdrawn"].includes(a.status))
              .length
          }
        />
        <Stat label="Saved roles" value={saved.length} />
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <h2>Recent applications</h2>
            <Link to="/applications">View all</Link>
          </div>
          {apps.slice(0, 4).map((a) => (
            <div className="list-row" key={a.id}>
              <div>
                <strong>{a.job_title}</strong>
                <small>{a.applicant_username}</small>
              </div>
              <Status value={a.status} />
            </div>
          ))}
          {!apps.length && (
            <EmptyState
              title="Your next move is waiting"
              text="Explore open roles and apply to the ones that feel right."
              action={
                <Link className="button" to="/jobs">
                  Browse jobs
                </Link>
              }
            />
          )}
        </section>
        <section className="panel accent-panel">
          <p className="eyebrow">Profile strength</p>
          <h2>Tell your story.</h2>
          <p>
            A complete profile helps employers see the person behind the
            application.
          </p>
          <Link className="button button-dark" to="/profile">
            Complete profile 
          </Link>
        </section>
      </div>
    </DashboardLayout>
  );
}
function EmployerDashboard() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/employer/dashboard/").then((r) => setData(r.data));
  }, []);
  return (
    <DashboardLayout title="Your hiring overview" eyebrow="Employer workspace">
      <div className="stat-grid">
        <Stat label="Total roles" value={data?.jobs_total ?? "-"} />
        <Stat label="Active roles" value={data?.jobs_active ?? "-"} />
        <Stat label="Applicants" value={data?.applications_total ?? "-"} />
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <h2>Application pipeline</h2>
            <Link to="/applicants">Review applicants</Link>
          </div>
          {data &&
            Object.entries(data.applications_by_status).map(([k, v]) => (
              <div className="pipeline-row" key={k}>
                <span>{k}</span>
                <div className="bar">
                  <i
                    style={{
                      width: `${data.applications_total ? Math.max(6, (v / data.applications_total) * 100) : 0}%`,
                    }}
                  />
                </div>
                <strong>{v}</strong>
              </div>
            ))}
        </section>
        <section className="panel accent-panel">
          <p className="eyebrow">Build the team</p>
          <h2>Have a role in mind?</h2>
          <p>Turn your next great hire into a clear, compelling opportunity.</p>
          <Link className="button button-dark" to="/post-job">
            Post a job 
          </Link>
        </section>
      </div>
    </DashboardLayout>
  );
}
function Stat({ label, value }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function Status({ value }) {
  return <span className={`status status-${value}`}>{value}</span>;
}

export function ProfilePage({ company = false }) {
  const endpoint = company
    ? "/accounts/company-profile/"
    : "/accounts/seeker-profile/";
  const [data, setData] = useState(null),
    [form, setForm] = useState({}),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    api
      .get(endpoint)
      .then((r) => {
        setData(r.data);
        setForm(r.data);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);
  if (!data)
    return (
      <DashboardLayout title="Profile">
        <Loading />
      </DashboardLayout>
    );
  return (
    <DashboardLayout title={company ? "Company profile" : "My profile"}>
      <div className="panel form-panel">
        <Notice message={error} type="error" />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await api.patch(endpoint, form);
              setData(r.data);
              setMessage("Your profile has been updated.");
            } catch (x) {
              setError(errorMessage(x));
            }
          }}
        >
          <div className="form-grid">
            {(company
              ? [
                  ["company_name", "Company name"],
                  ["website", "Website"],
                  ["location", "Location"],
                  ["phone", "Phone"],
                  ["description", "About the company"],
                ]
              : [
                  ["headline", "Headline"],
                  ["website", "Website"],
                  ["linkedin_url", "LinkedIn URL"],
                  ["github_url", "GitHub URL"],
                  ["location", "Location"],
                  ["phone", "Phone"],
                  ["skills", "Skills (comma separated)"],
                  ["summary", "About you"],
                ]
            ).map(([key, label]) => (
              <label className="field" key={key}>
                <span>{label}</span>
                {["description", "summary", "skills"].includes(key) ? (
                  <textarea
                    rows="4"
                    value={form[key] || ""}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                  />
                ) : (
                  <input
                    type={key === "phone" ? "tel" : key === "website" || key.endsWith("_url") ? "url" : "text"}
                    inputMode={key === "phone" ? "tel" : undefined}
                    placeholder={key === "phone" ? "+91 98765 43210" : undefined}
                    value={form[key] || ""}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                  />
                )}
              </label>
            ))}
          </div>
          <Notice message={message} type="success" />
          <button className="button">Save changes </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function ApplicationsPage() {
  const [apps, setApps] = useState([]),
    [loading, setLoading] = useState(true),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [withdrawingId, setWithdrawingId] = useState(null);
  const load = () =>
    api
      .get("/applications/")
      .then((r) => setApps(listData(r)))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
  }, []);
  return (
    <DashboardLayout
      title="My applications"
      eyebrow="Keep every opportunity in view"
    >
      {message && <Notice message={message} type="success" />}
      {error && <Notice message={error} type="error" />}
      {loading ? (
        <Loading />
      ) : apps.length ? (
        <div className="panel">
          {apps.map((a) => (
            <div className="application-row" key={a.id}>
              <div>
                <h3>{a.job_title}</h3>
                <p>Applied {a.date_applied}</p>
              </div>
              <Status value={a.status} />
              {["pending", "reviewed", "shortlisted", "interview"].includes(
                a.status,
              ) && (
                <button
                  className="button button-light"
                  disabled={withdrawingId === a.id}
                  onClick={async () => {
                    setWithdrawingId(a.id);
                    setError("");
                    try {
                      const response = await api.post(`/applications/${a.id}/withdraw/`);
                      setApps((current) => current.map((item) =>
                        item.id === a.id ? response.data : item
                      ));
                      setMessage("Application withdrawn.");
                    } catch (requestError) {
                      setError(errorMessage(requestError));
                    } finally {
                      setWithdrawingId(null);
                    }
                  }}
                >
                  {withdrawingId === a.id ? "Withdrawing…" : "Withdraw"}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No applications yet"
          text="The right opportunity is out there."
          action={
            <Link className="button" to="/jobs">
              Browse jobs
            </Link>
          }
        />
      )}
    </DashboardLayout>
  );
}
export function SavedJobsPage() {
  const [jobs, setJobs] = useState([]),
    [loading, setLoading] = useState(true);
  const load = async () => {
    try {
      const saved = listData(await api.get("/saved-jobs/"));
      const details = await Promise.all(
        saved.map(async (item) => ({
          savedId: item.id,
          job: (await api.get(`/jobs/${item.job}/`)).data,
        })),
      );
      setJobs(details);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  return (
    <DashboardLayout
      title="Saved jobs"
      eyebrow="A shortlist for your next chapter"
    >
      {loading ? (
        <Loading />
      ) : jobs.length ? (
        <div className="job-list">
          {jobs.map(({ savedId, job }) => (
            <JobCard
              key={savedId}
              job={job}
              saved
              onSave={async () => {
                await api.delete(`/saved-jobs/${savedId}/`);
                load();
              }}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Nothing saved yet"
          text="Save roles that spark your curiosity and return to them when you're ready."
          action={
            <Link className="button" to="/jobs">
              Browse jobs
            </Link>
          }
        />
      )}
    </DashboardLayout>
  );
}

async function downloadResume(id, filename = "resume.pdf") {
  const response = await api.get(`/accounts/resumes/${id}/download/`, {
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
async function previewResume(id) {
  const previewWindow = window.open("about:blank", "_blank");
  if (!previewWindow) throw new Error("Allow pop-ups to preview this resume.");
  try {
    const response = await api.get(`/accounts/resumes/${id}/download/?inline=1`, { responseType: "blob" });
    const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
    previewWindow.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) { previewWindow.close(); throw error; }
}
export function ResumePage() {
  const [resumes, setResumes] = useState([]),
    [file, setFile] = useState(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [actionId, setActionId] = useState(null);
  const load = async () => {
    try {
      const response = await api.get("/accounts/resumes/");
      setResumes(listData(response));
      setError("");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  return (
    <DashboardLayout title="Resume management">
      <section className="panel resume-upload-panel" aria-labelledby="resume-upload-title">
        <div className="resume-section-heading">
          <span className="resume-heading-icon"><Upload aria-hidden="true" size={20} /></span>
          <div>
            <h2 id="resume-upload-title">Upload a resume</h2>
            <p className="muted">PDF files only, up to 10 MB. Mark one as primary when applying.</p>
          </div>
        </div>
        <form
          className="resume-upload-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!file) return;
            setBusy(true);
            setError("");
            setMessage("");
            const data = new FormData();
            data.append("file", file);
            data.append("title", file.name.replace(/\.pdf$/i, ""));
            try {
              await api.post("/accounts/resumes/", data);
              setFile(null);
              await load();
              setMessage("Resume uploaded successfully.");
            } catch (requestError) {
              setError(errorMessage(requestError));
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            className="resume-file-input"
            key={file ? "resume-selected" : "resume-empty"}
            type="file"
            accept=".pdf,application/pdf"
            aria-label="Choose a PDF resume"
            onChange={(e) => {
              const selected = e.target.files?.[0] || null;
              setError("");
              setMessage("");
              if (selected && ((selected.type && selected.type !== "application/pdf") || !selected.name.toLowerCase().endsWith(".pdf"))) {
                setError("Choose a PDF file.");
                setFile(null);
                return;
              }
              if (selected && selected.size > 10 * 1024 * 1024) {
                setError("Resume files must be 10 MB or smaller.");
                setFile(null);
                return;
              }
              setFile(selected);
            }}
          />
          {file && <span className="resume-selected-file" title={file.name}><FileText aria-hidden="true" size={17} />{file.name}</span>}
          <Button type="submit" disabled={!file || busy}>
            <Upload aria-hidden="true" size={17} />{busy ? "Uploading…" : "Upload resume"}
          </Button>
        </form>
        <Notice message={error} type="error" />
        <Notice message={message} type="success" />
      </section>
      <section className="panel resume-list-panel" aria-labelledby="resume-list-title">
        <div className="resume-list-heading">
          <div>
            <h2 id="resume-list-title">Your resumes</h2>
            <p className="muted">Manage the PDF files available with your applications.</p>
          </div>
          {!loading && <span className="resume-count">{resumes.length} {resumes.length === 1 ? "file" : "files"}</span>}
        </div>
        {loading ? <Loading label="Loading your resumes" /> : resumes.length ? (
          <div className="resume-list">
            {resumes.map((resume) => (
              <article className="resume-row" key={resume.id}>
                <span className="resume-file-icon"><FileText aria-hidden="true" size={21} /></span>
                <div className="resume-item-copy">
                  <strong className="resume-item-title" title={resume.title}>{resume.title}</strong>
                  <span className="resume-item-meta">{resume.is_primary ? "Primary resume" : "PDF document"}</span>
                </div>
                <div className="resume-item-actions">
                  <Button variant="light" size="sm" onClick={async () => {
                    setActionId(resume.id); setError("");
                    try { await previewResume(resume.id); }
                    catch (requestError) { setError(errorMessage(requestError)); }
                    finally { setActionId(null); }
                  }} disabled={actionId === resume.id}>
                    <Eye aria-hidden="true" size={16} />View
                  </Button>
                  <Button variant="light" size="sm" onClick={async () => {
                    setActionId(resume.id); setError("");
                    try { await downloadResume(resume.id, `${resume.title}.pdf`); }
                    catch (requestError) { setError(errorMessage(requestError)); }
                    finally { setActionId(null); }
                  }} disabled={actionId === resume.id}>
                    <Download aria-hidden="true" size={16} />Download
                  </Button>
                  <Button variant="danger" size="sm" onClick={async () => {
                    setActionId(resume.id); setError(""); setMessage("");
                    try {
                      await api.delete(`/accounts/resumes/${resume.id}/`);
                      setResumes((current) => current.filter((item) => item.id !== resume.id));
                      setMessage("Resume deleted.");
                    } catch (requestError) { setError(errorMessage(requestError)); }
                    finally { setActionId(null); }
                  }} disabled={actionId === resume.id}>
                    <Trash2 aria-hidden="true" size={16} />Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : <EmptyState title="No resumes yet" text="Upload a PDF resume to make it available when you apply for jobs." />}
      </section>
    </DashboardLayout>
  );
}

export function GenericRecords({ type }) {
  const config = {
    education: {
      title: "Education",
      endpoint: "/accounts/education/",
      fields: [
        ["institution", "Institution"],
        ["degree", "Degree"],
        ["field_of_study", "Field of study"],
        ["start_date", "Start date"],
        ["end_date", "End date"],
      ],
    },
    experience: {
      title: "Experience",
      endpoint: "/accounts/experience/",
      fields: [
        ["company_name", "Company"],
        ["job_title", "Job title"],
        ["location", "Location"],
        ["start_date", "Start date"],
        ["end_date", "End date"],
      ],
    },
  }[type];
  const [items, setItems] = useState([]),
    [form, setForm] = useState({}),
    [editing, setEditing] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const activeEndpoint = useRef(config.endpoint);
  useEffect(() => {
    activeEndpoint.current = config.endpoint;
    setItems([]); setForm({}); setEditing(null);
    let active = true;
    setBusy(true);
    api.get(config.endpoint)
      .then((response) => { if (active) setItems(listData(response)); })
      .catch((e) => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [config.endpoint]);
  return (
    <DashboardLayout title={config.title}>
      <div className="records-section">
      <section className="panel form-panel records-form-panel">
        <div className="records-form-heading">
          <span className="records-heading-mark"><Plus aria-hidden="true" size={18} /></span>
          <div>
            <p className="eyebrow">{config.title} details</p>
            <h2>{editing ? `Edit ${type}` : `Add ${type}`}</h2>
          </div>
        </div>
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            const requestEndpoint = config.endpoint;
            const requestId = editing;
            setError(""); setMessage("");
            try {
              const response = requestId
                ? await api.patch(`${requestEndpoint}${requestId}/`, form)
                : await api.post(requestEndpoint, form);
              if (activeEndpoint.current !== requestEndpoint) return;
              setItems((current) => editing
                ? current.map((item) => item.id === editing ? response.data : item)
                : [response.data, ...current]);
              setForm({}); setEditing(null);
              setMessage(editing ? "Record updated." : "Record added.");
            } catch (requestError) { setError(errorMessage(requestError)); }
          }}
        >
          <Notice message={error} type="error" />
          <Notice message={message} type="success" />
          {config.fields.map(([key, label]) => key.endsWith("_date") ? (
            key === "end_date" ? (
              <div className="record-end-row" key={key}>
                <RecordDateField
                  label={label}
                  value={form[key] || ""}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  min={form.start_date}
                  disabled={type === "experience" && Boolean(form.is_current)}
                />
                <Button className="record-submit" size="sm" disabled={busy}>
                  {editing && <Save aria-hidden="true" size={16} />}
                  {editing ? "Save changes" : "Add record"}
                </Button>
              </div>
            ) : (
              <RecordDateField
                key={key}
                label={label}
                value={form[key] || ""}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                required
              />
            )
          ) : (
            <Field
              key={key}
              label={label}
              value={form[key] || ""}
              onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              required={["institution", "degree", "company_name", "job_title"].includes(key)}
            />
          ))}
          {type === "experience" && <label className="checkbox-field">
            <input type="checkbox" checked={Boolean(form.is_current)} onChange={(e) => setForm({ ...form, is_current: e.target.checked, end_date: e.target.checked ? "" : form.end_date })} />
            I currently work here
          </label>}
        </form>
      </section>
      <section className="panel records-list-panel">
        <div className="records-list-heading">
          <div>
            <h2>Your {config.title.toLowerCase()}</h2>
          </div>
        </div>
        {busy && <Loading label={`Loading ${config.title.toLowerCase()}`} />}
        {error && <Notice message={error} type="error" />}
        {items.map((i) => (
          <article className="record-row" key={i.id}>
            <div className="record-detail">
              <strong>{i.degree || i.job_title}</strong>
              <small>{i.institution || i.company_name}{i.is_current ? " · Current" : ""}</small>
            </div>
            <div className="record-actions">
              <Button
                type="button"
                variant="light"
                size="sm"
                onClick={() => {
                  setEditing(i.id);
                  setForm(i);
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={async () => {
                  const requestEndpoint = config.endpoint;
                  try {
                    await api.delete(`${requestEndpoint}${i.id}/`);
                    if (activeEndpoint.current !== requestEndpoint) return;
                    setItems((current) => current.filter((row) => row.id !== i.id));
                    setMessage("Record deleted."); setError("");
                  } catch (requestError) { setError(errorMessage(requestError)); }
                }}
              >
                Delete
              </Button>
            </div>
          </article>
        ))}
        {!busy && !error && items.length === 0 && (
          <EmptyState title={`No ${config.title.toLowerCase()} added`} text={`Add your ${config.title.toLowerCase()} details above.`} />
        )}
      </section>
      </div>
    </DashboardLayout>
  );
}

function RecordDateField({ label, value, onChange, min, disabled, required }) {
  const inputRef = useRef(null);
  return (
    <div className="field record-date-field">
      <span>{label}</span>
      <span className={`record-date-control ${disabled ? "is-disabled" : ""}`}>
        <input ref={inputRef} type="date" aria-label={label} value={value} onChange={onChange}
          min={min} disabled={disabled} required={required} />
        <button type="button" aria-label={`Open ${label} calendar`} disabled={disabled}
          onClick={() => {
            try { inputRef.current?.showPicker?.(); }
            catch { inputRef.current?.focus(); }
          }}>
          <CalendarDays aria-hidden="true" size={18} />
        </button>
      </span>
    </div>
  );
}

export function JobForm({ edit = false }) {
  const { id } = useParams();
  const nav = useNavigate();
  const [form, setForm] = useState({
      title: "",
      company_name: "",
      description: "",
      location: "",
      salary: "",
      employment_type: "full_time",
      status: "active",
      skills: "",
    }),
    [error, setError] = useState("");
  useEffect(() => {
    if (edit) api.get(`/jobs/${id}/`).then((r) => setForm(r.data));
  }, [edit, id]);
  return (
    <DashboardLayout title={edit ? "Edit job" : "Post a job"}>
      <div className="panel form-panel">
        <Notice message={error} type="error" />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              if (edit) await api.patch(`/jobs/${id}/`, form);
              else await api.post("/jobs/", form);
              nav("/manage-jobs");
            } catch (x) {
              setError(errorMessage(x));
            }
          }}
        >
          <div className="form-grid">
            {[
              ["title", "Job title"],
              ["company_name", "Company name"],
              ["location", "Location"],
              ["salary", "Salary"],
              ["skills", "Skills (comma separated)"],
            ].map(([k, l]) => (
              <Field
                key={k}
                label={l}
                value={form[k] || ""}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                required
              />
            ))}
            <label className="field">
              <span>Employment type</span>
              <select
                value={form.employment_type}
                onChange={(e) =>
                  setForm({ ...form, employment_type: e.target.value })
                }
              >
                <option value="full_time">Full time</option>
                <option value="part_time">Part time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </label>
            {edit && (
              <label className="field">
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
            )}
          </div>
          <label className="field">
            <span>Description</span>
            <textarea
              rows="8"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              required
            />
          </label>
          <button className="button">
            {edit ? "Save changes" : "Publish role"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function ManageJobs() {
  const [jobs, setJobs] = useState([]);
  const nav = useNavigate();
  const load = () => api.get("/jobs/?mine=true").then((r) => setJobs(listData(r)));
  useEffect(() => {
    load();
  }, []);
  return (
    <DashboardLayout title="Manage jobs">
      <div className="panel-heading">
        <h2>Your roles</h2>
        <Link className="button" to="/post-job">
          Post a job
        </Link>
      </div>
      <div className="panel">
        {jobs.map((j) => (
          <div className="manage-job-row" key={j.id}>
            <div className="manage-job-title">
              <h3>{j.title}</h3>
              <p>
                {j.company_name} - {j.location}
              </p>
            </div>
            <div className="manage-job-status"><Status value={j.status} /></div>
            <button
              className="button button-light"
              onClick={() => nav(`/edit-job/${j.id}`)}
            >
              Edit
            </button>
            <button
              className="button button-danger"
              onClick={async () => {
                await api.delete(`/jobs/${j.id}/`);
                load();
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
export function Applicants() {
  const [apps, setApps] = useState([]),
    [search, setSearch] = useState(""),
    [message, setMessage] = useState("");
  const load = () =>
    api
      .get("/applications/", { params: { search } })
      .then((r) => setApps(listData(r)));
  useEffect(() => {
    load();
  }, []);
  const updateStatus = async (a, status) => {
    try {
      const response = await api.patch(`/applications/${a.id}/`, { status });
      setApps((current) => current.map((item) =>
        item.id === a.id ? response.data : item
      ));
      setMessage("Application status updated.");
    } catch (error) {
      setMessage(errorMessage(error));
    }
  };
  return (
    <DashboardLayout title="Applicants">
      <div className="panel">
        <SearchBar
          value={search}
          onChange={setSearch}
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        />
        {message && (
          <Notice
            message={message}
            type={message.includes("updated") ? "success" : "error"}
          />
        )}{" "}
        {apps.map((a) => (
          <div className="application-row applicant-list-row" key={a.id}>
            <div className="applicant-list-copy">
              <h3>{a.applicant_name || a.applicant_username}</h3>
              <p>{a.job_title}</p>
              <small>{a.resume_title ? `Applied resume: ${a.resume_title}` : "No resume attached"}</small>
            </div>
            <Status value={a.status} />
            <label className="applicant-status-control">
              <span className="sr-only">Update {a.applicant_username} status</span>
              <select
              aria-label={`Update ${a.applicant_username} status`}
              className="applicant-status-select"
              value={a.status}
              disabled={a.status === "withdrawn"}
              onChange={(e) => updateStatus(a, e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="interview">Interview</option>
              <option value="selected">Selected</option>
              <option value="rejected">Rejected</option>
              {a.status === "withdrawn" && <option value="withdrawn">Withdrawn</option>}
            </select>
              <ChevronDown aria-hidden="true" size={16} />
            </label>
            <Link className="button button-light" to={`/applicants/${a.id}`}>
              View applicant
            </Link>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
export function ApplicantDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get(`/applications/${id}/applicant/`)
      .then((r) => { if (active) setData(r.data); })
      .catch((requestError) => { if (active) setError(errorMessage(requestError)); });
    return () => { active = false; };
  }, [id]);
  if (error)
    return (
      <DashboardLayout title="Applicant">
        <Notice message={error} type="error" />
      </DashboardLayout>
    );
  if (!data)
    return (
      <DashboardLayout title="Applicant">
        <Loading />
      </DashboardLayout>
    );
  return (
    <DashboardLayout title={data.user.username} eyebrow="Applicant profile">
      <div className="profile-cover">
        <div className="avatar large">
          {data.user.username[0].toUpperCase()}
        </div>
        <h2>{data.headline || "Job seeker"}</h2>
        <p>{data.location}</p>
        {data.application && (
          <div className="applicant-application-context">
            <span>Applied for <strong>{data.application.job_title}</strong></span>
            <Status value={data.application.status} />
          </div>
        )}
      </div>
      <div className="dashboard-grid">
        <div className="panel">
          <h2>About</h2>
          <p>{data.summary || "No summary provided."}</p>
          <h2>Experience</h2>
          {data.experience?.map((x) => (
            <div className="list-row" key={x.id}>
              <strong>{x.job_title}</strong>
              <span>{x.company_name}</span>
            </div>
          ))}
        </div>
        <div className="panel">
          <h2>Resume used for this application</h2>
          {data.application?.applied_resume ? (
            <div className="resume-review-row applied-resume-card" key={data.application.applied_resume.id}>
              <span className="resume-file-icon"><FileText aria-hidden="true" size={20} /></span>
              <div className="applied-resume-copy">
                <strong className="resume-filename" title={data.application.applied_resume.title}>{data.application.applied_resume.title}</strong>
                <small>{data.application.applied_resume.file_name || "PDF document"}</small>
              </div>
              <div className="resume-actions">
                <button className="button button-light button-small" onClick={() => previewResume(data.application.applied_resume.id).catch((e) => window.alert(errorMessage(e)))}>Preview</button>
                <button className="button button-small" onClick={() => downloadResume(data.application.applied_resume.id, data.application.applied_resume.file_name || `${data.application.applied_resume.title}.pdf`)}>Download</button>
              </div>
            </div>
          ) : (
            <p className="muted applied-resume-empty">No resume was attached to this application.</p>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
export function ApplyPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [resumes, setResumes] = useState([]),
    [form, setForm] = useState({ job: id, resume: "", cover_letter: "" }),
    [upload, setUpload] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/accounts/resumes/").then((r) => { if (active) setResumes(listData(r)); })
      .catch((e) => { if (active) setError(errorMessage(e)); });
    return () => { active = false; };
  }, [id]);
  return (
    <DashboardLayout title="Apply for this role">
      <div className="panel form-panel">
        <Notice message={error} type="error" />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setError("");
            try {
              let resumeId = form.resume || null;
              if (upload) {
                const body = new FormData();
                body.append("title", upload.name.replace(/\.pdf$/i, "") || "Resume");
                body.append("file", upload);
                const uploaded = await api.post("/accounts/resumes/", body);
                resumeId = uploaded.data.id;
              }
              await api.post("/applications/", { ...form, resume: resumeId });
              nav("/applications");
            } catch (x) {
              setError(errorMessage(x));
            } finally { setBusy(false); }
          }}
        >
          <label className="field">
            <span>Resume</span>
            <select
              value={form.resume}
              onChange={(e) => { setForm({ ...form, resume: e.target.value }); setUpload(null); }}
            >
              <option value="">No saved resume</option>
              {resumes.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Or upload a PDF resume (optional, max 10 MB)</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const selected = e.target.files?.[0] || null;
                setError("");
                if (selected && ((selected.type && selected.type !== "application/pdf") || !selected.name.toLowerCase().endsWith(".pdf"))) {
                  setError("Choose a PDF resume."); e.target.value = ""; setUpload(null); return;
                }
                if (selected && selected.size > 10 * 1024 * 1024) {
                  setError("Resume files must be 10 MB or smaller."); e.target.value = ""; setUpload(null); return;
                }
                setUpload(selected); if (selected) setForm((current) => ({ ...current, resume: "" }));
              }}
            />
          </label>
          <label className="field">
            <span>Cover letter</span>
            <textarea
              rows="10"
              value={form.cover_letter}
              onChange={(e) =>
                setForm({ ...form, cover_letter: e.target.value })
              }
              placeholder="Tell the employer why this role is a strong fit."
            />
          </label>
          <button className="button" disabled={busy || Boolean(error)}>{busy ? "Submitting..." : "Submit application"}</button>
        </form>
      </div>
    </DashboardLayout>
  );
}
export function StaticPage({ title, children }) {
  return (
    <main className="static-page">
      <p className="eyebrow">Northstar Jobs</p>
      <h1>{title}</h1>
      <div className="prose-card">{children}</div>
    </main>
  );
}
