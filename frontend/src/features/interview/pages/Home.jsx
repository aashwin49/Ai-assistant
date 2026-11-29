import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../style/home.scss";
import { useInterview } from "../hooks/useinterview";
import { useAuth } from "../../auth/hooks/useAuth";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

const FOOTER_MODAL_CONTENT = {
  privacy: {
    title: "Privacy Policy",
    body: "Uploaded resumes, self-descriptions, and job descriptions are used solely to generate your personalized interview plan and tailored resume PDF. We do not sell or share your personal data with third parties.",
  },
  terms: {
    title: "Terms of Service",
    body: "CareerLens AI provides AI-generated interview preparation guidance and resume drafts. Review all generated materials before submitting them to employers.",
  },
  help: {
    title: "Help Center",
    body: "Paste the full job description on the left, then upload a PDF or DOCX resume (up to 5MB) or write a quick self-description on the right. Click Generate My Interview Strategy to view tailored questions, skill gaps, a 7-day plan, and download an ATS-friendly resume PDF.",
  },
};

const formatReportDate = (dateValue) => {
  if (!dateValue) return "Recently created";

  const reportDate = new Date(dateValue);
  if (Number.isNaN(reportDate.getTime())) return "Recently created";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(reportDate);
};

const getScoreClassName = (score) => {
  if (score >= 80) return "report-card__score report-card__score--strong";
  if (score >= 60) return "report-card__score report-card__score--good";
  return "report-card__score report-card__score--focus";
};

const validateResumeFile = (file) => {
  if (!file) return "";
  const lowerName = (file.name || "").toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return "Unsupported file format. Please upload a PDF or DOCX file.";
  }
  if (file.size > MAX_RESUME_BYTES) {
    return "Resume file exceeds the 5MB limit. Please upload a smaller file.";
  }
  return "";
};

