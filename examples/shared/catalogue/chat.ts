/** Catalogue cases for components/chat — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Button } from "../../../components/button/button.ts";
import {
  Chat,
  ChatComposer,
  ChatDay,
  type ChatEntry,
  ChatList,
  ChatMessage,
  ChatNote,
  type ChatStatus,
  ChatTyping,
} from "../../../components/chat/chat.ts";
import { Toggle } from "../../../components/toggle/toggle.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const ana = () => Avatar({ initials: "AL", size: "sm" });

/** A stand-in screenshot: an SVG inlined as a data: URL (a real page points at an upload). */
const picture = `data:image/svg+xml,${
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140" width="240" height="140"><rect width="240" height="140" fill="#e9e4dc"/><rect x="16" y="16" width="208" height="20" rx="4" fill="#c9c1b4"/><rect x="16" y="48" width="140" height="12" rx="4" fill="#c9c1b4"/><rect x="16" y="68" width="180" height="12" rx="4" fill="#c9c1b4"/><rect x="16" y="100" width="72" height="24" rx="6" fill="#b8342a"/></svg>',
  )
}`;

const conversation: ChatEntry[] = [
  { day: "Monday 30 November", datetime: "2026-11-30" },
  {
    author: "Ana Lima",
    avatar: ana(),
    content: "Hi Priya — thanks for writing in. What can I help with?",
    time: "16:02",
    datetime: "2026-11-30T16:02:00Z",
  },
  {
    direction: "out",
    content: "Invoice INV-2041 shows as unpaid, but the customer paid it on Friday.",
    time: "16:04",
    datetime: "2026-11-30T16:04:00Z",
    status: "read",
  },
  {
    direction: "out",
    content: "This is what their receipt looks like.",
    attachments: html`
      <img src="${picture}" width="240" height="140" alt="A payment receipt with a red button" loading="lazy"
        decoding="async">
    `,
    time: "16:04",
    datetime: "2026-11-30T16:04:30Z",
    status: "read",
  },
  { note: "Ana assigned this conversation to Billing" },
  { day: "Today", datetime: "2026-12-01" },
  {
    author: "Ana Lima",
    avatar: ana(),
    content: "Found it: the payment came in under a different reference.",
    time: "09:41",
    datetime: "2026-12-01T09:41:00Z",
  },
  {
    author: "Ana Lima",
    avatar: ana(),
    content: "I have matched it to INV-2041. It will show as paid within a minute.",
    time: "09:41",
    datetime: "2026-12-01T09:41:20Z",
  },
  {
    direction: "out",
    content: "Perfect, thank you!",
    time: "09:43",
    datetime: "2026-12-01T09:43:00Z",
    status: "delivered",
  },
];

