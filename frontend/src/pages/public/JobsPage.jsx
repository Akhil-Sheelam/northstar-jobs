import { useEffect, useState } from "react";
import { api, errorMessage, listData } from "../../api";
import { useAuth } from "../../auth";
import { EmptyState, JobCard, Loading, Notice, Pagination, SearchBar } from "../../components";

export default function JobsPage() {
  const [jobs, setJobs] = useState([]),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [meta, setMeta] = useState({}),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [savedIds, setSavedIds] = useState(new Set());
  const { user } = useAuth();
  const load = async (p = page, q = query) => {
    setLoading(true);
    try {
      const response = await api.get("/jobs/", {
        params: { search: q, page: p, ordering: "-date_posted" },
      });
      setJobs(listData(response));
      setMeta(response.data);
      setError("");
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load(1, "");
    if (user?.role === "seeker") {
      api.get("/saved-jobs/")
        .then((response) => setSavedIds(new Set(listData(response).map((item) => item.job))))
        .catch((requestError) => setError(errorMessage(requestError)));
    }
  }, [user?.role]);

  const toggleSave = async (job) => {
    try {
      if (savedIds.has(job.id)) {
        const response = await api.get("/saved-jobs/");
        const saved = listData(response).find((item) => item.job === job.id);
        if (saved) await api.delete(`/saved-jobs/${saved.id}/`);
        setSavedIds((current) => {
          const next = new Set(current);
          next.delete(job.id);
          return next;
        });
      } else {
        await api.post("/saved-jobs/", { job: job.id });
        setSavedIds((current) => new Set(current).add(job.id));
      }
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  return (
    <main className="public-page">
      <div className="jobs-hero">
        <p className="eyebrow">Open opportunities</p>
        <h1>Find work worth doing.</h1>
        <p>Search roles from teams with a point of view.</p>
        <SearchBar value={query} onChange={setQuery} onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          load(1, query);
        }} />
      </div>
      <div className="content-width">
        <div className="section-toolbar">
          <strong>{meta.count ?? jobs.length} roles to explore</strong>
          <select aria-label="Sort jobs" onChange={() => load(1, query)}>
            <option>Most recent</option>
          </select>
        </div>
        {error && <Notice message={error} type="error" />}
        {loading ? <Loading label="Finding your next role" /> : jobs.length ? (
          <div className="job-list">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} saved={savedIds.has(job.id)}
                onSave={user?.role === "seeker" ? toggleSave : null} />
            ))}
          </div>
        ) : <EmptyState title="No roles found" text="Try a broader search or check back soon." />}
        <Pagination page={page} hasNext={Boolean(meta.next)} onPage={(nextPage) => {
          setPage(nextPage);
          load(nextPage, query);
        }} />
      </div>
    </main>
  );
}
