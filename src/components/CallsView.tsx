import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Trash2,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { CallRecord, CallType, SupportedLang, UserPublic } from '../types/sowchat';
import {
  addCallIceCandidate,
  deleteCallRecord,
  sendMessage,
  subscribeCallDoc,
  subscribeCallIceCandidates,
  updateCallRecord,
} from '../services/firestoreService';
import { formatDuration, formatMessageTime } from '../utils/validation';
import {
  mergeIceServers,
  RESILIENT_INTERNATIONAL_STUN_SERVERS,
  shouldTriggerIceRestart,
} from '../utils/installAndCallHelpers';
import { Avatar } from './Avatar';

async function fetchIceServers(): Promise<RTCIceServer[]> {
  try {
    const resp = await fetch('/api/turn-credentials', { cache: 'no-store' });
    if (resp.ok) {
      const data = (await resp.json()) as { iceServers?: RTCIceServer[] };
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        return mergeIceServers(data.iceServers);
      }
    }
  } catch {
    // Graceful fallback to international STUN servers
  }
  return RESILIENT_INTERNATIONAL_STUN_SERVERS;
}

interface CallsHistoryViewProps {
  t: Translations;
  lang: SupportedLang;
  currentUser: UserPublic;
  calls: CallRecord[];
  usersById: Record<string, UserPublic>;
  onStartCall: (type: CallType, calleeIds: string[], isGroup: boolean, convId?: string) => void;
}

