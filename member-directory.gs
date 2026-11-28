const ADMIN_EMAILS = [
  "bhivraj.iitd@gmail.com",
  "nextgenlab1234@gmail.com"
];

function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return jsonOutput_([]);

  const headers = values[0].map(value => String(value).trim());
  const profiles = [];

  for (let i = 1; i < values.length; i++) {
    const profile = { _row: i + 1 };
    for (let j = 0; j < headers.length; j++) {
      const header = headers[j];
      let value = values[i][j];
      if (isPhotoColumn_(header) && value) value = getDrivePhotoBase64_(value);
      profile[header] = value;
    }
    profiles.push(profile);
  }

  return jsonOutput_(profiles);
}

function doPost(event) {
  try {
    const request = JSON.parse(event.postData.contents || "{}");
    const email = getAdminEmail_(request.idToken);
    if (!ADMIN_EMAILS.includes(email)) throw new Error("Unauthorized admin.");

    const row = Number(request.row);
    if (!Number.isInteger(row) || row < 2) throw new Error("Invalid profile row.");

    const action = String(request.action || "");
    if (action !== "approve" && action !== "delete") {
      throw new Error("Invalid action.");
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    if (row > sheet.getLastRow()) throw new Error("Profile row does not exist.");

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
      .getValues()[0]
      .map(value => String(value).trim());
    let statusColumn = headers.findIndex(header => header.toLowerCase() === "status") + 1;
    if (!statusColumn) {
      statusColumn = headers.length + 1;
      sheet.getRange(1, statusColumn).setValue("Status");
    }

    sheet.getRange(row, statusColumn).setValue(
      action === "approve" ? "approved" : "rejected"
    );
    return jsonOutput_({ success: true });
  } catch (error) {
    return jsonOutput_({ success: false, error: error.message || String(error) });
  }
}

function getAdminEmail_(idToken) {
  if (!idToken) throw new Error("Missing Firebase authentication token.");

  const apiKey = PropertiesService.getScriptProperties()
    .getProperty("FIREBASE_API_KEY");
  if (!apiKey) throw new Error("FIREBASE_API_KEY is not configured in script properties.");

  const response = UrlFetchApp.fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
      encodeURIComponent(apiKey),
    {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ idToken }),
      muteHttpExceptions: true
    }
  );
  const result = JSON.parse(response.getContentText() || "{}");
  if (response.getResponseCode() !== 200 || !result.users || !result.users.length) {
    throw new Error("Firebase authentication failed.");
  }
  return String(result.users[0].email || "").toLowerCase();
}

function isPhotoColumn_(name) {
  const normalized = String(name).toLowerCase();
  return normalized.includes("photo") ||
    normalized.includes("picture") ||
    normalized.includes("image") ||
    normalized.includes("upload");
}

function getDrivePhotoBase64_(url) {
  const value = String(url);
  if (/^data:image\//i.test(value)) return value;

  const match = value.match(/(?:\/file\/d\/|\/d\/|[?&]id=)([-\w]{20,})/i) ||
    value.match(/^[-\w]{25,}$/);
  if (!match) return value;

  try {
    const file = DriveApp.getFileById(match[1] || match[0]);
    const blob = file.getSize() > 2000000 ? file.getThumbnail() : file.getBlob();
    if (!blob) return value;
    return "data:" + blob.getContentType() + ";base64," +
      Utilities.base64Encode(blob.getBytes());
  } catch (error) {
    console.error("Could not read profile photo: " + error);
    return value;
  }
}

function jsonOutput_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
