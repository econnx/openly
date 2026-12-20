/**
 * Openly reminders — Google Apps Script bound to a Google Sheet.
 * Setup: see apps-script/README.md. Run setup() once, then deploy as a web app.
 *
 * Sheet "subscribers": one row per email. Sheet "sent": reminders already sent.
 * The site POSTs {action, email, token, lang, citizen, level, field, saved[]} as text/plain.
 */
const SITE = "https://econnx.github.io/openly";
const DATA = "https://raw.githubusercontent.com/econnx/openly/main/data/opportunities.json";
const COLS = ["email", "token", "confirmed", "unsubscribed", "lang", "citizen", "level", "field",
  "saved", "created", "last_confirm_mail", "last_digest"];
const REMIND_DAYS = [7, 1];

function setup() {
  const ss = SpreadsheetApp.getActive();
  ensureSheet_(ss, "subscribers", COLS);
  ensureSheet_(ss, "sent", ["email", "id", "days", "at"]);
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("dailyJob").timeBased().atHour(9).everyDays(1).inTimezone("Europe/Kyiv").create();
  // Touch MailApp and UrlFetchApp so the authorization dialog asks for them now.
  Logger.log("Mail quota left today: " + MailApp.getRemainingDailyQuota());
  UrlFetchApp.fetch(DATA);
}

function ensureSheet_(ss, name, header) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(header);
  return sh;
}

// ---------- Web endpoints ----------

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const req = JSON.parse(e.postData.contents);
    const email = String(req.email || "").trim().toLowerCase();
    const token = String(req.token || "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120 || token.length < 16) return text_("bad");
    const row = findRow_(email);
    const prefs = {
      lang: req.lang === "en" ? "en" : "uk",
      citizen: String(req.citizen || "UA").slice(0, 2).toUpperCase(),
      level: String(req.level || "any").slice(0, 12),
      field: String(req.field || "any").slice(0, 12),
      saved: (req.saved || []).slice(0, 200).map(String).join(","),
    };

    if (!row) {
      if (req.action !== "subscribe") return text_("unknown");
      const now = new Date();
      sheet_("subscribers").appendRow([email, token, false, false, prefs.lang, prefs.citizen, prefs.level,
        prefs.field, prefs.saved, now, now, ""]);
      sendConfirm_(email, token, prefs.lang);
      return text_("pending");
    }
    // Only the browser that subscribed (same token) may change prefs.
    if (row.data.token !== token) {
      // Someone re-subscribes from a new device: re-send confirmation (max once per hour).
      if (req.action === "subscribe" && Date.now() - new Date(row.data.last_confirm_mail).getTime() > 3600e3) {
        update_(row, { token: token, confirmed: false, last_confirm_mail: new Date(), ...prefs });
        sendConfirm_(email, token, prefs.lang);
        return text_("pending");
      }
      return text_("forbidden");
    }
    update_(row, { ...prefs, unsubscribed: false });
    return text_("ok");
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const p = e.parameter;
  const row = p.e && findRow_(String(p.e).toLowerCase());
  const lang = row ? row.data.lang : "uk";
  const T = TEXT[lang];
  if (!row || row.data.token !== p.t) return page_(T.badLink, "");
  if (p.a === "confirm") {
    update_(row, { confirmed: true, unsubscribed: false });
    return page_(T.confirmedTitle, T.confirmedBody);
  }
  if (p.a === "unsub") {
    update_(row, { unsubscribed: true });
    return page_(T.unsubTitle, T.unsubBody);
  }
  return page_(T.badLink, "");
}

// ---------- Daily job ----------

function dailyJob() {
  const items = JSON.parse(UrlFetchApp.fetch(DATA).getContentText());
  const byId = {};
  items.forEach((o) => (byId[o.id] = o));
  const sentSh = sheet_("sent");
  const sent = new Set(sentSh.getDataRange().getValues().slice(1).map((r) => r[0] + "|" + r[1] + "|" + r[2]));
  const isMonday = Utilities.formatDate(new Date(), "Europe/Kyiv", "u") === "1";

  rows_().forEach((row) => {
    const s = row.data;
    if (!s.confirmed || s.unsubscribed) return;
    if (MailApp.getRemainingDailyQuota() < 1) return;

    const reminders = [];
    String(s.saved || "").split(",").filter(Boolean).forEach((id) => {
      const o = byId[id];
      const d = o && daysLeft_(o.deadline);
      if (d !== null && REMIND_DAYS.indexOf(d) >= 0 && !sent.has(s.email + "|" + id + "|" + d)) reminders.push({ o, d });
    });

    let digest = [];
    if (isMonday && Date.now() - new Date(s.last_digest || 0).getTime() > 6 * 86400e3) {
      const weekAgo = Date.now() - 7 * 86400e3;
      digest = items
        .filter((o) => new Date(o.found_at).getTime() > weekAgo && matches_(o, s))
        .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))
        .slice(0, 5);
    }
    if (!reminders.length && !digest.length) return;

    sendDigest_(s, reminders, digest);
    reminders.forEach((r) => sentSh.appendRow([s.email, r.o.id, r.d, new Date()]));
    if (digest.length) update_(row, { last_digest: new Date() });
  });
}

