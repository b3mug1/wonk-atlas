# Atlas UX audit

Scope includes the welcome screen, profile switching, the short check, Domino, the study route and its calendar, the teacher report, and Repair One Mistake. Findings below are based on the implementation and earlier production walkthroughs.

| Priority | Finding | How to reproduce | Expected behavior |
| --- | --- | --- | --- |
| High | Clearing progress from one profile clears progress for every profile in the browser. | Pass a step under two profiles, then use the reset button on the home screen for one of them. | Clear the selected profile's passed steps and study-day marker. Preserve other profiles and existing exam dates. |
| High | Starting a fresh Domino check silently clears the existing “This is me” passed steps. | Pass a step in “This is me”, start Domino, then return to the original goal. | Start the Domino check without prefilled answers and preserve saved study progress. |
| High | “I don't know” appears as a wrong answer in the teacher report. | Skip a diagnostic or repeat question, open the report, then open its shared link. | Report the question as unanswered in both views. The recommendation may still suggest reviewing that topic. |
| Medium | A repeat attempt can erase the original diagnostic answer from the teacher report. | Answer a diagnostic question incorrectly, repeat the same topic, and open the report. | Keep both events so the teacher can see what changed. |
| Medium | The teacher report says “Checked with one question” even when the list contains several attempts at the same topic. | Fail a repeat question and then pass it. Open the report. | Use a heading that covers answers and repeat attempts. |
| Medium | Route feedback says to return tomorrow even though the next check is available immediately. A failed repeat says to watch a video even when the topic has no video. | Pass one of several steps with no exam date. On another route, fail a repeat on a topic without a video. | Name the next step without implying a lockout. Let the calendar show the suggested dates. Point to the topic explanation, which is available in the route. |

## Fixes and verification

All six findings in the table are fixed in the deployed build. Tests cover clearing one profile, starting Domino without deleting progress, retaining skipped and incorrect attempts, loading a version 1 report, and opening the next study step immediately. Existing report links remain readable. Reports created before this change retain the answer information originally encoded in them.

In the browser, the local build showed five diagnostic skips and a repeat skip as unanswered in the same teacher report. The full test suite passed (204 tests), along with the production build and lint. The correct-first-attempt flow in Repair One Mistake and the Domino text fallback were already confirmed in production and remain covered by the suite.

Production verification showed five diagnostic skips as unanswered on the deployment's alternate host. A test shared report on the primary host showed the same label. On the alternate host, clearing a test step in “This is me” left Amir's test step intact after a reload.

## Open validation

Classroom usefulness and the quality of authored questions and Kazakh phrasing still need review with students and teachers. Automated checks cover product behavior, and classroom feedback would answer whether students understand why the route starts where it does.
