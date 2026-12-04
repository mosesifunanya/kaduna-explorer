const normalize = (value = "") =>
  String(value)
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[０-９]/g, (digit) =>
      String.fromCharCode(digit.charCodeAt(0) - 0xff10 + 48),
    )
    .toLowerCase();

const hasContactSignal = (text) => {
  const patterns = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|ng|co\.uk|io|app|me)\b/i,
    /(?:^|\s)@[a-z0-9_.]{2,}/i,
    /\b(?:ig|insta|instagram|facebook|fb|tiktok|snapchat|twitter|youtube|linkedin)\s*[:=]\s*[a-z0-9_.]{2,}\b/i,
    /\b(?:dm\s+me|message\s+me|call\s+me|text\s+me|reach\s+me|contact\s+me|inbox\s+me|send\s+me\s+(?:a\s+)?message|find\s+me|follow\s+me|add\s+me|whatsapp\s+(?:me|us)|(?:send|share|drop|give|tell)\s+(?:(?:me|us)\s+)?(?:your\s+)?(?:phone|contact|number|whatsapp)(?:\s+number)?|my\s+(?:phone\s*)?number\s+is|my\s+contact\s+(?:number\s+)?is|my\s+phone\s+is|my\s+whatsapp(?:\s+number)?\s+is)\b/i,
    /\b(?:find|follow|message|dm|contact|reach|call|text|chat|add|talk|connect|speak)\s+(?:(?:(?:to|with)\s+)?(?:me|us|you|them)\s+)?(?:on|at|via|through)\s+(?:whats\s*app|whatsapp|telegram|signal|instagram|facebook|tiktok|snapchat|x|twitter)\b/i,
    /\b(?:check|visit|see|look\s+at)\s+(?:my|our)\s+(?:instagram|insta|facebook|tiktok|snapchat|twitter|x|telegram|signal)(?:\s+(?:page|profile|account))?\b/i,
    /\b(?:take|move|continue)\s+(?:this|the\s+conversation|our\s+chat|the\s+discussion)\s+(?:offline|outside|elsewhere|to\s+another\s+platform|to\s+(?:(?:a|the)\s+)?private\s+(?:chat|message|inbox)|to\s+(?:the\s+)?inbox)\b|\bcontact\s+(?:me|us)\s+outside\s+(?:kaduna\s+explorer|the\s+platform)\b/i,
  ];
  if (patterns.some((pattern) => pattern.test(text))) return true;

  const numberWord = "(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)";
  const sequence = new RegExp(
    `\\b${numberWord}(?:[\\s,.-]+${numberWord}){5,}\\b`,
    "i",
  );
  const contactContext =
    /\b(?:call|phone|number|whatsapp|contact|text|reach|message|dm|digits|mobile|line)\b/i;
  return sequence.test(text) && contactContext.test(text);
};

export const validateMarketplaceReview = (value = "") => {
  const text = normalize(value).trim();
  const digitCount = (text.match(/\p{Nd}/gu) || []).length;
  const tooManyDigits = digitCount > 6;
  const contactDetails = hasContactSignal(text);

  return {
    allowed: !tooManyDigits && !contactDetails,
    digitCount,
    tooManyDigits,
    contactDetails,
    message:
      "Your review contains too many numerical digits or may include private contact information. Remove phone numbers, email addresses, social handles, external links or invitations to contact someone outside Kaduna Explorer. You can still discuss product prices, product quality and your shopping experience.",
  };
};
