const path = require("path");
const zlib = require("zlib");
const mongoose = require("mongoose");
const pdfParse = require("pdf-parse");
const {
  generateInterviewReport,
  generateResumePdf,
  generatePdfFromHtml,
} = require("../services/ai.service");
const interviewReportModel = require("../models/interviewReport.model");
const { getCacheKey, getCachedResult, setCachedResult, getCachedBuffer, setCachedBuffer } = require("../utils/cache");

function decodeXmlEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractTextFromDocxBuffer(buffer) {
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error("Invalid DOCX file (missing ZIP directory).");
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  let offset = buffer.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < totalEntries && offset + 46 <= buffer.length; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break;

    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const fileName = buffer.toString("utf8", offset + 46, offset + 46 + fileNameLength);

    if (fileName === "word/document.xml") {
      if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
        throw new Error("Invalid DOCX local file header.");
      }
      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compressed = buffer.subarray(dataStart, dataStart + compressedSize);

      let xml = "";
      if (compressionMethod === 0) {
        xml = compressed.toString("utf8");
      } else if (compressionMethod === 8) {
        xml = zlib.inflateRawSync(compressed).toString("utf8");
      } else {
        throw new Error(`Unsupported DOCX compression method: ${compressionMethod}`);
      }

      const withBreaks = xml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<\/w:tr>/g, "\n")
        .replace(/<w:br[^>]*\/>/g, "\n")
        .replace(/<w:tab[^>]*\/>/g, "\t")
        .replace(/<[^>]+>/g, "");

      return decodeXmlEntities(withBreaks).replace(/\n{3,}/g, "\n\n").trim();
    }

    offset += 46 + fileNameLength + extraLength + commentLength;
  }

  throw new Error("DOCX file does not contain word/document.xml.");
}

async function extractResumeText(file) {
  if (!file) return "";

  const ext = path.extname(file.originalname || "").toLowerCase();
  const isDocx =
    ext === ".docx" ||
    file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (isDocx) {
    return extractTextFromDocxBuffer(file.buffer);
  }

  const parser = new pdfParse.PDFParse({ data: Uint8Array.from(file.buffer) });
  try {
    const resumeContent = await parser.getText();
    const rawText = resumeContent.Text || resumeContent.text || "";
    return rawText.replace(/\n*-- \d+ of \d+ --\n*/g, "\n").trim();
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function generateInterViewReportController(req, res) {
  try {
    const selfDescription = typeof req.body?.selfDescription === "string" ? req.body.selfDescription.trim() : "";
    const jobDescription = typeof req.body?.jobDescription === "string" ? req.body.jobDescription.trim() : "";

    if (!jobDescription) {
      return res.status(400).json({ message: "Job description is required." });
    }

    if (!req.file && !selfDescription) {
      return res.status(400).json({
        message: "Either a resume file or a self-description is required.",
      });
    }

    let resumeText = "";
    if (req.file) {
      try {
        resumeText = await extractResumeText(req.file);
      } catch (parseErr) {
        console.error("Resume parse error:", parseErr);
        return res.status(400).json({
          message: "Unable to read the uploaded resume file. Please upload a valid PDF or DOCX.",
        });
      }

      if (!resumeText && !selfDescription) {
        return res.status(400).json({
          message: "Could not extract text from the uploaded resume. Please upload a text-based PDF/DOCX or provide a self-description.",
        });
      }
    }

    const start = Date.now();
    const cacheKey = `interview:${getCacheKey(resumeText, selfDescription, jobDescription)}`;

    let interViewReportByAi = await getCachedResult(cacheKey);
    let cacheHit = true;

    if (!interViewReportByAi) {
      cacheHit = false;
      interViewReportByAi = await generateInterviewReport(resumeText, selfDescription, jobDescription);
      await setCachedResult(cacheKey, interViewReportByAi);
    }

    console.log(`[Cache ${cacheHit ? "HIT" : "MISS"}] Interview report response time: ${Date.now() - start}ms`);

    const interviewReport = await interviewReportModel.create({
      user: req.user.id,
      resumeText,
      selfDescription,
      jobDescription,
      title: interViewReportByAi.title || "Interview Report",
      matchScore: interViewReportByAi.matchScore,
      technicalQuestions: interViewReportByAi.technicalQuestions,
      behavioralQuestions: interViewReportByAi.behavioralQuestions,
      skillGaps: interViewReportByAi.skillGaps,
      prepPlan: interViewReportByAi.preparationPlan,
    });

    return res.status(201).json({
      message: "Interview report generated successfully.",
      interviewReport,
      cacheHit,
    });
  } catch (error) {
    console.error("Generate interview report error:", error);
    return res.status(500).json({ message: "Failed to generate interview report." });
  }
}

async function getInterviewReportController(req, res) {
  try {
    const { interviewId } = req.params;
    if (!mongoose.isValidObjectId(interviewId)) {
      return res.status(400).json({ message: "Invalid interview report ID." });
    }

    const userId = req.user?.id || req.user?._id;
    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: userId });
    if (!interviewReport) {
      return res.status(404).json({ message: "Interview report not found." });
    }
    return res.status(200).json({ message: "Interview report fetched successfully.", interviewReport });
  } catch (error) {
    console.error("Get interview report error:", error);
    return res.status(500).json({ message: "Failed to fetch interview report." });
  }
}

