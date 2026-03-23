/* =========================================
   1. GLOBAL VARIABLES & CONFIG
   ========================================= */
let allDoctors = [];
let selectedDocObj = null;
let selectedApptId = null;
const masterSlots = ["09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "02:00 PM", "03:00 PM"];

/* =========================================
   2. AUTHENTICATION & UI TOGGLE
   ========================================= */
let isRegister = false;

function toggleForm() {
    isRegister = !isRegister;
    const docFields = document.getElementById("docFields");
    const formTitle = document.getElementById("formTitle");
    const toggleText = document.getElementById("toggleText");

    if (docFields) docFields.style.display = isRegister ? "block" : "none";
    
    formTitle.innerText = isRegister ? "Create Account" : "Doctor Login";
    toggleText.innerHTML = isRegister 
        ? 'Already have an account? <a href="#" onclick="toggleForm()">Login</a>'
        : 'Don\'t have an account? <a href="#" onclick="toggleForm()">Register</a>';
}

async function auth(type) {
    const roleValue = document.getElementById("role").value;
    const nameValue = document.getElementById("name") ? document.getElementById("name").value : "";
    const emailValue = document.getElementById("email").value;
    const passValue = document.getElementById("pass").value;

    const bodyData = { role: roleValue, email: emailValue, password: passValue };

    if (type === 'register') {
        bodyData.name = nameValue;
        if (roleValue === 'doctor') {
            // UPDATED: Collecting all 4 doctor-specific fields
            bodyData.hospitalName = document.getElementById("hosp").value;
            bodyData.address = document.getElementById("addr").value;
            bodyData.specialization = document.getElementById("spec").value;
            
            // This line ensures the 'emergencyTime' is sent to your new server route
            const emergencyInput = document.getElementById("emergencyTime");
            bodyData.emergencyTime = emergencyInput ? emergencyInput.value : "Not Specified";
        }
    }

    try {
        const res = await fetch('http://localhost:5000/' + type, { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify(bodyData) 
        });

        const data = await res.json();
        if (data.success) {
            if (type === 'login') {
                localStorage.setItem('token', data.token);
                localStorage.setItem('userName', data.name);
                window.location.href = data.role === 'doctor' ? 'Doctor_portal.html' : 'patient_portal.html';
            } else {
                alert("Registration successful! Please login.");
                toggleForm(); 
            }
        } else {
            // This will now show the specific Mongoose error if one occurs
            alert(data.message || "Authentication failed");
        }
    } catch (err) {
        alert("Server error. Check if Node.js is running on port 5000.");
    }
}

/* =========================================
   3. PATIENT PORTAL: HOSPITAL DASHBOARD FLOW
   ========================================= */

// Step 1: Open Modal and Fetch Doctors
async function openBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) modal.style.display = 'block';
    const container = document.getElementById('booking-flow-container');
    container.innerHTML = "<h4><i class='fas fa-spinner fa-spin'></i> Loading Hospitals...</h4>";

    try {
        const res = await fetch('http://localhost:5000/doctors');
        allDoctors = await res.json();
        showHospitalDashboard(); 
    } catch (e) {
        container.innerHTML = "<p style='color:red;'>Failed to load medical facilities.</p>";
    }
}

// Step 2: Show Hospital Cards (Selection Dashboard)
function showHospitalDashboard() {
    const container = document.getElementById('booking-flow-container');
    const hospitals = [...new Set(allDoctors.map(d => d.hospitalName))];
    
    container.innerHTML = `
        <h2 style="margin-bottom:25px; text-align:center; color:#1f6fd6;">Select Medical Facility</h2>
        ${hospitals.map(hosp => {
            const docExample = allDoctors.find(d => d.hospitalName === hosp);
            return `
                <div class="hospital-card" style="border:1px solid #e1e8ed; padding:22px; margin-bottom:15px; border-radius:15px; display:flex; justify-content:space-between; align-items:center; background:white; transition: 0.3s; box-shadow:0 4px 6px rgba(0,0,0,0.02);">
                    <div style="text-align:left;">
                        <h3 style="margin:0; color:#2c3e50; font-size:1.3rem;">${hosp}</h3>
                        <p style="margin:6px 0; font-size:14px; color:#666;"><i class="fas fa-map-marker-alt" style="color:#e74c3c;"></i> Medical District Square</p>
                        <span style="background:#eef2f7; color:#1f6fd6; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:600;">Specialty: ${docExample.specialization}</span>
                    </div>
                    <button onclick="showDoctorDashboard('${hosp}')" style="background:#2ecc71; color:white; border:none; padding:12px 22px; border-radius:10px; font-weight:bold; cursor:pointer; font-size:14px;">Select Hospital</button>
                </div>
            `;
        }).join('')}
    `;
}

