import assert from 'node:assert/strict';
import { io as createClient, type Socket } from 'socket.io-client';
import type { AckResult, ClientGameState } from '../../shared/types.js';
import { createAppServer } from './index.js';

function emitAck<T = undefined>(socket: Socket, event: string, payload?: unknown): Promise<AckResult<T>> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout: ${event}`)), 5000);
    const cb = (r: AckResult<T>) => { clearTimeout(t); resolve(r); };
    if (payload === undefined) socket.emit(event, cb); else socket.emit(event, payload, cb);
  });
}

function waitState(latest: () => ClientGameState | null, pred: (s: ClientGameState) => boolean, label: string) {
  return new Promise<ClientGameState>((resolve, reject) => {
    const start = Date.now();
    const iv = setInterval(() => {
      const s = latest();
      if (s && pred(s)) { clearInterval(iv); resolve(s); }
      else if (Date.now() - start > 5000) { clearInterval(iv); reject(new Error(`Timeout state: ${label}`)); }
    }, 20);
  });
}

async function run() {
  const { httpServer, engine, bots } = createAppServer({ enablePersistence: false });
  await new Promise<void>((r) => httpServer.listen(0, '127.0.0.1', r));
  const addr = httpServer.address(); assert(addr && typeof addr === 'object');
  const url = `http://127.0.0.1:${addr.port}`;

  const sockets: Socket[] = [];
  const connect = () => {
    const s = createClient(url, { transports: ['websocket'], reconnection: false });
    sockets.push(s);
    const h: { state: ClientGameState | null } = { state: null };
    s.on('state:update', (st: ClientGameState) => { h.state = st; });
    return { socket: s, getState: () => h.state };
  };

  try {
    const host = connect(); const stage = connect(); const spec = connect(); const p1 = connect();
    await Promise.all([host, stage, spec, p1].map((c) => new Promise<void>((r) => c.socket.on('connect', r))));
    assert.equal((await emitAck(host.socket, 'host:auth', { pin: engine.hostPin })).ok, true);
    assert.equal((await emitAck(stage.socket, 'stage:join', { pin: engine.hostPin })).ok, true);
    assert.equal((await emitAck(spec.socket, 'spectator:join')).ok, true);

    // 1. Test AutoPair + Shared Pair Avatar + Adaptive Color
    const j1 = await emitAck<{ playerId: string; token: string }>(p1.socket, 'player:join', {
      roomCode: engine.roomCode, name: 'YufineUser', avatar: 'npc1212', autoPair: true,
    });
    assert.equal(j1.ok, true);
    const stP1 = await waitState(p1.getState, (s) => Boolean(s.selfPair && s.selfPartner), 'autoPair');
    assert.equal(stP1.selfPlayer?.avatar, 'npc1212');
    assert.equal(stP1.selfPartner?.avatar, 'npc1212', 'Partner must share the same pair avatar!');
    assert.equal(stP1.selfPair?.avatar, 'npc1212');
    assert.equal(stP1.selfPair?.color, '#facc15', 'Pair color must adapt to NPC palette!');
    console.log('OK 1. Shared Pair Avatar + Adaptive Color');

    // 2. Seed 15 bot pairs (= 30 bots + 2 real = 32 players) & verify every pair shares avatar
    await emitAck(host.socket, 'host:botSeed', { count: 15 });
    const st30 = await waitState(stage.getState, (s) => s.pairs.length >= 16, '15 bot pairs');
    for (const pr of st30.pairs) {
      const members = st30.players.filter((pl) => pl.pairId === pr.id);
      for (const m of members) assert.equal(m.avatar, pr.avatar, `Pair ${pr.name} members must share avatar`);
    }
    await emitAck(spec.socket, 'spectator:cheer', { text: '🎄 MERRY XMAS!' });
    const specCheer = await waitState(spec.getState, (s) => s.cheers.length >= 1, 'cheer');
    assert.equal(specCheer.cheers[0].text, '🎄 MERRY XMAS!');
    console.log(`OK 2. 30+ Players (${st30.connectedPlayerCount} heroes / ${st30.pairs.length} pairs) + Shared Avatars + Cheer`);

    // 3. Test R1 Run-to-Zone Quiz + Countdown + Anti-cheat
    await emitAck(host.socket, 'host:quizSelect', { index: 0 });
    const spPre = await waitState(spec.getState, (s) => s.quiz.runtime.status === 'OPEN' && Boolean(s.quiz.runtime.endsAt), 'quiz open');
    assert.equal(spPre.quiz.question?.correctIndex, undefined, 'Spectator must NOT see answer before reveal');
    const q0Correct = engine.content.quizQuestions[0].correctIndex;
    const quadCoords: [number, number][] = [[25, 25], [75, 25], [25, 75], [75, 75]];
    const [tx, ty] = quadCoords[q0Correct];
    const mv = await emitAck<{ optionIndex: number }>(p1.socket, 'player:move', { x: tx, y: ty });
    assert.equal(mv.data?.optionIndex, q0Correct);
    const p1PairForQuiz = engine.pairs[engine.players[j1.data!.playerId].pairId!];
    const p1PartnerForQuiz = Object.values(engine.players).find((pl) => pl.pairId === p1PairForQuiz.id && pl.id !== j1.data!.playerId)!;
    engine.playerSubmitQuiz(p1PartnerForQuiz.id, q0Correct);
    await emitAck(host.socket, 'host:quizReveal');
    assert(
      (p1PairForQuiz.stats.dualAttacks ?? 0) >= 1,
      'Quiz reveal must increment dualAttacks stat when both partners answer correctly!'
    );
    const totalER = Object.values(engine.pairs).reduce((s, p) => s + (p.stats.fifteenPercentER ?? 0), 0);
    // Test 1 right 1 wrong updates fifteenPercentER stat
    await emitAck(host.socket, 'host:quizSelect', { index: 1 });
    const q1Correct = engine.content.quizQuestions[1].correctIndex;
    engine.playerSubmitQuiz(j1.data!.playerId, q1Correct);
    engine.playerSubmitQuiz(p1PartnerForQuiz.id, (q1Correct + 1) % 4);
    await emitAck(host.socket, 'host:quizReveal');
    const totalERAfter = Object.values(engine.pairs).reduce((s, p) => s + (p.stats.fifteenPercentER ?? 0), 0);
    assert(totalERAfter > totalER, 'Quiz reveal must increment fifteenPercentER stat on 1 right 1 wrong!');
    const qAwards = engine.computeAwards();
    assert(qAwards.some((a) => a.id === 'dual'), 'Awards must include Song Kiếm Hợp Bích (dual)!');
    assert(qAwards.some((a) => a.id === 'er15'), 'Awards must include Nạn Nhân 15% ER (er15)!');
    console.log('OK 3. R1 Quiz Countdown + Run-to-Zone + Anti-cheat + Stats/Awards');

    // 4. Test R2 Olympia Vượt Chướng Ngại Vật (Crossword Rows + 4-Piece Picture + Keyword Buzz)
    await emitAck(host.socket, 'host:obstacleSelect', { index: 0 });
    await emitAck(host.socket, 'host:obstacleOpenRow', { rowIndex: 0 });
    const obsOpen = await waitState(stage.getState, (s) => s.obstacle?.activeRowIndex === 0 && Boolean(s.obstacle.endsAt), 'obs open');
    const obsRow0 = engine.content.obstacles[0].rows[0];
    assert.equal(obsOpen.obstacle?.rows[0].letterCount, obsRow0.answer.replace(/\s/g, '').length);
    assert(obsOpen.obstacle?.rows[0].question, 'Stage & players must see horizontal row question');
    await emitAck(p1.socket, 'obstacle:submitRow', { rowIndex: 0, text: obsRow0.answer });
    await emitAck(host.socket, 'host:obstacleRevealRow', { rowIndex: 0 });
    const obsRev = await waitState(stage.getState, (s) => s.obstacle?.rows[0].status === 'REVEALED', 'obs row rev');
    assert.equal(obsRev.obstacle?.revealedPieces[0], true, 'Revealing row 1 must open picture piece 1');
    await emitAck(p1.socket, 'obstacle:buzzKeyword', { guessText: engine.content.obstacles[0].acceptedKeywords[0] });
    {
      // Dual-consent buzz: partner must also confirm for the pair's bell to ring
      const buzzId = j1.data!.playerId;
      const buzzPartner = Object.values(engine.players).find((pl) => pl.pairId === engine.players[buzzId].pairId && pl.id !== buzzId);
      if (buzzPartner && !engine.obstacle.activeBuzz) engine.playerBuzzObstacleKeyword(buzzPartner.id, engine.content.obstacles[0].acceptedKeywords[0]);
    }
    const obsBuzz = await waitState(host.getState, (s) => Boolean(s.obstacle?.activeBuzz), 'obs buzz');
    assert.equal(obsBuzz.obstacle?.activeBuzz?.autoMatched, true);
    await emitAck(host.socket, 'host:obstacleJudgeBuzz', { correct: true });
    console.log('OK 4. R2 Olympia Crossword Rows + 4-Piece Picture + Keyword Buzz');

    // 5. Test R3 Large 14x8 (112 Tiles) Territory Blitz with Adjacent Expansion!
    await emitAck(host.socket, 'host:territoryStart');
    const tStart = await waitState(stage.getState, (s) => s.territory.runtime.phase === 'BLITZ', 'tStart');
    assert.equal(tStart.territory.cols, 14);
    assert.equal(tStart.territory.rows, 8);
    assert.equal(tStart.territory.runtime.grid.length, 112);
    assert(tStart.territory.runtime.endsAt, 'R3 must have active countdown endsAt');
    // Verify starting bases are seeded on opposite edges
    const initCov = tStart.territory.runtime.grid.filter((t) => t.ownerFaction === 'covenant');
    const initMoon = tStart.territory.runtime.grid.filter((t) => t.ownerFaction === 'moonlight');
    assert.equal(initCov.length, 1, 'Covenant must start with 1 fortress base tile');
    assert.equal(initMoon.length, 1, 'Moonlight must start with 1 fortress base tile');
    // Answer correctly and verify new tile is orthogonally adjacent to existing territory!
    const p1Id = j1.data!.playerId;
    const seedCursor = Math.abs(p1Id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)) % engine.content.territory.questions.length;
    const correctIdx = engine.content.territory.questions[seedCursor].correctIndex;
    const p1TerrScoreBefore = engine.pairs[engine.players[p1Id].pairId!].score;
    const tAns = await emitAck<{ correct: boolean; tilesPainted: number }>(p1.socket, 'territory:answer', { optionIndex: correctIdx });
    assert.equal(tAns.data?.correct, true);
    assert.equal(
      engine.pairs[engine.players[p1Id].pairId!].score,
      p1TerrScoreBefore + 25 * (tAns.data?.tilesPainted ?? 1),
      'R3 Territory must award 25 SS per actually painted tile!'
    );
    const p1Fac = engine.pairs[engine.players[p1Id].pairId!].faction!;
    const afterGrid = engine.territory.grid;
    const newlyOwned = afterGrid.filter((t) => t.ownerFaction === p1Fac && t.paintedByPairId !== null);
    assert(newlyOwned.length >= 1, 'At least 1 new tile must be painted');
    const baseTiles = p1Fac === 'covenant' ? initCov : initMoon;
    const isAdj = newlyOwned.every((nt) =>
      baseTiles.some((bt) => Math.abs(bt.x - nt.x) + Math.abs(bt.y - nt.y) === 1)
    );
    assert.equal(isAdj, true, 'R3 newly painted tile must be adjacent to existing territory!');
    await emitAck(host.socket, 'host:territoryFinish');
    console.log('OK 5. R3 14x8 Territory Blitz Adjacent Frontier Expansion');

    // 6. Test R4 Video Rush Countdown + Ranking
    await emitAck(host.socket, 'host:videoSelect', { index: 0 });
    await emitAck(host.socket, 'host:videoStart');
    const vAns = engine.content.videoRush[0].answer;
    await emitAck(p1.socket, 'video:submit', { text: vAns });
    {
      const vId = j1.data!.playerId;
      const vPartner = Object.values(engine.players).find((pl) => pl.pairId === engine.players[vId].pairId && pl.id !== vId);
      if (vPartner) engine.playerSubmitVideoAnswer(vPartner.id, vAns);
    }
    await emitAck(host.socket, 'host:videoReveal');
    const vSt = await waitState(stage.getState, (s) => s.videoRush.runtime.status === 'REVEALED', 'vRev');
    assert.equal(vSt.videoRush.runtime.rankedResults[0].pointsAwarded, engine.content.videoRush[0].tierPoints[0]);
    console.log('OK 6. R4 Video Rush Countdown & Ranking');

    // 7. Test R5 Bomb Pass (Hot Potato)
    await emitAck(host.socket, 'host:bombStart');
    const bStart = await waitState(stage.getState, (s) => s.bombPass.runtime.phase === 'ACTIVE', 'bStart');
    assert(bStart.bombPass.runtime.holderPairId, 'Bomb must have an initial holder');
    // Force holder to p1's pair so p1 can test passing the bomb
    engine.bombPass.holderPairId = engine.players[p1Id].pairId!;
    if (engine.bombPass.bombs[0]) engine.bombPass.bombs[0].holderPairId = engine.players[p1Id].pairId!;
    const bq = engine.content.bombPass.questions[(engine.bombPass.playerCursors?.[p1Id] ?? engine.bombPass.questionCursor) % engine.content.bombPass.questions.length];
    const bPass = await emitAck<{ correct: boolean; passedTo?: string }>(p1.socket, 'bomb:answer', { optionIndex: bq.correctIndex });
    assert.equal(bPass.data?.correct, true);
    // V5: Chọn mục tiêu — 3s cửa sổ chọn đội nhận bom, bấm chọn -> ném ngay (+150 SS)
    const bombPair1 = engine.pairs[engine.players[p1Id].pairId!];
    const bombScoreBefore = bombPair1.score;
    const bombTarget = Object.values(engine.pairs).find((pr) => pr.id !== bombPair1.id)!;
    const answerBombAs = (pid: string) => {
      const qs = engine.content.bombPass.questions;
      const cur = engine.bombPass.playerCursors?.[pid] ?? engine.bombPass.questionCursor;
      return engine.playerAnswerBomb(pid, qs[cur % qs.length].correctIndex);
    };
    const bombPartnerOf = (pid: string) => Object.values(engine.players).find((pl) => pl.pairId === engine.players[pid].pairId && pl.id !== pid);
    if (!engine.bombPass.targetSelectEndsAt) {
      const bpPartner = bombPartnerOf(p1Id);
      if (bpPartner) answerBombAs(bpPartner.id);
    }
    assert(engine.bombPass.targetSelectEndsAt, 'Bomb must enter 3s target-select window');
    assert(engine.bombPass.targetSelectEndsAt, 'Target select window must have endsAt');
    const bTarget = await emitAck<{ passedTo: string }>(p1.socket, 'bomb:target', { targetPairId: bombTarget.id });
    assert.equal(bTarget.data?.passedTo, bombTarget.name, 'Bomb must pass to the chosen target');
    assert.equal(engine.bombPass.holderPairId, bombTarget.id);
    assert.equal(bombPair1.score, bombScoreBefore + 150, 'passReward must be +150 SS');
    assert.equal(engine.content.bombPass.explodePenalty, -350);
    // Hết 3s không chọn -> tự ném ngẫu nhiên
    engine.bombPass.holderPairId = bombPair1.id;
    if (engine.bombPass.bombs[0]) {
      engine.bombPass.bombs[0].holderPairId = bombPair1.id;
      engine.bombPass.bombs[0].locksCleared = [];
    }
    engine.bombPass.locksClearedByPair![bombPair1.id] = [];
    answerBombAs(p1Id);
    const bpPartner2 = bombPartnerOf(p1Id);
    if (bpPartner2) answerBombAs(bpPartner2.id);
    assert(engine.bombPass.targetSelectEndsAt, 'Second pass opens target window');
    await new Promise((r) => setTimeout(r, 3300));
    assert.notEqual(engine.bombPass.holderPairId, bombPair1.id, 'Bomb auto-throws randomly after 3s');
    assert.equal(engine.bombPass.targetSelectEndsAt ?? null, null);
    await emitAck(host.socket, 'host:bombFinish');
    const bEnd = await waitState(stage.getState, (s) => s.bombPass.runtime.phase === 'EXPLODED', 'bEnd');
    assert(bEnd.bombPass.runtime.explodedPairId, 'Bomb must explode on holder');
    console.log('OK 7. R5 Bomb Pass (Hot Potato)');

    // 8. Test R6 Bàn Tiệc Tham Lam (GREED_FEAST — 4 Rounds, Explosion, Pot Split, & G===0 No-NaN!)
    await emitAck(host.socket, 'host:greedStart');
    const gfStart = await waitState(stage.getState, (s) => s.round === 'GREED_FEAST' && s.greedFeast.runtime.phase === 'DISCUSS', 'gfStart');
    assert.equal(gfStart.greedFeast.runtime.currentRound, 0);
    const gfPot1 = gfStart.greedFeast.runtime.pot;
    assert(gfPot1 >= 600 && gfPot1 % 100 === 0, 'Dynamic balanced pot must be >= 600 and multiple of 100');
    assert.equal(gfStart.greedFeast.runtime.safeReward, 150);
    assert.equal(gfStart.greedFeast.runtime.grinchReward, 350);
    assert.equal(gfStart.greedFeast.runtime.choices, undefined, 'Stage must NOT leak choices during DISCUSS');

    // Hiệp 1: G === 0 (no one picks GREED -> ensure NO NaN & SAFE gets +150, GRINCH gets 0)
    await emitAck(p1.socket, 'greed:choose', { choice: 'SAFE' });
    await emitAck(host.socket, 'host:greedLock');
    const gfLock1 = await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'LOCK', 'gfLock1');
    assert.equal(gfLock1.greedFeast.runtime.choices, undefined, 'Stage must NOT leak choices during LOCK');
    const scoreBeforeGf1 = engine.pairs[engine.players[p1Id].pairId!].score;
    await emitAck(host.socket, 'host:greedReveal');
    const gfRev1 = await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'REVEAL' && s.greedFeast.runtime.history.length === 1, 'gfRev1');
    assert.equal(gfRev1.greedFeast.runtime.lastResult?.greedCount, 0);
    assert.equal(gfRev1.greedFeast.runtime.lastResult?.exploded, false);
    assert.equal(Number.isNaN(gfRev1.greedFeast.runtime.lastResult?.greedShare), false, 'greedShare must never be NaN when G===0');
    assert.equal(engine.pairs[engine.players[p1Id].pairId!].score, scoreBeforeGf1 + 150, 'SAFE must receive +150 SS in Round 1');

    // Hiệp 2: Non-exploded pot split (G = 2 < threshold)
    await emitAck(host.socket, 'host:greedNext');
    await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'DISCUSS' && s.greedFeast.runtime.currentRound === 1, 'gfR2');
    const allPairIds = Object.keys(engine.pairs);
    const p1PairId = engine.players[p1Id].pairId!;
    const secondPairId = allPairIds.find((id) => id !== p1PairId)!;
    const p1Partner = Object.values(engine.players).find((pl) => pl.pairId === p1PairId && pl.id !== p1Id);
    await emitAck(p1.socket, 'greed:choose', { choice: 'GREED' });
    if (p1Partner) engine.playerChooseGreedFeast(p1Partner.id, 'GREED');
    engine.greedFeast.choices[secondPairId] = 'GREED';
    const scoreBeforeGf2 = engine.pairs[p1PairId].score;
    await emitAck(host.socket, 'host:greedReveal');
    const gfRev2 = await waitState(stage.getState, (s) => s.greedFeast.runtime.history.length === 2, 'gfRev2');
    assert.equal(gfRev2.greedFeast.runtime.lastResult?.exploded, false);
    assert.equal(gfRev2.greedFeast.runtime.lastResult?.greedShare, Math.floor(gfPot1 / 2));
    assert.equal(engine.pairs[p1PairId].score, scoreBeforeGf2 + Math.floor(gfPot1 / 2), '2 GREED teams must split pot evenly');

    // Hiệp 3: Exploded feast (G >= explodeThreshold -> GRINCH gets +350, GREED gets 0)
    await emitAck(host.socket, 'host:greedNext');
    await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'DISCUSS' && s.greedFeast.runtime.currentRound === 2, 'gfR3');
    const thresh3 = engine.greedFeast.explodeThreshold;
    await emitAck(p1.socket, 'greed:choose', { choice: 'GRINCH' });
    if (p1Partner) engine.playerChooseGreedFeast(p1Partner.id, 'GRINCH');
    let gAssigned = 0;
    for (const pid of allPairIds) {
      if (pid === p1PairId) continue;
      if (gAssigned < thresh3) { engine.greedFeast.choices[pid] = 'GREED'; gAssigned++; }
    }
    const scoreBeforeGf3 = engine.pairs[p1PairId].score;
    await emitAck(host.socket, 'host:greedReveal');
    const gfRev3 = await waitState(stage.getState, (s) => s.greedFeast.runtime.history.length === 3, 'gfRev3');
    assert.equal(gfRev3.greedFeast.runtime.lastResult?.exploded, true, 'Feast must explode when G >= threshold');
    assert.equal(engine.pairs[p1PairId].score, scoreBeforeGf3 + 350, 'GRINCH must receive +350 SS on explosion');

    // Hiệp 4 (Đêm Tiệc Cuối): pot = 1800, safe = 200, grinch = 500 -> FINISHED
    await emitAck(host.socket, 'host:greedNext');
    const gfR4 = await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'DISCUSS' && s.greedFeast.runtime.currentRound === 3, 'gfR4');
    const gfPot4 = gfR4.greedFeast.runtime.pot;
    assert(gfPot4 > gfPot1, 'Final round pot must be boosted (1.5x)');
    assert.equal(gfR4.greedFeast.runtime.safeReward, 200);
    assert.equal(gfR4.greedFeast.runtime.grinchReward, 500);
    await emitAck(p1.socket, 'greed:choose', { choice: 'GREED' });
    if (p1Partner) engine.playerChooseGreedFeast(p1Partner.id, 'GREED');
    const scoreBeforeGf4 = engine.pairs[p1PairId].score;
    await emitAck(host.socket, 'host:greedReveal');
    await waitState(stage.getState, (s) => s.greedFeast.runtime.history.length === 4, 'gfRev4');
    assert.equal(engine.pairs[p1PairId].score, scoreBeforeGf4 + gfPot4, 'Solo GREED in Round 4 wins full final pot!');
    await emitAck(host.socket, 'host:greedNext');
    await waitState(stage.getState, (s) => s.greedFeast.runtime.phase === 'FINISHED', 'gfDone');
    console.log('OK 8. R6 Bàn Tiệc Tham Lam (GREED_FEAST 4 rounds, G===0 safe, split, explosion, finale)');

    // 9. Test R7 Glass Bridge Survival
    await emitAck(host.socket, 'host:bridgeStart');
    await emitAck(host.socket, 'host:bridgeOpenStep');
    const safe0 = engine.glassBridge.safeSides[0];
    const gbPick = await emitAck(p1.socket, 'bridge:choose', { side: safe0 });
    assert.equal(gbPick.ok, true);
    if (p1Partner) engine.playerChooseBridgeSide(p1Partner.id, safe0);
    const gbPair = engine.pairs[engine.players[p1Id].pairId!];
    const gbScoreBefore = gbPair.score;
    await emitAck(host.socket, 'host:bridgeRevealStep');
    const gbRev = await waitState(stage.getState, (s) => s.glassBridge.runtime.currentStep === 1, 'gbRev');
    assert(gbRev.glassBridge.runtime.alivePairIds.includes(engine.players[p1Id].pairId!), 'Safe jump must survive step 1!');
    assert.equal(gbPair.score, gbScoreBefore + engine.content.glassBridge.stepRewards[0], 'Bridge step 1 reward must match config');

    // 9b. Test V7 Survival Circle Top 1 (+300), Top 2 (+150), Top 3 (+75) & Award Title
    const survPairs = Object.keys(engine.pairs).slice(0, 3);
    const [sp1, sp2, sp3] = survPairs;
    const s1Before = engine.pairs[sp1].score;
    const s2Before = engine.pairs[sp2].score;
    const s3Before = engine.pairs[sp3].score;
    engine.survivalCircle.circlePairIds = [sp1, sp2, sp3];
    engine.survivalCircle.alivePairIds = [sp1];
    engine.survivalCircle.eliminatedPairIds = [sp3, sp2]; // sp3 out first (#3), sp2 out last (#2)
    engine.survivalCircle.rewardPoints = 300;
    (engine as unknown as { finishSurvivalTopic: (w: string[], r: string) => void }).finishSurvivalTopic([sp1], 'Test finish');
    assert.equal(engine.pairs[sp1].score, s1Before + 300, 'Survival #1 must get +300 SS');
    assert.equal(engine.pairs[sp2].score, s2Before + 150, 'Survival #2 must get +150 SS');
    assert.equal(engine.pairs[sp3].score, s3Before + 75, 'Survival #3 must get +75 SS');
    const v7Award = engine.computeAwards().find((a) => a.id === 'bridge');
    assert.equal(v7Award?.title, 'Bậc Thầy Từ Điển Orbis', 'V7 award title must match Survival Circle!');
    console.log('OK 9. R7 Survival Circle Top 1/2/3 Rewards (+300/+150/+75) & Award Title');

    // 10. Test R8 Về Đích — Soulburn (+200%/-50%), Reset SB, Manual Steal (+50%/-50%), Manual Score + Undo
    const pair1Id = engine.players[p1Id].pairId!;
    const scoreBeforeSb = engine.pairs[pair1Id].score;
    await emitAck(host.socket, 'host:soulburnSelectPair', { pairId: pair1Id });
    await emitAck(p1.socket, 'soulburn:setPack', { pack: [200, 400, 600], confirm: true });
    if (p1Partner) engine.setSoulburnPack([200, 400, 600], true, p1Partner.id);

    // Slot 1 (200 SS): Soulburn ON + Correct -> +400 SS (+200%)
    await emitAck(p1.socket, 'soulburn:toggleArm', { armed: true });
    if (p1Partner) engine.toggleSoulburnArm(true, p1Partner.id);
    await emitAck(host.socket, 'host:soulburnOpen');
    const sbOpen = await waitState(stage.getState, (s) => s.soulburnFinale.runtime.phase === 'QUESTION_OPEN', 'sbOpen');
    assert(sbOpen.soulburnFinale.runtime.soulburnArmed === true, 'Soulburn must be armed on slot 1');
    assert(sbOpen.soulburnFinale.currentQuestion && !sbOpen.soulburnFinale.currentQuestion.answer, 'Stage must not leak answer');
    await emitAck(host.socket, 'host:soulburnJudge', { correct: true }); // +400 SS (200 * 2)
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeSb + 400);
    await emitAck(host.socket, 'host:soulburnNext');

    // Reset Soulburn turn -> test Slot 2 (400 SS): Soulburn ON + Wrong (-200 SS = -50%), then Host Opens Steal + Stealer Correct (+200 SS, main stays -200 SS)
    assert.equal(engine.soulburnFinale.soulburnUsed, true, 'Soulburn should be marked used');
    await emitAck(host.socket, 'host:soulburnResetUse', { pairId: pair1Id });
    assert.equal(engine.soulburnFinale.soulburnUsed, false, 'Reset Soulburn must restore 1 use');
    await emitAck(host.socket, 'host:soulburnToggleArm', { armed: true });
    await emitAck(host.socket, 'host:soulburnOpen');
    await emitAck(host.socket, 'host:soulburnJudge', { correct: false }); // -200 SS (-50%), stays JUDGED until Host opens steal
    const sbWrongWaitSteal = await waitState(stage.getState, (s) => s.soulburnFinale.runtime.phase === 'JUDGED', 'sbWrongJudged');
    assert.equal(sbWrongWaitSteal.soulburnFinale.currentQuestion?.answer, undefined, 'Answer must stay hidden on Stage before Steal');
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeSb + 200, 'Soulburn wrong must subtract 50% (-200 SS)');

    // Host manually opens Steal (5s) & selects stealing pair
    await emitAck(host.socket, 'host:soulburnOpenSteal');
    await waitState(stage.getState, (s) => s.soulburnFinale.runtime.phase === 'STEAL', 'sbSteal');
    assert.equal((await emitAck(p1.socket, 'soulburn:steal', {})).ok, false, 'Main pair cannot steal');
    const thief = Object.values(engine.players).find((pl) => pl.pairId && pl.pairId !== pair1Id)!;
    const thiefPair = engine.pairs[thief.pairId!];
    const thiefBefore = thiefPair.score;
    await emitAck(host.socket, 'host:soulburnSelectStealer', { pairId: thiefPair.id });
    await emitAck(host.socket, 'host:soulburnStealJudge', { correct: true }); // thief +200 (+50%), main stays -200 (no double penalty!)
    assert.equal(thiefPair.score, thiefBefore + 200, 'Correct steal = +50% tier (+200 SS)');
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeSb + 200, 'Main pair with Soulburn must NOT be penalized twice on steal');

    // Undo steal judge -> test Steal Wrong (-50% to stealer = -200 SS), then Undo again & restore steal Correct
    await emitAck(host.socket, 'host:undo');
    assert.equal(thiefPair.score, thiefBefore, 'Undo must restore thief score');
    assert.equal(engine.soulburnFinale.phase, 'STEAL', 'Undo must restore STEAL phase');
    await emitAck(host.socket, 'host:soulburnStealJudge', { correct: false }); // thief -200 (-50%)
    assert.equal(thiefPair.score, thiefBefore - 200, 'Wrong steal = -50% tier (-200 SS)');
    await emitAck(host.socket, 'host:soulburnNext');

    // Slot 3 (600 SS): No Soulburn + Wrong (0 SS) -> Open Steal -> Stealer Correct (+300 SS, main -300 SS)
    await emitAck(host.socket, 'host:soulburnOpen');
    await emitAck(host.socket, 'host:soulburnJudge', { correct: false });
    await emitAck(host.socket, 'host:soulburnOpenSteal');
    await emitAck(host.socket, 'host:soulburnSelectStealer', { pairId: thiefPair.id });
    const thiefBefore3 = thiefPair.score;
    await emitAck(host.socket, 'host:soulburnStealJudge', { correct: true });
    assert.equal(thiefPair.score, thiefBefore3 + 300, 'Steal correct on 600 SS = +300 SS');
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeSb - 100, 'Main pair without Soulburn loses 50% (-300 SS) when stolen');
    await emitAck(host.socket, 'host:soulburnNext');
    const sbDone = await waitState(stage.getState, (s) => s.soulburnFinale.runtime.phase === 'TURN_DONE', 'sbDone');
    assert(sbDone.soulburnFinale.runtime.completedTurns.length === 1, 'Completed turn must be recorded');

    // Manual score adjust (+100 / absolute) + Undo
    const scoreBeforeManual = engine.pairs[pair1Id].score;
    await emitAck(host.socket, 'host:adjustScore', { pairId: pair1Id, delta: 100 });
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeManual + 100);
    await emitAck(host.socket, 'host:undo');
    assert.equal(engine.pairs[pair1Id].score, scoreBeforeManual, 'Undo must revert manual score adjustment');
    console.log('OK 10. R8 Soulburn (+200%/-50%), Reset SB, Manual Steal (+50%/-50%), Manual Score & Undo verified');

    // 11. Test R9 Split or Steal (Champion-only 1v1 flow: SETUP -> DEBATING -> DECIDING -> LOCKED -> REVEALED)
    await emitAck(host.socket, 'host:splitStealChampion', { pairId: pair1Id });
    await emitAck(host.socket, 'host:splitStealStart');
    const ssSt = await waitState(stage.getState, (s) => s.splitSteal.runtime.status === 'DEBATING', 'ssStart');
    assert(ssSt.splitSteal.runtime.endsAt && ssSt.splitSteal.runtime.startedAt, 'R9 must have debate countdown');
    // During DEBATING, champion cannot prematurely lock
    const earlyPick = await emitAck(p1.socket, 'splitSteal:choice', { choice: 'SPLIT' });
    assert.equal(earlyPick.ok, false, 'Cannot lock choice during DEBATING phase');
    // Host opens secret choice phase
    await emitAck(host.socket, 'host:splitStealOpenChoice');
    await waitState(stage.getState, (s) => s.splitSteal.runtime.status === 'DECIDING', 'ssDeciding');
    // Champion A locks SPLIT, Champion B (partner bot) locks STEAL
    const pickA = await emitAck(p1.socket, 'splitSteal:choice', { choice: 'SPLIT' });
    assert.equal(pickA.ok, true, 'Champion A must be able to lock during DECIDING');
    const partnerBId = engine.pairs[pair1Id].memberIds.find((id) => id !== p1Id)!;
    const pickB = engine.playerSubmitSplitStealChoice(partnerBId, 'STEAL');
    assert.equal(pickB.ok, true, 'Champion B must be able to lock during DECIDING');
    await waitState(stage.getState, (s) => s.splitSteal.runtime.status === 'LOCKED', 'ssLocked');
    // Non-champion must NOT be allowed to submit choice
    const otherPair = Object.values(engine.pairs).find((pr) => pr.id !== pair1Id)!;
    const nonChampPick = engine.playerSubmitSplitStealChoice(otherPair.memberIds[0], 'STEAL');
    assert.equal(nonChampPick.ok, false, 'Non-champion must be rejected');
    // Reveal
    await emitAck(host.socket, 'host:splitStealReveal');
    const ssRev = await waitState(stage.getState, (s) => s.splitSteal.runtime.status === 'REVEALED', 'ssRev');
    assert.equal(ssRev.splitSteal.runtime.outcome, 'ONE_STEAL');
    console.log('OK 11. R9 Split or Steal Champion-only 1v1 Flow (SETUP -> DEBATING -> DECIDING -> LOCKED -> REVEALED)');

    console.log('\nALL UPGRADED CHECKS PASSED!');
  } finally {
    bots.stop();
    for (const s of sockets) if (s.connected) s.disconnect();
    await new Promise<void>((r) => httpServer.close(() => r()));
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
