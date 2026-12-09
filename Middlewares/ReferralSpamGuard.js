const HOUR = 60 * 60 * 1000;
const LIMITS = { perIp: 5, perEmail: 3, windowMs: HOUR };

const hits = new Map();

function overLimit(key, max) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter(
    (time) => now - time < LIMITS.windowMs,
  );
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

setInterval(
  () => {
    const now = Date.now();
    for (const [key, times] of hits) {
      if (!times.some((time) => now - time < LIMITS.windowMs)) hits.delete(key);
    }
  },
  10 * 60 * 1000,
).unref();

const text = (value) => (typeof value === "string" ? value.trim() : "");

function normaliseEmail(value) {
  const email = text(value).toLowerCase();
  const [local = "", domain = ""] = email.split("@");
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return local.split("+")[0].replace(/\./g, "") + "@gmail.com";
  }
  return email;
}

const looksRandom = (value) =>
  value
    .split(/\s+/)
    .some((word) => (word.match(/[a-z][A-Z]/g) || []).length >= 2);

const NAME = /^[\p{L}][\p{L}\p{M} .'’-]{0,49}$/u;
const AREA = /^[\p{L}\p{N}\p{M} ,.'’&/()-]{2,100}$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(body) {
  const errors = [];
  const name = (field, label) => {
    const value = text(body[field]);
    if (!NAME.test(value) || looksRandom(value))
      errors.push(`Enter a valid ${label}.`);
  };
  const email = (field, label) => {
    const value = text(body[field]);
    if (value.length > 254 || !EMAIL.test(value))
      errors.push(`Enter a valid ${label}.`);
  };
  const phone = (field, label) => {
    const value = text(body[field]);
    const digits = value.replace(/\D/g, "");
    if (
      !/^\+?[\d\s().-]+$/.test(value) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      errors.push(`Enter a valid ${label}.`);
    }
  };

  name("Reffrer_FirstName", "referrer first name");
  name("Reffrer_LastName", "referrer last name");
  email("Reffrer_EmailAdress", "referrer email");
  phone("Reffrer_PhoneNumber", "referrer phone number");
  name("Refree_Firstname", "referee first name");
  name("Refree_Lastname", "referee last name");
  email("Refree_EmailAdress", "referee email");
  phone("Refree_PhoneNumber", "referee phone number");

  if (
    !text(body.Relation_to_Reffrer) ||
    text(body.Relation_to_Reffrer).length > 100
  ) {
    errors.push("Enter your relationship to the referee.");
  }

  const area = text(body.PropertyArea);
  if (area && (!AREA.test(area) || looksRandom(area))) {
    errors.push("Enter a valid property area.");
  }
  if (text(body.Special_Requirements).length > 2000) {
    errors.push("Special requirements must be 2000 characters or fewer.");
  }

  if (
    !errors.length &&
    normaliseEmail(body.Reffrer_EmailAdress) ===
      normaliseEmail(body.Refree_EmailAdress)
  ) {
    errors.push("The referee email must be different from your own email.");
  }
  return errors;
}

function referralSpamGuard(req, res, next) {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  
  if (text(body.website)) {
    console.warn("Referral blocked: honeypot filled", req.ip);
    return res.status(201).json({
      success: true,
      message: "Referral submitted successfully",
    });
  }

  const errors = validate(body);
  if (errors.length) {
    return res
      .status(400)
      .json({ success: false, message: "Validation failed", errors });
  }

  if (
    overLimit("ip:" + req.ip, LIMITS.perIp) ||
    overLimit(
      "email:" + normaliseEmail(body.Reffrer_EmailAdress),
      LIMITS.perEmail,
    )
  ) {
    console.warn("Referral blocked: rate limit", req.ip);
    return res.status(429).json({
      success: false,
      message: "Too many submissions. Please try again later.",
    });
  }

  return next();
}

module.exports = referralSpamGuard;
