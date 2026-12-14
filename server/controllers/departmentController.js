const Department = require("../models/Department");

// POST /api/v1/departments (admin)
const createDepartment = async (req, res) => {
    try {
        const { name, description, serviceAreas } = req.body;
        if (!name) return res.status(400).json({ success: false, message: "name is required" });

        const dept = await Department.create({ name, description, serviceAreas });
        res.status(201).json({ success: true, message: "Department created", data: dept });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ success: false, message: "Department name already exists" });
        }
        console.error("createDepartment error:", err);
        res.status(500).json({ success: false, message: "Failed to create department" });
    }
};

// GET /api/v1/departments
const getDepartments = async (req, res) => {
    try {
        const filter = req.user.role === "admin" && req.query.includeInactive === "true" ? {} : { isActive: true };
        const departments = await Department.find(filter)
            .sort({ name: 1 });
        res.status(200).json({ success: true, data: departments });
    } catch (err) {
        console.error("getDepartments error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch departments" });
    }
};

// PATCH /api/v1/departments/:id (admin)
const updateDepartment = async (req, res) => {
    try {
        const { name, description, serviceAreas, isActive } = req.body;

        const dept = await Department.findById(req.params.id);
        if (!dept) return res.status(404).json({ success: false, message: "Department not found" });

        if (name !== undefined) dept.name = name;
        if (description !== undefined) dept.description = description;
        if (serviceAreas !== undefined) dept.serviceAreas = serviceAreas;
        if (isActive !== undefined) dept.isActive = isActive;

        await dept.save();
        res.status(200).json({ success: true, message: "Department updated", data: dept });
    } catch (err) {
        console.error("updateDepartment error:", err);
        res.status(500).json({ success: false, message: "Failed to update department" });
    }
};

module.exports = { createDepartment, getDepartments, updateDepartment };
