/** Catalogue cases for components/presence — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import type { AvatarSize } from "../../../components/avatar/avatar.ts";
import { Presence, type PresenceUser } from "../../../components/presence/presence.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { fire } from "./live-status.ts";
import { portrait } from "../pictures.ts";

/** The channels the cases listen on — the example app declares each (`app.channel`). */
export const presenceChannels = [
  "cat-presence-main",
  "cat-presence-empty",
  "cat-presence-pic",
  "cat-presence-quiet",
  "cat-presence-rtl",
  ...(["sm", "md", "lg"] as const).map((size) => `cat-presence-${size}`),
] as const;

const team: PresenceUser[] = [
  { id: "ada", name: "Ada Lovelace" },
  { id: "grace", name: "Grace Hopper" },
  { id: "alan", name: "Alan Turing" },
  { id: "linus", name: "Linus Torvalds" },
];

const sizes: AvatarSize[] = ["sm", "md", "lg"];

const say = (channel: string, label: string, data: unknown, key: string) =>
  fire(label, "rapid:push", { channel, data }, `${channel}-${key}`);

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "presence",
    cases: [
      caseOf(
        "four people, max 3 — the fourth folds into +1; join, leave and a whole new list arrive as pushes (#cat-presence-main)",
        html`${Presence({ id: "cat-presence-main", channel: "cat-presence-main", users: team, max: 3 })}${
          caseRow(
            say("cat-presence-main", "Someone joins", { join: { id: "guest-{n}", name: "Guest {n}" } }, "join"),
            say("cat-presence-main", "Ada leaves", { leave: "ada" }, "leave"),
            say("cat-presence-main", "Replace the list", {
              presence: [{ id: "grace", name: "Grace Hopper" }, { id: "kat", name: "Katherine Johnson" }],
            }, "set"),
            say("cat-presence-main", "Everyone leaves", { presence: [] }, "clear"),
          )
        }`,
      ),
      ...sizes.map((size) =>
        caseOf(
          `size ${size} (#cat-presence-${size})`,
          html`${
            Presence({ id: `cat-presence-${size}`, channel: `cat-presence-${size}`, users: team.slice(0, 3), size })
          }${
            caseRow(
              say(`cat-presence-${size}`, "Someone joins", { join: { id: "guest-{n}", name: "Guest {n}" } }, "join"),
            )
          }`,
        )
      ),
      caseOf(
        'nobody here — "Nobody else is here" until the first join (#cat-presence-empty)',
        html`${Presence({ id: "cat-presence-empty", channel: "cat-presence-empty" })}${
          caseRow(
            say("cat-presence-empty", "Someone joins", { join: { id: "guest-{n}", name: "Guest {n}" } }, "join"),
            say("cat-presence-empty", "They all leave", { presence: [] }, "clear"),
          )
        }`,
      ),
      caseOf(
        "a picture from a push — an http(s) URL is taken (the demo's host exists nowhere, so the initials come back when it fails), a javascript: one is dropped for initials (#cat-presence-pic)",
        html`${
          Presence({
            id: "cat-presence-pic",
            channel: "cat-presence-pic",
            users: [{ id: "ada", name: "Ada Lovelace", avatar: portrait(7) }],
          })
        }${
          caseRow(
            say("cat-presence-pic", "Join with a picture", {
              join: { id: "pic-{n}", name: "Margaret Hamilton", avatar: "https://example.test/avatars/1{n}.png" },
            }, "pic"),
            say("cat-presence-pic", "Join with a javascript: URL", {
              join: { id: "bad-{n}", name: "<b>Mallory</b>", avatar: "javascript:alert(1)" },
            }, "bad"),
          )
        }`,
      ),
      caseOf(
        "announce: false + labels + ariaLabel + initials given (#cat-presence-quiet)",
        html`${
          Presence({
            id: "cat-presence-quiet",
            channel: "cat-presence-quiet",
            ariaLabel: "Editing this document",
            announce: false,
            max: 2,
            users: [{ id: "ada", name: "Ada Lovelace", initials: "A" }, { id: "grace", name: "Grace Hopper" }, {
              id: "alan",
              name: "Alan Turing",
            }],
            labels: { count: "{n} editors", one: "1 editor", none: "Only you", more: "plus {n}" },
          })
        }${
          caseRow(
            say("cat-presence-quiet", "An editor joins", {
              join: { id: "ed-{n}", name: "Editor {n}", initials: "E{n}" },
            }, "join"),
            say("cat-presence-quiet", "Only you", { presence: [] }, "clear"),
          )
        }`,
      ),
      caseOf(
        "right-to-left — the stack overlaps the other way (#cat-presence-rtl)",
        html`<div dir="rtl">${
          Presence({
            id: "cat-presence-rtl",
            channel: "cat-presence-rtl",
            max: 3,
            users: team,
            labels: { count: "{n} أشخاص هنا", one: "شخص واحد هنا", none: "لا أحد هنا", more: "و{n} آخرون" },
          })
        }${
          caseRow(
            say("cat-presence-rtl", "ينضم شخص", { join: { id: "guest-{n}", name: "ضيف {n}" } }, "join"),
          )
        }</div>`,
      ),
    ],
  };
}
