const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });

const layout = ({ title, preheader, content }) => {
  const bannerUrl = process.env.EMAIL_BANNER_URL || "";

  const banner = bannerUrl
    ? `
      <tr>
        <td
          align="center"
          style="padding:0;background:#ffffff;font-size:0;line-height:0;"
        >
          <img
            src="${escapeHtml(bannerUrl)}"
            alt="Kaduna Explorer, Croc City"
            width="600"
            style="display:block;width:100%;max-width:600px;height:auto;margin:0 auto;border:0;"
          >
        </td>
      </tr>
    `
    : "";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
</head>

<body style="margin:0;padding:0;background:#f0f4f0;font-family:Arial,Helvetica,sans-serif;color:#26352c;">

  <div style="display:none;font-size:1px;color:#f0f4f0;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table
    role="presentation"
    width="100%"
    cellspacing="0"
    cellpadding="0"
    border="0"
    style="background:#f0f4f0;padding:20px 10px;"
  >
    <tr>
      <td align="center">

        <table
          role="presentation"
          width="600"
          cellspacing="0"
          cellpadding="0"
          border="0"
          style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;"
        >

          ${banner}

          <tr>
            <td style="padding:24px 22px;">

              ${content}

            </td>
          </tr>

          <tr>
            <td
              align="center"
              style="padding:20px 16px;background:#f5f8f5;border-top:1px solid #e4ebe5;"
            >
              <p style="margin:0 0 7px;font-size:12px;font-weight:bold;color:#17643f;">
                KADUNA EXPLORER
                <span style="color:#ED8B2C;"> | CROC CITY</span>
              </p>

              <p style="margin:0;font-size:11px;line-height:1.8;color:#68756b;">
                Discover · Explore · Experience
                <br>
                You're receiving this email because of activity on your Kaduna Explorer account.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;
};

const button = (url, label) => `
  <table
    role="presentation"
    cellspacing="0"
    cellpadding="0"
    border="0"
    align="center"
    style="margin:22px auto 18px;"
  >
    <tr>
      <td align="center" bgcolor="#ED8B2C" style="border-radius:8px;">
        <a
          href="${escapeHtml(url)}"
          style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;"
        >
          ${escapeHtml(label)} &rarr;
        </a>
      </td>
    </tr>
  </table>
`;

const welcomeEmail = (name, exploreUrl) => ({
  subject: "🎉 Congratulations! Welcome to Kaduna Explorer",
  html: layout({
    title: "Welcome to Kaduna Explorer",
    preheader: "Congratulations! Your next adventure starts here.",
    content: `
      <div style="text-align:center;">

        <h1 style="margin:0 0 16px;font-size:19px;line-height:1.4;color:#174A35;font-weight:700;">
          Congratulations!
          <span style="font-size:14px;vertical-align:middle;white-space:nowrap;">
            🎉 🎈 🎊
          </span>
        </h1>

        <h2 style="margin:0 0 18px;font-size:17px;line-height:1.5;color:#17643f;">
          Welcome to Kaduna Explorer,
          <span style="color:#ED8B2C;">${escapeHtml(name)}!</span>
        </h2>

        <p style="margin:0;font-size:14px;line-height:1.8;color:#526056;">
          We're excited to have you on board! Get ready to discover beautiful
          destinations, hidden gems, great places to eat, and memorable
          experiences across Kaduna State.
        </p>

        <div style="margin:20px 0;padding:15px 12px;background:#f1f7f2;border-radius:10px;">
          <p style="margin:0;font-size:13px;line-height:2;color:#174a35;">
            📍 Discover beautiful destinations<br>
            🍽️ Find great places to eat<br>
            🧭 Plan memorable experiences
          </p>
        </div>

        ${button(exploreUrl, "Start Exploring")}

        <p style="margin:0;font-size:13px;line-height:1.8;color:#68756b;">
          Thank you for joining us. We look forward to helping you discover
          the beauty and experiences Kaduna has to offer.
        </p>

      </div>
    `,
  }),
});

const passwordResetEmail = (name, resetUrl) => ({
  subject: "🔐 Reset Your Kaduna Explorer Password",
  html: layout({
    title: "Reset Your Password",
    preheader: "Use the secure link to reset your password.",
    content: `
      <div style="text-align:center;">

        <p style="margin:0 0 9px;font-size:25px;line-height:1.4;">
          🔐
        </p>

        <h1 style="margin:0 0 15px;font-size:23px;line-height:1.4;color:#174A35;">
          Reset Your Password
        </h1>

        <p style="margin:0;font-size:14px;line-height:1.8;color:#526056;">
          Hello ${escapeHtml(name)}, we received a request to reset your
          Kaduna Explorer account password.
        </p>

        ${button(resetUrl, "Reset My Password")}

        <div style="margin:18px 0;padding:14px;background:#fff5e8;border-radius:8px;">
          <p style="margin:0;font-size:12px;line-height:1.8;color:#80521b;">
            ⏳ Your reset link expires in 10 minutes.
          </p>
        </div>

        <p style="margin:0;font-size:12px;line-height:1.8;color:#68756b;">
          If you didn't request this, you can safely ignore this email.
          Your password won't change.
        </p>

      </div>
    `,
  }),
});

