import type { GreedFeastChoice, GuildCrestId, HeroAvatarId } from '../../shared/types.js';
import type { GameEngine } from './gameEngine.js';
import { getKrillionTopicByIndex } from '../../shared/krillionData.js';

// 15 distinct Epic Seven NPC pairs (= 30 players!) — each pair shares ONE unique NPC avatar + adaptive color!
const BOT_PAIR_PRESETS: {
  name: string;
  a: string;
  b: string;
  avatar: HeroAvatarId;
  emblem: GuildCrestId;
}[] = [
  { name: 'Reindeer Squad', a: 'Yufine #1', b: 'Yufine #2', avatar: 'npc1212', emblem: 'crest_wings' },
  { name: 'Moonlight Human', a: 'Luna #1', b: 'Luna #2', avatar: 'npc1214', emblem: 'crest_skull' },
  { name: 'Azimanum Hive', a: 'Azima #1', b: 'Azima #2', avatar: 'npc1186', emblem: 'crest_lotus' },
  { name: 'Scruffy Stars', a: 'Luluca #1', b: 'Luluca #2', avatar: 'npc1240', emblem: 'crest_shield' },
  { name: 'Guinea Pig Trio', a: 'Violet #1', b: 'Violet #2', avatar: 'npc1242', emblem: 'crest_lyre' },
  { name: 'Masked Festival', a: 'Tori #1', b: 'Tori #2', avatar: 'npc1324', emblem: 'crest_dragon' },
  { name: 'Vice-Captain Fist', a: 'Ken #1', b: 'Ken #2', avatar: 'npc1329', emblem: 'crest_fangs' },
  { name: 'Past Phantom', a: 'Sez #1', b: 'Sez #2', avatar: 'npc1327', emblem: 'crest_rose' },
  { name: 'Holy Knight Oath', a: 'Alexa #1', b: 'Alexa #2', avatar: 'npc1380', emblem: 'crest_star' },
  { name: 'Mysterious Veil', a: 'Veil #1', b: 'Veil #2', avatar: 'npc1185', emblem: 'crest_rook' },
  { name: 'Helen Vanguard', a: 'Helen #1', b: 'Helen #2', avatar: 'npc1223', emblem: 'crest_fleur' },
  { name: 'Sheila Guard', a: 'Sheila #1', b: 'Sheila #2', avatar: 'npc1309', emblem: 'crest_eye' },
  { name: 'Winter Twins A', a: 'TwinA #1', b: 'TwinA #2', avatar: 'npc1460', emblem: 'crest_wolf' },
  { name: 'Winter Twins B', a: 'TwinB #1', b: 'TwinB #2', avatar: 'npc1461', emblem: 'crest_axe' },
  { name: 'Rudolph Carol', a: 'Carol #1', b: 'Carol #2', avatar: 'npc1507', emblem: 'crest_spartan' },
];

const FUN_EMOTES = ['NOEL VUI!', 'SPEED CHECK!', 'ARKY!', 'MERRY XMAS!', 'SUS...', 'GG!', 'NOEL!'];

export class BotSimulator {
  private timer: NodeJS.Timeout | null = null;
  private engine: GameEngine;

  constructor(engine: GameEngine) { this.engine = engine; }

  public ensureBotPairs(count = 6): number {
    const existing = Object.values(this.engine.pairs).filter((p) => p.isBot);
    let added = 0;
    for (const pr of BOT_PAIR_PRESETS.slice(0, Math.min(count, BOT_PAIR_PRESETS.length))) {
      if (existing.some((p) => p.name === pr.name)) continue;
      this.engine.hostAddBotPair(pr.name, pr.a, pr.b, pr.avatar, pr.emblem);
      added++;
    }
    const needsFaction = Object.values(this.engine.pairs).some((p) => !p.faction);
    if (added > 0 || needsFaction) {
      this.engine.hostAssignFactions('snake');
    }
    return added;
  }

  public start(): void {
    if (this.timer) return;
    if (Object.values(this.engine.pairs).filter((p) => p.isBot).length === 0) {
      this.ensureBotPairs(6);
    }
    this.engine.botRunning = true;
    this.engine.notifyStateChanged(false);
    this.timer = setInterval(() => this.tick(), 650);
  }

  public stop(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.engine.botRunning = false;
    this.engine.notifyStateChanged(false);
  }

  public isRunning(): boolean { return this.timer !== null; }

