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
const SLIDES_FOLDER_NAME = "IMTech Mini Conference Slides";
const PAYMENT_FOLDER_NAME = "IMTech Payment Proofs";
const PRN_REGEX = /^[0-9]{4}[A-Z]{4}[0-9]{4}$/;
const UTR_REGEX = /^[A-Z0-9]{10,16}$/;

const HEADERS = [
  "Team No.",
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
  "Slides Link",
  "Slide Status",
  "UTR No.",
  "Payment Proof",
  "Payment Status",
];

// Generous column widths (px) so nothing looks squished
const COL_WIDTHS = [110, 180, 120, 220, 150, 130, 230, 140, 220, 340, 190, 260, 140, 160, 250, 160];

// Zero-indexed columns in HEADERS
const PRN_COL_INDEX = 4;
const UTR_COL_INDEX = 13;

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

// Health check + privacy-safe team count + Top 3 Overall Winners (only when published)
function doGet() {
  let teamCount = 0;
  let resultsPublished = false;
  let winners = [];

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (sheet && sheet.getLastRow() > 1) {
      const colB = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < colB.length; i++) {
        if (String(colB[i][0] || "").trim()) {
          teamCount++;
        }
      }
    }

    resultsPublished =
      PropertiesService.getScriptProperties().getProperty("RESULTS_PUBLISHED") === "true";

    if (resultsPublished) {
      const evalSheet = ss.getSheetByName("Judge Evaluation");
      if (evalSheet && evalSheet.getLastRow() >= 3) {
        const evalRows = evalSheet.getRange(3, 1, evalSheet.getLastRow() - 2, 11).getValues();
        const scored = [];
        for (let r = 0; r < evalRows.length; r++) {
          const rawTotal = evalRows[r][10];
          if (rawTotal !== "" && rawTotal !== null && !isNaN(Number(rawTotal))) {
            const rawMembers = String(evalRows[r][4] || "")
              .split(/\r?\n/)
              .map((line) =>
                line
                  .replace(/^\d+\.\s*/, "")
                  .replace(/\s*\([0-9A-Z]{10,14}\)\s*$/i, "")
                  .trim()
              )
              .filter(Boolean);
            scored.push({
              teamNo: String(evalRows[r][0] || "").trim(),
              track: String(evalRows[r][1] || "").trim(),
              teamName: String(evalRows[r][2] || "").trim(),
              projectTitle: String(evalRows[r][3] || "").trim(),
              members: rawMembers,
              total: Number(rawTotal),
            });
          }
        }
        scored.sort((a, b) => b.total - a.total);
        let rank = 0;
        for (let i = 0; i < scored.length && i < 3; i++) {
          rank = i > 0 && scored[i].total === scored[i - 1].total ? rank : i + 1;
          winners.push({
            rank: rank,
            teamNo: scored[i].teamNo,
            teamName: scored[i].teamName,
            track: scored[i].track,
            projectTitle: scored[i].projectTitle,
            members: scored[i].members,
            total: scored[i].total,
          });
        }
      }
    }
  } catch (err) {}

  return jsonResponse({
    ok: true,
    status: "active",
    teamCount: teamCount,
    resultsPublished: resultsPublished,
    winners: winners,
  });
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
  } else if (sheet.getLastColumn() < HEADERS.length) {
    // Upgrade existing 10-column sheet with Slides Link & Slide Status
    sheet.getRange(1, 11, 1, 2).setValues([["Slides Link", "Slide Status"]])
      .setFontWeight("bold")
      .setBackground("#EEF2F7")
      .setVerticalAlignment("middle");
    sheet.setColumnWidth(11, COL_WIDTHS[10]);
    sheet.setColumnWidth(12, COL_WIDTHS[11]);
  }
  return sheet;
}

