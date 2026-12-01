import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AvatarCustomization,
  CharacterId,
  HangoutZone,
  PlayerState,
  RoomState,
  ChatMessage,
  TimeOfDay,
  WeatherType,
} from './src/types/game.js';
import { isValidCharacterId, isValidZone, sanitizeRoomCode } from './src/game/rules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientConnection {
  ws: WebSocket;
  playerId: string;
  roomId: string;
  characterId: CharacterId;
  name: string;
}

const rooms: Map<string, RoomState> = new Map();
const clients: Map<WebSocket, ClientConnection> = new Map();

function getOrCreateRoom(roomId: string): RoomState {
  const cleanId = sanitizeRoomCode(roomId);
  let room = rooms.get(cleanId);
  if (!room) {
    room = {
      roomId: cleanId,
      roomName: cleanId === 'CHATGAIYA-BOND' ? 'চাটগাঁইয়া আড্ডা (Chatgaiya Tong)' : `Room ${cleanId}`,
      maxPlayers: 5,
      weather: 'rain',
      timeOfDay: 'night',
      zone: 'tong_street',
      radioPlaying: true,
      radioStationIndex: 0,
      currentSongTitle: 'FM 92.4 Baul Folk',
      players: {},
    };
    rooms.set(cleanId, room);
  }
  return room;
}

