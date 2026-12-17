/**
 * IMTech Mini Conference — Google Apps Script Web App
 *
 * Saves each team in a clean, spacious vertical block in "Registrations":
 * - Top row: Team & Leader details + Member 1 (Leader)
 * - Next rows: Member 2, Member 3 (and Member 4 only if present)
 * - Blank separator row between teams
 * - Auto-sized column widths, text wrapping, and row padding for readability
 */

const SHEET_NAME = "Registrations";
const PRN_REGEX = /^[0-9]{4}[A-Z]{4}[0-9]{4}$/;

const HEADERS = [
  "Team Name",
  "Class",
  "Member Name",
  "PRN",
  "Phone",
  "Email",
  "Track",
  "Project Title",
  "Abstract",
  "Timestamp",
];

// Generous column widths (px) so nothing looks squished
const COL_WIDTHS = [180, 120, 220, 150, 130, 230, 140, 220, 340, 190];

// Zero-indexed column for PRN in HEADERS (Column D)
const PRN_COL_INDEX = 3;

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
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange
      .setFontWeight("bold")
      .setBackground("#EEF2F7")
      .setVerticalAlignment("middle");
    sheet.setRowHeight(1, 34);
    sheet.setFrozenRows(1);
    for (let c = 0; c < COL_WIDTHS.length; c++) {
      sheet.setColumnWidth(c + 1, COL_WIDTHS[c]);
    }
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

    const normalizedMembers = [];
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
      normalizedMembers.push({ name: name, prn: prn });
    }

    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();

    // Check if any submitted PRN already exists in the PRN column
    if (lastRow > 1) {
      const existingPrns = sheet
        .getRange(2, PRN_COL_INDEX + 1, lastRow - 1, 1)
        .getValues();
      const registeredPrns = {};

      for (let r = 0; r < existingPrns.length; r++) {
        const cellVal = String(existingPrns[r][0] || "").trim().toUpperCase();
        if (cellVal) {
          registeredPrns[cellVal] = true;
        }
      }

      for (let i = 0; i < normalizedMembers.length; i++) {
        if (registeredPrns[normalizedMembers[i].prn]) {
          return jsonResponse({
            ok: false,
            error:
              "PRN " +
              normalizedMembers[i].prn +
              " is already registered in another team.",
          });
        }
      }
    }

    const timestamp = Utilities.formatDate(
      new Date(),
      "Asia/Kolkata",
      "dd MMM yyyy, hh:mm a"
    );
    const teamName = String(data.teamName || "").trim();
    const phone = String(data.phone || "").trim();
    const email = String(data.email || "").trim();
    const track = String(data.track || "").trim();
    const projectTitle = String(data.projectTitle || "").trim();
    const abstractText = String(data.abstract || "").trim();

    // Build spacious vertical team block (omit 4th member row if only 3 members)
    const rows = [
      [
        teamName,
        "FY I.M.Tech",
        "1. " + normalizedMembers[0].name + " (Leader)",
        normalizedMembers[0].prn,
        phone,
        email,
        track,
        projectTitle,
        abstractText,
        timestamp,
      ],
      [
        "",
        "",
        "2. " + normalizedMembers[1].name,
        normalizedMembers[1].prn,
        "",
        "",
        "",
        "",
        "",
        "",
      ],
      [
        "",
        "",
        "3. " + normalizedMembers[2].name,
        normalizedMembers[2].prn,
        "",
        "",
        "",
        "",
        "",
        "",
      ],
    ];

    if (normalizedMembers[3]) {
      rows.push([
        "",
        "",
        "4. " + normalizedMembers[3].name,
        normalizedMembers[3].prn,
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
    }

    // Blank separator row between teams
    rows.push(["", "", "", "", "", "", "", "", "", ""]);

    const startRow = sheet.getLastRow() + 1;
    const blockRange = sheet.getRange(startRow, 1, rows.length, HEADERS.length);
    blockRange.setValues(rows).setWrap(true).setVerticalAlignment("middle");

    sheet.getRange(startRow, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setRowHeights(startRow, rows.length - 1, 28);
    sheet.setRowHeight(startRow + rows.length - 1, 18);

    return jsonResponse({
      ok: true,
      teamName: teamName,
      track: track,
      memberCount: normalizedMembers.length,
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
