import {
  AvatarCustomization,
  CharacterId,
  HangoutZone,
  HeldProp,
  PlayerAction,
  PlayerState,
  RoomState,
  ChatMessage,
  TimeOfDay,
  WeatherType,
} from '../types/game';

export interface NetworkCallbacks {
  onWelcome?: (playerId: string, room: RoomState) => void;
  onPlayerJoined?: (player: PlayerState) => void;
  onPlayerMoved?: (data: {
    playerId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: PlayerAction;
    heldProp?: HeldProp;
    zone?: HangoutZone;
  }) => void;
  onPlayerAction?: (data: { playerId: string; action: PlayerAction; heldProp?: HeldProp }) => void;
  onPlayerCustomized?: (data: { playerId: string; custom: AvatarCustomization }) => void;
  onPlayerVoice?: (data: { playerId: string; isSpeaking: boolean; volume: number }) => void;
  onPlayerLeft?: (playerId: string) => void;
  onChat?: (message: ChatMessage) => void;
  onWeatherChanged?: (weather: WeatherType) => void;
  onTimeChanged?: (timeOfDay: TimeOfDay) => void;
  onZoneChanged?: (data: { playerId: string; zone: HangoutZone }) => void;
  onRadioChanged?: (playing: boolean, stationIndex?: number) => void;
  onConnectionStatus?: (connected: boolean) => void;
}