const statuses: ChatStatus[] = ["sending", "sent", "delivered", "read", "failed"];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "chat",
    cases: [
      caseOf(
        `Chat — header, day separators, runs grouped by author, a system note, an attachment, a typing line and a composer. mode event + echo: nothing is posted on this page; Enter (or Send) echoes the message from a server-rendered <template> and dispatches chat:send. "Receive a reply" stands in for the server: it appends a rendered ChatMessage to the log (#cat-chat-support)`,
        html`
          <div class="stack">
            <div>
              ${Button({
                id: "cat-chat-receive",
                label: "Receive a reply",
                variant: "outline",
                size: "sm",
                // toast.js clones any <template> into any region: here, a message into the log.
                attrs: { "data-toast-open": "#cat-chat-reply", "data-toast-region": "#cat-chat-support-log" },
              })}
            </div>
            <template id="cat-chat-reply">${ChatMessage({
              author: "Ana Lima",
              avatar: ana(),
              content: "One more thing: I have added a note to the invoice so your accountant can see the match.",
              time: "09:48",
              datetime: "2026-12-01T09:48:00Z",
            })}</template>
            ${Chat({
              id: "cat-chat-support",
              header: html`
                ${Avatar({
                  initials: "AL",
                  size: "sm",
                  status: "online",
                })}
                <div>
                  <p class="text-semibold">Ana Lima</p>
                  <p class="text-xs text-muted">Support · replies in a few minutes</p>
                </div>
              `,
              list: ChatList({
                id: "cat-chat-support-log",
                ariaLabel: "Conversation with Ana Lima",
                entries: conversation,
              }),
              typing: ChatTyping({ label: "Ana is typing…", avatar: ana() }),
              composer: ChatComposer({
                id: "cat-chat-support-composer",
                csrfToken: routes.csrfToken,
                target: "#cat-chat-support-log",
                mode: "event",
                echo: ChatMessage({ direction: "out", content: "", status: "sent" }),
                actions: Toggle({
                  id: "cat-chat-internal",
                  label: "Internal note",
                  icon: Icon("lock", { size: 16 }),
                  iconOnly: true,
                  name: "internal",
                  value: "1",
                }),
              }),
            })}
          </div>
        `,
      ),
      caseOf(
        `ChatComposer mode form · fill — action + target wire rAPId (data-action, data-target, data-swap="append"): the reply is the new message, appended to the log. ${
          routes.toast === "#"
            ? "This page has no server, so Send posts the form and the page reloads"
            : "No chat route here: the post fails and the text comes back with the error line"
        } (#cat-chat-form)`,
        html`
          <div class="cat-sidebar-frame">
            ${Chat({
              id: "cat-chat-form",
              fill: true,
              attrs: { class: "cat-frame-fill" },
              list: ChatList({
                id: "cat-chat-form-log",
                ariaLabel: "Conversation with the assistant",
                entries: [
                  { author: "Assistant", content: "Ask me anything about your invoices." },
                  { direction: "out", content: "Which customers pay late most often?", status: "sent" },
                ],
              }),
              composer: ChatComposer({
                id: "cat-chat-form-composer",
                csrfToken: routes.csrfToken,
                action: "?chat",
                target: "#cat-chat-form-log",
                mode: "form",
                maxLength: 2000,
                hint: "Up to 2,000 characters.",
                labels: { placeholder: "Ask a question…", send: "Ask" },
              }),
            })}
          </div>
        `,
      ),
      caseOf(
        "ChatMessage status sending · sent · delivered · read · failed (with a retry slot) — an icon and its word, never colour alone (#cat-chat-statuses)",
        ChatList({
          id: "cat-chat-statuses",
          ariaLabel: "Delivery statuses",
          entries: statuses.map((status): ChatEntry => ({
            direction: "out",
            // Each its own run, so every status keeps a full bubble.
            continued: false,
            content: `A message that is ${status}.`,
            time: "10:15",
            datetime: "2026-12-01T10:15:00Z",
            status,
            retry: Button({ label: "Try again", variant: "outline", size: "sm", href: "#cat-chat-statuses" }),
          })),
        }),
      ),
      caseOf(
        "long words and URLs wrap inside the bubble · markup content · a group chat (two authors) (#cat-chat-wrap)",
        ChatList({
          id: "cat-chat-wrap",
          ariaLabel: "Team chat",
          entries: [
            {
              author: "Marcus Thorne",
              avatar: Avatar({ initials: "MT", size: "sm" }),
              content:
                "The export is at https://files.example.com/exports/2026/11/invoices-by-customer-and-due-date-with-reminder-history-full.csv?download=1&token=a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
              time: "11:02",
            },
            {
              author: "Jamie Sun",
              avatar: Avatar({ initials: "JS", size: "sm" }),
              content: html`
                <p>Got it. The column <code>Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen</code> is new, and
                  <a href="#cat-chat-wrap">the mapping is here</a>.</p>
              `,
              time: "11:05",
            },
            {
              direction: "out",
              content: "Thanks both.\nI will import it this afternoon and <b>not</b> before.",
              time: "11:06",
              status: "sent",
            },
          ],
        }),
      ),
      caseOf(
        'dir="rtl" — sides, tails and the avatar\'s edge mirror through logical properties (#cat-chat-rtl)',
        html`
          <div dir="rtl" lang="ar">
            ${ChatList({
              id: "cat-chat-rtl",
              ariaLabel: "محادثة الدعم",
              entries: [
                { day: "اليوم", datetime: "2026-12-01" },
                {
                  author: "ليلى",
                  avatar: Avatar({ initials: "ل", size: "sm" }),
                  content: "مرحباً، كيف يمكنني مساعدتك اليوم؟",
                  time: "09:41",
                },
                { direction: "out", content: "أحتاج إلى نسخة من الفاتورة الأخيرة.", time: "09:42", status: "read" },
              ],
              labels: { you: "أنت", read: "قُرئت" },
            })}
          </div>
        `,
      ),
      caseOf(
        "fragments — ChatDay, ChatNote, a ChatMessage on its own and one that continues a run, ChatTyping (#cat-chat-typing)",
        html`
          <div class="stack">
            ${ChatDay({ label: "Yesterday", datetime: "2026-11-30" })}${ChatNote({
              content: "Priya joined the conversation",
            })}${ChatMessage({
              id: "cat-chat-fragment",
              author: "Ana Lima",
              avatar: ana(),
              content: "A message is a complete fragment: a route returns it, rAPId appends it.",
              time: "09:50",
            })}${ChatMessage({
              author: "Ana Lima",
              avatar: ana(),
              content: "And this one continues the run: no name, the avatar's place kept.",
              continued: true,
              time: "09:50",
            })}${ChatTyping({ id: "cat-chat-typing" })}
          </div>
        `,
      ),
      caseOf(
        "ChatComposer disabled · error shown · hint false · a value sent back (#cat-chat-closed)",
        ChatComposer({
          id: "cat-chat-closed",
          csrfToken: routes.csrfToken,
          action: "?chat",
          value: "Is anyone there?",
          disabled: true,
          error: "This conversation is closed. Start a new one to reach us.",
          hint: false,
        }),
      ),
    ],
  };
}