const passwordChangedEmail = (name, exploreUrl) => ({
  subject: "✅ Your Kaduna Explorer Password Has Been Updated",
  html: layout({
    title: "Password Updated",
    preheader: "Your account password has been changed successfully.",
    content: `
      <div style="text-align:center;">

        <p style="margin:0 0 9px;font-size:25px;line-height:1.4;">
          ✅
        </p>

        <h1 style="margin:0 0 15px;font-size:23px;line-height:1.4;color:#174A35;">
          Password Updated!
        </h1>

        <p style="margin:0;font-size:14px;line-height:1.8;color:#526056;">
          Hello ${escapeHtml(name)}, your Kaduna Explorer account password
          has been changed successfully.
        </p>

        <div style="margin:20px 0;padding:15px;background:#f1f7f2;border-radius:10px;">
          <p style="margin:0;font-size:13px;line-height:1.8;color:#174a35;">
            🛡️ Your account security matters to us.
          </p>
        </div>

        ${button(exploreUrl, "Return to Kaduna Explorer")}

        <p style="margin:0;font-size:12px;line-height:1.8;color:#68756b;">
          If you didn't make this change, contact support immediately.
        </p>

      </div>
    `,
  }),
});

const marketplaceEmailDetails = ({
  name,
  businessName,
  planName,
  amount,
  startsAt,
  expiresAt,
  actionUrl,
}) => {
  const date = (value) =>
    value
      ? new Date(value).toLocaleDateString("en-NG", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "To be confirmed";
  return `
    <div style="text-align:left;">
      <p style="margin:0 0 8px;font-size:14px;line-height:1.8;color:#526056;">Hello ${escapeHtml(name || "there")},</p>
      <h1 style="margin:0 0 14px;font-size:25px;line-height:1.3;color:#174A35;">Welcome to the Kaduna Explorer Marketplace!</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.85;color:#526056;">Your business, <strong style="color:#174A35;">${escapeHtml(businessName)}</strong>, is now part of a growing local marketplace helping people discover businesses and products across Kaduna.</p>
      <div style="margin:18px 0;padding:17px;background:#f1f7f2;border:1px solid #e1ebe2;border-radius:12px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:bold;color:#174A35;">✦ YOUR SELLER SUBSCRIPTION</p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">▣ <strong>Package:</strong> ${escapeHtml(planName)}</p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">₦ <strong>Amount:</strong> ₦${Number(amount || 0).toLocaleString("en-NG")}</p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">◷ <strong>Starts:</strong> ${escapeHtml(date(startsAt))}</p>
        <p style="margin:0;font-size:14px;line-height:1.7;color:#33463a;">✓ <strong>Valid until:</strong> ${escapeHtml(date(expiresAt))}</p>
      </div>
      <h2 style="margin:20px 0 10px;font-size:16px;color:#174A35;">Make the most of your storefront</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;line-height:1.8;color:#526056;">
        <tr><td width="30" valign="top" style="padding:5px 0;color:#ED8B2C;font-size:18px;">✦</td><td style="padding:5px 0;"><strong>Showcase your products</strong><br>Upload clear photos and helpful descriptions so customers know what you offer.</td></tr>
        <tr><td width="30" valign="top" style="padding:5px 0;color:#ED8B2C;font-size:18px;">⌖</td><td style="padding:5px 0;"><strong>Keep your shop details current</strong><br>Make sure your location, opening information and business details are accurate.</td></tr>
        <tr><td width="30" valign="top" style="padding:5px 0;color:#ED8B2C;font-size:18px;">★</td><td style="padding:5px 0;"><strong>Build customer confidence</strong><br>Offer great service and encourage genuine feedback from your customers.</td></tr>
      </table>
      ${button(actionUrl, "Open My Seller Dashboard")}
      <p style="margin:12px 0 0;font-size:12px;line-height:1.8;color:#68756b;">Your Kaduna Explorer Verified Seller badge is displayed while your seller account is approved and your subscription is active. Thank you for growing with local businesses across Kaduna.</p>
      <p style="margin:18px 0 0;font-size:13px;line-height:1.8;color:#526056;">Warm regards,<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
    </div>`;
};

const marketplaceSellerWelcomeEmail = (seller, frontendUrl) => ({
  subject:
    "🎉 Congratulations! Your Kaduna Explorer seller subscription is active",
  html: layout({
    title: "Welcome to Kaduna Explorer Marketplace",
    preheader:
      "Your seller subscription is active. Your business journey starts here.",
    content: marketplaceEmailDetails({
      ...seller,
      actionUrl: `${frontendUrl}/marketplace/seller`,
    }),
  }),
});

const marketplaceSubscriptionReminderEmail = (seller, frontendUrl) => {
  const days = Number(seller.daysRemaining) || 3;
  const dayLabel = days === 1 ? "1 day" : `${days} days`;
  const headline =
    days === 1
      ? "Your seller subscription expires tomorrow."
      : `Just ${days} days left on your seller subscription.`;
  return {
    subject: `⏳ ${dayLabel} left: your Kaduna Explorer seller subscription`,
    html: layout({
      title: "Seller subscription reminder",
      preheader: `Your ${seller.businessName} seller subscription expires in ${dayLabel}.`,
      content: `
        <div style="text-align:left;">
          <p style="margin:0 0 8px;font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
          <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">${escapeHtml(headline)}</h1>
          <p style="font-size:14px;line-height:1.85;color:#526056;">Thank you for being part of Kaduna Explorer. We wanted to give you a friendly heads-up that the subscription for <strong>${escapeHtml(seller.businessName)}</strong> is approaching its end date.</p>
          <div style="margin:18px 0;padding:17px;background:#fff7e9;border:1px solid #f3dfb9;border-radius:12px;">
            <p style="margin:0 0 10px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#80521b;">YOUR SUBSCRIPTION</p>
            <p style="margin:0 0 7px;font-size:14px;color:#674515;">▣ <strong>Package:</strong> ${escapeHtml(seller.planName || "Seller package")}</p>
            <p style="margin:0 0 7px;font-size:14px;color:#674515;">₦ <strong>Amount:</strong> ₦${Number(seller.amount || 0).toLocaleString("en-NG")}</p>
            <p style="margin:0 0 7px;font-size:14px;color:#674515;">◷ <strong>Expires:</strong> ${escapeHtml(new Date(seller.expiresAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" }))}</p>
            <p style="margin:0;font-size:18px;font-weight:bold;color:#9a5b09;">${escapeHtml(dayLabel)} remaining</p>
          </div>
          <p style="font-size:14px;line-height:1.8;color:#526056;">To keep your shop active and visible in Marketplace discovery, please contact Kaduna Explorer administration to arrange your renewal before the expiry date. Your renewal takes effect after payment is confirmed.</p>
          ${button(`${frontendUrl}/marketplace/seller`, "View My Seller Dashboard")}
          <p style="font-size:12px;line-height:1.8;color:#68756b;">If you have already arranged your renewal, thank you. You can disregard this reminder once your new subscription has been activated.</p>
          <p style="font-size:13px;color:#526056;">Warm regards,<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
        </div>`,
    }),
  };
};

const marketplaceSubscriptionExpiredEmail = (seller, frontendUrl) => ({
  subject: "Your Kaduna Explorer seller subscription has expired",
  html: layout({
    title: "Seller subscription expired",
    preheader:
      "Your subscription period has ended. Here's how to restore your shop visibility.",
    content: `
      <div style="text-align:left;">
        <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
        <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">Your subscription period has ended.</h1>
        <p style="font-size:14px;line-height:1.85;color:#526056;">The seller subscription for <strong>${escapeHtml(seller.businessName)}</strong> expired on <strong>${escapeHtml(new Date(seller.expiresAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" }))}</strong>.</p>
        <div style="margin:18px 0;padding:16px;background:#f7f8f6;border:1px solid #e5e9e4;border-radius:10px;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:bold;color:#174A35;">WHAT THIS MEANS</p>
          <p style="margin:0;font-size:13px;line-height:1.8;color:#526056;">Your seller subscription is no longer active, so your shop may no longer appear in public Marketplace discovery. Your account and existing shop information are retained.</p>
        </div>
        <p style="font-size:14px;line-height:1.85;color:#526056;">We would love to welcome your business back. Contact Kaduna Explorer administration to arrange a renewal. Your shop visibility will be restored after the renewal payment is confirmed.</p>
        ${button(`${frontendUrl}/marketplace/seller`, "Renew My Seller Subscription")}
        <p style="font-size:13px;line-height:1.8;color:#526056;">Thank you for being part of the Kaduna Explorer Marketplace.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
      </div>`,
  }),
});

const marketplaceSellerApplicationEmail = (seller, frontendUrl) => ({
  subject: "We received your Kaduna Explorer seller application",
  html: layout({
    title: "Seller application received",
    preheader: `Your application for ${seller.businessName} is now under review.`,
    content: `
      <div style="text-align:left;">
        <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
        <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">Your application is with our team.</h1>
        <p style="font-size:14px;line-height:1.85;color:#526056;">We have received the seller application for <strong>${escapeHtml(seller.businessName)}</strong>. Our team will review the details and notify you when a decision is made.</p>
        ${button(`${frontendUrl}/marketplace/seller`, "View Application Status")}
        <p style="font-size:13px;color:#526056;">Warm regards,<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
      </div>`,
  }),
});

const marketplaceSellerDecisionEmail = (seller, frontendUrl) => {
  const rejected = seller.status === "rejected";
  const suspended = seller.status === "suspended";
  const reinstated = seller.status === "approved" && seller.wasReinstated;
  const subscriptionResumed = Boolean(seller.subscriptionResumed);
  const reapplicationRequested = Boolean(seller.reapplicationRequested);
  const wasRemoved = Boolean(seller.wasRemoved);
  const wasRestored = Boolean(seller.wasRestored);

  const deletionDeadline = seller.permanentDeleteAt
    ? new Date(seller.permanentDeleteAt).toLocaleString("en-NG", {
        timeZone: "Africa/Lagos",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "within 24 hours";

  if (wasRemoved) {
    const title = "Your seller application has been moved to Trash";
    return {
      subject:
        "Important: your Kaduna Explorer seller application was moved to Trash",
      html: layout({
        title,
        preheader:
          "Your seller application has been removed from the active review list.",
        content: `
          <div style="text-align:left;">
            <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">Your seller application has been moved to Trash.</h1>
            <p style="font-size:14px;line-height:1.85;color:#526056;">
              We're writing to let you know that the seller application for
              <strong>${escapeHtml(seller.businessName || "your business")}</strong>
              has been removed from the active seller application list by the Kaduna Explorer administration team.
            </p>
            <div style="margin:18px 0;padding:17px;background:#fff7e9;border:1px solid #f3dfb9;border-radius:12px;">
              <p style="margin:0 0 9px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#80521b;">PLEASE NOTE</p>
              <p style="margin:0 0 10px;font-size:14px;line-height:1.8;color:#674515;">
                This action is not a new rejection decision. Your application has been placed in Trash and is scheduled for permanent deletion
                <strong> ${escapeHtml(deletionDeadline)}</strong>.
              </p>
              <p style="margin:0;font-size:14px;line-height:1.8;color:#674515;">
                If this was done in error or you believe the application should remain on record, please contact Kaduna Explorer support as soon as possible, before the deletion period ends.
              </p>
            </div>
            <p style="font-size:14px;line-height:1.85;color:#526056;">
              If your application is restored by an administrator, it will return to its previous status. You will receive another email confirming that change.
            </p>
            <p style="font-size:13px;line-height:1.8;color:#526056;">
              Thank you for your interest in becoming part of the Kaduna Explorer Marketplace.
              <br><strong style="color:#174A35;">The Kaduna Explorer Team</strong>
            </p>
          </div>`,
      }),
    };
  }

  if (wasRestored) {
    const restoredStatus =
      seller.status === "pending"
        ? "pending review"
        : seller.status === "rejected"
          ? "previously rejected"
          : "previous status";

    const title = "Your seller application has been restored";
    return {
      subject:
        "Good news: your Kaduna Explorer seller application has been restored",
      html: layout({
        title,
        preheader:
          "Your seller application is back in the administrator's records.",
        content: `
          <div style="text-align:left;">
            <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">Your seller application is back.</h1>
            <p style="font-size:14px;line-height:1.85;color:#526056;">
              Good news! The seller application for
              <strong>${escapeHtml(seller.businessName || "your business")}</strong>
              has been successfully restored by the Kaduna Explorer administration team.
            </p>
            <div style="margin:18px 0;padding:17px;background:#f1f7f2;border:1px solid #e1ebe2;border-radius:12px;">
              <p style="margin:0 0 9px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#174A35;">YOUR APPLICATION STATUS</p>
              <p style="margin:0;font-size:14px;line-height:1.8;color:#33463a;">
                Your application has returned to its <strong>${escapeHtml(restoredStatus)}</strong> status. Any existing administrator feedback remains available in your seller workspace, where applicable.
              </p>
            </div>
            <p style="font-size:14px;line-height:1.85;color:#526056;">
              You can sign in to Kaduna Explorer to review your application details and check its current status. If further action is required, please follow the instructions shown in your seller workspace.
            </p>
            ${button(`${frontendUrl}/marketplace/seller`, "View My Seller Application")}
            <p style="font-size:13px;line-height:1.8;color:#526056;">
              Thank you for your patience and for your continued interest in the Kaduna Explorer Marketplace.
              <br><strong style="color:#174A35;">The Kaduna Explorer Team</strong>
            </p>
          </div>`,
      }),
    };
  }

  const title = reapplicationRequested
    ? "Please update your seller application"
    : rejected
      ? "Your application needs a few changes"
      : suspended
        ? "Your seller access has been paused"
        : reinstated
          ? "Your seller access has been restored"
          : subscriptionResumed
            ? "Your corrected seller details have been approved"
            : "Your seller application has been approved";
  const subject = reapplicationRequested
    ? "Action required: update your Kaduna Explorer seller details"
    : rejected
      ? "Action required: update your Kaduna Explorer seller application"
      : suspended
        ? "Important update about your Kaduna Explorer seller account"
        : reinstated || subscriptionResumed
          ? "Your Kaduna Explorer seller access has been restored"
          : "Congratulations! Your Kaduna Explorer seller application is approved";
  const paidCorrectionReapplication =
    rejected &&
    seller.subscriptionStatus === "paused" &&
    seller.subscriptionPausedReason === "corrections";
  const message = reapplicationRequested
    ? "Your previously approved seller account has been returned to Pending review. Please update the business information listed below and resubmit your application. Your existing paid subscription has been paused while the corrections are reviewed. Your remaining days will resume after the corrected application is approved."
    : rejected
      ? paidCorrectionReapplication
        ? "Your corrected seller details need further changes. Please review the administrator's feedback below and resubmit your application. Your existing paid subscription remains paused, and your remaining paid days are preserved while the corrections are completed."
        : "Your application was not approved in its current form. Please review the administrator's feedback below, make the requested corrections and resubmit your application for a new review."
      : suspended
        ? "Your seller access has been suspended by the Kaduna Explorer team. Your public shop is hidden and any remaining paid subscription time has been paused. If your account is reinstated, the remaining days will resume."
        : reinstated
          ? "Your seller access has been restored. Any remaining paid subscription time that was paused during the suspension has now resumed. You can return to your seller workspace and continue managing your shop."
          : subscriptionResumed
            ? "Your corrected seller details have been approved. Your existing paid subscription has resumed with the remaining days preserved. You can return to your Seller Workspace to continue operating your store. Your subscription expiry date has been updated to reflect the paused period."
            : "Your business has passed the application review. Your seller workspace is now available. Your public shop visibility still depends on the separate subscription activation and payment confirmation process.";
  return {
    subject,
    html: layout({
      title,
      preheader: title,
      content: `
        <div style="text-align:left;">
          <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
          <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">${escapeHtml(title)}</h1>
          <p style="font-size:14px;line-height:1.85;color:#526056;">${message}</p>
          <div style="margin:18px 0;padding:16px;background:${rejected || suspended || reapplicationRequested ? "#fff7e9" : "#f1f7f2"};border:1px solid ${rejected || suspended || reapplicationRequested ? "#f3dfb9" : "#e1ebe2"};border-radius:12px;">
            <p style="margin:0 0 8px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#174A35;">${rejected || reapplicationRequested ? "REQUIRED CORRECTIONS AND NEXT STEPS" : "ADMINISTRATOR'S NOTE"}</p>
            <p style="margin:0;font-size:14px;line-height:1.8;color:#526056;">${escapeHtml(seller.adminNote || (rejected ? "Please review your submitted details and update any information that needs correction." : "No additional note was provided."))}</p>
          </div>
          ${button(`${frontendUrl}${rejected || reapplicationRequested ? "/marketplace/seller/apply" : "/marketplace/seller"}`, rejected || reapplicationRequested ? "Review & Update Application" : "Open Seller Workspace")}
          <p style="font-size:13px;line-height:1.8;color:#526056;">If you have questions, please contact Kaduna Explorer support.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
        </div>`,
    }),
  };
};

const marketplaceSellerAdminNotificationEmail = (
  seller,
  eventLabel,
  frontendUrl,
) => {
  const submittedAt = new Date().toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const location = [seller.city, seller.lga, seller.state]
    .filter(Boolean)
    .join(", ");
  const fields = [
    ["Seller", seller.name || "Not provided"],
    ["Seller email", seller.email || "Not provided"],
    ["Business", seller.businessName || "Not provided"],
    ["Category", seller.category || "Not provided"],
    ["Business phone", seller.contactPhone || "Not provided"],
    ["Business email", seller.contactEmail || "Not provided"],
    ["Location", location || "Not provided"],
    ["Address", seller.address || "Not provided"],
    ["Application status", seller.status || "Pending"],
    ["Application ID", String(seller._id || "Not provided")],
    ["Submitted", submittedAt],
    ["Seller's message", seller.applicationNote || "No additional message."],
  ];
  const rows = fields
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:9px 10px;border-bottom:1px solid #e8eee9;font-size:13px;font-weight:700;color:#29483b;vertical-align:top;width:38%;">${escapeHtml(label)}</td>
          <td style="padding:9px 10px;border-bottom:1px solid #e8eee9;font-size:13px;line-height:1.6;color:#46574d;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join("");

  return {
    subject: `[Kaduna Explorer] ${eventLabel}: ${seller.businessName || "Seller application"}`,
    html: layout({
      title: eventLabel,
      preheader: `${eventLabel} for ${seller.businessName || "a seller application"}.`,
      content: `
        <div style="text-align:left;">
          <p style="margin:0 0 8px;font-size:14px;color:#526056;">Hello Admin,</p>
          <h1 style="margin:0 0 14px;font-size:23px;line-height:1.35;color:#174A35;">${escapeHtml(eventLabel)}</h1>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.85;color:#526056;">
            A seller has submitted or updated an application on Kaduna Explorer Marketplace.
            Please review the information below and take the necessary action from your admin dashboard.
          </p>
          <div style="margin:18px 0;padding:16px;background:#f1f7f2;border:1px solid #e1ebe2;border-radius:10px;">
            <p style="margin:0 0 10px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#174A35;">SELLER APPLICATION DETAILS</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${rows}</table>
          </div>
          <p style="margin:16px 0 0;font-size:13px;line-height:1.8;color:#526056;">
            This is an automated administrator notification. Replies to this email are not monitored.
            <br><strong style="color:#174A35;">The Kaduna Explorer Team</strong>
          </p>
        </div>`,
    }),
  };
};

const newUserAdminNotificationEmail = (user, registrationMethod) => {
  const registeredAt = new Date(user.createdAt || Date.now()).toLocaleString(
    "en-NG",
    {
      timeZone: "Africa/Lagos",
      dateStyle: "medium",
      timeStyle: "short",
    },
  );
  const fields = [
    ["Name", user.name || "Not provided"],
    ["Email", user.email || "Not provided"],
    ["Registration method", registrationMethod || "Email and password"],
    ["Account role", user.role || "user"],
    ["Registered", registeredAt],
    ["User ID", String(user._id || "Not provided")],
  ];
  const rows = fields
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:9px 10px;border-bottom:1px solid #e8eee9;font-size:13px;font-weight:700;color:#29483b;width:38%;">${escapeHtml(label)}</td>
          <td style="padding:9px 10px;border-bottom:1px solid #e8eee9;font-size:13px;line-height:1.6;color:#46574d;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join("");

  return {
    subject:
      ` [Kaduna Explorer] New user registration: ${user.name || user.email || "New user"}`.trim(),
    html: layout({
      title: "New user registration",
      preheader: `${user.name || "A new user"} has joined Kaduna Explorer.`,
      content: `
        <div style="text-align:left;">
          <p style="margin:0 0 8px;font-size:14px;color:#526056;">Hello Admin,</p>
          <h1 style="margin:0 0 14px;font-size:23px;line-height:1.35;color:#174A35;">A New User Has Joined Kaduna Explorer!</h1>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.85;color:#526056;">
            A new account has been successfully created on Kaduna Explorer.
            Here are the registration details:
          </p>
          <div style="margin:18px 0;padding:16px;background:#f1f7f2;border:1px solid #e1ebe2;border-radius:10px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${rows}</table>
          </div>
          <p style="margin:16px 0 0;font-size:13px;line-height:1.8;color:#526056;">
            This notification is sent only when a new account is created, not when an existing user logs in.
            <br><strong style="color:#174A35;">The Kaduna Explorer Team</strong>
          </p>
        </div>`,
    }),
  };
};

const marketplaceSellerVisibilityEmail = (seller, frontendUrl) => {
  const isVisible = seller.isStoreVisible !== false;
  const title = isVisible
    ? "Your store is visible again"
    : "Your store visibility has been turned off";
  const message = isVisible
    ? `Good news! The Kaduna Explorer administration team has restored public visibility for <strong>${escapeHtml(seller.businessName || "your store")}</strong>. Customers can discover your store again, provided your seller account and subscription remain active.`
    : `The Kaduna Explorer administration team has temporarily hidden <strong>${escapeHtml(seller.businessName || "your store")}</strong> from public Marketplace discovery. You can still sign in to your seller workspace and manage your account. Your paid subscription continues normally.`;
  return {
    subject: `${title} · Kaduna Explorer Marketplace`,
    html: layout({
      title,
      preheader: title,
      content: `
        <div style="text-align:left;">
          <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(seller.name || "there")},</p>
          <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;color:#174A35;">${escapeHtml(title)}</h1>
          <p style="font-size:14px;line-height:1.85;color:#526056;">${message}</p>
          ${seller.adminNote ? `<div style="margin:18px 0;padding:16px;background:#fff7e9;border:1px solid #f3dfb9;border-radius:12px;"><p style="margin:0 0 7px;font-size:12px;font-weight:bold;color:#80521b;">ADMINISTRATOR'S NOTE</p><p style="margin:0;font-size:14px;line-height:1.8;color:#526056;">${escapeHtml(seller.adminNote)}</p></div>` : ""}
          ${button(`${frontendUrl}/marketplace/seller`, "Open Seller Workspace")}
          <p style="font-size:13px;line-height:1.8;color:#526056;">Thank you for being part of Kaduna Explorer Marketplace.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
        </div>`,
    }),
  };
};

const formatMarketplaceEmailDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-NG", {
        timeZone: "Africa/Lagos",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "To be confirmed";

const marketplacePaidAdvertisementActivatedEmail = (advert, frontendUrl) => ({
  subject: "🎉 Your Kaduna Explorer advertisement is now live!",
  html: layout({
    title: "Your advertisement is live",
    preheader: `${advert.productName} is now being promoted on Kaduna Explorer Marketplace.`,
    content: `
      <div style="text-align:left;">
        <p style="margin:0 0 8px;font-size:14px;color:#526056;">Hello ${escapeHtml(advert.name || "there")},</p>
        <h1 style="margin:0 0 12px;font-size:25px;line-height:1.35;color:#174A35;">Your advertisement is live! 🎉</h1>
        <p style="font-size:14px;line-height:1.85;color:#526056;">Congratulations! Your paid promotion for <strong>${escapeHtml(advert.productName)}</strong> has been activated and is ready to be showcased to Kaduna Explorer visitors.</p>
        <div style="margin:18px 0;padding:17px;background:#f1f7f2;border:1px solid #e1ebe2;border-radius:12px;">
          <p style="margin:0 0 11px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#174A35;">YOUR ADVERTISEMENT DETAILS</p>
          <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">▣ <strong>Product:</strong> ${escapeHtml(advert.productName)}</p>
          <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">✦ <strong>Package:</strong> ${escapeHtml(advert.planName)}</p>
          <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">₦ <strong>Amount:</strong> ₦${Number(advert.amount || 0).toLocaleString("en-NG")}</p>
          <p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:#33463a;">◷ <strong>Activated:</strong> ${escapeHtml(formatMarketplaceEmailDate(advert.startsAt))}</p>
          <p style="margin:0;font-size:14px;line-height:1.7;color:#33463a;">✓ <strong>Promotion ends:</strong> ${escapeHtml(formatMarketplaceEmailDate(advert.expiresAt))}</p>
        </div>
        <p style="font-size:14px;line-height:1.85;color:#526056;">Make the most of your promotion by keeping your product information, images, availability and pricing accurate.</p>
        ${button(`${frontendUrl}/marketplace/seller`, "Visit My Seller Dashboard")}
        <p style="font-size:13px;line-height:1.8;color:#526056;">Thank you for choosing Kaduna Explorer to put your business in the spotlight.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
      </div>`,
  }),
});

const marketplacePaidAdvertisementReminderEmail = (advert, frontendUrl) => {
  const days = Number(advert.daysRemaining) || 3;
  const label = days === 1 ? "1 day" : `${days} days`;
  const headline =
    days === 1
      ? "Your advertisement ends tomorrow."
      : `Your advertisement ends in ${days} days.`;
  return {
    subject: `⏳ ${label} remaining: your Kaduna Explorer promotion`,
    html: layout({
      title: "Advertisement expiry reminder",
      preheader: `${advert.productName} promotion ends in ${label}.`,
      content: `
        <div style="text-align:left;">
          <p style="margin:0 0 8px;font-size:14px;color:#526056;">Hello ${escapeHtml(advert.name || "there")},</p>
          <h1 style="margin:0 0 12px;font-size:24px;line-height:1.35;color:#174A35;">${escapeHtml(headline)}</h1>
          <p style="font-size:14px;line-height:1.85;color:#526056;">A quick heads-up: your paid promotion for <strong>${escapeHtml(advert.productName)}</strong> is approaching the end of its selected advertising period.</p>
          <div style="margin:18px 0;padding:17px;background:#fff7e9;border:1px solid #f3dfb9;border-radius:12px;">
            <p style="margin:0 0 10px;font-size:12px;font-weight:bold;letter-spacing:1px;color:#80521b;">YOUR ADVERTISEMENT</p>
            <p style="margin:0 0 8px;font-size:14px;color:#674515;">✦ <strong>Package:</strong> ${escapeHtml(advert.planName)}</p>
            <p style="margin:0 0 8px;font-size:14px;color:#674515;">₦ <strong>Amount:</strong> ₦${Number(advert.amount || 0).toLocaleString("en-NG")}</p>
            <p style="margin:0 0 8px;font-size:14px;color:#674515;">◷ <strong>Ends:</strong> ${escapeHtml(formatMarketplaceEmailDate(advert.expiresAt))}</p>
            <p style="margin:0;font-size:18px;font-weight:bold;color:#9a5b09;">${days} ${days === 1 ? "day" : "days"} remaining</p>
          </div>
          <p style="font-size:14px;line-height:1.85;color:#526056;">If you would like your product promotion to continue, contact Kaduna Explorer administration to arrange another advertising package before this one expires. A new period begins only after payment is confirmed and the advertisement is activated.</p>
          ${button(`${frontendUrl}/marketplace/seller`, "View My Seller Dashboard")}
          <p style="font-size:13px;line-height:1.8;color:#526056;">Thank you for promoting your business with Kaduna Explorer.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
        </div>`,
    }),
  };
};

const marketplacePaidAdvertisementExpiredEmail = (advert, frontendUrl) => ({
  subject: "Your Kaduna Explorer advertisement period has ended",
  html: layout({
    title: "Advertisement period ended",
    preheader: `The paid promotion for ${advert.productName} has ended.`,
    content: `
      <div style="text-align:left;">
        <p style="font-size:14px;color:#526056;">Hello ${escapeHtml(advert.name || "there")},</p>
        <h1 style="margin:0 0 12px;font-size:24px;line-height:1.35;color:#174A35;">Your advertisement period has ended.</h1>
        <p style="font-size:14px;line-height:1.85;color:#526056;">The paid promotion for <strong>${escapeHtml(advert.productName)}</strong> ended on <strong>${escapeHtml(formatMarketplaceEmailDate(advert.expiresAt))}</strong>. The promotion is no longer active.</p>
        <div style="margin:18px 0;padding:16px;background:#f7f8f6;border:1px solid #e5e9e4;border-radius:10px;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:bold;color:#174A35;">YOUR ADVERTISEMENT SUMMARY</p>
          <p style="margin:0 0 7px;font-size:13px;color:#526056;">Package: <strong>${escapeHtml(advert.planName)}</strong></p>
          <p style="margin:0 0 7px;font-size:13px;color:#526056;">Amount: <strong>₦${Number(advert.amount || 0).toLocaleString("en-NG")}</strong></p>
          <p style="margin:0;font-size:13px;color:#526056;">Ended: <strong>${escapeHtml(formatMarketplaceEmailDate(advert.expiresAt))}</strong></p>
        </div>
        <p style="font-size:14px;line-height:1.85;color:#526056;">Your product and shop information remain separate from this promotion. To advertise it again, choose an available advertising package and arrange payment with Kaduna Explorer administration.</p>
        ${button(`${frontendUrl}/marketplace/seller`, "Visit My Seller Dashboard")}
        <p style="font-size:13px;line-height:1.8;color:#526056;">Thank you for advertising with Kaduna Explorer.<br><strong style="color:#174A35;">The Kaduna Explorer Team</strong></p>
      </div>`,
  }),
});

module.exports = {
  welcomeEmail,
  passwordResetEmail,
  passwordChangedEmail,
  marketplaceSellerWelcomeEmail,
  marketplaceSellerApplicationEmail,
  marketplaceSellerDecisionEmail,
  marketplaceSellerAdminNotificationEmail,
  newUserAdminNotificationEmail,
  marketplaceSellerVisibilityEmail,
  marketplaceSubscriptionReminderEmail,
  marketplaceSubscriptionExpiredEmail,
  marketplacePaidAdvertisementActivatedEmail,
  marketplacePaidAdvertisementReminderEmail,
  marketplacePaidAdvertisementExpiredEmail,
};
