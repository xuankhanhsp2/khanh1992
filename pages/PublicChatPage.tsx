import React, { useState, useEffect, useRef } from 'react';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS, ACCOUNT_COLLECTIONS } from '../constants';
import { UserProfile } from '../types';
import { MessageSquare, Send, Smile, Users, ShieldCheck, Sparkles, Image, Paperclip, Heart, ThumbsUp, Flame, Award, Circle, Search, CornerDownLeft, Volume2, VolumeX, Trash2, GraduationCap, School, BookOpen, CheckCircle2, Pin, PinOff, BarChart2, Lock, Unlock, Plus, X, RotateCcw } from 'lucide-react';

interface Props {
    user: UserProfile;
}

interface ChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    senderRole?: string;
    senderSchool?: string;
    senderTier?: string;
    content: string;
    imageUrl?: string;
    reactions?: Record<string, string[]>; // { "❤️": ["uid1", "uid2"], "👍": ["uid3"] }
    createdAt: any;
    roomId?: string;
}

interface ChatPoll {
    id: string;
    question: string;
    options: string[];
    votes: Record<string, string[]>; // { "0": ["uid1", "uid2"], "1": ["uid3"] }
    isLocked?: boolean;
    createdBy: string;
    createdAt: any;
    roomId: string;
}

interface OnlineUser {
    uid: string;
    name: string;
    role: string;
    school?: string;
    tier?: string;
    lastActive?: any;
}

const EMOJI_CATEGORIES = {
    'Mặt cười': ['😊', '😂', '🤣', '😎', '😍', '🤔', '🥳', '🥰', '🤩', '😜', '🤗', '😇', '🤫', '🤓', '😴'],
    'Thả tim & Cảm xúc': ['❤️', '💖', '👍', '👏', '🔥', '💯', '✨', '🌟', '🎉', '🚀', '🙌', '🙏', '💪', '⚡', '⭐'],
    'Học tập & Trường học': ['🎓', '📚', '✏️', '📝', '📖', '💡', '🏫', '📐', '🔬', '🏆', '🎯', '🏅', '📌', '🔔', '💬']
};

const ALL_EMOJIS = Object.values(EMOJI_CATEGORIES).flat();