// Same rules as web/src/lib/geo.ts
const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
  "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];
const GROUPS = { EU: EU, EEA: EU.concat(["IS", "LI", "NO"]), EAP: ["AM", "AZ", "GE", "MD", "UA"] };

function matches_(o, s) {
  const list = o.citizenship || ["UNKNOWN"];
  const eligible = list.indexOf("ALL") >= 0 || list.indexOf(s.citizen) >= 0 ||
    list.some((g) => (GROUPS[g] || []).indexOf(s.citizen) >= 0);
  if (!eligible) return false;
  if (s.level !== "any" && o.levels && o.levels.length && o.levels.indexOf(s.level) < 0) return false;
  if (s.field !== "any" && o.fields.indexOf("any") < 0 && o.fields.indexOf(s.field) < 0) return false;
  const d = daysLeft_(o.deadline);
  return d === null || d >= 3;
}

function daysLeft_(deadline) {
  if (!deadline) return null;
  const today = Utilities.formatDate(new Date(), "Europe/Kyiv", "yyyy-MM-dd");
  return Math.round((new Date(deadline) - new Date(today)) / 86400e3);
}

// ---------- Email ----------

const TEXT = {
  uk: {
    confirmSubject: "Підтверди підписку на Openly",
    confirmBody: "Натисни кнопку, щоб отримувати нагадування про дедлайни та добірку нових можливостей щопонеділка.",
    confirmBtn: "Підтвердити підписку",
    ignore: "Якщо ти не підписувався — просто ігноруй цей лист.",
    remindTitle: "Не пропусти дедлайн",
    digestTitle: "Нові можливості для тебе цього тижня",
    left: (d) => (d === 1 ? "Завтра останній день!" : `Лишилось ${d} днів`),
    open: "Відкрити →",
    noDeadline: "Без дедлайну",
    unsub: "Відписатися",
    footer: "Ти отримав цей лист, бо підписався на Openly.",
    badLink: "Посилання недійсне",
    confirmedTitle: "Готово! Підписку підтверджено ✓",
    confirmedBody: "Нагадаємо про збережені дедлайни за 7 днів і за 1 день, а щопонеділка надішлемо нові можливості під тебе.",
    unsubTitle: "Ти відписався",
    unsubBody: "Більше листів не буде. Повернутись можна будь-коли на сайті.",
  },
  en: {
    confirmSubject: "Confirm your Openly subscription",
    confirmBody: "Click the button to get deadline reminders and a weekly pick of new opportunities every Monday.",
    confirmBtn: "Confirm subscription",
    ignore: "If you didn't sign up, just ignore this email.",
    remindTitle: "Don't miss the deadline",
    digestTitle: "New opportunities for you this week",
    left: (d) => (d === 1 ? "Tomorrow is the last day!" : `${d} days left`),
    open: "Open →",
    noDeadline: "No deadline",
    unsub: "Unsubscribe",
    footer: "You got this email because you subscribed to Openly.",
    badLink: "This link is not valid",
    confirmedTitle: "Done! Subscription confirmed ✓",
    confirmedBody: "We'll remind you about saved deadlines 7 days and 1 day before, and send new opportunities every Monday.",
    unsubTitle: "You're unsubscribed",
    unsubBody: "No more emails. You can come back any time on the site.",
  },
};

function link_(action, email, token) {
  return ScriptApp.getService().getUrl() + "?a=" + action + "&e=" + encodeURIComponent(email) + "&t=" + token;
}

function sendConfirm_(email, token, lang) {
  const T = TEXT[lang];
  const html = shell_(`<h1 style="${H1}">${T.confirmSubject}</h1><p style="${P}">${T.confirmBody}</p>
    <p style="margin:28px 0"><a href="${link_("confirm", email, token)}" style="${BTN}">${T.confirmBtn}</a></p>
    <p style="${SMALL}">${T.ignore}</p>`, "");
  MailApp.sendEmail({ to: email, subject: T.confirmSubject, htmlBody: html, name: "Openly" });
}

