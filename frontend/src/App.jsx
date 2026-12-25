import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth";
import { Footer, Navbar, ProtectedRoute } from "./components";
import {
  ApplicantDetails,
  Applicants,
  JobForm,
  ManageJobs,
  ProfilePage as EmployerProfilePage,
} from "./pages/employer";
import {
  ApplicationsPage,
  ApplyPage,
  Dashboard as SeekerDashboard,
  EducationPage,
  ExperiencePage,
  ProfilePage as SeekerProfilePage,
  ResumePage,
  SavedJobsPage,
} from "./pages/seeker";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import {
  Login,
  Register,
  StaticPage,
} from "./pages";
import Home from "./pages/public/Home";
import JobsPage from "./pages/public/JobsPage";
import JobDetails from "./pages/public/JobDetails";
import "./styles.css";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/about"
            element={
              <StaticPage title="Work is personal.">
                <p>
                  Northstar exists to make job discovery feel more human, clear,
                  and useful. We help people find teams where their strengths
                  can become meaningful momentum.
                </p>
              </StaticPage>
            }
          />
          <Route
            path="/contact"
            element={
              <StaticPage title="Let’s talk.">
                <p>
                  Have a question about a role or your employer workspace? Email
                  hello@northstarjobs.example and our team will get back to you.
                </p>
              </StaticPage>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <SeekerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <SeekerProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company-profile"
            element={
              <ProtectedRoute roles={["employer"]}>
                <EmployerProfilePage company />
              </ProtectedRoute>
            }
          />
          <Route
            path="/resumes"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <ResumePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/education"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <EducationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/experience"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <ExperiencePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <ApplicationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/apply/:id"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <ApplyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/saved-jobs"
            element={
              <ProtectedRoute roles={["seeker"]}>
                <SavedJobsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/post-job"
            element={
              <ProtectedRoute roles={["employer"]}>
                <JobForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit-job/:id"
            element={
              <ProtectedRoute roles={["employer"]}>
                <JobForm edit />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manage-jobs"
            element={
              <ProtectedRoute roles={["employer"]}>
                <ManageJobs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicants"
            element={
              <ProtectedRoute roles={["employer"]}>
                <Applicants />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applicants/:id"
            element={
              <ProtectedRoute roles={["employer"]}>
                <ApplicantDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              <StaticPage title="Page not found">
                <p>That page has moved. Let’s get you back on track.</p>
              </StaticPage>
            }
          />
        </Routes>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
  );
}
