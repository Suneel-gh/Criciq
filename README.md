# Criciq — Cricket Scoring & Match Analytics

Criciq is a responsive, offline-capable cricket scoring app. It uses a dedicated ball-by-ball engine as the single source of truth for the innings score, batting card, bowling figures and match result.

## Live app
Once the GitHub Pages deployment completes: https://suneel-gh.github.io/Criciq/

## Features
- Create a match with two teams, player rosters, overs and innings format.
- Ball-by-ball runs with legal deliveries, wides, no-balls, byes and leg-byes.
- Dismissal recording: bowled, caught, LBW, stumped, run out, hit wicket and obstructing the field.
- Correct legal-ball and over progression; extras are separated from batter runs.
- Batter figures, bowler figures, run rate, partnerships and fall of wickets.
- Bowling restrictions: no consecutive overs and maximum overs per bowler.
- Innings transition, chase target and match result.
- Undo the last delivery and export the match as JSON.
- Browser local-storage persistence for offline scoring.

## Run locally
Open `index.html` in a modern browser. No build step or server is required.

## Tests
Run `npm test` with Node.js 20 or later.

## Data and limitations
Match data is stored locally in the current browser/device. There are no user accounts, cloud sync, shared live scoring, tournament administration or official scoring-provider integrations yet. The scorer should be used as a manual scorekeeping tool; unusual playing conditions and competition-specific regulations may require manual judgement.
