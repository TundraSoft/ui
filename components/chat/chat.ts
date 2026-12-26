import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button } from "../button/button.ts";
import { CsrfField } from "../form/form.ts";

/** Whose message it is: someone else's (`in`) or the reader's own (`out`). */
export type ChatDirection = "in" | "out";

/** Where an outgoing message is on its way to the other side. */
export type ChatStatus = "sending" | "sent" | "delivered" | "read" | "failed";

/**
 * How a composer sends. `form` submits it: rAPId posts it and appends the
 * reply when the form carries `data-action`, the browser posts it
 * otherwise. `event` is for a page that delivers the text itself (an
 * assistant streaming its answer, a socket client): with script the form
 * is never submitted — chat.js dispatches `chat:send` and shows the
 * `echo` — and without script it still posts like any form.
 */
export type ChatComposerMode = "form" | "event";

/** The component's built-in text. */
export type ChatLabels = {
  /** The author of an outgoing message, for a screen reader. @default "You" */
  you: string;
  /** The `sending` status, as shown beside the time: on its way, not yet accepted. @default "Sending…" */
  sending: string;
  /** The `sent` status: accepted by the server. @default "Sent" */
  sent: string;
  /** The `delivered` status: it reached the other side. @default "Delivered" */
  delivered: string;
  /** The `read` status: the other side has seen it. @default "Read" */
  read: string;
  /** The `failed` status: it did not go; a `retry` slot sits under it. @default "Not sent" */
  failed: string;
  /** `ChatTyping`: read by a screen reader, and shown in place of the dots under reduced motion. @default "Typing…" */
  typing: string;
  /** The button that appears when messages arrive while the reader is scrolled up. @default "New messages" */
  newMessages: string;
  /** The composer field's label (visually hidden). @default "Message" */
  message: string;
  /** The composer field's placeholder. @default "Write a message…" */
  placeholder: string;
  /** The send button. @default "Send" */
  send: string;
  /** The line under the field, shown only when the script runs. @default "Enter to send, Shift+Enter for a new line" */
  keys: string;
  /** Shown when a send fails. @default "Your message was not sent. Try again." */
  error: string;
  /** Shown when Send is pressed on an empty field. @default "Write a message first." */
  empty: string;
};

/** English defaults of {@link ChatLabels}. */
export const CHAT_LABELS: ChatLabels = {
  you: "You",
  sending: "Sending…",
  sent: "Sent",
  delivered: "Delivered",
  read: "Read",
  failed: "Not sent",
  typing: "Typing…",
  newMessages: "New messages",
  message: "Message",
  placeholder: "Write a message…",
  send: "Send",
  keys: "Enter to send, Shift+Enter for a new line",
  error: "Your message was not sent. Try again.",
  empty: "Write a message first.",
};

const STATUS_ICON: Record<ChatStatus, IconName> = {
  sending: "clock",
  sent: "check",
  delivered: "checkCircle",
  read: "eye",
  failed: "warning",
};