const Home = () => {
  const [jobDescription, setJobDescription] = useState("");
  const [selfDescription, setSelfDescription] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeInfoModal, setActiveInfoModal] = useState(null);

  const resumeInputRef = useRef(null);
  const navigate = useNavigate();
  const { loading: reportsLoading, reports, generateReport } = useInterview();
  const { user, handleLogout } = useAuth();

  const recentReports = useMemo(() => {
    return Array.isArray(reports) ? reports.slice(0, 6) : [];
  }, [reports]);

  const totalReportsCount = Array.isArray(reports) ? reports.length : 0;

  const applySelectedFile = (file) => {
    setErrorMessage("");
    if (!file) {
      setResumeFile(null);
      return;
    }

    const fileError = validateResumeFile(file);
    if (fileError) {
      setErrorMessage(fileError);
      setResumeFile(null);
      if (resumeInputRef.current) {
        resumeInputRef.current.value = "";
      }
      return;
    }

    setResumeFile(file);
  };

  const handleResumeChange = (event) => {
    const file = event.target.files?.[0] || null;
    applySelectedFile(file);
  };

  const handleClearResume = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setResumeFile(null);
    if (resumeInputRef.current) {
      resumeInputRef.current.value = "";
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer?.files?.[0] || null;
    if (droppedFile) {
      applySelectedFile(droppedFile);
    }
  };

  const handleGenerateReport = async () => {
    setErrorMessage("");

    const trimmedJob = jobDescription.trim();
    const trimmedSelf = selfDescription.trim();

    if (!trimmedJob) {
      setErrorMessage("Please paste a target job description before generating your strategy.");
      return;
    }

    if (!resumeFile && !trimmedSelf) {
      setErrorMessage("Please upload a resume (PDF/DOCX) or enter a quick self-description.");
      return;
    }

    setIsGenerating(true);
    try {
      const data = await generateReport({
        jobDescription: trimmedJob,
        selfDescription: trimmedSelf,
        resumeFile,
      });

      if (data?._id) {
        navigate(`/interview/${data._id}`);
      } else {
        setErrorMessage("Report generated, but no report ID was returned.");
      }
    } catch (err) {
      setErrorMessage(err?.message || "Failed to generate interview report. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenReport = (reportId) => {
    if (reportId) {
      navigate(`/interview/${reportId}`);
    }
  };

  const onLogoutClick = async () => {
    await handleLogout();
    navigate("/login");
  };

  const activeModalData = activeInfoModal ? FOOTER_MODAL_CONTENT[activeInfoModal] : null;

  return (
    <main className="home">
      <header className="home-topbar">
        <div className="home-topbar__brand">
          <span className="home-topbar__dot" aria-hidden="true" />
          <strong>CareerLens AI</strong>
        </div>

        <div className="home-topbar__actions">
          {user?.username && (
            <span className="home-topbar__user">Signed in as {user.username}</span>
          )}
          <button type="button" className="logout-btn" onClick={onLogoutClick}>
            Logout
          </button>
        </div>
      </header>

      <section className="home__header">
        <h1>
          Create Your Custom{" "}
          <span>Interview Plan</span>
        </h1>

        <p>
          Let our AI analyze the job requirements and your unique profile to
          build a winning strategy.
        </p>
      </section>

      <section className="strategy-card">
        <div className="strategy-card__body">
          {/* LEFT PANEL */}
          <div className="strategy-card__panel strategy-card__panel--left">
            <div className="panel-heading">
              <div className="panel-heading__title">
                <span className="panel-heading__icon">▣</span>
                <h2>
                  <label htmlFor="jobDescription">Target Job Description</label>
                </h2>
              </div>

              <span className="tag tag--required">Required</span>
            </div>

            <div className="textarea-wrap textarea-wrap--job">
              <textarea
                id="jobDescription"
                name="jobDescription"
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
                maxLength={5000}
                placeholder={
                  "Paste the full job description here...\n\ne.g. 'Senior Frontend Engineer at Google requires\nproficiency in React, TypeScript, and large-scale system\ndesign...'"
                }
              />

              <span className="char-count">{jobDescription.length} / 5000 chars</span>
            </div>
          </div>

          {/* RIGHT PANEL */}
          <div className="strategy-card__panel strategy-card__panel--right">
            <div className="panel-heading panel-heading--profile">
              <div className="panel-heading__title">
                <span className="panel-heading__icon">♙</span>
                <h2>Your Profile</h2>
              </div>
            </div>

            <div className="field-block">
              <div className="field-block__header">
                <label className="field-label" htmlFor="resume">
                  Upload Resume
                </label>

                <span className="tag tag--best">Best Results</span>
              </div>

              <div
                className={
                  isDragging
                    ? "upload-box-wrap upload-box-wrap--dragging"
                    : "upload-box-wrap"
                }
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <label className="upload-box" htmlFor="resume">
                  <span className="upload-box__icon">↟</span>

                  <span className="upload-box__title">
                    {resumeFile?.name || "Click to upload or drag & drop"}
                  </span>

                  <span className="upload-box__sub">
                    PDF or DOCX (Max 5MB)
                  </span>
                </label>

                {resumeFile && (
                  <button
                    type="button"
                    className="upload-box__clear"
                    onClick={handleClearResume}
                  >
                    Remove file
                  </button>
                )}
              </div>

              <input
                ref={resumeInputRef}
                id="resume"
                name="resume"
                type="file"
                accept=".pdf,.docx"
                hidden
                onChange={handleResumeChange}
              />
            </div>

            <div className="or-divider">
              <span>OR</span>
            </div>

            <div className="field-block">
              <label className="field-label" htmlFor="selfDescription">
                Quick Self-Description
              </label>

              <div className="textarea-wrap textarea-wrap--self">
                <textarea
                  id="selfDescription"
                  name="selfDescription"
                  value={selfDescription}
                  onChange={(event) => setSelfDescription(event.target.value)}
                  placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
                />
              </div>
            </div>

            <div className="notice-box">
              <span className="notice-box__icon">i</span>

              <p>
                Either a <strong>Resume</strong> or a{" "}
                <strong>Self Description</strong> is required to generate a
                personalized plan.
              </p>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="home-error" role="alert">
            {errorMessage}
          </div>
        )}

        <div className="strategy-card__footer">
          <p>
            AI-Powered Strategy Generation <span>·</span> Approx 30s
          </p>

          <button
            type="button"
            className="generate-btn"
            onClick={handleGenerateReport}
            disabled={isGenerating}
          >
            <span>★</span>
            {isGenerating ? "Generating..." : "Generate My Interview Strategy"}
          </button>
        </div>
      </section>

      <section className="recent-reports" aria-labelledby="recent-reports-title">
        <div className="recent-reports__header">
          <div>
            <span className="recent-reports__eyebrow">Recent plans</span>
            <h2 id="recent-reports-title">Your Interview Plans</h2>
          </div>

          {totalReportsCount > 0 && (
            <span className="recent-reports__count">
              {totalReportsCount > recentReports.length
                ? `Showing ${recentReports.length} of ${totalReportsCount} saved`
                : `${totalReportsCount} saved`}
            </span>
          )}
        </div>

        {reportsLoading && !isGenerating && recentReports.length === 0 ? (
          <div className="recent-reports__empty">
            <strong>Loading your interview plans...</strong>
            <span>Fetching your saved reports.</span>
          </div>
        ) : recentReports.length > 0 ? (
          <div className="reports-list">
            {recentReports.map((report) => {
              const score = Number(report.matchScore ?? 0);

              return (
                <button
                  type="button"
                  className="report-card"
                  key={report._id}
                  onClick={() => handleOpenReport(report._id)}
                >
                  <span className={getScoreClassName(score)}>
                    {Number.isNaN(score) ? 0 : score}%
                  </span>

                  <span className="report-card__content">
                    <strong>{report.title || "Interview Plan"}</strong>
                    <span>{formatReportDate(report.createdAt)}</span>
                  </span>

                  <span className="report-card__arrow">›</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="recent-reports__empty">
            <strong>No interview plans yet</strong>
            <span>Generated reports will appear here for quick access.</span>
          </div>
        )}
      </section>

      <footer className="home__links">
        <button type="button" onClick={() => setActiveInfoModal("privacy")}>
          Privacy Policy
        </button>
        <button type="button" onClick={() => setActiveInfoModal("terms")}>
          Terms of Service
        </button>
        <button type="button" onClick={() => setActiveInfoModal("help")}>
          Help Center
        </button>
      </footer>

      {activeModalData && (
        <div
          className="info-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="info-modal-title"
          onClick={() => setActiveInfoModal(null)}
        >
          <div className="info-modal" onClick={(e) => e.stopPropagation()}>
            <h3 id="info-modal-title">{activeModalData.title}</h3>
            <p>{activeModalData.body}</p>
            <button
              type="button"
              className="button primary-button"
              onClick={() => setActiveInfoModal(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default Home;