function clampCoord(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', brand: 'CHATGAIYA BOND', uptime: process.uptime(), rooms: rooms.size });
  });

  app.get('/api/rooms', (req, res) => {
    const list = Array.from(rooms.values()).map((r) => ({
      roomId: r.roomId,
      roomName: r.roomName,
      playerCount: Object.keys(r.players).length,
      maxPlayers: r.maxPlayers,
      weather: r.weather,
      zone: r.zone,
    }));
    res.json(list);
  });

  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws: WebSocket) => {
    ws.on('message', (messageData: string) => {
      try {
        const msg = JSON.parse(messageData.toString());

        switch (msg.type) {
          case 'join': {
            const roomId = sanitizeRoomCode(String(msg.roomId || 'CHATGAIYA-BOND'));
            const room = getOrCreateRoom(roomId);

            const prevClient = clients.get(ws);
            if (prevClient) {
              const prevRoom = rooms.get(prevClient.roomId);
              if (prevRoom && prevRoom.players[prevClient.playerId]) {
                delete prevRoom.players[prevClient.playerId];
                broadcastToRoom(prevClient.roomId, ws, {
                  type: 'player_left',
                  playerId: prevClient.playerId,
                });
              }
            }

            if (Object.keys(room.players).length >= room.maxPlayers) {
              ws.send(JSON.stringify({ type: 'error', message: 'Room is full (max 5 crew members)' }));
              return;
            }

            const playerId = String(msg.playerId || `p_${Math.random().toString(36).slice(2, 8)}`).slice(0, 24);
            const characterId: CharacterId = isValidCharacterId(String(msg.characterId))
              ? (msg.characterId as CharacterId)
              : 'avro';
            const name = String(msg.name || 'Brother').trim().slice(0, 18) || 'Brother';
            const zone: HangoutZone = isValidZone(String(msg.zone)) ? (msg.zone as HangoutZone) : room.zone;
            const custom = msg.custom as AvatarCustomization | undefined;

            const clientInfo: ClientConnection = {
              ws,
              playerId,
              roomId,
              characterId,
              name,
            };
            clients.set(ws, clientInfo);

            const existingCount = Object.keys(room.players).length;
            const spawnX = (existingCount - 2) * 1.6;
            const spawnZ = 3.5;

            const newPlayer: PlayerState = {
              id: playerId,
              name,
              characterId,
              x: spawnX,
              y: 0,
              z: spawnZ,
              yaw: Math.PI,
              action: 'idle',
              heldProp: 'cha_glass',
              zone,
              custom,
              isSpeaking: false,
              voiceVolume: 0,
              ping: 25,
            };

            room.players[playerId] = newPlayer;

            ws.send(
              JSON.stringify({
                type: 'welcome',
                playerId,
                room,
              })
            );

            broadcastToRoom(roomId, ws, {
              type: 'player_joined',
              player: newPlayer,
            });
            break;
          }

          case 'move': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (!room) return;

            const p = room.players[client.playerId];
            if (p) {
              p.x = clampCoord(msg.x, -14, 14, p.x);
              p.y = clampCoord(msg.y, 0, 5, p.y);
              p.z = clampCoord(msg.z, -8, 16, p.z);
              p.yaw = typeof msg.yaw === 'number' && Number.isFinite(msg.yaw) ? msg.yaw : p.yaw;
              p.action = msg.action ?? p.action;
              if (msg.heldProp !== undefined) p.heldProp = msg.heldProp;
              if (msg.zone && isValidZone(String(msg.zone))) p.zone = msg.zone as HangoutZone;

              broadcastToRoom(client.roomId, ws, {
                type: 'player_moved',
                playerId: client.playerId,
                x: p.x,
                y: p.y,
                z: p.z,
                yaw: p.yaw,
                action: p.action,
                heldProp: p.heldProp,
                zone: p.zone,
              });
            }
            break;
          }

          case 'action': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (!room) return;
            const p = room.players[client.playerId];
            if (p) {
              p.action = msg.action;
              if (msg.heldProp !== undefined) p.heldProp = msg.heldProp;
              broadcastToRoom(client.roomId, null, {
                type: 'player_action',
                playerId: client.playerId,
                action: p.action,
                heldProp: p.heldProp,
              });
            }
            break;
          }

          case 'customize': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (!room) return;
            const p = room.players[client.playerId];
            if (p && msg.custom) {
              p.custom = msg.custom as AvatarCustomization;
              broadcastToRoom(client.roomId, ws, {
                type: 'player_customized',
                playerId: client.playerId,
                custom: p.custom,
              });
            }
            break;
          }

          case 'zone_change': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (!room || !isValidZone(String(msg.zone))) return;
            const nextZone = msg.zone as HangoutZone;
            const p = room.players[client.playerId];
            if (p) p.zone = nextZone;
            broadcastToRoom(client.roomId, ws, {
              type: 'zone_changed',
              playerId: client.playerId,
              zone: nextZone,
            });
            break;
          }

          case 'time_of_day': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (
              room &&
              (msg.timeOfDay === 'sunset' ||
                msg.timeOfDay === 'night' ||
                msg.timeOfDay === 'midnight' ||
                msg.timeOfDay === 'dawn')
            ) {
              room.timeOfDay = msg.timeOfDay as TimeOfDay;
              broadcastToRoom(client.roomId, null, {
                type: 'time_changed',
                timeOfDay: room.timeOfDay,
              });
            }
            break;
          }

          case 'chat': {
            const client = clients.get(ws);
            if (!client) return;
            const text = String(msg.text || '').trim().slice(0, 160);
            if (!text) return;
            const chatMsg: ChatMessage = {
              id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderId: client.playerId,
              senderName: client.name,
              characterId: client.characterId,
              text,
              timestamp: Date.now(),
            };
            broadcastToRoom(client.roomId, null, {
              type: 'chat',
              message: chatMsg,
            });
            break;
          }

          case 'voice_speaking': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            const vol = clampCoord(msg.volume, 0, 1, 0);
            if (room && room.players[client.playerId]) {
              room.players[client.playerId].isSpeaking = !!msg.isSpeaking;
              room.players[client.playerId].voiceVolume = vol;
            }
            broadcastToRoom(client.roomId, ws, {
              type: 'player_voice',
              playerId: client.playerId,
              isSpeaking: !!msg.isSpeaking,
              volume: vol,
            });
            break;
          }

          case 'voice_signal': {
            const client = clients.get(ws);
            if (!client) return;
            const targetId = msg.to;
            for (const [targetWs, targetClient] of clients.entries()) {
              if (targetClient.playerId === targetId && targetClient.roomId === client.roomId) {
                targetWs.send(
                  JSON.stringify({
                    type: 'voice_signal',
                    from: client.playerId,
                    data: msg.data,
                  })
                );
                break;
              }
            }
            break;
          }

          case 'weather': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (room && (msg.weather === 'rain' || msg.weather === 'clear' || msg.weather === 'night_mist')) {
              room.weather = msg.weather as WeatherType;
              broadcastToRoom(client.roomId, null, {
                type: 'weather_changed',
                weather: room.weather,
              });
            }
            break;
          }

          case 'radio_toggle': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (room) {
              room.radioPlaying = !room.radioPlaying;
              broadcastToRoom(client.roomId, null, {
                type: 'radio_changed',
                playing: room.radioPlaying,
                stationIndex: room.radioStationIndex,
              });
            }
            break;
          }

          case 'radio_station': {
            const client = clients.get(ws);
            if (!client) return;
            const room = rooms.get(client.roomId);
            if (room && typeof msg.stationIndex === 'number') {
              room.radioStationIndex = ((Math.floor(msg.stationIndex) % 5) + 5) % 5;
              broadcastToRoom(client.roomId, null, {
                type: 'radio_changed',
                playing: room.radioPlaying,
                stationIndex: room.radioStationIndex,
              });
            }
            break;
          }
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    });

    ws.on('close', () => {
      const client = clients.get(ws);
      if (client) {
        const room = rooms.get(client.roomId);
        if (room) {
          delete room.players[client.playerId];
          broadcastToRoom(client.roomId, ws, {
            type: 'player_left',
            playerId: client.playerId,
          });
        }
        clients.delete(ws);
      }
    });
  });

  function broadcastToRoom(roomId: string, senderWs: WebSocket | null, data: object) {
    const json = JSON.stringify(data);
    for (const [targetWs, targetClient] of clients.entries()) {
      if (targetClient.roomId === roomId && targetWs !== senderWs && targetWs.readyState === WebSocket.OPEN) {
        targetWs.send(json);
      }
    }
  }

  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.startsWith('/api/')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[CHATGAIYA BOND] Social Hangout Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
