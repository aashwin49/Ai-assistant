const fs = require("fs");
const { GoogleGenAI } = require("@google/genai");
const chromium = require('@sparticuz/chromium');
const puppeteer = require('puppeteer-core');

const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_GENAI_API_KEY,
});

const interviewReportSchema = {
  type: "object",
  required: [
    "title",
    "matchScore",
    "technicalQuestions",
    "behavioralQuestions",
    "skillGaps",
    "preparationPlan",
  ],
  properties: {
    title: {
      type: "string",
      description: "The title of the job for which the interview report is generated",
    },
    matchScore: {
      type: "number",
      minimum: 0,
      maximum: 100,
    },
    technicalQuestions: {
      type: "array",
      minItems: 5,
      maxItems: 5,
      items: {
        type: "object",
        required: ["question", "intention", "answer"],
        properties: {
          question: { type: "string" },
          intention: { type: "string" },
          answer: { type: "string" },
        },
      },
    },
    behavioralQuestions: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        required: ["question", "intention", "answer"],
        properties: {
          question: { type: "string" },
          intention: { type: "string" },
          answer: { type: "string" },
        },
      },
    },
    skillGaps: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        required: ["skill", "severity"],
        properties: {
          skill: { type: "string" },
          severity: { type: "string", enum: ["low", "medium", "high"] },
        },
      },
    },
    preparationPlan: {
      type: "array",
      minItems: 7,
      maxItems: 7,
      items: {
        type: "object",
        required: ["day", "focus", "tasks"],
        properties: {
          day: { type: "number" },
          focus: { type: "string" },
          tasks: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
    },
  },
};

const resumePdfSchema = {
  type: "object",
  required: ["html"],
  properties: {
    html: {
      type: "string",
      description: "Complete HTML content for a polished, printable resume PDF.",
    },
  },
};

const parseArrayItems = (arr) =>
  (arr || []).map((item) => {
    if (typeof item !== "string") return item;

    const cleaned = item
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .replace(/^`/, "")
      .replace(/`$/, "");

    try {
      return JSON.parse(cleaned);
    } catch {
      return item;
    }
  });

const normalizeObjectItems = (arr) =>
  parseArrayItems(Array.isArray(arr) ? arr : Object.values(arr || {})).filter(
    (item) => item && typeof item === "object" && !Array.isArray(item)
  );

const ALLOWED_SEVERITIES = new Set(["low", "medium", "high"]);

const stripJsonCodeFences = (rawText) =>
  String(rawText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

async function generateInterviewReport(resume, selfDescription, jobDescription) {
  const prompt = `Generate an interview report for the candidate based on the following information:
Resume: ${resume || "Not provided"}
Self Description: ${selfDescription || "Not provided"}
Job Description: ${jobDescription}

Return ONLY these exact fields:
title, matchScore, technicalQuestions, behavioralQuestions, skillGaps, preparationPlan.

technicalQuestions: exactly 5 objects with question, intention, answer.
behavioralQuestions: exactly 3 objects with question, intention, answer.
skillGaps: exactly 3 objects with skill and severity. severity must be one of: low, medium, high.
preparationPlan: exactly 7 objects. day must be a number from 1 to 7, focus must be string, tasks must be array of strings.
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: interviewReportSchema,
    },
  });

  if (!response?.text) {
    throw new Error("AI response was empty.");
  }

  const parsed = JSON.parse(stripJsonCodeFences(response.text));

  const rawScore = Number(String(parsed.matchScore ?? 0).replace("%", "").trim());
  parsed.matchScore = Number.isFinite(rawScore)
    ? Math.min(100, Math.max(0, Math.round(rawScore)))
    : 0;

  parsed.title = typeof parsed.title === "string" && parsed.title.trim()
    ? parsed.title.trim()
    : "Interview Report";

  parsed.technicalQuestions = normalizeObjectItems(parsed.technicalQuestions).filter(
    (q) => q.question && q.intention && q.answer
  );
  parsed.behavioralQuestions = normalizeObjectItems(parsed.behavioralQuestions).filter(
    (q) => q.question && q.intention && q.answer
  );
  parsed.preparationPlan = normalizeObjectItems(parsed.preparationPlan)
    .filter((p) => p.focus)
    .map((p, idx) => ({
      day: Number.isFinite(Number(p.day)) ? Number(p.day) : idx + 1,
      focus: String(p.focus),
      tasks: Array.isArray(p.tasks) ? p.tasks.map(String).filter(Boolean) : [],
    }));
  parsed.skillGaps = normalizeObjectItems(parsed.skillGaps)
    .filter((gap) => gap.skill)
    .map((gap) => {
      const normalizedSeverity = String(gap.severity || "medium").trim().toLowerCase();
      return {
        skill: String(gap.skill),
        severity: ALLOWED_SEVERITIES.has(normalizedSeverity) ? normalizedSeverity : "medium",
      };
    });

  return parsed;
}

const LOCAL_CHROME_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);

async function getPuppeteerLaunchOptions() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return {
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      headless: true,
    };
  }

  // @sparticuz/chromium ships a Linux binary that throws ENOEXEC on macOS/Windows local dev.
  if (process.platform !== "linux") {
    const localExecutable = LOCAL_CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
    if (localExecutable) {
      return {
        executablePath: localExecutable,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
        headless: true,
      };
    }
  }

  return {
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
  };
}

async function generatePdfFromHtml(htmlContent) {
  let browser;

  try {
    const launchOptions = await getPuppeteerLaunchOptions();
    browser = await puppeteer.launch(launchOptions);

    const page = await browser.newPage();

    await page.setJavaScriptEnabled(false);
    await page.setContent(htmlContent, { waitUntil: "load", timeout: 30000 });

    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "18mm",
        right: "16mm",
        bottom: "18mm",
        left: "16mm",
      },
    });

    return Buffer.from(pdfBytes);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function generateResumePdf({ resume, selfDescription, jobDescription }) {
  const prompt = `Generate a resume for the candidate based on the following information:
Resume: ${resume || "Not provided"}
Self Description: ${selfDescription || "Not provided"}
Job Description: ${jobDescription}
The response must be a JSON object with a single field named "html".
The html value must be a complete HTML document with inline CSS, professional resume formatting, and no external assets.
The resume should be tailored to the job description, highlighting relevant skills and experiences. The HTML should be suitable for generating a polished, printable PDF resume.
The content of the reumse should not sound like it is generated by AI. It should be human-like, professional, and personalized to the candidate's profile and the job description.
You can highlight the content using some colors or different font styles, but keep it professional. Avoid using any external CSS or JS files. The HTML should be self-contained and ready for PDF generation.
The content should be ATS friendly, ensuring that it can be easily parsed by Applicant Tracking Systems. Use standard HTML tags and avoid complex structures that may hinder ATS parsing.
The resume should not be lengthy. It should be concise, ideally fitting within 1-2 pages, focusing on the most relevant information for the job application.
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: resumePdfSchema,
    },
  });

  const jsonContent = JSON.parse(response.text);

  if (!jsonContent.html) {
    throw new Error("AI response did not include resume HTML.");
  }

  return generatePdfFromHtml(jsonContent.html);
}

module.exports = { generateInterviewReport, generateResumePdf, generatePdfFromHtml };
