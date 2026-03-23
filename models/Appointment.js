const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
    // Store the Patient's ID (from req.user.id)
    patientId: { 
        type: String, 
        required: true 
    },
    
    patientName: { 
        type: String, 
        required: true 
    },

    // The unique 4-digit ID for hospital identification (e.g., "5502")
    patientShortId: {
        type: String,
        required: false
    },

    // Reference to the Doctor's MongoDB ID
    doctor: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Doctor",
        required: true
    },

    doctorName: { 
        type: String 
    },

    hospitalName: { 
        type: String 
    },

    // The specific time slot selected by the patient (9 AM - 9 PM)
    slot: {
        type: String,
        default: "10:00 AM"
    },

    // --- PRESCRIPTION & SECURITY FEATURES ---
    
    // Digital notes or medication list
    prescription: { 
        type: String, 
        default: "" 
    },

    // Unique CC-XXXXXX verification ID generated for the prescription
    verificationId: {
        type: String,
        default: ""
    },

    // Stores the doctor's signature as a Base64 image string (Data URL)
    signatureData: {
        type: String,
        default: ""
    },

    // --- LOGISTICS & STATUS ---

    // The date for the actual appointment
    date: {
        type: String,
        required: false
    },

    // Timestamp for when the booking was created
    bookingTime: { 
        type: Date, 
        default: Date.now 
    },

    paymentStatus: { 
        type: String, 
        enum: ["Pending", "Paid"], 
        default: "Pending" 
    },
    
    // Current status of the appointment workflow
    status: {
        type: String,
        enum: ["Pending", "Approved", "Cancelled"],
        default: "Pending"
    }
}, { 
    // Automatically creates 'createdAt' and 'updatedAt' fields
    timestamps: true 
});

module.exports = mongoose.model("Appointment", appointmentSchema);