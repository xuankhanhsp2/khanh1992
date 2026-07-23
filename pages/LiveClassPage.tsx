import React, { useState, useEffect, useRef } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID } from '../constants';
import { LiveRoom, UserProfile, Resource } from '../types';
import { 
  Video, VideoOff, Mic, MicOff, MonitorUp, Hand, Users, MessageSquare, 
  PenTool, FileText, Lock, Trash2, ShieldAlert, Sparkles, X, School, 
  GraduationCap, Volume2, VolumeX, Maximize2, RefreshCw, Send, Paperclip,
  Smile, Image as ImageIcon, ChevronRight, ChevronLeft, Download, Eye, EyeOff, Minimize2,
  CheckCircle, XCircle, UserCheck, Clock, Settings, ShieldCheck, ChevronUp, ChevronDown, Pin,
  LogOut, Shield, Presentation, FileUp, Monitor, Crown, Award, MoreVertical, Share2,
  Ruler, Eraser, Type, Check, Power, FolderOpen, Pencil, RotateCcw, MousePointer
} from 'lucide-react';
import { Modal } from '../components/Modal';

interface Props { user: UserProfile; }

interface RoomParticipant {
  uid: string;
  name: string;
  role: string;
  isMicOn: boolean;
  isCamOn: boolean;
  isHandRaised: boolean;
  isScreenSharing?: boolean;
  avatarUrl?: string;
  updatedAt?: any;
}

interface JoinRequest {
  id: string;
  uid: string;
  name: string;
  avatarUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: any;
}

const EMOJI_CATEGORIES = [
  {
    name: 'Phổ biến',
    emojis: ['👍', '👎', '👏', '🙋‍♂️', '❤️', '🔥', '💯', '⭐', '❓', '🎉', '🚀', '😂', '😍', '💡']
  },
  {
    name: 'Cảm xúc',
    emojis: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🥰', '😍', '🤩', '😎', '🥳', '🤔', '🤐', '😱', '😭', '😤', '🤯']
  },
  {
    name: 'Lớp học',
    emojis: ['🙋‍♂️', '🙋‍♀️', '✋', '✍️', '📝', '📚', '📖', '💡', '🎓', '🏆', '🎯', '💯', '✨', '🧠', '✏️', '📌', '❓', '❗']
  },
  {
    name: 'Biểu tượng',
    emojis: ['👍', '👎', '👏', '🙌', '🤝', '✌️', '🤞', '💪', '❤️', '💖', '💙', '🔥', '🌟', '⭐', '🎉', '🎊', '🚀', '✅', '❌']
  }
];

// ICE Configuration for WebRTC P2P
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

const LocalVideoPlayer = ({ stream, isCamOn }: { stream: MediaStream | null; isCamOn: boolean }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream && isCamOn) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, isCamOn]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-cover scale-x-[-1] rounded-2xl"
    />
  );
};

const RemoteVideoPlayer = ({ stream }: { stream: MediaStream | null }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  if (!stream) return null;

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      className="w-full h-full object-cover rounded-2xl"
    />
  );
};

