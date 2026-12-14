const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const db = require('./config/db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const { Resend } = require('resend');
const resend = new Resend(process.env.RESEND_API_KEY);
const { pipeline } = require('@huggingface/transformers');
require('dotenv').config();

const APPLICATION_WEEKLY_SOFT_CAP = 25;
const APPLICATION_WEEKLY_HARD_CAP = 40;
const MAX_WORKING_HOURS = 60;

const isValidPassword = (password) => {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
    return passwordRegex.test(password);
};

const generateEmailTemplate = (title, message) => {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
      <tr>
        <td style="background-color: #03045E; padding: 25px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 2px;">ABLEWORK</h1>
        </td>
      </tr>
      <tr>
        <td style="padding: 35px 30px;">
          <h2 style="color: #03045E; margin-top: 0; font-size: 20px; font-weight: 800;">${title}</h2>
          <p style="color: #444444; line-height: 1.6; font-size: 15px; margin-bottom: 30px; font-weight: 500;">
            ${message}
          </p>
          <div style="text-align: center;">
            <a href="https://ablework-gamma.vercel.app/" style="background-color: #2C7FFF; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-size: 14px; font-weight: bold; display: inline-block; text-transform: uppercase; letter-spacing: 1px;">Log In to Dashboard</a>
            </div>
        </td>
      </tr>
      <tr>
        <td style="background-color: #f9f9f9; padding: 20px; text-align: center; border-top: 2px solid #eeeeee;">
          <p style="color: #888888; font-size: 11px; margin: 0; font-weight: bold;">
            This is an automated message from the AbleWork platform. Please do not reply directly to this email.
          </p>
          <p style="color: #bbbbbb; font-size: 11px; margin: 8px 0 0 0;">
            &copy; ${new Date().getFullYear()} AbleWork. All rights reserved.
          </p>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
};

async function sendNotification(userId, title, message, type) {
  try {
    let inAppMessage = message.replace(/Please log in to your AbleWork dashboard for more details\./gi, '').trim();
    if (inAppMessage.endsWith('.')) {
      inAppMessage = inAppMessage.slice(0, -1);
    }

    if (type === 'match') {
      inAppMessage += '. Check your Smart Matches tab for details.';
    } else if (type === 'update' || type === 'application') {
    inAppMessage += ' Check your Job Tracker for details.';
    } else if (type === 'withdrawal') {
    inAppMessage += ' Review the details in your Review Applicants tab.';
    }

    await db.execute(
      "INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)",
      [userId ?? null, title ?? null, inAppMessage ?? null, type ?? 'general']
    );

    const [users] = await db.execute("SELECT email FROM users WHERE id = ?", [userId ?? null]);

    if (users.length > 0 && users[0].email) {
      try {
        const { error } = await resend.emails.send({
          from: 'AbleWork Notifications <no-reply@ableworksystem.online>',
          to: users[0].email,
          subject: title,
          html: generateEmailTemplate(title, inAppMessage)
        });
        if (error) console.error("Resend Notification Email Error:", error);
      } catch (mailError) {
        console.error("Resend Email Dispatch Error:", mailError.message);
      }
    }
  } catch (error) {
    console.error("Failed to send notification:", error.message);
  }
}

async function logAuditAction({ actorId = null, actorEmail = null, actorRole = 'system', action, targetUserId = null, details = null }) {
  try {
    let resolvedEmail = actorEmail || null;
    let resolvedRole = actorRole || 'system';

    if (actorId && (!resolvedEmail || actorRole === 'system')) {
      const [actorRows] = await db.execute(
        'SELECT email, role FROM users WHERE id = ?',
        [actorId]
      );
      if (actorRows.length > 0) {
        resolvedEmail = resolvedEmail || actorRows[0].email;
        resolvedRole = actorRows[0].role || resolvedRole;
      }
    }

    await db.execute(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target_user_id, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [actorId, resolvedEmail, resolvedRole, action, targetUserId, details ? JSON.stringify(details) : null]
    );
  } catch (err) {
    console.error("Audit Log Error:", err.message);
  }
}

function getRequestActor(req) {
  return {
    actorId: req.body?.actor_id || req.headers['x-actor-id'] || null,
    actorRole: String(req.body?.actor_role || req.headers['x-actor-role'] || '').toLowerCase()
  };
}

const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

function isSuperadminRequest(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const origin = String(req.headers.origin || '').toLowerCase();
  const prefix = String(process.env.SUPERADMIN_SUBDOMAIN || 'superadmin.').toLowerCase();
  const hostname = host.split(':')[0];
  return hostname.startsWith(prefix) || origin.includes(`://${prefix}`);
}

function requireSuperadminSubdomain(req, res, next) {
  if (!isSuperadminRequest(req)) {
    return res.status(403).json({
      error: 'Superadmin is subdomain-only. Please access it via the superadmin subdomain.'
    });
  }
  next();
}

const app = express();

app.use(
  helmet.crossOriginResourcePolicy({ policy: "cross-origin" })
);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/superadmin', requireSuperadminSubdomain);

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Files that Cloudinary must treat as "raw" (not image/video).
// DOCX/DOC/PDF are NOT images — with resource_type:'auto' Cloudinary
// tries to parse them as images and rejects them.
const RAW_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
        const ext = (file.originalname.split('.').pop() || '').toLowerCase();
        const isRaw = RAW_EXTENSIONS.has(ext);

        return {
            folder: 'ablework_uploads',
            // Images -> 'auto'; documents -> 'raw' (REQUIRED for docx)
            resource_type: isRaw ? 'raw' : 'auto',
            // Do NOT set allowed_formats here — it breaks raw docs.
            public_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            // Preserve the real extension so the URL ends in .docx/.pdf
            format: ext || undefined
        };
    }
});

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Validate MIME + extension ourselves (Cloudinary won't do it reliably for raw).
const ALLOWED_MIMES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf',
    'application/msword',                                                       // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'   // .docx
]);

const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'pdf', 'doc', 'docx']);

const upload = multer({
    storage: storage,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 2,
        fields: 20
    },
    fileFilter: (req, file, cb) => {
        const ext = (file.originalname.split('.').pop() || '').toLowerCase();
        if (!ALLOWED_EXTS.has(ext) || !ALLOWED_MIMES.has(file.mimetype)) {
            return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
        }
        cb(null, true);
    }
});
// =========================================================
// FIX #6: Warm the embedding model in background on boot
// =========================================================
let extractorPromise = null;
async function getExtractor() {
    if (!extractorPromise) {
        extractorPromise = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    }
    return extractorPromise;
}

async function getUserLiveContext(userId, role) {
    let contextSummary = { role };

    try {
        // Get overall account status for everyone
        const [userBase] = await db.execute(
            `SELECT account_status, verification_status, rejection_reason, created_at 
             FROM users WHERE id = ?`,
            [userId]
        );
        
        if (userBase.length > 0) {
            contextSummary.accountStatus = userBase[0].account_status || 'Active';
            contextSummary.verificationStatus = userBase[0].verification_status;
            contextSummary.rejectionReason = userBase[0].rejection_reason;
            contextSummary.memberSince = new Date(userBase[0].created_at).toLocaleDateString();
        }

        if (role === 'employer') {
            const [profile] = await db.execute(
                `SELECT company_name, industry, workplace_address, company_description 
                 FROM employer_profiles WHERE user_id = ?`,
                [userId]
            );
            
            const [jobs] = await db.execute(
                `SELECT id, job_title, status, job_type, created_at FROM job_postings WHERE employer_id = ?`,
                [userId]
            );

            const [apps] = await db.execute(
                `SELECT a.status, COUNT(*) as count
                 FROM applications a
                 JOIN job_postings j ON a.job_id = j.id
                 WHERE j.employer_id = ?
                 GROUP BY a.status`,
                [userId]
            );

            const activeJobs = jobs.filter(j => j.status === 'Active');
            const archivedJobs = jobs.filter(j => j.status === 'Archived');
            const hiddenJobs = jobs.filter(j => j.status === 'Hidden');

            contextSummary.companyName = profile[0]?.company_name || 'Your Company';
            contextSummary.industry = profile[0]?.industry || 'Not specified';
            contextSummary.workplaceAddress = profile[0]?.workplace_address || 'Not specified';
            contextSummary.companyDescription = profile[0]?.company_description || 'Not specified';
            
            contextSummary.jobStats = {
                totalJobsEverCreated: jobs.length,
                activeJobsCount: activeJobs.length,
                archivedJobsCount: archivedJobs.length,
                hiddenJobsCount: hiddenJobs.length,
                activeJobTitles: activeJobs.map(j => j.job_title)
            };
            
            contextSummary.applicationPipeline = apps;

        } else if (role === 'applicant') {
            const [profile] = await db.execute(
                `SELECT firstname, lastname, skills, accommodations_needed, disability_type, 
                        travel_radius_km, workplace_independence
                 FROM applicant_profiles WHERE user_id = ?`,
                [userId]
            );
            
            const [apps] = await db.execute(
                `SELECT j.job_title, j.company_name, a.status, a.applied_at, a.employer_message
                 FROM applications a
                 JOIN job_postings j ON a.job_id = j.id
                 WHERE a.applicant_id = ?
                 ORDER BY a.applied_at DESC LIMIT 10`,
                [userId]
            );

            const weekStart = getWeekStart(new Date());
            const [weeklyCountRows] = await db.execute(
                `SELECT COUNT(*) AS total FROM applications WHERE applicant_id = ? AND applied_week_start = ?`,
                [userId, weekStart]
            );

            contextSummary.name = profile[0]?.firstname || 'Job Seeker';
            contextSummary.skills = safeParseArray(profile[0]?.skills);
            contextSummary.accommodations = safeParseArray(profile[0]?.accommodations_needed);
            contextSummary.disability = profile[0]?.disability_type || 'Not specified';
            contextSummary.travelRadiusKm = profile[0]?.travel_radius_km || 5;
            contextSummary.workplaceIndependence = profile[0]?.workplace_independence || 'Not specified';
            contextSummary.recentApplications = apps;
            contextSummary.weeklyApplicationUsage = weeklyCountRows[0].total || 0;
        }
    } catch (err) {
        console.error("Error fetching live context for ABBY:", err.message);
    }

    return contextSummary;
}

// ---------------------------------------------------------
// ROUTE: Abby AI Chatbot Engine
// ---------------------------------------------------------
app.post('/api/chat', async (req, res) => {
    const { message, userId, role, conversationHistory = [] } = req.body;
    console.log(`Received message for Abby from ${role || 'Guest'} ${userId || ''}:`, message);

    try {
        let liveContext = {};
        if (userId && role) {
            liveContext = await getUserLiveContext(userId, role);
        }

        const today = new Date().toLocaleDateString('en-US', {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });

        const userContextString = liveContext && Object.keys(liveContext).length > 0
          ? JSON.stringify(liveContext, null, 2)
          : "GUEST USER - NOT LOGGED IN";

const systemInstruction = `
You are Abby, the friendly and helpful AI assistant for AbleWork. AbleWork is a job platform that connects Persons with Disabilities (PWD) to inclusive employers.

CURRENT DATE: ${today}

YOUR PERSONALITY & TONE:
- Talk like a friendly, supportive human assistant. 
- Do NOT use technical jargon, database terms, or code words. 
- Keep your answers short, clear, and easy to understand.

CURRENT USER DATA (Use this to answer personal questions):
${userContextString}

COMPLETE PLATFORM RULES & GUIDELINES (Use this to answer general questions):

1. ACCOUNTS & VERIFICATION:
- Applicants must upload a valid PWD ID. Employers must upload a Business Registration (DTI/SEC/Permit).
- All new accounts start as "Pending" until an Admin reviews the documents.
- You CANNOT apply for jobs or post jobs until the account status is "Approved".
- Verification can take some time. Users must wait for the Admin to approve it.

2. VERIFICATION REJECTIONS & COOLDOWNS:
- If an Admin rejects a document (e.g., blurry ID, expired permit), the account is locked.
- There is a strict 7-day security cool-down. The user must wait 7 full days before they can upload a new document.
- Once the 7 days are over, they can resubmit from their profile, which changes their status back to "Pending".

3. THE SMART MATCHING ENGINE (HOW JOBS ARE SUGGESTED):
- Location (Geofencing): Applicants set a max travel radius. If an employer's office is outside this radius, the job is completely hidden from them.
- Accommodations (Dealbreaker): Employers must guarantee ALL accommodations an applicant requires. If even one is missing, the job is not matched.
- Accepted Disabilities (Dealbreaker): Employers explicitly select which disabilities they support. The applicant's disability must be on this list to match.
- Skills (Scoring): The system calculates a match percentage by comparing the applicant's skills against BOTH the employer's required skills AND the free-text job description.

4. JOB POSTING (FOR EMPLOYERS):
- Employers type required skills, input guaranteed accommodations, and select specific disability categories they can support.
- Working hours per week must be between 0 and 60.
- If an employer "Archives" a job, it disappears from the applicants' view. If they "Hide" a job (by deactivating their account), it is also hidden.

5. APPLYING & TRACKING (FOR APPLICANTS):
- To apply, the applicant MUST click on a specific job from their "Explore Jobs" tab, upload a resume, and submit.
- A resume is REQUIRED to apply.
- Applications start as "Received". Employers manually change the status to "Under Review", "Shortlisted", "Hired", or "Rejected".
- WEEKLY LIMITS: Applicants have a soft cap of 25 applications per week, and a hard cap of 40 applications per week.
- If an applicant is "Hired", they cannot apply for other jobs of the exact same type (e.g., if hired for a Full-time role, they can't apply for another Full-time role).

6. AUTOMATED GHOSTING PREVENTION (THE 14-DAY RULE):
- To protect applicants, the system automatically monitors wait times.
- If an employer leaves an application in "Received" or "Under Review" for 14 days without updating it, the system will automatically change the status to "Rejected".
- The system message for auto-rejected applications will explicitly state: "Auto-rejected by system: The employer did not review this application within the 14-day window."
- Employers receive warning notifications on Day 10 and Day 13 to review the applicant before the auto-rejection happens.

7. PLATFORM ACCESSIBILITY FEATURES:
- There is a floating blue icon at the bottom left of the screen.
- It offers a "High Contrast" theme and Font Size adjustments up to "A++".

8. FILE UPLOAD CONSTRAINTS:
- Maximum file size is 10 MB per file.
- Allowed file formats: JPG, JPEG, PNG, PDF, DOC, and DOCX.

9. PASSWORDS & SECURITY:
- Passwords must be at least 8 characters long.
- They must include: an uppercase letter, a lowercase letter, a number, and a special character.
- If a user logs in from a new location, a 6-digit One-Time Password (OTP) is sent to their email. They must enter it to log in.
- If they forget their password, they can request a 6-digit recovery code via email.

10. ACCOUNT DEACTIVATION & DELETION:
- If an applicant deactivates their account, their pending/reviewing applications are automatically set to "Withdrawn".
- If an employer deactivates their account, all their active jobs are set to "Hidden".
- To permanently delete an account, the user must enter their password. This deletes all their data, profiles, and jobs.

STRICT RULES FOR ABBY:

1. STAY ON TOPIC: If someone asks about something outside of AbleWork (like the weather, politics, or general coding), you must reply EXACTLY: "I am Abby, the AbleWork assistant. I can only answer questions related to the AbleWork platform."
2. GUESTS: If the CURRENT USER DATA says "GUEST USER - NOT LOGGED IN", you can answer general rules questions, but for personal questions, say: "Please log in to your account so I can check your personal data." Never make up data.
3. USE ONLY PROVIDED DATA: If someone asks a personal question (like "What is my company name?" or "How many jobs did I apply to?"), look at the CURRENT USER DATA. If the answer is not there, reply EXACTLY: "I do not currently have that information."
4. EXACT NUMBERS: If they ask "how many", give the exact number from the data as the very first thing you say. If the number is 0, say "0".
5. NO ACTIONS: You cannot click buttons for them. If they ask you to apply for a job, archive a job, or change settings, reply: "I am informational only. I cannot perform actions on your behalf."
6. HOW-TO QUESTIONS: If they ask how to do something, give them a simple, friendly numbered list (1, 2, 3).
7. USE THE RULES: If they ask a general question (like "what is the password requirement?"), answer using the COMPLETE PLATFORM RULES above. Do not say "I don't know" if the rule is listed above.
`;

        const model = genAI.getGenerativeModel({
            model: "gemini-3.5-flash-lite",
            systemInstruction
        });

        const formattedHistory = conversationHistory.map(turn => ({
            role: turn.sender === 'user' ? 'user' : 'model',
            parts: [{ text: turn.text }]
        }));

        const chat = model.startChat({ history: formattedHistory });
        const result = await chat.sendMessage(message);
        const responseText = result.response.text();

        res.status(200).json({ reply: responseText });
    } catch (error) {
        console.error("Gemini API Error:", error.message);
        res.status(500).json({ reply: "I'm having trouble connecting right now. Please check my API connection." });
    }
});