async function getAllInterviewReportsController(req, res) {
  try {
    const userId = req.user?.id || req.user?._id;
    const interviewReports = await interviewReportModel
      .find({ user: userId })
      .sort({ createdAt: -1 })
      .select("-resumeText -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -prepPlan");

    return res.status(200).json({ message: "Interview reports fetched successfully.", interviewReports });
  } catch (error) {
    console.error("Get all interview reports error:", error);
    return res.status(500).json({ message: "Failed to fetch interview reports." });
  }
}

async function generateResumePdfController(req, res) {
  try {
    const { interviewId } = req.params;
    const userId = req.user?.id || req.user?._id;

    // User-supplied raw HTML — no Gemini call happens here, so nothing to cache.
    if (typeof req.body?.html === "string" && req.body.html.trim()) {
      const pdfBuffer = await generatePdfFromHtml(req.body.html);
      res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=resume_${interviewId}.pdf`,
        "Content-Length": pdfBuffer.length,
      });
      return res.send(pdfBuffer);
    }

    if (!mongoose.isValidObjectId(interviewId)) {
      return res.status(400).json({ message: "Invalid interview report ID." });
    }

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: userId });

    if (!interviewReport) {
      return res.status(404).json({ message: "Interview report not found." });
    }

    const start = Date.now();
    const cacheKey = `resume-pdf:${getCacheKey(
      interviewReport.resumeText,
      interviewReport.selfDescription,
      interviewReport.jobDescription
    )}`;

    let pdfBuffer = await getCachedBuffer(cacheKey);
    let cacheHit = true;

    if (!pdfBuffer) {
      cacheHit = false;
      pdfBuffer = await generateResumePdf({
        resume: interviewReport.resumeText,
        selfDescription: interviewReport.selfDescription,
        jobDescription: interviewReport.jobDescription,
      });
      await setCachedBuffer(cacheKey, pdfBuffer);
    }

    console.log(`[Cache ${cacheHit ? "HIT" : "MISS"}] Resume PDF response time: ${Date.now() - start}ms`);

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=resume_${interviewId}.pdf`,
      "Content-Length": pdfBuffer.length,
      "X-Cache": cacheHit ? "HIT" : "MISS",
    });

    return res.send(pdfBuffer);
  } catch (error) {
    console.error("Generate resume PDF error:", error);
    return res.status(500).json({ message: "Failed to generate resume PDF." });
  }
}


module.exports = {
  generateInterViewReportController,
  getInterviewReportController,
  getAllInterviewReportsController,
  generateResumePdfController,
};
