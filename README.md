# Criciq — Cricket Scoring & Match Analytics

Criciq is a responsive, offline-capable cricket scoring app. It uses a dedicated ball-by-ball engine as the single source of truth for the innings score, batting card, bowling figures and match result.

## Live app
Once the GitHub Pages deployment completes: https://suneel-gh.github.io/Criciq/

## Features
- Pre-match setup for match/series name, teams, player rosters, overs and innings format.
- Toss winner and bat/field decision determine the first innings.
- Simple live scorer with 0, 1, 2, 3, 4, 6, wicket, wide and no-ball controls.
- Colour-coded scoring: blue 4, green 6 and red wicket.
- Opening batter/bowler selection and focused popups only when a wicket or over change requires a selection.
- Dismissed batters are removed from future selection lists; bowlers cannot bowl consecutive overs.
- Dismissal recording: bowled, caught, LBW, stumped, run out, hit wicket and obstructing the field.
- Correct legal-ball and over progression; extras are separated from batter runs.
- Batter figures, bowler figures, run rate, partnerships and fall of wickets.
- Bowling restrictions: no consecutive overs and maximum overs per bowler.
- Innings transition with the next team's batting pair and bowling selection.
- Second-innings target and balls remaining displayed above the scoring controls.
- Separate match/player analytics tab, scorecards, leaderboards and stats-based Man of the Match / Series recommendations.
- Undo the last delivery and export the match as JSON.
- Browser local-storage persistence for offline scoring.

## Run locally
Open `index.html` in a modern browser. No build step or server is required.

## Tests
Run `npm test` with Node.js 20 or later.

## Data and limitations
Match data is stored locally in the current browser/device. There are no user accounts, cloud sync, shared live scoring, tournament administration or official scoring-provider integrations yet. Series award recommendations use completed matches stored in the same browser. ICC does not prescribe one universal numerical formula for Man of the Match or Player of the Series; the app provides a transparent stats-based shortlist rather than claiming an official ICC calculation. The scorer should be used as a manual scorekeeping tool; unusual playing conditions and competition-specific regulations may require manual judgement.
