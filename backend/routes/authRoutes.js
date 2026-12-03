const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SUPER_SECRET_KEY";
const db = require("../config/db");

const logAudit = require("../utils/auditLogger");

// Responsible for Login and authentication of employees
router.post("/login", async (req, res) => {
  try {
    // The role is determined from the matched employee account, never from the client.
    const { username, password } = req.body || {};

    // Find the user by username
    const [employees] = await db.query(
      "SELECT * FROM employee WHERE username = ? AND is_deleted = 0",
      [username],
    );

    if (employees.length === 0) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const user = employees[0];

    // The matched account supplies the role; no role selector or client-provided role is trusted.

    // Verify the matched account password
    const isMatch = await bcrypt.compare(password, user.hash);

    if (!isMatch) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    // Sidebar and dashboard display first + last name only.
    const fullName = `${user.first_name} ${user.last_name}`.trim();

    const tokenPayload = {
      employee_id: user.employee_id,
      name: fullName,
      username: user.username,
      role: user.role,
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, {
      expiresIn: "8h",
    });

    await logAudit(
      user.employee_id,
      "EMPLOYEE LOGIN",
      `${fullName} logged in to the system as ${user.role}.`,
    );

    // Send back to frontend
    res.json({
      message: "Login successful",
      token,
      user: {
        employee_id: user.employee_id,
        name: fullName,
        display_name: fullName,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});


// Password recovery request. Delivery remains administrator-mediated until
// an approved SMS/email provider and recovery process are configured.
router.post("/password-reset-request", async (req, res) => {
  try {
    const username = String(req.body?.username || "").trim();
    const suppliedMobile = String(req.body?.mobile_number || "").trim();

    if (!username || !suppliedMobile) {
      return res.status(400).json({ error: "Username and registered mobile number are required." });
    }

    const normalizePhone = (value) => {
      let digits = String(value || "").replace(/\D/g, "");
      if (digits.startsWith("63")) digits = `0${digits.slice(2)}`;
      return digits;
    };

    const [employees] = await db.query(
      "SELECT employee_id, username, contact_number FROM employee WHERE username = ? AND is_deleted = 0 LIMIT 1",
      [username],
    );

    const employee = employees[0];
    if (employee && normalizePhone(employee.contact_number) === normalizePhone(suppliedMobile)) {
      await logAudit(
        employee.employee_id,
        "PASSWORD RESET REQUESTED",
        `A password reset was requested for username ${employee.username}. Administrator follow-up is required; no reset code was sent.`,
      );
    }

    // Return the same response for matching and non-matching details so this
    // public endpoint cannot be used to enumerate employee accounts.
    res.status(202).json({
      message: "If the details match an active account, the request has been recorded for administrator follow-up. No SMS or email has been sent because an approved recovery channel is not configured yet.",
    });
  } catch (error) {
    console.error("Password reset request error:", error);
    res.status(500).json({ error: "Unable to process the password reset request." });
  }
});

module.exports = router;
