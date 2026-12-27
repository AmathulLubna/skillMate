---
name: SkillMate AI
description: An illustrated mountain field guide for students choosing what to practice next.
colors:
  blue: "#264bdf"
  deep: "#1939be"
  pale: "#ebf1ff"
  marker: "#ff7925"
  ink: "#101f40"
  sub: "#495970"
  line: "#dbe2ef"
  faint: "#f5f8fe"
  paper: "#ffffff"
  green: "#08705b"
  amber: "#965008"
  red: "#ad3227"
typography:
  display:
    fontFamily: "DM, Arial, sans-serif"
    fontSize: "clamp(3.5rem, 5.25vw, 5.5rem)"
    fontWeight: 740
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  emphasis:
    fontFamily: "Source, Georgia, serif"
    fontSize: "1.1em"
    fontWeight: 560
    lineHeight: 1.04
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "DM, Arial, sans-serif"
    fontSize: "2.625rem"
    fontWeight: 730
    lineHeight: 1.16
    letterSpacing: "-0.035em"
  body:
    fontFamily: "DM, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "DM, Arial, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 620
    lineHeight: 1.25
    letterSpacing: "-0.012em"
rounded:
  control: "10px"
  surface: "16px"
  dialog: "18px"
spacing:
  field: "10px"
  actions: "14px"
  paths: "22px"
  sheet: "32px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 20px"
  button-plain:
    textColor: "{colors.blue}"
    typography: "{typography.label}"
  navigation:
    typography: "{typography.label}"
  input-text:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "13px 15px"
  choice-selected:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.deep}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
  sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.surface}"
    padding: "{spacing.sheet}"
  answer:
    rounded: "11px"
    padding: "13px 17px"
---

# SkillMate AI design system

## Overview

**Creative North Star: "An illustrated mountain field guide"**

The summit and its winding trail introduce the assessment. The ice axe, backpack and folded map help students recognize the same choice again during setup.

Once a check starts, the question takes priority. The report follows a student's answer through the reasoning to a specific exercise.

**Key Characteristics:**

- Painted alpine scenery with a single moving trail marker.
- Dark type on white, with cobalt for actions and orientation.
- Expandable evidence beside each concept score.

## Colors

Use the matching CSS variables in `frontend/src/index.css`. Cobalt `blue` marks the primary action and current step. Use `deep` on hover and `pale` behind selected controls. Orange `marker` belongs to the illustrated route.

Keep headings in `ink`, supporting text in `sub` and rules in `line`. Use `faint` for settings and notes. Pair green confirmations, amber flags and red errors with text or an icon.

## Typography

The bundled fonts use the aliases `DM` for DM Sans and `Source` for Source Serif 4. Reserve the blue italic serif for the second line of the opening headline. Use tabular numerals for timers and scores. Preserve indentation in scrollable Consolas code blocks.

## Layout

Center content at 86% width up to 1220px. At 1150px and below, use 90%. Limit guides to 790px, setup and history to 1090px, questions to 1080px and reports to 1040px.

At 760px and below, place the panorama below the actions, stack the three paths and setup columns, and move the question map into a dialog. Keep **My progress** visible beside the menu.

## Elevation & Depth

In `components/Trail.tsx`, the distant peak, valley and foreground ridge move at different rates as the page scrolls. Keep the SVG and distant peak on the same 1942 × 809 canvas so the white trace follows the switchbacks. The orange marker climbs once in 4.1 seconds. Reduced motion leaves the illustrated route still and visible.

Use thin borders to separate surfaces. Reserve shadows for primary actions, the open mobile menu and dialogs.

## Shapes

Use softly rounded controls within wider sheets. Separate repeated concepts and attempts with horizontal rules. Keep illustrations clear of text and crop only the scenery.

## Components

- **Actions and focus.** Use a solid button for the next step and an outlined button for an alternative. Standard buttons are at least 48px high. Keep the 3px keyboard focus outline with a 4px offset.
- **Path links.** Make each illustration and its text a single link. Pair skill with ice blue, role with peach and résumé with mint.
- **Setup.** Label AI, local adaptive and fixed quick checks distinctly. Show where résumé text goes before the student submits it. Use pressed states for choices.
- **Assessment.** Keep the question count, flag and save action available. Use native radios or checkboxes with full-row labels. Show the active number, answered questions and flags in the map.
- **Report.** Pair the weighted score with coverage. Open a concept to show the original answer, explanation and suggested exercise. Offer radar only for three or more scored concepts. Keep a keyboard-accessible list.
- **History.** Keep resume and report links next to the dated attempt. Offer a retry if connected history fails and confirm deletion in a dialog.

## Do's and Don'ts

- Do distinguish skipped questions and untested concepts from incorrect answers.
- Do label a single response as an early signal.
- Don't present a practice score as certification.
- Don't require animation, hover or color alone to understand a result.
