/* Criciq scoring engine — single source of truth for scorecards and analytics. */
(function (root) {
  "use strict";
  const clone = value => JSON.parse(JSON.stringify(value));
  const BOWLER_WICKETS = new Set(["bowled", "caught", "lbw", "stumped", "hit-wicket"]);
  const DISMISSALS = new Set(["bowled", "caught", "lbw", "stumped", "run-out", "hit-wicket", "obstructing-field", "retired-hurt"]);

  function player(name) {
    return { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: "not out",
      bowled: 0, caught: 0, lbw: 0, stumped: 0, runOut: 0, hitWicket: 0,
      runsConceded: 0, ballsBowled: 0, wickets: 0, wides: 0, noBalls: 0 };
  }
  function makeInnings(batting, bowling, roster) {
    return { batting, bowling, batters: roster.map(player), bowlers: [], total: 0, wickets: 0,
      legalBalls: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
      deliveries: [], partnerships: [], previousOverBowler: null, currentPartnership: { runs: 0, balls: 0, batterNames: [] },
      fallOfWickets: [], completed: false, completionReason: null };
  }
  function createMatch(config) {
    if (!config || !Array.isArray(config.teams) || config.teams.length !== 2 ||
        !Array.isArray(config.players) || config.players.length !== 2) throw new Error("Two teams and two player lists are required.");
    const teams = config.teams.map(x => String(x).trim());
    const players = config.players.map(list => list.map(x => String(x).trim()).filter(Boolean));
    if (!teams[0] || !teams[1] || teams[0] === teams[1]) throw new Error("Team names must be different.");
    if (players.some(list => list.length < 2 || new Set(list).size !== list.length)) throw new Error("Each team needs at least two uniquely named players.");
    const oversLimit = Math.max(1, Math.min(50, Number(config.oversLimit) || 20));
    const tossWinner = Number(config.tossWinner) === 1 ? 1 : 0;
    const tossDecision = config.tossDecision === "field" ? "field" : "bat";
    const batting = tossDecision === "bat" ? tossWinner : 1 - tossWinner;
    return { id: "criciq-" + Date.now(), name: String(config.name || "Cricket Match"), teams, players, oversLimit,
      inningsCount: config.inningsCount === 1 ? 1 : 2, innings: [makeInnings(batting, 1-batting, players[batting])],
      currentInnings: 0, striker: null, nonStriker: null, bowler: null, tossWinner, tossDecision,
      seriesName: String(config.seriesName || "").trim(), complete: false, result: null, createdAt: new Date().toISOString() };
  }
  const current = match => match.innings[match.currentInnings];
  const legalOvers = innings => Math.floor(innings.legalBalls / 6) + "." + (innings.legalBalls % 6);
  const runRate = innings => innings.legalBalls ? Number((innings.total / (innings.legalBalls / 6)).toFixed(2)) : 0;
  const swapEnds = match => { const temp = match.striker; match.striker = match.nonStriker; match.nonStriker = temp; };
  function getBatter(innings, name) { return innings.batters.find(p => p.name === name); }
  function getBowler(innings, name) {
    let found = innings.bowlers.find(p => p.name === name);
    if (!found) { found = player(name); innings.bowlers.push(found); }
    return found;
  }
  function recordDelivery(original, input) {
    const match = clone(original), innings = current(match);
    if (match.complete || innings.completed) throw new Error("This innings is complete.");
    const batter = getBatter(innings, input.striker || match.striker);
    const other = getBatter(innings, input.nonStriker || match.nonStriker);
    const bowlerName = input.bowler || match.bowler;
    if (!batter || !other || batter.name === other.name || !bowlerName) throw new Error("Select two different batters and a bowler.");
    if (batter.out || other.out) throw new Error("A dismissed batter cannot face a delivery.");
    if (innings.legalBalls > 0 && innings.legalBalls % 6 === 0 && bowlerName === innings.previousOverBowler) throw new Error("A bowler cannot bowl consecutive overs.");
    const extrasType = input.extrasType || "none";
    if (!["none", "wide", "no-ball", "bye", "leg-bye"].includes(extrasType)) throw new Error("Unsupported extras type.");
    const batterRuns = Math.max(0, Math.min(6, Math.floor(Number(input.batterRuns) || 0)));
    const completedRuns = Math.max(0, Math.min(6, Math.floor(Number(input.completedRuns) || 0)));
    const wicket = input.wicket || null;
    if (wicket && !DISMISSALS.has(wicket.type)) throw new Error("Unsupported dismissal type.");
    if (wicket && !wicket.playerOut) throw new Error("Choose the dismissed batter.");
    if (wicket && ![batter.name, other.name].includes(wicket.playerOut)) throw new Error("The dismissed player must be at the crease.");
    if (extrasType === "wide" && batterRuns) throw new Error("Bat runs cannot be added to a wide.");
    if ((extrasType === "bye" || extrasType === "leg-bye") && batterRuns) throw new Error("Use completed runs for byes and leg-byes.");
    if (extrasType === "wide" && wicket && !["run-out", "stumped", "obstructing-field"].includes(wicket.type)) throw new Error("That dismissal is not valid from a wide.");
    if (extrasType === "no-ball" && wicket && ["bowled", "caught", "lbw", "stumped", "hit-wicket"].includes(wicket.type)) throw new Error("That dismissal is not valid from a no-ball.");
    const bowler = getBowler(innings, bowlerName);
    const legal = extrasType !== "wide" && extrasType !== "no-ball";
    const wideRuns = extrasType === "wide" ? 1 + completedRuns : 0;
    const noBallRuns = extrasType === "no-ball" ? 1 : 0;
    const byeRuns = extrasType === "bye" ? Math.max(1, completedRuns) : 0;
    const legByeRuns = extrasType === "leg-bye" ? Math.max(1, completedRuns) : 0;
    const total = batterRuns + wideRuns + noBallRuns + byeRuns + legByeRuns;
    const creditedRuns = batterRuns + wideRuns + noBallRuns;
    const faced = extrasType !== "wide";
    if (faced) batter.balls++;
    batter.runs += batterRuns;
    if (batterRuns === 4) batter.fours++;
    if (batterRuns === 6) batter.sixes++;
    bowler.runsConceded += creditedRuns;
    if (extrasType === "wide") { innings.extras.wides += wideRuns; bowler.wides += wideRuns; }
    if (extrasType === "no-ball") { innings.extras.noBalls += 1; bowler.noBalls += 1; }
    if (extrasType === "bye") innings.extras.byes += byeRuns;
    if (extrasType === "leg-bye") innings.extras.legByes += legByeRuns;
    innings.extras.total = innings.extras.wides + innings.extras.noBalls + innings.extras.byes + innings.extras.legByes + innings.extras.penalty;
    innings.total += total;
    if (legal) { innings.legalBalls++; bowler.ballsBowled++; }
    const completedForStrike = extrasType === "wide" || extrasType === "bye" || extrasType === "leg-bye" ? completedRuns : batterRuns;
    if (completedForStrike % 2) swapEnds(match);
    innings.currentPartnership.runs += total;
    innings.currentPartnership.batterNames = [match.striker, match.nonStriker].filter(Boolean);
    if (legal) innings.currentPartnership.balls++;
    const delivery = { number: innings.deliveries.length + 1, over: Math.floor((innings.legalBalls - (legal ? 1 : 0)) / 6) + 1,
      legal, extrasType, batterRuns, completedRuns, total, wicket: wicket ? clone(wicket) : null };
    if (wicket) {
      const dismissed = getBatter(innings, wicket.playerOut);
      dismissed.out = wicket.type !== "retired-hurt";
      dismissed.dismissal = wicket.type;
      if (wicket.type !== "retired-hurt") {
        innings.wickets++;
        innings.fallOfWickets.push({ score: innings.total, wicket: innings.wickets, batter: dismissed.name, over: legalOvers(innings) });
        if (BOWLER_WICKETS.has(wicket.type)) bowler.wickets++;
        const statKey = ({ "run-out": "runOut", "hit-wicket": "hitWicket" })[wicket.type] || wicket.type.replace("-", "");
        if (Object.prototype.hasOwnProperty.call(dismissed, statKey)) dismissed[statKey]++;
        innings.partnerships.push({ ...innings.currentPartnership, wicket: innings.wickets, score: innings.total });
        innings.currentPartnership = { runs: 0, balls: 0, batterNames: [] };
      }
      delivery.wicket = clone(wicket);
      if (wicket.playerOut === match.striker) match.striker = null;
      else match.nonStriker = null;
    }
    innings.deliveries.push(delivery);
    if (legal && innings.legalBalls % 6 === 0) { innings.previousOverBowler = bowlerName; swapEnds(match); }
    if (innings.wickets >= innings.batters.length - 1) { innings.completed = true; innings.completionReason = "all-out"; }
    if (innings.legalBalls >= match.oversLimit * 6) { innings.completed = true; innings.completionReason = "overs-completed"; }
    if (match.currentInnings === 1 && innings.total > match.innings[0].total) { innings.completed = true; innings.completionReason = "target-chased"; }
    return match;
  }
  function setCrease(original, values) {
    const match = clone(original), innings = current(match);
    const available = innings.batters.filter(p => !p.out).map(p => p.name);
    const nextStriker = values.striker !== undefined ? values.striker : match.striker;
    const nextNonStriker = values.nonStriker !== undefined ? values.nonStriker : match.nonStriker;
    if (nextStriker && nextNonStriker && nextStriker === nextNonStriker) throw new Error("Striker and non-striker must be different.");
    if (values.striker && !available.includes(values.striker)) throw new Error("Selected striker is unavailable.");
    if (values.nonStriker && !available.includes(values.nonStriker)) throw new Error("Selected non-striker is unavailable.");
    if (values.striker && values.nonStriker && values.striker === values.nonStriker) throw new Error("Striker and non-striker must be different.");
    if (values.striker !== undefined) match.striker = values.striker;
    if (values.nonStriker !== undefined) match.nonStriker = values.nonStriker;
    if (values.bowler !== undefined) {
      if (!match.players[innings.bowling].includes(values.bowler)) throw new Error("Bowler must belong to the fielding team.");
      if (innings.deliveries.length && innings.legalBalls % 6 !== 0 && values.bowler !== match.bowler) throw new Error("A bowler can only be changed at the end of an over.");
      if (innings.legalBalls > 0 && innings.legalBalls % 6 === 0 && values.bowler === innings.previousOverBowler) throw new Error("A bowler cannot bowl consecutive overs.");
      const maxBowlerBalls = Math.ceil(match.oversLimit / 5) * 6;
      const existing = innings.bowlers.find(p => p.name === values.bowler);
      if (existing && existing.ballsBowled >= maxBowlerBalls) throw new Error("This bowler has reached the maximum overs allowed.");
      match.bowler = values.bowler;
    }
    return match;
  }
  function advanceInnings(original) {
    const match = clone(original), first = current(match);
    if (!first.completed) throw new Error("Complete the first innings before starting the next innings.");
    if (match.inningsCount !== 2 || match.currentInnings !== 0) throw new Error("There is no second innings to start.");
    const secondBatting = 1-first.batting;
    match.innings.push(makeInnings(secondBatting, first.batting, match.players[secondBatting]));
    match.currentInnings = 1; match.striker = null; match.nonStriker = null; match.bowler = null;
    return match;
  }
  function finishMatch(original) {
    const match = clone(original), first = match.innings[0], second = match.innings[1];
    if (!first.completed) throw new Error("Complete the innings before finishing the match.");
    if (match.inningsCount === 2 && !second) throw new Error("Start the second innings before finishing the match.");
    if (second && !second.completed && second.total <= first.total) throw new Error("The second innings is still in progress.");
    if (!second) match.result = "Practice innings completed: " + match.teams[first.batting] + " scored " + first.total + ".";
    else if (second.total === first.total) match.result = "Match tied.";
    else if (second.total > first.total) match.result = match.teams[second.batting] + " won by " + (second.batters.length - 1 - second.wickets) + " wickets.";
    else match.result = match.teams[first.batting] + " won by " + (first.total - second.total) + " runs.";
    match.complete = true;
    return match;
  }
  root.CriciqEngine = { createMatch, current, legalOvers, runRate, recordDelivery, setCrease, advanceInnings, finishMatch };
})(typeof window !== "undefined" ? window : globalThis);