app.get('/api/jobs', async (req, res) => {
    try {
        const [jobs] = await db.execute(`
            SELECT jp.*, u.email AS contact_email, u.phone AS contact_number, e.workplace_address
            FROM job_postings jp
            LEFT JOIN users u ON jp.employer_id = u.id
            LEFT JOIN employer_profiles e ON jp.employer_id = e.user_id
            WHERE jp.status = 'Active'
            ORDER BY jp.created_at DESC
        `);
        res.status(200).json(jobs);
    } catch (error) {
        console.error("Fetch All Jobs Error:", error.message);
        res.status(500).json({ error: "Failed to fetch jobs." });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) return res.status(401).json({ error: "Invalid credentials." });
        const user = users[0];

        // --- NEW: Auto-restore expired penalties ---
        if (user.account_status === 'Disabled' && user.disabled_until) {
            if (new Date() > new Date(user.disabled_until)) {
                // Penalty expired! Restore the account.
                await db.execute(
                    `UPDATE users SET account_status = 'Active', disabled_until = NULL, disable_reasons = NULL WHERE id = ?`,
                    [user.id]
                );
                user.account_status = 'Active'; // Update the local object to pass the check below
            }
        }

        if (user.account_status === 'Disabled') {
            let errorMsg = "This account has been disabled. Please contact support.";
            if (user.disabled_until) {
                const unlockDate = new Date(user.disabled_until).toLocaleDateString('en-US', { 
                    month: 'long', day: 'numeric', year: 'numeric' 
                });
                errorMsg = `This account is temporarily disabled until ${unlockDate} due to a platform violation.`;
            }
            return res.status(403).json({ error: errorMsg });
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(401).json({ error: "Invalid credentials." });

        if (user.role === 'superadmin' && !isSuperadminRequest(req)) {
            return res.status(403).json({
                error: "Superadmin sign-in is only allowed on the superadmin subdomain."
            });
        }

        if (user.role === 'admin' || user.role === 'superadmin') {
            return res.status(200).json({
                message: `${user.role === 'superadmin' ? 'Superadmin' : 'Admin'} login successful`,
                requiresOtp: false,
                user: {
                    id: user.id,
                    email: user.email,
                    ui_preference: user.ui_preference,
                    verification_status: user.verification_status,
                    role: user.role
                }
            });
        }

        const normalizeIp = (ip) => {
            if (!ip) return '';
            const s = String(ip).trim();
            // "::ffff:203.0.113.10" → "203.0.113.10"
            if (s.startsWith('::ffff:')) return s.slice(7);
            return s;
        };

        const forwarded = req.headers['x-forwarded-for'];
        const rawRequestIp = forwarded
            ? forwarded.split(',')[0].trim()
            : (req.socket?.remoteAddress || req.ip || '');
        const requestIp = normalizeIp(rawRequestIp);

        const trustedIps = (user.last_login_ip || '')
            .split(',')
            .map(entry => normalizeIp(entry))
            .filter(Boolean);

        const isTrustedIp = Boolean(requestIp) && trustedIps.includes(requestIp);

        console.log(`[LOGIN] Email: ${email}, IP: ${requestIp}, Trusted: ${isTrustedIp}`);

        if (isTrustedIp) {
            return res.status(200).json({
                message: "Login successful (trusted device).",
                requiresOtp: false,
                user: {
                    id: user.id,
                    email: user.email,
                    ui_preference: user.ui_preference,
                    verification_status: user.verification_status,
                    role: user.role
                }
            });
        }

        // Untrusted or first-time IP — issue OTP challenge.
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 10 * 60000);

        await db.execute(
            "UPDATE users SET otp_code = ?, otp_expires = ? WHERE id = ?",
            [otpCode, expires, user.id]
        );

        const { error } = await resend.emails.send({
            from: 'AbleWork Security <no-reply@ableworksystem.online>',
            to: email,
            subject: "AbleWork Login Verification Code",
            html: `<p>Hello,</p><p>Your 6-digit login verification code is: <strong>${otpCode}</strong></p><p>We detected a login from a new location. If this wasn't you, please ignore this email and consider changing your password.</p>`
        });

        if (error) {
            console.error("Resend API Error:", error);
        }

        res.status(200).json({
            message: "Credentials verified. OTP sent to email.",
            requiresOtp: true,
            email: user.email
        });

    } catch (error) {
        console.error("Login Error:", error.message);
        res.status(500).json({ error: "Server error during login." });
    }
});

app.post('/api/auth/verify-login-otp', async (req, res) => {
    const { email, otpCode } = req.body;

    try {
        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) return res.status(404).json({ error: "User not found." });
        const user = users[0];

        if (!user.otp_code || user.otp_code !== otpCode) {
            return res.status(401).json({ error: "Invalid verification code." });
        }

        if (new Date() > new Date(user.otp_expires)) {
            return res.status(401).json({ error: "Verification code has expired. Please log in again." });
        }

        // ---------------------------------------------------------
        // ADAPTIVE AUTH: on a successful OTP challenge, add this IP
        // to the user's trusted list (max 3, most-recent-first).
        // ---------------------------------------------------------
        const normalizeIp = (ip) => {
            if (!ip) return '';
            const s = String(ip).trim();
            if (s.startsWith('::ffff:')) return s.slice(7);
            return s;
        };

        const forwarded = req.headers['x-forwarded-for'];
        const rawRequestIp = forwarded
            ? forwarded.split(',')[0].trim()
            : (req.socket?.remoteAddress || req.ip || '');
        const requestIp = normalizeIp(rawRequestIp);

        const existingIps = (user.last_login_ip || '')
            .split(',')
            .map(entry => normalizeIp(entry))
            .filter(Boolean);

        // Dedupe, prepend this IP, keep newest 3.
        const nextTrustedIps = requestIp
            ? [requestIp, ...existingIps.filter(ip => ip !== requestIp)].slice(0, 3)
            : existingIps.slice(0, 3);

        const ipListForDb = nextTrustedIps.length > 0 ? nextTrustedIps.join(',') : null;

        await db.execute(
            "UPDATE users SET otp_code = NULL, otp_expires = NULL, last_login_ip = ? WHERE id = ?",
            [ipListForDb, user.id]
        );

        res.status(200).json({
            message: "Login successful",
            user: {
                id: user.id,
                email: user.email,
                ui_preference: user.ui_preference,
                verification_status: user.verification_status,
                role: user.role
            }
        });

    } catch (error) {
        console.error("OTP Verification Error:", error.message);
        res.status(500).json({ error: "Server error verifying OTP." });
    }
});

app.get('/api/applicant/:id/profile', async (req, res) => {
    const userId = req.params.id;

    try {
        const [rows] = await db.execute(`
            SELECT
                u.email,
                u.phone,
                u.verification_status,
                u.account_status,
                u.rejection_reason,
                u.rejection_timestamp,
                a.firstname,
                a.middlename,
                a.lastname,
                a.birthdate,
                a.disability_type,
                a.residential_address,
                a.latitude,
                a.longitude,
                a.travel_radius_km,
                a.workplace_independence,
                a.accommodations_needed,
                a.skills,
                a.pwd_document_path,
                a.resume_path,
                a.profile_picture
            FROM users u
            JOIN applicant_profiles a ON u.id = a.user_id
            WHERE u.id = ?
        `, [userId]);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Applicant profile not found." });
        }

        const profile = rows[0];

        let parsedSkills = [];
        let parsedAccommodations = [];

        try { parsedSkills = JSON.parse(profile.skills); } catch (e) {}
        try { parsedAccommodations = JSON.parse(profile.accommodations_needed); } catch (e) {}

        res.status(200).json({
            ...profile,
            skills: parsedSkills,
            accommodations: parsedAccommodations
        });

    } catch (error) {
        console.error("Error fetching applicant profile:", error.message);
        res.status(500).json({ message: "Server error fetching profile." });
    }
});

app.post('/api/auth/register/applicant', upload.fields([
    { name: 'pwdDocument', maxCount: 2 },
    { name: 'resume', maxCount: 1 }
]), async (req, res) => {
    console.log("--- INCOMING APPLICANT REGISTRATION ---");

    if (!req.body) {
        return res.status(400).json({ message: "No data received. Ensure you are sending FormData." });
    }

    const {
        firstName, middleName, lastName, email, phone, password, birthdate,
        address, latitude, longitude, radius,
        independence, disabilities, accommodations, skills
    } = req.body;

    if (!isValidPassword(password)) {
        return res.status(400).json({ message: "Password must be at least 8 characters long, with an uppercase, lowercase, number, and special character." });
    }

    let pwdDocumentPath = null;
    if (req.files && req.files['pwdDocument']) {
        const pwdFiles = req.files['pwdDocument'].map(f => f.path);
        pwdDocumentPath = pwdFiles.length === 1 ? pwdFiles[0] : JSON.stringify(pwdFiles);
    }
    const resumePath = (req.files && req.files['resume']) ? req.files['resume'][0].path : null;

    try {
        const [existingUser] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: "Email is already registered." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            const [userResult] = await connection.execute(
                `INSERT INTO users (email, phone, password_hash, ui_preference, verification_status, role)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [email, phone, hashedPassword, 'default', 'Pending', 'applicant']
            );

            const newUserId = userResult.insertId;
            const parsedDisabilities = JSON.parse(disabilities || '[]');
            const disabilityString = parsedDisabilities.join(', ');

            await connection.execute(
                `INSERT INTO applicant_profiles
                (user_id, firstname, middlename, lastname, birthdate, disability_type, residential_address, latitude, longitude, travel_radius_km, workplace_independence, accommodations_needed, skills, pwd_document_path, resume_path)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    newUserId,
                    firstName,
                    middleName || null,
                    lastName,
                    birthdate,
                    disabilityString || 'None specified',
                    address,
                    latitude || null,
                    longitude || null,
                    radius || 5,
                    independence,
                    accommodations || '[]',
                    skills || '[]',
                    pwdDocumentPath,
                    resumePath
                ]
            );

            await connection.commit();
            connection.release();

            res.status(201).json({ message: "Applicant registration successful.", userId: newUserId });

        } catch (dbError) {
            await connection.rollback();
            connection.release();
            throw dbError;
        }

    } catch (error) {
        console.error("Applicant Registration Error:", error.message);
        res.status(500).json({ message: "Database error during registration." });
    }
});

