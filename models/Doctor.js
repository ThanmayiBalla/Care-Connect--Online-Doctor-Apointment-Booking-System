const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema({
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User", 
        required: true 
    },
    name: { 
        type: String, 
        required: true 
    },
    email: { 
        type: String, 
        required: true, 
        unique: true 
    },
    hospitalName: { 
        type: String, 
        required: true 
    },
    // Changed "address" to "hospitalAddress" to match your server.js logic
    hospitalAddress: { 
        type: String, 
        required: true 
    },
    specialization: { 
        type: String, 
        required: true 
    },
    // Array of blocked slots in format: "YYYY-MM-DD HH:MM AM/PM"
    emergencySlots: {
        type: [String],
        default: []
    }
}, { timestamps: true }); // Adds createdAt and updatedAt automatically

module.exports = mongoose.model("Doctor", doctorSchema);