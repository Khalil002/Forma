# Forma: Interactive prototype

The prototype links the [wireframes](wireframes.md) into clickable flows so the navigation, the order of steps
and the confirmation points can be tried before any app code exists. It is a single self-contained HTML file with
no external dependencies: [prototype/index.html](prototype/index.html).

## How to open it

- Locally: open `docs/07-ui-ux/prototype/index.html` in any current browser (double-click works; it loads the
  SVGs from `../wireframes/` with relative paths).
- Online: serve the `docs/` folder with GitHub Pages or any static file server. GitHub's file viewer shows the
  HTML source rather than running it.

## How it is assembled

1. **Screens.** Each wireframe SVG is one prototype screen. A screen table in the page maps the file name to its
   ID (`SCR-xx`), title, size (360 × 800 phone, 1280 × 800 web) and its annotation anchor in
   [wireframes.md](wireframes.md).
2. **Hotspots.** Each screen has a list of rectangles in the SVG's own coordinates (`x`, `y`, `w`, `h`), a
   target and a label. The page converts them to percentages, so hotspots stay aligned at any display size. The
   rectangles are taken from the same coordinates used to draw the wireframes, so a button and its hotspot
   always match. Hotspots are real `<button>` elements with the label as their accessible name, so the
   prototype works with a keyboard and a screen reader.
3. **Dialogs.** A target of the form `dlg:DLG-xx` opens an HTML dialog over the phone instead of navigating. The
   prototype includes DLG-01 (skip) and DLG-02 (finish) because they sit on the main path; each dialog's
   buttons lead back or onward.
4. **History.** The page keeps a back stack; "Back" or the Backspace key returns to the previous screen, as the
   Android back button would.
5. **Flows.** The left panel lists the flows from [user-flows.md](user-flows.md). Choosing one jumps to its first
   screen and shows its steps, highlighting the current one, so a tester can follow a scripted path.
6. **Discoverability.** Clicking anywhere that is not a hotspot briefly highlights all hotspots; "Show hotspots"
   (or the H key) keeps them visible.

## Clickable flow order

| Flow | Path through the prototype | Interactions to try |
|---|---|---|
| F1 Onboarding | SCR-01 → SCR-02 → SCR-03 → SCR-10 | Create account, submit, "I've verified" |
| F2 First program | SCR-20 → SCR-22 → SCR-23 → SCR-24 → SCR-23 | New program, guide Next, open Bench press, back; "Add exercise" opens the library in picker mode |
| F3 Log a workout | SCR-10 → SCR-40 → SCR-41 → SCR-40 → DLG-02 → SCR-43 | Start workout, expand the docked timer, Skip rest, Finish and confirm |
| F5 Finish | SCR-40 → DLG-02 → SCR-43 → SCR-10 | Finish, confirm, Done |
| F6 Skip | SCR-10 → DLG-01 → SCR-10 | Skip, then Cancel or Skip workout |
| F7 Edit history | SCR-50 → SCR-51 → SCR-50 | Open Push A, Save or Cancel |
| F8 Library and records | SCR-30 → SCR-31 → SCR-51 | Open Bench press, tap a record tile to open its workout |
| F10 Settings | SCR-60 | Tab bar navigation between all five tabs |
| R3 Web | WSCR-03 | Static view of the desktop layout |

The tab bar is clickable on every screen that has one, so testers can also explore freely.

## Simplifications

The prototype shows layout and navigation only. Values cannot be typed, sets cannot be ticked, and screens
without a wireframe (sign in, sheets other than the rest timer, most dialogs) are reached only through their
parent screen's annotations. Signing in from the welcome screen jumps straight to Today. The high-fidelity
[mockups](mockups.md) show the visual style but are not linked into the prototype.

## Using it for a usability check

NFR-16 asks for a usability test with three lifters. The prototype supports an early, lightweight version of it:

1. Ask each lifter to complete F3 ("start your next workout, rest, and finish") without help, then F6 and F7.
2. Note wrong taps (the page's flash of hotspots shows where they expected an action), hesitations longer than a
   few seconds, and questions about wording.
3. Repeat the test on the built app in R1 with the real one-tap set completion, and record the results against
   NFR-16.
