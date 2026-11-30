# Brag Plan: CareerLens AI

## 9-Question Rubric
1. **What is the app?** CareerLens AI parses your resume and target job description to score your match, surface skill gaps, generate role-specific interview questions with a 7-day prep plan, and export a tailored ATS-optimized resume PDF.
2. **Most impressive claim:** Upload a resume + job description and get role-specific technical and behavioral questions, a match score, skill gaps, a 7-day roadmap, and a tailored ATS-optimized PDF resume—all in one place.
3. **Visual hook:** CareerLens AI's dark obsidian UI (`#070b13` / `#151b25`) with electric pink (`#ff006f`) accents, the circular green `Match Score` ring animating up, and severity-coded `Skill Gaps` pills.
4. **What should be shown from the actual UI?** Both the two-column `Create Your Custom Interview Plan` builder (`Home.jsx`) and the three-column `Interview` strategy dashboard (`Interview.jsx`).
5. **Shortest satisfying video:** 20 seconds across 4 tightly paced scenes.
6. **Tone:** Preset `polished`; creative direction: "sleek, confident, product-first launch film."
7. **Audio feel:** Steady, clean electronic/corporate bed (`happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` at 109.96 BPM) with sparse, warm, low-HF-risk UI clicks, drops, and a restrained final chime.
8. **Share caption draft:** Paste a job description, drop your resume, and CareerLens AI builds your match score, skill gaps, 7-day interview roadmap, and a tailored ATS resume PDF.
9. **User flow worth showing:** Paste job description + drop `alex_rivera_resume.pdf` (plausible fictional stand-in) → click `Generate My Interview Strategy` → inspect match score, skill gaps, technical/behavioral Q&A, 7-day roadmap, and click `Download Resume` for an ATS-ready PDF.

## What is this app?
CareerLens AI is a full-stack AI career platform that turns a resume and job description into a skill-gap analysis, role-specific interview prep, a 7-day roadmap, and a tailored ATS-optimized resume PDF.

## The angle
Skip generic interview prep lists—show the exact product workflow going from raw job description + resume to a scored, actionable interview strategy and tailored PDF in seconds.

## Hook (first 2-3 seconds)
On CareerLens AI's `#070b13` dark canvas with a soft `#ff006f` radial glow, a clean headline lands immediately: *"Stop guessing what interviewers will ask."*

## Key moments (the middle)
- The two-column **Strategy Builder**: fictional job description + `alex_rivera_resume.pdf` dropped into the dashed upload box, then clicking `Generate My Interview Strategy`.
- The three-column **Interview Strategy Dashboard**: `Match Score` conic ring sweeping to `86%` (`Strong match for this role`), severity-coded `Skill Gaps` pills, expandable `Technical Questions` (`Intention` + `Model Answer`) and `7-day Road Map`, plus clicking `Download Resume`.

## Outro / punchline
Clean lockup: **CareerLens AI** — *"Create Your Custom Interview Plan"* — `ai-assistant-iota-ten.vercel.app`.

## User flow worth showing
Upload `alex_rivera_resume.pdf` + paste target job description → click `Generate My Interview Strategy` → review `86% Match Score`, `Skill Gaps`, Q&As, and `7-day Road Map` → click `Download Resume`.

## Tone
- Preset: `polished`
- Creative direction: Sleek, confident, product-first launch film
- Interpretation: Fewer scenes (4), confident holds so every UI label is crisp and readable, subtle ease-out motion, restrained audio.

## Format: landscape — 1920x1080 (30fps)
## Duration: 20s

## Visual identity (from the project)
- Background: `#070b13` (radial top `#0b101b` → `#070b13`), Card `#151b25`, Dark Card `#121822`, Input `#22283a`
- Accent: `#ff006f` (and accessible `#d8005e` for WCAG AA small-text badges/buttons)
- Text: `#f3f6fb` (main), `#d7dde8` (soft), `#94a0b5` (muted, high-contrast adjusted)
- Status colors: `#57c96b` (strong/green), `#f2b84b` (medium/yellow), `#ff6f9f` (high-gap pink)
- Display & Body font: `Inter`, sans-serif

## Share copy (draft)
Paste a job description, drop your resume, and CareerLens AI builds your match score, skill gaps, 7-day interview roadmap, and a tailored ATS resume PDF.

