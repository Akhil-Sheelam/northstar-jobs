import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuth } from "../auth";
import EducationPage from "../pages/seeker/Education";
import ExperiencePage from "../pages/seeker/Experience";
import { ApplicationsPage, ProfilePage, ResumePage } from "../pages";
import { api } from "../api";

vi.mock("../auth", () => ({ useAuth: vi.fn() }));
vi.mock("../api", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  errorMessage: (error) => error?.message || "Request failed",
  listData: (response) => response.data?.results ?? response.data ?? [],
}));

beforeEach(() => {
  useAuth.mockReturnValue({ user: { username: "seeker", role: "seeker" } });
});
afterEach(() => cleanup());

describe("seeker education and experience records", () => {
  it("updates the application card to Withdrawn immediately after a successful withdrawal", async () => {
    api.get.mockResolvedValueOnce({ data: [{
      id: 31, job_title: "Product Designer", date_applied: "2026-12-20", status: "pending",
    }] });
    api.post.mockResolvedValueOnce({ data: {
      id: 31, job_title: "Product Designer", date_applied: "2026-12-20", status: "withdrawn",
    } });
    render(<MemoryRouter><ApplicationsPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText("withdrawn")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("loads Education from its own endpoint and updates the list after adding", async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    api.post.mockResolvedValueOnce({ data: { id: 1, institution: "Example University", degree: "BSc", start_date: "2022-01-01" } });
    render(<MemoryRouter><EducationPage /></MemoryRouter>);

    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/accounts/education/"));
    fireEvent.change(screen.getByLabelText("Institution"), { target: { value: "Example University" } });
    fireEvent.change(screen.getByLabelText("Degree"), { target: { value: "BSc" } });
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2022-01-01" } });
    expect(screen.getByRole("button", { name: "Open Start date calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add record" }));

    expect(await screen.findByText("Example University")).toBeTruthy();
    expect(screen.queryByText("1 record")).toBeNull();
    expect(api.post).toHaveBeenCalledWith("/accounts/education/", {
      institution: "Example University", degree: "BSc", start_date: "2022-01-01",
    });
  });

  it("loads Experience only from its endpoint and does not show Education data", async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 9, company_name: "Example Labs", job_title: "Engineer", start_date: "2023-01-01", is_current: true }] });
    render(<MemoryRouter><ExperiencePage /></MemoryRouter>);

    expect(await screen.findByText(/Example Labs/)).toBeTruthy();
    expect(screen.queryByText("Example University")).toBeNull();
    expect(screen.getByRole("button", { name: "Open Start date calendar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("button", { name: "Open End date calendar" }).disabled).toBe(true);
    expect(api.get).toHaveBeenCalledWith("/accounts/experience/");
  });
});

describe("seeker profile phone field", () => {
  it("keeps phone as a normal editable field without OTP controls", async () => {
    api.get.mockResolvedValueOnce({ data: { phone: "+919876543210", phone_verified: false } });
    api.patch.mockResolvedValueOnce({ data: { phone: "+919812345678", phone_verified: false } });
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);

    const phone = await screen.findByLabelText("Phone");
    expect(phone.getAttribute("type")).toBe("tel");
    expect(screen.queryByText(/sms code|phone verification|send sms code|verify phone/i)).toBeNull();
    fireEvent.change(phone, { target: { value: "+919812345678" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith(
      "/accounts/seeker-profile/",
      expect.objectContaining({ phone: "+919812345678" }),
    ));
  });
});

describe("resume management section", () => {
  it("opens the selected resume through the inline PDF endpoint", async () => {
    const previewTab = { location: { href: "about:blank" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(previewTab);
    const createObjectUrlDescriptor = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(() => "blob:resume-preview"),
    });
    api.get
      .mockResolvedValueOnce({ data: [{ id: 15, title: "Portfolio", is_primary: false }] })
      .mockResolvedValueOnce({ data: new Blob(["%PDF-1.7"], { type: "application/pdf" }) });
    render(<MemoryRouter><ResumePage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith(
      "/accounts/resumes/15/download/?inline=1",
      { responseType: "blob" },
    ));
    expect(previewTab.location.href).toBe("blob:resume-preview");
    if (createObjectUrlDescriptor) Object.defineProperty(URL, "createObjectURL", createObjectUrlDescriptor);
    else delete URL.createObjectURL;
  });

  it("shows resume actions and removes a deleted resume immediately", async () => {
    api.get.mockResolvedValueOnce({ data: [{ id: 12, title: "Product Designer Resume", is_primary: true }] });
    api.delete.mockResolvedValueOnce({ status: 204 });
    render(<MemoryRouter><ResumePage /></MemoryRouter>);

    expect(await screen.findByText("Product Designer Resume")).toBeTruthy();
    expect(screen.getByText("Primary resume")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/accounts/resumes/12/"));
    await waitFor(() => expect(screen.queryByText("Product Designer Resume")).toBeNull());
  });
});
