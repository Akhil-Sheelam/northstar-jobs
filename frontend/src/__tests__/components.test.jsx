import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { JobCard, Navbar, ProtectedRoute } from "../components";

vi.mock("../auth", () => ({ useAuth: vi.fn() }));

afterEach(() => cleanup());

describe("shared role and navigation components", () => {
  it("shows employer navigation without Browse jobs and keeps About and Contact", () => {
    useAuth.mockReturnValue({ user: { role: "employer" }, logout: vi.fn() });
    render(<MemoryRouter><Navbar /></MemoryRouter>);

    expect(screen.queryByRole("link", { name: /browse jobs/i })).toBeNull();
    expect(screen.getByRole("link", { name: "About" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Contact" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Manage jobs" })).toBeTruthy();
  });

  it("preserves the protected destination when redirecting to login", () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    function LoginLocation() {
      const location = useLocation();
      return <output>{location.state?.from?.pathname}</output>;
    }
    render(
      <MemoryRouter initialEntries={["/apply/42"]}>
        <Routes>
          <Route path="/login" element={<LoginLocation />} />
          <Route path="/apply/:id" element={<ProtectedRoute roles={["seeker"]}><div>Apply</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("/apply/42")).toBeTruthy();
  });

  it("renders a job card and calls its save action with the selected job", () => {
    useAuth.mockReturnValue({ user: null });
    const job = { id: 17, title: "Backend Engineer", company_name: "Northstar", location: "Remote", employment_type: "full_time", salary: 125000, skills: "Python,Django" };
    const onSave = vi.fn();
    render(<MemoryRouter><JobCard job={job} onSave={onSave} saved={false} /></MemoryRouter>);

    expect(screen.getByRole("link", { name: "Backend Engineer" }).getAttribute("href")).toBe("/jobs/17");
    fireEvent.click(screen.getByRole("button"));
    expect(onSave).toHaveBeenCalledWith(job);
  });
});