## Audio direction
- Role: Warm, steady modern bed with sparse, motion-matched UI accents
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (109.96 BPM)
- Music treatment: Start at `0s`, `data-volume="0.30"`, `data-fade-in="0.4"`, `data-fade-out="1.5"` over the final outro.
- Music cue guidance: Bundled preset `happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` (109.96 BPM). Target strong cues at `8.74s` (Scene 3 dashboard reveal), `13.11s` (Road Map switch), and `17.47s` (Outro lockup), plus beat-grid entrances at `10.93s`, `11.46s`, `12.02s`.
- Audio-reactive treatment: Subtle CSS glow pulse on background ambient halo tied cleanly to the musical rhythm (no waveforms or equalizers).
- SFX posture: Sparse, low/medium HF risk only (`click_003.ogg`, `drop_001.ogg`, `impactSoft_medium_001.ogg`, `bong_001.ogg`, `impactBell_heavy_000.ogg`).

## Storyboard

### Scene 1 — Hook — 3.5s (0.0s → 3.5s)
Brand pill (`CareerLens AI` with `#ff006f` dot) + bold headline: *"Stop guessing what interviewers will ask."* + subline *"Resume parsing, skill-gap analysis, and tailored interview prep."*
Sequential/interaction: Brand pill lands at `0.2s`, headline lines stagger in cleanly (`0.4s`, `0.6s`) and hold settled for 2.3s.
Audio intent: Clean music bed enters smoothly (`0.4s` fade-in); soft `bong_001.ogg` accent at `0.56s`.
Transition mood: Soft slide/fade → Scene 2 at `3.5s`.

### Scene 2 — Strategy Builder (Entry & Action) — 5.5s (3.5s → 9.0s)
Recreates CareerLens AI's two-column `Create Your Custom Interview Plan` card (`Target Job Description` on left, `Your Profile` upload + `Quick Self-Description` on right).
Sequential/interaction: Card enters (`3.5s`), job description lines populate (`4.2s`), simulated cursor drops `alex_rivera_resume.pdf` into `Upload Resume` (`5.34s` beat), cursor clicks `Generate My Interview Strategy` (`7.09s` beat) showing `"Generating..."` state.
Audio intent: `drop_001.ogg` on file drop (`5.30s`), `click_003.ogg` on CTA click (`7.05s`), `impactSoft_medium_001.ogg` into Scene 3 (`8.74s`).
Transition mood: Smooth scale/crossfade → Scene 3 at `9.0s` (`// beat-locked: 8.74s`).

### Scene 3 — Interview Strategy Dashboard (Result) — 7.0s (9.0s → 16.0s)
Recreates the 3-column `Interview` layout: sidebar (`Technical Questions`, `Behavioral Questions`, `Road Map`, `Download Resume`), main panel (`Q1` + `Intention` + `Model Answer` → switches cleanly to `Road Map` 7-day plan), and right panel (`Match Score` ring sweeping `0% → 86%` + 3 `Skill Gaps` pills).
Sequential/interaction: Dashboard enters (`9.0s`), `Match Score` ring sweeps `0 → 86%` (`9.4s–10.8s`), `Skill Gaps` pills appear sequentially (`10.93s`, `11.46s`, `12.02s`), tab switches to `Road Map` (`13.11s` strong cue), cursor clicks `Download Resume` (`14.73s` beat) revealing `ATS-optimized PDF ready`.
Audio intent: `drop_001.ogg` on skill pill sequence (`10.93s`), `click_003.ogg` on Road Map (`13.11s`) and Download Resume (`14.73s`).
Transition mood: Clean fade → Scene 4 at `16.0s`.

### Scene 4 — Outro & CTA — 4.0s (16.0s → 20.0s)
Full-screen centered lockup: `CareerLens AI` brand mark, exact hero headline *"Create Your Custom Interview Plan"*, and `ai-assistant-iota-ten.vercel.app` pill.
Sequential/interaction: Lockup settles before strong cue `17.47s`, holds cleanly until `20.0s`.
Audio intent: `impactBell_heavy_000.ogg` at `17.47s` (`// beat-locked: 17.47s`), music fades smoothly over last 1.5s.
Transition mood: Hold to end.

**Music mood for this video:** polished
**Audio summary:** A clean, steady electronic bed builds underneath real UI drops and clicks, landing on a single resonant chime at the final brand lockup before fading out.
