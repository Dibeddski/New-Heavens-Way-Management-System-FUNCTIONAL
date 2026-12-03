
require("dotenv").config();

const bcrypt = require("bcrypt");
const db = require("./config/db");
const readline = require("readline");

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;

    if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
      const rl = readline.createInterface({
        input: stdin,
        output: process.stdout
      });

      rl.question(question, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();

    let answer = "";

    function cleanup() {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      process.stdout.write("\n");
    }

    function onData(key) {
      for (const char of key.toString()) {
        if (char === "\u0003") {
          cleanup();
          reject(new Error("Cancelled."));
          return;
        }

        if (char === "\r" || char === "\n") {
          cleanup();
          resolve(answer);
          return;
        }

        if (char === "\u007f" || char === "\b") {
          answer = answer.slice(0, -1);
        } else {
          answer += char;
        }
      }
    }

    stdin.on("data", onData);
  });
}

async function main() {
  try {
    const employeeId = "EMP-7958";
    const username = "DEBIDDz";

    const [rows] = await db.query(
      `SELECT employee_id, username, role
       FROM employee
       WHERE employee_id = ?
         AND username = ?
         AND is_deleted = 0`,
      [employeeId, username]
    );

    if (rows.length !== 1) {
      throw new Error("Account not found or is not active.");
    }

    console.log("\nAccount verified:");
    console.log("Employee ID:", rows[0].employee_id);
    console.log("Username:", rows[0].username);
    console.log("Role:", rows[0].role);

    const password = await askHidden("\nEnter your new password: ");
    const confirm = await askHidden("Confirm your new password: ");

    if (password.length < 12) {
      throw new Error("Password must contain at least 12 characters.");
    }

    if (password !== confirm) {
      throw new Error("Passwords do not match.");
    }

    const hash = await bcrypt.hash(password, 12);

    const [result] = await db.query(
      `UPDATE employee
       SET hash = ?
       WHERE employee_id = ?
         AND username = ?
         AND is_deleted = 0`,
      [hash, employeeId, username]
    );

    if (result.affectedRows !== 1) {
      throw new Error("Password update was not confirmed.");
    }

    const [updated] = await db.query(
      "SELECT hash FROM employee WHERE employee_id = ?",
      [employeeId]
    );

    const verified = await bcrypt.compare(
      password,
      updated[0].hash
    );

    if (!verified) {
      throw new Error("Password verification failed.");
    }

    console.log("\nSUCCESS!");
    console.log("Your DEBIDDz password has been reset.");
    console.log("You can now log in using your new password.");

  } catch (error) {
    console.error("\nERROR:", error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

main();
