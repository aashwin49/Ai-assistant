import { useCallback, useContext, useEffect } from "react";
import { useParams } from "react-router-dom";
import { InterviewContext } from "../interviewContext";
import {
  getAllInterviewReports,
  getInterviewReportById,
  generateInterviewReport,
  generateResumePdf as generateResumePdfApi,
} from "../services/interview.api";

async function extractApiErrorMessage(error, fallbackMessage) {
  const responseData = error?.response?.data;
  if (responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return fallbackMessage;
    }
  }
  return responseData?.message || error?.message || fallbackMessage;
}

export const useInterview = () => {
  const context = useContext(InterviewContext);
  const { interviewId } = useParams();

  if (!context) {
    throw new Error("useInterview must be used within an InterviewProvider");
  }

  const { loading, setloading, report, setReport, reports, setReports } = context;

  const generateReport = useCallback(
    async ({ jobDescription, selfDescription, resumeFile }) => {
      setloading(true);
      try {
        const response = await generateInterviewReport({
          jobDescription,
          selfDescription,
          resumeFile,
        });
        const newReport = response?.interviewReport ?? null;
        setReport(newReport);
        if (newReport?._id) {
          setReports((prev) => [
            newReport,
            ...(Array.isArray(prev) ? prev.filter((r) => r._id !== newReport._id) : []),
          ]);
        }
        return newReport;
      } catch (error) {
        const message = await extractApiErrorMessage(
          error,
          "Failed to generate interview report."
        );
        throw new Error(message, { cause: error });
      } finally {
        setloading(false);
      }
    },
    [setReport, setReports, setloading]
  );

  const getReportById = useCallback(
    async (id) => {
      setloading(true);
      setReport(null);
      try {
        const response = await getInterviewReportById(id);
        setReport(response?.interviewReport ?? null);
        return response?.interviewReport ?? null;
      } catch {
        setReport(null);
        return null;
      } finally {
        setloading(false);
      }
    },
    [setReport, setloading]
  );

  const getAllReports = useCallback(async () => {
    setloading(true);
    try {
      const response = await getAllInterviewReports();
      const list = Array.isArray(response?.interviewReports)
        ? response.interviewReports
        : [];
      setReports(list);
      return list;
    } catch {
      return [];
    } finally {
      setloading(false);
    }
  }, [setReports, setloading]);

  // Do NOT toggle the page-level `loading` flag here; callers manage button-level downloading state.
  const generateResumePdf = useCallback(async (id, htmlContent) => {
    try {
      const pdfBlobData = await generateResumePdfApi(id, htmlContent);
      const url = window.URL.createObjectURL(
        new Blob([pdfBlobData], { type: "application/pdf" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `resume_${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      return true;
    } catch (error) {
      const message = await extractApiErrorMessage(
        error,
        "Failed to generate resume PDF. Please try again."
      );
      throw new Error(message, { cause: error });
    }
  }, []);

  useEffect(() => {
    if (interviewId && interviewId !== "undefined" && interviewId !== "null") {
      getReportById(interviewId);
    } else {
      getAllReports();
    }
  }, [interviewId, getAllReports, getReportById]);

  return {
    loading,
    report,
    reports,
    generateReport,
    getReportById,
    getAllReports,
    generateResumePdf,
  };
};
