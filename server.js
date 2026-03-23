require('dotenv').config();
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const User = require("./models/user");
const Doctor = require("./models/doctor");
const Appointment = require("./models/appointment");
const { authMiddleware } = require("./middleware/authentication");

const app = express();
app.use(express.json({ limit: '10mb' })); 
app.use(cors());
app.use(express.static('public'));

const PORT = 5000;
const SECRET_KEY = process.env.SECRET_KEY || "your_secret_key";

mongoose.connect("mongodb://127.0.0.1:27017/careconnect").then(() => console.log("✅ DB Connected"));

// --- AUTH ROUTES ---
app.post("/register", async (req, res) => {
    try {
        // Destructured hospitalAddress from req.body
        const { name, email, password, role, hospitalName, hospitalAddress, specialization } = req.body;
        
        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) return res.status(400).json({ success: false, message: "Email taken" });

        const newUser = new User({ name, email: email.toLowerCase(), password, role: role || "patient" });
        await newUser.save();

        if (newUser.role === "doctor") {
            // Included hospitalAddress in the Doctor profile creation
            await Doctor.create({ 
                userId: newUser._id, 
                name, 
                email, 
                hospitalName, 
                hospitalAddress, 
                specialization, 
                emergencySlots: [] 
            });
        }
        res.status(201).json({ success: true });
    } catch (err) { 
        console.error("Registration Error:", err);
        res.status(500).json({ message: err.message }); 
    }
});

app.post("/login", async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !(await user.comparePassword(password))) {
        return res.status(400).json({ success: false, message: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user._id, role: user.role, name: user.name }, SECRET_KEY);
    res.json({ success: true, token, role: user.role, name: user.name });
});

// --- DOCTOR ROUTES ---
app.get("/doctor/schedule", authMiddleware, async (req, res) => {
    const schedule = await Appointment.find({ doctor: req.user.id });
    res.json({ success: true, schedule });
});

app.patch("/appointment/:id/status", authMiddleware, async (req, res) => {
    await Appointment.findByIdAndUpdate(req.params.id, { status: req.body.status });
    res.json({ success: true });
});

app.post("/appointment/prescribe/:id", authMiddleware, async (req, res) => {
    try {
        const { prescription } = req.body;
        const vId = "CC-" + Math.random().toString(36).substr(2, 9).toUpperCase();
        
        await Appointment.findByIdAndUpdate(req.params.id, { 
            prescription: prescription,
            verificationId: vId,
            status: "Approved" 
        });
        res.json({ success: true, message: "Prescription saved!" });
    } catch (err) { res.status(500).json({ success: false }); }
});

app.post("/doctor/emergency", authMiddleware, async (req, res) => {
    try {
        const { date, slot } = req.body; 
        await Doctor.findOneAndUpdate(
            { userId: req.user.id },
            { $addToSet: { emergencySlots: `${date} ${slot}` } }
        );
        res.json({ success: true, message: "Emergency time blocked." });
    } catch (err) { res.status(500).json({ success: false, message: "Error blocking slot" }); }
});

// --- PATIENT & SHARED ROUTES ---
app.get("/doctors", authMiddleware, async (req, res) => {
    const docs = await Doctor.find();
    res.json({ success: true, doctors: docs });
});

app.get("/doctor/:id/availability", authMiddleware, async (req, res) => {
    try {
        const { date } = req.query;
        const doctor = await Doctor.findOne({ userId: req.params.id });
        
        const booked = await Appointment.find({ 
            doctor: req.params.id, 
            date, 
            status: { $ne: "Cancelled" } 
        }).select('slot');

        const bookedSlots = booked.map(a => a.slot);
        
        const emergencySlots = (doctor.emergencySlots || [])
            .filter(s => s.startsWith(date))
            .map(s => s.split(' ')[1] + ' ' + s.split(' ')[2]);

        res.json({ success: true, bookedSlots, emergencySlots });
    } catch (err) { res.status(500).json({ success: false }); }
});

app.post("/appointments/book", authMiddleware, async (req, res) => {
    try {
        const { doctorId, doctorName, hospitalName, slot, date } = req.body;

        const doctorProfile = await Doctor.findOne({ userId: doctorId });
        if (doctorProfile.emergencySlots && doctorProfile.emergencySlots.includes(`${date} ${slot}`)) {
            return res.status(400).json({ success: false, message: "Doctor is unavailable due to an Emergency at this time." });
        }

        const existing = await Appointment.findOne({ doctor: doctorId, date, slot, status: { $ne: "Cancelled" } });
        if (existing) {
            return res.status(400).json({ success: false, message: "Slot already booked! Please choose another time." });
        }

        const shortId = Math.floor(1000 + Math.random() * 9000).toString();

        const newAppt = new Appointment({
            patientId: req.user.id,
            patientName: req.user.name,
            patientShortId: shortId,
            doctor: doctorId,
            doctorName,
            hospitalName,
            slot,
            date
        });

        await newAppt.save();
        res.json({ success: true, patientShortId: shortId });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.get("/patient/my-appointments", authMiddleware, async (req, res) => {
    const list = await Appointment.find({ patientId: req.user.id });
    res.json({ success: true, appointments: list });
});

app.patch("/appointment/:id/pay", authMiddleware, async (req, res) => {
    try {
        const updatedAppt = await Appointment.findByIdAndUpdate(
            req.params.id, 
            { paymentStatus: "Paid" },
            { new: true }
        );
        if (!updatedAppt) return res.status(404).json({ success: false, message: "Appointment not found" });
        res.json({ success: true, message: "Payment successful!", data: updatedAppt });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.get("/admin/revenue", authMiddleware, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: "Unauthorized" });
    const paidAppointments = await Appointment.countDocuments({ paymentStatus: "Paid" });
    const totalRevenue = paidAppointments * 20; 
    res.json({ success: true, revenue: totalRevenue, count: paidAppointments });
});

app.listen(PORT, () => console.log(`🚀 CareConnect Backend running on port ${PORT}`));