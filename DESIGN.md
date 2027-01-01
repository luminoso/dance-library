---
name: Dance Move Library
description: A warm dark archive of class recordings where one amber light marks what matters.
colors:
  base: "#12100E"
  surface: "#1A1714"
  raised: "#211D19"
  hairline: "#332D26"
  skeleton: "#2A241F"
  ink: "#EDEAE6"
  ink-muted: "#A9A29A"
  ink-disabled: "#736C64"
  signal: "#FFB020"
  signal-pressed: "#E09200"
  ok: "#4ADE80"
  error: "#F2635B"
  black: "#000"
typography:
  display:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.1
  h1:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  h2:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  h3:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
  micro:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
  timestamp:
    fontFamily: "'Archivo Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "\"tnum\""
rounded:
  control: "6px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "16": "64px"
components:
  button-primary:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.base}"
    rounded: "{rounded.control}"
    padding: "8px 24px"
  button-primary-hover:
    backgroundColor: "{colors.signal-pressed}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 24px"
  button-danger:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    rounded: "{rounded.control}"
    padding: "8px 24px"
  button-disabled:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink-disabled}"
  button-sm:
    padding: "8px 12px"
  field:
    backgroundColor: "{colors.base}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  field-filter:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "40px"
  tab:
    textColor: "{colors.ink-muted}"
    padding: "8px 16px"
  tab-active:
    textColor: "{colors.signal}"
  nav-item:
    textColor: "{colors.ink-muted}"
    padding: "12px 16px"
  nav-item-active:
    textColor: "{colors.signal}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "16px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "24px"
  modal:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.control}"
    padding: "24px"
    width: "448px"
  badge:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.micro}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-move:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
  timestamp:
    textColor: "{colors.ink-muted}"
    typography: "{typography.timestamp}"
    width: "48px"
  timestamp-playing:
    textColor: "{colors.signal}"
  language-switcher:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.small}"
    rounded: "{rounded.control}"
  language-switcher-active:
    textColor: "{colors.ink}"
---

# Design System: Dance Move Library

## Overview

**Creative North Star: "The Studio After Hours"**

The library looks like the dance studio with the main lights off. The room is a warm dark brown, close to black but never cold, and one amber lamp is left on over whatever matters right now: the button that does the job, the tab you are on, the filter you applied, the move playing in the video. Everything else sits quietly in the dark at low contrast until it is needed.

Components are precise and quiet. Surfaces are flat, separated by hairline borders and three close tones of warm brown rather than by shadow. Each screen has one filled control at most. There is no decoration: no gradients, no glow, no illustration, no imagery beyond the YouTube thumbnails themselves. The grid is Swiss in spirit: one typeface, hierarchy carried by size and weight, generous gaps, and numbers set in tabular figures so they line up like a rehearsal schedule.

The density is moderate. Students mostly read the library on a phone propped up in a practice room, so the type stays at a readable 15px body size, controls stand about 40px tall, and the screen keeps its dark ground so it does not glare across the room.

**Key Characteristics:**
- Warm near-black base with two lifted tones, all on the same brown hue.
- One accent, Stage-Light Amber, limited to five roles and filled only on the primary action.
- Selection shown as a 2px amber rule with an amber label, never as a filled pill.
- Flat surfaces with 1px hairline borders; shadow only on things that float.
- One 6px radius for every control and container except the edge-to-edge portrait player; fully round only for badges and counts.
- One self-hosted typeface, Archivo Variable, at four weights.
- Tabular figures wherever numbers line up: timestamps and counts first of all.
- Three motion durations on one easing; reduced motion drops movement and keeps fades.

## Colors

A warm brown-black ramp lit by a single amber, with green and red held back for status.

