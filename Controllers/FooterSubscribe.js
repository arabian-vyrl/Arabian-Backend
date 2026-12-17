const nodemailer = require("nodemailer");
const salesforceService = require("../services/SalesforceService");
// Configure Nodemailer
const transporter = nodemailer.createTransport({
  host: "smtp.zoho.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.ZOHO_USER,
    pass: process.env.ZOHO_APP_PASSWORD,
  },
});

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dubaiTime = () => new Date().toLocaleString("en-GB", { timeZone: "Asia/Dubai", dateStyle: "long", timeStyle: "short" }) + " (Dubai time)";

// Shared BARNES email layout. rows: [[label, value, href?]]; message and note are optional.
const brandedEmail = ({ brand = "BARNES MAGAZINE ARABIA", subtitle, rows, message, note }) => {
  const label = "padding:8px 0;color:#777;font-size:12px;letter-spacing:1px;text-transform:uppercase;width:110px;vertical-align:top";
  const rowHtml = rows.map(([k, v, href]) =>
    `<tr><td style="${label}">${esc(k)}</td><td style="padding:8px 0">${href ? `<a href="${esc(href)}" style="color:#b5002f">${esc(v)}</a>` : esc(v)}</td></tr>`).join("");
  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#222">
  <div style="border-bottom:2px solid #b5002f;padding:16px 0">
    <div style="font-size:18px;letter-spacing:2px">${esc(brand)}</div>
    <div style="font-size:13px;color:#777;margin-top:4px">${esc(subtitle)}</div>
  </div>
  <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px">${rowHtml}</table>
  ${message ? `<div style="font-size:12px;color:#777;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Message</div>
  <div style="background:#f6f6f6;padding:16px;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(message)}</div>` : ""}
  ${note ? `<p style="font-size:12px;color:#999;margin-top:24px">${esc(note)}</p>` : ""}
</div>`;
  const text = [subtitle, "", ...rows.map(([k, v]) => `${k}: ${v}`), ...(message ? ["", "Message:", message] : []), ...(note ? ["", note] : [])].join("\n");
  return { html, text };
};

const SUBSCRIBE_SOURCES = { magazine: "BARNES Magazine Arabia page", footer: "Website footer" };

const subscribeEmail = async (req, res) => {
  try {
    const { email, source } = req.body || {};

    // Validation
    if (typeof email !== "string" || !email || email.length > 254) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email format.",
      });
    }
    const from = SUBSCRIBE_SOURCES[source] || SUBSCRIBE_SOURCES.footer;
    const mailOptions = {
      from: { name: "BARNES Newsletter", address: process.env.ZOHO_USER },
      replyTo: email,
      to: process.env.ZOHO_USER,
      subject: `New newsletter subscriber: ${email}`,
      ...brandedEmail({
        brand: source === "magazine" ? "BARNES MAGAZINE ARABIA" : "BARNES",
        subtitle: "New newsletter subscription",
        rows: [["Email", email, `mailto:${email}`], ["Signed up on", from], ["Received", dubaiTime()]],
        note: "Please add this address to the newsletter mailing list.",
      }),
    };
    await transporter.sendMail(mailOptions);
    res.status(200).json({
      success: true,
      message: "Subscription received successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error sending subscription email:",
      error: error.message,
    });
  }
};

// const downloadFile = async (req, res) => {
//   try {
//     const { firstName, lastName, email, phone, source, type } = req.body;

//     console.log(firstName, lastName, email, phone, source, type);

//     // Validation
//     if (!firstName || !lastName || !email || !phone || !source || !type) {
//       return res.status(400).json({
//         success: false,
//         message: "All fields are required.",
//       });
//     }

//     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//     if (!emailRegex.test(email)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid email format.",
//       });
//     }

//     const fullName = `${firstName} ${lastName}`;

//     // Admin email
//     const adminMailOptions = {
//       from: `"${type.charAt(0).toUpperCase() + type.slice(1)} Request" <${email}>`,
//       to: process.env.ZOHO_USER,
//       subject: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Download Request`,
//       html: `
//         <h3>New Download Request</h3>
//         <p><strong>First Name:</strong> ${firstName}</p>
//         <p><strong>Last Name:</strong> ${lastName}</p>
//         <p><strong>Email:</strong> ${email}</p>
//         <p><strong>Phone:</strong> ${phone}</p>
//         <p><strong>Property Link:</strong>
//           <a href="${source}" target="_blank">${source}</a>
//         </p>
//         <p><strong>Download Type:</strong> ${type}</p>
//       `,
//     };

//     // User email - simple notification
//     const userMailOptions = {
//       from: `${process.env.ZOHO_USER}`,
//       to: email,
//       subject: `Your ${type.charAt(0).toUpperCase() + type.slice(1)} Download Request`,
//       html: `
//         <p>Hi ${fullName},</p>
//         <p>Thank you for your interest. Your request for the ${type} has been received successfully.</p>
//         <p>Best regards,</p>
//       `,
//     };

//     // Send emails
//     await transporter.sendMail(adminMailOptions);
//     // await transporter.sendMail(userMailOptions);

//     return res.status(200).json({
//       success: true,
//       message: `${type.charAt(0).toUpperCase() + type.slice(1)} request submitted successfully.`,
//     });

//   } catch (error) {
//     console.error("Error sending email:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Error sending email",
//       error: error.message,
//     });
//   }
// };

const contactMagazine = async (req, res) => {
  const { name, email, message } = req.body || {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (typeof name !== "string" || !name.trim() || name.length > 150 ||
      typeof email !== "string" || email.length > 254 || !emailRegex.test(email) ||
      typeof message !== "string" || !message.trim() || message.length > 5000) {
    return res.status(400).json({ success: false, message: "Enter a valid name, email and message." });
  }

  const cleanName = name.trim();

  try {
    await transporter.sendMail({
      from: { name: "BARNES Magazine Arabia", address: process.env.ZOHO_USER },
      to: process.env.MAGAZINE_CONTACT_TO?.trim() || "R.crichton@barnes-international.com",
      replyTo: { name: cleanName, address: email },
      subject: `New magazine enquiry from ${cleanName}`,
      ...brandedEmail({
        subtitle: 'New enquiry from the "Contact the magazine" form',
        rows: [["Name", cleanName], ["Email", email, `mailto:${email}`], ["Received", dubaiTime()]],
        message: message.trim(),
        note: `Reply to this email to respond directly to ${cleanName}.`,
      }),
    });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Magazine contact email failed:", error.code || error.name);
    return res.status(500).json({ success: false, message: "Could not send your message." });
  }
};

module.exports = {
  contactMagazine,
  subscribeEmail,
};  