function getOrCreateSlidesFolder() {
  const folders = DriveApp.getFoldersByName(SLIDES_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(SLIDES_FOLDER_NAME);
}

function handleSlideUpload(data) {
  const nowMs = Date.now();
  const slidesOpenMs = Date.parse("2027-02-23T00:00:00+05:30");
  const slidesCloseMs = Date.parse("2027-02-24T23:59:59+05:30");
  if (nowMs < slidesOpenMs) {
    return jsonResponse({
      ok: false,
      error: "Slide submission opens on 23 Feb 2027 and closes on 24 Feb 2027.",
    });
  }
  if (nowMs > slidesCloseMs) {
    return jsonResponse({
      ok: false,
      error: "Slide submission closed on 24 Feb 2027.",
    });
  }

  const prn = String(data.prn || "").trim().toUpperCase();
  const rawName = String(data.fileName || "slides.pdf").trim();
  const mimeType = String(data.mimeType || "application/octet-stream");
  const fileBase64 = String(data.fileBase64 || "");

  if (!PRN_REGEX.test(prn)) {
    return jsonResponse({ ok: false, error: "Invalid PRN format." });
  }
  if (!fileBase64) {
    return jsonResponse({ ok: false, error: "No file data received." });
  }

  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return jsonResponse({
      ok: false,
      error: "PRN " + prn + " is not registered yet. Please register your team first.",
    });
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  let matchedIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][PRN_COL_INDEX] || "").trim().toUpperCase() === prn) {
      matchedIdx = i;
      break;
    }
  }

  if (matchedIdx === -1) {
    return jsonResponse({
      ok: false,
      error: "PRN " + prn + " is not registered yet. Please register your team first.",
    });
  }

  // Walk up to the team's top row (where Team Name is non-empty)
  let topIdx = matchedIdx;
  while (topIdx > 0 && !String(rows[topIdx][1] || "").trim()) {
    topIdx--;
  }

  const rawMember = String(rows[matchedIdx][3] || "").trim();
  const studentName = rawMember.replace(/^\d+\.\s*/, "").replace(/\s*\(Leader\)$/i, "").trim();
  const teamNo = String(rows[topIdx][0] || "").trim();
  const teamName = String(rows[topIdx][1] || "Team").trim();
  const track = String(rows[topIdx][7] || "Track").trim().replace("/", "-");
  const extMatch = rawName.match(/\.(pdf|pptx|ppt)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : ".pdf";
  const prefix = teamNo ? teamNo + " - " : "";
  const safeFileName = (prefix + track + " - " + teamName + " - " + prn + ext).replace(/[\\/:*?"<>|]/g, "-");

  const bytes = Utilities.base64Decode(fileBase64);
  const blob = Utilities.newBlob(bytes, mimeType, safeFileName);
  const folder = getOrCreateSlidesFolder();
  const file = folder.createFile(blob);

  const sheetRowNum = topIdx + 2;
  sheet.getRange(sheetRowNum, 12, 1, 2).setValues([[file.getUrl(), "Pending Review"]]);

  return jsonResponse({
    ok: true,
    teamNo: teamNo,
    teamName: teamName,
    fileName: safeFileName,
  });
}

function handleStatusCheck(data) {
  const prn = String(data.prn || "").trim().toUpperCase();
  if (!PRN_REGEX.test(prn)) {
    return jsonResponse({ ok: false, error: "Invalid PRN format (e.g. 2126PMIM1039)." });
  }

  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return jsonResponse({ ok: false, error: "PRN " + prn + " is not registered yet." });
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  let matchedIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][PRN_COL_INDEX] || "").trim().toUpperCase() === prn) {
      matchedIdx = i;
      break;
    }
  }

  if (matchedIdx === -1) {
    return jsonResponse({ ok: false, error: "PRN " + prn + " is not registered yet." });
  }

  let topIdx = matchedIdx;
  while (topIdx > 0 && !String(rows[topIdx][1] || "").trim()) {
    topIdx--;
  }

  const rawMember = String(rows[matchedIdx][3] || "").trim();
  const studentName = rawMember.replace(/^\d+\.\s*/, "").replace(/\s*\(Leader\)$/i, "").trim();
  const teamNo = String(rows[topIdx][0] || "").trim();
  const teamName = String(rows[topIdx][1] || "").trim();
  const track = String(rows[topIdx][7] || "").trim();
  const projectTitle = String(rows[topIdx][8] || "").trim();
  const slidesLink = String(rows[topIdx][11] || "").trim();
  const slideStatus = String(rows[topIdx][12] || "").trim() || (slidesLink ? "Pending Review" : "Not Uploaded");
  const paymentStatus = String(rows[topIdx][15] || "").trim() || "Pending Verification";

  const resultsPublished =
    PropertiesService.getScriptProperties().getProperty("RESULTS_PUBLISHED") === "true";
  let resultInfo = null;

  if (resultsPublished) {
    const evalSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Judge Evaluation");
    if (evalSheet && evalSheet.getLastRow() >= 3) {
      const evalRows = evalSheet.getRange(3, 1, evalSheet.getLastRow() - 2, 12).getValues();
      const scored = [];

      for (let r = 0; r < evalRows.length; r++) {
        const eNo = String(evalRows[r][0] || "").trim();
        const eTrack = String(evalRows[r][1] || "").trim();
        const eName = String(evalRows[r][2] || "").trim();
        const rawTotal = evalRows[r][10];
        if (rawTotal !== "" && rawTotal !== null && !isNaN(Number(rawTotal))) {
          scored.push({
            teamNo: eNo,
            track: eTrack,
            teamName: eName,
            innovation: Number(evalRows[r][5] || 0),
            technical: Number(evalRows[r][6] || 0),
            usefulness: Number(evalRows[r][7] || 0),
            presentation: Number(evalRows[r][8] || 0),
            qa: Number(evalRows[r][9] || 0),
            total: Number(rawTotal),
          });
        }
      }

      // Sort descending by total marks to compute competition ranks (1, 1, 3...)
      scored.sort((a, b) => b.total - a.total);
      let myEntry = null;
      let overallRank = 0;
      for (let i = 0; i < scored.length; i++) {
        const rank = i > 0 && scored[i].total === scored[i - 1].total ? overallRank : i + 1;
        overallRank = rank;
        if (
          (teamNo && scored[i].teamNo === teamNo) ||
          scored[i].teamName.toLowerCase() === teamName.toLowerCase()
        ) {
          myEntry = scored[i];
          myEntry.overallRank = rank;
          break;
        }
      }

      if (myEntry) {
        const trackScored = scored.filter((s) => s.track === myEntry.track);
        let tRank = 0;
        let myTrackRank = 1;
        for (let i = 0; i < trackScored.length; i++) {
          tRank = i > 0 && trackScored[i].total === trackScored[i - 1].total ? tRank : i + 1;
          if (trackScored[i] === myEntry) {
            myTrackRank = tRank;
            break;
          }
        }
        resultInfo = {
          total: myEntry.total,
          overallRank: myEntry.overallRank,
          totalEvaluated: scored.length,
          trackRank: myTrackRank,
          trackTotal: trackScored.length,
          innovation: myEntry.innovation,
          technical: myEntry.technical,
          usefulness: myEntry.usefulness,
          presentation: myEntry.presentation,
          qa: myEntry.qa,
        };
      }
    }
  }

  return jsonResponse({
    ok: true,
    studentName: studentName,
    studentPrn: prn,
    teamNo: teamNo,
    teamName: teamName,
    track: track,
    projectTitle: projectTitle,
    slideStatus: slideStatus,
    paymentStatus: paymentStatus,
    resultsPublished: resultsPublished,
    result: resultInfo,
  });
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
    if (data && data.action === "uploadSlides") {
      return handleSlideUpload(data);
    }
    if (data && data.action === "checkStatus") {
      return handleStatusCheck(data);
    }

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

    // Assign sequential Team No. (TEAM #01, TEAM #02...) for hall distribution
    let maxTeamNum = 0;
    if (lastRow > 1) {
      const existingNos = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let r = 0; r < existingNos.length; r++) {
        const m = String(existingNos[r][0] || "").match(/(\d+)/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxTeamNum) maxTeamNum = n;
        }
      }
    }
    const nextNum = maxTeamNum + 1;
    const teamNo = "TEAM #" + (nextNum < 10 ? "0" + nextNum : String(nextNum));

    const utrNumber = String(data.utrNumber || "").trim().toUpperCase().replace(/\s+/g, "");
    const paymentBase64 = String(data.paymentBase64 || "");
    const paymentFileName = String(data.paymentFileName || "payment.jpg").trim();
    const paymentMimeType = String(data.paymentMimeType || "image/jpeg");

    if (!UTR_REGEX.test(utrNumber)) {
      return jsonResponse({
        ok: false,
        error: "Please enter a valid 12-digit UTR / Transaction ID.",
      });
    }
    if (!paymentBase64) {
      return jsonResponse({
        ok: false,
        error: "Please upload your payment screenshot.",
      });
    }

    // Reject duplicate UTR numbers so one receipt cannot be reused by two teams
    if (lastRow > 1) {
      const existingUtrs = sheet
        .getRange(2, UTR_COL_INDEX + 1, lastRow - 1, 1)
        .getValues();
      for (let r = 0; r < existingUtrs.length; r++) {
        if (String(existingUtrs[r][0] || "").trim().toUpperCase() === utrNumber) {
          return jsonResponse({
            ok: false,
            error: "UTR " + utrNumber + " has already been used by another team.",
          });
        }
      }
    }

    // Save payment screenshot to private Drive folder
    const payFolders = DriveApp.getFoldersByName(PAYMENT_FOLDER_NAME);
    const payFolder = payFolders.hasNext() ? payFolders.next() : DriveApp.createFolder(PAYMENT_FOLDER_NAME);
    const payExtMatch = paymentFileName.match(/\.(jpg|jpeg|png|webp|pdf)$/i);
    const payExt = payExtMatch ? payExtMatch[0].toLowerCase() : ".jpg";
    const safePayName = (String(data.teamName || "Team").trim() + " - " + teamNo + " - " + utrNumber + payExt)
      .replace(/[\\/:*?"<>|]/g, "-");
    const payBlob = Utilities.newBlob(Utilities.base64Decode(paymentBase64), paymentMimeType, safePayName);
    const payFile = payFolder.createFile(payBlob);
    const payUrl = payFile.getUrl();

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
        teamNo,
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
        "",
        "",
        utrNumber,
        payUrl,
        "Pending Verification",
      ],
      [
        "", "", "",
        "2. " + normalizedMembers[1].name,
        normalizedMembers[1].prn,
        "", "", "", "", "", "", "", "", "", "", "",
      ],
      [
        "", "", "",
        "3. " + normalizedMembers[2].name,
        normalizedMembers[2].prn,
        "", "", "", "", "", "", "", "", "", "", "",
      ],
    ];

    if (normalizedMembers[3]) {
      rows.push([
        "", "", "",
        "4. " + normalizedMembers[3].name,
        normalizedMembers[3].prn,
        "", "", "", "", "", "", "", "", "", "", "",
      ]);
    }

    // Blank separator row between teams
    rows.push(["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""]);

    const startRow = sheet.getLastRow() + 1;
    const blockRange = sheet.getRange(startRow, 1, rows.length, HEADERS.length);
    blockRange.setValues(rows).setWrap(true).setVerticalAlignment("middle");

    sheet.getRange(startRow, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setRowHeights(startRow, rows.length - 1, 28);
    sheet.setRowHeight(startRow + rows.length - 1, 18);

    return jsonResponse({
      ok: true,
      teamNo: teamNo,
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

/**
 * Adds a "Conference Tools" menu inside Google Sheets so organisers can
 * generate track-wise Judge Evaluation Sheets (ready for soft copy & Ctrl+P print).
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Conference Tools")
    .addItem("Generate Judge Evaluation Sheet", "generateEvaluationSheets")
    .addItem("Generate Attendance Sheet", "generateAttendanceSheet")
    .addSeparator()
    .addItem("Publish Results to Website", "publishResults")
    .addItem("Hide Results from Website", "hideResults")
    .addToUi();
}

function publishResults() {
  PropertiesService.getScriptProperties().setProperty("RESULTS_PUBLISHED", "true");
  SpreadsheetApp.getUi().alert(
    "Results are now LIVE! Students can see their Marks, Overall Rank, and Track Rank under Check Team, Slides & Results."
  );
}

function hideResults() {
  PropertiesService.getScriptProperties().setProperty("RESULTS_PUBLISHED", "false");
  SpreadsheetApp.getUi().alert("Results are now hidden from the website.");
}

function generateEvaluationSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const regSheet = ss.getSheetByName(SHEET_NAME);
  if (!regSheet || regSheet.getLastRow() < 2) {
    SpreadsheetApp.getUi().alert("No registrations found yet in 'Registrations'.");
    return;
  }

  const data = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, HEADERS.length).getValues();
  const teams = [];

  let currentTeam = null;
  for (let r = 0; r < data.length; r++) {
    const teamNo = String(data[r][0] || "").trim();
    const teamName = String(data[r][1] || "").trim();
    const memberName = String(data[r][3] || "").trim();
    const prn = String(data[r][4] || "").trim();
    const track = String(data[r][7] || "").trim();
    const projectTitle = String(data[r][8] || "").trim();

    if (teamName) {
      currentTeam = {
        teamNo: teamNo,
        teamName: teamName,
        track: track || "Open Innovation",
        projectTitle: projectTitle,
        members: [],
      };
      teams.push(currentTeam);
    }

    if (currentTeam && memberName) {
      currentTeam.members.push(prn ? memberName + " (" + prn + ")" : memberName);
    }

    if (!teamName && !memberName) {
      currentTeam = null;
    }
  }

  // Remove old separate track tabs if present
  ["Eval - AI-ML", "Eval - Web-App", "Eval - Open Innovation"].forEach((oldName) => {
    const oldSheet = ss.getSheetByName(oldName);
    if (oldSheet) ss.deleteSheet(oldSheet);
  });

  const evalHeaders = [
    "Sr.",
    "Track",
    "Team Name",
    "Project Title",
    "Team Members (PRN)",
    "Innovation (25)",
    "Technical (25)",
    "Usefulness (20)",
    "Presentation (20)",
    "Q&A (10)",
    "Total (100)",
    "Remarks",
  ];
  const evalWidths = [45, 130, 160, 190, 290, 100, 100, 100, 105, 85, 95, 180];

  const tabName = "Judge Evaluation";
  let evalSheet = ss.getSheetByName(tabName);
  if (evalSheet) {
    evalSheet.clear();
  } else {
    evalSheet = ss.insertSheet(tabName);
  }

  // Title banner
  evalSheet.getRange(1, 1, 1, evalHeaders.length).merge();
  evalSheet
    .getRange(1, 1)
    .setValue("IMTech Mini Conference · Sanjivani University — Judge Evaluation Sheet")
    .setFontWeight("bold")
    .setFontSize(12)
    .setBackground("#1D1D1F")
    .setFontColor("#FFFFFF")
    .setVerticalAlignment("middle");
  evalSheet.setRowHeight(1, 36);

  // Column headers
  evalSheet.getRange(2, 1, 1, evalHeaders.length).setValues([evalHeaders]);
  evalSheet
    .getRange(2, 1, 1, evalHeaders.length)
    .setFontWeight("bold")
    .setBackground("#EEF2F7")
    .setWrap(true)
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("center");
  evalSheet.setRowHeight(2, 34);
  evalSheet.setFrozenRows(2);

  if (teams.length > 0) {
    const rows = teams.map((t, idx) => {
      const rowNum = idx + 3;
      return [
        t.teamNo || ("#" + (idx + 1)),
        t.track,
        t.teamName,
        t.projectTitle,
        t.members.join("\n"),
        "",
        "",
        "",
        "",
        "",
        "=IF(COUNTA(F" + rowNum + ":J" + rowNum + ")=0,\"\",SUM(F" + rowNum + ":J" + rowNum + "))",
        "",
      ];
    });

    const bodyRange = evalSheet.getRange(3, 1, rows.length, evalHeaders.length);
    bodyRange
      .setValues(rows)
      .setWrap(true)
      .setVerticalAlignment("middle")
      .setBorder(true, true, true, true, true, true);
    evalSheet.getRange(3, 1, rows.length, 2).setHorizontalAlignment("center");
    evalSheet.getRange(3, 6, rows.length, 6).setHorizontalAlignment("center");
    evalSheet.setRowHeights(3, rows.length, 76);
  }

  for (let c = 0; c < evalWidths.length; c++) {
    evalSheet.setColumnWidth(c + 1, evalWidths[c]);
  }

  SpreadsheetApp.getUi().alert(
    "Single 'Judge Evaluation' sheet created! Use Ctrl+P (Landscape, Fit to width) to print hard copies or enter scores directly for soft copy."
  );
}

/**
 * Generates a ready-to-use "Attendance" sheet for all registered FY I.M.Tech students
 * with live Present checkboxes (soft copy) and a Signature column (for Ctrl+P print).
 */
function generateAttendanceSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const regSheet = ss.getSheetByName(SHEET_NAME);
  if (!regSheet || regSheet.getLastRow() < 2) {
    SpreadsheetApp.getUi().alert("No registrations found yet in 'Registrations'.");
    return;
  }

  const data = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, HEADERS.length).getValues();
  const students = [];
  let curTeamNo = "";
  let curTeamName = "";
  let curTrack = "";

  for (let r = 0; r < data.length; r++) {
    const teamNo = String(data[r][0] || "").trim();
    const teamName = String(data[r][1] || "").trim();
    const rawMember = String(data[r][3] || "").trim();
    const prn = String(data[r][4] || "").trim();
    const track = String(data[r][7] || "").trim();

    if (teamName) {
      curTeamNo = teamNo;
      curTeamName = teamName;
      curTrack = track;
    }

    if (rawMember && prn) {
      const cleanName = rawMember.replace(/^\d+\.\s*/, "").trim();
      students.push({
        teamNo: curTeamNo,
        teamName: curTeamName,
        track: curTrack,
        name: cleanName,
        prn: prn,
      });
    }
  }

  const attHeaders = [
    "Sr.",
    "Team No.",
    "Team Name",
    "Track",
    "Student Name",
    "PRN",
    "Signature",
  ];
  const attWidths = [50, 95, 175, 130, 220, 150, 240];

  let attSheet = ss.getSheetByName("Attendance");
  if (attSheet) {
    attSheet.clear();
  } else {
    attSheet = ss.insertSheet("Attendance");
  }

  // Title banner
  attSheet.getRange(1, 1, 1, attHeaders.length).merge();
  attSheet
    .getRange(1, 1)
    .setValue(
      "IMTech Mini Conference · Sanjivani University — Attendance Sheet (Total Students: " +
        students.length +
        ")"
    )
    .setFontWeight("bold")
    .setFontSize(12)
    .setBackground("#1D1D1F")
    .setFontColor("#FFFFFF")
    .setVerticalAlignment("middle");
  attSheet.setRowHeight(1, 36);

  // Headers
  attSheet.getRange(2, 1, 1, attHeaders.length).setValues([attHeaders]);
  attSheet
    .getRange(2, 1, 1, attHeaders.length)
    .setFontWeight("bold")
    .setBackground("#EEF2F7")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
  attSheet.setRowHeight(2, 32);
  attSheet.setFrozenRows(2);

  if (students.length > 0) {
    const rows = students.map((s, idx) => [
      idx + 1,
      s.teamNo,
      s.teamName,
      s.track,
      s.name,
      s.prn,
      "",
    ]);
    const bodyRange = attSheet.getRange(3, 1, rows.length, attHeaders.length);
    bodyRange
      .setValues(rows)
      .setVerticalAlignment("middle")
      .setBorder(true, true, true, true, true, true);
    attSheet.getRange(3, 1, rows.length, 2).setHorizontalAlignment("center");
    attSheet.getRange(3, 6, rows.length, 1).setHorizontalAlignment("center");
    attSheet.setRowHeights(3, rows.length, 34);
  }

  for (let c = 0; c < attWidths.length; c++) {
    attSheet.setColumnWidth(c + 1, attWidths[c]);
  }

  SpreadsheetApp.getUi().alert(
    "'Attendance' sheet created for " +
      students.length +
      " students with Signature column! Press Ctrl+P to print."
  );
}