  private tick(): void {
    const e = this.engine;
    if (e.paused) return;
    const bots = Object.values(e.players).filter((p) => p.isBot && p.pairId);
    if (!bots.length) return;

    // LOBBY / FINISHED: bots gather warmly around the Christmas Plaza!
    if (e.round === 'LOBBY' || e.round === 'FINISHED') {
      const movers = [...bots].sort(() => Math.random() - 0.5).slice(0, Math.max(3, Math.ceil(bots.length / 4)));
      for (const b of movers) {
        const nx = Math.max(8, Math.min(92, b.x + (Math.random() - 0.5) * 18));
        const ny = Math.max(14, Math.min(88, b.y + (Math.random() - 0.5) * 16));
        e.playerMove(b.id, nx, ny, true);
        if (Math.random() < 0.2) e.playerEmote(b.id, FUN_EMOTES[Math.floor(Math.random() * FUN_EMOTES.length)]);
      }
      e.notifyStateChanged(false);
      return;
    }

    // R1 QUIZ: bots run into A/B/C/D quadrants
    if (e.round === 'QUIZ' && e.quiz.status === 'OPEN') {
      const q = e.content.quizQuestions[e.quiz.questionIndex]; if (!q) return;
      const picks = [...bots].sort(() => Math.random() - 0.5).slice(0, Math.max(2, Math.ceil(bots.length / 6)));
      for (const pick of picks) {
        const opt = Math.random() < 0.72 ? q.correctIndex : (q.correctIndex + 1 + Math.floor(Math.random() * 3)) % 4;
        e.playerSubmitQuiz(pick.id, opt);
      }
      return;
    }

    // R2 OLYMPIA OBSTACLE (2-player draft consensus!)
    if (e.round === 'OBSTACLE' && e.obstacle.activeRowIndex !== null) {
      const rIdx = e.obstacle.activeRowIndex;
      const rs = e.obstacle.rows[rIdx];
      const rc = e.content.obstacles[e.obstacle.puzzleIndex]?.rows[rIdx];
      if (rs?.status === 'OPEN' && rc) {
        const pending = bots.filter((b) => b.pairId && !rs.submissions[b.pairId]);
        if (pending.length && Math.random() < 0.7) {
          const pick = pending[Math.floor(Math.random() * pending.length)];
          const pair = pick.pairId ? e.pairs[pick.pairId] : null;
          const partnerId = pair?.memberIds.find((id) => id !== pick.id);
          const partnerDraft = partnerId ? rs.drafts?.[partnerId]?.text : undefined;
          const ans = partnerDraft && Math.random() < 0.85 ? partnerDraft : (Math.random() < 0.74 ? rc.answer : 'Chịu thua!');
          e.playerSubmitObstacleRow(pick.id, rIdx, ans);
        }
      }
      return;
    }

    // R3 TERRITORY: scale tick burst for up to 30 players!
    if (e.round === 'TERRITORY' && e.territory.phase === 'BLITZ') {
      const now = Date.now();
      const ready = bots.filter((b) => !e.territory.playerProgress[b.id] || now >= e.territory.playerProgress[b.id].cooldownUntil);
      const batch = Math.max(2, Math.min(5, Math.ceil(bots.length / 6)));
      const picks = [...ready].sort(() => Math.random() - 0.5).slice(0, batch);
      for (const b of picks) {
        const qs = e.content.territory.questions;
        const seedOffset = Math.abs(b.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)) % Math.max(1, qs.length);
        const cur = e.territory.playerProgress[b.id]?.questionCursor ?? seedOffset;
        const q = qs[cur % qs.length]; if (!q) continue;
        const opt = Math.random() < 0.76 ? q.correctIndex : (q.correctIndex + 1 + Math.floor(Math.random() * 3)) % 4;
        e.playerAnswerTerritoryBlitz(b.id, opt);
      }
      return;
    }

    // R4 VIDEO RUSH (2-player draft consensus!)
    if (e.round === 'VIDEO_RUSH' && e.videoRush.status === 'PLAYING' && e.videoRush.startedAt && Date.now() - e.videoRush.startedAt > 2000) {
      const item = e.content.videoRush[e.videoRush.itemIndex]; if (!item) return;
      const pending = bots.filter((b) => b.pairId && !e.videoRush.submissions[b.pairId]);
      if (pending.length && Math.random() < 0.7) {
        const pick = pending[Math.floor(Math.random() * pending.length)];
        const pair = pick.pairId ? e.pairs[pick.pairId] : null;
        const partnerId = pair?.memberIds.find((id) => id !== pick.id);
        const partnerDraft = partnerId ? e.videoRush.drafts?.[partnerId]?.text : undefined;
        const ans = partnerDraft && Math.random() < 0.85 ? partnerDraft : (Math.random() < 0.75 ? item.answer : 'Arky?');
        e.playerSubmitVideoAnswer(pick.id, ans);
      }
      return;
    }

