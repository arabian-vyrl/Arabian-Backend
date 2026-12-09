const { sign } = require("node:crypto");
const nodemailer = require("nodemailer");
const LandingPage = require("../Models/LandingPageModel");

const tokenUrl = "https://oauth2.googleapis.com/token";

const mailer = nodemailer.createTransport({
  host: "smtp.zoho.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.ZOHO_USER,
    pass: process.env.ZOHO_APP_PASSWORD,
  },
  connectionTimeout: 10000,
});

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const COMMUNITY_LINK = "https://chat.whatsapp.com/CXrThWELVjZJmzSAp59aHt";

async function sendWebinarEmail(
  to,
  firstName,
  { webinarUrl = "", webinarAt = "", webinarCountry = "" },
) {
  if (!webinarUrl && !webinarAt) {
    console.warn("Webinar email skipped: no webinar link or date is set.");
    return false;
  }
  const typed = String(webinarAt).endsWith("Z")
    ? new Date(Date.parse(webinarAt) + 4 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16)
    : webinarAt;
  const date = new Date(typed ? `${typed}:00Z` : NaN);
  const timeZone = "UTC";
  const zoneLabel = webinarCountry;
  const format = (locale, options) =>
    Number.isFinite(date.getTime())
      ? date.toLocaleString(locale, { timeZone, ...options })
      : "";
  const day = format("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = format("en-US", { hour: "numeric", minute: "2-digit" });
  const link = escapeHtml(webinarUrl);
  const joinText = day
    ? "Please use the link below to join the webinar at the scheduled time."
    : "Please use the link below to join the webinar.";

  await mailer.sendMail({
    from: { name: "BARNES Dubai", address: process.env.ZOHO_USER },
    to: { name: "", address: to },
    subject: "Your webinar details: Investing in Dubai",
    text: [
      `Dear ${firstName},`,
      "Thank you for registering for our upcoming Investing in Dubai webinar. We are delighted to confirm your participation and look forward to welcoming you.",
      "Webinar Details",
      [
        day && `Date: ${day}`,
        time && `Time: ${time}${zoneLabel ? ` (${zoneLabel})` : ""}`,
        "Location: Online Webinar",
      ]
        .filter(Boolean)
        .join("\n"),
      webinarUrl && joinText,
      webinarUrl && `Join the Webinar: ${webinarUrl}`,
      `Join our WhatsApp community: ${COMMUNITY_LINK}`,
      "We look forward to sharing valuable insights and welcoming you to the session.",
      "Warm regards,\nThe BARNES Dubai Team",
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#1a1a1a">
            <p>Dear ${escapeHtml(firstName)},</p>
            <p>Thank you for registering for our upcoming Investing in Dubai webinar. We are delighted to confirm your participation and look forward to welcoming you.</p>
            <p><strong>Webinar Details</strong></p>
            <p>
              ${day ? `Date: ${day}<br>` : ""}
              ${time ? `Time: ${time}${zoneLabel ? ` (${escapeHtml(zoneLabel)})` : ""}<br>` : ""}
              Location: Online Webinar
            </p>
            ${
              link
                ? `<p>${joinText}</p>
            <p><a href="${link}" style="display:inline-block;padding:12px 24px;background:#1a1a1a;color:#ffffff;text-decoration:none;border-radius:4px">Join the Webinar</a></p>
            <p>If the button above does not work, please copy and paste the following link into your browser:<br>${link}</p>`
                : ""
            }
            <p>Stay connected and receive updates by joining our community:</p>
            <p><a href="${COMMUNITY_LINK}" style="display:inline-block;padding:12px 24px;background:#25D366;color:#ffffff;text-decoration:none;border-radius:4px">Join our WhatsApp Community</a></p>
            <p>We look forward to sharing valuable insights and welcoming you to the session.</p>
            <p>Warm regards,<br>The BARNES Dubai Team</p>
          </div>`,
  });
  return true;
}

async function markEmailSent(sheetId, accessToken, updatedRange) {
  const row = updatedRange?.match(/![A-Z]+([0-9]+)/)?.[1];
  if (!row) throw new Error("Google Sheets did not return the lead's row.");
  const update = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Leads!E${row}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [[true]] }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!update.ok)
    throw new Error(`Google Sheets update returned ${update.status}`);
}

async function webinarDetails() {
  try {
    const page = await LandingPage.findById("abu-dhabi-briefing").lean();
    return {
      webinarUrl: page?.content?.webinarUrl || "",
      webinarAt: page?.content?.webinarAt || "",
      webinarCountry: page?.content?.webinarCountry || "",
    };
  } catch (error) {
    console.error("Webinar details lookup failed", error.message);
    return {};
  }
}

async function registerLead(req, res) {
  const field = (name) =>
    typeof req.body?.[name] === "string" ? req.body[name].trim() : "";
  const firstName = field("firstName");
  const email = field("email");
  const phone = field("phone");
  if (
    !firstName ||
    firstName.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !phone ||
    phone.length > 50
  ) {
    return res
      .status(400)
      .json({ error: "Enter a valid name, email and phone number." });
  }

  const { GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY } =
    process.env;
  if (
    !GOOGLE_SHEET_ID ||
    !GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !GOOGLE_PRIVATE_KEY
  ) {
    return res
      .status(503)
      .json({ error: "Registration is temporarily unavailable." });
  }

  try {
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const claims = encode({
      iss: GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: tokenUrl,
      iat: now,
      exp: now + 3600,
    });
    const jwt = `${encode({ alg: "RS256", typ: "JWT" })}.${claims}`;
    const signature = sign(
      "RSA-SHA256",
      Buffer.from(jwt),
      GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    );
    const token = await fetch(tokenUrl, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${jwt}.${signature.toString("base64url")}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!token.ok)
      throw new Error(`Google token request returned ${token.status}`);
    const { access_token: accessToken } = await token.json();
    const sheetId = encodeURIComponent(GOOGLE_SHEET_ID);
    const append = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Leads!A%3AE:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          values: [[new Date().toISOString(), firstName, email, phone, false]],
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!append.ok)
      throw new Error(`Google Sheets append returned ${append.status}`);
    const appended = await append.json();
    const details = await webinarDetails();
    // Not awaited: a slow or failed email must not hold up or fail the registration.
    sendWebinarEmail(email, firstName, details)
      .then(
        (sent) =>
          sent &&
          markEmailSent(sheetId, accessToken, appended.updates?.updatedRange),
      )
      .catch((error) =>
        console.error("Webinar email or sheet update failed", error.message),
      );
    return res.json({ ok: true, ...details });
  } catch (error) {
    console.error("Reserve lead submission failed", error.message);
    return res.status(502).json({
      error: "We could not confirm your registration. Please try again.",
    });
  }
}

module.exports = { registerLead };