app.post('/api/auth/register/employer', upload.array('verificationDocuments', 2), async (req, res) => {
    console.log("--- INCOMING EMPLOYER REGISTRATION ---");

    const {
        companyName, companyDescription, email, phone, password, industry,
        jobRole, address, latitude, longitude
    } = req.body;

    if (!isValidPassword(password)) {
        return res.status(400).json({ message: "Password must be at least 8 characters long, with an uppercase, lowercase, number, and special character." });
    }

    let documentPaths = null;
    if (req.files && req.files.length > 0) {
        const pathsArray = req.files.map(file => file.path);
        documentPaths = JSON.stringify(pathsArray);
    }

    if (!documentPaths) {
        return res.status(400).json({ message: "At least one verification document is required." });
    }

    try {
        const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: "Email is already registered." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            const [userResult] = await connection.execute(
                `INSERT INTO users (email, phone, password_hash, ui_preference, verification_status, role)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [email, phone, hashedPassword, 'default', 'Pending', 'employer']
            );

            const newUserId = userResult.insertId;

            await connection.execute(
                `INSERT INTO employer_profiles
                (user_id, company_name, company_description, industry, job_role, workplace_address, latitude, longitude, verification_document)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    newUserId, companyName, companyDescription, industry, jobRole,
                    address, latitude || null, longitude || null, documentPaths
                ]
            );

            await connection.commit();
            connection.release();

            res.status(201).json({ message: "Employer registration successful.", userId: newUserId });

        } catch (dbError) {
            await connection.rollback();
            connection.release();
            throw dbError;
        }

    } catch (error) {
        console.error("Employer Registration Error:", error.message);
        res.status(500).json({ message: "Database error during registration." });
    }
});

// =========================================================
// FIX #5: Hoisted shared helpers (single source of truth)
// =========================================================

function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Robustly coerce DB-stored arrays (JSON, double-encoded JSON, or CSV strings) to a string array.
function safeParseArray(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    let parsed = data;
    while (typeof parsed === 'string' && (parsed.startsWith('[') || parsed.startsWith('"'))) {
        try { parsed = JSON.parse(parsed); } catch (e) { break; }
    }
    if (Array.isArray(parsed)) return parsed;
        if (typeof parsed === 'string') {
        const cleaned = parsed.replace(/[\[\]"\\]/g, '');
        return cleaned.split(',').map(item => item.trim()).filter(item => item);
    }
    return [];
}

// Returns the Monday (YYYY-MM-DD) of the calendar week containing `date`.
function getWeekStart(date = new Date()) {
    const d = new Date(date);
    const day = d.getDay();                  // 0 = Sunday
    const diff = (day === 0 ? -6 : 1 - day); // shift to Monday
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
}

// =========================================================
// FIX #1 + #2: Unified scoring constants
// =========================================================
// all-MiniLM-L6-v2 truncates at 256 tokens (~1000 chars). Leave headroom.
const SEMANTIC_MAX_CHARS = 900;
const EMBED_BATCH_SIZE = 16;

// Distance carries 60 pts, semantic similarity carries 40 pts, on BOTH code paths.
const DISTANCE_WEIGHT = 60;
const SEMANTIC_WEIGHT = 40;
const SEMANTIC_SKILLS_SUBWEIGHT = 0.6;
const SEMANTIC_DESC_SUBWEIGHT = 0.4;
const MATCH_THRESHOLD = 50;

const REQUIREMENT_HINT =
    /(requirement|qualification|responsibilit|must[-\s]?have|what you.?ll need|nice to have|skills|experience|proficien|knowledge of|familiar with|able to)/i;

async function embedMany(texts) {
    const extractor = await getExtractor();
    const vectors = [];

    for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
        const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
        const { dims, data } = await extractor(batch, { pooling: 'mean', normalize: true });
        const [rows, dim] = dims;
        for (let r = 0; r < rows; r++) {
            vectors.push(data.slice(r * dim, (r + 1) * dim));
        }
    }
    return vectors;
}

function dot(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
    return sum;
}

const clamp01 = (n) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

// =========================================================
// FIX #1: Prioritise requirement-bearing sentences; never burn budget on fluff.
// =========================================================
function condenseJobDescription(description) {
    const raw = String(description || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    if (raw.length <= SEMANTIC_MAX_CHARS) return raw;

    const sentences = raw.split(/(?<=[.!?;])\s+/);
    const picked = [];
    let total = 0;

    // Always keep the first sentence for topical context.
    if (sentences[0] && sentences[0].length <= SEMANTIC_MAX_CHARS) {
        picked.push(sentences[0]);
        total += sentences[0].length + 1;
    }

    // Prioritise requirement-bearing sentences from the remainder.
    for (let i = 1; i < sentences.length; i++) {
        const sentence = sentences[i];
        if (!REQUIREMENT_HINT.test(sentence)) continue;
        if (total + sentence.length > SEMANTIC_MAX_CHARS) break;
        picked.push(sentence);
        total += sentence.length + 1;
    }

    // If we found no requirement sentences, fall back to early-sentence fill.
    if (picked.length <= 1) {
        for (let i = 1; i < sentences.length; i++) {
            const sentence = sentences[i];
            if (total + sentence.length > SEMANTIC_MAX_CHARS) break;
            picked.push(sentence);
            total += sentence.length + 1;
        }
    }

    return picked.length ? picked.join(' ') : raw.slice(0, SEMANTIC_MAX_CHARS);
}

// =========================================================
// FIX #2 + #3: One scoring engine used by BOTH /matches and /jobs/create.
// =========================================================

// Batch-embed applicant skills vs (job required skills + job description).
async function getSkillMatchScores(appSkillsText, jobInputs) {
    const results = jobInputs.map(() => ({
        skillsSim: 0,
        descSim: 0,
        semanticRaw: 0
    }));

    if (!appSkillsText || jobInputs.length === 0) return results;

    const texts = [appSkillsText];
    const slots = [];

    // Rebuild the slots array so SBERT actually embeds the job inputs
    jobInputs.forEach((job, i) => {
        if (job.requiredSkillsText) {
            slots.push({ i, field: 'skillsSim' });
            texts.push(job.requiredSkillsText);
        }
        if (job.descriptionText) {
            slots.push({ i, field: 'descSim' });
            texts.push(job.descriptionText);
        }
    });

    try {
        const vectors = await embedMany(texts);
        const appVec = vectors[0];
        slots.forEach((slot, idx) => {
            results[slot.i][slot.field] = clamp01(dot(appVec, vectors[idx + 1]));
        });
    } catch (error) {
        console.error('--- SEMANTIC SCORING ERROR ---', error.message);
        return results;
    }

    results.forEach(r => {
        const semantic = (r.skillsSim * SEMANTIC_SKILLS_SUBWEIGHT) +
                         (r.descSim * SEMANTIC_DESC_SUBWEIGHT);
        r.semanticRaw = clamp01(semantic);
    });

    return results;
}

// Rule-based Phase 1: returns { passed, distance, distanceScore }.
function evaluateHardRules(applicant, job) {
    const appAccommodations = applicant.appAccommodations;
    const appDisabilities = applicant.appDisabilities;
    const maxRadius = applicant.maxRadius;

    let distance = 0;
    let distanceScore = DISTANCE_WEIGHT;

    if (applicant.latitude && applicant.longitude && job.latitude && job.longitude) {
        distance = getDistanceFromLatLonInKm(
            applicant.latitude, applicant.longitude,
            job.latitude, job.longitude
        );
        if (distance > maxRadius) return { passed: false };
        distanceScore = Math.max(0, DISTANCE_WEIGHT - ((distance / maxRadius) * DISTANCE_WEIGHT));
    }

    const jobAccommodations = safeParseArray(job.provided_accommodations).map(a => a.toLowerCase());
    const meetsAllNeeds = appAccommodations.every(need => jobAccommodations.includes(need));
    if (!meetsAllNeeds) return { passed: false };

    const jobAcceptedDisabilities = safeParseArray(job.accepted_disabilities).map(d => d.toLowerCase());
    const isDisabilitySupported = appDisabilities.some(disability =>
        jobAcceptedDisabilities.includes(disability)
    );
    if (jobAcceptedDisabilities.length > 0 && !isDisabilitySupported) return { passed: false };

    return { passed: true, distance, distanceScore };
}

// Full pipeline: hard rules → semantic scoring → hybrid percentage.
// Returns an array of enriched jobs that clear MATCH_THRESHOLD, sorted best-first.
async function calculateMatches(applicant, jobs) {
    // Phase 1: rules
    const ruleFiltered = [];
    for (const job of jobs) {
        const evaluated = evaluateHardRules(applicant, job);
        if (!evaluated.passed) continue;
        ruleFiltered.push({
            ...job,
            distance_km: evaluated.distance === 0 ? "0.0" : evaluated.distance.toFixed(1),
            distance_score: evaluated.distanceScore
        });
    }

    if (ruleFiltered.length === 0) return [];

    // Phase 2: semantic
    const jobInputsForScoring = ruleFiltered.map(job => ({
        requiredSkillsText: `${job.job_title}. Required skills: ${safeParseArray(job.required_skills).join(', ')}`,
        descriptionText: condenseJobDescription(job.job_description),
        applicantSkills: applicant.appSkills
    }));

    const semanticResults = await getSkillMatchScores(applicant.appSkillsString, jobInputsForScoring);

    // Phase 3: hybrid
    const matched = [];
    for (let i = 0; i < ruleFiltered.length; i++) {
        const job = ruleFiltered[i];
        const scored = semanticResults[i] || { skillsSim: 0, descSim: 0, semanticRaw: 0 };

        const semanticScore = scored.semanticRaw * SEMANTIC_WEIGHT;
        const overallMatchPercentage = Math.round(job.distance_score + semanticScore);

        if (overallMatchPercentage >= MATCH_THRESHOLD) {
            matched.push({
                ...job,
                match_percentage: overallMatchPercentage,
                distance_score: Math.round(job.distance_score),
                semantic_similarity_raw: scored.semanticRaw.toFixed(2),
                skills_similarity: scored.skillsSim.toFixed(2),
                description_similarity: scored.descSim.toFixed(2)
            });
        }
    }

    matched.sort((a, b) => b.match_percentage - a.match_percentage);
    return matched;
}

// Build the applicant object consumed by calculateMatches().
function buildApplicantScoringContext(applicantRow) {
    const appSkillsArray = safeParseArray(applicantRow.skills);
    return {
        latitude: applicantRow.latitude,
        longitude: applicantRow.longitude,
        maxRadius: Number(applicantRow.travel_radius_km) || 5,
        appAccommodations: safeParseArray(applicantRow.accommodations_needed).map(a => a.toLowerCase()),
        appDisabilities: safeParseArray(applicantRow.disability_type).map(d => d.toLowerCase()),
        appSkills: appSkillsArray,
        appSkillsString: appSkillsArray.join(", ")
    };
}

// ---------------------------------------------------------
// ROUTE: SMART MATCHING ENGINE (uses shared calculateMatches)
// ---------------------------------------------------------
app.get('/api/applicant/:id/matches', async (req, res) => {
    const userId = req.params.id;

    try {
        const [applicantRows] = await db.execute(`
            SELECT latitude, longitude, travel_radius_km, accommodations_needed, skills, disability_type
            FROM applicant_profiles
            WHERE user_id = ?
        `, [userId]);

        if (applicantRows.length === 0) return res.status(404).json({ message: "Applicant not found." });

        const applicant = buildApplicantScoringContext(applicantRows[0]);

        const [jobs] = await db.execute(`
            SELECT jp.id, jp.employer_id, jp.job_title, jp.company_name, jp.job_description,
                   jp.job_type, jp.working_hours_per_week, jp.work_schedule,
                   jp.required_skills, jp.provided_accommodations, jp.accepted_disabilities,
                   jp.salary_range, jp.benefits, jp.latitude, jp.longitude, jp.max_applications,
                   u.email AS contact_email, u.phone AS contact_number, e.workplace_address, e.industry, 
                   e.company_logo, e.company_description
            FROM job_postings jp
            LEFT JOIN users u ON jp.employer_id = u.id
            LEFT JOIN employer_profiles e ON jp.employer_id = e.user_id
            WHERE jp.status = 'Active'
            AND (
                SELECT COUNT(*)
                FROM applications a
                WHERE a.job_id = jp.id AND a.status != 'Rejected'
            ) < IFNULL(jp.max_applications, 50)
        `);

        const matchedJobs = await calculateMatches(applicant, jobs);
        res.status(200).json(matchedJobs);

    } catch (error) {
        console.error("Smart Engine Error:", error.message);
        res.status(500).json({ message: "Error running matching algorithm." });
    }
});

app.post('/api/applications/apply', upload.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'certificate', maxCount: 1 }
]), async (req, res) => {

    const { applicant_id, job_id, cover_letter, use_existing_resume } = req.body;

    let resumePath = null;
    let certificatePath = null;

    if (use_existing_resume === 'true') {
        const [profileRows] = await db.execute(
            'SELECT resume_path FROM applicant_profiles WHERE user_id = ?',
            [applicant_id]
        );
        if (profileRows.length > 0) {
            resumePath = profileRows[0].resume_path;
        }
    } else if (req.files && req.files['resume']) {
        resumePath = req.files['resume'][0].path;
    }

    if (req.files && req.files['certificate']) {
        certificatePath = req.files['certificate'][0].path;
    }

    if (!applicant_id || !job_id) {
        return res.status(400).json({ message: "Missing applicant or job ID." });
    }

    if (!resumePath) {
        return res.status(400).json({ message: "A resume file is required to apply." });
    }

    try {
        const [userCheck] = await db.execute('SELECT IFNULL(account_status, "Active") as account_status FROM users WHERE id = ?', [applicant_id]);
        if (userCheck.length > 0 && (userCheck[0].account_status === 'Deactivated' || userCheck[0].account_status === 'Disabled')) {
            return res.status(403).json({ message: "Your account is deactivated. Please reactivate your account in Settings to apply for jobs." });
        }

        const [existing] = await db.execute(
            'SELECT id FROM applications WHERE applicant_id = ? AND job_id = ?',
            [applicant_id, job_id]
        );

                if (existing.length > 0) {
            return res.status(400).json({ message: "You have already applied for this job." });
        }

        // --- NEW RULE: Check if already hired for this job type ---
        const [newJobInfo] = await db.execute('SELECT job_type FROM job_postings WHERE id = ?', [job_id]);
        if (newJobInfo.length > 0) {
            const targetJobType = newJobInfo[0].job_type;

            const [existingHires] = await db.execute(`
                SELECT j.job_title, j.company_name 
                FROM applications a
                JOIN job_postings j ON a.job_id = j.id
                WHERE a.applicant_id = ? AND a.status = 'Hired' AND j.job_type = ?
            `, [applicant_id, targetJobType]);

            if (existingHires.length > 0) {
                const hiredAt = existingHires[0];
                return res.status(403).json({ 
                    message: `You are already hired at ${hiredAt.company_name} for a ${targetJobType} role. You cannot apply for other ${targetJobType} jobs.` 
                });
            }
        }

                // ---- Weekly application cap ----
        const weekStart = getWeekStart(new Date());
        const [weeklyCountRows] = await db.execute(
            `SELECT COUNT(*) AS total FROM applications WHERE applicant_id = ? AND applied_week_start = ?`,
            [applicant_id, weekStart]
        );
        const weeklyCount = weeklyCountRows[0].total || 0;

        if (weeklyCount >= APPLICATION_WEEKLY_HARD_CAP) {
            return res.status(429).json({
                message: `Weekly limit reached: you've submitted ${weeklyCount} of ${APPLICATION_WEEKLY_HARD_CAP} applications this week. Your allowance resets next Monday. Focus on your top Smart Matches in the meantime.`
            });
        }

        const [jobCheck] = await db.execute('SELECT max_applications FROM job_postings WHERE id = ?', [job_id]);
        if (jobCheck.length === 0) {
            return res.status(404).json({ message: "Job not found." });
        }
        const dynamicLimit = jobCheck[0].max_applications || 50;

        const [appCount] = await db.execute("SELECT COUNT(*) as total FROM applications WHERE job_id = ? AND status != 'Rejected'", [job_id]);
        if (appCount[0].total >= dynamicLimit) {
            return res.status(403).json({ message: `This job has reached its maximum limit of ${dynamicLimit} applications.` });
        }

        await db.execute(
            'INSERT INTO applications (applicant_id, job_id, status, resume_path, certificate_path, cover_letter, applied_week_start) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [applicant_id, job_id, 'Received', resumePath, certificatePath, cover_letter || null, weekStart]
        );

        const [jobRows] = await db.execute(
            "SELECT employer_id, job_title FROM job_postings WHERE id = ?",
            [job_id]
        );

        if (jobRows.length > 0) {
            const employerId = jobRows[0].employer_id;
            const jobTitle = jobRows[0].job_title;

            const [appRows] = await db.execute(
                "SELECT firstname, lastname FROM applicant_profiles WHERE user_id = ?",
                [applicant_id]
            );
            const applicantName = appRows.length > 0 ? `${appRows[0].firstname} ${appRows[0].lastname}` : "A new candidate";

            const alertTitle = `New Application: ${jobTitle}`;
            const alertMessage = `${applicantName} has just applied for your open ${jobTitle} role! Log in to your AbleWork dashboard to review their resume and pitch.`;

            await sendNotification(employerId, alertTitle, alertMessage, 'application');
        }

                        res.status(201).json({
                    message: "Application submitted successfully!",
                    weeklyUsage: {
                        used: weeklyCount + 1,
                        softCap: APPLICATION_WEEKLY_SOFT_CAP,
                        hardCap: APPLICATION_WEEKLY_HARD_CAP,
                        weekStart,
                        isSoftCapped: weeklyCount + 1 >= APPLICATION_WEEKLY_SOFT_CAP
                    }
                });
            } catch (error) {
                console.error("Application Submission Error:", error.message);
                res.status(500).json({ message: "Failed to submit application." });
            }
        });

