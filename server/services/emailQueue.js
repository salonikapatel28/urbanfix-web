const nodemailer = require("nodemailer");
const EmailDelivery = require("../models/EmailDelivery");

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

const SMTP_CONFIGURED = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
let transport;

const getTransport = () => {
    if (!SMTP_CONFIGURED()) return null;
    if (!transport) {
        transport = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT || 587),
            secure: process.env.SMTP_SECURE === "true",
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
    }
    return transport;
};

async function enqueueEmail({ eventKey, to, eventType, issueId, title, status, message }) {
    if (!to || !eventKey) return;
    const appUrl = (process.env.APP_URL || "http://localhost:5173").replace(/\/$/, "");
    const issueLink = issueId ? `${appUrl}/issues/${encodeURIComponent(issueId)}` : appUrl;
    const safeTitle = escapeHtml(title || "UrbanFix update");
    const safeMessage = escapeHtml(message || "There is an update to your UrbanFix account.");
    const safeStatus = escapeHtml(status || "");
    const html = `<!doctype html><html><body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#172b4d"><div style="max-width:600px;margin:32px auto;background:#fff;border:1px solid #e5eaf1;border-radius:12px;overflow:hidden"><div style="padding:22px 28px;background:#1457d9;color:#fff;font-size:20px;font-weight:700">UrbanFix</div><div style="padding:28px"><h1 style="font-size:22px;margin:0 0 16px">${safeTitle}</h1><p style="font-size:15px;line-height:1.6">${safeMessage}</p>${safeStatus ? `<p style="display:inline-block;padding:8px 12px;background:#eef4ff;border-radius:6px;color:#174ea6">Status: <strong>${safeStatus}</strong></p>` : ""}<p style="margin:24px 0"><a href="${escapeHtml(issueLink)}" style="background:#1457d9;color:#fff;text-decoration:none;padding:11px 16px;border-radius:7px;display:inline-block">View in UrbanFix</a></p><p style="font-size:12px;color:#718096">This message was sent by UrbanFix. You can adjust email preferences in your account.</p></div></div></body></html>`;
    try {
        await EmailDelivery.updateOne({ eventKey }, {
            $setOnInsert: { eventKey, to, eventType, subject: safeTitle, html, status: "queued", nextAttemptAt: new Date() },
        }, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) console.error("Could not queue email:", error.message);
    }
}

const PREFERENCE_FIELD = {
    registration: "registration",
    complaint_submitted: "complaintSubmitted",
    assignment: "assignment",
    reassignment: "reassignment",
    resolution: "resolution",
    reopening: "reopening",
};

async function enqueueUserEmail(user, event) {
    if (!user || user.emailPreferences?.[PREFERENCE_FIELD[event.eventType]] === false) return;
    return enqueueEmail({ ...event, to: user.email });
}

async function sendOne() {
    const mailer = getTransport();
    if (!mailer) return false;
    const job = await EmailDelivery.findOneAndUpdate(
        { status: "queued", nextAttemptAt: { $lte: new Date() } },
        { $set: { status: "sending" }, $inc: { attempts: 1 } },
        { returnDocument: "after", sort: { createdAt: 1 } },
    );
    if (!job) return false;

    try {
        const fromName = process.env.SMTP_FROM_NAME || "UrbanFix";
        await mailer.sendMail({
            from: `"${fromName.replace(/["\r\n]/g, "")}" <${process.env.SMTP_FROM}>`,
            to: job.to,
            subject: job.subject,
            html: job.html,
        });
        await EmailDelivery.updateOne({ _id: job._id, status: "sending" }, { $set: { status: "sent", sentAt: new Date(), lastError: null } });
    } catch (error) {
        const maxAttempts = Number(process.env.EMAIL_MAX_ATTEMPTS || 5);
        const exhausted = job.attempts >= maxAttempts;
        const delayMs = Math.min(60 * 60 * 1000, (2 ** Math.min(job.attempts, 10)) * 30 * 1000);
        await EmailDelivery.updateOne({ _id: job._id, status: "sending" }, {
            $set: {
                status: exhausted ? "failed" : "queued",
                nextAttemptAt: exhausted ? job.nextAttemptAt : new Date(Date.now() + delayMs),
                lastError: String(error.message || "Email delivery failed").slice(0, 1000),
            },
        });
    }
    return true;
}

function startEmailQueue() {
    if (!SMTP_CONFIGURED()) {
        console.log("Email delivery is not configured; queued emails will remain pending.");
        return;
    }
    EmailDelivery.updateMany({ status: "sending" }, { $set: { status: "queued", nextAttemptAt: new Date() } }).catch(() => {});
    const pollMs = Number(process.env.EMAIL_QUEUE_POLL_MS || 5000);
    const timer = setInterval(() => sendOne().catch((error) => console.error("Email queue error:", error.message)), pollMs);
    timer.unref?.();
}

module.exports = { enqueueEmail, enqueueUserEmail, startEmailQueue };
