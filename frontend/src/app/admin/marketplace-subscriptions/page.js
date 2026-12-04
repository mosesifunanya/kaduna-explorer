"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import UnderlineExtension from "@tiptap/extension-underline";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import {
  RefreshCw,
  Plus,
  Save,
  Trash2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Strikethrough,
  Undo2,
  Redo2,
  X,
  AlertTriangle,
} from "lucide-react";

const empty = {
  name: "",
  description: "",
  amount: "",
  durationUnit: "months",
  durationValue: "1",
  durationDays: "0",
  durationMonths: "1",
  productListingLimit: "1",
  imagesPerProduct: "5",
  storeImages: "5",
  totalMarketplaceImages: "100",
  businessSocialLinks: "1",
  productListingsEnabled: true,
  imagesPerProductEnabled: true,
  storeImagesEnabled: true,
  totalMarketplaceImagesEnabled: true,
  businessSocialLinksEnabled: true,
  freeHomepageAdvertEnabled: false,
  freeHomepageAdvertHours: "0",
  freeStoreAdvertEnabled: false,
  freeStoreAdvertHours: "0",
  isActive: true,
};
const money = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;

function escapeEditorHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function markdownToEditorHtml(value = "") {
  const inline = (raw) => {
    let text = escapeEditorHtml(raw);
    const protectedHtml = [];
    const protect = (html) => {
      const token = `\u0000${protectedHtml.length}\u0000`;
      protectedHtml.push(html);
      return token;
    };
    text = text
      .replace(
        /\[\[color=(#[0-9a-fA-F]{6})\]\]([\s\S]*?)\[\[\/color\]\]/g,
        (_, color, content) =>
          protect(`<span style="color:${color}">${content}</span>`),
      )
      .replace(
        /\[\[mark=(#[0-9a-fA-F]{6})\]\]([\s\S]*?)\[\[\/mark\]\]/g,
        (_, color, content) =>
          protect(`<mark style="background-color:${color}">${content}</mark>`),
      )
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/~~(.+?)~~/g, "<s>$1</s>")
      .replace(/__(.+?)__/g, "<u>$1</u>")
      .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return text.replace(
      /\u0000(\d+)\u0000/g,
      (_, index) => protectedHtml[Number(index)],
    );
  };

  const lines = String(value).replace(/\r\n?/g, "\n").split("\n");
  const parsed = lines.map((line) => {
    const match = line.match(/^(\s*)(•|[-*]|\d+[.)])\s+(.*)$/);
    return match
      ? {
          depth: Math.floor(match[1].replace(/\t/g, "  ").length / 2),
          type: /^\d/.test(match[2]) ? "ol" : "ul",
          text: match[3],
        }
      : { text: line };
  });

  const renderList = (start, depth) => {
    const type = parsed[start].type;
    const items = [];
    let i = start;
    while (i < parsed.length) {
      const item = parsed[i];
      if (item.type == null || item.depth < depth) break;
      if (item.depth > depth) {
        if (items.length) {
          const nested = renderList(i, item.depth);
          items[items.length - 1] = items[items.length - 1].replace(
            /<\/li>$/,
            `${nested.html}</li>`,
          );
          i = nested.next;
          continue;
        }
        i += 1;
        continue;
      }
      if (item.type !== type) break;
      let content = `<li>${inline(item.text)}`;
      i += 1;
      while (i < parsed.length && parsed[i].type && parsed[i].depth > depth) {
        const nested = renderList(i, parsed[i].depth);
        content += nested.html;
        i = nested.next;
      }
      content += "</li>";
      items.push(content);
    }
    return { html: `<${type}>${items.join("")}</${type}>`, next: i };
  };

  const output = [];
  for (let i = 0; i < parsed.length; ) {
    if (parsed[i].type) {
      const list = renderList(i, parsed[i].depth);
      output.push(list.html);
      i = Math.max(list.next, i + 1);
    } else {
      const text = parsed[i].text.trim();
      output.push(text ? `<p>${inline(text)}</p>` : "<p><br></p>");
      i += 1;
    }
  }
  return output.join("") || "<p><br></p>";
}

function cssColorToHex(value = "") {
  const color = String(value).trim();
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color.toLowerCase();
  const rgb = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!rgb) return "";
  return `#${rgb
    .slice(1, 4)
    .map((part) => Number(part).toString(16).padStart(2, "0"))
    .join("")}`;
}

function editorHtmlToMarkdown(root) {
  if (!root) return "";

  const inline = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    const content = Array.from(node.childNodes).map(inline).join("");
    const style = node.style || {};
    let result = content;

    if (
      tag === "strong" ||
      tag === "b" ||
      style.fontWeight === "bold" ||
      Number(style.fontWeight) >= 600
    )
      result = `**${result}**`;
    if (tag === "em" || tag === "i" || style.fontStyle === "italic")
      result = `*${result}*`;
    if (tag === "u" || style.textDecoration?.includes("underline"))
      result = `__${result}__`;
    if (
      ["s", "strike", "del"].includes(tag) ||
      style.textDecoration?.includes("line-through")
    )
      result = `~~${result}~~`;

    const color = cssColorToHex(
      style.color || (tag === "font" ? node.getAttribute("color") : ""),
    );
    if (color) result = `[[color=${color}]]${result}[[/color]]`;

    const highlight = cssColorToHex(
      style.backgroundColor || (tag === "mark" ? "#ffff00" : ""),
    );
    if (highlight && highlight !== "#ffffff" && highlight !== "#000000")
      result = `[[mark=${highlight}]]${result}[[/mark]]`;

    if (tag === "br") return "\n";
    return result;
  };

  const serializeList = (listNode, depth = 0) => {
    const tag = listNode.tagName.toLowerCase();
    const lines = [];
    let index = 0;
    for (const child of Array.from(listNode.children)) {
      if (child.tagName?.toLowerCase() !== "li") continue;
      index += 1;
      const ownParts = [];
      const nested = [];
      for (const part of Array.from(child.childNodes)) {
        if (
          part.nodeType === Node.ELEMENT_NODE &&
          ["ul", "ol"].includes(part.tagName.toLowerCase())
        ) {
          nested.push(serializeList(part, depth + 1));
        } else {
          ownParts.push(inline(part));
        }
      }
      const text = ownParts
        .join("")
        .replace(/\u00a0/g, " ")
        .trim();
      if (text)
        lines.push(
          `${"  ".repeat(depth)}${tag === "ol" ? `${index}.` : "•"} ${text}`,
        );
      lines.push(...nested.filter(Boolean));
    }
    return lines.join("\n");
  };

  const serializeBlock = (node) => {
    if (node.nodeType === Node.TEXT_NODE)
      return (node.nodeValue || "").replace(/\u00a0/g, " ").trim();
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") return serializeList(node);
    if (tag === "br") return "";

    const blockTags = ["div", "p", "section", "article", "blockquote"];
    if (blockTags.includes(tag)) {
      const parts = [];
      let inlineRun = [];
      const flushInline = () => {
        const value = inlineRun
          .join("")
          .replace(/\u00a0/g, " ")
          .trim();
        if (value) parts.push(value);
        inlineRun = [];
      };
      for (const child of Array.from(node.childNodes)) {
        if (
          child.nodeType === Node.ELEMENT_NODE &&
          (blockTags.includes(child.tagName.toLowerCase()) ||
            ["ul", "ol"].includes(child.tagName.toLowerCase()))
        ) {
          flushInline();
          const block = serializeBlock(child);
          if (block) parts.push(block);
        } else {
          inlineRun.push(inline(child));
        }
      }
      flushInline();
      return parts.join("\n\n");
    }
    return inline(node)
      .replace(/\u00a0/g, " ")
      .trim();
  };

  return Array.from(root.childNodes)
    .map(serializeBlock)
    .filter((part) => part !== "")
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const TIPTAP_DESCRIPTION_PREFIX = "tiptap:v1:";

function parseStoredDescription(value = "") {
  const source = String(value ?? "");
  if (source.startsWith(TIPTAP_DESCRIPTION_PREFIX)) {
    try {
      return JSON.parse(source.slice(TIPTAP_DESCRIPTION_PREFIX.length));
    } catch {
      return null;
    }
  }
  return null;
}

function PackageDescriptionEditor({ value, onChange, rows = 4 }) {
  const [textColor, setTextColor] = useState("#204B37");
  const [highlightColor, setHighlightColor] = useState("#FDE68A");
  const lastEmitted = useRef("");
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: false, codeBlock: false }),
      UnderlineExtension,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["paragraph", "heading"] }),
      Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true }),
    ],
    content: parseStoredDescription(value) || markdownToEditorHtml(value || ""),
    editorProps: {
      attributes: {
        class:
          "tiptap-description-editor w-full overflow-y-auto whitespace-normal p-2.5 text-xs leading-5 text-slate-800 outline-none sm:p-3 sm:text-sm sm:leading-6 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:pl-0.5",
        role: "textbox",
        "aria-label": "Package description",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor: current }) => {
      const serialized =
        TIPTAP_DESCRIPTION_PREFIX + JSON.stringify(current.getJSON());
      lastEmitted.current = serialized;
      onChange(serialized);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const incoming = String(value ?? "");
    if (incoming === lastEmitted.current) return;
    if (!incoming) {
      editor.commands.clearContent(false);
      lastEmitted.current = "";
      return;
    }
    const json = parseStoredDescription(incoming);
    // Legacy Markdown descriptions are converted once on load. New descriptions
    // are always persisted as a ProseMirror JSON document.
    editor.commands.setContent(json || markdownToEditorHtml(incoming), false);
    lastEmitted.current = incoming;
  }, [editor, value]);

  const run = (callback) => {
    if (!editor) return;
    callback(editor.chain().focus()).run();
  };
  const tool = (label, Icon, active, callback) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={!!active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={callback}
      className={`rounded-md p-1.5 transition sm:rounded-lg sm:p-2 ${active ? "bg-[#204B37] text-white shadow-sm" : "text-slate-700 hover:bg-white hover:text-[#204B37]"}`}
    >
      {Icon ? (
        <Icon size={16} />
      ) : (
        <span className="text-xs font-black">
          {label === "Align left" ? "L" : label === "Align center" ? "C" : "R"}
        </span>
      )}
    </button>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-[#73947f] focus-within:ring-2 focus-within:ring-[#204B37]/10">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-100 bg-slate-50 p-1.5 sm:gap-1 sm:p-2">
        {tool("Bold", Bold, editor?.isActive("bold"), () =>
          run((c) => c.toggleBold()),
        )}
        {tool("Italic", Italic, editor?.isActive("italic"), () =>
          run((c) => c.toggleItalic()),
        )}
        {tool("Underline", Underline, editor?.isActive("underline"), () =>
          run((c) => c.toggleUnderline()),
        )}
        {tool("Strikethrough", Strikethrough, editor?.isActive("strike"), () =>
          run((c) => c.toggleStrike()),
        )}
        <span className="mx-1 h-5 w-px bg-slate-200" />
        {tool("Bullet list", List, editor?.isActive("bulletList"), () =>
          run((c) => c.toggleBulletList()),
        )}
        {tool(
          "Numbered list",
          ListOrdered,
          editor?.isActive("orderedList"),
          () => run((c) => c.toggleOrderedList()),
        )}
        <label
          className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-700 hover:bg-white"
          title="Text colour"
        >
          <span className="text-sm font-black">A</span>
          <input
            aria-label="Text colour"
            type="color"
            value={textColor}
            onChange={(e) => {
              const color = e.target.value;
              setTextColor(color);
              run((c) => c.setColor(color));
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span
            className="absolute bottom-1 left-2 right-2 h-1 rounded-full"
            style={{ background: textColor }}
          />
        </label>
        <label
          className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-700 hover:bg-white"
          title="Text highlight"
        >
          <span
            className="rounded px-1 text-xs font-black"
            style={{ background: highlightColor }}
          >
            H
          </span>
          <input
            aria-label="Text highlight colour"
            type="color"
            value={highlightColor}
            onChange={(e) => {
              const color = e.target.value;
              setHighlightColor(color);
              run((c) => c.toggleHighlight({ color }));
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        {tool("Align left", null, editor?.isActive({ textAlign: "left" }), () =>
          run((c) => c.setTextAlign("left")),
        )}
        {tool(
          "Align center",
          null,
          editor?.isActive({ textAlign: "center" }),
          () => run((c) => c.setTextAlign("center")),
        )}
        {tool(
          "Align right",
          null,
          editor?.isActive({ textAlign: "right" }),
          () => run((c) => c.setTextAlign("right")),
        )}
        {tool("Undo", Undo2, false, () => run((c) => c.undo()))}
        {tool("Redo", Redo2, false, () => run((c) => c.redo()))}
        <span className="px-2 text-[11px] font-medium text-slate-400">
          Select text before formatting. Enter starts a new paragraph.
        </span>
      </div>
      <EditorContent
        editor={editor}
        style={{ minHeight: `${Math.max(rows, 3) * 1.65}rem` }}
      />
      <div className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-400">
        Formatting is stored as structured document data, including lists,
        colours and highlights.
      </div>
    </div>
  );
}

function DurationFields({ days, months, onDaysChange, onMonthsChange }) {
  const hasDays = Number(days) > 0;
  const hasMonths = Number(months) > 0;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <label
          className={`flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition sm:text-sm ${hasDays ? "border-[#204B37] bg-[#204B37] text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-[#73947f]"}`}
        >
          <input
            type="checkbox"
            checked={hasDays}
            onChange={(event) =>
              onDaysChange(
                event.target.checked
                  ? days && Number(days) > 0
                    ? days
                    : "1"
                  : "0",
              )
            }
            className="h-4 w-4 accent-[#F5BD35]"
          />
          Days
        </label>
        <label
          className={`flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition sm:text-sm ${hasMonths ? "border-[#204B37] bg-[#204B37] text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-[#73947f]"}`}
        >
          <input
            type="checkbox"
            checked={hasMonths}
            onChange={(event) =>
              onMonthsChange(
                event.target.checked
                  ? months && Number(months) > 0
                    ? months
                    : "1"
                  : "0",
              )
            }
            className="h-4 w-4 accent-[#F5BD35]"
          />
          Months
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {hasDays ? (
          <input
            type="number"
            min="1"
            max="3650"
            step="1"
            value={days}
            onChange={(event) => onDaysChange(event.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 sm:text-sm"
            aria-label="Duration in days"
            placeholder="Number of days"
          />
        ) : (
          <div className="flex items-center rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
            Days not selected
          </div>
        )}
        {hasMonths ? (
          <select
            value={months}
            onChange={(event) => onMonthsChange(event.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 sm:text-sm"
            aria-label="Duration in months"
          >
            {Array.from({ length: 12 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1} {index === 0 ? "month" : "months"}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex items-center rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
            Months not selected
          </div>
        )}
      </div>
    </div>
  );
}

const getPlanDuration = (plan = {}) => {
  const legacyUnit = plan.durationUnit || "months";
  const months =
    Number(plan.durationMonths) ||
    (legacyUnit === "months" ? Number(plan.durationValue) || 1 : 0);
  const days =
    Number(plan.durationDays) ||
    (legacyUnit === "days" ? Number(plan.durationValue) || 1 : 0);
  return { months: String(months), days: String(days) };
};

const durationLabel = (plan) => {
  const { months, days } = getPlanDuration(plan);
  const parts = [];
  if (Number(months))
    parts.push(`${months} ${Number(months) === 1 ? "month" : "months"}`);
  if (Number(days))
    parts.push(`${days} ${Number(days) === 1 ? "day" : "days"}`);
  return parts.join(" + ") || "No duration";
};

export default function MarketplaceSubscriptionsAdmin() {
  const [sellerPlans, setSellerPlans] = useState([]);
  const [draft, setDraft] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const endpoint = "marketplace-sellers/admin/subscription-plans";
  const plans = sellerPlans;

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const seller = await apiRequest(
        "marketplace-sellers/admin/subscription-plans",
        { cache: "no-store" },
      );
      setSellerPlans(seller.data?.plans || []);
    } catch (e) {
      const message = e.message || "Could not load packages.";
      setError(message);
      notify.error("Couldn't load seller packages", message);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setDraft({ ...empty });
    setError("");
    setModalOpen(true);
  };
  const openEdit = (plan) => {
    const d = getPlanDuration(plan);
    setEditingId(plan._id);
    setDraft({
      ...empty,
      name: plan.name || "",
      description: plan.description || "",
      amount: String(plan.amount ?? ""),
      durationMonths: d.months,
      durationDays: d.days,
      productListingLimit: String(plan.productListingLimit ?? 1),
      imagesPerProduct: String(plan.imagesPerProduct ?? 5),
      storeImages: String(Math.max(0, Number(plan.storeImages ?? 5))),
      totalMarketplaceImages: String(
        Math.max(1, Number(plan.totalMarketplaceImages ?? 100)),
      ),
      businessSocialLinks: String(plan.businessSocialLinks ?? 1),
      productListingsEnabled: plan.productListingsEnabled !== false,
      imagesPerProductEnabled: plan.imagesPerProductEnabled !== false,
      storeImagesEnabled: plan.storeImagesEnabled !== false,
      totalMarketplaceImagesEnabled:
        plan.totalMarketplaceImagesEnabled !== false,
      businessSocialLinksEnabled: plan.businessSocialLinksEnabled !== false,
      freeHomepageAdvertEnabled: plan.freeHomepageAdvertEnabled === true,
      freeHomepageAdvertHours: String(plan.freeHomepageAdvertHours ?? 0),
      freeStoreAdvertEnabled: plan.freeStoreAdvertEnabled === true,
      freeStoreAdvertHours: String(plan.freeStoreAdvertHours ?? 0),
      isActive: plan.isActive !== false,
    });
    setError("");
    setModalOpen(true);
  };
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const payload = {
      ...draft,
      amount: Number(draft.amount),
      durationUnit:
        Number(draft.durationMonths) && Number(draft.durationDays)
          ? "combined"
          : Number(draft.durationMonths)
            ? "months"
            : "days",
      durationValue: Number(draft.durationMonths) || Number(draft.durationDays),
      durationMonths: Number(draft.durationMonths),
      durationDays: Number(draft.durationDays),
      productListingLimit: Number(draft.productListingLimit),
      imagesPerProduct: Math.max(
        1,
        Math.min(10000, Number(draft.imagesPerProduct) || 5),
      ),
      storeImages: Math.max(0, Math.min(10000, Number(draft.storeImages) || 0)),
      totalMarketplaceImages: Math.max(
        1,
        Math.min(1000000, Number(draft.totalMarketplaceImages) || 100),
      ),
      businessSocialLinks: Number(draft.businessSocialLinks),
      productListingsEnabled: draft.productListingsEnabled,
      imagesPerProductEnabled: draft.imagesPerProductEnabled,
      storeImagesEnabled: draft.storeImagesEnabled,
      totalMarketplaceImagesEnabled: draft.totalMarketplaceImagesEnabled,
      businessSocialLinksEnabled: draft.businessSocialLinksEnabled,
      freeHomepageAdvertEnabled: draft.freeHomepageAdvertEnabled,
      freeHomepageAdvertHours: Number(draft.freeHomepageAdvertHours || 0),
      freeStoreAdvertEnabled: draft.freeStoreAdvertEnabled,
      freeStoreAdvertHours: Number(draft.freeStoreAdvertHours || 0),
    };
    try {
      await apiRequest(editingId ? `${endpoint}/${editingId}` : endpoint, {
        method: editingId ? "PATCH" : "POST",
        body: payload,
      });
      const successMessage = editingId
        ? "Package updated successfully."
        : "Package created successfully.";
      setMessage(successMessage);
      notify.success(
        editingId ? "Package updated" : "Package created",
        successMessage,
      );
      setModalOpen(false);
      setEditingId(null);
      setDraft({ ...empty });
      await load();
    } catch (e) {
      const message = e.message || "Could not save package.";
      setError(message);
      notify.error("Package not saved", message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await apiRequest(`${endpoint}/${deleteTarget._id}`, { method: "DELETE" });
      setMessage(`${deleteTarget.name} was deleted or archived.`);
      notify.success(
        "Package removed",
        `${deleteTarget.name} was deleted or archived.`,
      );
      setDeleteTarget(null);
      await load();
    } catch (e) {
      const message = e.message || "Could not delete package.";
      setError(message);
      notify.error("Package not removed", message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-amber-700">
            Marketplace administration
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#18352A] sm:text-[28px]">
            Subscription Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage seller subscription packages, pricing and account limits.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </header>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#204B37] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#173b2b]"
        >
          <Plus size={15} /> Create seller package
        </button>
      </div>
      {error && !modalOpen && (
        <p
          role="alert"
          className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}
      <section className="rounded-2xl border border-[#e5ebe4] bg-white p-4 shadow-[0_2px_10px_rgba(20,45,32,.035)] sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-amber-700">
              Manage packages
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-[#18352A]">
              Seller subscription catalogue
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Configure stores, product listings and image allowances for each
              seller plan.
            </p>
          </div>
          <span className="rounded-full bg-[#f1f5f1] px-3 py-1 text-[11px] font-bold text-[#365845]">
            {plans.length} {plans.length === 1 ? "package" : "packages"}
          </span>
        </div>
        {busy && !plans.length ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading packages…
          </div>
        ) : plans.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan._id}
                className="min-w-0 rounded-xl border border-[#e5ebe5] bg-white p-4 transition hover:border-[#cbd9cc] hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-[#18352A]">
                      {plan.name}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {durationLabel(plan)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${plan.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                  >
                    {plan.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="mt-3 text-xl font-extrabold tracking-tight text-[#18352A]">
                  {money(plan.amount)}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-[#f7f9f6] p-3">
                  {[
                    ["Product listings", plan.productListingLimit ?? 1],
                    ["Images per product", plan.imagesPerProduct ?? 5],
                    [
                      "Store images",
                      Math.max(0, Number(plan.storeImages ?? 5)),
                    ],
                    [
                      "Total Marketplace images",
                      Math.max(1, Number(plan.totalMarketplaceImages ?? 100)),
                    ],
                    ["Business social links", plan.businessSocialLinks ?? 1],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] text-slate-500">{label}</p>
                      <p className="text-sm font-extrabold text-[#18352A]">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[10px] text-slate-400">
                    {plan.description
                      ? "Description included"
                      : "No description"}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(plan)}
                      className="rounded-lg border border-rose-100 p-2 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${plan.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5BD35] px-3 py-2 text-[11px] font-extrabold text-[#18352A] hover:bg-[#e9ad22]"
                    >
                      <Save size={13} /> Edit package
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#fbfcfa] px-4 py-12 text-center">
            <p className="text-sm font-semibold text-[#18352A]">
              No seller packages yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first seller package to make it available for
              selection.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#204B37] px-4 py-2.5 text-xs font-bold text-white"
            >
              <Plus size={14} /> Create seller package
            </button>
          </div>
        )}
      </section>
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px] sm:p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setModalOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="package-modal-title"
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-amber-700">
                  {editingId ? "Update package" : "New package"}
                </p>
                <h2
                  id="package-modal-title"
                  className="mt-1 text-lg font-extrabold text-[#18352A]"
                >
                  {editingId ? "Edit" : "Create"} seller package
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={busy}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={submit}
              className="min-h-0 space-y-4 overflow-y-auto px-5 py-4"
            >
              {error && (
                <p
                  role="alert"
                  className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700"
                >
                  {error}
                </p>
              )}
              <label className="block text-xs font-bold text-slate-700">
                Package name
                <input
                  required
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#73947f]"
                  placeholder="Starter seller plan"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Price (NGN)
                  <input
                    required
                    type="number"
                    min="1"
                    value={draft.amount}
                    onChange={(e) =>
                      setDraft({ ...draft, amount: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                    placeholder="5000"
                  />
                </label>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-slate-700">
                    Duration
                  </p>
                  <DurationFields
                    days={draft.durationDays}
                    months={draft.durationMonths}
                    onDaysChange={(v) =>
                      setDraft({ ...draft, durationDays: v })
                    }
                    onMonthsChange={(v) =>
                      setDraft({ ...draft, durationMonths: v })
                    }
                  />
                </div>
              </div>
              <div className="rounded-xl border border-[#e5ebe4] bg-[#f8faf7] p-3">
                <h3 className="text-xs font-extrabold text-[#18352A]">
                  Seller allowances
                </h3>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  Turn each benefit on or off for this package. Disabled
                  benefits are hidden from buyers and blocked by the backend.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    [
                      "Product listings",
                      "productListingsEnabled",
                      "productListingLimit",
                    ],
                    [
                      "Images per product",
                      "imagesPerProductEnabled",
                      "imagesPerProduct",
                    ],
                    ["Store images", "storeImagesEnabled", "storeImages"],
                    [
                      "Total Marketplace images",
                      "totalMarketplaceImagesEnabled",
                      "totalMarketplaceImages",
                    ],
                    [
                      "Business social links",
                      "businessSocialLinksEnabled",
                      "businessSocialLinks",
                    ],
                  ].map(([label, enabledKey, valueKey]) => (
                    <div
                      key={valueKey}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={!!draft[enabledKey]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            [enabledKey]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#204B37]"
                        aria-label={`Enable ${label}`}
                      />
                      <label className="min-w-0 flex-1 text-[11px] font-semibold text-slate-700">
                        {label}
                      </label>
                      <input
                        type="number"
                        min={
                          valueKey === "businessSocialLinks" ||
                          valueKey === "storeImages"
                            ? "0"
                            : "1"
                        }
                        max={
                          valueKey === "totalMarketplaceImages"
                            ? "1000000"
                            : valueKey === "imagesPerProduct" ||
                                valueKey === "storeImages"
                              ? "10000"
                              : undefined
                        }
                        disabled={!draft[enabledKey]}
                        value={draft[valueKey]}
                        onChange={(e) =>
                          setDraft({ ...draft, [valueKey]: e.target.value })
                        }
                        className="w-20 rounded-md border border-slate-200 px-2 py-1.5 text-sm font-bold disabled:bg-slate-100 disabled:text-slate-400"
                        aria-label={`${label} limit`}
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-slate-500">
                  Store images are an admin-configured gallery allowance per
                  store. Each seller also receives 1 free logo and 1 free cover
                  image; these do not consume paid Store Images. Total
                  Marketplace images covers product and store-gallery images
                  account-wide.
                </p>
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <h4 className="text-xs font-extrabold text-[#18352A]">
                    Included advertising benefits
                  </h4>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[
                      [
                        "Free homepage advert",
                        "freeHomepageAdvertEnabled",
                        "freeHomepageAdvertHours",
                      ],
                      [
                        "Free store advert",
                        "freeStoreAdvertEnabled",
                        "freeStoreAdvertHours",
                      ],
                    ].map(([label, enabledKey, hoursKey]) => (
                      <div
                        key={enabledKey}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5"
                      >
                        <input
                          type="checkbox"
                          checked={!!draft[enabledKey]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [enabledKey]: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#204B37]"
                        />
                        <span className="min-w-0 flex-1 text-[11px] font-semibold text-slate-700">
                          {label}
                        </span>
                        <input
                          type="number"
                          min="0"
                          max="8760"
                          disabled={!draft[enabledKey]}
                          value={draft[hoursKey]}
                          onChange={(e) =>
                            setDraft({ ...draft, [hoursKey]: e.target.value })
                          }
                          className="w-20 rounded-md border border-slate-200 px-2 py-1.5 text-sm font-bold disabled:bg-slate-100"
                          aria-label={`${label} hours`}
                        />
                        <span className="text-[10px] text-slate-500">hrs</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-bold text-slate-700">
                  Package description and benefits
                </p>
                <PackageDescriptionEditor
                  value={draft.description}
                  onChange={(value) =>
                    setDraft({ ...draft, description: value })
                  }
                  rows={4}
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) =>
                    setDraft({ ...draft, isActive: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#204B37]"
                />{" "}
                Active and available for selection
              </label>
            </form>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-[#fbfcfa] px-5 py-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={busy}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  document
                    .querySelector('[role="dialog"] form')
                    ?.requestSubmit()
                }
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-[#204B37] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {busy ? (
                  "Saving…"
                ) : (
                  <>
                    <Save size={14} />
                    {editingId ? "Save changes" : "Create package"}
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
          >
            <h2 className="text-base font-extrabold text-[#18352A]">
              Delete {deleteTarget.name}?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              If this package has already been used, its history will be
              preserved where required.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border px-3 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white"
              >
                {deleting ? "Deleting…" : "Delete package"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
