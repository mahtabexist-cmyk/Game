import React, { useEffect, useRef, useState } from 'react';
import { initThreeGameScene, SceneManager } from './game/threeScene';
import { GameNetworkClient } from './game/network';
import {
  AvatarCustomization,
  CharacterId,
  getDefaultCustomization,
  HangoutZone,
  HeldProp,
  PlayerAction,
  PlayerState,
  TimeOfDay,
  WeatherType,
  ChatMessage,
} from './types/game';
import { soundEngine } from './audio/soundEngine';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { MiniGameOverlay } from './components/MiniGameOverlay';
import { PauseModal } from './components/PauseModal';
import { calculateProximityVolume, nextTimeOfDay } from './game/rules';

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);
  const networkRef = useRef<GameNetworkClient | null>(null);

  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused'>('title');
  const [lang, setLang] = useState<'bn' | 'en'>('bn');

  const [localCharacter, setLocalCharacter] = useState<CharacterId>('avro');
  const [localCustom, setLocalCustom] = useState<AvatarCustomization>(() => getDefaultCustomization('avro'));
  const [displayName, setDisplayName] = useState<string>('Brother');
  const [roomId, setRoomId] = useState<string>('CHATGAIYA-BOND');
  const [zone, setZone] = useState<HangoutZone>('tong_street');
  const [localPlayerId, setLocalPlayerId] = useState<string>('local_p');
  const [heldProp, setHeldProp] = useState<HeldProp>('cha_glass');
  const [peers, setPeers] = useState<PlayerState[]>([]);
  const livePeersRef = useRef<Map<string, PlayerState>>(new Map());
  const heldPropRef = useRef<HeldProp>('cha_glass');
  heldPropRef.current = heldProp;

  const [weather, setWeather] = useState<WeatherType>('rain');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [isRadioPlaying, setIsRadioPlaying] = useState<boolean>(true);
  const [radioStationIndex, setRadioStationIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const isMicActiveRef = useRef<boolean>(false);
  isMicActiveRef.current = isMicActive;
  const isWsConnectedRef = useRef<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const [isMiniGameOpen, setIsMiniGameOpen] = useState<boolean>(false);
  const isMiniGameOpenRef = useRef<boolean>(false);
  isMiniGameOpenRef.current = isMiniGameOpen;

  const keysPressed = useRef<Set<string>>(new Set());
  const virtualMoveVector = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const localPos = useRef({ x: 0, y: 0, z: 2.6, yaw: Math.PI });
  const localVelXZ = useRef({ x: 0, z: 0 });
  const localVelY = useRef(0);
  const localAction = useRef<PlayerAction>('idle');
  const zoneRef = useRef<HangoutZone>('tong_street');
  zoneRef.current = zone;
  const lastNetworkSend = useRef(0);

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  useEffect(() => {
    const occupied: CharacterId[] = [localCharacter, ...peers.map((p) => p.characterId)];
    sceneManagerRef.current?.syncCrewOccupancy(occupied);
  }, [localCharacter, peers]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setRoomId(roomParam.toUpperCase());
    }
    const autoStartParam = params.get('autostart');
    if (autoStartParam === '1') {
      setTimeout(() => {
        handleStartHangout(
          'avro',
          'Brother',
          roomParam?.toUpperCase() || 'CHATGAIYA-BOND',
          'tong_street',
          getDefaultCustomization('avro')
        );
      }, 200);
    }
  }, []);

  useEffect(() => {
    if (!canvasContainerRef.current) return;

    let manager: SceneManager | null = null;
    try {
      manager = initThreeGameScene(canvasContainerRef.current);
      sceneManagerRef.current = manager;
    } catch (err) {
      console.warn('3D WebGL scene initialization skipped:', err);
      sceneManagerRef.current = null;
      return;
    }

    const handleResize = () => {
      if (canvasContainerRef.current && manager) {
        manager.handleResize(
          canvasContainerRef.current.clientWidth,
          canvasContainerRef.current.clientHeight
        );
      }
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
    resizeObserver?.observe(canvasContainerRef.current);

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      manager?.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  const performJump = () => {
    if (localPos.current.y <= 0.02) {
      localVelY.current = 6.2;
      if (localAction.current === 'sit_bench') {
        localAction.current = 'idle';
        sceneManagerRef.current?.setLocalAction('idle');
        networkRef.current?.sendAction('idle');
      }
    }
  };

  const handleToggleMic = async () => {
    if (isMicActiveRef.current) {
      soundEngine.disableMicrophone();
      setIsMicActive(false);
      networkRef.current?.sendVoiceSpeaking(false, 0);
    } else {
      const granted = await soundEngine.enableMicrophone();
      setIsMicActive(granted);
      networkRef.current?.sendVoiceSpeaking(granted, granted ? 0.5 : 0);
    }
  };

  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) return;
      keysPressed.current.add(e.code);

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (isMiniGameOpenRef.current && e.code === 'Escape') {
          setIsMiniGameOpen(false);
          return;
        }
        setGameState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
        return;
      }

      if (gameState !== 'playing') return;

      if (e.code === 'Space') {
        e.preventDefault();
        performJump();
      } else if (e.code === 'KeyC') {
        triggerAction('sip_tea', 'cha_glass');
        soundEngine.playChaiSip();
      } else if (e.code === 'KeyF') {
        triggerAction('smoke_puff');
        soundEngine.playSmokePuff();
      } else if (e.code === 'KeyE') {
        triggerAction(localAction.current === 'sit_bench' ? 'idle' : 'sit_bench');
      } else if (e.code === 'KeyM') {
        handleToggleMic();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
    };

    const handleBlur = () => {
      keysPressed.current.clear();
      virtualMoveVector.current = { x: 0, y: 0 };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleBlur);
    };
  }, [gameState]);

  useEffect(() => {
    const manager = sceneManagerRef.current;
    if (gameState !== 'playing') {
      manager?.setFrameCallback(null);
      return;
    }

    const stepFrame = (dt: number, now: number) => {
      let inputX = virtualMoveVector.current.x;
      let inputZ = virtualMoveVector.current.y;

      if (keysPressed.current.has('KeyA') || keysPressed.current.has('ArrowLeft')) inputX -= 1;
      if (keysPressed.current.has('KeyD') || keysPressed.current.has('ArrowRight')) inputX += 1;
      if (keysPressed.current.has('KeyW') || keysPressed.current.has('ArrowUp')) inputZ -= 1;
      if (keysPressed.current.has('KeyS') || keysPressed.current.has('ArrowDown')) inputZ += 1;

      const isSprinting = keysPressed.current.has('ShiftLeft') || keysPressed.current.has('ShiftRight');
      const maxSpeed = isSprinting ? 5.2 : 3.2;

      const mag = Math.hypot(inputX, inputZ);
      let targetVx = 0;
      let targetVz = 0;
      let turnRate = 0;

      if (mag > 0.05) {
        const clampedMag = Math.min(mag, 1);
        const normX = (inputX / mag) * clampedMag;
        const normZ = (inputZ / mag) * clampedMag;

        const camYaw = manager ? manager.getCameraYaw() : 0;
        const worldX = normX * Math.cos(camYaw) + normZ * Math.sin(camYaw);
        const worldZ = -normX * Math.sin(camYaw) + normZ * Math.cos(camYaw);

        targetVx = worldX * maxSpeed;
        targetVz = worldZ * maxSpeed;

        const targetYaw = Math.atan2(worldX, worldZ);
        const prevYaw = localPos.current.yaw;
        localPos.current.yaw = lerpAngle(prevYaw, targetYaw, 1 - Math.exp(-13 * dt));
        let yawDiff = ((localPos.current.yaw - prevYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        turnRate = yawDiff / Math.max(dt, 0.008);

        if (localAction.current !== 'sit_bench') {
          localAction.current = isSprinting ? 'run' : 'walk';
        }
      }

      // Smooth acceleration & deceleration curve (no harsh step-stops)
      const accelRate = mag > 0.05 ? 14 : 16;
      const velBlend = 1 - Math.exp(-accelRate * dt);
      localVelXZ.current.x += (targetVx - localVelXZ.current.x) * velBlend;
      localVelXZ.current.z += (targetVz - localVelXZ.current.z) * velBlend;

      const actualSpeed = Math.hypot(localVelXZ.current.x, localVelXZ.current.z);
      if (actualSpeed > 0.03) {
        localPos.current.x = Math.max(-12, Math.min(12, localPos.current.x + localVelXZ.current.x * dt));
        localPos.current.z = Math.max(-6, Math.min(14, localPos.current.z + localVelXZ.current.z * dt));
      } else if (mag <= 0.05 && (localAction.current === 'walk' || localAction.current === 'run')) {
        localAction.current = 'idle';
      }

      if (localPos.current.y > 0 || localVelY.current > 0) {
        localVelY.current -= 18 * dt;
        localPos.current.y += localVelY.current * dt;
        if (localPos.current.y <= 0) {
          localPos.current.y = 0;
          localVelY.current = 0;
        }
      }

      const isGrounded = localPos.current.y <= 0.03;

      if (manager) {
        const micVol = isMicActiveRef.current ? soundEngine.getMicVolume() : 0;
        const isSpeaking = isMicActiveRef.current && micVol > 0.12;

        manager.updateLocalTransform(
          localPos.current.x,
          localPos.current.y,
          localPos.current.z,
          localPos.current.yaw,
          dt,
          localAction.current,
          actualSpeed,
          isSpeaking,
          isGrounded,
          turnRate
        );

        livePeersRef.current.forEach((peer) => {
          const peerSpeed = peer.action === 'run' ? 5.2 : peer.action === 'walk' ? 3.2 : 0;
          manager.updateRemoteTransform(
            peer.id,
            peer.x,
            peer.y,
            peer.z,
            peer.yaw,
            dt,
            peer.action,
            peerSpeed,
            peer.isSpeaking,
            peer.heldProp,
            peer.zone
          );

          const proxVol = calculateProximityVolume(
            { x: localPos.current.x, z: localPos.current.z },
            { x: peer.x, z: peer.z }
          );
          peer.voiceVolume = (peer.voiceVolume || 0) * proxVol;
        });

        if (now - lastNetworkSend.current > 65) {
          lastNetworkSend.current = now;
          networkRef.current?.sendMovement(
            localPos.current.x,
            localPos.current.y,
            localPos.current.z,
            localPos.current.yaw,
            localAction.current,
            heldPropRef.current,
            zoneRef.current
          );

          if (isSpeaking) {
            networkRef.current?.sendVoiceSpeaking(true, micVol);
          }
        }
      }
    };

    if (manager) {
      manager.setFrameCallback(stepFrame);
      return () => manager.setFrameCallback(null);
    }

    let animFrame = 0;
    let lastTick = performance.now();
    const fallbackLoop = (now: number) => {
      const dt = Math.min((now - lastTick) / 1000, 0.05);
      lastTick = now;
      stepFrame(dt, now);
      animFrame = requestAnimationFrame(fallbackLoop);
    };
    animFrame = requestAnimationFrame(fallbackLoop);
    return () => cancelAnimationFrame(animFrame);
  }, [gameState]);

  const handleStartHangout = (
    selectedChar: CharacterId,
    nick: string,
    targetRoom: string,
    selectedZone: HangoutZone,
    custom: AvatarCustomization,
    serverUrl?: string
  ) => {
    soundEngine.init();
    soundEngine.playRickshawBell();
    soundEngine.setRain(weather === 'rain');
    soundEngine.setZoneAmbience(selectedZone);
    soundEngine.startRadioTune();

    localPos.current = { x: 0, y: 0, z: 2.6, yaw: Math.PI };
    localVelXZ.current = { x: 0, z: 0 };
    localVelY.current = 0;
    localAction.current = 'idle';

    setLocalCharacter(selectedChar);
    setLocalCustom(custom);
    setDisplayName(nick);
    setRoomId(targetRoom);
    setZone(selectedZone);

    const manager = sceneManagerRef.current;
    if (manager) {
      manager.setZone(selectedZone);
      manager.setTimeOfDay(timeOfDay);
      manager.setCameraMode('playing');
      const avatar = manager.spawnLocalAvatar(selectedChar, nick, custom);
      avatar.setHeldProp('cha_glass');
      manager.syncCrewOccupancy([selectedChar]);
    }

    networkRef.current?.disconnect();
    const net = new GameNetworkClient({
      onConnectionStatus: (connected) => {
        isWsConnectedRef.current = connected;
      },
      onWelcome: (id, room) => {
        setLocalPlayerId(id);
        setWeather(room.weather);
        if (room.timeOfDay) {
          setTimeOfDay(room.timeOfDay);
          manager?.setTimeOfDay(room.timeOfDay);
        }
        setIsRadioPlaying(room.radioPlaying);
        if (typeof room.radioStationIndex === 'number') {
          setRadioStationIndex(room.radioStationIndex);
          soundEngine.setRadioStation(room.radioStationIndex);
        }
        manager?.setWeather(room.weather);

        const peerList = Object.values(room.players).filter((p) => p.id !== id);
        livePeersRef.current.clear();
        peerList.forEach((p) => livePeersRef.current.set(p.id, { ...p }));
        setPeers(peerList);
        peerList.forEach((p) => {
          manager?.addRemoteAvatar(p.id, p.characterId, p.name, p.custom);
        });
      },
      onPlayerJoined: (newPlayer) => {
        livePeersRef.current.set(newPlayer.id, { ...newPlayer });
        setPeers(Array.from(livePeersRef.current.values()));
        manager?.addRemoteAvatar(newPlayer.id, newPlayer.characterId, newPlayer.name, newPlayer.custom);
        soundEngine.playEmoteSound('salam');
      },
      onPlayerMoved: (data) => {
        const existing = livePeersRef.current.get(data.playerId);
        if (existing) {
          existing.x = data.x;
          existing.y = data.y;
          existing.z = data.z;
          existing.yaw = data.yaw;
          existing.action = data.action;
          if (data.heldProp) existing.heldProp = data.heldProp;
          if (data.zone) existing.zone = data.zone;
        }
      },
      onPlayerAction: (data) => {
        if (data.action === 'smoke_puff') {
          manager?.triggerRemoteSmokeRing(data.playerId);
        }
        const existing = livePeersRef.current.get(data.playerId);
        if (existing) {
          existing.action = data.action;
          if (data.heldProp) existing.heldProp = data.heldProp;
        }
        setPeers((prev) =>
          prev.map((p) =>
            p.id === data.playerId ? { ...p, action: data.action, heldProp: data.heldProp || p.heldProp } : p
          )
        );
      },
      onPlayerCustomized: (data) => {
        manager?.updateRemoteCustomization(data.playerId, data.custom);
        const existing = livePeersRef.current.get(data.playerId);
        if (existing) existing.custom = data.custom;
        setPeers((prev) => prev.map((p) => (p.id === data.playerId ? { ...p, custom: data.custom } : p)));
      },
      onPlayerVoice: (data) => {
        const existing = livePeersRef.current.get(data.playerId);
        if (existing) {
          const flipped = existing.isSpeaking !== data.isSpeaking;
          existing.isSpeaking = data.isSpeaking;
          existing.voiceVolume = data.volume;
          if (flipped) {
            setPeers(Array.from(livePeersRef.current.values()));
          }
        }
      },
      onPlayerLeft: (leavingId) => {
        livePeersRef.current.delete(leavingId);
        setPeers(Array.from(livePeersRef.current.values()));
        manager?.removeRemoteAvatar(leavingId);
      },
      onChat: (msg) => {
        setChatMessages((prev) => [...prev.slice(-15), msg]);
      },
      onWeatherChanged: (newWeather) => {
        setWeather(newWeather);
        manager?.setWeather(newWeather);
        soundEngine.setRain(newWeather === 'rain');
      },
      onTimeChanged: (tod) => {
        setTimeOfDay(tod);
        manager?.setTimeOfDay(tod);
      },
      onZoneChanged: (data) => {
        const existing = livePeersRef.current.get(data.playerId);
        if (existing) existing.zone = data.zone;
        setPeers((prev) =>
          prev.map((p) => (p.id === data.playerId ? { ...p, zone: data.zone } : p))
        );
      },
      onRadioChanged: (playing, stIdx) => {
        setIsRadioPlaying(playing);
        if (typeof stIdx === 'number') {
          setRadioStationIndex(stIdx);
          soundEngine.setRadioStation(stIdx);
        }
        if (playing) soundEngine.startRadioTune();
        else soundEngine.stopRadioTune();
      },
    });

    net.connect(targetRoom, selectedChar, nick, serverUrl, selectedZone, custom);
    networkRef.current = net;
    setGameState('playing');
  };

  const triggerAction = (action: PlayerAction, prop?: HeldProp) => {
    localAction.current = action;
    if (prop) setHeldProp(prop);

    sceneManagerRef.current?.setLocalAction(action, prop);
    if (action === 'smoke_puff') {
      sceneManagerRef.current?.triggerSmokeRing();
    }
    networkRef.current?.sendAction(action, prop);

    if (['sip_tea', 'smoke_puff', 'salam', 'laugh'].includes(action)) {
      setTimeout(() => {
        if (localAction.current === action) {
          localAction.current = 'idle';
          sceneManagerRef.current?.setLocalAction('idle');
          networkRef.current?.sendAction('idle');
        }
      }, 2500);
    }
  };

  const handleChangeZone = (nextZone: HangoutZone) => {
    setZone(nextZone);
    localPos.current = { x: 0, y: 0, z: 2.6, yaw: Math.PI };
    sceneManagerRef.current?.setZone(nextZone);
    soundEngine.setZoneAmbience(nextZone);
    soundEngine.playRickshawBell();
    networkRef.current?.sendZoneChange(nextZone);
  };

  const handleCycleTime = () => {
    const nextTod = nextTimeOfDay(timeOfDay);
    setTimeOfDay(nextTod);
    sceneManagerRef.current?.setTimeOfDay(nextTod);
    networkRef.current?.sendTimeOfDay(nextTod);
  };

  const handleUpdateCustom = (nextCustom: AvatarCustomization) => {
    setLocalCustom(nextCustom);
    sceneManagerRef.current?.setLocalCustomization(nextCustom);
    networkRef.current?.sendCustomization(nextCustom);
  };

  const handleNextRadioStation = () => {
    soundEngine.nextRadioStation();
    const idx = soundEngine.getStationIndex();
    setRadioStationIndex(idx);
    if (!isRadioPlaying) {
      setIsRadioPlaying(true);
      soundEngine.startRadioTune();
    }
    networkRef.current?.sendRadioStation(idx);
  };

  const handleToggleRadio = () => {
    const nextState = !isRadioPlaying;
    setIsRadioPlaying(nextState);
    if (nextState) soundEngine.startRadioTune();
    else soundEngine.stopRadioTune();
    networkRef.current?.sendRadioToggle();
  };

  const handleToggleWeather = () => {
    const nextWeather: WeatherType =
      weather === 'rain' ? 'night_mist' : weather === 'night_mist' ? 'clear' : 'rain';
    setWeather(nextWeather);
    sceneManagerRef.current?.setWeather(nextWeather);
    soundEngine.setRain(nextWeather === 'rain');
    networkRef.current?.sendWeather(nextWeather);
  };

  const handleToggleMute = () => {
    const muted = soundEngine.toggleMute();
    setIsMuted(muted);
  };

  const handleSendChat = (text: string) => {
    networkRef.current?.sendChat(text);
    if (!isWsConnectedRef.current) {
      setChatMessages((prev) => [
        ...prev.slice(-15),
        {
          id: `local_${Date.now()}`,
          senderId: localPlayerId,
          senderName: displayName,
          characterId: localCharacter,
          text,
          timestamp: Date.now(),
        },
      ]);
    }
  };

  const handleExitToTitle = () => {
    networkRef.current?.disconnect();
    soundEngine.disableMicrophone();
    soundEngine.stopRadioTune();
    soundEngine.stopAmbience();
    soundEngine.setRain(false);
    setIsMicActive(false);
    livePeersRef.current.clear();
    setPeers([]);
    sceneManagerRef.current?.setFrameCallback(null);
    sceneManagerRef.current?.clearSessionAvatars();
    sceneManagerRef.current?.syncCrewOccupancy([]);
    sceneManagerRef.current?.setZone('tong_street');
    sceneManagerRef.current?.setCameraMode('title');
    setGameState('title');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      <div ref={canvasContainerRef} className="absolute inset-0 w-full h-full z-0 pointer-events-auto" />

      {gameState === 'title' && (
        <TitleScreen
          onStart={handleStartHangout}
          onPreviewChange={(charId, custom, previewZone) => {
            sceneManagerRef.current?.updateCrewCustomization(charId, custom);
            sceneManagerRef.current?.setZone(previewZone);
          }}
          lang={lang}
          onToggleLang={() => setLang(lang === 'bn' ? 'en' : 'bn')}
        />
      )}

      {gameState === 'playing' && (
        <GameHUD
          localPlayer={{
            id: localPlayerId,
            characterId: localCharacter,
            name: displayName,
            heldProp,
            custom: localCustom,
          }}
          peers={peers}
          roomId={roomId}
          zone={zone}
          weather={weather}
          timeOfDay={timeOfDay}
          isRadioPlaying={isRadioPlaying}
          radioStationIndex={radioStationIndex}
          isMuted={isMuted}
          isMicActive={isMicActive}
          lang={lang}
          chatMessages={chatMessages}
          onTriggerAction={triggerAction}
          onJump={performJump}
          onChangeZone={handleChangeZone}
          onCycleTime={handleCycleTime}
          onNextRadioStation={handleNextRadioStation}
          onUpdateCustom={handleUpdateCustom}
          onToggleMic={handleToggleMic}
          onToggleRadio={handleToggleRadio}
          onToggleMute={handleToggleMute}
          onToggleWeather={handleToggleWeather}
          onToggleLang={() => setLang(lang === 'bn' ? 'en' : 'bn')}
          onOpenMiniGame={() => setIsMiniGameOpen(true)}
          onOpenMenu={() => setGameState('paused')}
          onSendChat={handleSendChat}
          onVirtualMove={(vx, vy) => {
            virtualMoveVector.current = { x: vx, y: vy };
          }}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          isOpen={true}
          roomId={roomId}
          playerCount={1 + peers.length}
          lang={lang}
          onResume={() => setGameState('playing')}
          onExitTitle={handleExitToTitle}
        />
      )}

      <MiniGameOverlay
        isOpen={isMiniGameOpen}
        onClose={() => setIsMiniGameOpen(false)}
        lang={lang}
        onSmokeRingPuffed={() => {
          sceneManagerRef.current?.triggerSmokeRing();
        }}
      />
    </div>
  );
}
