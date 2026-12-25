import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../../api";
import { useAuth } from "../../auth";
import { Loading, Notice } from "../../components";

export default function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null),
    [loading, setLoading] = useState(true),
    [message, setMessage] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/jobs/${id}/`)
      .then((response) => { if (active) setJob(response.data); })
      .catch((error) => { if (active) setMessage(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <Loading />;
  if (!job) {
    return (
      <div className="content-width">
        <Notice message={message || "Job not found"} type="error" />
      </div>
    );
  }

  return (
    <main className="public-page">
      <div className="detail-hero">
        <Link to="/jobs" className="back-link">Back to all jobs</Link>
        <div className="company-logo large">{job.company_name?.[0] || "J"}</div>
        <p className="eyebrow">{job.company_name}</p>
        <h1>{job.title}</h1>
        <div className="job-meta">
          <span>Location: {job.location}</span>
          <span>Type: {job.employment_type?.replaceAll("_", " ")}</span>
          <span>Salary: {Number(job.salary).toLocaleString("en-IN")}</span>
        </div>
      </div>
      <div className="detail-grid">
        <article className="prose-card">
          <h2>About the role</h2>
          <p>{job.description}</p>
          <h3>What you'll bring</h3>
          <div className="tag-row">
            {job.skills?.split(",").map((skill) => (
              <span className="tag" key={skill}>{skill.trim()}</span>
            ))}
          </div>
        </article>
        <aside className="apply-card">
          <h3>Interested in this role?</h3>
          <p>Take the next step and let the team know you're interested.</p>
          {user?.role === "seeker" ? (
            <Link className="button full" to={`/apply/${job.id}`}>Apply now</Link>
          ) : user?.role === "employer" ? (
            <p className="apply-notice">Applications are available to job seekers.</p>
          ) : (
            <button className="button full" onClick={() => navigate("/login", {
              state: { from: { pathname: `/apply/${job.id}` } },
            })}>Sign in to apply</button>
          )}
          <small>Posted {job.date_posted}</small>
        </aside>
      </div>
    </main>
  );
}
