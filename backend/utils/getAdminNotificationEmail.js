// Resolve the dedicated administrator notification mailbox from the existing
// email transport configuration. This intentionally does not use MongoDB admin
// login addresses, because dashboard login identity and notification inbox are
// separate concerns.
const getAdminNotificationEmail = () => {
  const smtpUsername = String(process.env.EMAIL_USERNAME || "").trim();
  if (smtpUsername && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(smtpUsername)) {
    return smtpUsername.toLowerCase();
  }

  // EMAIL_FROM may be either a plain address or a display-name format such as
  // "Kaduna Explorer <kadunaexplorer@gmail.com>".
  const from = String(process.env.EMAIL_FROM || "").trim();
  const match =
    from.match(/<\s*([^<>\s]+@[^<>\s]+)\s*>/) ||
    from.match(/^([^\s<>]+@[^\s<>]+)$/);

  return match ? match[1].toLowerCase() : "";
};

module.exports = getAdminNotificationEmail;
