const normalizeForModeration = (value = "") =>
  String(value)
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[０-９]/g, (digit) =>
      String.fromCharCode(digit.charCodeAt(0) - 0xff10 + 48),
    )
    .toLowerCase();

// Count every Unicode decimal digit, including digits split by spaces or punctuation.
const countNumericalDigits = (value = "") =>
  (normalizeForModeration(value).match(/\p{Nd}/gu) || []).length;

const hasEmail = (text) =>
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text);
const hasUrl = (text) =>
  /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|ng|co\.uk|io|app|me)\b/i.test(
    text,
  );
const hasSocialHandle = (text) =>
  /(?:^|\s)@[a-z0-9_.]{2,}/i.test(text) ||
  /\b(?:ig|insta|instagram|facebook|fb|tiktok|snapchat|twitter|youtube|linkedin)\s*[:=]\s*[a-z0-9_.]{2,}\b/i.test(
    text,
  );

const hasBuyerOffPlatformInvitation = (text) => {
  const directInvitation =
    /\b(?:dm\s+me|message\s+me|call\s+me|text\s+me|reach\s+me|contact\s+me|inbox\s+me|send\s+me\s+(?:a\s+)?message|find\s+me|follow\s+me|add\s+me|whatsapp\s+(?:me|us)|(?:send|share|drop|give|tell)\s+(?:(?:me|us)\s+)?(?:your\s+)?(?:phone|contact|number|whatsapp)(?:\s+number)?|my\s+(?:phone\s*)?number\s+is|my\s+contact\s+(?:number\s+)?is|my\s+phone\s+is|my\s+whatsapp(?:\s+number)?\s+is)\b/i;
  const platformInvitation =
    /\b(?:find|follow|message|dm|contact|reach|call|text|chat|add|talk|connect|speak)\s+(?:(?:(?:to|with)\s+)?(?:me|us|you|them)\s+)?(?:on|at|via|through)\s+(?:whats\s*app|whatsapp|telegram|signal|instagram|facebook|tiktok|snapchat|x|twitter)\b/i;
  const profileReferral =
    /\b(?:check|visit|see|look\s+at)\s+(?:my|our)\s+(?:instagram|insta|facebook|tiktok|snapchat|twitter|x|telegram|signal)(?:\s+(?:page|profile|account))?\b/i;
  const codedInvitation =
    /\b(?:take|move|continue)\s+(?:this|the\s+conversation|our\s+chat|the\s+discussion)\s+(?:offline|outside|elsewhere|to\s+another\s+platform|to\s+(?:(?:a|the)\s+)?private\s+(?:chat|message|inbox)|to\s+(?:the\s+)?inbox)\b|\bcontact\s+(?:me|us)\s+outside\s+(?:kaduna\s+explorer|the\s+platform)\b/i;
  return (
    directInvitation.test(text) ||
    platformInvitation.test(text) ||
    profileReferral.test(text) ||
    codedInvitation.test(text)
  );
};

const hasSpelledPhoneContext = (text) => {
  const numberWord = "(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)";
  const sequence = new RegExp(
    `\\b${numberWord}(?:[\\s,.-]+${numberWord}){5,}\\b`,
    "i",
  );
  const contactContext =
    /\b(?:call|phone|number|whatsapp|contact|text|reach|message|dm|digits|mobile|line)\b/i;
  // Number words are only treated as a phone-number attempt when nearby language
  // makes the contact-sharing intent clear; ordinary number words remain usable.
  return sequence.test(text) && contactContext.test(text);
};

/**
 * Buyer reviews are auto-published when valid. Contact-sharing attempts and
 * excessive numeric content are rejected with an editable warning; they are
 * never placed in the routine admin-approval queue.
 */
const validateBuyerReviewText = (value = "") => {
  const text = normalizeForModeration(value).trim();
  const digitCount = countNumericalDigits(text);
  const reasons = [];

  if (digitCount > 6) reasons.push("more_than_six_digits");
  if (hasEmail(text)) reasons.push("email_address");
  if (hasUrl(text)) reasons.push("external_url");
  if (hasSocialHandle(text)) reasons.push("social_handle");
  if (hasBuyerOffPlatformInvitation(text))
    reasons.push("off_platform_contact_invitation");
  if (hasSpelledPhoneContext(text)) reasons.push("spelled_out_contact_number");

  return {
    allowed: reasons.length === 0,
    digitCount,
    reasons: [...new Set(reasons)],
    message:
      "Your review contains too many numerical digits or may include private contact information. Remove phone numbers, email addresses, social handles, external links or invitations to contact someone outside Kaduna Explorer. You can still discuss product prices, product quality and your shopping experience.",
  };
};

/**
 * Seller-authored product/store descriptions may include a business phone
 * number. They must not publish email addresses, social handles, external
 * URLs, WhatsApp/DM links or invitations to move buyers off the platform.
 * Asking customers to view or visit the seller's Kaduna Explorer store is OK.
 */
const validateSellerPublicText = (value = "") => {
  const text = normalizeForModeration(value).trim();
  const reasons = [];
  if (hasEmail(text)) reasons.push("email_address");
  if (hasUrl(text)) reasons.push("external_url");
  if (hasSocialHandle(text)) reasons.push("social_handle");
  if (
    /\b(?:whats\s*app|whatsapp|wa\.me|telegram|signal|dm\s+me|message\s+me\s+privately|inbox\s+me|find\s+(?:me|us)\s+on|follow\s+(?:me|us)\s+on|message\s+(?:me|us)\s+on|link\s+in\s+bio|contact\s+(?:me|us)\s+outside|(?:talk|chat|connect)\s+(?:to\s+)?(?:me|us)?\s*(?:on|via|through)|(?:check|visit|see|look\s+at)\s+(?:my|our)\s+(?:instagram|insta|facebook|tiktok|snapchat|twitter|x|telegram|signal))\b/i.test(
      text,
    )
  ) {
    reasons.push("off_platform_contact_invitation");
  }
  return {
    allowed: reasons.length === 0,
    reasons: [...new Set(reasons)],
    message:
      "Seller descriptions may include your business phone number and invite customers to visit your Kaduna Explorer store. Do not include email addresses, social handles, WhatsApp/DM details or external website links.",
  };
};

module.exports = {
  normalizeForModeration,
  countNumericalDigits,
  validateBuyerReviewText,
  validateSellerPublicText,
};