export const LiveClassPage: React.FC<Props> = ({ user }) => {
  const [inRoom, setInRoom] = useState<LiveRoom | null>(null);
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Create Room Form State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomPass, setNewRoomPass] = useState('');
  const [newRequireApproval, setNewRequireApproval] = useState(false);

  // Waiting Room / Joining Request State for Students
  const [isWaitingApproval, setIsWaitingApproval] = useState(false);
  const [waitingRoomInfo, setWaitingRoomInfo] = useState<LiveRoom | null>(null);
  const [pendingRequests, setPendingRequests] = useState<JoinRequest[]>([]);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const presentationFileInputRef = useRef<HTMLInputElement>(null);

  // Computed Permissions
  const isHost = inRoom ? (inRoom.teacherId === user.uid || user.role === 'admin') : false;
  const isCoHost = inRoom ? ((inRoom.coHosts || []).includes(user.uid)) : false;
  const isHostOrCoHost = isHost || isCoHost || user.role === 'teacher';
  const canShareScreen = isHostOrCoHost || (inRoom ? inRoom.allowedSharerUid === user.uid : false);

  // Local Media Stream & Controls
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenShareVideoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Device Testing State & Refs
  const [showDeviceTestModal, setShowDeviceTestModal] = useState(false);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState<string>('');
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState<string>('');
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const [micVolume, setMicVolume] = useState<number>(0);
  const [testSpeakerPlaying, setTestSpeakerPlaying] = useState<boolean>(false);

  const testVideoRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // WebRTC Remote Media Streams State { [uid]: MediaStream }
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const peerConnectionsRef = useRef<Record<string, RTCPeerConnection>>({});

  // Participants & Room Layout State
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [stageTab, setStageTab] = useState<'stage' | 'board' | 'doc'>('stage');
  const [sideTab, setSideTab] = useState<'chat' | 'users' | 'none'>('chat');
  const [resources, setResources] = useState<Resource[]>([]);
  const [showResPicker, setShowResPicker] = useState(false);
  const [currentRes, setCurrentRes] = useState<Resource | null>(null);

  // Slide Presentation Annotation & Grading States
  const slideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const slideContainerRef = useRef<HTMLDivElement | null>(null);
  const [slideAnnotateTool, setSlideAnnotateTool] = useState<'pointer' | 'pen' | 'line' | 'eraser' | 'text' | 'check' | 'cross'>('pen');
  const [slideAnnotateColor, setSlideAnnotateColor] = useState<string>('#ef4444'); // Default Red for grading
  const [slideLineWidth, setSlideLineWidth] = useState<number>(3);
  const [isSlideDrawing, setIsSlideDrawing] = useState<boolean>(false);
  const slideStartPosRef = useRef<{ x: number; y: number } | null>(null);

  // Top Student Bar Controls (Host can minimize / hide individual tiles)
  const [hiddenUserTiles, setHiddenUserTiles] = useState<Record<string, boolean>>({});
  const [isTopBarCollapsed, setIsTopBarCollapsed] = useState(false);
  const [pinnedUid, setPinnedUid] = useState<string | null>(null);

  // Whiteboard State & Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#2563eb');
  const [lineWidth, setLineWidth] = useState(3);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });

  // Chat, Emojis & Attachments State
  const [chatMsg, setChatMsg] = useState('');
  const [chatImage, setChatImage] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  // Fetch Live Rooms List & Resources
  useEffect(() => {
    const unsubRooms = db.collection(`artifacts/${APP_ID}/public/data/live_rooms`)
      .orderBy('createdAt', 'desc')
      .onSnapshot((snap) => setRooms(snap.docs.map(d => ({ id: d.id, ...d.data() } as LiveRoom))));
    
    const unsubRes = db.collection(`artifacts/${APP_ID}/public/data/math_resources_v2`)
      .onSnapshot((snap) => setResources(snap.docs.map(d => ({ id: d.id, ...d.data() } as Resource))));
    
    return () => { unsubRooms(); unsubRes(); };
  }, []);

  // Room Listener (Participants, Room Settings, Join Requests & Chat)
  useEffect(() => {
    if (!inRoom) return;

    // Listen to Room metadata & teacher resource updates
    const unsubRoom = db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).onSnapshot((snap) => {
      if (!snap.exists) { 
        leaveRoom(); 
        alert("Phòng học đã bị đóng bởi giáo viên.");
        return; 
      }
      const data = snap.data() as any;
      setInRoom(prev => prev ? { ...prev, ...data } : null);

      if (data.currentResource) {
        const res = resources.find(r => r.id === data.currentResource);
        if (res) setCurrentRes(res);
      } else {
        setCurrentRes(null);
      }

      // Check if teacher executed "Mute All" command
      if (data.muteAllTimestamp && data.muteAllTimestamp > (data.lastMuteChecked || 0)) {
        if (user.role === 'student' && isMicOn) {
          toggleMic(false);
        }
      }
    });

    // Listen to Participants
    const unsubParticipants = db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/participants`)
      .onSnapshot((snap) => {
        const list = snap.docs.map(d => ({ uid: d.id, ...d.data() } as RoomParticipant));
        setParticipants(list);
      });

    // Listen to Pending Join Requests (For Host / Co-hosts / Teacher)
    let unsubRequests = () => {};
    const canManageRequests = user.role === 'teacher' || user.role === 'admin' || inRoom.teacherId === user.uid || (inRoom.coHosts && inRoom.coHosts.includes(user.uid));
    if (canManageRequests) {
      unsubRequests = db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/requests`)
        .where('status', '==', 'pending')
        .onSnapshot((snap) => {
          const reqs = snap.docs.map(d => ({ id: d.id, ...d.data() } as JoinRequest));
          setPendingRequests(reqs);
        });
    }

    // Listen to Chat Messages
    const unsubChat = db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/chat`)
      .orderBy('createdAt', 'asc')
      .onSnapshot((snap) => {
        setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      });

    // Register Presence
    updatePresence(isMicOn, isCamOn, isHandRaised, isScreenSharing);

    // Heartbeat presence update
    const heartbeat = setInterval(() => {
      updatePresence(isMicOn, isCamOn, isHandRaised, isScreenSharing);
    }, 15000);

    return () => {
      unsubRoom();
      unsubParticipants();
      unsubRequests();
      unsubChat();
      clearInterval(heartbeat);
      // Remove presence on exit
      db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/participants/${user.uid}`).delete().catch(() => {});
      closeAllPeerConnections();
    };
  }, [inRoom, resources]);

  // WebRTC Mesh Signaling for Real-Time Video & Audio
  useEffect(() => {
    if (!inRoom) return;

    // Set up WebRTC peer connections with each remote participant
    const setupWebRTC = async () => {
      participants.forEach(async (p) => {
        if (p.uid === user.uid) return;

        // Pair ID deterministic sorting
        const pairId = [user.uid, p.uid].sort().join('_');
        const isOfferInitiator = user.uid < p.uid;

        if (!peerConnectionsRef.current[p.uid]) {
          const pc = new RTCPeerConnection(RTC_CONFIG);
          peerConnectionsRef.current[p.uid] = pc;

          // Add local tracks to peer connection if available, or create transceivers
          if (mediaStreamRef.current && mediaStreamRef.current.getTracks().length > 0) {
            mediaStreamRef.current.getTracks().forEach(track => {
              pc.addTrack(track, mediaStreamRef.current!);
            });
          } else {
            pc.addTransceiver('audio', { direction: 'sendrecv' });
            pc.addTransceiver('video', { direction: 'sendrecv' });
          }

          // Receive remote tracks
          pc.ontrack = (event) => {
            setRemoteStreams(prev => {
              let streamToUse = event.streams[0];
              if (!streamToUse) {
                const existing = prev[p.uid] || new MediaStream();
                if (!existing.getTracks().some(t => t.id === event.track.id)) {
                  existing.addTrack(event.track);
                }
                return { ...prev, [p.uid]: existing };
              }
              return { ...prev, [p.uid]: streamToUse };
            });
          };

          // Send ICE candidates
          pc.onicecandidate = (event) => {
            if (event.candidate) {
              db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/signals/${pairId}/candidates`).add({
                from: user.uid,
                to: p.uid,
                candidate: event.candidate.toJSON(),
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
              });
            }
          };

          if (isOfferInitiator) {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/signals/${pairId}`).set({
              offer: { type: offer.type, sdp: offer.sdp },
              from: user.uid,
              to: p.uid,
              updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
          }
        } else if (mediaStreamRef.current) {
          // Update tracks on existing connection using replaceTrack or addTrack
          const pc = peerConnectionsRef.current[p.uid];
          const senders = pc.getSenders();
          mediaStreamRef.current.getTracks().forEach(track => {
            const existingSender = senders.find(s => s.track?.kind === track.kind || (s.track === null && pc.getTransceivers().some(t => t.sender === s)));
            if (existingSender) {
              existingSender.replaceTrack(track);
            } else {
              pc.addTrack(track, mediaStreamRef.current!);
            }
          });
        }
      });
    };

    setupWebRTC();

    // Listen for WebRTC signals (Offers, Answers)
    const unsubSignals = db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/signals`)
      .onSnapshot(async (snap) => {
        for (const doc of snap.docs) {
          const data = doc.data();
          if (data.to === user.uid && data.from) {
            const remoteUid = data.from;
            const pc = peerConnectionsRef.current[remoteUid];

            if (pc && data.offer && !pc.remoteDescription) {
              await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);

              await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/signals/${doc.id}`).update({
                answer: { type: answer.type, sdp: answer.sdp }
              });
            } else if (pc && data.answer && pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
            }
          }
        }
      });

    // Listen for incoming ICE candidates per participant pair
    const candidateUnsubs: (() => void)[] = [];
    participants.forEach((p) => {
      if (p.uid === user.uid) return;
      const pairId = [user.uid, p.uid].sort().join('_');
      const unsub = db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/signals/${pairId}/candidates`)
        .where('to', '==', user.uid)
        .onSnapshot((snap) => {
          snap.docChanges().forEach(async (change) => {
            if (change.type === 'added') {
              const cData = change.doc.data();
              const pc = peerConnectionsRef.current[cData.from];
              if (pc && pc.remoteDescription && cData.candidate) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(cData.candidate));
                } catch (e) {
                  console.error("Error adding ice candidate:", e);
                }
              }
            }
          });
        });
      candidateUnsubs.push(unsub);
    });

    return () => {
      unsubSignals();
      candidateUnsubs.forEach(unsub => unsub());
    };
  }, [inRoom, participants, isCamOn, isMicOn]);

  const closeAllPeerConnections = () => {
    Object.values(peerConnectionsRef.current).forEach(pc => pc.close());
    peerConnectionsRef.current = {};
    setRemoteStreams({});
  };

  // Sync Video Element References for Local & Screen Streams
  useEffect(() => {
    if (localVideoRef.current && mediaStreamRef.current) {
      localVideoRef.current.srcObject = mediaStreamRef.current;
    }
  }, [isCamOn, stageTab]);

  useEffect(() => {
    if (screenShareVideoRef.current && screenStreamRef.current) {
      screenShareVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [isScreenSharing, stageTab]);

  // Firestore Presence Updates
  const updatePresence = async (mic: boolean, cam: boolean, hand: boolean, screen: boolean = false) => {
    if (!inRoom) return;
    try {
      await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/participants/${user.uid}`).set({
        uid: user.uid,
        name: user.name || 'Thành viên',
        role: user.role || 'student',
        isMicOn: mic,
        isCamOn: cam,
        isHandRaised: hand,
        isScreenSharing: screen,
        avatarUrl: user.avatarUrl || user.photoUrl || '',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.error("Presence update error:", err);
    }
  };

  // Device Test Handler & Methods
  const openDeviceTestModal = async () => {
    setShowDeviceTestModal(true);
    try {
      let initStream: MediaStream | null = null;
      try {
        initStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        try {
          initStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          initStream = null;
        }
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const vDevs = devices.filter(d => d.kind === 'videoinput');
      const aDevs = devices.filter(d => d.kind === 'audioinput');
      
      setVideoDevices(vDevs);
      setAudioDevices(aDevs);

      const vId = vDevs[0]?.deviceId || selectedVideoDeviceId;
      const aId = aDevs[0]?.deviceId || selectedAudioDeviceId;
      
      if (vDevs[0]?.deviceId) setSelectedVideoDeviceId(vDevs[0].deviceId);
      if (aDevs[0]?.deviceId) setSelectedAudioDeviceId(aDevs[0].deviceId);

      startDeviceTestStream(vId, aId, initStream);
    } catch (err) {
      console.error("Error opening device test modal:", err);
    }
  };

  const startDeviceTestStream = async (vId?: string, aId?: string, existingStream?: MediaStream | null) => {
    if (testStream) {
      testStream.getTracks().forEach(t => t.stop());
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    try {
      let stream = existingStream;
      if (!stream) {
        const videoConstraint = vId ? { deviceId: { exact: vId } } : true;
        const audioConstraint = aId ? { deviceId: { exact: aId } } : true;

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: audioConstraint
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => null);
        }
      }

      setTestStream(stream);

      if (testVideoRef.current && stream) {
        testVideoRef.current.srcObject = stream;
        testVideoRef.current.play().catch(() => {});
      }

      if (stream && stream.getAudioTracks().length > 0) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateVolume = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const average = sum / dataArray.length;
          setMicVolume(Math.min(100, Math.round((average / 128) * 100)));
          animFrameRef.current = requestAnimationFrame(updateVolume);
        };
        updateVolume();
      }
    } catch (e) {
      console.error("Test stream error:", e);
    }
  };

  const stopDeviceTest = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (testStream) testStream.getTracks().forEach(t => t.stop());
    if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    setTestStream(null);
    setMicVolume(0);
    setShowDeviceTestModal(false);
  };

  const playTestSpeakerSound = () => {
    try {
      setTestSpeakerPlaying(true);
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close();
        setTestSpeakerPlaying(false);
      }, 600);
    } catch (e) {
      console.error("Speaker test error:", e);
      setTestSpeakerPlaying(false);
    }
  };

  const applyDeviceTestToRoom = async () => {
    stopDeviceTest();
    await toggleCam(true);
    await toggleMic(true);
  };

  // Toggle Camera
  const toggleCam = async (forceState?: boolean) => {
    const targetState = forceState !== undefined ? forceState : !isCamOn;
    
    if (targetState) {
      try {
        let newVideoTrack: MediaStreamTrack | null = null;
        try {
          const videoStream = await navigator.mediaDevices.getUserMedia({ 
            video: selectedVideoDeviceId 
              ? { deviceId: { exact: selectedVideoDeviceId } }
              : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
          });
          newVideoTrack = videoStream.getVideoTracks()[0];
        } catch {
          const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true });
          newVideoTrack = fallbackStream.getVideoTracks()[0];
        }

        if (!newVideoTrack) {
          throw new Error("Không lấy được tín hiệu từ Camera.");
        }

        newVideoTrack.enabled = true;

        if (!mediaStreamRef.current) {
          mediaStreamRef.current = new MediaStream([newVideoTrack]);
        } else {
          mediaStreamRef.current.getVideoTracks().forEach(t => {
            t.stop();
            mediaStreamRef.current?.removeTrack(t);
          });
          mediaStreamRef.current.addTrack(newVideoTrack);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = mediaStreamRef.current;
          localVideoRef.current.play().catch(() => {});
        }

        setIsCamOn(true);
        updatePresence(isMicOn, true, isHandRaised, isScreenSharing);

        // Send video track to peer connections
        Object.values(peerConnectionsRef.current).forEach(pc => {
          const senders = pc.getSenders();
          const videoSender = senders.find(s => s.track?.kind === 'video' || (s.track === null && pc.getTransceivers().some(t => t.sender === s)));
          if (videoSender) {
            videoSender.replaceTrack(newVideoTrack);
          } else if (mediaStreamRef.current) {
            pc.addTrack(newVideoTrack!, mediaStreamRef.current);
          }
        });
      } catch (err: any) {
        console.error("Camera access error:", err);
        alert("Không thể mở Camera: " + (err.message || "Hãy kiểm tra thiết bị Camera hoặc cấp quyền trình duyệt."));
        setIsCamOn(false);
      }
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getVideoTracks().forEach(track => {
          track.enabled = false;
          track.stop();
          mediaStreamRef.current?.removeTrack(track);
        });
      }
      setIsCamOn(false);
      updatePresence(isMicOn, false, isHandRaised, isScreenSharing);

      Object.values(peerConnectionsRef.current).forEach(pc => {
        const senders = pc.getSenders();
        const videoSender = senders.find(s => s.track?.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(null);
        }
      });
    }
  };

  // Toggle Microphone
  const toggleMic = async (forceState?: boolean) => {
    const targetState = forceState !== undefined ? forceState : !isMicOn;

    if (targetState) {
      try {
        let newAudioTrack: MediaStreamTrack | null = null;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: selectedAudioDeviceId ? { deviceId: { exact: selectedAudioDeviceId } } : true
          });
          newAudioTrack = audioStream.getAudioTracks()[0];
        } catch {
          const fallbackStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          newAudioTrack = fallbackStream.getAudioTracks()[0];
        }

        if (!newAudioTrack) {
          throw new Error("Không lấy được tín hiệu từ Micro.");
        }

        newAudioTrack.enabled = true;

        if (!mediaStreamRef.current) {
          mediaStreamRef.current = new MediaStream([newAudioTrack]);
        } else {
          mediaStreamRef.current.getAudioTracks().forEach(t => {
            t.stop();
            mediaStreamRef.current?.removeTrack(t);
          });
          mediaStreamRef.current.addTrack(newAudioTrack);
        }

        setIsMicOn(true);
        updatePresence(true, isCamOn, isHandRaised, isScreenSharing);

        Object.values(peerConnectionsRef.current).forEach(pc => {
          const senders = pc.getSenders();
          const audioSender = senders.find(s => s.track?.kind === 'audio' || (s.track === null && pc.getTransceivers().some(t => t.sender === s)));
          if (audioSender) {
            audioSender.replaceTrack(newAudioTrack);
          } else if (mediaStreamRef.current) {
            pc.addTrack(newAudioTrack!, mediaStreamRef.current);
          }
        });
      } catch (err: any) {
        console.error("Microphone access error:", err);
        alert("Không thể mở Micro: " + (err.message || "Hãy kiểm tra thiết bị Micro hoặc cấp quyền trình duyệt."));
        setIsMicOn(false);
      }
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach(track => {
          track.enabled = false;
          track.stop();
          mediaStreamRef.current?.removeTrack(track);
        });
      }
      setIsMicOn(false);
      updatePresence(false, isCamOn, isHandRaised, isScreenSharing);

      Object.values(peerConnectionsRef.current).forEach(pc => {
        const senders = pc.getSenders();
        const audioSender = senders.find(s => s.track?.kind === 'audio');
        if (audioSender) {
          audioSender.replaceTrack(null);
        }
      });
    }
  };

  // Toggle Screen Sharing
  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ 
          video: true,
          audio: true 
        });
        screenStreamRef.current = screenStream;
        const screenVideoTrack = screenStream.getVideoTracks()[0];

        setIsScreenSharing(true);
        setStageTab('stage');
        updatePresence(isMicOn, isCamOn, isHandRaised, true);

        if (screenShareVideoRef.current) {
          screenShareVideoRef.current.srcObject = screenStream;
          screenShareVideoRef.current.play().catch(() => {});
        }

        // Send screen video track to peer connections via replaceTrack
        Object.values(peerConnectionsRef.current).forEach(pc => {
          const senders = pc.getSenders();
          const videoSender = senders.find(s => s.track?.kind === 'video' || pc.getTransceivers().some(t => t.sender === s));
          if (videoSender) {
            videoSender.replaceTrack(screenVideoTrack);
          } else {
            pc.addTrack(screenVideoTrack, screenStream);
          }
        });

        screenVideoTrack.onended = () => {
          stopScreenSharing();
        };
      } catch (err: any) {
        console.error("Screen share error:", err);
        if (err.name !== 'NotAllowedError') {
          alert("Không thể chia sẻ màn hình: " + (err.message || "Thiết bị không hỗ trợ hoặc bị chặn permission."));
        }
      }
    } else {
      stopScreenSharing();
    }
  };

  const stopScreenSharing = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);
    updatePresence(isMicOn, isCamOn, isHandRaised, false);

    // Restore camera track if cam is on, or set to null
    const camTrack = isCamOn ? (mediaStreamRef.current?.getVideoTracks()[0] || null) : null;
    Object.values(peerConnectionsRef.current).forEach(pc => {
      const senders = pc.getSenders();
      const videoSender = senders.find(s => s.track?.kind === 'video' || pc.getTransceivers().some(t => t.sender === s));
      if (videoSender) {
        videoSender.replaceTrack(camTrack);
      }
    });
  };

  // Toggle Hand Raising
  const toggleHandRaise = () => {
    const nextHand = !isHandRaised;
    setIsHandRaised(nextHand);
    updatePresence(isMicOn, isCamOn, nextHand, isScreenSharing);
  };

  // Create Live Room (Host Mode Settings)
  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.role === 'student') return;
    const docRef = await db.collection(`artifacts/${APP_ID}/public/data/live_rooms`).add({
      name: newRoomName,
      teacherId: user.uid,
      teacherName: user.name,
      password: newRoomPass || null,
      requireApproval: newRequireApproval,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    setShowCreateModal(false);
    setNewRoomName(''); 
    setNewRoomPass('');
    setNewRequireApproval(false);
    
    // Auto join created room as host
    joinRoom({
      id: docRef.id,
      name: newRoomName,
      teacherId: user.uid,
      teacherName: user.name,
      password: newRoomPass || undefined,
      requireApproval: newRequireApproval,
      createdAt: new Date()
    });
  };

  // Join Room Logic with Approval Mode & Password Support
  const joinRoom = async (room: LiveRoom) => {
    // If password protected & student joining
    if (room.password && room.teacherId !== user.uid && user.role !== 'admin') {
      const p = prompt("Nhập mật khẩu phòng học:");
      if (p !== room.password) { alert("Sai mật khẩu truy cập!"); return; }
    }

    // Check if host approval is required for students
    const isHost = room.teacherId === user.uid || user.role === 'admin' || user.role === 'teacher';
    
    if (room.requireApproval && !isHost) {
      setWaitingRoomInfo(room);
      setIsWaitingApproval(true);

      // Create or check request status in Firestore
      const reqRef = db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${room.id}/requests/${user.uid}`);
      await reqRef.set({
        id: user.uid,
        uid: user.uid,
        name: user.name,
        avatarUrl: user.avatarUrl || user.photoUrl || '',
        status: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      // Listen for Host Approval or Rejection
      const unsubReq = reqRef.onSnapshot((snap) => {
        if (snap.exists) {
          const reqData = snap.data() as JoinRequest;
          if (reqData.status === 'approved') {
            unsubReq();
            setIsWaitingApproval(false);
            setInRoom(room);
            setStageTab('stage');
            setSideTab('chat');
            setTimeout(() => initWhiteboard(room.id), 100);
          } else if (reqData.status === 'rejected') {
            unsubReq();
            setIsWaitingApproval(false);
            alert("Yêu cầu tham gia lớp học của bạn đã bị từ chối bởi chủ phòng.");
          }
        }
      });
      return;
    }

    // Direct entry
    setInRoom(room);
    setStageTab('stage');
    setSideTab('chat');
    setTimeout(() => initWhiteboard(room.id), 100);
  };

  // Host Approve/Reject Join Request
  const handleApprovalAction = async (requestId: string, approved: boolean) => {
    if (!inRoom) return;
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/requests/${requestId}`).update({
      status: approved ? 'approved' : 'rejected'
    });
  };

  const handleApproveAll = async () => {
    if (!inRoom) return;
    for (const req of pendingRequests) {
      await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/requests/${req.id}`).update({
        status: 'approved'
      });
    }
    setShowApprovalModal(false);
  };

  // Toggle Require Approval Mode (Host / Co-host)
  const toggleRequireApproval = async () => {
    if (!inRoom || !isHostOrCoHost) return;
    const nextVal = !inRoom.requireApproval;
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
      requireApproval: nextVal
    });
  };

  // Assign or Revoke Co-host (Phó phòng) - Host only
  const toggleCoHost = async (targetUid: string) => {
    if (!inRoom || !isHost) return;
    const currentCoHosts = inRoom.coHosts || [];
    const isCo = currentCoHosts.includes(targetUid);
    const updatedCoHosts = isCo 
      ? currentCoHosts.filter(id => id !== targetUid)
      : [...currentCoHosts, targetUid];

    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
      coHosts: updatedCoHosts
    });
  };

  // Grant or Revoke Screen Share Right - Host / Co-host
  const toggleAllowScreenShare = async (targetUid: string) => {
    if (!inRoom || !isHostOrCoHost) return;
    const nextAllowed = inRoom.allowedSharerUid === targetUid ? null : targetUid;
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
      allowedSharerUid: nextAllowed
    });
  };

  // Handle Presentation File Upload (PowerPoint / Word / PDF / Image)
  const handlePresentationFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileName = file.name;
      const fileExt = fileName.split('.').pop()?.toLowerCase();
      
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const fileDataUrl = evt.target?.result as string;
        if (!inRoom) return;

        const docObj = {
          name: fileName,
          url: fileDataUrl,
          type: fileExt || 'doc',
          totalPages: fileExt === 'pdf' || fileExt === 'pptx' ? 12 : 1
        };

        await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
          presentationDoc: docObj,
          currentSlidePage: 1
        });

        setShowShareModal(false);
        setStageTab('doc');
      };
      reader.readAsDataURL(file);
    }
  };

  // Slide Pagination Control
  const changeSlidePage = async (delta: number) => {
    if (!inRoom || !inRoom.presentationDoc) return;
    const cur = inRoom.currentSlidePage || 1;
    const maxP = inRoom.presentationDoc.totalPages || 12;
    const newP = Math.max(1, Math.min(maxP, cur + delta));
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
      currentSlidePage: newP
    });
  };

  // Stop Presentation / Close Slide
  const stopPresentation = async () => {
    if (!inRoom) return;
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
      presentationDoc: null,
      currentSlidePage: 1
    });
    setCurrentRes(null);
  };

  // Canvas Annotation Handlers for Slide Grading
  const getSlideCanvasCoords = (e: React.MouseEvent | React.TouchEvent) => {
    if (!slideCanvasRef.current) return { x: 0, y: 0 };
    const rect = slideCanvasRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const handleSlideStartDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (slideAnnotateTool === 'pointer') return;
    const coords = getSlideCanvasCoords(e);
    const canvas = slideCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsSlideDrawing(true);
    slideStartPosRef.current = coords;

    if (slideAnnotateTool === 'check' || slideAnnotateTool === 'cross') {
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (slideAnnotateTool === 'check') {
        ctx.fillStyle = '#10b981';
        ctx.fillText('✅', coords.x, coords.y);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillText('❌', coords.x, coords.y);
      }
      setIsSlideDrawing(false);
      return;
    }

    if (slideAnnotateTool === 'text') {
      const textInput = prompt("Nhập chữ/ghi chú chữa bài trực tiếp:");
      if (textInput) {
        ctx.font = 'bold 18px Arial, sans-serif';
        ctx.fillStyle = slideAnnotateColor;
        ctx.fillText(textInput, coords.x, coords.y);
      }
      setIsSlideDrawing(false);
      return;
    }

    if (slideAnnotateTool === 'pen' || slideAnnotateTool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
    }
  };

  const handleSlideMoveDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isSlideDrawing || slideAnnotateTool === 'pointer' || !slideCanvasRef.current) return;
    const coords = getSlideCanvasCoords(e);
    const canvas = slideCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (slideAnnotateTool === 'pen') {
      ctx.strokeStyle = slideAnnotateColor;
      ctx.lineWidth = slideLineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    } else if (slideAnnotateTool === 'eraser') {
      ctx.clearRect(coords.x - 15, coords.y - 15, 30, 30);
    }
  };

  const handleSlideEndDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isSlideDrawing || !slideCanvasRef.current || !slideStartPosRef.current) {
      setIsSlideDrawing(false);
      return;
    }
    const canvas = slideCanvasRef.current;
    const ctx = canvas.getContext('2d');
    
    if (ctx && slideAnnotateTool === 'line') {
      const coords = getSlideCanvasCoords(e);
      ctx.beginPath();
      ctx.moveTo(slideStartPosRef.current.x, slideStartPosRef.current.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.strokeStyle = slideAnnotateColor;
      ctx.lineWidth = slideLineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    setIsSlideDrawing(false);
    slideStartPosRef.current = null;
  };

  const clearSlideCanvas = () => {
    if (slideCanvasRef.current) {
      const ctx = slideCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, slideCanvasRef.current.width, slideCanvasRef.current.height);
      }
    }
  };

  // Open Screen Share / Presentation Options Modal
  const handleOpenShareModal = () => {
    if (!canShareScreen) {
      alert("Chỉ chủ phòng, phó phòng hoặc thành viên được giáo viên chỉ định mới có quyền chia sẻ màn hình.");
      return;
    }
    setShowShareModal(true);
  };

  // Leave Room
  const leaveRoom = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    
    closeAllPeerConnections();

    if (inRoom) {
      db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/participants/${user.uid}`).delete().catch(() => {});
    }

    setInRoom(null);
    setIsMicOn(false);
    setIsCamOn(false);
    setIsScreenSharing(false);
    setIsHandRaised(false);
    setCurrentRes(null);
  };

  // Teacher Mute All Students
  const teacherMuteAll = async () => {
    if (!inRoom || (user.role !== 'teacher' && user.role !== 'admin')) return;
    if (confirm("Bạn có chắc chắn muốn TẮT MIC TẤT CẢ học sinh trong phòng?")) {
      await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({
        muteAllTimestamp: Date.now()
      });
      alert("Đã gửi lệnh tắt mic tới tất cả học sinh.");
    }
  };

  const deleteRoom = async (id: string) => { 
    if (confirm("Xóa phòng học Live này?")) {
      await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${id}`).delete(); 
    }
  };

  const handleSetResource = async (resId: string) => { 
    if (!inRoom) return; 
    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).update({ currentResource: resId }); 
    setShowResPicker(false); 
    setStageTab('doc');
  };

  // Chat Operations
  const sendMessage = async () => { 
    if ((!chatMsg.trim() && !chatImage) || !inRoom) return; 
    const textToSend = chatMsg.trim();
    const imageToSend = chatImage;

    setChatMsg(''); 
    setChatImage('');
    setShowEmojiPicker(false);

    await db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/chat`).add({ 
      sender: user.name, 
      senderRole: user.role,
      senderUid: user.uid,
      text: textToSend, 
      imageUrl: imageToSend || null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp() 
    }); 
  };

  const handleChatImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Dung lượng ảnh tối đa 5MB");
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (evt.target?.result) setChatImage(evt.target.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChatPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const blob = items[i].getAsFile();
        if (blob) {
          if (blob.size > 5 * 1024 * 1024) {
            alert("Dung lượng ảnh tối đa 5MB");
            return;
          }
          const reader = new FileReader();
          reader.onload = (evt) => {
            if (evt.target?.result) setChatImage(evt.target.result as string);
          };
          reader.readAsDataURL(blob);
        }
      }
    }
  };

  const handleDropImage = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Dung lượng ảnh tối đa 5MB");
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (evt.target?.result) setChatImage(evt.target.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const addEmojiToMessage = (emoji: string) => {
    setChatMsg(prev => prev + emoji);
    chatInputRef.current?.focus();
  };

  // Whiteboard Initialization & Drawing
  const initWhiteboard = (roomId: string) => {
    return db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${roomId}/drawings`)
      .orderBy('createdAt', 'asc')
      .onSnapshot((snap) => {
        const canvas = canvasRef.current; 
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          snap.docChanges().forEach((change) => { 
            if (change.type === 'added') { 
              const d = change.doc.data(); 
              ctx.beginPath(); 
              ctx.moveTo(d.x0 * canvas.width, d.y0 * canvas.height); 
              ctx.lineTo(d.x1 * canvas.width, d.y1 * canvas.height); 
              ctx.strokeStyle = d.color || '#2563eb'; 
              ctx.lineWidth = d.lineWidth || 3; 
              ctx.lineCap = 'round';
              ctx.stroke(); 
            }
          });
        }
      });
  };

  const clearWhiteboard = async () => {
    if (!inRoom || (user.role !== 'teacher' && user.role !== 'admin')) return;
    if (confirm("Xóa toàn bộ hình vẽ trên bảng?")) {
      const snap = await db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/drawings`).get();
      snap.docs.forEach(d => d.ref.delete());
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  const getPos = (e: any) => { 
    if (!canvasRef.current) return { x: 0, y: 0 }; 
    const rect = canvasRef.current.getBoundingClientRect(); 
    const clientX = e.touches ? e.touches[0].clientX : e.clientX; 
    const clientY = e.touches ? e.touches[0].clientY : e.clientY; 
    return { x: clientX - rect.left, y: clientY - rect.top }; 
  };

  const startDraw = (e: any) => { 
    if (user.role === 'student') return; 
    setIsDrawing(true); 
    setLastPos(getPos(e)); 
  };

  const moveDraw = async (e: any) => { 
    if (!isDrawing || !inRoom || !canvasRef.current) return; 
    const pos = getPos(e); 
    const ctx = canvasRef.current.getContext('2d'); 
    if (ctx) { 
      ctx.beginPath(); 
      ctx.moveTo(lastPos.x, lastPos.y); 
      ctx.lineTo(pos.x, pos.y); 
      ctx.strokeStyle = color; 
      ctx.lineWidth = lineWidth; 
      ctx.lineCap = 'round';
      ctx.stroke(); 
      
      await db.collection(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}/drawings`).add({ 
        x0: lastPos.x / canvasRef.current.width, 
        y0: lastPos.y / canvasRef.current.height, 
        x1: pos.x / canvasRef.current.width, 
        y1: pos.y / canvasRef.current.height, 
        color, 
        lineWidth,
        createdAt: firebase.firestore.FieldValue.serverTimestamp() 
      }); 
      setLastPos(pos); 
    } 
  };

  useEffect(() => { 
    if (stageTab === 'board' && containerRef.current && canvasRef.current) { 
      canvasRef.current.width = containerRef.current.offsetWidth; 
      canvasRef.current.height = containerRef.current.offsetHeight; 
    } 
  }, [stageTab]);

  // Toggle Minimize / Hide Individual Student Window Tile (Host Controls)
  const toggleTileVisibility = (uid: string) => {
    setHiddenUserTiles(prev => ({ ...prev, [uid]: !prev[uid] }));
  };

  // ==================== WAITING ROOM APPROVAL SCREEN ====================
  if (isWaitingApproval && waitingRoomInfo) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full text-center shadow-2xl animate-fade-in relative overflow-hidden">
          <div className="w-20 h-20 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-500/20 text-amber-400">
            <Clock size={40} className="animate-spin" style={{ animationDuration: '4s' }} />
          </div>
          
          <h3 className="text-lg font-black text-white mb-2">Đang chờ chủ phòng phê duyệt...</h3>
          <p className="text-xs text-slate-400 mb-6 leading-relaxed">
            Phòng học <strong className="text-amber-400">{waitingRoomInfo.name}</strong> (GV: {waitingRoomInfo.teacherName}) đã bật chế độ phê duyệt. Vui lòng đợi trong giây lát để chủ phòng đồng ý cho bạn vào lớp.
          </p>

          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-left mb-6 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Họ tên học sinh:</span>
              <strong className="text-white">{user.name}</strong>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Trạng thái:</span>
              <span className="text-amber-400 font-bold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                Chờ duyệt
              </span>
            </div>
          </div>

          <button
            onClick={() => { setIsWaitingApproval(false); setWaitingRoomInfo(null); }}
            className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-3 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            Hủy và quay lại
          </button>
        </div>
      </div>
    );
  }

  // ==================== ROOM SELECTION VIEW ====================
  if (!inRoom) {
    return (
      <div className="p-3 sm:p-6 animate-fade-in pb-20 max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 bg-slate-900 text-white p-5 rounded-2xl shadow-xl border border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-500/30">
                <Video size={22} />
              </div>
              <div>
                <h2 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
                  Phòng Học Live Trực Tuyến
                  <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse"></span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">Truyền hình ảnh & âm thanh trực tiếp, hàng cửa sổ trên cùng, duyệt học sinh & khung chat bên cạnh</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={openDeviceTestModal}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs transition flex items-center gap-2 cursor-pointer justify-center"
            >
              <Settings size={16} className="text-blue-400" />
              <span>Kiểm Tra Cam & Mic</span>
            </button>

            {(user.role === 'teacher' || user.role === 'admin') && (
              <button 
                onClick={() => setShowCreateModal(true)} 
                className="bg-red-600 hover:bg-red-500 text-white px-5 py-2.5 rounded-xl font-black text-xs shadow-lg shadow-red-600/30 transition flex items-center gap-2 cursor-pointer w-full sm:w-auto justify-center"
              >
                <Video size={16} />
                <span>Tạo Phòng Live Mới</span>
              </button>
            )}
          </div>
        </div>

        {/* List of Live Rooms */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {rooms.map(r => (
            <div key={r.id} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl flex flex-col justify-between hover:border-slate-700 transition-all text-white group relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/10 rounded-bl-full pointer-events-none"></div>
              
              <div className="mb-4">
                <div className="flex items-center gap-1.5 flex-wrap mb-2">
                  <span className="bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                    Đang Trực Tuyến
                  </span>
                  
                  {r.requireApproval && (
                    <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <ShieldCheck size={11} /> Cần phê duyệt
                    </span>
                  )}

                  {r.password && (
                    <span className="bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Lock size={10} /> Mật khẩu
                    </span>
                  )}
                </div>

                <h3 className="font-black text-base text-white group-hover:text-red-400 transition-colors line-clamp-1">{r.name}</h3>
                
                <div className="mt-3 space-y-1.5 text-xs text-slate-400">
                  <p className="flex items-center gap-2">
                    <School size={14} className="text-slate-500" />
                    <span>Giáo viên: <strong className="text-slate-200">{r.teacherName}</strong></span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
                <button 
                  onClick={() => joinRoom(r)} 
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-xl font-black text-xs transition shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Video size={14} />
                  <span>Vào Lớp Học Live</span>
                </button>
                
                {(user.role === 'admin' || user.uid === r.teacherId) && (
                  <button 
                    onClick={() => deleteRoom(r.id)} 
                    className="p-2.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                    title="Xóa phòng"
                  >
                    <Trash2 size={16}/>
                  </button>
                )}
              </div>
            </div>
          ))}

          {rooms.length === 0 && (
            <div className="col-span-full bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              <Video size={48} className="mx-auto mb-3 text-slate-600 opacity-50" />
              <p className="font-bold text-sm">Hiện chưa có phòng học trực tuyến nào.</p>
              <p className="text-xs text-slate-500 mt-1">Giáo viên có thể nhấn "Tạo Phòng Live Mới" để bắt đầu lớp học trực tuyến.</p>
            </div>
          )}
        </div>

        {/* Modal Create Room */}
        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Tạo Phòng Học Live Mới">
          <form onSubmit={createRoom} className="space-y-4">
            <div>
              <label className="text-xs font-black text-slate-300 block mb-1">Tên phòng học Live:</label>
              <input 
                type="text" 
                placeholder="Ví dụ: Ôn thi Đại Học - Chuyên đề Tích Phân" 
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 font-medium" 
                value={newRoomName} 
                onChange={e => setNewRoomName(e.target.value)} 
                required 
              />
            </div>

            <div>
              <label className="text-xs font-black text-slate-300 block mb-1">Mật khẩu truy cập (Tùy chọn):</label>
              <input 
                type="text" 
                placeholder="Để trống nếu công khai cho tất cả" 
                className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 font-medium" 
                value={newRoomPass} 
                onChange={e => setNewRoomPass(e.target.value)} 
              />
            </div>

            {/* Require Approval Toggle */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-black text-white block">Cần phê duyệt khi vào phòng</span>
                <span className="text-[10px] text-slate-400">Học sinh phải được chủ phòng phê duyệt mới được vào lớp</span>
              </div>
              <input 
                type="checkbox" 
                checked={newRequireApproval} 
                onChange={e => setNewRequireApproval(e.target.checked)}
                className="w-5 h-5 accent-red-600 rounded cursor-pointer"
              />
            </div>

            <button 
              type="submit" 
              className="w-full bg-red-600 hover:bg-red-500 text-white py-3 rounded-xl font-black text-xs shadow-lg shadow-red-600/30 transition cursor-pointer mt-2"
            >
              Bắt Đầu Lớp Học Live
            </button>
          </form>
        </Modal>

      </div>
    );
  }

  // ==================== INSIDE NATIVE LIVE ROOM ====================
  const isTeacher = user.role === 'teacher' || user.role === 'admin' || inRoom.teacherId === user.uid;
  const screenSharer = participants.find(p => p.isScreenSharing);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col text-slate-100 font-sans overflow-hidden select-none">
      
      {/* Persistent Global Audio Player for Remote Streams */}
      <div className="hidden">
        {Object.entries(remoteStreams).map(([uid, stream]) => (
          <audio
            key={uid}
            ref={(el) => {
              if (el && el.srcObject !== stream) {
                el.srcObject = stream;
                el.play().catch(e => console.log("Audio play error:", uid, e));
              }
            }}
            autoPlay
            playsInline
          />
        ))}
      </div>
      
      {/* Top Header Bar */}
      <div className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-red-500/20">
            <Video size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="font-black text-xs sm:text-sm text-white truncate">{inRoom.name}</h3>
            <p className="text-[10px] text-slate-400 truncate flex items-center gap-1.5">
              <span>GV: <strong className="text-slate-200">{inRoom.teacherName}</strong></span>
              <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                {participants.length} Thành viên
              </span>
            </p>
          </div>
        </div>

        {/* Stage View Tabs */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setStageTab('stage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              stageTab === 'stage' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Video size={14} />
            <span className="hidden sm:inline">Màn hình Live</span>
          </button>

          <button
            onClick={() => setStageTab('board')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              stageTab === 'board' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <PenTool size={14} />
            <span className="hidden sm:inline">Bảng Trắng</span>
          </button>

          <button
            onClick={() => setStageTab('doc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              stageTab === 'doc' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText size={14} />
            <span className="hidden sm:inline">Slide Bài Giảng</span>
          </button>
        </div>

        {/* Host / Co-host Controls & Exit Room Button */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Require Approval Toggle for Host / Co-host */}
          {isHostOrCoHost && (
            <button
              onClick={toggleRequireApproval}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                inRoom.requireApproval 
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 hover:bg-amber-500/30' 
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
              title={inRoom.requireApproval ? "Đang BẬT duyệt thành viên. Click để TẮT" : "Đang TẮT duyệt thành viên. Click để BẬT"}
            >
              <ShieldCheck size={14} className={inRoom.requireApproval ? "text-amber-400" : "text-slate-500"} />
              <span>Duyệt vào: <strong>{inRoom.requireApproval ? 'Bật' : 'Tắt'}</strong></span>
            </button>
          )}

          {/* Pending Approval Requests Badge */}
          {isHostOrCoHost && pendingRequests.length > 0 && (
            <button
              onClick={() => setShowApprovalModal(true)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 animate-bounce shadow-lg cursor-pointer"
            >
              <UserCheck size={15} />
              <span>Duyệt Học Sinh ({pendingRequests.length})</span>
            </button>
          )}

          {/* Change Resource for Teacher */}
          {isTeacher && (
            <button
              onClick={() => setShowResPicker(true)}
              className="hidden md:flex bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold items-center gap-1.5 cursor-pointer"
            >
              <FileText size={14} className="text-indigo-400" />
              <span>Đổi Tài Liệu</span>
            </button>
          )}

          {/* Xin Ra / Rời Lớp Button */}
          <button
            onClick={() => setShowExitModal(true)}
            className="bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-1.5 rounded-xl font-black text-xs shadow-lg shadow-rose-600/30 transition flex items-center gap-1.5 cursor-pointer"
            title="Thoát khỏi lớp học"
          >
            <LogOut size={15} />
            <span>Xin Ra / Rời Lớp</span>
          </button>
        </div>
      </div>

      {/* Main Content Area (Center Stage + Side Chat Panel) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative overflow-hidden">
        
        {/* Left / Center Screen Stage */}
        <div className="flex-1 flex flex-col bg-slate-950 relative min-w-0 h-full overflow-hidden">
          
          {/* ==================== TOP STRIP OF PARTICIPANT WINDOWS ("hàng trên cùng") ==================== */}
          <div className="bg-slate-900 border-b border-slate-800 p-3 flex items-center gap-3 overflow-x-auto shrink-0 z-20 min-h-[160px] sm:min-h-[190px]">
            <button 
              onClick={() => setIsTopBarCollapsed(!isTopBarCollapsed)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer border border-slate-700"
              title={isTopBarCollapsed ? "Mở rộng hàng thành viên" : "Thu gọn hàng thành viên"}
            >
              {isTopBarCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              <span className="hidden sm:inline">{isTopBarCollapsed ? 'Mở hàng' : 'Thu gọn'}</span>
            </button>

            {!isTopBarCollapsed && (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                
                {/* Local User Tile in Top Bar */}
                <div className={`relative bg-slate-950 rounded-2xl border-2 border-blue-500 overflow-hidden shrink-0 flex flex-col items-center justify-center transition-all shadow-xl ${
                  hiddenUserTiles[user.uid] ? 'w-24 h-10 p-1.5' : 'w-48 sm:w-60 h-36 sm:h-40'
                }`}>
                  {hiddenUserTiles[user.uid] ? (
                    <div className="flex items-center justify-between w-full px-1.5">
                      <span className="text-xs font-bold text-white truncate max-w-[60px]">{user.name}</span>
                      <button onClick={() => toggleTileVisibility(user.uid)} className="text-blue-400 hover:text-white p-1 cursor-pointer">
                        <Eye size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {isCamOn ? (
                        <LocalVideoPlayer stream={mediaStreamRef.current} isCamOn={isCamOn} />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-3 text-center w-full h-full bg-slate-900/95">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-base font-black shadow-lg mb-1.5 border border-white/20">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs font-black text-slate-200 truncate max-w-[140px]">{user.name} (Bạn)</span>
                          <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Camera đang tắt</span>
                        </div>
                      )}

                      {/* Controls & Overlays */}
                      <div className="absolute top-2 right-2 z-10 flex items-center gap-1 bg-black/70 backdrop-blur rounded-lg p-1 border border-white/10">
                        <button 
                          onClick={() => toggleTileVisibility(user.uid)} 
                          className="p-1 text-slate-300 hover:text-white cursor-pointer"
                          title="Ẩn cửa sổ này"
                        >
                          <EyeOff size={12} />
                        </button>
                      </div>

                      <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur px-2.5 py-1 rounded-lg border border-white/10 text-xs font-bold text-white max-w-[130px] sm:max-w-[150px] truncate shadow-md">
                        {user.name} (Bạn)
                      </div>

                      <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1">
                        <span className={`p-1.5 rounded-lg font-bold text-white shadow-md ${isMicOn ? 'bg-emerald-500' : 'bg-rose-600'}`}>
                          {isMicOn ? <Mic size={12} /> : <MicOff size={12} />}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Remote Participants Tiles in Top Bar */}
                {participants.filter(p => p.uid !== user.uid).map(p => {
                  const isHidden = hiddenUserTiles[p.uid];
                  const stream = remoteStreams[p.uid];

                  return (
                    <div 
                      key={p.uid} 
                      className={`relative bg-slate-950 rounded-2xl border border-slate-800 hover:border-slate-700 overflow-hidden shrink-0 flex flex-col items-center justify-center transition-all shadow-xl ${
                        isHidden ? 'w-24 h-10 p-1.5' : 'w-48 sm:w-60 h-36 sm:h-40'
                      }`}
                    >
                      {/* Audio playback for remote user */}
                      {stream && (
                        <audio
                          ref={(el) => {
                            if (el && el.srcObject !== stream) {
                              el.srcObject = stream;
                              el.play().catch(e => console.log("Audio play error:", e));
                            }
                          }}
                          autoPlay
                          playsInline
                        />
                      )}

                      {isHidden ? (
                        <div className="flex items-center justify-between w-full px-1.5">
                          <span className="text-xs font-bold text-slate-300 truncate max-w-[60px]">{p.name}</span>
                          <button onClick={() => toggleTileVisibility(p.uid)} className="text-blue-400 hover:text-white p-1 cursor-pointer">
                            <Eye size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* Live Video Feed or Avatar */}
                          {p.isCamOn && stream ? (
                            <RemoteVideoPlayer stream={stream} />
                          ) : p.avatarUrl ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/95 p-3">
                              <img src={p.avatarUrl} alt={p.name} className="w-12 h-12 rounded-2xl object-cover mb-1.5 border border-white/20 shadow-md" />
                              <span className="text-xs font-black text-slate-200 truncate max-w-[140px]">{p.name}</span>
                              <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Camera đang tắt</span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/95 p-3">
                              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-800 flex items-center justify-center text-white text-base font-black mb-1.5 border border-white/20 shadow-md">
                                {p.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-xs font-black text-slate-200 truncate max-w-[140px]">{p.name}</span>
                              <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Camera đang tắt</span>
                            </div>
                          )}

                          {/* Controls & Badges */}
                          <div className="absolute top-2 right-2 z-10 flex items-center gap-1 bg-black/70 backdrop-blur rounded-lg p-1 border border-white/10">
                            {isTeacher && (
                              <button 
                                onClick={() => toggleTileVisibility(p.uid)} 
                                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                                title="Ẩn cửa sổ này"
                              >
                                <EyeOff size={12} />
                              </button>
                            )}
                          </div>

                          <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur px-2.5 py-1 rounded-lg border border-white/10 text-xs font-bold text-slate-200 max-w-[130px] sm:max-w-[150px] truncate shadow-md">
                            {p.name}
                          </div>

                          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1">
                            <span className={`p-1.5 rounded-lg text-white font-bold shadow-md ${p.isMicOn ? 'bg-emerald-500' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
                              {p.isMicOn ? <Mic size={12} /> : <MicOff size={12} />}
                            </span>
                          </div>

                          {p.isHandRaised && (
                            <span className="absolute top-2 left-2 z-10 bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-md text-[10px] animate-bounce shadow-md">
                              ✋ Giơ tay
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}

              </div>
            )}
          </div>

          {/* STAGE TAB 1: MAIN PRESENTATION / SCREEN STAGE */}
          {stageTab === 'stage' && (
            <div className="flex-1 p-3 flex flex-col min-h-0 overflow-y-auto no-scrollbar">
              
              {/* Featured Screen Share or Main Presenter Stream */}
              {isScreenSharing ? (
                <div className="w-full h-full max-h-[80vh] bg-black rounded-2xl border border-slate-800 overflow-hidden relative flex items-center justify-center">
                  <video 
                    ref={screenShareVideoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-contain" 
                  />
                  <div className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur border border-slate-700 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2">
                    <MonitorUp size={14} className="text-emerald-400 animate-pulse" />
                    <span>Đang chia sẻ màn hình bài giảng ({user.name})</span>
                  </div>
                </div>
              ) : screenSharer ? (
                <div className="w-full h-full max-h-[80vh] bg-black rounded-2xl border border-slate-800 overflow-hidden relative flex items-center justify-center">
                  {remoteStreams[screenSharer.uid] ? (
                    <RemoteVideoPlayer stream={remoteStreams[screenSharer.uid]} />
                  ) : (
                    <div className="text-center p-6">
                      <MonitorUp size={48} className="mx-auto text-emerald-400 animate-pulse mb-2" />
                      <p className="text-sm font-bold text-white">{screenSharer.name} đang kết nối chia sẻ màn hình...</p>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 z-10 bg-slate-900/90 backdrop-blur border border-slate-700 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2 shadow">
                    <MonitorUp size={14} className="text-emerald-400 animate-pulse" />
                    <span>Màn hình chia sẻ từ: <strong>{screenSharer.name}</strong></span>
                  </div>
                </div>
              ) : (
                /* Main 3x3 Camera Grid Stage when not sharing screen */
                <div className="flex-1 bg-slate-950 rounded-3xl border border-slate-800 p-4 overflow-y-auto no-scrollbar flex flex-col">
                  <div className="flex items-center justify-between mb-3 px-2">
                    <div className="flex items-center gap-2">
                      <Users size={18} className="text-blue-400" />
                      <span className="font-black text-xs text-white uppercase tracking-wider">Khung Hình Camera Thành Viên (Tỉ Lệ 3x3)</span>
                    </div>
                    <span className="bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      Lưới 3x3 • {participants.length} Thành viên
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-w-5xl w-full mx-auto my-auto">
                    {/* Local User Tile in 3x3 Ratio */}
                    <div className="aspect-square bg-slate-900 border-2 border-blue-500 rounded-2xl overflow-hidden relative shadow-xl flex flex-col items-center justify-center">
                      {isCamOn ? (
                        <LocalVideoPlayer stream={mediaStreamRef.current} isCamOn={isCamOn} />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-4 text-center w-full h-full bg-slate-900/90">
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xl font-black shadow-lg mb-2 border border-white/20">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs font-black text-white truncate max-w-[140px]">{user.name} (Bạn)</span>
                          <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Cam đang tắt</span>
                        </div>
                      )}
                      
                      <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                        {isHost && (
                          <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shadow">
                            <Crown size={10} /> Chủ phòng
                          </span>
                        )}
                        {isCoHost && !isHost && (
                          <span className="bg-blue-500 text-white font-black text-[9px] px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shadow">
                            <Award size={10} /> Phó phòng
                          </span>
                        )}
                      </div>
                      <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur px-2.5 py-1 rounded-lg border border-white/10 text-xs font-bold text-white max-w-[120px] truncate shadow">
                        {user.name} (Bạn)
                      </div>
                      <div className="absolute bottom-2 right-2 z-10">
                        <span className={`p-1.5 rounded-lg text-white font-bold shadow ${isMicOn ? 'bg-emerald-500' : 'bg-rose-600'}`}>
                          {isMicOn ? <Mic size={12} /> : <MicOff size={12} />}
                        </span>
                      </div>
                    </div>

                    {/* Remote Participants Tiles (up to 8 in 3x3 layout) */}
                    {participants.filter(p => p.uid !== user.uid).map(p => {
                      const stream = remoteStreams[p.uid];
                      const pIsHost = p.uid === inRoom.teacherId || p.role === 'admin';
                      const pIsCoHost = (inRoom.coHosts || []).includes(p.uid);

                      return (
                        <div key={p.uid} className="aspect-square bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden relative shadow-xl flex flex-col items-center justify-center transition">
                          {stream && (
                            <audio
                              ref={(el) => {
                                if (el && el.srcObject !== stream) {
                                  el.srcObject = stream;
                                  el.play().catch(e => console.log("Audio play error:", e));
                                }
                              }}
                              autoPlay
                              playsInline
                            />
                          )}

                          {p.isCamOn && stream ? (
                            <RemoteVideoPlayer stream={stream} />
                          ) : p.avatarUrl ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/90 p-4">
                              <img src={p.avatarUrl} alt={p.name} className="w-16 h-16 rounded-2xl object-cover mb-2 border border-white/20 shadow-md" />
                              <span className="text-xs font-black text-slate-200 truncate max-w-[140px]">{p.name}</span>
                              <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Cam đang tắt</span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900/90 p-4">
                              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-800 flex items-center justify-center text-white text-xl font-black mb-2 border border-white/20 shadow-md">
                                {p.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-xs font-black text-slate-200 truncate max-w-[140px]">{p.name}</span>
                              <span className="text-[10px] text-slate-400 mt-0.5 font-bold">Cam đang tắt</span>
                            </div>
                          )}

                          <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                            {pIsHost && (
                              <span className="bg-amber-500 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shadow">
                                <Crown size={10} /> Chủ phòng
                              </span>
                            )}
                            {pIsCoHost && !pIsHost && (
                              <span className="bg-blue-500 text-white font-black text-[9px] px-1.5 py-0.5 rounded-md flex items-center gap-0.5 shadow">
                                <Award size={10} /> Phó phòng
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-2 left-2 z-10 bg-black/80 backdrop-blur px-2.5 py-1 rounded-lg border border-white/10 text-xs font-bold text-white max-w-[120px] truncate shadow">
                            {p.name}
                          </div>

                          <div className="absolute bottom-2 right-2 z-10">
                            <span className={`p-1.5 rounded-lg text-white font-bold shadow ${p.isMicOn ? 'bg-emerald-500' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
                              {p.isMicOn ? <Mic size={12} /> : <MicOff size={12} />}
                            </span>
                          </div>

                          {p.isHandRaised && (
                            <span className="absolute top-2 right-2 z-10 bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-md text-[10px] animate-bounce shadow">
                              ✋ Giơ tay
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* STAGE TAB 2: INTERACTIVE WHITEBOARD */}
          {stageTab === 'board' && (
            <div ref={containerRef} className="flex-1 relative bg-white cursor-crosshair touch-none overflow-hidden">
              
              {/* Whiteboard Controls */}
              <div className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur border border-slate-800 rounded-2xl p-2.5 shadow-2xl z-20 flex items-center gap-3">
                {isTeacher ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      {['#2563eb', '#dc2626', '#16a34a', '#d97706', '#000000'].map(c => (
                        <button
                          key={c}
                          onClick={() => setColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-full transition-transform cursor-pointer border-2 ${
                            color === c ? 'scale-125 border-white shadow-md' : 'border-transparent'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="h-5 w-px bg-slate-700"></div>

                    <div className="flex items-center gap-1">
                      {[2, 4, 8].map(w => (
                        <button
                          key={w}
                          onClick={() => setLineWidth(w)}
                          className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                            lineWidth === w ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {w === 2 ? 'Mảnh' : w === 4 ? 'Vừa' : 'Dày'}
                        </button>
                      ))}
                    </div>

                    <div className="h-5 w-px bg-slate-700"></div>

                    <button
                      onClick={clearWhiteboard}
                      className="text-xs text-rose-400 hover:text-rose-300 font-bold px-2 py-1 cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 size={13} />
                      <span>Xóa Bảng</span>
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-bold text-slate-300 px-2 py-1 flex items-center gap-1.5">
                    <PenTool size={14} className="text-blue-400" />
                    <span>Bảng vẽ trực tiếp của Giáo viên</span>
                  </span>
                )}
              </div>

              <canvas
                ref={canvasRef}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={() => setIsDrawing(false)}
                onMouseLeave={() => setIsDrawing(false)}
                onTouchStart={startDraw}
                onTouchMove={moveDraw}
                onTouchEnd={() => setIsDrawing(false)}
                className="w-full h-full"
              />
            </div>
          )}

          {/* STAGE TAB 3: DOCUMENT & PRESENTATION SLIDE VIEWER */}
          {stageTab === 'doc' && (
            <div className="flex-1 bg-slate-900 p-3 flex flex-col relative overflow-hidden">
              {inRoom.presentationDoc ? (
                <div className="flex-1 flex flex-col bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                  {/* Presentation Header Bar */}
                  <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex items-center justify-between shrink-0 flex-wrap gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Presentation size={18} className="text-indigo-400 shrink-0" />
                      <span className="font-bold text-xs text-white truncate max-w-[180px] sm:max-w-[300px]">{inRoom.presentationDoc.name}</span>
                      <span className="uppercase text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-black border border-indigo-500/30">
                        {inRoom.presentationDoc.type}
                      </span>
                    </div>

                    {/* Page Navigation & Actions */}
                    <div className="flex items-center gap-2">
                      {/* Browse / Change PPT File */}
                      {isHostOrCoHost && (
                        <button
                          onClick={() => presentationFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700"
                          title="Chọn file PPT / Word khác từ máy tính"
                        >
                          <FolderOpen size={14} className="text-indigo-400" />
                          <span className="hidden sm:inline">Mở PPT</span>
                        </button>
                      )}

                      {/* Pagination Controls */}
                      {isHostOrCoHost && (
                        <button
                          onClick={() => changeSlidePage(-1)}
                          disabled={(inRoom.currentSlidePage || 1) <= 1}
                          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold transition cursor-pointer"
                        >
                          <ChevronLeft size={16} />
                        </button>
                      )}

                      <span className="text-xs font-black px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-indigo-300">
                        {inRoom.currentSlidePage || 1} / {inRoom.presentationDoc.totalPages || 12}
                      </span>

                      {isHostOrCoHost && (
                        <button
                          onClick={() => changeSlidePage(1)}
                          disabled={(inRoom.currentSlidePage || 1) >= (inRoom.presentationDoc.totalPages || 12)}
                          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold transition cursor-pointer"
                        >
                          <ChevronRight size={16} />
                        </button>
                      )}

                      {/* Stop Presentation Button */}
                      {isHostOrCoHost && (
                        <button
                          onClick={stopPresentation}
                          className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow transition flex items-center gap-1 cursor-pointer ml-2"
                          title="Đóng bài trình chiếu hiện tại"
                        >
                          <Power size={14} />
                          <span>Đóng Trình Chiếu</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Presentation Annotation & Grading Toolbar */}
                  {isHostOrCoHost && (
                    <div className="bg-slate-900/90 border-b border-slate-800 px-3 py-1.5 flex items-center justify-between flex-wrap gap-2 shrink-0 z-20">
                      <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                        <span className="text-[11px] font-bold text-slate-400 px-1.5 flex items-center gap-1">
                          <Pencil size={13} className="text-amber-400" />
                          <span className="hidden md:inline">Công cụ chữa bài:</span>
                        </span>

                        <button
                          onClick={() => setSlideAnnotateTool('pointer')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                            slideAnnotateTool === 'pointer' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                          }`}
                          title="Chế độ Con trỏ"
                        >
                          <MousePointer size={14} />
                          <span className="hidden sm:inline">Con trỏ</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('pen')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                            slideAnnotateTool === 'pen' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                          }`}
                          title="Bút vẽ tự do"
                        >
                          <PenTool size={14} />
                          <span className="hidden sm:inline">Bút vẽ</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('line')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                            slideAnnotateTool === 'line' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                          }`}
                          title="Thước kẻ"
                        >
                          <Ruler size={14} />
                          <span className="hidden sm:inline">Thước</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('eraser')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                            slideAnnotateTool === 'eraser' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                          }`}
                          title="Tẩy"
                        >
                          <Eraser size={14} />
                          <span className="hidden sm:inline">Tẩy</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('text')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                            slideAnnotateTool === 'text' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                          }`}
                          title="Ghi chữ / Ghi đề trực tiếp"
                        >
                          <Type size={14} />
                          <span className="hidden sm:inline">Ghi đề</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('check')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            slideAnnotateTool === 'check' ? 'bg-emerald-600 text-white shadow' : 'text-emerald-400 hover:bg-emerald-500/10'
                          }`}
                          title="Tích Chọn Đúng ✅"
                        >
                          <span>✅ Đúng</span>
                        </button>

                        <button
                          onClick={() => setSlideAnnotateTool('cross')}
                          className={`px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            slideAnnotateTool === 'cross' ? 'bg-rose-600 text-white shadow' : 'text-rose-400 hover:bg-rose-500/10'
                          }`}
                          title="Tích Chọn Sai ❌"
                        >
                          <span>❌ Sai</span>
                        </button>
                      </div>

                      {/* 5 Colors: Blue, Red, Black, White, Purple */}
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                          {[
                            { name: 'Đỏ', hex: '#ef4444' },
                            { name: 'Xanh', hex: '#2563eb' },
                            { name: 'Tím', hex: '#9333ea' },
                            { name: 'Đen', hex: '#000000' },
                            { name: 'Trắng', hex: '#ffffff' }
                          ].map(c => (
                            <button
                              key={c.hex}
                              onClick={() => setSlideAnnotateColor(c.hex)}
                              style={{ backgroundColor: c.hex }}
                              className={`w-5 h-5 rounded-full transition cursor-pointer border ${
                                slideAnnotateColor === c.hex ? 'scale-125 border-amber-400 ring-2 ring-amber-400/50 shadow' : 'border-slate-700 opacity-80 hover:opacity-100'
                              }`}
                              title={`Bút màu ${c.name}`}
                            />
                          ))}
                        </div>

                        <button
                          onClick={clearSlideCanvas}
                          className="px-2.5 py-1 rounded-xl bg-slate-950 hover:bg-rose-500/20 text-rose-400 border border-slate-800 hover:border-rose-500/40 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Xóa tất cả nét vẽ trên slide này"
                        >
                          <RotateCcw size={13} />
                          <span className="hidden sm:inline">Xóa chú thích</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Presentation Content Viewer with Drawing Canvas Overlay */}
                  <div ref={slideContainerRef} className="flex-1 bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
                    {inRoom.presentationDoc.url?.startsWith('data:image') || inRoom.presentationDoc.type === 'png' || inRoom.presentationDoc.type === 'jpg' || inRoom.presentationDoc.type === 'jpeg' ? (
                      <img 
                        src={inRoom.presentationDoc.url} 
                        alt="Slide bài giảng" 
                        className="max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-slate-800"
                      />
                    ) : inRoom.presentationDoc.embedUrl ? (
                      <iframe 
                        src={inRoom.presentationDoc.embedUrl} 
                        className="w-full h-full border-0 rounded-xl bg-white shadow-2xl" 
                        title="Trình chiếu Slide"
                      />
                    ) : (
                      <div className="w-full max-w-3xl h-full bg-slate-900 border border-slate-800 rounded-2xl p-8 flex flex-col items-center justify-center text-center shadow-2xl relative overflow-hidden">
                        <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-2xl shadow-indigo-600/30 mb-4 border border-white/20">
                          <Presentation size={38} />
                        </div>
                        <h3 className="text-lg font-black text-white mb-2">{inRoom.presentationDoc.name}</h3>
                        <p className="text-xs text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-full font-bold mb-6">
                          Đang trình chiếu Slide Trang {inRoom.currentSlidePage || 1} trên {inRoom.presentationDoc.totalPages || 12}
                        </p>

                        <div className="w-full bg-slate-950 rounded-2xl p-6 border border-slate-800 text-left space-y-3">
                          <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800">
                            <span>Nội dung bài học - Slide {inRoom.currentSlidePage || 1}</span>
                            <span className="text-emerald-400 font-bold">Chế độ Trình chiếu HD</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-200 leading-relaxed">
                            {inRoom.currentSlidePage === 1 
                              ? "Nội dung slide bài giảng slide mở đầu. Giáo viên trình chiếu và đồng bộ trang slide trực tiếp cho học sinh."
                              : `Slide chi tiết phần ${inRoom.currentSlidePage || 1}: Phân tích công thức, ví dụ minh họa và bài tập vận dụng.`
                            }
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Annotation Canvas Overlay */}
                    <canvas
                      ref={slideCanvasRef}
                      onMouseDown={handleSlideStartDraw}
                      onMouseMove={handleSlideMoveDraw}
                      onMouseUp={handleSlideEndDraw}
                      onMouseLeave={handleSlideEndDraw}
                      onTouchStart={handleSlideStartDraw}
                      onTouchMove={handleSlideMoveDraw}
                      onTouchEnd={handleSlideEndDraw}
                      className={`absolute inset-0 z-30 ${
                        slideAnnotateTool === 'pointer' ? 'pointer-events-none' : 'cursor-crosshair touch-none'
                      }`}
                    />
                  </div>
                </div>
              ) : currentRes ? (
                <div className="flex-1 flex flex-col bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden relative">
                  <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex items-center justify-between shrink-0">
                    <span className="font-bold text-xs text-white truncate">{currentRes.title}</span>
                    <button
                      onClick={() => setCurrentRes(null)}
                      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Đóng Tài Liệu
                    </button>
                  </div>
                  <iframe 
                    src={currentRes.embedUrl?.replace('/view', '/preview')} 
                    className="w-full h-full border-0 bg-white" 
                    title="Tài liệu bài giảng"
                  />
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                  <Presentation size={52} className="mb-3 text-indigo-500 opacity-60" />
                  <p className="font-bold text-sm text-slate-200">Chưa mở slide hoặc bài trình chiếu nào.</p>
                  <p className="text-xs text-slate-500 max-w-sm mt-1">
                    Chủ phòng / Phó phòng có thể tải file PowerPoint (.pptx), Word (.docx), PDF hoặc chọn từ kho tài liệu.
                  </p>
                  
                  {canShareScreen && (
                    <div className="mt-5 flex items-center gap-3">
                      <button
                        onClick={() => presentationFileInputRef.current?.click()}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
                      >
                        <FileUp size={16} />
                        <span>Tải File PowerPoint / Word</span>
                      </button>
                      
                      <button
                        onClick={() => setShowResPicker(true)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer"
                      >
                        <FileText size={16} className="text-indigo-400" />
                        <span>Kho Tài Liệu Toán</span>
                      </button>
                    </div>
                  )}

                  <input 
                    type="file" 
                    ref={presentationFileInputRef} 
                    onChange={handlePresentationFileUpload} 
                    accept=".pptx,.ppt,.docx,.doc,.pdf,.png,.jpg,.jpeg" 
                    className="hidden" 
                  />
                </div>
              )}
            </div>
          )}

          {/* Bottom Interactive Toolbar Controls */}
          <div className="h-16 bg-slate-900/95 backdrop-blur border-t border-slate-800 px-4 flex items-center justify-between shrink-0 z-20">
            
            {/* Audio & Video Toggles */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleMic()}
                className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-lg ${
                  isMicOn 
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20' 
                    : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20'
                }`}
                title={isMicOn ? 'Tắt Micro' : 'Bật Micro'}
              >
                {isMicOn ? <Mic size={18} /> : <MicOff size={18} />}
                <span className="hidden sm:inline">{isMicOn ? 'Đang Mở Mic' : 'Bật Mic'}</span>
              </button>

              <button
                onClick={() => toggleCam()}
                className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-lg ${
                  isCamOn 
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/20' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
                title={isCamOn ? 'Tắt Camera' : 'Bật Camera'}
              >
                {isCamOn ? <Video size={18} /> : <VideoOff size={18} />}
                <span className="hidden sm:inline">{isCamOn ? 'Đang Mở Cam' : 'Bật Cam'}</span>
              </button>

              <button
                onClick={openDeviceTestModal}
                className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-lg"
                title="Kiểm tra thiết bị Cam & Mic"
              >
                <Settings size={18} className="text-blue-400" />
                <span className="hidden md:inline">Test Cam & Mic</span>
              </button>
            </div>

            {/* Center Presentation & Interaction Controls */}
            <div className="flex items-center gap-2">
              {canShareScreen && (
                <button
                  onClick={handleOpenShareModal}
                  className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer border shadow-lg ${
                    isScreenSharing
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                  title="Chia sẻ màn hình hoặc Trình chiếu Slide"
                >
                  <MonitorUp size={18} className={isScreenSharing ? 'animate-pulse' : 'text-emerald-400'} />
                  <span className="hidden md:inline">{isScreenSharing ? 'Đang Chia Sẻ' : 'Chia Sẻ & Trình Chiếu'}</span>
                </button>
              )}

              <button
                onClick={toggleHandRaise}
                className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer border shadow-lg ${
                  isHandRaised 
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-amber-500/20' 
                    : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                }`}
                title="Giơ tay phát biểu"
              >
                <Hand size={18} className={isHandRaised ? 'animate-bounce' : 'text-amber-400'} />
                <span className="hidden md:inline">{isHandRaised ? 'Đang Giơ Tay' : 'Giơ Tay Phát Biểu'}</span>
              </button>

              {isTeacher && (
                <button
                  onClick={teacherMuteAll}
                  className="p-3 bg-slate-800 hover:bg-rose-950/50 text-rose-400 border border-slate-700 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer"
                  title="Tắt mic tất cả học sinh"
                >
                  <VolumeX size={18} />
                  <span className="hidden lg:inline">Tắt Mic Tất Cả</span>
                </button>
              )}
            </div>

            {/* Right Sidebar Toggles */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSideTab(sideTab === 'users' ? 'none' : 'users')}
                className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer border ${
                  sideTab === 'users' 
                    ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20' 
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                title="Danh sách thành viên"
              >
                <Users size={18} />
                <span className="hidden sm:inline">{participants.length}</span>
              </button>

              <button
                onClick={() => setSideTab(sideTab === 'chat' ? 'none' : 'chat')}
                className={`p-3 rounded-2xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer border ${
                  sideTab === 'chat' 
                    ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20' 
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                title="Khung Chat Lớp Học"
              >
                <MessageSquare size={18} />
                <span className="hidden sm:inline">Khung Chat</span>
              </button>
            </div>

          </div>

        </div>

        {/* RIGHT COMPACT CHAT & USERS SIDEBAR PANEL ("khung chat nhỏ ở cạnh") */}
        {sideTab !== 'none' ? (
          <div className="w-full lg:w-64 xl:w-72 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-30 h-[45vh] lg:h-auto relative overflow-hidden shadow-2xl">
            
            {/* Sidebar Tab Header */}
            <div className="p-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setSideTab('chat')}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    sideTab === 'chat' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare size={13} />
                  <span>Trò chuyện</span>
                </button>

                <button
                  onClick={() => setSideTab('users')}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    sideTab === 'users' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users size={13} />
                  <span>({participants.length})</span>
                </button>
              </div>

              <button 
                onClick={() => setSideTab('none')} 
                className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                title="Đóng bảng bên"
              >
                <X size={16} />
              </button>
            </div>

            {/* TAB CONTENT: LIVE CHAT */}
            {sideTab === 'chat' && (
              <div 
                className="flex-1 flex flex-col min-h-0 relative"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropImage}
              >
                
                {/* Chat Messages History List */}
                <div className="flex-1 p-3 overflow-y-auto space-y-3 no-scrollbar">
                  {messages.map((m) => {
                    const isSelf = m.senderUid === user.uid;

                    return (
                      <div key={m.id} className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5 mb-1 text-[10px] text-slate-400 px-1">
                          <span className="font-bold text-slate-300">{m.sender}</span>
                          {m.senderRole === 'teacher' && (
                            <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold px-1.5 py-0.2 rounded text-[9px]">
                              GV
                            </span>
                          )}
                        </div>

                        <div className={`p-2.5 rounded-2xl max-w-[85%] text-xs break-words leading-relaxed shadow-md ${
                          isSelf 
                            ? 'bg-blue-600 text-white rounded-tr-none' 
                            : 'bg-slate-800 text-slate-100 rounded-tl-none border border-slate-700/60'
                        }`}>
                          {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                          
                          {m.imageUrl && (
                            <img 
                              src={m.imageUrl} 
                              alt="Gửi ảnh" 
                              onClick={() => setLightboxImage(m.imageUrl)}
                              className="mt-1.5 rounded-xl max-h-40 object-cover cursor-pointer hover:opacity-90 transition border border-white/10" 
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Attached Image Preview Bar */}
                {chatImage && (
                  <div className="px-3 py-2 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src={chatImage} alt="Preview" className="w-10 h-10 rounded-lg object-cover border border-blue-500" />
                      <span className="text-[10px] text-blue-400 font-bold">Đã đính kèm 1 hình ảnh</span>
                    </div>
                    <button 
                      onClick={() => setChatImage('')} 
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Emoji Picker Popup */}
                {showEmojiPicker && (
                  <div className="absolute bottom-16 left-2 right-2 bg-slate-950 border border-slate-800 rounded-2xl p-3 shadow-2xl z-40 max-h-56 overflow-y-auto no-scrollbar animate-fade-in">
                    <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Chọn Biểu tượng</span>
                      <button onClick={() => setShowEmojiPicker(false)} className="text-slate-400 hover:text-white">
                        <X size={14} />
                      </button>
                    </div>
                    {EMOJI_CATEGORIES.map(cat => (
                      <div key={cat.name} className="mb-2">
                        <p className="text-[9px] font-bold text-slate-500 mb-1">{cat.name}</p>
                        <div className="grid grid-cols-7 gap-1">
                          {cat.emojis.map(e => (
                            <button
                              key={e}
                              onClick={() => addEmojiToMessage(e)}
                              className="text-base p-1 hover:bg-slate-800 rounded transition cursor-pointer text-center"
                            >
                              {e}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Chat Input & File Bar */}
                <div className="p-2.5 bg-slate-950 border-t border-slate-800 flex flex-col gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    {/* Emoji Button */}
                    <button
                      onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      className="p-2 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      title="Chèn biểu tượng cảm xúc"
                    >
                      <Smile size={18} />
                    </button>

                    {/* Image Upload Button */}
                    <button
                      onClick={() => chatFileInputRef.current?.click()}
                      className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      title="Gửi ảnh đính kèm"
                    >
                      <ImageIcon size={18} />
                    </button>
                    <input 
                      type="file" 
                      ref={chatFileInputRef} 
                      onChange={handleChatImageSelect} 
                      accept="image/*" 
                      className="hidden" 
                    />

                    {/* Chat Text Field */}
                    <input
                      ref={chatInputRef}
                      type="text"
                      placeholder="Nhắn tin vào lớp..."
                      value={chatMsg}
                      onChange={(e) => setChatMsg(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                      onPaste={handleChatPaste}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium min-w-0"
                    />

                    {/* Send Button */}
                    <button
                      onClick={sendMessage}
                      className="bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-xl transition shadow-lg shadow-blue-600/30 cursor-pointer shrink-0"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>

              </div>
            )}

            {/* TAB CONTENT: PARTICIPANTS LIST */}
            {sideTab === 'users' && (
              <div className="flex-1 p-3 overflow-y-auto space-y-2 no-scrollbar">
                {participants.map(p => {
                  const pIsHost = p.uid === inRoom.teacherId || p.role === 'admin';
                  const pIsCoHost = (inRoom.coHosts || []).includes(p.uid);
                  const pIsAllowedSharer = inRoom.allowedSharerUid === p.uid;

                  return (
                    <div key={p.uid} className="bg-slate-950 border border-slate-800 p-2.5 rounded-2xl flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-xs font-black text-white shrink-0">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-xs text-slate-200 truncate">{p.name}</p>
                              {pIsHost && (
                                <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[9px] font-black px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
                                  <Crown size={10} /> Chủ phòng
                                </span>
                              )}
                              {pIsCoHost && !pIsHost && (
                                <span className="bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[9px] font-black px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
                                  <Award size={10} /> Phó phòng
                                </span>
                              )}
                              {pIsAllowedSharer && (
                                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
                                  <Monitor size={10} /> Cho phép chia sẻ
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 capitalize">{p.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className={`p-1 rounded ${p.isMicOn ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-500'}`}>
                            {p.isMicOn ? <Mic size={14} /> : <MicOff size={14} />}
                          </span>
                          <span className={`p-1 rounded ${p.isCamOn ? 'text-blue-400 bg-blue-500/10' : 'text-slate-500'}`}>
                            {p.isCamOn ? <Video size={14} /> : <VideoOff size={14} />}
                          </span>
                        </div>
                      </div>

                      {/* Host & Co-host Management Actions */}
                      {p.uid !== user.uid && (
                        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-900/80">
                          {isHost && !pIsHost && (
                            <button
                              onClick={() => toggleCoHost(p.uid)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer border ${
                                pIsCoHost
                                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                                  : 'bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20'
                              }`}
                            >
                              <Award size={12} />
                              <span>{pIsCoHost ? 'Bỏ Phó phòng' : 'Giao Phó phòng'}</span>
                            </button>
                          )}

                          {isHostOrCoHost && !pIsHost && (
                            <button
                              onClick={() => toggleAllowScreenShare(p.uid)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer border ${
                                pIsAllowedSharer
                                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                              }`}
                            >
                              <Share2 size={12} />
                              <span>{pIsAllowedSharer ? 'Hủy quyền chia sẻ' : 'Cho phép chia sẻ'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        ) : null}

      </div>

      {/* Lightbox Modal for Large Image View */}
      {lightboxImage && (
        <div 
          onClick={() => setLightboxImage(null)} 
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur flex items-center justify-center p-4 cursor-pointer"
        >
          <img src={lightboxImage} alt="Phóng to" className="max-w-full max-h-[90vh] rounded-2xl object-contain shadow-2xl" />
        </div>
      )}

      {/* Modal: Resource Picker for Teacher */}
      <Modal isOpen={showResPicker} onClose={() => setShowResPicker(false)} title="Chọn Slide / Tài Liệu Bài Giảng">
        <div className="space-y-3 max-h-[60vh] overflow-y-auto p-1">
          {resources.map(r => (
            <div 
              key={r.id} 
              onClick={() => handleSetResource(r.id)} 
              className="bg-slate-900 border border-slate-800 hover:border-indigo-500 p-3 rounded-2xl cursor-pointer transition flex items-center justify-between"
            >
              <div>
                <h4 className="font-bold text-xs text-white">{r.title}</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">{r.subject} • Lớp {r.grade}</p>
              </div>
              <button className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs">
                Trình chiếu
              </button>
            </div>
          ))}
        </div>
      </Modal>

      {/* Modal: Host Approval Drawer */}
      <Modal isOpen={showApprovalModal} onClose={() => setShowApprovalModal(false)} title="Phê Duyệt Học Sinh Vào Lớp">
        <div className="space-y-3">
          {pendingRequests.map(req => (
            <div key={req.id} className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-red-500 flex items-center justify-center text-white font-black text-sm">
                  {req.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-white">{req.name}</h4>
                  <p className="text-[10px] text-slate-400">Đang chờ phê duyệt...</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleApprovalAction(req.id, true)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle size={14} /> Chấp nhận
                </button>
                <button
                  onClick={() => handleApprovalAction(req.id, false)}
                  className="bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <XCircle size={14} /> Từ chối
                </button>
              </div>
            </div>
          ))}

          {pendingRequests.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-6">Không có yêu cầu chờ duyệt nào.</p>
          )}

          {pendingRequests.length > 0 && (
            <button
              onClick={handleApproveAll}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-black text-xs shadow-lg transition cursor-pointer mt-2"
            >
              Chấp nhận tất cả học sinh
            </button>
          )}
        </div>
      </Modal>

      {/* Modal: Device Testing (Camera & Microphone) */}
      <Modal isOpen={showDeviceTestModal} onClose={stopDeviceTest} title="Kiểm Tra Thiết Bị (Camera & Micro)">
        <div className="space-y-4">
          
          {/* Camera Selection & Live Test Frame */}
          <div>
            <label className="text-xs font-black text-slate-300 block mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Video size={14} className="text-blue-400" /> Chọn Camera:</span>
              <span className="text-[10px] text-slate-400 font-normal">{videoDevices.length} thiết bị tìm thấy</span>
            </label>
            <select
              value={selectedVideoDeviceId}
              onChange={(e) => {
                setSelectedVideoDeviceId(e.target.value);
                startDeviceTestStream(e.target.value, selectedAudioDeviceId);
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-white font-medium focus:outline-none focus:border-blue-500 mb-2"
            >
              {videoDevices.length === 0 && <option value="">Đang quét thiết bị Camera...</option>}
              {videoDevices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>

            {/* Video Test Box (2x3 Aspect Frame) */}
            <div className="relative w-full h-52 sm:h-60 bg-black rounded-2xl border-2 border-slate-800 overflow-hidden flex items-center justify-center shadow-inner">
              <video
                ref={testVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              {!testStream?.getVideoTracks().length && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-slate-400 p-4 text-center">
                  <VideoOff size={36} className="mb-2 text-rose-500 animate-bounce" />
                  <p className="text-xs font-bold text-slate-300">Chưa hiển thị hình ảnh từ Camera</p>
                  <p className="text-[10px] text-slate-500 mt-1">Chọn thiết bị Camera trong danh sách ở trên hoặc cấp quyền truy cập trình duyệt</p>
                </div>
              )}
              <div className="absolute top-2 right-2 bg-black/70 backdrop-blur border border-slate-700 px-2.5 py-1 rounded-full text-[10px] font-bold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Khung Ảnh 2x3 Live
              </div>
            </div>
          </div>

          {/* Microphone Selection & Live Meter */}
          <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl space-y-3">
            <div>
              <label className="text-xs font-black text-slate-300 block mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5"><Mic size={14} className="text-emerald-400" /> Chọn Micro:</span>
                <span className="text-[10px] text-slate-400 font-normal">{audioDevices.length} thiết bị tìm thấy</span>
              </label>
              <select
                value={selectedAudioDeviceId}
                onChange={(e) => {
                  setSelectedAudioDeviceId(e.target.value);
                  startDeviceTestStream(selectedVideoDeviceId, e.target.value);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white font-medium focus:outline-none focus:border-emerald-500"
              >
                {audioDevices.length === 0 && <option value="">Đang quét thiết bị Micro...</option>}
                {audioDevices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Micro ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Mic Volume Level Indicator */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-bold text-slate-300">
                <span>Độ nhạy Micro (Thử nói vào mic):</span>
                <span className={micVolume > 10 ? 'text-emerald-400 font-mono' : 'text-slate-500 font-mono'}>
                  {micVolume}% {micVolume > 5 ? '• Đang nhận âm thanh tốt' : '• Đang im lặng...'}
                </span>
              </div>
              <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
                <div 
                  className={`h-full rounded-full transition-all duration-75 ${
                    micVolume > 75 ? 'bg-rose-500' : micVolume > 25 ? 'bg-amber-400' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(micVolume, 3)}%` }}
                />
              </div>
            </div>

            {/* Speaker Sound Test */}
            <div className="pt-1 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-bold">Thử âm thanh loa / tai nghe:</span>
              <button
                type="button"
                onClick={playTestSpeakerSound}
                disabled={testSpeakerPlaying}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Volume2 size={14} className={testSpeakerPlaying ? 'animate-ping text-emerald-400' : 'text-amber-400'} />
                <span>{testSpeakerPlaying ? 'Đang phát tiếng bíp...' : 'Phát tiếng bíp test'}</span>
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={stopDeviceTest}
              className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-3 rounded-xl font-bold text-xs transition cursor-pointer"
            >
              Đóng cửa sổ
            </button>
            <button
              type="button"
              onClick={applyDeviceTestToRoom}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-black text-xs shadow-lg shadow-emerald-600/30 transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CheckCircle size={16} />
              <span>{inRoom ? 'Áp dụng vào lớp học' : 'Cấp quyền & Bật thiết bị'}</span>
            </button>
          </div>

        </div>
      </Modal>

      {/* Modal: Exit / Leave Room Confirmation */}
      <Modal isOpen={showExitModal} onClose={() => setShowExitModal(false)} title="Xin Ra / Rời Lớp Học">
        <div className="space-y-4 p-1">
          <div className="flex items-center gap-3 p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-300 text-xs">
            <LogOut size={28} className="shrink-0 text-rose-400" />
            <p className="leading-relaxed">
              {isHost 
                ? "Bạn đang là Chủ phòng. Bạn có thể tạm rời phòng hoặc kết thúc lớp học cho tất cả học sinh."
                : "Bạn có chắc chắn muốn xin ra khỏi lớp học này?"}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => {
                setShowExitModal(false);
                leaveRoom();
              }}
              className="w-full bg-slate-800 hover:bg-slate-700 text-slate-100 py-3 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 border border-slate-700"
            >
              <LogOut size={16} className="text-amber-400" />
              <span>{isHost ? 'Tạm rời lớp (Lớp vẫn diễn ra)' : 'Xác nhận xin ra khỏi lớp'}</span>
            </button>

            {isHost && (
              <button
                onClick={async () => {
                  setShowExitModal(false);
                  if (inRoom) {
                    await db.doc(`artifacts/${APP_ID}/public/data/live_rooms/${inRoom.id}`).delete();
                  }
                  leaveRoom();
                }}
                className="w-full bg-rose-600 hover:bg-rose-500 text-white py-3 rounded-xl font-black text-xs shadow-lg shadow-rose-600/30 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Trash2 size={16} />
                <span>Kết thúc lớp học cho tất cả</span>
              </button>
            )}

            <button
              onClick={() => setShowExitModal(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-slate-400 py-2.5 rounded-xl font-medium text-xs cursor-pointer mt-1"
            >
              Hủy bỏ
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: Screen Share & Presentation Mode Selection */}
      <Modal isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="Tùy Chọn Chia Sẻ & Trình Chiếu">
        <div className="space-y-3 p-1">
          <p className="text-xs text-slate-400 mb-2">Chọn nguồn nội dung bạn muốn chia sẻ với cả lớp học:</p>

          {/* Option 1: Native Screen / Tab / Window Share */}
          <button
            onClick={() => {
              setShowShareModal(false);
              toggleScreenShare();
            }}
            className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500 p-4 rounded-2xl cursor-pointer transition flex items-center gap-3 text-left group"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition shrink-0">
              <Monitor size={24} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white group-hover:text-emerald-400 transition">Chia Sẻ Màn Hình / Tab Chrome / Desktop</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">Phát trực tiếp toàn màn hình máy tính, 1 cửa sổ ứng dụng hoặc 1 Tab Google.</p>
            </div>
          </button>

          {/* Option 2: Upload Presentation File (PowerPoint / Word / PDF / Image) */}
          <button
            onClick={() => {
              presentationFileInputRef.current?.click();
            }}
            className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500 p-4 rounded-2xl cursor-pointer transition flex items-center gap-3 text-left group"
          >
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition shrink-0">
              <Presentation size={24} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white group-hover:text-indigo-400 transition">Trình Chiếu Bài Giảng PowerPoint / Word / PDF</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">Tải file bài giảng từ máy (.pptx, .docx, .pdf) và đồng bộ trang slide cho toàn lớp.</p>
            </div>
          </button>

          {/* Option 3: Pick Resource from Math Library */}
          <button
            onClick={() => {
              setShowShareModal(false);
              setShowResPicker(true);
            }}
            className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500 p-4 rounded-2xl cursor-pointer transition flex items-center gap-3 text-left group"
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-110 transition shrink-0">
              <FileText size={24} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-white group-hover:text-blue-400 transition">Chọn Slide Từ Kho Tài Liệu Bài Giảng Toán</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">Trình chiếu các bài giảng, đề thi sẵn có trong thư viện tài liệu trực tuyến.</p>
            </div>
          </button>
        </div>
      </Modal>

    </div>
  );
};