export type ChatMessageProps = {
  /** The message's id. */
  id?: string;
  /** `out` is the reader's own message, set on the other side from `in`. @default "in" */
  direction?: ChatDirection;
  /** The sender's name, over the first message of a run. An outgoing message without one reads as `labels.you`. */
  author?: string;
  /** An `Avatar(...)` beside the first message of a run. */
  avatar?: Html;
  /**
   * The message. A string is plain text: escaped, its line breaks kept,
   * long words and URLs wrapped. `Html` is rendered as it is — markup the
   * server has already made safe.
   */
  content?: string | Html;
  /** Under the text, inside the bubble: images, file chips, a card. */
  attachments?: Html;
  /** The time as shown — "09:41". */
  time?: string;
  /** The machine-readable time (`<time datetime>`), an ISO 8601 string. */
  datetime?: string;
  /** Delivery status, shown as an icon and its word beside the time. */
  status?: ChatStatus;
  /** Shown with a `failed` status: a retry button or form the server renders. */
  retry?: Html;
  /**
   * The message continues the run of the one before it (same author):
   * no name, the avatar's place kept empty, a tighter gap. `ChatList`
   * sets it from its `entries`; pass it yourself for a fragment appended
   * later.
   */
  continued?: boolean;
  /** Built-in text (the author of an outgoing message, the status words), any subset replaced; see {@link ChatLabels}. */
  labels?: Partial<ChatLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * One message: a bubble with the author over it and the time and delivery
 * status under it. A complete fragment on its own — what a route returns
 * for rAPId to append to the `ChatList` (`data-swap="append"`).
 */
export function ChatMessage(props: ChatMessageProps): Html {
  const labels = resolveLabels(CHAT_LABELS, props.labels);
  const out = props.direction === "out";
  const failed = props.status === "failed";
  const cls = cx(
    "chat__message",
    out ? "chat__message--out" : "chat__message--in",
    props.continued && "chat__message--continued",
    failed && "chat__message--failed",
  );
  const avatar = props.avatar &&
    (props.continued
      ? html`<span class="chat__avatar" aria-hidden="true"></span>`
      : html`<span class="chat__avatar">${props.avatar}</span>`);
  const author = !props.continued &&
    (props.author
      ? html`<p class="${cx("chat__author", out && "sr-only")}">${props.author}</p>`
      : out && html`<p class="sr-only">${labels.you}</p>`);
  const text = typeof props.content === "string"
    ? html`<p class="chat__text" data-chat-text>${props.content}</p>`
    : props.content !== undefined && html`<div class="chat__content">${props.content}</div>`;
  const time = props.time &&
    (props.datetime
      ? html`<time class="chat__time" datetime="${props.datetime}">${props.time}</time>`
      : html`<span class="chat__time">${props.time}</span>`);
  const status = props.status &&
    html`
      <span
        class="chat__status chat__status--${props.status}">${Icon(STATUS_ICON[props.status], {
          size: 13,
        })}<span class="chat__status-label">${labels[props.status]}</span></span>
    `;
  const attrs = mergeAttrs(props.attrs, { id: props.id, "data-chat-message": out ? "out" : "in" });
  return html`
    <div${classAttrs(
      cls,
      attrs,
    )}>${avatar}<div class="chat__body">${author}<div class="chat__bubble">${text}${props.attachments &&
      html`<div class="chat__attachments">${props.attachments}</div>`}</div>${(time || status) &&
      html`<p class="chat__meta">${time}${status}</p>`}${failed && props.retry &&
      html`<div class="chat__retry">${props.retry}</div>`}</div></div>
  `;
}

export type ChatDayProps = {
  /** The day as shown — "Today", "Monday 30 November". */
  label: string;
  /** The machine-readable date (`<time datetime>`) — "2026-11-30". */
  datetime?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A day separator between messages. */
export function ChatDay(props: ChatDayProps): Html {
  return html`
    <div${classAttrs("chat__day", props.attrs)}>${props.datetime
      ? html`<time class="chat__day-label" datetime="${props.datetime}">${props.label}</time>`
      : html`<span class="chat__day-label">${props.label}</span>`}</div>
  `;
}

export type ChatNoteProps = {
  /** What happened — "Ana joined the conversation". */
  content: string | Html;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A system note in the flow of messages: someone joined, the chat was assigned, it was closed. */
export function ChatNote(props: ChatNoteProps): Html {
  return html`<p${classAttrs("chat__note", props.attrs)}>${props.content}</p>`;
}

/** One thing in a `ChatList`: a message, a day separator (`day`) or a system note (`note`). */
export type ChatEntry =
  | ChatMessageProps
  | { day: string; datetime?: string }
  | { note: string | Html };

export type ChatListProps = {
  /**
   * The log's id — the element messages are appended to
   * (`data-target="#<id>"`); the "new messages" button is `<id>-jump`.
   * `attrs` go on the wrapper around both.
   */
  id: string;
  /** The log's accessible name — "Conversation with Ana Lima". */
  ariaLabel: string;
  /**
   * The conversation so far. Consecutive messages from one author in one
   * direction are grouped (`continued`); a day or a note starts a new run.
   */
  entries?: ChatEntry[];
  /** Rendered after `entries`: hand-built `ChatMessage`s, a `ChatTyping`. */
  content?: Html;
  /** Built-in text for the list and every message in it, any subset replaced; see {@link ChatLabels}. */
  labels?: Partial<ChatLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The message list: a `role="log"` region, announced politely, that
 * scrolls inside itself. chat.js starts it at the newest message, keeps it
 * there while the reader is at the bottom, and otherwise shows a "New
 * messages" button that jumps down. It watches the log for added nodes and
 * never builds a message: new ones are fragments the server rendered,
 * appended by rAPId or by the page's own code.
 */
export function ChatList(props: ChatListProps): Html {
  const labels = resolveLabels(CHAT_LABELS, props.labels);
  let previous: ChatMessageProps | undefined;
  const entries = (props.entries ?? []).map((entry) => {
    if ("day" in entry) {
      previous = undefined;
      return ChatDay({ label: entry.day, datetime: entry.datetime });
    }
    if ("note" in entry) {
      previous = undefined;
      return ChatNote({ content: entry.note });
    }
    const continued = entry.continued ??
      (previous !== undefined && (previous.direction ?? "in") === (entry.direction ?? "in") &&
        previous.author === entry.author);
    previous = entry;
    return ChatMessage({ ...entry, continued, labels: { ...props.labels, ...entry.labels } });
  });
  const jump = Button({
    id: `${props.id}-jump`,
    label: labels.newMessages,
    iconEnd: Icon("arrowDown", { size: 14 }),
    size: "sm",
    attrs: { class: "chat__jump", "data-chat-jump": "", "aria-controls": props.id, hidden: "" },
  });
  return html`
    <div${classAttrs("chat__viewport", props.attrs)}><div class="chat__list" id="${props
      .id}" role="log" aria-live="polite" aria-label="${props.ariaLabel}" tabindex="0" data-chat-list>${entries}${props
      .content}</div>${jump}</div>
  `;
}

export type ChatTypingProps = {
  /** The indicator's id. */
  id?: string;
  /**
   * Who is typing — "Ana is typing…". Read by a screen reader, and shown
   * in place of the dots under reduced motion. @default labels.typing
   */
  label?: string;
  /** An `Avatar(...)` beside the dots. */
  avatar?: Html;
  /** Built-in text (`typing`); see {@link ChatLabels}. */
  labels?: Partial<ChatLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * "Someone is typing": three dots that pulse in turn, with the words for
 * a screen reader. Under reduced motion the dots give way to the words,
 * still. Put it in the `Chat` frame's `typing` slot (a polite status
 * region) or last in the `ChatList`.
 */
export function ChatTyping(props: ChatTypingProps = {}): Html {
  const labels = resolveLabels(CHAT_LABELS, props.labels);
  return html`
    <div${classAttrs(
      "chat__typing",
      mergeAttrs(props.attrs, { id: props.id, "data-chat-typing": "" }),
    )}>${props.avatar &&
      html`<span class="chat__avatar">${props.avatar}</span>`}<span class="chat__typing-bubble"><span class="chat__typing-dots" aria-hidden="true"><span></span><span></span><span></span></span><span class="chat__typing-label">${props
      .label ?? labels.typing}</span></span></div>
  `;
}

export type ChatComposerProps = {
  /** The form's id; the field is `<id>-input`, the error line `<id>-error`. */
  id: string;
  /** Where the form posts. */
  action?: string;
  /**
   * The form's `method`, for the browser and for rAPId's runtime alike. With
   * `"get"` the fields travel in the address, so only for a question that
   * changes nothing. @default "post"
   */
  method?: "post" | "get";
  /**
   * The `ChatList`'s log, as a selector (`"#support-log"`). With an
   * `action` the form also carries `data-action`, `data-target` and
   * `data-swap="append"`, so rAPId posts it and appends the reply — the
   * new message — to the log.
   */
  target?: string;
  /** The field's name. @default "message" */
  name?: string;
  /** The field's text — what a failed post sends back to be tried again. */
  value?: string;
  /** How a message is sent: see {@link ChatComposerMode}. @default "form" */
  mode?: ChatComposerMode;
  /**
   * `mode: "event"` only. The sender's own message as the server renders
   * it, with an empty text — `ChatMessage({ direction: "out", content: "" })`
   * and no `id`. It is kept in a `<template>`; on send chat.js clones it
   * into the log and writes the text into the clone as text. The page's
   * `chat:send` listener does the rest.
   */
  echo?: Html;
  /** Controls before the field: an attach button, an emoji picker's trigger. */
  actions?: Html;
  /** The most characters the field takes. */
  maxLength?: number;
  /** Disables the field and the Send button. */
  disabled?: boolean;
  /**
   * The line under the field. A string always shows; by default it is
   * the keys reminder (`labels.keys`), shown only when the script runs and
   * never on a touch screen, where Enter breaks the line;
   * `false` leaves it out.
   */
  hint?: string | false;
  /** An error to show at once — a post without script that failed. @default hidden, `labels.error` */
  error?: string;
  /** The CSRF token, as a hidden field: what a post without the runtime's header needs. */
  csrfToken?: string;
  /** The hidden field's name. @default "_csrf" */
  csrfField?: string;
  /** Built-in text (the field's label and placeholder, Send, the keys line, the error), any subset replaced; see {@link ChatLabels}. */
  labels?: Partial<ChatLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Where a message is written: a form with a field that grows with its
 * text (`field-sizing: content`, and a script fallback), a send button
 * and a slot for other controls. With chat.js Enter sends and Shift+Enter
 * breaks a line (never during an IME composition); after a tap in the
 * composer Enter breaks the line and the Send button sends. An empty message is
 * not sent (Send says so under the field), the field is emptied once the send is on its way and its text
 * is put back, with an error line, if the send fails. Without script it
 * is a form with a textarea and a submit button.
 *
 * Events: `chat:send` on the form, before it is sent
 * (`detail: { text, list }`); cancel it to deliver the text yourself.
 */
export function ChatComposer(props: ChatComposerProps): Html {
  const labels = resolveLabels(CHAT_LABELS, props.labels);
  const inputId = `${props.id}-input`;
  const event = props.mode === "event";
  const swap = !event && props.action !== undefined && props.target !== undefined;
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    action: props.action,
    method: props.method ?? "post",
    "data-chat-composer": "",
    "data-chat-mode": event ? "event" : undefined,
    "data-chat-target": props.target,
    "data-action": swap ? props.action : undefined,
    // The runtime reads this, not `method`: a form without it is posted.
    "data-method": swap && props.method === "get" ? "get" : undefined,
    "data-target": swap ? props.target : undefined,
    "data-swap": swap ? "append" : undefined,
    ...labelAttrs({ error: labels.error, empty: labels.empty }),
  });
  const fieldAttrs = renderAttrs({
    maxlength: props.maxLength === undefined ? undefined : String(props.maxLength),
    disabled: props.disabled ? "" : undefined,
    "aria-invalid": props.error === undefined ? undefined : "true",
    "aria-describedby": props.error === undefined ? undefined : `${props.id}-error`,
  });
  const send = Button({
    type: "submit",
    variant: "accent",
    label: html`<span class="chat__send-label">${labels.send}</span>`,
    iconStart: Icon("send", { size: 16 }),
    disabled: props.disabled,
    attrs: { class: "chat__send", "data-chat-send": "" },
  });
  const hint = props.hint === false
    ? ""
    : props.hint !== undefined
    ? html`<p class="chat__hint">${props.hint}</p>`
    : html`<p class="chat__hint chat__hint--keys js-only">${labels.keys}</p>`;
  return html`
    <form${classAttrs("chat__composer", attrs)}>${CsrfField({
      token: props.csrfToken,
      name: props.csrfField,
    })}<label class="sr-only" for="${inputId}">${labels.message}</label><div class="chat__field">${props.actions &&
      html`<div class="chat__actions">${props.actions}</div>`}<textarea class="input chat__input" id="${inputId}" name="${props
      .name ?? "message"}" rows="1" placeholder="${labels
      .placeholder}" required enterkeyhint="send" autocomplete="off" data-chat-input${fieldAttrs}>${props.value ??
      ""}</textarea>${send}</div>${hint}<p class="chat__error" id="${props
      .id}-error" role="alert" data-chat-error${renderAttrs({
        hidden: props.error === undefined ? "" : undefined,
      })}>${props.error ?? labels.error}</p>${event && props.echo &&
      html`<template data-chat-echo>${props.echo}</template>`}</form>
  `;
}

export type ChatProps = {
  /** With an `id` the typing slot is `<id>-activity`, a region to swap a `ChatTyping` into and out of. */
  id?: string;
  /** Over the list: who the conversation is with, an `Avatar`, a close button. */
  header?: Html;
  /** A `ChatList(...)`. */
  list: Html;
  /** A `ChatTyping(...)`, in a polite status region between the list and the composer. */
  typing?: Html;
  /** A `ChatComposer(...)`. */
  composer?: Html;
  /**
   * Fill the parent's height (a layout pane, a sheet) instead of the
   * frame's own `--chat-height`.
   */
  fill?: boolean;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The chat frame: an optional header, the message list, a typing line and
 * the composer in one bordered column. The list takes the room that is
 * left and scrolls inside it; the frame is `--chat-height` tall at most
 * (or as tall as its parent with `fill`).
 */
export function Chat(props: ChatProps): Html {
  const activity = (props.typing !== undefined || props.id !== undefined) &&
    html`
      <div class="chat__activity" role="status" ${renderAttrs({
        id: props.id ? `${props.id}-activity` : undefined,
      })}>${props.typing}</div>
    `;
  return html`
    <div${classAttrs(
      cx("chat", props.fill && "chat--fill"),
      mergeAttrs(props.attrs, { id: props.id, "data-chat": "" }),
    )}>${props.header && html`<div class="chat__header">${props.header}</div>`}${props.list}${activity}${props
      .composer}</div>
  `;
}
