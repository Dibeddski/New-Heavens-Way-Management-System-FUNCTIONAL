const express = require("express");
const router = express.Router();
const db = require("../config/db");
const logAudit = require("../utils/auditLogger");
const fs = require("fs");
const multer = require("multer");

const uploadDir = "../uploads";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});
const upload = multer({ storage });

// Create new client
router.post("/", async (req, res) => {
  try {
    const {
      client_id,
      first_name,
      middle_name,
      last_name,
      birthdate,
      civil_status,
      contact_number,
      province,
      city,
      barangay,
      street_address,
      zip_code,
      prepared_by,
      employee_id, // System alpha-numeric identifier
    } = req.body || {};

    const query = `
      INSERT INTO clients 
      (client_id, first_name, middle_name, last_name, birthdate, civil_status, contact_number, province, city, barangay, street_address, zip_code, prepared_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

    await db.query(query, [
      client_id,
      first_name,
      middle_name,
      last_name,
      birthdate,
      civil_status,
      contact_number,
      province,
      city,
      barangay,
      street_address || "",
      zip_code || "",
      prepared_by,
    ]);

    const activeEmployee =
      employee_id && employee_id.trim() !== "" ? employee_id : null;

    await logAudit(
      activeEmployee,
      "CREATE CLIENT",
      `Created new client profile for ${last_name}, ${first_name}. Assisted by ${prepared_by || "System"}.`,
      client_id,
    );

    res.status(201).json({ message: "Client created successfully" });
  } catch (error) {
    console.error("Error creating client: ", error);
    res.status(500).json({ error: "Failed to create client" });
  }
});

// Update client information
router.put("/:id", async (req, res) => {
  try {
    const clientID = req.params.id;
    const {
      first_name,
      middle_name,
      last_name,
      contact_number,
      civil_status,
      birthdate,
      province,
      city,
      barangay,
      street_address,
      zip_code,
      edited_by,
      employee_id,
    } = req.body || {};

    const query = `
      UPDATE clients 
      SET first_name = ?, middle_name = ?, last_name = ?, contact_number = ?, civil_status = ?, birthdate = ?, province = ?, city = ?, barangay = ?, street_address = ?, zip_code = ?, edited_by = ?, updated_at = NOW()
      WHERE client_id = ?
    `;

    await db.query(query, [
      first_name,
      middle_name,
      last_name,
      contact_number,
      civil_status,
      birthdate,
      province,
      city,
      barangay,
      street_address || "",
      zip_code || "",
      edited_by,
      clientID,
    ]);

    const activeEmployee =
      employee_id && employee_id.trim() !== "" ? employee_id : null;

    await logAudit(
      activeEmployee,
      "EDIT CLIENT",
      `Updated details for client ${first_name} ${last_name}. Modified by ${edited_by || "System"}.`,
      clientID,
    );

    res.json({ message: `Client ${clientID} updated successfully` });
  } catch (error) {
    console.error("Error updating client: ", error);
    res.status(500).json({ error: "Failed to update client" });
  }
});

// Get all clients
router.get("/", async (req, res) => {
  try {
    const [clients] = await db.query(
      `SELECT c.*,
              CASE WHEN EXISTS (
                SELECT 1 FROM transactions t
                WHERE t.client_id = c.client_id
                  AND t.is_deleted = 0
                  AND t.plot_id IS NOT NULL
                  AND t.plot_id <> ''
              ) THEN 'Complete' ELSE 'Incomplete' END AS registration_status
       FROM clients c
       WHERE c.is_deleted = FALSE
       ORDER BY c.created_at DESC`,
    );
    res.json(clients);
  } catch (error) {
    console.error("Error fetching clients: ", error);
    res.status(500).json({ error: "Failed to fetch clients from database" });
  }
});

// Soft delete client
router.patch("/:id/delete", async (req, res) => {
  try {
    const clientId = req.params.id;
    const { deleted_by, employee_id } = req.body || {};

    const query =
      "UPDATE clients SET is_deleted = TRUE, edited_by = ? WHERE client_id = ?";
    await db.query(query, [deleted_by, clientId]);

    const activeEmployee =
      employee_id && employee_id.trim() !== "" ? employee_id : null;

    await logAudit(
      activeEmployee,
      "SOFT-DELETED CLIENT",
      `Soft deleted client ID: ${clientId}. Executed by ${deleted_by || "System"}.`,
      clientId,
    );

    res.json({
      message: `Client ${clientId} has been successfully soft deleted`,
    });
  } catch (error) {
    console.error("Error soft deleting client: ", error);
    res.status(500).json({ error: "Failed on soft delete client" });
  }
});

// Fetch client layout dashboard profile
router.get("/:id", async (req, res) => {
  try {
    const clientId = req.params.id;
    const [clientRows] = await db.query(
      "SELECT * FROM clients WHERE client_id = ? AND is_deleted = FALSE",
      [clientId],
    );

    if (clientRows.length === 0) {
      return res.status(404).json({ error: "Client not found" });
    }
    const clientData = clientRows[0];

    const [coPurchasers] = await db.query(
      "SELECT * FROM co_purchaser WHERE client_id = ? AND is_deleted = FALSE",
      [clientId],
    );
    const [contactPersons] = await db.query(
      "SELECT * FROM contact_person WHERE client_id = ? AND is_deleted = FALSE",
      [clientId],
    );
    const [transactions] = await db.query(
      "SELECT * FROM transactions WHERE client_id = ? AND is_deleted = FALSE ORDER BY date_created DESC",
      [clientId],
    );
    const [payments] = await db.query(
      `SELECT p.*, 
              t.plot_id, 
              t.plot_type
       FROM payments p
       JOIN transactions t ON p.transaction_id = t.transaction_id
       WHERE t.client_id = ?`,
      [clientId],
    );
    const [clientFiles] = await db.query(
      "SELECT * FROM client_files WHERE client_id = ? AND is_deleted = FALSE",
      [clientId],
    );

    res.json({
      ...clientData,
      co_purchasers: coPurchasers,
      contact_persons: contactPersons,
      transactions: transactions,
      payments: payments,
      client_files: clientFiles,
    });
  } catch (error) {
    console.error("Error fetching client profile: ", error);
    res.status(500).json({ error: "Failed to fetch client profile" });
  }
});

// Add Client File Record
router.post("/:id/files", upload.single("file"), async (req, res) => {
  try {
    const { transaction_id, file_name, prepared_by, uploaded_by, employee_id } =
      req.body || {};
    const clientId = req.params.id;

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    // This explicitly standardizes the path stored in the database for web browsers
    const filePath = `uploads/${req.file.filename}`;
    const fileId = `FILE-${Date.now()}`;

    const sql = `
      INSERT INTO client_files (file_id, client_id, transaction_id, file_name, file_path, is_deleted)
      VALUES (?, ?, ?, ?, ?, 0)
    `;
    await db.query(sql, [
      fileId,
      clientId,
      transaction_id,
      file_name,
      filePath,
    ]);

    const activeEmployee =
      employee_id && employee_id.trim() !== "" ? employee_id : null;
    const fileUploader = uploaded_by || prepared_by || "System";

    await logAudit(
      activeEmployee,
      "UPLOAD FILE",
      `Uploaded document '${file_name}' to Client Profile. Attached by ${fileUploader}.`,
      clientId,
    );

    res.status(201).json({ message: "File uploaded successfully" });
  } catch (error) {
    console.error("Error uploading file: ", error);
    res.status(500).json({ error: error.message });
  }
});

// Soft Delete Client File Record
router.patch("/files/:fileId", async (req, res) => {
  try {
    const fileId = req.params.fileId;
    const { deleted_by, employee_id } = req.body || {};

    // Fetch client_id associated with this file*/*
    const [fileRecords] = await db.query(
      "SELECT client_id FROM client_files WHERE file_id = ?",
      [fileId],
    );

    if (fileRecords.length === 0) {
      return res.status(404).json({ error: "File not found in database" });
    }

    const client_id = fileRecords[0].client_id;

    const query = "UPDATE client_files SET is_deleted = 1 WHERE file_id = ?";
    await db.query(query, [fileId]);

    const activeEmployee =
      employee_id && employee_id.trim() !== "" ? employee_id : null;

    await logAudit(
      activeEmployee,
      "DELETE FILE",
      `Soft deleted file record ID: ${fileId}. Removed by ${deleted_by || "System"}.`,
      client_id,
    );

    res.json({ message: `File ${fileId} has been successfully soft deleted` });
  } catch (error) {
    console.error("Error soft deleting file: ", error);
    res.status(500).json({ error: "Failed to soft delete file" });
  }
});

module.exports = router;