export const PublicChatPage: React.FC<Props> = ({ user }) => {
    // Room selection based on role: student -> student room, teacher -> teacher room, admin -> admin can toggle
    const initialRoom = user.role === 'teacher' ? 'teacher' : (user.role === 'admin' ? 'teacher' : 'student');
    const [activeRoom, setActiveRoom] = useState<'teacher' | 'student'>(initialRoom);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
    const [showUsersSidebar, setShowUsersSidebar] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [imageUrlInput, setImageUrlInput] = useState('');
    const [showImageModal, setShowImageModal] = useState(false);

    // Pin & Poll states
    const [pinnedMessage, setPinnedMessage] = useState<ChatMessage | null>(null);
    const [polls, setPolls] = useState<ChatPoll[]>([]);
    const [showPollModal, setShowPollModal] = useState(false);
    const [pollQuestion, setPollQuestion] = useState('');
    const [pollOptions, setPollOptions] = useState(['', '']);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isAdmin = user.role === 'admin';
    const isTeacher = user.role === 'teacher';
    const isStudent = user.role === 'student';

    // Keep activeRoom strictly locked to role if not admin
    useEffect(() => {
        if (isStudent && activeRoom !== 'student') {
            setActiveRoom('student');
        } else if (isTeacher && !isAdmin && activeRoom !== 'teacher') {
            setActiveRoom('teacher');
        }
    }, [user.role, activeRoom, isStudent, isTeacher, isAdmin]);

    // Listen to Pinned Message for active room
    useEffect(() => {
        const unsub = db.doc(`artifacts/${APP_ID}/public/data/public_chat_meta_${activeRoom}/pinned`)
            .onSnapshot(snap => {
                if (snap.exists) {
                    setPinnedMessage(snap.data() as ChatMessage);
                } else {
                    setPinnedMessage(null);
                }
            });
        return () => unsub();
    }, [activeRoom]);

    // Listen to Polls for active room
    useEffect(() => {
        const unsub = db.collection(`artifacts/${APP_ID}/public/data/public_chat_polls_${activeRoom}`)
            .orderBy('createdAt', 'desc')
            .limitToLast(10)
            .onSnapshot(snap => {
                const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatPoll));
                setPolls(list);
            });
        return () => unsub();
    }, [activeRoom]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // 1. Listen to Messages for Current Active Room
    useEffect(() => {
        const collectionName = `public_chat_messages_${activeRoom}`;
        const unsub = db.collection(`artifacts/${APP_ID}/public/data/${collectionName}`)
            .orderBy('createdAt', 'asc')
            .limitToLast(120)
            .onSnapshot(snap => {
                const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage));
                
                // Fallback for student room to also check legacy collection if empty
                if (list.length === 0 && activeRoom === 'student') {
                    db.collection(`artifacts/${APP_ID}/public/data/public_chat_messages`)
                        .orderBy('createdAt', 'asc')
                        .limitToLast(120)
                        .get()
                        .then(fallbackSnap => {
                            if (!fallbackSnap.empty) {
                                setMessages(fallbackSnap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage)));
                            } else {
                                setMessages([]);
                            }
                        });
                } else {
                    setMessages(list);
                }
            });

        return () => unsub();
    }, [activeRoom]);

    // 2. Comprehensive User Scanner to load ALL 500+ Members across all legacy app IDs & collections
    useEffect(() => {
        const userMap: Record<string, OnlineUser> = {};
        const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));

        // Primary real-time listener on active APP_ID
        const unsubPrimary = db.collection(`artifacts/${APP_ID}/public/data/system_users`).onSnapshot(snap => {
            snap.docs.forEach(doc => {
                const data = doc.data();
                userMap[doc.id] = {
                    uid: doc.id,
                    name: data.name || "Thành viên",
                    role: data.role || "student",
                    school: (!data.school || data.school === 'Hệ thống') ? "THPT Ba Sơn" : data.school,
                    tier: data.tier || "free",
                    lastActive: data.lastActive
                };
            });
            setOnlineUsers(Object.values(userMap));
        });

        // Scan all legacy app IDs and collections once to merge all ~500+ users
        const scanAllUsers = async () => {
            try {
                const promises = aids.map(async (aid) => {
                    const collectionsToScan = ['system_users', ...ACCOUNT_COLLECTIONS];
                    const snaps = await Promise.all(
                        collectionsToScan.map(col => db.collection(`artifacts/${aid}/public/data/${col}`).get().catch(() => null))
                    );

                    snaps.forEach(snap => {
                        if (snap && !snap.empty) {
                            snap.docs.forEach(doc => {
                                if (!userMap[doc.id]) {
                                    const data = doc.data();
                                    userMap[doc.id] = {
                                        uid: doc.id,
                                        name: data.name || "Thành viên",
                                        role: data.role || "student",
                                        school: (!data.school || data.school === 'Hệ thống') ? "THPT Ba Sơn" : data.school,
                                        tier: data.tier || "free",
                                        lastActive: data.lastActive
                                    };
                                }
                            });
                        }
                    });
                });

                await Promise.all(promises);
                setOnlineUsers(Object.values(userMap));
            } catch (err) {
                console.error("Lỗi rà soát danh sách thành viên:", err);
            }
        };

        scanAllUsers();

        return () => unsubPrimary();
    }, []);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const isUserOnline = (lastActive: any) => {
        if (!lastActive) return false;
        const time = lastActive.seconds ? lastActive.seconds * 1000 : (lastActive.toDate ? lastActive.toDate().getTime() : new Date(lastActive).getTime());
        return (Date.now() - time) < 5 * 60 * 1000; // active in last 5 minutes
    };

    const activeUsersList = onlineUsers.filter(u => isUserOnline(u.lastActive));

    const handleSendMessage = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const text = input.trim();
        if ((!text && !imageUrlInput) || sending) return;

        setSending(true);
        const currentMsg = text;
        const currentImg = imageUrlInput.trim();
        setInput('');
        setImageUrlInput('');
        setShowEmojiPicker(false);
        setShowImageModal(false);

        try {
            const collectionName = `public_chat_messages_${activeRoom}`;
            await db.collection(`artifacts/${APP_ID}/public/data/${collectionName}`).add({
                senderId: user.uid,
                senderName: user.name || "Thành viên",
                senderRole: user.role || "student",
                senderSchool: user.school || "THPT Ba Sơn",
                senderTier: user.tier || "free",
                content: currentMsg,
                imageUrl: currentImg || null,
                roomId: activeRoom,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Update user heartbeat/lastActive
            await db.doc(`artifacts/${APP_ID}/public/data/system_users/${user.uid}`).set({
                lastActive: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true }).catch(() => {});

            scrollToBottom();
        } catch (err) {
            console.error("Lỗi gửi tin nhắn phòng chat:", err);
            alert("Gửi tin nhắn không thành công. Vui lòng thử lại!");
        } finally {
            setSending(false);
        }
    };

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert("Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhỏ hơn!");
                return;
            }
            const reader = new FileReader();
            reader.onload = (evt) => {
                if (evt.target?.result) {
                    setImageUrlInput(evt.target.result as string);
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handlePasteImage = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const items = e.clipboardData?.items;
        if (items) {
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    if (blob) {
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                            if (evt.target?.result) {
                                setImageUrlInput(evt.target.result as string);
                            }
                        };
                        reader.readAsDataURL(blob);
                    }
                }
            }
        }
    };

    const handleAddEmoji = (emoji: string) => {
        setInput(prev => prev + emoji);
    };

    const handleToggleReaction = async (msgId: string, emoji: string) => {
        try {
            const collectionName = `public_chat_messages_${activeRoom}`;
            const msgRef = db.doc(`artifacts/${APP_ID}/public/data/${collectionName}/${msgId}`);
            let msgDoc = await msgRef.get();

            // Fallback for legacy messages
            if (!msgDoc.exists && activeRoom === 'student') {
                const legacyRef = db.doc(`artifacts/${APP_ID}/public/data/public_chat_messages/${msgId}`);
                msgDoc = await legacyRef.get();
                if (msgDoc.exists) {
                    const data = msgDoc.data() as ChatMessage;
                    const reactions = data.reactions || {};
                    const userList = reactions[emoji] || [];
                    let updatedUsers = userList.includes(user.uid) ? userList.filter(id => id !== user.uid) : [...userList, user.uid];
                    if (updatedUsers.length > 0) reactions[emoji] = updatedUsers; else delete reactions[emoji];
                    await legacyRef.update({ reactions });
                    return;
                }
            }

            if (!msgDoc.exists) return;

            const data = msgDoc.data() as ChatMessage;
            const reactions = data.reactions || {};
            const userList = reactions[emoji] || [];

            let updatedUsers = userList.includes(user.uid) ? userList.filter(id => id !== user.uid) : [...userList, user.uid];

            if (updatedUsers.length > 0) {
                reactions[emoji] = updatedUsers;
            } else {
                delete reactions[emoji];
            }

            await msgRef.update({ reactions });
        } catch (err) {
            console.error("Lỗi thả cảm xúc:", err);
        }
    };

    const handleRecallMessage = async (msgId: string) => {
        try {
            const collectionName = `public_chat_messages_${activeRoom}`;
            await db.doc(`artifacts/${APP_ID}/public/data/${collectionName}/${msgId}`).update({
                content: "Tin nhắn đã bị thu hồi",
                imageUrl: null
            });
        } catch (err) {
            console.error("Lỗi thu hồi tin nhắn:", err);
        }
    };

    const handleDeleteMessage = async (msgId: string) => {
        if (confirm("Bạn có chắc chắn muốn xóa tin nhắn này không?")) {
            const collectionName = `public_chat_messages_${activeRoom}`;
            await db.doc(`artifacts/${APP_ID}/public/data/${collectionName}/${msgId}`).delete().catch(() => {
                db.doc(`artifacts/${APP_ID}/public/data/public_chat_messages/${msgId}`).delete();
            });
        }
    };

    // Pin Message Handlers
    const handlePinMessage = async (msg: ChatMessage) => {
        if (!isAdmin) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/public_chat_meta_${activeRoom}/pinned`).set({
                id: msg.id,
                senderId: msg.senderId,
                senderName: msg.senderName,
                senderRole: msg.senderRole,
                content: msg.content || "Ảnh đính kèm",
                imageUrl: msg.imageUrl || null,
                createdAt: msg.createdAt,
                pinnedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (err) {
            console.error("Lỗi ghim tin nhắn:", err);
        }
    };

    const handleUnpinMessage = async () => {
        if (!isAdmin) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/public_chat_meta_${activeRoom}/pinned`).delete();
            setPinnedMessage(null);
        } catch (err) {
            console.error("Lỗi bỏ ghim tin nhắn:", err);
        }
    };

    // Poll Handlers
    const handleCreatePoll = async () => {
        if (!isAdmin) return;
        const title = pollQuestion.trim();
        const validOptions = pollOptions.map(o => o.trim()).filter(Boolean);
        if (!title || validOptions.length < 2) {
            alert("Vui lòng nhập câu hỏi và ít nhất 2 phương án bình chọn!");
            return;
        }

        try {
            await db.collection(`artifacts/${APP_ID}/public/data/public_chat_polls_${activeRoom}`).add({
                question: title,
                options: validOptions,
                votes: {},
                isLocked: false,
                createdBy: user.name,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                roomId: activeRoom
            });
            setPollQuestion('');
            setPollOptions(['', '']);
            setShowPollModal(false);
        } catch (err) {
            console.error("Lỗi tạo bình chọn:", err);
            alert("Không thể tạo bình chọn. Vui lòng thử lại!");
        }
    };

    const handleVotePoll = async (pollId: string, optionIndex: number) => {
        try {
            const pollRef = db.doc(`artifacts/${APP_ID}/public/data/public_chat_polls_${activeRoom}/${pollId}`);
            const snap = await pollRef.get();
            if (!snap.exists) return;
            const pollData = snap.data() as ChatPoll;
            if (pollData.isLocked) {
                alert("Bình chọn này đã bị khóa!");
                return;
            }

            const votes = pollData.votes || {};
            const optionKey = optionIndex.toString();

            // Clear previous vote from this user in this poll
            Object.keys(votes).forEach(k => {
                votes[k] = (votes[k] || []).filter(uid => uid !== user.uid);
            });

            if (!votes[optionKey]) votes[optionKey] = [];
            votes[optionKey].push(user.uid);

            await pollRef.update({ votes });
        } catch (err) {
            console.error("Lỗi bình chọn:", err);
        }
    };

    const handleToggleLockPoll = async (pollId: string, currentLocked?: boolean) => {
        if (!isAdmin) return;
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/public_chat_polls_${activeRoom}/${pollId}`).update({
                isLocked: !currentLocked
            });
        } catch (err) {
            console.error("Lỗi khóa/mở khóa bình chọn:", err);
        }
    };

    const handleDeletePoll = async (pollId: string) => {
        if (!isAdmin) return;
        if (confirm("Xóa cuộc bình chọn này?")) {
            try {
                await db.doc(`artifacts/${APP_ID}/public/data/public_chat_polls_${activeRoom}/${pollId}`).delete();
            } catch (err) {
                console.error("Lỗi xóa bình chọn:", err);
            }
        }
    };

    const formatTime = (ts: any) => {
        if (!ts) return "Vừa xong";
        const date = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
        if (isNaN(date.getTime())) return "Vừa xong";
        return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    };

    const filteredUsers = onlineUsers.filter(u => 
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.school && u.school.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div className="h-[calc(100vh-80px)] sm:h-[calc(100vh-140px)] flex flex-col bg-slate-900 rounded-xl sm:rounded-3xl border border-slate-800 shadow-2xl overflow-hidden relative text-slate-100">
            
            {/* Header phòng chat với 2 Phòng Riêng Biệt */}
            <div className="p-2.5 sm:p-4 px-3 sm:px-6 bg-slate-950/90 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-4 shrink-0">
                
                {/* Title & Stats */}
                <div className="flex items-center gap-2 sm:gap-3">
                    <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 shrink-0">
                        <MessageSquare size={18} className="sm:w-[22px] sm:h-[22px]" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-sm sm:text-base font-black text-white tracking-tight">Phòng Chát Trực Tuyến</h2>
                            <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 sm:gap-1.5 shadow-sm">
                                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                {activeUsersList.length} Online
                            </span>
                        </div>
                        <p className="text-[10px] sm:text-[11px] font-medium text-slate-400">
                            Tổng số thành viên hệ thống: <span className="text-amber-400 font-bold">{onlineUsers.length}</span> người
                        </p>
                    </div>
                </div>

                {/* Switch Between 2 Rooms: Phòng Giáo viên vs Phòng Học sinh (Restricted by role) */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="bg-slate-900 p-1 sm:p-1.5 rounded-xl sm:rounded-2xl border border-slate-800 flex items-center gap-1">
                        {(isAdmin || isTeacher) && (
                            <button
                                onClick={() => setActiveRoom('teacher')}
                                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-black transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer ${
                                    activeRoom === 'teacher'
                                        ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                }`}
                            >
                                <School size={14} />
                                <span>Phòng Giáo viên</span>
                            </button>
                        )}

                        {(isAdmin || isStudent) && (
                            <button
                                onClick={() => setActiveRoom('student')}
                                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-black transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer ${
                                    activeRoom === 'student'
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                }`}
                            >
                                <GraduationCap size={15} />
                                <span>Phòng Học sinh</span>
                            </button>
                        )}
                    </div>

                    <button
                        onClick={() => setShowUsersSidebar(!showUsersSidebar)}
                        className={`p-2 sm:p-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer border shrink-0 ${
                            showUsersSidebar 
                                ? 'bg-blue-600 text-white border-blue-500 shadow-lg' 
                                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                        }`}
                        title="Xem danh sách thành viên"
                    >
                        <Users size={16} />
                        <span className="hidden md:inline">Thành viên ({onlineUsers.length})</span>
                    </button>
                </div>

            </div>

            {/* Room Indicator Banner - Hidden on Mobile */}
            <div className="hidden sm:flex px-6 py-2 bg-slate-950/50 border-b border-slate-800/80 flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                    <span className="text-slate-400 font-medium">Đang trong:</span>
                    {activeRoom === 'teacher' ? (
                        <span className="text-amber-400 font-black flex items-center gap-1.5 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                            <School size={14} /> Phòng Giáo viên (Dành cho thầy cô & trao đổi giảng dạy)
                        </span>
                    ) : (
                        <span className="text-blue-400 font-black flex items-center gap-1.5 bg-blue-500/10 px-2.5 py-0.5 rounded-full border border-blue-500/20">
                            <GraduationCap size={14} /> Phòng Học sinh (Thảo luận học tập & giải đáp bài tập)
                        </span>
                    )}
                </div>

                {isAdmin && (
                    <button
                        onClick={() => setShowPollModal(true)}
                        className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                    >
                        <BarChart2 size={14} />
                        <span>Tạo bình chọn</span>
                    </button>
                )}
            </div>

            {/* Pinned Message Banner */}
            {pinnedMessage && (
                <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs shrink-0 animate-fade-in">
                    <div className="flex items-center gap-2 overflow-hidden min-w-0">
                        <Pin size={15} className="text-amber-400 shrink-0 animate-pulse" />
                        <span className="font-extrabold text-amber-400 shrink-0">Tin nhắn đã ghim:</span>
                        <span className="font-bold text-slate-200 shrink-0">[{pinnedMessage.senderName}]:</span>
                        <span className="text-slate-300 truncate font-medium">{pinnedMessage.content}</span>
                        {pinnedMessage.imageUrl && <span className="text-amber-300 font-bold text-[11px] shrink-0">[📷 Ảnh]</span>}
                    </div>
                    {isAdmin && (
                        <button
                            onClick={handleUnpinMessage}
                            className="text-[11px] text-amber-400 hover:text-amber-300 font-bold underline shrink-0 cursor-pointer"
                        >
                            Bỏ ghim
                        </button>
                    )}
                </div>
            )}

            {/* Main Chat Body & Sidebar */}
            <div className="flex-1 flex min-h-0 relative">
                
                {/* Chat Messages Panel */}
                <div className="flex-1 flex flex-col min-w-0 bg-slate-900/60">
                    
                    {/* Quick Emojis Banner - Hidden on Mobile */}
                    <div className="hidden sm:flex px-4 py-2 bg-slate-950/40 border-b border-slate-800/60 items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                        <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider shrink-0 mr-1 flex items-center gap-1">
                            <Sparkles size={12} className="text-amber-400" /> Biểu cảm nhanh:
                        </span>
                        {ALL_EMOJIS.slice(0, 16).map(emoji => (
                            <button
                                key={emoji}
                                onClick={() => handleAddEmoji(emoji)}
                                className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-base flex items-center justify-center transition-transform active:scale-95 shrink-0 border border-slate-700/50 cursor-pointer"
                                title={`Chèn ${emoji}`}
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>

                    {/* Messages Scrollable Container */}
                    <div className="flex-1 smooth-scroll p-2.5 sm:p-4 md:p-6 space-y-3 sm:space-y-4 min-h-0">
                        
                        {/* Active Polls Section */}
                        {polls.length > 0 && (
                            <div className="space-y-3 mb-4">
                                {polls.map(poll => {
                                    const totalVotes = (Object.values(poll.votes || {}) as any[]).reduce((acc: number, arr: any) => acc + (arr?.length || 0), 0);

                                    return (
                                        <div key={poll.id} className="p-4 bg-slate-950/90 border border-amber-500/30 rounded-2xl space-y-3 shadow-xl">
                                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <BarChart2 size={18} className="text-amber-400" />
                                                    <h4 className="text-xs font-extrabold text-amber-300">{poll.question}</h4>
                                                    {poll.isLocked ? (
                                                        <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full font-black flex items-center gap-1">
                                                            <Lock size={10} /> Đã khóa
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-black flex items-center gap-1">
                                                            <Unlock size={10} /> Đang mở
                                                        </span>
                                                    )}
                                                </div>
                                                {isAdmin && (
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => handleToggleLockPoll(poll.id, poll.isLocked)}
                                                            className="text-[11px] text-amber-400 hover:underline font-bold px-2 py-0.5 bg-amber-500/10 rounded cursor-pointer"
                                                        >
                                                            {poll.isLocked ? 'Mở khóa' : 'Khóa bình chọn'}
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeletePoll(poll.id)}
                                                            className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                                                            title="Xóa bình chọn"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="space-y-2">
                                                {poll.options.map((opt, idx) => {
                                                    const optionVotes = (poll.votes?.[idx.toString()] as string[]) || [];
                                                    const isVoted = optionVotes.includes(user.uid);
                                                    const pct = totalVotes > 0 ? Math.round((optionVotes.length / totalVotes) * 100) : 0;

                                                    return (
                                                        <button
                                                            key={idx}
                                                            onClick={() => handleVotePoll(poll.id, idx)}
                                                            disabled={poll.isLocked}
                                                            className={`w-full text-left p-2.5 rounded-xl border text-xs font-bold transition-all relative overflow-hidden flex items-center justify-between cursor-pointer ${
                                                                isVoted
                                                                    ? 'border-amber-400 bg-amber-500/10 text-amber-200'
                                                                    : 'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-slate-700'
                                                            }`}
                                                        >
                                                            <div
                                                                className="absolute left-0 top-0 bottom-0 bg-amber-500/20 transition-all duration-500"
                                                                style={{ width: `${pct}%` }}
                                                            ></div>
                                                            <span className="relative z-10 flex items-center gap-2">
                                                                {isVoted && <CheckCircle2 size={14} className="text-amber-400" />}
                                                                {opt}
                                                            </span>
                                                            <span className="relative z-10 text-[11px] text-slate-400 font-extrabold">
                                                                {optionVotes.length} phiếu ({pct}%)
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className="text-[10px] text-slate-500 text-right">Tổng số lượt bình chọn: {totalVotes}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {messages.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
                                <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mb-3 text-slate-400">
                                    {activeRoom === 'teacher' ? <School size={32} className="text-amber-400" /> : <GraduationCap size={32} className="text-blue-400" />}
                                </div>
                                <h3 className="text-sm font-black text-slate-300">
                                    Chưa có tin nhắn nào trong {activeRoom === 'teacher' ? 'Phòng Giáo viên' : 'Phòng Học sinh'}
                                </h3>
                                <p className="text-xs text-slate-500 max-w-sm mt-1">
                                    Hãy gửi tin nhắn đầu tiên để bắt đầu thảo luận cùng các {activeRoom === 'teacher' ? 'thầy cô' : 'bạn học'} nhé!
                                </p>
                            </div>
                        ) : (
                            messages.map(m => {
                                const isMe = m.senderId === user.uid;
                                const isSenderAdmin = m.senderRole === 'admin';
                                const isSenderTeacher = m.senderRole === 'teacher';
                                const isSenderVip = m.senderTier === 'student_vip' || m.senderTier === 'gold' || m.senderTier === 'diamond';
                                const isRecalled = m.content === "Tin nhắn đã bị thu hồi";

                                return (
                                    <div
                                        key={m.id}
                                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group relative`}
                                    >
                                        {/* Sender info */}
                                        <div className="flex items-center gap-2 mb-1 px-1">
                                            {/* Avatar with Green Online Dot */}
                                            <div className="relative shrink-0">
                                                <div className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[10px] border ${
                                                    isSenderAdmin ? 'bg-amber-500 text-slate-950 border-amber-300' :
                                                    isSenderTeacher ? 'bg-blue-600 text-white border-blue-400' :
                                                    'bg-slate-800 text-blue-400 border-slate-700'
                                                }`}>
                                                    {m.senderName.charAt(0).toUpperCase()}
                                                </div>
                                                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-slate-950 shadow-sm" title="Đang Online"></span>
                                            </div>

                                            <span className="text-[11px] font-black text-slate-300 flex items-center gap-1.5">
                                                {m.senderName}
                                                {isSenderAdmin && (
                                                    <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[9px] font-black px-1.5 py-0.2 rounded">
                                                        ADMIN
                                                    </span>
                                                )}
                                                {isSenderTeacher && !isSenderAdmin && (
                                                    <span className="bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[9px] font-black px-1.5 py-0.2 rounded">
                                                        Giáo viên
                                                    </span>
                                                )}
                                                {isSenderVip && !isSenderAdmin && !isSenderTeacher && (
                                                    <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-1.5 py-0.2 rounded">
                                                        VIP
                                                    </span>
                                                )}
                                            </span>

                                            <span className="text-[10px] font-medium text-slate-500">
                                                {formatTime(m.createdAt)}
                                            </span>

                                            {/* Message Actions: Pin (Admin), Recall (Author), Delete (Author or Admin) */}
                                            {!isRecalled && (
                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 ml-1">
                                                    {isAdmin && (
                                                        <button
                                                            onClick={() => handlePinMessage(m)}
                                                            className="text-slate-500 hover:text-amber-400 p-1 cursor-pointer"
                                                            title="Ghim tin nhắn này"
                                                        >
                                                            <Pin size={12} />
                                                        </button>
                                                    )}
                                                    {isMe && (
                                                        <button
                                                            onClick={() => handleRecallMessage(m.id)}
                                                            className="text-slate-500 hover:text-amber-400 p-1 cursor-pointer"
                                                            title="Thu hồi tin nhắn"
                                                        >
                                                            <RotateCcw size={12} />
                                                        </button>
                                                    )}
                                                    {(isMe || isAdmin) && (
                                                        <button
                                                            onClick={() => handleDeleteMessage(m.id)}
                                                            className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                                                            title="Xóa tin nhắn"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Message Bubble */}
                                        <div className={`relative max-w-[92%] sm:max-w-[70%] rounded-2xl p-3 sm:p-3.5 text-xs font-medium leading-relaxed shadow-lg ${
                                            isRecalled
                                                ? 'bg-slate-800/50 text-slate-400 italic border border-slate-700/50'
                                                : isMe
                                                ? 'bg-blue-600 text-white rounded-tr-none'
                                                : isSenderAdmin
                                                ? 'bg-gradient-to-r from-slate-800 to-amber-950/60 border border-amber-500/30 text-amber-100 rounded-tl-none'
                                                : isSenderTeacher
                                                ? 'bg-slate-800 text-slate-100 border border-blue-500/30 rounded-tl-none'
                                                : 'bg-slate-800 text-slate-100 border border-slate-700/80 rounded-tl-none'
                                        }`}>
                                            {/* Optional Image */}
                                            {m.imageUrl && !isRecalled && (
                                                <div className="mb-2 rounded-xl overflow-hidden border border-slate-700/60 max-w-sm">
                                                    <img src={m.imageUrl} alt="Hình ảnh" className="w-full max-h-60 object-cover" />
                                                </div>
                                            )}

                                            <div className="whitespace-pre-wrap break-words">{m.content}</div>

                                            {/* Reactions Display */}
                                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                                                <div className="flex flex-wrap gap-1 mt-2 pt-1 border-t border-white/10">
                                                    {Object.entries(m.reactions).map(([emoji, uids]) => {
                                                        const uidList = (uids as string[]) || [];
                                                        return (
                                                            <button
                                                                key={emoji}
                                                                onClick={() => handleToggleReaction(m.id, emoji)}
                                                                className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 border transition-all cursor-pointer ${
                                                                    uidList.includes(user.uid)
                                                                        ? 'bg-blue-500/30 border-blue-400 text-blue-200 font-bold'
                                                                        : 'bg-slate-900/40 border-slate-700 text-slate-300'
                                                                }`}
                                                            >
                                                                <span>{emoji}</span>
                                                                <span className="font-extrabold">{uidList.length}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {/* Quick Reaction Bar on Hover */}
                                        {!isRecalled && (
                                            <div className={`absolute -top-3 ${isMe ? 'right-0' : 'left-0'} opacity-0 group-hover:opacity-100 transition-opacity bg-slate-950 border border-slate-800 rounded-full px-2 py-0.5 flex items-center gap-1 shadow-xl z-20`}>
                                                {['❤️', '👍', '😂', '🔥', '👏', '🎓', '💯'].map(emoji => (
                                                    <button
                                                        key={emoji}
                                                        onClick={() => handleToggleReaction(m.id, emoji)}
                                                        className="hover:scale-125 transition-transform text-xs p-1 cursor-pointer"
                                                    >
                                                        {emoji}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Chat Input Bar */}
                    <div className="p-2 sm:p-3 bg-slate-950 border-t border-slate-800 shrink-0 relative w-full overflow-hidden">
                        {/* Categorized Emoji Picker Popover */}
                        {showEmojiPicker && (
                            <div className="absolute bottom-16 left-2 sm:left-4 bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xl z-30 max-w-[calc(100vw-2rem)] sm:max-w-sm w-72 sm:w-80 max-h-72 overflow-y-auto space-y-3">
                                {Object.entries(EMOJI_CATEGORIES).map(([catName, emojis]) => (
                                    <div key={catName}>
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">{catName}</p>
                                        <div className="grid grid-cols-5 gap-1.5">
                                            {emojis.map(emoji => (
                                                <button
                                                    key={emoji}
                                                    type="button"
                                                    onClick={() => handleAddEmoji(emoji)}
                                                    className="w-10 h-10 hover:bg-slate-800 rounded-xl text-lg flex items-center justify-center transition-all cursor-pointer active:scale-90"
                                                >
                                                    {emoji}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/*"
                            onChange={handleImageFileChange}
                            className="hidden"
                        />

                        {/* Attached Image Preview */}
                        {imageUrlInput && (
                            <div className="mb-2 p-2 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between gap-2 overflow-hidden">
                                <div className="flex items-center gap-2 overflow-hidden min-w-0">
                                    <img src={imageUrlInput} alt="Đính kèm" className="w-10 h-10 object-cover rounded-lg shrink-0 border border-slate-700" />
                                    <span className="text-[11px] text-emerald-400 font-bold truncate">Đã chọn ảnh</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => handleSendMessage()}
                                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-2.5 py-1.5 rounded-lg shadow flex items-center gap-1 cursor-pointer"
                                    >
                                        <Send size={12} />
                                        <span>Gửi ảnh</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setImageUrlInput('')}
                                        className="text-xs text-rose-400 hover:text-rose-300 font-bold px-1.5 py-1 cursor-pointer"
                                    >
                                        Xóa
                                    </button>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSendMessage} className="flex items-center gap-1.5 sm:gap-2 w-full min-w-0">
                            <button
                                type="button"
                                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                className="p-2 sm:p-2.5 text-slate-400 hover:text-amber-400 hover:bg-slate-900 rounded-xl transition-all cursor-pointer shrink-0"
                                title="Chèn biểu cảm emoji"
                            >
                                <Smile size={18} className="sm:w-5 sm:h-5" />
                            </button>

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2 sm:p-2.5 text-slate-400 hover:text-blue-400 hover:bg-slate-900 rounded-xl transition-all cursor-pointer shrink-0"
                                title="Chọn ảnh từ máy / dán trực tiếp"
                            >
                                <Paperclip size={18} className="sm:w-5 sm:h-5" />
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowImageModal(!showImageModal)}
                                className="p-2.5 text-slate-400 hover:text-blue-400 hover:bg-slate-900 rounded-xl transition-all cursor-pointer shrink-0 hidden sm:block"
                                title="Dán link hình ảnh web"
                            >
                                <Image size={20} />
                            </button>

                            <input
                                type="text"
                                placeholder={`Nhập tin nhắn ${activeRoom === 'teacher' ? '(G.Viên)' : '(H.Sinh)'}...`}
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onPaste={handlePasteImage}
                                className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-xl px-2.5 sm:px-4 py-2.5 sm:py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium"
                            />

                            <button
                                type="submit"
                                disabled={(!input.trim() && !imageUrlInput) || sending}
                                className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl text-xs font-black transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-lg shrink-0"
                            >
                                <Send size={14} className="sm:w-4 sm:h-4" />
                                <span>Gửi</span>
                            </button>
                        </form>

                        {/* Image URL attaching bar */}
                        {showImageModal && (
                            <div className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-2">
                                <input
                                    type="url"
                                    placeholder="Dán link hình ảnh (https://...)"
                                    value={imageUrlInput}
                                    onChange={e => setImageUrlInput(e.target.value)}
                                    className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none"
                                />
                                {imageUrlInput && (
                                    <button
                                        type="button"
                                        onClick={() => setImageUrlInput('')}
                                        className="text-slate-400 text-xs hover:text-white shrink-0"
                                    >
                                        Xóa link
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                </div>

                {/* Online Users Right Sidebar - Listing all 500+ Members */}
                {showUsersSidebar && (
                    <div className="w-full md:w-72 bg-slate-950 border-l border-slate-800 flex flex-col shrink-0 animate-fade-in absolute md:relative right-0 top-0 bottom-0 z-30 md:z-10 min-h-0 h-full">
                        <div className="p-3.5 border-b border-slate-800 space-y-2 shrink-0">
                            <div className="flex items-center justify-between text-xs font-black text-slate-300">
                                <span className="flex items-center gap-1.5 uppercase tracking-wider">
                                    <Users size={14} className="text-blue-400" /> Thành viên ({onlineUsers.length})
                                </span>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-emerald-400 font-extrabold flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                        {activeUsersList.length} Online
                                    </span>
                                    <button 
                                        onClick={() => setShowUsersSidebar(false)}
                                        className="md:hidden text-slate-400 hover:text-white p-1"
                                    >
                                        ✕
                                    </button>
                                </div>
                            </div>

                            <div className="relative">
                                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Tìm theo tên, trường..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 space-y-1 divide-y divide-slate-800/40 min-h-0">
                            {filteredUsers.map(u => {
                                const online = isUserOnline(u.lastActive);
                                return (
                                    <div key={u.uid} className="pt-1.5 pb-1 px-2 flex items-center gap-2.5 hover:bg-slate-900/60 rounded-xl transition-colors touch-pan-y">
                                        <div className="relative shrink-0">
                                            <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-black text-xs ${
                                                u.role === 'admin' ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' :
                                                u.role === 'teacher' ? 'bg-blue-600/20 border-blue-500/40 text-blue-400' :
                                                'bg-slate-800 border-slate-700 text-slate-300'
                                            }`}>
                                                {u.name.charAt(0).toUpperCase()}
                                            </div>
                                            {online ? (
                                                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-slate-950 shadow-md ring-2 ring-emerald-500/30" title="Đang Online"></span>
                                            ) : (
                                                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-slate-600 border border-slate-950" title="Ngoại tuyến"></span>
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1">
                                                <span className="text-xs font-bold text-slate-200 truncate">{u.name}</span>
                                                {u.role === 'admin' && <span className="text-[9px] font-black text-amber-400 bg-amber-500/10 px-1 rounded">Admin</span>}
                                                {u.role === 'teacher' && <span className="text-[9px] font-black text-blue-400 bg-blue-500/10 px-1 rounded">G.Viên</span>}
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">{u.school || "THPT Ba Sơn"}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

            </div>

            {/* Create Poll Modal (Admin only) */}
            {showPollModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
                    <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl relative">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div className="flex items-center gap-2">
                                <BarChart2 size={20} className="text-amber-400" />
                                <h3 className="text-sm font-black text-white">Tạo Cuộc Bình Chọn Mới</h3>
                            </div>
                            <button
                                onClick={() => setShowPollModal(false)}
                                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-slate-300 mb-1 block">Câu hỏi / Nội dung bình chọn:</label>
                                <input
                                    type="text"
                                    placeholder="Ví dụ: Lịch ôn thi môn Toán tuần này thích hợp khi nào?"
                                    value={pollQuestion}
                                    onChange={e => setPollQuestion(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-300 block">Các lựa chọn (ít nhất 2):</label>
                                {pollOptions.map((opt, i) => (
                                    <div key={i} className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder={`Lựa chọn ${i + 1}`}
                                            value={opt}
                                            onChange={e => {
                                                const newOpts = [...pollOptions];
                                                newOpts[i] = e.target.value;
                                                setPollOptions(newOpts);
                                            }}
                                            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                                        />
                                        {pollOptions.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => setPollOptions(pollOptions.filter((_, idx) => idx !== i))}
                                                className="p-2 text-rose-400 hover:bg-slate-800 rounded-xl cursor-pointer"
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {pollOptions.length < 6 && (
                                    <button
                                        type="button"
                                        onClick={() => setPollOptions([...pollOptions, ''])}
                                        className="text-xs text-amber-400 font-bold hover:underline flex items-center gap-1 mt-1 cursor-pointer"
                                    >
                                        <Plus size={14} />
                                        <span>Thêm phương án</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                            <button
                                type="button"
                                onClick={() => setShowPollModal(false)}
                                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                onClick={handleCreatePoll}
                                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-xl cursor-pointer shadow-lg shadow-amber-500/20"
                            >
                                Đăng bình chọn
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
