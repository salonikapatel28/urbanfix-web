/** Seed a few development citizens and workers. Run after seedAdmin.js. */

require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const Department = require("./models/Department");

const SEED_USERS = [
    {
        name: "Ravi Shah",
        email: process.env.SEED_ROADS_WORKER_EMAIL || "ravi@urbanfix.com",
        role: "worker",
        departmentName: "Roads and Infrastructure",
        skills: ["roads", "infrastructure"],
        serviceAreas: ["Ahmedabad"],
    },
    {
        name: "Aarav Mehta",
        email: process.env.SEED_SANITATION_WORKER_EMAIL || "aarav@urbanfix.com",
        role: "worker",
        departmentName: "Sanitation",
        skills: ["sanitation", "waste collection"],
        serviceAreas: ["Ahmedabad"],
    },
    {
        name: "Kiran Patel",
        email: process.env.SEED_WATER_WORKER_EMAIL || "kiran@urbanfix.com",
        role: "worker",
        departmentName: "Water Supply",
        skills: ["water supply", "pipeline repair"],
        serviceAreas: ["Ahmedabad"],
    },
    {
        name: "Nisha Shah",
        email: process.env.SEED_ELECTRICITY_WORKER_EMAIL || "nisha@urbanfix.com",
        role: "worker",
        departmentName: "Electricity",
        skills: ["electricity", "streetlights"],
        serviceAreas: ["Ahmedabad"],
    },
    {
        name: "Dev Mehta",
        email: process.env.SEED_DRAINAGE_WORKER_EMAIL || "dev@urbanfix.com",
        role: "worker",
        departmentName: "Drainage",
        skills: ["drainage", "sewer repair"],
        serviceAreas: ["Ahmedabad"],
    },
    {
        name: "Mira Patel",
        email: process.env.SEED_CITIZEN_MIRA_EMAIL || "mira@urbanfix.com",
        role: "citizen",
    },
    {
        name: "Neel Desai",
        email: process.env.SEED_CITIZEN_NEEL_EMAIL || "neel@urbanfix.com",
        role: "citizen",
    },
];

(async () => {
    if (!process.env.SEED_WORKER_PASSWORD || !process.env.SEED_CITIZEN_PASSWORD) {
        throw new Error("Set SEED_WORKER_PASSWORD and SEED_CITIZEN_PASSWORD in server/.env before seeding");
    }
    await connectDB();
    for (const seed of SEED_USERS) {
        const { departmentName, ...userData } = seed;
        userData.passwordHash = userData.role === "worker"
            ? process.env.SEED_WORKER_PASSWORD
            : process.env.SEED_CITIZEN_PASSWORD;
        let department = null;
        if (departmentName) {
            department = await Department.findOne({ name: departmentName, isActive: true });
            if (!department) throw new Error(`Seed department missing: ${departmentName}`);
            userData.departmentId = department._id;
        }

        const existingByEmail = await User.findOne({ email: userData.email });
        const existingSeedAccount = existingByEmail || await User.findOne({
            name: userData.name,
            role: userData.role,
            departmentId: department?._id || null,
        });
        if (existingSeedAccount) {
            console.log(`Skipped existing demo account: ${userData.name}`);
            continue;
        }

        await User.create(userData);
        console.log(`Created ${userData.role}: ${userData.name} (${userData.email})`);
    }
    console.log("Development user seed complete. Change seed passwords before deployment.");
    await mongoose.disconnect();
})().catch(async (error) => {
    console.error("User seed failed:", error.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});