function sendDigest_(s, reminders, digest) {
  const T = TEXT[s.lang];
  let body = "";
  if (reminders.length) {
    body += `<h1 style="${H1}">⏰ ${T.remindTitle}</h1>` + reminders.map((r) => card_(r.o, s.lang, T.left(r.d), true)).join("");
  }
  if (digest.length) {
    body += `<h1 style="${H1};margin-top:${reminders.length ? 36 : 0}px">✦ ${T.digestTitle}</h1>` +
      digest.map((o) => card_(o, s.lang, o.deadline ? T.left(daysLeft_(o.deadline)) : T.noDeadline, false)).join("");
  }
  const subject = reminders.length
    ? `⏰ ${reminders[0].o.title} — ${T.left(reminders[0].d)}`
    : `✦ ${T.digestTitle}`;
  MailApp.sendEmail({
    to: s.email, subject: subject, name: "Openly",
    htmlBody: shell_(body, `<a href="${link_("unsub", s.email, s.token)}" style="color:#8a8a96">${T.unsub}</a> · ${T.footer}`),
  });
}

function card_(o, lang, when, urgent) {
  const T = TEXT[lang];
  const benefit = (lang === "uk" ? o.benefit_uk : o.benefit_en) || "";
  return `<div style="border:1px solid #e6e6ea;border-radius:16px;padding:18px 20px;margin:12px 0">
    <div style="font:600 17px/1.35 -apple-system,Segoe UI,sans-serif;color:#0b0b10">${esc_(o.title)}</div>
    ${benefit ? `<div style="font:14px/1.5 -apple-system,Segoe UI,sans-serif;color:#3a3a44;margin-top:6px">✦ ${esc_(benefit)}</div>` : ""}
    <div style="margin-top:12px;font:600 14px -apple-system,Segoe UI,sans-serif;color:${urgent ? "#e0244a" : "#55556a"}">${when}
      <a href="${SITE}/o/${o.id}/" style="float:right;color:#0b0b10;text-decoration:none">${T.open}</a></div></div>`;
}

const H1 = "font:700 22px/1.3 -apple-system,Segoe UI,sans-serif;color:#0b0b10;margin:0 0 8px";
const P = "font:16px/1.6 -apple-system,Segoe UI,sans-serif;color:#3a3a44";
const SMALL = "font:13px/1.5 -apple-system,Segoe UI,sans-serif;color:#8a8a96";
const BTN = "background:#c6ff3d;color:#0a0d02;padding:14px 26px;border-radius:999px;font:700 16px -apple-system,Segoe UI,sans-serif;text-decoration:none;display:inline-block";

function shell_(content, footer) {
  return `<div style="background:#f4f4f6;padding:32px 12px"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:24px;padding:32px 28px">
    <div style="font:700 20px -apple-system,Segoe UI,sans-serif;margin-bottom:24px"><span style="background:#c6ff3d;border-radius:8px;padding:2px 8px">◧</span> Openly</div>
    ${content}</div><div style="max-width:560px;margin:16px auto 0;text-align:center;${SMALL}">${footer}</div></div>`;
}

function page_(title, body) {
  return HtmlService.createHtmlOutput(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:480px;margin:80px auto;padding:0 20px;text-align:center">
    <h1 style="font-size:26px">${title}</h1><p style="color:#55556a;line-height:1.6">${body}</p>
    <p><a href="${SITE}/" style="${BTN}">Openly →</a></p></div>`).setTitle("Openly");
}

// ---------- Sheet helpers ----------

function sheet_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }
function text_(s) { return ContentService.createTextOutput(s); }
function esc_(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

function rows_() {
  const values = sheet_("subscribers").getDataRange().getValues();
  return values.slice(1).map((r, i) => {
    const data = {};
    COLS.forEach((c, j) => (data[c] = r[j]));
    return { index: i + 2, data: data };
  });
}

function findRow_(email) {
  return rows_().find((r) => r.data.email === email) || null;
}

function update_(row, patch) {
  const sh = sheet_("subscribers");
  Object.keys(patch).forEach((k) => {
    const col = COLS.indexOf(k);
    if (col >= 0) sh.getRange(row.index, col + 1).setValue(patch[k]);
    row.data[k] = patch[k];
  });
}