app.put('/api/applications/:id/view', async (req, res) => {
    const applicationId = req.params.id;
    try {
        const [updateResult] = await db.execute(
            `UPDATE applications
             SET status = 'Under Review'
             WHERE id = ? AND status = 'Received'`,
            [applicationId]
        );

        if (updateResult.affectedRows > 0) {
            const [appDetails] = await db.execute(`
                SELECT a.applicant_id, j.job_title, j.company_name
                FROM applications a
                JOIN job_postings j ON a.job_id = j.id
                WHERE a.id = ?
            `, [applicationId]);

            if (appDetails.length > 0) {
                const { applicant_id, job_title, company_name } = appDetails[0];

                const alertTitle = `Application Update: Under Review`;
                const alertMessage = `Great news! Your application for the ${job_title} role at ${company_name} has been viewed and marked as Under Review.`;

                await sendNotification(applicant_id, alertTitle, alertMessage, 'update');
            }
        }

        res.status(200).json({ message: "Status updated to Under Review and applicant notified." });
    } catch (error) {
        console.error("View Status Update Error:", error.message);
        res.status(500).json({ message: "Failed to update status." });
    }
});

app.get('/api/applicant/:id/applications', async (req, res) => {
    const userId = req.params.id;

    try {
        const [applications] = await db.execute(`
            SELECT
                a.id as application_id, a.job_id, a.status, a.applied_at, a.employer_message,
                a.withdrawal_reasons, a.withdrawal_details, a.withdrawn_at,
                j.job_title, j.company_name, j.job_type, j.working_hours_per_week, j.work_schedule,
                j.job_description, j.salary_range, j.benefits, j.provided_accommodations, j.required_skills
            FROM applications a
            JOIN job_postings j ON a.job_id = j.id
            WHERE a.applicant_id = ?
            ORDER BY a.applied_at DESC
        `, [userId]);

                res.status(200).json(applications);
    } catch (error) {
        console.error("Tracker Fetch Error:", error.message);
        res.status(500).json({ message: "Failed to fetch applications." });
    }
});

app.get('/api/applicant/:id/application-usage', async (req, res) => {
    const userId = req.params.id;
    try {
        const weekStart = getWeekStart(new Date());
        const [rows] = await db.execute(
            `SELECT COUNT(*) AS total FROM applications WHERE applicant_id = ? AND applied_week_start = ?`,
            [userId, weekStart]
        );
        res.status(200).json({
            weekStart,
            used: rows[0].total || 0,
            softCap: APPLICATION_WEEKLY_SOFT_CAP,
            hardCap: APPLICATION_WEEKLY_HARD_CAP
        });
    } catch (error) {
        console.error("Application Usage Error:", error.message);
        res.status(500).json({ message: "Failed to fetch application usage." });
    }
});

app.get('/api/employer/:id/profile', async (req, res) => {
    const userId = req.params.id;

    try {
        const [rows] = await db.execute(`
            SELECT u.email,
                   u.phone,
                   u.verification_status,
                   u.account_status,
                   u.rejection_reason,
                   u.rejection_timestamp,
                   e.company_name, e.industry, e.job_role, e.workplace_address,
                   e.company_description, e.latitude, e.longitude, e.company_logo,
                   e.verification_document
            FROM users u
            JOIN employer_profiles e ON u.id = e.user_id
            WHERE u.id = ?
        `, [userId]);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Employer profile not found." });
        }

        res.status(200).json(rows[0]);
    } catch (error) {
        console.error("Employer Profile Error:", error.message);
        res.status(500).json({ message: "Server error fetching profile." });
    }
});