### Primary
- **Stage-Light Amber** (#FFB020): The lamp left on. It fills the primary action and nothing else, and it draws the 2px rule and label colour of every selected tab, nav item and speed, the Loop move toggle while on, the border of an applied filter, the playing Move's rail marker, timestamp and name, and the 2px focus ring on every focusable element.
- **Gel-Dimmed Amber** (#E09200): The primary action's hover and pressed fill. It never appears at rest.

### Neutral
- **Lights-Off Umber** (#12100E): The page ground set on the body, the inside of form fields and read-only fields, and the text colour on the amber primary button.
- **Sprung Floor** (#1A1714): Panels, cards, the header, the filter bar, the footer, the admin sidebar, and the fill of secondary and danger buttons.
- **Barre Walnut** (#211D19): Things that sit above the floor: modals, dropdown menus, toasts, badges, the filter bar's fields, the language switcher, and the hover fill on icon buttons and sidebar items. Disabled buttons also fall back to it.
- **Spike-Tape Line** (#332D26): Every hairline border and divider, the inactive tab rows' baseline, the default border of buttons and fields, and the brief flash on a time field that Now has just filled.
- **Rosin Haze** (#2A241F): Skeleton bars and blocks while content loads.
- **Warm Chalk** (#EDEAE6): Primary text and headings, including move names.
- **Worn Canvas** (#A9A29A): Secondary text, labels, metadata lines, inactive tabs and nav items, and table headers.
- **Unlit Mirror** (#736C64): Text on disabled buttons only.

### Status
- **Cue-Light Green** (#4ADE80): Success only: the approved status badge (on a 15% tint of itself), success toasts and the add video form's duration confirmation.
- **Exit-Sign Red** (#F2635B): Destructive and error only: the danger button's border and label, destructive menu items and icon buttons (with a 10% tint on hover), the rejected status badge and needs-fix badge (15% tint), error text and error toasts.
- **Blackout** (#000): Only for scrims and the video letterbox: the modal scrim at 60% opacity and the frame behind the YouTube player.

### Named Rules
**The One Lamp Rule.** Stage-Light Amber has five roles and no others: the active or selected state, the filter currently applied, the Move playing now, the primary action, and the focus ring. If a new use is none of these, it does not get amber.

**The Single Fill Rule.** Only the primary action is filled with amber, one per screen. Every other selected state is a 2px amber rule against the hairline with the label in amber.

**The Bordered Delete Rule.** A destructive control is an Exit-Sign Red border and label on Sprung Floor, never a red fill. A filled red control reads as the main action of its surface, and a delete never is; the confirming modal already scopes it.

## Typography

**Display Font:** Archivo Variable (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Archivo Variable (with ui-sans-serif, system-ui, sans-serif)

**Character:** One grotesque at several weights does all the work, in the Swiss manner: size and weight set the hierarchy, and no second family is needed. Archivo is self-hosted from the Fontsource package, so no font request leaves the site.

### Hierarchy
- **Display** (700, 2rem, 1.1): The one page title: the library's heading and the video title on the player page (both H1 below 1024px), the admin view titles, the sign-in heading, the not-found heading and the legal page titles.
- **H1** (700, 1.5rem, 1.2): The product name in the header, which takes the H2 size below 1024px so it fits beside the header buttons, the library's heading and the video title below 1024px, and the years beside the event cards from 1024px.
- **H2** (600, 1.25rem, 1.3): Card titles (clamped to two lines), the heading of an event's other videos, the years above the event cards below 1024px, modal titles and empty-state headings.
- **H3** (600, 1rem, 1.4): Panel headings such as the Moves list heading and form section titles.
- **Body** (400, 0.9375rem, 1.5): Default text for descriptions and field values. Move names and buttons use it too; buttons use this size at 600.
- **Small** (400, 0.8125rem, 1.4): Metadata lines and labels. Tabs, nav items and menu items use it, as do toasts and small buttons. Tabs and nav labels use it at 600, form labels at 500.
- **Micro** (500, 0.75rem, 1.3): Filter labels, badges, table headers, the user's email in the phone account menu, the footer and the version line.
- **Timestamp** (400, 0.8125rem, 1.4, tabular figures): Move timestamps; 600 when the Move is playing.

### Named Rules
**The One Face Rule.** Archivo Variable is the only typeface, loaded from the app bundle. Do not add a display or mono family, and do not fetch fonts from a third-party host.

**The Tabular Clock Rule.** Every number read in a column or against its neighbour sets in tabular figures: timestamps, durations, dates, counts in filter options and badges, page numbers, playback speeds, the loop range and the version line.

**The Preference Is Not a State Rule.** The language switcher marks the current locale by weight alone (Warm Chalk at 600 against Worn Canvas), never with amber, because choosing a language is a preference, not a selection the screen depends on.

## Layout

Spacing follows Tailwind's 4px step, and the steps in use are 4, 8, 12, 16, 24, 32 and 64px. Gaps between cards and between major columns are 32px; gaps inside cards and between form controls are 8 to 16px; panels pad 24px; cards pad 16px.

There are four container roles. The wide container (max 1536px, centred, 16px side gutters growing to 24px from 768px) holds the header, filter bar, library grid, admin dashboard, footer and the video page. On the video page it also stops from 1024px where the player would grow taller than the screen leaves room for. The reading container (960px) holds the admin forms; the users and audit tables and the statistics drop it and use the full admin column. The narrow container (720px) holds the About page, the privacy policy and the terms, whose paragraphs stop at about 65 characters. The dialog container (`--container-dialog`, 28rem or 448px) holds the confirm modals and the toast column.

The library page has, from the top, the filter bar, a row with the tabs Events and Classes, the heading, and the cards. The tabs keep their own width at the left, so on an admin's phone they do not read as a second copy of the Library and Admin row above the filters, whose tabs fill the width. The heading names what is on the page: Events, Classes, the event, the class level, Results or All videos. Lists of videos have their number of videos under it, and an event has a link back to all events above it. A filter covers the whole library, so results and all videos mark no tab, an event marks Events and a class level marks Classes.

The event cards are a timeline by year, newest first, with the events that have no date last. From 1024px the year and its counts stand in a 9rem column at the left of its cards and stay in sight while the section scrolls. A hairline between that column and the cards runs through every year, and a 2px Worn Canvas rule beside the year lies on it, so the rule moves down the hairline with the page. Below 1024px the year is a heading above its cards with the counts at its right. With two years or more, a row of small secondary buttons beside the page's heading jumps to each year: the page scrolls to the top of its section, at once under reduced motion, and the focus goes to the year. The row scrolls sideways when it does not fit.

The library grid runs one column on phones, two from 640px, three from 1024px and four from 1280px. The filter bar is two columns below 1024px and six from there, with every field bottom-aligned, in the order search, Dance, Category, Move, Sort. The event cards have no Sort, and its place stays empty so no field moves. In Category, the events come before the class levels. Search spans both columns on phones and two of the six on a computer. Below 1024px only search and Dance show, under each other on phones and side by side from 640px; a secondary "More filters" button, with the number of hidden filters in use, opens Category, Move and Sort in the 2-column grid (they fade in over 180ms and close at once) and reads "Fewer filters" while they are open. Clear filters shows only while the search, a filter or the sort differs from its default: beside that button below 1024px, and from 1024px as a micro text button on the line of the labels, at the right edge, so it takes no row and moves no field. The video page stacks on phones with the moves panel directly under the player, and from 1024px splits into a player column that takes the rest of the width (the player, then the title panel) and a 22rem moves panel. The moves panel holds, from the top, its heading, the playback speeds on one row, Loop move with its range, and the rail 16px below. For an admin the heading's Edit and Delete show only their icons from 1024px, with their names as tooltips, so the heading keeps to one line. While a video is edited, that panel is at most as tall as the tallest player: the form scrolls between its heading and a footer with Cancel and Save, and the panel stays on screen while the page scrolls. Below 1024px in portrait the player sticks to the top while its moves and title scroll, and leaves with them before the other videos; in landscape it is centred and capped to the screen height, with less space above it, and a tap on a move scrolls back to it. Below both columns, 32px further down, a video of an event has the event's other videos: an H2 heading, then the library's own cards and grid, newest first. The section is absent when the video is the only one of its event, and while the video is edited. When the event has more videos than one page of the list, a secondary button under the cards leads to all of them. The admin dashboard puts its views in a scrolling tab row above the content on phones and tablets and in a 256px sidebar beside the content from 1024px. Below 1024px the header is one row: the product name, the Add video button and an account menu (a person icon) that holds the user's name and email, the language switcher and sign out. Admins get a second row with the library and admin tabs at half width each. From 1024px the header shows the user's name (the email is its tooltip), the tabs, the language switcher and sign out.

## Elevation & Depth

The system is flat. Depth comes from tone, not shadow: Lights-Off Umber is the floor, Sprung Floor holds panels and bars one step up, and Barre Walnut holds anything that sits above them. Every surface edge is a 1px Spike-Tape Line. A single shadow exists, and it belongs only to elements that float over the page: dropdown menus, modal panels and toasts. Modals also sit on a 60% Blackout scrim with a small background blur.

### Shadow Vocabulary
- **Overlay** (`box-shadow: 0 8px 24px rgb(0 0 0 / 0.45)`): Dropdown menus, modal panels and toasts.
- **Tab-row rule** (`box-shadow: inset 0 -1px 0 var(--color-hairline)`): Not depth. It paints the hairline baseline inside a scrolling tab row so the active tab's amber rule sits on it without overflowing. Turned to the left edge (`inset 1px 0 0`), it rules off the users table's pinned actions column.

### Named Rules
**The Flat Floor Rule.** Cards and panels stay shadowless, and so do buttons and fields, at rest and on hover. A hover changes a border or a fill, never an elevation. The overlay shadow belongs to floating menus, modal panels and toasts only.

## Shapes

One gently squared corner (6px) is used on every control and container: buttons, fields, cards, panels, modals, menus, toasts and skeleton bars, with checkboxes and video frames too. Fully round shapes are kept for badges: move chips, event and class level chips, user status, usage counts and the pending-users count in the sidebar and on the header's admin tab. Borders are 1px hairlines everywhere, with two exceptions: the 2px amber rule that marks a selected tab, nav item or the playing Move (on the bottom edge for tabs, the left edge for the sidebar and the move rail), and the 2px amber focus outline offset by 2px (drawn 2px inside instead where a scrolling row would clip it: the phone admin tabs and the rail's rows from 1024px). Thumbnails and the player are cropped to 16:9 inside their container's radius, except that below 1024px in portrait the player runs edge to edge with square corners.

### Named Rules
**The One Radius Rule.** A control or container uses the 6px radius and nothing else. A fully round shape is allowed only on a badge or a count. The one square corner is the player frame below 1024px in portrait, which runs edge to edge. A mismatched radius is the first sign of off-system work.

## Components

Every component is precise and quiet: hairline borders, flat fills, one filled primary per screen, no ornament. State changes and exits take 120ms; surfaces entering the screen (modals, menus, toasts, the library grid, the moves list, the More filters fields) fade in over 180ms. Layout and page changes take 320ms: the rail marker fades in and slides to the playing Move, and opening a video from any card, of an event or of a video, morphs its thumbnail into the player frame while the rest of the page cross-fades. From the other videos below a player, the old frame only fades. Back to library cross-fades, and like the browser's Back it returns to the place the library was left at, with the focus on the card that was opened. All three use one easing, `cubic-bezier(.2, 0, 0, 1)`. Under `prefers-reduced-motion` nothing moves: the marker and the toast stop sliding, the rail stops scrolling smoothly and the thumbnail cross-fades into the frame without travelling, while fades and colour changes keep their durations.

**The Three Tempos Rule.** Motion uses one of three durations on the shared easing: state (120ms) for colour, fill and border changes and for every exit; entrance (180ms) for surfaces that fade in; layout (320ms) for movement that explains a layout or page change (the rail marker and the card-to-player morph) and for the rail marker's fade-in. Movement stops under reduced motion; fades and colour changes keep their durations. The button spinner is the one movement that keeps running, because a loading indicator that does not move says nothing.

### Buttons
- **Shape:** Gently squared corners (6px).
- **Primary:** Stage-Light Amber fill with Lights-Off Umber text at 600 weight, 8px by 24px padding at body size. One per screen: the save, add or confirm action.
- **Hover / Focus:** The primary fill drops to Gel-Dimmed Amber. Secondary buttons keep their fill and lift their border from Spike-Tape Line to Worn Canvas, never to amber. Focus shows the global 2px amber outline at 2px offset.
- **Secondary:** Sprung Floor fill, Spike-Tape Line border, Warm Chalk label. Used for cancel and close, for edit and reset, for pagination, for the Add video button in the header and for the Now buttons that take a move's time from the player. Now flashes the time field it fills with Spike-Tape Line, fading back to the field's fill over 180ms.
- **Danger:** Sprung Floor fill, Exit-Sign Red border and label, with a 10% red tint on hover. Used for delete, inside or opening a confirming modal.
- **Small size:** 8px by 12px padding at small size, used in toolbars and panel headers and for pagination.
- **Touch size:** Below 1024px, on phones and tablets, every button, field, tab, menu item and sort header stands at least 44px tall.
- **Disabled / Pending:** Barre Walnut fill, Unlit Mirror text, hairline border. A pending button shows a 16px spinner in place of its icon.
- **Icon buttons:** 8px padding, Worn Canvas icon, Warm Chalk with a Barre Walnut fill on hover; destructive ones are Exit-Sign Red with a 10% tint. Below 1024px they take 12px and stand 44px tall. In a row of actions the delete comes last, 16px further out than the others.

### Chips
- **Style:** Fully round, 4px by 12px padding, micro text on Barre Walnut. Move chips and the dances of an event use Warm Chalk text; event and class level chips use Worn Canvas, as do count chips. The event comes before the class level.
- **State:** Status chips tint by meaning: approved is Cue-Light Green on a 15% green tint; rejected and needs-fix are Exit-Sign Red on a 15% red tint; pending stays neutral. Chips are labels, not controls.

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** Sprung Floor; the thumbnail well is Lights-Off Umber, and a missing thumbnail shows Barre Walnut with a warning icon.
- **Shadow Strategy:** None (see Elevation & Depth).
- **Border:** 1px Spike-Tape Line. The card is an article whose title link stretches over the whole card, so the card opens the video while the heading, metadata and chips are read as text; its border lifts to Worn Canvas on hover, and the card takes the amber focus ring when the link has focus.
- **Internal Padding:** 16px on video cards with 8px between the title, the tabular metadata line, the description and the move chips (at most four, then a Worn Canvas "+N more" chip); on event cards 8px between the name, a line with the month, the year and the number of videos, and the dances (at most four, then "+N more"); 24px on panels such as the player info, the moves panel and the admin forms.
- **Event card:** The same surface, border, hover, focus ring and grid as a video card, from the same classes in `src/components/video-card.tsx`. Its picture is that of the event's newest video that has one, and the card opens that video. When no video has a picture, it shows a Worn Canvas calendar icon on Barre Walnut and opens the newest.
- **Loading:** Skeletons copy the card's exact layout in Rosin Haze bars with the 6px radius.

### Inputs / Fields
- **Style:** Form fields are Lights-Off Umber with a hairline border, 6px radius, 8px by 16px padding and body text, with a small 500-weight Worn Canvas label above; 40px tall, and 44px below 1024px. Filter bar fields are Barre Walnut, 40px tall (44px below 1024px), with micro labels; the search field carries a Worn Canvas magnifier inset 12px from the left. Read-only fields are Lights-Off Umber with Worn Canvas small text.
- **Focus:** The global 2px amber outline at 2px offset; the border does not change.
- **Applied filter:** While a filter differs from its default, its border turns Stage-Light Amber. This is the applied-filter role of the One Lamp Rule.
- **Error / Disabled:** Errors appear as small Exit-Sign Red text under the field or below the form, not as a red field border. Checkboxes use the native control tinted amber.
- **Name in use:** In the video form, a new name that equals a stored one in other capitals is not an error. A small Worn Canvas line under the field says that the stored name is in use and that the video gets it.
- **Counts in selects:** Facet counts stay inside the native option text, and the select uses tabular figures so they align.

### Navigation
- **Header:** Sprung Floor bar with a hairline bottom, the product name at H1 size on the left (H2 below 1024px, so it fits beside the header buttons); the name dims to Worn Canvas on hover.
- **Tabs:** Small 600-weight labels with 8px by 16px padding over a 2px bottom rule, 44px tall below 1024px. Inactive tabs are Worn Canvas with a transparent rule and brighten to Warm Chalk on hover; the active tab turns both rule and label amber. The look is written once, in `src/components/ui/looks.ts`. The same treatment serves the library and admin switch in the header, the Events and Classes tabs of the library, the admin view tabs, the playback speed row (five equal columns, at most 24rem wide, with the decimal mark of the language), the Loop move toggle and, below 1024px, the admin navigation. The Loop move toggle sits under the speeds and replays the playing Move up to the next one, with the range beside it in small Worn Canvas tabular figures; tapping another row loops that Move instead. Switched on before the first Move, it shows and loops the first. It is hidden for videos without Moves and while editing; the speeds always stay.
- **Admin sidebar:** A Sprung Floor panel with a hairline border and 8px padding holding full-width items: icon, small label and an optional round pending count. Items carry a 2px left rule. Inactive items are Worn Canvas and take a Barre Walnut fill on hover; the active item has an amber rule, amber label and 600 weight, and is marked as the current page. From 1024px it is a 256px column; below it, the same links become a horizontally scrolling tab row with the tab treatment and no icons, the pending count kept, and the current view scrolled into sight.
- **Language switcher:** Two small labels, PT then EN, in a Barre Walnut capsule with a hairline divider. Each is a toggle button marked pressed and tagged with its language. The current locale is Warm Chalk at 600; the other is Worn Canvas.
- **Pagination:** Small secondary buttons for previous and next with one per page number between them, in tabular figures, at least 44px tall and wide below 1024px. The current page is not a button: it takes the active tab treatment, an amber label over a 2px amber rule, marked `aria-current="page"`.

### Modals and Menus
- **Modal:** A Barre Walnut panel in the dialog container (up to 448px), 24px padding, hairline border, overlay shadow, over a 60% Blackout scrim with a small blur. An H2 title, body text in Worn Canvas, and a right-aligned secondary cancel beside the confirm, which is primary or danger depending on the action. Enter confirms. While the request runs the confirm shows its spinner and nothing closes the modal; when the request fails, the modal stays with what was typed and says why in small Exit-Sign Red. Renaming starts from the current name, selected. When the new name is in use, spelled exactly the same, a body line in Warm Chalk under the field says that the two become one, with the warning of Merge below it, and the confirm stays enabled. A delete that takes videos with it, such as a dance still in use, or that makes videos public, asks for the name to be typed and keeps the confirm disabled until it matches, says how many videos go, and offers the safer action (Merge) as a small secondary button. Merging starts with nothing chosen. Approving an account opens its access dialog. When what opened a modal is gone once it closes, the focus goes to the page heading.
- **Dropdown menu:** Opened from a vertical-dots icon button for row actions, or from a person icon for the phone account menu, which shows the user's name, email and the language switcher above its items. A Barre Walnut list at least 160px wide with a hairline border, overlay shadow and 4px vertical padding, placed from its trigger: it opens upward when there is no room below, and the page behind does not scroll while a row menu is open. It fades out in 120ms. Items are small text with 8px by 12px padding, 44px tall below 1024px, and a Sprung Floor hover; destructive items are Exit-Sign Red.
- **Toast:** Bottom-right in the dialog container (up to 448px), Barre Walnut with a hairline border and overlay shadow. A status-coloured icon, small Warm Chalk text and a close button. It fades in over 180ms and on exit fades and slides out to the right in 120ms; under reduced motion it only fades. An error stays 10 seconds and the others 4; pointing at the column holds them, and a swipe to the right closes one.

### States
- **Nothing here:** A panel with 32px padding, an H2 title and one Worn Canvas sentence. A library without events (which leads to the classes), an empty library, a filter that finds nothing and a page or video that does not exist each say their own thing, with the one action that helps.
- **Could not load:** The same panel, with the reason and a secondary Try again button. It is for a library that did not answer, never for something that is not there.
- **Player missing:** Over the video frame, a Barre Walnut fill with one line and a small secondary link to YouTube.

### Tables
- **Style:** Full-width rows divided by 1px hairlines, 8px by 16px cell padding, micro 500-weight Worn Canvas headers. Rows take a half-strength Barre Walnut fill on hover. Sortable headers are buttons that brighten to Warm Chalk. Below 1024px, where the users table scrolls sideways, its actions column is pinned to the right edge on Sprung Floor with a hairline on its left. Below 768px the email moves under the name in the users table, and the person under the time in the audit log (from 768px the time, to the minute, and the name each keep to one line), so the part that matters needs no sideways scroll. The tables of the statistics hold names and numbers: their numbers are right-aligned in tabular figures, and below 768px their cells have 8px at the sides instead of 16px. There the last visit moves under the person's name.
- **Busy row:** While an account is being approved, a small pending button without a label stands before the three dots of its row. The row menus keep to the right edge, so no other row moves, and the dots stay, because the focus goes back to them when the menu closes.

### Statistics
- **Totals:** Three numbers in a row at H1 size in Warm Chalk, each with its small Worn Canvas label under it.
- **Bar chart:** One bar for each day or month, in Worn Canvas on Sprung Floor, square, three quarters of its column wide and at most 24px. Data is none of amber's five roles. A hairline marks 0 and another the highest value, both numbers in micro tabular figures at the left, and the first and last date stand under the ends. Any more than that would not fit 30 bars on a phone.
- **Reading a bar:** One small line above the bars says the date, the views and the visits of the bar under the pointer or finger, which turns Warm Chalk. Before that it reads the highest one. The whole column answers, and nothing floats over the chart.
- **Without a pointer:** A text button under the chart opens a table with the same numbers. The bars themselves are hidden from screen readers and take no focus.
- **Period:** The tab treatment, under the text and above everything it changes. What it does not change, the most active people, has a panel of its own.

### Move Timestamp Rail
The signature of the system. The moves panel lists each Move as one row: a 48px right-aligned timestamp in tabular figures, then the move name, with a hairline between rows. The timestamps align into a single column like a cue sheet. The whole row is one button with 12px of vertical padding that seeks the video to the Move; at the end of the row, a link icon button copies the address of the video at that second and a magnifier opens the library filtered by that Move. A long name wraps rather than being cut. While the video plays, the rail reads the clock once a second (four times a second while a Move loops) and lights the Move being taught now: its timestamp and name turn Stage-Light Amber at 600 weight, and the row is marked as current for screen readers. Every other row stays Worn Canvas and Warm Chalk. A 2px Stage-Light Amber rule on the list's left edge marks the playing row: it fades in when the first Move lights and slides to each new playing row, both over 320ms, whether the clock moved on or a row was tapped, and under reduced motion it jumps there instead. On a phone the list grows with its rows, and the page never scrolls by itself, with one exception: in landscape below 1024px, where the player fills the screen and cannot stay in sight, a tap on a move brings the player to the top, smoothly unless reduced motion is set; from 1024px the list scrolls inside the panel at up to 60% of the screen height and brings the playing row into view, smoothly unless reduced motion is set.

## Do's and Don'ts

### Do:
- **Do** build every surface from the warm ramp: Lights-Off Umber for the page and fields, Sprung Floor for panels and cards, plus the header and filter bars; Barre Walnut for overlays and chips, and for hover fills.
- **Do** mark a selected tab, nav item, speed, the Loop move toggle while on, or the playing Move with a 2px Stage-Light Amber rule and an amber label against the hairline.
- **Do** turn a filter's border amber while it is applied, and back to the hairline when it is reset.
- **Do** set every timestamp, duration, date, count or page number in tabular figures.
- **Do** give every control and container except the edge-to-edge portrait player the 6px radius, skeleton bars included, and keep the fully round shape for badges and counts.
- **Do** route every transition through the 120ms state, 180ms entrance or 320ms layout duration on `cubic-bezier(.2, 0, 0, 1)`, and gate any movement on `motion-safe` so reduced motion keeps only fades and colour changes.
- **Do** use palette tokens only; a colour class outside the palette compiles to nothing.

### Don't:
- **Don't** fill anything with amber except the primary action, and don't put two filled primaries on one screen.
- **Don't** fill a destructive control with red; use the bordered danger button and confirm in a modal.
- **Don't** use amber for a preference: the language switcher marks the current locale by weight alone.
- **Don't** use amber for a hover. Secondary buttons, video cards and the sign-in button lift their border to Worn Canvas; only the primary fill darkens to Gel-Dimmed Amber.
- **Don't** add a second typeface or load fonts from a third-party host.
- **Don't** put a shadow on a card, panel, button or field; the overlay shadow is for floating menus, modal panels and toasts.
- **Don't** mix radii, or add gradients, glows, textures or decorative images.
- **Don't** add an animation outside the three durations, or movement that runs under reduced motion; the button spinner is the only exemption.