export const CallsHistoryView: React.FC<CallsHistoryViewProps> = ({
  t,
  lang,
  currentUser,
  calls,
  usersById,
  onStartCall,
}) => {
  const [deletingCallId, setDeletingCallId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);

  const sorted = [...calls].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };

  useEffect(() => clearLongPress, []);

  const handlePointerDown = (callId: string, e: React.PointerEvent) => {
    longPressedRef.current = false;
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setDeleteError('');
      setDeletingCallId(callId);
    }, 480);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pressOriginRef.current) return;
    const dx = Math.abs(e.clientX - pressOriginRef.current.x);
    const dy = Math.abs(e.clientY - pressOriginRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const handleDeleteOne = async (callId: string) => {
    if (busy) return;
    setBusy(true);
    setDeleteError('');
    try {
      await deleteCallRecord(callId);
      setDeletingCallId(null);
    } catch {
      setDeleteError("Impossible de supprimer cet appel pour le moment.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (busy || sorted.length === 0) return;
    setBusy(true);
    setDeleteError('');
    try {
      const results = await Promise.allSettled(sorted.map((c) => deleteCallRecord(c.id)));
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      if (failedCount > 0) {
        setDeleteError(`${failedCount} appel(s) n'ont pas pu être supprimés.`);
      } else {
        setDeletingCallId(null);
        setConfirmDeleteAll(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const selectedCall = sorted.find((c) => c.id === deletingCallId) || null;

  return (
    <div className="h-full overflow-y-auto sow-app-bg p-6 pb-24 lg:pb-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            {t.callHistory}
          </h1>
          {sorted.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setConfirmDeleteAll(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 border border-rose-200/80 dark:border-rose-800/60 shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Supprimer tout</span>
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Appuyez longuement sur un appel de l’historique pour le supprimer ou tout effacer.
        </p>

        {deleteError && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
            {deleteError}
          </div>
        )}

        {sorted.length === 0 ? (
          <div className="py-16 text-center bg-white/85 dark:bg-slate-900/85 border border-indigo-200/70 dark:border-indigo-800/60 rounded-2xl">
            <Phone className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.noCalls}</p>
          </div>
        ) : (
          <ul className="bg-white/90 dark:bg-[#0f1730]/90 border border-indigo-200/70 dark:border-indigo-800/60 rounded-2xl divide-y divide-indigo-100 dark:divide-slate-800">
            {sorted.map((c) => {
              const isOut = c.callerId === currentUser.uid;
              const targetId = isOut ? c.calleeIds[0] || '' : c.callerId;
              const target = usersById[targetId];
              const label = isOut ? target?.fullName || 'Contact' : c.callerName;
              const Icon =
                c.status === 'missed' || c.status === 'declined'
                  ? PhoneMissed
                  : isOut
                    ? PhoneOutgoing
                    : PhoneIncoming;

              return (
                <li
                  key={c.id}
                  onPointerDown={(e) => handlePointerDown(c.id, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    clearLongPress();
                    setDeleteError('');
                    setDeletingCallId(c.id);
                  }}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 group relative select-none touch-pan-y cursor-pointer active:bg-indigo-50/60 dark:active:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={label} src={isOut ? target?.photoUrl : c.callerPhoto} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {label} {c.isGroup ? '· Groupe' : ''}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono tabular-nums">
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            c.status === 'missed' || c.status === 'declined'
                              ? 'text-red-600'
                              : 'text-blue-800 dark:text-violet-400'
                          }`}
                        />
                        <span>{isOut ? t.outgoing : c.status === 'missed' ? t.missed : t.incoming}</span>
                        <span>·</span>
                        <span>{formatMessageTime(c.createdAt, lang)}</span>
                        {c.durationSec > 0 && (
                          <>
                            <span>·</span>
                            <span>{formatDuration(c.durationSec)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Effacer cet appel"
                      title="Effacer de l’historique"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteError('');
                        setDeletingCallId(c.id);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={c.type === 'video' ? t.videoCall : t.audioCall}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (longPressedRef.current) return;
                        onStartCall(c.type, isOut ? c.calleeIds : [c.callerId], c.isGroup, c.conversationId);
                      }}
                      className="p-2.5 rounded-xl bg-indigo-50 dark:bg-slate-800 hover:bg-gradient-to-r hover:from-blue-800 hover:to-violet-700 hover:text-white text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {c.type === 'video' ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Long-press / Delete Call Action Modal */}
      {selectedCall && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
          onClick={() => !busy && setDeletingCallId(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Historique d’appel
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Voulez-vous supprimer cet appel ou tout l’historique ?
            </p>
            {deleteError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteOne(selectedCall.id)}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {busy ? 'Suppression…' : 'Supprimer cet appel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteAll()}
                className="w-full py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 disabled:opacity-50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold"
              >
                Supprimer tout l’historique
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeletingCallId(null)}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete All Modal */}
      {confirmDeleteAll && !selectedCall && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !busy && setConfirmDeleteAll(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Supprimer tout l’historique ?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tous les {sorted.length} appel(s) affichés seront effacés définitivement.
            </p>
            {deleteError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
            )}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteAll(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteAll()}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {busy ? 'Suppression…' : 'Tout supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ActiveCallOverlayProps {
  t: Translations;
  call: CallRecord;
  currentUser: UserPublic;
  peerName: string;
  peerPhoto?: string;
  onClose: () => void;
}

export const ActiveCallOverlay: React.FC<ActiveCallOverlayProps> = ({
  t,
  call,
  currentUser,
  peerName,
  peerPhoto,
  onClose,
}) => {
  const isCaller = call.callerId === currentUser.uid;
  const [status, setStatus] = useState(call.status);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(call.type === 'audio');
  const [speaker, setSpeaker] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [permError, setPermError] = useState('');

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const callDocRef = useRef<CallRecord>(call);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const iceRestartTimerRef = useRef<number | null>(null);
  const answeredRef = useRef(false);
  const remoteOfferAppliedRef = useRef(false);
  const remoteAnswerAppliedRef = useRef(false);
  const closedRef = useRef(false);

  const cleanupMedia = () => {
    if (iceRestartTimerRef.current !== null) {
      window.clearTimeout(iceRestartTimerRef.current);
      iceRestartTimerRef.current = null;
    }
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    localStreamRef.current = null;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
  };

  const closeOnce = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    cleanupMedia();
    onClose();
  };

  const flushPendingIce = async (pc: RTCPeerConnection) => {
    while (pendingIceRef.current.length > 0) {
      const cand = pendingIceRef.current.shift();
      if (!cand) continue;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidate
      }
    }
  };

  const attachLocalTracksAndHandlers = (pc: RTCPeerConnection, stream: MediaStream) => {
    const remote = new MediaStream();
    remoteStreamRef.current = remote;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;

    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

    pc.ontrack = (ev) => {
      const incomingStream = ev.streams[0];
      if (incomingStream) {
        incomingStream.getTracks().forEach((tr) => {
          if (!remote.getTracks().some((t0) => t0.id === tr.id)) {
            remote.addTrack(tr);
          }
        });
      } else {
        remote.addTrack(ev.track);
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remote;
        void remoteAudioRef.current.play().catch(() => undefined);
      }
      if (ev.track.kind === 'video') {
        setHasRemoteVideo(true);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remote;
          void remoteVideoRef.current.play().catch(() => undefined);
        }
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        void addCallIceCandidate(call.id, currentUser.uid, ev.candidate.toJSON());
      }
    };

    const handleStateSync = () => {
      const st = pc.connectionState;
      const iceSt = pc.iceConnectionState;

      if (st === 'connected' || iceSt === 'connected' || iceSt === 'completed') {
        if (iceRestartTimerRef.current !== null) {
          window.clearTimeout(iceRestartTimerRef.current);
          iceRestartTimerRef.current = null;
        }
        setReconnecting(false);
        setConnected(true);
        setStatus('active');
        return;
      }

      if (shouldTriggerIceRestart(st, iceSt)) {
        setReconnecting(true);
        if (st === 'failed' || iceSt === 'failed') {
          if (typeof pc.restartIce === 'function') pc.restartIce();
        } else if (iceSt === 'disconnected' && iceRestartTimerRef.current === null) {
          iceRestartTimerRef.current = window.setTimeout(() => {
            iceRestartTimerRef.current = null;
            if (
              pcRef.current === pc &&
              (pc.iceConnectionState === 'disconnected' || pc.connectionState === 'disconnected') &&
              typeof pc.restartIce === 'function'
            ) {
              pc.restartIce();
            }
          }, 2500);
        }
      }
    };

    pc.onconnectionstatechange = handleStateSync;
    pc.oniceconnectionstatechange = handleStateSync;
  };

  const acquireLocalMedia = async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermError('Micro ou caméra non disponible sur ce navigateur.');
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video:
          call.type === 'video'
            ? {
                facingMode: 'user',
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 24, max: 30 },
              }
            : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch {
      if (call.type === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
          localStreamRef.current = audioOnly;
          setCamOff(true);
          return audioOnly;
        } catch {
          setPermError('Autorisation du microphone ou de la caméra refusée.');
          return null;
        }
      }
      setPermError('Autorisation du microphone refusée.');
      return null;
    }
  };

  // Call duration timer once active
  useEffect(() => {
    if (status !== 'active') return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Keep remote audio speaker mute synced
  useEffect(() => {
    if (remoteAudioRef.current) remoteAudioRef.current.muted = !speaker;
    if (remoteVideoRef.current) remoteVideoRef.current.muted = !speaker;
  }, [speaker]);

  // Rebind local preview when camera toggles back on
  useEffect(() => {
    if (!camOff && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [camOff]);

  // Rebind remote video when remote video stream arrives
  useEffect(() => {
    if (hasRemoteVideo && remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      void remoteVideoRef.current.play().catch(() => undefined);
    }
  }, [hasRemoteVideo]);

  // Subtle ringing tone for incoming calls
  useEffect(() => {
    if (isCaller || status !== 'ringing') return;
    let ctx: AudioContext | null = null;
    const playPulse = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctx) ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 440;
        gain.gain.value = 0.03;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch {
        // Autoplay may block audio context until user gesture
      }
    };
    playPulse();
    const id = window.setInterval(playPulse, 2400);
    return () => {
      window.clearInterval(id);
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, [isCaller, status]);

  // Real-time call document & ICE candidate signaling
  useEffect(() => {
    const unsubCall = subscribeCallDoc(call.id, (latest) => {
      if (!latest) return;
      callDocRef.current = latest;
      if (latest.status === 'ended' || latest.status === 'declined' || latest.status === 'missed') {
        closeOnce();
        return;
      }
      setStatus(latest.status);

      const pc = pcRef.current;
      if (isCaller && pc && latest.answerSdp && !remoteAnswerAppliedRef.current) {
        remoteAnswerAppliedRef.current = true;
        try {
          const answer = JSON.parse(latest.answerSdp) as RTCSessionDescriptionInit;
          void pc
            .setRemoteDescription(new RTCSessionDescription(answer))
            .then(() => flushPendingIce(pc))
            .catch(() => undefined);
        } catch {
          // Ignore malformed SDP
        }
      }

      if (!isCaller && answeredRef.current && pc && latest.offerSdp && !remoteOfferAppliedRef.current) {
        void finishCalleeAnswer(pc, latest.offerSdp);
      }
    });

    const unsubIce = subscribeCallIceCandidates(call.id, (senderId, candidate) => {
      if (senderId === currentUser.uid) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => undefined);
      } else {
        pendingIceRef.current.push(candidate);
      }
    });

    return () => {
      unsubCall();
      unsubIce();
      cleanupMedia();
    };
  }, [call.id, currentUser.uid, isCaller]);

  // Caller immediately starts media + creates WebRTC SDP offer
  useEffect(() => {
    if (!isCaller) return;
    let active = true;
    const startCallerOffer = async () => {
      const stream = await acquireLocalMedia();
      if (!active || !stream) return;
      const iceServers = await fetchIceServers();
      if (!active) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 10 });
      pcRef.current = pc;
      attachLocalTracksAndHandlers(pc, stream);
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: call.type === 'video',
        });
        await pc.setLocalDescription(offer);
        await updateCallRecord(call.id, {
          offerSdp: JSON.stringify(offer),
        });
      } catch {
        // Signaling error
      }
    };
    void startCallerOffer();
    return () => {
      active = false;
    };
  }, [call.id, call.type, isCaller]);

  const finishCalleeAnswer = async (pc: RTCPeerConnection, offerJson: string) => {
    if (remoteOfferAppliedRef.current) return;
    remoteOfferAppliedRef.current = true;
    try {
      const offer = JSON.parse(offerJson) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushPendingIce(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateCallRecord(call.id, {
        status: 'active',
        answerSdp: JSON.stringify(answer),
      });
    } catch {
      remoteOfferAppliedRef.current = false;
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = !next;
    });
  };

  const toggleCamera = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = !next;
    });
  };

  const logCallInConversation = async (outcomeText: string) => {
    if (!call.conversationId) return;
    try {
      await sendMessage({
        conversationId: call.conversationId,
        senderId: currentUser.uid,
        senderName: currentUser.fullName,
        type: 'system',
        text: outcomeText,
      });
    } catch {
      // Best-effort conversation call log
    }
  };

  const handleAccept = async () => {
    answeredRef.current = true;
    setStatus('active');
    const stream = await acquireLocalMedia();
    if (!stream) {
      await updateCallRecord(call.id, { status: 'active' });
      return;
    }
    const iceServers = await fetchIceServers();
    const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 10 });
    pcRef.current = pc;
    attachLocalTracksAndHandlers(pc, stream);
    const offerSdp = callDocRef.current.offerSdp || call.offerSdp;
    if (offerSdp) {
      await finishCalleeAnswer(pc, offerSdp);
    } else {
      await updateCallRecord(call.id, { status: 'active' });
    }
  };

  const handleDecline = async () => {
    const label = call.type === 'video' ? 'Appel vidéo' : 'Appel audio';
    await updateCallRecord(call.id, { status: 'declined', durationSec: 0 });
    await logCallInConversation(`${label} refusé`);
    closeOnce();
  };

  const handleEnd = async () => {
    const label = call.type === 'video' ? 'Appel vidéo' : 'Appel audio';
    const outcome =
      status === 'active' || elapsed > 0
        ? `${label} · ${formatDuration(elapsed)}`
        : `${label} sans réponse`;
    await updateCallRecord(call.id, { status: 'ended', durationSec: elapsed });
    await logCallInConversation(outcome);
    closeOnce();
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#070c1f] via-[#0e1533] to-[#190d33] text-white flex flex-col items-center justify-between p-6 sm:p-8">
      {/* Always-mounted remote audio element for live voice */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="text-center pt-6 z-10">
        <p className="text-xs font-medium text-violet-300 mb-2">
          {call.type === 'video' ? t.videoCall : t.audioCall} {call.isGroup ? '· Groupe' : ''}
        </p>
        <h2 className="font-display font-bold text-2xl mb-1">{peerName}</h2>
        <p className="text-sm font-mono tabular-nums text-slate-300">
          {reconnecting
            ? 'Reconnexion…'
            : status === 'active'
              ? connected
                ? formatDuration(elapsed)
                : elapsed > 0
                  ? formatDuration(elapsed)
                  : 'Connexion…'
              : isCaller
                ? 'Appel en cours…'
                : 'Appel entrant…'}
        </p>
      </div>

      <div className="relative flex flex-col items-center justify-center flex-1 w-full max-w-lg my-6">
        {call.type === 'video' && hasRemoteVideo ? (
          <div className="relative w-full h-full max-h-[420px] rounded-3xl overflow-hidden bg-slate-900 border border-white/10 shadow-2xl">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {!camOff && (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute top-3 right-3 w-24 h-32 sm:w-28 sm:h-36 object-cover rounded-2xl border-2 border-white/25 bg-slate-950 -scale-x-100 shadow-lg"
              />
            )}
          </div>
        ) : call.type === 'video' && !camOff ? (
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full max-h-[360px] object-cover rounded-3xl bg-slate-900 border border-white/10 -scale-x-100 shadow-2xl"
          />
        ) : (
          <Avatar
            name={peerName}
            src={peerPhoto}
            size="xl"
            className={`w-32 h-32 text-4xl ring-4 ${
              connected
                ? 'ring-emerald-400/60'
                : 'ring-violet-500/45 animate-pulse'
            }`}
          />
        )}
        {permError && (
          <p className="text-xs text-rose-300 text-center mt-4 max-w-xs">{permError}</p>
        )}
      </div>

      <div className="flex items-center gap-4 pb-4 z-10">
        {!isCaller && status === 'ringing' ? (
          <>
            <button
              type="button"
              onClick={() => void handleDecline()}
              aria-label={t.decline}
              className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center shadow-lg"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => void handleAccept()}
              aria-label={t.accept}
              className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center shadow-lg"
            >
              <Phone className="w-6 h-6" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={t.mute}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                muted ? 'bg-white text-slate-950' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            {call.type === 'video' && (
              <button
                type="button"
                onClick={toggleCamera}
                aria-label={t.camera}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  camOff ? 'bg-white text-slate-950' : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSpeaker((s) => !s)}
              aria-label={t.speaker}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                !speaker ? 'bg-white text-slate-950' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleEnd()}
              aria-label={t.endCall}
              className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center shadow-lg"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