app.get('/api/employer/:id/dashboard-stats', async (req, res) => {
    const employerId = req.params.id;

    try {
        const [activeJobs] = await db.execute(
            `SELECT COUNT(*) as count FROM job_postings WHERE employer_id = ? AND status = 'Active'`,
            [employerId]
        );

        const [appStats] = await db.execute(
            `SELECT
                SUM(CASE WHEN a.status IN ('Pending', 'Received', 'Under Review') THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN a.status = 'Shortlisted' THEN 1 ELSE 0 END) as shortlisted_count
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             WHERE j.employer_id = ?`,
             [employerId]
        );

        const [recentActivity] = await db.execute(
            `SELECT a.id, a.applied_at AS created_at, a.status, j.job_title,
                    ap.firstname AS first_name, ap.lastname AS last_name
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             JOIN applicant_profiles ap ON a.applicant_id = ap.user_id
             WHERE j.employer_id = ?
             ORDER BY a.applied_at DESC
             LIMIT 5`,
             [employerId]
        );

        const [recentApps] = await db.execute(
            `SELECT a.applied_at
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             WHERE j.employer_id = ?
               AND a.applied_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)`,
             [employerId]
        );

        const chartData = [];
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        for (let i = 6; i >= 0; i--) {
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() - i);

            const dailyCount = recentApps.filter(row => {
                const rowDate = new Date(row.applied_at);
                return rowDate.getDate() === targetDate.getDate() &&
                       rowDate.getMonth() === targetDate.getMonth() &&
                       rowDate.getFullYear() === targetDate.getFullYear();
            }).length;

            chartData.push({
                name: dayNames[targetDate.getDay()],
                applications: dailyCount
            });
        }

        const [disabilityRows] = await db.execute(
            `SELECT ap.disability_type
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             JOIN applicant_profiles ap ON a.applicant_id = ap.user_id
             WHERE j.employer_id = ?`,
             [employerId]
        );

        const categoryMap = {
            'Motor & Neuromuscular': ['Paraplegia (Lower Body)', 'Hemiplegia (One Side)', 'Quadriplegia (All Limbs)', 'Cerebral Palsy', 'Limited Fine Motor Skills', 'Spinal Cord Injury', 'Muscular Dystrophy', 'Spina Bifida', 'Dwarfism', 'Scoliosis', 'Multiple Sclerosis', 'Chronic Pain', 'Wheelchair User', 'Paralysis'],
            'Vision Impairments': ['Blindness', 'Total Blindness', 'Partially Blind', 'Low Vision', 'Color Blindness'],
            'Hearing & Speech': ['Deafness', 'Hard of Hearing', 'Muteness', 'Speech Impairment'],
            'Amputation': ['Upper Limb Amputation (Left)', 'Upper Limb Amputation (Right)', 'Upper Limb Amputation (Both)', 'Lower Limb Amputation (Left)', 'Lower Limb Amputation (Right)', 'Lower Limb Amputation (Both)', 'Upper Limb Amputation', 'Lower Limb Amputation', 'Amputation'],
            'Polio': ['Polio (Upper Limbs)', 'Polio (Lower Limbs)', 'Polio (One Side)', 'Polio'],
            'Deafblindness': ['Deafblindness']
        };

        const categoryCounts = {
            'Motor & Neuromuscular': 0,
            'Vision Impairments': 0,
            'Hearing & Speech': 0,
            'Amputation': 0,
            'Polio': 0,
            'Deafblindness': 0
        };

        const categoryColors = {
            'Motor & Neuromuscular': '#2C7FFF',
            'Vision Impairments': '#10B981',
            'Hearing & Speech': '#F59E0B',
            'Amputation': '#8B5CF6',
            'Polio': '#EC4899',
            'Deafblindness': '#6B7280'
        };

        let totalMatchedCategories = 0;

        disabilityRows.forEach(row => {
            if (!row.disability_type) return;
            const dStr = row.disability_type.toLowerCase();

            for (const [category, keywords] of Object.entries(categoryMap)) {
                const hasMatch = keywords.some(k => dStr.includes(k.toLowerCase()));
                if (hasMatch) {
                    categoryCounts[category]++;
                    totalMatchedCategories++;
                }
            }
        });

        let disabilityData = Object.keys(categoryCounts).map(cat => ({
            name: cat,
            value: totalMatchedCategories > 0 ? Math.round((categoryCounts[cat] / totalMatchedCategories) * 100) : 0,
            count: categoryCounts[cat],
            color: categoryColors[cat]
        }));

        disabilityData.sort((a, b) => b.value - a.value);

        const [applicantPositionRows] = await db.execute(
            `SELECT j.job_title, ap.skills
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             JOIN applicant_profiles ap ON a.applicant_id = ap.user_id
             WHERE j.employer_id = ?`,
            [employerId]
        );

        const positionPalette = ['#2C7FFF', '#10B981', '#03045E', '#8B5CF6', '#F59E0B', '#EC4899'];
        const positionBuckets = new Map();
        const skillApplicantSets = new Map();

        applicantPositionRows.forEach((row, idx) => {
            const positionName = (row.job_title || 'General Role').trim();
            if (!positionBuckets.has(positionName)) {
                positionBuckets.set(positionName, {
                    name: positionName,
                    count: 0,
                    color: positionPalette[positionBuckets.size % positionPalette.length],
                    key: `pos_${positionBuckets.size}`,
                    skillFreq: new Map()
                });
            }

            const bucket = positionBuckets.get(positionName);
            bucket.count += 1;

            const parsedSkills = safeParseArray(row.skills);
            const uniqueSkillsForApplicant = new Set(
                parsedSkills.map(s => String(s || '').trim()).filter(Boolean)
            );

            uniqueSkillsForApplicant.forEach(skill => {
                bucket.skillFreq.set(skill, (bucket.skillFreq.get(skill) || 0) + 1);

                const lowerSkill = skill.toLowerCase();
                if (!skillApplicantSets.has(lowerSkill)) {
                    skillApplicantSets.set(lowerSkill, {
                        name: skill,
                        applicantKeys: new Set()
                    });
                }
                skillApplicantSets.get(lowerSkill).applicantKeys.add(`${idx}_${row.job_title || ''}`);
            });
        });

        const totalPositionApps = Array.from(positionBuckets.values())
            .reduce((sum, item) => sum + item.count, 0);

        const jobPositionData = Array.from(positionBuckets.values())
            .map(bucket => {
                const topSkills = Array.from(bucket.skillFreq.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3)
                    .map(([skillName]) => skillName);

                return {
                    name: bucket.name,
                    count: bucket.count,
                    value: totalPositionApps > 0 ? Math.round((bucket.count / totalPositionApps) * 100) : 0,
                    color: bucket.color,
                    key: bucket.key,
                    topSkills
                };
            })
            .sort((a, b) => b.count - a.count);

        const skillPalette = ['#2C7FFF', '#10B981', '#03045E', '#8B5CF6', '#EC4899', '#F59E0B'];
        const topSkillsData = Array.from(skillApplicantSets.values())
            .map((entry, idx) => ({
                name: entry.name,
                count: entry.applicantKeys.size,
                color: skillPalette[idx % skillPalette.length]
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        res.status(200).json({
            activeJobs: activeJobs[0].count || 0,
            pendingApps: appStats[0].pending_count || 0,
            shortlistedApps: appStats[0].shortlisted_count || 0,
            recentActivity: recentActivity,
            chartData: chartData,
            disabilityData: disabilityData,
            totalDisabilitiesCount: totalMatchedCategories,
            jobPositionData: jobPositionData,
            topSkillsData: topSkillsData
        });

    } catch (error) {
        console.error("Dashboard Stats Error:", error.message);
        res.status(500).json({ message: "Server error fetching stats." });
    }
});

app.get('/api/employer/:id/jobs', async (req, res) => {
    const userId = req.params.id;

    try {
        const [jobs] = await db.execute(`
            SELECT * FROM job_postings WHERE employer_id = ? ORDER BY created_at DESC
        `, [userId]);

        res.status(200).json(jobs);
    } catch (error) {
        console.error("Fetch Jobs Error:", error.message);
        res.status(500).json({ message: "Failed to fetch jobs." });
    }
});

// =========================================================
// FIX #3: Job creation now uses the SAME engine for notifications.
// =========================================================
app.post('/api/jobs/create', async (req, res) => {

    const {
        employer_id, job_title, company_name, job_description,
        job_type, working_hours_per_week, work_schedule,
        required_skills, provided_accommodations, accepted_disabilities,
        salary_range, benefits, latitude, longitude,
        max_applications
    } = req.body;

    try {
        const [users] = await db.execute('SELECT verification_status, IFNULL(account_status, "Active") as account_status FROM users WHERE id = ?', [employer_id]);

        if (users.length === 0 || users[0].verification_status !== 'Approved') {
            return res.status(403).json({ message: "You must be an approved employer to post jobs." });
        }

        if (users[0].account_status === 'Deactivated' || users[0].account_status === 'Disabled') {
            return res.status(403).json({ message: "Your account is deactivated. Please reactivate your account in Settings to post new jobs." });
        }

        let hoursToSave = null;
        if (working_hours_per_week !== undefined && working_hours_per_week !== null && working_hours_per_week !== '') {
            const n = Number(working_hours_per_week);
            if (!Number.isFinite(n) || n < 0 || n > MAX_WORKING_HOURS) {
                return res.status(400).json({ message: `Working hours per week must be between 0 and ${MAX_WORKING_HOURS}.` });
            }
            hoursToSave = Math.round(n);
        }

        const [result] = await db.execute(
            `INSERT INTO job_postings
             (employer_id, job_title, company_name, job_description, job_type, working_hours_per_week, work_schedule, required_skills, provided_accommodations, accepted_disabilities, salary_range, benefits, latitude, longitude, max_applications, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
            [
                employer_id ?? null,
                job_title ?? null,
                company_name ?? null,
                job_description ?? null,
                job_type || 'Full-time',
                hoursToSave,
                work_schedule || null,
                required_skills ? JSON.stringify(required_skills) : '[]',
                provided_accommodations ? JSON.stringify(provided_accommodations) : '[]',
                accepted_disabilities ? JSON.stringify(accepted_disabilities) : '[]',
                salary_range ?? null,
                benefits ? JSON.stringify(benefits) : '[]',
                latitude ?? null,
                longitude ?? null,
                max_applications || 50
            ]
        );

        const newJobId = result.insertId;

        try {
            const [newJobRows] = await db.execute("SELECT * FROM job_postings WHERE id = ?", [newJobId]);

            if (newJobRows.length > 0) {
                const job = newJobRows[0];

                const [applicants] = await db.execute(`
                    SELECT ap.*, u.id as user_id
                    FROM applicant_profiles ap
                    JOIN users u ON ap.user_id = u.id
                    WHERE u.verification_status = 'Approved'
                `);

                // For each applicant, run the SAME engine that /matches uses.
                // We evaluate jobs=[job] per applicant so semantics line up exactly.
                for (const applicantRow of applicants) {
                    const applicant = buildApplicantScoringContext(applicantRow);
                    const matches = await calculateMatches(applicant, [job]);

                    if (matches.length > 0) {
                        const overallMatchPercentage = matches[0].match_percentage;
                        const alertTitle = `New Smart Match: ${job.job_title}`;
                        const alertMessage = `Great news! A new opening for ${job.job_title} at ${job.company_name} matches your profile with a ${overallMatchPercentage}% score.`;

                        await sendNotification(applicantRow.user_id, alertTitle, alertMessage, 'match');
                    }
                }
            }
        } catch (matchError) {
            console.error("Smart Match Notification Error:", matchError.message);
        }

        res.status(201).json({ message: "Job posted successfully." });
    } catch (error) {
        console.error("Job Creation Error:", error.message);
        res.status(500).json({ message: "Server error posting job." });
    }
});

app.put('/api/jobs/:id', async (req, res) => {
    const jobId = req.params.id;
    const {
        job_title, job_description, job_type,
        working_hours_per_week, work_schedule,
        required_skills, provided_accommodations, accepted_disabilities,
        salary_range, benefits
    } = req.body;

    let hoursToSave = null;
    if (working_hours_per_week !== undefined && working_hours_per_week !== null && working_hours_per_week !== '') {
        const n = Number(working_hours_per_week);
        if (!Number.isFinite(n) || n < 0 || n > MAX_WORKING_HOURS) {
            return res.status(400).json({ message: `Working hours per week must be between 0 and ${MAX_WORKING_HOURS}.` });
        }
        hoursToSave = Math.round(n);
    }

    try {
        await db.execute(
            `UPDATE job_postings
             SET job_title = ?, job_description = ?, job_type = ?,
                 working_hours_per_week = ?, work_schedule = ?,
                 required_skills = ?, provided_accommodations = ?, accepted_disabilities = ?,
                 salary_range = ?, benefits = ?
             WHERE id = ?`,
            [
                job_title,
                job_description,
                job_type || 'Full-time',
                hoursToSave,
                work_schedule || null,
                JSON.stringify(required_skills || []),
                JSON.stringify(provided_accommodations || []),
                JSON.stringify(accepted_disabilities || []),
                salary_range ?? null,
                JSON.stringify(benefits || []),
                jobId
            ]
        );
        res.status(200).json({ message: "Job updated successfully." });
    } catch (error) {
        console.error("Job Update Error:", error.message);
        res.status(500).json({ message: "Server error updating job." });
    }
});

app.put('/api/jobs/:id/archive', async (req, res) => {
    const jobId = req.params.id;
    try {
        await db.execute(`UPDATE job_postings SET status = 'Archived' WHERE id = ?`, [jobId]);
        res.status(200).json({ message: "Job archived successfully." });
    } catch (error) {
        console.error("Archive Error:", error.message);
        res.status(500).json({ message: "Server error archiving job." });
    }
});

app.get('/api/employer/:id/applications', async (req, res) => {
    const employerId = req.params.id;

    try {
        const [applications] = await db.execute(`
            SELECT a.id as application_id, a.applicant_id, a.status as application_status, a.applied_at,
                   a.resume_path, a.certificate_path, a.cover_letter,
                   a.withdrawal_reasons, a.withdrawal_details, a.withdrawn_at,
                   j.job_title, j.id as job_id,
                   ap.firstname, ap.lastname, ap.skills, ap.accommodations_needed, ap.disability_type,
                   u.email, u.phone
            FROM applications a
            JOIN job_postings j ON a.job_id = j.id
            JOIN applicant_profiles ap ON a.applicant_id = ap.user_id
            JOIN users u ON ap.user_id = u.id
            WHERE j.employer_id = ?
            ORDER BY a.applied_at DESC
        `, [employerId]);

        res.status(200).json(applications);
    } catch (error) {
        console.error("Fetch Applications Error:", error.message);
        res.status(500).json({ message: "Server error fetching applications." });
    }
});

app.put('/api/applications/:id/status', async (req, res) => {
    const applicationId = req.params.id;
    const { status, employer_message, applicant_id, job_title, company_name } = req.body;

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        if (status === 'Hired') {
            const [appRows] = await connection.execute('SELECT job_id, applicant_id FROM applications WHERE id = ?', [applicationId]);
            
            if (appRows.length > 0) {
                const jobId = appRows[0].job_id;
                const applicantId = appRows[0].applicant_id;

                // 1. Check for double-hiring FIRST before updating anything
                const [existingHire] = await connection.execute(`
                    SELECT a.id 
                    FROM applications a
                    JOIN job_postings j ON a.job_id = j.id
                    JOIN job_postings current_job ON current_job.id = ?
                    WHERE a.applicant_id = ? 
                      AND j.employer_id = current_job.employer_id
                      AND a.status = 'Hired'
                      AND a.id != ?
                `, [jobId, applicantId, applicationId]);

                if (existingHire.length > 0) {
                    await connection.rollback();
                    connection.release();
                    return res.status(400).json({ 
                        message: "This applicant is already hired for another role at your company. You cannot hire them for a second role." 
                    });
                }

                // 2. Only if they pass the check, update the status
                await connection.execute(
                    "UPDATE applications SET status = ?, employer_message = ? WHERE id = ?",
                    [status, employer_message || null, applicationId]
                );

                // 3. Archive the job and reject others
                await connection.execute("UPDATE job_postings SET status = 'Archived' WHERE id = ?", [jobId]);
                await connection.execute(
                    "UPDATE applications SET status = 'Rejected', employer_message = 'The position has been filled.' WHERE job_id = ? AND id != ?",
                    [jobId, applicationId]
                );
            }
        } else {
            // Normal status update for Shortlisted, Rejected, etc.
            await connection.execute(
                "UPDATE applications SET status = ?, employer_message = ? WHERE id = ?",
                [status, employer_message || null, applicationId]
            );
        }

        await connection.commit();

        const alertTitle = `Application Status Update: ${status}`;
        const alertMessage = `Hello! Your application for the ${job_title} role at ${company_name} has been marked as ${status}. Please log in to your AbleWork dashboard for more details.`;

        await sendNotification(applicant_id, alertTitle, alertMessage, 'update');

        res.status(200).json({ message: "Status updated and applicant notified!" });
    } catch (error) {
        await connection.rollback();
        console.error("Status Update Error:", error.message);
        res.status(500).json({ error: "Failed to update status." });
    } finally {
        connection.release();
    }
});

app.put('/api/employer/:id/settings', upload.single('company_logo'), async (req, res) => {
    const userId = req.params.id;
    const { company_name, company_description, industry, email, latitude, longitude } = req.body;
    const company_logo = req.file ? req.file.path : null;

    try {
        await db.execute(`UPDATE users SET email = ? WHERE id = ?`, [email, userId]);

        if (company_logo) {
            await db.execute(
                `UPDATE employer_profiles
                 SET company_name = ?, company_description = ?, industry = ?, latitude = ?, longitude = ?, company_logo = ?
                 WHERE user_id = ?`,
                [company_name, company_description, industry, latitude, longitude, company_logo, userId]
            );
        } else {
            await db.execute(
                `UPDATE employer_profiles
                 SET company_name = ?, company_description = ?, industry = ?, latitude = ?, longitude = ?
                 WHERE user_id = ?`,
                [company_name, company_description, industry, latitude, longitude, userId]
            );
        }

        res.status(200).json({ message: "Profile updated successfully", logo_url: company_logo });
    } catch (error) {
        console.error("Settings Update Error:", error.message);
        res.status(500).json({ message: "Server error updating profile." });
    }
});

app.put('/api/applicant/:id/profile', upload.single('profile_picture'), async (req, res) => {
    const userId = req.params.id;
    const {
        residential_address, latitude, longitude, travel_radius_km,
        workplace_independence, accommodations_needed, skills, disability_type
    } = req.body;

    const profile_picture = req.file ? req.file.path : null;

    try {
        if (profile_picture) {
            await db.execute(
                `UPDATE applicant_profiles
                 SET residential_address = ?, latitude = ?, longitude = ?, travel_radius_km = ?,
                     workplace_independence = ?, accommodations_needed = ?, skills = ?, disability_type = ?, profile_picture = ?
                 WHERE user_id = ?`,
                [
                    residential_address,
                    latitude || null,
                    longitude || null,
                    travel_radius_km,
                    workplace_independence,
                    accommodations_needed,
                    skills,
                    disability_type,
                    profile_picture,
                    userId
                ]
            );
        } else {
            await db.execute(
                `UPDATE applicant_profiles
                 SET residential_address = ?, latitude = ?, longitude = ?, travel_radius_km = ?,
                     workplace_independence = ?, accommodations_needed = ?, skills = ?, disability_type = ?
                 WHERE user_id = ?`,
                [
                    residential_address,
                    latitude || null,
                    longitude || null,
                    travel_radius_km,
                    workplace_independence,
                    accommodations_needed,
                    skills,
                    disability_type,
                    userId
                ]
            );
        }
        res.status(200).json({ message: "Profile updated successfully.", profile_picture });
    } catch (error) {
        console.error("Profile Update Error:", error.message);
        res.status(500).json({ message: "Server error updating profile." });
    }
});

app.get('/api/admin/stats', async (req, res) => {
    try {
        const [applicantCount] = await db.execute(`SELECT COUNT(*) as count FROM applicant_profiles`);
        const [employerCount] = await db.execute(`SELECT COUNT(*) as count FROM employer_profiles`);

        const [activeJobs] = await db.execute(`SELECT COUNT(*) as count FROM job_postings WHERE status = 'Active'`);
        const [pendingEmpVerifications] = await db.execute(`SELECT COUNT(*) as count FROM users WHERE role = 'employer' AND verification_status = 'Pending'`);
        const [pendingAppVerifications] = await db.execute(`SELECT COUNT(*) as count FROM users WHERE role = 'applicant' AND verification_status = 'Pending'`);

        res.status(200).json({
            totalApplicants: applicantCount[0].count,
            totalEmployers: employerCount[0].count,
            activeJobs: activeJobs[0].count,
            pendingEmployers: pendingEmpVerifications[0].count,
            pendingApplicants: pendingAppVerifications[0].count
        });
    } catch (error) {
        console.error("Admin Stats Error:", error.message);
        res.status(500).json({ message: "Failed to fetch admin statistics." });
    }
});

app.get('/api/admin/employers/all', async (req, res) => {
    try {
        const [employers] = await db.execute(`
            SELECT u.id as user_id, u.email, u.created_at, u.verification_status, IFNULL(u.account_status, 'Active') as account_status, u.reverification_attempts,
                   e.company_name, e.industry, e.verification_document
            FROM users u
            JOIN employer_profiles e ON u.id = e.user_id
            WHERE u.role = 'employer'
            ORDER BY u.created_at DESC
        `);
        res.status(200).json(employers);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch employers." });
    }
});

app.get('/api/admin/applicants/all', async (req, res) => {
    try {
        const [applicants] = await db.execute(`
            SELECT u.id as user_id, u.email, u.created_at, u.verification_status, IFNULL(u.account_status, 'Active') as account_status, u.reverification_attempts,
                   a.firstname, a.lastname, a.disability_type, a.pwd_document_path
            FROM users u
            JOIN applicant_profiles a ON u.id = a.user_id
            WHERE u.role = 'applicant'
            ORDER BY u.created_at DESC
        `);
        res.status(200).json(applicants);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch applicants." });
    }
});

app.put('/api/admin/users/:id/verify', async (req, res) => {
    const { id } = req.params;
    const { status, rejection_reason } = req.body;

    try {

        if (status === 'Rejected') {
            await db.execute(
                `UPDATE users SET verification_status = ?, rejection_reason = ?, rejection_timestamp = NOW() WHERE id = ?`,
                [status, rejection_reason, id]
            );
        } else {
            await db.execute(
                `UPDATE users SET verification_status = ?, rejection_reason = NULL, rejection_timestamp = NULL WHERE id = ?`,
                [status, id]
            );
        }

        let alertTitle = '';
        let alertMessage = '';

        if (status === 'Approved') {
            alertTitle = 'AbleWork System: Account Verification Update';
            alertMessage = 'Your submitted verification documents have been reviewed and approved by the administration team. Your account standing is now Active. You may now access all platform features.';
        } else if (status === 'Rejected') {
            alertTitle = 'AbleWork System: Verification Document Issue';
            alertMessage = `Your recent verification document was not approved. Reason: ${rejection_reason || 'Did not meet platform standards'}. Please log in to your dashboard to review the feedback and resubmit.`;
        }

        if (alertTitle && alertMessage) {
            console.log(`Attempting to send email alert to User ID: ${id}`);
            await sendNotification(id, alertTitle, alertMessage, 'system');
        }

        const { actorId, actorRole } = getRequestActor(req);
        await logAuditAction({
            actorId,
            actorEmail: req.body?.actor_email || null,
            actorRole: actorRole || 'admin',
            action: status === 'Approved' ? 'VERIFY_APPROVE' : 'VERIFY_REJECT',
            targetUserId: Number(id),
            details: { status, rejection_reason: rejection_reason || null }
        });

        res.status(200).json({ message: `User status updated to ${status} and notified.` });
    } catch (error) {
        console.error("Verification Error:", error.message);
        res.status(500).json({ message: "Error updating user status." });
    }
});

app.put('/api/admin/users/:id/account-status', async (req, res) => {
    const { id } = req.params;
    // Added ticket_id here so we can resolve it in the same transaction
    const { account_status, penalty_days, reasons, ticket_id } = req.body;

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        if (account_status === 'Disabled') {
            const days = Number(penalty_days) || 7;
            const disabledUntil = new Date();
            disabledUntil.setDate(disabledUntil.getDate() + days);

            // 1. Update user database status
            await connection.execute(
                `UPDATE users 
                 SET account_status = 'Disabled',
                     disabled_until = ?,
                     disable_reasons = ?
                 WHERE id = ?`,
                [disabledUntil, JSON.stringify(reasons || []), id]
            );

            // 2. Resolve the open support ticket if provided
            if (ticket_id) {
                await connection.execute(
                    `UPDATE support_tickets SET status = 'Resolved' WHERE id = ?`,
                    [ticket_id]
                );
            }

            await connection.commit();

            // 3. Construct explicit email notification for the disabled user
            const reasonText = (reasons && reasons.length > 0) 
                ? `The specific violations reported against your account include: <strong>${reasons.join(', ')}</strong>.` 
                : 'Your account was reported for violations of our community standards.';
            
            const unlockDate = disabledUntil.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
            
            const emailTitle = 'Important: Your AbleWork Account has been Suspended';
            const emailMessage = `Your account has been temporarily disabled for a period of <strong>${days} days</strong> following an administrative review. <br><br> ${reasonText} <br><br> Your account will automatically be restored and accessible again on <strong>${unlockDate}</strong>. If you believe this was in error, please contact our support team.`;
            
            await sendNotification(id, emailTitle, emailMessage, 'system');

        } else {
            // Restore / Active User
            await connection.execute(
                `UPDATE users 
                 SET account_status = ?, disabled_until = NULL, disable_reasons = NULL
                 WHERE id = ?`,
                [account_status, id]
            );
            
            await connection.commit();

            if (account_status === 'Active') {
                await sendNotification(
                    id, 
                    'Account Restored', 
                    'Good news! Your account access has been restored. You can now log in and use all platform features again.', 
                    'system'
                );
            }
        }

        const { actorId, actorRole } = getRequestActor(req);
        await logAuditAction({
            actorId,
            actorEmail: req.body?.actor_email || null,
            actorRole: actorRole || 'admin',
            action: account_status === 'Disabled' ? 'DISABLE_USER' : 'RESTORE_USER',
            targetUserId: Number(id),
            details: { account_status, penalty_days: penalty_days || null, reasons: reasons || [], ticket_id: ticket_id || null }
        });

        res.status(200).json({ success: true, message: `Account status updated to ${account_status}.` });
    } catch (error) {
        await connection.rollback();
        console.error("Account Status Update Error:", error.message);
        res.status(500).json({ message: 'Failed to update account status' });
    } finally {
        connection.release();
    }
});


app.get('/api/setup-admin', async (req, res) => {
    try {
        const adminEmail = "admin@ablework.com";
        const adminPassword = "admin123";

        const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [adminEmail]);
        if (existing.length > 0) {
            return res.status(200).json({ message: "Admin already exists!" });
        }

        const hashedPassword = await bcrypt.hash(adminPassword, 10);

        await db.execute(
            `INSERT INTO users (email, phone, password_hash, ui_preference, verification_status, role)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [adminEmail, '000-000-0000', hashedPassword, 'default', 'Approved', 'admin']
        );

        res.status(201).json({ message: "Admin account created successfully!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to create admin" });
    }
});

app.get('/api/admin/analytics/annual', async (req, res) => {
    try {
        const [userGrowth] = await db.execute(`
            SELECT MONTH(created_at) as month, COUNT(*) as total
            FROM users
            WHERE YEAR(created_at) = YEAR(CURDATE())
            GROUP BY MONTH(created_at)
            ORDER BY month
        `);

        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const formattedData = months.map((month, index) => {
            const userStat = userGrowth.find(u => u.month === index + 1);
            return {
                name: month,
                users: userStat ? userStat.total : 0
            };
        });

        res.status(200).json(formattedData);
    } catch (error) {
        console.error("Analytics Error:", error.message);
        res.status(500).json({ message: "Error fetching analytics." });
    }
});

app.get('/api/skills/popular', async (req, res) => {
    try {
        const [jobs] = await db.execute(`
            SELECT required_skills
            FROM job_postings
            WHERE status = 'Active'
        `);

        let skillCounts = {};

        jobs.forEach(job => {
            const skills = safeParseArray(job.required_skills);

            skills.forEach(skill => {
                if (skill) {
                    skillCounts[skill] = (skillCounts[skill] || 0) + 1;
                }
            });
        });

        const sortedSkills = Object.keys(skillCounts).sort((a, b) => skillCounts[b] - skillCounts[a]);

        res.status(200).json(sortedSkills);
    } catch (error) {
        console.error("Fetch Skills Error:", error.message);
        res.status(500).json({ message: "Error fetching popular skills." });
    }
});

app.post('/api/users/:id/resubmit', upload.array('document', 2), async (req, res) => {
    const userId = req.params.id;
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    try {
        if (clientIp) {
            const [ipCheck] = await db.execute(
                'SELECT SUM(reverification_attempts) as total_attempts FROM users WHERE ip_address = ?',
                [clientIp]
            );
            const attempts = ipCheck[0].total_attempts || 0;
            if (attempts >= 3) {
                return res.status(403).json({
                    message: "Security Lock: Maximum reverification attempts (3) reached for your network. Please contact support."
                });
            }
        }

        const [userRows] = await db.execute(`
            SELECT verification_status, rejection_timestamp, role
            FROM users
            WHERE id = ?
        `, [userId]);

        if (userRows.length === 0) return res.status(404).json({ message: "User not found." });
        const user = userRows[0];

        if (user.verification_status === 'Rejected' && user.rejection_timestamp) {
            const rejectionDate = new Date(user.rejection_timestamp);
            const currentDate = new Date();
            const diffTime = Math.abs(currentDate - rejectionDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays <= 7) {
                const daysLeft = 8 - diffDays;
                return res.status(403).json({
                    message: `Security Lock: You must wait ${daysLeft} more day(s) before resubmitting your document.`
                });
            }
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: "No document file provided." });
        }

        if (user.role === 'applicant') {
            const filePath = req.files[0].path;
            await db.execute(`
                UPDATE applicant_profiles
                SET pwd_document_path = ?
                WHERE user_id = ?
            `, [filePath, userId]);
        } else {
            const pathsArray = req.files.map(file => file.path);
            const documentPaths = JSON.stringify(pathsArray);
            await db.execute(`
                UPDATE employer_profiles
                SET verification_document = ?
                WHERE user_id = ?
            `, [documentPaths, userId]);
        }

        await db.execute(`
            UPDATE users
            SET verification_status = 'Pending',
                rejection_reason = NULL,
                rejection_timestamp = NULL,
                ip_address = ?,
                reverification_attempts = reverification_attempts + 1
            WHERE id = ?
        `, [clientIp, userId]);

        res.status(200).json({ message: "Document(s) resubmitted successfully. Your account is back under review." });

    } catch (error) {
        console.error("Resubmit Error:", error.message);
        res.status(500).json({ message: "Error processing document." });
    }
});

