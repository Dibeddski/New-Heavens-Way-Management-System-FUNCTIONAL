const express = require("express");
const router = express.Router();
const db = require("../config/db");
const logAudit = require("../utils/auditLogger");

// Find unpaid general / plot transactions by PR, SI, transaction ID, plot, or client name.
router.get("/lookup", async (req, res) => {
  try {
    const search = String(req.query.q || "").trim();
    if (search.length < 2) return res.json([]);

    const pattern = `%${search}%`;
    const [rows] = await db.query(
      `SELECT
         t.transaction_id,
         t.client_id,
         CONCAT_WS(' ', c.first_name, c.middle_name, c.last_name) AS client_name,
         c.contact_number,
         t.professional_receipt,
         t.sales_invoice,
         t.plot_id,
         CASE WHEN t.plot_id IS NULL OR t.plot_id = ''
              THEN 'General transaction' ELSE 'Plot transaction' END AS transaction_kind,
         t.plot_type,
         t.plot_price,
         t.remaining_balance,
         t.status,
         p.block,
         p.lot
       FROM transactions t
       INNER JOIN clients c ON c.client_id = t.client_id
       LEFT JOIN plots p ON p.plot_id = t.plot_id
       WHERE t.is_deleted = 0
         AND c.is_deleted = 0
         AND CAST(COALESCE(t.remaining_balance, 0) AS DECIMAL(14,2)) > 0
         AND t.status NOT IN ('Paid', 'Cleared', 'Fully Paid', 'Completed')
         AND (
           t.professional_receipt LIKE ?
           OR t.sales_invoice LIKE ?
           OR t.transaction_id LIKE ?
           OR t.plot_id LIKE ?
           OR c.first_name LIKE ?
           OR c.middle_name LIKE ?
           OR c.last_name LIKE ?
           OR CONCAT_WS(' ', c.first_name, c.middle_name, c.last_name) LIKE ?
         )
       ORDER BY c.last_name ASC, t.date_created DESC
       LIMIT 12`,
      [pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern],
    );

    res.json(rows);
  } catch (error) {
    console.error("Payment lookup error:", error);
    res.status(500).json({ error: "Failed to search unpaid transactions." });
  }
});

// Record a payment against the selected transaction. The transaction row is locked
// to prevent concurrent payments from reducing the balance below zero.
router.post("/", async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const {
      transaction_id,
      amount_paid,
      payment_method,
      reference_number,
      payment_date,
      recorded_by,
      employee_id,
    } = req.body || {};

    const amount = Number(amount_paid);
    if (!transaction_id || typeof transaction_id !== "string") {
      return res.status(400).json({ error: "A transaction must be selected." });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than zero." });
    }
    if (!payment_method || !String(payment_method).trim()) {
      return res.status(400).json({ error: "Payment method is required." });
    }
    // Cash payments may not have an external reference. Keep the legacy
    // client-profile payment form compatible; the new lookup modal requires it.
    if (String(payment_method).trim() !== "Cash" && (!reference_number || !String(reference_number).trim())) {
      return res.status(400).json({ error: "Official receipt / reference number is required for this payment method." });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [transactions] = await connection.query(
      `SELECT transaction_id, client_id, professional_receipt, sales_invoice,
              plot_id, remaining_balance, status
       FROM transactions
       WHERE transaction_id = ? AND is_deleted = 0
       FOR UPDATE`,
      [transaction_id],
    );

    if (transactions.length === 0) {
      const error = new Error("The selected transaction could not be found.");
      error.statusCode = 404;
      throw error;
    }

    const transaction = transactions[0];
    const currentBalance = Number(transaction.remaining_balance) || 0;
    if (currentBalance <= 0 || ["Paid", "Cleared", "Fully Paid", "Completed"].includes(String(transaction.status || ""))) {
      const error = new Error("This transaction has no outstanding balance.");
      error.statusCode = 409;
      throw error;
    }
    if (amount > currentBalance) {
      const error = new Error(
        `Payment exceeds the outstanding balance of ₱${currentBalance.toLocaleString("en-PH", { minimumFractionDigits: 2 })}.`,
      );
      error.statusCode = 400;
      throw error;
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const payment_id = `PAY-${Date.now()}-${randomSuffix}`;
    const finalPaymentDate = payment_date || new Date().toISOString().slice(0, 10);
    const paymentRecordedBy = String(recorded_by || "System User").trim();
    const activeEmployee = employee_id || null;

    await connection.query(
      `INSERT INTO payments
       (payment_id, transaction_id, professional_receipt, sales_invoice,
        amount_paid, payment_method, reference_number, payment_date, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payment_id,
        transaction.transaction_id,
        transaction.professional_receipt || "",
        transaction.sales_invoice || "",
        amount,
        String(payment_method).trim(),
        String(reference_number || "").trim(),
        finalPaymentDate,
        paymentRecordedBy,
      ],
    );

    await connection.query(
      `UPDATE transactions
       SET remaining_balance = remaining_balance - ?,
           due_date = DATE_ADD(COALESCE(due_date, date_created), INTERVAL 1 MONTH)
       WHERE transaction_id = ?`,
      [amount, transaction_id],
    );

    const [updatedRows] = await connection.query(
      "SELECT remaining_balance, plot_id FROM transactions WHERE transaction_id = ?",
      [transaction_id],
    );

    const updatedBalance = Math.max(0, Number(updatedRows[0]?.remaining_balance) || 0);
    let completionNote = "";
    if (updatedBalance <= 0) {
      await connection.query(
        "UPDATE transactions SET status = 'Completed', remaining_balance = 0 WHERE transaction_id = ?",
        [transaction_id],
      );
      if (updatedRows[0]?.plot_id) {
        await connection.query(
          "UPDATE plots SET status = 'Occupied' WHERE plot_id = ?",
          [updatedRows[0].plot_id],
        );
      }
      completionNote = " Transaction is now fully paid; its plot status was updated to Occupied.";
    }

    await logAudit(
      activeEmployee,
      "ADD PAYMENT",
      `Recorded a payment of ₱${amount.toLocaleString("en-PH")} for ${transaction.professional_receipt || transaction.transaction_id} / ${transaction.sales_invoice || "no SI"} via ${payment_method}. Reference: ${String(reference_number || "—")}. Prepared by/Assisting staff: ${paymentRecordedBy}.${completionNote}`,
      transaction_id,
      connection,
    );

    await connection.commit();
    transactionStarted = false;
    res.status(201).json({
      message: "Payment recorded successfully.",
      payment_id,
      transaction_id,
      remaining_balance: updatedBalance,
      status: updatedBalance <= 0 ? "Completed" : transaction.status,
    });
  } catch (error) {
    if (connection && transactionStarted) await connection.rollback();
    console.error("Payment error:", error);
    res.status(error.statusCode || 500).json({
      error: error.message || "Failed to record payment.",
    });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