    // R5 BOMB PASS: multi-bomb support — bots solve locks AND pick targets!
    if (e.round === 'BOMB_PASS' && e.bombPass.phase === 'ACTIVE' && (e.bombPass.bombs?.length ?? 0) > 0) {
      const allPairIds = Object.keys(e.pairs);
      for (const bomb of e.bombPass.bombs) {
        // Golden gift: bots prefer to KEEP it instead of passing it away!
        if (bomb.kind === 'GOLDEN') continue;
        const pairId = bomb.holderPairId;
        if (bomb.targetSelectEndsAt) {
          const holderBot = bots.find((b) => b.pairId === pairId);
          if (holderBot && Math.random() < 0.75) {
            const targets = allPairIds.filter((id) => id !== pairId);
            if (targets.length > 0) {
              const target = targets[Math.floor(Math.random() * targets.length)];
              e.playerSelectBombTarget(holderBot.id, target);
            }
          }
          continue;
        }
        const cleared = bomb.locksCleared ?? [];
        const holders = bots.filter((b) => b.pairId === pairId && !cleared.includes(b.id));
        if (holders.length && Math.random() < 0.82) {
          const actor = holders[Math.floor(Math.random() * holders.length)];
          const qLen = Math.max(1, e.content.bombPass.questions.length);
          const cur = e.bombPass.playerCursors?.[actor.id] ?? e.bombPass.questionCursor;
          const q = e.content.bombPass.questions[cur % qLen];
          if (q) {
            const opt = Math.random() < 0.8 ? q.correctIndex : (q.correctIndex + 1) % 4;
            e.playerAnswerBomb(actor.id, opt);
          }
        }
      }
      return;
    }

    // R6 GREED FEAST: bots randomly choose SAFE / GREED / GRINCH (and occasionally bluff-switch!)
    if (e.round === 'GREED_FEAST' && (e.greedFeast.phase === 'DISCUSS' || e.greedFeast.phase === 'LOCK')) {
      const choices: GreedFeastChoice[] = ['SAFE', 'GREED', 'GRINCH'];
      const pickRandom = (): GreedFeastChoice => {
        const r = Math.random();
        if (r < 0.36) return 'SAFE';
        if (r < 0.74) return 'GREED';
        return 'GRINCH';
      };
      const pendingPairs = [...new Set(bots.filter((b) => b.pairId && !e.greedFeast.choices[b.pairId]).map((b) => b.pairId!))];
      for (const pairId of pendingPairs.slice(0, 4)) {
        const picked = pickRandom();
        const pairBots = bots.filter((b) => b.pairId === pairId);
        for (const pb of pairBots) {
          e.playerChooseGreedFeast(pb.id, picked);
        }
      }
      // Occasional last-minute mind-game switch during DISCUSS/LOCK
      if (pendingPairs.length === 0 && bots.length > 0 && Math.random() < 0.22) {
        const b = bots[Math.floor(Math.random() * bots.length)];
        if (b.pairId) {
          const cur = e.greedFeast.choices[b.pairId];
          const alts = choices.filter((c) => c !== cur);
          const next = alts[Math.floor(Math.random() * alts.length)];
          for (const pb of bots.filter((x) => x.pairId === b.pairId)) {
            e.playerChooseGreedFeast(pb.id, next);
          }
        }
      }
      return;
    }

    // R7 SURVIVAL CIRCLE: active bot team types a valid uncalled hero (or occasionally times out!)
    if (e.round === 'GLASS_BRIDGE' && e.survivalCircle.phase === 'RUNNING' && e.survivalCircle.currentTurnPairId) {
      const sc = e.survivalCircle;
      const activeBots = bots.filter((b) => b.pairId === sc.currentTurnPairId);
      if (activeBots.length > 0 && sc.turnStartedAt) {
        const elapsed = Date.now() - sc.turnStartedAt;
        if (elapsed >= 2200 && Math.random() < 0.35) {
          const topic = getKrillionTopicByIndex(sc.topicIndex);
          if (topic) {
            const calledSet = new Set(sc.calledItems.map((c) => c.itemId));
            const remaining = topic.items.filter((it) => !calledSet.has(it.id));
            if (remaining.length > 0) {
              const pick = remaining[Math.floor(Math.random() * remaining.length)];
              const bot = activeBots[Math.floor(Math.random() * activeBots.length)];
              e.playerSurvivalSubmit(bot.id, pick.name);
            }
          }
        }
      }
      return;
    }