export function resolveWsUrl(customServerUrl?: string): string | null {
  const saved = customServerUrl?.trim() || localStorage.getItem('chatgaiya_server_url')?.trim();
  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_URL;
  const raw = saved || envUrl;

  if (raw) {
    if (raw.startsWith('ws://') || raw.startsWith('wss://')) return raw;
    if (raw.startsWith('http://')) return raw.replace('http://', 'ws://');
    if (raw.startsWith('https://')) return raw.replace('https://', 'wss://');
    return `wss://${raw}`;
  }

  const isCapacitorNative = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );
  if (isCapacitorNative || window.location.protocol === 'capacitor:' || window.location.protocol === 'file:') {
    return null;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}`;
}

export class GameNetworkClient {
  private ws: WebSocket | null = null;
  private callbacks: NetworkCallbacks = {};
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionallyClosed = false;
  private lastJoinPayload: {
    roomId: string;
    characterId: CharacterId;
    name: string;
    zone?: HangoutZone;
    custom?: AvatarCustomization;
    serverUrl?: string;
  } | null = null;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private localAudioStream: MediaStream | null = null;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(
    roomId: string,
    characterId: CharacterId,
    name: string,
    serverUrl?: string,
    zone?: HangoutZone,
    custom?: AvatarCustomization
  ) {
    this.intentionallyClosed = false;
    this.lastJoinPayload = { roomId, characterId, name, zone, custom, serverUrl };
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const wsUrl = resolveWsUrl(serverUrl);
    if (!wsUrl) {
      this.callbacks.onConnectionStatus?.(false);
      return;
    }

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.callbacks.onConnectionStatus?.(true);
        this.send({
          type: 'join',
          roomId,
          characterId,
          name,
          zone,
          custom,
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch (e) {
          console.error('Failed to parse WS packet:', e);
        }
      };

      this.ws.onclose = () => {
        this.callbacks.onConnectionStatus?.(false);
        if (this.intentionallyClosed || this.reconnectAttempts >= 4) return;
        this.reconnectAttempts += 1;
        this.reconnectTimer = window.setTimeout(() => {
          if (this.lastJoinPayload && !this.intentionallyClosed) {
            this.connect(
              this.lastJoinPayload.roomId,
              this.lastJoinPayload.characterId,
              this.lastJoinPayload.name,
              this.lastJoinPayload.serverUrl,
              this.lastJoinPayload.zone,
              this.lastJoinPayload.custom
            );
          }
        }, 3000);
      };

      this.ws.onerror = () => {};
    } catch {
      this.callbacks.onConnectionStatus?.(false);
    }
  }

  private handleMessage(msg: { type: string; [key: string]: unknown }) {
    switch (msg.type) {
      case 'welcome':
        this.callbacks.onWelcome?.(msg.playerId as string, msg.room as RoomState);
        break;
      case 'player_joined':
        this.callbacks.onPlayerJoined?.(msg.player as PlayerState);
        break;
      case 'player_moved':
        this.callbacks.onPlayerMoved?.(
          msg as unknown as {
            playerId: string;
            x: number;
            y: number;
            z: number;
            yaw: number;
            action: PlayerAction;
            heldProp?: HeldProp;
            zone?: HangoutZone;
          }
        );
        break;
      case 'player_action':
        this.callbacks.onPlayerAction?.(
          msg as unknown as {
            playerId: string;
            action: PlayerAction;
            heldProp?: HeldProp;
          }
        );
        break;
      case 'player_customized':
        this.callbacks.onPlayerCustomized?.(
          msg as unknown as {
            playerId: string;
            custom: AvatarCustomization;
          }
        );
        break;
      case 'player_voice':
        this.callbacks.onPlayerVoice?.(
          msg as unknown as {
            playerId: string;
            isSpeaking: boolean;
            volume: number;
          }
        );
        break;
      case 'player_left':
        this.callbacks.onPlayerLeft?.(msg.playerId as string);
        this.closePeerConnection(msg.playerId as string);
        break;
      case 'chat':
        this.callbacks.onChat?.(msg.message as ChatMessage);
        break;
      case 'weather_changed':
        this.callbacks.onWeatherChanged?.(msg.weather as WeatherType);
        break;
      case 'time_changed':
        this.callbacks.onTimeChanged?.(msg.timeOfDay as TimeOfDay);
        break;
      case 'zone_changed':
        this.callbacks.onZoneChanged?.(msg as unknown as { playerId: string; zone: HangoutZone });
        break;
      case 'radio_changed':
        this.callbacks.onRadioChanged?.(msg.playing as boolean, msg.stationIndex as number | undefined);
        break;
      case 'voice_signal':
        this.handleVoiceSignal(msg.from as string, msg.data);
        break;
    }
  }

  public sendMovement(
    x: number,
    y: number,
    z: number,
    yaw: number,
    action: PlayerAction,
    heldProp?: HeldProp,
    zone?: HangoutZone
  ) {
    this.send({ type: 'move', x, y, z, yaw, action, heldProp, zone });
  }

  public sendAction(action: PlayerAction, heldProp?: HeldProp) {
    this.send({ type: 'action', action, heldProp });
  }

  public sendCustomization(custom: AvatarCustomization) {
    this.send({ type: 'customize', custom });
  }

  public sendZoneChange(zone: HangoutZone) {
    this.send({ type: 'zone_change', zone });
  }

  public sendTimeOfDay(timeOfDay: TimeOfDay) {
    this.send({ type: 'time_of_day', timeOfDay });
  }

  public sendChat(text: string) {
    this.send({ type: 'chat', text });
  }

  public sendVoiceSpeaking(isSpeaking: boolean, volume: number) {
    this.send({ type: 'voice_speaking', isSpeaking, volume });
  }

  public sendWeather(weather: WeatherType) {
    this.send({ type: 'weather', weather });
  }

  public sendRadioToggle() {
    this.send({ type: 'radio_toggle' });
  }

  public sendRadioStation(stationIndex: number) {
    this.send({ type: 'radio_station', stationIndex });
  }

  private send(data: object) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  public setLocalAudioStream(stream: MediaStream) {
    this.localAudioStream = stream;
  }

  private async handleVoiceSignal(fromId: string, signalData: unknown) {
    try {
      const pc = this.getOrCreatePeerConnection(fromId);
      const signal = signalData as RTCSessionDescriptionInit | RTCIceCandidateInit;
      if ('sdp' in signal) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal as RTCSessionDescriptionInit));
        if (signal.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.send({ type: 'voice_signal', to: fromId, data: answer });
        }
      } else if ('candidate' in signal) {
        await pc.addIceCandidate(new RTCIceCandidate(signal as RTCIceCandidateInit));
      }
    } catch {
      // Fallback for restricted ICE
    }
  }

  private getOrCreatePeerConnection(peerId: string): RTCPeerConnection {
    let pc = this.peerConnections.get(peerId);
    if (!pc) {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      if (this.localAudioStream) {
        this.localAudioStream.getTracks().forEach((track) => {
          pc?.addTrack(track, this.localAudioStream!);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          this.send({ type: 'voice_signal', to: peerId, data: event.candidate });
        }
      };

      pc.ontrack = (event) => {
        const audio = new Audio();
        audio.srcObject = event.streams[0];
        audio.play().catch(() => {});
      };

      this.peerConnections.set(peerId, pc);
    }
    return pc;
  }

  private closePeerConnection(peerId: string) {
    const pc = this.peerConnections.get(peerId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(peerId);
    }
  }

  public disconnect() {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.peerConnections.forEach((pc) => pc.close());
    this.peerConnections.clear();
  }
}
