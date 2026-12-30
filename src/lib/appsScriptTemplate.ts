export function generateAppsScriptCode(publicationName: string): string {
  const safeName = publicationName.replace(/['"\\]/g, "").trim() || "Innovation Radar";

  return `/**
 * ${safeName} — Google Apps Script Backend (Gmail + Persistent Storage)
 *
 * Uses PropertiesService.getScriptProperties() so subscribers, config, and
 * send history persist permanently with ZERO external database or paid service.
 * Uses GmailApp.sendEmail() to dispatch HTML newsletters from your Gmail account.
 *
 * SETUP:
 * 1. Open https://script.google.com and create a New Project.
 * 2. Replace Code.gs with this file and click Save.
 * 3. (Optional) Project Settings -> Script Properties -> add ACCESS_TOKEN
 *    with a private passphrase if you want extra request protection.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Authorize Gmail when prompted, copy the Web App URL (ending in /exec),
 *    and paste it into ${safeName} -> Gmail Setup.
 */

var PROP_SUBSCRIBERS = 'MERIDIAN_SUBSCRIBERS';
var PROP_HISTORY = 'MERIDIAN_SEND_HISTORY';
var PROP_CONFIG = 'MERIDIAN_CONFIG';
var PROP_TOKEN = 'ACCESS_TOKEN';
var BCC_BATCH_SIZE = 45;
var MAX_HISTORY_ITEMS = 50;

function doGet() {
  return jsonOut({
    ok: true,
    service: '${safeName} Apps Script',
    remainingQuota: MailApp.getRemainingDailyQuota(),
    subscriberCount: readSubscribers().length
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedToken = PropertiesService.getScriptProperties().getProperty(PROP_TOKEN) || '';

    if (expectedToken && String(body.token || '') !== expectedToken) {
      return jsonOut({ ok: false, error: 'Invalid passphrase token.' });
    }

    var action = String(body.action || '');
    if (action === 'ping' || action === 'getState') {
      return jsonOut(getFullState());
    }

    if (action === 'addSubscriber') {
      var email = normalizeEmail(body.email);
      if (!email) return jsonOut({ ok: false, error: 'Invalid email address.' });
      var list = readSubscribers();
      var exists = list.some(function (item) { return item.email === email; });
      if (!exists) {
        list.push({
          email: email,
          name: String(body.name || '').trim().slice(0, 80),
          addedAt: new Date().toISOString()
        });
        saveSubscribers(list);
      }
      return jsonOut(getFullState());
    }

    if (action === 'bulkAddSubscribers') {
      var raw = Array.isArray(body.emails) ? body.emails : [];
      var current = readSubscribers();
      var seen = {};
      current.forEach(function (item) { seen[item.email] = true; });
      var addedCount = 0;

      raw.forEach(function (entry) {
        var addr = normalizeEmail(entry);
        if (addr && !seen[addr]) {
          seen[addr] = true;
          current.push({ email: addr, name: '', addedAt: new Date().toISOString() });
          addedCount++;
        }
      });

      saveSubscribers(current);
      var state = getFullState();
      state.addedCount = addedCount;
      return jsonOut(state);
    }

    if (action === 'removeSubscriber') {
      var target = normalizeEmail(body.email);
      var filtered = readSubscribers().filter(function (item) { return item.email !== target; });
      saveSubscribers(filtered);
      return jsonOut(getFullState());
    }

    if (action === 'saveConfig') {
      var incoming = body.config || {};
      var saved = {
        publicationName: String(incoming.publicationName || '${safeName}').slice(0, 80),
        autoSendEnabled: Boolean(incoming.autoSendEnabled)
      };
      PropertiesService.getScriptProperties().setProperty(PROP_CONFIG, JSON.stringify(saved));
      return jsonOut(getFullState());
    }

    if (action === 'sendNewsletter') {
      var subject = String(body.subject || '').trim().slice(0, 200);
      var htmlBody = String(body.htmlBody || '');
      var plainBody = String(body.plainBody || '');
      var editionLabel = String(body.editionLabel || 'Innovation Dispatch').slice(0, 100);
      var senderName = String(body.senderName || '${safeName}').slice(0, 80);
      var testRecipient = body.testRecipient ? normalizeEmail(body.testRecipient) : '';

      if (!subject || (!htmlBody && !plainBody)) {
        return jsonOut({ ok: false, error: 'Missing newsletter subject or body.' });
      }

      var recipients = testRecipient
        ? [testRecipient]
        : readSubscribers().map(function (s) { return s.email; });

      if (recipients.length === 0) {
        return jsonOut({ ok: false, error: 'No subscribers saved in Apps Script Properties.' });
      }

      var remaining = MailApp.getRemainingDailyQuota();
      if (recipients.length > remaining) {
        return jsonOut({
          ok: false,
          error: 'Gmail daily quota remaining (' + remaining + ') is lower than recipient count (' + recipients.length + ').'
        });
      }

      var myEmail = Session.getEffectiveUser().getEmail();
      if (testRecipient) {
        GmailApp.sendEmail(testRecipient, '[TEST] ' + subject, plainBody || subject, {
          htmlBody: htmlBody || undefined,
          name: senderName
        });
      } else {
        for (var i = 0; i < recipients.length; i += BCC_BATCH_SIZE) {
          var batch = recipients.slice(i, i + BCC_BATCH_SIZE);
          GmailApp.sendEmail(myEmail, subject, plainBody || subject, {
            bcc: batch.join(','),
            htmlBody: htmlBody || undefined,
            name: senderName
          });
        }
      }

      var record = {
        id: 'send-' + Date.now(),
        sentAt: new Date().toISOString(),
        editionLabel: editionLabel,
        subject: subject,
        recipientCount: recipients.length,
        mode: testRecipient ? 'test' : 'broadcast',
        status: 'sent',
        details: testRecipient
          ? 'Sent test copy to ' + testRecipient
          : 'Delivered via BCC in ' + Math.ceil(recipients.length / BCC_BATCH_SIZE) + ' batch(es).'
      };
      appendHistory(record);

      var nextState = getFullState();
      nextState.lastRecord = record;
      return jsonOut(nextState);
    }

    return jsonOut({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional standalone automation!
 * In Apps Script -> Triggers -> Add Trigger -> Choose "runDailyDigest"
 * -> Time-driven -> Day timer to send daily industry headlines even when
 * the web app is closed.
 */
function runDailyDigest() {
  var subscribers = readSubscribers().map(function (s) { return s.email; });
  if (subscribers.length === 0) return;

  var feeds = [
    { industry: 'Technology & AI', url: 'https://www.technologyreview.com/feed/' },
    { industry: 'Engineering & Robotics', url: 'https://spectrum.ieee.org/feeds/feed.rss' },
    { industry: 'Science & Biotech', url: 'https://www.sciencedaily.com/rss/top/technology.xml' }
  ];

  var items = [];
  feeds.forEach(function (feed) {
    try {
      var res = UrlFetchApp.fetch(feed.url, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return;
      var doc = XmlService.parse(res.getContentText());
      var root = doc.getRootElement();
      var channel = root.getChild('channel');
      if (!channel) return;
      var entries = channel.getChildren('item').slice(0, 3);
      entries.forEach(function (entry) {
        var title = entry.getChildText('title') || '';
        var link = entry.getChildText('link') || '';
        if (title) {
          items.push({ industry: feed.industry, title: title, link: link });
        }
      });
    } catch (e) {
      // Skip unreachable feed
    }
  });

  if (items.length === 0) return;

  var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM d, yyyy');
  var subject = '${safeName} — Daily Innovation Briefing (' + dateStr + ')';
  var htmlRows = items.map(function (it) {
    return '<li style="margin:0 0 12px 0;">' +
      '<div style="font-size:11px;color:#71716a;text-transform:uppercase;">' + escapeHtml(it.industry) + '</div>' +
      '<a href="' + escapeHtml(it.link) + '" style="color:#141413;font-weight:600;text-decoration:none;">' +
      escapeHtml(it.title) + '</a></li>';
  }).join('');

  var htmlBody = '<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:24px;">' +
    '<h1 style="font-size:24px;border-bottom:2px solid #141413;padding-bottom:8px;">${safeName}</h1>' +
    '<p style="font-family:sans-serif;font-size:14px;color:#52524e;">Automated cross-industry briefing for ' + dateStr + '.</p>' +
    '<ul style="font-family:sans-serif;font-size:14px;padding-left:18px;">' + htmlRows + '</ul>' +
    '</div>';

  var plainBody = items.map(function (it) {
    return '- [' + it.industry + '] ' + it.title + (it.link ? ' (' + it.link + ')' : '');
  }).join('\\n');

  var myEmail = Session.getEffectiveUser().getEmail();
  for (var i = 0; i < subscribers.length; i += BCC_BATCH_SIZE) {
    GmailApp.sendEmail(myEmail, subject, plainBody, {
      bcc: subscribers.slice(i, i + BCC_BATCH_SIZE).join(','),
      htmlBody: htmlBody,
      name: '${safeName}'
    });
  }

  appendHistory({
    id: 'auto-' + Date.now(),
    sentAt: new Date().toISOString(),
    editionLabel: 'Daily Trigger',
    subject: subject,
    recipientCount: subscribers.length,
    mode: 'auto',
    status: 'sent',
    details: 'Automated RSS digest sent via time-driven trigger.'
  });
}

function getFullState() {
  var props = PropertiesService.getScriptProperties();
  var configRaw = props.getProperty(PROP_CONFIG);
  var config = configRaw ? JSON.parse(configRaw) : { publicationName: '${safeName}', autoSendEnabled: false };
  return {
    ok: true,
    subscribers: readSubscribers(),
    history: readHistory(),
    config: config,
    remainingQuota: MailApp.getRemainingDailyQuota(),
    storageKeyCount: Object.keys(props.getProperties()).length
  };
}

function readSubscribers() {
  var raw = PropertiesService.getScriptProperties().getProperty(PROP_SUBSCRIBERS);
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveSubscribers(list) {
  PropertiesService.getScriptProperties().setProperty(PROP_SUBSCRIBERS, JSON.stringify(list));
}

function readHistory() {
  var raw = PropertiesService.getScriptProperties().getProperty(PROP_HISTORY);
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function appendHistory(record) {
  var history = readHistory();
  history.unshift(record);
  if (history.length > MAX_HISTORY_ITEMS) history = history.slice(0, MAX_HISTORY_ITEMS);
  PropertiesService.getScriptProperties().setProperty(PROP_HISTORY, JSON.stringify(history));
}

function normalizeEmail(value) {
  var cleaned = String(value || '').trim().toLowerCase();
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(cleaned)) return '';
  return cleaned;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonOut(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
}