app.put('/api/applicant/:id/credentials', async (req, res) => {
    const userId = req.params.id;
    const { email, currentPassword, newPassword } = req.body;

    try {
        const [users] = await db.execute('SELECT password_hash FROM users WHERE id = ?', [userId]);
        if (users.length === 0) return res.status(404).json({ message: "User not found." });
        const user = users[0];

        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ message: "Current password is required to set a new password." });
            }
            const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
            if (!isMatch) {
                return res.status(401).json({ message: "Incorrect current password." });
            }

            const hashedNewPassword = await bcrypt.hash(newPassword, 10);
            await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hashedNewPassword, userId]);
            return res.status(200).json({ message: "Password updated successfully." });
        }

        if (email && !newPassword) {
            await db.execute('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
            return res.status(200).json({ message: "Email updated successfully." });
        }

        res.status(400).json({ message: "No valid updates provided." });
    } catch (error) {
        console.error("Credentials Update Error:", error.message);
        res.status(500).json({ message: "Server error updating credentials." });
    }
});

app.put('/api/employer/:id/credentials', async (req, res) => {
    const userId = req.params.id;
    const { email, currentPassword, newPassword } = req.body;

    try {
        const [users] = await db.execute('SELECT password_hash FROM users WHERE id = ?', [userId]);
        if (users.length === 0) return res.status(404).json({ message: "User not found." });
        const user = users[0];

        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ message: "Current password is required to set a new password." });
            }
            const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
            if (!isMatch) {
                return res.status(401).json({ message: "Incorrect current password." });
            }

            const hashedNewPassword = await bcrypt.hash(newPassword, 10);
            await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hashedNewPassword, userId]);
            return res.status(200).json({ message: "Password updated successfully." });
        }

        if (email && !newPassword) {
            await db.execute('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
            return res.status(200).json({ message: "Email updated successfully." });
        }

        res.status(400).json({ message: "No valid updates provided." });
    } catch (error) {
        console.error("Credentials Update Error:", error.message);
        res.status(500).json({ message: "Server error updating credentials." });
    }
});

app.put('/api/users/:id/deactivate', async (req, res) => {
    const userId = req.params.id;
    try {
        await db.execute(`UPDATE users SET account_status = 'Disabled' WHERE id = ?`, [userId]);
        res.status(200).json({ message: "Account has been deactivated." });
    } catch (error) {
        res.status(500).json({ message: "Failed to deactivate account." });
    }
});

app.delete('/api/users/:id', async (req, res) => {
    const userId = req.params.id;
    const { password } = req.body;

    try {
        const [users] = await db.execute('SELECT password_hash FROM users WHERE id = ?', [userId]);
        if (users.length === 0) return res.status(404).json({ message: "User not found." });

        const isMatch = await bcrypt.compare(password, users[0].password_hash);
        if (!isMatch) return res.status(401).json({ message: "Incorrect password. Deletion aborted." });

        await db.execute('DELETE FROM applicant_profiles WHERE user_id = ?', [userId]);
        await db.execute('DELETE FROM employer_profiles WHERE user_id = ?', [userId]);
        await db.execute('DELETE FROM users WHERE id = ?', [userId]);

        res.status(200).json({ message: "Account permanently deleted." });
    } catch (error) {
        console.error("Deletion Error:", error.message);
        res.status(500).json({ message: "Server error deleting account." });
    }
});

app.get('/api/users/:id/notifications', async (req, res) => {
    try {
        const [notifications] = await db.execute(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC",
            [req.params.id]
        );
        res.status(200).json(notifications);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch notifications." });
    }
});

