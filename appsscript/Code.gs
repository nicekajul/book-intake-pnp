/**
 * Book Intake & Management — Apps Script backend.
 *
 * Paste this whole file into Extensions > Apps Script on the target Google
 * Sheet (container-bound), set the SHARED_SECRET script property, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Copy the resulting /exec URL into the Express server's APPS_SCRIPT_URL env var.
 *
 * This must be kept in sync with server/src/services/sheets.js's HEADERS
 * expectations — the two column lists below are the source of truth for the
 * sheet's schema.
 */

var TABS = { BOOKS: 'Books', USERS: 'Users', AUDIT: 'AuditLog' };

var HEADERS = {
  Books: [
    'RecordID',
    'AuthorName',
    'PenName',
    'ContributorName',
    'BookTitle',
    'Subtitle',
    'Language',
    'Genre',
    'Subcategories',
    'TargetAudience',
    'PublishingType',
    'TrimSize',
    'AboutTheBook',
    'AboutTheAuthor',
    'AuthorInstructions',
    'Status',
    'IsDeleted',
    'CreatedAt',
    'CreatedBy',
    'UpdatedAt',
    'UpdatedBy',
    'DeletedAt',
    'DeletedBy',
  ],
  Users: ['Email', 'PasswordHash', 'FullName', 'Role', 'IsActive', 'CreatedAt'],
  AuditLog: [
    'LogID',
    'Timestamp',
    'ActorEmail',
    'Action',
    'RecordID',
    'FieldChanged',
    'OldValue',
    'NewValue',
    'Notes',
  ],
};

function getSecret_() {
  return PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  return jsonOutput_({ ok: true, data: 'Book Intake Apps Script API is running.' });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var expected = getSecret_();
    if (!expected || body.secret !== expected) {
      return jsonOutput_({ ok: false, error: 'Unauthorized' });
    }

    var payload = body.payload || {};
    var result = null;

    switch (body.action) {
      case 'ensureTabsAndHeaders':
        ensureTabsAndHeaders_();
        break;
      case 'readTab':
        result = readTab_(payload.tab);
        break;
      case 'appendRow':
        appendRow_(payload.tab, payload.row);
        break;
      case 'appendRows':
        appendRows_(payload.tab, payload.rows);
        break;
      case 'updateRowByKey':
        result = updateRowByKey_(payload.tab, payload.keyColumn, payload.keyValue, payload.updates);
        break;
      case 'findRowByKey':
        result = findRowByKey_(payload.tab, payload.keyColumn, payload.keyValue);
        break;
      default:
        return jsonOutput_({ ok: false, error: 'Unknown action: ' + body.action });
    }

    return jsonOutput_({ ok: true, data: result });
  } catch (err) {
    return jsonOutput_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureTabsAndHeaders_() {
  var ss = getSpreadsheet_();
  Object.keys(HEADERS).forEach(function (tab) {
    var sheet = ss.getSheetByName(tab);
    if (!sheet) {
      sheet = ss.insertSheet(tab);
    }
    var headers = HEADERS[tab];
    var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    var isEmpty = firstRow.every(function (v) {
      return v === '' || v === null;
    });
    if (isEmpty) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
  });
}

function getHeaders_(sheet, tab) {
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return HEADERS[tab];
  var row = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  return row.length ? row : HEADERS[tab];
}

function readTab_(tab) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(tab);
  if (!sheet) return { headers: HEADERS[tab], rows: [] };

  var headers = getHeaders_(sheet, tab);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { headers: headers, rows: [] };

  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var rows = values.map(function (rowValues, idx) {
    var obj = {};
    headers.forEach(function (h, i) {
      var v = rowValues[i];
      obj[h] = v === undefined || v === null ? '' : v;
    });
    return { values: obj, rowNumber: idx + 2 };
  });
  return { headers: headers, rows: rows };
}

function rowObjectToArray_(headers, obj) {
  return headers.map(function (h) {
    var v = obj[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return v;
  });
}

function appendRow_(tab, obj) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(tab);
  if (!sheet) throw new Error('Unknown tab: ' + tab);
  var headers = getHeaders_(sheet, tab);
  sheet.appendRow(rowObjectToArray_(headers, obj));
}

function appendRows_(tab, objs) {
  if (!objs || objs.length === 0) return;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(tab);
  if (!sheet) throw new Error('Unknown tab: ' + tab);
  var headers = getHeaders_(sheet, tab);
  var rows = objs.map(function (obj) {
    return rowObjectToArray_(headers, obj);
  });
  var startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, rows.length, headers.length).setValues(rows);
}

function updateRowByKey_(tab, keyColumn, keyValue, updates) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(tab);
  if (!sheet) throw new Error('Unknown tab: ' + tab);
  var headers = getHeaders_(sheet, tab);
  var keyIdx = headers.indexOf(keyColumn);
  if (keyIdx === -1) throw new Error('Unknown column: ' + keyColumn);

  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
    for (var i = 0; i < values.length; i++) {
      if (String(values[i][keyIdx]) === String(keyValue)) {
        var current = {};
        headers.forEach(function (h, idx) {
          current[h] = values[i][idx];
        });
        var merged = Object.assign({}, current, updates);
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowObjectToArray_(headers, merged)]);
        return merged;
      }
    }
  }
  throw new Error(tab + ' record with ' + keyColumn + '=' + keyValue + ' not found');
}

function findRowByKey_(tab, keyColumn, keyValue) {
  var data = readTab_(tab);
  var match = null;
  for (var i = 0; i < data.rows.length; i++) {
    if (String(data.rows[i].values[keyColumn]) === String(keyValue)) {
      match = data.rows[i];
      break;
    }
  }
  return match;
}
