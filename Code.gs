/**
 * IMTech Mini Conference — Google Apps Script Web App
 *
 * Setup:
 * 1. Create a private Google Sheet (shared only with organisers).
 * 2. Open Extensions -> Apps Script, paste this file into Code.gs, and save.
 * 3. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL into APPS_SCRIPT_URL in script.js.
 */

const SHEET_NAME = "Registrations";
const PRN_REGEX = /^[0-9]{4}[A-Z]{4}[0-9]{4}$/;

const HEADERS = [
  "Timestamp",
  "Team Name",
  "Class",
  "Leader Name",
  "Phone",
  "Email",
  "Track",
  "Project Title",
  "Abstract",
  "Member 1 Name",
  "Member 1 PRN",
  "Member 2 Name",
  "Member 2 PRN",
  "Member 3 Name",
  "Member 3 PRN",
  "Member 4 Name",
  "Member 4 PRN",
];

// Zero-indexed columns for Member 1..4 PRNs in HEADERS
const PRN_COL_INDICES = [10, 12, 14, 16];

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

// Health check only — never expose Sheet rows publicly.
function doGet() {
  return jsonResponse({ ok: true, status: "active" });
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Server is busy. Please try again in a few seconds.",
    });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty request body." });
    }

    const data = JSON.parse(e.postData.contents);
    const members = Array.isArray(data.members) ? data.members : [];

    if (members.length < 3 || members.length > 4) {
      return jsonResponse({
        ok: false,
        error: "Team must have 3 or 4 members.",
      });
    }

    const normalizedPrns = [];
    const seenInPayload = {};
    for (let i = 0; i < members.length; i++) {
      const name = String(members[i].name || "").trim();
      const prn = String(members[i].prn || "").trim().toUpperCase();
      if (!name || !PRN_REGEX.test(prn)) {
        return jsonResponse({
          ok: false,
          error: "Invalid name or PRN format for Member " + (i + 1) + ".",
        });
      }
      if (seenInPayload[prn]) {
        return jsonResponse({
          ok: false,
          error: "Duplicate PRN within team: " + prn,
        });
      }
      seenInPayload[prn] = true;
      normalizedPrns.push({ name: name, prn: prn });
    }

    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();

    // Check if any submitted PRN already exists in any of the 4 PRN columns
    if (lastRow > 1) {
      const existingValues = sheet
        .getRange(2, 1, lastRow - 1, HEADERS.length)
        .getValues();
      const registeredPrns = {};

      for (let r = 0; r < existingValues.length; r++) {
        for (let c = 0; c < PRN_COL_INDICES.length; c++) {
          const cellVal = String(
            existingValues[r][PRN_COL_INDICES[c]] || ""
          )
            .trim()
            .toUpperCase();
          if (cellVal && cellVal !== "NONE") {
            registeredPrns[cellVal] = true;
          }
        }
      }

      for (let i = 0; i < normalizedPrns.length; i++) {
        if (registeredPrns[normalizedPrns[i].prn]) {
          return jsonResponse({
            ok: false,
            error:
              "PRN " +
              normalizedPrns[i].prn +
              " is already registered in another team.",
          });
        }
      }
    }

    const timestamp = new Date().toISOString();
    const m4 = normalizedPrns[3] || { name: "None", prn: "None" };

    const row = [
      timestamp,
      String(data.teamName || "").trim(),
      "FY I.M.Tech",
      String(data.leaderName || "").trim(),
      String(data.phone || "").trim(),
      String(data.email || "").trim(),
      String(data.track || "").trim(),
      String(data.projectTitle || "").trim(),
      String(data.abstract || "").trim(),
      normalizedPrns[0].name,
      normalizedPrns[0].prn,
      normalizedPrns[1].name,
      normalizedPrns[1].prn,
      normalizedPrns[2].name,
      normalizedPrns[2].prn,
      m4.name,
      m4.prn,
    ];

    sheet.appendRow(row);

    return jsonResponse({
      ok: true,
      teamName: row[1],
      track: row[6],
      memberCount: normalizedPrns.length,
      timestamp: timestamp,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Could not save registration: " + err.message,
    });
  } finally {
    lock.releaseLock();
  }
}
