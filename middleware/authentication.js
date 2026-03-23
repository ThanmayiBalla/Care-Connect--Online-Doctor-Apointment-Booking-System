const jwt = require("jsonwebtoken");

/**
 * Middleware to protect private routes
 * Verifies the JWT sent in the 'Authorization' header
 */
const authMiddleware = (req, res, next) => {
    // 1. Get token from header (Format: Bearer <token>)
    const authHeader = req.header("Authorization");
    const token = authHeader && authHeader.split(" ")[1];

    // 2. Check if no token
    if (!token) {
        return res.status(401).json({ 
            success: false, 
            message: "No token, authorization denied" 
        });
    }

    try {
        // 3. Verify token
        // Ensure SECRET_KEY in .env matches what was used to sign the token in login
        const decoded = jwt.verify(token, process.env.SECRET_KEY);

        // 4. Add user data from payload to request object
        // This allows routes like /book to access req.user.id and req.user.name
        req.user = decoded;
        
        next(); // Move to the next function/route
    } catch (err) {
        console.error("Token Verification Error:", err.message);
        
        // Handle specific JWT errors
        if (err.name === "TokenExpiredError") {
            return res.status(401).json({ message: "Token expired, please login again" });
        }
        
        res.status(401).json({ success: false, message: "Token is not valid" });
    }
};

module.exports = { authMiddleware };