    // Legacy R7 GLASS BRIDGE fallback
    if (e.round === 'GLASS_BRIDGE' && e.glassBridge.phase === 'CHOOSING') {
      const alivePlayerSet = e.glassBridge.alivePlayerIds ? new Set(e.glassBridge.alivePlayerIds) : null;
      const aliveBots = bots.filter((b) =>
        b.pairId &&
        e.glassBridge.alivePairIds.includes(b.pairId) &&
        (!alivePlayerSet || alivePlayerSet.has(b.id))
      );
      const pending = aliveBots.filter((b) => e.glassBridge.memberChoices?.[b.id] === undefined);
      for (const pick of pending.slice(0, 6)) {
        e.playerChooseBridgeSide(pick.id, Math.random() < 0.5 ? 0 : 1);
      }
      // Cheeky bluff switch for extra crowd comedy!
      if (pending.length === 0 && aliveBots.length > 0 && Math.random() < 0.2) {
        const bluff = aliveBots[Math.floor(Math.random() * aliveBots.length)];
        const cur = e.glassBridge.memberChoices?.[bluff.id] ?? 0;
        e.playerChooseBridgeSide(bluff.id, cur === 0 ? 1 : 0);
      }
      return;
    }

    // R8 SOULBURN FINALE: bots pick pack (both confirm!), optionally arm Soulburn, answer, and buzz to steal!
    if (e.round === 'SOULBURN_FINALE') {
      const sb = e.soulburnFinale;
      if (sb.phase === 'PACK_SELECT' && sb.activePairId) {
        const activeBots = bots.filter((b) => b.pairId === sb.activePairId);
        if (activeBots.length > 0 && Math.random() < 0.45) {
          const packs: [200 | 400 | 600, 200 | 400 | 600, 200 | 400 | 600][] = [
            [200, 200, 400],
            [200, 400, 600],
            [400, 600, 600],
          ];
          const chosen = (sb.packApprovedBy && sb.packApprovedBy.length > 0)
            ? (sb.pack as [200 | 400 | 600, 200 | 400 | 600, 200 | 400 | 600])
            : packs[Math.floor(Math.random() * packs.length)];
          for (const ab of activeBots) {
            e.setSoulburnPack(chosen, true, ab.id);
          }
        }
      } else if (sb.phase === 'QUESTION_OPEN' && sb.activePairId && !sb.submittedText) {
        const activeBot = bots.find((b) => b.pairId === sb.activePairId);
        const q = e.content.soulburnFinale?.questions.find((item) => item.id === sb.currentQuestionId);
        if (activeBot && q && sb.startedAt && Date.now() - sb.startedAt > 2500 && Math.random() < 0.55) {
          const ans = Math.random() < 0.7 ? q.answer : 'Không chắc nữa!';
          e.playerSubmitSoulburnAnswer(activeBot.id, ans);
        }
      } else if (sb.phase === 'STEAL' && !sb.stealBuzzPairId) {
        const stealBots = bots.filter((b) => b.pairId && b.pairId !== sb.activePairId);
        if (stealBots.length > 0 && Math.random() < 0.35) {
          const stealer = stealBots[Math.floor(Math.random() * stealBots.length)];
          e.playerSoulburnStealBuzz(stealer.id);
        }
      }
      return;
    }

    // R9 SPLIT OR STEAL — ONLY the Top 1 Champion Pair participates during DECIDING
    if (e.round === 'SPLIT_STEAL' && e.splitSteal.status === 'DECIDING') {
      const champs = bots.filter(
        (b) => b.pairId === e.splitSteal.championPairId && b.slot && !e.splitSteal.lockedSlots[b.slot]
      );
      if (champs.length && Math.random() < 0.35) {
        e.playerSubmitSplitStealChoice(champs[0].id, Math.random() < 0.6 ? 'SPLIT' : 'STEAL');
      }
    }
  }
}
