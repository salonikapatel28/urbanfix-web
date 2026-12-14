const Issue = require("../models/Issue");
const User = require("../models/User");
const Department = require("../models/Department");

const CATEGORIES = ["Roads", "Sanitation", "Water", "Electricity", "Drainage", "Parks", "Other"];

const providerName = () => String(process.env.AI_PROVIDER || "").trim().toLowerCase();
const configured = () => {
    if (providerName() === "ollama") return Boolean(process.env.AI_MODEL);
    if (providerName() === "gemini") return Boolean(process.env.GEMINI_API_KEY);
    return false;
};

async function generateJson(prompt) {
    if (!configured()) throw new Error("Selected AI provider is not configured");
    const provider = providerName();
    const model = provider === "gemini"
        ? (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite")
        : process.env.AI_MODEL;
    const timeout = Number(process.env.AI_TIMEOUT_MS || 30000);
    let response;
    if (provider === "gemini") {
        const base = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
        response = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
            body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 1200 },
            }),
            signal: AbortSignal.timeout(timeout),
        });
    } else {
        const base = (process.env.AI_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
        response = await fetch(`${base}/api/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model, prompt, format: "json", stream: false }),
            signal: AbortSignal.timeout(timeout),
        });
    }
    if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}`);
    const body = await response.json();
    const text = provider === "gemini"
        ? body.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("")
        : body.response;
    const parsed = JSON.parse(text || "");
    return { parsed, model, provider };
}

const normalize = (value) => String(value || "").trim().toLowerCase();

async function classifyIssue({ title, description, locationName, coordinates }) {
    if (!configured()) return {
        provider: "unconfigured", model: null, category: null, departmentId: null, confidence: 0,
        recommendedWorker: null, decision: "unavailable", reason: "AI provider is not configured; manual admin review required",
    };
    try {
        const departments = await Department.find({ isActive: true }).select("name serviceAreas");
        const openWork = await Issue.aggregate([
            { $match: { status: { $in: ["ASSIGNED", "IN_PROGRESS", "RESOLVED"] } } },
            { $group: { _id: "$assignedWorker", workload: { $sum: 1 } } },
        ]);
        const workloadMap = new Map(openWork.map((row) => [String(row._id), row.workload]));
        const workers = await User.find({ role: "worker", isActive: true, isAvailable: true })
            .select("name departmentId skills serviceAreas")
            .populate("departmentId", "name");
        const prompt = [
            "You classify public-service complaints. Return one JSON object only.",
            "Choose category exactly from: " + CATEGORIES.join(", "),
            "Choose departmentName exactly from the supplied active departments, or null.",
            "Choose recommendedWorkerId only from supplied available workers whose department matches the chosen department, or null.",
            "Use complaint text, location, skills, service areas, and active workload. Never invent IDs or facts.",
            'Required JSON keys: category, departmentName, confidence (0..1), recommendedWorkerId, reason.',
            JSON.stringify({ complaint: { title, description, locationName }, departments: departments.map((d) => ({ name: d.name, serviceAreas: d.serviceAreas })), workers: workers.map((w) => ({ id: String(w._id), department: w.departmentId?.name || null, skills: w.skills, serviceAreas: w.serviceAreas, activeAssignments: workloadMap.get(String(w._id)) || 0 })) }),
        ].join("\n");
        const { parsed, model, provider } = await generateJson(prompt);
        const category = CATEGORIES.find((item) => item === parsed.category) || null;
        const department = departments.find((item) => normalize(item.name) === normalize(parsed.departmentName));
        const worker = workers.find((item) => String(item._id) === String(parsed.recommendedWorkerId) && department && String(item.departmentId?._id) === String(department._id));
        const confidence = Number(parsed.confidence);
        const validConfidence = Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0;
        const minConfidence = Number(process.env.AI_MIN_CONFIDENCE || 0.78);
        const automatic = Boolean(category && department && worker && validConfidence >= minConfidence);
        return {
            provider, model, category, departmentId: department?._id || null,
            confidence: validConfidence, recommendedWorker: worker?._id || null,
            decision: automatic ? "automatic" : "admin_review",
            reason: typeof parsed.reason === "string" ? parsed.reason.slice(0, 1000) : "AI recommendation requires admin review",
        };
    } catch (error) {
        return {
            provider: providerName() || "unconfigured", model: (process.env.GEMINI_MODEL || process.env.AI_MODEL) || null, category: null, departmentId: null,
            confidence: 0, recommendedWorker: null, decision: "unavailable",
            reason: `AI unavailable; manual admin review required (${error.message})`,
        };
    }
}

async function findPossibleDuplicates({ title, description, category, locationName, coordinates, reporterId }) {
    if (!configured()) {
        return { available: false, matches: [] };
    }
    const maxDistance = Number(process.env.DUPLICATE_RADIUS_METERS || 1500);
    const candidateFilter = {
        status: { $nin: ["CLOSED", "REJECTED"] },
    };
    if (Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every((value) => Number.isFinite(Number(value)))) {
        candidateFilter.location = { $near: { $geometry: { type: "Point", coordinates: coordinates.map(Number) }, $maxDistance: maxDistance } };
    } else if (locationName?.trim()) {
        const escapedLocation = locationName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        candidateFilter.locationName = { $regex: escapedLocation, $options: "i" };
    } else {
        return { available: true, matches: [] };
    }
    const candidates = await Issue.find(candidateFilter).limit(12).populate("departmentId", "name").select("refNumber title description category locationName status supportersCount departmentId location reportedBy");
    if (!candidates.length) return { available: true, matches: [] };

    const prompt = [
        "Compare a new public-service report with the nearby open reports. Decide which describe the same specific incident.",
        "Use category, title, description, and exact location. Similarity of category or neighborhood alone is not enough.",
        "Return JSON only: {matches:[{issueId, confidence, reason}]}. Include only likely same-incident matches, with confidence 0..1.",
        JSON.stringify({ newReport: { title, description, category, locationName, coordinates }, candidates: candidates.map((issue) => ({ issueId: String(issue._id), refNumber: issue.refNumber, title: issue.title, description: issue.description, category: issue.category, locationName: issue.locationName, coordinates: issue.location?.coordinates, status: issue.status })) }),
    ].join("\n");

    try {
        const { parsed } = await generateJson(prompt);
        const minConfidence = Number(process.env.DUPLICATE_MIN_CONFIDENCE || 0.82);
        const safeMatches = Array.isArray(parsed.matches) ? parsed.matches.filter((m) => candidates.some((c) => String(c._id) === String(m.issueId)) && Number(m.confidence) >= minConfidence) : [];
        const matchMap = new Map(safeMatches.map((m) => [String(m.issueId), m]));
        return {
            available: true,
            matches: candidates.filter((candidate) => matchMap.has(String(candidate._id))).map((candidate) => {
                const issue = candidate.toObject();
                const isReporter = reporterId ? String(candidate.reportedBy) === String(reporterId) : false;
                delete issue.reportedBy;
                return {
                    ...issue,
                    isReporter,
                    matchConfidence: Math.min(1, Number(matchMap.get(String(candidate._id)).confidence)),
                    matchReason: String(matchMap.get(String(candidate._id)).reason || "Possible same incident").slice(0, 500),
                };
            }),
        };
    } catch (_) {
        return { available: false, matches: [] };
    }
}

module.exports = { configured, classifyIssue, findPossibleDuplicates };
