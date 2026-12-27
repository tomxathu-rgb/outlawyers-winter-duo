import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server, type Socket } from 'socket.io';
import type {
  AckResult,
  AudiencePrediction,
  FactionId,
  GameSfxId,
  GreedFeastChoice,
  GuildCrestId,
  HeroAvatarId,
  Role,
  RoundType,
  SoulburnTier,
  SplitStealChoice,
} from '../../shared/types.js';
import { GameEngine } from './gameEngine.js';
import { BotSimulator } from './botSimulator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lightweight .env loader (no external dependency required)
function loadDotEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../../../../.env'),
  ];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = val;
      }
      break;
    } catch {
      // ignore malformed .env
    }
  }
}
loadDotEnv();

interface SocketSession { role: Role | null; playerId?: string; }
interface DiscordOAuthProfile {
  id: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  expiresAt: number;
}

function resolveDir(cands: string[]): string | null {
  for (const d of cands) if (fs.existsSync(d)) return d;
  return null;
}

export function createAppServer(options?: { enablePersistence?: boolean }) {
  const engine = new GameEngine({ enablePersistence: options?.enablePersistence ?? true });
  const bots = new BotSimulator(engine);

  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*', methods: ['GET', 'POST'] } });
  const sessions = new Map<string, SocketSession>();
  const discordTickets = new Map<string, DiscordOAuthProfile>();

  const getDiscordOAuthConfig = (req: express.Request) => {
    const clientId = (process.env.DISCORD_CLIENT_ID || '').trim();
    const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim();
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3001';
    const publicBase = (process.env.PUBLIC_URL || `${proto}://${host}`).replace(/\/+$/, '');
    const redirectUri = (process.env.DISCORD_REDIRECT_URI || `${publicBase}/api/auth/discord/callback`).trim();
    return {
      enabled: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      publicBase,
      redirectUri,
    };
  };

  // Coalesce high-frequency state updates (e.g. player:move / emote / cheer) so 20-30 players
  // moving simultaneously never saturate the Node.js event loop or cause join timeouts.
  const VOLATILE_BROADCAST_MS = 120;
  const URGENT_BROADCAST_MS = 35;
  let broadcastTimer: NodeJS.Timeout | null = null;
  let broadcastDueAt = 0;

  const flushBroadcastState = () => {
    broadcastTimer = null;
    broadcastDueAt = 0;
    let stageCount = 0; let spectatorCount = 0;
    for (const s of sessions.values()) { if (s.role === 'stage') stageCount++; if (s.role === 'spectator') spectatorCount++; }
    engine.stageCount = stageCount; engine.spectatorCount = spectatorCount;
    let cachedStage: ReturnType<typeof engine.sanitizeStateForClient> | null = null;
    let cachedSpectator: ReturnType<typeof engine.sanitizeStateForClient> | null = null;
    for (const [socketId, socket] of io.sockets.sockets) {
      const sess = sessions.get(socketId);
      if (!sess?.role) continue;
      if (sess.role === 'stage') {
        if (!cachedStage) cachedStage = engine.sanitizeStateForClient('stage');
        socket.emit('state:update', cachedStage);
      } else if (sess.role === 'spectator') {
        if (!cachedSpectator) cachedSpectator = engine.sanitizeStateForClient('spectator');
        socket.emit('state:update', cachedSpectator);
      } else {
        socket.emit('state:update', engine.sanitizeStateForClient(sess.role, sess.playerId));
      }
    }
  };

  const broadcastState = (urgent = true) => {
    const delay = urgent ? URGENT_BROADCAST_MS : VOLATILE_BROADCAST_MS;
    const dueAt = Date.now() + delay;
    if (broadcastTimer) {
      if (dueAt >= broadcastDueAt) return;
      clearTimeout(broadcastTimer);
    }
    broadcastDueAt = dueAt;
    broadcastTimer = setTimeout(flushBroadcastState, delay);
  };
  engine.setOnChange((urgent = true) => broadcastState(urgent));

  const emitOne = (socket: Socket) => {
    const sess = sessions.get(socket.id); if (!sess?.role) return;
    socket.emit('state:update', engine.sanitizeStateForClient(sess.role, sess.playerId));
  };
  const reqHost = (s: Socket) => sessions.get(s.id)?.role === 'host';
  const reqPlayer = (s: Socket) => { const x = sessions.get(s.id); return x?.role === 'player' && x.playerId ? x.playerId : null; };

  const mediaDirs = [
    path.resolve(__dirname, '../media'),
    path.resolve(process.cwd(), 'server/media'),
    path.resolve(process.cwd(), 'media'),
    path.resolve(__dirname, '../../media'),
    path.resolve(__dirname, '../../../../media'),
  ].filter((d, idx, arr) => fs.existsSync(d) && arr.indexOf(d) === idx);
  for (const dir of mediaDirs) app.use('/media', express.static(dir));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, roomCode: engine.roomCode, round: engine.round, players: Object.keys(engine.players).length, pairs: Object.keys(engine.pairs).length, botRunning: bots.isRunning(), serverTime: Date.now() });
  });

  app.get('/api/roster', (req, res) => {
    const oauth = getDiscordOAuthConfig(req);
    res.json({
      ok: true,
      roomCode: engine.roomCode,
      eventTitle: engine.content.meta.title,
      discordOAuthEnabled: oauth.enabled,
      players: engine.getPublicRosterStatus(),
      takenAvatars: engine.getTakenAvatars(),
    });
  });

  app.get('/api/round8/questions', (req, res) => {
    const pin = String(req.headers['x-host-pin'] ?? req.query?.pin ?? '');
    if (!engine.verifyHostPin(pin)) {
      res.status(403).json({ ok: false, error: 'Cần xác thực PIN MC để xem kho câu hỏi.' });
      return;
    }
    const questions = engine.getSoulburnQuestionPreviewList();
    res.json({
      ok: true,
      total: questions.length,
      questions,
    });
  });

  app.get('/api/auth/discord', (req, res) => {
    const oauth = getDiscordOAuthConfig(req);
    if (!oauth.enabled) {
      res.status(503).json({ ok: false, error: 'Chưa cấu hình DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET.' });
      return;
    }
    const room = String(req.query.room || engine.roomCode).toUpperCase();
    const state = Buffer.from(JSON.stringify({ room, nonce: crypto.randomBytes(6).toString('hex') })).toString('base64url');
    const params = new URLSearchParams({
      client_id: oauth.clientId,
      response_type: 'code',
      redirect_uri: oauth.redirectUri,
      scope: 'identify',
      state,
    });
    res.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
  });

  app.get('/api/auth/discord/callback', async (req, res) => {
    const oauth = getDiscordOAuthConfig(req);
    const code = String(req.query.code || '');
    let room = engine.roomCode;
    try {
      const parsed = JSON.parse(Buffer.from(String(req.query.state || ''), 'base64url').toString('utf-8')) as { room?: string };
      if (parsed?.room) room = parsed.room.toUpperCase();
    } catch {
      // fallback to engine.roomCode
    }
    if (!oauth.enabled || !code) {
      res.redirect(`/arena?room=${encodeURIComponent(room)}&discordErr=1`);
      return;
    }
    try {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: oauth.clientId,
          client_secret: oauth.clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: oauth.redirectUri,
        }),
      });
      if (!tokenRes.ok) {
        res.redirect(`/arena?room=${encodeURIComponent(room)}&discordErr=token`);
        return;
      }
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        res.redirect(`/arena?room=${encodeURIComponent(room)}&discordErr=token`);
        return;
      }
      const userRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userRes.ok) {
        res.redirect(`/arena?room=${encodeURIComponent(room)}&discordErr=user`);
        return;
      }
      const user = (await userRes.json()) as { id: string; username: string; global_name?: string | null; avatar?: string | null };
      const avatarUrl = user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
        : undefined;
      const ticket = crypto.randomBytes(16).toString('hex');
      const now = Date.now();
      for (const [k, v] of discordTickets) {
        if (v.expiresAt < now) discordTickets.delete(k);
      }
      discordTickets.set(ticket, {
        id: user.id,
        username: user.username,
        globalName: user.global_name || undefined,
        avatarUrl,
        expiresAt: now + 5 * 60 * 1000,
      });
      res.redirect(`/arena?room=${encodeURIComponent(room)}&discordTicket=${encodeURIComponent(ticket)}`);
    } catch {
      res.redirect(`/arena?room=${encodeURIComponent(room)}&discordErr=network`);
    }
  });

  app.get('/api/auth/discord/ticket/:ticket', (req, res) => {
    const t = discordTickets.get(req.params.ticket);
    if (!t || t.expiresAt < Date.now()) {
      res.status(404).json({ ok: false, error: 'Phiên Discord đã hết hạn.' });
      return;
    }
    res.json({ ok: true, discord: { id: t.id, username: t.username, globalName: t.globalName, avatarUrl: t.avatarUrl } });
  });

  app.post('/api/content/reload', (req, res) => {
    const pin = String(req.headers['x-host-pin'] ?? req.body?.pin ?? '');
    if (!engine.verifyHostPin(pin)) { res.status(403).json({ ok: false, error: 'Sai PIN.' }); return; }
    const r = engine.reloadContentFromDisk();
    res.status(r.ok ? 200 : 500).json(r);
  });

  const clientDist = resolveDir([path.resolve(__dirname, '../../../../client/dist'), path.resolve(__dirname, '../../client/dist'), path.resolve(process.cwd(), 'client/dist')]);
  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/') || req.path.startsWith('/media/')) { res.status(404).json({ ok: false }); return; }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  io.on('connection', (socket) => {
    sessions.set(socket.id, { role: null });
    const ackOk = (ack: unknown, res: AckResult<unknown>) => { if (typeof ack === 'function') ack(res); };
    const hg = (ack: unknown) => { if (!reqHost(socket)) { ackOk(ack, { ok: false, error: 'No host auth.' }); return false; } return true; };

    socket.on('stage:join', (p: { pin?: string } | ((r: AckResult<unknown>) => void), maybeAck?: unknown) => {
      const ack = typeof p === 'function' ? p : maybeAck;
      const pin = typeof p === 'object' && p?.pin ? p.pin : '';
      if (!engine.verifyHostPin(pin)) { ackOk(ack, { ok: false, error: 'Sai mã PIN.' }); return; }
      sessions.set(socket.id, { role: 'stage' }); broadcastState(); ackOk(ack, { ok: true });
    });
    socket.on('spectator:join', (ack) => { sessions.set(socket.id, { role: 'spectator' }); broadcastState(); ackOk(ack, { ok: true }); });
    socket.on('host:auth', (p: { pin?: string }, ack) => {
      if (!engine.verifyHostPin(p?.pin ?? '')) { ackOk(ack, { ok: false, error: 'Sai mã PIN.' }); return; }
      sessions.set(socket.id, { role: 'host' }); emitOne(socket); ackOk(ack, { ok: true });
    });
    socket.on('player:join', (p: { roomCode?: string; name?: string; token?: string; avatar?: HeroAvatarId; autoPair?: boolean; solo?: boolean; pairName?: string; discordTicket?: string }, ack) => {
      let discord: { id: string; username: string; globalName?: string; avatarUrl?: string } | undefined;
      if (p?.discordTicket) {
        const t = discordTickets.get(p.discordTicket);
        if (t && t.expiresAt >= Date.now()) {
          discord = { id: t.id, username: t.username, globalName: t.globalName, avatarUrl: t.avatarUrl };
        }
      }
      const testMode = (p?.solo || p?.pairName) ? { solo: Boolean(p?.solo), pairName: p?.pairName } : undefined;
      const r = engine.joinPlayer(p?.roomCode ?? '', p?.name ?? '', p?.token, p?.avatar, Boolean(p?.autoPair), discord, testMode);
      if (r.ok && r.data) {
        if (p?.discordTicket) discordTickets.delete(p.discordTicket);
        sessions.set(socket.id, { role: 'player', playerId: r.data.playerId });
        emitOne(socket);
      }
      ackOk(ack, r);
    });
    socket.on('player:reconnect', (p: { token?: string; autoPair?: boolean; solo?: boolean; pairName?: string }, ack) => {
      const testMode = (p?.solo || p?.pairName) ? { solo: Boolean(p?.solo), pairName: p?.pairName } : undefined;
      const r = engine.reconnectByToken(p?.token ?? '', Boolean(p?.autoPair), testMode);
      if (r.ok && r.data) { sessions.set(socket.id, { role: 'player', playerId: r.data.playerId }); emitOne(socket); }
      ackOk(ack, r);
    });

    // Live Avatar Movement, Emote, & Spectator Cheer
    const pg = (ack: unknown): string | null => {
      const id = reqPlayer(socket);
      if (!id) { ackOk(ack, { ok: false, error: 'Chưa kết nối tài khoản người chơi.' }); return null; }
      return id;
    };
    socket.on('player:move', (p: { x?: number; y?: number }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerMove(id, Number(p?.x ?? 50), Number(p?.y ?? 50))); });
    socket.on('player:setAvatar', (p: { avatar?: HeroAvatarId }, ack) => { const id = pg(ack); if (!id) return; if (!p?.avatar) { ackOk(ack, { ok: false, error: 'Thiếu avatar.' }); return; } ackOk(ack, engine.playerSetAvatar(id, p.avatar)); });
    socket.on('player:emote', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerEmote(id, p?.text ?? '')); });
    socket.on('spectator:cheer', (p: { text?: string; color?: string }, ack) => { ackOk(ack, engine.spectatorCheer(p?.text ?? '', p?.color)); });

    // Pairing & Chat
    socket.on('pair:create', (p: { name?: string; emblem?: GuildCrestId; color?: string; avatar?: HeroAvatarId }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.createPair(id, p?.name ?? '', p?.emblem, p?.color, p?.avatar)); });
    socket.on('pair:join', (p: { pairId?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.joinPair(id, p?.pairId ?? '')); });
    socket.on('pair:leave', (ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.leavePair(id)); });
    socket.on('pair:soloPool', (p: { join?: boolean }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.toggleSoloPool(id, Boolean(p?.join))); });
    socket.on('pair:chat', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.sendPairChat(id, p?.text ?? '')); });
    socket.on('chat:all', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.sendAllChat(id, p?.text ?? '')); });

    // Player Actions
    socket.on('quiz:submit', (p: { optionIndex?: number }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSubmitQuiz(id, Number(p?.optionIndex))); });
    socket.on('obstacle:submitRow', (p: { rowIndex?: number; text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSubmitObstacleRow(id, Number(p?.rowIndex), p?.text ?? '')); });
    socket.on('obstacle:buzzKeyword', (p: { guessText?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerBuzzObstacleKeyword(id, p?.guessText)); });
    socket.on('obstacle:buzzDraft', (p: { guessText?: string }) => { const id = reqPlayer(socket); if (!id) return; engine.playerObstacleBuzzDraft(id, p?.guessText ?? ''); });
    socket.on('obstacle:buzzAnswer', (p: { guessText?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSubmitObstacleKeywordAnswer(id, p?.guessText ?? '')); });
    socket.on('territory:answer', (p: { optionIndex?: number }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerAnswerTerritoryBlitz(id, Number(p?.optionIndex))); });
    socket.on('video:submit', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSubmitVideoAnswer(id, p?.text ?? '')); });
    socket.on('bomb:target', (p: { targetPairId?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSelectBombTarget(id, String(p?.targetPairId ?? ''))); });
    socket.on('bomb:answer', (p: { optionIndex?: number; targetPairId?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerAnswerBomb(id, Number(p?.optionIndex), p?.targetPairId)); });
    socket.on('greed:choose', (p: { choice?: GreedFeastChoice }, ack) => { const id = pg(ack); if (!id) return; if (!p?.choice) { ackOk(ack, { ok: false, error: 'Thiếu lựa chọn.' }); return; } ackOk(ack, engine.playerChooseGreedFeast(id, p.choice)); });
    socket.on('bridge:choose', (p: { side?: 0 | 1 }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerChooseBridgeSide(id, p?.side === 1 ? 1 : 0)); });
    socket.on('survival:submit', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSurvivalSubmit(id, p?.text ?? '')); });
    socket.on('survival:draft', (p: { text?: string }) => { const id = reqPlayer(socket); if (!id) return; engine.playerSurvivalDraft(id, p?.text ?? ''); });
    socket.on('soulburn:setPack', (p: { pack?: SoulburnTier[]; confirm?: boolean }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.setSoulburnPack(p?.pack ?? [200, 400, 600], Boolean(p?.confirm), id)); });
    socket.on('soulburn:toggleArm', (p: { armed?: boolean }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.toggleSoulburnArm(Boolean(p?.armed), id)); });
    socket.on('soulburn:submit', (p: { text?: string }, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSubmitSoulburnAnswer(id, p?.text ?? '')); });
    socket.on('splitSteal:choice', (p: { choice?: SplitStealChoice }, ack) => { const id = pg(ack); if (!id) return; if (p?.choice !== 'SPLIT' && p?.choice !== 'STEAL') { ackOk(ack, { ok: false, error: 'Lựa chọn không hợp lệ.' }); return; } ackOk(ack, engine.playerSubmitSplitStealChoice(id, p.choice)); });
    socket.on('splitSteal:audienceVote', (p: { prediction?: AudiencePrediction }, ack) => { const id = pg(ack); if (!id) return; if (!p?.prediction) { ackOk(ack, { ok: false, error: 'Thiếu dự đoán.' }); return; } ackOk(ack, engine.playerAudienceVote(id, p.prediction)); });

    // Host & Bot
    socket.on('host:setRound', (p: { round?: RoundType }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSetRound(p?.round ?? 'LOBBY')); });
    socket.on('host:setPaused', (p: { paused?: boolean }, ack) => { if (!hg(ack)) return; engine.hostSetPaused(Boolean(p?.paused)); ackOk(ack, { ok: true }); });
    socket.on('host:botSeed', (p: { count?: number } | ((r: AckResult<unknown>) => void), maybeAck?: unknown) => {
      const ack = typeof p === 'function' ? p : maybeAck;
      const count = typeof p === 'object' && p?.count ? Number(p.count) : 6;
      if (!hg(ack)) return;
      ackOk(ack, { ok: true, data: { added: bots.ensureBotPairs(count) } });
    });
    socket.on('host:botToggle', (p: { run?: boolean }, ack) => {
      if (!hg(ack)) return;
      const run = p?.run !== undefined ? Boolean(p.run) : !bots.isRunning();
      if (run) bots.start(); else bots.stop();
      ackOk(ack, { ok: true, data: { running: bots.isRunning() } });
    });
    socket.on('host:roomConfig', (p: { roomCode?: string; webhookUrl?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSetRoomConfig(p?.roomCode, p?.webhookUrl)); });
    socket.on('host:reloadContent', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.reloadContentFromDisk()); });
    socket.on('host:loadRoster', (p: { replace?: boolean } | ((r: AckResult<unknown>) => void), maybeAck?: unknown) => {
      const ack = typeof p === 'function' ? p : maybeAck;
      const replace = typeof p === 'object' && Boolean(p?.replace);
      if (!hg(ack)) return;
      bots.stop();
      ackOk(ack, engine.hostLoadRoster(replace));
    });
    socket.on('host:resetGame', (p: { keepPlayersAndPairs?: boolean }, ack) => { if (!hg(ack)) return; bots.stop(); ackOk(ack, engine.hostResetGame(Boolean(p?.keepPlayersAndPairs))); });
    socket.on('host:summonPair', (ack) => { if (!hg(ack)) return; const r = engine.hostSummonPair(); if (r.ok && r.data) io.emit('summon:reveal', r.data); ackOk(ack, r); });
    socket.on('host:dismissSummon', (ack) => { if (!hg(ack)) return; engine.hostDismissSummon(); ackOk(ack, { ok: true }); });
    socket.on('host:deletePair', (p: { pairId?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostDeletePair(p?.pairId ?? '')); });
    socket.on('host:adjustScore', (p: { pairId?: string; delta?: number; absolute?: boolean }, ack) => {
      if (!hg(ack)) return;
      if (p?.delta === null || p?.delta === undefined) {
        ackOk(ack, { ok: false, error: 'Thiếu giá trị điểm.' });
        return;
      }
      ackOk(ack, engine.hostAdjustScore(p?.pairId ?? '', Number(p.delta), Boolean(p?.absolute)));
    });
    socket.on('host:undo', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostUndo()); });
    socket.on('host:assignFactions', (p: { mode?: 'snake' | 'random' }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostAssignFactions(p?.mode === 'random' ? 'random' : 'snake')); });
    socket.on('host:setPairFaction', (p: { pairId?: string; faction?: FactionId | null }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSetPairFaction(p?.pairId ?? '', p?.faction ?? null)); });
    socket.on('host:sendDiscordLeaderboard', async (p: { note?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, await engine.hostSendDiscordLeaderboard(p?.note)); });

    socket.on('host:quizSelect', (p: { index?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostQuizSelect(Number(p?.index ?? 0))); });
    socket.on('host:quizOpen', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostQuizOpen()); });
    socket.on('host:quizLock', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostQuizLock()); });
    socket.on('host:quizReveal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostQuizReveal()); });

    socket.on('host:obstacleSelect', (p: { index?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleSelect(Number(p?.index ?? 0))); });
    socket.on('host:obstacleOpenRow', (p: { rowIndex?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleOpenRow(Number(p?.rowIndex ?? 0))); });
    socket.on('host:obstacleLockRow', (p: { rowIndex?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleLockRow(Number(p?.rowIndex ?? 0))); });
    socket.on('host:obstacleGrade', (p: { rowIndex?: number; pairId?: string; correct?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleGradeSubmission(Number(p?.rowIndex), p?.pairId ?? '', Boolean(p?.correct))); });
    socket.on('host:obstacleRevealRow', (p: { rowIndex?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleRevealRow(Number(p?.rowIndex ?? 0))); });
    socket.on('host:obstacleJudgeBuzz', (p: { correct?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleJudgeKeywordBuzz(Boolean(p?.correct))); });
    socket.on('host:obstacleRevealKeyword', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostObstacleRevealKeyword()); });

    socket.on('host:territoryStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostTerritoryStartBlitz()); });
    socket.on('host:territoryFinish', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostTerritoryFinishBlitz()); });

    socket.on('host:videoSelect', (p: { index?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostVideoSelect(Number(p?.index ?? 0))); });
    socket.on('host:videoStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostVideoStart()); });
    socket.on('host:videoLock', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostVideoLock()); });
    socket.on('host:videoGrade', (p: { pairId?: string; correct?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostVideoGrade(p?.pairId ?? '', Boolean(p?.correct))); });
    socket.on('host:videoReveal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostVideoReveal()); });

    socket.on('host:bombStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostBombStart()); });
    socket.on('host:bombFinish', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostBombFinish()); });

    socket.on('host:greedStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostGreedStart()); });
    socket.on('host:greedLock', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostGreedLock()); });
    socket.on('host:greedReveal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostGreedReveal()); });
    socket.on('host:greedNext', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostGreedNext()); });

    socket.on('host:bridgeStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostBridgeStart()); });
    socket.on('host:bridgeOpenStep', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostBridgeOpenStep()); });
    socket.on('host:bridgeRevealStep', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostBridgeRevealStep()); });

    socket.on('host:survivalSelectTopic', (p: { topicIndex?: number }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSurvivalSelectTopic(Number(p?.topicIndex ?? 0))); });
    socket.on('host:survivalNextTopic', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSurvivalNextTopic()); });
    socket.on('host:survivalStartPause', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSurvivalStartOrPause()); });
    socket.on('host:survivalReset', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSurvivalReset()); });
    socket.on('host:survivalOverride', (p: { label?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSurvivalOverride(p?.label)); });

    socket.on('host:soulburnSelectPair', (p: { pairId?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnSelectPair(p?.pairId ?? '')); });
    socket.on('host:soulburnSetPack', (p: { pack?: SoulburnTier[]; confirm?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.setSoulburnPack(p?.pack ?? [200, 400, 600], Boolean(p?.confirm))); });
    socket.on('host:soulburnToggleArm', (p: { armed?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.toggleSoulburnArm(Boolean(p?.armed))); });
    socket.on('host:soulburnResetUse', (p: { pairId?: string } | ((r: AckResult<unknown>) => void), maybeAck?: unknown) => {
      const ack = typeof p === 'function' ? p : maybeAck;
      const pairId = typeof p === 'object' && p?.pairId ? String(p.pairId) : undefined;
      if (!hg(ack)) return;
      ackOk(ack, engine.hostSoulburnResetUse(pairId));
    });
    socket.on('host:soulburnOpen', (p: { questionId?: string } | ((r: AckResult<unknown>) => void), maybeAck?: unknown) => {
      const ack = typeof p === 'function' ? p : maybeAck;
      const questionId = typeof p === 'object' && p?.questionId ? String(p.questionId) : undefined;
      if (!hg(ack)) return;
      ackOk(ack, engine.hostSoulburnOpenQuestion(questionId));
    });
    socket.on('host:soulburnLock', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnLockQuestion()); });
    socket.on('host:soulburnJudge', (p: { correct?: boolean }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnJudge(Boolean(p?.correct))); });
    socket.on('host:soulburnSkip', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnSkip()); });
    socket.on('host:soulburnNext', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnNextSlot()); });
    socket.on('soulburn:steal', (_p, ack) => { const id = pg(ack); if (!id) return; ackOk(ack, engine.playerSoulburnStealBuzz(id)); });
    socket.on('host:soulburnOpenSteal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnOpenSteal()); });
    socket.on('host:soulburnSelectStealer', (p: { pairId?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnSelectStealer(p?.pairId ?? '')); });
    socket.on('host:soulburnCloseSteal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnCloseSteal()); });
    socket.on('host:soulburnRevealAnswer', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnRevealAnswer()); });
    socket.on('host:soulburnStealJudge', (p: { correct?: boolean; pairId?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnStealJudge(Boolean(p?.correct), p?.pairId)); });
    socket.on('host:soulburnReset', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSoulburnResetRound()); });
    socket.on('host:soulburnAudioControl', (p: { playing?: boolean; questionId?: string }, ack) => {
      if (!hg(ack)) return;
      const payload = { playing: Boolean(p?.playing), questionId: p?.questionId ?? null };
      for (const [sid, s] of io.sockets.sockets) {
        if (sessions.get(sid)?.role === 'stage') {
          s.emit('soulburn:audioControl', payload);
        }
      }
      ackOk(ack, { ok: true });
    });

    socket.on('host:playSfx', (p: { sfx?: GameSfxId }, ack) => {
      if (!hg(ack)) return;
      if (!p?.sfx) { ackOk(ack, { ok: false, error: 'Thiếu mã SFX.' }); return; }
      for (const [sid, s] of io.sockets.sockets) {
        if (sessions.get(sid)?.role === 'stage') {
          s.emit('stage:sfx', { sfx: p.sfx });
        }
      }
      ackOk(ack, { ok: true });
    });

    socket.on('host:skipCutscene', (ack) => {
      if (!hg(ack)) return;
      io.emit('cutscene:skip');
      ackOk(ack, { ok: true });
    });

    socket.on('host:splitStealChampion', (p: { pairId?: string }, ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSplitStealSelectChampion(p?.pairId ?? '')); });
    socket.on('host:splitStealStart', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSplitStealStartDebate()); });
    socket.on('host:splitStealOpenChoice', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSplitStealOpenChoice()); });
    socket.on('host:splitStealReveal', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSplitStealReveal()); });
    socket.on('host:splitStealReset', (ack) => { if (!hg(ack)) return; ackOk(ack, engine.hostSplitStealReset()); });

    socket.on('disconnect', () => {
      const sess = sessions.get(socket.id); sessions.delete(socket.id);
      if (sess?.role === 'player' && sess.playerId) {
        const stillConnected = Array.from(sessions.values()).some(
          (s) => s.role === 'player' && s.playerId === sess.playerId
        );
        if (!stillConnected) engine.setPlayerConnected(sess.playerId, false);
      }
      else if (sess?.role === 'stage' || sess?.role === 'spectator') broadcastState(false);
    });
  });

  return { app, httpServer, io, engine, bots };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const { httpServer, engine } = createAppServer({ enablePersistence: true });
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Outlawyer's Winter Duo (27.12) running on http://localhost:${port}`);
    console.log(`Room Code: ${engine.roomCode} | Host PIN: ${engine.hostPin}`);
  });
}