// Step 3: Show Doctors at Selected Hospital
function showDoctorDashboard(hospName) {
    const container = document.getElementById('booking-flow-container');
    const filteredDocs = allDoctors.filter(d => d.hospitalName === hospName);
    
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:25px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
            <h3 style="margin:0; color:#34495e;">Doctors at ${hospName}</h3>
            <button onclick="showHospitalDashboard()" style="background:none; border:none; color:#1f6fd6; cursor:pointer; font-weight:bold; font-size:15px;"><i class="fas fa-arrow-left"></i> Change Hospital</button>
        </div>
        ${filteredDocs.map(doc => `
            <div style="padding:18px; border:1px solid #f0f0f0; border-radius:12px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; background:#fafafa;">
                <div style="text-align:left;">
                    <strong style="color:#2c3e50; font-size:1.1rem;">Dr. ${doc.name}</strong>
                    <p style="margin:4px 0 0 0; font-size:13px; color:#7f8c8d;">${doc.specialization} | Hospital Staff</p>
                </div>
                <button onclick='showSlotSelection(${JSON.stringify(doc)})' style="background:#1f6fd6; color:white; border:none; padding:10px 18px; border-radius:8px; cursor:pointer; font-weight:500;">Check Schedule</button>
            </div>
        `).join('')}
    `;
}

// Step 4: Time Slot Selection (Fetches availability from Server)
async function showSlotSelection(doc) {
    selectedDocObj = doc;
    const container = document.getElementById('booking-flow-container');
    const docId = doc.userId || doc._id;

    try {
        const res = await fetch(`http://localhost:5000/doctor/appointments/${docId}`);
        const data = await res.json();
        const takenSlots = data.appointments ? data.appointments.map(a => a.slot) : [];
        const availableSlots = masterSlots.filter(s => !takenSlots.includes(s));

        container.innerHTML = `
            <button onclick="showDoctorDashboard('${doc.hospitalName}')" style="background:none; border:none; color:#1f6fd6; cursor:pointer; margin-bottom:20px; font-weight:bold;"><i class="fas fa-arrow-left"></i> Back to List</button>
            <div style="background:#fff; padding:20px; border-radius:12px; border:1px solid #eee;">
                <h4 style="margin-bottom:15px; color:#2c3e50;">Schedule for Dr. ${doc.name}</h4>
                <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:15px; margin-top:15px;">
                    ${availableSlots.length > 0 ? availableSlots.map(slot => `
                        <button onclick="confirmBooking('${slot}')" style="background:#2ecc71; color:white; border:none; padding:15px; border-radius:10px; font-weight:bold; cursor:pointer; font-size:14px; transition:0.2s;">${slot}</button>
                    `).join('') : "<p style='grid-column: span 2; color:#e74c3c; font-weight:bold; text-align:center;'>No available slots for today.</p>"}
                </div>
            </div>
        `;
    } catch (e) {
        container.innerHTML = "<p style='color:red;'>Schedule Error. Please try again later.</p>";
    }
}

// Step 5: Finalize Booking
async function confirmBooking(slot) {
    const token = localStorage.getItem('token');
    const bookingData = {
        doctorId: selectedDocObj.userId || selectedDocObj._id,
        doctorName: selectedDocObj.name,
        hospitalName: selectedDocObj.hospitalName,
        slot: slot,
        date: new Date().toLocaleDateString() 
    };

    try {
        const res = await fetch('http://localhost:5000/book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(bookingData)
        });
        const data = await res.json();
        if (data.success) { 
            alert("Success! Your appointment is scheduled for " + slot); 
            location.reload(); 
        } else {
            alert("Could not book: " + data.message);
        }
    } catch (err) { 
        alert("Server error. Please check your connection."); 
    }
}

/* =========================================
   4. DOCTOR PORTAL & PREVIOUS FEATURES
   ========================================= */

async function updateStatus(apptId, status) {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`http://localhost:5000/appointment/${apptId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ status })
        });
        if ((await res.json()).success) location.reload();
    } catch (err) { alert("Status update failed."); }
}

function initSignature() {
    const canvas = document.getElementById('sig-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let drawing = false;
        canvas.addEventListener('mousedown', () => drawing = true);
        canvas.addEventListener('mouseup', () => { drawing = false; ctx.beginPath(); });
        canvas.addEventListener('mousemove', (e) => {
            if (!drawing) return;
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#2c3e50';
            ctx.lineTo(e.offsetX, e.offsetY);
            ctx.stroke();
        });
    }
}

function openPrescriptionModal(apptId) {
    selectedApptId = apptId;
    document.getElementById('prescriptionModal').style.display = 'block';
    initSignature();
}

async function savePrescription() {
    const token = localStorage.getItem('token');
    const text = document.getElementById('prescription-text').value;
    const canvas = document.getElementById('sig-canvas');
    const sigData = canvas.toDataURL(); // Converts signature to base64 image
    const verId = "CC-DOC-" + Math.random().toString(36).substr(2, 7).toUpperCase();

    if(!text) return alert("Please enter prescription details.");

    try {
        const res = await fetch(`http://localhost:5000/appointment/prescribe/${selectedApptId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ prescription: text, verificationId: verId, signatureData: sigData })
        });
        if ((await res.json()).success) { 
            alert("Prescription & Signature Saved!"); 
            location.reload(); 
        }
    } catch (err) { alert("Error saving prescription."); }
}

/* =========================================
   5. UI HELPERS
   ========================================= */
function closeModal() {
    const bModal = document.getElementById('bookingModal');
    const pModal = document.getElementById('prescriptionModal');
    if (bModal) bModal.style.display = 'none';
    if (pModal) pModal.style.display = 'none';
}

function logout() {
    localStorage.clear();
    window.location.href = 'index.html';
}