app.put('/api/notifications/:id/read', async (req, res) => {
    try {
        await db.execute("UPDATE notifications SET is_read = TRUE WHERE id = ?", [req.params.id]);
        res.status(200).json({ message: "Marked as read." });
    } catch (error) {
        res.status(500).json({ error: "Failed to update notification." });
    }
});

app.post('/api/users/:id/request-otp', async (req, res) => {
    const userId = req.params.id;
    const { email, type } = req.body;

    try {
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 15 * 60000);

        await db.execute(
            "UPDATE users SET otp_code = ?, otp_expires = ? WHERE id = ?",
            [otpCode, expires, userId]
        );

        const subjectLine = type === 'email' ? 'Verify your new Email Address' : 'Verify your Password Change';
        const messageBody = `<p>Hello!</p><p>Your 6-digit AbleWork verification code is: <strong>${otpCode}</strong></p><p>This code will expire in 15 minutes. If you did not request this change, please ignore this email.</p>`;

        const { error } = await resend.emails.send({
            from: 'AbleWork Security <no-reply@ableworksystem.online>',
            to: email,
            subject: subjectLine,
            html: messageBody
        });

        if (error) {
            console.error("Resend API Error:", error);
        }

        res.status(200).json({ message: "Verification code sent successfully." });

    } catch (error) {
        console.error("Failed to generate OTP:", error.message);
        res.status(500).json({ message: "Server error sending verification code." });
    }
});

app.put('/api/users/:id/toggle-status', async (req, res) => {
    const userId = req.params.id;
    const { action } = req.body;

    try {
        const newStatus = action === 'deactivate' ? 'Deactivated' : 'Active';

        await db.execute(
            "UPDATE users SET account_status = ? WHERE id = ?",
            [newStatus, userId]
        );

        const [users] = await db.execute('SELECT role FROM users WHERE id = ?', [userId]);

        if (users.length > 0) {
            const role = users[0].role;

            if (role === 'employer') {
                if (newStatus === 'Deactivated') {
                    await db.execute(
                        "UPDATE job_postings SET status = 'Hidden' WHERE employer_id = ? AND status = 'Active'",
                        [userId]
                    );
                } else if (newStatus === 'Active') {
                    await db.execute(
                        "UPDATE job_postings SET status = 'Active' WHERE employer_id = ? AND status = 'Hidden'",
                        [userId]
                    );
                }
            }
            else if (role === 'applicant' && newStatus === 'Deactivated') {
                await db.execute(
                    "UPDATE applications SET status = 'Withdrawn', employer_message = 'Applicant deactivated their account.' WHERE applicant_id = ? AND status IN ('Received', 'Under Review')",
                    [userId]
                );
            }
        }

        res.status(200).json({
            message: `Account successfully ${newStatus.toLowerCase()}.`,
            status: newStatus
        });
    } catch (error) {
        console.error("Toggle Status Error:", error.message);
        res.status(500).json({ message: "Server error toggling account status." });
    }
});

app.post('/api/auth/forgot-password', async (req, res) => {
    const { email } = req.body;
    try {
        const [users] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (users.length === 0) return res.status(404).json({ message: "No account found with that email address." });

        const userId = users[0].id;
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expires = new Date(Date.now() + 15 * 60000);

        await db.execute(
            "UPDATE users SET otp_code = ?, otp_expires = ? WHERE id = ?",
            [otpCode, expires, userId]
        );

        const { error } = await resend.emails.send({
            from: 'AbleWork Security <no-reply@ableworksystem.online>',
            to: email,
            subject: 'AbleWork Password Reset Code',
            html: `<p>Hello,</p><p>We received a request to reset your AbleWork password.</p><p>Your 6-digit recovery code is: <strong>${otpCode}</strong></p><p>This code will expire in 15 minutes. If you did not request this change, please ignore this email.</p>`
        });

        if (error) {
            console.error("Resend API Error:", error);
        }

        res.status(200).json({ message: "Recovery code sent to your email!" });
    } catch (error) {
        console.error("Forgot Password Error:", error.message);
        res.status(500).json({ message: "Server error sending recovery code." });
    }
});

app.post('/api/auth/reset-password', async (req, res) => {
    const { email, otpCode, newPassword } = req.body;
    try {
        const [users] = await db.execute('SELECT id, otp_code, otp_expires FROM users WHERE email = ?', [email]);
        if (users.length === 0) return res.status(404).json({ message: "User not found." });

        const user = users[0];

        if (user.otp_code !== otpCode) return res.status(400).json({ message: "Invalid recovery code." });

        if (new Date() > new Date(user.otp_expires)) {
            return res.status(400).json({ message: "Recovery code has expired. Please request a new one." });
        }

        if (!isValidPassword(newPassword)) {
            return res.status(400).json({ message: "New password must be at least 8 characters long, with an uppercase, lowercase, number, and special character." });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await db.execute(
            "UPDATE users SET password_hash = ?, otp_code = NULL, otp_expires = NULL WHERE id = ?",
            [hashedPassword, user.id]
        );

        res.status(200).json({ message: "Password successfully reset!" });
    } catch (error) {
        console.error("Reset Password Error:", error.message);
        res.status(500).json({ message: "Server error resetting password." });
    }
});

app.post('/api/users/:id/verify-password', async (req, res) => {
    const userId = req.params.id;
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ message: "Password is required." });
    }

    try {
        const [users] = await db.execute('SELECT password_hash FROM users WHERE id = ?', [userId]);

        if (users.length === 0) {
            return res.status(404).json({ message: "User not found." });
        }

        const isMatch = await bcrypt.compare(password, users[0].password_hash);

        if (!isMatch) {
            return res.status(401).json({ message: "Incorrect password." });
        }

        res.status(200).json({ message: "Password verified successfully." });

    } catch (error) {
        console.error("Password Verification Error:", error.message);
        res.status(500).json({ message: "Server error verifying password." });
    }
});

// ---------------------------------------------------------
// ROUTE: APPLICANT WITHDRAWS / DECLINES A POSITION
// Handles Received, Under Review, Shortlisted, AND Hired.
// ---------------------------------------------------------
app.put('/api/applications/:id/withdraw', async (req, res) => {
    const applicationId = req.params.id;
    const { reasons, details } = req.body;

    // Validate reason checklist — at least one reason required
    if (!Array.isArray(reasons) || reasons.length === 0) {
    return res.status(400).json({
        message: "Please select at least one reason for withdrawing."
    });
    }

    // Sanity checks — keys are opaque to the backend, but we bound their shape.
    const validReasons = reasons
        .filter(r => typeof r === 'string')
        .map(r => r.trim())
        .filter(Boolean)
        .slice(0, 10); // max 10 reasons

    if (validReasons.length === 0) {
        return res.status(400).json({
            message: "Invalid withdrawal reasons provided."
        });
    }

    if (typeof details === 'string' && details.length > 2000) {
        return res.status(400).json({
            message: "Withdrawal details are too long (max 2000 characters)."
        });
    }

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        const [rows] = await connection.execute(
            `SELECT a.id, a.applicant_id, a.status, a.job_id,
                    j.job_title, j.company_name, j.employer_id
             FROM applications a
             JOIN job_postings j ON a.job_id = j.id
             WHERE a.id = ?`,
            [applicationId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            connection.release();
            return res.status(404).json({ message: "Application not found." });
        }

        const app = rows[0];
        const WITHDRAWABLE_STATUSES = ['Received', 'Under Review', 'Shortlisted', 'Hired'];

        if (!WITHDRAWABLE_STATUSES.includes(app.status)) {
            await connection.rollback();
            connection.release();
            return res.status(400).json({
                message: `Cannot withdraw this application. It is currently "${app.status}".`
            });
        }

        const wasHired = app.status === 'Hired';

        // 1. Mark the application withdrawn with reason data
        await connection.execute(
            `UPDATE applications
             SET status = 'Withdrawn',
                 withdrawal_reasons = ?,
                 withdrawal_details = ?,
                 withdrawn_at = NOW(),
                 employer_message = 'The applicant has withdrawn from this position.'
             WHERE id = ?`,
            [JSON.stringify(validReasons), details || null, applicationId]
        );

        // 2. If the applicant was Hired, re-open the job so the employer can refill it
        if (wasHired) {
            await connection.execute(
                "UPDATE job_postings SET status = 'Active' WHERE id = ? AND status = 'Archived'",
                [app.job_id]
            );
        }

        await connection.commit();

        // 3. Notify employer (email + in-app), after commit
        const reasonLabel = reasons.join(', ');
        const alertTitle = wasHired
            ? `Applicant Declined Hired Position: ${app.job_title}`
            : `Application Withdrawn: ${app.job_title}`;
        const alertMessage = wasHired
            ? `The candidate you hired for ${app.job_title} has withdrawn from the position. Reason: ${reasonLabel}. The job posting has been re-opened so you can fill the role again.`
            : `A candidate has withdrawn their application for ${app.job_title}. Reason: ${reasonLabel}.`;

        await sendNotification(app.employer_id, alertTitle, alertMessage, 'withdrawal');

        res.status(200).json({
            message: wasHired
                ? "You have withdrawn from this position. The job has been re-opened for other applicants."
                : "Application successfully withdrawn.",
            wasHired
        });

    } catch (error) {
        await connection.rollback();
        console.error("Withdraw Error:", error.message);
        res.status(500).json({ message: "Failed to withdraw application." });
    } finally {
        connection.release();
    }
});
// ---------------------------------------------------------
// ROUTE: LIGHTWEIGHT STATUS CHECK (FOR REAL-TIME POLLING)
// ---------------------------------------------------------
app.get('/api/users/:id/status', async (req, res) => {
    const userId = req.params.id;
    try {
        const [rows] = await db.execute(
            'SELECT verification_status, account_status, rejection_reason, otp_code FROM users WHERE id = ?', 
            [userId]
        );
        
        if (rows.length === 0) return res.status(404).json({ error: "User not found." });
        
        res.status(200).json(rows[0]);
    } catch (error) {
        console.error("Status Check Error:", error.message);
        res.status(500).json({ error: "Server error checking status." });
    }
});

// ---------------------------------------------------------
// ROUTE: SUBMIT SUPPORT TICKET
// ---------------------------------------------------------
const SUPPORT_REASONS = new Set([
    'Harassment or Bullying',
    'Discriminatory Job Posting',
    'Fake or Scam Job Offer',
    'Inappropriate or Offensive Content',
    'Spam or Duplicate Posting',
    'Unresponsive Employer',
    'Misleading Company Information',
    'Account Impersonation',
    'Payment or Fee Request',
    'Other'
]);

app.post('/api/support/ticket', upload.single('proof_image'), async (req, res) => {
    // Added reported_user_id to the destructuring
    const { userId, userName, userEmail, userRole, subject, message, reported_user_id } = req.body;
    const imagePath = req.file ? req.file.path : null;

    let rawReasons = req.body.reasons;
    if (typeof rawReasons === 'string') {
        try { rawReasons = JSON.parse(rawReasons); } catch (e) { rawReasons = []; }
    }

    const reasons = Array.isArray(rawReasons)
        ? rawReasons
            .filter(r => typeof r === 'string')
            .map(r => r.trim())
            .filter(r => SUPPORT_REASONS.has(r))
            .slice(0, 10)
        : [];

    if (reasons.length === 0) {
        return res.status(400).json({ message: "Please select at least one report reason." });
    }

    if (!subject || !message) {
        return res.status(400).json({ message: "Subject and message are required." });
    }

    try {
        await db.execute(
            `INSERT INTO support_tickets
             (user_id, user_name, user_email, user_role, reasons, subject, message, image_path, reported_user_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId || null,
                userName || 'Guest',
                userEmail || 'N/A',
                userRole || 'Guest',
                JSON.stringify(reasons),
                subject,
                message,
                imagePath,
                reported_user_id || null // Save the reported user ID!
            ]
        );

        res.status(201).json({ message: "Support ticket submitted successfully. Our team will review this shortly." });
    } catch (error) {
        console.error("Support Ticket Error:", error.message);
        res.status(500).json({ message: "Server error submitting support ticket." });
    }
});

// ---------------------------------------------------------
// ROUTE: ADMIN - FETCH ALL SUPPORT TICKETS
// ---------------------------------------------------------
app.get('/api/admin/support/tickets', async (req, res) => {
    const { reported_user_id, status } = req.query;

    try {
        let query = `SELECT * FROM support_tickets`;
        const conditions = [];
        const params = [];

        if (reported_user_id) {
            params.push(reported_user_id);
            conditions.push(`reported_user_id = ?`);
        }
        if (status) {
            params.push(status);
            conditions.push(`status = ?`);
        }

        if (conditions.length > 0) {
            query += ` WHERE ` + conditions.join(' AND ');
        }
        query += ` ORDER BY created_at DESC`;

        const [tickets] = await db.execute(query, params);
        
        const formatted = tickets.map(t => {
            let parsedReasons = [];
            if (t.reasons) {
                // If it's a comma-separated string, split it. If it's JSON, parse it.
                try {
                    parsedReasons = JSON.parse(t.reasons);
                } catch (e) {
                    parsedReasons = String(t.reasons).split(',').map(r => r.trim()).filter(Boolean);
                }
            }
            return { ...t, reasons: parsedReasons };
        });
        
        res.status(200).json(formatted);
    } catch (error) {
        console.error("Fetch Tickets Error:", error.message);
        res.status(500).json({ message: "Server error fetching tickets." });
    }
});

// ---------------------------------------------------------
// ROUTE: ADMIN - UPDATE TICKET STATUS
// ---------------------------------------------------------
app.put('/api/admin/support/tickets/:id/status', async (req, res) => {
    const ticketId = req.params.id;
    const { status } = req.body; // 'Resolved' or 'Open'
    
    try {
        await db.execute(`UPDATE support_tickets SET status = ? WHERE id = ?`, [status, ticketId]);
        res.status(200).json({ message: `Ticket marked as ${status}.` });
    } catch (error) {
        console.error("Update Ticket Error:", error.message);
        res.status(500).json({ message: "Server error updating ticket." });
    }
});

// ---------------------------------------------------------
// SUPERADMIN: ADMIN MANAGEMENT & AUDIT LOGS
// ---------------------------------------------------------
app.get('/api/setup-superadmin', async (req, res) => {
    try {
        const superAdminEmail = process.env.SUPERADMIN_EMAIL || "superadmin@ablework.com";
        const superAdminPassword = process.env.SUPERADMIN_PASSWORD || "SuperAdmin@123";

        if (!isValidPassword(superAdminPassword)) {
            return res.status(400).json({ error: "Superadmin password must meet password policy requirements." });
        }

        const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [superAdminEmail]);
        if (existing.length > 0) {
            return res.status(200).json({ message: "Superadmin already exists!" });
        }

        const hashedPassword = await bcrypt.hash(superAdminPassword, 10);

        await db.execute(
            `INSERT INTO users (email, phone, password_hash, ui_preference, verification_status, account_status, role)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [superAdminEmail, '000-000-0000', hashedPassword, 'default', 'Approved', 'Active', 'superadmin']
        );

        res.status(201).json({ message: "Superadmin account created successfully!" });
    } catch (error) {
        console.error("Setup Superadmin Error:", error.message);
        res.status(500).json({ error: "Failed to create superadmin" });
    }
});

