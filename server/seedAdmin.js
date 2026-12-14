/**
 * Seed the UrbanFix database with an admin user and default departments.
 * Run once:  node seedAdmin.js
 */

require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const Department = require("./models/Department");

const ADMIN = {
    name: "Asha Patel",
    email: process.env.SEED_ADMIN_EMAIL || "admin@urbanfix.com",
    passwordHash: process.env.SEED_ADMIN_PASSWORD,
    role: "admin",
};

const DEPARTMENTS = [
    { name: "Roads and Infrastructure", description: "Roads, bridges, and public infrastructure", serviceAreas: ["Ahmedabad"] },
    { name: "Sanitation", description: "Waste collection and cleanliness", serviceAreas: ["Ahmedabad"] },
    { name: "Water Supply", description: "Drinking water and sewage", serviceAreas: ["Ahmedabad"] },
    { name: "Electricity", description: "Street lighting and electrical faults", serviceAreas: ["Ahmedabad"] },
    { name: "Drainage", description: "Stormwater, sewage, and blocked drains", serviceAreas: ["Ahmedabad"] },
];

(async () => {
    if (!ADMIN.passwordHash) throw new Error("Set SEED_ADMIN_PASSWORD in server/.env before seeding");
    await connectDB();

    // Admin user
    const existing = await User.findOne({ email: ADMIN.email });
    if (existing) {
        console.log("Admin already exists:", ADMIN.email);
    } else {
        await User.create(ADMIN);
        console.log(" Admin created");
        console.log("  Email   :", ADMIN.email);
    }

    // Departments
    for (const dept of DEPARTMENTS) {
        const exists = await Department.findOne({ name: dept.name });
        if (exists) {
            console.log(`  Department already exists: ${dept.name}`);
        } else {
            await Department.create(dept);
            console.log(`Department created: ${dept.name}`);
        }
    }

    console.log("\nSeeding complete.");
    await mongoose.disconnect();
    process.exit(0);
})();
