import React, { useState, useEffect, useRef } from 'react';
import { Modal } from './Modal';
import { UserProfile, DirectMessage } from '../types';
import { db, firebase } from '../services/firebase';
import { APP_ID, LEGACY_APP_IDS, ACCOUNT_COLLECTIONS } from '../constants';
import { Send, Search, User, ShieldCheck, CheckCheck, MessageSquare, Sparkles, Clock, Circle, Image, Paperclip, Eye, EyeOff, Bell, BellRing, Filter, Users, School, RotateCcw, Trash2, Heart, ThumbsUp, ArrowLeft } from 'lucide-react';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    user: UserProfile;
}

interface ChatUser {
    uid: string;
    name: string;
    role: string;
    school?: string;
    tier?: string;
    avatarUrl?: string;
    lastActive?: any;
    lastMessage?: string;
    lastTime?: any;
    unreadCount?: number;
}

const ADMIN_USER: ChatUser = {
    uid: 'admin',
    name: 'Ban Quản trị Website (Nông Xuân Khánh)',
    role: 'admin',
    school: 'Nền tảng Toán Học AI',
    tier: 'diamond'
};

export const MessagesModal: React.FC<Props> = ({ isOpen, onClose, user }) => {
    const [messages, setMessages] = useState<DirectMessage[]>([]);
    const [allSystemMessages, setAllSystemMessages] = useState<DirectMessage[]>([]);
    const [input, setInput] = useState('');
    const [imageInput, setImageInput] = useState('');
    const [sending, setSending] = useState(false);
    
    // Directory & Chat user selection
    const [systemUsers, setSystemUsers] = useState<ChatUser[]>([]);
    const [selectedUser, setSelectedUser] = useState<ChatUser | null>(() => {
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
            return null;
        }
        return user.role === 'admin' ? null : ADMIN_USER;
    });
    const [searchTerm, setSearchTerm] = useState('');

    // Admin Monitoring specific state
    const [adminViewMode, setAdminViewMode] = useState<'direct' | 'monitor'>('direct');
    const [monitoredConvId, setMonitoredConvId] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isAdmin = user.role === 'admin';

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const isUserOnline = (lastActive: any) => {
        if (!lastActive) return false;
        const time = lastActive.seconds ? lastActive.seconds * 1000 : (lastActive.toDate ? lastActive.toDate().getTime() : new Date(lastActive).getTime());
        return (Date.now() - time) < 3 * 60 * 1000;
    };

    // Helper to calculate conversation ID
    const getConvId = (uid1: string, uid2: string) => {
        if (uid1 === 'admin' || uid2 === 'admin') {
            return uid1 === 'admin' ? uid2 : uid1;
        }
        return [uid1, uid2].sort().join('_');
    };

    // 1. Load System Users for member directory (both for normal users and admin)
    useEffect(() => {
        if (!isOpen) return;

        const userMap: Record<string, ChatUser> = {};
        const aids = Array.from(new Set([APP_ID, ...LEGACY_APP_IDS]));

        const unsubUsers = db.collection(`artifacts/${APP_ID}/public/data/system_users`).onSnapshot(snap => {
            snap.docs.forEach(doc => {
                if (doc.id === user.uid) return; // Don't include self
                const data = doc.data();
                userMap[doc.id] = {
                    uid: doc.id,
                    name: data.name || "Người dùng",
                    role: data.role || "student",
                    school: (!data.school || data.school === 'Hệ thống') ? "THPT Ba Sơn" : data.school,
                    tier: data.tier || "free",
                    avatarUrl: data.avatarUrl || data.photoUrl || data.avatar || '',
                    lastActive: data.lastActive
                };
            });
            const list = Object.values(userMap);
            setSystemUsers(list);
            if (!selectedUser && list.length > 0) {
                setSelectedUser(isAdmin ? list[0] : ADMIN_USER);
            }
        });

        const scanAll = async () => {
            try {
                const promises = aids.map(async (aid) => {
                    const collectionsToScan = ['system_users', ...ACCOUNT_COLLECTIONS];
                    const snaps = await Promise.all(
                        collectionsToScan.map(col => db.collection(`artifacts/${aid}/public/data/${col}`).get().catch(() => null))
                    );

                    snaps.forEach(snap => {
                        if (snap && !snap.empty) {
                            snap.docs.forEach(doc => {
                                if (doc.id === user.uid) return;
                                if (!userMap[doc.id]) {
                                    const data = doc.data();
                                    userMap[doc.id] = {
                                        uid: doc.id,
                                        name: data.name || "Người dùng",
                                        role: data.role || "student",
                                        school: (!data.school || data.school === 'Hệ thống') ? "THPT Ba Sơn" : data.school,
                                        tier: data.tier || "free",
                                        avatarUrl: data.avatarUrl || data.photoUrl || data.avatar || '',
                                        lastActive: data.lastActive
                                    };
                                }
                            });
                        }
                    });
                });

                await Promise.all(promises);
                const list = Object.values(userMap);
                setSystemUsers(list);
                if (!selectedUser && list.length > 0) {
                    setSelectedUser(isAdmin ? list[0] : ADMIN_USER);
                }
            } catch (err) {
                console.error("Lỗi scan danh sách user cho MessagesModal:", err);
            }
        };

        scanAll();

        return () => unsubUsers();
    }, [isOpen, user.uid, isAdmin]);

    // 2. Listen to ALL system messages (Admin monitoring & unread badges)
    useEffect(() => {
        if (!isOpen) return;

        const unsubAll = db.collection(`artifacts/${APP_ID}/public/data/direct_messages`).onSnapshot(snap => {
            const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as DirectMessage));
            list.sort((a, b) => {
                const timeA = a.createdAt?.seconds || 0;
                const timeB = b.createdAt?.seconds || 0;
                return timeA - timeB;
            });
            setAllSystemMessages(list);
        });

        return () => unsubAll();
    }, [isOpen]);

    // 3. Listen to active selected conversation
    useEffect(() => {
        if (!isOpen || !user) return;

        if (isAdmin && adminViewMode === 'monitor') {
            if (!monitoredConvId) {
                setMessages([]);
                return;
            }
            const unsub = db.collection(`artifacts/${APP_ID}/public/data/direct_messages`)
                .where('conversationId', '==', monitoredConvId)
                .onSnapshot(snap => {
                    const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as DirectMessage));
                    list.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
                    setMessages(list);

                    // Mark unread messages in monitored conversation as read by Admin
                    snap.docs.forEach(doc => {
                        const data = doc.data() as DirectMessage;
                        if (data.senderId !== 'admin' && !data.readByAdmin) {
                            db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${doc.id}`).update({ readByAdmin: true }).catch(() => {});
                        }
                    });
                });
            return () => unsub();
        }

        if (!selectedUser) return;

        const targetConvId = getConvId(user.uid, selectedUser.uid);

        const unsub = db.collection(`artifacts/${APP_ID}/public/data/direct_messages`)
            .where('conversationId', '==', targetConvId)
            .onSnapshot(snap => {
                const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as DirectMessage));
                list.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
                setMessages(list);

                // Mark unread messages
                snap.docs.forEach(doc => {
                    const data = doc.data() as DirectMessage;
                    if (data.senderId !== user.uid) {
                        const updateData: any = {};
                        if (isAdmin && !data.readByAdmin) updateData.readByAdmin = true;
                        if (!isAdmin && !data.readByUser) updateData.readByUser = true;

                        if (Object.keys(updateData).length > 0) {
                            db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${doc.id}`).update(updateData).catch(() => {});
                        }
                    }
                });
            });

        return () => unsub();
    }, [isOpen, user.uid, selectedUser?.uid, isAdmin, adminViewMode, monitoredConvId]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Handle Image file selection
    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                alert("Dung lượng ảnh tối đa 5MB!");
                return;
            }
            const reader = new FileReader();
            reader.onload = (evt) => {
                if (evt.target?.result) setImageInput(evt.target.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    // Handle Image Paste (Ctrl+V)
    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const items = e.clipboardData?.items;
        if (items) {
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    if (blob) {
                        const reader = new FileReader();
                        reader.onload = (evt) => {
                            if (evt.target?.result) setImageInput(evt.target.result as string);
                        };
                        reader.readAsDataURL(blob);
                    }
                }
            }
        }
    };

    const handleSend = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const text = input.trim();
        if ((!text && !imageInput) || sending) return;

        if (!selectedUser) {
            alert("Vui lòng chọn người nhận tin nhắn!");
            return;
        }

        setSending(true);
        const textToSend = text;
        const imgToSend = imageInput;
        setInput('');
        setImageInput('');

        try {
            const conversationId = getConvId(user.uid, selectedUser.uid);

            await db.collection(`artifacts/${APP_ID}/public/data/direct_messages`).add({
                conversationId,
                senderId: user.uid,
                senderName: user.name || (isAdmin ? "Nông Xuân Khánh" : "Thành viên"),
                senderRole: user.role || "student",
                receiverId: selectedUser.uid,
                receiverName: selectedUser.name,
                content: textToSend,
                imageUrl: imgToSend || null,
                readByAdmin: isAdmin,
                readByUser: !isAdmin && selectedUser.uid === 'admin',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            scrollToBottom();
        } catch (err) {
            console.error("Lỗi gửi tin nhắn:", err);
            alert("Không thể gửi tin nhắn. Vui lòng thử lại!");
        } finally {
            setSending(false);
        }
    };

    const handleRecallDirectMessage = async (msgId: string) => {
        try {
            await db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${msgId}`).update({
                content: "Tin nhắn đã bị thu hồi",
                imageUrl: null
            });
        } catch (err) {
            console.error("Lỗi thu hồi tin nhắn:", err);
        }
    };

    const handleDeleteDirectMessage = async (msgId: string) => {
        if (confirm("Bạn có muốn xóa tin nhắn này vĩnh viễn không?")) {
            try {
                await db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${msgId}`).delete();
            } catch (err) {
                console.error("Lỗi xóa tin nhắn:", err);
            }
        }
    };

    const handleToggleReactionDirect = async (msgId: string, emoji: string) => {
        try {
            const msgRef = db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${msgId}`);
            const snap = await msgRef.get();
            if (!snap.exists) return;
            const data = snap.data() as DirectMessage;
            const reactions = data.reactions || {};
            const uids = reactions[emoji] || [];
            let updated = uids.includes(user.uid) ? uids.filter(id => id !== user.uid) : [...uids, user.uid];
            if (updated.length > 0) reactions[emoji] = updated; else delete reactions[emoji];
            await msgRef.update({ reactions });
        } catch (err) {
            console.error("Lỗi thả cảm xúc:", err);
        }
    };

    const formatTime = (ts: any) => {
        if (!ts) return "Vừa xong";
        const date = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
        if (isNaN(date.getTime())) return "Vừa xong";
        return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    };

    // Filtered users for recipient selection
    const availableUsersList = [
        ...(!isAdmin ? [ADMIN_USER] : []),
        ...systemUsers
    ];

    const filteredUsers = availableUsersList.filter(u => 
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (u.school && u.school.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    // Group all system messages into unique conversations for Admin Monitoring
    const monitoredConversations = React.useMemo(() => {
        if (!isAdmin) return [];
        const map: Record<string, { convId: string; lastMsg: DirectMessage; count: number; unreadCount: number; sender: string; receiver: string }> = {};

        allSystemMessages.forEach(m => {
            const cid = m.conversationId || getConvId(m.senderId, m.receiverId);
            const isUnread = (!m.readByAdmin && m.senderId !== 'admin');
            if (!map[cid]) {
                map[cid] = {
                    convId: cid,
                    lastMsg: m,
                    count: 1,
                    unreadCount: isUnread ? 1 : 0,
                    sender: m.senderName || m.senderId,
                    receiver: m.receiverName || m.receiverId || "Ban Quản trị"
                };
            } else {
                map[cid].lastMsg = m;
                map[cid].count += 1;
                if (isUnread) map[cid].unreadCount += 1;
                if (m.senderName) map[cid].sender = m.senderName;
                if (m.receiverName) map[cid].receiver = m.receiverName;
            }
        });

        return Object.values(map).sort((a, b) => (b.lastMsg.createdAt?.seconds || 0) - (a.lastMsg.createdAt?.seconds || 0));
    }, [allSystemMessages, isAdmin]);

    // Calculate total unread messages for Admin notification
    const totalAdminUnread = allSystemMessages.filter(m => m.senderId !== 'admin' && !m.readByAdmin).length;

    // Pre-calculate last message and unread counts for all members
    const userMsgMetaMap = React.useMemo(() => {
        const map: Record<string, { lastMsg?: DirectMessage; unreadCount: number }> = {};
        if (!user) return map;

        allSystemMessages.forEach(m => {
            const partnerUid = m.senderId === user.uid ? m.receiverId : m.senderId;
            if (!partnerUid) return;

            if (!map[partnerUid]) {
                map[partnerUid] = { unreadCount: 0 };
            }

            if (!map[partnerUid].lastMsg || (m.createdAt?.seconds || 0) > (map[partnerUid].lastMsg?.createdAt?.seconds || 0)) {
                map[partnerUid].lastMsg = m;
            }

            const isUnread = m.senderId !== user.uid && (
                isAdmin ? !m.readByAdmin : !m.readByUser
            );

            if (isUnread) {
                map[partnerUid].unreadCount += 1;
            }
        });
        return map;
    }, [allSystemMessages, user, isAdmin]);

    // Mark monitored conversation as read by admin when clicked
    const handleSelectMonitoredConv = (convId: string) => {
        setMonitoredConvId(convId);
        allSystemMessages.forEach(m => {
            const cid = m.conversationId || getConvId(m.senderId, m.receiverId);
            if (cid === convId && !m.readByAdmin && m.senderId !== 'admin' && m.id) {
                db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${m.id}`).update({ readByAdmin: true }).catch(() => {});
            }
        });
    };

    // Mark user conversation as read when clicked
    const handleSelectUser = (targetUser: ChatUser) => {
        setSelectedUser(targetUser);
        if (!user) return;
        const targetConvId = getConvId(user.uid, targetUser.uid);
        allSystemMessages.forEach(m => {
            const cid = m.conversationId || getConvId(m.senderId, m.receiverId);
            if (cid === targetConvId && m.senderId !== user.uid && m.id) {
                const updateData: any = {};
                if (isAdmin && !m.readByAdmin) updateData.readByAdmin = true;
                if (!isAdmin && !m.readByUser) updateData.readByUser = true;
                if (Object.keys(updateData).length > 0) {
                    db.doc(`artifacts/${APP_ID}/public/data/direct_messages/${m.id}`).update(updateData).catch(() => {});
                }
            }
        });
    };

    return (
        <Modal 
            isOpen={isOpen} 
            onClose={onClose} 
            title="Hòm thư tin nhắn & Trao đổi 💬"
            maxWidth="max-w-4xl"
            containerClassName="bg-slate-900 border border-slate-800 text-white h-[85vh] max-h-[620px] min-h-[380px]"
            bodyClassName="p-0 flex-1 flex flex-col min-h-0 overflow-hidden"
        >
            <div className="flex flex-col md:flex-row h-full w-full bg-slate-900 text-white min-h-0 flex-1 overflow-hidden">
                
                {/* SIDEBAR: DIRECTORY & CONVERSATIONS */}
                <div className={`w-full md:w-80 border-r border-slate-800 bg-slate-950 flex flex-col shrink-0 h-full min-h-0 overflow-hidden ${
                    (selectedUser || (isAdmin && adminViewMode === 'monitor' && monitoredConvId)) ? 'hidden md:flex' : 'flex'
                }`}>
                    
                    {/* Admin Switcher Mode */}
                    {isAdmin && (
                        <div className="p-2.5 bg-slate-900 border-b border-slate-800 grid grid-cols-2 gap-1 shrink-0">
                            <button
                                onClick={() => { setAdminViewMode('direct'); if(!selectedUser && systemUsers.length > 0) setSelectedUser(systemUsers[0]); }}
                                className={`py-1.5 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                    adminViewMode === 'direct'
                                        ? 'bg-blue-600 text-white shadow'
                                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                                }`}
                            >
                                <MessageSquare size={13} />
                                <span>Nhắn trực tiếp</span>
                            </button>

                            <button
                                onClick={() => { setAdminViewMode('monitor'); if (monitoredConversations.length > 0 && !monitoredConvId) setMonitoredConvId(monitoredConversations[0].convId); }}
                                className={`py-1.5 px-2 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer relative ${
                                    adminViewMode === 'monitor'
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                                }`}
                            >
                                <Eye size={13} />
                                <span>Theo dõi tin nhắn</span>
                                {totalAdminUnread > 0 && (
                                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                                )}
                            </button>
                        </div>
                    )}

                    {/* Sidebar Header & Search */}
                    <div className="p-3 border-b border-slate-800 space-y-2 shrink-0 bg-slate-950">
                        <div className="flex items-center justify-between text-xs font-black uppercase text-slate-400 tracking-wider px-1">
                            <span className="flex items-center gap-1.5">
                                <Users size={14} className="text-blue-400" />
                                {isAdmin && adminViewMode === 'monitor' ? `Cuộc hội thoại (${monitoredConversations.length})` : `Thành viên (${filteredUsers.length})`}
                            </span>
                            {isAdmin && totalAdminUnread > 0 && (
                                <span className="text-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded-full font-extrabold flex items-center gap-1">
                                    <BellRing size={10} className="animate-bounce" /> {totalAdminUnread} mới
                                </span>
                            )}
                        </div>

                        {!(isAdmin && adminViewMode === 'monitor') && (
                            <div className="relative">
                                <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Tìm tên hoặc trường học..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium"
                                />
                            </div>
                        )}
                    </div>

                    {/* DIRECTORY LIST (ADMIN MONITOR MODE VS NORMAL USER MODE) */}
                    <div className="flex-1 custom-scroll min-h-0 p-2 space-y-1 divide-y divide-slate-800/40">
                        {isAdmin && adminViewMode === 'monitor' ? (
                            /* Admin Monitoring Conversations List */
                            monitoredConversations.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500">
                                    Chưa có cuộc trò chuyện nào giữa các thành viên.
                                </div>
                            ) : (
                                monitoredConversations.map(conv => {
                                    const isSelected = monitoredConvId === conv.convId;
                                    return (
                                        <div
                                            key={conv.convId}
                                            onClick={() => handleSelectMonitoredConv(conv.convId)}
                                            className={`w-full p-2.5 flex items-start gap-3 transition-colors cursor-pointer text-left rounded-xl touch-pan-y ${
                                                isSelected 
                                                    ? 'bg-amber-500/20 border-l-4 border-l-amber-500 text-white font-medium' 
                                                    : 'hover:bg-slate-900/80 active:bg-slate-800/80 text-slate-300'
                                            }`}
                                        >
                                            <div className="relative shrink-0 mt-0.5">
                                                <div className="w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-xs">
                                                    <Eye size={16} />
                                                </div>
                                                {conv.unreadCount > 0 && (
                                                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white font-black text-[10px] flex items-center justify-center border border-slate-950 shadow-sm animate-pulse">
                                                        {conv.unreadCount}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-1 mb-1">
                                                    <span className="text-xs font-bold text-amber-300 truncate">
                                                        {conv.sender} ➔ {conv.receiver}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500 shrink-0">
                                                        {formatTime(conv.lastMsg.createdAt)}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-300 truncate">
                                                    {conv.lastMsg.imageUrl ? '📷 [Hình ảnh]' : conv.lastMsg.content}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })
                            )
                        ) : (
                            /* Direct Recipient Selection List */
                            filteredUsers.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500">
                                    Không tìm thấy thành viên nào.
                                </div>
                            ) : (
                                filteredUsers.map(u => {
                                    const isSelected = selectedUser?.uid === u.uid;
                                    const isTargetAdmin = u.uid === 'admin';
                                    const meta = userMsgMetaMap[u.uid] || { unreadCount: 0 };
                                    const lastMsg = meta.lastMsg;
                                    const unreadCount = meta.unreadCount;

                                    return (
                                        <div
                                            key={u.uid}
                                            onClick={() => handleSelectUser(u)}
                                            className={`w-full p-2.5 flex items-center gap-3 transition-colors cursor-pointer rounded-xl touch-pan-y pt-2 ${
                                                isSelected 
                                                    ? 'bg-blue-600/20 border-l-4 border-l-blue-500 text-white font-medium' 
                                                    : 'hover:bg-slate-900/80 active:bg-slate-800/80 text-slate-300'
                                            }`}
                                        >
                                            <div className="relative shrink-0">
                                                {isTargetAdmin ? (
                                                    <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold shadow-sm">
                                                        <ShieldCheck size={20} />
                                                    </div>
                                                ) : u.avatarUrl ? (
                                                    <img src={u.avatarUrl} alt={u.name} className="w-10 h-10 rounded-full object-cover border border-slate-700 shadow-sm" />
                                                ) : (
                                                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center font-black text-sm ${
                                                        u.role === 'admin' ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' :
                                                        u.role === 'teacher' ? 'bg-blue-600/20 border-blue-500/40 text-blue-400' :
                                                        'bg-slate-800 border-slate-700 text-slate-300'
                                                    }`}>
                                                        {u.name.charAt(0).toUpperCase()}
                                                    </div>
                                                )}

                                                {isUserOnline(u.lastActive) ? (
                                                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-slate-950 shadow-md ring-2 ring-emerald-500/30" title="Đang Online"></span>
                                                ) : (
                                                    !isTargetAdmin && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-slate-600 border border-slate-950" title="Ngoại tuyến"></span>
                                                )}

                                                {unreadCount > 0 && (
                                                    <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-lg border border-slate-950 animate-pulse">
                                                        {unreadCount}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-1 mb-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className={`text-xs font-bold truncate ${isTargetAdmin ? 'text-amber-400' : 'text-slate-100'}`}>
                                                            {u.name}
                                                        </span>
                                                        {u.role === 'admin' && <span className="text-[9px] font-black text-amber-400 bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20 shrink-0">Admin</span>}
                                                        {u.role === 'teacher' && <span className="text-[9px] font-black text-blue-400 bg-blue-500/10 px-1 py-0.2 rounded border border-blue-500/20 shrink-0">G.Viên</span>}
                                                    </div>
                                                    {lastMsg && (
                                                        <span className="text-[10px] font-medium text-slate-500 shrink-0">
                                                            {formatTime(lastMsg.createdAt)}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-400 truncate">
                                                    {lastMsg ? (lastMsg.imageUrl ? '📷 [Hình ảnh]' : lastMsg.content) : <span className="italic text-slate-500">{u.school || "Thành viên web"}</span>}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })
                            )
                        )}
                    </div>
                </div>

                {/* CHAT MAIN PANEL */}
                <div className={`flex-1 flex flex-col h-full bg-slate-900 min-w-0 min-h-0 ${
                    (!selectedUser && !(isAdmin && adminViewMode === 'monitor' && monitoredConvId)) ? 'hidden md:flex' : 'flex'
                }`}>
                    
                    {/* Chat Header */}
                    <div className="p-3 sm:p-3.5 px-4 sm:px-5 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between shrink-0 gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            {/* Mobile Back Button */}
                            <button
                                onClick={() => { setSelectedUser(null); setMonitoredConvId(null); }}
                                className="md:hidden flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 font-extrabold bg-blue-500/10 hover:bg-blue-500/20 px-2.5 py-1.5 rounded-xl border border-blue-500/30 transition-all cursor-pointer shrink-0"
                                title="Quay lại danh sách"
                            >
                                <ArrowLeft size={14} />
                                <span>Danh sách</span>
                            </button>

                            {isAdmin && adminViewMode === 'monitor' ? (
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                                        <Eye size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-xs font-black text-amber-400 uppercase tracking-wide flex items-center gap-2 truncate">
                                            Chế độ Theo dõi tin nhắn hệ thống
                                            <span className="text-[10px] bg-amber-500/10 text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold hidden sm:inline-block">Chỉ Admin thấy</span>
                                        </h3>
                                        <p className="text-[10px] text-slate-400 truncate">
                                            {monitoredConvId ? `Cuộc hội thoại: ${monitoredConvId}` : 'Chọn cuộc hội thoại.'}
                                        </p>
                                    </div>
                                </div>
                            ) : selectedUser ? (
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {selectedUser.uid === 'admin' ? (
                                        <div className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-xs shrink-0">
                                            <ShieldCheck size={18} />
                                        </div>
                                    ) : (
                                        <div className="relative shrink-0">
                                            {selectedUser.avatarUrl ? (
                                                <img src={selectedUser.avatarUrl} alt={selectedUser.name} className="w-9 h-9 rounded-full object-cover border border-blue-500/30" />
                                            ) : (
                                                <div className="w-9 h-9 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-xs">
                                                    {selectedUser.name.charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                            {isUserOnline(selectedUser.lastActive) && (
                                                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border border-slate-950"></span>
                                            )}
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <h3 className="text-xs font-black text-white flex items-center gap-2 truncate">
                                            <span className="truncate">{selectedUser.name}</span>
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border shrink-0 ${
                                                selectedUser.role === 'admin' 
                                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                                    : (selectedUser.role === 'teacher' ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' : 'bg-blue-500/20 text-blue-300 border-blue-500/30')
                                            }`}>
                                                {selectedUser.role === 'admin' ? 'Ban BQT' : (selectedUser.role === 'teacher' ? 'Giáo viên' : 'Học sinh')}
                                            </span>
                                        </h3>
                                        <p className="text-[10px] text-slate-400 font-medium flex items-center gap-1.5 truncate">
                                            <span className="truncate">{selectedUser.school || 'THPT Ba Sơn'}</span>
                                            {isUserOnline(selectedUser.lastActive) ? (
                                                <span className="text-emerald-400 font-bold flex items-center gap-1 shrink-0">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Online
                                                </span>
                                            ) : (
                                                selectedUser.uid !== 'admin' && <span className="text-slate-500 font-normal shrink-0">Offline</span>
                                            )}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <span className="text-xs text-slate-400 font-medium">Chọn thành viên để bắt đầu nhắn tin</span>
                            )}
                        </div>
                    </div>

                    {/* Messages Scroll Body */}
                    <div className="flex-1 custom-scroll p-3 sm:p-4 space-y-3 bg-slate-900/90 min-h-0">
                        {messages.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                                <MessageSquare size={36} className="text-slate-700 mb-2" />
                                <p className="text-xs font-bold text-slate-400">Chưa có tin nhắn nào</p>
                                <p className="text-[11px] text-slate-500 max-w-xs mt-1">
                                    {isAdmin && adminViewMode === 'monitor'
                                        ? "Chọn một cuộc trò chuyện từ danh sách để xem toàn bộ lịch sử tin nhắn."
                                        : "Gửi tin nhắn hoặc đính kèm ảnh để bắt đầu trao đổi trực tiếp."}
                                </p>
                            </div>
                        ) : (
                            messages.map((m) => {
                                const isMe = m.senderId === user.uid;
                                const isRecalled = m.content === "Tin nhắn đã bị thu hồi";

                                return (
                                    <div
                                        key={m.id}
                                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1 group relative`}
                                    >
                                        <div className="flex items-center gap-1.5 px-1">
                                            <span className="text-[10px] font-bold text-slate-400">
                                                {isMe ? "Bạn" : m.senderName}
                                            </span>
                                            <span className="text-[9px] text-slate-500">
                                                {formatTime(m.createdAt)}
                                            </span>

                                            {/* Recall & Delete Actions for sender or Admin */}
                                            {(isMe || isAdmin) && !isRecalled && (
                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 ml-1">
                                                    {isMe && (
                                                        <button
                                                            onClick={() => handleRecallDirectMessage(m.id)}
                                                            className="text-slate-500 hover:text-amber-400 p-0.5 cursor-pointer"
                                                            title="Thu hồi tin nhắn"
                                                        >
                                                            <RotateCcw size={11} />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleDeleteDirectMessage(m.id)}
                                                        className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
                                                        title="Xóa tin nhắn"
                                                    >
                                                        <Trash2 size={11} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <div
                                            className={`relative max-w-[80%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed shadow-md space-y-2 ${
                                                isRecalled
                                                    ? 'bg-slate-800/60 text-slate-400 italic border border-slate-700/40'
                                                    : isMe
                                                    ? 'bg-blue-600 text-white rounded-tr-none'
                                                    : 'bg-slate-800 text-slate-100 border border-slate-700/60 rounded-tl-none'
                                            }`}
                                        >
                                            {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                                            {m.imageUrl && !isRecalled && (
                                                <a href={m.imageUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-white/20">
                                                    <img src={m.imageUrl} alt="Ảnh đính kèm" className="max-h-60 max-w-full object-cover hover:scale-105 transition-transform" />
                                                </a>
                                            )}

                                            {/* Reactions Display */}
                                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                                                <div className="flex flex-wrap gap-1 mt-1.5 pt-1 border-t border-white/10">
                                                    {Object.entries(m.reactions).map(([emoji, uids]) => {
                                                        const uidList = (uids || []) as string[];
                                                        return (
                                                            <button
                                                                key={emoji}
                                                                onClick={() => handleToggleReactionDirect(m.id, emoji)}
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

                                        {/* Quick Reactions Bar on Hover */}
                                        {!isRecalled && (
                                            <div className={`absolute -top-3 ${isMe ? 'right-0' : 'left-0'} opacity-0 group-hover:opacity-100 transition-opacity bg-slate-950 border border-slate-800 rounded-full px-2 py-0.5 flex items-center gap-1 shadow-xl z-20`}>
                                                {['❤️', '👍', '😂', '🔥', '👏', '🎓'].map(emoji => (
                                                    <button
                                                        key={emoji}
                                                        onClick={() => handleToggleReactionDirect(m.id, emoji)}
                                                        className="hover:scale-125 transition-transform text-xs p-0.5 cursor-pointer"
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

                    {/* Attached Image Preview */}
                    {imageInput && (
                        <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 overflow-hidden">
                                <img src={imageInput} alt="Đính kèm" className="w-10 h-10 object-cover rounded-lg shrink-0 border border-slate-700" />
                                <span className="text-xs text-emerald-400 font-bold truncate">Đã dán/chọn ảnh sẵn sàng gửi</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => handleSend()}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow flex items-center gap-1 cursor-pointer"
                                >
                                    <Send size={12} />
                                    <span>Gửi ngay</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setImageInput('')}
                                    className="text-xs text-rose-400 hover:text-rose-300 font-bold px-2 py-1 cursor-pointer"
                                >
                                    Xóa ảnh
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Message Input Bar (Disabled during admin monitoring read-only view) */}
                    {!(isAdmin && adminViewMode === 'monitor') && (
                        <form onSubmit={handleSend} className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
                            <input
                                type="file"
                                ref={fileInputRef}
                                accept="image/*"
                                onChange={handleImageFileChange}
                                className="hidden"
                            />

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2.5 text-slate-400 hover:text-blue-400 hover:bg-slate-900 rounded-xl transition-all cursor-pointer shrink-0"
                                title="Đính kèm ảnh từ máy"
                            >
                                <Paperclip size={18} />
                            </button>

                            <input
                                type="text"
                                placeholder={selectedUser ? `Nhập tin nhắn gửi ${selectedUser.name} (hoặc Ctrl+V dán ảnh)...` : "Chọn người nhận..."}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onPaste={handlePaste}
                                disabled={!selectedUser}
                                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium disabled:opacity-50"
                            />

                            <button
                                type="submit"
                                disabled={(!input.trim() && !imageInput) || sending || !selectedUser}
                                className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shrink-0"
                            >
                                <Send size={14} />
                                <span>Gửi</span>
                            </button>
                        </form>
                    )}

                </div>
            </div>
        </Modal>
    );
};