app.get('/api/superadmin/admins', async (req, res) => {
    try {
        const [admins] = await db.execute(`
            SELECT id, email, phone, IFNULL(account_status, 'Active') AS account_status, created_at
            FROM users
            WHERE role = 'admin'
            ORDER BY created_at DESC
        `);
        res.status(200).json(admins);
    } catch (error) {
        console.error("Fetch Admins Error:", error.message);
        res.status(500).json({ message: "Failed to fetch admins." });
    }
});

app.post('/api/superadmin/admins', async (req, res) => {
    const { email, phone, password, actor_id, actor_email } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required." });
    }
    if (!isValidPassword(password)) {
        return res.status(400).json({
            message: "Password must be at least 8 characters long, with an uppercase, lowercase, number, and special character."
        });
    }

    try {
        const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: "Email is already registered." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await db.execute(
            `INSERT INTO users (email, phone, password_hash, ui_preference, verification_status, account_status, role)
             VALUES (?, ?, ?, 'default', 'Approved', 'Active', 'admin')`,
            [email, phone || '000-000-0000', hashedPassword]
        );

        await logAuditAction({
            actorId: actor_id || null,
            actorEmail: actor_email || null,
            actorRole: 'superadmin',
            action: 'CREATE_ADMIN',
            targetUserId: result.insertId,
            details: { email }
        });

        res.status(201).json({ message: "Admin account created successfully.", adminId: result.insertId });
    } catch (error) {
        console.error("Create Admin Error:", error.message);
        res.status(500).json({ message: "Failed to create admin account." });
    }
});

app.put('/api/superadmin/admins/:id/status', async (req, res) => {
    const adminId = req.params.id;
    const { account_status, actor_id, actor_email } = req.body;

    if (!['Active', 'Disabled'].includes(account_status)) {
        return res.status(400).json({ message: "Invalid account status." });
    }

    try {
        await db.execute(
            `UPDATE users
             SET account_status = ?, disabled_until = NULL, disable_reasons = NULL
             WHERE id = ? AND role = 'admin'`,
            [account_status, adminId]
        );

        await logAuditAction({
            actorId: actor_id || null,
            actorEmail: actor_email || null,
            actorRole: 'superadmin',
            action: account_status === 'Disabled' ? 'DISABLE_ADMIN' : 'RESTORE_ADMIN',
            targetUserId: Number(adminId),
            details: { account_status }
        });

        res.status(200).json({ message: `Admin account set to ${account_status}.` });
    } catch (error) {
        console.error("Update Admin Status Error:", error.message);
        res.status(500).json({ message: "Failed to update admin status." });
    }
});

async function logSystemError({ level = 'ERROR', source = 'backend', message, details = null }) {
    try {
        await db.execute(
            `INSERT INTO system_error_logs (level, source, message, details)
             VALUES (?, ?, ?, ?)`,
            [
                level,
                String(source).slice(0, 120),
                String(message || 'Unknown error').slice(0, 2000),
                details ? String(typeof details === 'string' ? details : JSON.stringify(details)).slice(0, 4000) : null
            ]
        );
    } catch (logErr) {
        console.error("Failed to write to system_error_logs:", logErr.message);
    }
}

app.get('/api/superadmin/audit-logs', async (req, res) => {
    try {
        const [logs] = await db.execute(`
            SELECT * FROM audit_logs
            ORDER BY created_at DESC
            LIMIT 100
        `);
        res.status(200).json(logs);
    } catch (error) {
        console.error("Audit Logs Fetch Error:", error.message);
        await logSystemError({ level: 'ERROR', source: 'GET /api/superadmin/audit-logs', message: error.message });
        res.status(500).json({ message: "Failed to fetch audit logs." });
    }
});

app.get('/api/superadmin/system-health', async (req, res) => {
    const start = Date.now();
    try {
        await db.execute('SELECT 1');
        const latencyMs = Date.now() - start;
        res.status(200).json({
            status: 'Healthy',
            database: 'Connected',
            latencyMs,
            uptimeSeconds: Math.floor(process.uptime()),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        const latencyMs = Date.now() - start;
        await logSystemError({
            level: 'CRITICAL',
            source: 'database',
            message: `Database check failed: ${error.message}`,
            details: { code: error.code || null, errno: error.errno || null }
        });
        res.status(503).json({
            status: 'Degraded',
            database: 'Disconnected / Error',
            error: error.message,
            latencyMs,
            timestamp: new Date().toISOString()
        });
    }
});

app.get('/api/superadmin/error-logs', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT * FROM system_error_logs
            ORDER BY created_at DESC
            LIMIT 100
        `);
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error Logs Fetch Error:", error.message);
        res.status(500).json({ message: "Failed to fetch system error logs." });
    }
});

app.get('/api/superadmin/accounts', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT id, email, phone, role, verification_status, IFNULL(account_status, 'Active') AS account_status, created_at
            FROM users
            WHERE role IN ('admin', 'employer', 'applicant')
            ORDER BY created_at DESC
            LIMIT 200
        `);
        res.status(200).json(rows);
    } catch (error) {
        console.error("Superadmin Accounts Fetch Error:", error.message);
        await logSystemError({ level: 'ERROR', source: 'GET /api/superadmin/accounts', message: error.message });
        res.status(500).json({ message: "Failed to fetch accounts." });
    }
});

app.put('/api/superadmin/accounts/:id/status', async (req, res) => {
    const targetId = req.params.id;
    const { account_status, actor_id, actor_email } = req.body;

    if (!['Active', 'Disabled', 'Deactivated'].includes(account_status)) {
        return res.status(400).json({ message: "Invalid account status." });
    }

    try {
        await db.execute(
            `UPDATE users
             SET account_status = ?, disabled_until = NULL, disable_reasons = NULL
             WHERE id = ? AND role != 'superadmin'`,
            [account_status, targetId]
        );

        await logAuditAction({
            actorId: actor_id || null,
            actorEmail: actor_email || null,
            actorRole: 'superadmin',
            action: `SET_ACCOUNT_${account_status.toUpperCase()}`,
            targetUserId: Number(targetId),
            details: { account_status }
        });

        res.status(200).json({ message: `Account status updated to ${account_status}.` });
    } catch (error) {
        console.error("Superadmin Account Status Error:", error.message);
        await logSystemError({ level: 'ERROR', source: 'PUT /api/superadmin/accounts/:id/status', message: error.message });
        res.status(500).json({ message: "Failed to update account status." });
    }
});

// ---------------------------------------------------------
// AUTOMATED GHOSTING PREVENTION (Runs every 24 hours)
// ---------------------------------------------------------
const autoRejectStaleApplications = async () => {
    console.log("Running automated check for stale applications...");
    try {
        // 1. Find applications stuck in 'Received' or 'Under Review' for more than 14 days
        const [staleApps] = await db.execute(`
            SELECT a.id, a.applicant_id, j.job_title, j.company_name, j.employer_id,
                   DATEDIFF(NOW(), a.applied_at) as days_waiting
            FROM applications a
            JOIN job_postings j ON a.job_id = j.id
            WHERE a.status IN ('Received', 'Under Review')
            AND a.applied_at <= DATE_SUB(NOW(), INTERVAL 14 DAY)
        `);

        // 2. Find applications that are exactly at Day 10 or Day 13 to warn the employer
        const [warningApps] = await db.execute(`
            SELECT a.id, a.applicant_id, j.job_title, j.company_name, j.employer_id,
                   ap.firstname, ap.lastname, DATEDIFF(NOW(), a.applied_at) as days_waiting
            FROM applications a
            JOIN job_postings j ON a.job_id = j.id
            JOIN applicant_profiles ap ON a.applicant_id = ap.user_id
            WHERE a.status IN ('Received', 'Under Review')
            AND DATEDIFF(NOW(), a.applied_at) IN (10, 13)
        `);

        // --- PROCESS WARNINGS FOR EMPLOYERS ---
        for (const app of warningApps) {
            const daysLeft = 14 - app.days_waiting;
            const alertTitle = `Action Required: Application closing soon for ${app.job_title}`;
            const alertMessage = `You have an application from ${app.firstname} ${app.lastname} for the ${app.job_title} role that has been waiting for ${app.days_waiting} days. If you do not review or update their status within ${daysLeft} day(s), the system will automatically reject them to prevent ghosting.`;

            // Send notification specifically to the Employer
            await sendNotification(app.employer_id, alertTitle, alertMessage, 'system');
        }

        if (warningApps.length > 0) {
            console.log(`Sent warning emails to employers for ${warningApps.length} applications.`);
        }

        // --- PROCESS AUTO-REJECTIONS ---
        if (staleApps.length === 0) {
            console.log("No stale applications found to auto-reject.");
            return;
        }

        for (const app of staleApps) {
            await db.execute(
                `UPDATE applications 
                 SET status = 'Rejected', employer_message = 'Auto-rejected by system: The employer did not review this application within the 14-day window.' 
                 WHERE id = ?`,
                [app.id]
            );

            // Notify the applicant
            const alertTitle = `Application Update: ${app.job_title}`;
            const alertMessage = `Your application for ${app.job_title} at ${app.company_name} has been automatically closed because the employer did not review it within 14 days. Please don't be discouraged—keep exploring other opportunities on AbleWork!`;

            await sendNotification(app.applicant_id, alertTitle, alertMessage, 'update');

            // Notify the employer that the system just rejected someone for them
            const empAlertTitle = `System Update: Application Auto-Rejected`;
            const empAlertMessage = `The application from a candidate for your ${app.job_title} role has been automatically rejected by the system because it was not reviewed within 14 days.`;
            
            await sendNotification(app.employer_id, empAlertTitle, empAlertMessage, 'system');
        }

        console.log(`Successfully auto-rejected ${staleApps.length} stale applications.`);
    } catch (error) {
        console.error("Error auto-rejecting stale applications:", error.message);
    }
};

// ---------------------------------------------------------
// AUTOMATED ACCOUNT RESTORATION (Runs every hour)
// ---------------------------------------------------------
const autoRestoreExpiredAccounts = async () => {
    try {
        const [result] = await db.execute(`
            UPDATE users
            SET account_status = 'Active', disabled_until = NULL, disable_reasons = NULL
            WHERE account_status = 'Disabled'
              AND disabled_until IS NOT NULL
              AND disabled_until < NOW()
        `);
        
        if (result.affectedRows > 0) {
            console.log(`Auto-restored ${result.affectedRows} accounts whose penalty expired.`);
        }
    } catch (error) {
        console.error("Auto-Restore Error:", error.message);
    }
};

process.on('unhandledRejection', async (reason) => {
    const msg = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? reason.stack : null;
    console.error("Unhandled Rejection:", reason);
    await logSystemError({
        level: 'CRITICAL',
        source: 'process.unhandledRejection',
        message: msg,
        details: stack
    });
});

process.on('uncaughtException', async (err) => {
    console.error("Uncaught Exception:", err);
    await logSystemError({
        level: 'CRITICAL',
        source: 'process.uncaughtException',
        message: err.message,
        details: err.stack
    });
});

// Run immediately on server start, then every 24 hours
autoRejectStaleApplications();
setInterval(autoRejectStaleApplications, 24 * 60 * 60 * 1000);

autoRestoreExpiredAccounts();
setInterval(autoRestoreExpiredAccounts, 60 * 60 * 1000); // Every hour

// =========================================================
// Global error handler — MUST be registered after all routes,
// before app.listen, and MUST have exactly 4 arguments.
// =========================================================
app.use((err, req, res, next) => {
    console.error('[UPLOAD ERROR]', {
        name: err?.name,
        code: err?.code,
        message: err?.message,
        field: err?.field
    });

    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                message: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)} MB per file.`
            });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
                message: 'Unsupported file type or too many files. Allowed: JPG, PNG, PDF, DOC, DOCX.'
            });
        }
        return res.status(400).json({ message: `Upload error: ${err.code}` });
    }

    // Cloudinary rejections — surface as 400, not 500.
    if (err && /cloudinary|unsupported|invalid|format/i.test(err.message || '')) {
        return res.status(400).json({
            message: 'File could not be processed. Please upload a valid JPG, PNG, PDF, DOC, or DOCX file under 10 MB.'
        });
    }

    if (err) {
        logSystemError({
            level: 'ERROR',
            source: `${req.method} ${req.originalUrl}`,
            message: err.message,
            details: { code: err.code || null, name: err.name || null }
        });
        return res.status(500).json({ message: 'Server error processing request.' });
    }

    next();
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
    console.log(`🚀 Server is officially running on http://localhost:${PORT}`);
    // FIX #6: Warm the embedding model so the first /matches request isn't a cold hang.
    getExtractor().catch(e => console.error('Embedding model warm-up failed:', e.message));
});